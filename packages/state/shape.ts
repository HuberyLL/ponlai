// What the value of a fact may be: plain data, in a shape that is told in words, so that it can be written down and compared.
//
// A value goes in through `keep`, which checks it, puts it in one order and freezes it. So what is in the table is the same as what
// a save gives back, to the last bit, and nobody changes it but by a change of the world (World.ts).

/** How a shape is told: a word, or a word and what it is made of. */
export type Told = string | readonly [ string, ...unknown[] ];

export interface Shape<T> {
	readonly told: Told;
	/** The value as it is kept; throws what is wrong with it. */
	keep( value: unknown ): T;
}

export type Cells = Float64Array | Float32Array | Int32Array | Uint8Array;
/** A field of numbers, one for each cell of something, as it is read. It is written by `Edit.cells` alone, and what `get` gave shows only what it was then. */
export interface Field { readonly length: number; readonly [ n: number ]: number; slice( from?: number, to?: number ): Cells }
const CELLS = { f64: Float64Array, f32: Float32Array, i32: Int32Array, u8: Uint8Array };
type CellsKind = keyof typeof CELLS;

const wrong = ( wanted: string, value: unknown ): never => {

	const told = typeof value === 'object' ? JSON.stringify( value ) : String( value );
	throw new TypeError( `${ wanted } was expected, not ${ told && told.length > 60 ? `${ told.slice( 0, 60 ) }...` : told }` );

};

/** A number that is finite: there is no text for the others, so a save would lose them. What has no number yet is `maybe( number )`. */
export const number: Shape<number> = { told: 'number', keep: ( v ) => typeof v === 'number' && Number.isFinite( v ) ? v + 0 : wrong( 'a finite number', v ) };
export const text: Shape<string> = { told: 'text', keep: ( v ) => typeof v === 'string' ? v : wrong( 'a text', v ) };
export const flag: Shape<boolean> = { told: 'flag', keep: ( v ) => typeof v === 'boolean' ? v : wrong( 'true or false', v ) };
/** The id of a thing, or '' for none. The thing may be gone, or in another world. */
export const id: Shape<string> = { told: 'id', keep: text.keep };

/** One of a few words. More of them may be added later; none may be taken away. */
export const one = <const W extends readonly string[]>( ...words: W ): Shape<W[ number ]> => ( {
	told: [ 'one', ...words ],
	keep: ( v ) => words.includes( v as string ) ? v as W[ number ] : wrong( `one of ${ words.join( ', ' ) }`, v ),
} );

export const maybe = <T>( of: Shape<T> ): Shape<T | null> => ( { told: [ 'maybe', of.told ], keep: ( v ) => v === null ? null : of.keep( v ) } );

export const list = <T>( of: Shape<T> ): Shape<readonly T[]> => ( {
	told: [ 'list', of.told ],
	keep: ( v ) => Array.isArray( v ) ? Object.freeze( v.map( ( x ) => of.keep( x ) ) ) : wrong( 'a list', v ),
} );

/** A few values that belong together and are written together, always the same ones: what is new gets a fact of its own. */
export const record = <T extends object>( of: { readonly [ K in keyof T ]: Shape<T[ K ]> } ): Shape<Readonly<T>> => {

	const keys = Object.keys( of ).sort() as ( keyof T & string )[];
	return {
		told: [ 'record', keys.map( ( k ) => [ k, of[ k ].told ] ) ],
		keep: ( v ) => {

			if ( typeof v !== 'object' || v === null || Object.keys( v ).length !== keys.length ) return wrong( `a record of ${ keys.join( ', ' ) }`, v );
			return Object.freeze( Object.fromEntries( keys.map( ( k ) => [ k, of[ k ].keep( ( v as T )[ k ] ) ] ) ) ) as Readonly<T>;

		},
	};

};

/** Values by a name that is not known beforehand. */
export const table = <T>( of: Shape<T> ): Shape<Readonly<Record<string, T>>> => ( {
	told: [ 'table', of.told ],
	keep: ( v ) => isPlain( v ) ? Object.freeze( Object.fromEntries( Object.keys( v ).sort().map( ( k ) => [ k, of.keep( v[ k ] ) ] ) ) ) : wrong( 'a table', v ),
} );

export const cells = ( kind: CellsKind ): Shape<Field> => ( {
	told: [ 'cells', kind ],
	keep: ( v ) => v instanceof CELLS[ kind ] ? v.slice() : wrong( `cells of ${ kind }`, v ),
} );

export const isCells = ( v: unknown ): v is Cells => ArrayBuffer.isView( v );
const isPlain = ( v: unknown ): v is Record<string, unknown> => typeof v === 'object' && v !== null && ! Array.isArray( v ) && ! isCells( v );

/** A value of a fact that nobody here has declared: kept as it is, if it is plain data at all. */
export function keepPlain( v: unknown ): unknown {

	if ( v === null || typeof v === 'string' || typeof v === 'boolean' ) return v;
	if ( typeof v === 'number' ) return number.keep( v );
	if ( isCells( v ) ) return v.slice();
	if ( Array.isArray( v ) ) return Object.freeze( v.map( keepPlain ) );
	if ( isPlain( v ) ) return Object.freeze( Object.fromEntries( Object.entries( v ).map( ( [ k, x ] ) => [ k, keepPlain( x ) ] ) ) );
	return wrong( 'plain data', v );

}

/** Whether every value of the shape told first is one of the shape told second. */
export function widens( from: Told, to: Told ): boolean {

	if ( typeof from === 'string' || typeof to === 'string' ) return from === to;
	if ( from[ 0 ] !== to[ 0 ] ) return false;
	if ( from[ 0 ] === 'one' ) return from.every( ( word ) => to.includes( word ) );
	if ( from[ 0 ] === 'record' ) {

		const a = from[ 1 ] as [ string, Told ][], b = to[ 1 ] as [ string, Told ][];
		return a.length === b.length && a.every( ( [ k, told ], i ) => k === b[ i ][ 0 ] && widens( told, b[ i ][ 1 ] ) );

	}
	return widens( from[ 1 ] as Told, to[ 1 ] as Told );

}

// Values as text: JSON, and cells, which only a whole value can be, under a mark of their own.

const MARK = '$cells';

/** For JSON.stringify: a whole value of a fact. Little-endian, as every machine that runs a browser is. */
export function toJson( v: unknown ): unknown {

	if ( ! isCells( v ) ) return v;
	const kind = ( Object.keys( CELLS ) as CellsKind[] ).find( ( k ) => v instanceof CELLS[ k ] );
	const bytes = new Uint8Array( v.buffer, v.byteOffset, v.byteLength );
	let binary = '';
	for ( let i = 0; i < bytes.length; i += 8192 ) binary += String.fromCharCode( ...bytes.subarray( i, i + 8192 ) );
	return { [ MARK ]: kind, data: btoa( binary ) };

}

export function fromJson( v: unknown ): unknown {

	if ( ! isPlain( v ) || ! Object.hasOwn( v, MARK ) ) return freeze( v );
	const bytes = Uint8Array.from( atob( v.data as string ), ( c ) => c.charCodeAt( 0 ) );
	return new CELLS[ v[ MARK ] as CellsKind ]( bytes.buffer );

}

function freeze( v: unknown ): unknown {

	if ( typeof v === 'object' && v !== null ) Object.values( Object.freeze( v ) ).forEach( freeze );
	return v;

}
