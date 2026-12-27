// The faces of a wall, each a flat area with its own axes: what is seen of it from in front and behind, its ends,
// and round every opening the two sides, the head and the sill. Whatever is laid on a wall, tiles, panels, paint,
// is laid on these one by one, so it runs round the corners and into the reveals by itself.
//
// Where two faces meet at an outer corner one goes through to the edge and the other stops behind it, so that no
// two pieces ever stand in the same place. Which of the two it is, is said for each end ( `ends` ).
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Area, Oblong } from './Areas.ts';
import { outlineOf } from './Arches.ts';
import { type Hole, type Stretch, alongRun, headAt, joined, longOf } from './Courses.ts';
import type { Wall } from './Skeleton.ts';

/** `at`: its lower left corner, seen from outside; along it, up it and out of it; `long`, `high`: the oblong it lies in; `area`: what it covers of that; `holes`: the openings in it that are oblong. `ends`: whether its left, right, foot and head go through to the edge ( 1 ), stop behind another face there ( - 1 ), or meet nothing ( 0 ). */
export interface Face { as: 'front' | 'back' | 'end' | 'jamb' | 'head' | 'sill' | 'top'; at: Vec; along: Vec; up: Vec; out: Vec; long: number; high: number; area: Area; holes: Oblong[]; ends: readonly [ number, number, number, number ]; run: number }

const plus = ( a: Vec, b: Vec, k: number, c: Vec = b, l = 0 ): Vec => [ a[ 0 ] + b[ 0 ] * k + c[ 0 ] * l, a[ 1 ] + b[ 1 ] * k + c[ 1 ] * l, a[ 2 ] + b[ 2 ] * k + c[ 2 ] * l ];
const ringOf = ( [ a0, a1, b0, b1 ]: Oblong ) => [ [ a0, b0 ], [ a1, b0 ], [ a1, b1 ], [ a0, b1 ] ] as const;

type Sided = Stretch & { out?: Vec };
/** A wall in a curve as short straight ones, none of which ends within an opening. `share`: how long one is at most, a share of the outer face's radius. */
export function straightened<S extends Sided>( r: S, share = 0.4, most = 0.7 ): Sided[] {

	if ( ! r.about ) return [ r ];
	const whole = longOf( r ), turn = Math.abs( r.about.turn ), R = whole / turn, full = turn > 6.28, round = ( s: number ) => ( full ? ( s % whole + whole ) % whole : s );
	// how far along the curve an opening needs, so that it finds room on a straight piece; those that lie over one another share one
	const asked = ( r.holes ?? [] ).map( ( h ) => { const half = R * Math.asin( Math.min( 0.95, ( h.wide / 2 + 0.03 ) / R ) ); return [ h.at - half, h.at + half ] as const; } ), across = asked.find( ( [ a, b ] ) => full && ( a < 0 || b > whole ) ), start = across ? round( across[ 1 ] + 0.001 ) : 0;
	const rooms: Array<[ number, number ]> = [];
	for ( const [ a, b ] of asked.map( ( [ a, b ] ) => [ round( a - start ), round( a - start ) + b - a ] as const ).sort( ( p, q ) => p[ 0 ] - q[ 0 ] ) ) { const last = rooms[ rooms.length - 1 ]; if ( last && a < last[ 1 ] ) last[ 1 ] = Math.max( last[ 1 ], b ); else rooms.push( [ Math.max( 0, a ), Math.min( whole, b ) ] ); }
	const outer = R + r.thick / 2, step = Math.min( most, Math.max( 0.1, share * outer ) ) * R / outer, cuts = [ 0 ], to = ( s: number ) => { const from = cuts[ cuts.length - 1 ], n = Math.ceil( ( s - from ) / step - 1e-6 ); if ( s - from < 1e-4 ) return; for ( let k = 1; k <= n; k ++ ) cuts.push( from + ( s - from ) * k / n ); };
	for ( const [ a, b ] of rooms ) { to( a ); if ( b > cuts[ cuts.length - 1 ] ) cuts.push( b ); }
	to( whole );
	const { at: middle } = r.about, away = ( p: Vec ): Vec => { const l = Math.hypot( p[ 0 ] - middle[ 0 ], p[ 2 ] - middle[ 1 ] ); return [ ( p[ 0 ] - middle[ 0 ] ) / l, 0, ( p[ 2 ] - middle[ 1 ] ) / l ]; }, mid = away( alongRun( r, whole / 2 ).at ), hollow = ! full && r.out !== undefined && r.out[ 0 ] * mid[ 0 ] + r.out[ 2 ] * mid[ 2 ] < 0;
	return cuts.slice( 1 ).map( ( s1, k ): Sided => {

		const s0 = cuts[ k ], from = alongRun( r, s0 + start ).at, end = alongRun( r, s1 + start ).at, long = Math.hypot( end[ 0 ] - from[ 0 ], end[ 2 ] - from[ 2 ] ), on = ( s: number ) => ( s - s0 ) * long / ( s1 - s0 ), o = away( alongRun( r, ( s0 + s1 ) / 2 + start ).at );
		const head = [ [ 0, headAt( r.head, round( s0 + start ) ) ] as const, ...r.head.map( ( [ s, h ] ) => [ round( s - start ), h ] as const ).filter( ( [ s ] ) => s > s0 + 1e-4 && s < s1 - 1e-4 ).sort( ( p, q ) => p[ 0 ] - q[ 0 ] ).map( ( [ s, h ] ) => [ on( s ), h ] as const ), [ long, headAt( r.head, full && s1 + start <= whole ? s1 + start : round( s1 + start ) ) ] as const ];
		return { from, to: end, thick: r.thick, head, out: hollow ? [ - o[ 0 ], 0, - o[ 2 ] ] : o, holes: ( r.holes ?? [] ).map( ( h ) => ( { ...h, at: round( h.at - start ) } ) ).filter( ( h ) => h.at > s0 && h.at <= s1 ).map( ( h ) => ( { ...h, at: on( h.at ) } ) ) };

	} );

}

/** The edge of an opening's head, from its left springing over the crown to the right one, or all round one that is a whole circle: along the wall, about its middle, and up from the springing. */
function bowOf( { wide, rise = 0, arch, round }: Hole ): Array<readonly [ number, number ]> {

	if ( ! arch || rise <= 0 ) return [];
	const half = outlineOf( { as: arch, wide, rise }, 0, Math.max( 0.05, wide / 12 ) ), over = [ ...half.map( ( [ x, y ] ) => [ - x, y ] as const ), ...[ ...half ].reverse().slice( half[ half.length - 1 ][ 0 ] < 1e-6 ? 1 : 0 ) ];
	return round ? [ ...over, ...over.slice( 1, - 1 ).map( ( [ x, y ] ) => [ - x, - y ] as const ), over[ 0 ] ] : over;

}
/** Every face of these walls. `out` of a wall, where it has one, says which of its two sides is the front; the left hand of its way otherwise. A wall in a curve has the faces of short straight ones. `arched`: an opening with an arch is open up to its crown and has a face under it, in short flat ones; otherwise a wall is only open up to where the arch springs. */
export function facesOfWalls( walls: readonly Sided[], arched = false ): Face[] {

	const all: Face[] = [];
	for ( const chain of joined( walls.flatMap( ( w ) => straightened( w ) ) ) ) {

		const n = chain.length, flat = chain.map( ( r ) => { const l = Math.hypot( r.to[ 0 ] - r.from[ 0 ], r.to[ 2 ] - r.from[ 2 ] ), d: Vec = [ ( r.to[ 0 ] - r.from[ 0 ] ) / l, 0, ( r.to[ 2 ] - r.from[ 2 ] ) / l ]; return { l, d, left: [ d[ 2 ], 0, - d[ 0 ] ] as Vec }; } );
		const closed = n > 2 && Math.hypot( chain[ n - 1 ].to[ 0 ] - chain[ 0 ].from[ 0 ], chain[ n - 1 ].to[ 2 ] - chain[ 0 ].from[ 2 ] ) < 0.75 * ( chain[ 0 ].thick + chain[ n - 1 ].thick );
		/** how much longer than the wall's axis a face on one hand is where it goes on into the next wall, and whether it is seen past the corner there */
		const bend = ( i: number, k: number, hand: number ): { more: number; outer: boolean } => {

			const a = flat[ i ], b = flat[ k ], e = i === ( k + n - 1 ) % n && ( k !== 0 || closed ) && k !== i ? 1 : - 1, at = chain[ i ], to = chain[ k ];
			// (where the two faces' lines cross, measured along this one from the axis's end)
			const p = e > 0 ? at.to : at.from, u = plus( p, a.left, hand * at.thick / 2 ), v = plus( to.from, b.left, hand * to.thick / 2 ), det = a.d[ 0 ] * b.d[ 2 ] - a.d[ 2 ] * b.d[ 0 ], t = ( ( v[ 0 ] - u[ 0 ] ) * b.d[ 2 ] - ( v[ 2 ] - u[ 2 ] ) * b.d[ 0 ] ) / det;
			return { more: e * t, outer: e * t > 0 };

		};
		chain.forEach( ( r, i ) => {

			const { l, d, left } = flat[ i ], before = i > 0 ? i - 1 : closed ? n - 1 : - 1, next = i < n - 1 ? i + 1 : closed ? 0 : - 1, front = r.out && r.out[ 0 ] * left[ 0 ] + r.out[ 2 ] * left[ 2 ] < 0 ? - 1 : 1, tops = r.head.map( ( h ) => h[ 1 ] ), high = Math.max( ...tops ), level = high - Math.min( ...tops ) < 1e-3;
			for ( const hand of [ 1, - 1 ] ) {

				// (seen from outside one walks with the wall's left face from its end to its beginning)
				const out: Vec = [ left[ 0 ] * hand, 0, left[ 2 ] * hand ], [ start, end ] = [ before < 0 ? { more: 0, outer: true } : bend( i, before, hand ), next < 0 ? { more: 0, outer: true } : bend( i, next, hand ) ], s0 = - start.more, s1 = l + end.more, long = s1 - s0, back = hand > 0, along: Vec = back ? [ - d[ 0 ], 0, - d[ 2 ] ] : d, at = plus( plus( r.from, d, back ? s1 : s0 ), out, r.thick / 2 ), on = ( s: number ) => back ? s1 - s : s - s0;
				// (the hollow side of a narrow curve comes to nothing)
				if ( long < 1e-3 ) continue;
				const holes = ( r.holes ?? [] ).filter( ( h ) => h.head > h.foot ).map( ( { at: m, wide, foot, head }: Hole ): Oblong => { const p = on( m - wide / 2 ), q = on( m + wide / 2 ); return [ Math.min( p, q ), Math.max( p, q ), foot, Math.min( head, high ) ]; } );
				const line = level ? [ [ long, high ], [ 0, high ] ] as const : [ ...r.head ].map( ( [ s, h ] ) => [ Math.max( 0, Math.min( long, on( s ) ) ), h ] as const ).sort( ( p, q ) => q[ 0 ] - p[ 0 ] ), roof = level ? line : [ [ long, headAt( r.head, back ? s0 : s1 ) ] as const, ...line.filter( ( [ s ] ) => s > 1e-3 && s < long - 1e-3 ), [ 0, headAt( r.head, back ? s1 : s0 ) ] as const ];
				// (at an outer corner the wall whose way ends there goes through)
				const ends = back ? [ end.outer ? 1 : 0, start.outer ? before < 0 ? 1 : - 1 : 0, 0, 1 ] as const : [ start.outer ? before < 0 ? 1 : - 1 : 0, end.outer ? 1 : 0, 0, 1 ] as const;
				all.push( { as: hand === front ? 'front' : 'back', at, along, up: [ 0, 1, 0 ], out, long, high, area: { corners: [ [ 0, 0 ], [ long, 0 ], ...roof ], holes: arched ? ( r.holes ?? [] ).filter( ( h ) => h.head > h.foot || h.round ).map( ( h ) => { const bow = bowOf( h ), [ p, q ] = [ h.at - h.wide / 2, h.at + h.wide / 2 ]; return [ ...h.round ? [] : [ [ p, h.foot ], ...bow.length ? [] : [ [ p, h.head ], [ q, h.head ] ] ], ...bow.slice( 0, h.round ? - 1 : undefined ).map( ( [ x, y ] ) => [ h.at + x, h.head + y ] ), ...h.round ? [] : [ [ q, h.foot ] ] ].map( ( [ a, b ] ) => [ on( a ), Math.min( b, high ) ] as const ); } ) : holes.map( ringOf ) }, holes, ends, run: i } );

			}
			const shut = ( as: Face[ 'as' ], at: Vec, along: Vec, up: Vec, out: Vec, long: number, high: number ): void => { if ( long > 1e-3 && high > 1e-3 ) all.push( { as, at, along, up, out, long, high, area: { corners: ringOf( [ 0, long, 0, high ] ), holes: [] }, holes: [], ends: [ - 1, - 1, as === 'end' ? 0 : as === 'jamb' ? 0 : - 1, as === 'end' ? 1 : as === 'jamb' ? 0 : - 1 ], run: i } ); };
			const half = r.thick / 2, back: Vec = [ - d[ 0 ], 0, - d[ 2 ] ], right: Vec = [ - left[ 0 ], 0, - left[ 2 ] ];
			if ( before < 0 ) shut( 'end', plus( r.from, left, half ), right, [ 0, 1, 0 ], back, r.thick, headAt( r.head, 0 ) );
			if ( next < 0 ) shut( 'end', plus( r.to, left, - half ), left, [ 0, 1, 0 ], d, r.thick, headAt( r.head, l ) );
			for ( const hole of r.holes ?? [] ) {
				const { at: m, wide, foot, head } = hole, bow = arched ? bowOf( hole ) : [];
				for ( let k = 1; k < bow.length; k ++ ) { const [ [ x0, y0 ], [ x1, y1 ] ] = [ bow[ k - 1 ], bow[ k ] ], far = Math.hypot( x1 - x0, y1 - y0 ), [ u, v ] = [ ( x1 - x0 ) / far, ( y1 - y0 ) / far ]; shut( 'head', plus( plus( r.from, d, m + x0, left, half ), [ 0, 1, 0 ], head + y0 ), [ d[ 0 ] * u, v, d[ 2 ] * u ], right, [ d[ 0 ] * v, - u, d[ 2 ] * v ], far, r.thick ); }
				if ( arched && hole.round ) continue;

				const a = plus( r.from, d, m - wide / 2, [ 0, 1, 0 ], foot ), b = plus( r.from, d, m + wide / 2, [ 0, 1, 0 ], foot ), tall = Math.min( head, high ) - foot;
				shut( 'jamb', plus( a, left, - half ), left, [ 0, 1, 0 ], d, r.thick, tall );
				shut( 'jamb', plus( b, left, half ), right, [ 0, 1, 0 ], back, r.thick, tall );
				if ( head < high - 1e-3 && ! bow.length ) shut( 'head', plus( a, left, half, [ 0, 1, 0 ], tall ), d, right, [ 0, - 1, 0 ], wide, r.thick );
				if ( foot > 1e-3 ) shut( 'sill', plus( a, right, half ), d, left, [ 0, 1, 0 ], wide, r.thick );

			}
			if ( level ) shut( 'top', plus( plus( r.from, right, half ), [ 0, 1, 0 ], high ), d, left, [ 0, 1, 0 ], l, r.thick );

		} );

	}
	return all;

}

const over = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 2 ] - b[ 2 ] ) < 0.02;
/** Walls that stand on one another as one, from the lowest one's foot. */
export function heaped( walls: readonly Wall[] ): Wall[] {

	const out: Wall[] = [];
	for ( const w of [ ...walls ].sort( ( a, b ) => a.from[ 1 ] - b.from[ 1 ] ) ) {

		const level = ( { head }: Wall ) => head.every( ( [ , h ] ) => Math.abs( h - head[ 0 ][ 1 ] ) < 1e-3 ), k = w.about ? - 1 : out.findIndex( ( q ) => ! q.about && level( q ) && Math.abs( q.thick - w.thick ) < 1e-3 && over( q.from, w.from ) && over( q.to, w.to ) && Math.abs( q.from[ 1 ] + q.head[ 0 ][ 1 ] - w.from[ 1 ] ) < 0.03 );
		if ( k < 0 ) { out.push( w ); continue; }
		const q = out[ k ], by = w.from[ 1 ] - q.from[ 1 ];
		out[ k ] = { ...q, head: w.head.map( ( [ a, h ] ) => [ a, h + by ] as const ), holes: [ ...q.holes ?? [], ...( w.holes ?? [] ).map( ( h ) => ( { ...h, foot: h.foot + by, head: h.head + by } ) ) ] };

	}
	return out;

}
/** Those that begin at one height together: only these can turn a corner into one another. */
export const levelsOf = ( walls: readonly Wall[] ): Wall[][] => { const by = new Map<number, Wall[]>(); for ( const w of walls ) { const k = Math.round( w.from[ 1 ] * 50 ); by.set( k, [ ...by.get( k ) ?? [], w ] ); } return [ ...by.values() ]; };
