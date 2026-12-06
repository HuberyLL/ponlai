// Checks that every part grown on a sea creature's body is a closed solid rooted inside the body.
//
// It answers "does every fin, flipper, oral arm, tail and head of every kind, at every level of
// detail, stay attached and solid": its root lies inside the body, it has a thickness everywhere
// (no two faces at one place), it is closed, and its root never moves; and is every body closed. A
// part that breaks one of these shows a seam or a paper-thin edge at its root, or pulls out of the
// body as it moves; an open body shows a slit at its margin (packages/island/life/Appendage.ts,
// whose header holds the three rules; CreatureGeometry.ts `rootedTube` for a tail or a head). Run
// by `npm run check`.
//
// Usage:
//   node tools/island/verify-appendages.mjs [--counts]
//
// Options:
//   --counts   also prints each mesh's vertex and triangle count (the body's and its parts')
//
// What it builds: every anatomy SeaSpecies.ts exports (the lofted fish: FishGeometry.ts
// `fishMesh`) at each of its three levels, the green turtle and the eagle ray at their two
// (CreatureGeometry.ts `turtleMesh`, `rayMesh`) and the moon jelly (`jellyMesh`), as the page builds
// them, without drawing.
//
// What it asserts, for each mesh:
//  - the body is closed: once vertices at one place are welded, every edge of its triangles is
//    used once each way (a closed, consistently wound surface);
//  - every part is closed the same way, has no triangle of no area and no two triangles on the
//    same three places (a sheet doubled back on itself: the two faces of a zero-thickness fin),
//    and encloses a volume: its mean thickness (twice its volume over its surface's area) is at
//    least MIN_THICKNESS of the model's length;
//  - every vertex of a part's root lies inside the body's own triangles (their winding number
//    round it is one turn: the far levels' facets cut well inside the smooth surface, so the
//    smooth surface would not do), and has a bending weight (aRoot's w) of 0, so the vertex stage
//    never moves it (SwimmerMaterial.ts).
//
// Output: stdout, a line per mesh (its parts and the least root depth's winding number) and a
// line per failure naming the mesh, the part and the vertex; with --counts, the counts.
//
// GPU lock and browser: neither; plain node, CPU only (three's WebGPU build is imported for its
// BufferGeometry, never run on a GPU).
//
// Cost: under a second.
//
// Exit codes: 0 every part of every mesh holds; 1 a part fails; 2 bad usage.
import '../kit/help.mjs';
import { ROOT } from '../kit/root.mjs';

const args = process.argv.slice( 2 );
for ( const a of args ) if ( a !== '--counts' ) {

	console.error( `verify-appendages: unknown option '${ a }' (only --counts)` );
	process.exit( 2 );

}
const counts = args.includes( '--counts' );

const life = `${ ROOT }/packages/island/life`;
const { fishMesh } = await import( `${ life }/FishGeometry.ts` );
const { turtleMesh, jellyMesh, rayMesh } = await import( `${ life }/CreatureGeometry.ts` );
const species = await import( `${ life }/SeaSpecies.ts` );

// a part's least mean thickness, a share of the model's length (1): a hundredth of a millimetre on
// a fish a metre long; a sheet of two faces at one place has none
const MIN_THICKNESS = 1e-5;
// welding: places closer than this (the model's units) are one
const WELD = 1e-7;
// a triangle's least area (the model's units squared)
const MIN_AREA = 1e-12;

const meshes = [];
for ( const [ name, S ] of Object.entries( species ) ) {

	if ( ! S || typeof S !== 'object' || ! ( 'pectoral' in S ) ) continue;
	for ( const detail of [ 0, 1, 2 ] ) meshes.push( [ `${ name } ${ detail }`, fishMesh( S, detail ) ] );

}
for ( const detail of [ 0, 1 ] ) meshes.push( [ `turtle ${ detail }`, turtleMesh( detail ) ] );
for ( const detail of [ 0, 1 ] ) meshes.push( [ `eagle ray ${ detail }`, rayMesh( detail ) ] );
meshes.push( [ 'jelly', jellyMesh() ] );

// the winding number of the triangles [ first, first + count ) of M round p, in turns
function winding( M, first, count, p ) {

	let w = 0;
	const P = M.pos, I = M.idx;
	for ( let i = first; i < first + count; i += 3 ) {

		const [ a, b, c ] = [ I[ i ], I[ i + 1 ], I[ i + 2 ] ].map( ( k ) => [ P[ 3 * k ] - p[ 0 ], P[ 3 * k + 1 ] - p[ 1 ], P[ 3 * k + 2 ] - p[ 2 ] ] );
		const la = Math.hypot( ...a ), lb = Math.hypot( ...b ), lc = Math.hypot( ...c );
		const det = a[ 0 ] * ( b[ 1 ] * c[ 2 ] - b[ 2 ] * c[ 1 ] ) - a[ 1 ] * ( b[ 0 ] * c[ 2 ] - b[ 2 ] * c[ 0 ] ) + a[ 2 ] * ( b[ 0 ] * c[ 1 ] - b[ 1 ] * c[ 0 ] );
		const dot = ( u, v ) => u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] + u[ 2 ] * v[ 2 ];
		const den = la * lb * lc + dot( a, b ) * lc + dot( b, c ) * la + dot( c, a ) * lb;
		w += 2 * Math.atan2( det, den );

	}
	return w / ( 4 * Math.PI );

}

// the triangles [ first, first + count ) of M with their vertices welded by place
function welded( M, first, count ) {

	const ids = new Map(), at = [];
	const id = ( k ) => {

		const key = [ 0, 1, 2 ].map( ( j ) => Math.round( M.pos[ 3 * k + j ] / WELD ) ).join( ',' );
		if ( ! ids.has( key ) ) {

			ids.set( key, ids.size );
			at.push( [ M.pos[ 3 * k ], M.pos[ 3 * k + 1 ], M.pos[ 3 * k + 2 ] ] );

		}
		return ids.get( key );

	};
	const tris = [];
	for ( let i = first; i < first + count; i += 3 ) tris.push( [ id( M.idx[ i ] ), id( M.idx[ i + 1 ] ), id( M.idx[ i + 2 ] ) ] );
	return { tris, at };

}

// what is wrong with the closed surface of these triangles, if anything: open or doubled edges,
// triangles of no area, two triangles on the same places; with its area and its volume
function surface( M, first, count ) {

	const { tris, at } = welded( M, first, count );
	const faults = [];
	const edges = new Map(), seen = new Set();
	let area = 0, volume = 0;
	for ( const [ a, b, c ] of tris ) {

		const [ A, B, C ] = [ at[ a ], at[ b ], at[ c ] ];
		const u = [ B[ 0 ] - A[ 0 ], B[ 1 ] - A[ 1 ], B[ 2 ] - A[ 2 ] ], v = [ C[ 0 ] - A[ 0 ], C[ 1 ] - A[ 1 ], C[ 2 ] - A[ 2 ] ];
		const n = [ u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ];
		const ta = Math.hypot( ...n ) / 2;
		if ( ta < MIN_AREA ) faults.push( `a triangle of no area at ${ A.map( ( x ) => x.toFixed( 4 ) ).join( ', ' ) }` );
		area += ta;
		volume += ( A[ 0 ] * ( B[ 1 ] * C[ 2 ] - B[ 2 ] * C[ 1 ] ) - A[ 1 ] * ( B[ 0 ] * C[ 2 ] - B[ 2 ] * C[ 0 ] ) + A[ 2 ] * ( B[ 0 ] * C[ 1 ] - B[ 1 ] * C[ 0 ] ) ) / 6;
		const key = [ a, b, c ].sort( ( x, y ) => x - y ).join( ',' );
		if ( seen.has( key ) ) faults.push( `two triangles on the same places at ${ A.map( ( x ) => x.toFixed( 4 ) ).join( ', ' ) }` );
		seen.add( key );
		for ( const [ p, q ] of [ [ a, b ], [ b, c ], [ c, a ] ] ) edges.set( `${ p },${ q }`, ( edges.get( `${ p },${ q }` ) ?? 0 ) + 1 );

	}
	let open = 0, doubled = 0;
	for ( const [ key, k ] of edges ) {

		const [ p, q ] = key.split( ',' );
		if ( k > 1 ) doubled ++;
		if ( ( edges.get( `${ q },${ p }` ) ?? 0 ) !== k ) open ++;

	}
	if ( open ) faults.push( `${ open } edges not matched by one the other way (open, or wound against its neighbours)` );
	if ( doubled ) faults.push( `${ doubled } edges used twice the same way` );
	return { faults, area, volume: Math.abs( volume ) };

}

let failures = 0;
const fail = ( mesh, what ) => {

	failures ++;
	console.log( `  FAIL ${ mesh }: ${ what }` );

};
for ( const [ name, { mesh: M, body, parts } ] of meshes ) {

	const b = surface( M, body.first, body.count );
	for ( const f of b.faults ) fail( name, `the body: ${ f }` );
	let least = Infinity;
	for ( const part of parts ) {

		const s = surface( M, part.triangles.first, part.triangles.count );
		for ( const f of s.faults ) fail( name, `${ part.name }: ${ f }` );
		const thickness = 2 * s.volume / Math.max( s.area, 1e-12 );
		if ( ! ( thickness >= MIN_THICKNESS ) ) fail( name, `${ part.name }: a mean thickness of ${ thickness.toExponential( 2 ) } (at least ${ MIN_THICKNESS })` );
		for ( const v of part.root ) {

			const p = [ M.pos[ 3 * v ], M.pos[ 3 * v + 1 ], M.pos[ 3 * v + 2 ] ];
			const w = Math.abs( winding( M, part.body.first, part.body.count, p ) );
			least = Math.min( least, w );
			if ( w < 0.5 ) fail( name, `${ part.name }: root vertex ${ v } at ${ p.map( ( x ) => x.toFixed( 4 ) ).join( ', ' ) } lies outside the body (winding ${ w.toFixed( 2 ) })` );
			if ( M.root[ 4 * v + 3 ] !== 0 ) fail( name, `${ part.name }: root vertex ${ v } has a bending weight of ${ M.root[ 4 * v + 3 ] } (0 wanted)` );

		}

	}
	console.log( `${ name.padEnd( 18 ) } ${ parts.length } parts, the roots' least winding ${ least.toFixed( 2 ) }` );
	if ( counts ) {

		const tri = ( r ) => r.count / 3;
		console.log( `  ${ M.pos.length / 3 } vertices, ${ M.idx.length / 3 } triangles (the body ${ tri( body ) }, the parts ${ parts.reduce( ( s, p ) => s + tri( p.triangles ), 0 ) })` );

	}

}
console.log( failures ? `verify-appendages: ${ failures } failures` : `verify-appendages: ${ meshes.length } meshes hold` );
process.exit( failures ? 1 : 0 );
