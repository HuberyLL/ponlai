// What is no part of the cooked world and is drawn in its frame all the same: people, what an effect throws about, rain. Each says
// for itself what it is, and the world asks it at the right moment of a picture ( World.ts ):
//
//   find     where everything of it is now, before anything of the picture is drawn
//   pick     what of it a picture shows, before the light's maps and the eye's are drawn: hair
//   cast     its solids once more, as the sun sees them ( Casts.ts ), for the shade that they throw
//   lamps    the light that it gives
//   stand    its solids among all else that stands: they tell of themselves what the ground does ( guest.wgsl ), and are lit like it
//   comb     what is only worked out for what is seen, once all of its solids stand: hair
//   marks    what only colours the ground that it lies on, once that has told its own colour: lines
//   bulk     how thick it is and where, roughly, for the light from everywhere that it keeps from what is near it ( Hides.ts )
//   shade    what it takes from the light of what stands behind it, once that is known: smoke before the sun
//   upon     what is seen through, over the picture that is lit, its water and its sky with it
//   late     what is so fine and so fast that no picture tells anything of the next: rain, over what is gathered from many
//
// A guest keeps nothing of the wall clock: what it shows follows from the second of the picture and from what it was told.
import type { Bindings, ComputePass, Encoder, GpuBuffer, GpuTexture, RenderPass } from '../../render/detail/index.ts';
import type { Lamp, Light, SeenFrame } from '../../render/light/index.ts';
import type { Vec, View } from '../maths.ts';
import code from './guest.wgsl?raw';

/** One picture, for a guest. */
export interface Moment {
	/** the second it is, how many have gone by since the last picture, and how many pictures there were before */
	time: number;
	step: number;
	turn: number;
	/** as the eye sees, with the picture's own shift and without it */
	view: View;
	still: View;
	/** what every shader of the world knows ( picture/frame.wgsl ) */
	frame: GpuBuffer;
	/** and what keeps the rain off ( rain/rained.wgsl ) */
	roofs: GpuTexture;
	/** the light round the eye; null as long as there is none yet: then nothing is asked for but `find` and `stand` */
	light: Light | null;
	/** the way to the sun or the great moon */
	toward: Vec;
	/** how the wind goes over the open ground, metres a second */
	wind: Vec;
	/** how much of its full light the great moon gives, 0 to 1: it is night then */
	moonlit: number;
	/** the height of the sea, metres */
	sea: number;
}
/** A picture that is drawn, for what is laid over it: its light in `sum`, four numbers a pixel; in `seen` its depth, that of the solids for `shade`, and with the water before them for `upon`. `maps`: what the guests' own shade has left of the sun's light there ( cast.wgsl `leftBy` ). */
export interface Lit extends Moment { light: Light; seen: SeenFrame; sum: GpuBuffer; maps: { code: string; bindings: Bindings } }

/** What the solids of a picture have told of themselves, and `bodies`: four words a pixel more, for what has more to tell ( render/light/bodies.wgsl ). */
export interface Combed { width: number; height: number; ids: GpuTexture; colours: GpuTexture; facing: GpuTexture; rests: GpuTexture; bodies: GpuBuffer }

/** A rod with round ends, or a ball, when both of them are one place: metres, in the world. */
export interface Rod { a: Vec; b: Vec; thick: number }

/** What draws into a pass that stands open for more than one guest. */
export type Draws = ( pass: RenderPass ) => void;
/** how many maps of them the sun has ( Casts.ts ) */
export const MAPS = 4;
export interface CastMap { toClip: GpuBuffer; matrix: Float32Array<ArrayBuffer>; rows: GpuBuffer; flat: number; k: number }

export interface Guest {
	find?( now: Moment ): void;
	/** After `find`: nothing of it is there in this picture, and it is asked for nothing but `lamps`. */
	readonly idle?: boolean;
	/** Whether all of it is there that the last picture asked for; none: it always is. */
	readonly ready?: boolean;
	/** Before each map that it is cast into, and before the eye's picture, then without a map: what of it is drawn there. `holds`: which of the balls of `round` the map needs. */
	pick?( map?: CastMap, holds?: readonly boolean[] ): void;
	/** `toClip`: from the world into the map, a uniform of one matrix, and `matrix` the same numbers; `rows`: the same as render/effects/castmap.wgsl `Cast` has it; `flat`: how wide one of its texels is, metres; `k`: which of the `MAPS` it is. The pass has a depth of CAST_DEPTH and nothing else. */
	cast?( pass: RenderPass, map: CastMap, holds: readonly boolean[] ): void;
	/** Before `cast`, for what is to be worked out for all of the maps that are drawn. */
	sift?( encoder: Encoder, maps: readonly CastMap[], toward: Readonly<Vec> ): void;
	/** What of it is large is a place that others stand on: its shade has a map of its own, for in the fine one it would leave them no room. */
	readonly carries?: boolean;
	/** Balls that hold what it casts; none: it casts nothing now. */
	round?(): readonly { at: Readonly<Vec>; far: number }[];
	lamps?( now: Moment ): readonly Lamp[];
	stand?( pass: RenderPass, now: Moment ): void;
	comb?( pass: ComputePass, seen: Combed ): void;
	/** The pass has `MARKS`; `ids` tells where the ground itself is seen ( things/Things.ts `drawn` ). */
	marks?( pass: RenderPass, now: Moment, ids: GpuTexture ): void;
	/** Each thing or body of it by itself; `near`: whether one is near enough to count, that stands at a place and reaches so far. `of`: what its own pixels are called ( Around.ts `known` ), for a body whose pixels know by themselves what of it is near them. */
	bulk?( near: ( at: Vec, far: number ) => boolean ): readonly { rods: readonly Rod[]; of?: readonly number[] }[];
	shade?( lit: Lit ): void;
	/** Some of its solids give a light of their own, and say so ( glowing.wgsl ). */
	readonly glows?: boolean;
	upon?( lit: Lit ): void;
	/** `gathered`: the picture as large as it is shown; `lit` as for `upon`, but nothing goes into its `sum` any more. What it hands back draws into that, in one pass with the others'. */
	late?( lit: Lit, gathered: GpuTexture ): Draws | null;
	destroy(): void;
}

/** What a guest's shader begins with, behind picture/frame.wgsl: what it tells of a pixel. */
export const GUEST = code;
/** What it is drawn into, and how it hides what is behind it. */
export const GUESTS: { targets: { format: GpuTexture[ 'format' ] }[]; depth: object } = {
	targets: [ { format: 'rgba8unorm' }, { format: 'rgba16float' }, { format: 'rgba16float' }, { format: 'rgba16uint' }, { format: 'r32uint' } ],
	depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' },
};
/** And for what only colours the ground. */
export const MARKS = { targets: [ { format: 'rgba8unorm', blend: { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } } ], depth: { ...GUESTS.depth, depthWriteEnabled: false } };
/** The depth of the maps that they cast their shade by: 0 nearest the sun. */
export const CAST_DEPTH = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 1, depthBiasSlopeScale: 1.5 } as const;
