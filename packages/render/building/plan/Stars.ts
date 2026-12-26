// Patterns of stars and bands, as they are drawn with a ruler and a pair of compasses.
//
// There is one way of drawing them all. A plane is laid with polygons, edge to edge; from the middle of every
// edge two lines set out into each of the two polygons, at one angle to the edge; each goes on until it meets
// one that set out from another edge of the same polygon. In a polygon of twelve sides that makes a star of
// twelve points, in a square one of four, and since every line goes on across the edge into the next polygon
// they weave through the whole plane. Which polygons, and which angle, is all there is to choose: the five
// floors below and the angles between 20 and 75 degrees give everything from a plain net of crosses to stars
// of twelve points between hexagons.
//
// What comes out is told in three ways, for whoever makes it: as lines, for a lattice of wood or a pierced
// slab; as the fields between the lines and the bands along them, each a polygon of its own, for tiles cut to
// shape; and as a grid of bricks, some of them glazed.
import type { Point } from '../Drawing.ts';

/** What the plane is laid with, by the sides of its polygons. `4`: squares; `6`: hexagons; `4.8.8`: octagons with squares between; `3.12.12`, `4.6.12`: polygons of twelve sides with what fits between; `10`: of ten, with a shape like a bow tie between four. */
export type Tiling = '4' | '6' | '4.8.8' | '3.12.12' | '4.6.12' | '10';
export interface StarPlan {
	on: Tiling;
	/** from the edges at which the lines set out, degrees */
	angle: number;
	/** how wide a repeat is, metres */
	wide: number;
	/** half as wide as a band is, metres: 0 for lines alone */
	band?: number;
}
/** A field between the bands or a piece of a band. `kind`: fields of one form have one number, the largest 0; a band's is - 1. `star`: it lies round the middle of a polygon. */
export interface StarPiece { line: Point[]; kind: number; star: boolean }
export interface Stars { size: readonly [ number, number ]; lines: Array<readonly [ Point, Point ]>; pieces: StarPiece[]; kinds: number }

const add = ( a: Point, b: Point, k = 1 ): Point => [ a[ 0 ] + k * b[ 0 ], a[ 1 ] + k * b[ 1 ] ], far = ( a: Point, b: Point ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] );
const regular = ( n: number, [ x, y ]: Point, r: number, turn: number ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const a = turn + 2 * Math.PI * k / n; return [ x + r * Math.cos( a ), y + r * Math.sin( a ) ]; } );

/** The polygons of one repeat, their edges 1 long, and how large the repeat is. */
function floorOf( on: Tiling ): { size: [ number, number ]; polygons: Point[][] } {

	const S = Math.sqrt( 3 ), P = Math.PI, round = ( n: number ) => 0.5 / Math.sin( P / n ), flat = ( n: number ) => 0.5 / Math.tan( P / n );
	switch ( on ) {

		case '4': return { size: [ 1, 1 ], polygons: [ regular( 4, [ 0, 0 ], round( 4 ), P / 4 ) ] };
		case '6': return { size: [ S, 3 ], polygons: [ [ 0, 0 ], [ S / 2, 1.5 ] ].map( ( c ) => regular( 6, [ c[ 0 ], c[ 1 ] ], 1, P / 6 ) ) };
		case '4.8.8': { const l = 2 * flat( 8 ); return { size: [ l, l ], polygons: [ regular( 8, [ 0, 0 ], round( 8 ), P / 8 ), regular( 4, [ l / 2, l / 2 ], round( 4 ), 0 ) ] }; }
		case '3.12.12': {

			const l = 2 * flat( 12 ), twelve = [ [ 0, 0 ], [ l / 2, l * S / 2 ] ].map( ( c ) => regular( 12, [ c[ 0 ], c[ 1 ] ], round( 12 ), P / 12 ) ), at = l / S;
			return { size: [ l, l * S ], polygons: [ ...twelve, ...[ [ 0, at, 1 ], [ 0, - at, - 1 ], [ l / 2, l * S / 2 + at, 1 ], [ l / 2, l * S / 2 - at, - 1 ] ].map( ( [ x, y, e ] ) => regular( 3, [ x, y ], round( 3 ), e > 0 ? - P / 2 : P / 2 ) ) ] };

		}
		case '4.6.12': {

			// (between two that face each other lies a square, between three a hexagon)
			const l = 2 * flat( 12 ) + 1, H = l * S, out: Point[][] = [], centres: Point[] = [ [ 0, 0 ], [ l / 2, H / 2 ] ];
			for ( const c of centres ) {

				out.push( regular( 12, c, round( 12 ), P / 12 ) );
				for ( let k = 0; k < 3; k ++ ) { const a = k * P / 3; out.push( regular( 4, add( c, [ Math.cos( a ), Math.sin( a ) ], l / 2 ), round( 4 ), a + P / 4 ) ); }
				for ( const e of [ 1, - 1 ] ) out.push( regular( 6, add( c, [ 0, e * l / S ] ), 1, 0 ) );

			}
			return { size: [ l, H ], polygons: out };

		}
		case '10': {

			const d = 2 * flat( 10 ), size: [ number, number ] = [ 2 * d * Math.cos( P / 5 ), 2 * d * Math.sin( P / 5 ) ], ten = [ [ 0, 0 ], [ size[ 0 ] / 2, size[ 1 ] / 2 ] ].map( ( c ) => regular( 10, [ c[ 0 ], c[ 1 ] ], round( 10 ), P / 10 ) );
			// (the bow tie: one edge of the two beside it, two of the one above and of the one below)
			const tie = ( x: number, y: number ): Point[] => { const a = regular( 10, [ x - size[ 0 ] / 2, y ], round( 10 ), P / 10 ), b = regular( 10, [ x + size[ 0 ] / 2, y ], round( 10 ), P / 10 ), up = regular( 10, [ x, y + size[ 1 ] / 2 ], round( 10 ), P / 10 ), low = regular( 10, [ x, y - size[ 1 ] / 2 ], round( 10 ), P / 10 ), top = ( q: Point[], s: number ) => q.reduce( ( m, p ) => s * p[ 1 ] > s * m[ 1 ] ? p : m ); return [ a[ 9 ], top( low, 1 ), b[ 5 ], b[ 4 ], top( up, - 1 ), a[ 0 ] ]; };
			return { size, polygons: [ ...ten, tie( size[ 0 ] / 2, 0 ), tie( 0, size[ 1 ] / 2 ) ] };

		}

	}

}

/** The lines inside one polygon. */
function linesIn( line: readonly Point[], angle: number ): Array<readonly [ Point, Point ]> {

	const n = line.length, c = Math.cos( angle ), s = Math.sin( angle ), rays: Array<{ edge: number; at: Point; way: Point }> = [];
	line.forEach( ( p, i ) => { const q = line[ ( i + 1 ) % n ], l = far( p, q ), d: Point = [ ( q[ 0 ] - p[ 0 ] ) / l, ( q[ 1 ] - p[ 1 ] ) / l ], m: Point = [ ( p[ 0 ] + q[ 0 ] ) / 2, ( p[ 1 ] + q[ 1 ] ) / 2 ]; for ( const e of [ 1, - 1 ] ) rays.push( { edge: i, at: m, way: [ e * d[ 0 ] * c - d[ 1 ] * s, e * d[ 1 ] * c + d[ 0 ] * s ] } ); } );
	// (every two that meet, the nearest first; one that has met another goes no further)
	const met: Array<{ i: number; j: number; long: number; x: Point }> = [];
	for ( let i = 0; i < rays.length; i ++ ) for ( let j = i + 1; j < rays.length; j ++ ) {

		const a = rays[ i ], b = rays[ j ], k = a.way[ 0 ] * b.way[ 1 ] - a.way[ 1 ] * b.way[ 0 ], u = b.at[ 0 ] - a.at[ 0 ], v = b.at[ 1 ] - a.at[ 1 ];
		if ( a.edge === b.edge ) continue;
		if ( Math.abs( k ) < 1e-6 ) { if ( Math.abs( u * a.way[ 1 ] - v * a.way[ 0 ] ) < 1e-6 && u * a.way[ 0 ] + v * a.way[ 1 ] > 0 && a.way[ 0 ] * b.way[ 0 ] + a.way[ 1 ] * b.way[ 1 ] < 0 ) met.push( { i, j, long: Math.hypot( u, v ), x: [ a.at[ 0 ] + u / 2, a.at[ 1 ] + v / 2 ] } ); continue; }
		const t = ( u * b.way[ 1 ] - v * b.way[ 0 ] ) / k, r = ( u * a.way[ 1 ] - v * a.way[ 0 ] ) / k;
		if ( t > 1e-6 && r > 1e-6 ) met.push( { i, j, long: t + r + 1e-4 * Math.abs( t - r ), x: add( a.at, a.way, t ) } );

	}
	met.sort( ( p, q ) => p.long - q.long );
	const done = new Set<number>(), out: Array<readonly [ Point, Point ]> = [];
	for ( const { i, j, x } of met ) { if ( done.has( i ) || done.has( j ) ) continue; done.add( i ); done.add( j ); out.push( [ rays[ i ].at, x ], [ x, rays[ j ].at ] ); }
	return out;

}

/** One repeat of a pattern, its middle at 0. */
export function starsOf( { on, angle, wide, band = 0 }: StarPlan ): Stars {

	const { size: [ L, H ], polygons } = floorOf( on ), k = wide / L, size: readonly [ number, number ] = [ wide, H * k ], own = polygons.flatMap( ( p ) => linesIn( p, angle * Math.PI / 180 ) ), middles = polygons.map( ( p ): Point => [ p.reduce( ( s, q ) => s + q[ 0 ], 0 ) / p.length, p.reduce( ( s, q ) => s + q[ 1 ], 0 ) / p.length ] );
	// (the repeat and those round it, so that every field of the middle one is whole; a line that is bent nowhere is one)
	const at: Point[] = [], known = new Map<string, number>(), next: Array<Set<number>> = [], name = ( p: Point ) => { for ( const [ a, b ] of [ [ 0, 0 ], [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) { const had = known.get( `${ Math.round( p[ 0 ] * 2e3 ) + a } ${ Math.round( p[ 1 ] * 2e3 ) + b }` ); if ( had !== undefined ) return had; } known.set( `${ Math.round( p[ 0 ] * 2e3 ) } ${ Math.round( p[ 1 ] * 2e3 ) }`, at.length ); next.push( new Set() ); return at.push( p ) - 1; };
	for ( let j = - 2; j <= 2; j ++ ) for ( let i = - 2; i <= 2; i ++ ) for ( const [ p, q ] of own ) { const o: Point = [ i * L, j * H ], a = name( add( p, o ) ), b = name( add( q, o ) ); if ( a !== b ) { next[ a ].add( b ); next[ b ].add( a ); } }
	const turn = next.map( ( all, a ) => [ ...all ].sort( ( p, q ) => Math.atan2( at[ p ][ 1 ] - at[ a ][ 1 ], at[ p ][ 0 ] - at[ a ][ 0 ] ) - Math.atan2( at[ q ][ 1 ] - at[ a ][ 1 ], at[ q ][ 0 ] - at[ a ][ 0 ] ) ) );
	const inside = ( p: Point, e = 1e-4 ) => p[ 0 ] > - L / 2 - e && p[ 0 ] <= L / 2 - e && p[ 1 ] > - H / 2 - e && p[ 1 ] <= H / 2 - e, half = band / k, seen = new Set<string>(), fields: Array<{ ring: number[]; inner: Point[]; area: number; middle: Point }> = [], drawn = new Map<string, Point[]>();
	// (walked with the field on the left: at every corner the next line to the right of the one one came by)
	for ( let a = 0; a < at.length; a ++ ) for ( const b of next[ a ] ) {

		if ( seen.has( `${ a } ${ b }` ) ) continue;
		const ring: number[] = [];
		let p = a, q = b;
		for ( let guard = 0; guard < 200; guard ++ ) { seen.add( `${ p } ${ q }` ); ring.push( p ); const all = turn[ q ], i = all.indexOf( p ), r = all[ ( i + all.length - 1 ) % all.length ]; p = q; q = r; if ( p === a && q === b ) break; }
		const area = ring.reduce( ( s, v, i ) => { const [ x, y ] = at[ v ], [ u, w ] = at[ ring[ ( i + 1 ) % ring.length ] ]; return s + x * w - u * y; }, 0 ) / 2;
		if ( area < 1e-5 || ring.length > 60 || area > L * H ) continue;
		const inner = insetRing( ring.map( ( v ) => at[ v ] ), half ), middle: Point = [ ring.reduce( ( s, v ) => s + at[ v ][ 0 ], 0 ) / ring.length, ring.reduce( ( s, v ) => s + at[ v ][ 1 ], 0 ) / ring.length ];
		ring.forEach( ( v, i ) => drawn.set( `${ v } ${ ring[ ( i + 1 ) % ring.length ] }`, [ inner[ i ], inner[ ( i + 1 ) % ring.length ] ] ) );
		if ( inside( middle ) ) fields.push( { ring, inner, area, middle } );

	}
	const forms = new Map<string, number>(), form = ( f: ( typeof fields )[ number ] ) => `${ f.ring.length } ${ f.area.toFixed( 3 ) }`;
	for ( const f of [ ...fields ].sort( ( p, q ) => q.area - p.area ) ) if ( ! forms.has( form( f ) ) ) forms.set( form( f ), forms.size );
	const scaled = ( line: readonly Point[] ) => line.map( ( [ x, y ] ): Point => [ x * k, y * k ] ), pieces: StarPiece[] = fields.map( ( f ) => ( { line: scaled( straightened( f.inner ) ), kind: forms.get( form( f ) )!, star: middles.some( ( m ) => far( m, f.middle ) < 0.02 ) } ) ), lines: Array<readonly [ Point, Point ]> = [];
	for ( let a = 0; a < at.length; a ++ ) for ( const b of next[ a ] ) {

		const m: Point = [ ( at[ a ][ 0 ] + at[ b ][ 0 ] ) / 2, ( at[ a ][ 1 ] + at[ b ][ 1 ] ) / 2 ], left = drawn.get( `${ a } ${ b }` ), right = drawn.get( `${ b } ${ a }` );
		if ( a > b || ! inside( m ) ) continue;
		lines.push( scaled( [ at[ a ], at[ b ] ] ) as unknown as readonly [ Point, Point ] );
		if ( band && left && right ) pieces.push( { line: scaled( [ at[ a ], right[ 1 ], right[ 0 ], at[ b ], left[ 1 ], left[ 0 ] ] ), kind: - 1, star: false } );

	}
	return { size, lines, pieces, kinds: forms.size };

}
/** A ring that runs against the clock drawn in by so much, a place for each of its corners. */
export function insetRing( ring: readonly Point[], by: number ): Point[] {

	const n = ring.length;
	return ring.map( ( p, i ): Point => {

		const o = ring[ ( i + n - 1 ) % n ], q = ring[ ( i + 1 ) % n ], a = far( o, p ) || 1, b = far( p, q ) || 1, u: Point = [ ( p[ 0 ] - o[ 0 ] ) / a, ( p[ 1 ] - o[ 1 ] ) / a ], v: Point = [ ( q[ 0 ] - p[ 0 ] ) / b, ( q[ 1 ] - p[ 1 ] ) / b ], c = 1 + u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ], t = by / Math.max( 0.12, c );
		return [ p[ 0 ] - ( u[ 1 ] + v[ 1 ] ) * t, p[ 1 ] + ( u[ 0 ] + v[ 0 ] ) * t ];

	} );

}
/** A ring without the places at which it does not turn. */
const straightened = ( ring: readonly Point[] ): Point[] => ring.filter( ( p, i ) => { const o = ring[ ( i + ring.length - 1 ) % ring.length ], q = ring[ ( i + 1 ) % ring.length ]; return Math.abs( ( p[ 0 ] - o[ 0 ] ) * ( q[ 1 ] - p[ 1 ] ) - ( p[ 1 ] - o[ 1 ] ) * ( q[ 0 ] - p[ 0 ] ) ) > 1e-4 * far( o, p ) * far( p, q ); } );

/** Which cells of a grid a pattern's lines go through: for bricks, some of them glazed. `across`, `up`: how many cells a repeat has; `near`: how close to a line a cell's middle lies, a share of a cell. */
export function onGrid( { size: [ w, h ], lines }: Stars, across: number, up: number, near = 0.62 ): boolean[][] {

	const u = w / across, v = h / up;
	return Array.from( { length: up }, ( _, j ) => Array.from( { length: across }, ( _, i ) => { const x = ( i + 0.5 ) * u - w / 2, y = ( j + 0.5 ) * v - h / 2; return lines.some( ( [ a, b ] ) => [ - w, 0, w ].some( ( dx ) => [ - h, 0, h ].some( ( dy ) => { const [ ax, ay, bx, by ] = [ a[ 0 ] + dx, a[ 1 ] + dy, b[ 0 ] + dx, b[ 1 ] + dy ], l2 = ( bx - ax ) ** 2 + ( by - ay ) ** 2, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * ( bx - ax ) + ( y - ay ) * ( by - ay ) ) / l2 ) ); return Math.hypot( ( x - ax - t * ( bx - ax ) ) / u, ( y - ay - t * ( by - ay ) ) / v ) < near; } ) ) ); } ) );

}
