#!/usr/bin/env node
// Bakes the surfaces of the open world's ground: node tools/world/surfaces.mjs [--only=turf,cliff] [--threads=12]
//
// Each is a square of real ground, grown by packages/render/ground from the numbers of game/content, seen from right above (rock:
// from right in front) and written as pictures that repeat without a seam: artifacts/world/surfaces/<name>.bin, all their
// smaller sizes behind each other. colour.rgb is the square root of the colour, .a the height; shape is the way it faces,
// how rough it is and how open; grain the finest relief, at a size of its own: the way it faces, tone, height.
// surfaces.json names the layers in order, how wide each is and how high its relief, metres.
//
// Where the square's end meets its beginning, two pieces of ground lie over each other and the higher one shows.
import '../kit/qos.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';

const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), load = ( file ) => import( `${ root }/packages/${ file }` );
const SIDE = 1024, FINE = 2, N = SIDE * FINE, GRAIN = 512, MORE = 0.22;
/** `asks` for a surface and for stones on it; `plants`: how many a square metre */
export const LAYERS = [
	{ name: 'sand', wide: 3.2, asks: [ 'dry-sand' ], grain: 'dry-sand' },
	{ name: 'wet-sand', wide: 3.2, asks: [ 'wet-sand' ], grain: 'wet-sand' },
	{ name: 'pebbles', wide: 2.4, asks: [ 'pebbles', 'stream-pebble' ], grain: 'pebbles' },
	{ name: 'gravel', wide: 2.4, asks: [ 'gravel', 'gravel-stone' ], grain: 'gravel' },
	{ name: 'soil', wide: 2.4, asks: [ 'soil' ], grain: 'soil' },
	{ name: 'wood-floor', wide: 2.4, asks: [ 'wood-soil' ], grain: 'wood-soil', plants: { litter: 2.2 } },
	{ name: 'turf', wide: 2.4, asks: [ 'soil' ], grain: 'soil', plants: { 'soft-grass': 26, 'young-turf': 30, weeds: 1.2 } },
	{ name: 'scree', wide: 3.6, asks: [ 'gravel', 'limestone-rubble' ], grain: 'gravel' },
	{ name: 'cliff', wide: 7, rock: 'cliff', deep: 3 },
	{ name: 'limestone', wide: 6, rock: 'limestone', deep: 2 },
	{ name: 'sea-bed', wide: 3.2, asks: [ 'sea-bed' ], grain: 'sea-bed' },
];

async function floorOf( layer ) {

	const { GROUND, LOOSE_GROUND } = await load( '../game/content/ground/index.ts' ), { Floor } = await load( 'render/ground/Floor.ts' ), n = structuredClone( LOOSE_GROUND );
	const kinds = n.stones.map( ( s ) => GROUND[ s.kind ] ), asked = Object.fromEntries( layer.asks.map( ( a ) => [ a, () => 1 ] ) );
	return { n, kinds, floor: new Floor( n, { height: () => 5, asked }, 3, kinds.map( ( k ) => k.body ) ) };

}

async function rockOf( layer ) {

	const { GROUND } = await load( '../game/content/ground/index.ts' ), { growRock } = await load( 'render/ground/Rock.ts' ), { Mass } = await load( 'render/ground/Mass.ts' ), { skinOf } = await load( 'render/ground/Skin.ts' ), { fitted } = await load( 'render/ground/Fit.ts' ), { noise3 } = await load( 'render/util/noise.ts' ), kind = GROUND[ layer.rock ];
	// ( a plumb face, a little uneven, that looks along +z )
	const rock = fitted( kind.rock, layer.deep ), body = ( x, y, z ) => z + 0.7 * rock.mass.trim - 0.22 * noise3( x / 2.6, y / 3.4, 7 ), mass = new Mass( rock.mass, body, 5 ), skin = skinOf( kind.skin, 5 );
	return { grow: ( window, voxel ) => growRock( rock, body, skin, 5, voxel, window, 3, mass ) };

}

if ( ! isMainThread ) {

	const floors = new Map();
	parentPort.on( 'message', async ( { layer, box, laid, stone, window, voxel } ) => {

		let m;
		if ( window ) {

			if ( ! floors.has( layer.name ) ) floors.set( layer.name, rockOf( layer ) );
			const { grow } = await floors.get( layer.name );
			m = grow( window, voxel );

		} else {

			if ( ! floors.has( layer.name ) ) floors.set( layer.name, floorOf( layer ) );
			const { n, kinds, floor } = await floors.get( layer.name );
			if ( stone ) {

				const { growStone } = await load( 'render/ground/Stones.ts' ), { stoneSeed } = await load( 'render/ground/Strewn.ts' );
				m = growStone( kinds[ stone[ 0 ] ], n.stones[ stone[ 0 ] ].grown[ stone[ 1 ] ], stoneSeed( ...stone ) );

			} else m = floor.mesh( box, voxel, laid );

		}
		parentPort.postMessage( m && { position: m.position, normal: m.normal, skin: m.skin, index: m.index } );

	} );

} else {

	const given = Object.fromEntries( process.argv.slice( 2 ).filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => a.slice( 2 ).split( '=' ) ) );
	if ( given.help !== undefined ) { console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 11 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) ); process.exit( 0 ); }
	const out = path.join( root, 'artifacts/world/surfaces' ), only = given.only?.split( ',' );
	mkdirSync( out, { recursive: true } );
	const idle = [], waiting = [], pool = Array.from( { length: Number( given.threads ?? 12 ) }, () => new Worker( new URL( import.meta.url ) ) );
	const next = () => { while ( idle.length && waiting.length ) { const w = idle.pop(), { task, done, fail } = waiting.shift(); w.once( 'message', ( m ) => { idle.push( w ); done( m ); next(); } ); w.once( 'error', fail ); w.postMessage( task ); } };
	idle.push( ...pool );
	const ask = ( task ) => new Promise( ( done, fail ) => { waiting.push( { task, done, fail } ); next(); } );
	const smooth = ( t ) => { t = Math.min( 1, Math.max( 0, t ) ); return t * t * ( 3 - 2 * t ); };

	/** A sheet of N by N places and what is seen at each: colour, roughness, the way it faces, height. */
	const sheet = ( n ) => ( { n, high: new Float32Array( n * n ).fill( - 1e9 ), data: new Float32Array( n * n * 7 ) } );
	/** Draws triangles from above, higher over lower. `place` puts a corner to pixels and a height; `paint` gives what a point of a triangle is like. */
	function draw( to, index, X, Y, H, paint, wrap ) {

		const { n, high, data } = to, got = new Float64Array( 7 );
		for ( let t = 0; t < index.length; t += 3 ) {

			const a = index[ t ], b = index[ t + 1 ], c = index[ t + 2 ], ax = X[ a ], ay = Y[ a ], bx = X[ b ] - ax, by = Y[ b ] - ay, cx = X[ c ] - ax, cy = Y[ c ] - ay, d = bx * cy - by * cx;
			if ( Math.abs( d ) < 1e-9 ) continue;
			const x0 = Math.ceil( Math.min( ax, ax + bx, ax + cx ) - 0.5 ), x1 = Math.floor( Math.max( ax, ax + bx, ax + cx ) - 0.5 ), y0 = Math.ceil( Math.min( ay, ay + by, ay + cy ) - 0.5 ), y1 = Math.floor( Math.max( ay, ay + by, ay + cy ) - 0.5 );
			for ( let y = y0; y <= y1; y ++ ) for ( let x = x0; x <= x1; x ++ ) {

				const px = x + 0.5 - ax, py = y + 0.5 - ay, u = ( px * cy - py * cx ) / d, v = ( bx * py - by * px ) / d;
				if ( u < 0 || v < 0 || u + v > 1 ) continue;
				let i = x, j = y;
				if ( wrap ) { i = ( ( x % n ) + n ) % n; j = ( ( y % n ) + n ) % n; } else if ( x < 0 || y < 0 || x >= n || y >= n ) continue;
				const h = H[ a ] + ( H[ b ] - H[ a ] ) * u + ( H[ c ] - H[ a ] ) * v, o = j * n + i;
				if ( h <= high[ o ] ) continue;
				if ( paint( a, b, c, u, v, got, x, y ) === false ) continue;
				high[ o ] = h;
				data.set( got, o * 7 );

			}

		}

	}
	/** How a grown mesh is painted: by the skin its corners have. `turn` turns the way they face. */
	const skinned = ( m, turn = ( x, y, z ) => [ x, y, z ] ) => ( a, b, c, u, v, got ) => {

		const w = 1 - u - v, of = ( array, per, k ) => array[ a * per + k ] * w + array[ b * per + k ] * u + array[ c * per + k ] * v;
		for ( let k = 0; k < 4; k ++ ) got[ k ] = of( m.skin, 6, k );
		const n = turn( of( m.normal, 3, 0 ), of( m.normal, 3, 1 ), of( m.normal, 3, 2 ) );
		for ( let k = 0; k < 3; k ++ ) got[ 4 + k ] = n[ k ];

	};
	/** Lays the end of a wider sheet over its beginning, so that it repeats; where both are within `blend` metres of each other they are mixed. */
	function closed( wide, blend ) {

		const M = wide.n - N, to = sheet( N );
		// ( at either end of the crossing all of it has to be one of the two, however much higher the other is )
		let soft = 0;
		for ( let j = 0; j < wide.n; j ++ ) for ( let i = 0; i < M; i ++ ) soft = Math.max( soft, Math.abs( wide.high[ j * wide.n + i ] - wide.high[ j * wide.n + i + N ] ), Math.abs( wide.high[ i * wide.n + j ] - wide.high[ ( i + N ) * wide.n + j ] ) );
		soft = ( soft + blend ) / 2;
		// (first across, then along)
		const half = { high: new Float32Array( N * wide.n ), data: new Float32Array( N * wide.n * 7 ) };
		const mixed = ( ho, od, o, ha, ad, a, hb, bd, b, t ) => {

			// `t`: 0 all of b, 1 all of a
			const A = ha[ a ] + soft * ( t * 2 - 1 ), B = hb[ b ] - soft * ( t * 2 - 1 ), k = t <= 0 ? 0 : t >= 1 ? 1 : smooth( ( A - B ) / blend * 0.5 + 0.5 );
			ho[ o ] = ha[ a ] * k + hb[ b ] * ( 1 - k );
			for ( let q = 0; q < 7; q ++ ) od[ o * 7 + q ] = ad[ a * 7 + q ] * k + bd[ b * 7 + q ] * ( 1 - k );

		};
		for ( let j = 0; j < wide.n; j ++ ) for ( let i = 0; i < N; i ++ ) mixed( half.high, half.data, j * N + i, wide.high, wide.data, j * wide.n + i, wide.high, wide.data, j * wide.n + ( i < M ? i + N : i ), i < M ? ( i + 0.5 ) / M : 1 );
		for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) mixed( to.high, to.data, j * N + i, half.high, half.data, j * N + i, half.high, half.data, ( j < M ? j + N : j ) * N + i, j < M ? ( j + 0.5 ) / M : 1 );
		return to;

	}

	/** One plant's triangles, whole, with what paints them. */
	async function plantOf( name, seed ) {

		const { FLORA } = await load( '../game/content/plants/index.ts' ), { growPlant } = await load( 'render/vegetation/grown/Grown.ts' ), { paintBlade, paintRind } = await load( 'render/vegetation/grown/Paint.ts' ), plant = growPlant( FLORA[ name ], seed ), sets = [], STOPS = [ 0, 0.25, 0.5, 0.75, 0.88, 1 ];
		const painted = Object.fromEntries( Object.entries( plant.surfaces ).map( ( [ k, s ] ) => [ k, ( s.kind === 'sheet' ? paintBlade : paintRind )( s.paint, 7 ) ] ) );
		const add = ( arrays, move ) => {

			for ( const [ k, a ] of Object.entries( arrays ) ) {

				const s = plant.surfaces[ k ], { width, height, data } = painted[ k ], count = a.position.length / 3, place = new Float32Array( count * 3 ), faces = new Float32Array( count * 3 );
				for ( let v = 0; v < count; v ++ ) { place.set( move.at( a.position[ v * 3 ], a.position[ v * 3 + 1 ], a.position[ v * 3 + 2 ] ), v * 3 ); faces.set( move.way( a.normal[ v * 3 ], a.normal[ v * 3 + 1 ], a.normal[ v * 3 + 2 ] ), v * 3 ); }
				const rising = ( x, from, to ) => Math.min( 1, Math.max( 0, ( x - from ) / ( to - from ) ) );
				sets.push( { place, faces, index: a.index, paint: ( p, q, r, u, v, got ) => {

					const w = 1 - u - v, of = ( array, per, i ) => array[ p * per + i ] * w + array[ q * per + i ] * u + array[ r * per + i ] * v;
					const x = Math.floor( ( ( of( a.uv, 2, 0 ) % 1 ) + 1 ) % 1 * width ) % width, y = Math.min( height - 1, Math.max( 0, Math.floor( of( a.uv, 2, 1 ) * height ) ) ), o = ( y * width + x ) * 4;
					const age = Math.min( 1, Math.max( 0, of( a.tone, 4, 0 ) + 2 * ( data[ o + 2 ] - 0.5 ) * ( s.mottle ?? 0 ) ) ), light = of( a.tone, 4, 1 ), warm = of( a.tone, 4, 2 ), vein = data[ o + 1 ];
					for ( let c = 0; c < 3; c ++ ) {

						let g = s.ages[ 0 ][ c ];
						for ( let i = 1; i < 6; i ++ ) g += ( s.ages[ i ][ c ] - g ) * rising( age, STOPS[ i - 1 ], STOPS[ i ] );
						g *= light * ( 1 + warm * [ 0.3, 0.04, - 0.22 ][ c ] );
						got[ c ] = g * ( 1 + ( ( s.kind === 'sheet' ? s.vein?.[ c ] ?? 1 : [ 0.45, 0.42, 0.4 ][ c ] ) - 1 ) * vein );

					}
					got[ 3 ] = Math.min( 1, ( s.gloss ?? 0.6 ) + 0.1 );
					const n = [ 0, 1, 2 ].map( ( i ) => of( faces, 3, i ) ), up = n[ 1 ] < 0 ? - 1 : 1;
					for ( let i = 0; i < 3; i ++ ) got[ 4 + i ] = n[ i ] * up;

				} } );

			}

		};
		add( plant.mesh.arrays(), { at: ( ...p ) => p, way: ( ...n ) => n } );
		const { kinds, placed } = plant.mesh.repeats, parts = kinds.map( ( k ) => k.arrays() );
		for ( let i = 0; i < placed.length; i += 12 ) {

			const v = ( k ) => placed.get( i + k ), x = [ v( 3 ), v( 4 ), v( 5 ) ], y = [ v( 6 ), v( 7 ), v( 8 ) ], size = Math.hypot( ...x ), z = [ x[ 1 ] * y[ 2 ] - x[ 2 ] * y[ 1 ], x[ 2 ] * y[ 0 ] - x[ 0 ] * y[ 2 ], x[ 0 ] * y[ 1 ] - x[ 1 ] * y[ 0 ] ].map( ( q ) => q / size );
			add( parts[ v( 9 ) ], { at: ( a, b, c ) => [ 0, 1, 2 ].map( ( k ) => x[ k ] * a + y[ k ] * b + z[ k ] * c + v( k ) ), way: ( a, b, c ) => [ 0, 1, 2 ].map( ( k ) => ( x[ k ] * a + y[ k ] * b + z[ k ] * c ) / size ) } );

		}
		return sets;

	}

	async function bake( layer ) {

		const t0 = performance.now(), { wide } = layer, texel = wide / N, M = Math.round( N * MORE ), all = sheet( N + M ), span = wide + M * texel, { GROUND, LOOSE_GROUND } = await load( '../game/content/ground/index.ts' );
		let to, numbers;
		if ( layer.rock ) {

			const voxel = wide / 330, C = 64, top = Math.ceil( 1 / voxel ), under = Math.floor( - 1.7 / voxel ), many = Math.ceil( span / voxel ) + 2, windows = [];
			for ( let j = - 1; j < many; j += C ) for ( let i = - 1; i < many; i += C ) windows.push( [ i, j, under, C, C, top - under ] );
			const parts = await Promise.all( windows.map( ( window ) => ask( { layer, window, voxel } ) ) );
			for ( const m of parts ) if ( m ) {

				const count = m.position.length / 3, X = new Float32Array( count ), Y = new Float32Array( count ), H = new Float32Array( count );
				for ( let v = 0; v < count; v ++ ) { X[ v ] = m.position[ v * 3 ] / texel; Y[ v ] = m.position[ v * 3 + 1 ] / texel; H[ v ] = m.position[ v * 3 + 2 ]; }
				// (z looks out of the face: what is up here is across it there)
				draw( all, m.index, X, Y, H, skinned( m, ( x, y, z ) => [ x, z, y ] ), false );

			}
			for ( let i = 0; i < all.high.length; i ++ ) if ( all.high[ i ] < - 1e8 ) { all.high[ i ] = - 1.7; all.data.set( [ 0.05, 0.045, 0.04, 0.9, 0, 1, 0 ], i * 7 ); }
			to = closed( all, 0.03 );
			numbers = GROUND[ layer.rock ].grain;

		} else {

			const { n, floor } = await floorOf( layer ), step = wide / 1100, box = [ 0, span + step, 0, span + step ], laid = floor.stones( [ - 0.6, span + 0.6, - 0.6, span + 0.6 ] ), T = 0.5, tiles = [];
			for ( let x = 0; x < box[ 1 ]; x += T ) for ( let z = 0; z < box[ 3 ]; z += T ) { const b = [ x, x + T + step, z, z + T + step ]; tiles.push( { layer, box: b, voxel: step, laid: laid.filter( ( s ) => { const r = 3 * Math.max( s.half[ 0 ], s.half[ 2 ] ) + 0.5; return s.x > b[ 0 ] - r && s.x < b[ 1 ] + r && s.z > b[ 2 ] - r && s.z < b[ 3 ] + r; } ) } ); }
			for ( const m of await Promise.all( tiles.map( ask ) ) ) {

				const count = m.position.length / 3, X = new Float32Array( count ), Y = new Float32Array( count ), H = new Float32Array( count );
				for ( let v = 0; v < count; v ++ ) { X[ v ] = m.position[ v * 3 ] / texel; Y[ v ] = m.position[ v * 3 + 2 ] / texel; H[ v ] = m.position[ v * 3 + 1 ] - 5; }
				draw( all, m.index, X, Y, H, skinned( m ), false );

			}
			for ( let i = 0; i < all.high.length; i ++ ) if ( all.high[ i ] < - 1e8 ) { all.high[ i ] = 0; all.data.set( all.data.subarray( 7 * Math.max( 0, i - 1 ), 7 * Math.max( 0, i - 1 ) + 7 ), i * 7 ); }
			const before = all.high;
			to = closed( all, 0.06 );
			const under = to.high.slice(), highAt = ( x, z ) => under[ ( ( Math.floor( z / texel ) % N ) + N ) % N * N + ( ( Math.floor( x / texel ) % N ) + N ) % N ];
			const mine = laid.filter( ( s ) => s.x >= 0 && s.x < wide && s.z >= 0 && s.z < wide ), used = [ ...new Set( mine.map( ( s ) => `${ s.set }-${ s.length }-${ s.which }` ) ) ], grown = new Map( await Promise.all( used.map( async ( s ) => [ s, await ask( { layer, stone: s.split( '-' ).map( Number ) } ) ] ) ) );
			for ( const s of mine ) {

				const m = grown.get( `${ s.set }-${ s.length }-${ s.which }` ), count = m.position.length / 3, X = new Float32Array( count ), Y = new Float32Array( count ), H = new Float32Array( count ), c = Math.cos( s.turn ), q = Math.sin( s.turn ), up = highAt( s.x, s.z ) - before[ Math.floor( s.z / texel ) * ( N + M ) + Math.floor( s.x / texel ) ];
				// (turned about its height, then leaned over)
				const [ lx, lz ] = s.lean, way = ( x, y, z ) => { const a = c * x + q * z, b = - q * x + c * z; return [ a + lx * y, y - lx * a - lz * b, b + lz * y ]; };
				for ( let v = 0; v < count; v ++ ) { const [ x, y, z ] = way( m.position[ v * 3 ], m.position[ v * 3 + 1 ], m.position[ v * 3 + 2 ] ); X[ v ] = ( s.x + x * s.scale ) / texel; Y[ v ] = ( s.z + z * s.scale ) / texel; H[ v ] = s.y - 5 + up + y * s.scale; }
				draw( to, m.index, X, Y, H, skinned( m, way ), true );

			}
			for ( const [ name, each ] of Object.entries( layer.plants ?? {} ) ) {

				const kinds = await Promise.all( [ 1, 2, 3, 4 ].map( ( s ) => plantOf( name, s ) ) );
				let r = 77;
				const lot = () => ( r = ( Math.imul( r, 1664525 ) + 1013904223 ) >>> 0 ) / 4294967296;
				for ( let k = 0; k < Math.round( each * wide * wide ); k ++ ) {

					const px = lot() * wide, pz = lot() * wide, t = lot() * 6.2831853, c = Math.cos( t ), q = Math.sin( t ), size = 0.8 + 0.5 * lot(), y0 = highAt( px, pz ) - 0.01;
					for ( const s of kinds[ Math.floor( lot() * 4 ) ] ) {

						const count = s.place.length / 3, X = new Float32Array( count ), Y = new Float32Array( count ), H = new Float32Array( count );
						for ( let v = 0; v < count; v ++ ) { const x = s.place[ v * 3 ] * size, z = s.place[ v * 3 + 2 ] * size; X[ v ] = ( px + c * x + q * z ) / texel; Y[ v ] = ( pz - q * x + c * z ) / texel; H[ v ] = y0 + s.place[ v * 3 + 1 ] * size; }
						draw( to, s.index, X, Y, H, ( a, b, d, u, v, got ) => { s.paint( a, b, d, u, v, got ); const x = got[ 4 ], z = got[ 6 ]; got[ 4 ] = c * x + q * z; got[ 6 ] = - q * x + c * z; }, true );

					}

				}

			}
			numbers = ( n.surfaces.find( ( s ) => s.name === layer.grain ) ?? LOOSE_GROUND.surfaces[ 0 ] ).grain;

		}

		// how open each place is: how high the sky's edge stands round it
		const S = SIDE, H = new Float32Array( S * S ), cell = wide / S;
		for ( let j = 0; j < S; j ++ ) for ( let i = 0; i < S; i ++ ) { let h = 0; for ( let k = 0; k < FINE * FINE; k ++ ) h += to.high[ ( j * FINE + ( k >> 1 ) ) * N + i * FINE + ( k & 1 ) ]; H[ j * S + i ] = h / FINE / FINE; }
		const sorted = Float32Array.from( { length: 8192 }, ( _, k ) => H[ Math.floor( ( k + 0.5 ) / 8192 * S * S ) ] ).sort(), low = sorted[ 8 ], high = sorted[ 8183 ], open = new Float32Array( S * S ), ways = 12, reach = Math.min( S / 6, 0.5 / cell );
		for ( let j = 0; j < S; j ++ ) for ( let i = 0; i < S; i ++ ) {

			let sum = 0;
			for ( let w = 0; w < ways; w ++ ) {

				const a = ( w + ( i * 7 + j * 13 ) % 4 / 4 ) / ways * 6.2831853, c = Math.cos( a ), s = Math.sin( a );
				let most = 0;
				for ( let d = 1.2; d < reach; d *= 1.5 ) most = Math.max( most, ( H[ ( ( Math.round( j + s * d ) + S ) % S ) * S + ( Math.round( i + c * d ) + S ) % S ] - H[ j * S + i ] ) / ( d * cell ) );
				sum += 1 / ( 1 + most * most );

			}
			open[ j * S + i ] = sum / ways;

		}
		// both pictures, and each half of them; where what is one spot faces many ways, it is rougher ( Toksvig, Mipmapping Normal Maps, 2005 )
		const levels = [], shapes = [];
		let side = N, now = new Float32Array( N * N * 10 );
		for ( let o = 0; o < N * N; o ++ ) {

			const d = to.data, l = Math.hypot( d[ o * 7 + 4 ], d[ o * 7 + 5 ], d[ o * 7 + 6 ] ) || 1, q = Math.floor( Math.floor( o / N ) / FINE ) * S + Math.floor( ( o % N ) / FINE );
			now.set( [ d[ o * 7 ], d[ o * 7 + 1 ], d[ o * 7 + 2 ], ( to.high[ o ] - low ) / ( high - low ), d[ o * 7 + 4 ] / l, d[ o * 7 + 6 ] / l, Math.max( 0, d[ o * 7 + 5 ] / l ), d[ o * 7 + 3 ] ** 2, open[ q ], 0 ], o * 10 );

		}
		const byte = ( v ) => Math.round( Math.min( 1, Math.max( 0, v ) ) * 255 );
		for ( ;; ) {

			if ( side <= SIDE ) {

				const colour = new Uint8Array( side * side * 4 ), shape = new Uint8Array( side * side * 4 );
				for ( let o = 0; o < side * side; o ++ ) {

					const p = now.subarray( o * 10, o * 10 + 10 ), l = Math.max( 0.2, Math.hypot( p[ 4 ], p[ 5 ], p[ 6 ] ) ), spread = Math.min( 0.5, ( 1 - l ) / l );
					colour.set( [ byte( Math.sqrt( p[ 0 ] ) ), byte( Math.sqrt( p[ 1 ] ) ), byte( Math.sqrt( p[ 2 ] ) ), byte( p[ 3 ] ) ], o * 4 );
					shape.set( [ byte( p[ 4 ] * 0.5 + 0.5 ), byte( p[ 5 ] * 0.5 + 0.5 ), byte( Math.sqrt( Math.min( 1, p[ 7 ] + spread ) ) ), byte( p[ 8 ] ) ], o * 4 );

				}
				levels.push( colour );
				shapes.push( shape );

			}
			if ( side === 1 ) break;
			const half = side / 2, next = new Float32Array( half * half * 10 );
			for ( let j = 0; j < half; j ++ ) for ( let i = 0; i < half; i ++ ) for ( let k = 0; k < 10; k ++ ) next[ ( j * half + i ) * 10 + k ] = ( now[ ( 2 * j * side + 2 * i ) * 10 + k ] + now[ ( 2 * j * side + 2 * i + 1 ) * 10 + k ] + now[ ( ( 2 * j + 1 ) * side + 2 * i ) * 10 + k ] + now[ ( ( 2 * j + 1 ) * side + 2 * i + 1 ) * 10 + k ] ) / 4;
			now = next;
			side = half;

		}
		const mean = levels[ levels.length - 1 ].slice( 0, 3 ), { growGrain } = await load( 'render/ground/Grain.ts' ), g = growGrain( numbers, 3 ), grains = [];
		{

			const T = g.texels, k = T / GRAIN, at = ( i, j ) => g.height[ ( ( j + T ) % T ) * T + ( i + T ) % T ], most = g.height.reduce( ( a, b ) => Math.max( a, b ), - 1e9 ), least = g.height.reduce( ( a, b ) => Math.min( a, b ), 1e9 );
			let s = GRAIN, d = new Float32Array( s * s * 4 );
			for ( let j = 0; j < s; j ++ ) for ( let i = 0; i < s; i ++ ) { const x = i * k, y = j * k, e = g.side / T * 2, gx = ( at( x + 1, y ) - at( x - 1, y ) ) / e, gy = ( at( x, y + 1 ) - at( x, y - 1 ) ) / e, l = Math.hypot( gx, gy, 1 ); d.set( [ - gx / l * 0.5 + 0.5, - gy / l * 0.5 + 0.5, g.tone[ y * T + x ] / 2, ( at( x, y ) - least ) / ( most - least ) ], ( j * s + i ) * 4 ); }
			for ( ;; ) {

				grains.push( Uint8Array.from( d, byte ) );
				if ( s === 1 ) break;
				const h = s / 2, n = new Float32Array( h * h * 4 );
				for ( let j = 0; j < h; j ++ ) for ( let i = 0; i < h; i ++ ) for ( let q = 0; q < 4; q ++ ) n[ ( j * h + i ) * 4 + q ] = ( d[ ( 2 * j * s + 2 * i ) * 4 + q ] + d[ ( 2 * j * s + 2 * i + 1 ) * 4 + q ] + d[ ( ( 2 * j + 1 ) * s + 2 * i ) * 4 + q ] + d[ ( ( 2 * j + 1 ) * s + 2 * i + 1 ) * 4 + q ] ) / 4;
				d = n;
				s = h;

			}

		}
		const told = { name: layer.name, wide, high: high - low, middle: ( sorted[ 4096 ] - low ) / ( high - low ), grain: g.side, mean: Array.from( mean, ( v ) => + ( ( v / 255 ) ** 2 ).toFixed( 4 ) ) };
		writeFileSync( path.join( out, `${ layer.name }.bin` ), Buffer.concat( [ ...levels, ...shapes, ...grains ] ) );
		writeFileSync( path.join( out, `${ layer.name }.json` ), JSON.stringify( told ) );
		console.log( JSON.stringify( told ), `${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );

	}
	const failed = [];
	for ( const layer of LAYERS ) if ( ! only || only.includes( layer.name ) ) await bake( layer ).catch( ( e ) => { console.log( layer.name, e.stack ); failed.push( layer.name ); } );
	writeFileSync( path.join( out, 'surfaces.json' ), JSON.stringify( { side: SIDE, grain: GRAIN, layers: LAYERS.flatMap( ( l ) => { try { return [ JSON.parse( readFileSync( path.join( out, `${ l.name }.json` ), 'utf8' ) ) ]; } catch { return []; } } ) } ) );
	await Promise.all( pool.map( ( w ) => w.terminate() ) );
	process.exit( failed.length ? 1 : 0 );

}
