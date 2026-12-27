// A picture of the clouds that goes on from frame to frame: each frame looks at it once or twice, and what the last ones saw is
// carried along with the wind and with the camera (steady.wgsl).
import { TEXTURE, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { Round, View } from './Lists.ts';
import { shader } from './shaders.ts';

/** The clouds' light with what is left of what stands behind; how far they are, km, how much they hide, and how many frames tell it. */
export interface CloudPicture {
	light: GpuTexture;
	far: GpuTexture;
	/** how much is left of the clear air's own light, by colour; without it the light is less by what the clouds' shade takes from that */
	kept?: GpuTexture;
}

export class Steady {

	private before: { seen: CloudPicture; view: View | Round } | null = null;
	private readonly smooth: GpuSampler;

	/** `most`: how many frames count. */
	constructor( private readonly kit: Kit, private readonly most = 12 ) {

		this.smooth = kit.sampler( 'clouds, steady', true, 'repeat' );

	}

	/** Takes in what a frame saw, which it keeps. `moved`: m that the air went since the last one; `gain`: how much brighter the last one's light is in the units of this one. */
	take( now: CloudPicture, view: View | Round, moved: readonly [ number, number ], gain = 1 ): CloudPicture {

		const { kit, smooth, before } = this, [ wide, high ] = view.size, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, seen = { light: kit.texture( 'clouds, steady', 'rgba16float', view.size, usage ), far: kit.texture( 'clouds, steady distances', 'rgba16float', view.size, usage ) };
		const ways = ( v: View | Round ) => 'round' in v ? [ 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1 ] : [ ...v.right, 0, ...v.up, 0, ...v.ahead, 0 ], last = before ?? { seen: now, view }, D = new Float32Array( 40 );
		D.set( [ ...ways( view ), ...ways( last.view ), ...view.eye, 0, ...last.view.eye, 0, ...moved, 0, gain ] );
		new Uint32Array( D.buffer ).set( view.size, 36 );
		D[ 38 ] = before ? this.most : 0;
		const numbers = kit.uniform( 'clouds, steady', D );
		kit.computing( 'clouds, steady', ( pass ) => kit.compute( 'clouds, steady', shader( 'steady.wgsl' ), 'steady' ).run( pass, { D: numbers, light: now.light, far: now.far, light0: last.seen.light, far0: last.seen.far, smooth_: smooth, light_out: seen.light, far_out: seen.far }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) ) );
		for ( const one of [ numbers, now.light, now.far, before?.seen.light, before?.seen.far ] ) one?.destroy();
		this.before = { seen, view };
		return seen;

	}

	destroy(): void {

		this.before?.seen.light.destroy();
		this.before?.seen.far.destroy();
		this.before = null;

	}

}
