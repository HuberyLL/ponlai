// Writes grown rock and ground as raw arrays for Blender: export.mjs <out> <kind>:<seed> [--on shape] [--voxel 0.01] [--fine 1] [--box …] [--without x0,…,z1] [--water 0] [--as name] [--threads 6] [--set path=json;…]
//
// A rock is grown in windows by several threads and written as one mesh ( --box is x0,x1,y0,y1,z0,z1; --without leaves
// a box out of it, for a finer one to stand there; --fine divides the net's cells further for the small relief and the
// skin ): <out>/<kind>-<seed>/{position,normal,skin,index}.bin and rock.json; what grows on it beside them as weed- and
// shells-{position,normal,tint,index}.bin, and its finest grain as grain-{height,tone}.bin.
//
// --on lays the rock's face on another shape than its own (lands.mjs): on the steep places of a land ( cove ), or on one of
// the rocks that stand on it ( cove/0 ). A land brings its own water; --water is its height else.
//
// The kind `floor` is the loose ground of a land, --on cove: its mesh in the same files ( --voxel is the distance between its
// points, --box is x0,x1,z0,z1 ) with shares.bin (how much of each surface shows at a point) and lies.bin (how hollow it is,
// how much litter gathers there), each surface's grain in surface-<k>/, the different stones that lie on it, each in its own
// folder <set>-<length>-<which>/, their grains as <set>/, and floor.json with the place of every stone. --least leaves out the
// stones shorter than that, metres, which nobody sees from far off.
//
// A loose stone and a grain are grown once and kept in <out>/.stones, by their numbers and the code that grew them.
//
// --set tries other numbers without touching the file: rock.wear.worn=0.01;skin.edge=0.2; for a kind of stone on a floor,
// its name first: stream-pebble:body.round=0.5; an entry of a list by its number, name or kind: surfaces.dry-sand.thick=0.1.
import '../../../tools/kit/qos.mjs';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const root = new URL( '../../../packages/', import.meta.url ).pathname, load = ( file ) => import( root + file );

/** A kind's numbers with the changes that are its own: those without a name for the kind that was asked for. */
function changed( numbers, name, changes, asked ) {

	const n = structuredClone( numbers ), key = ( o, k ) => Array.isArray( o ) && isNaN( k ) ? o.findIndex( ( e ) => e.name === k || e.kind === k ) : k;
	for ( const c of changes ? changes.split( ';' ) : [] ) {

		const i = c.indexOf( '=' ), [ path, whose ] = c.slice( 0, i ).trim().split( ':' ).reverse(), steps = path.split( '.' ), last = steps.pop();
		if ( whose ? whose !== name : ! asked ) continue;
		const at = steps.reduce( ( o, k ) => o?.[ key( o, k ) ], n );
		if ( at === undefined || ! ( key( at, last ) in at ) ) throw new Error( `no number '${ path }'` );
		at[ key( at, last ) ] = JSON.parse( c.slice( i + 1 ) );

	}
	return n;

}

/** What is asked for, the same in every thread: its numbers, and the shape it lies on. */
async function wanted( { kind, seed, on, water, least, changes } ) {

	const { GROUND, LOOSE_GROUND, groundOf } = await load( '../game/content/ground/index.ts' ), { bodyOf } = await load( 'render/ground/Body.ts' ), { Sites } = await load( 'render/ground/Land.ts' ), { landOf } = await import( './lands.mjs' );
	const own = ( k ) => { if ( ! GROUND[ k ] ) throw new Error( `no ground '${ k }' (${ [ 'floor', ...Object.keys( GROUND ) ].join( ', ' ) })` ); return changed( GROUND[ k ], k, changes, k === kind ); };
	const [ place, which ] = on?.split( '/' ) ?? [], land = on && landOf( place );
	if ( kind === 'floor' ) {

		const { Floor } = await load( 'render/ground/Floor.ts' ), n = changed( land.ground ? groundOf( land.ground ) : LOOSE_GROUND, kind, changes, true ), kinds = n.stones.map( ( s ) => own( s.kind ) );
		for ( const s of n.stones ) s.size[ 1 ] = Math.max( s.size[ 1 ], least );
		return { n, kinds, box: land.box, floor: new Floor( n, { ...land.land, rock: land.bed }, seed, kinds.map( ( k ) => k.body ), land.rocks ) };

	}
	const n = own( kind ), level = land?.land.water ?? water, waves = land?.land.waves;
	if ( ! on ) return { n, box: n.box, body: bodyOf( n.body, seed ), level };
	if ( which !== undefined ) {

		// (cracks as far apart as so large a rock has them; and its blocks stand out of its body, which a box that fits the body
		// would cut open)
		const { fitted, thickness } = await load( 'render/ground/Fit.ts' ), { reliefReach, sheetReach } = await load( 'render/ground/Relief.ts' ), { body, box } = land.rocks[ which ];
		const rock = fitted( n.rock, thickness( body, box ) ), out = rock.mass.trim + reliefReach( rock.relief ) + sheetReach( rock.slabs ?? [] );
		return { n: { ...n, rock }, body, box: box.map( ( v, k ) => k === 2 ? v : k % 2 ? v + out : v - out ), level, waves };

	}
	const { walls } = await load( 'render/ground/Fit.ts' ), sites = new Sites( land.land, LOOSE_GROUND.holds ), { rock, body } = walls( n.rock, sites, LOOSE_GROUND.deep, land.box );
	return { n: { ...n, rock }, box: [ land.box[ 0 ], land.box[ 1 ], - 1e3, 1e3, land.box[ 2 ], land.box[ 3 ] ], body, level, waves, sites };

}

if ( ! isMainThread ) {

	const { voxel, fine, seed } = workerData, w = await wanted( workerData );
	let grow;
	if ( w.floor ) {

		const { growStone } = await load( 'render/ground/Stones.ts' ), { stoneSeed } = await load( 'render/ground/Strewn.ts' );
		grow = ( { box, laid, stone } ) => box ? w.floor.mesh( box, voxel, laid ) : growStone( w.kinds[ stone[ 0 ] ], w.n.stones[ stone[ 0 ] ].grown[ stone[ 1 ] ], stoneSeed( ...stone ) );

	} else {

		const { growRock } = await load( 'render/ground/Rock.ts' ), { Mass } = await load( 'render/ground/Mass.ts' ), { skinOf } = await load( 'render/ground/Skin.ts' ), mass = new Mass( w.n.rock.mass, w.body, seed ), skin = skinOf( w.n.skin, seed, w.level, w.waves );
		grow = ( window ) => growRock( w.n.rock, w.body, skin, seed, voxel, window, fine, mass );

	}
	parentPort.on( 'message', ( task ) => {

		const m = grow( task );
		parentPort.postMessage( m, m ? Object.values( m ).map( ( a ) => a.buffer ) : [] );

	} );

} else {

	// (--box 0,1 or --box=0,1; of an option given twice the last counts)
	const args = process.argv.slice( 2 ).flatMap( ( a ) => /^--\w+=/.test( a ) ? [ a.slice( 0, a.indexOf( '=' ) ), a.slice( a.indexOf( '=' ) + 1 ) ] : [ a ] );
	const option = ( k, v ) => { for ( let i; ( i = args.indexOf( `--${ k }` ) ) >= 0; ) v = args.splice( i, 2 )[ 1 ]; return v; };
	const voxel = Number( option( 'voxel', 0.01 ) ), fine = Number( option( 'fine', 1 ) ), box = option( 'box' )?.split( ',' ).map( Number ), hole = option( 'without' )?.split( ',' ).map( Number ), as = option( 'as' ), changes = option( 'set' ), threads = Number( option( 'threads', 6 ) ), on = option( 'on' ), water = Number( option( 'water', 0 ) ), least = Number( option( 'least', 0 ) );
	if ( args.length !== 2 ) throw new Error( `an output folder and <kind>:<seed> are asked for, not '${ args.join( ' ' ) }'` );
	const [ out, want ] = args, [ kind, key = '1' ] = want.split( ':' ), seed = Number( key ), t0 = performance.now(), ask = { kind, seed, on, water, least, voxel, fine, changes }, w = await wanted( ask ), { n } = w, b = box ?? w.box, last = join( out, as ?? `${ kind }-${ seed }` ), dir = `${ last }.new`;
	rmSync( dir, { recursive: true, force: true } );
	mkdirSync( dir, { recursive: true } );

	/** Puts what has been written in the place of the last one, which may be read till then. */
	const finished = () => { rmSync( last, { recursive: true, force: true } ); renameSync( dir, last ); };
	/** Every task's result, in the tasks' order, from several threads. */
	const all = ( tasks ) => new Promise( ( done, fail ) => {

		const got = new Array( tasks.length ).fill( null ), count = Math.min( threads, tasks.length );
		let next = 0, open = count;
		if ( count === 0 ) done( got );
		for ( let t = 0; t < count; t ++ ) {

			const w = new Worker( new URL( import.meta.url ), { workerData: ask } );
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
	const write = ( to, m ) => { mkdirSync( to, { recursive: true } ); for ( const k in m ) writeFileSync( join( to, `${ k }.bin` ), m[ k ] ); };
	const { growGrain } = await load( 'render/ground/Grain.ts' ), { joined, unloosed } = await load( 'render/ground/Whole.ts' );
	// (a grain too is grown once and kept)
	const grainCode = readFileSync( join( root, 'render/ground/Grain.ts' ), 'utf8' );
	const grained = ( to, numbers ) => {

		const kept = join( out, '.stones', `grain-${ createHash( 'sha1' ).update( JSON.stringify( [ grainCode, numbers, seed ] ) ).digest( 'hex' ).slice( 0, 20 ) }` );
		if ( ! existsSync( kept ) ) { const g = growGrain( numbers, seed ), part = `${ kept }.${ process.pid }`; write( part, { 'grain-height': g.height, 'grain-tone': g.tone } ); if ( existsSync( kept ) ) rmSync( part, { recursive: true } ); else renameSync( part, kept ); }
		cpSync( kept, to, { recursive: true } );
		return { side: numbers.side, texels: numbers.texels };

	};
	const M = ( m, k, per ) => ( m[ k ].length / per / 1e6 ).toFixed( 2 ), took = () => `${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s`;

	if ( w.floor ) {

		const laid = w.floor.stones( b ), used = [ ...new Set( laid.map( ( s ) => `${ s.set }-${ s.length }-${ s.which }` ) ) ], tiles = [], side = Math.round( 1.6 / voxel ) * voxel;
		for ( let x = b[ 0 ]; x < b[ 1 ] - voxel; x += side ) for ( let z = b[ 2 ]; z < b[ 3 ] - voxel; z += side ) {

			const tile = [ x, Math.min( b[ 1 ], x + side ), z, Math.min( b[ 3 ], z + side ) ];
			tiles.push( { box: tile, laid: laid.filter( ( s ) => { const r = 3 * Math.max( s.half[ 0 ], s.half[ 2 ] ) + 0.5; return s.x > tile[ 0 ] - r && s.x < tile[ 1 ] + r && s.z > tile[ 2 ] - r && s.z < tile[ 3 ] + r; } ) } );

		}
		const code = createHash( 'sha1' ), from = join( root, 'render/ground/' ), { stoneSeed } = await load( 'render/ground/Strewn.ts' );
		for ( const f of [ ...readdirSync( from ).filter( ( f ) => ! /^(Floor|Land|Strewn|Grain|Weed|Shell|Places)/.test( f ) ).map( ( f ) => from + f ), root + 'render/util/noise.ts' ] ) code.update( readFileSync( f ) );
		const known = code.digest( 'hex' ), store = ( s ) => { const [ a, k, v ] = s.split( '-' ).map( Number ); return join( out, '.stones', createHash( 'sha1' ).update( JSON.stringify( [ known, w.kinds[ a ], n.stones[ a ].grown[ k ], stoneSeed( a, k, v ) ] ) ).digest( 'hex' ).slice( 0, 20 ) ); };
		const fresh = used.filter( ( s ) => ! existsSync( store( s ) ) ), got = await all( [ ...tiles, ...fresh.map( ( s ) => ( { stone: s.split( '-' ).map( Number ) } ) ) ] ), ground = joined( got.slice( 0, tiles.length ) );
		write( dir, ground );
		fresh.forEach( ( s, i ) => { const to = store( s ), part = `${ to }.${ process.pid }`; write( part, got[ tiles.length + i ] ); if ( existsSync( to ) ) rmSync( part, { recursive: true } ); else renameSync( part, to ); } );
		for ( const s of used ) cpSync( store( s ), join( dir, s ), { recursive: true } );
		const surfaces = n.surfaces.map( ( s, k ) => ( { name: s.name, glows: s.glows ?? 0, ...grained( join( dir, `surface-${ k }` ), s.grain ) } ) ), grains = n.stones.map( ( s, i ) => grained( join( dir, `${ i }` ), w.kinds[ i ].grain ) );
		writeFileSync( join( dir, 'floor.json' ), JSON.stringify( { used, surfaces, grains, stones: laid.map( ( s ) => [ used.indexOf( `${ s.set }-${ s.length }-${ s.which }` ), s.x, s.y, s.z, s.turn, ...s.lean, s.scale, s.wet, s.line ] ) } ) );
		finished();
		const part = n.surfaces.map( ( s, k ) => { let t = 0; for ( let i = k; i < ground.shares.length; i += n.surfaces.length ) t += ground.shares[ i ]; return `${ s.name } ${ ( 100 * t * n.surfaces.length / ground.shares.length ).toFixed( 0 ) }%`; } );
		console.log( `${ want } on ${ on }: ${ M( ground, 'position', 3 ) } M points of ground (${ part.join( ', ' ) }), ${ laid.length } stones of ${ used.length } kinds, ${ took() }` );

	} else {

		const CELLS = voxel < 0.004 ? 136 : 96, low = [ 0, 2, 4 ].map( ( k ) => Math.floor( b[ k ] / voxel ) ), high = [ 1, 3, 5 ].map( ( k ) => Math.ceil( b[ k ] / voxel ) ), windows = [], whole = [ ...b ];
		if ( w.sites ) [ whole[ 2 ], whole[ 3 ] ] = [ Infinity, - Infinity ];
		for ( let k = low[ 2 ]; k < high[ 2 ]; k += CELLS ) for ( let i = low[ 0 ]; i < high[ 0 ]; i += CELLS ) {

			let from = low[ 1 ], to = high[ 1 ];
			if ( w.sites ) {

				// (of a land only what lies near its bare places, from below the loose ground to the brow)
				const site = {}, m = n.rock.mass.trim + 0.3;
				let y0 = Infinity, y1 = - Infinity;
				for ( let z = k * voxel - m; z < ( k + CELLS ) * voxel + m; z += 0.1 ) for ( let x = i * voxel - m; x < ( i + CELLS ) * voxel + m; x += 0.1 ) if ( w.sites.bare( w.sites.at( x, z, site ) ) > 0.02 ) { y0 = Math.min( y0, site.y ); y1 = Math.max( y1, site.y ); }
				if ( y0 > y1 ) continue;
				from = Math.floor( ( y0 - 0.7 ) / voxel );
				to = Math.ceil( ( y1 + m ) / voxel );
				whole[ 2 ] = Math.min( whole[ 2 ], from * voxel );
				whole[ 3 ] = Math.max( whole[ 3 ], to * voxel );

			}
			for ( let j = Math.floor( from / CELLS ) * CELLS; j < to; j += CELLS ) { const lo = Math.max( j, from ); windows.push( [ i, lo, k, Math.min( CELLS, high[ 0 ] - i ), Math.min( j + CELLS, to ) - lo, Math.min( CELLS, high[ 2 ] - k ) ] ); }

		}
		const parts = ( await all( windows ) ).filter( Boolean );
		if ( parts.length === 0 ) throw new Error( `nothing is left of ${ want }: its blocks may stand less far out of so small a body before they fall (rock.mass.cuts.0.proud, loose, wander)` );
		const inside = ( p, v ) => p[ v ] > hole[ 0 ] && p[ v ] < hole[ 1 ] && p[ v + 1 ] > hole[ 2 ] && p[ v + 1 ] < hole[ 3 ] && p[ v + 2 ] > hole[ 4 ] && p[ v + 2 ] < hole[ 5 ];
		const grownAll = joined( parts ), mesh = unloosed( grownAll, whole, 2 * voxel, w.sites ? 4000 : Infinity ), loose = ( grownAll.index.length - mesh.index.length ) / 3;
		if ( hole ) mesh.index = mesh.index.filter( ( _, i ) => ! inside( mesh.position, mesh.index[ i - i % 3 ] * 3 ) );
		write( dir, mesh );
		const { placesOn } = await load( 'render/ground/Places.ts' ), empty = () => ( { position: [], normal: [], tint: [], index: [] } ), weed = empty(), shells = empty();
		const grown = ( places, k ) => placesOn( mesh, places, seed + k, w.level ).filter( ( p ) => ! hole || ! inside( [ p.x, p.y, p.z ], 0 ) );
		if ( n.weed ) {

			const { growWeed } = await load( 'render/ground/Weed.ts' ), { Mass } = await load( 'render/ground/Mass.ts' ), mass = new Mass( n.rock.mass, w.body, seed );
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
		writeFileSync( join( dir, 'rock.json' ), JSON.stringify( { kind, seed, voxel, box: whole, grain: grained( dir, n.grain ) } ) );
		finished();
		console.log( `${ want }${ on ? ` on ${ on }` : '' } ${ M( mesh, 'position', 3 ) } M points, ${ M( mesh, 'index', 3 ) } M triangles, ${ windows.length } windows, ${ loose } triangles loose, ${ weed.index.length / 3 } of weed, ${ shells.index.length / 3 } of shells, ${ took() }` );

	}

}
