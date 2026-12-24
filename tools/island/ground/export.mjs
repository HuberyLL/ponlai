// Writes grown rock and ground as raw arrays for Blender: export.mjs <out> <kind>:<seed> [--voxel 0.01] [--fine 1] [--box …] [--without x0,…,z1] [--as name] [--threads 6] [--set path=json;…]
//
// A rock is grown in windows by several threads and written as one mesh ( --box is x0,x1,y0,y1,z0,z1; --without leaves
// a box out of it, for a finer one to stand there; --fine divides the net's cells further for the small relief and the
// skin ): <out>/<kind>-<seed>/{position,normal,skin,index}.bin and rock.json; what grows on it beside them as weed- and
// shells-{position,normal,tint,index}.bin, and its finest grain as grain-{height,tone}.bin.
//
// A floor is the ground's mesh in the same files ( --voxel is the distance between its points, --box is x0,x1,z0,z1 ),
// the different stones that lie on it, each in its own folder <set>-<length>-<which>/, their grains as <set>/, and
// floor.json with the place of every stone. The rock that comes through is a piece of its own.
//
// --set tries other numbers without touching the file: rock.wear.worn=0.01;body.rise=[0.2,4]; for a kind of stone on
// a floor, its name first: stream-pebble:body.round=0.5.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const root = new URL( '../../../packages/', import.meta.url ).pathname, load = ( file ) => import( root + file );

/** A kind's numbers with the changes that are its own: those without a name for the kind that was asked for. */
function changed( numbers, changes, asked ) {

	const n = structuredClone( numbers );
	for ( const c of changes ? changes.split( ';' ) : [] ) {

		const i = c.indexOf( '=' ), [ path, whose ] = c.slice( 0, i ).trim().split( ':' ).reverse(), steps = path.split( '.' ), last = steps.pop();
		if ( whose ? whose !== n.name : ! asked ) continue;
		const at = steps.reduce( ( o, k ) => o[ k ], n );
		if ( at === undefined || ! ( last in at ) ) throw new Error( `no number '${ path }'` );
		at[ last ] = JSON.parse( c.slice( i + 1 ) );

	}
	return n;

}

if ( ! isMainThread ) {

	const { GROUND, FLOORS } = await load( 'island/ground/index.ts' ), { bodyOf } = await load( 'render/ground/Body.ts' ), { Floor, stoneSeed } = await load( 'render/ground/Floor.ts' ), { growStone } = await load( 'render/ground/Stones.ts' );
	const { growRock } = await load( 'render/ground/Rock.ts' ), { Mass } = await load( 'render/ground/Mass.ts' ), { skinOf } = await load( 'render/ground/Skin.ts' );
	const { kind, seed, voxel, fine, changes } = workerData, own = ( k, asked = false ) => changed( GROUND[ k ], changes, asked );
	let grow;
	if ( FLOORS[ kind ] ) {

		const n = changed( FLOORS[ kind ], changes, true ), kinds = n.stones.map( ( s ) => own( s.kind ) ), floor = new Floor( n, seed, kinds.map( ( k ) => k.body ), n.rock ? bodyOf( own( n.rock ).body, seed ) : null );
		grow = ( { box, laid, stone } ) => {

			if ( box ) return floor.mesh( box, voxel, laid );
			const [ set, length, which ] = stone;
			return growStone( kinds[ set ], n.stones[ set ].grown[ length ], stoneSeed( set, length, which ) );

		};

	} else {

		const n = own( kind, true ), body = bodyOf( n.body, seed ), mass = new Mass( n.rock.mass, body, seed ), skin = skinOf( n.skin, seed );
		grow = ( window ) => growRock( n.rock, body, skin, seed, voxel, window, fine, mass );

	}
	parentPort.on( 'message', ( task ) => {

		const m = grow( task );
		parentPort.postMessage( m, m ? [ m.position.buffer, m.normal.buffer, m.skin.buffer, m.index.buffer ] : [] );

	} );

} else {

	const args = process.argv.slice( 2 ), option = ( k, d ) => { const i = args.indexOf( `--${ k }` ); return i < 0 ? d : args.splice( i, 2 )[ 1 ]; };
	const voxel = Number( option( 'voxel', 0.01 ) ), fine = Number( option( 'fine', 1 ) ), box = option( 'box' )?.split( ',' ).map( Number ), hole = option( 'without' )?.split( ',' ).map( Number ), as = option( 'as' ), changes = option( 'set' ), threads = Number( option( 'threads', 6 ) );
	const [ out, want ] = args, [ kind, key = '1' ] = want.split( ':' ), seed = Number( key ), t0 = performance.now(), { GROUND, FLOORS } = await load( 'island/ground/index.ts' );
	if ( ! GROUND[ kind ] && ! FLOORS[ kind ] ) throw new Error( `no ground '${ kind }' (${ [ ...Object.keys( GROUND ), ...Object.keys( FLOORS ) ].join( ', ' ) })` );
	const dir = join( out, as ?? `${ kind }-${ seed }` ), floor = !! FLOORS[ kind ], n = changed( ( floor ? FLOORS : GROUND )[ kind ], changes, true ), b = box ?? n.box;
	rmSync( dir, { recursive: true, force: true } );
	mkdirSync( dir, { recursive: true } );

	/** Every task's result, in the tasks' order, from several threads. */
	const all = ( tasks ) => new Promise( ( done, fail ) => {

		const got = new Array( tasks.length ).fill( null ), count = Math.min( threads, tasks.length );
		let next = 0, open = count;
		if ( count === 0 ) done( got );
		for ( let t = 0; t < count; t ++ ) {

			const w = new Worker( new URL( import.meta.url ), { workerData: { kind, seed, voxel, fine, changes } } );
			let mine = next ++;
			w.postMessage( tasks[ mine ] );
			w.on( 'message', ( m ) => {

				got[ mine ] = m;
				if ( next < tasks.length ) {

					mine = next ++;
					w.postMessage( tasks[ mine ] );

				} else w.terminate().then( () => { if ( -- open === 0 ) done( got ); } );

			} );
			w.on( 'error', fail );

		}

	} );
	const write = ( to, m ) => { mkdirSync( to, { recursive: true } ); for ( const k of [ 'position', 'normal', 'skin', 'index' ] ) writeFileSync( join( to, `${ k }.bin` ), m[ k ] ); };
	const { growGrain } = await load( 'render/ground/Grain.ts' ), { joined, unloosed } = await load( 'render/ground/Whole.ts' );
	const grained = ( to, numbers ) => { const g = growGrain( numbers, seed ); mkdirSync( to, { recursive: true } ); for ( const k of [ 'height', 'tone' ] ) writeFileSync( join( to, `grain-${ k }.bin` ), g[ k ] ); return { side: g.side, texels: g.texels }; };
	const M = ( m, k, per ) => ( m[ k ].length / per / 1e6 ).toFixed( 2 ), took = () => `${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s`;

	if ( floor ) {

		const { Floor } = await load( 'render/ground/Floor.ts' ), { bodyOf } = await load( 'render/ground/Body.ts' ), body = ( k ) => changed( GROUND[ k ], changes, false ).body;
		const one = new Floor( n, seed, n.stones.map( ( s ) => body( s.kind ) ), n.rock ? bodyOf( body( n.rock ), seed ) : null ), laid = one.stones( b ), used = [ ...new Set( laid.map( ( s ) => `${ s.set }-${ s.length }-${ s.which }` ) ) ], tiles = [];
		const side = Math.round( 1.2 / voxel ) * voxel;
		for ( let x = b[ 0 ]; x < b[ 1 ] - voxel; x += side ) for ( let z = b[ 2 ]; z < b[ 3 ] - voxel; z += side ) {

			const tile = [ x, Math.min( b[ 1 ], x + side ), z, Math.min( b[ 3 ], z + side ) ];
			tiles.push( { box: tile, laid: laid.filter( ( s ) => { const r = 3 * Math.max( s.half[ 0 ], s.half[ 2 ] ) + 0.5; return s.x > tile[ 0 ] - r && s.x < tile[ 1 ] + r && s.z > tile[ 2 ] - r && s.z < tile[ 3 ] + r; } ) } );

		}
		const got = await all( [ ...tiles, ...used.map( ( s ) => ( { stone: s.split( '-' ).map( Number ) } ) ) ] ), ground = joined( got.slice( 0, tiles.length ).filter( Boolean ) );
		write( dir, ground );
		used.forEach( ( s, i ) => write( join( dir, s ), got[ tiles.length + i ] ) );
		const grains = n.stones.map( ( s, i ) => grained( join( dir, `${ i }` ), changed( GROUND[ s.kind ], changes, false ).grain ) );
		writeFileSync( join( dir, 'floor.json' ), JSON.stringify( { used, grains, stones: laid.map( ( s ) => [ used.indexOf( `${ s.set }-${ s.length }-${ s.which }` ), s.x, s.y, s.z, s.turn, ...s.lean, s.scale ] ) } ) );
		writeFileSync( join( dir, 'rock.json' ), JSON.stringify( { kind, seed, voxel, box: b, grain: grained( dir, n.grain ) } ) );
		console.log( `${ want } ${ M( ground, 'position', 3 ) } M points of ground, ${ laid.length } stones of ${ used.length } kinds, ${ took() }` );

	} else {

		const CELLS = voxel < 0.004 ? 136 : 96, low = [ 0, 2, 4 ].map( ( k ) => Math.floor( b[ k ] / voxel ) ), high = [ 1, 3, 5 ].map( ( k ) => Math.ceil( b[ k ] / voxel ) ), windows = [];
		for ( let k = low[ 2 ]; k < high[ 2 ]; k += CELLS ) for ( let j = low[ 1 ]; j < high[ 1 ]; j += CELLS ) for ( let i = low[ 0 ]; i < high[ 0 ]; i += CELLS ) windows.push( [ i, j, k, Math.min( CELLS, high[ 0 ] - i ), Math.min( CELLS, high[ 1 ] - j ), Math.min( CELLS, high[ 2 ] - k ) ] );
		const parts = ( await all( windows ) ).filter( Boolean ), inside = ( p, v ) => p[ v ] > hole[ 0 ] && p[ v ] < hole[ 1 ] && p[ v + 1 ] > hole[ 2 ] && p[ v + 1 ] < hole[ 3 ] && p[ v + 2 ] > hole[ 4 ] && p[ v + 2 ] < hole[ 5 ];
		const grownAll = joined( parts ), mesh = unloosed( grownAll, b, 2 * voxel ), loose = ( grownAll.index.length - mesh.index.length ) / 3;
		if ( hole ) mesh.index = mesh.index.filter( ( _, i ) => ! inside( mesh.position, mesh.index[ i - i % 3 ] * 3 ) );
		write( dir, mesh );
		const { placesOn } = await load( 'render/ground/Places.ts' ), empty = () => ( { position: [], normal: [], tint: [], index: [] } ), weed = empty(), shells = empty();
		const grown = ( places, k ) => placesOn( mesh, places, seed + k ).filter( ( p ) => ! hole || ! inside( [ p.x, p.y, p.z ], 0 ) );
		if ( n.weed ) {

			const { growWeed } = await load( 'render/ground/Weed.ts' ), { bodyOf } = await load( 'render/ground/Body.ts' ), { Mass } = await load( 'render/ground/Mass.ts' ), mass = new Mass( n.rock.mass, bodyOf( n.body, seed ), seed );
			for ( const p of grown( n.weed.places, 1 ) ) growWeed( p, n.weed, ( x, y, z ) => mass.solid( x, y, z ), weed );

		}
		if ( n.shells ) {

			const { growShell } = await load( 'render/ground/Shell.ts' );
			n.shells.forEach( ( s, i ) => { for ( const p of grown( s.places, 2 + i ) ) growShell( p, s, shells ); } );

		}
		for ( const [ name, g ] of [ [ 'weed', weed ], [ 'shells', shells ] ] ) if ( g.index.length ) {

			for ( const k of [ 'position', 'normal', 'tint' ] ) writeFileSync( join( dir, `${ name }-${ k }.bin` ), Float32Array.from( g[ k ] ) );
			writeFileSync( join( dir, `${ name }-index.bin` ), Uint32Array.from( g.index ) );

		}
		writeFileSync( join( dir, 'rock.json' ), JSON.stringify( { kind, seed, voxel, box: b, grain: grained( dir, n.grain ) } ) );
		console.log( `${ want } ${ M( mesh, 'position', 3 ) } M points, ${ M( mesh, 'index', 3 ) } M triangles, ${ windows.length } windows, ${ loose } triangles loose, ${ weed.index.length / 3 } of weed, ${ shells.index.length / 3 } of shells, ${ took() }` );

	}

}
