// What glows all over, plants and shining water, as many small lights, and the bindings a shader asks them
// with (glows.wgsl).
//
// A patch of glowing skin is one light, the patches of a plant together are one again for what is far from
// it, and so are plants that stand near one another: a tree of lights. A place asks as few as will do: the ground is
// cut into squares, and for each a list is made, by patches where they look large from there, by the handful elsewhere
// (a cut through the tree for each square; Walter et al., Lightcuts, 2005, make one for each pixel). So the work hardly grows
// with how much glows. The lists serve until something else glows or stands elsewhere; how strongly each light glows
// may change with every picture (wax.wgsl).
import type { Bindings, ComputeStep, GpuBuffer, Kit } from '../detail/Gpu.ts';
import type { Vec } from './Directions.ts';
import type { Sway } from './Maps.ts';
import common from './common.wgsl?raw';
import code from './glows.wgsl?raw';
import wax from './wax.wgsl?raw';

export interface SmallLight {
	at: Vec;
	/** what a card gets of it falls off as one over the square of the distance and of this, metres */
	wide: number;
	/** what it brings to a card a metre off on its brightest side, over a white card's brightness times pi */
	light: Vec;
	/** how far the thing it belongs to goes on round it, metres: what that hides of it is told by `sends`; 0 for a flat square of shining water, which hides nothing; for a square of a carpet, of moss, below 0: less what falls on a thing among its leaves, on the mean of its two sides, over `light` and one over how wide that spreads (a hand over it `sends` tells of all that stands there, whether that glows or not) */
	reach: number;
	/** what part of the light goes along a direction ( x, y, z ), as so much of 1, x, y, z, xy, yz, xz, y² - 1/3, x² - z²; below 0 none does */
	sends: readonly number[];
	/** what it is on (common.wgsl): that says how it waxes and wanes */
	kind: number;
	/** which thing it belongs to (`glowingAs`): that one is not lit by it, but is seen as bright as its own light makes it */
	copy: number;
	/** the smaller lights it is made of, for what is near */
	parts?: readonly SmallLight[];
}

/** How wide a square of the ground is, metres; from how many times its own width on a light serves for its parts; the most to a list (glows.wgsl); the
 * widest a ray through the air asks, which may pass one close by, metres. */
const SQUARE = 0.4, ENOUGH = 2, MOST = 192, ALONG = 1;
/** Numbers to a light, and before the first list. */
const ROW = 12, HEAD = 8;

export class Glows {

	readonly any: boolean;
	readonly code = code;
	readonly bindings: Bindings;
	/** the most any of them brings to a card that touches it */
	readonly brightest: number;
	private readonly count: number;
	private readonly steady: GpuBuffer;
	private readonly now: GpuBuffer;
	private readonly lists: GpuBuffer;
	private readonly step: ComputeStep;

	constructor( private readonly kit: Kit, glows: readonly SmallLight[], private readonly sway: Sway ) {

		const all: SmallLight[] = [], roots = joined( glows ), first = new Map<SmallLight, number>(), take = ( g: SmallLight ) => {

			first.set( g, all.push( g ) - 1 );
			g.parts?.forEach( take );

		};
		roots.forEach( take );
		this.any = glows.length > 0;
		this.count = all.length;
		this.brightest = all.reduce( ( most, { light, wide } ) => Math.max( most, Math.max( ...light ) / Math.max( wide, 0.02 ) ** 2 ), 0 );
		const packed = new Float32Array( Math.max( 1, all.length ) * ROW ), whole = new Uint32Array( packed.buffer );
		all.forEach( ( { at, wide, light, reach, sends, kind, copy }, i ) => {

			packed.set( [ ...at, wide, ...light, reach ], i * ROW );
			// (halved: a byte tells of numbers from - 1 to 1)
			whole.set( [ bytes( sends.slice( 0, 4 ) ), bytes( sends.slice( 4, 8 ) ), bytes( sends.slice( 8 ) ), ( kind & 255 | copy << 8 ) >>> 0 ], i * ROW + 8 );

		} );
		this.steady = kit.filled( 'what glows, on the whole', packed );
		this.now = kit.filled( 'what glows', packed );
		this.lists = kit.filled( 'what glows, square by square', listed( glows, roots, ( g ) => first.get( g )! ) );
		this.bindings = { glows: this.now, glowLists: this.lists };
		this.step = kit.compute( 'what glows waxes and wanes', common + sway.code + wax );

	}

	/** How strongly each glows at this moment. */
	wax(): void {

		if ( this.any ) this.kit.computing( 'what glows waxes and wanes', ( pass ) => this.step.run( pass, { steady: this.steady, glows: this.now, ...this.sway.bindings }, Math.ceil( this.count / 64 ) ) );

	}

	destroy(): void {

		for ( const one of [ this.steady, this.now, this.lists ] ) one.destroy();

	}

}

const bits = new Uint32Array( 2 ), floats = new Float32Array( bits.buffer );
/** A number of 16 bits for the one copy of a thing that stands at a place (common.wgsl has it too). */
export function copyAt( x: number, z: number ): number {

	floats.set( [ x, z ] );
	return Math.max( ( bits[ 0 ] ^ Math.imul( bits[ 1 ], 2654435761 ) ) >>> 16, 1 );

}

/** The same in one byte, to tell a thing that glows from its neighbours: 1 to 254; all that is a carpet is 255 (common.wgsl). */
export const glowingAs = ( copy: number ) => 1 + copy % 254, CARPET = 255;

const bytes = ( numbers: readonly number[] ) => numbers.reduce( ( all, n, i ) => all | ( Math.round( Math.max( - 1, Math.min( 1, n / 2 ) ) * 127 ) & 255 ) << 8 * i, 0 ) >>> 0;

/** Lights that lie near one another as one, and that again with its neighbours, up to one for each kind of thing. What it is made of are its `parts`. */
function joined( glows: readonly SmallLight[] ): SmallLight[] {

	const kinds = new Map<string, SmallLight[]>();
	for ( const g of glows ) {

		const kind = `${ g.kind } ${ g.copy === CARPET } ${ Math.sign( g.reach ) }`;
		kinds.set( kind, [ ...kinds.get( kind ) ?? [], g ] );

	}
	return [ ...kinds.values() ].map( tree );

}

function tree( glows: readonly SmallLight[] ): SmallLight {

	if ( glows.length === 1 ) return glows[ 0 ];
	// (cut in the middle of the way it is longest)
	const ends = [ 0, 1, 2 ].map( ( a ) => glows.reduce( ( [ low, high ], { at } ) => [ Math.min( low, at[ a ] ), Math.max( high, at[ a ] ) ], [ Infinity, - Infinity ] ) ), longest = ends.reduce( ( most, [ low, high ], a ) => high - low > ends[ most ][ 1 ] - ends[ most ][ 0 ] ? a : most, 0 );
	const along = [ ...glows ].sort( ( a, b ) => a.at[ longest ] - b.at[ longest ] ), middle = ( ends[ longest ][ 0 ] + ends[ longest ][ 1 ] ) / 2, half = Math.min( Math.max( along.findIndex( ( { at } ) => at[ longest ] > middle ), 1 ), glows.length - 1 );
	return together( [ tree( along.slice( 0, half ) ), tree( along.slice( half ) ) ] );

}

/** Several lights as one: where they are on the whole, as wide as they lie apart, and sending what they send together. */
function together( parts: readonly SmallLight[] ): SmallLight {

	const much = parts.map( ( { light } ) => 0.2126 * light[ 0 ] + 0.7152 * light[ 1 ] + 0.0722 * light[ 2 ] ), whole = Math.max( much.reduce( ( a, b ) => a + b, 0 ), 1e-12 ), mean = ( of: ( g: SmallLight ) => number ) => parts.reduce( ( sum, g, i ) => sum + of( g ) * much[ i ] / whole, 0 );
	const at = [ 0, 1, 2 ].map( ( a ) => mean( ( g ) => g.at[ a ] ) ) as unknown as Vec, [ { kind, copy, reach } ] = parts, off = ( g: SmallLight ) => Math.hypot( ...at.map( ( v, a ) => v - g.at[ a ] ) );
	return {
		at, kind,
		// (a flat disc's light falls off by one over the square of the distance and of its half width, and that is twice the mean square of how far its parts lie from its middle)
		wide: Math.sqrt( mean( ( g ) => g.wide ** 2 + 2 * off( g ) ** 2 ) ),
		light: [ 0, 1, 2 ].map( ( c ) => parts.reduce( ( sum, { light } ) => sum + light[ c ], 0 ) ) as unknown as Vec,
		reach: reach > 0 ? Math.max( ...parts.map( ( g ) => g.reach + off( g ) ) ) : mean( ( g ) => g.reach ),
		sends: parts[ 0 ].sends.map( ( _, k ) => mean( ( g ) => g.sends[ k ] ) ),
		// (it is no one thing's own light: from where one of them stands it is always asked by its parts)
		copy: copy === CARPET ? CARPET : 0,
		parts,
	};

}

/** The lists of all squares as glows.wgsl reads them: every light that counts anywhere is in each, by the handful or by its parts. */
function listed( glows: readonly SmallLight[], roots: readonly SmallLight[], numberOf: ( g: SmallLight ) => number ): Uint32Array {

	// (the squares cover all places from which a single thing looks large. A place outside is no nearer to anything than the square of the edge that lies nearest to it, and asks as that does)
	const edge = ( side: 1 | - 1, axis: 0 | 2 ) => glows.reduce( ( most, g ) => Math.max( most, side * g.at[ axis ] + ENOUGH * g.wide + SQUARE ), glows.length > 0 ? - Infinity : SQUARE );
	const corner = [ - edge( - 1, 0 ), - edge( - 1, 2 ) ], across = [ edge( 1, 0 ), edge( 1, 2 ) ].map( ( e, a ) => Math.ceil( ( e - corner[ a ] ) / SQUARE ) );
	const from: number[] = [], lights: number[] = [], add = ( parted: ( g: SmallLight, scale: number ) => boolean ) => {

		let scale = 1, list: SmallLight[];
		const cut = ( g: SmallLight ): SmallLight[] => g.parts && parted( g, scale ) ? g.parts.flatMap( cut ) : [ g ];
		do {

			list = roots.flatMap( cut );
			scale *= 0.8;

		} while ( list.length > MOST );
		from.push( HEAD + 2 * across[ 0 ] * across[ 1 ] + lights.length, list.length );
		for ( const g of list ) lights.push( numberOf( g ) );

	}, single = new Set( glows );
	add( ( g, scale ) => ! single.has( g ) && g.wide * scale > ALONG );
	for ( let z = 0; z < across[ 1 ]; z ++ ) for ( let x = 0; x < across[ 0 ]; x ++ ) {

		// (and half a square round it: chance sends a place to its neighbours' lists too)
		const middle = [ corner[ 0 ] + ( x + 0.5 ) * SQUARE, corner[ 1 ] + ( z + 0.5 ) * SQUARE ], off = ( g: SmallLight ) => Math.hypot( ...[ 0, 1 ].map( ( a ) => Math.max( 0, Math.abs( g.at[ a * 2 ] - middle[ a ] ) - SQUARE ) ) );
		add( ( g, scale ) => off( g ) < ENOUGH * scale * g.wide );

	}
	const out = new Uint32Array( HEAD + 2 * across[ 0 ] * across[ 1 ] + lights.length );
	new Float32Array( out.buffer ).set( [ ...corner, SQUARE ] );
	out.set( [ ...across, from[ 0 ], from[ 1 ], 0, ...from.slice( 2 ) ], 3 );
	out.set( lights, HEAD + 2 * across[ 0 ] * across[ 1 ] );
	return out;

}
