// The moves films show a land with, each for what it does to whoever watches.
//
// Here are three that together make a journey: flying in, coming upon a place, and landing where one goes on on
// foot. Another is a dozen lines, written when a scene asks for it.
//
// A move knows no place. It is given a sight (scout.ts) and a few numbers from 0 to 1, and says a plan for it:
// from which side, how near, how high. What it wishes for says which of the plans it could make is a good one,
// and film.ts tries them until it finds that. So a move is a craft, not a path, and does for any land.
import { vec, wrap, type Vec3 } from '../Vec.ts';
import type { Plan } from './Flight.ts';
import type { Wish } from './glance.ts';
import type { Land } from './Land.ts';
import type { Sight, SightKind } from './scout.ts';

export type Made = Omit<Plan, 'name' | 'long'>;

export interface Move {
	/** the sights it is for */
	on: readonly SightKind[];
	/** how many numbers a plan of it takes */
	takes: number;
	/** how long it wants to last (s) */
	long: number;
	plan( land: Land, sight: Sight, u: readonly number[], long: number ): Made | null;
	wishes: readonly Wish[];
}

const way = ( a: number ): { s: number; c: number } => ( { s: Math.sin( a ), c: Math.cos( a ) } );
const mix = ( a: number, b: number, u: number ): number => a + ( b - a ) * u;
/** evenly on the log, for lengths */
const mixed = ( a: number, b: number, u: number ): number => a * ( b / a ) ** u;
const from = ( p: Readonly<Vec3>, a: number, far: number, y = p.y ): Vec3 => vec( p.x + Math.sin( a ) * far, y, p.z + Math.cos( a ) * far );
/** a sight's middle, a share of its height under its foremost place */
const heart = ( s: Sight, down = 0.25 ): Vec3 => vec( s.at.x, s.at.y - ( s.kind === 'summit' ? s.height * down : 0 ), s.at.z );
/** how high someone's eyes are over the ground (m) */
const EYES = 1.7;
/** the view's heading toward the angle `a` */
const heading = ( a: number ): number => wrap( a + Math.PI ) * 180 / Math.PI;

// what every picture of a land wants: no end of the world in it, depth, and light that shapes it
const ALWAYS: readonly Wish[] = [
	{ of: 'nothing', high: 0, soft: 0.02, weight: 3 },
	{ of: 'layers', low: 2.8, soft: 1.6, weight: 1 },
	{ of: 'lit', low: 0.35, high: 0.88, soft: 0.3, weight: 1 },
	{ of: 'sun', low: 0.45, high: 1.55, soft: 0.5, weight: 1 },
];
// how fast it may seem low over the ground
const LOW: Wish = { of: 'rush', low: 0.35, high: 1.3, soft: 0.5, weight: 1 };
const CALM: Wish = { of: 'turn', high: 0.16, soft: 0.1, weight: 1.5 };

export const MOVES = {

	/** Low and fast over the water or the plain, the eyes on what rushes under, then up to what it was heading for. */
	skim: {
		on: [ 'bay', 'headland', 'summit', 'wall' ], takes: 6, long: 9,
		plan( land, sight, u ) {

			const a = sight.facing + mix( - 0.9, 0.9, u[ 0 ] ), end = mixed( 180, 1500, u[ 1 ] ), run = mix( 260, 620, u[ 2 ] ), bow = mix( - 90, 90, u[ 3 ] ), up = mixed( 5, 60, u[ 4 ] ), low = mix( 2.6, 6, u[ 5 ] ), o = way( a );
			const p = ( l: number, side: number, h: number ): Vec3 => { const x = sight.at.x + o.s * l + o.c * side, z = sight.at.z + o.c * l - o.s * side; return vec( x, land.top( x, z ) + h, z ); };
			return {
				way: [ p( end + run, bow, low ), p( end + run * 0.75, bow * 0.8, low ), p( end + run * 0.5, bow * 0.45, low ), p( end + run * 0.25, bow * 0.15, low + up * 0.3 ), p( end, 0, low + up ) ],
				gaze: [ { at: 0, to: 'ahead', up: - 17 }, { at: 0.22, to: 'ahead', up: - 13 }, { at: 0.72, to: heart( sight ), y: - 0.15 } ], fov: 48, clear: 6, near: 0.4,
			};

		},
		wishes: [ ...ALWAYS, CALM, LOW, { of: 'near', at: 0, high: 14, soft: 16, weight: 2 }, { of: 'near', at: 2, high: 24, soft: 25 }, { of: 'sky', at: 0, high: 0.12, soft: 0.2 }, { of: 'sky', at: 4, low: 0.2, high: 0.5, soft: 0.15 }, { of: 'seen', at: 4, low: 0.7, soft: 0.35, weight: 2 }, { of: 'size', at: 4, low: 0.15, soft: 0.15, weight: 1.5 }, { of: 'water', at: 0, low: 0.4, soft: 0.5 } ],
	},

	/** Hidden behind a ridge, then all of it at once as the camera comes over: how large it is, felt as a surprise. */
	reveal: {
		on: [ 'summit', 'wall', 'bay', 'headland' ], takes: 6, long: 9,
		plan( land, sight, u ) {

			const a = sight.facing + mix( - 1.3, 1.3, u[ 0 ] ), near = mixed( 400, 2200, u[ 1 ] ), out = way( a );
			// the highest place of the way to it: the ridge it is hidden by
			let crest = 0, high = - Infinity;
			for ( let l = near; l < near + 900; l += 12 ) { const y = land.top( sight.at.x + out.s * l, sight.at.z + out.c * l ) - Math.abs( l - near - 350 ) * 0.03; if ( y > high ) { high = y; crest = l; } }
			const back = mix( 180, 420, u[ 2 ] ), on = mix( 60, 260, u[ 3 ] ), over = mix( 12, 45, u[ 4 ] ), bow = mix( - 60, 60, u[ 5 ] ), at = ( l: number, side: number, up: number ): Vec3 => {

				const x = sight.at.x + out.s * l + out.c * side, z = sight.at.z + out.c * l - out.s * side;
				return vec( x, up, z );

			};
			const low = land.top( sight.at.x + out.s * ( crest + back ), sight.at.z + out.c * ( crest + back ) );
			if ( high - low < 25 ) return null;
			return {
				way: [ at( crest + back, bow, low + 14 ), at( crest + back * 0.66, bow * 0.7, mix( low, high, 0.34 ) + 12 ), at( crest + back * 0.33, bow * 0.3, mix( low, high, 0.7 ) + 12 ), at( crest, 0, high + over ), at( crest - on * 0.5, 0, high + over * 1.25 ), at( crest - on, 0, high + over * 1.35 ) ],
				gaze: [ { at: 0, to: 'ahead', up: - 6 }, { at: 0.34, to: 'ahead', up: - 4 }, { at: 0.82, to: heart( sight ), y: - 0.12 } ], fov: 44, clear: 9, near: 0.55,
			};

		},
		wishes: [ ...ALWAYS, CALM, { of: 'seen', at: 0, high: 0.02, soft: 0.15, weight: 3 }, { of: 'seen', at: 1, high: 0.05, soft: 0.25, weight: 2 }, { of: 'seen', at: 4, low: 0.75, soft: 0.3, weight: 4 }, { of: 'sky', at: 4, low: 0.16, high: 0.42, soft: 0.15, weight: 1.5 }, { of: 'middle', at: 0, high: 90, soft: 90, weight: 3 }, { of: 'middle', at: 1, high: 140, soft: 160, weight: 2 }, { of: 'sky', at: 0, high: 0.3, soft: 0.2, weight: 2 }, { of: 'middle', at: 4, low: 700, soft: 500, weight: 2 }, { of: 'size', at: 4, low: 0.12, high: 0.7, soft: 0.15 } ],
	},

	/** Down to where someone stands, and there it stays: from here one goes on on foot. */
	arrive: {
		on: [ 'bay', 'headland', 'rim', 'valley' ], takes: 5, long: 9,
		plan( land, sight, u ) {

			const at = from( sight.at, sight.facing, mix( - 70, - 4, u[ 0 ] ) ), side = mix( - 90, 90, u[ 1 ] ), x = at.x + Math.cos( sight.facing ) * side, z = at.z - Math.sin( sight.facing ) * side, y = land.ground( x, z ) + EYES, a = sight.facing + mix( - 1.1, 1.1, u[ 2 ] ), far = mix( 170, 420, u[ 3 ] ), high = mix( 45, 130, u[ 4 ] ), end = vec( x, y, z );
			if ( land.wet( x, z ) || land.top( x, z ) > y - 1.2 ) return null;
			return { way: [ 1, 0.8, 0.6, 0.42, 0.26, 0.13, 0.04, 0 ].map( ( s ) => from( end, a + Math.PI, far * s, y + high * s ** 1.7 ) ), gaze: [ { at: 0, to: 'ahead', up: 4 }, { at: 0.5, to: 'ahead', up: 5 }, { at: 0.95, to: { yaw: heading( a ), pitch: 0.5 } } ], fov: 50, clear: [ 14, 14, 12, 8, 4, 2, 1.3, 1.3 ], near: 0.6, rests: { end: true } };

		},
		wishes: [ ...ALWAYS, CALM, { of: 'near', at: 4, high: 14, soft: 12, weight: 2 }, { of: 'middle', at: 4, low: 60, soft: 60 }, { of: 'layers', at: 4, low: 4.5, soft: 1.5, weight: 2 }, { of: 'sky', at: 4, low: 0.3, high: 0.55, soft: 0.14, weight: 2 }, { of: 'rush', high: 1.2, soft: 0.5 } ],
	},

} satisfies Record<string, Move>;

export type MoveName = keyof typeof MOVES;
