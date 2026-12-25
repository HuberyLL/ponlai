// What the surfaces of the sea floor are made of, as numbers: Blender and three both build their
// materials from these.
//
// A colour is a ramp over age, as a plant's is (vegetation/grown/Surface.ts): 0 what has just grown, a
// branch's pale tip or a sheet's rim; 0.25 to 0.5 the living skin; 0.75 old or shaded skin; from 0.88
// dead, with what grows on dead coral over it. Colours are linear reflectances in white light: the
// water does the rest.
import type { Ages } from '../vegetation/grown/Surface.ts';
import type { ReefGlow } from './Glow.ts';

export interface ReefSurface {
	ages: Ages;
	/** the other colours its colonies come in, each a ramp like `ages`: a colony keeps to one, over all its surfaces */
	forms?: readonly Ages[];
	/** its roughness, and how strongly it mirrors: 0.5 a smooth wet skin */
	gloss: number;
	shine: number;
	/** flesh that light goes into and comes out of again beside: how much of it, 0 to 1, and how deep, metres */
	flesh?: { share: number; deep: number };
	/** a sheet so thin that light comes through: how much of it, and its colour against the sheet's own */
	through?: { share: number; colour: readonly [ number, number, number ] };
	/** its finest relief, laid on from its place in space: how far across its grains are and how high, metres; and how much darker its hollows are, 0 to 1 */
	grain?: { over: number; high: number; dark: number };
	/** fine ridges that run the way a sheet grew: how high, metres, and how much darker the grooves between are. Where they run is in the uv: its first number counts them, its second says how many times they have doubled */
	lines?: { high: number; dark: number };
	/** the finest relief of what has a grain, as bone and wood have: how far across a fibre is, how many times as long, how high, metres, and how much darker the furrows and the hair cracks between them are. The uv says where they run: how far along the grain a point lies and how far round, metres */
	fibres?: { over: number; along: number; high: number; dark: number };
	/** how far its colour wanders from place to place: up or down in age, over how many metres */
	mottle?: { age: number; over: number };
	/** its own light by night */
	glow?: ReefGlow;
}
