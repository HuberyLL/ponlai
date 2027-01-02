// The sun's light under the crowns: soft pictures of it on sheets that follow the land (dapple.wgsl).
import { TEXTURE, type Bindings, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { dot, frameOf, type Vec } from './Directions.ts';
import { halfOf, onTexels, type Maps } from './Maps.ts';
import common from './common.wgsl?raw';
import floorCode from './floor.wgsl?raw';
import land from './land.wgsl?raw';
import dapple from './dapple.wgsl?raw';
import landed from './landed.wgsl?raw';
import linger from './linger.wgsl?raw';
import soften from './soften.wgsl?raw';

const FLOATS = 28, LIGHT = 24, SHEETS = 8;
/** For so many spots each way it is told where a level's beams land (common.wgsl). */
const LANDFALL = 256;

export interface DapplesOptions {
	size: number;
	/** from one sheet to the next, metres along the light */
	step: number;
	/** how far the neighbours are blended, metres; at the least half a texel */
	blend: number;
	/** how high over the ground the crowns stand, metres */
	crowns: number;
}

/** So far may the last pictures lag behind, or their edges widen what the sun's own width makes soft: the
 * sun's way, in radians (its disc is .0093 wide). */
const LAG = 0.0018;
/** And over so much of a level's reach the eye goes on until most of its picture is new: what came in at its edge may have been told by a coarser map. */
const RENEWS = 0.25;
/** A level of whose picture less than this would be new waits for its next turn: nothing is drawn while eye and sun stand still, and to one who walks a level goes on
 * once for each eleventh of its reach. Till then it ends so much nearer before them, where the next one tells the same. */
const LEAST = 0.3;
/** Till the sun has gone on so far, over `LAG`, a level goes on by whole texels: what it still shows is moved over, and only what comes in is drawn. All of it is again once it has gone so far, over its reach. */
const STAYS = 0.15, ANEW = 0.5;
/** An eye that goes through a level's reach in fewer pictures than this flies by: none of it is drawn till it is slower. What lies there is asked as all that lies beyond the levels is. */
const BY = 30;
/** So many texels round what comes in are drawn too, for what blends with it. */
const ROUND = 24;
/** Which levels take turns to be drawn: the finest every other time. And over so many pictures each is spread, all that one costs the same. */
const TURNS = [ 0, 1, 0, 2 ];
const SPREAD = 4;
/** In so many bands of its rows a layer is drawn. */
const BANDS = SPREAD * 4 / SHEETS;

/** One layer to be drawn, another that it goes on from, and the numbers of its steps: those of the first two for each band of its rows. */
interface One { layer: number; last: number; bands: GpuBuffer[]; linger: GpuBuffer }
/** A level that goes on by so many texels to the right and down: its numbers then, and which of its layers it goes from and to. */
interface Sliding { level: number; numbers: Float32Array; by: [ number, number ]; soften: number; spread: number; last: number; layer: number }

export class Dapples {

	readonly numbers: GpuBuffer;
	/** four sheets a layer, those of a level after one another, with room for one level more */
	readonly picture: GpuTexture;
	/** where the beams of all levels land (land.wgsl), and where they will */
	readonly lands: GpuBuffer;
	private readonly landsNext: GpuBuffer;
	/** where each level's lie, and the room that is free: there the next one is drawn, which goes on from what it was */
	private readonly rooms: number[];
	private readonly before: GpuBuffer;
	/** the same numbers with the level that is being drawn as it will be: nobody asks it before all of it is there */
	private readonly coming: GpuBuffer;
	private going: { level: number; numbers: Float32Array; done: number } | null = null;
	private ones: One[] = [];
	/** a band as it is drawn, and a layer blended across */
	private readonly raw: GpuTexture;
	private readonly across: GpuTexture;
	private readonly land: ComputeStep;
	private readonly fall: ComputeStep;
	private readonly blend: ComputeStep;
	private readonly linger: ComputeStep;
	private readonly taps;
	private readonly soft;
	/** the numbers of all levels, each as it was drawn last; none: there is no light to go on from */
	private packed: Float32Array | null = null;
	/** round which middle each level lies, on whole texels from where it lay before, and where the sun stood then */
	private readonly stands: { middle: Vec; toward: Vec }[] = [];
	/** and round which when all of it was drawn */
	private readonly wholes: Vec[] = [];
	private slides: Sliding | null = null;
	/** the middle in the last picture */
	private was: Vec = [ 0, 0, 0 ];
	private turn = 0;

	/** `maps` hold what stands high, in directions over the sun's disc; `ground`: how high it is (floor.wgsl). */
	constructor( private readonly kit: Kit, private readonly maps: Maps, private readonly ground: Bindings, readonly options: DapplesOptions ) {

		const { size } = options, levels = maps.options.levels.length, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		this.picture = kit.texture( 'dapples', 'rgba8unorm', [ size, size, ( levels + 1 ) * SHEETS / 4 ], usage | TEXTURE.COPY_SRC | TEXTURE.COPY_DST );
		[ this.lands, this.landsNext ] = [ 'where the sun lands', 'where the sun will land' ].map( ( label ) => kit.buffer( label, levels * LANDFALL ** 2 * 4 ) );
		this.rooms = Array.from( { length: levels + 1 }, ( _, room ) => room );
		this.raw = kit.texture( 'dapples, some rows', 'rgba16float', [ size, size / BANDS ], usage );
		this.across = kit.texture( 'dapples being drawn', 'rgba16float', [ size, size ], usage );
		this.numbers = kit.buffer( 'dapples numbers', levels * FLOATS * 4 );
		this.before = kit.buffer( 'dapples numbers, the last', levels * FLOATS * 4 );
		this.coming = kit.buffer( 'dapples numbers to come', levels * FLOATS * 4 );
		this.land = kit.compute( 'where the sun lands', common + floorCode + land );
		this.fall = kit.compute( 'dapples', common + landed + dapple );
		this.blend = kit.compute( 'dapples soften', soften );
		this.linger = kit.compute( 'dapples linger', common + landed + linger );
		this.taps = kit.sampler( 'dapples taps', false );
		this.soft = kit.sampler( 'dapples soft', true );

	}

	/** `middle`: on the ground; `afresh`: all of it, with no picture to go on from; else one level goes on, a part of it with each picture, and the others stay as they are. */
	aim( toward: Vec, light: Vec, middle: Vec, afresh: boolean ): void {

		const { levels, count } = this.maps.options, { step, blend, size, crowns } = this.options, { u, v } = frameOf( toward ), { queue } = this.kit.device, { stands, was: last } = this, old = afresh ? null : this.packed, goes = Math.hypot( ...middle.map( ( v, k ) => v - last[ k ] ) );
		this.was = [ ...middle ];
		// (how bright it is shows at once, on every level)
		if ( old ) {

			for ( const numbers of [ old, this.going?.numbers ] ) for ( let level = 0; numbers && level < levels.length; level ++ ) numbers.set( light, level * FLOATS + LIGHT );
			this.told( old );
			if ( this.going ) return;

		}
		const packed = old ? old.slice() : new Float32Array( levels.length * FLOATS ), own = TURNS[ this.turn ++ % TURNS.length ] % levels.length;
		this.drop();
		if ( old ) queue.writeBuffer( this.before, 0, old );
		levels.forEach( ( { reach, tall, deep = 0 }, level ) => {

			if ( old && ( level !== own || goes * BY > reach ) ) return;

			const soften = Math.max( blend * size / 2 / reach, 0.55 );
			const high = tall + deep, half = halfOf( toward, reach, high );
			const c = onTexels( [ middle[ 0 ], middle[ 1 ] - deep + high / 2, middle[ 2 ] ], u, v, half.map( ( h ) => 2 * h / size ), old ? stands[ level ].middle : undefined );
			// (a level that has not been drawn for a while has further to go)
			const was = stands[ level ], off = ( a: Vec, b: Vec ) => Math.hypot( ...a.map( ( v, i ) => v - b[ i ] ) ), share = old ? 1 - Math.exp( - off( toward, was.toward ) / LAG - off( c, was.middle ) / ( RENEWS * reach ) ) : 1;
			if ( share < LEAST ) return;
			if ( old && off( toward, was.toward ) < STAYS * LAG && off( c, this.wholes[ level ] ) < ANEW * reach ) {

				this.slides = this.slide( level, c, middle, packed, high, soften );
				return;

			}
			stands[ level ] = { middle: c, toward };
			this.wholes[ level ] = c;
			// (it is drawn where there is room, and takes that place when it is done)
			const { rooms } = this, last = rooms[ old ? level : levels.length ] * SHEETS / 4, layer = rooms[ old ? levels.length : level ] * SHEETS / 4;
			packed.set( [
				...u.map( ( a ) => a / half[ 0 ] ), - dot( u, c ) / half[ 0 ],
				...v.map( ( a ) => a / half[ 1 ] ), - dot( v, c ) / half[ 1 ],
				...c, SHEETS,
				...u.map( ( a ) => a * half[ 0 ] ), Math.round( middle[ 1 ] ),
				...v.map( ( a ) => a * half[ 1 ] ), step * toward[ 1 ],
				...toward, count,
				...light, layer,
			], level * FLOATS );
			for ( let first = 0; first < SHEETS; first += 4 ) {

				const bands = Array.from( { length: BANDS }, ( _, k ) => {

					const data = new Uint32Array( [ level, first, k * size / BANDS, size, 0, 0, 0, 0 ] );
					new Float32Array( data.buffer )[ 4 ] = soften;
					return this.kit.uniform( 'dapples one', data );

				} ), linger = new Uint32Array( [ level, 0, 0, 0, this.turn, 0, 0, 0 ] );
				// (blended as far up as across: the picture's texels are lower than wide under a low sun)
				new Float32Array( linger.buffer ).set( [ share, crowns, Math.min( 6, soften * half[ 0 ] / half[ 1 ] ) ], 1 );
				this.ones.push( { layer: layer + first / 4, last: last + first / 4, bands, linger: this.kit.uniform( 'dapples linger', linger ) } );

			}

		} );
		if ( ! old ) this.told( packed );
		else if ( this.ones.length ) {

			this.going = { level: own, numbers: packed, done: 0 };
			queue.writeBuffer( this.coming, 0, packed );

		}

	}

	/** How a level goes on to a new middle by whole texels, along the ways it has. */
	private slide( level: number, c: Vec, { 1: floor }: Vec, packed: Float32Array, high: number, soften: number ): Sliding {

		const { size } = this.options, { middle, toward } = this.stands[ level ], { u, v } = frameOf( toward ), half = halfOf( toward, this.maps.options.levels[ level ].reach, high ), { rooms } = this, o = level * FLOATS;
		const go = c.map( ( a, k ) => a - middle[ k ] ) as unknown as Vec, [ right, up ] = [ u, v ].map( ( axis, i ) => Math.round( dot( axis, go ) / ( 2 * half[ i ] / size ) ) );
		const at = middle.map( ( a, k ) => a + u[ k ] * right * 2 * half[ 0 ] / size + v[ k ] * up * 2 * half[ 1 ] / size ) as unknown as Vec, layer = rooms[ this.maps.options.levels.length ] * SHEETS / 4;
		this.stands[ level ] = { middle: at, toward };
		packed[ o + 3 ] = - dot( u, at ) / half[ 0 ];
		packed[ o + 7 ] = - dot( v, at ) / half[ 1 ];
		packed.set( at, o + 8 );
		packed[ o + 15 ] = Math.round( floor );
		packed[ o + LIGHT + 3 ] = layer;
		return { level, numbers: packed, by: [ right, - up ], soften, spread: Math.min( 6, soften * half[ 0 ] / half[ 1 ] ), last: rooms[ level ] * SHEETS / 4, layer };

	}

	/** Moves over what such a level still shows, and draws what has come in, all with one picture. */
	private slid( { level, numbers, by: [ right, down ], soften, spread, last, layer }: Sliding ): void {

		const { kit, rooms, picture, maps, taps, soft, raw, across, before, options: { size } } = this, levels = maps.options.levels.length, wide = Math.min( Math.abs( right ), size ), tall = Math.min( Math.abs( down ), size ), rows = size / BANDS;
		[ rooms[ level ], rooms[ levels ] ] = [ rooms[ levels ], rooms[ level ] ];
		this.told( numbers );
		this.landing( this.numbers, this.lands );
		// (one strip over the whole height, and beside it one over the rest of the width)
		const strips = [ [ right > 0 ? size - wide : 0, 0, wide, size ], [ right > 0 ? 0 : wide, down > 0 ? size - tall : 0, size - wide, tall ] ].filter( ( [ , , w, h ] ) => w > 0 && h > 0 ), made: GpuBuffer[] = [];
		const one = ( label: string, whole: readonly number[], parts: readonly [ number, number ][] ): GpuBuffer => {

			const data = new Uint32Array( whole );
			for ( const [ i, value ] of parts ) new Float32Array( data.buffer )[ i ] = value;
			made.push( kit.uniform( label, data ) );
			return made.at( - 1 )!;

		};
		kit.submit( 'dapples', ( encoder ) => {

			if ( wide < size && tall < size ) for ( let k = 0; k < SHEETS / 4; k ++ ) encoder.copyTextureToTexture( { texture: picture, origin: [ Math.max( 0, right ), Math.max( 0, down ), last + k ] }, { texture: picture, origin: [ Math.max( 0, - right ), Math.max( 0, - down ), layer + k ] }, [ size - wide, size - tall, 1 ] );
			const pass = encoder.beginComputePass( { label: 'dapples' } );
			for ( const [ x, y, w, h ] of strips ) for ( let k = 0; k < SHEETS / 4; k ++ ) {

				const left = Math.max( 0, x - ROUND ), top = Math.max( 0, y - ROUND ), end = Math.min( size, x + w + ROUND ), low = Math.min( size, y + h + ROUND );
				for ( let row = Math.floor( top / rows ) * rows; row < low; row += rows ) {

					const from = Math.max( top, row ), some = one( 'dapples one', [ level, k * 4, row, size, 0, 0, left, from - row ], [ [ 4, soften ] ] ), groups = [ Math.ceil( ( end - left ) / 8 ), Math.ceil( ( Math.min( low, row + rows ) - from ) / 8 ) ] as const;
					this.fall.run( pass, { one: some, falls: this.numbers, maps: maps.depth, suns: maps.numbers, taps, lands: this.lands, drawn: raw }, ...groups );
					this.blend.run( pass, { one: some, raw, drawn: across }, ...groups );

				}
				this.linger.run( pass, { one: one( 'dapples linger', [ level, 0, 0, 0, this.turn, 0, x, y ], [ [ 1, 1 ], [ 2, this.options.crowns ], [ 3, spread ] ] ), falls: this.numbers, before, fresh: across, last: this.viewOf( picture, last + k ), soft, lands: this.lands, drawn: this.viewOf( picture, layer + k ) }, Math.ceil( w / 8 ), Math.ceil( h / 8 ) );

			}
			pass.end();

		} );
		for ( const b of made ) b.destroy();

	}

	/** Says how the levels lie that are asked from now on. */
	private told( numbers: Float32Array ): void {

		this.packed = numbers;
		this.kit.device.queue.writeBuffer( this.numbers, 0, numbers );

	}

	private drop(): void {

		for ( const { bands, linger } of this.ones ) for ( const b of [ ...bands, linger ] ) b.destroy();
		this.ones = [];
		this.going = this.slides = null;

	}

	/** The next picture stands for itself: there is no light now to go on from. */
	forget(): void { this.packed = null; }

	draw(): void {

		const { going, ones, rooms, slides } = this, levels = this.maps.options.levels.length;
		if ( slides ) {

			this.slides = null;
			this.slid( slides );
			return;

		}
		if ( ! ones.length ) return;
		if ( ! going ) {

			this.landing( this.numbers, this.lands );
			for ( const one of ones ) for ( let band = 0; band < BANDS; band ++ ) this.layer( one, this.numbers, this.lands, band );
			// (each is drawn once)
			this.drop();
			return;

		}
		if ( going.done === 0 ) this.landing( this.coming, this.landsNext );
		this.layer( ones[ Math.floor( going.done / BANDS ) ], this.coming, this.landsNext, going.done % BANDS );
		if ( ++ going.done < SPREAD ) return;
		[ rooms[ going.level ], rooms[ levels ] ] = [ rooms[ levels ], rooms[ going.level ] ];
		this.told( going.numbers );
		this.landing( this.numbers, this.lands );
		this.drop();

	}

	private viewOf( texture: GpuTexture, layer: number ): { texture: GpuTexture; view: ReturnType<GpuTexture[ 'createView' ]> } { return { texture, view: texture.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } ) }; }

	/** Finds where the beams of all levels land. */
	private landing( falls: GpuBuffer, lands: GpuBuffer ): void {

		this.kit.computing( 'where the sun lands', ( pass ) => this.land.run( pass, { ...this.ground, falls, lands }, LANDFALL / 8, LANDFALL / 8, this.maps.options.levels.length ) );

	}

	/** Draws one band of a layer's rows, and with the last what is done with all of them. */
	private layer( { layer, last, bands, linger }: One, falls: GpuBuffer, lands: GpuBuffer, band: number ): void {

		const { maps, before, taps, soft, raw, across, picture } = this, groups = Math.ceil( this.options.size / 8 ), one = bands[ band ];
		this.kit.computing( 'dapples', ( pass ) => {

			this.fall.run( pass, { one, falls, maps: maps.depth, suns: maps.numbers, taps, lands, drawn: raw }, groups, groups / BANDS );
			this.blend.run( pass, { one, raw, drawn: across }, groups, groups / BANDS );
			if ( band === BANDS - 1 ) this.linger.run( pass, { one: linger, falls, before, fresh: across, last: this.viewOf( picture, last ), soft, lands, drawn: this.viewOf( picture, layer ) }, groups, groups );

		} );

	}

	destroy(): void {

		this.drop();
		for ( const one of [ this.picture, this.lands, this.landsNext, this.raw, this.across, this.numbers, this.before, this.coming ] ) one.destroy();

	}

}
