// The shapes that hold an energy. Whatever one is, a ring, a blade or a body, it is told in one way: by lines that run
// over it, side by side. They answer all that an energy asks (shape.wgsl): where a place on it is, which way is off it
// there, and which way is along it. A new shape is a new bundle of lines and no new shader.
//
// A shape lies in its own room: it stands at 0, and up is the way the event goes (Happening.ts `toward`).
import type { Vec } from '../light/Directions.ts';
import type { Live } from './Live.ts';

/** Where a thing stands and how it is turned and how large it is, in the event's own room: three rows of four numbers, which are where its x, its up and its z point and then where it is. By the second since its own energy begins, `after` in (Happening.ts): copies that stop together count back from that. */
export type Way = ( second: number ) => readonly number[];

export interface Shape {
	/** the points of its lines, one line after the other: where, and which way is off it there. They never change: what is made of them is kept with them (Forms.ts, elements/) */
	at: Float32Array;
	off: Float32Array;
	/** points to a line, evenly spaced */
	long: number;
	/** its lines close on themselves */
	round?: boolean;
	/** how large it is, metres: as its largest eddies are */
	size: number;
	/** how many times it is told, one moment after the other, and how many seconds lie between: a body that moves */
	moments?: number;
	each?: number;
	/** those moments are the last there were, of a body that nobody tells ahead (Live.ts) */
	live?: Readonly<Live[ 'live' ]>;
	/** how it goes, each copy of it its own way; without: it stays where the event is */
	ways?: readonly Way[];
	/** lines of its own that are seen as it fills, `DRAWN` points each: the signs on a disc */
	drawn?: Float32Array;
	/** which of the scene's things it is: one that goes `ways` is drawn where they lead */
	thing?: string;
}

/** Points to a line that a shape is drawn with, and to a thread (threads.wgsl). */
export const DRAWN = 32;

const TURN = 2 * Math.PI;

/** Numbers from 0 to 1 by chance, the same ones at every start. */
export function lots( seed: number ): () => number {

	let s = Math.imul( seed + 1, 2654435761 ) >>> 0;
	return () => {

		s = ( Math.imul( s, 1664525 ) + 1013904223 ) >>> 0;
		let x = s;
		x = Math.imul( x ^ ( x >>> 16 ), 73244475 );
		x = Math.imul( x ^ ( x >>> 16 ), 73244475 );
		return ( ( x ^ ( x >>> 16 ) ) >>> 0 ) / 4294967296;

	};

}

/** Lines over a shape: `place` says where a point is and which way is off it there, for a line and a way along it, both from 0 to 1. */
export function lined( size: number, lines: number, long: number, place: ( line: number, along: number, n: number ) => readonly number[], more: Partial<Shape> = {} ): Shape {

	const at = new Float32Array( lines * long * 3 ), off = new Float32Array( lines * long * 3 );
	for ( let n = 0; n < lines; n ++ ) for ( let k = 0; k < long; k ++ ) {

		const p = place( ( n + 0.5 ) / lines, k / ( long - 1 ), n ), o = ( n * long + k ) * 3;
		at.set( p.slice( 0, 3 ), o );
		off.set( p.slice( 3, 6 ), o );

	}
	return { at, off, long, size, ...more };

}

/** Great circles every way round a ball, as many as `lines`: two axes for each. */
function circles( lines: number, seed: number ): { u: Vec; v: Vec; lot: number }[] {

	const lot = lots( seed );
	return Array.from( { length: lines }, () => {

		const y = 2 * lot() - 1, a = TURN * lot(), out = Math.sqrt( 1 - y * y ), axis: Vec = [ out * Math.cos( a ), y, out * Math.sin( a ) ];
		const side = Math.abs( axis[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], u = [ side[ 1 ] * axis[ 2 ] - side[ 2 ] * axis[ 1 ], side[ 2 ] * axis[ 0 ] - side[ 0 ] * axis[ 2 ], side[ 0 ] * axis[ 1 ] - side[ 1 ] * axis[ 0 ] ], far = Math.hypot( ...u ), one = u.map( ( c ) => c / far ) as unknown as Vec;
		return { u: one, v: [ axis[ 1 ] * one[ 2 ] - axis[ 2 ] * one[ 1 ], axis[ 2 ] * one[ 0 ] - axis[ 0 ] * one[ 2 ], axis[ 0 ] * one[ 1 ] - axis[ 1 ] * one[ 0 ] ], lot: lot() };

	} );

}

/** A small ball that it turns about in, all through: what a palm holds. `wide`: from its middle to its edge, metres. */
export function ball( wide: number ): Shape {

	const all = circles( 96, 5 );
	return lined( 2 * wide, all.length, 49, ( _, along, n ) => {

		const { u, v, lot } = all[ n ], c = Math.cos( TURN * along ), s = Math.sin( TURN * along ), way = u.map( ( a, i ) => a * c + v[ i ] * s ), far = wide * ( 0.35 + 0.65 * Math.sqrt( lot ) );
		return [ ...way.map( ( a ) => a * far ), ...way ];

	}, { round: true } );

}

/** The skin of a ball, or of an egg: a shield, a wave that runs out. How far it goes each way, metres. */
export function shell( wide: number, high = wide ): Shape {

	const all = circles( 160, 9 );
	return lined( wide, all.length, 65, ( _, along, n ) => {

		const { u, v } = all[ n ], c = Math.cos( TURN * along ), s = Math.sin( TURN * along ), way = u.map( ( a, i ) => a * c + v[ i ] * s ), off = [ way[ 0 ] / wide, way[ 1 ] / high, way[ 2 ] / wide ], long = Math.hypot( ...off );
		return [ way[ 0 ] * wide, way[ 1 ] * high, way[ 2 ] * wide, ...off.map( ( a ) => a / long ) ];

	}, { round: true } );

}

/** A ring that looks the way the event goes; `thick`: how thick its rim is. Its lines wind once round the rim on their way. */
export const ring = ( wide: number, thick: number ): Shape => lined( wide, 64, 129, ( line, along ) => {

	const a = TURN * along, b = TURN * ( line + along ), out = Math.cos( b ), up = Math.sin( b ), far = wide + 0.5 * thick * out;
	return [ Math.cos( a ) * far, 0.5 * thick * up, Math.sin( a ) * far, Math.cos( a ) * out, up, Math.sin( a ) * out ];

}, { round: true } );

/** Lines that run out from a middle, over the ground when the event goes up: what strikes it runs about there. */
export const rays = ( wide: number ): Shape => lined( 0.7 * wide, 40, 33, ( line, along, n ) => {

	const a = TURN * line, far = wide * along * ( 0.6 + 0.4 * ( n * 0.618034 % 1 ) );
	return [ Math.cos( a ) * far, 0.02, Math.sin( a ) * far, 0, 1, 0 ];

} );

/** A disc that looks the way the event goes, round a hole; what it holds runs round. */
export const disc = ( wide: number, hole = 0.15 * wide ): Shape => lined( 0.7 * wide, 96, 129, ( line, along ) => {

	const a = TURN * along, far = Math.sqrt( hole * hole + ( wide * wide - hole * hole ) * line );
	return [ Math.cos( a ) * far, 0, Math.sin( a ) * far, 0, 1, 0 ];

}, { round: true } );

/** So many places evenly along a stroke of a few points. */
function evenly( stroke: readonly ( readonly number[] )[], count: number ): number[][] {

	const far = [ 0 ];
	for ( let k = 1; k < stroke.length; k ++ ) far.push( far[ k - 1 ] + Math.hypot( ...stroke[ k ].map( ( v, a ) => v - stroke[ k - 1 ][ a ] ) ) );
	return Array.from( { length: count }, ( _, i ) => {

		const d = i / ( count - 1 ) * far[ far.length - 1 ], k = Math.min( Math.max( far.findIndex( ( f ) => f >= d ), 1 ), stroke.length - 1 ), t = ( d - far[ k - 1 ] ) / Math.max( far[ k ] - far[ k - 1 ], 1e-9 );
		return stroke[ k ].map( ( v, a ) => stroke[ k - 1 ][ a ] + ( v - stroke[ k - 1 ][ a ] ) * t );

	} );

}

/** A flat figure that looks the way the event goes, drawn stroke after stroke: a seal. `strokes`: the points of each, over `wide`; `strands`: how many threads one is drawn with. */
export function figure( wide: number, strokes: readonly ( readonly ( readonly number[] )[] )[], strands = 4 ): Shape {

	const lot = lots( 3 ), lines = strokes.map( ( s ) => evenly( s, 33 ) );
	const shape = lined( 0.5 * wide, lines.length, 33, ( _, along, n ) => {

		const [ x, z ] = lines[ n ][ Math.round( 32 * along ) ];
		return [ x * wide, 0, z * wide, 0, 1, 0 ];

	} );
	return { ...shape, drawn: Float32Array.from( strokes.flatMap( ( s ) => Array.from( { length: strands }, () => {

		const [ x, y, z ] = [ lot(), lot(), lot() ].map( ( v ) => 0.012 * ( v - 0.5 ) );
		return evenly( s, DRAWN ).map( ( p ) => [ ( p[ 0 ] + x ) * wide, y * wide, ( p[ 1 ] + z ) * wide ] );

	} ).flat( 2 ) ) ) };

}

/** Strokes: part of a ring round the middle, from one angle to another. */
export const arc = ( far: number, from: number, to: number ): number[][] => Array.from( { length: 33 }, ( _, k ) => { const a = from + ( to - from ) * k / 32; return [ Math.cos( a ) * far, Math.sin( a ) * far ]; } );

/** A straight line that comes down the way the event goes to where it is, from so far off. */
export const line = ( long: number, wide = 0.01 ): Shape => lined( Math.min( long / 4, 1.5 ), 16, 129, ( n, along ) => {

	const x = Math.cos( TURN * n ), z = Math.sin( TURN * n );
	return [ x * wide, long * ( 1 - along ), z * wide, x, 0, z ];

} );

/** A body whose lines the scene has found (`at`, `off`: three numbers a point). */
export const body = ( at: Float32Array, off: Float32Array, long: number, size: number, more: Partial<Shape> = {} ): Shape => ( { at, off, long, size, ...more } );

/** A blade that points up from where it is held: its lines run along both edges and down the middle of both sides, from there to the point. */
export const blade = ( long: number, wide: number, thing?: string ): Shape => lined( Math.min( long, 0.5 ), 16, 33, ( _, along, n ) => {

	const way = [ [ 1, 0 ], [ 0, 1 ], [ - 1, 0 ], [ 0, - 1 ] ][ n % 4 ], half = 0.5 * wide * ( n % 2 ? 0.2 : 1 ) * Math.sqrt( 1 - along ** 6 );
	return [ way[ 0 ] * half, along * long, way[ 1 ] * half, way[ 0 ], 0, way[ 1 ] ];

}, { thing } );

/** A long body that follows its head along a path, thin at its end, with a neck and two jaws that stand open: a serpent. `path`: where its head is by the second, in the event's own room; `long`: how far back it reaches along that, seconds; `thick`: across, metres. */
export function serpent( path: ( second: number ) => Vec, long: number, thick: number, lasts: number, each = 1 / 30 ): Shape {

	const LINES = 32, POINTS = 129, HEAD = 0.88, moments = Math.ceil( lasts / each ) + 1, at = new Float32Array( moments * LINES * POINTS * 3 ), off = new Float32Array( at.length );
	for ( let m = 0; m < moments; m ++ ) for ( let k = 0; k < POINTS; k ++ ) {

		// (its lines run from the tail to the head and wind about it on their way; those of the head part into an upper and a lower jaw)
		const along = k / ( POINTS - 1 ), goes = flies( path )( m * each - long * ( 1 - along ) ), head = Math.max( along - HEAD, 0 ) / ( 1 - HEAD );
		const half = 0.5 * thick * ( head > 0 ? 0.75 + 0.35 * Math.sin( Math.PI * Math.min( 2.5 * head, 1 ) ) - 0.6 * head : ( 0.25 + 0.75 * Math.sin( 2 * along / HEAD ) ) * Math.min( 1, Math.sqrt( 6 * along ) ) );
		for ( let n = 0; n < LINES; n ++ ) {

			const a = TURN * ( ( n + 0.5 ) / LINES + 2 * ( Math.min( along, HEAD ) - HEAD ) ), c = Math.cos( a ), s = Math.sin( a ), o = ( ( m * LINES + n ) * POINTS + k ) * 3, gapes = Math.sign( s ) * thick * 0.95 * head ** 1.5;
			for ( let i = 0; i < 3; i ++ ) {

				const x = goes[ i * 4 ], z = goes[ i * 4 + 2 ];
				off[ o + i ] = x * c + z * s;
				at[ o + i ] = goes[ i * 4 + 3 ] + ( x * c + z * s ) * half + z * gapes;

			}

		}

	}
	return { at, off, long: POINTS, size: 2 * thick, moments, each };

}

/** The same shape gone another way. */
export const going = ( shape: Shape, ...ways: readonly Way[] ): Shape => ( { ...shape, ways } );

/** Ways: it grows and shrinks as told, over how large it is; and it stands so far off the event, metres. */
export const swells = ( much: ( second: number ) => number, [ x, y, z ]: Vec = [ 0, 0, 0 ] ): Way => ( second ) => {

	const k = much( second );
	return [ k, 0, 0, x, 0, k, 0, y, 0, 0, k, z ];

};

/** Ways: it runs out from its middle, fast at first, `under` metres below the event: a wave, through the air or, where the event is so far over it, along the ground. */
export const outward = ( under = 0 ): Way => swells( ( second ) => 0.4 + 5 * ( 1 - Math.exp( - 2.2 * second ) ), [ 0, - under, 0 ] );

/** Ways: it turns about the way the event goes, so many radians a second, and is as large as told. */
export const turns = ( fast: number, much: ( second: number ) => number = () => 1 ): Way => ( second ) => {

	const k = much( second ), c = k * Math.cos( fast * second ), s = k * Math.sin( fast * second );
	return [ c, 0, s, 0, 0, k, 0, 0, - s, 0, c, 0 ];

};

/** Ways: it stands where `path` has its foot, a blade's hilt, with its up the way that `ahead` tells, and rolls about that by as many radians as told: swords round somebody, their points outward. */
export const points = ( path: ( second: number ) => Vec, ahead: ( second: number ) => readonly number[], rolls: ( second: number ) => number = () => 0, size = 1 ): Way => ( second ) => {

	const at = path( second ), goes = ahead( second ), fast = Math.hypot( ...goes );
	const y: Vec = fast > 1e-6 ? goes.map( ( v ) => v / fast ) as unknown as Vec : [ 0, 1, 0 ], side = Math.abs( y[ 1 ] ) > 0.98 ? [ 1, 0, 0 ] : [ 0, 1, 0 ];
	const across = [ side[ 1 ] * y[ 2 ] - side[ 2 ] * y[ 1 ], side[ 2 ] * y[ 0 ] - side[ 0 ] * y[ 2 ], side[ 0 ] * y[ 1 ] - side[ 1 ] * y[ 0 ] ], far = Math.hypot( ...across ), u = across.map( ( v ) => v / far ), v = [ y[ 1 ] * u[ 2 ] - y[ 2 ] * u[ 1 ], y[ 2 ] * u[ 0 ] - y[ 0 ] * u[ 2 ], y[ 0 ] * u[ 1 ] - y[ 1 ] * u[ 0 ] ];
	const c = Math.cos( rolls( second ) ), s = Math.sin( rolls( second ) );
	// (x, ahead and z of the thing, one beside the other)
	return [ 0, 1, 2 ].flatMap( ( a ) => [ ( u[ a ] * c + v[ a ] * s ) * size, y[ a ] * size, ( u[ a ] * s - v[ a ] * c ) * size, at[ a ] ] );

};

/** Ways: it flies along a path, up being ahead, and rolls about that by as many radians as told. */
export const flies = ( path: ( second: number ) => Vec, rolls?: ( second: number ) => number, size?: number ): Way => points( path, ( second ) => { const before = path( second - 0.01 ), after = path( second + 0.01 ); return after.map( ( v, a ) => v - before[ a ] ); }, rolls, size );
