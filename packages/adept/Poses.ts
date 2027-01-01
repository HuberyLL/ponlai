import type { ShapeName } from '../motion/index.ts';
import type { V3 } from './Stance.ts';
import { MAN_STRIDES } from './strides.data.ts';
import type { Strides } from './Walk.ts';

// The few stances everything an adept does is made of, each told as one would tell it to a person.
//
// A hand: where it is from its shoulder, in arm's lengths, to its own side, up and ahead; which way the fingers point and which way the
// palm faces, told alike; and the shape it has. The same words do for either hand, for the one is the other's mirror. The breast bone is
// 0.32 toward the other side, the eyes 0.42 up, the navel 0.75 down.
// A leg in the air: how far the thigh is raised ahead and to its side, how far the knee is bent and the foot stretched (degrees).
// A trunk: how far it bends ahead, to its side, and turns so that the hand's shoulder comes forward (degrees), all told.
//
// There is no motion here. How a body gets from one to another is Flow.ts's, and how it flies Flight.ts's.

export interface HandPose {
	/** (`joined`: how far to its own side is told from the body's middle, for a hand that meets the other: how broad shoulders are differs) */
	at: V3;
	joined?: boolean;
	fingers: V3;
	palm: V3;
	shape: ShapeName | null;
	/** how far the elbow is lifted out of where it lies by itself (degrees) */
	elbow?: number;
	/** how much of it is told from the way the body aims, not from the chest (0 to 1) */
	aimed?: number;
	/** it lies on something: on its side's thigh, so far from the knee up along it (0 to 1; `at` and all else then say nothing but how the hand is turned), or at a
	 * place over the ground (`at` is then in legs from where he stands, to its own side, up and ahead, and the fingers and the palm are told from how he stands) */
	on?: 'thigh' | 'ground';
	along?: number;
}
export interface LegPose { ahead: number; aside: number; knee: number; stretch: number }
export interface TrunkPose { bow: number; aside: number; turn: number }

/** How one carries himself whatever he does: how far the neck is drawn up out of where it hangs forward, and the face raised (degrees); and how much longer a hand takes to be as it is
 * to than its arm to have it there: the longer, the softer the wrist. (How he stands, walks and runs is in his strides.) */
export interface Carriage { neck: number; face: number; wrists: number }
export const CARRIAGE: Carriage = { neck: 12, face: 0, wrists: 1.18 };
/** how fast one walks and runs (m/s) */
export const PACES = { walk: MAN_STRIDES.walk.speed, run: MAN_STRIDES.run.speed };

// ---- hands that do nothing

export const REST = {
	/** hanging, as one stands */
	low: { at: [ 0.14, - 0.95, 0.04 ], fingers: [ 0.02, - 1, 0.12 ], palm: [ - 0.95, - 0.05, - 0.3 ], shape: 'loose' },
	/** hanging in the air, a little away from the body */
	adrift: { at: [ 0.32, - 0.85, 0.1 ], fingers: [ 0.26, - 0.92, 0.26 ], palm: [ - 0.75, - 0.35, - 0.3 ], shape: 'loose' },
	/** one hand alone behind the seat, as low as an easy arm has it, a robe's thickness off it: at the small of the back it is bent up like one who has a pain there */
	behind: { at: [ 0.1, - 0.75, - 0.37 ], joined: true, fingers: [ - 0.7, - 0.71, 0 ], palm: [ 0.1, 0.1, - 1 ], shape: 'loose', elbow: 16 },
	/** both there, one laid in the other */
	'held behind': { at: [ 0.11, - 0.77, - 0.35 ], joined: true, fingers: [ - 0.5, - 0.86, 0 ], palm: [ 0.15, 0.05, - 1 ], shape: 'loose', elbow: 16 },
	'holds behind': { at: [ 0.09, - 0.75, - 0.42 ], joined: true, fingers: [ - 0.6, - 0.8, 0 ], palm: [ 0.1, 0.05, - 1 ], shape: 'loose', elbow: 16 },
	/** half closed before the belt */
	belt: { at: [ - 0.2, - 0.7, 0.33 ], fingers: [ - 0.94, - 0.24, 0.1 ], palm: [ - 0.1, 0.1, - 1 ], shape: 'loose', elbow: 14 },
	/** back along the body in flight */
	trailing: { at: [ 0.13, - 0.98, - 0.1 ], fingers: [ 0.06, - 1, - 0.06 ], palm: [ - 0.85, - 0.05, - 0.5 ], shape: 'loose' },
	/** low and behind him, with a blade in it that goes on from the arm: of who runs, or flies as fast as he can */
	drags: { at: [ 0.38, - 0.66, - 0.54 ], fingers: [ 0.3, - 0.5, - 0.81 ], palm: [ - 0.88, 0.14, - 0.42 ], shape: 'fist', elbow: 4 },
	/** out for balance on something that goes fast: the hand that comes first, low and ahead, and the last, back */
	'sword first': { at: [ 0.34, - 0.42, 0.66 ], fingers: [ 0.25, - 0.1, 1 ], palm: [ - 0.2, - 1, 0 ], shape: 'flat' },
	'sword last': { at: [ 0.66, - 0.42, - 0.32 ], fingers: [ 0.75, - 0.4, - 0.45 ], palm: [ - 0.3, - 0.9, 0.1 ], shape: null },
	/** two fingers upright before the breast: a sword is held in the air by it, or a word is said */
	seal: { at: [ - 0.34, - 0.2, 0.5 ], fingers: [ - 0.12, 1, 0.1 ], palm: [ - 0.75, 0, - 0.66 ], shape: 'sword', elbow: 26 },
	/** on the knee, seated (where that is, the legs say: Adept.ts): lying there open; and leant on, by who has not the strength to sit up */
	knee: { at: [ 0.24, - 0.7, 0.54 ], fingers: [ 0.2, - 0.42, 0.9 ], palm: [ - 0.2, 0.9, 0.42 ], shape: null, elbow: - 4 },
	propped: { at: [ 0.24, - 0.7, 0.54 ], fingers: [ - 0.3, - 0.45, 0.85 ], palm: [ - 0.1, - 1, - 0.3 ], shape: 'loose', elbow: 14 },
	/** laid one over the other before the belly */
	under: { at: [ 0.24, - 0.68, 0.48 ], joined: true, fingers: [ - 0.85, - 0.42, 0.12 ], palm: [ - 0.1, 0.05, - 1 ], shape: 'loose', elbow: 10 },
	over: { at: [ 0.23, - 0.66, 0.62 ], joined: true, fingers: [ - 0.85, - 0.42, 0.12 ], palm: [ - 0.1, 0.05, - 1 ], shape: 'loose', elbow: 10 },
	/** one alone before the belly, palm up */
	waist: { at: [ - 0.12, - 0.6, 0.42 ], fingers: [ - 0.96, 0.02, 0.2 ], palm: [ - 0.02, 0.96, - 0.25 ], shape: 'loose', elbow: 8 },
	/** and both in the lap, palms up, one in the other */
	'laid in': { at: [ 0.08, - 0.66, 0.34 ], joined: true, fingers: [ - 0.95, - 0.06, 0.3 ], palm: [ 0, 0.98, - 0.2 ], shape: 'loose', elbow: 4 },
	'laid under': { at: [ 0.08, - 0.72, 0.34 ], joined: true, fingers: [ - 0.95, - 0.06, 0.3 ], palm: [ 0, 0.98, - 0.2 ], shape: 'loose', elbow: 4 },
	/** before the belly, palms up: who sits down has his hands there before his thighs come up under them */
	gathers: { at: [ - 0.1, - 0.4, 0.5 ], fingers: [ - 0.75, 0.05, 0.65 ], palm: [ 0, 1, 0 ], shape: null, elbow: 6 },
} as const satisfies Readonly<Record<string, HandPose>>;

/** the ways they are when there is nothing to do: the left, the right. Whoever may have to fight has two fingers up */
export const EASES = {
	low: [ 'low', 'low' ], folded: [ 'under', 'over' ], one: [ 'behind', 'low' ], behind: [ 'held behind', 'holds behind' ], belt: [ 'behind', 'belt' ], seal: [ 'behind', 'seal' ],
} as const satisfies Readonly<Record<string, readonly [ keyof typeof REST, keyof typeof REST ]>>;

// ---- seated, and breath

/** The two ways to sit: at rest, and badly hurt. How the hands lie, and how far up the thigh from the knee (0 to 1) and over it (legs); how far the hips lean
 * and the back is bent, where the face is turned, and how far the shoulders are pushed up (degrees). */
export const SEATS = {
	calm: { hands: [ 'knee', 'knee' ], along: 0.3, over: 0.036, hips: - 7, bow: 6, face: - 9, shoulders: 0 },
	hurt: { hands: [ 'propped', 'propped' ], along: 0.1, over: 0.05, hips: 5, bow: 20, face: - 27, shoulders: 6 },
} as const;

/** The ways to breathe: how long one takes (s), how far the chest opens and the shoulders come up (degrees), how much deeper every fourth is, which share
 * of it is drawing it in, and which the rest before the next. Who gathers his strength breathes slow and deep; who is hurt fast, by his shoulders. */
export const BREATHS = {
	still: { seconds: 4, chest: 1.8, shoulders: 2.2, uneven: 0, draws: 0.42, rests: 0.08 },
	calm: { seconds: 8.5, chest: 3.2, shoulders: 2.2, uneven: 0, draws: 0.4, rests: 0.12 },
	hurt: { seconds: 2.7, chest: 2.4, shoulders: 4.2, uneven: 0.6, draws: 0.36, rests: 0.12 },
} as const;
export type BreathName = keyof typeof BREATHS;

// ---- drawing it together, before a spell goes out

/** (`other`: null where the other hand has no part in it. It stays where it is then, on the back or at the knee: an adept is no boxer, and pulls no fist to his hip) */
export interface Draw { hand: HandPose; other: HandPose | null; trunk: TrunkPose }
export const DRAWS = {
	/** before the breast */
	breast: { hand: { at: [ - 0.33, - 0.22, 0.46 ], fingers: [ - 0.14, 1, 0.1 ], palm: [ - 0.75, 0, - 0.66 ], shape: 'sword', elbow: 26 }, other: null, trunk: { bow: 0, aside: 0, turn: - 8 } },
	/** low at his side, a little back */
	hip: { hand: { at: [ 0.28, - 0.76, - 0.08 ], fingers: [ 0.1, - 0.8, 0.5 ], palm: [ - 0.8, - 0.2, - 0.2 ], shape: 'sword', elbow: 8 }, other: null, trunk: { bow: 1, aside: 1, turn: - 20 } },
	/** up from below, slowly, to before the face */
	rise: { hand: { at: [ - 0.18, 0.02, 0.54 ], fingers: [ - 0.12, 1, 0.16 ], palm: [ - 0.75, 0, - 0.66 ], shape: 'sword', aimed: 0.4, elbow: 20 }, other: null, trunk: { bow: - 3, aside: 0, turn: - 6 } },
	/** both hands, one over the other, what gathers between them */
	between: { hand: { at: [ - 0.14, - 0.22, 0.48 ], fingers: [ - 0.9, - 0.05, 0.4 ], palm: [ - 0.1, - 1, 0 ], shape: 'loose', elbow: 26 }, other: { at: [ - 0.14, - 0.6, 0.46 ], fingers: [ - 0.9, 0.05, 0.4 ], palm: [ 0, 1, 0 ], shape: 'loose', elbow: 14 }, trunk: { bow: 4, aside: 0, turn: - 4 } },
} as const satisfies Readonly<Record<string, Draw>>;
export type DrawName = keyof typeof DRAWS;

// ---- what he does on his feet

/** Where each foot is, from where it would stand by itself: how far ahead and to its own side (legs), and how far its heel is raised (degrees). */
export interface Feet { left: { ahead: number; aside: number; heel: number }; right: { ahead: number; aside: number; heel: number } }
export const FEET: Feet = { left: { ahead: 0, aside: 0, heel: 0 }, right: { ahead: 0, aside: 0, heel: 0 } };
/** The right knee on the ground, the left foot ahead of it; and one foot ahead of the other, ready for whatever comes. */
const KNEELS: Feet = { left: { ahead: 0.26, aside: 0.03, heel: 0 }, right: { ahead: - 0.42, aside: 0.02, heel: 66 } }, READY: Feet = { left: { ahead: 0.24, aside: 0.05, heel: 0 }, right: { ahead: - 0.26, aside: 0.06, heel: 14 } };

/** One of the moments an act is made of. (`hand`: the right one, `other`: the left; null: it goes on hanging. `face`: how far it is turned to his left and raised, degrees.
 * `sinks`: how much lower the hips are, legs, `hips`: how far he bends from them, degrees, beside what his back does. `seconds`: how long he takes to it, `stays`: how long it lasts then.) */
export interface Moment { hand: HandPose | null; other: HandPose | null; trunk: TrunkPose; face: { round: number; up: number } | null; sinks?: number; hips?: number; feet?: Feet; seconds: number; stays: number }
/** (`holds`: its last moment stays for as long as it is asked for; `faces`: he turns to what he looks at for it; `walks`: he may go meanwhile, so much of a walk; `home`: how long he takes to stand as he did, s) */
export interface Act { moments: readonly Moment[]; holds: boolean; faces?: boolean; walks?: number; home: number }

/** both hands before the face, the one laid on the other's back, the elbows out: how one greets who is above him */
const CLASPED = { hand: { at: [ 0.17, 0.1, 0.5 ], joined: true, fingers: [ - 1, 0.16, 0.1 ], palm: [ 0, - 0.3, - 1 ], shape: 'flat', elbow: 44 }, other: { at: [ 0.17, 0.12, 0.57 ], joined: true, fingers: [ - 1, 0.16, 0.06 ], palm: [ 0, - 0.3, - 1 ], shape: 'flat', elbow: 44 } } as const satisfies { hand: HandPose; other: HandPose };
/** a hand on what he kneels with */
const LEANT = { at: [ 0, 0, 0 ], on: 'thigh', along: 0.05, fingers: [ - 0.25, - 0.55, 0.8 ], palm: [ - 0.1, - 0.85, - 0.5 ], shape: 'loose', elbow: 6 } as const satisfies HandPose;
/** the other one on the ground beside him, to lean on or to take something from there */
const PROPS = { at: [ 0.2, 0.1, 0.3 ], on: 'ground', fingers: [ 0.1, - 0.7, 0.7 ], palm: [ - 0.2, - 0.7, - 0.7 ], shape: 'loose', elbow: 4 } as const satisfies HandPose, PICKS = { at: [ 0.02, 0.13, 0.5 ], on: 'ground', fingers: [ - 0.1, - 0.75, 0.65 ], palm: [ - 0.5, - 0.6, - 0.6 ], shape: 'loose', elbow: 0 } as const satisfies HandPose;
/** and before that, over the knee that comes up to it */
const REACHES = { at: [ 0.12, - 0.62, 0.55 ], fingers: [ - 0.15, - 0.35, 0.92 ], palm: [ - 0.3, - 0.9, - 0.3 ], shape: 'loose', elbow: 6 } as const satisfies HandPose;
/** and one before him with something in it, that he looks at */
const SHOWN = { at: [ - 0.22, - 0.5, 0.6 ], fingers: [ - 0.5, 0.2, 0.84 ], palm: [ - 0.12, 0.95, - 0.3 ], shape: 'loose', elbow: 4 } as const satisfies HandPose;

export const ACTS = {
	/** the hands clasped before the face, and the head bowed behind them */
	greets: { moments: [
		{ ...CLASPED, trunk: { bow: 1, aside: 0, turn: 0 }, face: { round: 0, up: - 5 }, seconds: 0.85, stays: 0.1 },
		{ ...CLASPED, trunk: { bow: 7, aside: 0, turn: 0 }, hips: 11, face: { round: 0, up: - 26 }, seconds: 0.6, stays: 0.45 },
		{ ...CLASPED, trunk: { bow: 1, aside: 0, turn: 0 }, face: { round: 0, up: 0 }, seconds: 0.7, stays: 0 },
	], holds: false, faces: true, home: 1 },
	/** and from the hips, the arms held out: to a master */
	bows: { moments: [
		{ ...CLASPED, trunk: { bow: 1, aside: 0, turn: 0 }, face: { round: 0, up: - 5 }, seconds: 0.85, stays: 0.1 },
		{ hand: { ...CLASPED.hand, at: [ 0.17, 0.14, 0.7 ] }, other: { ...CLASPED.other, at: [ 0.17, 0.16, 0.77 ] }, trunk: { bow: 14, aside: 0, turn: 0 }, hips: 38, face: { round: 0, up: - 58 }, seconds: 1.05, stays: 0.8 },
		{ ...CLASPED, trunk: { bow: 2, aside: 0, turn: 0 }, face: { round: 0, up: - 5 }, seconds: 1.05, stays: 0 },
	], holds: false, faces: true, home: 1 },
	/** the arms folded */
	folds: { moments: [ { hand: { at: [ - 0.34, - 0.42, 0.5 ], fingers: [ - 0.86, 0.42, - 0.15 ], palm: [ - 0.25, - 0.2, - 0.95 ], shape: 'loose', elbow: 16 }, other: { at: [ - 0.29, - 0.48, 0.43 ], fingers: [ - 0.95, 0.2, - 0.1 ], palm: [ - 0.05, - 0.2, - 1 ], shape: 'loose', elbow: 16 }, trunk: { bow: - 2, aside: 0, turn: 0 }, face: null, seconds: 0.95, stays: 0 } ], holds: true, walks: 0, home: 0.9 },
	/** one hand laid over the other before the belly: who waits upon somebody */
	waits: { moments: [ { hand: { at: [ 0.21, - 0.66, 0.66 ], joined: true, fingers: [ - 0.85, - 0.42, 0.12 ], palm: [ - 0.1, 0.05, - 1 ], shape: 'loose', elbow: 10 }, other: { at: [ 0.23, - 0.68, 0.5 ], joined: true, fingers: [ - 0.85, - 0.42, 0.12 ], palm: [ - 0.1, 0.05, - 1 ], shape: 'loose', elbow: 10 }, trunk: { bow: 2, aside: 0, turn: 0 }, face: null, seconds: 0.9, stays: 0 } ], holds: true, walks: 0.7, home: 0.9 },
	/** a hand at the chin, its elbow in the other one */
	thinks: { moments: [ { hand: { at: [ 0.1, - 0.1, 0.42 ], joined: true, fingers: [ - 0.25, 0.95, - 0.14 ], palm: [ - 0.75, - 0.1, - 0.65 ], shape: 'loose', elbow: 4 }, other: { at: [ - 0.2, - 0.56, 0.63 ], fingers: [ - 0.95, 0.14, 0.02 ], palm: [ 0, 0.6, - 0.8 ], shape: 'loose', elbow: 8 }, trunk: { bow: 3, aside: 0, turn: 0 }, face: { round: - 6, up: - 13 }, seconds: 1.05, stays: 0 } ], holds: true, walks: 0, home: 1 },
	/** something in his hand, that he looks at */
	studies: { moments: [ { hand: SHOWN, other: null, trunk: { bow: 3, aside: 0, turn: 4 }, face: { round: - 7, up: - 30 }, seconds: 0.95, stays: 0 } ], holds: true, walks: 0.66, home: 0.95 },
	/** a pill, looked at and swallowed */
	swallows: { moments: [
		{ hand: SHOWN, other: null, trunk: { bow: 2, aside: 0, turn: 3 }, face: { round: - 6, up: - 26 }, seconds: 0.85, stays: 0.35 },
		{ hand: { at: [ 0.2, 0.03, 0.42 ], joined: true, fingers: [ - 0.62, 0.72, - 0.3 ], palm: [ - 0.4, - 0.2, - 0.9 ], shape: 'pinch', elbow: 20 }, other: null, trunk: { bow: - 3, aside: 0, turn: 0 }, face: { round: 0, up: 11 }, seconds: 0.7, stays: 0.3 },
	], holds: false, home: 1.1 },
	/** down on one knee, something taken from the ground, and looked at */
	gathers: { moments: [
		{ hand: PICKS, other: REACHES, trunk: { bow: 12, aside: 0, turn: 7 }, hips: 14, face: { round: - 6, up: - 45 }, sinks: 0.23, feet: KNEELS, seconds: 0.55, stays: 0 },
		{ hand: PICKS, other: LEANT, trunk: { bow: 24, aside: 0, turn: 14 }, hips: 30, face: { round: - 6, up: - 60 }, sinks: 0.565, feet: KNEELS, seconds: 0.95, stays: 0.65 },
		{ hand: SHOWN, other: LEANT, trunk: { bow: 8, aside: 0, turn: 5 }, hips: 5, face: { round: - 6, up: - 34 }, sinks: 0.52, feet: KNEELS, seconds: 0.85, stays: 0.5 },
	], holds: false, home: 1.2 },
	/** down on one knee, leaning on the other: who can stand no longer */
	kneels: { moments: [
		{ hand: PROPS, other: REACHES, trunk: { bow: 15, aside: 0, turn: 4 }, hips: 12, face: { round: 0, up: - 30 }, sinks: 0.23, feet: KNEELS, seconds: 0.45, stays: 0 },
		{ hand: PROPS, other: LEANT, trunk: { bow: 30, aside: 0, turn: 8 }, hips: 24, face: { round: 0, up: - 50 }, sinks: 0.56, feet: KNEELS, seconds: 0.75, stays: 0 },
	], holds: true, walks: 0, home: 1.3 },
	/** a hand pressed to where it hurts, bent over it */
	clutches: { moments: [ { hand: { at: [ 0.0, - 0.21, 0.44 ], joined: true, fingers: [ - 0.9, 0.22, 0.1 ], palm: [ - 0.05, 0, - 1 ], shape: 'loose', elbow: 14 }, other: null, trunk: { bow: 17, aside: 4, turn: 4 }, face: { round: 0, up: - 16 }, sinks: 0.03, seconds: 0.7, stays: 0 } ], holds: true, walks: 0.6, home: 1.1 },
	/** an arm held out to where another is to go */
	invites: { moments: [ { hand: { at: [ 0.52, - 0.6, 0.5 ], fingers: [ 0.7, - 0.1, 0.7 ], palm: [ - 0.1, 0.9, 0.4 ], shape: 'flat', elbow: - 4 }, other: null, trunk: { bow: 7, aside: 1, turn: - 7 }, face: { round: - 16, up: - 3 }, seconds: 0.85, stays: 0.9 } ], holds: false, faces: true, home: 1.1 },
	/** low, one foot ahead, the hands ready: there is somebody */
	watches: { moments: [ { hand: { at: [ - 0.08, - 0.42, 0.52 ], fingers: [ - 0.3, 0.55, 0.78 ], palm: [ - 0.75, - 0.2, 0.3 ], shape: 'sword', elbow: 8 }, other: { at: [ 0.02, - 0.5, 0.66 ], fingers: [ - 0.25, 0.4, 0.88 ], palm: [ - 0.5, - 0.75, 0.2 ], shape: 'flat', elbow: 8 }, trunk: { bow: 11, aside: 0, turn: 16 }, face: null, sinks: 0.13, feet: READY, seconds: 0.6, stays: 0 } ], holds: true, faces: true, walks: 0, home: 0.8 },
} as const satisfies Readonly<Record<string, Act>>;
export type ActName = keyof typeof ACTS;

// ---- letting it go

export interface Cast {
	/** where the hand is as it goes out */
	hand: HandPose;
	/** where it begins, for one that goes across (from where it was drawn to, else) */
	from?: HandPose;
	/** the other hand, if it does not do the same (null: it has no part in it) */
	other: HandPose | null;
	trunk: TrunkPose;
	/** the face: how much further up it looks (degrees) */
	up?: number;
	/** the seconds the hand takes there: a blow, or something shown */
	quick: number;
	/** the legs go apart with it, by this much of a big one */
	opens?: number;
}
export const CASTS = {
	/** two fingers pointed at it, the arm straight behind them and its shoulder turned to it */
	point: { hand: { at: [ - 0.06, 0.02, 1 ], fingers: [ - 0.01, 0.02, 1 ], palm: [ - 0.62, - 0.78, 0 ], shape: 'sword', aimed: 1, elbow: 22 }, other: null, trunk: { bow: 1, aside: 0, turn: 32 }, quick: 0.42 },
	/** the palm pushed at it */
	push: { hand: { at: [ - 0.1, - 0.04, 0.88 ], fingers: [ - 0.16, 0.96, 0.18 ], palm: [ - 0.05, - 0.2, 1 ], shape: 'flat', aimed: 1, elbow: 24 }, other: null, trunk: { bow: 3, aside: 0, turn: 24 }, quick: 0.46, opens: 0.4 },
	/** the hand raised to the sky: what comes down */
	raise: { hand: { at: [ - 0.02, 1.08, 0.12 ], fingers: [ - 0.04, 1, 0.1 ], palm: [ - 0.75, 0, 0.66 ], shape: 'sword', aimed: 0.15, elbow: 14 }, other: null, trunk: { bow: - 5, aside: - 3, turn: 6 }, up: 10, quick: 0.68, opens: 0.6 },
	/** both arms opened wide, no higher than the shoulders, the palms up */
	spread: { hand: { at: [ 0.94, - 0.12, 0.12 ], fingers: [ 0.93, - 0.02, 0.24 ], palm: [ 0.05, 0.8, 0.6 ], shape: 'loose', aimed: 0.3, elbow: - 6 }, other: { at: [ 0.94, - 0.12, 0.12 ], fingers: [ 0.93, - 0.02, 0.24 ], palm: [ 0.05, 0.8, 0.6 ], shape: 'loose', aimed: 0.3, elbow: - 6 }, trunk: { bow: - 9, aside: 0, turn: 0 }, up: 6, quick: 0.66, opens: 1 },
	/** held out on the open palm */
	lift: { hand: { at: [ 0, - 0.3, 0.62 ], fingers: [ - 0.05, 0.22, 1 ], palm: [ - 0.12, 1, - 0.2 ], shape: 'loose', aimed: 0.6, elbow: 8 }, other: null, trunk: { bow: - 1, aside: 0, turn: 6 }, quick: 0.8 },
	/** two fingers upright before the breast, the elbow out */
	seal: { hand: { at: [ - 0.36, - 0.18, 0.55 ], fingers: [ - 0.12, 1, 0.1 ], palm: [ - 0.75, 0, - 0.66 ], shape: 'sword', aimed: 0.6, elbow: 26 }, other: null, trunk: { bow: 0, aside: 0, turn: 5 }, quick: 0.48 },
	/** two fingers drawn across, from the far side to the own */
	sweep: { hand: { at: [ 0.88, 0.04, 0.42 ], fingers: [ 0.86, 0.02, 0.5 ], palm: [ - 0.1, - 1, 0.05 ], shape: 'sword', aimed: 1, elbow: 10 }, from: { at: [ - 0.62, 0.04, 0.5 ], fingers: [ - 0.85, 0.15, 0.5 ], palm: [ 0.1, - 1, 0.1 ], shape: 'sword', aimed: 1, elbow: 22 }, other: null, trunk: { bow: 0, aside: 0, turn: - 20 }, quick: 0.58, opens: 0.3 },
} as const satisfies Readonly<Record<string, Cast>>;
export type CastName = keyof typeof CASTS;

/** what a guard is held up with: a palm toward it, and the other hand's two fingers before the breast */
export const GUARD: { hand: HandPose; other: HandPose; trunk: TrunkPose } = {
	hand: { at: [ - 0.14, - 0.02, 0.74 ], fingers: [ - 0.22, 0.95, 0.2 ], palm: [ - 0.1, - 0.1, 1 ], shape: 'flat', aimed: 0.9 }, other: REST.seal, trunk: { bow: 7, aside: 0, turn: 14 },
};

// ---- legs in the air: [ the leading one, the other ]

export const LEGS = {
	/** hanging straight down and close together, one a little behind */
	hover: [ { ahead: 3, aside: 1, knee: 5, stretch: 56 }, { ahead: - 1, aside: 1.5, knee: 12, stretch: 60 } ],
	/** stretched out behind, as fast as it goes */
	flight: [ { ahead: - 3, aside: 1, knee: 4, stretch: 64 }, { ahead: 0, aside: 1.5, knee: 9, stretch: 62 } ],
	/** going up */
	rise: [ { ahead: 3, aside: 2, knee: 8, stretch: 58 }, { ahead: - 7, aside: 2, knee: 16, stretch: 60 } ],
	/** coming down */
	sink: [ { ahead: 22, aside: 5, knee: 38, stretch: 34 }, { ahead: 5, aside: 5, knee: 32, stretch: 42 } ],
	/** thrown forward, to come to a stop */
	brake: [ { ahead: 30, aside: 6, knee: 34, stretch: 26 }, { ahead: 4, aside: 6, knee: 46, stretch: 40 } ],
	/** struck: folded, everything left behind */
	struck: [ { ahead: 68, aside: 8, knee: 20, stretch: 36 }, { ahead: 48, aside: 10, knee: 34, stretch: 46 } ],
} as const satisfies Readonly<Record<string, readonly [ LegPose, LegPose ]>>;

/** hands that are left behind as the body is struck back */
export const STRUCK: HandPose = { at: [ 0.26, 0.42, 0.76 ], fingers: [ 0.12, - 0.3, 0.95 ], palm: [ - 0.3, - 0.95, - 0.2 ], shape: 'loose' };
/** and thrown wide, to come to rest */
export const CATCH: HandPose = { at: [ 0.74, - 0.42, 0.26 ], fingers: [ 0.7, - 0.35, 0.5 ], palm: [ - 0.1, - 0.85, 0.4 ], shape: 'loose' };

// ---- on something that flies

/** How one stands on it, slowly and as fast as it goes: how far each foot is from the middle and how long the legs are (legs), how far the hips are turned from the way it
 * goes, the trunk bends ahead, to the side and back round to it (degrees). */
export interface Ride { half: number; leg: number; round: number; bow: number; aside: number; turn: number }
export const RIDES: { slow: Ride; fast: Ride } = {
	slow: { half: 0.12, leg: 0.975, round: 12, bow: 0, aside: 0, turn: 7 },
	fast: { half: 0.33, leg: 0.735, round: 58, bow: 21, aside: 5, turn: 36 },
};

// ---- all of it

export type RestName = keyof typeof REST;
export type EaseName = keyof typeof EASES;
/** (`along`: null where his hands are before him, and on no thigh) */
export interface Seat { hands: readonly [ RestName, RestName ]; along: number | null; over: number; hips: number; bow: number; face: number; shoulders: number }

/** A manner: everything that is somebody's own in how he bears himself, in the words above. Whoever is given another one does all the same things, each as
 * that one has it (Women.ts); what is not his own he takes over from this. */
export interface Manner {
	carriage: Carriage;
	/** how he stands, walks and runs, and how far his hands are closed as he runs (0 to 1) */
	strides: Strides;
	closes: number;
	rests: Readonly<Record<RestName, HandPose>>;
	/** (`ease`: the one he has if he is not told another) */
	ease: EaseName;
	eases: Readonly<Record<EaseName, readonly [ RestName, RestName ]>>;
	seats: Readonly<Record<keyof typeof SEATS, Seat>>;
	acts: Readonly<Record<ActName, Act>>;
	draws: Readonly<Record<DrawName, Draw>>;
	casts: Readonly<Record<CastName, Cast>>;
	guard: typeof GUARD;
	legs: Readonly<Record<keyof typeof LEGS, readonly [ LegPose, LegPose ]>>;
	rides: typeof RIDES;
	/** what he does with his whole body, of how it was captured: how wide he stands and how far he steps, how low he goes for it, how far his arms go; the shape of a hand that has none to hold; and how hard he
	 * drives what he lets go (shares) */
	moves: { steps: number; sinks: number; reach: number; hand: ShapeName; drives: number };
}
export const MAN: Manner = {
	carriage: CARRIAGE, strides: MAN_STRIDES, closes: 0.62, rests: REST, ease: 'low', eases: EASES, seats: SEATS, acts: ACTS, draws: DRAWS, casts: CASTS, guard: GUARD, legs: LEGS, rides: RIDES,
	moves: { steps: 1, sinks: 1, reach: 1, hand: 'loose', drives: 1 },
};
