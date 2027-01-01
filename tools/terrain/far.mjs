// Draws a whole world of the terrain generator from far off, tens of kilometres at a look, to judge its layout and its scale.
//
// Takes the first level alone ( tools/terrain/grey.mjs shows what the finer ones add, a few kilometres at a time ), follows a
// ray through each pixel and colours what it meets by how steep and how high it is, with the sun, the open sky and the air
// between. The colours are a help to the eye, no material.
//
// Usage:
//   node tools/terrain/far.mjs <recipe> <out.png> [--eye=x,y,z --to=x,y,z]... [options]
//   <recipe> is a name in packages/terrain/recipes/, or a .json file that holds one
//
// Options:
//   --eye, --to X,Y,Z   where a camera is and what it looks at, metres; +Y is so high above the ground. Several of each make
//                       several pictures: <out>.png, <out>-2.png and so on
//   --map               first a map of the whole, <out>-map.png
//   --side N            how many pixels a side of that has (1280)
//   --cell M            works the first level out in cells no narrower than this, metres: a quick look ( the recipe's own )
//   --fov D             how wide it sees from top to bottom, degrees (45)
//   --size WxH          of a picture (1280x720)
//   --air M             how far one sees through the air (26000)
//   --round KM          bends what is far down, as on a ball of that radius ( 0: it lies flat )
//   --sun X,Y,Z         the way to the sun (-0.6,0.42,0.5)
//   --snow M            where snow begins to lie, metres ( the recipe's own, or 2700 )
//   --seed N            another world of the same recipe (its own seed)
//   --land NAME         of a world of lands grows that one alone, which takes seconds, and leaves the sea where the others are; several of them as well
// A value that starts with a minus is written with =, as --to=-300,40,300.
//
// Output: the pictures, and what share of the world is land and how high it goes.
//
// GPU lock and browser: neither. Cost: seconds, once the first level is grown; that takes minutes for a large world and is kept.
//
// Exit codes: 0 the pictures are written; 1 a bad option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { encodePng } from '../kit/png.mjs';
import * as recipes from '../../packages/terrain/recipes/index.ts';
import { weigh } from '../../packages/terrain/kernel/sketch.ts';
import { growFirst, share } from './grow.mjs';

const norm = ( v ) => { const l = Math.hypot( ...v ); return v.map( ( c ) => c / l ); };
const mix = ( a, b, t ) => a + ( b - a ) * t, clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) ), ramp = ( a, b, v ) => { const t = clamp( ( v - a ) / ( b - a ), 0, 1 ); return t * t * ( 3 - 2 * t ); };

if ( isMainThread ) {

	const one = ( d ) => ( { type: 'string', default: d } ), many = { type: 'string', multiple: true };
	const { values: o, positionals: [ name, out ] } = parseArgs( { allowPositionals: true, options: { eye: many, to: many, map: { type: 'boolean' }, side: one( '1280' ), cell: { type: 'string' }, land: many, fov: one( '45' ), size: one( '1280x720' ), round: one( '0' ), air: one( '26000' ), sun: one( '-0.6,0.42,0.5' ), snow: { type: 'string' }, seed: { type: 'string' } } } );
	const from = name?.endsWith( '.json' ) ? JSON.parse( readFileSync( name, 'utf8' ) ) : recipes[ name ];
	if ( ! from || ! out || ( o.eye ?? [] ).length !== ( o.to ?? [] ).length ) {

		console.error( `far: a recipe ( ${ Object.keys( recipes ).join( ', ' ) } ), a file and as many --eye as --to are needed` );
		process.exit( 1 );

	}
	const t0 = performance.now(), since = () => ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) + ' s', least = Number( o.cell ?? 0 ), [ first, ...rest ] = from.levels;
	const recipe = { ...from, seed: Number( o.seed ?? from.seed ), levels: [ { ...first, cell: Math.max( first.cell, least ), eras: first.eras.map( ( e ) => ( { ...e, ...( e.cell || least > first.cell ? { cell: Math.max( e.cell ?? first.cell, least ) } : {} ) } ) ) }, ...rest ] };
	// ( each era's cells are to lie whole in those of the one before, or it would never be done )
	const cells = [ ...recipe.levels[ 0 ].eras.map( ( e ) => e.cell ?? recipe.levels[ 0 ].cell ), recipe.levels[ 0 ].cell ];
	if ( cells.some( ( c, k ) => k && cells[ k - 1 ] % c ) ) {

		console.error( `far: cells of ${ least } m do not lie whole in those of ${ Math.max( ...cells ) } m` );
		process.exit( 1 );

	}
	const { chart } = await growFirst( recipe, { only: o.land ?? null, told: ( land, s ) => console.log( `${ land }: ${ s.toFixed( 1 ) } s` ) } ), { w, h, cell, rock, flow, pool, i0, j0 } = chart, sea = recipe.laws.sea ?? - 1e9;
	let land = 0, top = - Infinity;
	for ( const y of rock ) { if ( y > sea ) land ++; top = Math.max( top, y ); }
	console.log( `${ name }: ${ ( land * cell * cell / 1e6 ).toFixed( 0 ) } km² of land, up to ${ top.toFixed( 0 ) } m, ${ since() }` );
	// the highest of every two by two, again and again, so that a ray can pass over many cells at once
	const highs = [ Float32Array.from( rock, ( y, k ) => Math.max( y, pool[ k ], sea ) ) ];
	for ( let a = w; a > 1; a = Math.ceil( a / 2 ) ) {

		const below = highs.at( - 1 ), b = Math.ceil( a / 2 ), next = new Float32Array( b * b ).fill( - Infinity );
		for ( let k = 0; k < below.length; k ++ ) { const q = ( Math.floor( k / a ) >> 1 ) * b + ( k % a >> 1 ); next[ q ] = Math.max( next[ q ], below[ k ] ); }
		highs.push( next );

	}
	const ground = ( x, z ) => Math.max( sea, rock[ clamp( Math.floor( z / cell ) - j0, 0, h - 1 ) * w + clamp( Math.floor( x / cell ) - i0, 0, w - 1 ) ] );
	const place = ( s ) => { const [ x, y, z ] = s.split( ',' ); return [ Number( x ), Number( y ) + ( y.startsWith( '+' ) ? ground( Number( x ), Number( z ) ) : 0 ), Number( z ) ]; };
	const [ W, H ] = o.size.split( 'x' ).map( Number ), views = ( o.eye ?? [] ).map( ( e, k ) => ( { eye: place( e ), to: place( o.to[ k ] ), W, H } ) );
	if ( o.map ) views.unshift( { map: true, W: Number( o.side ), H: Number( o.side ) } );
	const shared = share( { highs, flow: Float32Array.from( flow ), pool: Float32Array.from( pool ), w, h, cell, i0, j0, sea, sun: norm( o.sun.split( ',' ).map( Number ) ), air: Number( o.air ), ball: Number( o.round ), snow: Number( o.snow ?? recipe.laws.snow ?? 2700 ), dry: recipe.laws.dry, cold: recipe.laws.cold, burnt: recipe.laws.burnt, seed: recipe.seed, fov: Number( o.fov ) } );
	const threads = Math.max( 1, availableParallelism() - 4 ), workers = Array.from( { length: threads }, () => new Worker( new URL( import.meta.url ), { workerData: { far: shared } } ) );
	let k = 0;
	for ( const v of views ) {

		const data = new Uint8Array( new SharedArrayBuffer( v.W * v.H * 3 ) );
		await Promise.all( workers.map( ( worker, part ) => new Promise( ( done, fail ) => { worker.once( 'message', done ); worker.once( 'error', fail ); worker.postMessage( { view: v, data, part, of: threads } ); } ) ) );
		const file = v.map ? out.replace( '.png', '-map.png' ) : k ++ ? out.replace( '.png', `-${ k }.png` ) : out;
		writeFileSync( file, encodePng( { width: v.W, height: v.H, data: new Uint8Array( data ) } ) );
		console.log( `${ file }, ${ since() }` );

	}
	for ( const worker of workers ) worker.terminate();

} else if ( workerData?.far ) {

	const { highs, flow, pool, w, h, cell, i0, j0, sea, sun, air, ball, snow, dry, cold, burnt, seed, fov } = workerData.far, own = highs[ 0 ], x0 = i0 * cell, z0 = j0 * cell, levels = highs.length;
	/** the height between the middles of four cells */
	const high = ( x, z ) => {

		const fx = clamp( ( x - x0 ) / cell - 0.5, 0, w - 1.001 ), fz = clamp( ( z - z0 ) / cell - 0.5, 0, h - 1.001 ), i = Math.floor( fx ), j = Math.floor( fz ), u = fx - i, v = fz - j, k = j * w + i;
		return ( own[ k ] * ( 1 - u ) + own[ k + 1 ] * u ) * ( 1 - v ) + ( own[ k + w ] * ( 1 - u ) + own[ k + w + 1 ] * u ) * v;

	};
	const topAt = ( level, i, j ) => { const a = Math.ceil( w / 2 ** level ); let y = - Infinity; for ( let q = 0; q < 4; q ++ ) { const c = clamp( i + ( q & 1 ), 0, a - 1 ), d = clamp( j + ( q >> 1 ), 0, a - 1 ); y = Math.max( y, highs[ level ][ d * a + c ] ); } return y; };
	/** how far along a ray the ground is, or Infinity */
	const meet = ( x, y, z, dx, dy, dz, from, most, bend = 0 ) => {

		let t = from, level = 3;
		while ( t < most ) {

			const px = x + dx * t, pz = z + dz * t, py = y + dy * t + bend * t * t, side = cell * 2 ** level;
			if ( dy >= 0 && py > highs[ levels - 1 ][ 0 ] ) return Infinity;
			// (between the middles of cells, so that a square's corners are those that `high` reads)
			const gx = ( px - x0 ) - cell / 2, gz = ( pz - z0 ) - cell / 2, i = Math.floor( gx / side ), j = Math.floor( gz / side );
			const tx = dx === 0 ? Infinity : ( ( i + ( dx > 0 ? 1 : 0 ) ) * side - gx ) / dx, tz = dz === 0 ? Infinity : ( ( j + ( dz > 0 ? 1 : 0 ) ) * side - gz ) / dz, on = Math.max( Math.min( tx, tz ), 0 ) + 1e-3 * cell;
			if ( Math.min( py, py + dy * on + bend * on * ( 2 * t + on ) ) - bend * on * on / 4 > topAt( level, i, j ) ) { t += on; if ( level < levels - 2 ) level ++; continue; }
			if ( level > 0 ) { level --; continue; }
			let before = py - high( px, pz ), a = t;
			if ( before <= 0 ) return t;
			for ( let q = 1; q <= 4; q ++ ) {

				const b = t + on * q / 4, d = y + dy * b + bend * b * b - high( x + dx * b, z + dz * b );
				if ( d <= 0 ) return a + ( b - a ) * before / ( before - d );
				before = d; a = b;

			}
			t += on;

		}
		return Infinity;

	};
	const RISE = 2600, around = Array.from( { length: 8 }, ( _, k ) => { const a = ( k + 0.5 ) * Math.PI / 4, up = k % 2 ? 0.45 : 1.1, l = Math.hypot( 1, up ); return [ Math.cos( a ) / l, up / l, Math.sin( a ) / l ]; } );
	const hash = ( a, b ) => { let v = Math.imul( a, 0x27d4eb2d ) ^ Math.imul( b, 0x165667b1 ); v = Math.imul( v ^ v >>> 15, 0x2c1b3c6d ); return ( ( v ^ v >>> 13 ) >>> 0 ) / 4294967296; };
	const noise = ( x, y ) => { const i = Math.floor( x ), j = Math.floor( y ), u = ramp( 0, 1, x - i ), v = ramp( 0, 1, y - j ); return mix( mix( hash( i, j ), hash( i + 1, j ), u ), mix( hash( i, j + 1 ), hash( i + 1, j + 1 ), u ), v ); };
	const sky = ( dx, dy, dz ) => { const up = Math.max( 0, dy ), glow = Math.max( 0, dx * sun[ 0 ] + dy * sun[ 1 ] + dz * sun[ 2 ] ) ** 8 * 0.25; return [ mix( 0.4, 0.1, up ** 0.5 ) + glow, mix( 0.47, 0.2, up ** 0.5 ) + glow * 0.85, mix( 0.55, 0.4, up ** 0.5 ) + glow * 0.6 ]; };
	const WATER = [ 0.035, 0.1, 0.13 ], light = ( c, sees, open ) => c.map( ( v, q ) => v * ( sees * [ 2, 1.75, 1.4 ][ q ] + open * [ 0.34, 0.45, 0.64 ][ q ] + 0.02 ) );
	/** the light of a place that is met, before the air */
	const shade = ( x, z, far ) => {

		const y = high( x, z ), e = cell, nx = high( x - e, z ) - high( x + e, z ), nz = high( x, z - e ) - high( x, z + e ), l = Math.hypot( nx, 2 * e, nz ), N = [ nx / l, 2 * e / l, nz / l ], steep = Math.hypot( nx, nz ) / 2 / e;
		const k = clamp( Math.floor( ( z - z0 ) / cell ), 0, h - 1 ) * w + clamp( Math.floor( ( x - x0 ) / cell ), 0, w - 1 );
		const p = noise( x / 420, z / 420 ) * 0.6 + noise( x / 90, z / 90 ) * 0.4, sand = dry ? ramp( 0.2, 0.6, weigh( dry, x, z, seed ) ) : 0, white = snow - ( cold ? ramp( 0.12, 0.88, weigh( cold, x, z, seed ) ) * ( snow + 900 ) : 0 ), wet = y <= sea + 0.01 || y <= pool[ k ] + 0.01 || flow[ k ] > 1.2e7;
		let c;
		if ( wet ) c = WATER;
		else {

			const grass = [ mix( 0.13 + 0.06 * p, 0.42, sand ), mix( 0.17 + 0.05 * p, 0.33, sand ), mix( 0.055, 0.2, sand ) ], wood = [ 0.045, 0.085, 0.035 ], rock = [ mix( 1, 1.3, sand ) * ( 0.23 + 0.09 * p ), 0.215 + 0.08 * p, mix( 1, 0.7, sand ) * ( 0.19 + 0.07 * p ) ], pure = [ 0.78, 0.81, 0.86 ];
			const trees = ramp( 0.4, 0.6, p + 0.25 * ramp( 0.1, 0.5, steep ) ) * ( 1 - ramp( white - 900, white - 300, y ) ) * ( 1 - sand ), bare = ramp( 0.85, 1.5, steep + 0.4 * ( p - 0.5 ) + 0.5 * ramp( white - 1100, white, y ) ), covers = ramp( white - 150, white + 350, y + 500 * ( p - 0.5 ) ) * ( 1 - ramp( 1.3, 2.1, steep ) );
			const black = burnt ? ramp( 0.35, 0.75, weigh( burnt, x, z, seed ) + 0.3 * ( p - 0.5 ) ) : 0, ash = [ 0.045, 0.043, 0.047 ];
			c = [ 0, 1, 2 ].map( ( q ) => mix( mix( mix( mix( grass[ q ], wood[ q ], trees ), ash[ q ] * 1.5, black ), mix( rock[ q ], ash[ q ], black ), bare ), pure[ q ], covers * ( 1 - black ) ) );

		}
		const lift = 0.04 * cell + far * 4e-4, oy = y + lift, lit = Math.max( 0, wet ? sun[ 1 ] : N[ 0 ] * sun[ 0 ] + N[ 1 ] * sun[ 1 ] + N[ 2 ] * sun[ 2 ] ), sees = lit > 0 && meet( x, oy, z, ...sun, cell, 30000 ) === Infinity ? lit : 0;
		let open = 0, all = 0;
		for ( const d of around ) { const f = Math.max( 0, wet ? d[ 1 ] : N[ 0 ] * d[ 0 ] + N[ 1 ] * d[ 1 ] + N[ 2 ] * d[ 2 ] ); all += Math.max( 0, d[ 1 ] ); if ( f > 0 && meet( x, oy, z, ...d, cell, 2500 ) === Infinity ) open += f; }
		open /= all;
		return light( c, sees, open );

	};
	// (beyond the world there is nothing but the sea)
	const OPEN = light( WATER, sun[ 1 ], 1 );
	const tone = ( v ) => { const a = v * 1.05; return Math.round( 255 * clamp( ( a * ( 2.51 * a + 0.03 ) ) / ( a * ( 2.43 * a + 0.59 ) + 0.14 ), 0, 1 ) ** ( 1 / 2.2 ) ); };
	parentPort.on( 'message', ( { view: { map, eye, to, W, H }, data, part, of } ) => {

		const F = map ? null : norm( to.map( ( v, q ) => v - eye[ q ] ) ), R = map ? null : norm( [ - F[ 2 ], 0, F[ 0 ] ] ), U = map ? null : [ R[ 1 ] * F[ 2 ] - R[ 2 ] * F[ 1 ], R[ 2 ] * F[ 0 ] - R[ 0 ] * F[ 2 ], R[ 0 ] * F[ 1 ] - R[ 1 ] * F[ 0 ] ], s = Math.tan( fov * Math.PI / 360 ) / ( H / 2 );
		for ( let j = part; j < H; j += of ) for ( let i = 0; i < W; i ++ ) {

			let c;
			if ( map ) c = shade( x0 + ( i + 0.5 ) / W * w * cell, z0 + ( j + 0.5 ) / H * h * cell, 0 );
			else {

				const a = ( i + 0.5 - W / 2 ) * s, b = ( H / 2 - j - 0.5 ) * s, d = norm( [ 0, 1, 2 ].map( ( q ) => F[ q ] + a * R[ q ] + b * U[ q ] ) ), bend = ball ? ( 1 - d[ 1 ] * d[ 1 ] ) / ( 2000 * ball ) : 0, t = meet( ...eye, ...d, 2, 90000, bend ), far = Math.min( t, 90000 ), back = sky( ...d );
				// the air thins out upwards: how much of it lies on the way
				const y1 = eye[ 1 ] + d[ 1 ] * far + bend * far * far, dense = Math.abs( y1 - eye[ 1 ] ) < 1 ? Math.exp( - eye[ 1 ] / RISE ) : RISE * ( Math.exp( - Math.min( eye[ 1 ], y1 ) / RISE ) - Math.exp( - Math.max( eye[ 1 ], y1 ) / RISE ) ) / Math.abs( y1 - eye[ 1 ] );
				const through = Math.exp( - far * dense / air ), veil = sky( d[ 0 ], Math.max( 0, d[ 1 ] ) * 0.4, d[ 2 ] );
				const px = eye[ 0 ] + d[ 0 ] * far, pz = eye[ 2 ] + d[ 2 ] * far, own = t === Infinity ? back : px < x0 || pz < z0 || px > x0 + w * cell || pz > z0 + h * cell ? OPEN : shade( px, pz, far );
				c = own.map( ( v, q ) => t === Infinity ? v : v * through + veil[ q ] * ( 1 - through ) );

			}
			for ( let q = 0; q < 3; q ++ ) data[ ( j * W + i ) * 3 + q ] = tone( c[ q ] );

		}
		parentPort.postMessage( 0 );

	} );

}
