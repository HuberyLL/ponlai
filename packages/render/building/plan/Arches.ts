// Arches of every shape: the line of an opening's head, the ring of stones over it, and where each stone of
// that ring lies.
//
// An arch is struck with a pair of compasses, whatever its name: half of it is one arc or two, one going
// on where the other ends, and the other half is the same seen in a mirror. A ring of stones over it lies
// on the same centres, so what is said of one arc holds for all of them: the ring's outer line is its arc
// drawn a little further out, a joint points at its centre, and where the two halves meet in a point the
// last stone on each side is cut upright. A flat one has no arc; its joints point at a place below it.
//
// All of this lies in the plane of the wall: x along it from the middle of the opening, y up from where
// the arch springs. Nothing here says what the stones are.
import type { Point } from '../../making/Drawing.ts';

/** How the head of an opening is struck. `arc`: one circle through the crown and both springings: round, segmental or like a horseshoe, by how much it rises. `pointed`: two circles that meet in a point. `basket`: three, tight at the sides and flat over the middle. `tudor`: four, tight at the sides and then nearly straight to a low point. `ogee`: it turns over below its point and runs up into it. `flat`: a straight head of stones that hold one another. */
export type ArchShape = 'arc' | 'pointed' | 'basket' | 'tudor' | 'ogee' | 'flat';
export interface Arch { as: ArchShape; wide: number; rise: number }

/** One arc of the right half: its centre, its radius, from which angle to which it goes ( from the springing up; an angle of 0 looks along x ), and on which side of it the ring lies: 1 away from its centre, - 1 toward it. */
export interface Arc { at: Point; r: number; from: number; to: number; side: 1 | - 1 }

/** The arcs of an arch's right half, from its springing to its crown. None for a flat one. */
export function arcsOf( { as, wide, rise: h }: Arch ): Arc[] {

	const a = wide / 2, one = (): Arc[] => { const R = ( a * a + h * h ) / 2 / h; return [ { at: [ 0, h - R ], r: R, from: Math.atan2( R - h, a ), to: Math.PI / 2, side: 1 } ]; };
	if ( as === 'flat' || h <= 0 ) return [];
	if ( as === 'pointed' && h > a * 1.001 ) { const R = ( a * a + h * h ) / 2 / a; return [ { at: [ a - R, 0 ], r: R, from: 0, to: Math.atan2( h, R - a ), side: 1 } ]; }
	if ( as === 'basket' && h < 0.98 * a ) {

		const r = 0.56 * h, R = ( ( a - r ) ** 2 + h * h - r * r ) / 2 / ( h - r ), turn = Math.atan2( R - h, a - r );
		return [ { at: [ a - r, 0 ], r, from: 0, to: turn, side: 1 }, { at: [ 0, h - R ], r: R, from: turn, to: Math.PI / 2, side: 1 } ];

	}
	if ( as === 'tudor' ) {

		// (the tight arc ends where a line from there to the crown would only just leave it)
		const r = Math.min( 0.42 * a, 0.6 * h );
		let turn = 1.2;
		const over = ( t: number ) => { const p: Point = [ a - r + r * Math.cos( t ), r * Math.sin( t ) - h ]; return { p, u: p[ 0 ] * Math.cos( t ) + p[ 1 ] * Math.sin( t ) }; };
		while ( turn > 0.3 && over( turn ).u < 0.02 * a ) turn -= 0.02;
		const { p, u } = over( turn ), R = ( p[ 0 ] ** 2 + p[ 1 ] ** 2 ) / 2 / Math.max( 1e-3, u ), at: Point = [ p[ 0 ] - R * Math.cos( turn ), p[ 1 ] + h - R * Math.sin( turn ) ];
		return [ { at: [ a - r, 0 ], r, from: 0, to: turn, side: 1 }, { at, r: R, from: turn, to: Math.atan2( h - at[ 1 ], - at[ 0 ] ), side: 1 } ];

	}
	if ( as === 'ogee' && h > 1.12 * a ) {

		const turn = Math.asin( Math.min( 0.96, 0.55 + 0.45 * a / h ) ), u = a - h * Math.sin( turn ), p: Point = [ a * Math.cos( turn ), a * Math.sin( turn ) ], R = - ( p[ 0 ] ** 2 + ( p[ 1 ] - h ) ** 2 ) / 2 / u, at: Point = [ p[ 0 ] + R * Math.cos( turn ), p[ 1 ] + R * Math.sin( turn ) ];
		return [ { at: [ 0, 0 ], r: a, from: 0, to: turn, side: 1 }, { at, r: R, from: turn + Math.PI, to: Math.atan2( h - at[ 1 ], - at[ 0 ] ) + ( Math.atan2( h - at[ 1 ], - at[ 0 ] ) < 0 ? 2 * Math.PI : 0 ), side: - 1 } ];

	}
	return one();

}

const on = ( { at, r, side }: Arc, turn: number, out = 0 ): Point => [ at[ 0 ] + ( r + side * out ) * Math.cos( turn ), at[ 1 ] + ( r + side * out ) * Math.sin( turn ) ];
/** Where a flat arch's joints point: so far below its foot. */
const below = ( { wide }: Arch ) => 0.95 * wide;

/** The line `out` metres outside an arch's own, from where it springs to over its crown: its right half. */
export function outlineOf( arch: Arch, out = 0, step = 0.05 ): Point[] {

	const arcs = arcsOf( arch ), line: Point[] = [];
	if ( ! arcs.length ) { const D = below( arch ); return [ [ arch.wide / 2, 0 ], [ arch.wide / 2 * ( 1 + out / D ), out ], [ 0, out ] ]; }
	arcs.forEach( ( arc, k ) => {

		const last = k === arcs.length - 1, r = arc.r + arc.side * out;
		let { from, to } = arc;
		// (further out it begins as high as the arch itself, and goes on to where it meets the other half)
		if ( ! k && from < 0 && out ) from = Math.asin( Math.max( - 1, Math.min( 1, - arc.at[ 1 ] / r ) ) );
		if ( last && arc.side > 0 && Math.abs( arc.at[ 0 ] ) > 1e-6 ) to = Math.acos( Math.max( - 1, Math.min( 1, - arc.at[ 0 ] / r ) ) );
		const n = Math.max( 2, Math.ceil( Math.abs( to - from ) * arc.r / step ) );
		for ( let i = k && ! out ? 1 : 0; i <= n; i ++ ) line.push( on( arc, from + ( to - from ) * i / n, out ) );

	} );
	// (one that runs up into its point carries a stone there that the finial stands on)
	if ( arcs[ arcs.length - 1 ].side < 0 && out ) line.push( [ 0, arch.rise + 1.15 * out ] );
	line[ line.length - 1 ] = [ 0, line[ line.length - 1 ][ 1 ] ];
	// (a ring that begins slanting stands on a slanting stone)
	return out && arcs[ 0 ].from > 1e-6 ? [ [ arch.wide / 2, 0 ], ...line ] : line;

}

const lines = new Map<string, Point[]>();
/** Half as wide as the line `out` metres outside an arch is at a height over its springing; 0 above its crown. */
export function halfAt( arch: Arch, out: number, y: number ): number {

	const name = `${ arch.as } ${ arch.wide } ${ arch.rise } ${ out }`;
	let line = lines.get( name );
	if ( ! line ) { if ( lines.size > 400 ) lines.clear(); lines.set( name, line = outlineOf( arch, out, 0.02 ) ); }
	let x = 0;
	for ( let i = 1; i < line.length; i ++ ) { const [ a, p ] = line[ i - 1 ], [ b, q ] = line[ i ]; if ( y >= Math.min( p, q ) - 1e-9 && y <= Math.max( p, q ) + 1e-9 ) x = Math.max( x, Math.abs( q - p ) < 1e-9 ? Math.max( a, b ) : a + ( b - a ) * ( y - p ) / ( q - p ) ); }
	return x;

}
/** How high the line `out` metres outside an arch goes over its springing. */
export const topOf = ( arch: Arch, out = 0 ): number => { const line = outlineOf( arch, out, 0.2 ); return Math.max( line[ line.length - 1 ][ 1 ], ...arch.as === 'arc' ? [ arch.rise + out ] : [] ); };

/** One stone of a ring: its middle, the way from the arch's inner line to its outer one there, its own outline about that middle ( x along that way ), and whether it is like most: no wedge that ends in a point or upright. */
export interface Voussoir { at: Point; way: Point; line: Point[]; whole: boolean }

/** The stones of a ring `ring` metres high over an arch, each about `tall` thick at the inner line, a joint between two. They go from the right springing over the crown to the left one. */
export function voussoirsOf( arch: Arch, ring: number, tall: number, joint = 0, { key = true }: { key?: boolean } = {} ): Voussoir[] {

	const arcs = arcsOf( arch ), out: Voussoir[] = [], add = ( corners: Point[], way: Point, whole: boolean ) => {

		const at: Point = [ corners.reduce( ( s, p ) => s + p[ 0 ], 0 ) / corners.length, corners.reduce( ( s, p ) => s + p[ 1 ], 0 ) / corners.length ], own = ( [ x, y ]: Point ): Point => { const u = x - at[ 0 ], v = y - at[ 1 ]; return [ u * way[ 0 ] + v * way[ 1 ], - u * way[ 1 ] + v * way[ 0 ] ]; };
		out.push( { at, way, line: corners.map( own ), whole } );

	};
	if ( ! arcs.length ) {

		// (an odd number, so that one stone stands in the middle)
		const D = below( arch ), n = Math.max( 3, 2 * Math.floor( arch.wide / ( tall + joint ) / 2 ) + 1 ), at = ( t: number, y: number ): Point => [ t * arch.wide / 2 * ( 1 + y / D ), y ];
		for ( let k = n - 1; k >= 0; k -- ) { const a = - 1 + 2 * k / n, b = a + 2 / n, g = joint / arch.wide, m = ( a + b ) / 2, l = Math.hypot( m * arch.wide / 2, D ); add( [ at( b - g, 0 ), at( b - g, ring ), at( a + g, ring ), at( a + g, 0 ) ], [ m * arch.wide / 2 / l, D / l ], true ); }
		return out;

	}
	// how long the inner line of the half is; one arc over the crown is laid as a whole, with a stone in the middle
	const keyed = key && arcs.length > 0 && Math.abs( arcs[ arcs.length - 1 ].at[ 0 ] ) < 1e-6, long = arcs.reduce( ( s, { r, from, to } ) => s + r * Math.abs( to - from ), 0 ), n = Math.max( 1, keyed ? Math.round( long / ( tall + joint ) - 0.5 ) + 0.5 : Math.round( long / ( tall + joint ) ) ), each = long / n;
	/** the arc on which a length along the inner line lies, and the angle there */
	const find = ( s: number ) => { let k = 0, at = s; while ( k < arcs.length - 1 && at > arcs[ k ].r * Math.abs( arcs[ k ].to - arcs[ k ].from ) - 1e-9 ) { at -= arcs[ k ].r * Math.abs( arcs[ k ].to - arcs[ k ].from ); k ++; } const { r, from, to } = arcs[ k ]; return { k, turn: from + Math.sign( to - from ) * at / r }; };
	const half: Array<{ corners: Point[]; way: Point; whole: boolean }> = [];
	for ( let i = 0; i < n - 1e-6; i ++ ) {

		const middle = keyed && i > n - 1, a = find( i * each + joint / 2 ), b = find( middle ? long : ( i + 1 ) * each - joint / 2 ), m = find( ( i + 0.5 ) * each ), crown = i + 1 > n - 1e-6 && ! keyed, first = i === 0;
		const inner = ( e: typeof a ) => on( arcs[ e.k ], e.turn ), outer = ( e: typeof a ) => on( arcs[ e.k ], e.turn, ring ), arc = arcs[ m.k ], way: Point = middle ? [ 0, 1 ] : [ arc.side * Math.cos( m.turn ), arc.side * Math.sin( m.turn ) ];
		// (a few places along the inner and the outer line, or a wide stone would bridge the curve)
		const steps = Math.max( 1, Math.round( each / 0.12 ) ), along = ( f: number ) => find( ( i * each + joint / 2 ) + f * ( each - joint ) );
		const low: Point[] = [ inner( a ) ], high: Point[] = [ outer( a ) ];
		if ( ! middle ) for ( let q = 1; q < steps; q ++ ) { low.push( inner( along( q / steps ) ) ); high.push( outer( along( q / steps ) ) ); }
		if ( first && arcs[ 0 ].from < 0 ) { const { at, r } = arcs[ 0 ], t = Math.asin( - at[ 1 ] / ( r + ring ) ); if ( t > a.turn ) high[ 0 ] = on( arcs[ 0 ], t, ring ); }
		if ( crown ) { low.push( [ joint / 2, arch.rise ] ); high.push( [ joint / 2, topOf( arch, ring ) ] ); } else { low.push( inner( b ) ); high.push( outer( b ) ); }
		if ( middle ) { const right = [ high[ 0 ], low[ 0 ] ], mirror = ( [ x, y ]: Point ): Point => [ - x, y ]; add( [ mirror( right[ 1 ] ), [ 0, arch.rise ], right[ 1 ], right[ 0 ], [ 0, arch.rise + ring ], mirror( right[ 0 ] ) ], [ 0, 1 ], true ); half.push( { corners: [], way, whole: true } ); continue; }
		half.push( { corners: [ ...low, ...high.reverse() ], way, whole: ! crown } );

	}
	const keystone = out.pop();
	for ( const h of half ) if ( h.corners.length ) add( h.corners, h.way, h.whole );
	if ( keystone ) out.push( keystone );
	for ( const h of [ ...half ].reverse() ) if ( h.corners.length ) add( h.corners.map( ( [ x, y ] ): Point => [ - x, y ] ), [ - h.way[ 0 ], h.way[ 1 ] ], h.whole );
	return out;

}
