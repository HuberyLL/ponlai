// Fires and lamps: flames that send light to every side, with twelve maps of what stands round each, six of
// what is thin and six of what is thick, and the bindings a shader asks them with (lamps.wgsl).
//
// A wood's trees are far from most of its lamps, so what a side's maps draw is chosen once for a lamp, and
// serves as long as it burns there. How bright it is and where in its flame the light lies may change with
// every picture (`burn`). The maps are drawn once, of things at rest: a flame that wanders a hand's breadth is
// asked for through the same ones, and what the wind moves is found where it rests (lamps.wgsl).
import { TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit, type RenderStep } from '../detail/Gpu.ts';
import { along, type Vec } from './Directions.ts';
import { EVERYTHING, STILL, type Casters, type Fine, type LampSide, type Plane } from './Maps.ts';
import common from './common.wgsl?raw';
import code from './lamps.wgsl?raw';
import depth from './lampdepth.wgsl?raw';
import finely from './lampfinely.wgsl?raw';
import wiped from './wiped.wgsl?raw';

export interface Lamp {
	/** places strewn over all that shines, and what part of the light each stands for */
	places: readonly { at: Vec; share: number }[];
	/** what the whole of it brings to a card a metre off to the side, over a white card's brightness times pi */
	light: Vec;
	/** how much of that a card straight over it gets */
	top: number;
	/** from how many spots in it maps are drawn of what stands round it: one for a torch, that stands clear of all it lights; a dozen or more for a fire on the ground (lamps.wgsl); and how many texels across a side's map is, a power of two */
	eyes?: number;
	size?: number;
	/** the way to each of its places is followed, however many eyes it has, so that what stands before a part of it takes that part of its light and no more: for what hangs in the air or lies close round a thing. (A fire among grass would shine through it) */
	follows?: boolean;
	/** it goes with something that never stays, a body that burns: it stays the same lamp wherever it has gone. What things pass on to one another knows nothing of it, for it would be long gone when that has gone round */
	goes?: boolean;
	/** how many times what it sends on the whole each place sends just now, where it flickers. What falls on a thing from it goes with that; what things pass on to one another takes many pictures to go round, and knows only `light` */
	now?: readonly number[];
}

/** The most places and eyes all lamps have together (lamps.wgsl, and `fitted`), the texels across a layer of maps, the nearest that is drawn and how far off things still cast shade, metres. */
const PLACES = 128, EYES = 64, PAGE = 2048, NEAR = 0.002, REACH = 30, STRIDE = 256;
/** Numbers to a place and to an eye (lamps.wgsl). */
const PLACE = 12, EYE = 8;
/** An eye's maps: six for what is thin, six for what is thick. */
const SIDES = 12;
/** Where the corners go of what `fine` draws. */
const FINELY = common + finely;
/** So far may a flame's light wander while what stands round it stays chosen, metres; half as far while its maps serve. */
const SLACK = 0.3;

/** Six maps that lie one after another: how many texels across each is, and where the first lies among those of its size. */
interface Six { size: number; layer: number; first: number }
/** An eye, and where it keeps what it sees: the thin things, and the thick ones half as wide; `due`: they are to be drawn. */
interface Eye { lamp: number; at: Vec; thin: Six; thick: Six; due: boolean }

export class Lamps {

	readonly code = code;
	readonly bindings: Bindings;
	/** the same for whoever asks what they send on the whole */
	private readonly lasting: Bindings;
	private lamps: readonly Lamp[];
	private readonly depth: GpuTexture;
	private readonly layers: number;
	private readonly numbers: GpuBuffer;
	private readonly whole: GpuBuffer;
	private readonly each: GpuBuffer;
	private readonly step: RenderStep;
	private readonly wipe: RenderStep;
	private readonly eyes: Eye[] = [];
	/** which of its lamp's eyes sees for each place, lamp by lamp */
	private readonly whose: number[][];
	/** what stands on each side of each lamp, and round where that was chosen */
	private readonly round = new Map<string, { instances: GpuBuffer }>();
	private readonly chosen: Vec[];

	constructor( private readonly kit: Kit, private readonly casters: Casters, asked: readonly Lamp[] ) {

		const lamps = this.lamps = fitted( asked ), taken = new Map<number, Six[]>();
		const six = ( size: number ): Six => {

			const own = taken.get( size ) ?? [], one = { size, layer: 0, first: own.length * 6 };
			taken.set( size, [ ...own, one ] );
			return one;

		};
		this.whose = lamps.map( ( lamp, i ) => {

			const { size = 512 } = lamp, { eyes, whose } = eyesOf( lamp );
			for ( const at of eyes ) this.eyes.push( { lamp: i, at, thin: six( size ), thick: six( size / 2 ), due: true } );
			return whose;

		} );
		// (the maps of one size lie together, as many to a layer as there is room for)
		let layers = 0;
		for ( const [ size, sixes ] of taken ) {

			for ( const one of sixes ) one.layer = layers;
			layers += Math.ceil( sixes.length * 6 / ( PAGE / size ) ** 2 );

		}
		this.layers = layers;
		this.numbers = kit.uniform( 'lamps', new Float32Array( 4 + PLACES * PLACE + EYES * EYE ) );
		this.whole = kit.uniform( 'lamps, on the whole', new Float32Array( 4 + PLACES * PLACE + EYES * EYE ) );
		this.each = kit.uniform( 'lamps, side by side', new Float32Array( Math.max( 1, this.eyes.length ) * SIDES * STRIDE / 4 ) );
		this.depth = kit.texture( 'lamps, what stands round them', 'depth32float', layers ? [ PAGE, PAGE, layers ] : [ 4, 4, 1 ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.chosen = lamps.map( ( lamp ) => roundOf( lamp ).middle );
		this.step = kit.render( 'lamps', common + STILL.code + depth, { fragment: null, buffers: [ ...casters.layout ], primitive: { cullMode: 'none' }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } );
		this.wipe = kit.render( 'lamps, wiped', wiped, { fragment: null, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' } } );
		this.bindings = { lamps: this.numbers, lampMaps: this.depth };
		this.lasting = { lamps: this.whole, lampMaps: this.depth };
		this.write();

	}

	get any(): boolean {

		return this.lamps.length > 0;

	}

	/** The lamps as they shine on the whole. */
	get steady(): { any: boolean; code: string; bindings: Bindings } {

		return { any: this.any, code: this.code, bindings: this.lasting };

	}

	/** the most their light brings to a card that faces it, a quarter of a metre off */
	get brightest(): number {

		return 16 * Math.max( 0, ...this.lamps.flatMap( ( l ) => l.light ) );

	}

	/** Whether these lamps are the same ones, however they burn now: then `burn` is enough. */
	are( asked: readonly Lamp[] ): boolean {

		const lamps = fitted( asked );
		return lamps.length === this.lamps.length && lamps.every( ( l, i ) => {

			const own = this.lamps[ i ];
			return l.places.length === own.places.length && l.eyes === own.eyes && l.size === own.size && l.goes === own.goes && ( l.goes || l.places.every( ( p, k ) => apart( p.at, own.places[ k ].at ) < SLACK / 2 ) );

		} );

	}

	/** The same lamps a moment later: how bright, and where in the flame the light lies. */
	burn( asked: readonly Lamp[] ): void {

		const lamps = this.lamps = fitted( asked );
		let i = 0;
		lamps.forEach( ( lamp, l ) => {

			// (from where it stands now, if it has gone further than its maps serve)
			for ( const at of centres( lamp, this.whose[ l ] ) ) {

				const eye = this.eyes[ i ++ ];
				if ( apart( eye.at, at ) > SLACK / 2 ) Object.assign( eye, { at, due: true } );

			}
			const { middle } = roundOf( lamp );
			if ( apart( middle, this.chosen[ l ] ) <= SLACK ) return;
			this.chosen[ l ] = middle;
			for ( let side = 0; side < SIDES; side ++ ) this.round.delete( `${ l } ${ side }` );

		} );
		this.write();

	}

	private write(): void {

		const packed = new Float32Array( 4 + PLACES * PLACE + EYES * EYE ), whole = new Uint32Array( packed.buffer ), flickers: [ from: number, by: number ][] = [], gone: number[] = [], sides = new Float32Array( Math.max( 1, this.eyes.length ) * SIDES * STRIDE / 4 );
		let place = 0, firstEye = 0;
		packed.set( [ 0, NEAR, PAGE ] );
		this.lamps.forEach( ( lamp, l ) => {

			const gap = gapOf( lamp ), whose = this.whose[ l ];
			lamp.places.forEach( ( { at, share }, i ) => {

				const o = 4 + place ++ * PLACE;
				packed.set( [ ...at, lamp.top, ...lamp.light.map( ( c ) => c * share ), gap ], o );
				whole[ o + 8 ] = firstEye + whose[ i ];
				if ( lamp.now ) flickers.push( [ o + 4, lamp.now[ i ] ] );
				if ( lamp.goes ) gone.push( o + 4 );

			} );
			firstEye += Math.max( ...whose ) + 1;

		} );
		whole[ 0 ] = place;
		this.eyes.forEach( ( { lamp, at, thin, thick }, i ) => {

			const o = 4 + PLACES * PLACE + i * EYE;
			packed.set( [ ...at, thin.size ], o );
			whole.set( [ thin.layer, thin.first ], o + 4 );
			whole.set( [ thick.layer << 16 | thick.first, ( this.lamps[ lamp ].eyes ?? 1 ) > 1 && ! this.lamps[ lamp ].follows ? 0 : 1 ], o + 6 );
			for ( let side = 0; side < SIDES; side ++ ) {

				// (a side's picture leaves a texel free all round, so that what is read beside its edge is its own)
				const e = ( i * SIDES + side ) * STRIDE / 4, { size } = side < 6 ? thin : thick;
				sides.set( [ ...at, NEAR, 0, side % 2 ? - 1 : 1, 1 - 2 / size, 2 / size ], e );
				new Uint32Array( sides.buffer )[ e + 4 ] = side % 6 >> 1;
				sides[ e + 8 ] = side < 6 ? 0 : 1;

			}

		} );
		const lasting = packed.slice();
		for ( const o of gone ) lasting.fill( 0, o, o + 3 );
		this.kit.device.queue.writeBuffer( this.whole, 0, lasting );
		for ( const [ from, by ] of flickers ) for ( let c = from; c < from + 3; c ++ ) packed[ c ] *= by;
		this.kit.device.queue.writeBuffer( this.numbers, 0, packed );
		this.kit.device.queue.writeBuffer( this.each, 0, sides );

	}

	/** What stands round them has changed: all is to be drawn anew. */
	forget(): void {

		this.round.clear();
		for ( const eye of this.eyes ) eye.due = true;

	}

	/** Draws what stands round every eye that has not seen it yet. */
	draw(): void {

		if ( ! this.eyes.some( ( eye ) => eye.due ) ) return;
		const tiles = this.eyes.flatMap( ( eye, i ) => Array.from( { length: SIDES }, ( _, side ) => {

			const { size, layer, first } = side < 6 ? eye.thin : eye.thick, n = PAGE / size, k = first + side % 6;
			return { eye, side, size, one: i * SIDES + side, layer: layer + Math.floor( k / n ** 2 ), x: k % n * size, y: Math.floor( k / n ) % n * size };

		} ) );
		const { fine } = this.casters;
		if ( fine?.lamps ) this.finely( fine, tiles.filter( ( { eye } ) => eye.due ) );
		else for ( let layer = 0; layer < this.layers; layer ++ ) {

			const all = tiles.filter( ( t ) => t.layer === layer ), due = all.filter( ( { eye } ) => eye.due ), some = due.length < all.length;
			if ( due.length > 0 ) this.kit.submit( 'round a lamp', ( encoder ) => {

				const pass = encoder.beginRenderPass( { label: 'round a lamp', colorAttachments: [], depthStencilAttachment: { view: this.depth.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } ), depthLoadOp: some ? 'load' : 'clear', depthStoreOp: 'store', depthClearValue: 0 } } );
				for ( const { eye, side, size, one, x, y } of due ) {

					pass.setViewport( x, y, size, size, 0, 1 );
					if ( some ) {

						this.wipe.set( pass, {} );
						pass.draw( 3 );

					}
					this.step.set( pass, { one: { buffer: this.each, offset: one * STRIDE, size: 32 }, materials: this.casters.materials } );
					this.casters.draw( pass, this.standing( eye.lamp, side ) );

				}
				pass.end();

			} );

		}
		for ( const eye of this.eyes ) eye.due = false;

	}

	/** Draws some of the maps with what `fine` has, which is all there is where it has any. */
	private finely( fine: Fine, tiles: readonly { eye: Eye; side: number; size: number; one: number; layer: number; x: number; y: number }[] ): void {

		const { kit } = this;
		for ( let n = 0; n < tiles.length; n += fine.together ) kit.submit( 'round a lamp', ( encoder ) => {

			const some = tiles.slice( n, n + fine.together );
			fine.round( encoder, some.map( ( { eye: { at }, side, size } ): LampSide => {

				// (as lampdepth.wgsl has it)
				const axis = side % 6 >> 1, way = side % 2 ? - 1 : 1, wide = 1 - 2 / size, matrix = Array<number>( 16 ).fill( 0 );
				for ( const [ row, from, by ] of [ [ 0, ( axis + 1 ) % 3, wide ], [ 1, ( axis + 2 ) % 3, - wide ], [ 3, axis, way ] ] ) {

					matrix[ from * 4 + row ] = by;
					matrix[ 12 + row ] = - by * at[ from ];

				}
				matrix[ 14 ] = NEAR;
				return { at, planes: sidePlanes( at, 0, side % 6 ), matrix, size, thick: side >= 6 };

			} ) );
			some.forEach( ( { layer, one, size, x, y }, k ) => {

				const pass = encoder.beginRenderPass( { label: 'round a lamp', colorAttachments: [], depthStencilAttachment: { view: this.depth.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } ), depthLoadOp: 'load', depthStoreOp: 'store' } } );
				pass.setViewport( x, y, size, size, 0, 1 );
				this.wipe.set( pass, {} );
				pass.draw( 3 );
				fine.side( pass, k, FINELY, { one: { buffer: this.each, offset: one * STRIDE, size: 48 } } );
				pass.end();

			} );

		} );

	}

	/** What stands on one side of a lamp: thin things on the first six, thick ones on the others. */
	private standing( lamp: number, side: number ): { instances: GpuBuffer } {

		const key = `${ lamp } ${ side }`;
		if ( ! this.round.has( key ) ) {

			const { middle, reach } = roundOf( this.lamps[ lamp ] );
			this.round.set( key, this.casters.list( sidePlanes( middle, reach + SLACK, side % 6 ), EVERYTHING, side >= 6 ? 'thick' : 'thin' ) );

		}
		return this.round.get( key )!;

	}

	destroy(): void {

		for ( const one of [ this.depth, this.numbers, this.whole, this.each ] ) one.destroy();

	}

}

const apart = ( a: Vec, b: Vec ) => Math.hypot( ...along( a, b, - 1 ) );

/** The same lamps so that all have room: where they are too many, each is told by fewer places and seen from by fewer eyes, and sends as much as before. (Past as many as there are eyes the last ones light nothing) */
function fitted( asked: readonly Lamp[] ): readonly Lamp[] {

	const lamps = asked.slice( 0, EYES ), looks = ( { eyes = 1, places }: Lamp ) => Math.min( eyes, places.length ), sum = <T>( all: readonly T[], of: ( one: T ) => number ) => all.reduce( ( n, one ) => n + of( one ), 0 );
	const places = sum( lamps, ( l ) => l.places.length ), eyes = sum( lamps, looks );
	if ( lamps.length === asked.length && places <= PLACES && eyes <= EYES ) return asked;
	// (one for each, and an even part of what is left)
	const part = ( own: number, whole: number, most: number ) => whole <= most ? own : 1 + Math.floor( ( own - 1 ) * ( most - lamps.length ) / ( whole - lamps.length ) );
	return lamps.map( ( lamp ) => {

		const many = lamp.places.length, left = part( many, places, PLACES ), kept = Array.from( { length: left }, ( _, i ) => Math.floor( ( i + 0.5 ) * many / left ) ), own = kept.map( ( i ) => lamp.places[ i ] );
		const more = sum( lamp.places, ( p ) => p.share ) / Math.max( sum( own, ( p ) => p.share ), 1e-9 );
		return { ...lamp, places: own.map( ( { at, share } ) => ( { at, share: share * more } ) ), now: lamp.now && kept.map( ( i ) => lamp.now![ i ] ), eyes: part( looks( lamp ), eyes, EYES ) };

	} );

}

/** The middle of a lamp's places and how far the furthest lies from it. */
function roundOf( { places }: Lamp ): { middle: Vec; reach: number } {

	const middle = middleOf( places.map( ( { at } ) => ( { at, share: 1 } ) ) );
	return { middle, reach: Math.max( ...places.map( ( p ) => apart( p.at, middle ) ) ) };

}

function middleOf( places: Lamp[ 'places' ] ): Vec {

	const whole = places.reduce( ( s, p ) => s + p.share, 0 );
	return [ 0, 1, 2 ].map( ( a ) => places.reduce( ( s, p ) => s + p.at[ a ] * p.share, 0 ) / whole ) as unknown as Vec;

}

/** The middles of a lamp's groups of places; `whose`: the group of each. */
function centres( { places }: Lamp, whose: readonly number[] ): Vec[] {

	return Array.from( { length: Math.max( ...whose ) + 1 }, ( _, i ) => middleOf( places.filter( ( __, k ) => whose[ k ] === i ) ) );

}

/** Shares a lamp's places out among its eyes, each to the nearest, and stands each eye in the middle of its own. */
function eyesOf( lamp: Lamp ): { eyes: Vec[]; whose: number[] } {

	const { places } = lamp, count = Math.min( lamp.eyes ?? 1, places.length ), nearest = ( eyes: Vec[] ) => places.map( ( p ) => eyes.reduce( ( best, e, i ) => apart( e, p.at ) < apart( eyes[ best ], p.at ) ? i : best, 0 ) );
	// (each new one begins where the places lie furthest from all there are)
	let eyes: Vec[] = [ middleOf( places ) ];
	while ( eyes.length < count ) eyes.push( places.reduce( ( far, p ) => Math.min( ...eyes.map( ( e ) => apart( e, p.at ) ) ) > Math.min( ...eyes.map( ( e ) => apart( e, far.at ) ) ) ? p : far ).at );
	for ( let round = 0; round < 8; round ++ ) {

		const whose = nearest( eyes ), used = [ ...new Set( whose ) ].sort( ( a, b ) => a - b );
		eyes = centres( lamp, whose.map( ( w ) => used.indexOf( w ) ) );

	}
	const whose = nearest( eyes ), used = [ ...new Set( whose ) ].sort( ( a, b ) => a - b ), own = whose.map( ( w ) => used.indexOf( w ) );
	return { eyes: centres( lamp, own ), whose: own };

}

/** How far a place lies from its nearest neighbour, a mean. */
function gapOf( { places }: Lamp ): number {

	return places.length < 2 ? 0 : places.reduce( ( s, p ) => s + Math.min( ...places.filter( ( q ) => q !== p ).map( ( q ) => apart( p.at, q.at ) ) ), 0 ) / places.length;

}

/** What any place within `reach` of the middle sees on one side: axis by axis, each to its positive and its negative. */
function sidePlanes( middle: Vec, reach: number, side: number ): Plane[] {

	const axis = side >> 1, way = side % 2 ? - 1 : 1, h = Math.SQRT1_2;
	const plane = ( n: number[], off: number ): Plane => [ n[ 0 ], n[ 1 ], n[ 2 ], off - n[ 0 ] * middle[ 0 ] - n[ 1 ] * middle[ 1 ] - n[ 2 ] * middle[ 2 ] ];
	const toward = ( along: number, aside = 0, other = 0 ) => [ 0, 1, 2 ].map( ( a ) => a === axis ? way * along : a === ( axis + 1 ) % 3 ? aside : other );
	return [
		plane( toward( 1 ), reach ), plane( toward( - 1 ), REACH ),
		// (a hair wider than a quarter turn: the map's free texel)
		...[ - h, h ].flatMap( ( s ) => [ plane( toward( h, s ), 2 * h * reach + 0.1 ), plane( toward( h, 0, s ), 2 * h * reach + 0.1 ) ] ),
	];

}
