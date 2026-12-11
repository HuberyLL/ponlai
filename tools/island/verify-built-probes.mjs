// Checks the ambient probes baked again round what people build: a load's lattice, bit for bit.
//
// It answers "is the lattice the rebake leaves what a load would merge from chunks baked with those
// pieces and lamps, and does taking them away give the load's lattice back" (the island's
// packages/island/world/BuiltProbes.ts, whose header promises both; the bake's functions are
// packages/island/world/AmbientProbes.ts's and Chunks.ts `bakeChunkProbes`). Run it after a change
// to either, or to the probes' bake; `npm run check -- --full` runs it.
//
// Usage:
//   node tools/island/verify-built-probes.mjs [--seed 1] [--size small] [--force]
//
// Options:
//   --seed n       the seed whose land is built (1; WorldLand.ts `worldLand`)
//   --size s       its size: small, medium or large (small)
//   --force        runs even when these inputs passed before
//
// The fixture: the test hamlet (HamletPlan.ts `layHamlet`) at the land's bounds' centre, turned off
// the lattice's axes (so its walls cross the voxels obliquely), with a lamp over its fire's place.
// The chunks round it (those whose bake reads a piece or the lamp, and a ring more) are baked as the
// load bakes them and merged (`mergeProbes`): the load's lattice. The checks:
//   load      a chunk's probes baked alone with nothing built (`bakeChunkProbes`) equal its build's
//             (`buildChunk`), bit for bit
//   rebake    the touched chunks baked with the pieces and the lamp, written into the load's lattice
//             and refilled round them alone (`writeChunkProbes`, `refillProbes` with their box),
//             equal the lattice merged from them
//   refill    a chunk's probes changed and refilled round it alone (`refillProbes` with its box)
//             equal the whole lattice refilled, and what changed lies in the columns it reports
//             and reaches out of the chunk
//   ranges    every float the rebake changed lies in the columns that refill reports (`columnRanges`
//             of them: what the render pipeline uploads again)
//   removal   the load's probes written back and refilled give the load's lattice, bit for bit
//   lamps     the lamps' records (`nameLampRecords`) are the same whatever order the chunks are
//             given in; every valid lit probe's record is its bake's light; some probes the fill
//             reached carry light; no probe outside the lamp's range names one
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files prints `skipped, these inputs passed at <commit> on
// <time>` and exits 0. Failures and interrupted runs record nothing.
//
// Output: stdout, each check's line and the chunks baked.
//
// GPU lock and browser: neither (docs/reference/gpu-lock.md); plain node, CPU only.
//
// Cost: the probes of a few dozen chunks, baked one after another (the touched ones twice), and one
// chunk's whole build; a recorded pass only hashes the sources.
//
// Exit codes: 0 every check passed, or the run was skipped; 1 a check failed.
import '../kit/qos.mjs'; // first: the bakes run with the application policy
import '../kit/help.mjs';
import { performance } from 'node:perf_hooks';
import { bakeChunkProbes, buildChunk, landField, landWindow, windowFootprint } from '../../packages/island/world/Chunks.ts';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { landBounds, landHeight } from '../../packages/island/world/WorldShapes.ts';
import { layHamlet } from '../../packages/island/world/HamletPlan.ts';
import { pieceBounds } from '../../packages/island/world/BuiltSolids.ts';
import {
	COLUMNS, LAMP_FLOATS, LEVELS, PROBE_WINDOW, SPACING, chunkColumns, columnRanges, lampReaches, mergeProbes, nameLampRecords, refillProbes, writeChunkProbes,
} from '../../packages/island/world/AmbientProbes.ts';
import { LAMP_INDEX, LAMP_VEC4S, PROBE_STRIDE } from '../../packages/render/data.ts';
import { verifyCache } from './verify-cache.mjs';
import { simplifierReady } from '../../packages/island/world/IslandSimplify.ts';

await simplifierReady;

const argument = ( name, fallback ) => {

	const i = process.argv.indexOf( name );
	return i >= 0 ? process.argv[ i + 1 ] : fallback;

};
const CHUNK = COLUMNS * SPACING;
// the hamlet's turn off the axes (rad), and the lamp: a fire's light at its place
const TURN = 0.4;
const LAMP = { height: 0.8, intensity: [ 1, 0.45, 0.15 ], range: 12 };

const cache = verifyCache( import.meta.url );
cache.check();
const seed = Number( argument( '--seed', '1' ) ), size = argument( '--size', 'small' );
if ( ! [ 'small', 'medium', 'large' ].includes( size ) ) throw new Error( `--size takes small, medium or large, not ${ size }` );
const started = performance.now();
let failures = 0;
const check = ( ok, line ) => {

	console.log( `  ${ ok ? 'ok  ' : 'FAIL' } ${ line }` );
	if ( ! ok ) failures ++;

};
const same = ( a, b ) => a.length === b.length && Buffer.compare( Buffer.from( a.buffer, a.byteOffset, a.byteLength ), Buffer.from( b.buffer, b.byteOffset, b.byteLength ) ) === 0;

// the land, and the hamlet at its bounds' centre
const { land, grids } = worldLand( seed, size );
const field = landField( land, grids ), fp = windowFootprint( field ), b = landBounds( land );
const site = {
	centre: { x: ( b.x0 + b.x1 ) / 2, z: ( b.z0 + b.z1 ) / 2 },
	toward: { x: Math.cos( TURN ), z: Math.sin( TURN ) },
	across: { x: - Math.sin( TURN ), z: Math.cos( TURN ) },
};
const plan = layHamlet( site, ( x, z ) => landHeight( fp, x, z ) );
const pieces = plan.pieces;
const lamps = [ { position: [ plan.fire[ 0 ], plan.fire[ 1 ] + LAMP.height, plan.fire[ 2 ] ], intensity: LAMP.intensity, range: LAMP.range } ];

// the chunks whose bake reads a piece or the lamp (as BuiltProbes.ts finds them), and a ring more
const reads = ( p, ci, cj ) => {

	const { min, max } = pieceBounds( p );
	return max[ 0 ] > ci * CHUNK - PROBE_WINDOW && min[ 0 ] < ( ci + 1 ) * CHUNK + PROBE_WINDOW && max[ 2 ] > cj * CHUNK - PROBE_WINDOW && min[ 2 ] < ( cj + 1 ) * CHUNK + PROBE_WINDOW;

};
const lit = ( ci, cj ) => lamps.filter( ( l ) => lampReaches( l, ci * CHUNK, cj * CHUNK, ( ci + 1 ) * CHUNK, ( cj + 1 ) * CHUNK ) );
const ci0 = Math.floor( site.centre.x / CHUNK ), cj0 = Math.floor( site.centre.z / CHUNK );
const touched = [], block = [];
for ( let cj = cj0 - 4; cj <= cj0 + 4; cj ++ ) for ( let ci = ci0 - 4; ci <= ci0 + 4; ci ++ ) {

	if ( pieces.some( ( p ) => reads( p, ci, cj ) ) || lit( ci, cj ).length > 0 ) touched.push( [ ci, cj ] );

}
const near = ( ci, cj ) => touched.some( ( [ a, c ] ) => Math.abs( a - ci ) <= 1 && Math.abs( c - cj ) <= 1 );
for ( let cj = cj0 - 5; cj <= cj0 + 5; cj ++ ) for ( let ci = ci0 - 5; ci <= ci0 + 5; ci ++ ) if ( near( ci, cj ) ) block.push( [ ci, cj ] );
console.log( `land ${ seed }:${ size }: ${ pieces.length } pieces and a lamp; ${ touched.length } chunks touched, ${ block.length } baked` );

// load: one touched chunk's probes alone against its build's
{

	const [ ci, cj ] = touched.find( ( [ ci, cj ] ) => bakeChunkProbes( landWindow( field, ci, cj ), ci, cj, {}, [] ).ambient.length > 0 ) ?? touched[ 0 ];
	const window = landWindow( field, ci, cj );
	check( same( bakeChunkProbes( window, ci, cj, {}, [] ).ambient, buildChunk( window, ci, cj ).ambient ), `load: the chunk ${ ci }, ${ cj }'s probes baked alone equal its build's` );

}

// the load's probes, and the touched chunks' baked with the pieces and the lamp
const loaded = block.map( ( [ ci, cj ] ) => ( { ci, cj, ambient: bakeChunkProbes( landWindow( field, ci, cj ), ci, cj, {}, [] ).ambient } ) );
const rebaked = touched.map( ( [ ci, cj ] ) => ( { ci, cj, ...bakeChunkProbes( landWindow( field, ci, cj ), ci, cj, {}, pieces.filter( ( p ) => reads( p, ci, cj ) ), lit( ci, cj ) ) } ) );
const key = ( ci, cj ) => `${ ci },${ cj }`, byKey = new Map( rebaked.map( ( r ) => [ key( r.ci, r.cj ), r ] ) );
const lattice = mergeProbes( loaded ), base = lattice.probes.slice();

// Whether every float that differs between two lattices' probes lies in the ranges.
const within = ( a, b, ranges ) => {

	const inside = new Uint8Array( a.length );
	for ( const [ start, count ] of ranges ) inside.fill( 1, start, start + count );
	for ( let f = 0; f < a.length; f ++ ) if ( ! inside[ f ] && ! Object.is( a[ f ], b[ f ] ) ) return false;
	return true;

};

// refill: a chunk's valid probes changed (doubled), refilled round it alone and over the whole
// lattice; the chunk with the most valid probes on its border beside an invalid one outside it, so
// the fill reaches out of it
{

	const { nx, ny, nz } = lattice, valid = ( i, j, k ) => lattice.probes[ ( ( ( k * ny + j ) * nx + i ) + 1 ) * PROBE_STRIDE - 1 ] > 0;
	const edges = ( c ) => {

		const b = chunkColumns( lattice, [ c ] );
		let n = 0;
		for ( let k = b.k0; k < b.k1; k ++ ) for ( let j = 0; j < ny; j ++ ) for ( let i = b.i0; i < b.i1; i ++ ) {

			if ( ! valid( i, j, k ) ) continue;
			for ( const [ a, c2 ] of [ [ i - 1, k ], [ i + 1, k ], [ i, k - 1 ], [ i, k + 1 ] ] ) {

				const out = a < b.i0 || a >= b.i1 || c2 < b.k0 || c2 >= b.k1;
				if ( out && a >= 0 && a < nx && c2 >= 0 && c2 < nz && ! valid( a, j, c2 ) ) n ++;

			}

		}
		return n;

	};
	const chunk = loaded.reduce( ( best, c ) => edges( c ) > edges( best ) ? c : best, loaded[ 0 ] );
	const doubled = chunk.ambient.map( ( v, f ) => f % PROBE_STRIDE < PROBE_STRIDE - 4 ? v * 2 : v );
	const local = { ...lattice, probes: base.slice() }, whole = { ...lattice, probes: base.slice() };
	writeChunkProbes( local, chunk.ci, chunk.cj, doubled );
	writeChunkProbes( whole, chunk.ci, chunk.cj, doubled );
	const columns = refillProbes( local, chunkColumns( local, [ chunk ] ) );
	refillProbes( whole );
	check( same( local.probes, whole.probes ), `refill: the chunk ${ chunk.ci }, ${ chunk.cj } (${ edges( chunk ) } valid probes on its border beside invalid ones) changed and refilled round it alone equals the whole lattice refilled` );
	check( within( whole.probes, base, columnRanges( whole, columns ) ) && ! within( whole.probes, base, columnRanges( whole, chunkColumns( whole, [ chunk ] ) ) ), 'refill: what it changed lies in the columns it reports, and reaches out of the chunk' );

}

// rebake (refilled round the chunks written alone, as BuiltProbes.ts does)
const box = chunkColumns( lattice, rebaked );
for ( const r of rebaked ) writeChunkProbes( lattice, r.ci, r.cj, r.ambient );
const refilled = refillProbes( lattice, box );
check( within( lattice.probes, base, columnRanges( lattice, refilled ) ), 'ranges: every float the rebake changed lies in the columns the refill reports' );
const expected = mergeProbes( loaded.map( ( c ) => byKey.has( key( c.ci, c.cj ) ) ? { ci: c.ci, cj: c.cj, ambient: byKey.get( key( c.ci, c.cj ) ).ambient } : c ) );
check( same( lattice.probes, expected.probes ), 'rebake: the lattice written and refilled equals the one merged from the chunks baked with the pieces' );
check( ! same( lattice.probes, base ), 'rebake: the pieces change the lattice' );

// lamps
const withLamps = rebaked.filter( ( r ) => r.lamps.length > 0 );
const records = nameLampRecords( lattice, withLamps ), names = Float32Array.from( { length: lattice.probes.length / PROBE_STRIDE }, ( _, p ) => lattice.probes[ p * PROBE_STRIDE + LAMP_INDEX ] );
const again = nameLampRecords( lattice, withLamps.slice().reverse() );
check( same( records, again ) && names.every( ( n, p ) => lattice.probes[ p * PROBE_STRIDE + LAMP_INDEX ] === n ), 'lamps: the records and their names do not depend on the chunks\' order' );
{

	const side = COLUMNS * SPACING, { nx, ny } = lattice, record = LAMP_VEC4S * 4;
	const cx0 = Math.round( ( lattice.x0 - SPACING / 2 ) / side ), cz0 = Math.round( ( lattice.z0 - SPACING / 2 ) / side );
	let wrong = 0, filled = 0, far = 0, named = 0;
	for ( const { ci, cj, lamps: light } of withLamps ) {

		let n = 0;
		for ( let k = 0; k < COLUMNS; k ++ ) for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < COLUMNS; i ++, n ++ ) {

			const p = ( ( ( cj - cz0 ) * COLUMNS + k ) * ny + j ) * nx + ( ci - cx0 ) * COLUMNS + i, name = lattice.probes[ p * PROBE_STRIDE + LAMP_INDEX ];
			if ( name === 0 ) continue;
			named ++;
			const at = ( name - 1 ) * record, valid = lattice.probes[ p * PROBE_STRIDE + PROBE_STRIDE - 1 ] > 0;
			if ( valid ) {

				for ( let c = 0; c < LAMP_FLOATS; c ++ ) if ( records[ at + c ] !== light[ n * LAMP_FLOATS + c ] ) { wrong ++; break; }
				// (a probe is baked with the lamp's light only within its range of the probe's point)
				const x = lattice.x0 + ( ( ci - cx0 ) * COLUMNS + i ) * SPACING + lattice.probes[ p * PROBE_STRIDE + PROBE_STRIDE - 4 ];
				const y = lattice.y0 + j * SPACING + lattice.probes[ p * PROBE_STRIDE + PROBE_STRIDE - 3 ];
				const z = lattice.z0 + ( ( cj - cz0 ) * COLUMNS + k ) * SPACING + lattice.probes[ p * PROBE_STRIDE + PROBE_STRIDE - 2 ];
				if ( ! lamps.some( ( l ) => Math.hypot( l.position[ 0 ] - x, l.position[ 1 ] - y, l.position[ 2 ] - z ) < l.range ) ) far ++;

			} else filled ++;

		}

	}
	check( named > 0 && wrong === 0, `lamps: ${ named } probes name a record, each valid one its bake's light (${ wrong } differ)` );
	check( filled > 0, `lamps: ${ filled } probes the fill reached carry the lamp's light` );
	check( far === 0, `lamps: no valid probe beyond the lamp's range names a record (${ far } do)` );
	check( LEVELS * COLUMNS * COLUMNS * LAMP_FLOATS === withLamps[ 0 ]?.lamps.length, 'lamps: a chunk\'s light holds LAMP_FLOATS per probe' );

}

// removal
for ( const c of loaded ) if ( byKey.has( key( c.ci, c.cj ) ) ) writeChunkProbes( lattice, c.ci, c.cj, c.ambient );
refillProbes( lattice, box );
const named = Array.from( { length: lattice.probes.length / PROBE_STRIDE }, ( _, p ) => lattice.probes[ p * PROBE_STRIDE + LAMP_INDEX ] ).filter( ( n ) => n !== 0 ).length;
check( named === 0 && same( lattice.probes, base ), 'removal: the load\'s probes written back and refilled give the load\'s lattice, bit for bit' );

console.log( `${ failures === 0 ? 'pass' : `${ failures } failed` } in ${ ( ( performance.now() - started ) / 1000 ).toFixed( 1 ) } s` );
if ( failures > 0 ) process.exit( 1 );
cache.record();
