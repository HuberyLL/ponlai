// A creature's skin: one surface of triangles from the nose to the tail, and how each of its points
// follows the bones.
//
// It is not grown here. A sculpted animal is pulled into the creature's measures beforehand
// ( tools/island/creature/pull.mjs ) and comes in a file of its own. A body is the same on both sides, so
// the file holds the left half, and the right one is made of it when it is read.
import { skeletonOf, type Bone, type Skeleton } from './Bones.ts';
import type { Vec } from './Vec.ts';

/** How many bones a point can follow. */
export const HELD = 6;

export interface Skin {
	position: Float32Array;
	normal: Float32Array;
	index: Uint32Array;
	/** the bones each point follows, `HELD` of them, and by how much: together 1 */
	bone: Uint16Array;
	held: Float32Array;
	/** which part of the body's own bare skin each point belongs to ( `parts` names them, the first is none ), and how much: 1 where no hair can grow */
	part: Uint8Array;
	bare: Float32Array;
	/** The body's own coordinates, by which all that grows on it is laid. `high`: from -1 along the middle of the belly to 1 along the middle of the back. `far`: how far the nose is, along the skin. `away`: the way there. `inner`: 1 in the hollow of an ear. */
	high: Float32Array;
	far: Float32Array;
	away: Float32Array;
	inner: Float32Array;
	/** How far each point goes with an eye's lid when that shuts, against the middle of its edge: up to 1 with the upper one, down to -1 with the lower one ( `Socket.lids` ). */
	lid: Float32Array;
	/** the points round each point: those of `i` from `start[ i ]` to `start[ i + 1 ]` */
	start: Uint32Array;
	round: Uint32Array;
}

/** What stands in the skin and does not bend: claws, antlers, tusks. Each point goes with one bone. */
export interface Horn {
	position: Float32Array;
	normal: Float32Array;
	index: Uint32Array;
	bone: Uint16Array;
	/** what each point is of ( `stuffs` names them ), how far from its root to its tip it lies, and how deep in a furrow */
	stuff: Uint8Array;
	along: Float32Array;
	deep: Float32Array;
}

/** Where an eye sits, of the left side. `lids`: they turn about this axis through its middle, the upper one so far down and the lower one so far up until they meet, radians. */
export interface Socket { at: Vec; radius: number; look: Vec; lids?: { axis: Vec; down: number; up: number } }

/** What a body's file tells besides its surfaces. */
export interface BodyHeader {
	/** the middle's and the left side's */
	bones: Bone[];
	/** places by name: the nose's tip, the chin, the corner of the mouth, … */
	marks: Record<string, Vec>;
	eyes: Socket[];
	parts: string[];
	/** what its horn is of: claw, antler, … */
	stuffs?: string[];
	/** whose work it was pulled from */
	credit: string[];
}

/** The left half of a body as its file holds it: `skin.bone` counts by the skeleton's names, sides and all. */
export interface HalfBody extends BodyHeader {
	skin: { position: Float32Array; index: Uint32Array; bone: Uint8Array; held: Float32Array; part: Uint8Array; bare: Float32Array; high: Float32Array; far: Float32Array; away: Float32Array; inner: Float32Array; lid: Float32Array };
	horn?: { position: Float32Array; index: Uint32Array; bone: Uint8Array; stuff: Uint8Array; along: Float32Array; deep: Float32Array };
}

const ARRAYS = { Float32Array, Uint32Array, Uint8Array };
interface Header extends BodyHeader { arrays: Record<string, { type: keyof typeof ARRAYS; at: number; count: number }> }

/** A half body as one file: the length of a header, the header, and the arrays it tells of one after another. */
export function writeBody( { skin, horn, ...told }: HalfBody ): Uint8Array {

	const header: Header = { ...told, arrays: {} }, parts: ArrayBufferView[] = [];
	let at = 0;
	for ( const [ of, group ] of Object.entries( { skin, horn } ) ) for ( const [ name, a ] of Object.entries( group ?? {} ) ) {

		header.arrays[ `${ of }.${ name }` ] = { type: a.constructor.name as keyof typeof ARRAYS, at, count: a.length };
		parts.push( a );
		at += Math.ceil( a.byteLength / 4 ) * 4;

	}
	const text = new TextEncoder().encode( JSON.stringify( header ) ), from = 4 + Math.ceil( text.length / 4 ) * 4, out = new Uint8Array( from + at ).fill( 32, 4, from );
	new DataView( out.buffer ).setUint32( 0, from - 4, true );
	out.set( text, 4 );
	Object.values( header.arrays ).forEach( ( a, i ) => out.set( new Uint8Array( parts[ i ].buffer, parts[ i ].byteOffset, parts[ i ].byteLength ), from + a.at ) );
	return out;

}

/** The whole body in a file: both halves, on its bones. */
export function readBody( file: ArrayBuffer ): Omit<BodyHeader, 'bones'> & { bones: Skeleton; skin: Skin; horn: Horn | null } {

	const from = 4 + new DataView( file ).getUint32( 0, true ), { arrays, bones: half, ...told } = JSON.parse( new TextDecoder().decode( new Uint8Array( file, 4, from - 4 ) ) ) as Header, bones = skeletonOf( half );
	const array = <A>( name: string ) => { const a = arrays[ name ]; return new ARRAYS[ a.type ]( file, from + a.at, a.count ) as A; };
	// (for the right half the bones over against the left one's)
	const right = bones.names.map( ( name ) => bones.names.indexOf( name.replace( /\.[LR]$/, ( s ) => s === '.L' ? '.R' : '.L' ) ) );
	const both = ( of: string ) => { const P = array<Float32Array>( `${ of }.position` ), whole = wholeOf( P, array<Uint32Array>( `${ of }.index` ) ); return { P: Float32Array.from( whole.P ), I: whole.I, n: P.length / 3, other: whole.other }; };
	const s = both( 'skin' ), many = s.P.length / 3, B = array<Uint8Array>( 'skin.bone' ), H = array<Float32Array>( 'skin.held' ), bone = new Uint16Array( many * HELD ), held = new Float32Array( many * HELD );
	const twin = ( i: number ) => i < s.n ? i : s.other[ i - s.n ], of = ( name: string ) => { const a = array<Float32Array>( `skin.${ name }` ); return Float32Array.from( { length: many }, ( _, i ) => a[ twin( i ) ] ); };
	for ( let i = 0; i < many; i ++ ) for ( let k = 0, o = twin( i ); k < HELD; k ++ ) { const b = B[ o * HELD + k ]; bone[ i * HELD + k ] = i < s.n ? b : right[ b ]; held[ i * HELD + k ] = H[ o * HELD + k ]; }
	const way = array<Float32Array>( 'skin.away' ), away = Float32Array.from( { length: many * 3 }, ( _, k ) => { const i = Math.floor( k / 3 ), c = k % 3; return way[ twin( i ) * 3 + c ] * ( i >= s.n && c === 0 ? - 1 : 1 ); } );
	let horn: Horn | null = null;
	if ( arrays[ 'horn.position' ] ) {

		const h = both( 'horn' ), many = h.P.length / 3, one = array<Uint8Array>( 'horn.bone' ), of = ( name: string ) => { const a = array<Float32Array | Uint8Array>( `horn.${ name }` ); return Float32Array.from( { length: many }, ( _, i ) => a[ i < h.n ? i : h.other[ i - h.n ] ] ); };
		horn = { position: h.P, normal: normalsOf( h.P, h.I ), index: h.I, bone: Uint16Array.from( { length: many }, ( _, i ) => i < h.n ? one[ i ] : right[ one[ h.other[ i - h.n ] ] ] ), stuff: Uint8Array.from( of( 'stuff' ) ), along: of( 'along' ), deep: of( 'deep' ) };

	}
	const skin = { position: s.P, normal: normalsOf( s.P, s.I ), index: s.I, bone, held, part: Uint8Array.from( of( 'part' ) ), bare: of( 'bare' ), high: of( 'high' ), far: of( 'far' ), away, inner: of( 'inner' ), lid: of( 'lid' ), ...roundEach( s.I, many ) };
	return { ...told, bones, skin, horn };

}

/** Both halves of a surface whose left one is given. The right one's points follow the left ones, those in the middle belong to both; `other`: which left point each right one mirrors. */
export function wholeOf( P: ArrayLike<number>, I: ArrayLike<number> ) {

	const n = P.length / 3, twin = new Uint32Array( n ), other: number[] = [];
	for ( let i = 0; i < n; i ++ ) if ( Math.abs( P[ i * 3 ] ) < 1e-6 ) twin[ i ] = i; else { twin[ i ] = n + other.length; other.push( i ); }
	const all = new Float64Array( ( n + other.length ) * 3 ), index = new Uint32Array( I.length * 2 );
	all.set( P );
	other.forEach( ( i, k ) => all.set( [ - P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], ( n + k ) * 3 ) );
	index.set( I );
	for ( let t = 0; t < I.length; t += 3 ) index.set( [ twin[ I[ t ] ], twin[ I[ t + 2 ] ], twin[ I[ t + 1 ] ] ], I.length + t );
	return { P: all, I: index, other: Uint32Array.from( other ) };

}

/** Each point's normal: of the triangles round it, by the angle each takes there, so that thin ones do not weigh more. */
export function normalsOf( P: ArrayLike<number>, I: ArrayLike<number> ) {

	const N = new Float32Array( P.length ), E = new Float64Array( 9 );
	for ( let t = 0; t < I.length; t += 3 ) {

		for ( let k = 0; k < 3; k ++ ) {

			const a = I[ t + k ] * 3, b = I[ t + ( k + 1 ) % 3 ] * 3, x = P[ b ] - P[ a ], y = P[ b + 1 ] - P[ a + 1 ], z = P[ b + 2 ] - P[ a + 2 ], l = Math.sqrt( x * x + y * y + z * z ) || 1;
			E[ k * 3 ] = x / l; E[ k * 3 + 1 ] = y / l; E[ k * 3 + 2 ] = z / l;

		}
		const x = E[ 1 ] * E[ 5 ] - E[ 2 ] * E[ 4 ], y = E[ 2 ] * E[ 3 ] - E[ 0 ] * E[ 5 ], z = E[ 0 ] * E[ 4 ] - E[ 1 ] * E[ 3 ], l = Math.sqrt( x * x + y * y + z * z );
		if ( l < 1e-9 ) continue;
		for ( let k = 0; k < 3; k ++ ) {

			const o = ( k + 2 ) % 3 * 3, c = - ( E[ k * 3 ] * E[ o ] + E[ k * 3 + 1 ] * E[ o + 1 ] + E[ k * 3 + 2 ] * E[ o + 2 ] ), w = Math.acos( Math.max( - 1, Math.min( 1, c ) ) ) / l, q = I[ t + k ] * 3;
			N[ q ] += x * w; N[ q + 1 ] += y * w; N[ q + 2 ] += z * w;

		}

	}
	for ( let i = 0; i < N.length; i += 3 ) { const l = Math.hypot( N[ i ], N[ i + 1 ], N[ i + 2 ] ) || 1; N[ i ] /= l; N[ i + 1 ] /= l; N[ i + 2 ] /= l; }
	return N;

}

/** The points round each point: those of `i` from `start[ i ]` to `start[ i + 1 ]`. */
export function roundEach( I: ArrayLike<number>, n: number ) {

	const many = new Uint32Array( n + 1 );
	for ( let i = 0; i < I.length; i ++ ) many[ I[ i ] + 1 ] += 2;
	for ( let i = 0; i < n; i ++ ) many[ i + 1 ] += many[ i ];
	const all = new Uint32Array( I.length * 2 ), at = many.slice();
	for ( let i = 0; i < I.length; i += 3 ) for ( let k = 0; k < 3; k ++ ) { all[ at[ I[ i + k ] ] ++ ] = I[ i + ( k + 1 ) % 3 ]; all[ at[ I[ i + k ] ] ++ ] = I[ i + ( k + 2 ) % 3 ]; }
	const start = new Uint32Array( n + 1 ), round: number[] = [];
	for ( let i = 0; i < n; i ++ ) {

		for ( const q of new Set( all.subarray( many[ i ], many[ i + 1 ] ) ) ) round.push( q );
		start[ i + 1 ] = round.length;

	}
	return { start, round: Uint32Array.from( round ) };

}

/** `values` ( `wide` to a point ) evened out along the skin, `turns` times. */
export function spread( skin: Skin, values: Float32Array, wide: number, turns: number, share = 0.6 ) {

	const n = skin.start.length - 1;
	let a = values, b: Float32Array = new Float32Array( values.length );
	for ( let t = 0; t < turns; t ++ ) {

		for ( let i = 0; i < n; i ++ ) {

			const s = skin.start[ i ], e = skin.start[ i + 1 ];
			for ( let k = 0; k < wide; k ++ ) {

				let m = 0;
				for ( let j = s; j < e; j ++ ) m += a[ skin.round[ j ] * wide + k ];
				b[ i * wide + k ] = a[ i * wide + k ] * ( 1 - share ) + share * m / ( e - s );

			}

		}
		[ a, b ] = [ b, a ];

	}
	return a;

}
