// What fills one cell of a net of bars: a pane of glass, flat or bent, and the cushion that is made of two sheets of
// foil with air blown in between.
//
// A cell has as many corners as it has: three, four, six. Its sheet is laid out from its middle in rings, so that a
// cushion is as full as the air makes it and lies flat in the bars all round. A pane between four bent bars takes
// their bend instead ( `growBentPane` ).
//
// What is of glass carries what a pane carries ( Pane.ts ); a foil that light only comes through is a sheet like any
// other, with its colours in its mesh ( Solid.ts ).
import { mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, cross, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Net } from './Net.ts';
import { type Sheet } from './Sheet.ts';
import { growSolid } from './Solid.ts';

/** A pane for a cell. `dust`: how much of it lies along its rim, 0 to 1; `tilt`: how far out of true it is set, radians: no two mirror the same piece of sky. */
export interface CellPane { surface: string; thick: number; dust?: number; tilt?: number; fine: number }

/** Its middle, and for each place of a ring round it the way there, `along` places a side. */
function ringed( ring: readonly Vec[], along: number ) {

	const m = ring.reduce( ( t, p ): Vec => [ t[ 0 ] + p[ 0 ] / ring.length, t[ 1 ] + p[ 1 ] / ring.length, t[ 2 ] + p[ 2 ] / ring.length ], [ 0, 0, 0 ] as Vec ), rays = ring.flatMap( ( p, i ) => { const q = ring[ ( i + 1 ) % ring.length ]; return Array.from( { length: along }, ( _, k ): Vec => [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * k / along - m[ 0 ], p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * k / along - m[ 1 ], p[ 2 ] + ( q[ 2 ] - p[ 2 ] ) * k / along - m[ 2 ] ] ); } );
	return { m, rays, broad: Math.min( ...rays.map( ( r ) => Math.hypot( ...r ) ) ), side: Math.max( ...ring.map( ( p, i ) => { const q = ring[ ( i + 1 ) % ring.length ]; return Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ); } ) ) };

}
const stepsFor = ( length: number, fine: number, least: number ) => Math.max( least, Math.min( 40, Math.round( length / fine ) ) );

/** A sheet of foil over a cell: its corners as one goes round it to the left, the way it looks, how far its middle stands out, metres, below 0 if it hangs in. It has one face; `behind`: that looks back. */
export function growFoil( mesh: GrownMesh, n: Sheet, ring: readonly Vec[], look: Readonly<Vec>, full: number, seed: number, behind = false ): void {

	const { m, rays, broad } = ringed( ring, stepsFor( ringed( ring, 1 ).side, n.fine, 2 ) ), rows = stepsFor( broad, n.fine, 3 ), count = rays.length, points: number[] = [ m[ 0 ] + full * look[ 0 ], m[ 1 ] + full * look[ 1 ], m[ 2 ] + full * look[ 2 ] ], normals: number[] = [], faces: number[] = [], s = behind ? - 1 : 1;
	// ( a welded seam runs in from the bars and the air draws the foil tight between them )
	for ( let j = 1; j <= rows; j ++ ) for ( const r of rays ) { const t = j / rows, h = full * ( 1 - t * t ) ** 0.92; points.push( m[ 0 ] + t * r[ 0 ] + h * look[ 0 ], m[ 1 ] + t * r[ 1 ] + h * look[ 1 ], m[ 2 ] + t * r[ 2 ] + h * look[ 2 ] ); }
	const at = ( j: number, i: number ) => j === 0 ? 0 : 1 + ( j - 1 ) * count + ( i % count + count ) % count, spot = ( k: number ): Vec => [ points[ 3 * k ], points[ 3 * k + 1 ], points[ 3 * k + 2 ] ], minus = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
	normals.push( s * look[ 0 ], s * look[ 1 ], s * look[ 2 ] );
	for ( let j = 1; j <= rows; j ++ ) for ( let i = 0; i < count; i ++ ) { const w = cross( minus( spot( at( Math.min( rows, j + 1 ), i ) ), spot( at( j - 1, i ) ) ), minus( spot( at( j, i + 1 ) ), spot( at( j, i - 1 ) ) ) ), u = unit( w ); normals.push( s * u[ 0 ], s * u[ 1 ], s * u[ 2 ] ); }
	for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < count; i ++ ) { const a = at( j, i ), b = at( j + 1, i ), c = at( j + 1, i + 1 ), d = at( j, i + 1 ); if ( behind ) faces.push( a, d, c, b ); else faces.push( a, b, c, d ); }
	const net: Net = { points: Float64Array.from( points ), normals: Float64Array.from( normals ), faces: Uint32Array.from( faces ) }, x = unit( rays[ 0 ] ), y = cross( look, x );
	growSolid( mesh, n, { net, half: [ broad, 0.0005, broad ], at: ( X, Y, Z, _way, to ) => { const p: Vec = [ X - m[ 0 ], Y - m[ 1 ], Z - m[ 2 ] ]; to[ 0 ] = p[ 0 ] * x[ 0 ] + p[ 1 ] * x[ 1 ] + p[ 2 ] * x[ 2 ]; to[ 1 ] = 0; to[ 2 ] = p[ 0 ] * y[ 0 ] + p[ 1 ] * y[ 1 ] + p[ 2 ] * y[ 2 ]; to[ 3 ] = 0; to[ 4 ] = s; to[ 5 ] = 0; to[ 6 ] = 0; to[ 7 ] = 0; } }, seed );

}

/** A pane in a cell: its corners as one goes round it to the left, the way it looks. `full`: how far its middle stands out, for a foil as clear as glass. */
export function growCellPane( mesh: GrownMesh, n: CellPane, ring: readonly Vec[], look: Readonly<Vec>, full: number, seed: number ): void {

	const rng = mulberry32( seed ), id = rng(), own = 97 * id, { dust = 0.4, tilt = 0.002 } = n, { m, rays, broad } = ringed( ring, full ? stepsFor( ringed( ring, 1 ).side, n.fine, 2 ) : Math.max( 1, Math.min( 8, Math.round( ringed( ring, 1 ).side / n.fine ) ) ) ), rows = full ? stepsFor( broad, n.fine, 3 ) : 3, out = mesh.surface( n.surface ), x = unit( rays[ 0 ] ), y = cross( look, x ), ta = tilt * ( 2 * rng() - 1 ), tb = tilt * ( 2 * rng() - 1 ), dot = ( p: Readonly<Vec>, q: Readonly<Vec> ) => p[ 0 ] * q[ 0 ] + p[ 1 ] * q[ 1 ] + p[ 2 ] * q[ 2 ], count = rays.length;
	// ( near the rim the rings stand closer: that is where the dust ends )
	const reach = ( j: number ) => 1 - ( 1 - j / rows ) ** ( full ? 1 : 1.7 );
	for ( const s of [ 1, - 1 ] ) {

		const first = out.count, put = ( r: Readonly<Vec>, t: number ) => {

			const a = t * dot( r, x ), b = t * dot( r, y ), h = full * ( 1 - t * t ) ** 0.92 + ta * a + tb * b + s * n.thick / 2, slope = full ? 2 * full * t * 0.92 / Math.max( 0.1, Math.hypot( ...r ) ) : 0, l = Math.hypot( ...r ) || 1, w = unit( [ 0, 1, 2 ].map( ( e ) => look[ e ] + slope * r[ e ] / l - ta * x[ e ] - tb * y[ e ] ) as Vec );
			out.vertex( [ m[ 0 ] + t * r[ 0 ] + h * look[ 0 ], m[ 1 ] + t * r[ 1 ] + h * look[ 1 ], m[ 2 ] + t * r[ 2 ] + h * look[ 2 ] ], [ s * w[ 0 ], s * w[ 1 ], s * w[ 2 ] ], a, b, [ Math.min( 1, dust * ( 0.1 + 0.9 * Math.max( 0, t - 0.86 ) / 0.14 * ( 0.8 + 0.5 * noise3( a / 0.09 + own, b / 0.09, 1.3 ) ) ) ), 1, 0, id ], 0, 0, id );

		};
		put( rays[ 0 ], 0 );
		for ( let j = 1; j <= rows; j ++ ) for ( const r of rays ) put( r, reach( j ) );
		const at = ( j: number, i: number ) => first + ( j === 0 ? 0 : 1 + ( j - 1 ) * count + i % count );
		for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < count; i ++ ) {

			const a = at( j, i ), b = at( j + 1, i ), c = at( j + 1, i + 1 ), d = at( j, i + 1 );
			if ( s > 0 ) out.index.push( a, b, c ); else out.index.push( a, c, b );
			if ( j ) { if ( s > 0 ) out.index.push( a, c, d ); else out.index.push( a, d, c ); }

		}

	}
	// ( its cut edge )
	const start = out.count;
	for ( const s of [ 1, - 1 ] ) for ( const r of rays ) { const h = ta * dot( r, x ) + tb * dot( r, y ) + s * n.thick / 2; out.vertex( [ m[ 0 ] + r[ 0 ] + h * look[ 0 ], m[ 1 ] + r[ 1 ] + h * look[ 1 ], m[ 2 ] + r[ 2 ] + h * look[ 2 ] ], unit( [ r[ 0 ], r[ 1 ], r[ 2 ] ] ), dot( r, x ), dot( r, y ), [ 1, 1, 0, id ], 0, 0, id ); }
	for ( let i = 0; i < count; i ++ ) { const j = ( i + 1 ) % count; out.index.push( start + i, start + count + i, start + j, start + j, start + count + i, start + count + j ); }

}

/** A pane that is bent as what it stands in: `laid` says where a place of it lies, from 0 to 1 along it and up it, and which way it looks there. */
export function growBentPane( mesh: GrownMesh, n: CellPane, laid: ( a: number, b: number ) => { at: Vec; look: Vec }, [ long, tall ]: readonly [ number, number ], seed: number ): void {

	const rng = mulberry32( seed ), id = rng(), own = 97 * id, { dust = 0.4, tilt = 0.002 } = n, out = mesh.surface( n.surface ), nx = Math.max( 3, Math.min( 48, Math.round( long / n.fine ) ) ), ny = Math.max( 3, Math.min( 48, Math.round( tall / n.fine ) ) ), ta = tilt * ( 2 * rng() - 1 ), tb = tilt * ( 2 * rng() - 1 );
	// ( it stands in its frame at the sides and leans a hair in the middle )
	const lies = ( a: number, b: number, s: number ) => { const { at, look } = laid( a, b ), h = s * n.thick / 2 + ( ta * ( a - 0.5 ) * long + tb * ( b - 0.5 ) * tall ) * 16 * a * ( 1 - a ) * b * ( 1 - b ); return { p: [ at[ 0 ] + h * look[ 0 ], at[ 1 ] + h * look[ 1 ], at[ 2 ] + h * look[ 2 ] ] as Vec, look }; }, eased = ( t: number ) => t - 0.09 * Math.sin( 4 * Math.PI * t ) * ( Math.abs( t - 0.5 ) > 0.25 ? 1 : 0 );
	const dirt = ( a: number, b: number ) => { const x = a * long, y = b * tall, w = 0.8 + 0.5 * noise3( x / 0.07 + own, y / 0.07, 2.1 ); return Math.min( 1, dust * ( 0.08 + 0.85 * Math.exp( - y / ( 0.04 * w ) ) + 0.5 * Math.exp( - Math.min( x, long - x, tall - y ) / ( 0.018 * w ) ) ) ); };
	for ( const s of [ 1, - 1 ] ) {

		const first = out.count;
		for ( let j = 0; j <= ny; j ++ ) for ( let i = 0; i <= nx; i ++ ) { const a = eased( s > 0 ? i / nx : 1 - i / nx ), b = eased( j / ny ), { p, look } = lies( a, b, s ); out.vertex( p, [ s * look[ 0 ], s * look[ 1 ], s * look[ 2 ] ], a * long, b * tall, [ dirt( a, b ), 1, 0, id ], 0, 0, id ); }
		out.grid( first, ny, nx );

	}
	for ( const [ count, at, way ] of [ [ nx, ( t: number ) => [ t, 0 ], [ 0, - 1 ] ], [ ny, ( t: number ) => [ 1, t ], [ 1, 0 ] ], [ nx, ( t: number ) => [ 1 - t, 1 ], [ 0, 1 ] ], [ ny, ( t: number ) => [ 0, 1 - t ], [ - 1, 0 ] ] ] as Array<[ number, ( t: number ) => number[], number[] ]> ) {

		const first = out.count, e = 0.02;
		for ( const s of [ 1, - 1 ] ) for ( let k = 0; k <= count; k ++ ) { const [ a, b ] = at( k / count ), p = lies( a, b, s ).p, q = lies( Math.max( 0, Math.min( 1, a - e * way[ 0 ] ) ), Math.max( 0, Math.min( 1, b - e * way[ 1 ] ) ), s ).p; out.vertex( p, unit( [ p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ] ), a * long, b * tall, [ 1, 1, 0, id ], 0, 0, id ); }
		// ( from the face back, the way round goes to the left )
		for ( let k = 0; k < count; k ++ ) { const a = first + k, b = a + count + 1; out.index.push( a, b, a + 1, a + 1, b, b + 1 ); }

	}

}
