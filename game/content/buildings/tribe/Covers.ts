// The roofs of the first builders: round rafters, straight or bent, thin rods tied across them, and on these grass,
// seaweed or bark. A roof's rise may be any curve and its end may be round, so one way of laying them does for a
// boat turned over, a hall under a bow and a house whose ends are half a circle.
//
// Everything lies on the rafters' bed as the plan has it: a rafter first, a rod on it, then what keeps the rain out.
import { type Bundle, type Carved, type Structure, type ThinSheet, type MadeVec as Vec, growBundle, growSheet } from '../../../../packages/render/making.ts';
import { type Roof, type Side, acrossOf, levelsOn, onSide, outOf, reachAt, rowOn, seenAt, tipOf } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { Y, carved, from, jog, seenBy } from '../Laying.ts';
import { type Straw, covered, strawTop } from '../europe/Coverings.ts';
import { type Stick, type Wood, isLoose, stuck, thickness } from './Sticks.ts';

export interface Ribs { wood: Wood; r: number; apart: number; /** how far it goes on past where the roof ends, below and at the top */ past?: readonly [ low: number, top: number ] }
/** Stones that hang from ropes over the eave and hold a roof down in the wind. */
export interface Weights { of: Carved; apart: number; hangs: number; rope: Wood; r: number }
export interface GrassRoof { as: 'grass'; rafter: Ribs; lath: Ribs; straw: Straw; /** how much older the wood under it is: a fire has burned below for years */ smoked?: number; /** poles laid on it along the slope, tied through to the rods: how far in they begin and end, shares of the slope */ press?: Ribs & { along?: readonly number[]; up?: boolean }; weights?: Weights }
/** Sheets of bark like great shingles, the lowest first, and the poles outside that hold them. `sheet`: how broad along the roof and how long up it. */
export interface BarkRoof { as: 'bark'; rafter: Ribs; lath: Ribs; look: ThinSheet; sheet: readonly [ number, number ]; shows: number; lap: number; thick: number; press: Ribs & { every: number }; smoked?: number }
export type TribeRoof = GrassRoof | BarkRoof;

const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], long = ( v: Readonly<Vec> ) => Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ), unit = ( v: Readonly<Vec> ): Vec => { const l = long( v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, mixed = ( a: Readonly<Vec>, b: Readonly<Vec>, t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
const runOf = ( line: readonly Vec[] ) => line.slice( 1 ).reduce( ( l, p, i ) => l + long( less( p, line[ i ] ) ), 0 );
/** A piece of a line, from so far along it to so far. */
export function partOf( line: readonly Vec[], a: number, b: number ): Vec[] {

	const out: Vec[] = [];
	for ( let i = 1, at = 0; i < line.length; i ++ ) {

		const l = long( less( line[ i ], line[ i - 1 ] ) ), s = Math.max( a, at ), e = Math.min( b, at + l );
		if ( e > s + 1e-6 ) { if ( ! out.length ) out.push( mixed( line[ i - 1 ], line[ i ], ( s - at ) / l ) ); out.push( mixed( line[ i - 1 ], line[ i ], ( e - at ) / l ) ); }
		at += l;

	}
	return out;

}
/** Rods along a line longer than any of them grows: each goes on past the next, by turns over it and under it. */
export function jointed( s: Structure, name: string, wood: Wood, line: readonly Vec[], r: number, { most = 3.6, older }: { most?: number; older?: number } = {} ): Stick[] {

	const all = runOf( line ), n = Math.max( 1, Math.ceil( all / most - 0.15 ) ), lap = n > 1 ? 0.3 : 0, out: Stick[] = [];
	for ( let k = 0; k < n; k ++ ) out.push( stuck( s, name, wood, partOf( line, Math.max( 0, k * all / n - lap / 2 + jog( s, 0.4 * lap ) ), Math.min( all, ( k + 1 ) * all / n + lap / 2 ) ).map( ( p ): Vec => [ p[ 0 ], p[ 1 ] + ( k % 2 ? 0.6 * r : - 0.3 * r ) * ( n > 1 ? 1 : 0 ), p[ 2 ] ] ), r, { older, round: 0.2, straight: 0.6 } ) );
	return out;

}

/** The lines up a side at a place along it, no further in than said: more than one where another roof lies over its middle. ( An end may lie past the middle: a slope that runs to a point. ) */
function rowsOf( side: Side, a: number, off: number, to = side.top ): Vec[][] {

	const tip = tipOf( side ), last = Math.min( to, side.top ), n = Math.max( 2, Math.ceil( ( last - tip ) / 0.12 ) ), out: Vec[][] = [ [] ], isOn = ( d: number ) => a >= - reachAt( side, 0, d ) - 1e-4 && a <= reachAt( side, 1, d ) + 1e-4 && ( ! side.meets || seenAt( side, a, d ) ), edge = ( on: number, no: number ) => { for ( let i = 0; i < 10; i ++ ) { const m = ( on + no ) / 2; if ( isOn( m ) ) on = m; else no = m; } return onSide( side, a, on, off ); };
	for ( let i = 0, was = false; i <= n; i ++ ) {

		const d = tip + ( last - tip ) * i / n, before = tip + ( last - tip ) * ( i - 1 ) / n, is = isOn( d );
		if ( is && ! was && i ) out[ out.length - 1 ].push( edge( d, before ) );
		if ( ! is && was ) { out[ out.length - 1 ].push( edge( before, d ) ); out.push( [] ); }
		if ( is ) out[ out.length - 1 ].push( onSide( side, a, d, off ) );
		was = is;

	}
	return out.filter( ( l ) => l.length > 1 && runOf( l ) > 0.3 );

}
/** The rafters and the rods of a roof. */
function ribbed( s: Structure, { sides }: Roof, { rafter, lath, smoked = 0 }: Pick<GrassRoof, 'rafter' | 'lath' | 'smoked'> ): Stick[] {

	const sticks: Stick[] = [], R = thickness( rafter.r ), r = thickness( lath.r );
	for ( const side of sides ) {

		// ( an end that leans out reaches further at the ridge than at the eave: a rafter runs up along it )
		const tip = tipOf( side ), reach = ( which: 0 | 1 ) => Math.max( reachAt( side, which, tip ), reachAt( side, which, side.top - 1e-3 ) ), lo = - reach( 0 ), hi = reach( 1 ), n = Math.max( 1, Math.round( ( hi - lo ) / rafter.apart ) ), each = ( hi - lo ) / n, [ low = 0, top = 0 ] = rafter.past ?? [];
		const ribbedAlong = ( line: Vec[] ) => {

			if ( line.length < 2 || runOf( line ) < 0.35 ) return;
			const [ p, q ] = [ line[ 0 ], line[ line.length - 1 ] ];
			sticks.push( stuck( s, 'rafter', rafter.wood, [ from( p, unit( less( p, line[ 1 ] ) ), low ), ...line.slice( 1, - 1 ), from( q, unit( less( q, line[ line.length - 2 ] ) ), side.round ? 0 : top ) ], R * ( 1 + jog( s, 0.1 ) ), { older: smoked + jog( s, 0.12 ), round: 0.2, held: 0.5, straight: 0.7 } ) );

		};
		for ( const which of [ 0, 1 ] as const ) { const end = side.ends[ which ]; if ( 'hip' in end && end.hip < 0 ) ribbedAlong( Array.from( { length: 25 }, ( _, i ) => { const d = tip + ( side.top - tip ) * i / 24; return onSide( side, ( which ? 1 : - 1 ) * ( reachAt( side, which, d ) - 1.2 * R ), d, R ); } ) ); }
		for ( let k = 0; k <= n; k ++ ) {

			// ( where rafters run together at the top of a round end, only every other one goes on )
			const a = lo + k * each + ( k && k < n ? jog( s, 0.12 * each ) : ( k ? - 1 : 1 ) * R ), room = side.round ? side.round - ( k % 2 ? 0.5 : 0.16 ) * side.round : side.top;
			if ( side.round && k === n ) continue;
			for ( const run of rowsOf( side, a, R, room ) ) ribbedAlong( run );

		}
		// ( the first rod lies a hand over the eave )
		const levels: Vec[][][] = [], deep = side.top - tip, m = 60, run = [ 0 ], at = ( d: number ) => onSide( side, 0, d, 0 );
		for ( let i = 1; i <= m; i ++ ) run.push( run[ i - 1 ] + long( less( at( tip + deep * i / m ), at( tip + deep * ( i - 1 ) / m ) ) ) );
		const inAt = ( v: number ) => { let i = 1; while ( i < m && run[ i ] < v ) i ++; return tip + deep * ( i - 1 + ( v - run[ i - 1 ] ) / Math.max( 1e-9, run[ i ] - run[ i - 1 ] ) ) / m; }, rows = Math.max( 1, Math.round( ( run[ m ] - 0.14 ) / lath.apart ) );
		for ( let j = 0; j <= rows; j ++ ) { const d = inAt( Math.min( run[ m ] - 0.02, 0.07 + j * ( run[ m ] - 0.14 ) / rows ) ); if ( ! side.round || side.round - d > 0.25 ) levels.push( levelsOn( side, d, 2 * R + r, 0.2 ) ); }
		for ( const level of levels ) for ( const line of level ) if ( line.length > 1 ) sticks.push( ...jointed( s, 'lath', lath.wood, line, r, { older: smoked + jog( s, 0.12 ) } ) );

	}
	return sticks;

}

/** How high over the plan's bed what covers a roof begins: a rafter, and a rod on it. */
export const bedOf = ( { rafter, lath }: Pick<GrassRoof, 'rafter' | 'lath'> ): number => 2 * thickness( rafter.r ) + 2 * thickness( lath.r );
/** Poles laid on what covers a roof: along it at some shares of its slope, or up it. */
function pressed( s: Structure, { sides }: Roof, { wood, r, apart, along = [], up }: NonNullable<GrassRoof[ 'press' ]>, over: ( side: Side ) => ( a: number, d: number ) => number ): void {

	for ( const side of sides ) {

		const top = over( side ), tip = tipOf( side ), off = ( a: number ) => ( d: number ) => top( a, d ) + r;
		for ( const t of along ) { const d = tip + ( side.top - tip ) * t; for ( const [ a0, a1 ] of acrossOf( side, d ) ) { const n = Math.max( 2, Math.ceil( ( a1 - a0 ) / 0.25 ) ); jointed( s, 'pole', wood, Array.from( { length: n + 1 }, ( _, k ) => { const a = a0 + ( a1 - a0 ) * k / n; return onSide( side, a, d, off( a ) ); } ), r ); } }
		if ( up ) { const w = reachAt( side, 1, tip ), n = Math.max( 1, Math.round( 2 * w / apart ) ); for ( let k = 0; k <= n; k ++ ) { const a = - w + 0.12 + ( 2 * w - 0.24 ) * k / n + jog( s, 0.08 * apart ), line = rowOn( side, a, off( a ), tip + 0.1, 0.2 ); if ( line.length > 1 && runOf( line ) > 0.5 ) stuck( s, 'pole', wood, line, r, { round: 0.2 } ); } }

	}

}

function weighed( s: Structure, side: Side, { of, apart, hangs, rope, r }: Weights, top: ( a: number, d: number ) => number ): void {

	const tip = tipOf( side ), w = reachAt( side, 1, tip ) - 0.3, n = Math.max( 1, Math.round( 2 * w / apart ) ), out = outOf( side );
	if ( side.round ) return;
	for ( let k = 0; k <= n; k ++ ) {

		const a = - w + 2 * w * k / n + jog( s, 0.16 * apart ), edge = from( onSide( side, a, tip, 0.35 * top( a, tip ) ), out, 0.07 ), low = hangs * ( 1 + jog( s, 0.3 ) );
		stuck( s, 'cord', rope, [ onSide( side, a, tip + 0.6, top( a, tip + 0.6 ) + r ), onSide( side, a, tip + 0.25, top( a, tip + 0.25 ) + r ), from( edge, Y, 0.06 ), from( edge, Y, - low ) ], r );
		s.place( carved( s, 'weight', of, 4 ), from( edge, Y, - low - 0.07 ), unit( [ jog( s, 1 ), jog( s, 0.3 ), jog( s, 1 ) ] ), Y, { size: 0.85 + 0.35 * s.rng(), older: jog( s, 0.2 ) } );

	}

}

/** Bark on a surface told by its places: `laid( a, b, off )`, a along it, b up it, from `a0` to `a1` and so far up. A sheet lies with its foot on the head of the one below. */
export function barked( s: Structure, name: string, { look, sheet: [ wide, tall ], shows, lap, thick }: Pick<BarkRoof, 'look' | 'sheet' | 'shows' | 'lap' | 'thick'>, [ a0, a1, up ]: readonly [ number, number, number ], laid: ( a: number, b: number, off: number ) => Vec, open: ( a: number, b: number ) => boolean = () => false ): void {

	const kept = seenBy( s, look ), rows = Math.max( 1, Math.round( ( up - 0.2 ) / shows ) ), each = Math.max( 0.3, ( up - 0.2 ) / rows ), n = Math.max( 1, Math.round( ( a1 - a0 ) / ( wide - lap ) ) ), step = ( a1 - a0 ) / n;
	for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const slid = ( j % 2 ? 0.26 : - 0.08 ) * step, left = i ? a0 + i * step + slid - lap * ( 0.35 + 0.3 * s.rng() ) : a0 - 0.03, right = i < n - 1 ? a0 + ( i + 1 ) * step + slid + lap * ( 0.35 + 0.3 * s.rng() ) : a1 + 0.03, l = right - left, a = ( left + right ) / 2, b0 = j * each + jog( s, 0.05 ), h = Math.min( tall * ( 0.94 + 0.12 * s.rng() ), up - b0 + 0.05 ), cut = 0.02 + jog( s, 0.015 ), which = ( i + j ) % 2;
		if ( open( a, b0 + 0.5 * h ) ) continue;
		const own = s.rng() * 200, curl = 0.03 + 0.03 * s.rng(), slip = jog( s, 0.025 );
		s.place( s.kind( name, [ Math.round( own * 1e6 ), Math.round( 1000 * l ), Math.round( 1000 * h ) ], 1, ( mesh, seed ) => growSheet( mesh, { ...kept, fine: Math.min( kept.fine, l / 8 ), along: Math.min( kept.along ?? kept.fine, h / 8 ), unshut: true }, [ h, l ], ( u, v ) => {

			// ( an uneven edge, the lower corners curling away; what lies over another follows its bulges )
			const t = u / h + 0.5, e = v / l, edge = cut * noise3( e * 5, own, 1.1 ) + cut * noise3( t * 6, own, 7.3 ) * 2 * e, off = thick * ( 1.2 + 3.2 * ( 1 - t ) + 1.1 * which ) + curl * Math.max( 0, 1 - t * 3.2 ) ** 2 * ( 0.35 + 2.6 * Math.abs( e ) ) + 0.012 * noise3( ( a + v ) * 2, ( b0 + t * h ) * 1.6, 3.7 );
			return laid( Math.max( a0 - 0.12, Math.min( a1 + 0.12, a + v + edge + slip * t ) ), Math.max( - 0.12, Math.min( up + 0.04, b0 + t * h + ( 1 - t ) * edge ) ), off );

		}, seed ), { ...look, unshut: true } ), [ 0, 0, 0 ], [ 1, 0, 0 ], Y, { older: jog( s, 0.25 ) } );

	}

}

/** The way out of a side's slope at a place, and the way straight down it. */
function slopeAt( side: Side, a: number, d: number ): { out: Vec; down: Vec } {

	const down = unit( less( onSide( side, a, d - 0.05, 0 ), onSide( side, a, d + 0.05, 0 ) ) ), o = outOf( side ), across = side.round ? [ o[ 2 ], 0, - o[ 0 ] ] as Vec : side.along, out: Vec = [ across[ 1 ] * down[ 2 ] - across[ 2 ] * down[ 1 ], across[ 2 ] * down[ 0 ] - across[ 0 ] * down[ 2 ], across[ 0 ] * down[ 1 ] - across[ 1 ] * down[ 0 ] ];
	return { out: out[ 1 ] < 0 ? [ - out[ 0 ], - out[ 1 ], - out[ 2 ] ] : out, down };

}
/** Bunches bent over a hip, where two sides of straw meet and neither closes the other: every one is rooted on the other slope, comes over the edge and lies down on this one. */
function hipped( s: Structure, side: Side, straw: Straw, top: ( a: number, d: number ) => number ): void {

	const { ridge: { tuft } } = straw, tip = tipOf( side );
	if ( side.round ) return;
	for ( const e of [ 0, 1 ] as const ) {

		const end = side.ends[ e ];
		if ( ! ( 'hip' in end ) || end.hip <= 0 ) continue;
		const way = e ? 1 : - 1, of = { ...tuft, blades: Math.round( tuft.blades * 0.6 ), stalks: Math.round( tuft.stalks * 0.6 ), length: [ 0.55 * tuft.length[ 0 ], 0.7 * tuft.length[ 1 ] ] as const, held: [ 0.13, 0.035 ] as const, foot: [ 0.16, 0.05 ] as const, tips: [ 0.24, 0.05 ] as const, hangs: 0.16, stray: 0.14 };
		// ( the lowest end where the eave does )
		for ( let d = tip + 0.62 * of.length[ 1 ]; d < side.top - 0.04; d += 0.115 ) for ( const back of [ 0.02, 0.2 ] ) {

			const a = way * ( reachAt( side, e, d ) + 0.03 - back + jog( s, 0.05 ) ), { out, down } = slopeAt( side, a, d ), turn = ( back > 0.1 ? 0.16 : 0.36 ) + jog( s, 0.18 ), x = unit( from( down, side.along, - way * turn ) );
			s.place( s.kind( 'hip bunch', [], 6, ( mesh, seed ) => growBundle( mesh, of, seed ), of ), onSide( side, a, d, top( a, d ) - 0.03 + jog( s, 0.025 ) ), from( x, out, 0.03 ), out, { size: 0.9 + 0.25 * s.rng(), older: 0.08 + jog( s, 0.25 ), step: Math.round( d / 0.12 ) } );

		}

	}

}
/** What hangs from an eave that nobody has trimmed: thin bunches, long and short, bent down by their own weight, more here and fewer there. */
function fringed( s: Structure, side: Side, { of: { tuft, thick } }: Straw, bed: number ): void {

	const tip = tipOf( side ), own = s.rng() * 90, of = { ...tuft, blades: Math.round( tuft.blades * 0.3 ), stalks: Math.round( tuft.stalks * 0.25 ), length: [ 0.32, 0.86 ] as const, held: [ 0.08, 0.03 ] as const, foot: [ 0.09, 0.04 ] as const, tips: [ 0.17, 0.075 ] as const, hangs: 0.2, stray: 0.15, loose: 0.7 };
	for ( const [ from0, to ] of acrossOf( side, tip + 0.2 ) ) {

		const n = Math.round( ( to - from0 ) / 0.105 );
		for ( let k = 0; k < n; k ++ ) {

			const a = from0 + ( k + 0.5 + jog( s, 0.5 ) ) * ( to - from0 ) / n, much = 0.55 + 0.75 * noise3( a * 0.8, own, 2 ) + 0.3 * noise3( a * 3.1, own, 7 );
			if ( s.rng() > much + 0.25 ) continue;
			const { out, down } = slopeAt( side, a, tip + 0.2 ), along = unit( less( onSide( side, a + 0.02, tip + 0.2 ), onSide( side, a - 0.02, tip + 0.2 ) ) ), x = unit( from( from( down, Y, - 0.22 ), along, jog( s, 0.22 ) ) );
			s.place( s.kind( 'eave bunch', [], 6, ( mesh, seed ) => growBundle( mesh, of, seed ), of ), from( onSide( side, a, tip + 0.12 + jog( s, 0.1 ) ), out, bed + ( 0.25 + 0.5 * s.rng() ) * thick ), x, out, { size: 0.75 + 0.55 * s.rng() * Math.max( 0.4, Math.min( 1.2, much ) ), older: 0.1 + jog( s, 0.3 ) } );

		}

	}
	// ( over an open gable's edge it hangs too, outward and down, all through its thickness; straw cut by a thatcher does not )
	if ( tuft.stray > 0.03 && ! side.round ) for ( const which of [ 0, 1 ] as const ) {

		const end = side.ends[ which ], way = which ? 1 : - 1;
		if ( 'over' in end ? end.over < 0.3 : end.hip >= 0 ) continue;
		for ( let d = tip + 0.12; d < side.top - 0.04; ) {

			const a = way * ( reachAt( side, which, d ) - 0.06 - 0.16 * s.rng() ), { out, down } = slopeAt( side, a, d ), along = unit( less( onSide( side, a + 0.02, d ), onSide( side, a - 0.02, d ) ) ), much = 0.6 + 0.8 * noise3( d * 1.1, own, 11 + which );
			s.place( s.kind( 'eave bunch', [], 6, ( mesh, seed ) => growBundle( mesh, of, seed ), of ), from( onSide( side, a, d ), out, bed + ( 0.1 + 0.95 * s.rng() ) * thick ), unit( from( from( down, Y, - 0.2 ), along, way * ( 0.42 + jog( s, 0.34 ) ) ) ), out, { size: 0.6 + 0.5 * s.rng() * Math.max( 0.4, Math.min( 1.2, much ) ), older: 0.05 + jog( s, 0.3 ) } );
			d += 0.085 * Math.max( 0.3, Math.hypot( down[ 0 ], down[ 2 ] ) ) * ( 0.7 + 0.6 * s.rng() );

		}

	}

}

/** Half as many blades, each so much broader: for a roof among many. */
const thinned = ( straw: Straw ): Straw => { const less = ( of: Bundle ): Bundle => ( { ...of, blades: Math.round( of.blades / 2 ), stalks: Math.round( of.stalks / 2 ), width: [ 1.7 * of.width[ 0 ], 1.7 * of.width[ 1 ] ] } ); return { ...straw, of: { ...straw.of, tuft: less( straw.of.tuft ) }, ridge: { ...straw.ridge, tuft: less( straw.ridge.tuft ) } }; };
/** How far a slope falls away below a tuft that runs on straight from where it hangs, metres: nothing where it is flat or hollow. */
function fallsAway( side: Side, whole: number ): number {

	const tip = tipOf( side ), falls = [ 0.55, 0.7, 0.85 ].map( ( t ) => {

		const d = tip + t * ( side.top - tip ), head = onSide( side, 0, d ), { out } = slopeAt( side, 0, d );
		let low = d;
		while ( low > tip && long( less( onSide( side, 0, low ), head ) ) < 0.9 * whole ) low -= 0.03;
		const way = less( onSide( side, 0, low ), head );
		return - ( way[ 0 ] * out[ 0 ] + way[ 1 ] * out[ 1 ] + way[ 2 ] * out[ 2 ] );

	} );
	return Math.max( 0, falls.reduce( ( all, v ) => all + v, 0 ) / falls.length );

}
/** Straw bent as the roof is: on a slope that bulges its tufts would stand off it like shingles. `step`: roofs seen from afar bend theirs by one of a few amounts, so that a whole village shares its tufts. */
function bentTo( straw: Straw, { sides }: Roof, step = 0 ): Straw {

	const own = Math.max( ...sides.map( ( side ) => side.round ? 0 : fallsAway( side, straw.of.tuft.length[ 1 ] ) ) ), falls = step ? step * Math.round( own / step ) : own, bent = ( tuft: Bundle ): Bundle => ( { ...tuft, hangs: tuft.hangs + 0.85 * falls } );
	return falls < 0.02 ? straw : { ...straw, of: { ...straw.of, tuft: bent( straw.of.tuft ) }, ridge: { ...straw.ridge, tuft: bent( straw.ridge.tuft ) } };

}
/** Lays a roof; gives its wood, for whoever ties it. */
export function roofed( s: Structure, roof: Roof, kit: TribeRoof ): Stick[] {

	const sticks = ribbed( s, roof, kit ), bed = bedOf( kit );
	if ( kit.as === 'grass' ) {

		const straw = bentTo( isLoose( s ) ? thinned( kit.straw ) : kit.straw, roof, isLoose( s ) ? 0.12 : 0 );
		covered( s, { ...roof, rafter: bed }, { cover: straw } );
		for ( const side of roof.sides ) { hipped( s, side, straw, strawTop( side, straw, bed ) ); fringed( s, side, straw, bed ); }
		if ( kit.press ) pressed( s, roof, kit.press, ( side ) => strawTop( side, straw, bed ) );
		if ( kit.weights ) for ( const side of roof.sides ) weighed( s, side, kit.weights, strawTop( side, straw, bed ) );
		return sticks;

	}
	const { press, sheet, thick } = kit, on = bed + 5.4 * thick;
	roof.sides.forEach( ( side, which ) => {

		// ( measured up the slope, so that a sheet is as long wherever it lies )
		const tip = tipOf( side ), deep = side.top - tip, m = 80, run = [ 0 ];
		for ( let i = 1; i <= m; i ++ ) run.push( run[ i - 1 ] + long( less( onSide( side, 0, tip + deep * i / m, 0 ), onSide( side, 0, tip + deep * ( i - 1 ) / m, 0 ) ) ) );
		const up = run[ m ], inAt = ( v: number ) => { let i = 1; while ( i < m && run[ i ] < v ) i ++; return tip + deep * ( i - 1 + ( v - run[ i - 1 ] ) / Math.max( 1e-9, run[ i ] - run[ i - 1 ] ) ) / m; };
		barked( s, 'bark', { ...kit, sheet }, [ - reachAt( side, 0, tip ), reachAt( side, 1, tip ), up + ( which % 2 ? 0 : 0.18 ) ], ( a, b, off ) => b <= up ? onSide( side, a, inAt( b ), bed + off ) : from( from( onSide( side, a, side.top, bed + off ), outOf( side ), - ( b - up ) ), Y, - 0.4 * ( b - up ) ) );
		// ( poles outside, over the rafters, and others across them )
		const w = reachAt( side, 1, tip ) - 0.1, n = Math.max( 1, Math.round( 2 * w / press.apart ) ), rows = Math.max( 1, Math.round( up / press.every ) );
		for ( let k = 0; k <= n; k ++ ) { const a = - w + 2 * w * k / n + jog( s, 0.05 ), line = rowOn( side, a, on + 3 * press.r, tip, 0.12 ); sticks.push( stuck( s, 'pole', press.wood, [ from( line[ 0 ], unit( less( line[ 0 ], line[ 1 ] ) ), 0.15 ), ...line.slice( 1, - 1 ), from( line[ line.length - 1 ], unit( less( line[ line.length - 1 ], line[ line.length - 2 ] ) ), 0.1 ) ], press.r, { round: 0.2 } ) ); }
		for ( let j = 0; j < rows; j ++ ) for ( const line of levelsOn( side, inAt( ( j + 0.45 ) * up / rows ), on + press.r, 0.25 ) ) sticks.push( ...jointed( s, 'pole', press.wood, line, press.r ) );

	} );
	return sticks;

}
