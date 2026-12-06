import type { MeshData } from './FishGeometry.ts';

// The parts that grow on a swimmer's body: its fins, a shark's fins and tail, a turtle's flippers.
//
// Every part that grows on a body is built here, the same way for every creature (FishGeometry.ts,
// CreatureGeometry.ts), so three things hold by construction:
//
//  - Its root is a line on the body's surface. A body gives its surface as a function of two
//    coordinates of its own (`Surface`: a fish's place along it and angle round it; a turtle's
//    plastron, its place across and along); the part's root runs along it, as long as the part's
//    root chord, each station's root point taken from the surface and sunk into the body along the
//    surface's normal until the closed part's root lies inside the body's own mesh (`inside`, a
//    winding number over the body's triangles: the far levels' facets cut well inside the smooth
//    surface, so the smooth surface alone would not do).
//  - It is a closed solid: a sheet lofted out along its span, given thickness on both sides and
//    closed round its edges and its root. The thickness is the section's shape across the chord
//    (`foil`: a symmetric hydrofoil's, the NACA four-digit thickness, its leading edge round, thickest
//    three tenths back, the trailing edge thin, as fins and flippers are; `lens`: thin at both edges,
//    a tail fin's, whose both edges trail) times a ratio of the part's size (the lesser of its root
//    chord and its span), thinning toward the tip. A fleshy part keeps its ratio along its span; a
//    rayed fin is a membrane a fiftieth of its size thick over a fleshy base. A limb (a turtle's
//    flipper) is a muscular arm near the body and a flat paddle beyond: its thickness a ratio of its
//    own chord at each row, LIMB_ARM where it leaves the body, falling to LIMB_PADDLE past its wrist.
//    No part is two faces at one place.
//  - It moves by bending, never by turning as a whole. Each vertex carries its station's root point
//    and a weight (`aRoot`: xyz the root, w the weight), and the vertex stage turns it about that
//    root by the motion's angle times the weight (SwimmerMaterial.ts), as one bone of a skin would
//    (and as a pivot painted into the vertices does). The weight is 0 on the root and wherever the
//    part is still inside the body, and rises to 1 over `bend` of the span past where it leaves the
//    body: the root never leaves the body, and the part bends just outside it.
//
// aData for a part's vertices (unless the part says otherwise, `data`): x the position along the
// creature (0.5 - z: the swimming wave), y the part (PART), z the position along the span (0 root ..
// 1 tip), w the station across the chord (an integer on a ray, 0 the leading one).
//
// Each part's vertices, triangles and root vertices are recorded (`Part`), with the body's
// triangles, for the check that holds these (tools/island/verify-appendages.mjs).

export type Vec = [ number, number, number ];

/** A body's surface: the point and the outward normal at two coordinates of the body's own. */
export type Surface = ( a: number, b: number ) => { p: Vec; n: Vec };

/** A run of triangles in a mesh: the first index in its index list and the count of indices. */
export interface Range { first: number; count: number }

/** A part grown on a body, as built: its kind (PART), its vertices ( first, count ), its triangles,
 * the vertices of its root, the body's triangles and where it leaves the body (the span share). */
export interface Part { part: number; name: string; vertices: Range; triangles: Range; root: number[]; body: Range; exit: number }

/** A station of a part across its chord: where it runs at a share of its span (0 its root on the
 * body's surface, 1 its tip), the surface's outward normal at its root and its station number. */
export interface Station { at: ( eta: number ) => Vec; normal: Vec; id: number }

/** A part's build: its stations (the leading one first), the rows along its span, the notch
 * between its rays' tips (the share of the span the membrane dips by between two rays; 0 none), its
 * tissue (`flesh`: its thickness ratio throughout; `rays`: a membrane over a fleshy base; `limb`: an
 * arm then a paddle), the
 * section's shape, the share of the span it bends over past where it leaves the body (0: it never
 * bends), and its aData, where not the default (the header). */
export interface PartSpec {
	part: number; name: string;
	stations: Station[]; rows: number; notch: number;
	tissue: 'flesh' | 'rays' | 'limb'; section: 'foil' | 'lens';
	bend: number;
	data?: ( eta: number, s: Station, p: Vec ) => [ number, number, number ];
}

/** A fleshy part's thickness, a share of its size (a shark's fins, a turtle's flippers: a hydrofoil
 * some an eighth as thick as its chord). */
export const FLESH = 0.12;
/** A rayed fin's membrane, a share of its size, and its fleshy base's, which it keeps over BASE of
 * its span past the body. */
export const MEMBRANE = 0.02;
export const BASE_FLESH = 0.08;
const BASE = 0.15;
/** A limb's thickness, a share of its chord at each row: the arm's where it leaves the body (a sea
 * turtle's forelimb is a muscled forearm before its flattened hand), and the paddle's past the
 * wrist, LIMB_WRIST of its span on from where the arm leaves the body, reached over LIMB_TURN. */
export const LIMB_ARM = 0.38;
export const LIMB_PADDLE = 0.09;
const LIMB_WRIST = 0.1, LIMB_TURN = 0.3;
// the edges' least thickness, a share of the part's root thickness, so no face is ever flat
const EDGE = 0.08;
// a part never widens its thickness past this share of its root's, however its chord grows
const WIDEN = 1.3;
// the deepest a root is sunk into the body (the model's units: the total length 1)
const SINK = 0.05;

const sub = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
const add = ( a: Vec, b: Vec, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
const dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const len = ( a: Vec ) => Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] );
const norm = ( a: Vec ): Vec => {

	const l = len( a ) || 1;
	return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ];

};
const mid = ( a: Vec, b: Vec ): Vec => [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ];
const smooth = ( a: number, b: number, x: number ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

/** The outward normal of a surface by finite differences, oriented away from `inner` (a point
 * inside the body). */
export function surfaceNormal( f: ( a: number, b: number ) => Vec, a: number, b: number, inner: Vec, h = 1e-4 ): Vec {

	const n = norm( cross( sub( f( a + h, b ), f( a - h, b ) ), sub( f( a, b + h ), f( a, b - h ) ) ) );
	const p = f( a, b );
	return dot( n, sub( p, inner ) ) < 0 ? [ - n[ 0 ], - n[ 1 ], - n[ 2 ] ] : n;

}

/** `n` points along a line on a body's surface: from `at` (the body's coordinates) along `along` (a
 * direction in them), `chord` long over the surface (model units), evenly spaced. */
export function rootLine( surface: Surface, at: readonly [ number, number ], along: readonly [ number, number ], chord: number, n: number ): { p: Vec; n: Vec }[] {

	// march in small steps of the coordinates, measuring the arc length
	const steps = 400;
	const probe = 1e-3;
	const speed = len( sub( surface( at[ 0 ] + along[ 0 ] * probe, at[ 1 ] + along[ 1 ] * probe ).p, surface( at[ 0 ], at[ 1 ] ).p ) ) / probe || 1;
	const h = chord / speed / steps;
	const pts: { s: number; a: number; b: number }[] = [ { s: 0, a: at[ 0 ], b: at[ 1 ] } ];
	let s = 0, a = at[ 0 ], b = at[ 1 ], p = surface( a, b ).p;
	while ( s < chord && pts.length < steps * 8 ) {

		a += along[ 0 ] * h; b += along[ 1 ] * h;
		const q = surface( a, b ).p;
		s += len( sub( q, p ) );
		p = q;
		pts.push( { s, a, b } );

	}
	const out: { p: Vec; n: Vec }[] = [];
	for ( let k = 0; k < n; k ++ ) {

		const want = n > 1 ? chord * k / ( n - 1 ) : 0;
		let i = 1;
		while ( i < pts.length - 1 && pts[ i ].s < want ) i ++;
		const p0 = pts[ i - 1 ], p1 = pts[ i ];
		const t = p1.s > p0.s ? Math.min( 1, Math.max( 0, ( want - p0.s ) / ( p1.s - p0.s ) ) ) : 0;
		out.push( surface( p0.a + ( p1.a - p0.a ) * t, p0.b + ( p1.b - p0.b ) * t ) );

	}
	return out;

}

/** Whether p lies inside the closed mesh of the triangles `body` of M: their winding number round
 * p (the sum of the solid angles they subtend, Van Oosterom and Strackee 1983) is near one turn. */
export function inside( M: { pos: number[]; idx: number[] }, body: Range, p: Vec ): boolean {

	let w = 0;
	const P = M.pos, I = M.idx;
	for ( let i = body.first; i < body.first + body.count; i += 3 ) {

		const ia = I[ i ] * 3, ib = I[ i + 1 ] * 3, ic = I[ i + 2 ] * 3;
		const ax = P[ ia ] - p[ 0 ], ay = P[ ia + 1 ] - p[ 1 ], az = P[ ia + 2 ] - p[ 2 ];
		const bx = P[ ib ] - p[ 0 ], by = P[ ib + 1 ] - p[ 1 ], bz = P[ ib + 2 ] - p[ 2 ];
		const cx = P[ ic ] - p[ 0 ], cy = P[ ic + 1 ] - p[ 1 ], cz = P[ ic + 2 ] - p[ 2 ];
		const la = Math.hypot( ax, ay, az ), lb = Math.hypot( bx, by, bz ), lc = Math.hypot( cx, cy, cz );
		const det = ax * ( by * cz - bz * cy ) - ay * ( bx * cz - bz * cx ) + az * ( bx * cy - by * cx );
		const den = la * lb * lc + ( ax * bx + ay * by + az * bz ) * lc + ( bx * cx + by * cy + bz * cz ) * la + ( cx * ax + cy * ay + cz * az ) * lb;
		w += 2 * Math.atan2( det, den );

	}
	return Math.abs( w ) > 2 * Math.PI;

}

// the section's thickness across the chord (0 the leading edge .. 1 the trailing), 1 at its
// thickest: a symmetric NACA four-digit foil's (the closed trailing edge's coefficients), or a lens
const FOIL_MAX = 0.2969 * Math.sqrt( 0.3 ) - 0.126 * 0.3 - 0.3516 * 0.09 + 0.2843 * 0.027 - 0.1036 * 0.0081;
function section( shape: 'foil' | 'lens', x: number ): number {

	if ( shape === 'lens' ) return Math.pow( Math.max( 0, 4 * x * ( 1 - x ) ), 0.7 );
	const f = 0.2969 * Math.sqrt( x ) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x;
	return Math.max( 0, f / FOIL_MAX );

}

/** Grows a part on the body whose triangles are `body` in M (built first): the closed, thick,
 * bending solid of the header, its vertices and triangles added to M. */
export function grow( M: MeshData, body: Range, o: PartSpec ): Part {

	// the stations, with a station between each two rays whose tip dips by the notch
	type Col = Station & { dip: number };
	const cols: Col[] = [];
	for ( let k = 0; k < o.stations.length; k ++ ) {

		cols.push( { ...o.stations[ k ], dip: 0 } );
		if ( o.notch > 0 && k < o.stations.length - 1 ) {

			const a = o.stations[ k ], b = o.stations[ k + 1 ];
			cols.push( { at: ( e ) => mid( a.at( e ), b.at( e ) ), normal: norm( mid( a.normal, b.normal ) ), id: ( a.id + b.id ) / 2, dip: o.notch } );

		}

	}
	const C = cols.length, R = o.rows;
	const eta = ( c: number, r: number ) => r / R * ( 1 - cols[ c ].dip );
	const xi = ( c: number ) => C > 1 ? c / ( C - 1 ) : 0.5;

	// the size: the lesser of the root chord and the mean span
	const raw = cols.map( ( col, c ) => Array.from( { length: R + 1 }, ( _, r ) => col.at( eta( c, r ) ) ) );
	const chord = ( g: Vec[][], r: number ) => len( sub( g[ 0 ][ r ], g[ C - 1 ][ r ] ) );
	const rootChord = Math.max( chord( raw, 0 ), 1e-6 );
	const span = o.stations.reduce( ( s, st ) => s + len( sub( st.at( 1 ), st.at( 0 ) ) ), 0 ) / o.stations.length;
	const size = Math.min( rootChord, span );
	const ratio0 = o.tissue === 'flesh' ? FLESH : o.tissue === 'limb' ? LIMB_PADDLE : BASE_FLESH;
	// half the thickness at a grid point, given where the part leaves the body
	const half = ( c: number, r: number, g: Vec[][], exit: number ) => {

		const e = eta( c, r );
		if ( o.tissue === 'limb' ) {

			const ratio = LIMB_ARM + ( LIMB_PADDLE - LIMB_ARM ) * smooth( exit + LIMB_WRIST, exit + LIMB_WRIST + LIMB_TURN, e );
			return 0.5 * Math.max( ratio * chord( g, r ) * section( o.section, xi( c ) ), EDGE * ratio0 * size );

		}
		const ratio = o.tissue === 'flesh' ? FLESH : MEMBRANE + ( BASE_FLESH - MEMBRANE ) * ( 1 - smooth( exit, exit + BASE, e ) );
		const widen = Math.min( chord( g, r ) / rootChord, WIDEN );
		const t = ratio * size * widen * section( o.section, xi( c ) ) * ( 1 - e * e * e );
		return 0.5 * Math.max( t, EDGE * ratio0 * size );

	};
	// the sheet's normal at a grid point (across the chord, then along the span)
	const sheetNormal = ( g: Vec[][], c: number, r: number ): Vec => {

		const dx = sub( g[ Math.min( c + 1, C - 1 ) ][ r ], g[ Math.max( c - 1, 0 ) ][ r ] );
		const dy = sub( g[ c ][ Math.min( r + 1, R ) ], g[ c ][ Math.max( r - 1, 0 ) ] );
		return norm( cross( dx, dy ) );

	};

	// sink each station's root into the body until the root's both faces lie inside it, in steps
	// growing from a little more than its thickness (a far level's facets cut far inside the smooth
	// surface between its rings); the depth fades out along the span (its square), so the tip stays
	// where the planform puts it. A root no depth up to SINK brings inside is left at SINK: the check
	// (tools/island/verify-appendages.mjs) names it.
	const sinks = cols.map( ( col, c ) => {

		const n = sheetNormal( raw, c, 0 ), h = half( c, 0, raw, 0 ) * 1.25, p0 = raw[ c ][ 0 ];
		for ( let d = Math.max( h * 1.2, SINK * 1e-3 ); d < SINK; d *= 1.25 ) {

			const q = add( p0, col.normal, - d );
			if ( inside( M, body, q ) && inside( M, body, add( q, n, h ) ) && inside( M, body, add( q, n, - h ) ) ) return d;

		}
		return SINK;

	} );
	const at = ( c: number, e: number ) => add( cols[ c ].at( e ), cols[ c ].normal, - sinks[ c ] * ( 1 - e ) * ( 1 - e ) );
	const grid = cols.map( ( _col, c ) => Array.from( { length: R + 1 }, ( _, r ) => at( c, eta( c, r ) ) ) );

	// where the part leaves the body: the farthest any station's middle runs inside it
	let exit = 0;
	for ( let c = 0; c < C; c ++ ) for ( let k = 1; k <= 32; k ++ ) {

		const e = k / 32 * ( 1 - cols[ c ].dip );
		if ( ! inside( M, body, at( c, e ) ) ) {

			exit = Math.max( exit, ( k - 1 ) / 32 );
			break;

		}

	}
	const weight = ( e: number ) => o.bend > 0 ? smooth( exit, Math.min( 1, exit + o.bend ), e ) : 0;

	// the two faces: the sheet's middle plus and minus half the thickness along its normal
	const v0 = M.pos.length / 3, i0 = M.idx.length;
	const ids: number[][][] = [ [], [] ];
	for ( let c = 0; c < C; c ++ ) {

		ids[ 0 ].push( [] ); ids[ 1 ].push( [] );
		const root = grid[ c ][ 0 ];
		for ( let r = 0; r <= R; r ++ ) {

			const e = eta( c, r ), p = grid[ c ][ r ], n = sheetNormal( grid, c, r ), h = half( c, r, grid, exit );
			for ( const f of [ 0, 1 ] ) {

				const q = add( p, n, f ? - h : h );
				const [ d0, d2, d3 ] = o.data ? o.data( e, cols[ c ], q ) : [ 0.5 - q[ 2 ], e, cols[ c ].id ];
				ids[ f ][ c ].push( M.v( q[ 0 ], q[ 1 ], q[ 2 ], d0, o.part, d2, d3, root[ 0 ], root[ 1 ], root[ 2 ], weight( e ) ) );

			}

		}

	}
	// the faces: the front wound to face along the sheet's normal, the back the other way
	const [ F, B ] = ids;
	for ( let c = 0; c < C - 1; c ++ ) for ( let r = 0; r < R; r ++ ) M.quad( F[ c ][ r ], F[ c + 1 ][ r ], F[ c + 1 ][ r + 1 ], F[ c ][ r + 1 ] );
	const fi1 = M.idx.length;
	for ( let c = 0; c < C - 1; c ++ ) for ( let r = 0; r < R; r ++ ) M.quad( B[ c + 1 ][ r ], B[ c ][ r ], B[ c ][ r + 1 ], B[ c + 1 ][ r + 1 ] );
	// the rim round the edges and the root, closing the solid: along each edge of the front face
	// that no other front triangle shares, a strip to the back, wound against the faces' edges
	const front = new Map<string, number>();
	for ( let i = i0; i < fi1; i += 3 ) for ( let j = 0; j < 3; j ++ ) {

		const a = M.idx[ i + j ], b = M.idx[ i + ( j + 1 ) % 3 ];
		front.set( `${ a },${ b }`, ( front.get( `${ a },${ b }` ) ?? 0 ) + 1 );

	}
	const back = new Map<number, number>();
	for ( let c = 0; c < C; c ++ ) for ( let r = 0; r <= R; r ++ ) back.set( ids[ 0 ][ c ][ r ], ids[ 1 ][ c ][ r ] );
	const rim: [ number, number ][] = [];
	for ( const key of front.keys() ) {

		const [ a, b ] = key.split( ',' ).map( Number );
		if ( ! front.has( `${ b },${ a }` ) ) rim.push( [ a, b ] );

	}
	for ( const [ a, b ] of rim ) {

		const a2 = back.get( a )!, b2 = back.get( b )!;
		M.tri( b, a, a2 );
		M.tri( b, a2, b2 );

	}
	const root: number[] = [];
	for ( let c = 0; c < C; c ++ ) root.push( ids[ 0 ][ c ][ 0 ], ids[ 1 ][ c ][ 0 ] );
	return { part: o.part, name: o.name, vertices: { first: v0, count: M.pos.length / 3 - v0 }, triangles: { first: i0, count: M.idx.length - i0 }, root, body, exit };

}
