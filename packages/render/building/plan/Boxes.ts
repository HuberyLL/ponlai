// Storeys as boxes: walls round an outline, each side with its openings, and the row of openings a side has when
// it is divided evenly. A block of flats, a school, a shed and a villa of white walls all begin like this.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { type Opening, pierced } from './Front.ts';
import type { Corner } from './Roof.ts';
import { type Skeleton, type Wall, bones } from './Skeleton.ts';

/** Walls round an outline, whose outer faces stand on it. The outline goes round as `rectangle` does: the front from left to right, then the right side. `open`: what each side opens to, places measured along it from its left end, seen from outside; `none`: sides without a wall; `of`: what each wall is called. */
export function walledIn( corners: readonly Corner[], foot: number, high: number, thick: number, { open = [], none = [], of }: { open?: ReadonlyArray<readonly Opening[] | undefined>; none?: readonly number[]; of?: string | ReadonlyArray<string | undefined> } = {} ): Skeleton {

	const n = corners.length, out = bones(), flat = corners.map( ( [ x, z ], i ) => { const [ u, v ] = corners[ ( i + 1 ) % n ], l = Math.hypot( u - x, v - z ), d: Corner = [ ( u - x ) / l, ( v - z ) / l ]; return { l, d, away: [ - d[ 1 ], d[ 0 ] ] as Corner }; } );
	// ( the middle line of a wall runs half its thickness within, and ends where the next one's does )
	const inner = corners.map( ( [ x, z ], i ): Corner => { const a = flat[ ( i + n - 1 ) % n ].away, b = flat[ i ].away, k = thick / 2 / ( 1 + a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] ); return [ x - k * ( a[ 0 ] + b[ 0 ] ), z - k * ( a[ 1 ] + b[ 1 ] ) ]; } );
	corners.forEach( ( [ x, z ], i ) => {

		if ( none.includes( i ) ) return;
		const { d, away } = flat[ i ], last = none.includes( ( i + n - 1 ) % n ), next = none.includes( ( i + 1 ) % n ), [ u, v ] = corners[ ( i + 1 ) % n ], a = last ? [ x - away[ 0 ] * thick / 2, z - away[ 1 ] * thick / 2 ] : inner[ i ], b = next ? [ u - away[ 0 ] * thick / 2, v - away[ 1 ] * thick / 2 ] : inner[ ( i + 1 ) % n ];
		const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), off = ( a[ 0 ] - x ) * d[ 0 ] + ( a[ 1 ] - z ) * d[ 1 ], wall: Wall = { as: 'wall', from: [ a[ 0 ], foot, a[ 1 ] ], to: [ b[ 0 ], foot, b[ 1 ] ], thick, out: [ away[ 0 ], 0, away[ 1 ] ] as Vec, head: [ [ 0, high ], [ long, high ] ], of: typeof of === 'object' ? of[ i ] : of };
		const { walls, fronts } = pierced( wall, ( open[ i ] ?? [] ).map( ( o ) => ( { ...o, at: o.at - off } ) ) );
		out.walls.push( ...walls );
		out.fronts.push( ...fronts );

	} );
	return out;

}

/** Openings side by side, one in the middle of each bay: `bays` how wide these are, `from` where the first begins; an entry of null, or of nothing at all, leaves its bay closed. */
export const inEach = ( bays: readonly number[], one: ( bay: number, wide: number ) => Omit<Opening, 'at'> | null, from = 0 ): Opening[] => { let a = from; return bays.flatMap( ( b, i ) => { const o = one( i, b ), at = a + b / 2; a += b; return o ? [ { ...o, at } ] : []; } ); };
/** So many bays of one breadth. */
export const like = ( n: number, wide: number ): number[] => Array.from( { length: n }, () => wide );
