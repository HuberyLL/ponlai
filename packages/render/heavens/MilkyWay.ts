// The Milky Way as a map of its light (galaxy.wgsl), made once.
import { TEXTURE, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { shader } from './shaders.ts';
import type { Glimmer } from './Stars.ts';

const WIDE = 4096, ROWS = 128, LESS = 8;
const LOOK = { seed: 3, dust: 2, clumps: 3, bulge: 18, steps: 192 };
/** What brings the brightest stretch of that sky to 1. */
export const EVEN = 0.1692;

export async function milkyWay( kit: Kit ): Promise<{ chart: GpuTexture; glimmer: Glimmer }> {

	const high = WIDE / 4, chart = kit.texture( 'milky way', 'rgba16float', [ WIDE, high ], TEXTURE.SAMPLED | TEXTURE.STORAGE ), numbers = new Float32Array( 8 );
	for ( let y = 0; y < high; y += ROWS ) {

		new Uint32Array( numbers.buffer ).set( [ WIDE, high, y, LOOK.seed ] );
		numbers.set( [ LOOK.dust, LOOK.clumps, LOOK.bulge ], 4 );
		new Uint32Array( numbers.buffer ).set( [ LOOK.steps ], 7 );
		const W = kit.uniform( 'milky way', numbers );
		kit.computing( 'milky way', ( pass ) => kit.compute( 'milky way', shader( 'galaxy.wgsl' ), 'look' ).run( pass, { W, map: chart }, WIDE / 8, ROWS / 8 ) );
		await kit.device.queue.onSubmittedWorkDone();
		W.destroy();

	}
	const [ w, h ] = [ WIDE / LESS, high / LESS ], less = kit.buffer( 'milky way, small', w * h * 16 ), Q = kit.uniform( 'milky way, small', Uint32Array.of( LESS, 0, 0, 0 ) );
	kit.computing( 'milky way, small', ( pass ) => kit.compute( 'milky way, small', shader( 'beyond.wgsl' ), 'shrink' ).run( pass, { Q, whole: chart, less }, w / 8, h / 8 ) );
	const small = new Float32Array( await kit.read( less ) );
	[ less, Q ].forEach( ( b ) => b.destroy() );
	return { chart, glimmer: { wide: w, high: h, reach: 45, light: Float32Array.from( { length: w * h }, ( _, k ) => ( small[ 4 * k ] + small[ 4 * k + 1 ] + small[ 4 * k + 2 ] ) * EVEN / 3 ) } };

}
