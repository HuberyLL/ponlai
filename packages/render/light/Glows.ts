// What glows all over, plants and shining water, as many small lights, and the bindings a shader asks them
// with (glows.wgsl).
//
// A patch of glowing skin is one light, and the patches of a plant together are one again for what is far from
// it: a tree of lights. A place asks as few as will do: the ground is cut into squares, and for each a list is
// made, by patches where they look large from there, by the handful elsewhere (a cut through the tree for each
// square; Walter et al., Lightcuts, 2005, make one for each pixel). The lists serve until something else glows
// or stands elsewhere; how strongly each light glows may change with every picture (wax.wgsl).
import type { Bindings, ComputeStep, GpuBuffer, Kit } from './Gpu.ts';
import type { Vec } from './Directions.ts';
import type { Sway } from './Maps.ts';
import common from './common.wgsl?raw';
import code from './glows.wgsl?raw';
import wax from './wax.wgsl?raw';

export interface Glow {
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
	parts?: readonly Glow[];
}

/** How wide a square of the ground is, metres; from how many times its own width on a light serves for its parts; the most to a list (glows.wgsl). */
const SQUARE = 0.4, ENOUGH = 3, MOST = 384;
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

	constructor( private readonly kit: Kit, glows: readonly Glow[], private readonly sway: Sway ) {

		const all: Glow[] = [], first = new Map<Glow, number>(), take = ( g: Glow ) => {

			first.set( g, all.push( g ) - 1 );
			g.parts?.forEach( take );

		};
		glows.forEach( take );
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
		this.lists = kit.filled( 'what glows, square by square', listed( glows, ( g ) => first.get( g )! ) );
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

/** The lists of all squares as glows.wgsl reads them: every light that counts anywhere is in each, whole or by its parts. */
function listed( glows: readonly Glow[], numberOf: ( g: Glow ) => number ): Uint32Array {

	if ( glows.length > MOST ) throw new Error( `light: ${ glows.length } things glow, ${ MOST } are allowed` );
	// (the squares cover all places from which something looks large)
	const edge = ( side: 1 | - 1, axis: 0 | 2 ) => Math.max( SQUARE, ...glows.map( ( g ) => side * g.at[ axis ] + ENOUGH * g.wide + SQUARE ) );
	const corner = [ - edge( - 1, 0 ), - edge( - 1, 2 ) ], across = [ edge( 1, 0 ), edge( 1, 2 ) ].map( ( e, a ) => Math.ceil( ( e - corner[ a ] ) / SQUARE ) );
	const from: number[] = [], lights: number[] = [], add = ( list: readonly Glow[] ) => {

		from.push( HEAD + 2 * across[ 0 ] * across[ 1 ] + lights.length, list.length );
		for ( const g of list ) lights.push( numberOf( g ) );

	};
	add( glows );
	for ( let z = 0; z < across[ 1 ]; z ++ ) for ( let x = 0; x < across[ 0 ]; x ++ ) {

		// (and half a square round it: chance sends a place to its neighbours' lists too)
		const middle = [ corner[ 0 ] + ( x + 0.5 ) * SQUARE, corner[ 1 ] + ( z + 0.5 ) * SQUARE ], off = ( g: Glow ) => Math.hypot( ...[ 0, 1 ].map( ( a ) => Math.max( 0, Math.abs( g.at[ a * 2 ] - middle[ a ] ) - SQUARE ) ) );
		let enough = ENOUGH, list: Glow[];
		const cut = ( g: Glow ): Glow[] => g.parts && off( g ) < enough * g.wide ? g.parts.flatMap( cut ) : [ g ];
		do {

			list = glows.flatMap( cut );
			enough *= 0.8;

		} while ( list.length > MOST );
		add( list );

	}
	const out = new Uint32Array( HEAD + 2 * across[ 0 ] * across[ 1 ] + lights.length );
	new Float32Array( out.buffer ).set( [ ...corner, SQUARE ] );
	out.set( [ ...across, from[ 0 ], from[ 1 ], 0, ...from.slice( 2 ) ], 3 );
	out.set( lights, HEAD + 2 * across[ 0 ] * across[ 1 ] );
	return out;

}
