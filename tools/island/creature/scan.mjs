// A scanned animal ( .glb ) as triangles in the body's own axes, and what a plane cuts out of it.
import { readFileSync } from 'node:fs';

const KIND = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

const times = ( a, b ) => Array.from( { length: 16 }, ( _, i ) => [ 0, 1, 2, 3 ].reduce( ( s, k ) => s + a[ k * 4 + i % 4 ] * b[ ( i >> 2 ) * 4 + k ], 0 ) );
const placed = ( n ) => {

	if ( n.matrix ) return n.matrix;
	const [ x, y, z, w ] = n.rotation ?? [ 0, 0, 0, 1 ], [ a, b, c ] = n.scale ?? [ 1, 1, 1 ], t = n.translation ?? [ 0, 0, 0 ];
	return [ ( 1 - 2 * ( y * y + z * z ) ) * a, 2 * ( x * y + z * w ) * a, 2 * ( x * z - y * w ) * a, 0, 2 * ( x * y - z * w ) * b, ( 1 - 2 * ( x * x + z * z ) ) * b, 2 * ( y * z + x * w ) * b, 0, 2 * ( x * z + y * w ) * c, 2 * ( y * z - x * w ) * c, ( 1 - 2 * ( x * x + y * y ) ) * c, 0, ...t, 1 ];

};

/** Pitch, yaw and roll in degrees as a matrix, row by row. */
const turned = ( turn ) => { const [ p, y, r ] = turn.map( ( a ) => a * Math.PI / 180 ), sx = Math.sin( p ), cx = Math.cos( p ), sy = Math.sin( y ), cy = Math.cos( y ), sz = Math.sin( r ), cz = Math.cos( r ); return [ cy * cz + sy * sx * sz, - cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, - sx, - sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx ]; };

/**
 * `turn`: pitch, yaw, roll in degrees, then `scale`, then `move`: the scan's numbers brought to x the
 * animal's left, y up, z ahead, in the kind's own unit. `nodes`: only the parts so named. `keep`: only
 * what lies in this box after that, without the board it stands on.
 */
export function readScan( file, { nodes, turn = [ 0, 0, 0 ], scale = 1, move = [ 0, 0, 0 ], keep } = {} ) {

	const b = readFileSync( file );
	if ( b.toString( 'latin1', 0, 4 ) !== 'glTF' ) throw new Error( `${ file } is not a .glb` );
	let J = null, B = null;
	for ( let o = 12; o < b.length; ) { const l = b.readUInt32LE( o ), kind = b.readUInt32LE( o + 4 ), d = b.subarray( o + 8, o + 8 + l ); if ( kind === 0x4e4f534a ) J = JSON.parse( d.toString( 'utf8' ) ); else B ??= d; o += 8 + l; }
	const packed = ( J.extensionsRequired ?? [] ).filter( ( e ) => /draco|meshopt|quantization/.test( e ) );
	if ( packed.length ) throw new Error( `${ file } is packed with ${ packed.join( ', ' ) }: save it unpacked first` );
	const read = ( i ) => {

		const a = J.accessors[ i ], v = J.bufferViews[ a.bufferView ], T = KIND[ a.componentType ], w = WIDE[ a.type ], size = T.BYTES_PER_ELEMENT, stride = v.byteStride ?? w * size, from = B.byteOffset + ( v.byteOffset ?? 0 ) + ( a.byteOffset ?? 0 ), out = new T( a.count * w ), view = new DataView( B.buffer, from );
		const get = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16', 5121: 'getUint8' }[ a.componentType ];
		for ( let k = 0; k < a.count; k ++ ) for ( let c = 0; c < w; c ++ ) out[ k * w + c ] = view[ get ]( k * stride + c * size, true );
		return out;

	};
	const R = turned( turn ), points = [], corners = [];
	let count = 0;
	const walk = ( i, M ) => {

		const n = J.nodes[ i ], W = times( M, placed( n ) );
		if ( n.mesh !== undefined && ( ! nodes || nodes.some( ( q ) => ( n.name ?? '' ).includes( q ) ) ) ) for ( const q of J.meshes[ n.mesh ].primitives ) {

			const v = read( q.attributes.POSITION ), at = new Float32Array( v.length ), index = q.indices === undefined ? Uint32Array.from( { length: v.length / 3 }, ( _, k ) => k ) : read( q.indices );
			for ( let k = 0; k < v.length; k += 3 ) {

				const a = [ 0, 1, 2 ].map( ( c ) => W[ c ] * v[ k ] + W[ 4 + c ] * v[ k + 1 ] + W[ 8 + c ] * v[ k + 2 ] + W[ 12 + c ] );
				for ( let c = 0; c < 3; c ++ ) at[ k + c ] = ( R[ c * 3 ] * a[ 0 ] + R[ c * 3 + 1 ] * a[ 1 ] + R[ c * 3 + 2 ] * a[ 2 ] ) * scale + move[ c ];

			}
			points.push( at );
			corners.push( Uint32Array.from( index, ( k ) => k + count ) );
			count += v.length / 3;

		}
		for ( const c of n.children ?? [] ) walk( c, W );

	};
	for ( const i of J.scenes[ J.scene ?? 0 ].nodes ) walk( i, [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ] );
	const position = new Float32Array( count * 3 );
	let o = 0;
	for ( const a of points ) { position.set( a, o ); o += a.length; }
	const inside = ( k ) => ! keep || [ 0, 1, 2 ].every( ( c ) => position[ k * 3 + c ] >= keep.low[ c ] && position[ k * 3 + c ] <= keep.high[ c ] );
	const index = [];
	for ( const a of corners ) for ( let k = 0; k < a.length; k += 3 ) if ( inside( a[ k ] ) && inside( a[ k + 1 ] ) && inside( a[ k + 2 ] ) ) index.push( a[ k ], a[ k + 1 ], a[ k + 2 ] );
	return { position, index: Uint32Array.from( index ), credit: J.asset.extras ?? {} };

}

/** A thinned scan ( thin.mjs ), brought to stand in the same way: two numbers, how many points and triangles it has, then those. */
export function readMesh( file, { turn = [ 0, 0, 0 ], scale = 1, move = [ 0, 0, 0 ] } = {} ) {

	const b = readFileSync( file ), n = b.readUInt32LE( 0 ), m = b.readUInt32LE( 4 ), from = b.byteOffset + 8, position = new Float32Array( b.buffer.slice( from, from + n * 12 ) ), R = turned( turn );
	for ( let k = 0; k < position.length; k += 3 ) { const a = [ position[ k ], position[ k + 1 ], position[ k + 2 ] ]; for ( let c = 0; c < 3; c ++ ) position[ k + c ] = ( R[ c * 3 ] * a[ 0 ] + R[ c * 3 + 1 ] * a[ 1 ] + R[ c * 3 + 2 ] * a[ 2 ] ) * scale + move[ c ]; }
	return { position, index: new Uint32Array( b.buffer.slice( from + n * 12, from + n * 12 + m * 12 ) ) };

}

/** The lines a plane through `at` cuts out of the scan, in its own two axes: four numbers a line, from ( side, up ) to ( side, up ). */
export function cutAt( { position: P, index: I }, at, ahead, side, up ) {

	const n = P.length / 3, d = new Float32Array( n ), out = [];
	for ( let k = 0; k < n; k ++ ) d[ k ] = ( P[ k * 3 ] - at[ 0 ] ) * ahead[ 0 ] + ( P[ k * 3 + 1 ] - at[ 1 ] ) * ahead[ 1 ] + ( P[ k * 3 + 2 ] - at[ 2 ] ) * ahead[ 2 ];
	const flat = ( a, b ) => {

		const f = d[ a ] / ( d[ a ] - d[ b ] ), q = [ 0, 1, 2 ].map( ( c ) => P[ a * 3 + c ] + ( P[ b * 3 + c ] - P[ a * 3 + c ] ) * f - at[ c ] );
		out.push( q[ 0 ] * side[ 0 ] + q[ 1 ] * side[ 1 ] + q[ 2 ] * side[ 2 ], q[ 0 ] * up[ 0 ] + q[ 1 ] * up[ 1 ] + q[ 2 ] * up[ 2 ] );

	};
	for ( let k = 0; k < I.length; k += 3 ) {

		const a = I[ k ], b = I[ k + 1 ], c = I[ k + 2 ], x = d[ a ] > 0, y = d[ b ] > 0, z = d[ c ] > 0;
		if ( x === y && y === z ) continue;
		if ( x !== y ) flat( a, b );
		if ( y !== z ) flat( b, c );
		if ( z !== x ) flat( c, a );

	}
	return out;

}
