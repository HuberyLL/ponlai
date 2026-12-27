// Stones as they were found, laid with no course and no squared corner: each goes where the last ones left room for it,
// long ones flat, small ones in between, in mud, in lime or with nothing. The wall behind them is laid by its own list
// ( `under` ), as the mud behind shells is.
//
// No stone is made for its place. A field has only so many shapes: a few dozen are grown, long ones and short ones, and
// for every gap in the plan ( render/building/plan/Fitted.ts ) the one that fits it best is turned and set, as a waller
// does with what lies about. So a house takes no more to grow than a pace of its wall.
import { type Point, type Structure, type MadeVec as Vec, growCarved } from '../../../../packages/render/making.ts';
import { type FittedPlan, type Fixed, type Spot, fitted, headAt } from '../../../../packages/render/building.ts';
import { mulberry32, noise3 } from '../../../../packages/render/data.ts';
import { Y, from, headOf, jog, seenBy } from '../Laying.ts';
import { type Rough, roughStone } from '../Rubble.ts';
import type { Flat } from './Walls.ts';

export interface Found {
	as: 'found';
	stone: Rough;
	/** how the gaps lie that the stones have to fill */
	plan: FittedPlan;
	/** how far a stone's face stands out before the wall that holds it, and by how much one before another; how wide the gaps are, metres */
	stands: number;
	proud: number;
	gap: number;
	/** how long the grown ones are against their height, and how many of each: long and flat for slabs */
	shapes?: readonly number[];
	each?: number;
	/** the wall is seen from both sides */
	both?: boolean;
	/** a row of larger ones lies across its head: how large, metres */
	cope?: number;
	/** small ones wedged in where three of the others leave a hole: how large at most, metres */
	wedged?: number;
}

const tidy = ( v: number ) => Math.round( v * 1000 ) / 1000, DEG = Math.PI / 180, SHAPES = [ 1.1, 1.5, 2.1, 3 ], SIZES = [ 0.13, 0.27 ];
/** A stone's outline, one across its shorter way: five to eight corners, no two sides alike. */
function shapeOf( aspect: number, seed: number, square = false ): Point[] {

	const rng = mulberry32( seed * 7919 + Math.round( aspect * 100 ) );
	// ( one for a corner was picked for its straight sides )
	if ( square ) return [ [ - 1, - 1 ], [ 0, - 1.02 ], [ 1, - 1 ], [ 1, 1 ], [ 0, 1.02 ], [ - 1, 1 ] ].map( ( [ x, y ] ): Point => [ x * aspect / 2 * ( 1 - 0.07 * rng() ), y / 2 * ( 1 - 0.12 * rng() ) ] );
	const n = 5 + Math.floor( 3.4 * rng() ), turn = rng() * 6.283, at = Array.from( { length: n }, ( _, k ): Point => { const a = turn + 2 * Math.PI * ( k + 0.55 * ( rng() - 0.5 ) ) / n, c = Math.cos( a ), d = Math.sin( a ), r = ( 0.86 + 0.2 * rng() ) / ( Math.abs( c ) ** 2.6 + Math.abs( d ) ** 2.6 ) ** ( 1 / 2.6 ); return [ c * r * aspect / 2, d * r / 2 ]; } );
	const [ x0, x1, y0, y1 ] = boundsOf( at );
	return at.map( ( [ x, y ] ) => [ ( ( x - x0 ) / ( x1 - x0 ) - 0.5 ) * aspect, ( y - y0 ) / ( y1 - y0 ) - 0.5 ] );

}
const boundsOf = ( line: readonly Spot[] ) => [ Math.min( ...line.map( ( p ) => p[ 0 ] ) ), Math.max( ...line.map( ( p ) => p[ 0 ] ) ), Math.min( ...line.map( ( p ) => p[ 1 ] ) ), Math.max( ...line.map( ( p ) => p[ 1 ] ) ) ] as const;
const areaOf = ( line: readonly Spot[] ) => Math.abs( line.reduce( ( t, p, i ) => { const q = line[ ( i + 1 ) % line.length ]; return t + ( p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ] ) / 2; }, 0 ) );
/** The least oblong round an outline: which way it lies, its middle, how long and how high. */
function lies( line: readonly Spot[] ): { turn: number; at: Spot; long: number; high: number } {

	let best = { turn: 0, at: [ 0, 0 ] as Spot, long: 1, high: 1 }, least = Infinity;
	for ( let k = - 9; k < 9; k ++ ) {

		const a = k * 10 * DEG, c = Math.cos( a ), d = Math.sin( a ), [ x0, x1, y0, y1 ] = boundsOf( line.map( ( [ x, y ] ): Spot => [ x * c + y * d, y * c - x * d ] ) ), l = x1 - x0, h = y1 - y0, mx = ( x0 + x1 ) / 2, my = ( y0 + y1 ) / 2;
		// ( as good as another, but level )
		if ( l >= h && l * h * ( 1 + 0.12 * Math.abs( Math.sin( a ) ) ) < least ) { least = l * h * ( 1 + 0.12 * Math.abs( Math.sin( a ) ) ); best = { turn: a, at: [ mx * c - my * d, my * c + mx * d ], long: l, high: h }; }

	}
	return best;

}
/** Sets one stone, so long and so high, its flatter side toward `out` and its face there. Long ones go deeper in. */
function setStone( s: Structure, name: string, { stone, shapes = SHAPES, each = 6 }: Found, face: Vec, x: Vec, y: Vec, out: Vec, long: number, high: number, square = false ): void {

	const aspect = shapes.reduce( ( b, v ) => Math.abs( Math.log( v * high / long ) ) < Math.abs( Math.log( b * high / long ) ) ? v : b ), base = SIZES[ high < 0.18 ? 0 : 1 ], size = Math.sqrt( long * high / aspect ) / base, deep = base * ( square ? 0.95 : 1.1 * Math.max( 1, aspect / 2.2 ) ), of = seenBy( s, { fine: stone.stone.fine, deep, stone, size: [ aspect * base, base, deep ] } ), flip = s.rng() < 0.5 ? - 1 : 1;
	const kind = s.kind( name, square ? [ tidy( aspect * base ), base, deep ] : [ tidy( aspect * base ), base ], square ? 3 : each, ( mesh, seed ) => growCarved( mesh, { ...roughStone( stone, shapeOf( aspect, seed, square ).map( ( [ u, v ] ): Point => [ u * base, v * base ] ), deep, seed ), fine: Math.min( of.fine, base / 12 ) }, seed ), of );
	// ( turned half round it is another stone )
	s.place( kind, from( face, out, - deep * size / 2 ), [ x[ 0 ] * flip, x[ 1 ] * flip, x[ 2 ] * flip ], [ y[ 0 ] * flip, y[ 1 ] * flip, y[ 2 ] * flip ], { size, older: jog( s, 0.35 ) } );

}

/** One face of a wall: from where to where along it, up to which head, and what is left out. */
interface Face { at: ( x: number, y: number, o: number ) => Vec; along: Vec; out: Vec; long: number; head: ( x: number ) => number; fixed: Fixed[] }
function faced( s: Structure, name: string, kit: Found, { at, along, out, long, head, fixed }: Face ): void {

	const n = Math.max( 1, Math.ceil( long / 0.1 ) ), high = Math.max( ...Array.from( { length: n + 1 }, ( _, k ) => head( long * k / n ) ) );
	if ( long < 0.12 || high < 0.12 ) return;
	for ( const { line: whole, as } of fitted( { long, high, fixed }, kit.plan, s.rng ) ) {

		if ( as === 'hole' || whole.length < 3 ) continue;
		// ( under a head that rises and falls the uppermost are as much lower )
		const line = whole.map( ( [ x, y ] ): Spot => [ x, Math.min( y, head( Math.max( 0, Math.min( long, x ) ) ) ) ] );
		if ( as === 'corner' ) {

			// ( its end is seen from round the corner, and stands out there as its face does here )
			const [ x0, x1, y0, y1 ] = boundsOf( line ), l = x0 < 0.05 ? x0 - kit.stands : x0, r = x1 > long - 0.05 ? x1 + kit.stands : x1;
			if ( y1 - y0 > 0.06 ) setStone( s, name, kit, at( ( l + r ) / 2, ( y0 + y1 ) / 2, kit.stands ), along, Y, out, r - l, y1 - y0 - kit.gap, true );
			continue;

		}
		const { turn, at: [ x, y ], long: l, high: h } = lies( line ), share = Math.sqrt( areaOf( line ) / ( 0.8 * l * h ) ), long2 = Math.max( 0.05, 1.07 * l * Math.min( 1.04, share ) - kit.gap ), high2 = Math.max( 0.035, 1.07 * h * Math.min( 1.04, share ) - kit.gap );
		if ( ! ( high2 > 0.04 ) ) continue;
		const a = turn + jog( s, 0.06 ), u = from( from( [ 0, 0, 0 ], along, Math.cos( a ) ), Y, Math.sin( a ) ), v = from( from( [ 0, 0, 0 ], along, - Math.sin( a ) ), Y, Math.cos( a ) );
		setStone( s, name, kit, at( x, y, kit.stands + jog( s, kit.proud ) ), u, v, out, long2, high2 );
		if ( kit.wedged ) for ( let k = 0; k < 2; k ++ ) {

			// ( somewhere on its rim, where others meet it )
			const [ p, q ] = line[ Math.floor( s.rng() * line.length ) ];
			if ( s.rng() > 0.7 || p < 0.04 || p > long - 0.04 || q < 0.03 || q > head( p ) - 0.03 ) continue;
			const w = kit.wedged * ( 0.55 + 0.45 * s.rng() ), b = jog( s, 0.6 );
			setStone( s, name, kit, at( p, q, 0.5 * kit.stands - 0.01 ), from( from( [ 0, 0, 0 ], along, Math.cos( b ) ), Y, Math.sin( b ) ), from( from( [ 0, 0, 0 ], along, - Math.sin( b ) ), Y, Math.cos( b ) ), out, w, 0.7 * w );

		}

	}

}

/** Lays the stones of such walls. Where two of them meet the longer stones go round the corner turn about, one from this wall and one from the other. */
export function foundLaid( s: Structure, name: string, kit: Found, walls: readonly Flat[] ): void {

	/** which other wall begins or ends where this one does, if any: it goes on there the same way, or round a corner; and which of the two has the first long stone of that */
	const meets = ( w: Flat, e: 0 | 1 ): { on: boolean; first: boolean; thick: number } | null => {

		const p = e ? w.to : w.from, k = walls.indexOf( w );
		let best = 1.1, found = - 1;
		walls.forEach( ( o, i ) => { if ( o !== w ) for ( const q of [ o.from, o.to ] ) { const far = Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ) / Math.max( w.thick, o.thick ); if ( far < best ) { best = far; found = i; } } } );
		if ( found < 0 ) return null;
		const o = walls[ found ];
		return { on: Math.abs( o.along[ 0 ] * w.along[ 0 ] + o.along[ 2 ] * w.along[ 2 ] ) > 0.8, first: k < found, thick: o.thick };

	};
	for ( const w of walls ) {

		const ends = [ meets( w, 0 ), meets( w, 1 ) ] as const, top = Math.max( ...w.head.map( ( h ) => h[ 1 ] ) ), usual = kit.plan.size[ 1 ];
		for ( const e of kit.both ? [ 1, - 1 ] : [ 1 ] ) {

			// ( the outer face goes on round the corner, half as far as the other wall is thick )
			const [ a, b ] = ends.map( ( q ) => q && ! q.on ? e * q.thick / 2 : 0 ), long = w.long + a + b, X = ( x: number ) => e > 0 ? x - a : w.long + b - x, along: Vec = [ w.along[ 0 ] * e, 0, w.along[ 2 ] * e ], fixed: Fixed[] = [];
			for ( const h of w.holes ?? [] ) { const m = e > 0 ? h.at + a : w.long + b - h.at, x = [ m - h.wide / 2, m + h.wide / 2 ] as const; fixed.push( { as: 'hole', foot: Math.max( 0, h.foot ), head: Math.min( top, headOf( h ) ), low: x, high: x } ); }
			( e > 0 ? ends : [ ends[ 1 ], ends[ 0 ] ] ).forEach( ( q, side ) => {

				if ( ! q || q.on || e < 0 ) return;
				const next = mulberry32( Math.round( 1000 * ( side ? w.to[ 0 ] + w.to[ 2 ] : w.from[ 0 ] + w.from[ 2 ] ) + 5e5 ) );
				for ( let y = 0, k = 0; y < top - 0.1; k ++ ) {

					const h = usual * ( 1.05 + 0.6 * next() ), own = k % 2 === 0 === q.first, arm = own ? usual * ( 2.1 + 0.9 * next() ) : 0.22, x = side ? [ long - arm, long ] as const : [ 0, arm ] as const, up = Math.min( top, y + h );
					if ( headAt( w.head, side ? w.long : 0 ) > y + 0.6 * h && ! fixed.some( ( f ) => f.foot < up && f.head > y && f.low[ 0 ] < x[ 1 ] + 0.05 && f.low[ 1 ] > x[ 0 ] - 0.05 ) ) fixed.push( { as: own ? 'corner' : 'hole', loose: own, foot: y, head: up, low: x, high: x } );
					y += h;

				}

			} );
			faced( s, name, kit, { at: ( x, y, o ) => from( from( from( w.from, w.along, X( x ) ), Y, y ), w.out, e * ( w.thick / 2 + o ) ), along, out: [ w.out[ 0 ] * e, 0, w.out[ 2 ] * e ], long, head: ( x ) => headAt( w.head, Math.max( 0, Math.min( w.long, X( x ) ) ) ), fixed } );

		}
		// ( an end that meets nothing is a face of its own )
		ends.forEach( ( q, side ) => { if ( q ) return; const p = side ? w.to : w.from, o: Vec = side ? w.along : [ - w.along[ 0 ], 0, - w.along[ 2 ] ], along: Vec = side ? [ - w.out[ 0 ], 0, - w.out[ 2 ] ] : w.out, start = from( p, along, - w.thick / 2 ); faced( s, name, kit, { at: ( x, y, off ) => from( from( from( start, along, x ), Y, y ), o, off ), along, out: o, long: w.thick, head: () => headAt( w.head, side ? w.long : 0 ), fixed: [] } ); } );
		if ( kit.cope ) for ( let x = 0.4 * kit.cope; x < w.long; ) {

			const l = kit.cope * ( 0.7 + 0.7 * s.rng() ), a = jog( s, 0.5 ), u: Vec = from( from( [ 0, 0, 0 ], w.along, Math.cos( a ) ), w.out, Math.sin( a ) ), v: Vec = from( from( [ 0, 0, 0 ], w.along, Math.sin( a ) ), w.out, - Math.cos( a ) ), lean = jog( s, 0.16 );
			for ( const o of w.thick > 1.1 * kit.cope ? [ - 0.25, 0.25 ] : [ 0 ] ) if ( ! ( w.holes ?? [] ).some( ( h ) => Math.abs( h.at - x ) < h.wide / 2 && headOf( h ) > headAt( w.head, x ) - 0.05 ) ) setStone( s, name, kit, from( from( from( from( w.from, w.along, x + jog( s, 0.05 ) ), Y, headAt( w.head, x ) + 0.1 + 0.03 * noise3( x * 2, o, 3 ) ), w.out, o * w.thick ), Y, 0.02 ), [ u[ 0 ], u[ 1 ] + lean, u[ 2 ] ], v, Y, l, Math.min( w.thick * ( o ? 0.6 : 1 ), 0.75 * l ) );
			x += 0.92 * l;

		}

	}

}
