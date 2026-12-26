// A piece of land as a scene kneads it, and what the ground reads of it before any surface is laid on.
//
// The scene gives heights, the water's level, where people walk, where the wood stands and where water runs,
// and no more. From that follow a place's height over the water, how steep it is, whether it lies low among what
// is round it, and whether rock comes out there: loose ground does not stay on a slope steeper than it can lie,
// so the rock under it shows, and what has come off that lies heaped at its foot.
import { smoothstep } from '../util/noise.ts';
import type { Body } from './Mass.ts';

type Share = ( x: number, z: number ) => number;

/** All of it depends on the place alone, x and z, in metres; shares are 0 to 1. */
export interface Land {
	/** how high the ground lies, metres */
	height( x: number, z: number ): number;
	/** the level of the water, if there is any near, and how high its waves run up over that, metres */
	water?: number;
	waves?: number;
	/** how much a place is walked on, how deep in the wood it is (0 in the open, 1 under close trees), and how strongly
	 * water runs over it */
	walked?: Share;
	wood?: Share;
	washed?: Share;
	/** the kind of rock under it, which comes out where it is too steep for loose ground */
	rock?: string;
	/** what the scene wants there itself, by the name of a surface or of a kind of stone: it comes before the rules */
	asked?: Readonly<Record<string, Share>>;
}

/** Two values of something: at the first there is none, at the second all. The second may be the smaller. */
export type Range = readonly [ number, number ];

export const ramp = ( [ none, all ]: Range, v: number ): number => none < all ? smoothstep( none, all, v ) : 1 - smoothstep( all, none, v );

/** What a place is like. */
export interface Site {
	x: number;
	z: number;
	/** the land's height, and that over the water, metres (far above any where there is none) */
	y: number;
	over: number;
	/** how much it rises in a metre */
	steep: number;
	/** how near the foot of bare rock it is: 1 right below a wall, less beside a rock that stands on the land (Floor.ts) */
	foot: number;
	/** where rock is bare, how high the loose ground at its foot lies, metres; else the land's height */
	level: number;
	/** how far below its surroundings it lies, metres (below 0: above them) */
	low: number;
	walked: number;
	wood: number;
	washed: number;
	/** how much of what the waves carry they have left there (Floor.ts) */
	drift: number;
}

export const site = (): Site => ( { x: 0, z: 0, y: 0, over: 0, steep: 0, foot: 0, level: 0, low: 0, walked: 0, wood: 0, washed: 0, drift: 0 } );

/** Where something lies: how much there is of it by each of the things a place is, all of them multiplied. */
export type Where = Partial<Readonly<Record<keyof Site, Range>>>;

export function share( where: Where, at: Site ): number {

	let s = 1;
	for ( const k in where ) s *= ramp( where[ k as keyof Site ]!, at[ k as keyof Site ] );
	return s;

}

// (a tile of it: 16 points, and those round them; and how many of them are kept)
const SIDE = 18, TILES = 4096;

/** Values of the places of a land, read on a lattice of the world as they are asked for and evened out between its points: by a
 * curve that has no bend at them, since a side light shows the smallest. */
class Lattice {

	private readonly every: number;
	private readonly kept: number;
	private readonly fill: ( x: number, z: number, out: Float32Array, at: number ) => void;
	private readonly tiles = new Map<number, Float32Array>();

	constructor( every: number, kept: number, fill: ( x: number, z: number, out: Float32Array, at: number ) => void ) {

		this.every = every;
		this.kept = kept;
		this.fill = fill;

	}

	at( x: number, z: number, out: Float64Array ): void {

		const u = x / this.every, v = z / this.every, i = Math.round( u ), j = Math.round( v ), I = i >> 4, J = j >> 4, id = I * 65536 + J, { kept } = this;
		let t = this.tiles.get( id );
		if ( ! t ) {

			if ( this.tiles.size >= TILES ) this.tiles.clear();
			this.tiles.set( id, t = this.tile( I, J ) );

		}
		// (of the point nearest to it and those round that, each by a square's curve)
		const o = ( ( i & 15 ) + ( j & 15 ) * SIDE ) * kept, f = u - i, g = v - j, a = 0.5 * ( 0.5 - f ) ** 2, c = 0.5 * ( 0.5 + f ) ** 2, b = 1 - a - c, p = 0.5 * ( 0.5 - g ) ** 2, r = 0.5 * ( 0.5 + g ) ** 2, q = 1 - p - r;
		for ( let k = 0; k < kept; k ++ ) {

			const l = o + k, m = l + SIDE * kept, n = m + SIDE * kept, d = 2 * kept;
			out[ k ] = p * ( a * t[ l ] + b * t[ l + kept ] + c * t[ l + d ] ) + q * ( a * t[ m ] + b * t[ m + kept ] + c * t[ m + d ] ) + r * ( a * t[ n ] + b * t[ n + kept ] + c * t[ n + d ] );

		}

	}

	private tile( I: number, J: number ): Float32Array {

		const t = new Float32Array( SIDE * SIDE * this.kept );
		for ( let j = 0; j < SIDE; j ++ ) for ( let i = 0; i < SIDE; i ++ ) this.fill( ( I * 16 + i - 1 ) * this.every, ( J * 16 + j - 1 ) * this.every, t, ( i + j * SIDE ) * this.kept );
		return t;

	}

}

/** The sites of a land: its slopes and shares ten to a metre, what lies round a place three to a metre. */
export class Sites {

	readonly land: Land;
	private readonly holds: Range;
	private readonly near: Lattice;
	private readonly wide: Lattice;
	private readonly read = new Float64Array( 5 );

	/** `holds`: the slope, metres a metre, up to which the ground lies, and that at which none does. `apart`: how far
	 * from each other the places are that will be asked, metres: what lies between them is looked at no more closely. */
	constructor( land: Land, holds: Range, apart = 0 ) {

		this.land = land;
		this.holds = holds;
		const steep = ( x: number, z: number, e: number ): number => Math.hypot( land.height( x + e, z ) - land.height( x - e, z ), land.height( x, z + e ) - land.height( x, z - e ) ) / 2 / e;
		this.near = new Lattice( Math.max( 0.1, apart / 2 ), 5, ( x, z, out, at ) => {

			out[ at ] = steep( x, z, 0.15 );
			out[ at + 1 ] = land.walked?.( x, z ) ?? 0;
			out[ at + 2 ] = land.wood?.( x, z ) ?? 0;
			out[ at + 3 ] = land.washed?.( x, z ) ?? 0;
			out[ at + 4 ] = this.footOf( x, z );

		} );
		// (what falls off a wall lies about as far from it as the wall is high, the most at its foot)
		this.wide = new Lattice( Math.max( 0.3, apart / 2 ), 2, ( x, z, out, at ) => {

			const y = land.height( x, z );
			let foot = 0, round = 0, all = 0;
			for ( let j = - 7; j <= 7; j ++ ) for ( let i = - 7; i <= 7; i ++ ) {

				const d = Math.hypot( i, j ) * 0.3;
				if ( d > 2.1 ) continue;
				const X = x + i * 0.3, Z = z + j * 0.3, up = land.height( X, Z ) - y, w = Math.exp( - d * d / 1.3 );
				round += up * w;
				all += w;
				if ( up > 0.2 ) foot = Math.max( foot, smoothstep( 0.5, 1.7, up / ( d + 0.3 ) ) * Math.min( 1, up ) * ramp( holds, steep( X, Z, 0.15 ) ) );

			}
			// (the mean height round a place has no corners, so it is this that is evened out between the points)
			out[ at ] = foot;
			out[ at + 1 ] = y + round / all;

		} );

	}

	at( x: number, z: number, out: Site ): Site {

		const { land, read } = this;
		out.x = x;
		out.z = z;
		out.y = land.height( x, z );
		out.over = land.water === undefined ? 1e3 : out.y - land.water;
		this.near.at( x, z, read );
		out.steep = read[ 0 ];
		out.walked = read[ 1 ];
		out.wood = read[ 2 ];
		out.washed = read[ 3 ];
		out.level = read[ 4 ];
		this.wide.at( x, z, read );
		out.foot = read[ 0 ];
		out.low = read[ 1 ] - out.y;
		return out;

	}

	/** The land's height where bare rock under a place ends, straight down the slope; its own where the ground holds. */
	private footOf( x: number, z: number ): number {

		const { land } = this, e = 0.15;
		let y = land.height( x, z );
		for ( let k = 0; k < 40; k ++ ) {

			const a = land.height( x + e, z ) - land.height( x - e, z ), b = land.height( x, z + e ) - land.height( x, z - e ), l = Math.hypot( a, b );
			if ( ramp( this.holds, l / 2 / e ) < 0.1 ) break;
			x -= 0.1 * a / l;
			z -= 0.1 * b / l;
			y = Math.min( y, land.height( x, z ) );

		}
		return y;

	}

	/** How far the rock has come out at a site: 0 where the ground holds, 1 where none does. */
	bare( at: Site ): number {

		return ramp( this.holds, at.steep );

	}

}

/** The rock under a land. It lies `deep` metres down where the ground holds and comes up to the land's own shape where none
 * does. How far out of it a point lies is how far it is from those bare places, told up to `reach` metres: so a wall's blocks
 * may stand out before its foot, and the even ground there, close as it is to the rock below, brings none forth. */
export function bedrock( sites: Sites, deep: number, reach: number ): Body {

	const s = site(), STEPS = 6, EVERY = 0.1, wide = Math.ceil( reach / EVERY ), one = new Float64Array( 1 ), grown = new Float64Array( STEPS );
	// the rock's height as far as it is bare, and the height up to which a point lies within each part of the reach of that
	const own = new Lattice( EVERY, 1, ( x, z, out, at ) => { sites.at( x, z, s ); out[ at ] = s.y - ( deep + reach ) * ( 1 - sites.bare( s ) ); } );
	const within = new Lattice( 2 * EVERY, STEPS, ( x, z, out, at ) => {

		out.fill( - Infinity, at, at + STEPS );
		for ( let j = - wide; j <= wide; j ++ ) for ( let i = - wide; i <= wide; i ++ ) {

			const far = ( i * i + j * j ) * EVERY * EVERY;
			if ( far > reach * reach ) continue;
			own.at( x + i * EVERY, z + j * EVERY, one );
			for ( let k = 0; k < STEPS; k ++ ) {

				const r = reach * ( k + 1 ) / STEPS;
				if ( r * r >= far ) out[ at + k ] = Math.max( out[ at + k ], one[ 0 ] + Math.sqrt( r * r - far ) );

			}

		}

	} );
	return ( x, y, z ) => {

		sites.at( x, z, s );
		let low = s.y - deep * ( 1 - sites.bare( s ) );
		if ( y <= low ) return ( y - low ) / Math.hypot( 1, s.steep );
		within.at( x, z, grown );
		for ( let k = 0; k < STEPS; k ++ ) {

			const high = Math.max( low + 1e-3, grown[ k ] );
			if ( y < high ) return reach * ( k + ( y - low ) / ( high - low ) ) / STEPS;
			low = high;

		}
		return reach + y - low;

	};

}
