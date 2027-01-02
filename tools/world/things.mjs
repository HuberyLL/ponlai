#!/usr/bin/env node
// Builds what stands in the open world, plants, stones, buildings and what people use, for the detail system: node tools/world/things.mjs [--only=name,…] [--threads=4] [--apart]
//
// Each is grown whole from the numbers of game/content, taken through packages/render/detail with every coarser level of it, and
// kept without the levels that are finer than an eye on foot can tell ( `least`, metres ), which are most of its bytes.
// Then all are joined into one: artifacts/world/things/{things.json,nodes.bin,blocks.bin,parts.bin,corners.bin,triangles.bin,
// sheets.bin}. Needs no graphics card. What has been built stays in things/<name>/ until it is asked for by --only, with another `least` or in another form ( Pack.ts `FORM` ); its colours are always those of today. With --apart they are built and not joined: for several who build at once.
import '../kit/qos.mjs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { FORM } from '../../packages/render/detail/Pack.ts';
import { unpacked } from '../../packages/render/detail/Unpack.ts';
import { TOPS } from '../../packages/world/things/format.ts';
import { growMade, madeSurface, madeThing } from './made.mjs';

const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), load = ( file ) => import( `${ root }/${ file }` ), OUT = path.join( root, 'artifacts/world/things' ), SIDE = 512;
/** How fine the parts of a building are kept, metres, each once for all that stand of it: nearer than its `least` it is drawn part by part. A tower's are larger than a cottage's. */
const fineOf = ( least ) => least >= 0.35 ? 0.12 * least : Math.min( least, 0.03 );
/**
 * What a building's parts have become together counts as so many times as far from its finest. An error says how far a surface has moved and not what it has
 * gone through: a wall stands a hand behind its posts, and from a few hundred metres, where that is less than a pixel, plaster came out before the timber in patches.
 */
const STRICTER = 2;
/** the bytes of a picture and of each half of it */
const ONE_PICTURE = 4 * ( 4 * SIDE * SIDE - 1 ) / 3;
const tree = ( name, seeds, least = 0.009 ) => seeds.map( ( seed ) => ( { name: `${ name }-${ seed }`, plant: name, seed, least } ) ), stone = ( kind, long, seeds, least = 0.0018 ) => seeds.map( ( seed ) => ( { name: `${ kind }-${ Math.round( long * 100 ) }-${ seed }`, stone: kind, long, seed, least } ) );
const made = ( of, kinds, least ) => kinds.map( ( kind ) => ( { name: `${ kind }-1`, made: of, kind, seed: 1, least, fine: of === 'buildings' ? fineOf( least ) : undefined } ) );
export const THINGS = [
	...tree( 'canopy-tree', [ 1, 2 ] ), ...tree( 'laurel-tree', [ 1, 2 ] ), ...tree( 'umbrella-tree', [ 1 ] ), ...tree( 'giant-tree', [ 1 ], 0.03 ), ...tree( 'tiered-pine', [ 1 ] ), ...tree( 'beach-palm', [ 1, 2 ] ),
	...tree( 'tree-fern', [ 1 ], 0.006 ), ...tree( 'feather-palm', [ 1 ], 0.006 ), ...tree( 'little-fig', [ 1 ], 0.006 ), ...tree( 'fan-palm', [ 1 ], 0.005 ), ...tree( 'beach-feather', [ 1 ], 0.005 ),
	...tree( 'small-leaf-shrub', [ 1 ], 0.004 ), ...tree( 'blue-shrub', [ 1 ], 0.004 ), ...tree( 'cliff-shrub', [ 1 ], 0.004 ), ...tree( 'beach-strap', [ 1 ], 0.003 ), ...tree( 'plume-grass', [ 1 ], 0.004 ),
	...tree( 'sword-fern', [ 1, 2 ], 0.0022 ), ...tree( 'shield-fern', [ 1 ], 0.0022 ), ...tree( 'floor-fern', [ 1 ], 0.002 ), ...tree( 'round-leaf', [ 1 ], 0.002 ), ...tree( 'violet-umbel', [ 1 ], 0.006 ), ...tree( 'flower-spire', [ 1 ], 0.004 ), ...tree( 'violet-grass', [ 1 ], 0.002 ),
	...stone( 'cliff-block', 4.5, [ 1, 2 ], 0.005 ), ...stone( 'cliff-block', 1.6, [ 1, 2, 3 ], 0.003 ), ...stone( 'limestone-rubble', 0.6, [ 1, 2, 3 ] ), ...stone( 'path-stone', 0.3, [ 1, 2 ] ), ...stone( 'wet-boulder', 1.4, [ 1, 2 ], 0.003 ), ...stone( 'stream-rock', 0.5, [ 1, 2 ] ),
	...made( 'buildings', [ 'cultgate', 'cultcourts' ], 0.3 ), ...made( 'buildings', [ 'southhouse' ], 0.1 ), ...made( 'items', [ 'flyingShip' ], 0.02 ), ...made( 'items', [ 'carriage', 'ironGuard', 'warDrum' ], 0.006 ), ...made( 'items', [ 'furnace', 'lute', 'jadeBox', 'lampOfClouds' ], 0.0006 ),
];

/** Whether it lies there as it is asked for now. */
const built = ( t ) => { const file = path.join( OUT, t.name, 'thing.json' ), is = existsSync( file ) && JSON.parse( readFileSync( file, 'utf8' ) ); return is && is.least === t.least && is.fine === t.fine && is.form === FORM; };

/**
 * A thing without what is finer than `least`. `made`: what has been built of many parts. Which of their triangles are seen was asked with pixels as
 * wide as `least` ( Build.ts `look` ), so what the parts have become together lacks some that are seen by one who stands near: nearer than that
 * shows, all of it is drawn part by part. All its groups change by one ball, so that the whole of it changes at once, and nothing is there twice or not at all.
 */
function coarsened( thing, least, fine = least, made = false ) {

	// ( a group of parts stays: they are what stands there many times over and is kept once )
	const gone = thing.groups.map( ( g ) => g.error < least && g.parts.length === 0 ), group = [], groups = [], block = [], blocks = [], { ball } = thing.top;
	thing.groups.forEach( ( g, i ) => { if ( ! gone[ i ] ) { group[ i ] = groups.length; groups.push( made ? { ...g, error: Math.max( g.error, least ), ball, outer: true } : { ...g } ); } } );
	const first = made ? groups.findIndex( ( g ) => g.parts.length > 0 ) : - 1;
	for ( const g of groups ) g.blocks = g.blocks.map( ( b ) => { if ( block[ b ] === undefined ) { const { from } = thing.blocks[ b ]; block[ b ] = blocks.length; blocks.push( { ...thing.blocks[ b ], from: from < 0 ? - 1 : gone[ from ] ? first : group[ from ] } ); } return block[ b ]; } );
	return { ...thing, groups, blocks, top: { ...thing.top, block: block[ thing.top.block ] ?? 0 }, parts: thing.parts && { ...thing.parts, kinds: thing.parts.kinds.map( ( k ) => coarsened( k, fine ) ) } };

}

/** A painting at SIDE x SIDE, and each half of it down to one pixel, as bytes. */
function layered( { width, height, data } ) {

	let side = SIDE, now = new Float32Array( side * side * 4 );
	for ( let y = 0; y < side; y ++ ) for ( let x = 0; x < side; x ++ ) {

		const fx = ( x + 0.5 ) * width / side - 0.5, fy = ( y + 0.5 ) * height / side - 0.5, x0 = Math.floor( fx ), y0 = Math.floor( fy ), u = fx - x0, v = fy - y0;
		for ( let k = 0; k < 4; k ++ ) {

			const at = ( i, j ) => data[ ( Math.min( height - 1, Math.max( 0, j ) ) * width + ( i + width ) % width ) * 4 + k ];
			now[ ( y * side + x ) * 4 + k ] = ( at( x0, y0 ) * ( 1 - u ) + at( x0 + 1, y0 ) * u ) * ( 1 - v ) + ( at( x0, y0 + 1 ) * ( 1 - u ) + at( x0 + 1, y0 + 1 ) * u ) * v;

		}

	}
	const levels = [];
	for ( ;; ) {

		levels.push( Uint8Array.from( now, ( v ) => Math.round( Math.min( 1, Math.max( 0, v ) ) * 255 ) ) );
		if ( side === 1 ) return Buffer.concat( levels );
		const half = side / 2, next = new Float32Array( half * half * 4 );
		for ( let y = 0; y < half; y ++ ) for ( let x = 0; x < half; x ++ ) for ( let k = 0; k < 4; k ++ ) next[ ( y * half + x ) * 4 + k ] = ( now[ ( 2 * y * side + 2 * x ) * 4 + k ] + now[ ( 2 * y * side + 2 * x + 1 ) * 4 + k ] + now[ ( ( 2 * y + 1 ) * side + 2 * x ) * 4 + k ] + now[ ( ( 2 * y + 1 ) * side + 2 * x + 1 ) * 4 + k ] ) / 4;
		now = next;
		side = half;

	}

}

async function make( { name, plant: kind, stone: rock, made: of, kind: what, long, seed, least, fine } ) {

	const t0 = Date.now(), dir = path.join( OUT, name ), { meshoptReady } = await load( 'packages/render/detail/Meshopt.ts' ), { pack } = await load( 'packages/render/detail/Pack.ts' ), { plantThing, rockThing } = await load( 'demos/scenes/detail/Things.ts' );
	await meshoptReady();
	let thing, surfaces, height, half;
	const sheets = [];
	if ( kind ) {

		const { FLORA } = await load( 'game/content/plants/index.ts' ), { growPlant } = await load( 'packages/render/vegetation/grown/Grown.ts' ), { paintBlade, paintRind } = await load( 'packages/render/vegetation/grown/Paint.ts' );
		if ( ! FLORA[ kind ] ) throw new Error( `no plant '${ kind }'` );
		const plant = growPlant( FLORA[ kind ], seed );
		( { surfaces, height } = plant );
		thing = plantThing( kind, plant, 1, least );
		for ( const s of Object.values( surfaces ) ) sheets.push( layered( ( s.kind === 'sheet' ? paintBlade : paintRind )( s.paint, 7 ) ) );

	} else if ( of ) {

		let materials;
		( { thing, height, half, materials } = madeThing( of, what, seed, least, fine ) );
		surfaces = {};
		for ( const { name: m } of thing.materials ) {

			const own = await madeSurface( materials[ m ] );
			surfaces[ m ] = { ...own.surface, pictures: own.sheets.length };
			sheets.push( ...own.sheets.map( layered ) );

		}

	} else {

		const { GROUND } = await load( 'game/content/ground/index.ts' ), { growStone } = await load( 'packages/render/ground/Stones.ts' ), { growGrain } = await load( 'packages/render/ground/Grain.ts' ), m = growStone( GROUND[ rock ], long, seed * 17 + 3 ), g = growGrain( GROUND[ rock ].grain, 3 );
		thing = rockThing( rock, m.position, m.normal, m.index, m.skin );
		const most = g.height.reduce( ( a, b ) => Math.max( a, b ), - 1e9 ), low = g.height.reduce( ( a, b ) => Math.min( a, b ), 1e9 ), data = new Float32Array( g.height.length * 4 );
		for ( let i = 0; i < g.height.length; i ++ ) data.set( [ ( g.height[ i ] - low ) / ( most - low ), g.tone[ i ] / 2, 0, 1 ], i * 4 );
		surfaces = { rock: { kind: 'stone', grain: g.side, relief: most - low } };
		sheets.push( layered( { width: g.texels, height: g.texels, data } ) );
		height = long;

	}
	const p = pack( [ coarsened( thing, least, fine, of !== undefined ) ] );
	mkdirSync( dir, { recursive: true } );
	for ( const key of [ 'nodes', 'blocks', 'parts', 'corners', 'triangles' ] ) writeFileSync( path.join( dir, `${ key }.bin` ), Buffer.from( p[ key ].buffer ?? p[ key ], p[ key ].byteOffset ?? 0, p[ key ].byteLength ) );
	writeFileSync( path.join( dir, 'sheets.bin' ), Buffer.concat( sheets ) );
	writeFileSync( path.join( dir, 'thing.json' ), JSON.stringify( { form: p.form, name, kind: kind ?? rock ?? what, least, fine, height, half, node: p.roots[ 0 ].node, ball: p.roots[ 0 ].ball, finest: p.roots[ 0 ].finest, materials: p.materials.map( ( m ) => ( { ...m, surface: { ...surfaces[ m.name ], paint: undefined } } ) ) } ) );
	console.log( name, `${ ( thing.report.triangles / 1e6 ).toFixed( 2 ) } M triangles as grown, kept ${ ( ( p.corners.byteLength + p.triangles.byteLength + p.blocks.byteLength + p.nodes.byteLength + p.parts.byteLength ) / 1e6 ).toFixed( 1 ) } MB, ${ height.toFixed( 1 ) } m high, ${ p.materials.length } surfaces, ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 0 ) } s` );

}

/** How high a stone is, seen from above ( packages/world/things/format.ts `TOPS` ), metres: the highest of what its triangles have over each square. */
function topsOf( { blocks, corners, triangles }, [ x, , z, r ], side ) {

	const tops = Array( side * side ).fill( null ), on = ( v ) => Math.min( side - 1, Math.max( 0, Math.floor( ( v / r + 1 ) / 2 * side ) ) );
	for ( let b = 0; b < blocks.length / 16; b ++ ) {

		const { places, index } = unpacked( blocks, corners, triangles, b ), at = ( k ) => places.subarray( k * 3, k * 3 + 3 );
		for ( let t = 0; t < index.length; t += 3 ) {

			// ( a triangle of a coarse level is wider than a square: it is asked at places closer together than that )
			const [ A, B, C ] = [ index[ t ], index[ t + 1 ], index[ t + 2 ] ].map( at ), n = Math.ceil( Math.max( Math.hypot( A[ 0 ] - B[ 0 ], A[ 2 ] - B[ 2 ] ), Math.hypot( A[ 0 ] - C[ 0 ], A[ 2 ] - C[ 2 ] ), 1e-9 ) / ( r / side ) );
			for ( let i = 0; i <= n; i ++ ) for ( let j = 0; j <= n - i; j ++ ) {

				const p = ( a ) => A[ a ] + ( B[ a ] - A[ a ] ) * i / n + ( C[ a ] - A[ a ] ) * j / n, o = on( p( 2 ) - z ) * side + on( p( 0 ) - x ), y = p( 1 );
				if ( tops[ o ] === null || y > tops[ o ] ) tops[ o ] = + y.toFixed( 3 );

			}

		}

	}
	return tops;

}

/** All of them as one: every number that says where something lies is moved on by what stands before it. A plant's surfaces have the colours that its numbers tell now: for another colour nothing has to grow again. */
async function join( list ) {

	const all = { nodes: [], blocks: [], parts: [], corners: [], triangles: [], sheets: [] }, at = { nodes: 0, blocks: 0, parts: 0, corners: 0, triangles: 0, sheets: 0 }, told = [], materials = [], known = new Map(), pictures = new Map();
	// ( two houses are of the same stone )
	const pictured = ( bytes ) => { const key = createHash( 'sha1' ).update( bytes ).digest( 'hex' ); if ( ! pictures.has( key ) ) { pictures.set( key, at.sheets ++ ); all.sheets.push( bytes ); } return pictures.get( key ); };
	const EACH = { nodes: 8, blocks: 16, parts: 16, corners: 1, triangles: 1 }, { FLORA } = await load( 'game/content/plants/index.ts' );
	for ( const { name } of list ) {

		const dir = path.join( OUT, name ), t = JSON.parse( readFileSync( path.join( dir, 'thing.json' ), 'utf8' ) ), read = ( k ) => { const b = readFileSync( path.join( dir, `${ k }.bin` ) ); return new Uint32Array( b.buffer.slice( b.byteOffset, b.byteOffset + b.length ) ); }, got = Object.fromEntries( Object.keys( EACH ).map( ( k ) => [ k, read( k ) ] ) ), sheets = readFileSync( path.join( dir, 'sheets.bin' ) ), begins = [];
		t.materials.reduce( ( n, m, k ) => ( begins[ k ] = n ) + ( m.surface.pictures ?? 1 ), 0 );
		// ( another one of the same kind has the same surfaces )
		const own = t.materials.map( ( m, k ) => {

			const key = `${ t.kind }/${ m.name }`;
			if ( ! known.has( key ) ) { const own = Array.from( { length: m.surface.pictures ?? 1 }, ( _, n ) => pictured( sheets.subarray( ( begins[ k ] + n ) * ONE_PICTURE, ( begins[ k ] + n + 1 ) * ONE_PICTURE ) ) ); known.set( key, materials.length ); materials.push( { ...m, surface: { ...( FLORA[ t.kind ]?.surfaces[ m.name ] ?? m.surface ), paint: undefined, sheet: own[ 0 ], second: own[ 1 ] } } ); } 
			return known.get( key );

		} );
		// ( a block says which is the first of its kind's: they lie side by side, as the kind has them )
		if ( own.some( ( k, i ) => k !== own[ 0 ] + i ) ) throw new Error( `${ name } has other surfaces than another ${ t.kind }` );
		told.push( { name, kind: t.kind, height: t.height, half: t.half, made: list.find( ( l ) => l.name === name ).made, node: t.node + at.nodes, ball: t.ball, finest: t.finest, tops: list.find( ( l ) => l.name === name ).stone && topsOf( got, t.ball, TOPS ) } );
		if ( t.fine !== undefined ) for ( const [ of, size, at ] of [ [ got.nodes, 8, 4 ], [ got.blocks, 16, 8 ] ] ) {

			// ( below 0: for one who stands outside alone; what has nothing coarser has an error without end )
			const real = new Float32Array( of.buffer );
			for ( let k = at; k < real.length; k += size ) { const e = Math.abs( real[ k ] ); if ( e >= 0.999 * t.least && e < 1e19 ) real[ k ] *= STRICTER; }

		}
		for ( let k = 0; k < got.nodes.length; k += 8 ) got.nodes[ k + 5 ] += [ at.nodes, at.blocks, at.parts ][ got.nodes[ k + 6 ] >>> 24 ];
		for ( let k = 0; k < got.blocks.length; k += 16 ) { got.blocks[ k + 9 ] += at.corners; got.blocks[ k + 10 ] += at.triangles; got.blocks[ k + 11 ] += own[ 0 ] * 2 ** 18; }
		if ( got.parts.length > 16 || got.nodes.some( ( _, i ) => i % 8 === 6 && got.nodes[ i ] >>> 24 === 2 ) ) for ( let k = 0; k < got.parts.length; k += 16 ) got.parts[ k + 12 ] += at.nodes;
		for ( const k in EACH ) { all[ k ].push( Buffer.from( got[ k ].buffer ) ); at[ k ] += got[ k ].length / EACH[ k ]; }

	}
	if ( materials.length > 16384 ) throw new RangeError( `${ materials.length } surfaces, 16384 at most` );
	// ( one thing after the other: together they may be more than the 2 GB that go in one go )
	for ( const k in all ) { const to = openSync( path.join( OUT, `${ k }.bin` ), 'w' ); for ( const b of all[ k ] ) writeFileSync( to, b ); closeSync( to ); }
	writeFileSync( path.join( OUT, 'things.json' ), JSON.stringify( { form: FORM, corners: at.corners, side: SIDE, sheets: at.sheets, things: told, materials } ) );
	console.log( `${ told.length } things, ${ materials.length } surfaces, ${ ( Object.values( all ).flat().reduce( ( n, b ) => n + b.length, 0 ) / 1e6 ).toFixed( 0 ) } MB` );

}

const args = process.argv.slice( 2 ), given = Object.fromEntries( args.filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => [ ...a.slice( 2 ).split( '=' ), '' ].slice( 0, 2 ) ) );
// ( whoever takes only the list from here builds nothing )
if ( ! import.meta.main );
else if ( given.help !== undefined ) console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 8 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) );
else if ( given.one ) await make( THINGS.find( ( t ) => t.name === given.one ) );
else {

	const only = given.only?.split( ',' ), todo = THINGS.filter( ( t ) => only ? only.some( ( o ) => t.name.startsWith( o ) ) : ! built( t ) );
	let failed = 0;
	for ( const of of [ 'buildings', 'items' ] ) { const names = todo.filter( ( t ) => t.made === of ).map( ( t ) => `${ t.kind }:${ t.seed }` ); if ( names.length ) growMade( of, names ); }
	// ( each in a process of its own: a great tree takes gigabytes while it is built )
	await Promise.all( Array.from( { length: Number( given.threads ?? 4 ) }, async () => {

		for ( let t; ( t = todo.shift() ); ) failed += await new Promise( ( done ) => spawn( process.execPath, [ '--max-old-space-size=12000', new URL( import.meta.url ).pathname, `--one=${ t.name }` ], { stdio: 'inherit' } ).on( 'exit', ( code ) => { if ( code ) console.log( `${ t.name } failed` ); done( code ? 1 : 0 ); } ) );

	} ) );
	if ( given.apart === undefined ) await join( THINGS.filter( built ) );
	process.exit( failed ? 1 : 0 );

}
