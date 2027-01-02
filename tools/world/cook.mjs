#!/usr/bin/env node
// Cooks a world: grows all of a recipe's ground and cuts it into tiles of every fineness, for a page to load as one walks.
//
//   node tools/world/cook.mjs <recipe> [--seed=n] [--threads=n] [--only=x0,z0,x1,z1] [--into=folder]
//     [--least=n] [--fine=x0,z0,x1,z1[,m];...]     tiles no finer than of level n, but in these areas, down to m or 0
//     [--changed]     cooks only what a change of the recipe has made another than it was, into the world that is there and as
//                     fine as that is
//     [--also=x0,z0,x1,z1;...]     with --changed: these areas too, after a change of the code that cuts the ground
//
// Writes artifacts/world/<recipe>/: world.json, tiles.bin with tiles.list ( packages/world/land/format.ts ),
// maps.bin ( what is told of the world from above ), airs.bin ( airs.mjs ), waters.bin ( waters.mjs ) and rivers.bin. Needs no graphics card.
//
// A world wider than eight kilometres has wider tiles too, so that there are never many of the widest. Those of cells as wide as
// the first level's are cut from that alone; the parts of the finer ground are grown as they come up, and kept on the disk.
import '../kit/qos.mjs';
import { closeSync, createWriteStream, existsSync, mkdirSync, openSync, readFileSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { bowlAt } from '../../packages/terrain/kernel/bowls.ts';
import { linearAt } from '../../packages/terrain/kernel/chart.ts';
import { around, growGround, partsFor, settingOf } from '../../packages/terrain/kernel/evaluate.ts';
import { nearby, solidAt, spanAt } from '../../packages/terrain/kernel/ground.ts';
import { airAt } from '../../packages/terrain/kernel/hollow.ts';
import { layerOf } from '../../packages/terrain/kernel/laid.ts';
import { layered } from '../../packages/terrain/kernel/maths.ts';
import { weigh } from '../../packages/terrain/kernel/sketch.ts';
import { makers } from '../../packages/terrain/makers.ts';
import { streamsIn } from '../../packages/terrain/processes/water.ts';
import * as recipes from '../../packages/terrain/recipes/index.ts';
import { airsInto } from './airs.mjs';
import { ACROSS, BEFORE, bytesOf, cellOf, climateOf, HEM, MAP, NUMBERED, readTiles, riseOf, sideOf, STEPS, TALL, TOP, VERTEX, writeTile } from '../../packages/world/land/format.ts';
import { bedAt, lakeAt, lakesOf, RIVER_PIECE as PIECE, piecesOf, riversNear, standing } from '../../packages/world/land/rivers.ts';
import { changedSince, growFirst, partsOf, share } from '../terrain/grow.mjs';
import { bodiesOf, cornersOf, meshTile, withoutCrumbs } from '../terrain/mesh.mjs';
import { watersInto } from './waters.mjs';

/** a stone less wide than this that hangs on nothing is no part of the ground, metres */
const CRUMB = 24;
/** nor is what was left between hall and hall and hangs on nothing, when it is less than this, m³; a stone that floats where nothing was dug stays. It is looked for so far round a tile, metres, and none is wider */
const HANGS = 1e5, ROUND = 512;
/** the side of the area a worker takes at a time, as a tile's level: the wider ones are cut from the first level of the ground alone */
const JOB = TOP;
/** the widest level of a world: a dozen of its tiles go into a side, or as few of the usual widest */
const topOf = ( size ) => { let level = TOP; while ( size / sideOf( level ) > 12 ) level ++; return level; };
/** a tile of level 1 or 2 is cut finer where it lies further than this from the ground under it, metres */
const FAR = [ 0, 0.24, 0.07 ];
/** below the sea by more than this the ground is not cut finer than 8, 4, 2, 1 m, metres: so deep nobody sees what finer ground would add, and none is grown */
const DEEP = [ 78, 60, 25, 9 ];
/** beside a coarser tile a tile's first so many steps are the coarser one's, and over so many more it passes into its own */
const SAME = 2, BLEND = 8;
/** more than a mesh has corners */
const MANY = 2 ** 24;
/** what there is instead of a tile that has more than its quarters can number: the ground stays as coarse there as over it */
const TOO_MANY = 'too many';
/** of so many tiles each thread remembers where rock hangs: those of a whole world are more than it has room for */
const KEPT = 24;
/** how far a river's bed shapes the ground beside it, metres */
const REACH = 30;

const clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) );
const byte = ( v ) => Math.round( 255 * clamp( v, 0, 1 ) );
/** one number for a cell of a tile's grid or of the ground some way round it */
const cellKey = ( a, b, d ) => ( ( a + 512 ) * 2048 + d + 512 ) * 65536 + b + 32768;

/** A tile as it is written: its mesh's corners as `ends` gives them, each with the coarser ground's that it goes over into, only those its quads use, the quads quarter by quarter, and a hem round its edge. */
function pack( { pos, idx, cells }, level, i, j, half, ends ) {

	const side = sideOf( level ), v = cellOf( level ), x0 = i * side - half, z0 = j * side - half;
	const to = new Int32Array( pos.length / 3 ).fill( - 1 ), from = [], quarters = [ [], [], [], [] ], edges = new Map();
	const use = ( k ) => to[ k ] < 0 ? ( from.push( k ), to[ k ] = from.length - 1 ) : to[ k ];
	for ( let q = 0; q < idx.length; q += 6 ) {

		// ( a, b, c, a, c, e ) or ( a, c, b, a, e, c )
		const turned = idx[ q + 1 ] === idx[ q + 5 ], ring = turned ? [ idx[ q ], idx[ q + 4 ], idx[ q + 1 ], idx[ q + 2 ] ] : [ idx[ q ], idx[ q + 1 ], idx[ q + 2 ], idx[ q + 5 ] ], c = ring.map( use );
		// ( it lies round a corner of the grid: that of the last of its cells )
		const at = ( k ) => Math.max( ...ring.map( ( r ) => cells[ r * 3 + k ] ) ) >= STEPS / 2 ? 1 : 0;
		quarters[ at( 0 ) + 2 * at( 2 ) ].push( ...c );
		for ( let e = 0; e < 4; e ++ ) {

			const a = c[ e ], b = c[ ( e + 1 ) % 4 ], back = b * MANY + a;
			if ( edges.has( back ) ) edges.delete( back ); else edges.set( a * MANY + b, [ a, b, at( 0 ) + 2 * at( 2 ) ] );

		}

	}
	const hem = new Map(), down = [], n = from.length;
	const below = ( a ) => hem.has( a ) ? hem.get( a ) : ( down.push( a ), hem.set( a, n + down.length - 1 ), n + down.length - 1 );
	for ( const [ a, b, quarter ] of edges.values() ) quarters[ quarter ].push( b, a, below( a ), below( b ) );
	// ( what a cliff has too many of is numbered anew in each quarter: the corners between two are there twice )
	let all = Array.from( { length: n + down.length }, ( _, k ) => k ), firsts = [ 0, 0, 0, 0 ];
	if ( all.length > NUMBERED ) {

		const each = quarters.map( ( q ) => [ ...new Set( q ) ] );
		if ( each.some( ( q ) => q.length > NUMBERED ) ) return TOO_MANY;
		let first = 0;
		firsts = each.map( ( q ) => { const f = first; first += q.length; return f; } );
		each.forEach( ( q, k ) => { const own = new Map( q.map( ( a, at ) => [ a, at ] ) ); quarters[ k ] = quarters[ k ].map( ( a ) => own.get( a ) ); } );
		all = each.flat();

	}
	const count = all.length, quads = quarters.flat(), gone = from.map( ends );
	const out = new Uint32Array( count * VERTEX ), step = side / ACROSS;
	let low = Infinity, high = - Infinity;
	for ( const both of gone ) for ( const { at } of both ) { low = Math.min( low, at[ 1 ] ); high = Math.max( high, at[ 1 ] ); }
	const foot = low - HEM * v, tall = riseOf( { level, low: foot, high } );
	const base = Math.floor( ( low - 3 * v ) / tall );
	for ( let q = 0; q < count; q ++ ) gone[ all[ q ] < n ? all[ q ] : down[ all[ q ] - n ] ].forEach( ( { at, faces: [ nx, ny, nz ], what }, k ) => {

		const o = all[ q ] < n ? 0 : HEM * v;
		const x = at[ 0 ] - nx * o, y = at[ 1 ] - ny * o, z = at[ 2 ] - nz * o;
		const qx = clamp( Math.round( ( x - x0 ) / step ) + BEFORE, 0, 65535 ), qz = clamp( Math.round( ( z - z0 ) / step ) + BEFORE, 0, 65535 ), qy = clamp( Math.round( y / tall ) - base, 0, 65535 );
		// which way it faces, on the eight sides of an octahedron laid flat
		const l = Math.abs( nx ) + Math.abs( ny ) + Math.abs( nz ), u = nx / l, w = nz / l, over = ny < 0;
		const eu = over ? ( 1 - Math.abs( w ) ) * ( u < 0 ? - 1 : 1 ) : u, ew = over ? ( 1 - Math.abs( u ) ) * ( w < 0 ? - 1 : 1 ) : w;
		out[ q * VERTEX + k * 3 ] = qx + qy * 65536;
		out[ q * VERTEX + k * 3 + 1 ] = qz + byte( eu * 0.5 + 0.5 ) * 65536 + byte( ew * 0.5 + 0.5 ) * 16777216;
		out[ q * VERTEX + k * 3 + 2 ] = what;

	} );
	return { level, i, j, at: 0, vertices: count, quads: quads.length / 4, base: base * tall, low: foot, high, error: 0, quarters: quarters.map( ( q ) => q.length / 4 ), firsts, data: out, faces: Uint16Array.from( quads ) };

}

if ( ! isMainThread && workerData?.cook ) {

	const { cook: recipe, chart, parts, of, lands, keys, pieces, least, fine } = workerData;
	const world = { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts, of, lands, keys }, partOf = partsOf( world ), half = recipe.size / 2, sea = recipe.laws.sea ?? - Infinity, TOPMOST = topOf( recipe.size );
	const soft = Object.keys( recipe.lays ?? {} );

	/** Whether an area lies all so deep in the sea that the first level's ground will do. */
	const drowned = ( area ) => {

		const { x0, z0, x1, z1 } = around( world, area ), { rock, cell, i0, j0, w, h } = chart;
		for ( let j = Math.max( 0, Math.floor( z0 / cell ) - j0 ); j <= Math.min( h - 1, Math.floor( z1 / cell ) - j0 ); j ++ ) for ( let i = Math.max( 0, Math.floor( x0 / cell ) - i0 ); i <= Math.min( w - 1, Math.floor( x1 / cell ) - i0 ); i ++ ) if ( rock[ j * w + i ] > sea - DEEP[ 0 ] ) return false;
		return true;

	};

	/** Whether an area is cut finer than the first level's ground is anywhere: of a world cooked coarse that alone is grown, and it does for tiles of half its cells, too. */
	const finer = ( { x0, z0, x1, z1 } ) => least < JOB - 1 || fine.some( ( [ a, b, c, d ] ) => x0 < c && x1 > a && z0 < d && z1 > b );
	/** The ground of a tile's area with its rivers' beds cut in, and what it tells of a place. */
	const groundOf = ( level, x0, z0, x1, z1, coarse = false ) => {

		const pad = 2 * cellOf( level ), area = { x0: x0 - pad, z0: z0 - pad, x1: x1 + pad, z1: z1 + pad };
		const g = growGround( world, area, coarse || level > JOB || ! finer( area ) || drowned( area ) ? [] : partsFor( world, area ).map( partOf ) ), near = { far: 0, half: 0, level: 0 }, river = riversNear( pieces, area.x0, area.z0, area.x1, area.z1, REACH );
		const bed = ( x, z ) => {

			river( x, z, near );
			return near.far < Infinity ? bedAt( near, 0.35 * near.half * layered( x, z, 14, 3, recipe.seed + 401 ) ) : Infinity;

		};
		return { g, bed, near, river };

	};
	/** The rock of a stretch of such a ground as a mesh is made from it: how far a place is from its surface, and between which heights that lies. */
	const rockOf = ( { g, bed, near, river }, x0, z0, x1, z1 ) => {

		const own = nearby( g, x0, z0, x1, z1 );
		let lastX = NaN, lastZ = NaN, floor = Infinity;
		const solid = ( x, y, z, width ) => {

			if ( x !== lastX || z !== lastZ ) { floor = bed( x, z ); lastX = x; lastZ = z; }
			const d = solidAt( own, x, y, z, width );
			return floor < Infinity ? Math.max( d, ( y - floor ) * 0.8 ) : d;

		};
		const span = ( x, z, reach, out ) => {

			spanAt( own, x, z, reach, out );
			river( x, z, near );
			if ( near.far < near.half + reach + 4 ) out[ 0 ] = Math.min( out[ 0 ], near.level - 0.24 * near.half - 3 - reach );

		};
		return { own, solid, span };

	};
	const hanging = new Map();
	/** The cells of a tile's grid, and of the ground round it, where rock hangs on nothing. A finer tile than a job's own asks the job's, so that they all leave out the same. */
	const hangingIn = ( level, i, j ) => {

		const key = ( level * 65536 + i ) * 65536 + j;
		const keep = ( cells ) => { hanging.delete( key ); hanging.set( key, cells ); if ( hanging.size > KEPT ) hanging.delete( hanging.keys().next().value ); return cells; };
		if ( hanging.has( key ) ) return keep( hanging.get( key ) );
		const side = sideOf( level ), v = cellOf( level ), steps = Math.ceil( ROUND / v ), x0 = i * side - half - steps * v, z0 = j * side - half - steps * v, across = side + 2 * steps * v, cells = new Set();
		const { own, solid, span } = rockOf( groundOf( level, x0, z0, x0 + across, z0 + across, true ), x0 - 2 * v, z0 - 2 * v, x0 + across + 2 * v, z0 + across + 2 * v );
		if ( ! own.hollows.length ) return keep( cells );
		const mesh = meshTile( solid, span, x0, z0, STEPS + 2 * steps, v, cellOf( 0 ) ), { root, bodies } = bodiesOf( mesh ), dug = ( k ) => { const [ x, y, z ] = mesh.pos.subarray( k * 3, k * 3 + 3 ), near = own.hollowsBy( x, y, z ); return near.length > 0 && airAt( near, x, y, z ) < 2 * v; };
		for ( const [ r, { low, high, whole, volume } ] of bodies ) {

			if ( ! whole || volume <= 0 || volume > HANGS || high[ 0 ] - low[ 0 ] > ROUND || high[ 2 ] - low[ 2 ] > ROUND ) continue;
			const corners = cornersOf( mesh, root, r );
			// ( with the cells round them: nearer its surface lies a little elsewhere )
			if ( corners.some( dug ) ) for ( const k of corners ) for ( let d = 0; d < 27; d ++ ) cells.add( cellKey( mesh.cells[ k * 3 ] - steps + d % 3 - 1, mesh.cells[ k * 3 + 1 ] + Math.floor( d / 3 ) % 3 - 1, mesh.cells[ k * 3 + 2 ] - steps + Math.floor( d / 9 ) - 1 ) );

		}
		return keep( cells );

	};
	/** The meshes of the tiles of an area, each cut when it is first asked for, and what is told of their corners. */
	const meshesOf = ( ground ) => {

		const { near, river } = ground, all = new Map();
		return ( level, i, j ) => {

			const key = ( level * 65536 + i ) * 65536 + j;
			if ( all.has( key ) ) return all.get( key );
			const side = sideOf( level ), v = cellOf( level ), x0 = i * side - half, z0 = j * side - half, { own, solid, span } = rockOf( ground, x0 - 2 * v, z0 - 2 * v, x0 + side + 2 * v, z0 + side + 2 * v );
			const up = Math.max( 0, JOB - level ), raw = meshTile( solid, span, x0, z0, STEPS, v, cellOf( 0 ) ), cellIn = ( c, a ) => Math.floor( ( ( a & ( 1 << up ) - 1 ) * STEPS + c ) / 2 ** up );
			const hangs = ( { low, high, whole, volume }, corners ) => {

				if ( high[ 0 ] - low[ 0 ] > ROUND || high[ 2 ] - low[ 2 ] > ROUND || whole && ( volume <= 0 || volume > 2 * HANGS ) ) return false;
				const there = hangingIn( level + up, i >> up, j >> up );
				return there.size > 0 && corners().every( ( k ) => there.has( cellKey( cellIn( raw.cells[ k * 3 ], i ), Math.floor( raw.cells[ k * 3 + 1 ] / 2 ** up ), cellIn( raw.cells[ k * 3 + 2 ], j ) ) ) );

			};
			const { mesh, gone } = withoutCrumbs( raw, Math.max( CRUMB, 3 * v ), hangs ), { chart: c, set } = own, { pos, nor, cells } = mesh, place = new Map(), told = new Map();
			for ( let k = 0; k < cells.length; k += 3 ) if ( ! gone[ k / 3 ] ) place.set( ( cells[ k ] + 2 + ( cells[ k + 2 ] + 2 ) * 256 ) * 65536 + cells[ k + 1 ] + 32768, k / 3 );
			/** what the ground is at a corner: how hard its bed is, a lot of its own for each bed, how likely it is loose, and how much water comes by */
			const tell = ( k ) => {

				if ( told.has( k ) ) return told.get( k );
				const x = pos[ k * 3 ], y = pos[ k * 3 + 1 ], z = pos[ k * 3 + 2 ], up = nor[ k * 3 + 1 ], { rock } = set, bedded = rock.bed( x, y - 0.3, z ), loose = linearAt( c, c.loose, x, z ), layer = layerOf( bedded );
				const lot = ( Math.imul( bedded, 0x9e3779b1 ) >>> 24 ) / 255;
				const laid = layer > 0 && soft.length ? 1 : 0;
				river( x, z, near );
				// ( nothing grows under water: a bowl has stones for its floor, as a river has, and so has a lake )
				const stands = bowlAt( chart.bowls, x, z ), lake = lakeAt( chart, x, z, sea ), under = ( past, over, level ) => clamp( 1 - past / over, 0, 1 ) * clamp( 1 - ( y - level ) / 1.2, 0, 1 );
				const wet = Math.max( near.far < Infinity ? under( near.far - near.half, 2 + 1.5 * near.half, near.level ) : 0, stands ? under( stands.past, 2, stands.bowl.level ) : 0, lake > - Infinity ? under( 0, 2, lake ) : 0, clamp( Math.log2( linearAt( c, c.flow, x, z ) / 2000 ) / 9, 0, 0.7 ) );
				const what = byte( rock.hardness( bedded ) ) + byte( lot ) * 256 + byte( Math.max( laid, loose / 0.6 ) * clamp( ( up - 0.5 ) / 0.2, 0, 1 ) ) * 65536 + byte( wet ) * 16777216;
				told.set( k, what );
				return what;

			};
			/** the corner in a cell of this tile's grid, or where there is none the nearest: over or under it before any other. - 1: none */
			const find = ( ci, cy, cj, x, y, z ) => {

				const one = ( a, b, d ) => a < - 1 || d < - 1 || a > STEPS + 1 || d > STEPS + 1 ? undefined : place.get( ( a + 2 + ( d + 2 ) * 256 ) * 65536 + b + 32768 );
				for ( const up of [ 0, 1, - 1, 2, - 2 ] ) { const k = one( ci, cy + up, cj ); if ( k !== undefined ) return k; }
				let best = - 1, least = Infinity;
				for ( let d = - 2; d <= 2; d ++ ) for ( let a = - 2; a <= 2; a ++ ) for ( let b = - 3; b <= 3; b ++ ) {

					const k = one( ci + a, cy + b, cj + d );
					if ( k === undefined ) continue;
					const far = ( pos[ k * 3 ] - x ) ** 2 + ( pos[ k * 3 + 1 ] - y ) ** 2 + ( pos[ k * 3 + 2 ] - z ) ** 2;
					if ( far < least ) { least = far; best = k; }

				}
				return best;

			};
			const made = { ...mesh, solid, tell, find, ends: [] };
			all.set( key, made );
			return made;

		};

	};
	const mixed = ( a, b, t ) => {

		const n = a.faces.map( ( v, k ) => v + ( b.faces[ k ] - v ) * t ), l = Math.hypot( ...n ) || 1;
		let what = 0;
		for ( let k = 0; k < 4; k ++ ) { const p = a.what / 256 ** k & 255, q = b.what / 256 ** k & 255; what += Math.round( p + ( q - p ) * t ) * 256 ** k; }
		return { at: a.at.map( ( v, k ) => v + ( b.at[ k ] - v ) * t ), faces: n.map( ( v ) => v / l ), what };

	};
	// ( a place is told in whole steps of its tile. Those of a coarser tile are twice as long: what is one of its places stays one )
	const told = ( level, at ) => { const step = sideOf( level ) / ACROSS; return at.map( ( v, k ) => { const s = k === 1 ? step * TALL : step; return Math.round( v / s ) * s; } ); };
	/** A corner of a tile's mesh as it is drawn, and the coarser ground's that it goes over into. Beside a tile of the next level only, `gone[ level ]`, it is that ground's itself. */
	const endsOf = ( meshAt, gone, level, i, j, k ) => {

		const mesh = meshAt( level, i, j );
		if ( mesh.ends[ k ] ) return mesh.ends[ k ];
		const { pos, nor, cells } = mesh, v = cellOf( level ), own = { at: told( level, [ pos[ k * 3 ], pos[ k * 3 + 1 ], pos[ k * 3 + 2 ] ] ), faces: [ nor[ k * 3 ], nor[ k * 3 + 1 ], nor[ k * 3 + 2 ] ], what: mesh.tell( k ) };
		if ( level === TOPMOST ) return mesh.ends[ k ] = [ own, own ];
		const I = i >> 1, J = j >> 1, above = meshAt( level + 1, I, J ), find = above.find( ( ( i & 1 ) * STEPS + cells[ k * 3 ] ) >> 1, cells[ k * 3 + 1 ] >> 1, ( ( j & 1 ) * STEPS + cells[ k * 3 + 2 ] ) >> 1, ...own.at );
		// ( a thing so small that nothing of it is left in the coarser ground shrinks to its own middle )
		const to = find < 0 ? own : endsOf( meshAt, gone, level + 1, I, J, find )[ 0 ];
		let near = Infinity;
		for ( const [ a, b ] of gone?.[ level ] ?? [] ) { const s = sideOf( level ), [ x, , z ] = own.at; near = Math.min( near, Math.hypot( Math.max( a - x, 0, x - a - s ), Math.max( b - z, 0, z - b - s ) ) / v ); }
		const t = clamp( ( SAME + BLEND - near ) / BLEND, 0, 1 );
		const mid = t === 0 ? own : t === 1 ? to : mixed( own, to, t * t * ( 3 - 2 * t ) ), ends = [ mid === own || mid === to ? mid : { ...mid, at: told( level, mid.at ) }, to ];
		// ( nothing goes over into the finest, so those are asked for once )
		if ( level > 0 ) mesh.ends[ k ] = ends;
		return ends;

	};
	const cutAt = ( meshAt ) => ( level, i, j, gone = null ) => {

		const mesh = meshAt( level, i, j ), { pos, idx, solid } = mesh, v = cellOf( level );
		if ( ! idx.length ) return null;
		const tile = pack( mesh, level, i, j, half, ( k ) => endsOf( meshAt, gone, level, i, j, k ) );
		if ( tile === TOO_MANY ) return tile;
		// how far the middle of a quad is from the ground seen twice as closely: nineteen of twenty are nearer
		const off = [], stride = 6 * Math.max( 1, Math.floor( idx.length / 6 / 400 ) );
		for ( let q = 0; q < idx.length; q += stride ) {

			const a = idx[ q ] * 3, b = idx[ q + ( idx[ q + 1 ] === idx[ q + 5 ] ? 1 : 2 ) ] * 3;
			off.push( Math.abs( solid( ( pos[ a ] + pos[ b ] ) / 2, ( pos[ a + 1 ] + pos[ b + 1 ] ) / 2, ( pos[ a + 2 ] + pos[ b + 2 ] ) / 2, v / 2 ) ) );

		}
		tile.error = off.sort( ( p, q ) => p - q )[ Math.floor( 0.95 * off.length ) ];
		return tile;

	};
	/** The meshes in and over a tile's area. Those over it are on ground of their own, which is kept while the next jobs lie on it too. */
	let wide = null;
	const meshesIn = ( level, i, j ) => {

		const side = sideOf( level ), x0 = i * side - half, z0 = j * side - half, ground = groundOf( level, x0, z0, x0 + side, z0 + side ), own = meshesOf( ground );
		if ( level === TOPMOST ) return { ground, meshAt: own };
		const up = TOPMOST - level, key = `${ i >> up } ${ j >> up }`;
		if ( wide?.key !== key ) wide = { key, meshAt: meshesIn( TOPMOST, i >> up, j >> up ).meshAt };
		const { meshAt } = wide;
		return { ground, meshAt: ( l, a, b ) => l > level ? meshAt( l, a, b ) : own( l, a, b ) };

	};
	parentPort.on( 'message', ( { level, i, j, again, alone } ) => {

		const side = sideOf( level ), x0 = i * side - half, z0 = j * side - half, { ground, meshAt } = meshesIn( level, i, j ), cut = cutAt( meshAt ), out = [];
		if ( again ) {

			for ( const t of again ) out.push( { ...cut( t.level, t.i, t.j, t.gone ), error: t.error } );
			parentPort.postMessage( { tiles: out, map: null }, [ ...out.flatMap( ( t ) => [ t.data.buffer, t.faces.buffer ] ) ] );
			return;

		}
		const down = ( l, a, b, tile = cut( l, a, b ) ) => {

			if ( ! tile ) return;
			if ( tile === TOO_MANY ) throw new RangeError( `tile ${ l } ${ a } ${ b } has too many corners` );
			out.push( tile );
			if ( alone || l === ( level > JOB ? JOB + 1 : 0 ) ) return;
			if ( l <= least ) { const s = sideOf( l ), x = a * s - half, z = b * s - half; if ( ! fine.some( ( [ x0, z0, x1, z1, to = 0 ] ) => l > to && x < x1 && x + s > x0 && z < z1 && z + s > z0 ) ) return; }
			const depth = sea - tile.high;
			if ( l <= 4 && depth > DEEP[ 4 - l ] ) return;
			if ( l <= 2 && tile.error < FAR[ l ] ) return;
			const four = [ 0, 1, 2, 3 ].map( ( q ) => [ l - 1, a * 2 + ( q & 1 ), b * 2 + ( q >> 1 ) ] ).map( ( t ) => [ ...t, cut( ...t ) ] );
			if ( ! four.some( ( t ) => t[ 3 ] === TOO_MANY ) ) for ( const t of four ) down( ...t );

		};
		down( level, i, j );
		// a tile is no nearer to the finest ground than the finer ones under it
		for ( const t of [ ...out ].reverse() ) for ( const u of out ) if ( u.level === t.level - 1 && u.i >> 1 === t.i && u.j >> 1 === t.j ) t.error = Math.max( t.error, u.error * 1.05 );
		let map = null;
		if ( level === JOB ) {

			// ( all its places whose middle lies in the area )
			const cell = recipe.size / MAP, from = ( at ) => Math.ceil( at * side / cell - 0.5 ), i0 = from( i ), j0 = from( j ), w = from( i + 1 ) - i0, h = from( j + 1 ) - j0, n = w * h, c = ground.g.chart;
			map = { i: i0, j: j0, w, h, height: new Float32Array( n ), flow: new Float32Array( n ), loose: new Float32Array( n ) };
			for ( let q = 0; q < n; q ++ ) {

				const x = ( i0 + q % w + 0.5 ) * cell - half, z = ( j0 + Math.floor( q / w ) + 0.5 ) * cell - half, y = linearAt( c, c.rock, x, z );
				map.height[ q ] = Math.min( y, ground.bed( x, z ) );
				map.flow[ q ] = Math.max( linearAt( c, c.flow, x, z ), linearAt( chart, chart.flow, x, z ) );
				map.loose[ q ] = Math.max( linearAt( c, c.loose, x, z ), layerOf( ground.g.set.rock.bed( x, y - 0.3, z ) ) > 0 ? 1 : 0 );

			}

		}
		parentPort.postMessage( { tiles: out, map }, [ ...out.flatMap( ( t ) => [ t.data.buffer, t.faces.buffer ] ) ] );

	} );
	parentPort.postMessage( {} );

}

if ( isMainThread ) {

	const [ name, ...rest ] = process.argv.slice( 2 ), given = Object.fromEntries( rest.map( ( a ) => { const [ key, value = '' ] = a.replace( /^--/, '' ).split( '=' ); return [ key, value ]; } ) );
	if ( ! recipes[ name ] || given.help !== undefined ) {

		console.log( `node tools/world/cook.mjs <recipe> [--seed=n] [--threads=n] [--only=x0,z0,x1,z1] [--into=folder] [--least=n] [--fine=x0,z0,x1,z1[,m];...] [--changed [--also=x0,z0,x1,z1;...]]\nrecipes: ${ Object.keys( recipes ).join( ' ' ) }` );
		process.exit( name === '--help' ? 0 : 1 );

	}
	const recipe = { ...recipes[ name ], ...( given.seed ? { seed: Number( given.seed ) } : {} ) }, half = recipe.size / 2, sea = recipe.laws.sea ?? - Infinity, t0 = Date.now(), at = () => `${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s`;
	const threads = Number( given.threads ?? Math.max( 1, availableParallelism() - 2 ) ), out = new URL( `../../artifacts/world/${ given.into ?? name }/`, import.meta.url ).pathname;
	mkdirSync( out, { recursive: true } );
	const world = await growFirst( recipe, { threads, told: ( land ) => console.log( at(), land, 'grown' ) } ), TOPMOST = topOf( recipe.size );
	console.log( at(), 'the first level grown' );
	const lakes = lakesOf( world.chart, recipe.laws.sea ?? - Infinity );
	const { bowls } = world.chart, streams = piecesOf( streamsIn( world.chart, - half, - half, half, half ), sea ), bowlOf = ( x, z, past ) => { const at = bowlAt( bowls, x, z ); return at && at.past < past ? at.bowl : null; };
	// ( a stream that comes to where water stands in bowls ends there: from then on that is its bed )
	const pieces = streams.filter( ( _, k ) => { const o = k - k % PIECE; return ! bowlOf( ( streams[ o ] + streams[ o + 4 ] ) / 2, ( streams[ o + 2 ] + streams[ o + 6 ] ) / 2, 6 ); } ), only = given.only?.split( ',' ).map( Number ) ?? [ - half, - half, half, half ], queue = [];
	// What the folder was cooked from is told beside the tiles. With that, only the squares that a change has reached are cooked again: a tile sees two cells of the next wider one round it, and as far as `ROUND` what hangs there.
	const was = given.changed !== undefined && existsSync( `${ out }from.json` ) ? JSON.parse( readFileSync( `${ out }from.json`, 'utf8' ) ) : null, least = given.least ?? was?.least, fine = given.fine ?? was?.fine;
	const from = { keys: world.keys ?? null, laws: recipe.laws, later: recipe.levels.slice( 1 ), least, fine }, sameAs = ( key ) => JSON.stringify( was?.[ key ] ) === JSON.stringify( JSON.parse( JSON.stringify( from[ key ] ?? null ) ) ?? undefined );
	const changed = was?.keys && world.keys && [ 'later', 'least', 'fine' ].every( sameAs ) ? changedSince( world, was.keys ) : null;
	if ( given.changed !== undefined && ! changed ) console.log( at(), 'what has changed cannot be told: all of it is cooked' );
	if ( changed ) for ( const box of given.also?.split( ';' ) ?? [] ) {

		const { cell, w, h } = world.chart, [ a0, b0, a1, b1 ] = box.split( ',' ).map( ( v ) => ( Number( v ) + half ) / cell );
		for ( let b = Math.max( 0, Math.floor( b0 ) ); b < Math.min( h, b1 ); b ++ ) changed.fill( 1, b * w + Math.max( 0, Math.floor( a0 ) ), b * w + Math.min( w, Math.ceil( a1 ) ) );

	}
	const touched = ( level, i, j ) => {

		if ( ! changed ) return true;
		const { cell, w } = world.chart, s = sideOf( level ), pad = Math.max( ROUND, 4 * cellOf( level ) ), low = ( v ) => Math.max( 0, Math.floor( ( v * s - pad ) / cell ) ), high = ( v ) => Math.min( w, Math.ceil( ( v * s + s + pad ) / cell ) );
		for ( let b = low( j ); b < high( j ); b ++ ) for ( let a = low( i ); a < high( i ); a ++ ) if ( changed[ b * w + a ] ) return true;
		return false;

	};
	// ( those under one of the widest tiles follow each other: they share the ground of that )
	for ( let n = recipe.size / sideOf( TOPMOST ), o = 0; o < n * n; o ++ ) {

		const i = o % n, j = Math.floor( o / n ), up = TOPMOST - JOB, many = 2 ** up, of = [];
		if ( ! touched( TOPMOST, i, j ) ) continue;
		if ( up ) of.push( { level: TOPMOST, i, j } );
		for ( let q = 0; q < many * many; q ++ ) {

			const a = i * many + q % many, b = j * many + Math.floor( q / many ), s = sideOf( JOB ), x = a * s - half, z = b * s - half;
			// ( of the widest there has to be one everywhere )
			if ( x < only[ 2 ] && x + s > only[ 0 ] && z < only[ 3 ] && z + s > only[ 1 ] ) { if ( touched( JOB, a, b ) ) of.push( { level: JOB, i: a, j: b } ); } else if ( ! up ) of.push( { level: JOB, i, j, alone: true } );

		}
		queue.push( of );

	}
	const shared = { cook: recipe, chart: world.chart, parts: world.parts, of: world.of, lands: world.lands, keys: world.keys, pieces: share( pieces ), least: Number( least ?? 0 ), fine: fine?.split( ';' ).map( ( a ) => a.split( ',' ).map( Number ) ) ?? [] }, tiles = [], file = createWriteStream( `${ out }tiles.bin`, changed ? { flags: 'a' } : {} );
	const maps = { height: new Float32Array( MAP * MAP ).fill( - 80 ), flow: new Float32Array( MAP * MAP ), loose: new Float32Array( MAP * MAP ) };
	let where = 0;
	const old = new Map();
	if ( changed ) {

		// ( what stays, stays where it lies; the new goes behind it )
		const anew = new Set( queue.flat().map( ( { level, i, j } ) => `${ level } ${ i } ${ j }` ) ), bytes = readFileSync( `${ out }maps.bin` );
		for ( const t of readTiles( new Float64Array( new Uint8Array( readFileSync( `${ out }tiles.list` ) ).buffer ) ) ) {

			old.set( `${ t.level } ${ t.i } ${ t.j }`, t );
			const key = t.level > JOB ? `${ TOPMOST } ${ t.i >> TOPMOST - t.level } ${ t.j >> TOPMOST - t.level }` : `${ JOB } ${ t.i >> JOB - t.level } ${ t.j >> JOB - t.level }`;
			if ( ! anew.has( key ) ) tiles.push( t );

		}
		Object.values( maps ).forEach( ( m, k ) => new Uint8Array( m.buffer ).set( bytes.subarray( k * m.byteLength, ( k + 1 ) * m.byteLength ) ) );
		where = statSync( `${ out }tiles.bin` ).size;
		console.log( at(), `${ queue.flat().filter( ( q ) => q.level === JOB ).length } squares of ${ sideOf( JOB ) } m have changed: ${ old.size - tiles.length } of ${ old.size } tiles are cut anew` );

	}
	const stay = tiles.length;
	/** Gives the workers all of a list, each a run of jobs at a time, and what each sends back to `take`. Once the list is empty one that is done takes half of what the one with the most left has before it. */
	const work = ( list, take, runs = new Set() ) => Promise.all( Array.from( { length: Math.min( threads, list.reduce( ( n, run ) => n + run.length, 0 ) ) }, () => new Promise( ( done, fail ) => {

		const w = new Worker( new URL( import.meta.url ), { workerData: shared } );
		let own = [];
		w.on( 'error', fail );
		w.on( 'message', ( got ) => {

			if ( got.tiles ) take( got );
			runs.delete( own );
			while ( ! own.length && list.length ) own = list.shift();
			if ( ! own.length ) { const most = [ ...runs ].reduce( ( a, b ) => b.length > a.length ? b : a, [] ); own = most.splice( most.length >> 1 ); }
			runs.add( own );
			if ( own.length ) w.postMessage( own.shift() ); else w.terminate().then( done );

		} );

	} ) ) );
	await work( queue, ( { tiles: got, map } ) => {

		for ( const { data, faces, ...t } of got ) {

			t.at = where;
			tiles.push( t );
			for ( const a of [ data, faces ] ) { file.write( Buffer.from( a.buffer, 0, a.byteLength ) ); where += a.byteLength; }

		}
		if ( map ) for ( const key of Object.keys( maps ) ) for ( let j = 0; j < map.h; j ++ ) maps[ key ].set( map[ key ].subarray( j * map.w, ( j + 1 ) * map.w ), ( map.j + j ) * MAP + map.i );

	} );
	await new Promise( ( done ) => file.end( done ) );
	console.log( at(), `${ tiles.length - stay } tiles cut` );
	// what has a coarser one beside it is cut once more, now that it is known where those are
	const there = new Map( tiles.map( ( t ) => [ `${ t.level } ${ t.i } ${ t.j }`, t ] ) ), jobs = new Map();
	const goneBeside = ( level, i, j, there ) => {

		const n = recipe.size / sideOf( level ), list = [];
		for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) if ( a >= 0 && b >= 0 && a < n && b < n && ! there.has( `${ level } ${ a } ${ b }` ) ) list.push( [ a * sideOf( level ) - half, b * sideOf( level ) - half ] );
		return list;

	};
	for ( const [ k, { level, i, j, error } ] of tiles.entries() ) {

		// ( also where only the coarser ground that it goes over into has a coarser one beside it )
		if ( level >= JOB ) continue;
		const gone = [], up = JOB - level, key = `${ i >> up } ${ j >> up }`;
		for ( let l = level; l < JOB; l ++ ) gone[ l ] = goneBeside( l, i >> l - level, j >> l - level, there );
		// ( one that was there before is cut again only where another has come or gone beside it )
		if ( k < stay && gone.every( ( g, l ) => g.length === goneBeside( l, i >> l - level, j >> l - level, old ).length ) ) continue;
		if ( ! gone.some( ( g ) => g.length ) && k >= stay ) continue;
		if ( ! jobs.has( key ) ) jobs.set( key, { level: JOB, i: i >> up, j: j >> up, again: [] } );
		jobs.get( key ).again.push( { level, i, j, error, gone } );

	}
	const over = openSync( `${ out }tiles.bin`, 'r+' );
	let anew = 0;
	const again = new Map();
	for ( const job of jobs.values() ) { const up = TOPMOST - JOB, key = `${ job.i >> up } ${ job.j >> up }`; again.set( key, [ ...again.get( key ) ?? [], job ] ); }
	await work( [ ...again.values() ], ( { tiles: got } ) => {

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
	// ( the wider tiles were worked out by themselves )
	for ( let level = JOB; level < TOPMOST; level ++ ) for ( const u of tiles ) if ( u.level === level ) { const t = there.get( `${ level + 1 } ${ u.i >> 1 } ${ u.j >> 1 }` ); if ( t ) t.error = Math.max( t.error, u.error * 1.05 ); }
	const list = Float64Array.from( tiles.flatMap( writeTile ) );
	writeFileSync( `${ out }tiles.list`, new Uint8Array( list.buffer ) );
	writeFileSync( `${ out }rivers.bin`, Buffer.concat( [ pieces, standing( bowls, ( x, z ) => bowlOf( x, z, 2 )?.level ?? null ), lakes ].map( ( p ) => Buffer.from( p.buffer ) ) ) );
	const { dry, cold, burnt, snow } = recipe.laws, climate = Boolean( dry || cold || burnt );
	if ( climate && changed && sameAs( 'laws' ) ) maps.climate = new Float32Array( new Uint8Array( readFileSync( `${ out }maps.bin` ).subarray( 3 * MAP * MAP * 4 ) ).buffer ); else if ( climate ) maps.climate = Float32Array.from( { length: MAP * MAP }, ( _, q ) => { const x = ( q % MAP + 0.5 ) / MAP * recipe.size - half, z = ( Math.floor( q / MAP ) + 0.5 ) / MAP * recipe.size - half; return climateOf( ...[ dry, cold, burnt ].map( ( s ) => s ? weigh( s, x, z, recipe.seed ) : 0 ) ); } );
	writeFileSync( `${ out }maps.bin`, Buffer.concat( Object.values( maps ).map( ( m ) => Buffer.from( m.buffer ) ) ) );
	writeFileSync( `${ out }from.json`, JSON.stringify( from ) );
	// ( what the other tools have told there of a world stays: they are asked anew, or what they made will do )
	const told = changed ? JSON.parse( readFileSync( `${ out }world.json`, 'utf8' ) ) : {};
	writeFileSync( `${ out }world.json`, JSON.stringify( { ...told, name: given.into ?? name, size: recipe.size, sea: recipe.laws.sea, snow, climate, low: Math.min( ...tiles.filter( ( t ) => t.level === TOPMOST ).map( ( t ) => t.low ) ), high: Math.max( ...tiles.filter( ( t ) => t.level === TOPMOST ).map( ( t ) => t.high ) ), tiles: tiles.length }, null, '\t' ) );
	airsInto( out, recipe );
	watersInto( out, recipe );
	console.log( at(), `${ tiles.length } tiles, ${ ( where / 1e6 ).toFixed( 0 ) } MB, ${ pieces.length / PIECE } pieces of river, ${ bowls.length } bowls, ${ lakes.length / PIECE } rounds of lakes` );
	for ( let l = TOPMOST; l >= 0; l -- ) { const of = tiles.filter( ( t ) => t.level === l ), e = of.map( ( t ) => t.error ).sort( ( a, b ) => a - b ); console.log( `level ${ l }: ${ of.length } tiles, ${ Math.round( of.reduce( ( s, t ) => s + t.quads, 0 ) / ( of.length || 1 ) ) } quads each, error ${ [ 0.1, 0.5, 0.9 ].map( ( q ) => e[ Math.floor( q * e.length ) ]?.toFixed( 2 ) ).join( ' ' ) }` ); }

}
