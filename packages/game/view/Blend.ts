import type { Clip } from '../../island/index.ts';

// How long an islander's pose takes to pass from one clip's frame to another's.
//
// Every change of clip in a figure's pose (Pose.ts) is a blend: the share of the pose moves from
// the clip that showed to the one that comes in, and the pose turns from the one frame to the
// other as it does. A blend of a given length turns a bone the faster the farther apart its two
// turns are, so its length is read from the two poses (`blendTime`): long enough that no bone
// turns faster than people ordinarily turn it (TURNING, by group of bones), nor the body moves
// along faster than a standing person's drifts (DRIFT); never shorter than BLEND_MIN, so near poses
// pass at once without a cut; never longer than BLEND_MAX, as a blend is a morph from one pose to
// the other, which reads as a person moving only while it is short. Two poses too far apart for it
// need a clip of their own between them, not a longer blend (tools/island/verify-motions.mjs
// flags them).
// The established ways of joining two motions are a cross-fade, both clips playing while the share
// moves from one to the other, and inertialization (David Bollo, "Inertialization:
// High-Performance Animation Transitions in Gears of War", GDC 2018), which cuts to the new clip
// at once and lets the difference die away over the blend's time, cheaper where many bones and
// clips play and robust to a transition interrupting another. Both need a length that fits the
// poses; this game's figures play all their clips at once by shares already (Pose.ts), at most
// two clips of a posture at a time, so a cross-fade by shares is the smaller change and keeps the
// shares a check can read (tools/game/verify-gait.mjs). A blend's share follows `fade`, a
// smoothstep: it starts and ends at rest, and its quickest rate is STEEPEST over its length.
// The pose's springs (the stand to a movement or a posture and back) take the lag whose quickest
// rate is the same (`lagOf`).
// Nothing here knows three.js: VillagerView.ts reads the turns from a figure's clips, and the
// checks from theirs.

/** The groups of bones whose ordinary turning rate is told apart; the fingers hold one curl and
 * take no part. */
export type BoneGroup = 'pelvis' | 'trunk' | 'neck' | 'head' | 'upperArm' | 'foreArm' | 'hand' | 'thigh' | 'shin' | 'foot';

/** degrees a second: the 99th percentile turning rate of people standing, working, sitting and
 * lying (ten raw motion captures, not gait, read as tools/island/verify-motions.mjs's header says) */
export const TURNING: Readonly<Record<BoneGroup, number>> = { pelvis: 120, trunk: 72.9, neck: 109, head: 167, upperArm: 376, foreArm: 306, hand: 380, thigh: 229, shin: 207, foot: 254 };
/** metres a second: the pelvis's 99th percentile drift in the raw captures of people standing */
export const DRIFT = 0.45;
/** seconds: a blend's shortest (a spring of its quickest rate has a lag of 0.15 s and brings a
 * share in in about 0.3 s) and its longest */
export const BLEND_MIN = 0.3, BLEND_MAX = 1;
/** a smoothstep's quickest rate over its mean */
export const STEEPEST = 1.5;

const GROUPS: Record<string, BoneGroup> = { Body: 'pelvis', Hips: 'trunk', Abdomen: 'trunk', Torso: 'trunk', Chest: 'trunk', Shoulder: 'trunk', Neck: 'neck', Head: 'head', UpperArm: 'upperArm', LowerArm: 'foreArm', Wrist: 'hand', UpperLeg: 'thigh', LowerLeg: 'shin', Foot: 'foot' };

/** The group of a bone of the islanders' rig, by its name (`UpperArm.L`, or as three.js binds it,
 * `UpperArmL`); null for a bone not checked (the fingers, the foot targets, the root). */
export function groupOf( bone: string ): BoneGroup | null {

	return GROUPS[ bone.replace( /\.?[LR]$/, '' ) ] ?? null;

}

/** How far apart two poses are: each bone's turn from the one to the other (rad) and the distance
 * between the body's two places (m). */
export interface Apart { turns: Iterable<readonly [ string, number ]>; place: number }

/** The seconds a blend between two poses takes (see the header). */
export function blendTime( apart: Apart ): number {

	let need = STEEPEST * apart.place / DRIFT;
	for ( const [ bone, angle ] of apart.turns ) {

		const group = groupOf( bone );
		if ( group ) need = Math.max( need, STEEPEST * angle * 180 / Math.PI / TURNING[ group ] );

	}
	return Math.min( Math.max( need, BLEND_MIN ), BLEND_MAX );

}

/** A blend's share of the pose at `u` of its length, [ 0, 1 ]. */
export const fade = ( u: number ): number => {

	const x = Math.min( Math.max( u, 0 ), 1 );
	return x * x * ( 3 - 2 * x );

};

/** The lag of a critically damped spring whose quickest rate, from rest to its target, is a
 * blend's of `seconds` (2 / ( lag e ) = STEEPEST / seconds). */
export const lagOf = ( seconds: number ): number => 2 * seconds / ( STEEPEST * Math.E );

/** The seconds a blend takes from one clip at a time (s) to another at a time: a figure's own
 * reading of its clips (VillagerView.ts `clipBlends`). The stand (`Idle`) runs on its own clock:
 * for it, the time given is ignored and the stand is read where the figure's own is. */
export type Blends = ( from: Clip, at: number, to: Clip, at2: number ) => number;
