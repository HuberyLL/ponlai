// What an event's energies come to that shapes hold (Happening.ts `Held`), as the shaders read them (shape.wgsl,
// power.wgsl), and the light they give to the things round them: plain numbers, without a GPU.
import { cross, unit, type Vec } from '../light/Directions.ts';
import type { Lamp } from '../light/Lamps.ts';
import { PARTS, followed, overBy, shinesAt, type Followed } from './Course.ts';
import type { Happening, Held } from './Happening.ts';
import { DRAWN, type Shape } from './Shape.ts';

/** One energy of an event, worked out: from which second until which there is something of it to be seen. */
export interface Holding { of: Happening; held: Held; shape: Shape; course: Followed; begins: number; from: number; over: number; size: number; much: number }

/** Threads to a skein and bits to a thread (power.wgsl), numbers to a skein and to an energy, and rows of four to a shape (shape.wgsl). */
export const THREADS = 32, BITS = DRAWN, SKEIN = 8, POWER = 32, FORM = 6;
/** How many skeins an energy has, if it does not say. */
const SKEINS = 220;
/** So many times a second a shape's way is asked, and for so many seconds: one that goes on for longer stays from then on where it has come to. */
const OFTEN = 60, LONGEST = 40;
const FLOWS = { comes: 0, stays: 1, goes: 2, draws: 3 };

/** The three rows of an event's own room: it stands at 0 there, and up is the way it goes. */
export function roomOf( { at, toward = [ 0, 1, 0 ], size = 1 }: Happening ): number[] {

	const up = unit( toward ), z = unit( cross( Math.abs( up[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], up ) ), x = cross( up, z );
	return [ 0, 1, 2 ].flatMap( ( a ) => [ x[ a ] * size, up[ a ] * size, z[ a ] * size, at[ a ] ] );

}

/** One stands in the other. */
const within = ( a: readonly number[], b: readonly number[] ): number[] => [ 0, 1, 2 ].flatMap( ( r ) => [ 0, 1, 2, 3 ].map( ( c ) => a[ r * 4 ] * b[ c ] + a[ r * 4 + 1 ] * b[ 4 + c ] + a[ r * 4 + 2 ] * b[ 8 + c ] + ( c === 3 ? a[ r * 4 + 3 ] : 0 ) ) );

/** Works out all energies of some events; `bodies`: the shapes a scene lends by name. */
export function holdings( happenings: readonly Happening[], bodies: Readonly<Record<string, Shape>> = {} ): Holding[] {

	return happenings.flatMap( ( of ) => ( of.kind.holds ?? [] ).map( ( held ) => {

		const { size = 1, much = 1, when, until = Infinity } = of, { what, where, how, after = 0 } = held, root = Math.sqrt( size ), shape = typeof where === 'string' ? bodies[ where ] : where;
		if ( ! shape ) throw new Error( `effects: no body is called '${ String( where ) }'` );
		const begins = when + after * root, course = followed( how, until - begins );
		return { of, held, shape, course, begins, size, much: much * ( held.much ?? 1 ), from: begins - ( course.comes.whole > 0 && what.torn === undefined ? ( what.arrives ?? 0.6 ) * root : 0 ), over: begins + overBy( course ) + 2.6 * what.lives * root };

	} ) );

}

const folded = ( x: number, y: number, z: number ): number => {

	const s = Math.max( Math.abs( x ) + Math.abs( y ) + Math.abs( z ), 1e-9 ), side = ( v: number ) => v < 0 ? - 1 : 1, u = x / s, v = y / s, [ a, b ] = z < 0 ? [ ( 1 - Math.abs( v ) ) * side( u ), ( 1 - Math.abs( u ) ) * side( v ) ] : [ u, v ];
	return ( ( Math.round( a * 32767 ) & 0xffff ) | ( Math.round( b * 32767 ) << 16 ) ) >>> 0;

};

/** How much of it there is at a second. */
export const muchOf = ( { course: { long, holds, until, much }, begins }: Holding, time: number ): number => {

	const since = time - begins, own = since < holds ? since : since < until ? holds : since - until + holds, x = Math.min( Math.max( own / long, 0 ), 1 ) * PARTS, i = Math.min( Math.floor( x ), PARTS - 1 );
	return much[ i ] + ( much[ i + 1 ] - much[ i ] ) * ( x - i );

};

/** What is under way to a shape is drawn out far, and so much brighter than it is once it is there (threads.wgsl). */
const COMING = 1.4;
/** How long what is late takes to fade, over how long it is under way. */
const LATE = 0.35;
/** What part of what is still under way is seen: all of it until the last of it is due; then it fades, and is gone with what it came for. */
function lateOf( one: Holding, time: number ): number {

	const { held: { what: { arrives = 0.6 } }, course: { comes }, begins, size } = one, end = begins + comes.due[ PARTS - 1 ], late = Math.max( ( time - end ) / ( LATE * arrives * Math.sqrt( size ) ), 0 );
	return late <= 0 ? 1 : late >= 1 ? 0 : ( 1 - late * late * ( 3 - 2 * late ) ) * Math.min( muchOf( one, time ) / Math.max( muchOf( one, end ), 1e-6 ), 1 );

}
/** How brightly shines what is under way at a second, over how the whole does when it is full: each bit is for so long, and the threads that are due together come in one after another. */
function comingAt( one: Holding, time: number ): number {

	const { held: { what: { arrives = 0.6, long, torn } }, course: { comes }, begins, size } = one, root = Math.sqrt( size ), under = arrives * root, spread = 0.6 * Math.max( long, arrives ) * root, since = time - begins;
	if ( torn !== undefined || comes.whole <= 0.02 ) return 0;
	let share = 0;
	for ( let j = 0; j < PARTS; j += 4 ) share += Math.max( Math.min( comes.due[ j ] + spread, since + under ) - Math.max( comes.due[ j ], since ), 0 ) / spread;
	return COMING * comes.whole * share * 4 / PARTS * lateOf( one, time );

}

/** How a copy of a shape stands at a second since its energy began, in the world. */
export const standsAt = ( { of, shape: { ways } }: Holding, copy: number, since: number ): number[] => ways ? within( roomOf( of ), ways[ copy ]( since ) ) : roomOf( of );

/** The way a shape's lines go on the whole. */
function flowOf( { at, long, moments = 1 }: Shape ): Vec {

	const lines = at.length / 3 / long / moments, sum = [ 0, 0, 0 ];
	for ( let n = 0; n < lines; n ++ ) for ( let a = 0; a < 3; a ++ ) sum[ a ] += at[ ( ( n + 1 ) * long - 1 ) * 3 + a ] - at[ n * long * 3 + a ];
	return Math.hypot( ...sum ) < 1e-6 ? [ 0, 1, 0 ] : unit( sum as unknown as Vec );

}

/** All shapes and courses in one block (shape.wgsl `forms`), and the energies (power.wgsl). */
export function told( all: readonly Holding[] ): { forms: Float32Array; powers: Float32Array } {

	const parts: Float32Array[] = [], where = new Map<unknown, number>();
	let end = Math.max( all.length, 1 ) * FORM;
	/** puts one part behind the others, once for all who share it, and says where it begins */
	const put = ( key: unknown, make: () => Float32Array ): number => {

		const there = where.get( key );
		if ( there !== undefined ) return there;
		const part = make(), begins = end;
		parts.push( part );
		where.set( key, begins );
		end += part.length / 4;
		return begins;

	};
	const heads = new Float32Array( end * 4 ), whole = new Uint32Array( heads.buffer ), powers = new Float32Array( Math.max( all.length, 1 ) * POWER ), counted = new Uint32Array( powers.buffer );
	all.forEach( ( one, i ) => {

		const { of, held: { what }, shape, course, begins, over, size, much } = one, { at, off, long, moments = 1, each = 0, ways, drawn, round } = shape, root = Math.sqrt( size ), lines = at.length / 3 / long / moments;
		const points = put( at, () => {

			const packed = new Float32Array( at.length / 3 * 4 ), bits = new Uint32Array( packed.buffer );
			for ( let p = 0; p < at.length / 3; p ++ ) {

				packed.set( at.subarray( p * 3, p * 3 + 3 ), p * 4 );
				bits[ p * 4 + 3 ] = folded( off[ p * 3 ], off[ p * 3 + 1 ], off[ p * 3 + 2 ] );

			}
			return packed;

		} );
		const framed = ways ? Math.ceil( ( Math.min( over - begins, LONGEST ) + 0.1 ) * OFTEN ) + 1 : 1, copies = ways?.length ?? 1;
		const frames = put( {}, () => Float32Array.from( Array.from( { length: copies * framed }, ( _, k ) => standsAt( one, Math.floor( k / framed ), ( k % framed ) / OFTEN - ( ways ? 0.05 : 0 ) ) ).flat() ) );
		const curve = put( {}, () => {

			const { comes, goes, much: there, come } = course, table = new Float32Array( ( 2 * PARTS + 1 ) * 4 );
			for ( let k = 0; k < PARTS; k ++ ) table.set( [ comes.due[ k ], comes.rate[ k ], goes.due[ k ], goes.rate[ k ] ], k * 4 );
			for ( let k = 0; k <= PARTS; k ++ ) table.set( [ there[ k ], come[ k ] ], ( PARTS + k ) * 4 );
			return table;

		} );
		const lined = drawn && put( drawn, () => Float32Array.from( { length: drawn.length / 3 * 4 }, ( _, k ) => k % 4 < 3 ? drawn[ ( k >> 2 ) * 3 + k % 4 ] : 0 ) );
		const o = i * FORM * 4;
		whole.set( [ points, lines, long, moments, frames, copies, framed, round ? 1 : 0 ], o );
		heads.set( [ ways ? begins - 0.05 : begins, 1 / OFTEN, each, shape.size * size, ...flowOf( shape ) ], o + 8 );
		whole[ o + 15 ] = curve;
		heads.set( [ course.long, course.holds, course.until, course.goes.whole ], o + 16 );
		whole.set( [ lined ?? 0, drawn ? drawn.length / 3 / DRAWN : 0 ], o + 20 );
		heads.set( [ begins, course.comes.whole ], o + 22 );
		const { hot, cool, curls, torn = 0, long: drawnOut, lives, cools, clings = 1e6, runs, lifts = 0, rises = 0, arrives = 0.6, broad, fine, reach = 2.4, whirls = 0, throws = 4, fling = 0, forks = 1, frays = 0.4 } = what;
		powers.set( [
			...hot, curls, ...cool, torn, 0, 0, 0, 0, ...unit( of.toward ?? [ 0, 1, 0 ] ), 0,
			drawnOut * root, lives * root, cools * root, clings * root, runs * Math.sqrt( shape.size ) * root, lifts * root, rises, arrives * root,
			Math.min( broad, 0.2 * shape.size ) * size, fine * root, reach * Math.sqrt( shape.size ) * size, whirls / root, throws * root * much ** 0.25, fling, forks, frays,
		], i * POWER );
		counted[ i * POWER + 11 ] = of.seed >>> 0;
		counted[ i * POWER + 15 ] = i;

	} );
	const forms = new Float32Array( end * 4 );
	forms.set( heads );
	let at = heads.length;
	for ( const part of parts ) {

		// (as bits: some of them are whole numbers, and one of those may be no number at all)
		new Uint32Array( forms.buffer ).set( new Uint32Array( part.buffer, part.byteOffset, part.length ), at );
		at += part.length;

	}
	return { forms, powers };

}

/** The skeins that may be seen at a second (power.wgsl `Skein`), of all that is threads of light. Where there is no room for so many, every flow has fewer of them, each so much the brighter, and none goes without. */
export function skeinsAt( all: readonly Holding[], time: number, room: number ): Float32Array {

	// (`light`: what a flow sends out in all; `by`: so many of its skeins only make sense together)
	const flows: { form: number; flow: number; many: number; light: number; veils: number; eddy: number; by: number }[] = [], list: number[] = [];
	all.forEach( ( one, form ) => {

		const { held: { what }, shape, course: { comes, goes, ...course }, begins, from, over, size, much } = one;
		if ( what.of !== undefined || time < from || time > over || what.gives <= 0 ) return;
		const { skeins = SKEINS, veils = 0, torn, forks = 1, lives, long, cools, reach = 2.4, throws = 4, gives } = what, root = Math.sqrt( size ), since = time - begins, wide = shape.size * size, light = Math.PI * gives * much * size * size;
		const add = ( flow: number, many: number, light: number, eddy: number, by = 1 ) => flows.push( { form, flow, many, light, veils, eddy, by } ), first = ( due: Float32Array ) => due[ 0 ], last = ( due: Float32Array ) => due[ PARTS - 1 ], many = Math.round( skeins * Math.min( Math.sqrt( much ), 2 ) ), late = comes.whole > 0.02 ? lateOf( one, time ) : 0;
		if ( torn !== undefined ) {

			// (an arc and its branches share what there is: the arc itself takes the most of it)
			const arcs = Math.max( 1, Math.round( many / forks ) );
			add( FLOWS.stays, arcs * forks, light * 1.6 * forks, wide, forks );

		} else {

			const seen = cools * ( 1 - Math.exp( - lives / cools ) ) / ( lives + long );
			if ( late > 0 ) add( FLOWS.comes, Math.max( 8, Math.round( 0.9 * many * comes.whole ) ), light * comes.whole * late, Math.min( 0.6 * reach * Math.sqrt( shape.size ) * size, 2.5 ) );
			if ( since > 0 && since < course.long + course.until - course.holds + lives * root * 1.5 ) add( FLOWS.stays, Math.max( 8, Math.round( 0.5 * many ) ), light / seen, Math.min( wide, 2.5 ) );
			if ( goes.whole > 0.02 && since > first( goes.due ) - 0.1 && since < last( goes.due ) + 2.6 * lives * root ) add( FLOWS.goes, Math.max( 8, Math.round( 0.9 * many * goes.whole ) ), light * goes.whole / ( cools * root ), Math.min( Math.max( wide, 0.14 * throws * root * Math.max( ...[ 64, 256, 448 ].map( ( k ) => goes.rate[ k ] ) ) ** 0.72 ), 2.5 ) );

		}
		if ( shape.drawn && since > 0 && since < course.long + course.until - course.holds ) {

			const n = Math.ceil( shape.drawn.length / 3 / DRAWN / THREADS );
			add( FLOWS.draws, n, light, wide, n );

		}

	} );
	const fits = Math.min( room / flows.reduce( ( n, { many } ) => n + many, 0 ), 1 );
	for ( const { form, flow, many, light, veils, eddy, by } of flows ) {

		const n = Math.max( Math.floor( many / by * fits ), 1 ) * by;
		for ( let own = 0; own < n; own ++ ) list.push( form, flow, own, n, light / ( n * THREADS * ( BITS - 1 ) ), ( own * 0.618034 + 0.31 ) % 1 < veils ? 1 : 0, eddy, 0 );

	}
	const numbers = Float32Array.from( list.slice( 0, room * SKEIN ) ), whole = new Uint32Array( numbers.buffer );
	for ( let k = 0; k < numbers.length; k += SKEIN ) whole.set( list.slice( k, k + 4 ), k );
	return numbers;

}

/** Places on a shape at a second, evenly strewn over it and always the same ones; a little off it, so that a body does not hide them. */
export function placesOn( one: Holding, time: number, count: number ): Vec[] {

	const { shape: { at, off, long, moments = 1, each = 1, ways }, begins, size } = one, lines = at.length / 3 / long / moments, since = time - begins, moment = Math.min( Math.max( Math.round( since / each ), 0 ), moments - 1 ) * lines * long, copies = ways?.length ?? 1;
	const stands = Array.from( { length: Math.min( copies, count ) }, ( _, c ) => standsAt( one, Math.floor( c * copies / Math.min( copies, count ) ), since ) );
	return Array.from( { length: count }, ( _, i ) => {

		const p = ( moment + Math.floor( ( i + 0.5 ) / count * lines ) * long + Math.floor( ( i * 0.618034 + 0.5 ) % 1 * long ) ) * 3, m = stands[ i % stands.length ], away = 0.05 * Math.min( one.shape.size, 1 ) / Math.max( size, 1e-3 );
		const q = [ 0, 1, 2 ].map( ( a ) => at[ p + a ] + off[ p + a ] * away );
		return [ 0, 4, 8 ].map( ( r ) => m[ r ] * q[ 0 ] + m[ r + 1 ] * q[ 1 ] + m[ r + 2 ] * q[ 2 ] + m[ r + 3 ] ) as unknown as Vec;

	} );

}

/** The light that falls out of a ring that is seen through, from places all over its inside. `light`: how bright the place behind it is on the whole. */
export function windowFor( one: Holding, time: number, light: Vec ): Lamp | null {

	const { shape: { at, long }, begins, over, course } = one, much = time < begins || time > over ? 0 : Math.min( 2 * muchOf( one, time ), 1 );
	if ( much <= 1e-3 || time > begins + overBy( course ) ) return null;
	// (what a disc sends straight on is its brightness times its area)
	const m = standsAt( one, 0, time - begins ), large = Math.PI * ( m[ 0 ] ** 2 + m[ 4 ] ** 2 + m[ 8 ] ** 2 ) * ( at[ 0 ] ** 2 + at[ 1 ] ** 2 + at[ 2 ] ** 2 );
	const places = Array.from( { length: SPOTS }, ( _, i ) => {

		const p = Math.floor( i * 0.618034 % 1 * ( long - 1 ) ) * 3, out = 0.9 * Math.sqrt( ( i + 0.5 ) / SPOTS ), q = [ 0, 1, 2 ].map( ( a ) => at[ p + a ] * out );
		return { at: [ 0, 4, 8 ].map( ( r ) => m[ r ] * q[ 0 ] + m[ r + 1 ] * q[ 1 ] + m[ r + 2 ] * q[ 2 ] + m[ r + 3 ] ) as unknown as Vec, share: 1 / SPOTS };

	} );
	return { places, light: light.map( ( c ) => c * much * large ) as unknown as Vec, top: 1, eyes: 3, size: 512, follows: true };

}

/** Spots to a lamp: of all lamps there may be 128 together (Lamps.ts). */
const SPOTS = 16;

/** The lamp of one energy at a second; none while it gives no light. `ground`: how high it is at a place along x and z. */
export function lampFor( one: Holding, time: number, ground?: ( x: number, z: number ) => number ): Lamp | null {

	const { held: { what: { hot, cool, gives, cools, torn } }, course, begins, from, over, size, much } = one, shines = time < from || time > over ? 0 : shinesAt( course, time - begins, cools * Math.sqrt( size ) ) + comingAt( one, time );
	if ( shines <= 1e-4 || gives <= 0 ) return null;
	// (one that is torn is hot all over, and white)
	const light = hot.map( ( h, c ) => ( cool[ c ] + ( h - cool[ c ] ) * ( torn === undefined ? 0.5 : 0.8 ) ) * Math.PI * gives * much * size * size * shines ) as unknown as Vec;
	return { places: placesOn( one, time, SPOTS ).map( ( [ x, y, z ] ) => ( { at: [ x, Math.max( y, ground ? ground( x, z ) + 0.06 : y ), z ], share: 1 / SPOTS } ) ), light, top: 1, eyes: 3, size: 512, follows: true };

}
