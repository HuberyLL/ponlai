// How a tile of ground is sent over a network: a fifth of what the graphics card reads ( format.ts ), and nothing of it is worked out
// that the browser cannot do in a millisecond or two.
//
// A corner lies close to where the three before it say it does, so only what is left over is told, and the corners come in the order in which
// the quads ask for them, so that most of those need not be named. That is laid out in columns of bytes, one for each thing that is
// told, which any packer makes small: here deflate, that every browser undoes by itself ( `DecompressionStream` ). A place is told to a
// thirty-second of a cell, and the same in all tiles of a level. Each tile stands alone: it needs no other to be read.
import { bytesOf, riseOf, type Tile, VERTEX } from './format.ts';

/** so many steps of a place are told as one ( across, and upwards, where a step is four times as long ), and of the way a corner faces */
const PLACE = 16, TALLER = 4, FACES = 2;
/** the columns: which corner a quad asks for ( 0 one that is new, or how far it lies from the one before ), then of a new one its place, the way it faces and what is there, less what was to be expected; which corner of the coarser ground it goes over into, and of a new one of those the same */
const COLUMNS = [ 'asks', 'asks+', 'x', 'x+', 'y', 'y+', 'z', 'z+', 'u', 'v', 'a', 'b', 'c', 'd', 'over', 'over+', 'X', 'X+', 'Y', 'Y+', 'Z', 'Z+', 'U', 'V', 'A', 'B', 'C', 'D' ] as const;
const HEAD = COLUMNS.length * 4 + 4;

const folded = ( v: number ): number => v < 0 ? - 2 * v - 1 : 2 * v;
const unfolded = ( v: number ): number => v & 1 ? - ( v + 1 ) / 2 : v / 2;

/** Upwards steps are counted from where the tile's own begin, which lies on no step of these: how far off, in steps of the tile. */
const offOf = ( t: Pick<Tile, 'level' | 'low' | 'high' | 'base'>, one: number ): number => { const from = Math.round( t.base / riseOf( t ) ); return ( ( from % one ) + one ) % one; };
/** how many of a tile's upward steps are told as one: the same height in every tile of a level, or there would be gaps between them */
const tallOf = ( t: Pick<Tile, 'level' | 'low' | 'high'>, plain: number ): number => Math.max( 1, Math.round( TALLER * plain / riseOf( t ) ) );

/** the length of an upward step of a tile of that level that does not reach high, metres */
const plainOf = ( { level }: Pick<Tile, 'level'> ): number => riseOf( { level, low: 0, high: 0 } );
/** The most corners that are told of: how far one lies from another is told round this, so that it always goes into two bytes. */
const ROUND = 65533;
/** what a column says of a corner that is known, and that is not 0: how far on or back it lies from the one before */
const wayTo = ( to: number, from: number ): number => { let d = to - from; if ( d > ROUND >> 1 ) d -= ROUND; else if ( d < - ( ROUND >> 1 ) ) d += ROUND; return d < 0 ? d : d + 1; };
const goneTo = ( from: number, way: number ): number => ( from + ( way < 0 ? way : way - 1 ) + ROUND ) % ROUND;
/** A cliff with more corners than that stays as it is: its quarters are numbered each by itself. */
const asIs = ( t: Tile ): boolean => t.vertices > ROUND || t.firsts.some( ( f ) => f > 0 );

/** What is to be packed of a tile's bytes. */
export function squeezed( t: Tile, bytes: ArrayBuffer ): Uint8Array<ArrayBuffer> {

	if ( asIs( t ) ) return new Uint8Array( bytes );
	const plain = plainOf( t ), v = new Uint32Array( bytes, 0, t.vertices * VERTEX ), quads = new Uint16Array( bytes, t.vertices * VERTEX * 4, t.quads * 4 ), columns: number[][] = COLUMNS.map( () => [] );
	const put = ( column: number, n: number ): void => { columns[ column ].push( n & 255 ); }, wide = ( column: number, n: number ): void => { const f = folded( n ); columns[ column ].push( f & 255 ); columns[ column + 1 ].push( f >> 8 ); };
	const tall = tallOf( t, plain ), off = offOf( t, tall ), above = offOf( t, 2 * tall ), seat = new Int32Array( t.vertices ).fill( - 1 ), overs = new Map<string, number>(), values = new Values( t.vertices );
	/** a corner in the steps it is told in; one of the coarser ground in twice as long ones, `by`, as that has them itself */
	const read = ( o: number, by: number, off: number, out: Int32Array ): void => {

		out[ 0 ] = Math.round( ( v[ o ] & 65535 ) / PLACE / by );
		out[ 1 ] = Math.round( ( ( v[ o ] >>> 16 ) + off ) / tall / by );
		out[ 2 ] = Math.round( ( v[ o + 1 ] & 65535 ) / PLACE / by );
		out[ 3 ] = Math.min( 255 / FACES | 0, Math.round( ( v[ o + 1 ] >>> 16 & 255 ) / FACES ) );
		out[ 4 ] = Math.min( 255 / FACES | 0, Math.round( ( v[ o + 1 ] >>> 24 ) / FACES ) );
		for ( let c = 0; c < 4; c ++ ) out[ 5 + c ] = v[ o + 2 ] >>> 8 * c & 255;

	};
	const own = new Int32Array( 9 ), over = new Int32Array( 9 ), guess = new Int32Array( 9 );
	let count = 0, last = 0, lastOver = 0;
	const ring = new Int32Array( 4 );
	for ( let q = 0; q < quads.length; q += 4 ) {

		// first which corners it has, then what the new ones are like
		const before = count;
		for ( let e = 0; e < 4; e ++ ) {

			const a = quads[ q + e ];
			if ( seat[ a ] < 0 ) { wide( 0, 0 ); seat[ a ] = count ++; } else wide( 0, wayTo( seat[ a ], last ) );
			last = ring[ e ] = seat[ a ];

		}
		for ( let e = 0; e < 4; e ++ ) {

			if ( ring[ e ] < before || ring.indexOf( ring[ e ] ) < e ) continue;
			values.guess( ring, e, guess );
			read( quads[ q + e ] * VERTEX, 1, off, own );
			values.set( ring[ e ], own );
			for ( let c = 0; c < 3; c ++ ) wide( 2 + 2 * c, own[ c ] - guess[ c ] );
			for ( let c = 3; c < 9; c ++ ) put( 5 + c, own[ c ] - guess[ c ] );
			read( quads[ q + e ] * VERTEX + 3, 2, above, over );
			const key = over.join(), to = overs.get( key );
			if ( to === undefined ) {

				lastOver = overs.size;
				overs.set( key, lastOver );
				wide( 14, 0 );
				for ( let c = 0; c < 3; c ++ ) wide( 16 + 2 * c, over[ c ] - ( own[ c ] >> 1 ) );
				for ( let c = 3; c < 9; c ++ ) put( 19 + c, over[ c ] - own[ c ] );
				continue;

			}
			wide( 14, wayTo( to, lastOver ) );
			lastOver = to;

		}

	}
	const out = new Uint8Array( HEAD + columns.reduce( ( s, c ) => s + c.length, 0 ) ), head = new Uint32Array( out.buffer, 0, COLUMNS.length + 1 );
	head[ 0 ] = count;
	let at = HEAD;
	columns.forEach( ( c, k ) => { head[ k + 1 ] = c.length; out.set( c, at ); at += c.length; } );
	return out;

}

/** The tile's bytes again, as the graphics card reads them, from what was packed of it. */
export function opened( t: Tile, packed: ArrayBuffer ): ArrayBuffer {

	if ( asIs( t ) ) return packed;
	const plain = plainOf( t ), told = new Uint8Array( packed ), head = new Uint32Array( packed, 0, COLUMNS.length + 1 ), at = new Int32Array( COLUMNS.length );
	for ( let k = 0, o = HEAD; k < COLUMNS.length; k ++ ) { at[ k ] = o; o += head[ k + 1 ]; }
	if ( head[ 0 ] !== t.vertices ) throw new Error( `world: a tile has ${ head[ 0 ] } corners and was to have ${ t.vertices }` );
	const bytes = new ArrayBuffer( bytesOf( t ) ), v = new Uint32Array( bytes, 0, t.vertices * VERTEX ), quads = new Uint16Array( bytes, t.vertices * VERTEX * 4, t.quads * 4 );
	const wide = ( column: number ): number => unfolded( told[ at[ column ] ++ ] | told[ at[ column + 1 ] ++ ] << 8 );
	const tall = tallOf( t, plain ), off = offOf( t, tall ), above = offOf( t, 2 * tall ), values = new Values( t.vertices ), overs = new Uint32Array( t.vertices * 3 );
	const own = new Int32Array( 9 ), over = new Int32Array( 9 ), guess = new Int32Array( 9 );
	const write = ( from: Int32Array, by: number, off: number, to: Uint32Array, o: number ): void => {

		to[ o ] = Math.min( 65535, from[ 0 ] * PLACE * by ) | Math.min( 65535, Math.max( 0, from[ 1 ] * tall * by - off ) ) << 16;
		to[ o + 1 ] = Math.min( 65535, from[ 2 ] * PLACE * by ) | from[ 3 ] * FACES << 16 | from[ 4 ] * FACES << 24;
		to[ o + 2 ] = from[ 5 ] | from[ 6 ] << 8 | from[ 7 ] << 16 | from[ 8 ] << 24;

	};
	let count = 0, last = 0, many = 0, lastOver = 0;
	const ring = new Int32Array( 4 );
	for ( let q = 0; q < quads.length; q += 4 ) {

		const before = count;
		for ( let e = 0; e < 4; e ++ ) {

			const asks = wide( 0 );
			last = asks === 0 ? count ++ : goneTo( last, asks );
			quads[ q + e ] = ring[ e ] = last;

		}
		for ( let e = 0; e < 4; e ++ ) {

			if ( ring[ e ] < before || ring.indexOf( ring[ e ] ) < e ) continue;
			values.guess( ring, e, guess );
			for ( let c = 0; c < 3; c ++ ) own[ c ] = guess[ c ] + wide( 2 + 2 * c );
			for ( let c = 3; c < 9; c ++ ) own[ c ] = guess[ c ] + told[ at[ 5 + c ] ++ ] & 255;
			values.set( ring[ e ], own );
			write( own, 1, off, v, ring[ e ] * VERTEX );
			const to = wide( 14 );
			if ( to === 0 ) {

				for ( let c = 0; c < 3; c ++ ) over[ c ] = ( own[ c ] >> 1 ) + wide( 16 + 2 * c );
				for ( let c = 3; c < 9; c ++ ) over[ c ] = own[ c ] + told[ at[ 19 + c ] ++ ] & 255;
				write( over, 2, above, overs, many * 3 );
				lastOver = many ++;

			} else lastOver = goneTo( lastOver, to );
			for ( let c = 0; c < 3; c ++ ) v[ ring[ e ] * VERTEX + 3 + c ] = overs[ lastOver * 3 + c ];

		}

	}
	return bytes;

}

/** The corners as far as they are known, nine numbers each, and what a new one is expected to be. */
class Values {

	private readonly all: Int32Array;

	constructor( count: number ) { this.all = new Int32Array( count * 9 ); }

	set( k: number, from: Int32Array ): void { this.all.set( from, k * 9 ); }

	/** What the corner `e` of a quad is expected to be, by those of its corners that came before it. */
	guess( ring: Int32Array, e: number, out: Int32Array ): void {

		const { all } = this, own = ring[ e ], known = ( k: number ): number => ring[ ( e + k ) & 3 ] < own ? ring[ ( e + k ) & 3 ] : - 1, next = known( 1 ), over = known( 2 ), before = known( 3 );
		if ( next >= 0 && over >= 0 && before >= 0 ) {

			for ( let c = 0; c < 5; c ++ ) out[ c ] = all[ next * 9 + c ] + all[ before * 9 + c ] - all[ over * 9 + c ];
			for ( let c = 5; c < 9; c ++ ) out[ c ] = all[ before * 9 + c ];
			return;

		}
		const near = before >= 0 ? before : next >= 0 ? next : over >= 0 ? over : own - 1;
		for ( let c = 0; c < 9; c ++ ) out[ c ] = near >= 0 ? all[ near * 9 + c ] : 0;

	}

}
