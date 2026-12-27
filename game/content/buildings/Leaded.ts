// Glass held in lead. A window is drawn as shapes laid one over another. Glass fills what is seen of each, and a lead
// runs along every rim that shows; where three meet there is a lump of solder. A lead is a strip with a groove on both
// sides, 5 to 6 mm broad, and no two pieces of glass lie in it at quite the same tilt: that is what one sees first in
// an old window.
import type { Carved, Point, DrawnStroke as Stroke, ThinSheet } from '../../../packages/render/making.ts';
import { arc, disc, growPane, growSheet, pathOf } from '../../../packages/render/making.ts';
import { THIN, bright, plainSkin } from './Making.ts';

type Mesh = Parameters<typeof growPane>[ 0 ];
/** One shape of a window: its rim, closed, its glass ( none where that is blown by itself ), the half width of the lead round it, and the shape it does not reach out of. */
export interface Shape { line: readonly Point[]; glass?: string; lead?: number; within?: number }
export interface Drawing { size: readonly [ wide: number, high: number ]; shapes: readonly Shape[]; cuts: ReadonlyArray<{ of: number; line: readonly Point[] }>; paint: ReadonlyArray<{ of: number; line: readonly Point[]; wide: number; even?: boolean }> }

/** A closed curve through points, one given twice a corner, as short steps. */
export function rounded( points: readonly Point[], step = 0.002 ): Point[] {

	const n = points.length, at = ( i: number ) => points[ ( i % n + n ) % n ], same = ( a: Point, b: Point ) => a[ 0 ] === b[ 0 ] && a[ 1 ] === b[ 1 ], out: Point[] = [];
	for ( let i = 0; i < n; i ++ ) {

		const b = at( i ), c = at( i + 1 );
		if ( same( b, c ) ) continue;
		let a = at( i - 1 ), d = at( i + 2 );
		if ( same( a, b ) ) a = [ 2 * b[ 0 ] - c[ 0 ], 2 * b[ 1 ] - c[ 1 ] ];
		if ( same( c, d ) ) d = [ 2 * c[ 0 ] - b[ 0 ], 2 * c[ 1 ] - b[ 1 ] ];
		const steps = Math.max( 1, Math.ceil( Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) / step ) );
		for ( let k = 0; k < steps; k ++ ) { const t = k / steps, p = ( e: 0 | 1 ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ); out.push( [ p( 0 ), p( 1 ) ] ); }

	}
	return out;

}
export const edged = ( points: readonly Point[] ) => rounded( points.flatMap( ( p ) => [ p, p ] ) ), circle = ( x: number, y: number, r: number ) => arc( x, y, r, 0, 2 * Math.PI * 71 / 72, 71 ), oblong = ( x0: number, y0: number, x1: number, y1: number ) => edged( [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ] );
/** A shape's sides are kept in so many slices of its height. */
const SLICES = 48;
/** Whether a place lies in a shape: only the sides that reach its height are looked at. */
function holding( line: readonly Point[], low: number, high: number ): ( x: number, y: number ) => boolean {

	const slices: number[][] = Array.from( { length: SLICES }, () => [] ), of = ( y: number ) => Math.max( 0, Math.min( SLICES - 1, Math.floor( ( y - low ) / ( high - low || 1 ) * SLICES ) ) );
	for ( let i = 0, j = line.length - 1; i < line.length; j = i ++ ) { const [ ax, ay ] = line[ i ], [ bx, by ] = line[ j ]; if ( ay !== by ) for ( let k = of( Math.min( ay, by ) ); k <= of( Math.max( ay, by ) ); k ++ ) slices[ k ].push( ax, ay, bx, by ); }
	return ( x, y ) => {

		const sides = slices[ of( y ) ];
		let odd = false;
		for ( let i = 0; i < sides.length; i += 4 ) { const ax = sides[ i ], ay = sides[ i + 1 ], bx = sides[ i + 2 ], by = sides[ i + 3 ]; if ( ay > y !== by > y && x < ax + ( y - ay ) / ( by - ay ) * ( bx - ax ) ) odd = ! odd; }
		return odd;

	};

}

/** Which shape is seen at a place, by its number; - 1 outside the window. */
function seenIn( { size: [ wide, high ], shapes }: Drawing ): ( x: number, y: number ) => number {

	const boxes = shapes.map( ( { line } ) => [ Math.min( ...line.map( ( p ) => p[ 0 ] ) ), Math.max( ...line.map( ( p ) => p[ 0 ] ) ), Math.min( ...line.map( ( p ) => p[ 1 ] ) ), Math.max( ...line.map( ( p ) => p[ 1 ] ) ) ] );
	const holds = shapes.map( ( { line }, k ) => holding( line, boxes[ k ][ 2 ], boxes[ k ][ 3 ] ) );
	const inside = ( k: number, x: number, y: number ): boolean => { const b = boxes[ k ], w = shapes[ k ].within; return x >= b[ 0 ] && x <= b[ 1 ] && y >= b[ 2 ] && y <= b[ 3 ] && holds[ k ]( x, y ) && ( w === undefined || inside( w, x, y ) ); };
	return ( x, y ) => {

		if ( Math.abs( x ) > wide / 2 || Math.abs( y ) > high / 2 ) return - 1;
		for ( let k = shapes.length - 1; k >= 0; k -- ) if ( inside( k, x, y ) ) return k;
		return - 1;

	};

}

/** The leads of a window as one net of strokes: along each rim where it shows, a frame round all, solder where they meet. */
function leadsOf( d: Drawing, half = 0.0031 ): Stroke[] {

	const seen = seenIn( d ), [ wide, high ] = d.size, out: Stroke[] = [], look = { high: 0.0009, swell: 'round', straight: true } as const;
	const run = ( line: readonly Point[], w: number, shows: ( x: number, y: number ) => boolean ) => {

		let part: Point[] = [];
		const end = () => { if ( part.length > 1 ) out.push( { line: part.filter( ( _, i ) => i % 2 === 0 || i === part.length - 1 ), wide: w, ...look } ); part = []; };
		for ( const p of line ) if ( shows( p[ 0 ], p[ 1 ] ) ) part.push( p );
		else end();
		end();

	};
	// (a rim shows where nothing laid over it is seen on both its sides)
	d.shapes.forEach( ( { line, lead = half }, k ) => run( [ ...line, line[ 0 ] ], lead, ( x, y ) => [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ].some( ( [ a, b ] ) => { const q = seen( x + 0.0009 * a, y + 0.0009 * b ); return q === k || q >= 0 && d.shapes[ q ].within === k; } ) ) );
	d.cuts.forEach( ( { of, line } ) => { const { long, at } = pathOf( line ), n = Math.ceil( long / 0.002 ); run( Array.from( { length: n + 1 }, ( _, i ) => at( i / n ).p ), half, ( x, y ) => seen( x, y ) === of ); } );
	const x = wide / 2 - 0.002, y = high / 2 - 0.002;
	out.push( { line: [ [ - x, - y ], [ x, - y ], [ x, y ], [ - x, y ], [ - x, - y ] ], wide: 0.0048, ...look } );
	const cell = 0.002, solder: Point[] = [];
	for ( let v = - high / 2 + cell; v < high / 2; v += cell ) for ( let u = - wide / 2 + cell; u < wide / 2; u += cell ) {

		const near = new Set( [ [ - 1, - 1 ], [ 1, - 1 ], [ - 1, 1 ], [ 1, 1 ] ].map( ( [ a, b ] ) => seen( u + 0.5 * cell * a, v + 0.5 * cell * b ) ) );
		if ( near.size > 2 && solder.every( ( q ) => Math.hypot( q[ 0 ] - u, q[ 1 ] - v ) > 0.009 ) ) solder.push( [ u, v ] );

	}
	return [ ...out, ...solder.map( ( [ u, v ], i ) => disc( u, v, 0.0044 + 0.001 * Math.sin( 7 * i ), { high: 0.0017, over: 0.005 } ) ) ];

}

/** Every piece of a window's glass, each in its own plane: what is seen of a shape, on a lattice whose steps the leads hide. It lies in x and y, its face toward z. */
export function growGlass( mesh: Mesh, d: Drawing, seed: number, tilts = 0.026, uneven = 2, cell = 0.002 ): void {

	const seen = seenIn( d ), [ wide, high ] = d.size, nx = Math.ceil( wide / cell ), ny = Math.ceil( high / cell ), label = new Int32Array( nx * ny ), thick = 0.003, own = ( k: number, n: number ) => { const v = Math.sin( ( k + 1 ) * 12.9898 + n * 78.233 + seed % 1000 ) * 43758.5453; return v - Math.floor( v ); };
	for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) label[ i + j * nx ] = seen( ( i + 0.5 ) * cell - wide / 2, ( j + 0.5 ) * cell - high / 2 );
	const at = ( i: number, j: number ) => i < 0 || j < 0 || i >= nx || j >= ny ? - 1 : label[ i + j * nx ], known = new Map<number, number>();
	d.shapes.forEach( ( { line, glass }, k ) => {

		if ( ! glass ) return;
		const out = mesh.surface( glass ), xs = line.map( ( p ) => p[ 0 ] ), ys = line.map( ( p ) => p[ 1 ] ), mx = ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2, my = ( Math.min( ...ys ) + Math.max( ...ys ) ) / 2, reach = Math.max( Math.max( ...xs ) - mx, Math.max( ...ys ) - my );
		// (its tilt: a large piece less, or it would leave its lead; and its waves, long one way)
		const most = tilts * Math.min( 1, 0.07 / reach ), a = most * ( 2 * own( k, 1 ) - 1 ), b = most * ( 2 * own( k, 2 ) - 1 ), turn = 6.28 * own( k, 3 ), c = Math.cos( turn ), s = Math.sin( turn );
		// (it is thicker at one side than at the other, which shifts what is seen through it)
		const wedge = ( side: number, n: number ) => 0.014 * uneven * ( 2 * own( k, 9 + 2 * side + n ) - 1 ), slope = ( x: number, y: number, side: number ): Point => { const u = x * c + y * s, v = y * c - x * s, p = 6.28 * own( k, 4 + side ), g = 0.0085 * Math.sin( 95 * u + 14 * v + p ) + 0.005 * Math.sin( 210 * u - 35 * v + 2 * p ) + 0.002 * Math.sin( 520 * u + 3 * p + 60 * v ), h = 0.004 * Math.sin( 60 * v + p ); return [ a + wedge( side, 0 ) + uneven * ( g * c - h * s ), b + wedge( side, 1 ) + uneven * ( g * s + h * c ) ]; };
		known.clear();
		const corner = ( i: number, j: number, side: 0 | 1 ): number => {

			const key = 2 * ( i + j * ( nx + 1 ) ) + side, had = known.get( key );
			if ( had !== undefined ) return had;
			const x = i * cell - wide / 2, y = j * cell - high / 2, [ p, q ] = slope( x, y, side ), l = Math.hypot( p, q, 1 ), up = side ? - 1 : 1;
			// (dirt gathers along the lead)
			let rim = 0;
			for ( let e = 0; e < 8; e ++ ) for ( const f of [ 3, 5 ] ) if ( at( Math.round( i + f * Math.cos( e * 0.785 ) ), Math.round( j + f * Math.sin( e * 0.785 ) ) ) !== k ) rim += 1 / 11;
			const v = out.count;
			out.vertex( [ x, y, a * ( x - mx ) + b * ( y - my ) + up * thick / 2 ], [ - up * p / l, - up * q / l, up / l ], x, y, [ Math.min( 1, rim ), 1, 0, own( k, 7 ) ], 0, 0, own( k, 7 ) );
			known.set( key, v );
			return v;

		};
		const i0 = Math.max( 0, Math.floor( ( mx - reach + wide / 2 ) / cell ) - 1 ), i1 = Math.min( nx, Math.ceil( ( mx + reach + wide / 2 ) / cell ) + 1 ), j0 = Math.max( 0, Math.floor( ( my - reach + high / 2 ) / cell ) - 1 ), j1 = Math.min( ny, Math.ceil( ( my + reach + high / 2 ) / cell ) + 1 );
		for ( let j = j0; j < j1; j ++ ) for ( let i = i0; i < i1; i ++ ) {

			if ( label[ i + j * nx ] !== k ) continue;
			const quad = ( p: number, q: number, r: number, t: number ) => out.index.push( p, q, r, p, r, t );
			quad( corner( i, j, 0 ), corner( i + 1, j, 0 ), corner( i + 1, j + 1, 0 ), corner( i, j + 1, 0 ) );
			quad( corner( i, j, 1 ), corner( i, j + 1, 1 ), corner( i + 1, j + 1, 1 ), corner( i + 1, j, 1 ) );
			// (its cut edges, deep in the lead)
			for ( const [ u, v, p, q, r, t ] of [ [ 0, - 1, 0, 0, 1, 0 ], [ 1, 0, 1, 0, 1, 1 ], [ 0, 1, 1, 1, 0, 1 ], [ - 1, 0, 0, 1, 0, 0 ] ] ) if ( at( i + u, j + v ) !== k ) quad( corner( i + p, j + q, 0 ), corner( i + p, j + q, 1 ), corner( i + r, j + t, 1 ), corner( i + r, j + t, 0 ) );

		}

	} );

}

/** Lines of the brush on the glass, thin at both ends unless they are even: strips a hair before its face. */
export function growPainting( mesh: Mesh, sheetOf: ThinSheet, d: Drawing, seed: number ): void {

	const seen = seenIn( d );
	d.paint.forEach( ( { of, line, wide, even }, k ) => {

		const { long, at } = pathOf( line ), z = 0.0027 + 0.00002 * ( k % 7 ), n = Math.max( 2, Math.ceil( long / 0.001 ) );
		// (as far as its own piece of glass is seen)
		const shows = Array.from( { length: n + 1 }, ( _, i ) => seen( ...at( i / n ).p ) === of );
		for ( let a = 0; a <= n; a ++ ) {

			if ( ! shows[ a ] ) continue;
			let b = a;
			while ( b < n && shows[ b + 1 ] ) b ++;
			if ( b > a ) growSheet( mesh, sheetOf, [ ( b - a ) / n * long, 2 * wide ], ( u, v ) => { const t = ( a + b ) / 2 / n + u / long, { p, way: w } = at( t ), h = even ? v : v * ( 0.18 + 0.82 * Math.sin( Math.PI * Math.min( 1, 0.12 + 0.82 * t ) ) ** 0.7 ); return [ p[ 0 ] + h * Math.sin( w ), p[ 1 ] - h * Math.cos( w ), z ]; }, seed + k );
			a = b;

		}

	} );

}

/** Lead as it is drawn into strips: bright where it was cut, grey soon after. */
export const LEAD: Omit<Carved, 'form'> = {
	...bright( [ [ 0.125, 0.13, 0.138 ], [ 0.1, 0.105, 0.113 ], [ 0.16, 0.165, 0.173 ] ], { gone: 0.14, flake: 0.005, length: 0.05, rough: 0.7, under: plainSkin( [ [ 0.19, 0.192, 0.19 ], [ 0.155, 0.158, 0.16 ], [ 0.23, 0.23, 0.224 ] ], { grime: { colour: [ 0.06, 0.055, 0.045 ], most: 0.7, from: 0.12 } } ) } ),
	face: { grain: { length: 0.02, high: 0.0002, fall: 0.8, least: 0.001 } }, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.3, 0.31 ], share: 0 }, edge: 0.0007, wears: 0.05, warped: { length: 0.06, high: 0.0007 }, fine: 0.00095,
};
/** The leads of a window in one piece. */
export const leaded = ( d: Drawing, half?: number ): Carved => ( { ...LEAD, form: { kind: 'pierced', of: leadsOf( d, half ), thick: 0.0044 } } );
/** Iron scale and powdered glass, brushed on and burnt in. */
export const PAINT: ThinSheet = { ...THIN, surface: 'glassPaint', waves: [], skin: plainSkin( [ [ 0.022, 0.016, 0.012 ], [ 0.03, 0.021, 0.015 ] ], { grime: { colour: [ 0.02, 0.015, 0.012 ], most: 0.3, from: 0.2 } } ), fine: 0.0009, along: 0.0022 };
