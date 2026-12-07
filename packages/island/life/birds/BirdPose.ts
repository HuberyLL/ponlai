/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/BirdPose.js and Kit.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { SPECIES, type BirdKind, type Species, type Vec3 } from './BirdShapes.ts';

// One bird's pose as the instance record holds it, and the helpers that articulate it.
//
// The record is BirdBatch.ts's; the helpers turn the wings', legs' and head's articulation into it.
//
// The vectors are plain arrays and nothing is allocated per frame. The body's frame is the rest
// pose's (BirdShapes.ts): forward +z, y up, the left wing along +x. The pose keeps the previous
// frame's body, wings, knees and feet for the temporal modes' motion vectors (`storePrevious`);
// the head and the tail take their current pose for the previous one, their motion is small.

export type Quat = [ number, number, number, number ];

export interface Pose {
	species: BirdKind; seed: number; sp: Species;
	pos: Vec3; scale: number; q: Quat;
	// the left wing's bones, cumulative in the body's frame (the shoulder; the shoulder and elbow;
	// all three): the right wing mirrors them
	QA: Quat; QB: Quat; QC: Quat;
	qH: Quat; headOff: Vec3; fold: number;
	kneeL: Vec3; footL: Vec3; kneeR: Vec3; footR: Vec3;
	tailPitch: number; tailSpread: number;
	/** how much the sea's long waves lift it (0..1: BirdMaterial.ts; the previous frame's the same) */
	wave: number;
	pPos: Vec3; pScale: number; pQ: Quat; pQA: Quat; pQB: Quat; pQC: Quat;
	pKneeL: Vec3; pFootL: Vec3; pKneeR: Vec3; pFootR: Vec3;
}

// ---------------------------------------------------------------- quaternions ( x, y, z, w )

export function qAxis( out: Quat, ax: number, ay: number, az: number, angle: number ): Quat {

	const s = Math.sin( angle / 2 );
	out[ 0 ] = ax * s; out[ 1 ] = ay * s; out[ 2 ] = az * s; out[ 3 ] = Math.cos( angle / 2 );
	return out;

}

/** out = a * b */
export function qMul( out: Quat, a: Quat, b: Quat ): Quat {

	const ax = a[ 0 ], ay = a[ 1 ], az = a[ 2 ], aw = a[ 3 ];
	const bx = b[ 0 ], by = b[ 1 ], bz = b[ 2 ], bw = b[ 3 ];
	out[ 0 ] = ax * bw + aw * bx + ay * bz - az * by;
	out[ 1 ] = ay * bw + aw * by + az * bx - ax * bz;
	out[ 2 ] = az * bw + aw * bz + ax * by - ay * bx;
	out[ 3 ] = aw * bw - ax * bx - ay * by - az * bz;
	return out;

}

const _qa: Quat = [ 0, 0, 0, 1 ], _qb: Quat = [ 0, 0, 0, 1 ];

/** The turn by yaw (about y), then pitch (about the turned x, nose up > 0), then roll (about the
 * turned z, right wing down > 0), for a body whose forward axis is +z. */
export function qYawPitchRoll( out: Quat, yaw: number, pitch: number, roll: number ): Quat {

	qAxis( out, 0, 1, 0, yaw );
	qMul( out, out, qAxis( _qa, 1, 0, 0, - pitch ) );
	return qMul( out, out, qAxis( _qb, 0, 0, 1, roll ) );

}

/** Rotates ( x, y, z ) by q into out. */
export function qRotate( out: Vec3, q: Quat, x: number, y: number, z: number ): Vec3 {

	const qx = q[ 0 ], qy = q[ 1 ], qz = q[ 2 ], qw = q[ 3 ];
	const tx = 2 * ( qy * z - qz * y ), ty = 2 * ( qz * x - qx * z ), tz = 2 * ( qx * y - qy * x );
	out[ 0 ] = x + qw * tx + qy * tz - qz * ty;
	out[ 1 ] = y + qw * ty + qz * tx - qx * tz;
	out[ 2 ] = z + qw * tz + qx * ty - qy * tx;
	return out;

}

// ---------------------------------------------------------------- the pose

const v3 = (): Vec3 => [ 0, 0, 0 ];
const q1 = (): Quat => [ 0, 0, 0, 1 ];
const copy = ( out: number[], a: readonly number[] ) => {

	for ( let i = 0; i < a.length; i ++ ) out[ i ] = a[ i ];

};

export function createPose( species: BirdKind, seed = 0 ): Pose {

	return {
		species, seed, sp: SPECIES[ species ],
		pos: v3(), scale: 1, q: q1(), QA: q1(), QB: q1(), QC: q1(),
		qH: q1(), headOff: v3(), fold: 0,
		kneeL: v3(), footL: v3(), kneeR: v3(), footR: v3(),
		tailPitch: 0, tailSpread: 1, wave: 0,
		pPos: v3(), pScale: 1, pQ: q1(), pQA: q1(), pQB: q1(), pQC: q1(),
		pKneeL: v3(), pFootL: v3(), pKneeR: v3(), pFootR: v3(),
	};

}

/** Keeps the pose as it is as the previous frame's (before it changes; and after a placement that
 * should leave no motion). */
export function storePrevious( P: Pose ): void {

	copy( P.pPos, P.pos ); copy( P.pQ, P.q ); copy( P.pQA, P.QA ); copy( P.pQB, P.QB ); copy( P.pQC, P.QC );
	copy( P.pKneeL, P.kneeL ); copy( P.pFootL, P.footL ); copy( P.pKneeR, P.kneeR ); copy( P.pFootR, P.footR );
	P.pScale = P.scale;

}

/** The left wing's articulation (rad; the right one mirrors it): elev the shoulder's elevation (up
 * > 0), sweep its sweep (back > 0), twist (the leading edge down > 0), elbow and wrist their
 * flexion (folding back > 0), hand the hand's elevation on the forearm (the tip up > 0), handTwist. */
export function setWings( P: Pose, elev: number, sweep: number, twist: number, elbow: number, wrist: number, hand: number, handTwist = 0 ): void {

	const A = P.QA, B = P.QB, C = P.QC;
	qAxis( A, 0, 0, 1, elev );
	qMul( A, A, qAxis( _qa, 0, 1, 0, sweep ) );
	qMul( A, A, qAxis( _qa, 1, 0, 0, twist ) );
	qMul( B, A, qAxis( _qa, 0, 1, 0, elbow ) );
	qMul( C, B, qAxis( _qa, 0, 1, 0, wrist ) );
	qMul( C, C, qAxis( _qb, 0, 0, 1, hand ) );
	if ( handTwist !== 0 ) qMul( C, C, qAxis( _qa, 1, 0, 0, handTwist ) );

}

/** A species' wings held in a glide. */
export interface Glide { elev: number; sweep: number; twist: number; elbow: number; wrist: number; hand: number }

/** The flapping wings at phase ph (0 the top of the stroke) and amplitude amp (0 the glide g). */
export function flapWings( P: Pose, g: Glide, ph: number, amp: number, extra = 0 ): void {

	// the downstroke takes a little longer than the upstroke
	const w = ph - 0.12 * Math.sin( ph );
	const c = Math.cos( w ), s = Math.sin( w );
	// on the upstroke the wing half folds and sweeps back
	const up = amp * Math.max( 0, - s );
	setWings( P,
		g.elev + amp * ( 0.9 * c + 0.12 ) + extra,
		g.sweep - amp * 0.18 * s + up * 0.1,
		g.twist + amp * 0.22 * s,
		g.elbow + up * 0.55,
		g.wrist + up * 0.9,
		g.hand + amp * 0.55 * Math.cos( w - 0.7 ) - up * 0.25,
		- amp * 0.15 * s,
	);

}

/** A two-bone leg, hip -> knee -> foot (the body's frame), its joint bending backward (a bird's
 * "knee" is its ankle). */
export function solveLeg( knee: Vec3, foot: Vec3, hx: number, hy: number, hz: number, fx: number, fy: number, fz: number, a: number, b: number ): void {

	let dx = fx - hx, dy = fy - hy, dz = fz - hz;
	let d = Math.hypot( dx, dy, dz );
	const maxD = ( a + b ) * 0.999;
	if ( d > maxD ) {

		const k = maxD / d;
		dx *= k; dy *= k; dz *= k;
		d = maxD;
		fx = hx + dx; fy = hy + dy; fz = hz + dz;

	}

	foot[ 0 ] = fx; foot[ 1 ] = fy; foot[ 2 ] = fz;
	// the knee's distance along hip -> foot and away from it
	const x = ( a * a - b * b + d * d ) / ( 2 * Math.max( d, 1e-6 ) );
	const h = Math.sqrt( Math.max( 0, a * a - x * x ) );
	const inv = 1 / Math.max( d, 1e-6 );
	const ux = dx * inv, uy = dy * inv, uz = dz * inv;
	// it bends backward (-z), made square to the leg
	let bx = 0, by = 0, bz = - 1;
	const dp = bx * ux + by * uy + bz * uz;
	bx -= ux * dp; by -= uy * dp; bz -= uz * dp;
	const bl = Math.hypot( bx, by, bz ) || 1;
	knee[ 0 ] = hx + ux * x + bx / bl * h;
	knee[ 1 ] = hy + uy * x + by / bl * h;
	knee[ 2 ] = hz + uz * x + bz / bl * h;

}

/** Both feet at body-frame positions (the left foot's; the right one's). */
export function setLegs( P: Pose, lx: number, ly: number, lz: number, rx: number, ry: number, rz: number ): void {

	const L = P.sp.legs;
	solveLeg( P.kneeL, P.footL, L.hip[ 0 ], L.hip[ 1 ], L.hip[ 2 ], lx, ly, lz, L.tibia, L.tarsus );
	solveLeg( P.kneeR, P.footR, - L.hip[ 0 ], L.hip[ 1 ], L.hip[ 2 ], rx, ry, rz, L.tibia, L.tarsus );

}

/** The legs tucked into the belly's feathers in flight (collapsed to the hip, not drawn), or let
 * down by `dangle` (0..1) for a landing. */
export function tuckLegs( P: Pose, dangle = 0 ): void {

	const L = P.sp.legs;
	if ( dangle <= 0.001 ) {

		for ( const s of [ 1, - 1 ] ) {

			const k = s > 0 ? P.kneeL : P.kneeR, f = s > 0 ? P.footL : P.footR;
			k[ 0 ] = f[ 0 ] = s * L.hip[ 0 ];
			k[ 1 ] = f[ 1 ] = L.hip[ 1 ];
			k[ 2 ] = f[ 2 ] = L.hip[ 2 ];

		}

		return;

	}

	// let down for the landing: hanging and a little forward
	const reach = ( L.tibia + L.tarsus ) * ( 0.55 + 0.4 * dangle );
	const fy = L.hip[ 1 ] - reach * 0.85, fz = L.hip[ 2 ] + reach * 0.35 * dangle - reach * 0.4 * ( 1 - dangle );
	setLegs( P, L.hip[ 0 ] * 0.9, fy, fz, - L.hip[ 0 ] * 0.9, fy, fz );

}

/** The head turned by yaw (left > 0) and pitch (down > 0), moved by ( ox, oy, oz ) in the body's
 * frame. */
export function setHead( P: Pose, yaw: number, pitch: number, ox = 0, oy = 0, oz = 0 ): void {

	qAxis( P.qH, 0, 1, 0, yaw );
	qMul( P.qH, P.qH, qAxis( _qa, 1, 0, 0, pitch ) );
	P.headOff[ 0 ] = ox; P.headOff[ 1 ] = oy; P.headOff[ 2 ] = oz;

}

/** The body's origin over the feet of a standing bird of the species (the legs a little bent), in
 * the model's units. */
export function standHeight( sp: Species, bend = 0.9 ): number {

	const L = sp.legs;
	return - L.hip[ 1 ] + ( L.tibia + L.tarsus ) * bend * 0.93;

}

const _qg: Quat = [ 0, 0, 0, 1 ];

/** A bird standing or walking: the body's origin at ( x, y + height, z ) facing yaw, pitched up by
 * pitch, the feet on the ground's plane y; gait: the stride's phase (the feet alternate), its
 * length and the step's height (0: standing still); spread: the feet apart. The height is in
 * metres (the model's units times the pose's scale). */
export function groundPose( P: Pose, x: number, y: number, z: number, yaw: number, pitch: number, height: number, phase = 0, stride = 0, lift = 0, spread = 1 ): void {

	const L = P.sp.legs;
	P.pos[ 0 ] = x; P.pos[ 1 ] = y + height; P.pos[ 2 ] = z;
	qAxis( P.q, 0, 1, 0, yaw );
	qMul( P.q, P.q, qAxis( _qg, 1, 0, 0, - pitch ) );
	const c = Math.cos( pitch ), s = Math.sin( pitch );
	// the legs are in the model's units: the height over the feet in them
	const h = height / P.scale;
	const fx = L.hip[ 0 ] * 0.9 * spread;
	const base = L.hip[ 2 ] * c + 0.25 * L.tarsus * s;
	for ( let k = 0; k < 2; k ++ ) {

		const ph = phase + k * Math.PI;
		const fz = base + Math.sin( ph ) * stride * 0.5;
		const fy = - h + Math.max( 0, Math.cos( ph ) ) * lift;
		const lx = k === 0 ? fx : - fx;
		// the level frame -> the body's
		const by = fy * c - fz * s, bz = fy * s + fz * c;
		if ( k === 0 ) solveLeg( P.kneeL, P.footL, L.hip[ 0 ], L.hip[ 1 ], L.hip[ 2 ], lx, by, bz, L.tibia, L.tarsus );
		else solveLeg( P.kneeR, P.footR, - L.hip[ 0 ], L.hip[ 1 ], L.hip[ 2 ], lx, by, bz, L.tibia, L.tarsus );

	}

}
