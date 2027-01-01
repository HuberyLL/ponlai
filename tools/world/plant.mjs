#!/usr/bin/env node
// Plants a cooked world: node tools/world/plant.mjs <world> [--threads=12] [--only=x0,z0,x1,z1;...]
//
// Reads the ground of artifacts/world/<world>/ and works out from it what a place is like: how open to the sky, how deep in the
// wood, how wet ( above.bin, what the page shades by, too ), how steep, how near a river. packages/world/things/growth.ts says
// what grows there, and where buildings stand with what is beside them: nothing grows in those. Writes above.bin, things.bin and things.list ( packages/world/things/format.ts ). Needs no graphics card.
// With --only nothing stands but in these areas; an empty one leaves the land bare. The woods are on the map all the same, and
// the page paints the ground of them as their crowns from afar ( `crowned` in world.json ): for a world too large to plant.
import '../kit/qos.mjs';
import { closeSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), load = ( file ) => import( `${ root }/packages/world/${ file }` );
const { ACROSS, BEFORE, bytesOf, MAP, numbered, readTiles, riseOf, sideOf, VERTEX } = await load( 'land/format.ts' ), { riversNear } = await load( 'land/rivers.ts' ), { CELL, CROWDS, LEAST, MOST, ONE } = await load( 'things/format.ts' ), { HOUSES, SORTS } = await load( 'things/growth.ts' );
const ramp = ( v, none, all ) => { const t = Math.min( 1, Math.max( 0, ( v - none ) / ( all - none ) ) ); return t * t * ( 3 - 2 * t ); };
const mixed = ( h ) => { h = Math.imul( h ^ h >>> 15, 2246822519 ); h = Math.imul( h ^ h >>> 13, 3266489917 ); return ( h ^ h >>> 16 ) >>> 0; }, lot = ( i, j, k ) => mixed( Math.imul( i, 1597334677 ) ^ Math.imul( j, 3812015801 ) ^ Math.imul( k, 668265263 ) ) / 4294967296;
const mess = ( x, z ) => { const i = Math.floor( x ), j = Math.floor( z ), f = x - i, g = z - j, u = f * f * ( 3 - 2 * f ), v = g * g * ( 3 - 2 * g ), at = ( a, b ) => lot( i + a, j + b, 9 ); return ( at( 0, 0 ) * ( 1 - u ) + at( 1, 0 ) * u ) * ( 1 - v ) + ( at( 0, 1 ) * ( 1 - u ) + at( 1, 1 ) * u ) * v; };
const wander = ( x, z, long ) => mess( x / long, z / long ) * 0.55 + mess( x / long * 2.13 + 17.3, z / long * 2.13 ) * 0.3 + mess( x / long * 4.7 + 5.1, z / long * 4.7 ) * 0.15;

if ( ! isMainThread ) {

	const { dir, size, sea, above, kinds, /** how far each thing reaches, metres */ reach } = workerData, half = size / 2, list = readTiles( new Float64Array( new Uint8Array( readFileSync( path.join( dir, 'tiles.list' ) ) ).buffer ) ), rivers = new Float32Array( new Uint8Array( readFileSync( path.join( dir, 'rivers.bin' ) ) ).buffer ), file = openSync( path.join( dir, 'tiles.bin' ), 'r' );
	const known = new Map( list.map( ( t ) => [ `${ t.level } ${ t.i } ${ t.j }`, t ] ) ), map = new Uint8Array( above );
	const seen = ( x, z, k ) => { const u = Math.min( MAP - 1.001, Math.max( 0, ( x + half ) / size * MAP - 0.5 ) ), v = Math.min( MAP - 1.001, Math.max( 0, ( z + half ) / size * MAP - 0.5 ) ), i = Math.floor( u ), j = Math.floor( v ), f = u - i, g = v - j, at = ( a, b ) => map[ ( ( j + b ) * MAP + i + a ) * 4 + k ] / 255; return ( at( 0, 0 ) * ( 1 - f ) + at( 1, 0 ) * f ) * ( 1 - g ) + ( at( 0, 1 ) * ( 1 - f ) + at( 1, 1 ) * f ) * g; };
	const G = 0.5, HEM = 4, W = CELL / G + 2 * HEM;

	/** The top of the ground in and round a cell, every half metre: its height, and what it is there. */
	function groundOf( x0, z0 ) {

		const high = new Float32Array( W * W ).fill( - 1e9 ), bare = new Float32Array( W * W );
		const under = ( level, i, j ) => {

			const t = known.get( `${ level } ${ i } ${ j }` ), side = sideOf( level ), tx = i * side - half, tz = j * side - half;
			if ( ! t || tx > x0 + CELL + HEM * G || tz > z0 + CELL + HEM * G || tx + side < x0 - HEM * G || tz + side < z0 - HEM * G ) return;
			if ( level > 0 && known.has( `${ level - 1 } ${ i * 2 } ${ j * 2 }` ) ) { for ( let k = 0; k < 4; k ++ ) under( level - 1, i * 2 + ( k & 1 ), j * 2 + ( k >> 1 ) ); return; }
			const bytes = Buffer.alloc( bytesOf( t ) );
			readSync( file, bytes, 0, bytes.length, t.at );
			const d = new Uint32Array( bytes.buffer, bytes.byteOffset, t.vertices * VERTEX ), q = numbered( t, new Uint16Array( bytes.buffer, bytes.byteOffset + t.vertices * VERTEX * 4, t.quads * 4 ) ), step = side / ACROSS, rise = riseOf( t );
			const X = ( v ) => ( ( ( d[ v * VERTEX ] & 0xffff ) - BEFORE ) * step + tx - x0 ) / G + HEM - 0.5, Z = ( v ) => ( ( ( d[ v * VERTEX + 1 ] & 0xffff ) - BEFORE ) * step + tz - z0 ) / G + HEM - 0.5, Y = ( v ) => t.base + ( d[ v * VERTEX ] >>> 16 ) * rise, L = ( v ) => ( d[ v * VERTEX + 2 ] >>> 16 & 255 ) / 255;
			for ( let k = 0; k < q.length; k += 4 ) for ( const [ a, b, c ] of [ [ q[ k ], q[ k + 1 ], q[ k + 2 ] ], [ q[ k ], q[ k + 2 ], q[ k + 3 ] ] ] ) {

				const ax = X( a ), az = Z( a ), bx = X( b ) - ax, bz = Z( b ) - az, cx = X( c ) - ax, cz = Z( c ) - az, e = bx * cz - bz * cx;
				if ( Math.abs( e ) < 1e-7 ) continue;
				const i0 = Math.max( 0, Math.ceil( ax + Math.min( 0, bx, cx ) ) ), i1 = Math.min( W - 1, Math.floor( ax + Math.max( 0, bx, cx ) ) ), j0 = Math.max( 0, Math.ceil( az + Math.min( 0, bz, cz ) ) ), j1 = Math.min( W - 1, Math.floor( az + Math.max( 0, bz, cz ) ) );
				for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

					const u = ( ( i - ax ) * cz - ( j - az ) * cx ) / e, v = ( bx * ( j - az ) - bz * ( i - ax ) ) / e;
					if ( u < - 1e-4 || v < - 1e-4 || u + v > 1.0001 ) continue;
					const y = Y( a ) + ( Y( b ) - Y( a ) ) * u + ( Y( c ) - Y( a ) ) * v, o = j * W + i;
					if ( y > high[ o ] ) { high[ o ] = y; bare[ o ] = 1 - ( L( a ) + ( L( b ) - L( a ) ) * u + ( L( c ) - L( a ) ) * v ); }

				}

			}

		};
		const n = Math.round( size / sideOf( 5 ) );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) under( 5, i, j );
		return { high, bare };

	}

	let houses = [];
	/** Whether a place lies in a building or nearer to it than so many metres. */
	const housed = ( x, z, clear, before = 0 ) => houses.some( ( h ) => { const dx = x - h.x, dz = z - h.z, c = Math.cos( h.turn ), s = Math.sin( h.turn ), v = dx * s + dz * c; return Math.abs( dx * c - dz * s ) < h.half[ 0 ] + clear && v > - h.half[ 1 ] - clear && v < h.half[ 1 ] + clear + ( before && Math.max( 7, before * h.half[ 0 ] ) ); } );
	/** Whether what stands beside a building would be under something that reaches so far, metres. */
	const covers = ( x, z, far ) => houses.some( ( h ) => h.those.some( ( t, k ) => k > 0 && ( x - t.x ) ** 2 + ( z - t.z ) ** 2 < ( far + reach[ t.thing ] ) ** 2 ) );
	parentPort.on( 'message', ( { i: ci, j: cj, under, stand } ) => {

		if ( stand ) { houses = stand; return; }
		// ( how high the ground is under a building that is still to stand )
		if ( under ) {

			const { high } = groundOf( under.x - CELL / 2, under.z - CELL / 2 );
			houses = [ under ];
			let low = Infinity, most = - Infinity;
			for ( let j = 0; j < W; j ++ ) for ( let i = 0; i < W; i ++ ) if ( housed( under.x - CELL / 2 + ( i - HEM + 0.5 ) * G, under.z - CELL / 2 + ( j - HEM + 0.5 ) * G, 0.4 ) ) { low = Math.min( low, high[ j * W + i ] ); most = Math.max( most, high[ j * W + i ] ); }
			parentPort.postMessage( { low, most } );
			return;

		}

		const x0 = ci * CELL - half, z0 = cj * CELL - half, { high, bare } = groundOf( x0, z0 ), near = riversNear( rivers, x0, z0, x0 + CELL, z0 + CELL, 12 ), by = {}, crowds = Array.from( { length: CROWDS }, () => [] ), bytes = new ArrayBuffer( ONE * 4 ), f = new Float32Array( bytes ), u = new Uint32Array( bytes );
		const at = ( x, z ) => { const a = Math.min( W - 1.001, Math.max( 0, ( x - x0 ) / G + HEM - 0.5 ) ), b = Math.min( W - 1.001, Math.max( 0, ( z - z0 ) / G + HEM - 0.5 ) ), i = Math.floor( a ), j = Math.floor( b ), p = a - i, q = b - j, o = j * W + i; return ( high[ o ] * ( 1 - p ) + high[ o + 1 ] * p ) * ( 1 - q ) + ( high[ o + W ] * ( 1 - p ) + high[ o + W + 1 ] * p ) * q; };
		for ( const h of houses ) for ( const one of h.those ) if ( one.x >= x0 && one.z >= z0 && one.x < x0 + CELL && one.z < z0 + CELL ) {

			f.set( [ one.x, one.y ?? at( one.x, one.z ) - 0.01, one.z ] );
			u[ 3 ] = one.thing | one.turn << 8 | Math.round( ( 1 - LEAST ) / ( MOST - LEAST ) * 255 ) << 16;
			u[ 4 ] = 128 | 128 << 8;
			crowds[ one.crowd ].push( ...u );

		}
		SORTS.forEach( ( sort, s ) => {

			const w = sort.apart, spot = ( i, j ) => [ ( i + 0.08 + 0.84 * lot( i, j, s * 8 + 1 ) ) * w, ( j + 0.08 + 0.84 * lot( i, j, s * 8 + 2 ) ) * w, lot( i, j, s * 8 + 3 ) ];
			for ( let j = Math.floor( z0 / w ); j * w < z0 + CELL; j ++ ) for ( let i = Math.floor( x0 / w ); i * w < x0 + CELL; i ++ ) {

				const [ x, z, mine ] = spot( i, j );
				if ( x < x0 || z < z0 || x >= x0 + CELL || z >= z0 + CELL ) continue;
				let gives = false;
				for ( let b = - 1; b <= 1 && ! gives; b ++ ) for ( let a = - 1; a <= 1; a ++ ) if ( a || b ) { const [ ox, oz, other ] = spot( i + a, j + b ); if ( other > mine && ( ox - x ) ** 2 + ( oz - z ) ** 2 < ( w * 0.72 ) ** 2 ) { gives = true; break; } }
				if ( gives || housed( x, z, HOUSES.clear[ sort.crowd === 0 ? 1 : 0 ], sort.crowd === 2 ? 0 : HOUSES.court ) ) continue;
				const y = at( x, z );
				if ( y < sea - 6 || y < - 1e8 ) continue;
				const e = 1.2, gx = ( at( x + e, z ) - at( x - e, z ) ) / ( 2 * e ), gz = ( at( x, z + e ) - at( x, z - e ) ) / ( 2 * e ), up = 1 / Math.sqrt( 1 + gx * gx + gz * gz ), o = Math.round( ( z - z0 ) / G + HEM - 0.5 ) * W + Math.round( ( x - x0 ) / G + HEM - 0.5 );
				near( x, z, by );
				// ( steep ground above it, some metres uphill, has something to let fall )
				const l = Math.hypot( gx, gz ) || 1, hx = x + gx / l * 2.5, hz = z + gz / l * 2.5, rise = ( at( hx + gx / l, hz + gz / l ) - at( hx, hz ) );
				const p = { x, y, z, over: y - sea, up, wood: seen( x, z, 1 ), wet: seen( x, z, 2 ), river: by.far < Infinity ? by.far - by.half : 99, bare: Math.max( ramp( up, 0.74, 0.62 ), bare[ o ] * ramp( up, 0.93, 0.84 ) ), scree: ramp( rise, 0.9, 1.7 ) * ramp( up, 0.7, 0.8 ), broad: wander( x + 900, z, 210 ), close: wander( x, z + 400, 26 ) };
				let left = lot( i, j, s * 8 + 4 );
				for ( const k of sort.kinds ) {

					const much = k.much( p );
					if ( left >= much ) { left -= much; continue; }
					const of = kinds[ k.kind ], q = lot( i, j, s * 8 + 5 ), size = k.size ?? [ 0.8, 1.2 ], large = size[ 0 ] + ( size[ 1 ] - size[ 0 ] ) * q, turn = Math.floor( lot( i, j, s * 8 + 6 ) * 256 ), lean = Number( k.lies ?? 0 );
					const thing = of[ Math.floor( lot( i, j, s * 8 + 7 ) * of.length ) ];
					if ( covers( x, z, reach[ thing ] * large ) ) break;
					f[ 0 ] = x; f[ 1 ] = y - ( ( k.sunk ?? 0 ) + ( k.foot ?? 0 ) * Math.min( 1.2, Math.hypot( gx, gz ) * ( 1 - lean ) ) ) * large; f[ 2 ] = z;
					u[ 3 ] = thing | turn << 8 | Math.round( ( large - LEAST ) / ( MOST - LEAST ) * 255 ) << 16 | ( Math.floor( mine * 256 ) << 24 );
					const nx = - gx * up * lean, nz = - gz * up * lean;
					u[ 4 ] = Math.round( ( nx * 0.5 + 0.5 ) * 255 ) | Math.round( ( nz * 0.5 + 0.5 ) * 255 ) << 8 | Math.round( p.wood * 255 ) << 16;
					crowds[ sort.crowd ].push( ...u );
					break;

				}

			}

		} );
		parentPort.postMessage( { i: ci, j: cj, crowds: crowds.map( ( c ) => Uint32Array.from( c ) ) } );

	} );
	parentPort.on( 'close', () => closeSync( file ) );

} else {

	const args = process.argv.slice( 2 ), name = args.find( ( a ) => ! a.startsWith( '--' ) ), given = Object.fromEntries( args.filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => a.slice( 2 ).split( '=' ) ) );
	if ( ! name || given.help !== undefined ) { console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 9 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) ); process.exit( 0 ); }
	const t0 = performance.now(), dir = path.join( root, 'artifacts/world', name ), cooked = JSON.parse( readFileSync( path.join( dir, 'world.json' ), 'utf8' ) ), maps = new Float32Array( new Uint8Array( readFileSync( path.join( dir, 'maps.bin' ) ) ).buffer ), { size } = cooked, sea = cooked.sea ?? - 1e4, metres = size / MAP;
	const height = maps.subarray( 0, MAP * MAP ), flow = maps.subarray( MAP * MAP, 2 * MAP * MAP ), climate = cooked.climate ? maps.subarray( 3 * MAP * MAP ) : null, above = new SharedArrayBuffer( MAP * MAP * 4 ), map = new Uint8Array( above ), high = ( i, j ) => height[ Math.min( MAP - 1, Math.max( 0, j ) ) * MAP + Math.min( MAP - 1, Math.max( 0, i ) ) ];
	// how much of the sky the land leaves open, every other place of the map
	const H = MAP / 2, open = new Float32Array( H * H ), ways = Array.from( { length: 16 }, ( _, w ) => { const a = ( w + 0.5 ) / 16 * 2 * Math.PI, out = []; for ( let far = 1.5; far < 260; far *= 1.32 ) out.push( [ Math.round( Math.cos( a ) * far ), Math.round( Math.sin( a ) * far ), 1 / ( far * metres ) ] ); return out; } );
	for ( let j = 0; j < H; j ++ ) for ( let i = 0; i < H; i ++ ) { const y = high( i * 2, j * 2 ); let sum = 0; for ( const way of ways ) { let most = 0; for ( const [ a, b, k ] of way ) most = Math.max( most, ( high( i * 2 + a, j * 2 + b ) - y ) * k ); sum += 1 / ( 1 + most * most ); } open[ j * H + i ] = sum / 16; }
	// ( no tree stands higher than this: as high as the snow lets it. And a wide land has its wooded and its open parts )
	const trees = cooked.snow ? [ 0.8 * cooked.snow, 0.5 * cooked.snow ] : [ 480, 300 ], wide = cooked.climate;
	const byte = ( v ) => Math.round( Math.min( 1, Math.max( 0, v ) ) * 255 );
	const areas = given.only === undefined ? null : given.only.split( ';' ).filter( Boolean ).map( ( a ) => a.split( ',' ).map( Number ) ), planted = ( x0, z0, x1, z1 ) => ! areas || areas.some( ( a ) => x0 < a[ 2 ] && x1 > a[ 0 ] && z0 < a[ 3 ] && z1 > a[ 1 ] );
	for ( let j = 0; j < MAP; j ++ ) for ( let i = 0; i < MAP; i ++ ) {

		const o = j * MAP + i, x = i * metres, z = j * metres, steep = Math.hypot( high( i + 1, j ) - high( i - 1, j ), high( i, j + 1 ) - high( i, j - 1 ) ) / ( 2 * metres ), over = height[ o ] - sea;
		const wet = Math.min( 1, Math.max( 0, Math.log2( Math.max( 1, flow[ o ] / 900 / ( 0.03 + steep ) ) ) / 14 ) );
		// woods come in stretches with open land between; they like the damp and the slopes, and keep from the sea and from the heights
		// ( and in them are glades, where an old tree has fallen: the sun comes in there )
		const glade = ramp( mess( x / 31 + 3.3, z / 31 + 8.1 ) * 0.75 + mess( x / 12, z / 12 + 5.7 ) * 0.25, 0.27, 0.4 ), wood = ( 0.2 + 0.8 * glade ) * ramp( mess( x / 520, z / 520 ) * 0.46 + mess( x / 210 + 31.7, z / 210 ) * 0.34 + mess( x / 74 + 7.9, z / 74 ) * 0.2 + 0.22 * ( wet - 0.4 ) + 0.12 * ramp( steep, 0.12, 0.45 ) + ( wide ? 0.55 * ( mess( x / 4300 + 11.9, z / 4300 ) - 0.3 ) : 0 ), 0.44, 0.58 ) * ( climate ? ramp( climate[ o ] < 0.5 ? 0.5 - climate[ o ] : ( climate[ o ] - 0.5 ) * 5 / 3, 0.22, 0.06 ) : 1 ) * ramp( over, 3.2, 7 ) * ramp( steep, 1.3, 0.85 ) * ramp( over, ...trees );
		map.set( [ byte( open[ Math.min( H - 1, j >> 1 ) * H + Math.min( H - 1, i >> 1 ) ] ), byte( wood ), byte( wet ), byte( climate ? climate[ o ] : 0.5 ) ], o * 4 );

	}
	writeFileSync( path.join( dir, 'above.bin' ), map );
	if ( cooked.crowned !== ( areas ? true : undefined ) ) writeFileSync( path.join( dir, 'world.json' ), JSON.stringify( { ...cooked, crowned: areas ? true : undefined }, null, '\t' ) );
	const { things } = JSON.parse( readFileSync( path.join( root, 'artifacts/world/things/things.json' ), 'utf8' ) ), kinds = {};
	for ( const sort of SORTS ) for ( const { kind } of sort.kinds ) { kinds[ kind ] = things.flatMap( ( t, k ) => t.name.replace( /-\d+$/, '' ) === kind ? [ k ] : [] ); if ( kinds[ kind ].length === 0 ) console.log( `nothing built is a '${ kind }'` ); }
	/** Every worker takes the next of a list when it is done with one. */
	const hands = Array.from( { length: Number( given.threads ?? 12 ) }, () => new Worker( new URL( import.meta.url ), { workerData: { dir, size, sea, above, reach: things.map( ( t ) => t.ball[ 3 ] ), kinds: Object.fromEntries( Object.entries( kinds ).filter( ( [ , k ] ) => k.length ) ) } } ) );
	const each = ( todo, take ) => Promise.all( hands.map( ( w ) => new Promise( ( done, fail ) => {

		const heard = ( said ) => { take( said, now ); next(); };
		let now;
		const next = () => { now = todo.pop(); if ( now ) w.postMessage( now ); else { w.off( 'message', heard ); done(); } };
		w.on( 'message', heard );
		w.once( 'error', fail );
		next();

	} ) ) );
	const houses = await settled();
	console.log( houses.map( ( h ) => `${ h.kind } at ${ h.x.toFixed( 0 ) } ${ h.z.toFixed( 0 ) }, ${ h.y.toFixed( 1 ) } m high, turned ${ h.turn.toFixed( 2 ) }, on land that falls ${ h.falls.toFixed( 1 ) } m` ).join( '\n' ) );
	for ( const w of hands ) w.postMessage( { stand: houses } );
	const N = size / CELL, todo = Array.from( { length: N * N }, ( _, k ) => ( { i: k % N, j: Math.floor( k / N ) } ) ).filter( ( { i, j } ) => planted( i * CELL - size / 2, j * CELL - size / 2, ( i + 1 ) * CELL - size / 2, ( j + 1 ) * CELL - size / 2 ) ), got = Array.from( { length: CROWDS }, () => [] );
	await each( todo, ( { i, j, crowds } ) => crowds.forEach( ( c, k ) => { if ( c.length ) got[ k ].push( { i, j, c } ); } ) );
	await Promise.all( hands.map( ( w ) => w.terminate() ) );
	const list = [], parts = [], many = new Array( things.length ).fill( 0 );
	let first = 0;
	got.forEach( ( cells, k ) => cells.sort( ( a, b ) => a.j - b.j || a.i - b.i ).forEach( ( { i, j, c } ) => { list.push( i, j, k, first, c.length / ONE ); parts.push( Buffer.from( c.buffer ) ); first += c.length / ONE; for ( let o = 3; o < c.length; o += ONE ) many[ c[ o ] & 255 ] ++; } ) );
	/** Where the buildings stand, each with all that stands by it ( growth.ts `HOUSES` ). */
	async function settled() {

		const { apart, tries, falls, kinds: all } = HOUSES, found = [], n = Math.floor( size / apart ), of = ( name ) => things.findIndex( ( t ) => t.kind === name && t.made ), known = all.filter( ( k ) => of( k.kind ) >= 0 );
		const ground = ( x, z ) => { const a = ( x / size + 0.5 ) * MAP - 0.5, b = ( z / size + 0.5 ) * MAP - 0.5, i = Math.floor( a ), j = Math.floor( b ), p = a - i, q = b - j; return ( high( i, j ) * ( 1 - p ) + high( i + 1, j ) * p ) * ( 1 - q ) + ( high( i, j + 1 ) * ( 1 - p ) + high( i + 1, j + 1 ) * p ) * q; };
		if ( known.length ) for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			// ( a building stands only where all that may stand in its square is asked for )
			if ( ! planted( i * apart - size / 2, j * apart - size / 2, ( i + 1 ) * apart - size / 2, ( j + 1 ) * apart - size / 2 ) ) continue;
			const { kind, beside } = known[ Math.floor( lot( i, j, 201 ) * known.length ) ], { half } = things[ of( kind ) ];
			let best = null;
			for ( let k = 0; k < tries; k ++ ) {

				const x = ( i + 0.1 + 0.8 * lot( i, j, 210 + k * 2 ) ) * apart - size / 2, z = ( j + 0.1 + 0.8 * lot( i, j, 211 + k * 2 ) ) * apart - size / 2, y = ground( x, z );
				if ( y < sea + 4 ) continue;
				const dx = ground( x - 45, z ) - ground( x + 45, z ), dz = ground( x, z - 45 ) - ground( x, z + 45 ), turn = ( Math.round( Math.atan2( dx, dz ) / 2 / Math.PI * 256 ) & 255 ), a = turn / 256 * 2 * Math.PI, c = Math.cos( a ), s = Math.sin( a );
				let low = Infinity, most = - Infinity, water = false;
				for ( let u = - 1; u <= 1; u += 0.25 ) for ( let v = - 1; v <= 1.5; v += 0.5 ) {

					const px = x + c * u * half[ 0 ] + s * v * half[ 1 ], pz = z - s * u * half[ 0 ] + c * v * half[ 1 ], h = ground( px, pz );
					low = Math.min( low, h ); most = Math.max( most, h );
					if ( flow[ Math.min( MAP - 1, Math.floor( ( pz / size + 0.5 ) * MAP ) ) * MAP + Math.min( MAP - 1, Math.floor( ( px / size + 0.5 ) * MAP ) ) ] > 60000 ) water = true;

				}
				if ( ! water && most - low < falls && ( ! best || most - low < best.falls ) ) best = { kind, beside, half, x, z, turn: a, way: turn, falls: most - low };

			}
			if ( best ) found.push( best );

		}
		const stands = [];
		await each( found.map( ( h ) => ( { under: h } ) ), ( { low, most }, { under: h } ) => {

			// ( a map tells less than the ground does: what falls away farther than its foundation goes down stands nowhere )
			if ( ! ( most - low < 3 ) ) return;
			const c = Math.cos( h.turn ), s = Math.sin( h.turn ), y = most + 0.18, crowdOf = ( t ) => { const wide = things[ t ].ball[ 3 ] * 2; return wide > 6 ? 0 : wide > 1.6 ? 1 : 2; }, placed = h.beside.map( ( { share, metres } ) => { const a = share[ 0 ] * h.half[ 0 ] + metres[ 0 ], b = share[ 1 ] * h.half[ 1 ] + metres[ 1 ]; return [ h.x + c * a + s * b, h.z - s * a + c * b ]; } );
			const those = [ { thing: of( h.kind ), x: h.x, y, z: h.z, turn: h.way, crowd: 0 }, ...h.beside.flatMap( ( b, k ) => {

				const thing = of( b.kind );
				return thing < 0 ? [] : [ { thing, x: placed[ k ][ 0 ], z: placed[ k ][ 1 ], turn: h.way + Math.round( ( b.turn ?? 0 ) / 2 / Math.PI * 256 ) & 255, crowd: crowdOf( thing ) } ];

			} ) ];
			stands.push( { ...h, y, falls: most - low, those } );

		} );
		return stands.sort( ( a, b ) => a.z - b.z || a.x - b.x );

	}
	writeFileSync( path.join( dir, 'things.bin' ), Buffer.concat( parts ) );
	writeFileSync( path.join( dir, 'things.list' ), Buffer.from( Uint32Array.from( list ).buffer ) );
	console.log( got.map( ( g, k ) => `${ [ 'large', 'middling', 'small' ][ k ] }: ${ g.reduce( ( n, c ) => n + c.c.length / ONE, 0 ) } in ${ g.length } cells` ).join( '; ' ), `${ ( first * ONE * 4 / 1e6 ).toFixed( 0 ) } MB, ${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 0 ) } s` );
	console.log( things.map( ( t, k ) => `${ t.name } ${ many[ k ] }` ).join( ', ' ) );

}
