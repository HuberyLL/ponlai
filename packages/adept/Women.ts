import { MAN, type Act, type ActName, type Cast, type CastName, type Draw, type DrawName, type Feet, type HandPose, type Manner } from './Poses.ts';
import { WOMAN_STRIDES } from './strides.data.ts';

// How a woman bears herself, as an adept of an old story does: the same things a man does (Poses.ts), each in her own way.
//
// What makes the difference, whatever she does: she takes up little room. Her feet are close together and come down nearly on one line, by steps
// that are short, so that her hips go a little from side to side and her head hardly up and down; her arms are near her sides and
// her hands, if they have nothing to do, one on the other before her. And nothing on her is a straight line for long: an arm that is held out is
// round, its hand comes after it, and the other one has a part in it on the far side, as a dancer's has.

// ---- her hands

/** the right one laid on the left one's back before the belly, the elbows by her sides */
const OVER = { at: [ 0.14, - 0.66, 0.47 ], joined: true, fingers: [ - 0.93, - 0.36, 0.04 ], palm: [ - 0.04, 0.02, - 1 ], shape: 'soft', elbow: 22 } as const satisfies HandPose;
const UNDER = { at: [ 0.14, - 0.68, 0.4 ], joined: true, fingers: [ - 0.93, - 0.36, 0 ], palm: [ - 0.04, 0.02, - 1 ], shape: 'soft', elbow: 22 } as const satisfies HandPose;
/** an open one before the belly, palm up: what the one has that is not at it */
const WAIST = { at: [ 0.05, - 0.61, 0.48 ], joined: true, fingers: [ - 0.96, 0.02, 0.2 ], palm: [ - 0.02, 0.96, - 0.25 ], shape: 'soft', elbow: 16 } as const satisfies HandPose;
/** and at the breast */
const BREAST = { at: [ 0.04, - 0.32, 0.42 ], joined: true, fingers: [ - 0.62, 0.74, 0.2 ], palm: [ - 0.5, - 0.2, - 0.84 ], shape: 'orchid', elbow: 8 } as const satisfies HandPose;
/** and out behind her, low, as far from the other as it goes */
const WING = { at: [ 0.62, - 0.68, - 0.3 ], fingers: [ 0.7, - 0.5, - 0.42 ], palm: [ - 0.4, - 0.8, - 0.3 ], shape: 'soft', elbow: 0 } as const satisfies HandPose;

// ---- what she does on her feet

/** one foot drawn back behind the other, on its ball; down on both her knees' height, close together; and ready */
const CURTSY: Feet = { left: { ahead: 0.05, aside: 0, heel: 0 }, right: { ahead: - 0.16, aside: - 0.03, heel: 26 } };
const KNEELS: Feet = { left: { ahead: 0.24, aside: - 0.01, heel: 0 }, right: { ahead: - 0.4, aside: - 0.01, heel: 66 } }, READY: Feet = { left: { ahead: 0.2, aside: 0.02, heel: 0 }, right: { ahead: - 0.2, aside: 0.03, heel: 16 } };
/** the hands one on the other at her left side, over the hip */
const ASIDE = { hand: { at: [ 0.0, - 0.57, 0.52 ], joined: true, fingers: [ - 0.98, - 0.14, - 0.14 ], palm: [ - 0.16, 0.04, - 0.98 ], shape: 'soft', elbow: 17 }, other: { at: [ 0.27, - 0.62, 0.34 ], joined: true, fingers: [ - 0.96, - 0.06, 0.26 ], palm: [ - 0.24, 0.1, - 0.96 ], shape: 'soft', elbow: 14 } } as const satisfies { hand: HandPose; other: HandPose };
/** and level before the breast, the elbows a little out: to a master */
const LEVEL = { hand: { at: [ 0.15, - 0.16, 0.56 ], joined: true, fingers: [ - 1, 0.04, 0.06 ], palm: [ 0, - 0.2, - 1 ], shape: 'soft', elbow: 30 }, other: { at: [ 0.15, - 0.18, 0.49 ], joined: true, fingers: [ - 1, 0.04, 0.06 ], palm: [ 0, - 0.2, - 1 ], shape: 'soft', elbow: 30 } } as const satisfies { hand: HandPose; other: HandPose };
/** something small in her fingers, that she looks at; and the other one under it */
const SHOWN = { at: [ - 0.24, - 0.36, 0.56 ], fingers: [ - 0.5, 0.42, 0.76 ], palm: [ - 0.2, 0.86, - 0.46 ], shape: 'orchid', elbow: 2 } as const satisfies HandPose;
const LEANT = { at: [ 0, 0, 0 ], on: 'thigh', along: 0.12, fingers: [ - 0.62, - 0.3, 0.72 ], palm: [ - 0.05, - 0.92, - 0.4 ], shape: 'soft', elbow: 0 } as const satisfies HandPose;
const REACHES = { at: [ 0.06, - 0.66, 0.5 ], fingers: [ - 0.4, - 0.3, 0.86 ], palm: [ - 0.2, - 0.94, - 0.3 ], shape: 'soft', elbow: 2 } as const satisfies HandPose;
const PICKS = { at: [ 0.02, 0.13, 0.46 ], on: 'ground', fingers: [ - 0.1, - 0.75, 0.65 ], palm: [ - 0.5, - 0.6, - 0.6 ], shape: 'orchid', elbow: - 2 } as const satisfies HandPose;
const PROPS = { at: [ 0.16, 0.1, 0.3 ], on: 'ground', fingers: [ 0.1, - 0.7, 0.7 ], palm: [ - 0.2, - 0.7, - 0.7 ], shape: 'soft', elbow: 0 } as const satisfies HandPose;

const ACTS = {
	/** the hands at her side, her knees bent, one foot behind her, and the head bowed: "ten thousand blessings" */
	greets: { moments: [
		{ ...ASIDE, trunk: { bow: 1, aside: 0, turn: 0 }, face: { round: 0, up: - 6 }, seconds: 0.75, stays: 0.05 },
		{ ...ASIDE, trunk: { bow: 5, aside: 1, turn: 3 }, hips: 6, face: { round: 2, up: - 26 }, sinks: 0.1, feet: CURTSY, seconds: 0.8, stays: 0.5 },
		{ ...ASIDE, trunk: { bow: 1, aside: 0, turn: 0 }, face: { round: 0, up: - 2 }, sinks: 0, feet: CURTSY, seconds: 0.8, stays: 0 },
	], holds: false, faces: true, home: 1 },
	bows: { moments: [
		{ ...LEVEL, trunk: { bow: 0, aside: 0, turn: 0 }, face: { round: 0, up: - 6 }, seconds: 0.95, stays: 0.1 },
		{ ...LEVEL, trunk: { bow: 12, aside: 0, turn: 0 }, hips: 28, face: { round: 0, up: - 48 }, seconds: 1.1, stays: 0.8 },
		{ ...LEVEL, trunk: { bow: 1, aside: 0, turn: 0 }, face: { round: 0, up: - 4 }, seconds: 1.05, stays: 0 },
	], holds: false, faces: true, home: 1.05 },
	/** the one laid on the other arm, before the waist and not before the breast */
	folds: { moments: [ { hand: { at: [ - 0.24, - 0.54, 0.46 ], fingers: [ - 0.94, 0.26, - 0.1 ], palm: [ - 0.1, - 0.3, - 0.95 ], shape: 'soft', elbow: 6 }, other: { at: [ - 0.18, - 0.6, 0.38 ], fingers: [ - 0.97, 0.12, 0 ], palm: [ - 0.05, - 0.1, - 1 ], shape: 'soft', elbow: 6 }, trunk: { bow: - 2, aside: 0, turn: 0 }, face: { round: 0, up: - 2 }, seconds: 1, stays: 0 } ], holds: true, walks: 0.66, home: 1 },
	waits: { moments: [ { hand: OVER, other: UNDER, trunk: { bow: 3, aside: 0, turn: 0 }, face: { round: 0, up: - 16 }, seconds: 0.95, stays: 0 } ], holds: true, walks: 0.66, home: 0.9 },
	/** a finger at the chin, that elbow in the other hand */
	thinks: { moments: [ { hand: { at: [ 0.1, - 0.12, 0.4 ], joined: true, fingers: [ - 0.3, 0.94, - 0.1 ], palm: [ - 0.75, - 0.1, - 0.65 ], shape: 'orchid', elbow: 0 }, other: { at: [ - 0.2, - 0.58, 0.56 ], fingers: [ - 0.95, 0.12, 0.02 ], palm: [ 0, 0.6, - 0.8 ], shape: 'soft', elbow: 4 }, trunk: { bow: 2, aside: 1, turn: 2 }, face: { round: - 4, up: - 12 }, seconds: 1, stays: 0 } ], holds: true, walks: 0.5, home: 1 },
	studies: { moments: [ { hand: SHOWN, other: WAIST, trunk: { bow: 2, aside: 0, turn: 3 }, face: { round: - 7, up: - 24 }, seconds: 0.95, stays: 0 } ], holds: true, walks: 0.66, home: 0.95 },
	/** (behind the other hand, as who does not let it be seen that she eats) */
	swallows: { moments: [
		{ hand: SHOWN, other: WAIST, trunk: { bow: 1, aside: 0, turn: 2 }, face: { round: - 6, up: - 22 }, seconds: 0.9, stays: 0.35 },
		{ hand: { at: [ 0.18, 0.02, 0.4 ], joined: true, fingers: [ - 0.62, 0.72, - 0.3 ], palm: [ - 0.4, - 0.2, - 0.9 ], shape: 'pinch', elbow: 8 }, other: { at: [ 0.12, 0.02, 0.56 ], joined: true, fingers: [ - 0.93, 0.34, 0 ], palm: [ - 0.1, - 0.1, - 1 ], shape: 'soft', elbow: 26 }, trunk: { bow: - 1, aside: 0, turn: 0 }, face: { round: 6, up: 2 }, seconds: 0.85, stays: 0.4 },
	], holds: false, home: 1.15 },
	gathers: { moments: [
		{ hand: PICKS, other: REACHES, trunk: { bow: 8, aside: 0, turn: 6 }, hips: 8, face: { round: - 6, up: - 40 }, sinks: 0.23, feet: KNEELS, seconds: 0.6, stays: 0 },
		{ hand: PICKS, other: LEANT, trunk: { bow: 21, aside: 0, turn: 14 }, hips: 26, face: { round: - 6, up: - 54 }, sinks: 0.565, feet: KNEELS, seconds: 1, stays: 0.6 },
		{ hand: SHOWN, other: LEANT, trunk: { bow: 4, aside: 0, turn: 4 }, hips: 2, face: { round: - 6, up: - 28 }, sinks: 0.52, feet: KNEELS, seconds: 0.9, stays: 0.5 },
	], holds: false, home: 1.25 },
	kneels: { moments: [
		{ hand: PROPS, other: REACHES, trunk: { bow: 13, aside: 0, turn: 5 }, hips: 10, face: { round: 0, up: - 30 }, sinks: 0.23, feet: KNEELS, seconds: 0.5, stays: 0 },
		{ hand: PROPS, other: { ...BREAST, at: [ 0.16, - 0.2, 0.5 ], shape: 'soft' }, trunk: { bow: 27, aside: 2, turn: 10 }, hips: 22, face: { round: 0, up: - 46 }, sinks: 0.56, feet: KNEELS, seconds: 0.8, stays: 0 },
	], holds: true, walks: 0, home: 1.3 },
	/** (both hands, one on the other) */
	clutches: { moments: [ { hand: { at: [ 0.08, - 0.24, 0.45 ], joined: true, fingers: [ - 0.82, 0.5, 0.06 ], palm: [ - 0.05, 0, - 1 ], shape: 'soft', elbow: 4 }, other: { at: [ 0.16, - 0.6, 0.44 ], joined: true, fingers: [ - 0.95, 0.1, 0 ], palm: [ - 0.05, 0, - 1 ], shape: 'soft', elbow: 16 }, trunk: { bow: 14, aside: 3, turn: 5 }, face: { round: 3, up: - 18 }, sinks: 0.03, seconds: 0.75, stays: 0 } ], holds: true, walks: 0.55, home: 1.1 },
	invites: { moments: [ { hand: { at: [ 0.5, - 0.5, 0.52 ], fingers: [ 0.7, - 0.02, 0.72 ], palm: [ - 0.1, 0.92, 0.36 ], shape: 'soft', elbow: - 8 }, other: WAIST, trunk: { bow: 5, aside: 1, turn: - 8 }, hips: 3, face: { round: - 14, up: - 8 }, sinks: 0.02, seconds: 0.95, stays: 0.9 } ], holds: false, faces: true, home: 1.1 },
	/** (sideways to whoever it is, one arm before her and one behind her) */
	watches: { moments: [ { hand: { at: [ - 0.1, - 0.3, 0.56 ], fingers: [ - 0.24, 0.72, 0.66 ], palm: [ - 0.75, - 0.2, 0.3 ], shape: 'sword', elbow: 4 }, other: { ...WING, at: [ 0.5, - 0.8, - 0.16 ] }, trunk: { bow: 5, aside: 0, turn: 24 }, face: null, sinks: 0.09, hips: 4, feet: READY, seconds: 0.6, stays: 0 } ], holds: true, faces: true, walks: 0.6, home: 0.9 },
} as const satisfies Record<ActName, Act>;

// ---- her spells

/** the arm, wherever it goes, is a bow and no line: the elbow a little lifted, the hand bent back from the wrist or trailing after it; and the other one goes the other way */
const CASTS = {
	point: { ...MAN.casts.point, hand: { ...MAN.casts.point.hand, at: [ - 0.06, 0.04, 0.98 ], elbow: 14 }, other: WING, trunk: { bow: 0, aside: - 1, turn: 34 }, quick: 0.46 },
	push: { ...MAN.casts.push, hand: { ...MAN.casts.push.hand, at: [ - 0.1, 0, 0.84 ], elbow: 16 }, other: BREAST, trunk: { bow: 1, aside: 0, turn: 22 }, quick: 0.5 },
	raise: { ...MAN.casts.raise, hand: { ...MAN.casts.raise.hand, at: [ - 0.08, 1.02, 0.14 ], elbow: 22 }, other: { ...WING, at: [ 0.64, - 0.72, 0.0 ] }, trunk: { bow: - 7, aside: - 4, turn: 8 }, quick: 0.72 },
	spread: { ...MAN.casts.spread, hand: { at: [ 0.88, 0.02, 0.24 ], fingers: [ 0.94, 0.1, 0.32 ], palm: [ 0.0, 0.9, 0.44 ], shape: 'soft', aimed: 0.3, elbow: - 12 }, other: { at: [ 0.88, 0.02, 0.24 ], fingers: [ 0.94, 0.1, 0.32 ], palm: [ 0.0, 0.9, 0.44 ], shape: 'soft', aimed: 0.3, elbow: - 12 } },
	lift: { ...MAN.casts.lift, hand: { ...MAN.casts.lift.hand, at: [ - 0.04, - 0.24, 0.62 ], shape: 'soft', elbow: 2 }, other: WAIST },
	seal: { ...MAN.casts.seal, hand: { ...MAN.casts.seal.hand, at: [ - 0.38, - 0.14, 0.5 ], elbow: 14 }, other: WAIST },
	sweep: { ...MAN.casts.sweep, hand: { ...MAN.casts.sweep.hand, at: [ 0.86, 0.12, 0.42 ], elbow: 4 }, other: { ...WING, at: [ 0.46, - 0.82, - 0.2 ] }, trunk: { bow: - 2, aside: 0, turn: - 24 } },
} as const satisfies Record<CastName, Cast>;
const DRAWS = {
	breast: { ...MAN.draws.breast, hand: { ...MAN.draws.breast.hand, elbow: 14 }, other: WAIST },
	hip: { ...MAN.draws.hip, other: BREAST },
	rise: { ...MAN.draws.rise, hand: { ...MAN.draws.rise.hand, elbow: 12 }, other: WAIST },
	between: { ...MAN.draws.between, hand: { ...MAN.draws.between.hand, shape: 'soft', elbow: 16 }, other: { ...MAN.draws.between.other!, shape: 'soft', elbow: 6 } },
} as const satisfies Record<DrawName, Draw>;

export const WOMAN: Manner = {
	...MAN,
	carriage: { neck: 13, face: - 3, wrists: 1.4 },
	strides: WOMAN_STRIDES,
	closes: 0.15,
	rests: {
		...MAN.rests,
		over: OVER,
		under: UNDER,
		waist: WAIST,
		belt: { ...MAN.rests.belt, at: [ - 0.16, - 0.7, 0.36 ], shape: 'soft' },
		/** (seated: the right one in the left one, in her lap) */
		'laid in': { at: [ 0.14, - 0.56, 0.45 ], joined: true, fingers: [ - 0.95, - 0.06, 0.3 ], palm: [ 0, 0.98, - 0.2 ], shape: 'soft', elbow: 14 },
		'laid under': { at: [ 0.14, - 0.6, 0.44 ], joined: true, fingers: [ - 0.95, - 0.06, 0.3 ], palm: [ 0, 0.98, - 0.2 ], shape: 'soft', elbow: 14 },
		adrift: { at: [ 0.24, - 0.88, 0.02 ], fingers: [ 0.3, - 0.88, 0.3 ], palm: [ - 0.75, - 0.35, - 0.3 ], shape: 'soft', elbow: 6 },
		trailing: { at: [ 0.36, - 0.94, - 0.04 ], fingers: [ 0.36, - 0.92, - 0.14 ], palm: [ - 0.75, - 0.2, - 0.6 ], shape: 'soft', elbow: - 24 },
		'sword first': { at: [ 0.34, - 0.68, 0.58 ], fingers: [ 0.32, - 0.4, 0.86 ], palm: [ - 0.4, - 0.85, - 0.2 ], shape: 'soft', elbow: - 4 },
		'sword last': { at: [ 0.48, - 0.78, - 0.36 ], fingers: [ 0.56, - 0.62, - 0.54 ], palm: [ - 0.5, - 0.7, - 0.4 ], shape: 'soft', elbow: - 4 },
	},
	seats: { ...MAN.seats, calm: { ...MAN.seats.calm, hands: [ 'laid under', 'laid in' ], along: null } },
	moves: { steps: 0.78, sinks: 0.7, reach: 0.97, hand: 'soft', drives: 0.8 },
	ease: 'folded',
	eases: { ...MAN.eases, seal: [ 'waist', 'seal' ] },
	acts: ACTS,
	draws: DRAWS,
	casts: CASTS,
	guard: { hand: { ...MAN.guard.hand, at: [ - 0.14, 0, 0.7 ], elbow: 10 }, other: BREAST, trunk: { bow: 4, aside: 0, turn: 18 } },
	legs: {
		...MAN.legs,
		/** (one knee a little before the other and its foot behind, as who has let herself be lifted) */
		hover: [ { ahead: 3, aside: 0, knee: 5, stretch: 60 }, { ahead: 5, aside: 0, knee: 26, stretch: 62 } ],
		flight: [ { ahead: - 3, aside: 0, knee: 3, stretch: 66 }, { ahead: 5, aside: 0, knee: 26, stretch: 64 } ],
		rise: [ { ahead: 2, aside: 0.5, knee: 6, stretch: 62 }, { ahead: 8, aside: 0.5, knee: 36, stretch: 62 } ],
	},
	rides: { slow: { half: 0.08, leg: 0.985, round: 10, bow: 0, aside: 0, turn: 6 }, fast: { half: 0.17, leg: 0.92, round: 44, bow: 9, aside: 3, turn: 28 } },
};
