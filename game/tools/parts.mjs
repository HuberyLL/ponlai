// What the tools that write things for Blender share: arrays one after another in a file, with fewer triangles where a
// surface needs fewer, the sheets of the materials they are made of, whether a face was wound the wrong way round, and
// the threads that do it side by side.
//
// HANDS: how many threads ( half of what the machine has ). THIN: how far a surface may lie from the grown one where its
// triangles are thinned, as a share of its cells ( packages/render/making/Thin.ts, which has a limit in metres too ); 0
// leaves them all.
//
// A painted sheet is a 16-bit PNG with its four channels (solid wood has two of them, its years and its fibres, glass
// none). The finest grain of stone and clay is written as its height (red: 0.5 is even, 0 and 1 the grain's `reach`,
// which stands with the material) and its tone (green: 0.5 leaves the colour as it is).
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker, parentPort, threadId } from 'node:worker_threads';
import zlib from 'node:zlib';

const render = new URL( '../../packages/render/', import.meta.url ).pathname;
const { paintPart } = await import( `${ render }making/Paint.ts` );
const { THINNED, thinReady, thinned } = await import( `${ render }making/Thin.ts` );
const { growGrain } = await import( `${ render }ground/Grain.ts` );
const { paintBlade, paintRind } = await import( `${ render }vegetation/grown/Paint.ts` );

await thinReady;
export const THIN = Number( process.env.THIN ?? THINNED );
const HANDS = Number( process.env.HANDS ?? Math.max( 2, Math.floor( availableParallelism() / 2 ) ) );

export const hash = ( ...parts ) => createHash( 'sha1' ).update( parts.join( '\n' ) ).digest( 'hex' ).slice( 0, 12 ), read = ( f ) => readFileSync( f, 'utf8' );
const brush = hash( ...[ 'making/Paint.ts', 'vegetation/grown/Paint.ts', 'vegetation/grown/Tiled.ts', 'ground/Grain.ts' ].map( ( f ) => read( join( render, f ) ) ) );

function png16( { width, height, data } ) {

	const chunk = ( type, body ) => {

		const head = Buffer.alloc( 8 ), tail = Buffer.alloc( 4 );
		head.writeUInt32BE( body.length, 0 );
		head.write( type, 4, 'latin1' );
		tail.writeUInt32BE( zlib.crc32( Buffer.concat( [ Buffer.from( type, 'latin1' ), body ] ) ), 0 );
		return Buffer.concat( [ head, body, tail ] );

	};
	const ihdr = Buffer.alloc( 13 ), raw = Buffer.alloc( ( width * 8 + 1 ) * height );
	ihdr.writeUInt32BE( width, 0 );
	ihdr.writeUInt32BE( height, 4 );
	ihdr[ 8 ] = 16;
	ihdr[ 9 ] = 6;
	// (a sheet's rows run from the foot up, a PNG's from the top down)
	for ( let y = 0; y < height; y ++ ) for ( let x = 0; x < width * 4; x ++ ) raw.writeUInt16BE( Math.round( data[ ( height - 1 - y ) * width * 4 + x ] * 65535 ), y * ( width * 8 + 1 ) + 1 + x * 2 );
	return Buffer.concat( [ Buffer.from( [ 137, 80, 78, 71, 13, 10, 26, 10 ] ), chunk( 'IHDR', ihdr ), chunk( 'IDAT', zlib.deflateSync( raw, { level: 2 } ) ), chunk( 'IEND', Buffer.alloc( 0 ) ) ] );

}

/** The share of a surface's area whose triangles agree with none of their three normals: these were wound the wrong way round, a renderer lights them from inside, and they come out black. (By area: where a sheet is cut to a rim there are always slivers folded over, many by number and too small to be seen.) */
export function turnedIn( { position, normal, index } ) {

	let all = 0, bad = 0;
	for ( let t = 0; t < index.length; t += 3 ) {

		const a = 3 * index[ t ], b = 3 * index[ t + 1 ], c = 3 * index[ t + 2 ];
		const ex = position[ b ] - position[ a ], ey = position[ b + 1 ] - position[ a + 1 ], ez = position[ b + 2 ] - position[ a + 2 ], fx = position[ c ] - position[ a ], fy = position[ c + 1 ] - position[ a + 1 ], fz = position[ c + 2 ] - position[ a + 2 ];
		const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx, area = Math.hypot( nx, ny, nz );
		all += area;
		if ( [ a, b, c ].every( ( v ) => nx * normal[ v ] + ny * normal[ v + 1 ] + nz * normal[ v + 2 ] < 0 ) ) bad += area;

	}
	return all && bad / all;

}

/** Writes arrays into a file one after another; `lay` says where each came to lie. */
export function filed( path ) {

	const file = openSync( path, 'w' );
	let end = 0;
	const lay = ( array ) => {

		writeSync( file, array );
		end += array.byteLength;
		return [ end - array.byteLength, array.length ];

	};
	return { lay, surfaces: ( arrays ) => Object.fromEntries( Object.entries( arrays ).map( ( [ surface, a ] ) => [ surface, Object.fromEntries( Object.entries( a ).filter( ( [ k ] ) => k !== 'sway' ).map( ( [ k, array ] ) => [ k, lay( array ) ] ) ) ] ) ), close: () => closeSync( file ) };

}

/** A part's arrays as they are written, thinned; it says so where some of its faces are wound the wrong way round. */
export function judged( of, mesh ) {

	const arrays = Object.fromEntries( Object.entries( mesh.arrays() ).map( ( [ surface, a ] ) => [ surface, thinned( a, THIN ) ] ) );
	for ( const [ surface, a ] of Object.entries( arrays ) ) {

		const share = turnedIn( a );
		if ( share > 0.001 ) console.warn( `${ of } ${ surface }: ${ ( 100 * share ).toFixed( 1 ) } % of its area faces the other way, and will be black` );

	}
	return arrays;

}

/** The most a grain can stand out or lie in, metres. */
const reachOf = ( { rough, grains, pits, cracks } ) => 2.5 * rough.high + grains.reduce( ( s, g ) => s + 1.5 * g.high, 0 ) + pits.reduce( ( s, p ) => s + p.radius[ 1 ] * p.deep, 0 ) + ( cracks?.deep ?? 0 );
function grained( numbers ) {

	const { texels, height, tone } = growGrain( numbers, 7 ), reach = reachOf( numbers ), data = new Float32Array( 4 * texels * texels ).fill( 1 ), share = ( x ) => Math.max( 0, Math.min( 1, x ) );
	for ( let i = 0; i < height.length; i ++ ) {

		data[ 4 * i ] = share( 0.5 + 0.5 * height[ i ] / reach );
		data[ 4 * i + 1 ] = share( 0.5 * tone[ i ] );

	}
	return { width: texels, height: texels, data };

}

/** The file a painted sheet lies in. */
const sheetOf = ( paint, kind ) => `${ paint.kind ?? kind }-${ hash( JSON.stringify( paint ), brush ) }.png`;
/** The sheets a material needs: what each is painted from. */
const sheetsOf = ( m ) => m.kind === 'glass' ? [] : m.kind === 'wood' ? [ [ m.paint ], [ m.fibre ] ] : [ [ m.paint ?? m.grain, m.kind ] ];

/** Paints into the folder `sheets`. */
export function painter( sheets ) {

	mkdirSync( sheets, { recursive: true } );
	/** Paints those of `paints` that no other thread has begun ( `claims`: a number for each, 1 once it is begun ). */
	const painted = ( paints, claims ) => paints.forEach( ( [ paint, kind ], i ) => {

		if ( Atomics.compareExchange( claims, i, 0, 1 ) !== 0 ) return;
		// (whole or not at all: several exports may run at once)
		const file = join( sheets, sheetOf( paint, kind ) ), part = `${ file }.${ process.pid }.${ threadId }`;
		writeFileSync( part, png16( kind === 'mineral' ? grained( paint ) : paint.kind ? paintPart( paint, 7 ) : kind === 'sheet' ? paintBlade( paint, 7 ) : paintRind( paint, 7 ) ) );
		renameSync( part, file );

	} );
	/** Describes what is made: the materials its parts are of, out of the catalogue `made` which holds every one there is, and their sheets. It paints those that are not there yet, with the help of the threads where there are several. */
	async function described( of, kinds, made, helped ) {

		const names = [ ...new Set( kinds.flatMap( ( k ) => Object.keys( k.surfaces ) ) ) ].sort(), each = ( what ) => Object.fromEntries( names.map( ( k ) => [ k, what( made[ k ] ) ] ) );
		for ( const k of names ) if ( ! ( k in made ) ) throw new Error( `${ of } has a surface '${ k }' that the catalogue of materials does not name` );
		const paints = [ ...new Map( names.flatMap( ( k ) => sheetsOf( made[ k ] ) ).map( ( one ) => [ sheetOf( ...one ), one ] ) ) ].filter( ( [ file ] ) => ! existsSync( join( sheets, file ) ) ).map( ( [ , one ] ) => one );
		if ( paints.length > 1 ) await helped( paints.length, { paints, of: paints.length } );
		else painted( paints, new Int32Array( 1 ) );
		return { materials: each( ( m ) => m.grain ? { ...m, reach: reachOf( m.grain ) } : m ), sheets: each( ( m ) => { const files = sheetsOf( m ).map( ( one ) => sheetOf( ...one ) ); return m.kind === 'glass' ? null : m.kind === 'wood' ? files : files[ 0 ]; } ) };

	}
	return { painted, described };

}

/** The threads that help, kept from one thing to the next: each runs the tool's own `file` with what the tool was `given`, does what it is asked beside the others ( `helps` ), and says when nothing is left or what went wrong. `ask.of`: among how many pieces of work they choose; each is begun by the one who claims it first. */
export function hands( file, given ) {

	const all = [];
	return { helped: async ( many, ask ) => {

		while ( all.length < Math.min( HANDS, many ) ) all.push( new Worker( new URL( file ), { workerData: given } ) );
		const claims = new Int32Array( new SharedArrayBuffer( 4 * ask.of ) );
		const said = await Promise.all( all.slice( 0, many ).map( async ( hand ) => {

			const heard = once( hand, 'message' );
			hand.postMessage( { ...ask, claims } );
			return ( await heard )[ 0 ];

		} ) ), wrong = said.find( Boolean );
		if ( wrong ) throw new Error( wrong );

	}, rest: () => all.forEach( ( hand ) => hand.terminate() ) };

}

/** In such a thread: does what it is asked, one after another. */
export const helps = ( does ) => parentPort.on( 'message', ( ask ) => {

	let wrong = '';
	try {

		does( ask );

	} catch ( e ) {

		wrong = e.stack;

	}
	parentPort.postMessage( wrong );

} );
