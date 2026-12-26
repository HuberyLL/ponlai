#!/usr/bin/env node
// Cooks a world: grows all of a recipe's ground and cuts it into tiles of every fineness, for a page to load as one walks.
//
//   node tools/world/cook.mjs <recipe> [--seed=n] [--threads=n] [--only=x0,z0,x1,z1]
//
// Writes artifacts/world/<recipe>/: world.json, tiles.bin with tiles.list ( packages/world/land/format.ts ),
// maps.bin ( what is told of every 4 m of it ) and rivers.bin. Needs no graphics card.
import { closeSync, createWriteStream, mkdirSync, openSync, writeFileSync, writeSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { linearAt } from '../../packages/terrain/kernel/chart.ts';
import { growGround, partsFor, settingOf } from '../../packages/terrain/kernel/evaluate.ts';
import { nearby, solidAt, spanAt } from '../../packages/terrain/kernel/ground.ts';
import { layered } from '../../packages/terrain/kernel/maths.ts';
import { makers } from '../../packages/terrain/makers.ts';
import { streamsIn } from '../../packages/terrain/processes/water.ts';
import * as recipes from '../../packages/terrain/recipes/index.ts';
import { ACROSS, BEFORE, bytesOf, cellOf, HEM, MAP, sideOf, STEPS, TALL, TOP, VERTEX, writeTile } from '../../packages/world/land/format.ts';
import { bedAt, piecesOf, riversNear } from '../../packages/world/land/rivers.ts';
import { growArea, share } from '../terrain/grow.mjs';
import { meshTile } from '../terrain/mesh.mjs';

/** the side of the area a worker takes at a time, as a tile's level */
const JOB = 4;
/** a tile of level 1 or 2 is cut finer where it lies further than this from the ground under it, metres */
const FAR = [ 0, 0.24, 0.07 ];
/** below the sea by more than this the ground is not cut finer than 4, 2, 1 m, metres */
const DEEP = [ 60, 25, 9 ];
/** over how many of its steps a tile passes into a coarser one beside it */
const BLEND = 8;
/** how far a river's bed shapes the ground beside it, metres */
const REACH = 30;

const clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) );
const byte = ( v ) => Math.round( 255 * clamp( v, 0, 1 ) );

/** A tile's mesh as it is written: only the vertices its quads use, and a hem round its edge. */
function pack( mesh, level, i, j, half, tell ) {

	const side = sideOf( level ), v = cellOf( level ), x0 = i * side - half, z0 = j * side - half, { pos, nor, idx } = mesh;
	const to = new Int32Array( pos.length / 3 ).fill( - 1 ), from = [], quads = [], edges = new Map();
	const use = ( k ) => to[ k ] < 0 ? ( from.push( k ), to[ k ] = from.length - 1 ) : to[ k ];
	for ( let q = 0; q < idx.length; q += 6 ) {

		// ( a, b, c, a, c, e ) or ( a, c, b, a, e, c )
		const turned = idx[ q + 1 ] === idx[ q + 5 ], ring = turned ? [ idx[ q ], idx[ q + 4 ], idx[ q + 1 ], idx[ q + 2 ] ] : [ idx[ q ], idx[ q + 1 ], idx[ q + 2 ], idx[ q + 5 ] ], c = ring.map( use );
		quads.push( ...c );
		for ( let e = 0; e < 4; e ++ ) {

			const a = c[ e ], b = c[ ( e + 1 ) % 4 ], back = b * 65536 + a;
			if ( edges.has( back ) ) edges.delete( back ); else edges.set( a * 65536 + b, [ a, b ] );

		}

	}
	const hem = new Map(), down = [], n = from.length;
	const below = ( a ) => hem.has( a ) ? hem.get( a ) : ( down.push( a ), hem.set( a, n + down.length - 1 ), n + down.length - 1 );
	for ( const [ a, b ] of edges.values() ) quads.push( b, a, below( a ), below( b ) );
	const count = n + down.length;
	if ( count > 65535 ) throw new RangeError( `tile ${ level } ${ i } ${ j }: ${ count } vertices` );
	const out = new Uint32Array( count * VERTEX ), step = side / ACROSS, tall = TALL * step;
	let low = Infinity, high = - Infinity;
	for ( const k of from ) { low = Math.min( low, pos[ k * 3 + 1 ] ); high = Math.max( high, pos[ k * 3 + 1 ] ); }
	const base = Math.floor( ( low - 3 * v ) / tall );
	for ( let q = 0; q < count; q ++ ) {

		const hung = q >= n, k = from[ hung ? down[ q - n ] : q ], [ nx, ny, nz ] = [ nor[ k * 3 ], nor[ k * 3 + 1 ], nor[ k * 3 + 2 ] ], o = hung ? HEM * v : 0;
		const x = pos[ k * 3 ] - nx * o, y = pos[ k * 3 + 1 ] - ny * o, z = pos[ k * 3 + 2 ] - nz * o;
		const qx = clamp( Math.round( ( x - x0 ) / step ) + BEFORE, 0, 65535 ), qz = clamp( Math.round( ( z - z0 ) / step ) + BEFORE, 0, 65535 ), qy = clamp( Math.round( y / tall ) - base, 0, 65535 );
		// which way it faces, on the eight sides of an octahedron laid flat
		const l = Math.abs( nx ) + Math.abs( ny ) + Math.abs( nz ), u = nx / l, w = nz / l, over = ny < 0;
		const eu = over ? ( 1 - Math.abs( w ) ) * ( u < 0 ? - 1 : 1 ) : u, ew = over ? ( 1 - Math.abs( u ) ) * ( w < 0 ? - 1 : 1 ) : w;
		out[ q * 3 ] = qx + qy * 65536;
		out[ q * 3 + 1 ] = qz + byte( eu * 0.5 + 0.5 ) * 65536 + byte( ew * 0.5 + 0.5 ) * 16777216;
		out[ q * 3 + 2 ] = tell( pos[ k * 3 ], pos[ k * 3 + 1 ], pos[ k * 3 + 2 ], ny );

	}
	return { level, i, j, at: 0, vertices: count, quads: quads.length / 4, base: base * tall, low: low - HEM * v, high, error: 0, data: out, faces: Uint16Array.from( quads ) };

}

if ( ! isMainThread && workerData?.cook ) {

	const { cook: recipe, chart, parts: of, grown, pieces } = workerData;
	const world = { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts: of }, known = new Map( grown.map( ( p ) => [ p.id, p ] ) ), half = recipe.size / 2, sea = recipe.laws.sea ?? - Infinity;
	const soft = Object.keys( recipe.lays ?? {} );

	/** The ground of an area with its rivers' beds cut in, and what it tells of a place. */
	const groundOf = ( x0, z0, x1, z1 ) => {

		const pad = 2 * cellOf( TOP ), area = { x0: x0 - pad, z0: z0 - pad, x1: x1 + pad, z1: z1 + pad };
		const g = growGround( world, area, partsFor( world, area ).map( ( id ) => known.get( id ) ) ), near = { far: 0, half: 0, level: 0 }, river = riversNear( pieces, area.x0, area.z0, area.x1, area.z1, REACH );
		const bed = ( x, z ) => {

			river( x, z, near );
			return near.far < Infinity ? bedAt( near, 0.35 * near.half * layered( x, z, 14, 3, recipe.seed + 401 ) ) : Infinity;

		};
		return { g, bed, near, river };

	};
	/** How fine the ground is asked for at a place by a tile of a level: where the tiles beside it are of the next level only, `gone[ level ]`, it passes into what those show, so that no wall stands between them. */
	const finenessAt = ( gone, level, x, z ) => {

		const v = cellOf( level );
		let near = 1;
		for ( const [ a, b ] of gone?.[ level ] ?? [] ) { const s = sideOf( level ); near = Math.min( near, Math.hypot( Math.max( a - x, 0, x - a - s ), Math.max( b - z, 0, z - b - s ) ) / ( BLEND * v ) ); }
		return near < 1 ? v + ( finenessAt( gone, level + 1, x, z ) - v ) * ( 1 - near * near * ( 3 - 2 * near ) ) : v;

	};
	const cutAt = ( { g, bed, near, river } ) => ( level, i, j, gone = null ) => {

		const side = sideOf( level ), v = cellOf( level ), x0 = i * side - half, z0 = j * side - half, own = nearby( g, x0 - 2 * v, z0 - 2 * v, x0 + side + 2 * v, z0 + side + 2 * v );
		let lastX = NaN, lastZ = NaN, floor = Infinity, fine = v;
		const solid = ( x, y, z, width ) => {

			if ( x !== lastX || z !== lastZ ) { floor = bed( x, z ); lastX = x; lastZ = z; if ( gone ) fine = finenessAt( gone, level, x, z ); }
			const d = solidAt( own, x, y, z, width / v * fine );
			return floor < Infinity ? Math.max( d, ( y - floor ) * 0.8 ) : d;

		};
		const span = ( x, z, reach, out ) => {

			spanAt( own, x, z, reach, out );
			river( x, z, near );
			if ( near.far < near.half + reach + 4 ) out[ 0 ] = Math.min( out[ 0 ], near.level - 0.24 * near.half - 3 - reach );

		};
		const mesh = meshTile( solid, span, x0, z0, STEPS, v, 1 );
		if ( ! mesh.idx.length ) return null;
		const { chart: c, set } = own;
		const tell = ( x, y, z, up ) => {

			const { rock } = set, bedded = rock.bed( x, y - 0.3, z ), loose = linearAt( c, c.loose, x, z ), layer = Math.floor( bedded / 65536 + 0.5 );
			// how hard its bed is, a lot of its own for each bed, how likely it is loose, and how much water comes by
			const lot = ( Math.imul( bedded, 0x9e3779b1 ) >>> 24 ) / 255;
			const laid = layer > 0 && soft.length ? 1 : 0;
			river( x, z, near );
			const wet = Math.max( near.far < Infinity ? clamp( 1 - ( near.far - near.half ) / ( 2 + 1.5 * near.half ), 0, 1 ) * clamp( 1 - ( y - near.level ) / 1.2, 0, 1 ) : 0, clamp( Math.log2( linearAt( c, c.flow, x, z ) / 2000 ) / 9, 0, 0.7 ) );
			return byte( rock.hardness( bedded ) ) + byte( lot ) * 256 + byte( Math.max( laid, loose / 0.6 ) * clamp( ( up - 0.5 ) / 0.2, 0, 1 ) ) * 65536 + byte( wet ) * 16777216;

		};
		const tile = pack( mesh, level, i, j, half, tell );
		// how far the middle of a quad is from the ground seen twice as closely: nineteen of twenty are nearer
		const off = [], { pos, idx } = mesh, stride = 6 * Math.max( 1, Math.floor( idx.length / 6 / 400 ) );
		for ( let q = 0; q < idx.length; q += stride ) {

			const a = idx[ q ] * 3, b = idx[ q + ( idx[ q + 1 ] === idx[ q + 5 ] ? 1 : 2 ) ] * 3;
			off.push( Math.abs( solid( ( pos[ a ] + pos[ b ] ) / 2, ( pos[ a + 1 ] + pos[ b + 1 ] ) / 2, ( pos[ a + 2 ] + pos[ b + 2 ] ) / 2, v / 2 ) ) );

		}
		tile.error = off.sort( ( p, q ) => p - q )[ Math.floor( 0.95 * off.length ) ];
		return tile;

	};
	parentPort.on( 'message', ( { level, i, j, again } ) => {

		const side = sideOf( level ), x0 = i * side - half, z0 = j * side - half, ground = groundOf( x0, z0, x0 + side, z0 + side ), cut = cutAt( ground ), out = [];
		if ( again ) {

			for ( const t of again ) out.push( { ...cut( t.level, t.i, t.j, t.gone ), error: t.error } );
			parentPort.postMessage( { tiles: out, map: null }, [ ...out.flatMap( ( t ) => [ t.data.buffer, t.faces.buffer ] ) ] );
			return;

		}
		const down = ( l, a, b ) => {

			const tile = cut( l, a, b );
			if ( ! tile ) return;
			out.push( tile );
			if ( level > JOB || l === 0 ) return;
			const depth = sea - tile.high;
			if ( l <= 3 && depth > DEEP[ 3 - l ] ) return;
			if ( l <= 2 && tile.error < FAR[ l ] ) return;
			for ( let q = 0; q < 4; q ++ ) down( l - 1, a * 2 + ( q & 1 ), b * 2 + ( q >> 1 ) );

		};
		down( level, i, j );
		// a tile is no nearer to the finest ground than the finer ones under it
		for ( const t of [ ...out ].reverse() ) for ( const u of out ) if ( u.level === t.level - 1 && u.i >> 1 === t.i && u.j >> 1 === t.j ) t.error = Math.max( t.error, u.error * 1.05 );
		let map = null;
		if ( level === JOB ) {

			// ( the joined ground's own chart is as fine as the maps are )
			const n = MAP / ( recipe.size / side ), cell = side / n, c = ground.g.chart;
			map = { i: i * n, j: j * n, n, height: new Float32Array( n * n ), flow: new Float32Array( n * n ), loose: new Float32Array( n * n ) };
			for ( let q = 0; q < n * n; q ++ ) {

				const x = x0 + ( q % n + 0.5 ) * cell, z = z0 + ( Math.floor( q / n ) + 0.5 ) * cell, y = linearAt( c, c.rock, x, z );
				map.height[ q ] = Math.min( y, ground.bed( x, z ) );
				map.flow[ q ] = Math.max( linearAt( c, c.flow, x, z ), linearAt( chart, chart.flow, x, z ) );
				map.loose[ q ] = Math.max( linearAt( c, c.loose, x, z ), ground.g.set.rock.bed( x, y - 0.3, z ) > 32768 ? 1 : 0 );

			}

		}
		parentPort.postMessage( { tiles: out, map }, [ ...out.flatMap( ( t ) => [ t.data.buffer, t.faces.buffer ] ) ] );

	} );
	parentPort.postMessage( {} );

}

if ( isMainThread ) {

	const [ name, ...rest ] = process.argv.slice( 2 ), given = Object.fromEntries( rest.map( ( a ) => a.replace( /^--/, '' ).split( '=' ) ) );
	if ( ! recipes[ name ] || given.help !== undefined ) {

		console.log( `node tools/world/cook.mjs <recipe> [--seed=n] [--threads=n] [--only=x0,z0,x1,z1]\nrecipes: ${ Object.keys( recipes ).join( ' ' ) }` );
		process.exit( name === '--help' ? 0 : 1 );

	}
	const recipe = { ...recipes[ name ], ...( given.seed ? { seed: Number( given.seed ) } : {} ) }, half = recipe.size / 2, sea = recipe.laws.sea ?? - Infinity, t0 = Date.now(), at = () => `${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s`;
	const threads = Number( given.threads ?? Math.max( 1, availableParallelism() - 2 ) ), out = new URL( `../../artifacts/world/${ name }/`, import.meta.url ).pathname;
	mkdirSync( out, { recursive: true } );
	const { world, parts } = await growArea( recipe, { x0: - half, z0: - half, x1: half, z1: half }, { threads } );
	console.log( at(), `${ parts.length } parts grown` );
	const pieces = piecesOf( streamsIn( world.chart, - half, - half, half, half ), sea ), only = given.only?.split( ',' ).map( Number ) ?? [ - half, - half, half, half ], queue = [];
	for ( const level of [ TOP, JOB ] ) for ( let j = 0, n = recipe.size / sideOf( level ); j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const s = sideOf( level ), x = i * s - half, z = j * s - half;
		if ( level === TOP || ( x < only[ 2 ] && x + s > only[ 0 ] && z < only[ 3 ] && z + s > only[ 1 ] ) ) queue.push( { level, i, j } );

	}
	const shared = { cook: recipe, chart: world.chart, parts: world.parts, grown: share( parts ), pieces: share( pieces ) }, tiles = [], file = createWriteStream( `${ out }tiles.bin` );
	const maps = { height: new Float32Array( MAP * MAP ).fill( - 80 ), flow: new Float32Array( MAP * MAP ), loose: new Float32Array( MAP * MAP ) };
	let where = 0;
	/** Gives the workers all of a list, and what each sends back to `take`. */
	const work = ( list, take ) => Promise.all( Array.from( { length: Math.min( threads, list.length ) }, () => new Promise( ( done, fail ) => {

		const w = new Worker( new URL( import.meta.url ), { workerData: shared } );
		w.on( 'error', fail );
		w.on( 'message', ( got ) => {

			if ( got.tiles ) take( got );
			if ( list.length ) w.postMessage( list.shift() ); else w.terminate().then( done );

		} );

	} ) ) );
	await work( queue, ( { tiles: got, map } ) => {

		for ( const { data, faces, ...t } of got ) {

			t.at = where;
			tiles.push( t );
			for ( const a of [ data, faces ] ) { file.write( Buffer.from( a.buffer, 0, a.byteLength ) ); where += a.byteLength; }

		}
		if ( map ) for ( const key of Object.keys( maps ) ) for ( let j = 0; j < map.n; j ++ ) maps[ key ].set( map[ key ].subarray( j * map.n, ( j + 1 ) * map.n ), ( map.j + j ) * MAP + map.i );

	} );
	await new Promise( ( done ) => file.end( done ) );
	console.log( at(), `${ tiles.length } tiles cut` );
	// what has a coarser one beside it is cut once more, now that it is known where those are
	const there = new Map( tiles.map( ( t ) => [ `${ t.level } ${ t.i } ${ t.j }`, t ] ) ), jobs = new Map();
	const goneBeside = ( level, i, j ) => {

		const n = recipe.size / sideOf( level ), list = [];
		for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) if ( a >= 0 && b >= 0 && a < n && b < n && ! there.has( `${ level } ${ a } ${ b }` ) ) list.push( [ a * sideOf( level ) - half, b * sideOf( level ) - half ] );
		return list;

	};
	for ( const { level, i, j, error } of tiles ) if ( level < JOB && goneBeside( level, i, j ).length ) {

		const gone = [], up = JOB - level, key = `${ i >> up } ${ j >> up }`;
		for ( let l = level; l < JOB; l ++ ) gone[ l ] = goneBeside( l, i >> l - level, j >> l - level );
		if ( ! jobs.has( key ) ) jobs.set( key, { level: JOB, i: i >> up, j: j >> up, again: [] } );
		jobs.get( key ).again.push( { level, i, j, error, gone } );

	}
	const over = openSync( `${ out }tiles.bin`, 'r+' );
	let anew = 0;
	await work( [ ...jobs.values() ], ( { tiles: got } ) => {

		for ( const { data, faces, ...t } of got ) {

			const was = there.get( `${ t.level } ${ t.i } ${ t.j }` ), bytes = data.byteLength + faces.byteLength;
			// ( in the place of the first one where it has room there )
			t.at = bytes <= bytesOf( was ) ? was.at : where;
			if ( t.at === where ) where += bytes;
			writeSync( over, Buffer.from( data.buffer, 0, data.byteLength ), 0, data.byteLength, t.at );
			writeSync( over, Buffer.from( faces.buffer, 0, faces.byteLength ), 0, faces.byteLength, t.at + data.byteLength );
			Object.assign( was, t );
			anew ++;

		}

	} );
	closeSync( over );
	console.log( at(), `${ anew } beside coarser ones cut once more` );
	tiles.sort( ( a, b ) => b.level - a.level || a.j - b.j || a.i - b.i );
	// ( the widest tiles were worked out by themselves )
	for ( const t of tiles ) if ( t.level === TOP ) for ( const u of tiles ) if ( u.level === JOB && u.i >> 1 === t.i && u.j >> 1 === t.j ) t.error = Math.max( t.error, u.error * 1.05 );
	const list = Float64Array.from( tiles.flatMap( writeTile ) );
	writeFileSync( `${ out }tiles.list`, new Uint8Array( list.buffer ) );
	writeFileSync( `${ out }rivers.bin`, new Uint8Array( pieces.buffer ) );
	writeFileSync( `${ out }maps.bin`, Buffer.concat( Object.values( maps ).map( ( m ) => Buffer.from( m.buffer ) ) ) );
	writeFileSync( `${ out }world.json`, JSON.stringify( { name, size: recipe.size, sea: recipe.laws.sea, low: Math.min( ...tiles.filter( ( t ) => t.level === TOP ).map( ( t ) => t.low ) ), high: Math.max( ...tiles.filter( ( t ) => t.level === TOP ).map( ( t ) => t.high ) ), tiles: tiles.length }, null, '\t' ) );
	console.log( at(), `${ tiles.length } tiles, ${ ( where / 1e6 ).toFixed( 0 ) } MB, ${ pieces.length / 8 } pieces of river` );
	for ( let l = TOP; l >= 0; l -- ) { const of = tiles.filter( ( t ) => t.level === l ), e = of.map( ( t ) => t.error ).sort( ( a, b ) => a - b ); console.log( `level ${ l }: ${ of.length } tiles, ${ Math.round( of.reduce( ( s, t ) => s + t.quads, 0 ) / ( of.length || 1 ) ) } quads each, error ${ [ 0.1, 0.5, 0.9 ].map( ( q ) => e[ Math.floor( q * e.length ) ]?.toFixed( 2 ) ).join( ' ' ) }` ); }

}
