// Draws a recipe of the terrain generator as a grey model, to judge the shapes before there is any material.
//
// Grows the ground that some cameras see, turns it into triangles and looks at it, on the CPU alone.
//
// Usage:
//   node tools/terrain/grey.mjs <recipe> <out.png> --eye=x,y,z --to=x,y,z [options]
//   <recipe> is a name in packages/terrain/recipes/, or a .json file that holds one
//
// Options:
//   --eye, --to X,Y,Z   where a camera is and what it looks at, metres; several of each make several
//                       pictures of the same ground: <out>.png, <out>-2.png and so on
//   --fov D             how wide it sees from top to bottom, degrees (44)
//   --step M            how closely the ground nearest to a camera is looked at, metres (2); further
//                       off it is twice and four times that
//   --far M             nothing beyond is drawn (1800)
//   --size WxH          of a picture (960x540); --smooth N draws at N times that and averages (1)
//   --sky N             from how many directions the sky's light is counted (48)
//   --grain N           the size of the shadow maps (2048)
//   --haze M            how far one sees through the air (5200)
//   --sun X,Y,Z         the way to the sun (-0.55,0.62,0.55)
//   --dry               leaves the streams uncoloured
//   --loose R,G,B       a colour, each part from 0 to 1, for what lies loose on the ground
//   --seed N            another world of the same recipe (its own seed)
//   --land NAME         of a world of lands grows that one alone, which is quicker; several of them if the view needs more
//   --law JSON          changes laws of the recipe, as '{"fall":true}': the same recipe in another world
// A value that starts with a minus is written with =, as --to=-300,40,300.
//
// Output: the pictures, and a line on the ground, on the triangles and on each picture.
//
// GPU lock and browser: neither. Cost: 10 to 30 s on every core but one.
//
// Exit codes: 0 the pictures are written; 1 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { parseArgs } from 'node:util';
import { encodePng } from '../kit/png.mjs';
import { cellAt, linearAt } from '../../packages/terrain/kernel/chart.ts';
import { closeUp, growGround, settingOf } from '../../packages/terrain/kernel/evaluate.ts';
import { nearby, solidAt, spanAt } from '../../packages/terrain/kernel/ground.ts';
import { POINT, runsAt } from '../../packages/terrain/kernel/hollow.ts';
import { makers } from '../../packages/terrain/makers.ts';
import * as recipes from '../../packages/terrain/recipes/index.ts';
import { growArea, share } from './grow.mjs';
import { meshTile } from './mesh.mjs';
import { render } from './render.mjs';

const TILE = 32, WATER = [ 0.07, 0.17, 0.23 ];

/** a level sheet, the sea: squares of 20 m under a camera and wider ones out to where the haze hides its edge */
function level( [ x, , z ], y, n = 200, side = 20 ) {

	const pos = [], nor = [], idx = [], at = ( i ) => ( i - n / 2 ) * side * ( 1 + ( ( i - n / 2 ) / 12 ) ** 2 );
	for ( let j = 0; j <= n; j ++ ) for ( let i = 0; i <= n; i ++ ) {

		pos.push( x + at( i ), y, z + at( j ) );
		nor.push( 0, 1, 0 );
		const k = j * ( n + 1 ) + i;
		if ( i < n && j < n ) idx.push( k, k + 1, k + n + 2, k, k + n + 2, k + n + 1 );

	}
	return { pos, nor, idx };

}

/** the water that stands on a chart, as a level sheet for each: it ends in the ground beside it, one cell on */
function ponds( { w, h, cell, i0, j0, rock, pool } ) {

	const pos = [], nor = [], idx = [], wet = ( k ) => rock[ k ] < pool[ k ];
	for ( let j = 1; j < h - 1; j ++ ) for ( let i = 1; i < w - 1; i ++ ) {

		const k = j * w + i, by = [ k, k - 1, k + 1, k - w, k + w, k - w - 1, k - w + 1, k + w - 1, k + w + 1 ].find( wet );
		if ( by === undefined || rock[ k ] < pool[ by ] !== wet( k ) ) continue;
		const v = pos.length / 3;
		for ( const [ a, b ] of [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ] ) { pos.push( ( i0 + i + a ) * cell, pool[ by ], ( j0 + j + b ) * cell ); nor.push( 0, 1, 0 ); }
		idx.push( v, v + 2, v + 1, v, v + 3, v + 2 );

	}
	return { pos, nor, idx };

}

if ( isMainThread ) {

	const one = ( d ) => ( { type: 'string', default: d } ), many = { type: 'string', multiple: true };
	const { values: o, positionals: [ name, out ] } = parseArgs( { allowPositionals: true, options: {
		eye: many, to: many, fov: one( '44' ), step: one( '2' ), far: one( '1800' ), size: one( '960x540' ), smooth: one( '1' ), sky: one( '48' ), grain: one( '2048' ), haze: one( '5200' ), sun: one( '-0.55,0.62,0.55' ), seed: { type: 'string' }, law: one( '{}' ), dry: { type: 'boolean' }, loose: { type: 'string' }, land: many,
	} } );
	const nums = ( s ) => s.split( /[,x]/ ).map( Number ), step = Number( o.step ), far = Number( o.far ), [ W, H ] = nums( o.size ), smooth = Number( o.smooth ), fov = Number( o.fov );
	const threads = Math.max( 1, availableParallelism() - 1 ), t0 = performance.now(), since = () => ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) + ' s';
	const from = name?.endsWith( '.json' ) ? JSON.parse( readFileSync( name, 'utf8' ) ) : recipes[ name ];
	if ( ! from || ! out || ! o.eye || o.eye.length !== o.to?.length ) {

		console.error( `grey: a recipe ( ${ Object.keys( recipes ).join( ', ' ) } ), a file and as many --eye as --to are needed` );
		process.exit( 1 );

	}
	const recipe = { ...from, seed: Number( o.seed ?? from.seed ), laws: { ...from.laws, ...JSON.parse( o.law ) } };
	const views = o.eye.map( ( e, k ) => ( { eye: nums( e ), target: nums( o.to[ k ] ) } ) );

	// the squares that some camera sees, the near ones in small steps
	const half = Math.atan( Math.tan( fov * Math.PI / 360 ) * W / H ), tiles = [];
	const sees = ( { eye, target }, x, z, r ) => {

		const dx = x - eye[ 0 ], dz = z - eye[ 2 ], d = Math.hypot( dx, dz );
		if ( d < r + 60 ) return 0;
		let turn = Math.abs( Math.atan2( dz, dx ) - Math.atan2( target[ 2 ] - eye[ 2 ], target[ 0 ] - eye[ 0 ] ) );
		if ( turn > Math.PI ) turn = 2 * Math.PI - turn;
		return d - r > far || turn > half + Math.asin( Math.min( 1, ( r + 60 ) / d ) ) ? Infinity : d - r;

	};
	const lay = ( x, z, m ) => {

		const side = TILE * step * m, d = Math.min( ...views.map( ( v ) => sees( v, x + side / 2, z + side / 2, side * 0.71 ) ) );
		if ( d === Infinity ) return;
		if ( m > 1 && d < ( m === 4 ? 900 : 260 ) * step ) for ( let q = 0; q < 4; q ++ ) lay( x + ( q % 2 ) * side / 2, z + ( q >> 1 ) * side / 2, m / 2 );
		else tiles.push( [ x, z, step * m ] );

	};
	const big = 4 * TILE * step, edge = recipe.size / 2;
	for ( let z = - Math.ceil( edge / big ) * big; z < edge; z += big ) for ( let x = - Math.ceil( edge / big ) * big; x < edge; x += big ) lay( x, z, 4 );
	const area = { x0: Math.min( ...tiles.map( ( t ) => t[ 0 ] ) ) - 16, z0: Math.min( ...tiles.map( ( t ) => t[ 1 ] ) ) - 16, x1: Math.max( ...tiles.map( ( t ) => t[ 0 ] + TILE * t[ 2 ] ) ) + 16, z1: Math.max( ...tiles.map( ( t ) => t[ 1 ] + TILE * t[ 2 ] ) ) + 16 };

	const { world, parts } = await growArea( recipe, area, { only: o.land ?? null } ), g = growGround( world, area, parts ), { sea } = recipe.laws, { chart } = g;
	console.log( `${ name }: ${ parts.length } parts grown, ${ g.pieces.length } pieces loose, ${ since() }` );
	const { set, close, ...plain } = g, data = share( plain ), meshes = [];
	await Promise.all( Array.from( { length: threads }, () => new Promise( ( done, fail ) => {

		const w = new Worker( new URL( import.meta.url ), { workerData: { mesh: recipe, ground: data, first: world.chart, step } } );
		const next = () => tiles.length ? w.postMessage( tiles.shift() ) : w.terminate().then( done );
		w.on( 'message', ( m ) => { if ( m.idx?.length ) meshes.push( m ); next(); } );
		w.on( 'error', fail );

	} ) ) );
	const count = ( key ) => meshes.reduce( ( s, m ) => s + m[ key ].length, 0 ), casts = count( 'idx' );
	if ( sea !== null ) for ( const { eye } of views ) meshes.push( level( eye, sea ) );
	meshes.push( ponds( chart ) );
	const floats = ( n ) => new Float32Array( new SharedArrayBuffer( n * 4 ) ), mesh = { pos: floats( count( 'pos' ) ), nor: floats( count( 'pos' ) ), idx: new Uint32Array( new SharedArrayBuffer( count( 'idx' ) * 4 ) ), casts };
	let v = 0, i = 0;
	for ( const m of meshes ) {

		mesh.pos.set( m.pos, v ); mesh.nor.set( m.nor, v );
		for ( let k = 0; k < m.idx.length; k ++ ) mesh.idx[ i + k ] = m.idx[ k ] + v / 3;
		v += m.pos.length; i += m.idx.length;

	}
	console.log( `${ ( casts / 3e6 ).toFixed( 2 ) } M triangles, ${ since() }` );

	// the streams that the first level laid, in blue: the cells they pass, their corners rounded off, and the middle of the hollows that have a roof somewhere
	const roofs = new Set( world.chart.hollows.filter( ( { line } ) => line.some( ( v, q ) => q % POINT === 5 && v < 0 ) ).map( ( { id } ) => id ) ), wet = g.hollows.filter( ( { id } ) => roofs.has( id ) );
	const pale = o.loose ? nums( o.loose ) : null, tint = ( x, y, z ) => {

		const { fixed, sinks, low, w, h, cell, i0, j0 } = chart, k = cellAt( chart, x, z ), own = pale && linearAt( chart, chart.loose, x, z ) > 0.5 ? pale : null;
		if ( ( sea !== null && y <= sea + 0.3 ) || Math.abs( y - chart.pool[ k ] ) < 0.05 ) return WATER;
		if ( o.dry ) return own;
		if ( Math.abs( y - runsAt( wet, x, z ) ) < 2.5 ) return WATER;
		if ( y > low[ k ] + 4 ) return own;
		let near = 0;
		for ( let j = Math.max( 0, Math.floor( k / w ) - 2 ); j <= Math.min( h - 1, Math.floor( k / w ) + 2 ); j ++ ) for ( let i = Math.max( 0, k % w - 2 ); i <= Math.min( w - 1, k % w + 2 ); i ++ ) {

			if ( fixed[ j * w + i ] && ! sinks[ j * w + i ] ) near += Math.max( 0, 1 - Math.hypot( x / cell - 0.5 - i0 - i, z / cell - 0.5 - j0 - j ) / 1.7 );

		}
		return near > 0.85 ? WATER : own;

	};
	for ( let k = 0; k < views.length; k ++ ) {

		const file = k ? out.replace( '.png', `-${ k + 1 }.png` ) : out;
		const p = await render( mesh, { ...views[ k ], width: W * smooth, height: H * smooth, fov, sky: Number( o.sky ), haze: Number( o.haze ), sun: nums( o.sun ), grain: Number( o.grain ), tint, threads } );
		const small = new Uint8Array( W * H * 3 );
		for ( let y = 0; y < H; y ++ ) for ( let x = 0; x < W; x ++ ) for ( let c = 0; c < 3; c ++ ) {

			let sum = 0;
			for ( let q = 0; q < smooth * smooth; q ++ ) sum += p.data[ ( ( y * smooth + Math.floor( q / smooth ) ) * W * smooth + x * smooth + q % smooth ) * 3 + c ];
			small[ ( y * W + x ) * 3 + c ] = Math.round( sum / smooth / smooth );

		}
		writeFileSync( file, encodePng( { width: W, height: H, data: small } ) );
		console.log( `${ file }, ${ since() }` );

	}

} else if ( workerData?.mesh ) {

	const { mesh: recipe, ground, first, step } = workerData, g = { ...ground, set: settingOf( recipe, makers, first, ground.chart ), close: closeUp( recipe.levels.at( - 1 ), makers ) };
	parentPort.on( 'message', ( [ x, z, v ] ) => {

		// a coarser square reaches a step further, so that no gap shows where it meets a finer one
		const wide = v > step ? 1 : 0, side = TILE * v, near = nearby( g, x - 4 * v, z - 4 * v, x + side + 4 * v, z + side + 4 * v );
		parentPort.postMessage( meshTile( ( a, b, c, w ) => solidAt( near, a, b, c, w ), ( a, b, r, range ) => spanAt( near, a, b, r, range ), x - wide * v, z - wide * v, TILE + 2 * wide, v ) );

	} );
	parentPort.postMessage( {} );

}
