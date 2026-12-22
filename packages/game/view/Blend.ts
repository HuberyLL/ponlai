import type { Clip } from '../../island/index.ts';

// How long an islander's pose takes to pass from one clip's frame to another's.
//
// Every change of clip in a figure's pose (Pose.ts) is a blend. One of a given length turns a bone
// the faster the farther apart its two turns are, so its length is read from the two poses
// (`blendTime`): long enough that no bone turns faster than people ordinarily turn it (TURNING),
// nor the body moves along faster than a standing person's drifts (DRIFT). Two poses too far apart
// for BLEND_MAX need a clip of their own between them, not a longer blend: a blend is a morph,
// which reads as a person moving only while it is short (tools/island/verify-motions.mjs flags
// them).
//
// It is a cross-fade by shares, not inertialization (David Bollo, "Inertialization:
// High-Performance Animation Transitions in Gears of War", GDC 2018), which cuts to the new clip
// and lets the difference die away. That is cheaper where many bones and clips play, but a pose
// here plays at most two clips of a posture at a time, and shares are what a check can read
// (tools/game/verify-gait.mjs).
//
// The pose's springs (the stand to a movement or a posture and back) take the lag whose quickest
// rate is the same as a blend's (`lagOf`). Nothing here knows three.js: the checks read the turns
// from clips of their own.

/** The fingers hold one curl and take no part. */
export type BoneGroup = 'pelvis' | 'trunk' | 'neck' | 'head' | 'upperArm' | 'foreArm' | 'hand' | 'thigh' | 'shin' | 'foot';

/** degrees a second: the 99th percentile turning rate of people standing, working, sitting and
 * lying (ten raw motion captures, not gait, read as tools/island/verify-motions.mjs's header says) */
export const TURNING: Readonly<Record<BoneGroup, number>> = { pelvis: 120, trunk: 72.9, neck: 109, head: 167, upperArm: 376, foreArm: 306, hand: 380, thigh: 229, shin: 207, foot: 254 };
/** metres a second: the pelvis's 99th percentile drift in the raw captures of people standing */
export const DRIFT = 0.45;
/** seconds; a spring of the shortest one's quickest rate has a lag of 0.15 s and brings a share
 * in in about 0.3 s */
export const BLEND_MIN = 0.3, BLEND_MAX = 1;
/** a smoothstep's quickest rate over its mean */
export const STEEPEST = 1.5;

const GROUPS: Record<string, BoneGroup> = { Body: 'pelvis', Hips: 'trunk', Abdomen: 'trunk', Torso: 'trunk', Chest: 'trunk', Shoulder: 'trunk', Neck: 'neck', Head: 'head', UpperArm: 'upperArm', LowerArm: 'foreArm', Wrist: 'hand', UpperLeg: 'thigh', LowerLeg: 'shin', Foot: 'foot' };

/** By its name in the rig (`UpperArm.L`), or as three.js binds it (`UpperArmL`); null for a bone
 * not checked (the fingers, the foot targets, the root). */
export function groupOf( bone: string ): BoneGroup | null {

	return GROUPS[ bone.replace( /\.?[LR]$/, '' ) ] ?? null;

}

/** Each bone's turn from the one pose to the other (rad), and the distance between the body's two
 * places (m). */
export interface Apart { turns: Iterable<readonly [ string, number ]>; place: number }

/** In seconds. */
export function blendTime( apart: Apart ): number {

	let need = STEEPEST * apart.place / DRIFT;
	for ( const [ bone, angle ] of apart.turns ) {

		const group = groupOf( bone );
		if ( group ) need = Math.max( need, STEEPEST * angle * 180 / Math.PI / TURNING[ group ] );

	}
	return Math.min( Math.max( need, BLEND_MIN ), BLEND_MAX );

}

/** At `u` of its length, [ 0, 1 ]. */
export const fade = ( u: number ): number => {

	const x = Math.min( Math.max( u, 0 ), 1 );
	return x * x * ( 3 - 2 * x );

};

/** The lag of a critically damped spring whose quickest rate, from rest to its target, is a
 * blend's of `seconds` (2 / ( lag e ) = STEEPEST / seconds). */
export const lagOf = ( seconds: number ): number => 2 * seconds / ( STEEPEST * Math.E );

/** The seconds a blend takes from one clip at a time (s) to another at a time. The stand (`Idle`)
 * runs on its own clock: the time given for it is ignored, and it is read where the figure's own
 * is. */
export type Blends = ( from: Clip, at: number, to: Clip, at2: number ) => number;
