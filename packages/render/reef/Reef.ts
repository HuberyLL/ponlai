// A whole stretch of sea floor from its shape: the rock grown over, every coral where it lives, the
// sand between with what has broken off.
//
// What grows where follows the light and the slope: tables, antlers and palms on the bright crest,
// balls and plates down the slope, fans and whips where the water comes from, soft things and sponges
// under the ledges, a few in the sand itself. The largest take their places first and the small fill
// what is left; one kind stands in clumps of its own.
import { mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Bed, type Ground, layBed } from './Bed.ts';
import type { Colony } from './Colony.ts';
import { type Lit, litAt } from './Glow.ts';
import { type Form, type Light, type Rock, growRock, likes } from './Rock.ts';
import { edgeOf } from './Shade.ts';

/** One kind of coral's place in the reef. */
export interface Standing {
	coral: string;
	/** it is a weed or a grass, one of the flora's plants, and none of the reef's own kinds */
	plant?: boolean;
	/** how many different ones there are to set out */
	seeds: number;
	/** the room one takes, metres round its foot, and how far round its foot nothing small lives, at size 1 */
	round: number;
	foot: number;
	light: Light;
	/** what it stands on: the rock's upward facing, 1 level, 0 a wall, -1 a ceiling */
	facing: Span;
	/** how many a square metre in the middle of its clumps, how far across a clump is, metres, and what share of the reef they take */
	per: number;
	clump: number;
	share: number;
	size: Span;
	/** how far it turns from the way the rock faces to straight up, 0 to 1 */
	up: number;
	/** how deep its foot is sunk in what it stands on, metres */
	sunk: number;
	/** how the water must reach it: 1 it runs straight at the place, -1 the place lies in its lee */
	swept?: Span;
	/** its front turned to where the water comes from, as a fan's sheet is */
	faces?: boolean;
	/** how many of them glow by night where the reef does, 0 to 1: the others stand dark among them */
	glows: number;
	/** only so deep under the surface, metres */
	depth?: Span;
	/** how high it grows at size 1, metres, for what is as tall as the water is deep: it stays under the surface */
	tall?: number;
	/** it stands in the sand and not on the rock, no nearer to the rock and no further from it than this, metres */
	sand?: Span;
}

/** The water over a place: which way it runs, a level unit vector, and how high its surface lies, metres. */
export interface Water { flow: Readonly<Vec>; level: number }

export interface Reef { rock: Rock; bed: Bed; standing: Standing[]; /** which parts of it glow by night */ lit: Lit }

/** Where one coral stands: its name and seed, its foot, the way it grows, the way its front looks, its size; how open the place is, and how far it is lit by night. */
export interface Stand { coral: string; plant?: boolean; seed: number; at: Vec; up: Vec; front: Vec; size: number; open: number; lit: number }

export interface Floor { rock: Colony; bed: Colony; stands: Stand[]; /** how far a place of it is lit by night, 0 to 1 */ lit( x: number, y: number, z: number ): number }

/** `clear`: places kept free for what somebody else is to stand there: of corals within `round`, of everything small too within `foot`. */
export function growReef( t: Reef, form: Form, ground: Ground, water: Water, seed: number, clear: readonly { at: Vec; round: number; foot: number }[] = [] ): Floor {

	const bed = layBed( t.bed, ground, seed + 1 ), rng = mulberry32( seed + 2 ), stands: ( Stand & { round: number; foot: number } )[] = [], up: Vec = [ 0, 1, 0 ];
	// the largest first, on the rock as in the sand
	const kinds = [ ...t.standing ].sort( ( a, b ) => b.round * b.size[ 1 ] - a.round * a.size[ 1 ] );
	/** stands one of a kind on a place, if those that stand already leave it the room ( their feet stand apart; crowns may touch ) */
	const settle = ( s: Standing, p: Readonly<Vec>, n: Readonly<Vec>, open: number ): void => {

		const free = s.tall ? ( water.level - p[ 1 ] - 0.3 ) / s.tall : 9, size = Math.min( free, mix( s.size[ 0 ], s.size[ 1 ], rng() ** 1.3 ) ), round = s.round * size;
		if ( size < 0.6 * s.size[ 0 ] || clear.some( ( c ) => Math.hypot( c.at[ 0 ] - p[ 0 ], c.at[ 1 ] - p[ 1 ], c.at[ 2 ] - p[ 2 ] ) < c.round ) ) return;
		if ( stands.some( ( o ) => Math.hypot( o.at[ 0 ] - p[ 0 ], o.at[ 1 ] - p[ 1 ], o.at[ 2 ] - p[ 2 ] ) < ( o.round + round ) * 0.82 ) ) return;
		const way = unit( [ n[ 0 ] * ( 1 - s.up ) + 0.1 * gauss( rng ), n[ 1 ] * ( 1 - s.up ) + s.up, n[ 2 ] * ( 1 - s.up ) + 0.1 * gauss( rng ) ] );
		// (a fan's sheet lies along its x: that runs across the water)
		const front = s.faces ? squareTo( along( cross( water.flow, up ), water.flow, 0.25 * gauss( rng ) ), way ) : squareTo( [ gauss( rng ), gauss( rng ), gauss( rng ) ], way );
		stands.push( { coral: s.coral, plant: s.plant, seed: 1 + Math.floor( rng() * s.seeds ), at: along( p, way, - s.sunk * size ), up: way, front, size, open, lit: rng() < s.glows ? litAt( t.lit, seed, ...p as Vec ) : 0, round, foot: s.foot * size } );

	};
	const { colony: rock } = growRock( t.rock, form, ( x, y, z ) => y > ground.height( x, z ) - 0.14 && ( form.seen?.( x, y, z ) ?? true ), seed, ( hull, open ) => {

		const { normals, position: p } = hull;
		for ( const s of kinds ) {

			if ( s.sand ) continue;
			const n = rng() * 90, room = 1 / Math.sqrt( s.per * 1.2 ), edge = edgeOf( s.share );
			const spots = hull.strew( rng, room, ( i ) => {

				const y = normals[ i * 3 + 1 ];
				if ( y < s.facing[ 0 ] || y > s.facing[ 1 ] || likes( s.light, open[ i ] ) < 0.5 || p[ i * 3 + 1 ] < bed.height( p[ i * 3 ], p[ i * 3 + 2 ] ) + 0.02 || p[ i * 3 + 1 ] > water.level - 0.4 ) return 0;
				const deep = water.level - p[ i * 3 + 1 ];
				if ( s.depth && ( deep < s.depth[ 0 ] || deep > s.depth[ 1 ] ) ) return 0;
				if ( s.swept ) {

					const met = - normals[ i * 3 ] * water.flow[ 0 ] - normals[ i * 3 + 2 ] * water.flow[ 2 ];
					if ( met < s.swept[ 0 ] || met > s.swept[ 1 ] ) return 0;

				}
				return noise3( p[ i * 3 ] / s.clump + n, p[ i * 3 + 1 ] / s.clump, p[ i * 3 + 2 ] / s.clump ) > edge ? room : 0;

			}, 12 );
			for ( const q of spots ) settle( s, q.p, q.n, open[ q.at ] );

		}
		const taken = new Uint8Array( hull.count );
		for ( const { at, r } of [ ...stands.map( ( s ) => ( { at: s.at, r: s.foot } ) ), ...clear.map( ( c ) => ( { at: c.at, r: c.foot } ) ) ] ) for ( let i = 0; i < taken.length; i ++ ) if ( ( p[ i * 3 ] - at[ 0 ] ) ** 2 + ( p[ i * 3 + 1 ] - at[ 1 ] ) ** 2 + ( p[ i * 3 + 2 ] - at[ 2 ] ) ** 2 < r * r ) taken[ i ] = 1;
		return taken;

	} );
	const { low, high } = ground, wide = high[ 0 ] - low[ 0 ], deep = high[ 1 ] - low[ 1 ];
	for ( const s of kinds ) {

		if ( ! s.sand ) continue;
		const n = rng() * 90, edge = edgeOf( s.share );
		for ( let k = Math.round( 1.6 * s.per * wide * deep ); k > 0; k -- ) {

			const x = low[ 0 ] + rng() * wide, z = low[ 1 ] + rng() * deep, y = bed.height( x, z ), off = ground.rock( x, y, z );
			if ( off < s.sand[ 0 ] || off > s.sand[ 1 ] || ( s.depth && ( water.level - y < s.depth[ 0 ] || water.level - y > s.depth[ 1 ] ) ) || noise3( x / s.clump + n, 0, z / s.clump ) < edge ) continue;
			settle( s, [ x, y, z ], up, 1 );

		}

	}
	return { rock, bed: bed.colony, stands, lit: ( x, y, z ) => litAt( t.lit, seed, x, y, z ) };

}
