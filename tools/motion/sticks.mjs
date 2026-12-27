// Draws a stretch of a take as a sheet of stick figures, on the CPU: what a person does in it, at a glance.
//
// Usage: node tools/motion/sticks.mjs <take.bvh> <out.png> [--from s] [--to s] [--every s] [--view side|front] [--columns N] [--source robomocap|cmu] [--skeleton take.bvh]
//
// Each figure is one moment, its second under it; the left arm and leg are blue, the right ones red. The view
// turns with the body (side: from its right). The line along the bottom of each cell is the ground.
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { COUNT, JOINTS, PARENT } from '../../packages/motion/Skeleton.ts';
import { FPS } from './signal.mjs';
import { readTake } from './take.mjs';

const FONT = [ '111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111' ];

export class Sheet {

	constructor( width, height ) {

		this.width = width;
		this.height = height;
		this.data = new Uint8Array( width * height * 3 ).fill( 250 );

	}

	dot( x, y, [ r, g, b ] ) {

		x = Math.round( x );
		y = Math.round( y );
		if ( x < 0 || y < 0 || x >= this.width || y >= this.height ) return;
		this.data.set( [ r, g, b ], ( y * this.width + x ) * 3 );

	}

	line( x0, y0, x1, y1, colour, thick = 1 ) {

		const n = Math.ceil( Math.max( Math.abs( x1 - x0 ), Math.abs( y1 - y0 ), 1 ) );
		for ( let i = 0; i <= n; i ++ ) for ( let a = 0; a < thick; a ++ ) for ( let b = 0; b < thick; b ++ ) this.dot( x0 + ( x1 - x0 ) * i / n + a, y0 + ( y1 - y0 ) * i / n + b, colour );

	}

	text( s, x, y, colour = [ 90, 90, 90 ], size = 2 ) {

		for ( const c of String( s ) ) {

			if ( c === '.' ) {

				for ( let a = 0; a < size; a ++ ) for ( let b = 0; b < size; b ++ ) this.dot( x + a, y + 4 * size + b, colour );
				x += 2 * size;
				continue;

			}
			const glyph = FONT[ c ];
			if ( glyph ) for ( let k = 0; k < 15; k ++ ) if ( glyph[ k ] === '1' ) for ( let a = 0; a < size; a ++ ) for ( let b = 0; b < size; b ++ ) this.dot( x + ( k % 3 ) * size + a, y + Math.floor( k / 3 ) * size + b, colour );
			x += 4 * size;

		}

	}

	save( path ) {

		const raw = Buffer.alloc( ( this.width * 3 + 1 ) * this.height );
		for ( let y = 0; y < this.height; y ++ ) Buffer.from( this.data.buffer, y * this.width * 3, this.width * 3 ).copy( raw, y * ( this.width * 3 + 1 ) + 1 );
		const chunk = ( type, body ) => {

			const b = Buffer.concat( [ Buffer.from( type ), body ] ), out = Buffer.alloc( body.length + 12 );
			out.writeUInt32BE( body.length, 0 );
			b.copy( out, 4 );
			out.writeUInt32BE( crc32( b ), body.length + 8 );
			return out;

		};
		const head = Buffer.alloc( 13 );
		head.writeUInt32BE( this.width, 0 );
		head.writeUInt32BE( this.height, 4 );
		head.set( [ 8, 2, 0, 0, 0 ], 8 );
		writeFileSync( path, Buffer.concat( [ Buffer.from( [ 137, 80, 78, 71, 13, 10, 26, 10 ] ), chunk( 'IHDR', head ), chunk( 'IDAT', deflateSync( raw, { level: 6 } ) ), chunk( 'IEND', Buffer.alloc( 0 ) ) ] ) );

	}

}

/** One body: `places` its joints' (legs), seen from the way `angle`, its root at x, the ground at y. */
export function drawBody( sheet, places, root, x, y, scale, view ) {

	const angle = root[ 2 ] + ( view === 'front' ? 0 : Math.PI / 2 );
	const c = Math.cos( angle ), s = Math.sin( angle );
	const at = ( j ) => [ x + ( ( places[ j * 3 ] - root[ 0 ] ) * c - ( places[ j * 3 + 2 ] - root[ 1 ] ) * s ) * scale * ( view === 'front' ? 1 : - 1 ), y - places[ j * 3 + 1 ] * scale ];
	for ( let j = 1; j < COUNT; j ++ ) {

		const a = at( PARENT[ j ] ), b = at( j ), name = JOINTS[ j ];
		sheet.line( ...a, ...b, name.startsWith( 'left' ) ? [ 40, 100, 220 ] : name.startsWith( 'right' ) ? [ 215, 60, 50 ] : [ 40, 40, 40 ], 2 );

	}
	const head = at( JOINTS.indexOf( 'head' ) ), neck = at( JOINTS.indexOf( 'neck' ) );
	const up = [ head[ 0 ] + ( head[ 0 ] - neck[ 0 ] ) * 1.2, head[ 1 ] + ( head[ 1 ] - neck[ 1 ] ) * 1.2 ];
	for ( let a = 0; a < 40; a ++ ) sheet.dot( up[ 0 ] + Math.cos( a * Math.PI / 20 ) * scale * 0.11, up[ 1 ] + Math.sin( a * Math.PI / 20 ) * scale * 0.11, [ 40, 40, 40 ] );

}

export function sheetOf( take, { from = 0, to = take.count / FPS, every = 1, view = 'side', columns = 16, scale = 62 } = {} ) {

	const moments = [];
	for ( let t = from; t <= Math.min( to, ( take.count - 1 ) / FPS ) + 1e-6; t += every ) moments.push( t );
	const w = Math.round( scale * 1.75 ), h = Math.round( scale * 2.35 );
	const sheet = new Sheet( w * Math.min( columns, moments.length ), h * Math.ceil( moments.length / columns ) );
	moments.forEach( ( t, i ) => {

		const f = Math.min( Math.round( t * FPS ), take.count - 1 ), x = ( i % columns ) * w, y = Math.floor( i / columns ) * h;
		sheet.line( x, y + h - 18, x + w - 4, y + h - 18, [ 200, 200, 200 ] );
		drawBody( sheet, take.places.subarray( f * COUNT * 3, ( f + 1 ) * COUNT * 3 ), take.root.subarray( f * 3, f * 3 + 3 ), x + w / 2, y + h - 18, scale, view );
		sheet.text( t.toFixed( 1 ), x + 4, y + h - 13 );
		// a mark under each planted foot
		if ( take.contact[ f ] & 1 ) sheet.line( x + w - 24, y + h - 12, x + w - 16, y + h - 12, [ 40, 100, 220 ], 4 );
		if ( take.contact[ f ] & 2 ) sheet.line( x + w - 12, y + h - 12, x + w - 6, y + h - 12, [ 215, 60, 50 ], 4 );

	} );
	return sheet;

}

if ( import.meta.main ) {

	const args = process.argv.slice( 2 );
	const option = ( name, fallback ) => args.includes( `--${ name }` ) ? args[ args.indexOf( `--${ name }` ) + 1 ] : fallback;
	if ( args.length < 2 || args.includes( '--help' ) ) {

		console.log( 'node tools/motion/sticks.mjs <take.bvh> <out.png> [--from s] [--to s] [--every s] [--view side|front] [--columns N]' );
		process.exit( args.includes( '--help' ) ? 0 : 1 );

	}
	const take = readTake( args[ 0 ], { skeleton: option( 'skeleton' ), source: option( 'source', 'robomocap' ) } );
	sheetOf( take, { from: Number( option( 'from', 0 ) ), to: Number( option( 'to', take.count / FPS ) ), every: Number( option( 'every', 1 ) ), view: option( 'view', 'side' ), columns: Number( option( 'columns', 16 ) ) } ).save( args[ 1 ] );
	console.log( `${ args[ 1 ] }: ${ ( take.count / FPS ).toFixed( 1 ) } s, leg ${ take.leg.toFixed( 3 ) } m, ground ${ take.ground.toFixed( 3 ) } m` );

}
