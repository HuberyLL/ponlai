// What hangs over a room: fields between bars, and in the middle of it a well that goes up in rings, each
// narrower than the one below and carried by brackets that reach inward.
//
// A ring has any number of sides. The sets of brackets on it are those of an eave turned round ( Skeleton.ts,
// `Brackets` ): whoever can lay an eave can lay a well.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Corner } from './Roof.ts';
import { type Brackets, type Named, type Skeleton, bones } from './Skeleton.ts';

/** One ring of a well: how many sides it has, how far each is from its middle, where the sets on it stand, how high they are and how far in they reach. */
export interface Tier { sides: number; half: number; foot: number; high: number; reach: number; steps: number }
export interface Well { at: Corner; tiers: Tier[]; /** the round board that closes it: how large, how high */ crown: number; top: number }
/** A field of a ceiling between beams, square to the axes `along` and `back`: from its middle so far to either side; how many fields it is parted into each way, and which of them a well takes, as many across as deep. */
export interface Pane { middle: Corner; half: readonly [ number, number ]; count: readonly [ number, number ]; well?: { taken: number; is: Well } }
export interface Ceiling extends Named { along: Vec; back: Vec; /** the under side of its bars */ high: number; /** from one bar to the next */ step: number; panes: Pane[] }

export interface WellPlan {
	/** over which bay, from the left and from the front */
	bay: readonly [ number, number ];
	/** how wide, of what the bay leaves */
	share?: number;
	/** how many sides each ring has, the lowest first; more than twelve is round */
	rings?: readonly number[];
	/** how wide the mouth of a set's block is in the lowest ring, metres; in the last one it is smaller by a third */
	mouth?: number;
	steps?: number;
}
const BEAM = 0.09;

/** The sets round a ring, looking in: one in every corner, others between them; round a circle all alike. */
function setsOn( { at: [ x, z ] }: Pick<Well, 'at'>, turn: number, { sides: n, half, foot, high, reach, steps }: Tier ): Brackets[] {

	const mouth = reach / 3 / steps, out: Brackets[] = [], inward = ( a: number ): Vec => [ - Math.cos( a ), 0, - Math.sin( a ) ], base = { high, reach, steps, purlin: 0, against: true };
	if ( n > 12 ) { for ( let i = 0; i < n; i ++ ) { const a = turn + 2 * Math.PI * i / n; out.push( { ...base, on: 'tie', at: [ x + half * Math.cos( a ), foot, z + half * Math.sin( a ) ], out: [ inward( a ) ] } ); } return out; }
	const side = 2 * half * Math.tan( Math.PI / n ), between = Math.max( 1, Math.floor( side / ( 11.05 * mouth ) + 0.05 ) );
	for ( let i = 0; i < n; i ++ ) {

		const a = turn + 2 * Math.PI * i / n, b = a + 2 * Math.PI / n, R = half / Math.cos( Math.PI / n ), m = ( a + b ) / 2;
		out.push( { ...base, on: 'corner', at: [ x + R * Math.cos( m ), foot, z + R * Math.sin( m ) ], out: [ inward( a ), inward( b ) ] } );
		for ( let k = 1; k < between; k ++ ) { const u = ( k / between - 0.5 ) * side; out.push( { ...base, on: 'tie', at: [ x + half * Math.cos( a ) - u * Math.sin( a ), foot, z + half * Math.sin( a ) + u * Math.cos( a ) ], out: [ inward( a ) ] } ); }

	}
	return out;

}

/**
 * A ceiling under a rectangle of posts: `corners` as a frame has them, its front line first; `bays` of the front
 * and of the side; `high`: where it hangs. Each bay is a pane of its own, with a beam between it and the next.
 */
export function coffered( corners: readonly Corner[], bays: readonly [ readonly number[], readonly number[] ], high: number, { step = 0.575, beam = 0.2, well }: { step?: number; beam?: number; well?: WellPlan } = {} ): Skeleton {

	const [ [ x0, z0 ], [ x1, z1 ], , [ x3, z3 ] ] = corners, long = Math.hypot( x1 - x0, z1 - z0 ), deep = Math.hypot( x3 - x0, z3 - z0 ), along: Vec = [ ( x1 - x0 ) / long, 0, ( z1 - z0 ) / long ], back: Vec = [ ( x3 - x0 ) / deep, 0, ( z3 - z0 ) / deep ];
	const put = ( a: number, b: number ): Corner => [ x0 + along[ 0 ] * a + back[ 0 ] * b, z0 + along[ 2 ] * a + back[ 2 ] * b ], at = ( [ x, z ]: Corner, y: number ): Vec => [ x, y, z ], out = bones(), panes: Pane[] = [], lines = bays.map( ( of ) => of.reduce<number[]>( ( all, b ) => [ ...all, all[ all.length - 1 ] + b ], [ 0 ] ) );
	bays[ 0 ].forEach( ( w, i ) => bays[ 1 ].forEach( ( d, j ) => {

		const middle = put( lines[ 0 ][ i ] + w / 2, lines[ 1 ][ j ] + d / 2 ), half = [ w / 2 - beam / 2, d / 2 - beam / 2 ] as const, count = half.map( ( h ) => Math.max( 1, Math.floor( ( 2 * h - 0.08 ) / step ) ) ) as unknown as [ number, number ];
		if ( ! well || well.bay[ 0 ] !== i || well.bay[ 1 ] !== j ) { panes.push( { middle, half, count } ); return; }
		const { share = 0.8, rings = [ 4, 8, 20 ], mouth = 0.045, steps = 2 } = well, turn = Math.atan2( along[ 2 ], along[ 0 ] );
		// (it takes whole fields, and lies in the middle of the pane both ways)
		const least = Math.min( ...count ), all = count.map( ( n ) => n - ( n - least ) % 2 ) as [ number, number ], taken = Math.max( 2, least - 2 * Math.round( least * ( 1 - share ) / 2 ) );
		let inner = taken * step / 2, foot = high;
		const tiers = rings.map( ( sides, k ): Tier => {

			const round = sides > 12, m = k && k === rings.length - 1 ? mouth * 2 / 3 : mouth, reach = 3 * steps * m, tier = { sides: round ? Math.floor( 2 * Math.PI * ( inner - reach ) / ( 9.2 * m ) ) : sides, half: inner, foot: foot + BEAM, high: ( 61 + 20 * steps ) * m / 10, reach, steps };
			inner -= reach;
			foot = tier.foot + tier.high;
			return tier;

		} ), one: Well = { at: middle, tiers, crown: inner, top: foot };
		for ( const tier of tiers ) out.brackets.push( ...setsOn( one, turn, tier ) );
		panes.push( { middle, half, count: all, well: { taken, is: one } } );

	} ) );
	// (the beams it hangs on lie lower than its bars by half of what they are high)
	const bar = ( a: Corner, b: Corner ) => out.bars.push( { as: 'tie', from: at( a, high ), to: at( b, high ), high: 1.4 * beam, wide: beam } );
	for ( const b of lines[ 1 ].slice( 1, - 1 ) ) bays[ 0 ].forEach( ( _, i ) => bar( put( lines[ 0 ][ i ], b ), put( lines[ 0 ][ i + 1 ], b ) ) );
	for ( const a of lines[ 0 ].slice( 1, - 1 ) ) bays[ 1 ].forEach( ( _, j ) => bar( put( a, lines[ 1 ][ j ] ), put( a, lines[ 1 ][ j + 1 ] ) ) );
	out.ceilings.push( { along, back, high, step, panes } );
	return out;

}
