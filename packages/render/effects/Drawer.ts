// How an element is drawn that is no thread of light: water, ice, stone, wood, metal, wind, venom. What an effect says
// is the same for all of them (Happening.ts `Held`: what, where, how it rises and falls), and so is a shape (shape.wgsl);
// each has a drawer of its own that makes of the two what is seen (elements/). A drawer takes part in a frame where it needs to:
//
//   find    once for each frame, before anything is drawn: works out where all of it is at that second
//   stand   what is solid, into the scene's own pictures beside its things, so that the scene's light lights it
//   cast    the same as the sun sees it, so that it shades the ground, the people and itself
//   lay     over the lit picture, haze and all: what one sees through, what shines, what hangs in the air
//   lamps   the light it gives to what stands round it, if not the one its numbers say (Energy.ts `hot`, `gives`)
//
// All of it is a function of the event's seed and the second. Nothing is kept from one frame to the next: a film may be
// begun anywhere, and frames may be asked for in any order. Nor does it hang on what else there is of the element, or on
// which of them it is told as: when one begins or is over, the others stay as they are. So the lists on the graphics card are
// as long as what there is (Gpu.ts `roomy`), up to so many that a frame could not draw them anyhow; from there on each
// has its share (`shareOf`).
import type { Bindings, GpuBuffer, GpuSampler, GpuTexture, Kit, RenderPass } from '../detail/Gpu.ts';
import type { Vec } from '../light/Directions.ts';
import type { Lamp } from '../light/Lamps.ts';
import type { Light, Seen } from '../light/Light.ts';
import type { Holding } from './Held.ts';
import type { Writes } from './Writes.ts';

/** One energy that an element's drawer draws, and which one it is among all shapes (shape.wgsl `formOf`) and energies (power.wgsl `powers`). */
export interface Own { form: number; one: Holding }

/** What a drawer is lent when it is made. */
export interface Lent {
	kit: Kit;
	/** how the scene writes down what is solid (`stand`) */
	writes: Writes;
	/** all shapes and energies there are just now, by the names shape.wgsl and `powers` have for them: they may be others after each `hold`, so they are asked for with every frame */
	told(): { forms: GpuBuffer; powers: GpuBuffer };
	/** how the scene's wind blows (breeze.wgsl `breezeAt`) */
	breeze: { code: string; bindings: Bindings };
	/** how high the ground is at a place along x and z */
	ground( x: number, z: number ): number;
	/** four smooth noises of their own in a box without end, 64 cells each way, which `lumpsAt` reads (lumps.wgsl) */
	uneven: { readonly uneven: GpuTexture; readonly repeats: GpuSampler };
}

/** One frame before it is drawn: the second its middle is at and how long it is open; how the wind goes on the whole, metres a second; who looks (common.wgsl `Eye`), and from where. */
export interface Moment { time: number; long: number; drift: Vec; sees: GpuBuffer; eye: Vec; light: Light }

/** And once it is lit: its pictures, the light of each of its pixels (four numbers: red, green, blue), and which frame of a picture it is. */
export interface Over extends Moment {
	seen: Seen;
	frame: GpuBuffer;
	turn: number;
	/** the frame as it is just now, haze and all, for what is seen through something: sharp, and at each further level twice as blurred (behind.wgsl) */
	behind(): GpuTexture;
}

export interface Drawer {
	/** all of its energies that are not over yet, told again whenever another begins or one is over, while a frame waits: what it takes long to work out for a shape is kept with that (`Shape.at`), knows nothing of the event's seed, and is there for the next; what it takes for an event, with that (`Holding`) */
	hold( all: readonly Own[] ): void;
	find( now: Moment ): void;
	/** draws into the scene's pictures (writes.wgsl), in a pass that is open; depth is 1 near by, 0 without end (`GREATER`) */
	stand?( pass: RenderPass, sees: GpuBuffer ): void;
	/** draws depth alone, as the sun sees it (castmap.wgsl `castAt`), in a pass that is open */
	cast?( pass: RenderPass, sun: Bindings ): void;
	/** balls that hold all that is cast just now; nothing is cast where there are none */
	round?(): readonly { at: Vec; far: number }[];
	/** for the same second as `find`, and a frame that is open for as long */
	lamps?( time: number, long: number ): Lamp[];
	lay?( over: Over ): void;
	destroy(): void;
}

/** A drawer, made when its element first happens. */
export type Makes = new ( lent: Lent ) => Drawer;

/** What part of all that is asked for there is room for. */
export const shareOf = ( asked: readonly number[], room: number ): number => Math.min( room / Math.max( asked.reduce( ( a, b ) => a + b, 0 ), 1 ), 1 );

/** Depth as the scene's pictures have it, for what is drawn among its things, and for what is laid over them and hides nothing; and as the sun sees it. */
export const GREATER = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } as const;
export const BEHIND_THINGS = { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } as const;
export const SUNWARD = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' } as const;
