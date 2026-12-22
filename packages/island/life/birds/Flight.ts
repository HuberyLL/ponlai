/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Flight.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type { Rng } from '../../../render/data.ts';
import { BIRD, SPECIES, type BirdKind, type Species } from './BirdShapes.ts';
import { flapWings, groundPose, qYawPitchRoll, setHead, setWings, standHeight, tuckLegs, type Glide, type Pose } from './BirdPose.ts';

// How each species flies, and the flight model every flying bird shares.
//
// Both are tidewater's (4811ba4).
//
// A flyer is a point mass flying coordinated turns (its bank from its turn rate), climbing or
// sinking toward a target height, flapping when it needs power (climbing, slow, taking off) and
// otherwise in its species' rhythm of flapping and gliding bouts. Its owner steers it (`steer`: a
// target point, a height, a speed and how much it may flap) and advances its wingbeat (`animate`),
// once a step of the birds' fixed step (BirdsMotion.ts), so it is integrated on the scene clock's grid.
// Its random draws come from the bird's own generator, seeded where the birds start (BirdsMotion.ts).
//
// What the pose is drawn from is kept as a sample of plain numbers each step (`sample`, SAMPLE's
// fields): the birds are drawn between their last two steps, each field interpolated linearly (the
// heading and the wingbeat's phase are kept unwrapped, so they interpolate across a turn), and the
// pose is made from the blend (`birdPose`). A bird not in the air is a flyer in another mode
// (`MODE`): standing (on its feet at ( x, y, z ), its body pitched by `pitch`, stepping by `gait`
// and `stride`, its wings folded and now and then stretched), floating (its body at ( x, y, z ) on
// the water, bobbing by its pitch and roll) or under the water (not drawn); two samples of
// different modes are never blended (BirdsMotion.ts takes the nearer).

const GRAV = 9.81;
const TAU = Math.PI * 2;

/** A species' flight: its cruising airspeed and least speed (m/s), its largest bank (rad), its
 * roll rate (rad/s), its climb and sink rates (m/s), its wingbeat's frequency (Hz) and amplitude,
 * its wings in a glide (BirdPose.ts `setWings`), and the share of the time it flaps (`duty`). */
export interface FlightTable {
	speed: number; minSpeed: number; maxBank: number; roll: number; climb: number; sink: number; freq: number; amp: number;
	glide: Glide; duty: number;
}

export const FLIGHT: Readonly<Record<BirdKind, FlightTable>> = {
	[ BIRD.GULL ]: {
		speed: 10.5, minSpeed: 6, maxBank: 0.85, roll: 2.6, climb: 2.4, sink: 0.7, freq: 3.1, amp: 0.85,
		glide: { elev: 0.1, sweep: - 0.12, twist: 0.02, elbow: 0.22, wrist: 0.5, hand: - 0.22 }, duty: 0.35,
	},
	[ BIRD.TERN ]: {
		speed: 9, minSpeed: 5, maxBank: 0.95, roll: 3, climb: 2.2, sink: 0.8, freq: 2.7, amp: 0.95,
		glide: { elev: 0.12, sweep: - 0.1, twist: 0.02, elbow: 0.25, wrist: 0.55, hand: - 0.12 }, duty: 0.85,
	},
	[ BIRD.PELICAN ]: {
		speed: 11, minSpeed: 7, maxBank: 0.6, roll: 1.4, climb: 1.6, sink: 0.55, freq: 1.6, amp: 0.62,
		glide: { elev: 0.02, sweep: - 0.05, twist: 0.02, elbow: 0.12, wrist: 0.12, hand: 0.06 }, duty: 0.2,
	},
	[ BIRD.FRIGATE ]: {
		speed: 9, minSpeed: 6, maxBank: 0.55, roll: 1.2, climb: 1.2, sink: 0.45, freq: 2.0, amp: 0.55,
		glide: { elev: 0.1, sweep: - 0.18, twist: 0.03, elbow: 0.42, wrist: 0.85, hand: - 0.28 }, duty: 0.02,
	},
	[ BIRD.SANDERLING ]: {
		speed: 13, minSpeed: 6, maxBank: 1.0, roll: 4, climb: 2.5, sink: 1.2, freq: 11, amp: 0.8,
		glide: { elev: 0.08, sweep: - 0.05, twist: 0.02, elbow: 0.3, wrist: 0.55, hand: - 0.15 }, duty: 0.8,
	},
};

/** The fields of a flyer's sample (`Flyer.sample`): where it is (m), its heading, pitch and roll
 * (rad), its wingbeat's phase (unwrapped) and amplitude, its body's heave (m), how far it is in a
 * dive, a flare and a hover (0..1), its tail's spread and pitch, its head's yaw and pitch, its legs
 * let down (0..1), its wings folded (0..1), its mode (MODE), a standing bird's step (its phase and
 * stride, the model's units) and its wings' stretch (0..1), and how much the sea's long waves lift
 * it (0..1: BirdMaterial.ts). */
export const SAMPLE = {
	X: 0, Y: 1, Z: 2, YAW: 3, PITCH: 4, ROLL: 5, PHASE: 6, AMP: 7, HEAVE: 8, DIVE: 9, FLARE: 10,
	HOVER: 11, SPREAD: 12, TAIL: 13, HEAD_YAW: 14, HEAD_PITCH: 15, LEGS: 16, FOLD: 17, MODE: 18,
	GAIT: 19, STRIDE: 20, STRETCH: 21, WAVE: 22, N: 23,
} as const;

/** A flyer's modes: in the air, standing on its feet, floating on the water, under it (not drawn). */
export const MODE = { AIR: 0, STAND: 1, FLOAT: 2, UNDER: 3 } as const;

/** The wind the birds feel: its velocity over the ground (m/s), the way it blows. */
export interface Breeze { x: number; z: number }

const clamp = ( x: number, a: number, b: number ) => Math.min( b, Math.max( a, x ) );
const lerp = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
/** The shortest turn from b to a (rad). */
export const angleDiff = ( a: number, b: number ) => {

	const d = ( a - b ) % TAU;
	return d > Math.PI ? d - TAU : d < - Math.PI ? d + TAU : d;

};
/** The share of the way an exponential approach at `rate` (1/s) goes in `dt` seconds. */
export const approach = ( rate: number, dt: number ) => 1 - Math.exp( - rate * dt );

/** A value and its rate (1/s), as `spring` moves them. */
export interface Spring { x: number; v: number }

/** Moves `s` toward `to` for `dt` seconds as a critically damped spring of angular frequency `w`
 * (1/s; it settles in about 5 / w), by its closed form, exact at any step. Unlike `approach`, whose
 * rate jumps to its fastest the moment its target moves, its rate starts from the one it had: a
 * head flick or a turn eases in as well as out. */
export function spring( s: Spring, to: number, w: number, dt: number ): void {

	const e = s.x - to, k = Math.exp( - w * dt ), c = ( s.v + w * e ) * dt;
	s.x = to + ( e + c ) * k;
	s.v = ( s.v - w * c ) * k;

}

export class Flyer {

	readonly species: BirdKind;
	readonly sp: Species;
	readonly cfg: FlightTable;
	/** The drawn scale over tidewater's model. */
	readonly scale: number;
	private readonly rng: Rng;
	x = 0; y = 0; z = 0;
	/** the velocity over the ground (m/s) */
	vx = 0; vy = 0; vz = 0;
	/** the air velocity's heading (forward ( sin, cos ) in x, z), unwrapped */
	yaw = 0;
	/** the flight path's angle */
	gamma = 0;
	bank = 0;
	pitch = 0;
	speed: number;
	phase: number;
	/** the wingbeat's amplitude (of the species'), and what it moves toward */
	flap = 0;
	flapWant = 0;
	// the flapping and gliding bouts' timer
	private burst: number;
	private bursting = false;
	private readonly freqMul: number;
	wander: number;
	headYaw = 0; headPitch = 0;
	tailSpread = 1; tailPitch = 0;
	/** legs let down (landing), the braking pose, the wings swept back for a plunge, a hover */
	legs = 0; flare = 0; dive = 0; hover = 0;
	/** how much the wind drifts it */
	windK = 0.35;
	fold = 0;
	extraPitch = 0;
	/** a roll offset (a pelican twisting into its dive) */
	twirl = 0;
	/** its mode (MODE), a standing bird's step (phase, stride) and wings' stretch, and the waves'
	 * lift (the sample's fields) */
	mode: number = MODE.AIR;
	gait = 0; stride = 0; stretch = 0; wave = 0;
	private heave = 0;

	/** `rng`: the bird's own generator; `scale`, its drawn scale. */
	constructor( species: BirdKind, rng: Rng, scale: number ) {

		this.species = species;
		this.sp = SPECIES[ species ];
		this.cfg = FLIGHT[ species ];
		this.rng = rng;
		this.scale = scale;
		this.speed = this.cfg.speed;
		this.phase = rng() * TAU;
		this.burst = rng() * 3;
		this.freqMul = 0.94 + rng() * 0.12;
		this.wander = rng() * 100;

	}

	/** Puts it at ( x, y, z ) flying level along `yaw` at its cruise. */
	place( x: number, y: number, z: number, yaw: number ): void {

		this.x = x; this.y = y; this.z = z;
		this.yaw = yaw;
		this.vx = Math.sin( yaw ) * this.speed;
		this.vz = Math.cos( yaw ) * this.speed;
		this.vy = 0;

	}

	/** Where steering toward ( tx, tz ) with `turnGain` carries it in each of the next `out.length / 2`
	 * steps of `step` seconds, into `out` ( x, z by turn): the turn `steer` makes, its bank rolled in
	 * at its roll rate, at its speed and climb now, with the wind's drift and without its wander. A
	 * bird turning onto a new target flies a curve between its way now and the way to the target,
	 * which neither straight way crosses. */
	ahead( tx: number, tz: number, turnGain: number, step: number, wind: Breeze, out: Float64Array ): void {

		const c = this.cfg, V = Math.max( this.speed, 1 ), maxRate = GRAV * Math.tan( c.maxBank ) / V, h = Math.cos( this.gamma ) * this.speed;
		let x = this.x, z = this.z, yaw = this.yaw, bank = this.bank;
		for ( let k = 0; k < out.length; k += 2 ) {

			const rate = clamp( angleDiff( Math.atan2( tx - x, tz - z ), yaw ) * 1.2 * turnGain, - maxRate, maxRate );
			bank += clamp( Math.atan( rate * V / GRAV ) - bank, - c.roll * step, c.roll * step );
			yaw += GRAV * Math.tan( bank ) / V * step;
			x += ( Math.sin( yaw ) * h + wind.x * this.windK ) * step;
			z += ( Math.cos( yaw ) * h + wind.z * this.windK ) * step;
			out[ k ] = x;
			out[ k + 1 ] = z;

		}

	}

	/** Steers toward ( tx, ty, tz ) at airspeed `speed` for `dt` seconds; `power`: 0 glide only, 1
	 * flap as needed, 2 flap hard (a take-off); `turnGain`, how eagerly it turns to the target. */
	steer( dt: number, tx: number, ty: number, tz: number, speed: number, power = 1, turnGain = 1, wind: Breeze | null = null ): void {

		const c = this.cfg;
		// toward the target, with a gentle wander so the paths never look ruled
		this.wander += dt * 0.35;
		const wob = Math.sin( this.wander * 1.3 ) * 0.12 + Math.sin( this.wander * 0.47 + 2 ) * 0.1;
		const want = Math.atan2( tx - this.x, tz - this.z ) + wob * turnGain;
		const err = angleDiff( want, this.yaw );
		const V = Math.max( this.speed, 1 );
		const maxRate = GRAV * Math.tan( c.maxBank ) / V;
		const rate = clamp( err * 1.2 * turnGain, - maxRate, maxRate );
		const bankWant = Math.atan( rate * V / GRAV );
		this.bank += clamp( bankWant - this.bank, - c.roll * dt, c.roll * dt );
		this.yaw += GRAV * Math.tan( this.bank ) / V * dt;

		// climb or sink toward the target height
		const dy = ty - this.y;
		const vyWant = clamp( dy * 0.6, - c.sink * 3.5, c.climb * ( power > 1.5 ? 1.6 : 1 ) );
		this.vy += ( vyWant - this.vy ) * approach( 2.5, dt );
		this.gamma = Math.asin( clamp( this.vy / V, - 0.9, 0.9 ) );

		// slower climbing hard, faster descending
		this.speed += ( speed - this.vy * 0.4 - this.speed ) * approach( 1.2, dt );
		this.speed = Math.max( this.speed, c.minSpeed * 0.5 );

		// flap when climbing or slow; otherwise the species' rhythm of flapping and gliding
		let need = clamp( this.vy / c.climb, 0, 1 ) * 1.1 + clamp( ( speed - this.speed ) / 2, 0, 1 ) * 0.6;
		if ( power > 1.5 ) need = 1.3;
		this.burst -= dt;
		if ( this.burst <= 0 ) {

			this.bursting = this.rng() < c.duty;
			this.burst = this.bursting ? 0.8 + this.rng() * 2.2 : 1.5 + this.rng() * 4;

		}
		const rhythm = this.bursting ? 0.75 : 0;
		this.flapWant = power <= 0 ? 0 : clamp( Math.max( need, rhythm * power ), 0, power > 1.5 ? 1.25 : 1 );

		// the ground velocity: the air velocity and some of the wind's drift
		const h = Math.cos( this.gamma ) * this.speed;
		this.vx = Math.sin( this.yaw ) * h;
		this.vz = Math.cos( this.yaw ) * h;
		if ( wind ) {

			this.vx += wind.x * this.windK;
			this.vz += wind.z * this.windK;

		}
		this.x += this.vx * dt;
		this.y += this.vy * dt;
		this.z += this.vz * dt;

	}

	/** Advances the wingbeat, the body's pitch and the tail by `dt` seconds. */
	animate( dt: number ): void {

		const c = this.cfg;
		this.flap += ( this.flapWant - this.flap ) * approach( this.flapWant > this.flap ? 6 : 2.5, dt );
		// a beat stops only at the top or bottom of its stroke: the phase runs on until then
		const f = c.freq * this.freqMul * ( 0.85 + 0.3 * Math.min( this.flap, 1.25 ) );
		if ( this.flap > 0.02 ) this.phase += TAU * f * dt;
		else {

			// toward the glide's phase, a quarter stroke (the wings level)
			const d = angleDiff( Math.PI / 2, this.phase );
			this.phase += clamp( d, - TAU * f * dt, TAU * f * dt );

		}
		// a small heave with the wingbeat
		this.heave = - Math.cos( this.phase ) * 0.012 * this.sp.length * this.scale * this.flap;
		const pitchWant = this.gamma * 0.7 + this.flare * 0.6 + this.hover * 0.45 + this.extraPitch - this.dive * 1.1;
		this.pitch += ( pitchWant - this.pitch ) * approach( 4, dt );
		// the tail spreads turning, braking and hovering; a frigatebird scissors its own
		let spread = 1 + Math.abs( this.bank ) * 0.9 + this.flare * 0.9 + this.hover * 0.8;
		if ( this.species === BIRD.FRIGATE ) spread = 1 + Math.abs( this.bank ) * 3.5 + 0.8 * Math.max( 0, Math.sin( this.wander * 1.7 ) ) + this.flare * 2;
		this.tailSpread += ( spread - this.tailSpread ) * approach( 3, dt );
		this.tailPitch = this.flare * 0.35 + this.hover * 0.3 - this.gamma * 0.2;

	}

	/** Writes what its pose is drawn from into `out` (SAMPLE's fields). */
	sample( out: Float64Array ): void {

		const S = SAMPLE;
		out[ S.X ] = this.x; out[ S.Y ] = this.y; out[ S.Z ] = this.z;
		out[ S.YAW ] = this.yaw; out[ S.PITCH ] = this.pitch; out[ S.ROLL ] = - this.bank + this.twirl;
		out[ S.PHASE ] = this.phase; out[ S.AMP ] = this.cfg.amp * Math.min( this.flap, 1.25 ) * ( 1 - this.dive );
		out[ S.HEAVE ] = this.heave; out[ S.DIVE ] = this.dive; out[ S.FLARE ] = this.flare; out[ S.HOVER ] = this.hover;
		out[ S.SPREAD ] = this.tailSpread; out[ S.TAIL ] = this.tailPitch;
		out[ S.HEAD_YAW ] = this.headYaw; out[ S.HEAD_PITCH ] = this.headPitch;
		out[ S.LEGS ] = this.legs; out[ S.FOLD ] = this.fold;
		out[ S.MODE ] = this.mode; out[ S.GAIT ] = this.gait; out[ S.STRIDE ] = this.stride;
		out[ S.STRETCH ] = this.stretch; out[ S.WAVE ] = this.wave;

	}

	/** Takes it out of the air: its flight's pose cleared (no flapping, no bank, legs and dive), in
	 * `mode`. */
	ground( mode: number ): void {

		this.mode = mode;
		this.flap = this.flapWant = 0;
		this.bank = this.twirl = this.gamma = 0;
		this.vx = this.vy = this.vz = 0;
		this.dive = this.flare = this.hover = this.legs = this.extraPitch = 0;
		this.heave = 0;

	}

	/** Moves its wingbeat's phase to `phase` the short way (it is kept unwrapped). */
	phaseTo( phase: number ): void {

		this.phase += angleDiff( phase, this.phase );

	}

	/** Turns it to heading `yaw` the short way (it is kept unwrapped). */
	turnTo( yaw: number ): void {

		this.yaw += angleDiff( yaw, this.yaw );

	}

}

const _g: Glide = { elev: 0, sweep: 0, twist: 0, elbow: 0, wrist: 0, hand: 0 };

/** Poses a bird from a sample (SAMPLE's fields), by its mode (under the water, as it was: it is not
 * drawn). */
export function birdPose( P: Pose, s: Float64Array ): void {

	const mode = s[ SAMPLE.MODE ];
	P.wave = s[ SAMPLE.WAVE ];
	if ( mode === MODE.STAND ) standPose( P, s );
	else if ( mode === MODE.FLOAT ) floatPose( P, s );
	else if ( mode === MODE.AIR ) flightPose( P, s );

}

// A standing bird: on its feet, its wings folded and stretched up by the sample's stretch, as
// tidewater's perched birds stand.
function standPose( P: Pose, s: Float64Array ): void {

	const S = SAMPLE, sp = P.sp, pelican = P.species === BIRD.PELICAN, L = sp.length;
	const stride = s[ S.STRIDE ];
	groundPose( P, s[ S.X ], s[ S.Y ], s[ S.Z ], s[ S.YAW ], s[ S.PITCH ], standHeight( sp ) * ( pelican ? 0.92 : 1 ) * P.scale,
		s[ S.GAIT ], stride, sp.legs.toe * 0.3 * Math.min( 1, stride / ( sp.legs.toe * 0.8 ) ) );
	setHead( P, s[ S.HEAD_YAW ], s[ S.HEAD_PITCH ], 0, ( pelican ? - 0.02 : 0.03 ) * L, ( pelican ? - 0.04 : 0.01 ) * L );
	const k = s[ S.STRETCH ];
	P.fold = s[ S.FOLD ] * ( 1 - k * 0.85 );
	setWings( P, 0.2 + k * 0.9, - 0.2 * k, 0.1, 0.5 - k * 0.3, 0.6 - k * 0.4, 0.1 );
	P.tailPitch = 0.12;
	P.tailSpread = 0.9;

}

// A bird floating on the water: its wings folded, its legs tucked, its body bobbing.
function floatPose( P: Pose, s: Float64Array ): void {

	const S = SAMPLE;
	qYawPitchRoll( P.q, s[ S.YAW ], s[ S.PITCH ], s[ S.ROLL ] );
	P.pos[ 0 ] = s[ S.X ]; P.pos[ 1 ] = s[ S.Y ]; P.pos[ 2 ] = s[ S.Z ];
	setHead( P, 0, s[ S.HEAD_PITCH ], 0, - 0.02, - 0.03 );
	P.fold = 1;
	setWings( P, 0.2, 0, 0.1, 0.5, 0.6, 0.1 );
	tuckLegs( P );
	P.tailPitch = - 0.1;
	P.tailSpread = 0.9;

}

// A flying bird: its wings in its species' glide, bent further diving and flaring, beating at the
// sample's phase and amplitude.
function flightPose( P: Pose, s: Float64Array ): void {

	const S = SAMPLE, g = FLIGHT[ P.species ].glide;
	const dv = s[ S.DIVE ], fl = s[ S.FLARE ];
	_g.elev = lerp( g.elev, 0.25, dv ) + fl * 0.45;
	_g.sweep = lerp( g.sweep, 0.35, dv ) - fl * 0.3;
	_g.twist = g.twist - fl * 0.2;
	_g.elbow = lerp( g.elbow, 1.0, dv );
	_g.wrist = lerp( g.wrist, 1.4, dv ) + fl * 0.2;
	_g.hand = g.hand + fl * 0.25;
	flapWings( P, _g, s[ S.PHASE ], s[ S.AMP ] );
	qYawPitchRoll( P.q, s[ S.YAW ], s[ S.PITCH ], s[ S.ROLL ] );
	P.pos[ 0 ] = s[ S.X ]; P.pos[ 1 ] = s[ S.Y ] + s[ S.HEAVE ]; P.pos[ 2 ] = s[ S.Z ];
	P.tailSpread = s[ S.SPREAD ] * ( 1 - dv * 0.6 );
	P.tailPitch = s[ S.TAIL ];
	P.fold = s[ S.FOLD ];
	setHead( P, s[ S.HEAD_YAW ], s[ S.HEAD_PITCH ] );
	tuckLegs( P, s[ S.LEGS ] );

}
