import type { ShapeName } from '../motion/index.ts';
import type { MoveName } from './Moves.ts';
import type { ActName, CastName, DrawName } from './Poses.ts';

// What is asked of a body, whoever asks: a player's keys and an NPC's mind say the same few things.

export interface Vec { x: number; y: number; z: number }

/** A spell as the body knows it: how it is drawn together, how it is let go, with which hand, how long and how big. All a game's
 * spells are such sentences; what flies out of the hand is the game's. */
export interface Spell {
	/** what it is called, for whoever hears of it */
	name: string;
	/** null: at once, from wherever the hand is */
	draw: DrawName | null;
	cast: CastName;
	hand: 'left' | 'right' | 'both';
	/** seconds from the word to the blow, at the least: a hand that lies on the back takes a third of one to be before the body */
	time: number;
	/** how much of the body goes with it (0 to 1) */
	size: number;
	/** another shape of the hand than the usual */
	shape?: ShapeName;
	/** seconds the hand stays where it let go */
	stays?: number;
}

export interface Command {
	/** the way to go, from -1 to 1, as one looks: to the right, up, ahead */
	go: Vec;
	/** where one looks: round from +z toward +x, and up (rad) */
	look: { yaw: number; pitch: number };
	/** the place that is aimed at */
	aim: Vec | null;
	/** as fast as one can, the way one looks */
	fast: boolean;
	/** one keeps facing where one looks, whichever way one goes: at a jog then, and not at a run */
	faces: boolean;
	/** a jump aside, the way one goes; asked for once */
	dodge: boolean;
	/** a guard held up */
	guard: boolean;
	/** standing on something that flies */
	ride: boolean;
	/** seated */
	sit: boolean;
	/** what one does on one's feet, for as long as it is asked for, or until it is over */
	act: ActName | null;
	/** asked for once */
	spell: Spell | null;
	/** a spell is held back before the blow, and grows, for as long as this is asked for */
	charge: boolean;
	/** what is done with the whole body, a cut or a great spell; asked for once. One that is asked for while another is under way follows it as soon as that lets it */
	move: Move | null;
	/** a blade in the right hand */
	armed: boolean;
}
export interface Move { name: MoveName; /** the other way round */ mirrored?: boolean; /** how fast, of how fast it was captured */ pace?: number; /** it is held for as long as the guard is asked for */ held?: boolean }
export const newCommand = (): Command => ( { go: { x: 0, y: 0, z: 0 }, look: { yaw: 0, pitch: 0 }, aim: null, fast: false, faces: false, dodge: false, guard: false, ride: false, sit: false, act: null, spell: null, charge: false, move: null, armed: false } );
