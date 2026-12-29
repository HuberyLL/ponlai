// Fires that were worked out ahead as a fluid and are played back round and round (fire/FireFormat.ts has the
// data, and how a flame shines): what an effect cannot tell in numbers, for the air of a flame turns on itself.
//
// Which picture is shown follows from the second and the fire's own chance number alone. A smaller fire runs
// faster, as one over the root of its size (Froude), so one set of pictures serves for a torch and for a pyre.
import { TEXTURE, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { Vec } from '../light/Directions.ts';
import type { Vapour } from '../light/Light.ts';
import { blackbodyTable, parseFire, type FireHeader } from '../fire/FireFormat.ts';
import code from './played.wgsl?raw';

/** A fire that is shown: where its foot is, how many metres one of the played one's is along the ground and upward, how bright a blackbody of 1800 K looks in it, and its chance number. */
export interface Flame { at: Vec; wide: number; high: number; bright: number; seed: number }

/** How high over its foot a played fire starts to burn, in its own metres (it was worked out over a burner that stands so high): it is sunk by that, to burn among its logs. */
const BURNER = 0.22;

/** How hot the hottest of a wood fire's flame is, kelvin. (What the fluid was told is hotter, and white.) */
const HOTTEST = 2300;

/** Which picture of a fire is shown at a second. */
const pictureAt = ( { frames, fps }: FireHeader, wide: number, seed: number, time: number ) => ( ( time * fps / Math.sqrt( wide ) + seed * 37.7 ) % frames + frames ) % frames;

/** How bright a played fire is at a second, over what it is on the whole: what its light on the things round it flickers by. */
export function flickers( header: FireHeader, { wide, seed }: Pick<Flame, 'wide' | 'seed'>, time: number ): number {

	const { frames, intensity } = header, frame = pictureAt( header, wide, seed, time ), i = Math.floor( frame ), of = ( f: number ) => intensity[ f % frames * 3 ];
	return ( of( i ) + ( of( i + 1 ) - of( i ) ) * ( frame - i ) ) * frames / intensity.reduce( ( s, v, k ) => k % 3 === 0 ? s + v : s, 0 );

}

export class Played {

	private readonly header: FireHeader;
	private readonly block: GpuTexture;
	private readonly heat: GpuBuffer;
	private readonly clamps: GpuSampler;
	private readonly numbers: GpuBuffer[] = [];
	private readonly across: [ x: number, z: number ];

	constructor( private readonly kit: Kit, file: ArrayBuffer ) {

		const { header, flame } = parseFire( file ), { frames, flame: { size: [ x, y, z ] } } = header, side = Math.ceil( Math.sqrt( frames * z / x ) ), across = this.across = [ side, Math.ceil( frames / side ) ];
		this.header = header;
		this.heat = kit.filled( 'how a blackbody shines', blackbodyTable( { ...header.look, temperature: HOTTEST } ) );
		this.clamps = kit.sampler( 'in a played fire', true );
		// (its pictures side by side in one block: a row of the block is one row of each of them)
		const wide = across[ 0 ] * x, deep = across[ 1 ] * z, all = new Uint8Array( wide * y * deep * 2 );
		for ( let f = 0; f < frames; f ++ ) for ( let k = 0; k < z; k ++ ) for ( let j = 0; j < y; j ++ ) {

			const from = ( ( f * z + k ) * y + j ) * x * 2;
			all.set( flame.subarray( from, from + x * 2 ), ( ( Math.floor( f / side ) * z + k ) * y + j ) * wide * 2 + f % side * x * 2 );

		}
		this.block = kit.texture( 'a played fire', 'rg8unorm', [ wide, y, deep ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '3d' );
		kit.device.queue.writeTexture( { texture: this.block }, all, { bytesPerRow: wide * 2, rowsPerImage: y }, [ wide, y, deep ] );

	}

	/** Fire number `n` as it is at a second. */
	at( n: number, { at, wide, high, bright, seed }: Flame, time: number ): Vapour {

		const { kit, header, header: { frames, look, flame: { cell, size, origin } }, across } = this, numbers = this.numbers[ n ] ??= kit.uniform( 'a played fire', new Float32Array( 20 ) );
		const frame = pictureAt( header, wide, seed, time );
		kit.device.queue.writeBuffer( numbers, 0, Float32Array.from( [ ...at, wide, origin[ 0 ], origin[ 1 ] - BURNER, origin[ 2 ], high, ...size.map( ( s ) => s * cell ), look.opacity * 3 / wide, ...size, frame, ...across, frames, bright ] ) );
		// (it turns no light aside, so no lamp is asked for any)
		return { code, lamplit: true, bindings: { played: numbers, block: this.block, heat: this.heat, clamps: this.clamps } };

	}

	destroy(): void { for ( const one of [ this.block, this.heat, ...this.numbers ] ) one.destroy(); }

}
