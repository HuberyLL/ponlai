// Strata: beds of several kinds of rock, one on the other, each kind as strong as it is.
//
// Where a kind that holds a high wall lies on one that holds none, the lower one gives way and the
// upper one breaks off behind it: a wall, a bench, a wall.
import type { Rock } from '../kernel/types.ts';
import { hash, layered, mix } from '../kernel/maths.ts';
import { cracksFrom, type CrackNumbers } from './cracks.ts';

export interface Stratum {
	/** from its floor to its top, metres: from, to */
	thick: [ number, number ];
	/** how readily water cuts it: 1 for common rock */
	wear: number;
	/** the free wall it holds, metres */
	stands: number;
	/** the slope it rests at, rise over run */
	rests: number;
}

export interface StrataNumbers {
	/** the kinds from the lowest up, again and again */
	kinds: Stratum[];
	/** the share of its rubble that is carried off, 0 to 1 */
	clears: number;
	/** how the beds lean: rise per metre along x and z */
	tilt: [ number, number ];
	cracks?: CrackNumbers;
}

/** how many times the kinds come before the same beds come again */
const TURNS = 32;

export function strata( n: StrataNumbers, seed: number ): Rock {

	const { kinds, tilt } = n, count = TURNS * kinds.length, floors = [ 0 ];
	for ( let b = 0; b < count; b ++ ) floors.push( floors[ b ] + mix( ...kinds[ b % kinds.length ].thick, hash( b, 1, 11, seed ) ) );
	const tall = floors[ count ], lean = ( x: number, z: number ): number => x * tilt[ 0 ] + z * tilt[ 1 ];
	const at = ( l: number ): number => {

		const turn = Math.floor( l / tall ), h = l - turn * tall;
		let a = 0, b = count;
		while ( b - a > 1 ) {

			const m = ( a + b ) >> 1;
			if ( floors[ m ] <= h ) a = m; else b = m;

		}
		return turn * count + a;

	};
	const kind = ( bed: number ): number => ( ( bed % count ) + count ) % kinds.length;
	// seen from so far that single beds are lost, the rock is as strong as its beds are together
	const all = ( of: ( s: Stratum ) => number ): number => {

		let sum = 0;
		for ( let b = 0; b < count; b ++ ) sum += of( kinds[ b % kinds.length ] ) * ( floors[ b + 1 ] - floors[ b ] );
		return sum / tall;

	};
	const mean: Stratum = { thick: [ tall / count, tall / count ], wear: all( ( s ) => s.wear ), stands: all( ( s ) => s.stands ), rests: all( ( s ) => s.rests ) };
	const here = ( x: number, y: number, z: number, width: number ): Stratum => width > mean.thick[ 0 ] ? mean : kinds[ kind( at( y - lean( x, z ) ) ) ];
	const most = kinds.reduce( ( m, s ) => Math.max( m, s.stands ), 0 ), least = kinds.reduce( ( m, s ) => Math.min( m, s.stands ), Infinity );
	const cracks = n.cracks ? cracksFrom( n.cracks, seed ) : null;

	return {
		wear( x, y, z, width ) {

			const wear = here( x, y, z, width ).wear * ( 1 + 0.6 * layered( x, z, 700, 4, seed + 31, width ) );
			return cracks ? wear * cracks.eased( x, z, width ) : wear;

		},
		stands: ( x, y, z, width ) => here( x, y, z, width ).stands * ( 1 + 0.5 * layered( x, z, 300, 3, seed + 36, width ) ),
		rests: ( x, y, z, width ) => here( x, y, z, width ).rests * ( 1 + 0.2 * layered( x, z, 260, 4, seed + 41, width ) ),
		clears: n.clears,
		cracks,
		bed: ( x, y, z ) => at( y - lean( x, z ) ),
		floor( x, y, z ) {

			const l = lean( x, z ), bed = at( y - l ), turn = Math.floor( bed / count );
			return turn * tall + floors[ bed - turn * count ] + l;

		},
		hardness: ( bed ) => most > least ? ( kinds[ kind( bed ) ].stands - least ) / ( most - least ) : 0.5,
	};

}
