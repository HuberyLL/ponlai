// The line of a stroke of lightning in a camera's picture (bolt.wgsl), as bright as the stroke at its strongest. The caller lets the
// texture go.
import type { View } from '../clouds/Lists.ts';
import { TEXTURE, type Bindings, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { Stroke } from './Lightning.ts';
import { shader } from './shaders.ts';

/** `cloud`: the nets that dim it (Clouds.ts); `thick`: 1/m for a gram of cloud in a cubic metre; `unit`: how much light counts as 1. */
export function boltIn( kit: Kit, cloud: Bindings, { line, light, long, shows }: Pick<Stroke, 'line' | 'light' | 'long' | 'shows'>, view: View, thick: number, unit: number ): GpuTexture {

	const { eye, right, up, ahead, size } = view, many = line.length / 4, code = shader( 'bolt.wgsl' ), numbers = new Float32Array( 24 ), out = kit.texture( 'bolt', 'rgba16float', size, TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC );
	numbers.set( [ ...right, 0, ...up, 0, ...ahead, 0, ...eye, thick, ...light.map( ( v ) => v * shows / unit ), long ] );
	new Uint32Array( numbers.buffer ).set( [ ...size, many ], 20 );
	const B = kit.uniform( 'bolt', numbers ), places = kit.filled( 'bolt, line', line ), pieces = kit.buffer( 'bolt, pieces', line.byteLength ), bindings = { ...cloud, B, line: places, pieces, out };
	kit.computing( 'bolt, dimmed', ( pass ) => kit.compute( 'bolt, dimmed', code, 'dimmed' ).run( pass, bindings, Math.ceil( many / 32 ) ) );
	kit.computing( 'bolt, drawn', ( pass ) => kit.compute( 'bolt, drawn', code, 'draw' ).run( pass, bindings, Math.ceil( size[ 0 ] / 8 ), Math.ceil( size[ 1 ] / 8 ) ) );
	for ( const one of [ B, places, pieces ] ) one.destroy();
	return out;

}
