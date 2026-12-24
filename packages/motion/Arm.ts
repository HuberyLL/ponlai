import type { Figure } from './Performer.ts';
import { surface, type Bar } from './Load.ts';
import { folded } from './Choice.ts';
import { smooth } from './Feet.ts';
import { decay } from './Inertia.ts';
import { bend } from './Limb.ts';
import { J } from './Skeleton.ts';
import { between, from, mul, seenFrom, turn, wrap } from './quat.ts';

// The two arms, each brought to what its hand is to touch.
//
// A hand touches a thing with one point of its palm (`Contact.tool`), and that point ends on the thing's
// surface exactly. How the hand lies there follows from how it comes: an arm brought somewhere carries its hand
// along, as the captured one was held on its forearm; the palm is then turned to lie on the surface, and the
// thumb along what the hand closes round, as far as a wrist and an arm turn; and the arm is fitted once more
// to where that puts the wrist. What it turns the hand about the forearm by is shared with the forearm. A hand
// held to the way it faced in the capture would be wrung as the arm goes elsewhere under it.

/** the share of an arm it is stretched to at most before the body goes lower, and how much lower the shoulders
 * then go at most (legs) */
const STRETCH = 0.96;
/** the share of it from which an arm that holds something is held back from being straight */
const LOOSE = 0.95;
/** how far out an arm swings at most to bring its hand clear of the leg (the sine) */
const SIDEWAYS = 0.8;
export const LOWER = 0.55;
/** how far a wrist bends at most on a load, and an arm turns about its length from the upper arm to the hand,
 * but for how far the captured one does; about how far a hand is turned at most for its palm to lie on it, and
 * for its thumb to point along it (rad) */
const WRIST = 1, SPAN = 2.2, TURNS = 0.9, POINTS = 1;
/** how near to where it would as soon turn the other way round a hand is turned the less: for its thumb, and for all
 * of it (rad) */
const FLIPS = 0.6, OPPOSITE = 0.25;
/** seconds in which what a hand comes to a bar by is off by halves */
const ROUND = 0.2;
/** how often an arm and its hand are fitted to each other */
const FITS = 3;

/** What a hand is brought to, in the body's space (legs). */
export interface Contact {
	/** the point of a left hand that touches it, from the wrist, at the T pose */
	tool: ArrayLike<number>;
	/** the point it touches; or, for a `bar`, the middle of that */
	at: Float64Array;
	/** the way the palm faces there, into it (all 0: as it comes); with a `bar`, the hand then lies so, its thumb
	 * `along` it, however the captured one does */
	face: Float64Array;
	/** the way the thumb points there, or against it, whichever is nearer (all 0: any) */
	along: Float64Array;
	/** what the hand closes round, from whichever side it comes, and how that is turned; its lengths are in
	 * `leg` metres */
	bar: Bar | null;
	turns: ArrayLike<number>;
	leg: number;
	/** how far before its surface the hand stays */
	off: number;
	/** whether the thumb points along it, never against it */
	up: boolean;
	/** whether it is in this hand alone, and goes where that does: no body goes lower for it */
	held: boolean;
	/** how much more than the way its arm brings it a palm on a bar faces up */
	tends: number;
}

export const newContact = (): Contact => ( { tool: [ 0, 0, 0 ], at: new Float64Array( 3 ), face: new Float64Array( 3 ), along: new Float64Array( 3 ), bar: null, turns: [ 0, 0, 0, 1 ], leg: 1, off: 0, up: false, held: false, tends: 0 } );

/** how far a hand is turned about its forearm, along the arm (x), and how far it bends from it (rad), by its
 * turn from the forearm's */
const rollOf = ( q: ArrayLike<number> ) => 2 * Math.atan2( q[ 0 ], q[ 3 ] );
const bendOf = ( q: ArrayLike<number> ) => 2 * Math.acos( Math.min( Math.hypot( q[ 0 ], q[ 3 ] ), 1 ) );
/** how long an arm is, from its upper joint, whose places begin at `u`, to the wrist (legs) */
export const lengthOf = ( offsets: ArrayLike<number>, u: number ) => Math.hypot( offsets[ u + 3 ], offsets[ u + 4 ], offsets[ u + 5 ] ) + Math.hypot( offsets[ u + 6 ], offsets[ u + 7 ], offsets[ u + 8 ] );
/** an angle as far as `most`, and less again right before half a turn, where it would as soon go the other way */
const eased = ( a: number, most: number ) => Math.sign( a ) * Math.min( Math.abs( a ), most ) * smooth( ( Math.PI - Math.abs( a ) ) / OPPOSITE );
/** how a hand's turn from its forearm bends it, apart from what turns it about that: the axis times the angle (y, z),
 * into the `n`th pair */
function swing( out: Float64Array, q: ArrayLike<number>, n: number ): void {

	const c = Math.hypot( q[ 0 ], q[ 3 ] ), y = c > 1e-9 ? ( q[ 1 ] * q[ 3 ] - q[ 2 ] * q[ 0 ] ) / c : q[ 1 ], z = c > 1e-9 ? ( q[ 2 ] * q[ 3 ] + q[ 1 ] * q[ 0 ] ) / c : q[ 2 ], s = Math.hypot( y, z ), by = s > 1e-9 ? 2 * Math.atan2( s, c ) / s : 0;
	out[ n * 2 ] = y * by;
	out[ n * 2 + 1 ] = z * by;

}
const soft = ( a: number, most: number ) => most * Math.tanh( a / most );

const DOWN = [ 0, - 1, 0 ] as const, THUMB = [ 0, 0, 1 ] as const;
const _own = new Float64Array( 4 ), _q = new Float64Array( 4 ), _s = new Float64Array( 4 ), _r = new Float64Array( 4 ), _was = new Float64Array( 3 ), _v = new Float64Array( 3 ), _n = new Float64Array( 3 ), _t = new Float64Array( 4 );

/** A point of a hand, given for the left one from the wrist at the T pose, in the body's space. */
export function pointOf( turns: ArrayLike<number>, places: ArrayLike<number>, side: number, tool: ArrayLike<number>, out: Float64Array ): Float64Array {

	const hand = side ? J.rightHand : J.leftHand;
	_v[ 0 ] = side ? - tool[ 0 ] : tool[ 0 ];
	_v[ 1 ] = tool[ 1 ];
	_v[ 2 ] = tool[ 2 ];
	turn( out, 0, turns, hand * 4, _v, 0 );
	for ( let k = 0; k < 3; k ++ ) out[ k ] += places[ hand * 3 + k ];
	return out;

}

export class Arms {

	// from which side each hand comes to a bar: the way its palm faces square to it
	private readonly round = new Float64Array( 6 );
	private readonly roundRate = new Float64Array( 6 );
	// how far each arm is to be turned about its length for what its hand lies on (rad; NaN: on nothing so far)
	private readonly rolled = new Float64Array( 2 ).fill( NaN );

	reset(): void {

		this.round.fill( 0 );
		this.free( 0 );
		this.free( 1 );

	}

	/** A hand that is off what it touched comes to the next thing anew. */
	free( side: number ): void {

		this.rolled[ side ] = NaN;
		this.round.fill( 0, side * 3, side * 3 + 3 );
		this.roundRate.fill( 0, side * 3, side * 3 + 3 );

	}

	/** A hand brought to what it is to touch, by a `share` of the way. `risen`: how much higher the shoulder is
	 * than it was before the body went lower for it. Returns how much lower the body would have to be for the
	 * arm to reach it (legs). */
	reach( dt: number, side: number, contact: Contact, share: number, risen: number, turns: Float32Array, places: Float32Array, { offsets }: Figure ): number {

		const upper = side ? J.rightUpperArm : J.leftUpperArm, fore = upper + 1, hand = upper + 2, U = upper * 3;
		const arm = STRETCH * lengthOf( offsets, U );
		from( _own, 0, turns, upper * 4, turns, fore * 4 );
		const turned = wrap( rollOf( _own ) );
		from( _own, 0, turns, fore * 4, turns, hand * 4 );
		for ( let k = 0; k < 3; k ++ ) _was[ k ] = places[ hand * 3 + k ];
		// (an arm hangs as straight as it does, and is held back from it as far as it is brought to the load)
		const hung = Math.hypot( _was[ 0 ] - places[ U ], _was[ 1 ] - places[ U + 1 ], _was[ 2 ] - places[ U + 2 ] ), own = hung * ( 1 - share );
		let lower = 0, lies = ! contact.bar && contact.face.some( Boolean ), before = 0;
		if ( lies ) _n.set( contact.face );
		else _n.fill( 0 );
		// (where the wrist is to be depends on how the hand lies, and that on where the arm goes: last of all the
		// arm goes there with the hand as it lies)
		for ( let n = 0; n <= FITS; n ++ ) {

			pointOf( turns, ZERO, side, contact.tool, _t );
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = contact.at[ k ] - _n[ k ] * before - _t[ k ];
			const flat = Math.min( Math.hypot( _v[ 0 ] - places[ U ], _v[ 2 ] - places[ U + 2 ] ), arm * 0.95 );
			lower = contact.held ? 0 : places[ U + 1 ] + risen - _v[ 1 ] - Math.sqrt( arm * arm - flat * flat );
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = _was[ k ] * ( 1 - share ) + _v[ k ] * share;
			bend( turns, places, offsets, upper, fore, hand, _v, [ 0, side ? 1 : - 1, 0 ], own );
			if ( n === FITS ) break;
			mul( turns, hand * 4, turns, fore * 4, _own, 0 );
			if ( n === 0 && contact.bar ) {

				before = this.come( dt, side, contact, turns, hand );
				lies = true;

			}
			if ( contact.bar && contact.face.some( Boolean ) ) this.lie( turns, side, hand, contact.along, share, turned );
			else if ( lies ) this.face( turns, side, contact, share, turned );

		}
		this.shared( turns, fore, hand );
		return Math.min( Math.max( lower, 0 ), LOWER ) * share;

	}

	/** An arm that is not to be quite straight, by a share of that: the nearer it is to it, the more it is held back. */
	loose( side: number, share: number, turns: Float32Array, places: Float32Array, { offsets }: Figure ): void {

		const upper = side ? J.rightUpperArm : J.leftUpperArm, U = upper * 3, H = U + 6, length = lengthOf( offsets, U );
		for ( let k = 0; k < 3; k ++ ) _v[ k ] = places[ H + k ] - places[ U + k ];
		const far = Math.hypot( _v[ 0 ], _v[ 1 ], _v[ 2 ] ), over = far - LOOSE * length, room = ( STRETCH - LOOSE ) * length;
		if ( over <= 0 ) return;
		const to = 1 + ( ( LOOSE * length + room * ( 1 - Math.exp( - over / room ) ) ) / far - 1 ) * share;
		for ( let k = 0; k < 3; k ++ ) _v[ k ] = places[ U + k ] + _v[ k ] * to;
		bend( turns, places, offsets, upper, upper + 1, upper + 2, _v, [ 0, side ? 1 : - 1, 0 ], far );

	}

	/** An arm swung out from the body about its shoulder, as straight as it is, for a point of its hand (`tool`) to come
	 * `far` further out. */
	aside( side: number, tool: ArrayLike<number>, far: number, turns: Float32Array, places: Float32Array ): void {

		const upper = side ? J.rightUpperArm : J.leftUpperArm, flip = side ? - 1 : 1, U = upper * 3;
		pointOf( turns, places, side, tool, _v );
		const out = ( _v[ 0 ] - places[ U ] ) * flip, up = _v[ 1 ] - places[ U + 1 ], ahead = _v[ 2 ] - places[ U + 2 ];
		const across = Math.hypot( up, ahead ), long = Math.hypot( across, out );
		if ( ! ( across > 1e-3 ) ) return;
		const by = ( Math.asin( Math.min( ( out + far ) / long, SIDEWAYS ) ) - Math.asin( out / long ) ) / 2, s = Math.sin( by ) * flip / across;
		if ( by <= 0 ) return;
		_q[ 0 ] = 0;
		_q[ 1 ] = ahead * s;
		_q[ 2 ] = - up * s;
		_q[ 3 ] = Math.cos( by );
		for ( let i = 0; i < 3; i ++ ) mul( turns, ( upper + i ) * 4, _q, 0, turns, ( upper + i ) * 4 );
		for ( let i = 1; i < 3; i ++ ) {

			for ( let k = 0; k < 3; k ++ ) _v[ k ] = places[ U + i * 3 + k ] - places[ U + k ];
			turn( _v, 0, _q, 0, _v, 0 );
			for ( let k = 0; k < 3; k ++ ) places[ U + i * 3 + k ] = places[ U + k ] + _v[ k ];

		}

	}

	/** A hand turned where it is, for its thumb to point some way by a share of that. */
	point( side: number, way: ArrayLike<number>, share: number, turns: Float32Array ): void {

		const upper = side ? J.rightUpperArm : J.leftUpperArm, fore = upper + 1, hand = upper + 2;
		from( _own, 0, turns, upper * 4, turns, fore * 4 );
		const turned = wrap( rollOf( _own ) );
		from( _own, 0, turns, fore * 4, turns, hand * 4 );
		turn( _v, 0, turns, hand * 4, THUMB, 0 );
		between( _q, 0, _v, 0, way, 0 );
		this.by( turns, hand, TURNS, share );
		this.limit( turns, fore, hand, turned );
		this.shared( turns, fore, hand );

	}

	// the forearm turns with the hand by half of what that now turns more than `_own`
	private shared( turns: Float32Array, fore: number, hand: number ): void {

		from( _q, 0, turns, fore * 4, turns, hand * 4 );
		const rolled = wrap( rollOf( _q ) - rollOf( _own ) ) / 4;
		_q[ 0 ] = Math.sin( rolled );
		_q[ 1 ] = _q[ 2 ] = 0;
		_q[ 3 ] = Math.cos( rolled );
		mul( turns, fore * 4, turns, fore * 4, _q, 0 );

	}

	// From which side a hand comes to a bar: from the one its arm brings it to, and it stays there but for what
	// the arm goes round it. Into `_n`; returns how far before the bar's middle its surface then is.
	private come( dt: number, side: number, { bar, turns: lies, along: way, face, tends, leg, off }: Contact, turns: Float32Array, hand: number ): number {

		const { round, roundRate } = this, o = side * 3;
		if ( face[ 0 ] || face[ 1 ] || face[ 2 ] ) _n.set( face );
		else {

			turn( _n, 0, turns, hand * 4, DOWN, 0 );
			_n[ 1 ] += tends;

		}
		const on = _n[ 0 ] * way[ 0 ] + _n[ 1 ] * way[ 1 ] + _n[ 2 ] * way[ 2 ];
		for ( let k = 0; k < 3; k ++ ) _n[ k ] -= way[ k ] * on;
		if ( ! round[ o ] && ! round[ o + 1 ] && ! round[ o + 2 ] ) round.set( _n, o );
		for ( let k = 0; k < 3; k ++ ) {

			round[ o + k ] -= _n[ k ];
			if ( dt > 0 ) decay( round, roundRate, o + k, ROUND, dt );
			round[ o + k ] += _n[ k ];

		}
		// (square to the bar as it now lies)
		const over = round[ o ] * way[ 0 ] + round[ o + 1 ] * way[ 1 ] + round[ o + 2 ] * way[ 2 ];
		for ( let k = 0; k < 3; k ++ ) _n[ k ] = round[ o + k ] - way[ k ] * over;
		const l = Math.hypot( _n[ 0 ], _n[ 1 ], _n[ 2 ] ) || 1;
		for ( let k = 0; k < 3; k ++ ) _n[ k ] /= l;
		seenFrom( _t, 0, lies, 0, _n, 0 );
		return surface( bar!, _t[ 0 ], _t[ 1 ], _t[ 2 ] ) / leg + off;

	}

	// a hand's palm turned to face the way `_n` by a share of it, and its thumb to point along what it holds
	private face( turns: Float32Array, side: number, { along, up }: Contact, share: number, turned: number ): void {

		const hand = side ? J.rightHand : J.leftHand;
		turn( _v, 0, turns, hand * 4, DOWN, 0 );
		between( _q, 0, _v, 0, _n, 0 );
		this.by( turns, hand, TURNS, share );
		if ( along[ 0 ] || along[ 1 ] || along[ 2 ] ) {

			// (about the way the palm now faces)
			turn( _v, 0, turns, hand * 4, DOWN, 0 );
			turn( _t, 0, turns, hand * 4, THUMB, 0 );
			const on = along[ 0 ] * _v[ 0 ] + along[ 1 ] * _v[ 1 ] + along[ 2 ] * _v[ 2 ], cos = along[ 0 ] * _t[ 0 ] + along[ 1 ] * _t[ 1 ] + along[ 2 ] * _t[ 2 ];
			const x = along[ 0 ] - _v[ 0 ] * on, y = along[ 1 ] - _v[ 1 ] * on, z = along[ 2 ] - _v[ 2 ] * on;
			const sin = _v[ 0 ] * ( _t[ 1 ] * z - _t[ 2 ] * y ) + _v[ 1 ] * ( _t[ 2 ] * x - _t[ 0 ] * z ) + _v[ 2 ] * ( _t[ 0 ] * y - _t[ 1 ] * x );
			// (and less the nearer it is to pointing the other way, whichever that is: it never flips over)
			const off = up ? Math.atan2( sin, cos ) : folded( Math.atan2( sin, cos ), 2 ), half = soft( off, POINTS ) * smooth( ( ( up ? Math.PI : Math.PI / 2 ) - Math.abs( off ) ) / FLIPS ) * share * Math.min( Math.hypot( x, y, z ) * 2, 1 ) / 2;
			for ( let k = 0; k < 3; k ++ ) _q[ k ] = _v[ k ] * Math.sin( half );
			_q[ 3 ] = Math.cos( half );
			mul( turns, hand * 4, _q, 0, turns, hand * 4 );

		}
		this.limit( turns, hand - 1, hand, turned );

	}

	// A hand laid with its palm facing the way `_n` and its thumb pointing `along`, by a share of the way there from
	// how it was held on its forearm (`_own`). How far it is turned about the arm and bent from it is counted
	// from the middle of what an arm does, so it goes there the way an arm turns, never round the back.
	private lie( turns: Float32Array, side: number, hand: number, along: ArrayLike<number>, share: number, turned: number ): void {

		// the hand's axes there: its thumb, square to the palm, and what is square to both
		const on = along[ 0 ] * _n[ 0 ] + along[ 1 ] * _n[ 1 ] + along[ 2 ] * _n[ 2 ];
		for ( let k = 0; k < 3; k ++ ) _t[ k ] = along[ k ] - _n[ k ] * on;
		const l = Math.hypot( _t[ 0 ], _t[ 1 ], _t[ 2 ] ) || 1;
		for ( let k = 0; k < 3; k ++ ) _t[ k ] /= l;
		between( _q, 0, DOWN, 0, _n, 0 );
		turn( _v, 0, _q, 0, THUMB, 0 );
		const cos = _v[ 0 ] * _t[ 0 ] + _v[ 1 ] * _t[ 1 ] + _v[ 2 ] * _t[ 2 ], sin = _n[ 0 ] * ( _v[ 1 ] * _t[ 2 ] - _v[ 2 ] * _t[ 1 ] ) + _n[ 1 ] * ( _v[ 2 ] * _t[ 0 ] - _v[ 0 ] * _t[ 2 ] ) + _n[ 2 ] * ( _v[ 0 ] * _t[ 1 ] - _v[ 1 ] * _t[ 0 ] ), half = Math.atan2( sin, cos ) / 2;
		for ( let k = 0; k < 3; k ++ ) _s[ k ] = _n[ k ] * Math.sin( half );
		_s[ 3 ] = Math.cos( half );
		mul( _q, 0, _s, 0, _q, 0 );
		from( _q, 0, turns, ( hand - 1 ) * 4, _q, 0 );
		// (past half a turn it stays on the side it came round by)
		const was = wrap( turned + rollOf( _own ) ), before = Number.isNaN( this.rolled[ side ] ) ? was : this.rolled[ side ], all = this.rolled[ side ] = before + wrap( turned + rollOf( _q ) - before ), roll = Math.min( Math.max( all, - SPAN ), SPAN );
		swing( _t, _q, 0 );
		swing( _t, _own, 1 );
		const far = Math.hypot( _t[ 0 ], _t[ 1 ] ) || 1, to = eased( far, WRIST ) / far;
		_t[ 0 ] = _t[ 2 ] + ( _t[ 0 ] * to - _t[ 2 ] ) * share;
		_t[ 1 ] = _t[ 3 ] + ( _t[ 1 ] * to - _t[ 3 ] ) * share;
		const now = ( was + ( roll - was ) * share - turned ) / 2, bends = Math.hypot( _t[ 0 ], _t[ 1 ] ), by = bends > 1e-9 ? Math.sin( bends / 2 ) / bends : 0;
		_s[ 0 ] = 0;
		_s[ 1 ] = _t[ 0 ] * by;
		_s[ 2 ] = _t[ 1 ] * by;
		_s[ 3 ] = Math.cos( bends / 2 );
		_r[ 0 ] = Math.sin( now );
		_r[ 1 ] = _r[ 2 ] = 0;
		_r[ 3 ] = Math.cos( now );
		mul( _q, 0, _s, 0, _r, 0 );
		mul( turns, hand * 4, turns, ( hand - 1 ) * 4, _q, 0 );

	}

	// a hand turned by `_q`, softly as far as `most` (rad), by a share of it
	private by( turns: Float32Array, hand: number, most: number, share: number ): void {

		const sine = Math.hypot( _q[ 0 ], _q[ 1 ], _q[ 2 ] ), half = soft( 2 * Math.atan2( sine, Math.abs( _q[ 3 ] ) ), most ) * share / 2, by = sine > 1e-9 ? Math.sin( half ) / sine : 0;
		for ( let k = 0; k < 3; k ++ ) _q[ k ] *= by;
		_q[ 3 ] = Math.cos( half );
		mul( turns, hand * 4, _q, 0, turns, hand * 4 );

	}

	// a hand no further from how it was held on its forearm (`_own`) than the wrist lets it, and the arm, whose
	// forearm is `turned` about its length already
	private limit( turns: Float32Array, fore: number, hand: number, turned: number ): void {

		// the hand's own bend from the forearm, apart from its turn about it
		from( _q, 0, turns, fore * 4, turns, hand * 4 );
		const roll = rollOf( _q ), own = rollOf( _own ), more = wrap( roll - own ), all = turned + own, bends = bendOf( _q ), bent = Math.min( bends, Math.max( WRIST, bendOf( _own ) ) );
		// (what turns it further round than the captured one is, the nearer to all an arm turns the less)
		const room = Math.max( SPAN - Math.abs( all ), 1e-3 ), on = more * all > 0 ? soft( more, room ) : more;
		if ( bent === bends && on === more ) return;
		const to = bends > 1e-6 ? Math.sin( bent / 2 ) / Math.sin( bends / 2 ) : 0;
		_r[ 0 ] = - Math.sin( roll / 2 );
		_r[ 1 ] = _r[ 2 ] = 0;
		_r[ 3 ] = Math.cos( roll / 2 );
		mul( _s, 0, _q, 0, _r, 0 );
		_s[ 0 ] = 0;
		_s[ 1 ] *= to;
		_s[ 2 ] *= to;
		_s[ 3 ] = Math.cos( bent / 2 );
		_r[ 0 ] = Math.sin( ( own + on ) / 2 );
		_r[ 3 ] = Math.cos( ( own + on ) / 2 );
		mul( _q, 0, _s, 0, _r, 0 );
		mul( turns, hand * 4, turns, fore * 4, _q, 0 );

	}

}

const ZERO = new Float64Array( J.rightHand * 3 + 3 );
