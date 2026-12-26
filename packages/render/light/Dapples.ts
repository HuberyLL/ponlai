// The sun's light under the crowns: soft pictures of it on sheets that follow the land (dapple.wgsl).
import { TEXTURE, type Bindings, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { dot, frameOf, type Vec } from './Directions.ts';
import { halfOf, onTexels, type Maps } from './Maps.ts';
import common from './common.wgsl?raw';
import floorCode from './floor.wgsl?raw';
import land from './land.wgsl?raw';
import dapple from './dapple.wgsl?raw';
import linger from './linger.wgsl?raw';
import soften from './soften.wgsl?raw';

const FLOATS = 28, LIGHT = 24, SHEETS = 8;
/** Texels across a level's square of the picture that tells where its beams land (common.wgsl). */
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
/** Which levels take turns to be drawn: the finest every other time. And over so many pictures each is spread, all that one costs the same. */
const TURNS = [ 0, 1, 0, 2 ];
const SPREAD = 4;

/** One layer to be drawn, the one it goes on from, and the numbers of its steps: those of the first for each band of its rows. */
interface One { layer: number; last: number; bands: GpuBuffer[]; of: Record<'across' | 'up' | 'linger', GpuBuffer> }

export class Dapples {

	readonly numbers: GpuBuffer;
	/** four sheets a layer, those of a level after one another, with room for one level more, and then where the beams of all levels land; and once more, as they will */
	readonly picture: GpuTexture;
	/** where each level's lie, and the room that is free: there the next one is drawn, which goes on from what it was */
	private readonly rooms: number[];
	private readonly before: GpuBuffer;
	/** the same numbers with the level that is being drawn as it will be: nobody asks it before all of it is there */
	private readonly coming: GpuBuffer;
	private going: { level: number; numbers: Float32Array; done: number } | null = null;
	private ones: One[] = [];
	private readonly scratch: GpuTexture[];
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
	private turn = 0;
	private share = 1;

	/** `maps` hold what stands high, in directions over the sun's disc; `ground`: how high it is (floor.wgsl). */
	constructor( private readonly kit: Kit, private readonly maps: Maps, private readonly ground: Bindings, readonly options: DapplesOptions ) {

		const { size } = options, levels = maps.options.levels.length, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		this.picture = kit.texture( 'dapples', 'rgba16float', [ size, size, ( levels + 1 ) * SHEETS / 4 + 2 ], usage );
		this.rooms = Array.from( { length: levels + 1 }, ( _, room ) => room );
		this.scratch = [ 0, 1 ].map( ( i ) => kit.texture( `dapples being drawn ${ i }`, 'rgba16float', [ size, size ], usage ) );
		this.numbers = kit.buffer( 'dapples numbers', levels * FLOATS * 4 );
		this.before = kit.buffer( 'dapples numbers, the last', levels * FLOATS * 4 );
		this.coming = kit.buffer( 'dapples numbers to come', levels * FLOATS * 4 );
		this.land = kit.compute( 'where the sun lands', common + floorCode + land );
		this.fall = kit.compute( 'dapples', common + dapple );
		this.blend = kit.compute( 'dapples soften', soften );
		this.linger = kit.compute( 'dapples linger', common + linger );
		this.taps = kit.sampler( 'dapples taps', false );
		this.soft = kit.sampler( 'dapples soft', true );

	}

	/** `middle`: on the ground; `afresh`: all of it, with no picture to go on from; else one level goes on, a part of it with each picture, and the others stay as they are. */
	aim( toward: Vec, light: Vec, middle: Vec, afresh: boolean ): void {

		const { levels, count } = this.maps.options, { step, blend, size, crowns } = this.options, { u, v } = frameOf( toward ), { queue } = this.kit.device, { stands } = this, old = afresh ? null : this.packed;
		// (how bright it is shows at once, on every level)
		if ( old ) {

			for ( const numbers of [ old, this.going?.numbers ] ) for ( let level = 0; numbers && level < levels.length; level ++ ) numbers.set( light, level * FLOATS + LIGHT );
			this.told( old );
			if ( this.going ) return;

		}
		const packed = old ? old.slice() : new Float32Array( levels.length * FLOATS ), own = TURNS[ this.turn ++ % TURNS.length ] % levels.length;
		this.drop();
		// (a level that has not been drawn for a while has further to go)
		this.share = old ? 1 - Math.exp( - Math.hypot( ...toward.map( ( c, i ) => c - stands[ own ].toward[ i ] ) ) / LAG ) : 1;
		if ( old ) queue.writeBuffer( this.before, 0, old );
		levels.forEach( ( { reach, tall, deep = 0 }, level ) => {

			if ( old && level !== own ) return;

			const soften = Math.max( blend * size / 2 / reach, 0.55 );
			const high = tall + deep, half = halfOf( toward, reach, high );
			const c = onTexels( [ middle[ 0 ], middle[ 1 ] - deep + high / 2, middle[ 2 ] ], u, v, half.map( ( h ) => 2 * h / size ), old ? stands[ level ].middle : undefined );
			stands[ level ] = { middle: c, toward };
			// (it is drawn where there is room, and takes that place when it is done)
			const { rooms } = this, last = rooms[ level ] * SHEETS / 4, layer = rooms[ old ? levels.length : level ] * SHEETS / 4, bands = old ? SPREAD * 4 / SHEETS : 1;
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

				const one = ( along: [ number, number ], spread: number, row = 0 ) => {

					const data = new Int32Array( 8 );
					data.set( [ level, first, ...along, 0, row ] );
					new Float32Array( data.buffer )[ 4 ] = spread;
					return this.kit.uniform( 'dapples one', data );

				};
				const linger = new Uint32Array( [ level, 0, 0, 0 ] );
				new Float32Array( linger.buffer ).set( [ this.share, crowns ], 1 );
				// (blended as far up as across: the picture's texels are lower than wide under a low sun)
				this.ones.push( { layer: layer + first / 4, last: last + first / 4, bands: Array.from( { length: bands }, ( _, k ) => one( [ 0, 0 ], 0, k * size / bands ) ), of: { across: one( [ 1, 0 ], soften ), up: one( [ 0, 1 ], Math.min( 6, soften * half[ 0 ] / half[ 1 ] ) ), linger: this.kit.uniform( 'dapples linger', linger ) } } );

			}

		} );
		if ( old ) {

			this.going = { level: own, numbers: packed, done: 0 };
			queue.writeBuffer( this.coming, 0, packed );

		} else this.told( packed );

	}

	/** Says how the levels lie that are asked from now on. */
	private told( numbers: Float32Array ): void {

		this.packed = numbers;
		this.kit.device.queue.writeBuffer( this.numbers, 0, numbers );

	}

	private drop(): void {

		for ( const { bands, of } of this.ones ) for ( const b of [ ...bands, ...Object.values( of ) ] ) b.destroy();
		this.ones = [];
		this.going = null;

	}

	/** The next picture stands for itself: there is no light now to go on from. */
	forget(): void { this.packed = null; }

	draw(): void {

		const { going, ones, rooms } = this, levels = this.maps.options.levels.length;
		if ( ! going ) {

			this.lands( this.numbers, 0 );
			for ( const one of ones ) this.layer( one, this.numbers, 0, 0, 1 );
			// (each is drawn once)
			this.drop();
			return;

		}
		if ( going.done === 0 ) this.lands( this.coming, 1 );
		const bands = SPREAD * 4 / SHEETS;
		this.layer( ones[ Math.floor( going.done / bands ) ], this.coming, 1, going.done % bands, bands );
		if ( ++ going.done < SPREAD ) return;
		[ rooms[ going.level ], rooms[ levels ] ] = [ rooms[ levels ], rooms[ going.level ] ];
		this.told( going.numbers );
		this.lands( this.numbers, 0 );
		this.drop();

	}

	private viewOf( texture: GpuTexture, layer: number ): { texture: GpuTexture; view: ReturnType<GpuTexture[ 'createView' ]> } { return { texture, view: texture.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } ) }; }

	/** Where the beams land, as the levels lie (0) or as they will (1). */
	private landing( which: 0 | 1 ): ReturnType<Dapples[ 'viewOf' ]> { return this.viewOf( this.picture, ( this.maps.options.levels.length + 1 ) * SHEETS / 4 + which ); }

	private lands( falls: GpuBuffer, which: 0 | 1 ): void {

		this.kit.computing( 'where the sun lands', ( pass ) => this.land.run( pass, { ...this.ground, falls, drawn: this.landing( which ) }, this.maps.options.levels.length * LANDFALL / 8, LANDFALL / 8 ) );

	}

	/** Draws one band of a layer's rows, and with the last what is done with all of them. */
	private layer( { layer, last: was, bands, of }: One, falls: GpuBuffer, which: 0 | 1, band: number, many: number ): void {

		const { maps, before, taps, soft, scratch, picture, share } = this, groups = Math.ceil( this.options.size / 8 ), lands = this.landing( which ), drawn = this.viewOf( picture, layer ), last = this.viewOf( picture, was );
		this.kit.computing( 'dapples', ( pass ) => {

			this.fall.run( pass, { one: bands[ band ], falls, maps: maps.depth, suns: maps.numbers, taps, soft, lands, drawn: scratch[ 0 ] }, groups, groups / many );
			if ( band < many - 1 ) return;
			this.blend.run( pass, { one: of.across, raw: scratch[ 0 ], drawn: scratch[ 1 ] }, groups, groups );
			this.blend.run( pass, { one: of.up, raw: scratch[ 1 ], drawn: share < 1 ? scratch[ 0 ] : drawn }, groups, groups );
			if ( share < 1 ) this.linger.run( pass, { one: of.linger, falls, before, fresh: scratch[ 0 ], last, soft, lands, drawn }, groups, groups );

		} );

	}

	destroy(): void {

		this.drop();
		for ( const one of [ this.picture, ...this.scratch, this.numbers, this.before, this.coming ] ) one.destroy();

	}

}
