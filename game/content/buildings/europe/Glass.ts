// What filled a medieval window: small quarries in lead held by iron bars, pictures of coloured glass,
// roundels with the scar of the glass-blower's iron, and where glass was too dear, parchment or oiled linen.
//
// A window is drawn as shapes laid one over another. Glass fills what is seen of each, and a lead runs
// along every rim that shows; where three meet there is a lump of solder. A lead is a strip with a groove
// on both sides, 5 to 6 mm broad, and no two pieces of glass lie in it at quite the same tilt: that is
// what one sees first in an old window.
import type { MasonryBlock as Block, Carved, Colour, PartMaterial, Point, DrawnStroke as Stroke, Structure, ThinSheet, Timber, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, disc, growPane, growSheet, pathOf } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Line, type Plane, type Sample, X, Y, block, carved, framed, jog, sheet, spot, standing, timber, way } from '../Laying.ts';
import { JOINER, METAL, type Mineral, OAK, THIN, bright, plainSkin } from '../Making.ts';
import { EUROPE_METALS } from './Metals.ts';

type Mesh = Parameters<typeof growPane>[ 0 ];
const { dressed, mortar } = COMMON, lime = COMMON.materials.lime as Mineral, clear = COMMON.materials.glass as Extract<PartMaterial, { kind: 'glass' }>, NONE = { ...lime.weathering.lichen, share: 0 };
/** Glass coloured in the pot. The rain of centuries has eaten its outer face, so that a haze of its own colour stands in it when light comes through. */
const pot = ( stained: Colour, haze: Colour, open = 0.5, rim = 0.8 ): PartMaterial => ( { ...clear, stained, weathering: { dust: { colour: haze, open, rim } } } );
const thin = { ...lime, shine: 0.3, grain: { ...lime.grain, rough: { length: 0.004, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0007, high: 0.00003, differ: 0.12, share: 0.5 } ], pits: [], shade: 0.12, stain: 0.05 } } as const satisfies Mineral;
const MATERIALS: Record<string, PartMaterial> = {
	stone: COMMON.materials.stone, lime, oak: OAK[ 0 ], oakEnd: OAK[ 1 ], iron: EUROPE_METALS.materials.iron, steel: METAL.steel,
	// potash glass: green from the iron in the sand, one melt more yellow than the next
	quarryA: pot( [ 0.73, 0.83, 0.68 ], [ 0.5, 0.54, 0.42 ], 0.16, 0.6 ), quarryB: pot( [ 0.79, 0.86, 0.75 ], [ 0.52, 0.55, 0.45 ], 0.14, 0.6 ), quarryC: pot( [ 0.75, 0.8, 0.58 ], [ 0.5, 0.52, 0.36 ], 0.2, 0.6 ),
	ruby: pot( [ 0.52, 0.012, 0.01 ], [ 0.62, 0.03, 0.018 ] ), rose: pot( [ 0.66, 0.035, 0.02 ], [ 0.7, 0.06, 0.03 ] ), blue: pot( [ 0.04, 0.13, 0.5 ], [ 0.08, 0.2, 0.6 ] ), night: pot( [ 0.02, 0.07, 0.36 ], [ 0.05, 0.12, 0.45 ] ), sky: pot( [ 0.09, 0.25, 0.6 ], [ 0.14, 0.32, 0.66 ] ), green: pot( [ 0.05, 0.26, 0.1 ], [ 0.08, 0.32, 0.14 ] ), olive: pot( [ 0.17, 0.33, 0.08 ], [ 0.22, 0.38, 0.12 ] ),
	gold: pot( [ 0.8, 0.44, 0.035 ], [ 0.8, 0.48, 0.07 ] ), murrey: pot( [ 0.3, 0.05, 0.15 ], [ 0.36, 0.08, 0.2 ] ), brown: pot( [ 0.4, 0.17, 0.05 ], [ 0.45, 0.2, 0.07 ] ), flesh: pot( [ 0.75, 0.53, 0.36 ], [ 0.76, 0.56, 0.4 ] ), white: pot( [ 0.72, 0.77, 0.62 ], [ 0.72, 0.74, 0.6 ] ),
	// iron scale and powdered glass burnt on
	paint: { ...thin, shine: 0.2 },
	parchment: { ...thin, shine: 0.4, through: { colour: [ 0.95, 0.72, 0.4 ], share: 0.5 }, weathering: { grime: { colour: [ 0.33, 0.21, 0.09 ], open: 0.2, low: 0.45 }, lichen: NONE, soaked: [ 0.6, 0.55, 0.46 ], slick: 0.2, moss: 0 } },
	linen: { ...thin, shine: 0.3, through: { colour: [ 0.93, 0.76, 0.48 ], share: 0.42 }, weathering: { grime: { colour: [ 0.33, 0.24, 0.12 ], open: 0.2, low: 0.45 }, lichen: NONE, soaked: [ 0.6, 0.55, 0.46 ], slick: 0.2, moss: 0 } },
};

// ---- a window drawn as shapes

/** One shape of a window: its rim, closed, its glass ( none where that is blown by itself ), the half width of the lead round it, and the shape it does not reach out of. */
interface Shape { line: readonly Point[]; glass?: string; lead?: number; within?: number }
export interface Drawing { size: readonly [ wide: number, high: number ]; shapes: readonly Shape[]; cuts: ReadonlyArray<{ of: number; line: readonly Point[] }>; paint: ReadonlyArray<{ of: number; line: readonly Point[]; wide: number; even?: boolean }> }

/** A closed curve through points, one given twice a corner, as short steps. */
function rounded( points: readonly Point[], step = 0.002 ): Point[] {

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
const holds = ( line: readonly Point[], x: number, y: number ): boolean => {

	let odd = false;
	for ( let i = 0, j = line.length - 1; i < line.length; j = i ++ ) { const [ ax, ay ] = line[ i ], [ bx, by ] = line[ j ]; if ( ay > y !== by > y && x < ax + ( y - ay ) / ( by - ay ) * ( bx - ax ) ) odd = ! odd; }
	return odd;

};

/** Which shape is seen at a place, by its number; - 1 outside the window. */
function seenIn( { size: [ wide, high ], shapes }: Drawing ): ( x: number, y: number ) => number {

	const boxes = shapes.map( ( { line } ) => [ Math.min( ...line.map( ( p ) => p[ 0 ] ) ), Math.max( ...line.map( ( p ) => p[ 0 ] ) ), Math.min( ...line.map( ( p ) => p[ 1 ] ) ), Math.max( ...line.map( ( p ) => p[ 1 ] ) ) ] );
	const inside = ( k: number, x: number, y: number ): boolean => { const b = boxes[ k ], w = shapes[ k ].within; return x >= b[ 0 ] && x <= b[ 1 ] && y >= b[ 2 ] && y <= b[ 3 ] && holds( shapes[ k ].line, x, y ) && ( w === undefined || inside( w, x, y ) ); };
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

export const LEAD: Omit<Carved, 'form'> = {
	...bright( [ [ 0.125, 0.13, 0.138 ], [ 0.1, 0.105, 0.113 ], [ 0.16, 0.165, 0.173 ] ], { gone: 0.14, flake: 0.005, length: 0.05, rough: 0.7, under: plainSkin( [ [ 0.19, 0.192, 0.19 ], [ 0.155, 0.158, 0.16 ], [ 0.23, 0.23, 0.224 ] ], { grime: { colour: [ 0.06, 0.055, 0.045 ], most: 0.7, from: 0.12 } } ) } ),
	face: { grain: { length: 0.02, high: 0.0002, fall: 0.8, least: 0.001 } }, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.3, 0.31 ], share: 0 }, edge: 0.0007, wears: 0.05, warped: { length: 0.06, high: 0.0007 }, fine: 0.00095,
};
const leaded = ( d: Drawing, half?: number ): Carved => ( { ...LEAD, form: { kind: 'pierced', of: leadsOf( d, half ), thick: 0.0044 } } );
const PAINT: ThinSheet = { ...THIN, surface: 'paint', waves: [], skin: plainSkin( [ [ 0.022, 0.016, 0.012 ], [ 0.03, 0.021, 0.015 ] ], { grime: { colour: [ 0.02, 0.015, 0.012 ], most: 0.3, from: 0.2 } } ), fine: 0.0009, along: 0.0022 };

/** Quarries: lozenges as broad and as high as said, one melt beside another. */
const QUARRIES: Drawing = ( () => {

	const wide = 0.5, high = 0.76, a = 0.1, b = 0.141, shapes: Shape[] = [];
	for ( let j = - 7; j <= 7; j ++ ) for ( let i = - 4; i <= 4; i ++ ) {

		const x = ( i + ( j % 2 ? 0.5 : 0 ) ) * a, y = j * b / 2;
		if ( Math.abs( x ) - a / 2 < wide / 2 - 0.001 && Math.abs( y ) - b / 2 < high / 2 - 0.001 ) shapes.push( { line: edged( [ [ x, y - b / 2 ], [ x + a / 2, y ], [ x, y + b / 2 ], [ x - a / 2, y ] ] ), glass: ( [ 'quarryB', 'quarryA', 'quarryB', 'quarryC', 'quarryA' ] as const )[ Math.floor( 5 * Math.abs( Math.sin( 37.1 * i + 91.7 * j ) ) ) ] } );

	}
	return { size: [ wide, high ], shapes, cuts: [], paint: [] };

} )();

/** A saint in a round on a mosaic ground, as the glaziers of the thirteenth century set them: blue lozenges between strips of red, a border of leaves, pearls round the picture. */
const SAINT: Drawing = ( () => {

	const wide = 0.56, high = 0.76, W = wide / 2, H = high / 2, shapes: Shape[] = [], cuts: Array<{ of: number; line: Point[] }> = [], paint: Array<{ of: number; line: Point[]; wide: number; even?: boolean }> = [];
	// (what is painted belongs to one piece and ends at its lead)
	let of = 0;
	const add = ( line: readonly Point[], glass: string, more: Partial<Shape> = {} ) => shapes.push( { line, glass, ...more } ) - 1, // (no line of a brush runs quite where its neighbour does; those of the face were drawn with care)
		brush = ( w: number, ...line: Point[] ) => paint.push( { of, line: line.map( ( [ x, y ], i ): Point => { const q = 7 * paint.length + 3 * i, far = Math.abs( x ) < 0.03 && y > 0.035 && y < 0.13 ? 0 : Math.min( 0.0016, w ); return [ x + far * Math.sin( q ), y + far * Math.sin( 1.7 * q + 1 ) ]; } ), wide: w * ( 1 + 0.22 * Math.sin( 5 * paint.length ) ) } ), pearl = ( x: number, y: number, r: number ) => paint.push( { of, line: arc( x, y, r, 0, 2 * Math.PI, 12 ), wide: 0.0007, even: true } );
	// the mosaic
	const outer = 0.013, band = 0.052, inner = 0.012, all = outer + band + inner;
	add( oblong( - W, - H, W, H ), 'white' );
	const mosaic = add( oblong( - W + all, - H + all, W - all, H - all ), 'ruby' ), p = 0.0535, inset = 0.0072;
	for ( let j = - 8; j <= 8; j ++ ) for ( let i = - 6; i <= 6; i ++ ) {

		if ( ( i + j ) % 2 ) continue;
		const x = i * p, y = j * p, r = p - 1.41 * inset;
		if ( Math.abs( x ) > W - 0.05 || Math.abs( y ) > H - 0.05 || Math.hypot( x, y ) < 0.15 ) continue;
		of = add( edged( [ [ x, y - r ], [ x + r, y ], [ x, y + r ], [ x - r, y ] ] ), [ 'blue', 'night', 'sky', 'blue', 'night' ][ Math.abs( i * 3 + j * 7 + i * j ) % 5 ], { within: mosaic } );
		// (a trellis with a ring in its middle)
		pearl( x, y, 0.0085 );
		for ( const e of [ - 1, 1 ] ) for ( const f of [ - 1, 1 ] ) brush( 0.0007, [ x + e * 0.0065, y + f * 0.0065 ], [ x + e * 0.5 * r * 0.9, y + f * 0.5 * r * 0.9 ] );

	}
	for ( let j = - 8; j <= 8; j ++ ) for ( let i = - 6; i <= 6; i ++ ) if ( ( i + j ) % 2 && Math.abs( i * p ) < W - 0.05 && Math.abs( j * p ) < H - 0.05 && Math.hypot( i, j ) * p > 0.19 ) add( circle( i * p, j * p, 0.0098 ), 'gold', { within: mosaic } );
	// the border: leaves on red and blue by turns between two fillets of white
	const leaf = ( x: number, y: number, a: number, glass: string ) => {

		const c = Math.cos( a ), s = Math.sin( a ), t = ( [ u, v ]: Point ): Point => [ x + u * c - v * s, y + u * s + v * c ];
		of = add( rounded( ( [ [ 0, - 0.0225 ], [ 0, - 0.0225 ], [ 0.0135, - 0.0165 ], [ 0.0195, - 0.003 ], [ 0.0125, 0.003 ], [ 0.0125, 0.013 ], [ 0, 0.0235 ], [ 0, 0.0235 ], [ - 0.0125, 0.013 ], [ - 0.0125, 0.003 ], [ - 0.0195, - 0.003 ], [ - 0.0135, - 0.0165 ] ] as Point[] ).map( t ) ), glass, { lead: 0.0022 } );
		brush( 0.0009, t( [ 0, - 0.018 ] ), t( [ 0, 0 ] ), t( [ 0, 0.018 ] ) );
		for ( const e of [ - 1, 1 ] ) { brush( 0.0008, t( [ 0, - 0.012 ] ), t( [ e * 0.008, - 0.0115 ] ), t( [ e * 0.0145, - 0.005 ] ) ); brush( 0.0007, t( [ 0, - 0.001 ] ), t( [ e * 0.005, 0.003 ] ), t( [ e * 0.009, 0.01 ] ) ); }

	};
	for ( const e of [ - 1, 1 ] ) {

		const mid = outer + band / 2, up = ( H - mid - band / 2 ) * 2 / 9, across = ( W - mid - band / 2 ) * 2 / 6;
		for ( let k = 0; k < 9; k ++ ) { const y = - H + mid + band / 2 + ( k + 0.5 ) * up, x = e * ( W - mid ); add( oblong( x - band / 2, y - up / 2, x + band / 2, y + up / 2 ), k % 2 ? 'night' : k % 4 ? 'ruby' : 'rose' ); leaf( x, y, 0, [ 'olive', 'white', 'gold' ][ ( k + ( e > 0 ? 1 : 0 ) ) % 3 ] ); }
		for ( let k = 0; k < 6; k ++ ) { const x = - W + mid + band / 2 + ( k + 0.5 ) * across, y = e * ( H - mid ); add( oblong( x - across / 2, y - band / 2, x + across / 2, y + band / 2 ), k % 2 ? 'ruby' : 'blue' ); leaf( x, y, e > 0 ? Math.PI / 2 : - Math.PI / 2, [ 'gold', 'olive', 'white' ][ k % 3 ] ); }
		for ( const f of [ - 1, 1 ] ) { const x = e * ( W - mid ), y = f * ( H - mid ); add( oblong( x - band / 2, y - band / 2, x + band / 2, y + band / 2 ), 'green' ); of = add( circle( x, y, 0.016 ), 'gold' ); pearl( x, y, 0.005 ); for ( let k = 0; k < 6; k ++ ) brush( 0.0008, [ x + 0.0065 * Math.cos( k * 1.047 ), y + 0.0065 * Math.sin( k * 1.047 ) ], [ x + 0.0125 * Math.cos( k * 1.047 ), y + 0.0125 * Math.sin( k * 1.047 ) ] ); }

	}
	const R = 0.2;
	// the round: a ring of pearls, a ring of red, the blue of heaven
	const pearls = add( circle( 0, 0, R ), 'white' ), red = add( circle( 0, 0, R - 0.0185 ), 'ruby' ), sky = add( circle( 0, 0, R - 0.033 ), 'blue' );
	of = pearls;
	for ( let k = 0; k < 62; k ++ ) pearl( ( R - 0.0092 ) * Math.cos( k / 62 * 6.2832 ), ( R - 0.0092 ) * Math.sin( k / 62 * 6.2832 ), 0.0043 );
	for ( let k = 0; k < 8; k ++ ) { const a = ( k + 0.5 ) * Math.PI / 4, ray = ( from: number, to: number, b: number ): Point[] => [ [ from * Math.cos( b ), from * Math.sin( b ) ], [ to * Math.cos( b ), to * Math.sin( b ) ] ]; cuts.push( { of: pearls, line: ray( R - 0.02, R, a ) }, { of: red, line: ray( R - 0.035, R - 0.018, a + 0.3 ) } ); }
	for ( const e of [ - 1, 1 ] ) cuts.push( { of: sky, line: [ [ e * 0.045, 0.085 ], [ e * 0.17, 0.1 ] ] }, { of: sky, line: [ [ e * 0.04, 0.004 ], [ e * 0.17, 0.02 ] ] } );
	// the figure to its waist
	const on = { within: sky, lead: 0.0023 }, mirror = ( half: Point[] ): Point[] => [ ...half, ...[ ...half ].reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ];
	add( circle( 0, 0.077, 0.0655 ), 'ruby', on );
	const halo = add( circle( 0, 0.077, 0.055 ), 'gold', on );
	const mantle = add( rounded( mirror( [ [ 0.02, 0.026 ], [ 0.055, 0.014 ], [ 0.092, - 0.012 ], [ 0.114, - 0.06 ], [ 0.127, - 0.12 ], [ 0.14, - 0.2 ], [ 0.14, - 0.2 ] ] ) ), 'murrey', on );
	const robe = add( rounded( [ [ - 0.024, 0.027 ], [ - 0.024, 0.027 ], [ 0.024, 0.027 ], [ 0.024, 0.027 ], [ 0.043, - 0.02 ], [ 0.05, - 0.085 ], [ 0.062, - 0.2 ], [ 0.062, - 0.2 ], [ - 0.028, - 0.2 ], [ - 0.028, - 0.2 ], [ - 0.034, - 0.09 ], [ - 0.038, - 0.02 ] ] ), 'olive', on );
	cuts.push( { of: robe, line: [ [ - 0.06, - 0.105 ], [ 0.08, - 0.113 ] ] }, { of: mantle, line: [ [ 0.04, - 0.045 ], [ 0.13, - 0.03 ] ] }, { of: mantle, line: [ [ - 0.02, - 0.135 ], [ - 0.14, - 0.13 ] ] } );
	const collar = add( rounded( [ [ - 0.026, 0.03 ], [ - 0.026, 0.03 ], [ 0.026, 0.03 ], [ 0.026, 0.03 ], [ 0.021, 0.012 ], [ 0, 0.003 ], [ - 0.021, 0.012 ] ] ), 'gold', on );
	// (sleeve and hand raised to bless; the other hand under the book)
	const sleeve = add( rounded( [ [ - 0.112, - 0.075 ], [ - 0.085, - 0.062 ], [ - 0.052, - 0.07 ], [ - 0.052, - 0.07 ], [ - 0.046, - 0.098 ], [ - 0.046, - 0.098 ], [ - 0.075, - 0.118 ], [ - 0.115, - 0.125 ] ] ), 'sky', on );
	const cuff = add( edged( [ [ - 0.066, - 0.063 ], [ - 0.036, - 0.052 ], [ - 0.03, - 0.066 ], [ - 0.06, - 0.08 ] ] ), 'gold', on );
	const hand = add( rounded( [ [ - 0.058, - 0.056 ], [ - 0.067, - 0.036 ], [ - 0.064, - 0.016 ], [ - 0.067, 0.012 ], [ - 0.06, 0.017 ], [ - 0.053, 0.014 ], [ - 0.046, 0.017 ], [ - 0.04, 0.011 ], [ - 0.041, - 0.012 ], [ - 0.03, - 0.016 ], [ - 0.022, - 0.008 ], [ - 0.0165, - 0.015 ], [ - 0.027, - 0.035 ], [ - 0.037, - 0.05 ] ] ), 'flesh', on );
	const other = add( rounded( [ [ 0.048, - 0.116 ], [ 0.07, - 0.137 ], [ 0.1, - 0.135 ], [ 0.112, - 0.115 ], [ 0.102, - 0.104 ] ] ), 'flesh', on );
	const book = add( edged( [ [ 0.031, - 0.034 ], [ 0.1, - 0.026 ], [ 0.107, - 0.109 ], [ 0.038, - 0.118 ] ] ), 'rose', on );
	// hair and beard round the face
	const hair = add( rounded( mirror( [ [ 0, 0.127 ], [ 0.022, 0.122 ], [ 0.0365, 0.1 ], [ 0.039, 0.075 ], [ 0.034, 0.05 ], [ 0.021, 0.029 ], [ 0.007, 0.0155 ] ] ) ), 'brown', on );
	const face = add( rounded( mirror( [ [ 0, 0.111 ], [ 0.015, 0.108 ], [ 0.0245, 0.092 ], [ 0.0245, 0.07 ], [ 0.0185, 0.052 ], [ 0.009, 0.041 ] ] ) ), 'flesh', { ...on, lead: 0.0019 } );
	for ( const e of [ - 1, 1 ] ) {

		of = face;
		// brow and nose in one stroke, the eye with its lids, the cheek
		brush( 0.0012, [ e * 0.0195, 0.0855 ], [ e * 0.012, 0.0905 ], [ e * 0.0045, 0.0865 ], [ e * 0.0024, 0.077 ], [ e * 0.003, 0.0685 ], [ e * 0.0045, 0.066 ] );
		brush( 0.0009, [ e * 0.0185, 0.0805 ], [ e * 0.0125, 0.0845 ], [ e * 0.0062, 0.0798 ] );
		brush( 0.0006, [ e * 0.0175, 0.0793 ], [ e * 0.0122, 0.0765 ], [ e * 0.007, 0.0793 ] );
		paint.push( { of, line: [ [ e * 0.0124 - 0.0012, 0.0805 ], [ e * 0.0124 + 0.0012, 0.0805 ] ], wide: 0.0016, even: true } );
		brush( 0.0005, [ e * 0.0185, 0.073 ], [ e * 0.0155, 0.066 ], [ e * 0.0095, 0.061 ] );
		// moustache and locks
		brush( 0.0013, [ 0, 0.0608 ], [ e * 0.006, 0.0597 ], [ e * 0.0115, 0.0535 ], [ e * 0.0135, 0.0475 ] );
		of = hair;
		for ( let k = 0; k < 4; k ++ ) { brush( 0.0009, [ e * 0.004, 0.118 - 0.001 * k ], [ e * ( 0.017 + 0.0035 * k ), 0.1165 - 0.0045 * k ], [ e * ( 0.0275 + 0.0025 * k ), 0.098 - 0.002 * k ], [ e * ( 0.0275 + 0.0025 * k ), 0.075 - 0.004 * k ] ); brush( 0.0009, [ e * ( 0.0285 - 0.0065 * k ), 0.057 - 0.0055 * k ], [ e * ( 0.0225 - 0.005 * k ), 0.043 - 0.003 * k ], [ e * ( 0.0125 - 0.003 * k ), 0.029 - 0.002 * k ] ); }

	}
	of = face;
	brush( 0.0009, [ - 0.0048, 0.0657 ], [ 0, 0.0637 ], [ 0.0048, 0.0657 ] );
	brush( 0.0011, [ - 0.0052, 0.0565 ], [ 0, 0.0552 ], [ 0.0052, 0.0565 ] );
	brush( 0.0006, [ - 0.003, 0.0515 ], [ 0, 0.0507 ], [ 0.003, 0.0515 ] );
	for ( const y of [ 0.101, 0.0975 ] ) brush( 0.0005, [ - 0.008, y ], [ 0, y + 0.0014 ], [ 0.008, y ] );
	// rays in the halo, pearls on its rim
	of = halo;
	for ( let k = 0; k < 24; k ++ ) { const a = - 0.7 + k / 23 * ( Math.PI + 1.4 ), c = Math.cos( a ), t = Math.sin( a ); brush( 0.0007, [ 0.0425 * c, 0.077 + 0.0425 * t ], [ 0.0515 * c, 0.077 + 0.0515 * t ] ); }
	// folds: they hang from the shoulders and gather at the arms
	of = mantle;
	for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < 5; k ++ ) brush( 0.0015 - 0.0001 * k, [ e * ( 0.041 + 0.011 * k ), 0.007 - 0.0055 * k ], [ e * ( 0.058 + 0.011 * k ), - 0.05 - 0.004 * k ], [ e * ( 0.07 + 0.0115 * k ), - 0.105 ], [ e * ( 0.073 + 0.013 * k ), - 0.168 ] );
	// (a finer line beside each, for the shade)
	for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < 5; k ++ ) for ( const [ d, long ] of [ [ 0.0032, 0.75 ], [ 0.0058, 0.5 ] ] ) brush( 0.0006, [ e * ( 0.045 + 0.011 * k + d ), - 0.012 - 0.0055 * k ], [ e * ( 0.058 + 0.011 * k + d ), - 0.05 - 0.004 * k ], [ e * ( 0.067 + 0.0115 * k + d ), - 0.05 - 0.07 * long ] );
	of = robe;
	for ( let k = 0; k < 6; k ++ ) for ( const [ d, long ] of [ [ 0.003, 0.8 ], [ 0.0052, 0.5 ] ] ) brush( 0.0006, [ - 0.0235 + 0.0098 * k + d, - 0.025 ], [ - 0.023 + 0.0105 * k + d, - 0.07 ], [ - 0.0205 + 0.012 * k + d, - 0.07 - 0.08 * long ] );
	for ( let k = 0; k < 6; k ++ ) brush( 0.0013, [ - 0.024 + 0.0095 * k, - 0.004 - 0.004 * Math.abs( k - 2.5 ) ], [ - 0.023 + 0.0105 * k, - 0.07 ], [ - 0.019 + 0.0125 * k, - 0.165 ] );
	of = sleeve;
	for ( let k = 0; k < 3; k ++ ) brush( 0.0011, [ - 0.056 - 0.002 * k, - 0.076 - 0.0065 * k ], [ - 0.08, - 0.073 - 0.011 * k ], [ - 0.105, - 0.083 - 0.013 * k ] );
	of = cuff;
	for ( const [ x, y ] of [ [ - 0.0565, - 0.066 ], [ - 0.0465, - 0.0625 ], [ - 0.0375, - 0.059 ] ] ) pearl( x, y, 0.0028 );
	of = collar;
	for ( const x of [ - 0.017, - 0.0085, 0, 0.0085, 0.017 ] ) pearl( x, 0.0125 + 0.012 * ( x / 0.017 ) ** 2 * 0.55, 0.0023 );
	of = hand;
	brush( 0.0009, [ - 0.0535, 0.014 ], [ - 0.053, 0.0 ], [ - 0.052, - 0.014 ] );
	brush( 0.0009, [ - 0.044, - 0.013 ], [ - 0.052, - 0.018 ], [ - 0.061, - 0.017 ] );
	brush( 0.0008, [ - 0.046, - 0.024 ], [ - 0.054, - 0.026 ], [ - 0.061, - 0.025 ] );
	brush( 0.0007, [ - 0.034, - 0.022 ], [ - 0.041, - 0.034 ], [ - 0.05, - 0.04 ] );
	of = other;
	for ( let k = 0; k < 3; k ++ ) brush( 0.0008, [ 0.066 + 0.011 * k, - 0.119 ], [ 0.069 + 0.011 * k, - 0.131 ] );
	// the book: a border, a boss at each corner and one in the middle
	const cover = ( u: number, v: number ): Point => { const a: Point = [ 0.031 + 0.069 * u, - 0.034 + 0.008 * u ], b: Point = [ 0.038 + 0.069 * u, - 0.118 + 0.009 * u ]; return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * v, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * v ]; };
	of = book;
	paint.push( { of, line: [ [ 0.13, 0.12 ], [ 0.5, 0.12 ], [ 0.87, 0.12 ], [ 0.87, 0.5 ], [ 0.87, 0.88 ], [ 0.5, 0.88 ], [ 0.13, 0.88 ], [ 0.13, 0.5 ], [ 0.13, 0.12 ] ].map( ( [ u, v ] ) => cover( u, v ) ), wide: 0.0008, even: true } );
	for ( const [ u, v, r ] of [ [ 0.5, 0.5, 0.0085 ], [ 0.5, 0.5, 0.004 ], [ 0.27, 0.25, 0.0036 ], [ 0.73, 0.25, 0.0036 ], [ 0.27, 0.75, 0.0036 ], [ 0.73, 0.75, 0.0036 ] ] ) pearl( ...cover( u, v ), r );
	return { size: [ wide, high ], shapes, cuts, paint };

} )();

/** Roundels in rows, each row set between those of the last, small three-cornered pieces between them. */
const ROUNDELS = ( () => {

	const r = 0.0505, wide = 5 * 2.06 * r, row = 2.06 * r * 0.866, rows = 7, high = ( rows - 1 ) * row + 2.06 * r, at: Point[] = [], shapes: Shape[] = [ { line: oblong( - wide / 2, - high / 2, wide / 2, high / 2 ), glass: 'quarryC' } ];
	for ( let j = 0; j < rows; j ++ ) for ( let i = - 3; i <= 3; i ++ ) { const x = ( i + ( j % 2 ? 0.5 : 0 ) ) * 2.06 * r, y = ( j - ( rows - 1 ) / 2 ) * row; if ( Math.abs( x ) < wide / 2 - 0.9 * r ) { at.push( [ x, y ] ); shapes.push( { line: circle( x, y, r ) } ); } }
	// (where a row ends the room for half a one is closed with a cut piece)
	return { r, at, drawing: { size: [ wide, high ], shapes, cuts: [], paint: [] } as Drawing };

} )();
/** A small disc spun on the iron: thick where that was broken off, rings about it, its rim folded over. It lies in x and y, its face toward z. */
function growRoundel( mesh: Mesh, surface: string, r: number, seed: number ): void {

	const own = ( n: number ) => { const v = Math.sin( ( n + 1 ) * 12.9898 + ( seed % 9973 ) * 0.713 ) * 43758.5453; return v - Math.floor( v ); }, out = mesh.surface( surface ), rings = 90, round = 120, ox = 0.003 * ( own( 1 ) - 0.5 ), oy = 0.003 * ( own( 2 ) - 0.5 ), apart = 0.0085 + 0.003 * own( 3 ), phase = 6.28 * own( 4 ), a0 = 0.02 * ( own( 5 ) - 0.5 ), b0 = 0.02 * ( own( 6 ) - 0.5 ), scar = 0.0075 + 0.0035 * own( 7 ), tall = 0.0045 + 0.003 * own( 8 );
	const high = ( x: number, y: number, side: number ): number => {

		const u = x - ox, v = y - oy, q = Math.hypot( u, v ), a = Math.atan2( v, u ), wave = 0.00011 * Math.sin( 6.28 * q / apart + phase + 0.35 * Math.sin( a + phase ) + 2 * side ) + 0.00005 * Math.sin( 6.28 * q / ( 0.43 * apart ) + 2 * phase ) + 0.0002 * Math.sin( 60 * u + phase ) * Math.sin( 45 * v );
		const knob = Math.exp( - ( ( q / scar ) ** 4 ) ) * ( 1 + 0.22 * Math.sin( 3 * a + phase ) + 0.07 * Math.sin( 520 * u ) * Math.sin( 430 * v + phase ) ), thick = 0.0013 + 0.0011 * Math.exp( - ( ( q / 0.022 ) ** 2 ) );
		const rim = 0.0011 * Math.exp( - ( ( ( Math.hypot( x, y ) - r + 0.0045 ) / 0.0016 ) ** 2 ) );
		return thick + wave + rim + knob * ( side ? 0.12 : 1 ) * tall;

	};
	const firsts: number[] = [];
	for ( const side of [ 0, 1 ] ) {

		const up = side ? - 1 : 1, first = out.count, e = 0.00025;
		firsts.push( first );
		for ( let j = 0; j <= rings; j ++ ) for ( let i = 0; i <= round; i ++ ) {

			// (columns run round, rows outward: the back goes round the other way and so looks back)
			const a = - up * i / round * 2 * Math.PI, q = r * j / rings, x = q * Math.cos( a ), y = q * Math.sin( a ), gx = ( high( x + e, y, side ) - high( x - e, y, side ) ) / ( 2 * e ), gy = ( high( x, y + e, side ) - high( x, y - e, side ) ) / ( 2 * e ), l = Math.hypot( gx, gy, 1 );
			out.vertex( [ x, y, a0 * x + b0 * y + up * high( x, y, side ) ], [ ( - up * a0 - gx ) / l, ( - up * b0 - gy ) / l, up / l ], x, y, [ Math.max( 0, ( q / r - 0.86 ) / 0.14 ), 1, 0, own( 9 ) ], 0, 0, own( 9 ) );

		}
		// (columns cross rows: round clockwise from the front, outward, looks to the front)
		out.grid( first, rings, round );

	}

}

/** Stone round an opening: two jambs of three stones, a sill and a head. */
const JAMB = { stone: { ...dressed, size: [ 0.17, 0.25, 0.2 ] as Vec, marks: dressed.marks.map( ( m ) => m.kind === 'strokes' ? { ...m, deep: 0.0012, share: 0.5, sure: 0.45 } : m ), chips: { ...dressed.chips, per: 7, corners: 0.2 } } as Block, joint: { ...mortar, size: [ 0.16, 1, 0.18 ] as Vec } as Block };
/** The frame and the laths of a window that has no glass. */
const stile: Timber = { ...JOINER, wood: 'oak', end: 'oakEnd', size: [ 1, 0.055, 0.05 ], edge: [ 0.0012, 0.005 ] }, lath: Timber = { ...stile, size: [ 1, 0.017, 0.013 ], edge: [ 0.0007, 0.0026 ], fine: [ 0.0024, 0.0009 ], broad: { kind: 'split', long: 0.12, wide: 0.007, high: 0.0004 } };
const HIDE: ThinSheet = {
	...THIN, surface: 'parchment', waves: [ { long: 0.14, wide: 0.1, high: 0.0016 }, { long: 0.03, wide: 0.04, high: 0.00035 } ], fine: 0.0028,
	skin: plainSkin( [ [ 0.7, 0.56, 0.35 ], [ 0.66, 0.51, 0.3 ], [ 0.74, 0.61, 0.4 ] ], { drift: [ 0.24, 0.16 ], mottle: [ [ 0.05, 0.05 ], [ 0.012, 0.07 ], [ 0.004, 0.08 ] ], roughness: [ 0.55, 0.2 ], coats: [ { colour: [ [ 0.55, 0.39, 0.2 ], [ 0.5, 0.34, 0.17 ] ], share: 0.26, cover: 0.3, length: 0.16, roughness: 0.55 }, { colour: [ [ 0.8, 0.71, 0.52 ], [ 0.82, 0.74, 0.57 ] ], share: 0.24, cover: 0.24, length: 0.09, streak: 2.4, roughness: 0.55 }, { colour: [ [ 0.36, 0.22, 0.1 ], [ 0.3, 0.18, 0.08 ] ], share: 0.14, cover: 0.45, length: 0.007, gather: [ 0.09, 0.8 ], roughness: 0.6 } ] } ),
};
const OILED: ThinSheet = {
	...HIDE, surface: 'linen', waves: [ { long: 0.2, wide: 0.12, high: 0.0014 }, { long: 0.05, wide: 0.04, high: 0.0004 } ], marks: [ { kind: 'cloth', on: [ 'top' ], apart: 0.0016, high: 0.00016 } ], fine: 0.0016,
	skin: plainSkin( [ [ 0.6, 0.48, 0.3 ], [ 0.56, 0.44, 0.27 ], [ 0.64, 0.52, 0.34 ] ], { drift: [ 0.28, 0.14 ], mottle: [ [ 0.06, 0.05 ], [ 0.004, 0.08 ] ], roughness: [ 0.6, 0.2 ], coats: [ { colour: [ [ 0.46, 0.33, 0.17 ], [ 0.4, 0.28, 0.14 ] ], share: 0.28, cover: 0.3, length: 0.2, streak: 1.8, roughness: 0.55 }, { colour: [ [ 0.7, 0.61, 0.44 ], [ 0.72, 0.64, 0.48 ] ], share: 0.24, cover: 0.22, length: 0.12, roughness: 0.65 } ] } ),
};
const twisted = ( points: number ): Array<readonly [ number, number, number, number ]> => Array.from( { length: points }, ( _, k ) => { const a = k / ( points - 1 ) * 2 * Math.PI * 1.15 - 0.95; return [ 0.0085 * Math.cos( a ), 0.0085 * Math.sin( a ), 0.0016 * ( k / points - 0.5 ) * 4, 0.0014 ] as const; } );

export const EUROPE_GLASS = {
	materials: MATERIALS, quarries: QUARRIES, saint: SAINT, roundels: ROUNDELS, paint: PAINT, jamb: JAMB, stile, lath, hide: HIDE, oiled: OILED, nail: EUROPE_METALS.nails.small,
	quarryLead: leaded( QUARRIES ), saintLead: leaded( SAINT ), roundelLead: leaded( ROUNDELS.drawing ),
	bar: { ...EUROPE_METALS.cresset.grate, form: { kind: 'limb', line: [ [ - 0.29, 0, 0, 0.0062 ], [ 0.29, 0, 0, 0.0062 ] ] }, fine: 0.0011 } as Carved,
	// a strip of lead bound round the bar, its ends twisted
	tie: { ...LEAD, form: { kind: 'limb', line: [ ...twisted( 12 ), [ 0.0125, 0.0015, 0.0034, 0.0014 ], [ 0.0145, - 0.005, 0.0036, 0.0013 ], [ 0.0135, - 0.012, 0.003, 0.0009 ] ] }, fine: 0.0006 } as Carved,
};

/** The stones round an opening so wide and so high with its sill's top at `foot`; the wall's face lies at 0. */
function walled( s: Structure, { stone, joint }: typeof JAMB, wide: number, high: number, foot: number ): void {

	const [ w, , d ] = stone.size, count = 3, tall = ( high + 0.012 ) / count - 0.006;
	for ( const e of [ - 1, 1 ] ) {

		const x = e * ( wide / 2 + w / 2 );
		s.place( block( s, 'joint', { ...joint, size: [ w - 0.012, high + 0.02, d - 0.012 ] }, 1 ), [ x + e * 0.001, foot + high / 2, - d / 2 ], X, Y );
		for ( let k = 0; k < count; k ++ ) s.place( block( s, 'jamb', { ...stone, size: [ w, tall, d ] }, 6 ), [ x + jog( s, 0.0008 ), foot + ( k + 0.5 ) * ( tall + 0.006 ) - 0.003, - d / 2 + jog( s, 0.001 ) ], X, Y, { older: jog( s, 0.1 ) } );

	}
	s.place( block( s, 'head', { ...stone, size: [ wide + 2 * w, 0.17, d ] }, 1 ), [ 0, foot + high + 0.006 + 0.085, - d / 2 ], X, Y );
	s.place( block( s, 'sill', { ...stone, size: [ wide + 2 * w, 0.14, d + 0.03 ] }, 1 ), [ 0, foot - 0.006 - 0.07, - d / 2 + 0.012 ], X, Y );

}
/** A window's glass, leads and painting in a wall at a depth `z`, its painted face toward the room behind. */
function glazed( s: Structure, name: string, d: Drawing, lead: Carved, y: number, z: number, paint?: ThinSheet, tilts?: number, uneven?: number ): void {

	const back: Vec = [ - 1, 0, 0 ], at: Vec = [ 0, y, z ];
	s.place( s.kind( `${ name } glass`, [], 1, ( mesh, own ) => growGlass( mesh, d, own, tilts, uneven ) ), at, back, Y );
	s.place( carved( s, `${ name } leads`, lead, 1 ), at, back, Y );
	if ( paint ) s.place( s.kind( `${ name } painting`, [], 1, ( mesh, own ) => growPainting( mesh, paint, d, own ) ), at, back, Y );

}
/** Iron bars across a window on its inner side, let into the stone, and the ties that hold the leads to them. */
function barred( s: Structure, { bar, tie }: Pick<typeof EUROPE_GLASS, 'bar' | 'tie'>, heights: readonly number[], at: readonly number[], z: number ): void {

	for ( const y of heights ) {

		s.place( carved( s, 'saddle bar', bar, 2 ), [ 0, y, z ], [ 1, jog( s, 0.003 ), 0 ], Y, { older: jog( s, 0.1 ) } );
		for ( const x of at ) s.place( carved( s, 'tie', tie, 4 ), [ x + jog( s, 0.003 ), y, z ], [ jog( s, 0.12 ), 0.1, - 1 ], [ 0, 1, jog( s, 0.3 ) ] );

	}

}

export const EUROPE_GLASS_SAMPLES: Readonly<Record<string, Sample<typeof EUROPE_GLASS>>> = {
	leadedglass: ( build, { quarries, quarryLead, jamb, bar, tie }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.04 }, seed ), [ wide, high ] = quarries.size, foot = 0.17, y = foot + high / 2, z = - 0.1;
		walled( s, jamb, wide - 0.012, high - 0.012, foot );
		glazed( s, 'quarry', quarries, quarryLead, y, z );
		barred( s, { bar, tie }, [ y - 0.141, y + 0.141 ], [ - 0.15, - 0.05, 0.05, 0.15 ], z - 0.0098 );

	},
	stainedglass: ( build, { saint, saintLead, paint, jamb, bar, tie }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.03 }, seed ), [ wide, high ] = saint.size, foot = 0.17, y = foot + high / 2, z = - 0.1;
		walled( s, jamb, wide - 0.012, high - 0.012, foot );
		glazed( s, 'saint', saint, saintLead, y, z, paint, 0.012, 0.8 );
		// (the bars stand outside here, where they do not cross the picture's face)
		barred( s, { bar, tie }, [ y - 0.205, y + 0.205 ], [ - 0.17, 0, 0.17 ], z + 0.0098 );

	},
	crownglass: ( build, { roundels: { r, at, drawing }, roundelLead, stile: post }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.02 }, seed ), [ wide, high ] = drawing.size, y = high / 2 + 0.09;
		framed( s, { ...standing(), at: [ 0, y, 0.025 ] }, wide / 2 - 0.004, high / 2 - 0.004, [], { stile: post, stick: post } );
		glazed( s, 'roundel', drawing, roundelLead, y, 0 );
		for ( const [ u, v ] of at ) {

			const glass = [ 'quarryB', 'quarryA', 'quarryB', 'quarryC' ][ Math.floor( 4 * s.rng() ) ], a = 6.28 * s.rng();
			s.place( s.kind( 'roundel', [ glass ], 4, ( mesh, own ) => growRoundel( mesh, glass, r, own ) ), [ - u, y + v, 0 ], [ Math.cos( a ), Math.sin( a ), 0 ], [ - Math.sin( a ), Math.cos( a ), 0 ] );

		}

	},
	parchment: ( build, { stile: post, lath: strip, hide, oiled, nail }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.02 }, seed ), w = 0.22, h = 0.34, apart = 0.115;
		for ( const e of [ - 1, 1 ] ) {

			const p: Plane = { ...standing(), at: [ e * ( w + 0.057 ), h + 0.09, 0 ] }, lines: Line[] = [];
			// a lattice of laths crossing aslant, cut off by the frame
			for ( const f of [ - 1, 1 ] ) for ( let c = - 0.5175; c < 0.56; c += apart * 1.35 ) {

				const slope = 1.25, ends = ( [ [ - w, c - f * slope * w ], [ w, c + f * slope * w ], [ ( - h - c ) / ( f * slope ), - h ], [ ( h - c ) / ( f * slope ), h ] ] as Point[] ).filter( ( [ x, y ] ) => Math.abs( x ) < w + 1e-6 && Math.abs( y ) < h + 1e-6 );
				if ( ends.length > 1 && Math.hypot( ends[ 0 ][ 0 ] - ends[ 1 ][ 0 ], ends[ 0 ][ 1 ] - ends[ 1 ][ 1 ] ) > 0.04 ) lines.push( [ ends[ 0 ], ends[ 1 ] ] );

			}
			framed( s, p, w, h, lines, { stile: post, stick: strip }, 0.2 );
			// the skin is nailed on wet and dries tight: it draws to each nail
			const W = w + 0.02, H = h + 0.02, drawn = ( u: number, v: number ) => { const a = Math.max( 0, H - Math.abs( u ) ), b = Math.max( 0, W - Math.abs( v ) ), pull = ( d: number, along: number, n: number ) => 0.0022 * Math.exp( - d / ( 0.032 + 0.016 * Math.sin( 23 * along + e ) ) ) * Math.cos( along * n + 0.9 * Math.sin( 17 * along + 2 * e ) ) * ( 0.65 + 0.45 * Math.sin( 41 * along ) ) * Math.min( 1, d / 0.012 ); return 0.0055 * Math.min( 1, a / 0.13 ) * Math.min( 1, b / 0.13 ) + pull( a, v, 2 * Math.PI / 0.044 ) + pull( b, u, 2 * Math.PI / 0.044 ); };
			s.place( sheet( s, e < 0 ? 'skin' : 'cloth', e < 0 ? hide : oiled, 1, [ 2 * H, 2 * W ], ( u, v ) => [ u, drawn( u, v ), v ] ), spot( p, 0, 0, 0.0016 ), way( p, 0, 1 ), way( p, 0, 0, 1 ) );
			// (one hide is too short for a window: two are joined, and where they lie double less light comes through)
			const seam = e < 0 ? 0.07 : - 0.12;
			s.place( sheet( s, 'seam', { ...( e < 0 ? hide : oiled ), waves: [] }, 2, [ 2 * W, 0.012 ], ( u, v ) => [ u, drawn( seam - v, u ) + 0.002, v + 0.0012 * Math.sin( 31 * u ) + 0.0006 * Math.sin( 97 * u ) ] ), spot( p, 0, seam, 0.0016 ), way( p, 1, 0 ), way( p, 0, 0, 1 ) );
			// (thin strips of wood over its border, and the nails through them)
			const edge = { ...strip, size: [ 1, 0.007, 0.019 ] as Vec }, x = w + 0.0115, y = h + 0.0115;
			for ( const f of [ - 1, 1 ] ) {

				s.place( timber( s, 'strip', edge, 4, 2 * y + 0.019 ), spot( p, f * x, 0, 0.0054 ), way( p, jog( s, 0.002 ), 1 ), way( p, 0, 0, 1 ), { older: jog( s, 0.1 ) } );
				s.place( timber( s, 'strip', edge, 4, 2 * x - 0.02 ), spot( p, 0, f * y, 0.0054 ), way( p, 1, jog( s, 0.002 ) ), way( p, 0, 0, 1 ), { older: jog( s, 0.1 ) } );
				const put = ( a: number, b: number ) => s.place( carved( s, 'tack', nail, 5 ), spot( p, a + jog( s, 0.002 ), b + jog( s, 0.002 ), 0.0078 ), way( p, jog( s, 0.08 ), jog( s, 0.08 ), 1 ), way( p, jog( s, 1 ), 1 ), { size: 0.72, older: jog( s, 0.2 ) } );
				for ( let k = - 3; k <= 3; k ++ ) put( f * x, k * 0.1 );
				for ( let k = - 1.5; k <= 1.5; k ++ ) put( k * 0.11, f * y );

			}

		}

	},
};
