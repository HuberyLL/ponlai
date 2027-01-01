import { QUAT, type BodyFigure, type ShapeName } from '../motion/index.ts';
import { clamp, mix, smooth } from './Hands.ts';
import { MOVES } from './moves.data.ts';
import { MAN, type Manner } from './Poses.ts';
import type { Drive } from './Drive.ts';
import { AT, EACH, LIMB, LIMBS, SIDE, T, TOES, jointsOf, newJoints, reachFor, reaches, unit, type Stance, type V3 } from './Stance.ts';

// What is done with the whole body at once: a cut, a great spell, a fall.
//
// Each is a captured person's, borne as an adept bears himself (tools/adept/make-moves.mjs): how the hips, the trunk, the head and both arms are turned, where each foot is, and the way
// he goes. It is laid on a stance as any pose is, so the body passes into it and out of it by the flow (Flow.ts) and may leave it for the next as soon as it `opens`. On the ground his feet are where
// the performer's were, and he goes as far; who hangs in the air does the same from the hips up, and his legs, with nothing to stand on, only go along.

const { between, from, fromVector, mul, normalize, seenFrom, toVector, turn } = QUAT;

/** `rate`: how many rows a second. A row: nine turns (Stance.ts `T`, hips to right hand; the hands as the chest has them), where the hips are from where he goes (aside, up, ahead; legs); of each arm where its hand is and the side its elbow is on (`Reach`); of each foot
 * where its ankle is, how it is turned, its toes and the side its knee is on; how far he has gone (legs: aside, ahead); which feet stand. All in thousandths.
 * `blows`: when it strikes (s); `opens`: from when on another may begin; `holds`: where it stays for as long as it is asked to; the shape of each hand, and whether the right one has a blade in it; `points`: from when to when that points at what he aims at, whatever his wrist did, or `bars` its way; `nears`: how far off whom he strikes at is to be (legs; null: that is nothing to it); `then`: what comes of itself after it, and how long he stays in the end of it before that (s); `looks`: he looks at whom he fights, whatever his head did; `stance`: it is only how he stands, and his hands may cast or ward over it. */
/** where a move is left for another (s), from when on that is taken, and how long the way between is */
type Link = readonly [ number, number, number ];
export interface MoveKeys { links: Readonly<Record<string, readonly Link[]>> | null; rate: number; blows: readonly number[]; opens: number; holds: number | null; left: ShapeName; right: ShapeName; blade: boolean; points: readonly [ number, number ] | null; bars: boolean; nears: number | null; then: { readonly name: string; readonly after: number } | null; looks: boolean; stance: boolean; keys: readonly ( readonly number[] )[] }
export type MoveName = keyof typeof MOVES;
/** how one stands who fights, between two things he does, with a blade in his hand and without: it goes on for as long as he does */
export const STANCES = { blade: 'stands', bare: 'poises' } as const satisfies Record<string, MoveName>;

const HIPS = 36, ARMS = 39, ARM = 6, FEET = 51, FOOT = 11, GONE = 73, STANDS = 75, ROW = 77, TURNED = 9;
/** where each turn of a row is */
const QUATS = [ ...Array( TURNED ).keys() ].map( ( k ) => k * 4 ).concat( FEET + 3, FEET + FOOT + 3 );
/** each part of a row in its mirror image: the turns that change places (the shoulders, the hands) */
const ACROSS = [ 0, 1, 2, 3, 4, 6, 5, 8, 7 ];
/** how much of what the performer's legs do one does whose feet stand on nothing */
const HANGS = 0.38;
/** by what share of the time until a blow he is as near as he has to be, and how much faster than the performer he may go for it with his feet where they stand (legs/s) */
const SOONER = 0.85, GLIDES = 1;
/** how long a blade stays where a cut has ended before the next begins, and how late one may still be asked for (s) */
const HOLDS = 0.1, MISSED = 0.06;
/** how much faster one comes back from a blow who wants to strike again */
const HURRIES = 1.5;
/** from how long before a blow until how long after it he has to go through with it (s) */
const COMMITS = [ 0.12, 0.05 ] as const;
/** how high one's hips are at the most who is down on a knee (legs) */
const KNEELS = 0.72;
/** how long a wrist takes to turn a blade to what it is thrust at (s), and how far it does at the most (rad) */
const TURNS_IN = 0.24, BENDS_BY = 2.2;

/** the way a blade is held up before him (as his body faces) */
const BARS = unit( [ 0.66, 0.72, 0.22 ] );

/** How a hand holds a blade: the way it points from the fist, and the way its flat faces, as the hand has them (of the right one; x: back along the fingers, z: to the thumb); and the way it points in a
 * thrust, where the hilt lies across the palm and the blade goes on from the forearm. */
export const GRIP = { at: [ - 0.085, - 0.035, 0.005 ], blade: [ - 0.42, 0, 0.907 ], thrust: [ - 0.88, 0, 0.475 ], flat: [ 0, 1, 0 ] } as const;

const _joints = newJoints(), _q = new Float64Array( 4 ), _v = new Float64Array( 3 ), _to = new Float64Array( 3 ), _foot = new Float64Array( 4 );

export class Moving {

	/** what is done, if anything is; and for how long it has been (s) */
	name: MoveName | null = null;
	time = 0;
	/** how fast it goes, of how fast it was captured */
	pace = 1;
	/** what comes of itself after the one that is just over */
	follows: MoveName | null = null;
	/** done the other way round */
	mirrored = false;
	/** how far he goes in this step (legs: to his left, ahead) */
	readonly goes = [ 0, 0 ];
	readonly stands: [ boolean, boolean ] = [ true, true ];
	/** how much farther ahead he goes until the blow than the performer did, to be as near as it has to be (legs; less than nothing: not so far) */
	lunge = 0;
	/** which of its blows falls in this step (from 0; -1: none) */
	blow = - 1;
	/** the way a blade points from the right hand (GRIP) */
	readonly blade: [ number, number, number ] = [ ...GRIP.blade ];
	/** how much it goes on from the forearm, of who does nothing with it (0 to 1) */
	trails = 0;
	// how long its blade has been at rest, who is to go on into another (s)
	private rests = 0;
	private hurries = false;
	// how long he still stays in the end of it (s)
	private stays = 0;
	private readonly row = new Float64Array( ROW );
	private readonly bears: Manner[ 'moves' ];

	constructor( { moves }: Pick<Manner, 'moves'> = MAN ) { this.bears = moves; }

	private readonly was = [ 0, 0 ];
	// the way of each arm a step ago
	private readonly ways = [ [ NaN, NaN, NaN ], [ NaN, NaN, NaN ] ];

	/** it is how he stands, and nothing that he does */
	get isStance(): boolean { return this.name !== null && this.keys.stance; }
	get keys(): MoveKeys { return MOVES[ this.name! ]; }
	private keysOf( name: MoveName ): MoveKeys { return MOVES[ name ]; }
	get long(): number { const { keys, rate } = this.keys; return ( keys.length - 1 ) / rate; }
	// Where the one that is done goes on into that one: the next such place from here on.
	private leads( next: MoveName ): Link | null { return this.name && ! this.mirrored ? this.keys.links?.[ next ]?.find( ( [ at ] ) => at > this.time - MISSED ) ?? null : null; }
	/** Whether it does: then it is worth waiting for. */
	leadsTo( next: MoveName ): boolean { return this.leads( next ) !== null; }
	/** From when on the next one is taken, and how long the way there is, if this one may be left for it now; null: not yet. A cut is finished first, and its blade stays for a moment where it came to rest;
	 * of two that do not know each other the one waits until the other `opens`. */
	into( next: MoveName, dt: number ): readonly [ number, number | null ] | null {

		const link = this.leads( next );
		if ( ! link ) return this.opens ? [ 0, null ] : null;
		if ( this.isStance ) return [ link[ 1 ], link[ 2 ] ];
		const first = link === this.keys.links![ next ][ 0 ];
		this.hurries = ! first;
		if ( this.time < link[ 0 ] - dt ) return null;
		// (he rests only where his blade does; who is on his way back from it goes on from there)
		if ( first ) this.rests += dt;
		return ! first || this.rests > HOLDS ? [ link[ 1 ], link[ 2 ] ] : null;

	}
	/** How far ahead the performer has gone by the first blow (legs). */
	get ahead(): number { const { keys, rate, blows } = this.keys; return blows.length ? keys[ Math.min( Math.round( blows[ 0 ] * rate ), keys.length - 1 ) ][ GONE + 1 ] * 1e-3 * this.bears.steps : 0; }
	/** he may still get out of the way: until he strikes, and from then on as soon as he has; who is struck or falls may not before he `opens` */
	get gives(): boolean {

		if ( this.opens || this.isStance ) return true;
		const { blows } = this.keys;
		return blows.length > 0 && blows.every( ( at ) => this.time < at - COMMITS[ 0 ] || this.time > at + COMMITS[ 1 ] );

	}
	/** another may begin */
	get opens(): boolean { return this.stays <= 0 && this.opened; }
	private get opened(): boolean { return ! this.name || this.time >= this.keys.opens; }

	/** (`high`: how high his hips are who falls: he goes down from there, and who lies there already stays) */
	begins( name: MoveName, mirrored = false, pace = 1, high = Infinity, from = 0 ): void {

		const { rate, keys } = this.keysOf( name );
		Object.assign( this, { name, mirrored, pace, blow: - 1, stays: 0, rests: 0, hurries: false, lunge: 0, time: high < keys[ 0 ][ HIPS + 1 ] * 1e-3 ? Math.max( keys.findIndex( ( row ) => row[ HIPS + 1 ] * 1e-3 < high + 0.02 ), 0 ) / rate : from } );
		this.reads();
		this.was[ 0 ] = this.row[ GONE ];
		this.was[ 1 ] = this.row[ GONE + 1 ];
		this.goes.fill( 0 );
		for ( const way of this.ways ) way.fill( NaN );

	}

	/** One step; whether it goes on. `held`: it stays at the moment that it holds. */
	step( dt: number, held = false ): boolean {

		if ( ! this.name ) return false;
		if ( this.rests > 0 ) {

			this.goes.fill( 0 );
			this.blow = - 1;
			return true;

		}
		const { long, keys: { blows, holds } } = this, was = this.time;
		this.time = Math.min( was + dt * this.pace * ( this.hurries ? HURRIES : 1 ), held && holds !== null ? Math.max( holds, was ) : Infinity );
		this.blow = blows.findIndex( ( at ) => was < at && this.time >= at );
		if ( this.time >= long && this.keys.then ) {

			const { then } = this.keys;
			if ( was < long ) this.stays = then.after;
			this.stays -= dt;
			this.goes.fill( 0 );
			this.time = long;
			if ( this.stays > 0 ) return true;
			this.stays = 0;
			this.follows = then.name as MoveName;

		}
		if ( this.time >= long ) {

			this.name = null;
			this.goes.fill( 0 );
			return false;

		}
		this.reads();
		for ( const k of [ 0, 1 ] ) {

			this.goes[ k ] = this.row[ GONE + k ] - this.was[ k ];
			this.was[ k ] = this.row[ GONE + k ];

		}
		// (he is there a little before the blow. Who is so quick has no time for steps: he goes over the ground)
		if ( this.lunge && blows.length ) {

			const by = ( t: number ): number => smooth( t / ( blows[ 0 ] * SOONER ) ), goes = this.lunge * ( by( this.time ) - by( was ) );
			this.goes[ 1 ] += goes;
			if ( Math.abs( goes ) / dt > GLIDES ) this.stands.fill( false );

		}
		return true;

	}

	stops(): void { this.name = null; this.stays = 0; this.goes.fill( 0 ); }

	// The row of this moment, by a curve through the four around it: what is captured goes on without a jump in its speed.
	private reads(): void {

		const { row, keys: { rate, keys }, mirrored } = this, n = keys.length - 1, f = clamp( this.time * rate, 0, n - 1e-6 ), i = Math.floor( f ), u = f - i, rows = [ Math.max( i - 1, 0 ), i, i + 1, Math.min( i + 2, n ) ].map( ( k ) => keys[ k ] );
		const w = [ ( - u + 2 * u * u - u ** 3 ) / 2, ( 2 - 5 * u * u + 3 * u ** 3 ) / 2, ( u + 4 * u * u - 3 * u ** 3 ) / 2, ( - u * u + u ** 3 ) / 2 ];
		for ( let k = 0; k < STANDS; k ++ ) row[ k ] = ( rows[ 0 ][ k ] * w[ 0 ] + rows[ 1 ][ k ] * w[ 1 ] + rows[ 2 ][ k ] * w[ 2 ] + rows[ 3 ][ k ] * w[ 3 ] ) * 1e-3;
		for ( const o of QUATS ) normalize( row, o );
		const stood = rows[ u < 0.5 ? 1 : 2 ];
		for ( const k of [ 0, 1 ] ) this.stands[ k ] = stood[ STANDS + ( mirrored ? 1 - k : k ) ] > 500;
		if ( mirrored ) this.mirrors();
		if ( this.keys.looks ) this.borne();

	}

	// As he bears himself: who steps less far stands less wide and goes less far, by the same share, so that what stands still does.
	private borne(): void {

		const { row, bears: { steps, sinks, reach } } = this, up = row[ HIPS + 1 ], knelt = smooth( ( KNEELS - up ) / 0.2 );
		// (one who is down on a knee has it where there is room for it)
		for ( const k of [ HIPS, HIPS + 2, FEET, FEET + 2, FEET + FOOT, FEET + FOOT + 2 ] ) row[ k ] *= mix( steps, 1, knelt );
		for ( const k of [ GONE, GONE + 1 ] ) row[ k ] *= steps;
		if ( up < 1 ) row[ HIPS + 1 ] = 1 - ( 1 - up ) * mix( sinks, 1, knelt );
		for ( const l of [ 0, 1 ] ) for ( const k of [ 0, 1, 2 ] ) row[ ARMS + l * ARM + k ] *= reach;

	}

	private mirrors(): void {

		const { row } = this, own = row.slice(), turned = ( to: number, o: number ): void => { row[ to ] = own[ o ]; row[ to + 1 ] = - own[ o + 1 ]; row[ to + 2 ] = - own[ o + 2 ]; row[ to + 3 ] = own[ o + 3 ]; };
		ACROSS.forEach( ( k, j ) => turned( j * 4, k * 4 ) );
		row[ HIPS ] = - own[ HIPS ];
		row[ GONE ] = - own[ GONE ];
		for ( const l of [ 0, 1 ] ) {

			const arm = ARMS + l * ARM, other = ARMS + ( 1 - l ) * ARM, foot = FEET + l * FOOT, its = FEET + ( 1 - l ) * FOOT;
			for ( let k = 0; k < ARM; k ++ ) row[ arm + k ] = own[ other + k ] * ( k % 3 ? 1 : - 1 );
			row[ foot ] = - own[ its ];
			row[ foot + 1 ] = own[ its + 1 ];
			row[ foot + 2 ] = own[ its + 2 ];
			turned( foot + 3, its + 3 );
			row[ foot + 7 ] = own[ its + 7 ];
			for ( const k of [ 0, 1, 2 ] ) row[ foot + 8 + k ] = own[ its + 8 + k ] * ( k ? 1 : - 1 );

		}

	}

	/** Lays it on a stance of who is on his feet (`air`: on that of who hangs, by his own way; `upper`: of who stands on something that flies, from the waist up). */
	lays( out: Stance, { offsets }: Pick<BodyFigure, 'offsets'>, on: 'ground' | 'air' | 'upper', drive: Drive | null = null ): void {

		const { row } = this, { turns, numbers } = out;
		for ( let t = T.spine; t < T.leftHand; t ++ ) for ( let k = 0; k < 4; k ++ ) turns[ t * 4 + k ] = row[ t * 4 + k ];
		for ( const l of [ 0, 1 ] ) this.arm( out, offsets, l );
		for ( let k = 0; k < 4; k ++ ) _q[ k ] = row[ k ];
		if ( on === 'upper' ) return;
		if ( on === 'ground' ) {

			turns.set( _q );
			for ( let k = 0; k < 3; k ++ ) numbers[ AT + k ] = row[ HIPS + k ];
			// (what he lets go as he stands so turns his hips over his feet)
			if ( drive ) {

				mul( turns, 0, drive.turns, 0, turns, 0 );
				numbers[ AT ] += drive.aside;
				numbers[ AT + 1 ] -= drive.down;
				numbers[ AT + 2 ] += drive.ahead;

			}
			for ( const i of [ 0, 1 ] ) this.foot( out, offsets, i, 0, 1 );
			return;

		}
		// (his legs hang from his hips as they did, and go along with the performer's)
		mul( turns, 0, turns, 0, _q, 0 );
		const own = numbers.slice( LIMB + 2 * EACH, LIMB + 4 * EACH ), hips = turns.slice( 0, 4 ), at = numbers.slice( AT, AT + 3 );
		turns.set( _q );
		for ( let k = 0; k < 3; k ++ ) numbers[ AT + k ] = row[ HIPS + k ];
		for ( const i of [ 0, 1 ] ) this.foot( out, offsets, i, 0, 1 );
		for ( let k = 0; k < 2 * EACH; k ++ ) numbers[ LIMB + 2 * EACH + k ] = mix( own[ k ], numbers[ LIMB + 2 * EACH + k ], HANGS );
		turns.set( hips );
		numbers.set( at, AT );

	}

	/** Turns the blade in the right hand to where he aims (a unit vector in the body's space), as far as a wrist can and as much as the move asks for now. */
	points( out: Stance, { offsets }: Pick<BodyFigure, 'offsets'>, aim: ArrayLike<number> ): void {

		const at = this.name ? this.keys.points : null, by = at ? smooth( ( this.time - at[ 0 ] ) / TURNS_IN ) * smooth( ( at[ 1 ] - this.time ) / TURNS_IN ) : 0;
		const { bars } = this.keys ?? { bars: false }, lies = Math.max( bars ? 0 : by, this.trails );
		for ( const k of [ 0, 1, 2 ] as const ) this.blade[ k ] = mix( GRIP.blade[ k ], GRIP.thrust[ k ], lies );
		unit( this.blade );
		if ( by <= 0 ) return;
		jointsOf( out, { offsets }, _joints );
		const { turns, places } = _joints, { root, mid, end, on } = LIMBS[ 1 ], long = Math.hypot( offsets[ mid * 3 ], offsets[ mid * 3 + 1 ], offsets[ mid * 3 + 2 ] ) + Math.hypot( offsets[ end * 3 ], offsets[ end * 3 + 1 ], offsets[ end * 3 + 2 ] );
		turn( _v, 0, turns, end * 4, this.blade, 0 );
		between( _q, 0, _v, 0, bars ? BARS : aim, 0 );
		toVector( _v, 0, _q, 0 );
		const far = Math.hypot( _v[ 0 ], _v[ 1 ], _v[ 2 ] ), share = by * Math.min( 1, BENDS_BY / Math.max( far, 1e-6 ) );
		for ( let k = 0; k < 3; k ++ ) _v[ k ] *= share;
		fromVector( _q, 0, _v, 0 );
		mul( _foot, 0, _q, 0, turns, end * 4 );
		from( _foot, 0, turns, on * 4, _foot, 0 );
		for ( let k = 0; k < 3; k ++ ) _to[ k ] = ( places[ end * 3 + k ] - places[ root * 3 + k ] ) / long;
		seenFrom( _to, 0, turns, on * 4, _to, 0 );
		reachFor( out, 1, offsets, _to, _foot, out.numbers[ LIMB + EACH + SIDE ] );

	}

	// One of his arms as the performer's. (Its way is told on from where it was: past right behind him it would be told from the other side at a stroke)
	private arm( out: Stance, offsets: ArrayLike<number>, l: number ): void {

		const { row, ways } = this, o = ARMS + l * ARM, { numbers } = out, n = LIMB + l * EACH, was = ways[ l ];
		for ( let k = 0; k < 4; k ++ ) _foot[ k ] = row[ ( T.leftHand + l ) * 4 + k ];
		for ( let k = 0; k < 3; k ++ ) _to[ k ] = row[ o + k ];
		reachFor( out, l, offsets, _to, _foot, [ row[ o + 3 ], row[ o + 4 ], row[ o + 5 ] ] );
		const far = Math.hypot( numbers[ n ], numbers[ n + 1 ], numbers[ n + 2 ] ), round = 1 - 2 * Math.PI / Math.max( far, 1e-6 ), off = ( by: number ): number => Math.hypot( numbers[ n ] * by - was[ 0 ], numbers[ n + 1 ] * by - was[ 1 ], numbers[ n + 2 ] * by - was[ 2 ] );
		if ( was[ 0 ] === was[ 0 ] && off( round ) < off( 1 ) ) for ( let k = 0; k < 3; k ++ ) numbers[ n + k ] *= round;
		for ( let k = 0; k < 3; k ++ ) was[ k ] = numbers[ n + k ];

	}

	// One of his feet where the performer's is.
	private foot( out: Stance, offsets: ArrayLike<number>, i: number, up: number, by: number ): void {

		const { row } = this, { turns, numbers } = out, l = i + 2, o = FEET + i * FOOT, { root, mid, end } = LIMBS[ l ];
		const long = Math.hypot( offsets[ mid * 3 ], offsets[ mid * 3 + 1 ], offsets[ mid * 3 + 2 ] ) + Math.hypot( offsets[ end * 3 ], offsets[ end * 3 + 1 ], offsets[ end * 3 + 2 ] );
		turn( _v, 0, turns, 0, offsets, root * 3 );
		for ( let k = 0; k < 3; k ++ ) _to[ k ] = ( row[ o + k ] + ( k === 1 ? up : 0 ) - numbers[ AT + k ] - _v[ k ] ) / long * by;
		const far = Math.hypot( _to[ 0 ], _to[ 1 ], _to[ 2 ] );
		for ( let k = 0; k < 3; k ++ ) _to[ k ] *= reaches( far, true ) / far;
		seenFrom( _to, 0, turns, 0, _to, 0 );
		for ( let k = 0; k < 4; k ++ ) _foot[ k ] = row[ o + 3 + k ];
		seenFrom( _v, 0, turns, 0, row, o + 8 );
		from( _foot, 0, turns, 0, _foot, 0 );
		reachFor( out, l, offsets, _to, _foot, Array.from( _v ) as unknown as V3 );
		numbers[ TOES + i ] = row[ o + 7 ];

	}

}
