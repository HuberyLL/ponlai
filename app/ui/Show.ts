// A trial of the interface system: a small made-up world, the sentences said about it, and a player.
import type { Interface } from '../../packages/ui/index.ts';
import type { Saying } from '../../packages/ui/sentences.ts';

export interface Show {
	/** the folder of the picture under it, and how many frames it has, 24 a second */
	back: string;
	frames: number;
	sayings: readonly Saying[];
	/** the place the eye is on, kept free, units */
	eye: number;
	step( t: number, dt: number, ui: Interface ): void;
	/** the pointer went there, or took what is there of the world */
	move?( x: number, y: number ): void;
	act?( x: number, y: number ): void;
	press( key: string, ui: Interface ): void;
	/** what the player does by themself in a film: at a second, an act; between them the pointer goes on smoothly */
	script: readonly ( readonly [ number, ( ui: Interface ) => void ] )[];
	path?: readonly ( readonly [ number, () => readonly [ number, number ] ] )[];
	/** draws what stands in the world over the picture, and which part of it is seen */
	paint?( c: OffscreenCanvasRenderingContext2D, image: ImageBitmap, w: number, h: number ): void;
}
