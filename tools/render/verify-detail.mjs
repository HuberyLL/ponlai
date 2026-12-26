// Checks what the detail system builds (packages/render/detail/), on the CPU, with no GPU.
//
// It builds five small things, a bumpy closed ball, a crowd of loose leaves, a thing with the crowd standing in
// it many times over, a tuft of long blades and a flat plate with stains, and checks that
// - no level is said to be finer than what it was made from, and a group's ball holds its members' (else a place would be
//   drawn twice or not at all);
// - the ball stays closed to the last bit where near and coarse levels meet, seen from close by;
// - from near to far each thing hides as much as its finest, and takes ever fewer triangles;
// - the finest is drawn whole when no error is allowed;
// - long loose blades stay where they are: what is drawn of them lies within a pixel of the finest;
// - stains on a flat plate, which has no shape to lose, are still there where they are many pixels wide;
// - the same input gives the same bytes.
// Which blocks a view takes is found by the rule of the shader (packages/render/detail/walk.wgsl), written again here.
//
// Usage:
//   node tools/render/verify-detail.mjs
//
// Options: none.
//
// Output: one line on stdout for each thing, its triangles at the distances; a failed assertion's message on stderr.
//
// GPU lock and browser: neither; node strips the imported TypeScript itself.
//
// Cost: a few seconds, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { assert } from '../kit/assert-count.mjs';
import { build, CORNER, PART } from '../../packages/render/detail/data.ts';
import { hidden } from '../../packages/render/detail/Measure.ts';
import { meshoptReady } from '../../packages/render/detail/Meshopt.ts';
import { pack } from '../../packages/render/detail/Pack.ts';
import { mulberry32 } from '../../packages/render/util/noise.ts';

await meshoptReady();
const S = CORNER.size;

function ball( rows ) {

	const corners = [], index = [], columns = rows * 2;
	for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j < columns; j ++ ) {

		const a = i / rows * Math.PI, b = j / columns * 2 * Math.PI, n = i === 0 ? [ 0, 1, 0 ] : i === rows ? [ 0, - 1, 0 ] : [ Math.sin( a ) * Math.cos( b ), Math.cos( a ), Math.sin( a ) * Math.sin( b ) ];
		const r = 0.5 + 0.03 * Math.sin( n[ 0 ] * 17 ) * Math.sin( n[ 1 ] * 13 ) * Math.sin( n[ 2 ] * 19 );
		corners.push( n[ 0 ] * r, n[ 1 ] * r, n[ 2 ] * r, ...n, 0, 0, 0.5, 0.5, 0.5, 0.5, 0, 0, 0 );
		if ( i < rows ) {

			const c = i * columns + j, d = i * columns + ( j + 1 ) % columns;
			if ( i > 0 ) index.push( c, d, c + columns );
			if ( i < rows - 1 ) index.push( d, d + columns, c + columns );

		}

	}
	return { corners: Float32Array.from( corners ), index: Uint32Array.from( index ), material: new Uint8Array( index.length / 3 ) };

}

function leaves( count, reach ) {

	const rng = mulberry32( 5 ), corners = [], index = [], way = () => { for ( ;; ) { const v = [ rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1 ], l = Math.hypot( ...v ); if ( l < 1 && l > 0.1 ) return v.map( ( x ) => x / l ); } };
	for ( let k = 0; k < count; k ++ ) {

		const n = way(), h = way(), x = [ n[ 1 ] * h[ 2 ] - n[ 2 ] * h[ 1 ], n[ 2 ] * h[ 0 ] - n[ 0 ] * h[ 2 ], n[ 0 ] * h[ 1 ] - n[ 1 ] * h[ 0 ] ], l = Math.hypot( ...x ), y = [ n[ 1 ] * x[ 2 ] - n[ 2 ] * x[ 1 ], n[ 2 ] * x[ 0 ] - n[ 0 ] * x[ 2 ], n[ 0 ] * x[ 1 ] - n[ 1 ] * x[ 0 ] ];
		const m = way().map( ( v ) => v * reach * Math.cbrt( rng() ) ), first = corners.length / S;
		for ( const [ u, v ] of [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] ) corners.push( ...m.map( ( c, a ) => c + ( x[ a ] * u * 0.004 + y[ a ] * v * 0.012 ) / l ), ...n, u, v, rng() * 0.2 + 0.4, 0.5, 0.5, rng(), 0, 0, 0 );
		index.push( first, first + 1, first + 2, first, first + 2, first + 3 );

	}
	return { corners: Float32Array.from( corners ), index: Uint32Array.from( index ), material: new Uint8Array( index.length / 3 ) };

}

/** What a view takes of a packed thing, as corners and triangles of its own, read back from the packed numbers. */
function taken( packed, eye, focal, limit ) {

	const { nodes, blocks, parts, corners, triangles } = packed, nf = new Float32Array( nodes ), nu = new Uint32Array( nodes ), bf = new Float32Array( blocks ), bu = new Uint32Array( blocks ), pf = new Float32Array( parts ), pu = new Uint32Array( parts );
	const out = [], index = [], sheet = [];
	const stands = ( m, x, y, z ) => [ 0, 4, 8 ].map( ( k ) => m[ k ] * x + m[ k + 1 ] * y + m[ k + 2 ] * z + m[ k + 3 ] );
	const size = ( m ) => Math.hypot( m[ 0 ], m[ 4 ], m[ 8 ] );
	const seen = ( m, f, o, error ) => { const c = stands( m, f[ o ], f[ o + 1 ], f[ o + 2 ] ); return error * size( m ) * focal / Math.max( Math.hypot( c[ 0 ] - eye[ 0 ], c[ 1 ] - eye[ 1 ], c[ 2 ] - eye[ 2 ] ) - f[ o + 3 ] * size( m ), 0.02 ); };
	const walk = ( node, m ) => {

		const o = node * 8;
		if ( seen( m, nf, o, nf[ o + 4 ] ) <= limit ) return;
		const first = nu[ o + 5 ], count = nu[ o + 6 ] & 0xffffff, kind = nu[ o + 6 ] >>> 24;
		for ( let k = first; k < first + count; k ++ ) if ( kind === 0 ) walk( k, m );
		else if ( kind === 2 ) {

			const p = pf.subarray( k * 16, k * 16 + 12 ), columns = [ 0, 1, 2 ].map( ( c ) => stands( m, p[ c ], p[ 4 + c ], p[ 8 + c ] ).map( ( v, a ) => v - m[ a * 4 + 3 ] ) ), at = stands( m, p[ 3 ], p[ 7 ], p[ 11 ] );
			walk( pu[ k * 16 + 12 ], [ 0, 1, 2 ].flatMap( ( r ) => [ columns[ 0 ][ r ], columns[ 1 ][ r ], columns[ 2 ][ r ], at[ r ] ] ) );

		} else {

			const b = k * 16;
			if ( seen( m, bf, b + 4, bf[ b + 8 ] ) > limit ) continue;
			const base = out.length / S, n = bu[ b + 11 ];
			for ( let c = 0; c < n >>> 16; c ++ ) {

				const w = ( bu[ b + 9 ] + c ) * 6, step = bf[ b + 15 ];
				out.push( ...stands( m, bf[ b + 12 ] + step * ( corners[ w ] & 0xffff ), bf[ b + 13 ] + step * ( corners[ w ] >>> 16 ), bf[ b + 14 ] + step * ( corners[ w + 1 ] & 0xffff ) ), ...new Array( S - 3 ).fill( 0 ) );
				out[ out.length - S + CORNER.tone ] = ( corners[ w + 4 ] & 255 ) / 255;

			}
			for ( let t = bu[ b + 10 ]; t < bu[ b + 10 ] + ( n & 0xffff ); t ++ ) {

				index.push( base + ( triangles[ t ] & 255 ), base + ( ( triangles[ t ] >>> 8 ) & 255 ), base + ( ( triangles[ t ] >>> 16 ) & 255 ) );
				sheet.push( packed.materials[ triangles[ t ] >>> 24 ].sheet );

			}

		}

	};
	walk( packed.roots[ 0 ].node, [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0 ] );
	return { corners: Float32Array.from( out ), index: Uint32Array.from( index ), sheet };

}

function ordered( thing ) {

	for ( const g of thing.groups ) for ( const b of g.blocks ) {

		const from = thing.blocks[ b ].from;
		if ( from < 0 ) continue;
		const f = thing.groups[ from ], d = Math.hypot( f.ball[ 0 ] - g.ball[ 0 ], f.ball[ 1 ] - g.ball[ 1 ], f.ball[ 2 ] - g.ball[ 2 ] );
		assert.ok( g.error > f.error, `${ thing.name }: a level is said to be finer than what it was made from` );
		assert.ok( d + f.ball[ 3 ] <= g.ball[ 3 ] * ( 1 + 1e-5 ), `${ thing.name }: a group's ball does not hold what it was made from` );

	}

}

const FOCAL = 1000, stone = { name: 'stone', sheet: false }, leaf = { name: 'leaf', sheet: true };
const crowd = build( 'crowd', leaves( 4000, 0.3 ), [ leaf ] ), rng = mulberry32( 3 ), at = new Float32Array( 40 * PART );
for ( let p = 0; p < 40; p ++ ) {

	const a = rng() * 6.283, c = Math.cos( a ), s = Math.sin( a ), size = 0.7 + 0.6 * rng();
	at.set( [ c * size, 0, s * size, rng() * 2 - 1, 0, size, 0, rng() * 2 - 1, - s * size, 0, c * size, rng() * 2 - 1, 0, 1 ], p * PART );

}
const things = [
	{ thing: build( 'ball', ball( 90 ), [ stone ] ), closed: true, wide: 0.55 },
	{ thing: crowd, wide: 0.32 },
	{ thing: build( 'crowds', ball( 40 ), [ stone, leaf ], { kinds: [ crowd ], kind: new Uint16Array( 40 ), at } ), wide: 2 },
];
for ( const { thing, closed, wide } of things ) {

	ordered( thing );
	const packed = pack( [ thing ] ), way = [ 0.36, 0.48, 0.8 ], counts = [];
	const whole = taken( packed, way, FOCAL, 0 );
	assert.equal( whole.index.length / 3, packed.roots[ 0 ].finest, `${ thing.name }: the finest is not drawn whole` );
	for ( const far of [ wide * 1.3, wide * 4, wide * 16, wide * 64 ] ) {

		const view = taken( packed, way.map( ( v ) => v * far ), FOCAL, 1 ), pixel = far / FOCAL;
		counts.push( view.index.length / 3 );
		if ( closed ) {

			// every edge is walked once each way
			const edges = new Map(), name = ( c ) => Array.from( view.corners.subarray( c * S, c * S + 3 ) ).join( ' ' );
			for ( let i = 0; i < view.index.length; i ++ ) {

				const a = name( view.index[ i ] ), b = name( view.index[ i % 3 === 2 ? i - 2 : i + 1 ] );
				edges.set( `${ a }|${ b }`, ( edges.get( `${ a }|${ b }` ) ?? 0 ) + 1 );
				edges.set( `${ b }|${ a }`, ( edges.get( `${ b }|${ a }` ) ?? 0 ) - 1 );

			}
			assert.equal( [ ...edges.values() ].filter( ( n ) => n !== 0 ).length, 0, `${ thing.name }: a gap opens, ${ far } m away` );

		}
		const cell = Math.max( pixel, wide / 90 ), covers = ( v ) => hidden( v.corners, v.index, ( t ) => v.sheet[ t ], [ 0, 0, 0 ], wide * 1.1, cell ), share = covers( view ) / covers( whole );
		assert.ok( Math.abs( share - 1 ) < 0.03, `${ thing.name }: ${ far } m away it hides ${ share.toFixed( 3 ) } of what its finest does` );

	}
	assert.ok( counts.every( ( n, i ) => i === 0 || n <= counts[ i - 1 ] ) && counts[ 3 ] < counts[ 0 ] / 3, `${ thing.name }: no fewer triangles further away: ${ counts.join( ', ' ) }` );
	console.log( `verify-detail: ${ thing.name }: ${ packed.roots[ 0 ].finest } triangles, from near to far ${ counts.join( ', ' ) }` );

}
/** Long narrow blades, bent and pointed at both ends, each a strip of its own: fewer corners make them narrower. */
function blades( count, reach ) {

	const rng = mulberry32( 11 ), corners = [], index = [], LONG = 12;
	for ( let k = 0; k < count; k ++ ) {

		const a = rng() * 6.283, m = [ 0, 1, 2 ].map( () => ( rng() - 0.5 ) * 2 * reach ), c = Math.cos( a ), s = Math.sin( a ), first = corners.length / S, tone = 0.4 + 0.2 * rng();
		for ( let i = 0; i <= LONG; i ++ ) for ( const v of [ - 1, 1 ] ) {

			const t = i / LONG, x = ( t - 0.5 ) * 0.2, w = v * 0.01 * Math.sin( Math.PI * ( 0.03 + 0.94 * t ) );
			corners.push( m[ 0 ] + x * c - w * s, m[ 1 ] - 0.05 * t * t, m[ 2 ] + x * s + w * c, 0, 1, 0, t, v, tone, 0.5, 0.5, 0.5, 0, 0, 0 );

		}
		for ( let i = 0; i < LONG; i ++ ) index.push( first + 2 * i, first + 2 * i + 1, first + 2 * i + 3, first + 2 * i, first + 2 * i + 3, first + 2 * i + 2 );

	}
	return { corners: Float32Array.from( corners ), index: Uint32Array.from( index ), material: new Uint8Array( index.length / 3 ) };

}

/** How far a point is from the nearest of the blades' own points, laid out finely along each. */
const tuft = blades( 500, 0.3 ), dense = new Map(), CELL = 0.01, slot = ( x, y, z ) => `${ Math.floor( x / CELL ) } ${ Math.floor( y / CELL ) } ${ Math.floor( z / CELL ) }`;
for ( let t = 0; t < tuft.index.length; t += 3 ) for ( let u = 0; u <= 8; u ++ ) for ( let v = 0; u + v <= 8; v ++ ) {

	const p = [ 0, 1, 2 ].map( ( a ) => ( tuft.corners[ tuft.index[ t ] * S + a ] * ( 8 - u - v ) + tuft.corners[ tuft.index[ t + 1 ] * S + a ] * u + tuft.corners[ tuft.index[ t + 2 ] * S + a ] * v ) / 8 ), key = slot( ...p );
	if ( ! dense.has( key ) ) dense.set( key, [] );
	dense.get( key ).push( p );

}
const strays = ( x, y, z ) => {

	let least = CELL;
	for ( const i of [ - 1, 0, 1 ] ) for ( const j of [ - 1, 0, 1 ] ) for ( const k of [ - 1, 0, 1 ] ) for ( const p of dense.get( slot( x + i * CELL, y + j * CELL, z + k * CELL ) ) ?? [] ) least = Math.min( least, Math.hypot( p[ 0 ] - x, p[ 1 ] - y, p[ 2 ] - z ) );
	return least;

};
const grass = pack( [ build( 'blades', tuft, [ leaf ] ) ] ), astray = [ 0.7, 1.4, 2.8, 5.6 ].map( ( far ) => {

	const { corners, index } = taken( grass, [ 0.48 * far, 0.36 * far, 0.8 * far ], FOCAL, 1 ), pixel = far / FOCAL, by = [];
	for ( let c = 0; c < corners.length; c += S ) by.push( strays( corners[ c ], corners[ c + 1 ], corners[ c + 2 ] ) / pixel );
	by.sort( ( a, b ) => a - b );
	return { far, count: index.length / 3, most: by[ Math.floor( by.length * 0.99 ) ] };

} );
console.log( `verify-detail: blades: ${ tuft.index.length / 3 } triangles, ${ astray.map( ( a ) => `${ a.count } at most ${ a.most.toFixed( 2 ) } pixels astray` ).join( ', ' ) }` );
for ( const a of astray ) assert.ok( a.most < 1, `blades: ${ a.far } m away some lie ${ a.most.toFixed( 2 ) } pixels off their places` );
// (round stains 60 mm wide, seen where that is 20 pixels, and where it is 5)
const stain = ( x, y ) => Math.hypot( ( ( x * 10 ) % 1 + 1 ) % 1 - 0.5, ( ( y * 10 ) % 1 + 1 ) % 1 - 0.5 ) < 0.3 ? 0.8 : 0.4, N = 160, plate = { corners: new Float32Array( ( N + 1 ) ** 2 * S ), index: new Uint32Array( N * N * 6 ), material: new Uint8Array( N * N * 2 ) };
for ( let j = 0, q = 0; j <= N; j ++ ) for ( let i = 0; i <= N; i ++ ) {

	const c = j * ( N + 1 ) + i, x = i / N - 0.5, y = j / N - 0.5;
	plate.corners.set( [ x, y, 0, 0, 0, 1, x, y, stain( x, y ), 0.5, 0.5, 0.5, 0, 0, 0 ], c * S );
	if ( i < N && j < N ) for ( const k of [ c, c + 1, c + N + 2, c, c + N + 2, c + N + 1 ] ) plate.index[ q ++ ] = k;

}
const stained = pack( [ build( 'plate', plate, [ stone ] ) ] ), lost = [ [ 3, 0 ], [ 3, 1 ], [ 12, 1 ] ].map( ( [ far, limit ] ) => {

	const { corners, index } = taken( stained, [ 0, 0, far ], FOCAL, limit );
	let off = 0;
	for ( let j = 0; j < index.length; j += 3 ) {

		const [ a, b, c ] = [ 0, 1, 2 ].map( ( k ) => corners.subarray( index[ j + k ] * S, index[ j + k ] * S + S ) ), mean = ( k ) => ( a[ k ] + b[ k ] + c[ k ] ) / 3;
		off += Math.abs( mean( CORNER.tone ) - stain( mean( 0 ), mean( 1 ) ) ) * Math.abs( ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( c[ 0 ] - a[ 0 ] ) ) / 2;

	}
	return { off, count: index.length / 3 };

} );
console.log( `verify-detail: plate: ${ N * N * 2 } triangles, ${ lost.map( ( l ) => `${ l.count } with its stains ${ ( l.off / 0.4 * 100 ).toFixed( 1 ) } % off` ).join( ', ' ) }` );
assert.ok( lost[ 1 ].off < lost[ 0 ].off + 0.4 * 0.04 && lost[ 2 ].off < lost[ 0 ].off + 0.4 * 0.1, 'the plate loses its stains where they can be seen' );
assert.ok( lost[ 0 ].count > 4 * lost[ 1 ].count && lost[ 1 ].count > lost[ 2 ].count, 'the plate takes no fewer triangles further away' );
const bytes = ( t ) => { const p = pack( [ t ] ); return Buffer.concat( [ p.nodes, p.blocks, p.corners.buffer, p.triangles.buffer ].map( ( b ) => Buffer.from( b ) ) ); };
assert.ok( bytes( build( 'crowd', leaves( 4000, 0.3 ), [ leaf ] ) ).equals( bytes( crowd ) ), 'the same leaves gave other bytes' );
console.log( 'verify-detail: ok' );
