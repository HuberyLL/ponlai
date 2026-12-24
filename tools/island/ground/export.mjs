// Writes grown rock as raw arrays for Blender: export.mjs <out> <kind>:<seed> [--voxel 0.01] [--fine 1] [--box x0,x1,y0,y1,z0,z1] [--without x0,…,z1] [--as name] [--threads 6] [--set path=json;…]
//
// The piece is grown in windows by several threads and written as one mesh ( --without leaves a box out of it, for
// a finer one to stand there; --fine divides the net's cells further for the small relief and the skin ):
// <out>/<kind>-<seed>/{position,normal,skin,index}.bin and rock.json; what grows on it beside them as
// weed- and shells-{position,normal,tint,index}.bin, and its finest grain as grain-{height,tone}.bin. --set tries other numbers without
// touching the file: rock.wear.worn=0.01;body.rise=[0.2,4].
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const root = new URL( '../../../packages/', import.meta.url ).pathname;

function changed( numbers, changes ) {

	const n = structuredClone( numbers );
	for ( const c of changes ? changes.split( ';' ) : [] ) {

		const [ path, value ] = c.split( '=' ), steps = path.trim().split( '.' ), last = steps.pop(), at = steps.reduce( ( o, k ) => o[ k ], n );
		if ( at === undefined || ! ( last in at ) ) throw new Error( `no number '${ path }'` );
		at[ last ] = JSON.parse( value );

	}
	return n;

}

if ( ! isMainThread ) {

	const { GROUND } = await import( `${ root }island/ground/index.ts` ), { bodyOf } = await import( `${ root }render/ground/Body.ts` );
	const { growRock } = await import( `${ root }render/ground/Rock.ts` ), { Mass } = await import( `${ root }render/ground/Mass.ts` ), { skinOf } = await import( `${ root }render/ground/Skin.ts` );
	const { kind, seed, voxel, fine, changes } = workerData, n = changed( GROUND[ kind ], changes ), body = bodyOf( n.body, seed ), mass = new Mass( n.rock.mass, body, seed ), skin = skinOf( n.skin, seed );
	parentPort.on( 'message', ( window ) => {

		const m = growRock( n.rock, body, skin, seed, voxel, window, fine, mass );
		parentPort.postMessage( m, m ? [ m.position.buffer, m.normal.buffer, m.skin.buffer, m.index.buffer ] : [] );

	} );

} else {

	const args = process.argv.slice( 2 ), option = ( k, d ) => { const i = args.indexOf( `--${ k }` ); return i < 0 ? d : args.splice( i, 2 )[ 1 ]; };
	const voxel = Number( option( 'voxel', 0.01 ) ), fine = Number( option( 'fine', 1 ) ), box = option( 'box' )?.split( ',' ).map( Number ), hole = option( 'without' )?.split( ',' ).map( Number ), CELLS = voxel < 0.004 ? 136 : 96, as = option( 'as' ), changes = option( 'set' ), threads = Number( option( 'threads', 6 ) );
	const [ out, want ] = args, [ kind, seed = '1' ] = want.split( ':' ), { GROUND } = await import( `${ root }island/ground/index.ts` );
	if ( ! GROUND[ kind ] ) throw new Error( `no ground '${ kind }' (${ Object.keys( GROUND ).join( ', ' ) })` );
	const b = box ?? changed( GROUND[ kind ], changes ).box, low = [ 0, 2, 4 ].map( ( k ) => Math.floor( b[ k ] / voxel ) ), high = [ 1, 3, 5 ].map( ( k ) => Math.ceil( b[ k ] / voxel ) );
	const windows = [], t0 = performance.now();
	for ( let k = low[ 2 ]; k < high[ 2 ]; k += CELLS ) for ( let j = low[ 1 ]; j < high[ 1 ]; j += CELLS ) for ( let i = low[ 0 ]; i < high[ 0 ]; i += CELLS ) windows.push( [ i, j, k, Math.min( CELLS, high[ 0 ] - i ), Math.min( CELLS, high[ 1 ] - j ), Math.min( CELLS, high[ 2 ] - k ) ] );
	const parts = await new Promise( ( done, fail ) => {

		const got = new Array( windows.length ).fill( null );
		let next = 0, open = Math.min( threads, windows.length );
		for ( let t = 0; t < Math.min( threads, windows.length ); t ++ ) {

			const w = new Worker( new URL( import.meta.url ), { workerData: { kind, seed: Number( seed ), voxel, fine, changes } } );
			let mine = next ++;
			w.postMessage( windows[ mine ] );
			w.on( 'message', ( m ) => {

				got[ mine ] = m;
				if ( next < windows.length ) {

					mine = next ++;
					w.postMessage( windows[ mine ] );

				} else w.terminate().then( () => { if ( -- open === 0 ) done( got ); } );

			} );
			w.on( 'error', fail );

		}

	} );
	const some = parts.filter( Boolean ), join3 = ( key, Type ) => { const a = new Type( some.reduce( ( s, m ) => s + m[ key ].length, 0 ) ); let o = 0; for ( const m of some ) { a.set( m[ key ], o ); o += m[ key ].length; } return a; };
	const inside = ( p, v ) => p[ v ] > hole[ 0 ] && p[ v ] < hole[ 1 ] && p[ v + 1 ] > hole[ 2 ] && p[ v + 1 ] < hole[ 3 ] && p[ v + 2 ] > hole[ 4 ] && p[ v + 2 ] < hole[ 5 ];
	if ( hole ) for ( const m of some ) m.index = m.index.filter( ( _, i ) => { const t = i - i % 3; return ! inside( m.position, m.index[ t ] * 3 ); } );
	const dir = join( out, as ?? `${ kind }-${ seed }` ), index = join3( 'index', Uint32Array );
	for ( let m = 0, o = 0, p = 0; m < some.length; m ++ ) {

		for ( let i = 0; i < some[ m ].index.length; i ++ ) index[ o + i ] += p;
		o += some[ m ].index.length;
		p += some[ m ].position.length / 3;

	}
	mkdirSync( dir, { recursive: true } );
	const position = join3( 'position', Float32Array );
	writeFileSync( join( dir, 'position.bin' ), position );
	writeFileSync( join( dir, 'normal.bin' ), join3( 'normal', Float32Array ) );
	writeFileSync( join( dir, 'skin.bin' ), join3( 'skin', Float32Array ) );
	writeFileSync( join( dir, 'index.bin' ), index );
	const { placesOn } = await import( `${ root }render/ground/Places.ts` ), n = changed( GROUND[ kind ], changes ), empty = () => ( { position: [], normal: [], tint: [], index: [] } );
	const save = ( name, g ) => { for ( const k of [ 'position', 'normal', 'tint' ] ) writeFileSync( join( dir, `${ name }-${ k }.bin` ), Float32Array.from( g[ k ] ) ); writeFileSync( join( dir, `${ name }-index.bin` ), Uint32Array.from( g.index ) ); };
	const mesh = { position, normal: some.length ? join3( 'normal', Float32Array ) : new Float32Array() }, weed = empty(), shells = empty();
	const grown = ( places, k ) => placesOn( mesh, places, Number( seed ) + k ).filter( ( p ) => ! hole || ! inside( [ p.x, p.y, p.z ], 0 ) );
	if ( n.weed ) {

		const { growWeed } = await import( `${ root }render/ground/Weed.ts` ), { bodyOf } = await import( `${ root }render/ground/Body.ts` ), { Mass } = await import( `${ root }render/ground/Mass.ts` );
		const mass = new Mass( n.rock.mass, bodyOf( n.body, Number( seed ) ), Number( seed ) );
		for ( const p of grown( n.weed.places, 1 ) ) growWeed( p, n.weed, ( x, y, z ) => mass.solid( x, y, z ), weed );

	}
	if ( n.shells ) {

		const { growShell } = await import( `${ root }render/ground/Shell.ts` );
		n.shells.forEach( ( s, i ) => { for ( const p of grown( s.places, 2 + i ) ) growShell( p, s, shells ); } );

	}
	const { growGrain } = await import( `${ root }render/ground/Grain.ts` ), grain = growGrain( n.grain, Number( seed ) );
	for ( const k of [ 'height', 'tone' ] ) writeFileSync( join( dir, `grain-${ k }.bin` ), grain[ k ] );
	save( 'weed', weed );
	save( 'shells', shells );
	writeFileSync( join( dir, 'rock.json' ), JSON.stringify( { kind, seed: Number( seed ), voxel, box: b, points: position.length / 3, triangles: index.length / 3, grain: { side: grain.side, texels: grain.texels } } ) );
	console.log( `${ want } ${ ( position.length / 3e6 ).toFixed( 2 ) } M points, ${ ( index.length / 3e6 ).toFixed( 2 ) } M triangles, ${ windows.length } windows, ${ weed.index.length / 3 } of weed, ${ shells.index.length / 3 } of shells, ${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );

}
