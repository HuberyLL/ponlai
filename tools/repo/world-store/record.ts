// A generated record as bytes and back, for the dev server's world store (tools/repo/vite-world-store.mjs).
//
// It keeps what the browser's cache keeps, a structured clone: every typed array bit for bit, two
// views of one buffer still views of one buffer, -0, NaN and undefined as they are. What a record
// has no business holding (a function, a cycle) throws, and the record is not stored.
//
// Layout: the header's length (uint32, little endian), the header (JSON: the value with its buffers
// replaced by their numbers, and each buffer's length), then the buffers, each from a multiple of 8.

type Head = [ value: unknown, lengths: number[] ];

const VIEWS = { Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array, DataView } as const;
const pad = ( n: number ) => Math.ceil( n / 8 ) * 8;

export function encodeRecord( value: unknown ): Uint8Array<ArrayBuffer> {

	const buffers = new Map<ArrayBufferLike, number>();
	const id = ( b: ArrayBufferLike ) => buffers.get( b ) ?? ( buffers.set( b, buffers.size ), buffers.size - 1 );
	// (everything but text, true, false, null and plain numbers is a list opened by its kind)
	const put = ( v: unknown ): unknown => {

		if ( v === null || typeof v === 'string' || typeof v === 'boolean' ) return v;
		if ( typeof v === 'number' ) return Number.isFinite( v ) && ! Object.is( v, - 0 ) ? v : [ 'n', Object.is( v, - 0 ) ? '-0' : String( v ) ];
		if ( v === undefined ) return [ 'u' ];
		if ( typeof v !== 'object' ) throw new TypeError( `a record cannot hold a ${ typeof v }` );
		if ( ArrayBuffer.isView( v ) ) {

			const name = v.constructor.name;
			if ( ! ( name in VIEWS ) ) throw new TypeError( `a record cannot hold a ${ name }` );
			return [ 'v', name, id( v.buffer ), v.byteOffset, name === 'DataView' ? v.byteLength : ( v as Uint8Array ).length ];

		}
		if ( v instanceof ArrayBuffer ) return [ 'b', id( v ) ];
		if ( Array.isArray( v ) ) return [ 'a', ...v.map( put ) ];
		if ( v instanceof Map ) return [ 'm', ...[ ...v ].map( ( [ k, x ] ) => [ put( k ), put( x ) ] ) ];
		if ( v instanceof Set ) return [ 's', ...[ ...v ].map( put ) ];
		return [ 'o', ...Object.entries( v ).map( ( [ k, x ] ) => [ k, put( x ) ] ) ];

	};
	const body = put( value ), list = [ ...buffers.keys() ];
	const head = new TextEncoder().encode( JSON.stringify( [ body, list.map( ( b ) => b.byteLength ) ] satisfies Head ) );
	const start = pad( 4 + head.length ), out = new Uint8Array( list.reduce( ( n, b ) => n + pad( b.byteLength ), start ) );
	new DataView( out.buffer ).setUint32( 0, head.length, true );
	out.set( head, 4 );
	let at = start;
	for ( const b of list ) { out.set( new Uint8Array( b ), at ); at += pad( b.byteLength ); }
	return out;

}

export function decodeRecord( bytes: ArrayBuffer ): unknown {

	const length = new DataView( bytes ).getUint32( 0, true );
	const [ body, lengths ] = JSON.parse( new TextDecoder().decode( new Uint8Array( bytes, 4, length ) ) ) as Head;
	let at = pad( 4 + length );
	// (a buffer each, as the clone has: the worker hands them on one by one)
	const buffers = lengths.map( ( n ) => { const b = bytes.slice( at, at + n ); at += pad( n ); if ( b.byteLength !== n ) throw new Error( 'a record cut short' ); return b; } );
	const get = ( v: unknown ): unknown => {

		if ( ! Array.isArray( v ) ) return v;
		const [ kind, ...rest ] = v as [ string, ...unknown[] ];
		switch ( kind ) {

			case 'n': return Number( rest[ 0 ] );
			case 'u': return undefined;
			case 'v': return new ( VIEWS[ rest[ 0 ] as keyof typeof VIEWS ] as new ( b: ArrayBuffer, from: number, length: number ) => ArrayBufferView )( buffers[ rest[ 1 ] as number ], rest[ 2 ] as number, rest[ 3 ] as number );
			case 'b': return buffers[ rest[ 0 ] as number ];
			case 'a': return rest.map( get );
			case 'm': return new Map( ( rest as [ unknown, unknown ][] ).map( ( [ k, x ] ) => [ get( k ), get( x ) ] ) );
			case 's': return new Set( rest.map( get ) );
			case 'o': return Object.fromEntries( ( rest as [ string, unknown ][] ).map( ( [ k, x ] ) => [ k, get( x ) ] ) );
			default: throw new Error( `a record of an unknown kind ${ kind }` );

		}

	};
	return get( body );

}
