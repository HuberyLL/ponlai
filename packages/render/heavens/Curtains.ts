// The coloured light high in the night air (curtain.wgsl): curtains, and the wide mass that they gather into.
import type { View } from '../clouds/Lists.ts';
import { TEXTURE, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { shader } from './shaders.ts';

type V2 = readonly [ number, number ];
type V4 = readonly [ number, number, number, number ];
/** Kilometres; ways and places are the world's, x east and y north. What is left out is as in PLAIN. */
export interface CurtainLook {
	strength: number;
	/** s: how far its slow life has gone */
	time: number;
	seed: number;
	/** how many curtains, how far apart, how thick a sheet is */
	many: number;
	apart: number;
	thin: number;
	/** the side of the piece of sky that they are drawn in */
	across: number;
	/** how far the sheets are bent over 420, 130, 40 and 11 km */
	fold: V4;
	/** which way they run, degrees, and how far off the nearest is */
	heading: number;
	first: number;
	/** how far a line of light leans for each km of height */
	lean: V2;
	/** how high the light reaches; how far its threads stand out; how much lies loose about the sheets; how much of their length is dark */
	tall: number;
	threads: number;
	haze: number;
	gaps: number;
	/** a gathering of light: its place, how wide it is, how strong */
	mass: V4;
	/** a faint light between and about the sheets: how strong, how wide it reaches; how far the colour changes from place to place; how much light a gathering has of its own */
	loose: V4;
}
const PLAIN: CurtainLook = { strength: 1, time: 0, seed: 1, many: 3, apart: 150, thin: 5, across: 1600, fold: [ 150, 60, 14, 3 ], heading: 24, first: 170, lean: [ 0.05, - 0.18 ], tall: 45, threads: 0.4, haze: 0.15, gaps: 0.1, mass: [ 0, 0, 100, 0 ], loose: [ 0.02, 260, 1.3, 0 ] };
const STEPS = 320;

export class Curtains {

	private readonly map: GpuTexture;
	private readonly smooth: GpuSampler;
	private look = PLAIN;

	/** `size`: texels across the map of where the light comes down. */
	constructor( private readonly kit: Kit, private readonly size = 4096 ) {

		this.map = kit.texture( 'curtains', 'rgba16float', [ size, size ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.smooth = kit.sampler( 'curtains', true );

	}

	/** Draws the map of where the light comes down. */
	set( look: Partial<CurtainLook> ): void {

		this.look = { ...PLAIN, ...look };
		const { kit, map, size } = this, G_ = this.numbers( [ 1, 1 ], 1 );
		kit.computing( 'curtains, foot', ( pass ) => kit.compute( 'curtains, foot', shader( 'curtain.wgsl' ), 'foot' ).run( pass, { G_, foot_out: map }, Math.ceil( size / 8 ), Math.ceil( size / 8 ) ) );
		G_.destroy();

	}

	/** Its light in a picture, or in the upper half of the whole round of the sky. The caller lets the buffer go. */
	picture( view: View | { round: true; size: V2 }, spp = 4 ): GpuBuffer {

		const { kit, map } = this, [ w, h ] = view.size, out = kit.buffer( 'curtains, picture', w * h * 16 ), G_ = this.numbers( view.size, spp, 'round' in view ? undefined : view );
		kit.computing( 'curtains, march', ( pass ) => kit.compute( 'curtains, march', shader( 'curtain.wgsl' ), 'march' ).run( pass, { G_, foot_map: map, smooth_: this.smooth, out_: out }, Math.ceil( w / 8 ), Math.ceil( h / 8 ) ) );
		G_.destroy();
		return out;

	}

	private numbers( [ w, h ]: V2, spp: number, view?: View ): GpuBuffer {

		const q = this.look, f = new Float32Array( 44 ), o = [ 0, 0, 0 ];
		f.set( [ ...view?.right ?? o, 0, ...view?.up ?? o, 0, ...view?.ahead ?? o, 0 ] );
		new Uint32Array( f.buffer ).set( [ w, view ? h : h * 2, spp, STEPS ], 12 );
		f.set( [ view ? 0 : 1, q.strength, q.time, q.seed, q.across, q.many, q.apart, q.thin, ...q.fold, q.threads, q.tall, q.haze, q.gaps, ...q.lean, q.heading, q.first, ...q.mass, ...q.loose ], 16 );
		return this.kit.uniform( 'curtains', f );

	}

	destroy(): void {

		this.map.destroy();

	}

}
