// Lays the accepted surfaces of rock, sand, soil and stones on a stretch of a recipe's land, for the renderer's test page to show.
//
// The generator says where the rock is and how high the loose ground lies ( dress/shape.mjs ); on that
// the ground's own code grows walls with cracks and beds, sand, soil and stones ( packages/render/ground/ ),
// each as finely as the nearest camera can tell. Nothing is a picture laid over a shape. What no camera
// sees is not grown, or left out once all is ( dress/seen.mjs, dress/pictures.mjs ).
//
// Usage:
//   node tools/terrain/dress.mjs <plan> [options]
//   <plan> is a name in tools/terrain/dress/plans.mjs
//
// Options:
//   --only LIST         grows these alone and leaves the rest as they are: rock, fills, floor, light ( without the rock, what it hides of the others stays )
//   --views LIST        only for these cameras of the plan
//   --fine K            how finely: 1 is a point every 1.5 pixels at 1080 lines, 0.5 half as many each way (0.7)
//   --as NAME           writes it under another name
//   --threads N         on so many threads (10, or two fewer than the machine has): each takes some hundred megabytes
//
// Output: artifacts/terrain/lands/<name>/, land.json and its arrays; a line on each part.
// Look at it with scenes.html?scene=land&land=<name>.
//
// GPU lock and browser: neither. Cost: minutes on ten cores, and some gigabytes.
//
// Exit codes: 0 it is written; 1 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { parseArgs } from 'node:util';
import { smoothAt } from '../../packages/terrain/kernel/chart.ts';
import { growGround } from '../../packages/terrain/kernel/evaluate.ts';
import * as recipes from '../../packages/terrain/recipes/index.ts';
import { PROBE_STRIDE } from '../../packages/render/lighting/ProbeFormat.ts';
import { growArea, share } from './grow.mjs';
import { FACES, GROUND, LOOSE } from './dress/kinds.mjs';
import { fillIn, openProbe, Room, shellOf } from './dress/light.mjs';
import { filed, joined, PER } from './dress/mesh.mjs';
import { pictureMemory } from './dress/pictures.mjs';
import { PLANS } from './dress/plans.mjs';
import { Tree } from './dress/seen.mjs';
import { barelyRock, carriedOn, chokedCracks, evened, highRims, laidOn, laidOnBlocks, oneFloor, widened } from './dress/shape.mjs';
import { ALBEDO, APART, BEHIND, BOUND, GROUND_SQUARE, LIGHT, PIT, PIXEL, RAYS, ROCK, SHORE, TEXELS, THIN, TILE } from './dress/sizes.mjs';

const { values: o, positionals: [ name ] } = parseArgs( { allowPositionals: true, options: { only: { type: 'string', default: 'rock,fills,floor,light' }, fine: { type: 'string', default: '0.7' }, as: { type: 'string' }, views: { type: 'string' }, threads: { type: 'string', default: '10' } } } ), plan = PLANS[ name ], only = o.only.split( ',' );
if ( ! plan ) {

	console.error( `dress: a plan ( ${ Object.keys( PLANS ).join( ', ' ) } ) is needed` );
	process.exit( 1 );

}
const t0 = performance.now(), since = () => `${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s`, fine = Number( o.fine ), k = 1.5 * PIXEL / fine, dir = new URL( `../../artifacts/terrain/lands/${ o.as ?? name }/`, import.meta.url ).pathname, views = plan.views.filter( ( v ) => ! o.views || o.views.split( ',' ).includes( v.name ) ), eyes = views.map( ( v ) => v.eye );
mkdirSync( dir, { recursive: true } );
const ends = ( a ) => [ Math.min( ...eyes.map( ( e ) => e[ a ] ) ) - plan.reach, Math.max( ...eyes.map( ( e ) => e[ a ] ) ) + plan.reach ], [ [ x0, x1 ], [ z0, z1 ] ] = [ ends( 0 ), ends( 2 ) ], area = { x0, z0, x1, z1 };
const land = { ...( existsSync( `${ dir }land.json` ) ? JSON.parse( readFileSync( `${ dir }land.json`, 'utf8' ) ) : {} ), plan: name, fine, views };
const save = () => writeFileSync( `${ dir }land.json`, JSON.stringify( land, null, '\t' ) );

const { world, parts } = await growArea( recipes[ plan.recipe ], area ), { set, close, ...plain } = growGround( world, area, parts ), g = share( plain ), first = world.chart;
let top = - Infinity;
for ( const y of g.chart.rock ) top = Math.max( top, y );
console.log( `${ name }: ${ parts.length } parts, ${ since() }` );

// a pool of threads that keep what they have worked out
const memory = pictureMemory( views ), threads = Math.max( 1, Math.min( Number( o.threads ), availableParallelism() - 2 ) ), pool = Array.from( { length: threads }, () => new Worker( new URL( './dress/worker.mjs', import.meta.url ), { workerData: { plan, ground: g, first, views, k, area: { ...area, top: top + 40 }, pictures: memory } } ) );
/** Hands tasks, each [ what, with what ], to whichever thread is free; gives their answers in order. */
const all = ( tasks, told ) => new Promise( ( done, fail ) => {

	const got = new Array( tasks.length );
	let next = 0, open = tasks.length;
	if ( ! open ) done( got );
	for ( const w of pool ) {

		let mine = - 1;
		const go = () => { if ( next < tasks.length ) { mine = next ++; w.postMessage( tasks[ mine ] ); } };
		w.removeAllListeners( 'message' );
		w.removeAllListeners( 'error' );
		w.on( 'error', fail );
		w.on( 'message', ( m ) => { got[ mine ] = m; told?.( m ); if ( -- open === 0 ) done( got ); go(); } );
		go();

	}

} );
/** The same task for every thread. */
const each = ( what, v ) => Promise.all( pool.map( ( w ) => new Promise( ( done, fail ) => { w.removeAllListeners( 'message' ); w.removeAllListeners( 'error' ); w.once( 'error', fail ); w.once( 'message', done ); w.postMessage( [ what, v ] ); } ) ) );
const millions = ( n ) => `${ ( n / 1e6 ).toFixed( 2 ) } M`;

/** Writes meshes that lie near each other together, so many triangles to a file that the page can leave out what is outside the picture. */
const MOST = 700000, NEAR = 60;
const write = ( file, pieces, per ) => {

	const squares = new Map(), out = [];
	for ( const p of pieces ) { const key = `${ Math.floor( p.middle[ 0 ] / NEAR ) } ${ Math.floor( p.middle[ 2 ] / NEAR ) }`; if ( ! squares.has( key ) ) squares.set( key, [] ); squares.get( key ).push( p ); }
	const one = ( some ) => {

		const m = joined( some, per ), { out: bytes, at } = filed( m, [ ...Object.keys( per ), 'index' ] ), n = `${ file }-${ out.length }`;
		writeFileSync( `${ dir }${ n }.bin`, bytes );
		out.push( { file: n, points: m.position.length / 3, faces: m.index.length, at } );

	};
	for ( const some of squares.values() ) {

		let now = [], faces = 0;
		for ( const p of some ) { if ( faces > 0 && faces + p.index.length > MOST * 3 ) { one( now ); now = []; faces = 0; } now.push( p ); faces += p.index.length; }
		if ( now.length ) one( now );

	}
	return out;

};

// the places that the cameras see, as cells of the floors' maps
const boxes = new Map(), places = new Map(), rows = 6;
for ( const { places: some } of await all( views.flatMap( ( view ) => Array.from( { length: RAYS.h / rows }, ( _, r ) => [ 'see', { view, from: r * rows, to: ( r + 1 ) * rows } ] ) ) ) ) for ( let q = 0; q < some.length; q += 3 ) places.set( some.subarray( q, q + 3 ).join( ' ' ), some.subarray( q, q + 3 ) );

/** Half of how far apart two rays of a camera, one over the other, meet level ground as far off as a place is, metres: what lies between is seen too. */
const between = ( [ x, y, z ] ) => Math.max( ...views.map( ( { eye, fov } ) => {

	const far = Math.hypot( ( x + 0.5 ) * plan.map - eye[ 0 ], ( z + 0.5 ) * plan.map - eye[ 2 ] ), over = eye[ 1 ] - y * plan.map;
	return over > 0 ? Math.min( APART, far * far * fov * Math.PI / 180 / RAYS.h / over / 2 ) : 0;

} ) );

// how high the loose ground lies round those, and the water in it
const maps = {}, squares = {}, T = TILE, tree = new Tree( eyes, { ...GROUND_SQUARE, k } ), wanted = new Set();
for ( const at of places.values() ) for ( let r = Math.max( 1, Math.ceil( between( at ) / plan.map / T ) ), b = - r; b <= r; b ++ ) for ( let a = - r; a <= r; a ++ ) wanted.add( `${ Math.floor( at[ 0 ] / T ) + a } ${ Math.floor( at[ 2 ] / T ) + b }` );
const spots = [ ...wanted ].map( ( v ) => v.split( ' ' ).map( Number ) ), i0 = Math.min( ...spots.map( ( v ) => v[ 0 ] ) ) * T, j0 = Math.min( ...spots.map( ( v ) => v[ 1 ] ) ) * T, w = ( Math.max( ...spots.map( ( v ) => v[ 0 ] ) ) + 1 ) * T - i0, h = ( Math.max( ...spots.map( ( v ) => v[ 1 ] ) ) + 1 ) * T - j0;
const { holds: [ , holds ], thick } = LOOSE[ plan.loose ], tiles = spots.map( ( [ i, j ] ) => ( { cell: plan.map, i0: i * T, j0: j * T, w: T, h: T } ) );
/** a tile's rows: where each begins in the whole map, and in the tile */
const rowsOf = ( { i0: i, j0: j }, row ) => { for ( let b = 0; b < T; b ++ ) row( ( j - j0 + b ) * w + i - i0, b * T ); };
for ( const storey of plan.storeys ) {

	const got = await all( tiles.map( ( tile ) => [ 'map', { storey, tile } ] ) );
	const m = maps[ storey ] = { cell: plan.map, i0, j0, w, h, height: new Float32Array( w * h ).fill( NaN ), level: new Float32Array( w * h ).fill( NaN ), bed: new Float32Array( w * h ), deep: new Float32Array( w * h ), open: new Uint8Array( w * h ), own: new Uint8Array( w * h ) };
	tiles.forEach( ( tile, q ) => rowsOf( tile, ( to, from ) => { for ( const key of [ 'height', 'level', 'bed', 'deep', 'open', 'own' ] ) m[ key ].set( got[ q ][ key ].subarray( from, from + T ), to ); } ) );

}
if ( maps.roofed && maps.sky ) oneFloor( maps.roofed, maps.sky );
for ( const m of Object.values( maps ) ) { chokedCracks( m ); m.shape = m.height.slice(); }
if ( maps.sky && FACES[ plan.face ].rock.mass.cuts.length ) {

	const m = maps.sky, rims = highRims( m, holds, thick ), down = new Float32Array( w * h ), asked = tiles.map( ( tile ) => {

		const height = new Float32Array( T * T ).fill( NaN );
		rowsOf( tile, ( at, to ) => { for ( let a = 0; a < T; a ++ ) if ( rims.near[ at + a ] > 0 ) height[ to + a ] = m.height[ at + a ]; } );
		return { tile, height };

	} ).filter( ( { height } ) => height.some( ( y ) => y === y ) );
	( await all( asked.map( ( v ) => [ 'blocks', v ] ) ) ).forEach( ( { down: some }, q ) => rowsOf( asked[ q ].tile, ( to, from ) => down.set( some.subarray( from, from + T ), to ) ) );
	laidOnBlocks( m, rims, down );

}
for ( const storey of plan.storeys ) {

	// (water stands as far as SHORE beyond where its level is known; further off only how high a place lies over it counts)
	const m = maps[ storey ];
	m.near = widened( Uint8Array.from( m.level, ( v ) => v === v ? 1 : 0 ), w, h, SHORE / plan.map );
	m.wet = m.near.includes( 1 );
	if ( m.wet ) carriedOn( m.level, w, h );
	laidOn( m, holds, thick );
	m.fell = evened( Float32Array.from( m.height, ( y, q ) => m.open[ q ] && m.lies[ q ] && y - m.level[ q ] < PIT ? 1 - m.bed[ q ] : 0 ), w, h, 5 );

}
// a floor under a roof goes on under the walls round it, and in a pit no further than to where the other storey has it
if ( maps.roofed && maps.sky ) {

	const { roofed, sky } = maps, own = roofed.own.slice();
	widened( roofed.own, w, h, 14 );
	for ( let q = 0; q < own.length; q ++ ) if ( ! own[ q ] && sky.own[ q ] && Math.abs( sky.height[ q ] - roofed.height[ q ] ) < 1.5 ) roofed.own[ q ] = 0;
	widened( roofed.own, w, h, 1 );

}
for ( const storey of plan.storeys ) {

	const m = maps[ storey ] = share( maps[ storey ] ), mine = squares[ storey ] = new Set();
	for ( const place of places.values() ) {

		// (the generator has it where it was before it came to lie on the blocks at a rim)
		const [ x, y, z ] = place, X = ( x + 0.5 ) * plan.map, Z = ( z + 0.5 ) * plan.map, low = smoothAt( m, m.height, X, Z ), was = smoothAt( m, m.shape, X, Z ), by = between( place );
		if ( ! m.own[ ( z - j0 ) * w + x - i0 ] || ( y + 1 ) * plan.map <= low - 1 || y * plan.map >= ( was > low ? was : low ) + 1.5 ) continue;
		const spread = by > T * plan.map / 2 ? [ - by, 0, by ] : [ 0 ];
		for ( const a of spread ) for ( const b of spread ) mine.add( tree.square( X + a, Z + b, ( u, v ) => { const at = smoothAt( m, m.height, u, v ); return at === at ? at : y * plan.map; } ).join( ' ' ) );

	}

}
await each( 'maps', maps );
for ( const { seen } of await each( 'boxes' ) ) for ( const [ kind, some ] of Object.entries( seen ) ) { if ( ! boxes.has( kind ) ) boxes.set( kind, new Set() ); for ( const key of some ) boxes.get( kind ).add( key ); }
const numbers = ( keys ) => [ ...keys ].map( ( v ) => v.split( ' ' ).map( Number ) ).sort( ( a, b ) => b[ 0 ] - a[ 0 ] || a[ 1 ] - b[ 1 ] || a[ 2 ] - b[ 2 ] || a[ 3 ] - b[ 3 ] );
const count = ( kind ) => Object.entries( Object.groupBy( numbers( boxes.get( kind ) ), ( [ l ] ) => l ) ).map( ( [ l, some ] ) => { const { least, fine } = kind === 'fills' ? THIN : ROCK; return `${ some.length } at ${ least * 2 ** l / fine } m`; } ).join( ', ' );
console.log( `seen: ${ [ ...boxes.keys() ].map( ( kind ) => `${ kind }, boxes: ${ count( kind ) }` ).join( '; ' ) }; ${ plan.storeys.map( ( v ) => `${ squares[ v ].size } squares of ${ v } ground` ).join( ', ' ) }, ${ since() }` );

const rocky = [ ...boxes.keys() ].filter( ( kind ) => only.includes( kind ) ), floored = only.includes( 'floor' );
if ( rocky.length || floored ) {

	const old = new RegExp( `^(${ [ ...rocky, ...( floored ? [ ...plan.storeys, 'stone' ] : [] ) ].join( '|' ) })-` );
	for ( const f of readdirSync( dir ) ) if ( old.test( f ) ) rmSync( dir + f );
	const windows = [ ...rocky.flatMap( ( kind ) => numbers( boxes.get( kind ) ).map( ( box ) => [ 'rock', { kind, box } ] ) ), ...( floored ? plan.storeys.flatMap( ( storey ) => numbers( squares[ storey ] ).map( ( square ) => [ 'floor', { storey, square } ] ) ) : [] ) ];
	let done = 0, faces = 0;
	const took = await all( windows, ( m ) => { faces += m.faces; if ( ++ done % Math.ceil( windows.length / 8 ) === 0 && done < windows.length ) console.log( `   grown: ${ done } of ${ windows.length }, ${ since() }` ); } );
	const work = {};
	took.forEach( ( m, q ) => { const of = windows[ q ][ 1 ].kind ?? 'floor'; work[ of ] = ( work[ of ] ?? 0 ) + m.took / 1000; } );
	console.log( `ground: ${ millions( faces ) } triangles that look at a camera, ${ since() } ( a thread's work: ${ Object.entries( work ).map( ( [ of, s ] ) => `${ of } ${ s.toFixed( 0 ) } s` ).join( ', ' ) } )` );
	const { surfaces, stones: sets } = LOOSE[ plan.loose ], made = { rock: plan.face, ...( plan.fills ? { fills: plan.fills } : {} ) }, told = ( what, list ) => console.log( `   ${ what }: ${ millions( list.reduce( ( s, m ) => s + m.faces, 0 ) / 3 ) } triangles seen, in ${ list.length } pieces, ${ since() }` );
	for ( const kind of rocky ) {

		const pieces = write( kind, ( await each( 'give', kind ) ).flatMap( ( v ) => v.pieces ), PER );
		// (what an earlier run grew goes by its files, which these have taken the place of: its face may have been another)
		land.rock = [ ...( land.rock ?? [] ).filter( ( r ) => ! r.pieces.some( ( p ) => p.file.startsWith( `${ kind }-` ) ) ), { face: made[ kind ], pieces } ];
		told( kind, pieces );

	}
	if ( floored ) {

		land.floor = [];
		const laid = [], shares = surfaces.map( () => 0 );
		for ( const storey of plan.storeys ) {

			const pieces = ( await each( 'give', storey ) ).flatMap( ( v ) => v.pieces ), some = write( storey, pieces, { ...PER, shares: surfaces.length } );
			for ( const p of pieces ) for ( let v = 0; v < p.shares.length; v ++ ) shares[ v % shares.length ] += p.shares[ v ];
			land.floor.push( ...some );
			told( `${ storey } ground`, some );
			laid.push( ...( await each( 'give', `${ storey } stones` ) ).flatMap( ( v ) => v.stones ) );

		}
		const sum = shares.reduce( ( s, v ) => s + v, 0 ) || 1, kinds = Map.groupBy( laid, ( s ) => s.key ), used = [ ...kinds.keys() ].sort(), grown = await all( used.map( ( key ) => [ 'stone', key.split( '-' ).map( Number ) ] ) );
		console.log( `   ${ surfaces.map( ( s, q ) => `${ s.name } ${ ( 100 * shares[ q ] / sum ).toFixed( 0 ) }%` ).join( ', ' ) }` );
		// every stone that is used, as finely as it is seen, and where each of its copies lies
		land.stones = used.map( ( key, q ) => {

			const mine = kinds.get( key ), copies = new Float32Array( mine.length * 10 );
			mine.forEach( ( s, e ) => copies.set( s.at, e * 10 ) );
			const m = { ...grown[ q ], copies }, { out, at } = filed( m, [ ...Object.keys( PER ), 'index', 'copies' ] );
			writeFileSync( `${ dir }stone-${ key }.bin`, out );
			return { file: `stone-${ key }`, set: Number( key.split( '-' )[ 0 ] ), count: mine.length, points: m.position.length / 3, faces: m.index.length, at };

		} );
		console.log( `   stones: ${ laid.length } of ${ used.length } kinds, ${ millions( land.stones.reduce( ( s, m ) => s + m.faces * m.count, 0 ) / 3 ) } triangles, ${ since() }` );

		// the water's level, less its mean, and where there is any
		const wet = Object.values( maps ).find( ( m ) => m.wet );
		if ( wet ) {

			let sum = 0, n = 0;
			wet.level.forEach( ( v, q ) => { if ( wet.near[ q ] ) { sum += v; n ++; } } );
			const mean = sum / n, out = new Float32Array( w * h * 2 );
			wet.level.forEach( ( v, q ) => { if ( wet.near[ q ] ) { out[ q * 2 ] = v - mean; out[ q * 2 + 1 ] = 1; } } );
			writeFileSync( `${ dir }water.bin`, out );
			land.water = { file: 'water', w, h, cell: plan.map, x0: i0 * plan.map, z0: j0 * plan.map, mean };

		}

	}

	// the finest grain of each: how high it stands, metres, its tone, and how it slopes along the tile
	const grains = [ ...Object.values( made ).map( ( face ) => [ face, FACES[ face ].grain ] ), ...surfaces.map( ( s ) => [ s.name, s.grain ] ), ...sets.map( ( s ) => [ s.kind, GROUND[ s.kind ].grain ] ) ], distinct = [ ...new Set( grains.map( ( [ , n ] ) => JSON.stringify( n ) ) ) ], N = TEXELS;
	const tiles = await all( distinct.map( ( n ) => [ 'grain', n ] ) ), sheet = new Float32Array( distinct.length * N * N * 4 );
	tiles.forEach( ( t, q ) => sheet.set( t.data, q * N * N * 4 ) );
	writeFileSync( `${ dir }grains.bin`, sheet );
	land.grains = { texels: N, sides: tiles.map( ( t ) => t.side ), of: Object.fromEntries( grains.map( ( [ n, v ] ) => [ n, distinct.indexOf( JSON.stringify( v ) ) ] ) ) };
	Object.assign( land, { surfaces: surfaces.map( ( s ) => s.name ), sets: sets.map( ( s ) => s.kind ) } );
	save();

}

if ( only.includes( 'light' ) ) {

	// the box of what is seen not too far off, and the shape all round it
	const box = [ Infinity, Infinity, Infinity, - Infinity, - Infinity, - Infinity ];
	const holds = ( at ) => { for ( let a = 0; a < 3; a ++ ) { box[ a ] = Math.min( box[ a ], at[ a ] ); box[ a + 3 ] = Math.max( box[ a + 3 ], at[ a ] ); } };
	for ( const p of places.values() ) { const at = [ ...p ].map( ( v ) => ( v + 0.5 ) * plan.map ); if ( tree.away( ...at, 0 ) < plan.lit ) holds( at ); }
	// (the probes stand further apart than the plan says where there would be more than a page can read)
	let spacing = plan.probes, low, nx, ny, nz;
	for ( ;; spacing *= 1.02 ) {

		low = box.slice( 0, 3 ).map( ( v ) => ( Math.floor( v / spacing ) - 1 ) * spacing );
		[ nx, ny, nz ] = low.map( ( v, a ) => Math.ceil( ( box[ a + 3 ] - v ) / spacing ) + 2 );
		if ( ( nx * ny * nz + ny ) * PROBE_STRIDE * 4 <= BOUND ) break;

	}
	const cell = LIGHT.cell * spacing;
	const side = 12 * spacing, up = 6 * spacing, room = { cell, x0: low[ 0 ] - side, y0: low[ 1 ] - up, z0: low[ 2 ] - side, nx: Math.ceil( ( nx * spacing + 2 * side ) / cell ), ny: Math.ceil( ( ny * spacing + 3 * up ) / cell ), nz: Math.ceil( ( nz * spacing + 2 * side ) / cell ), data: null };
	room.data = new Float32Array( new SharedArrayBuffer( room.nx * room.ny * room.nz * 4 ) );
	await each( 'room', room );
	await all( Array.from( { length: room.nz }, ( _, q ) => [ 'slab', q ] ) );
	const depths = new Room( room ).measure();
	const lattice = { x0: low[ 0 ], y0: low[ 1 ], z0: low[ 2 ], spacing, nx, ny, nz, probes: new Float32Array( new SharedArrayBuffer( ( nx * ny * nz + ny ) * PROBE_STRIDE * 4 ) ) }, before = new Float32Array( new SharedArrayBuffer( lattice.probes.byteLength ) ), rows = Array.from( { length: nz }, ( _, q ) => q );
	console.log( `light: ${ nx } x ${ ny } x ${ nz } probes ${ spacing.toFixed( 1 ) } m apart in ${ ( room.data.length / 1e6 ).toFixed( 1 ) } M distances, ${ since() }` );
	await each( 'lattice', { lattice, before } );
	await all( rows.map( ( q ) => [ 'settle', q ] ) );
	for ( let b = 0; b <= LIGHT.bounces; b ++ ) {

		await all( rows.map( ( q ) => [ 'round', q ] ) );
		before.set( lattice.probes );

	}
	fillIn( lattice );
	for ( let j = 0; j < ny; j ++ ) lattice.probes.set( openProbe( ALBEDO.loose ), ( nx * ny * nz + j ) * PROBE_STRIDE );
	writeFileSync( `${ dir }light.bin`, Float32Array.from( lattice.probes ) );
	land.light = { file: 'light', x0: low[ 0 ], y0: low[ 1 ], z0: low[ 2 ], spacing, nx, ny, nz };
	// (that stands behind the rock as it is grown, which is sunk where loose ground covers it)
	const boxed = new Tree( eyes, { ...ROCK, levels: plan.sizes ?? ROCK.levels, k: k * ROCK.fine } );
	barelyRock( depths, Object.values( maps ), ( x, y, z ) => boxed.cell( boxed.cube( x, y, z )[ 0 ] ), - Math.max( BEHIND, cell ) );
	const shell = shellOf( depths, - Math.max( BEHIND, cell ) ), { out, at } = filed( shell, [ 'position', 'normal', 'index' ] );
	writeFileSync( `${ dir }behind.bin`, out );
	land.behind = { file: 'behind', points: shell.position.length / 3, faces: shell.index.length, at };
	console.log( `   after ${ LIGHT.bounces } bounces, and ${ millions( shell.index.length / 3 ) } triangles behind, ${ since() }` );
	save();

}
console.log( `${ dir }, ${ since() }` );
for ( const w of pool ) w.terminate();
