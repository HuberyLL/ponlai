// The sky's directions as the shading asks them: each has a map of the low things, and one of
// everything for the leaves of the crowns. None of them knows the sun: they are drawn again only when
// something moves.
import { DataUtils } from 'three/webgpu';
import { TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from './Gpu.ts';
import { skyDirections, type Vec } from './Directions.ts';
import { Maps, type Casters } from './Maps.ts';
import { halves, sharedOut, type Panorama } from './Sky.ts';

export interface SkylightOptions { directions: number; size: number; near: readonly number[]; nearTall: readonly number[]; wide: readonly number[]; wideTall: readonly number[] }

export class Skylight {

	bindings: Bindings;
	readonly toward: Vec[];
	private readonly near: Maps;
	private readonly wide: Maps;
	private readonly skies: GpuBuffer;
	private picture: GpuTexture;

	/** Without options there is no sky, only the bindings a shader needs all the same. */
	constructor( private readonly kit: Kit, casters: Casters, private readonly options: SkylightOptions | null ) {

		const { directions, size, near, nearTall, wide, wideTall } = options ?? { directions: 1, size: 4, near: [ 1 ], nearTall: [ 1 ], wide: [ 1 ], wideTall: [ 1 ] };
		this.toward = skyDirections( directions );
		// (the probes know what the ground hides of the sky, softly: drawn here too, it would take the lowest light twice)
		this.near = new Maps( kit, casters, { label: 'sky, low things', size, count: directions, reaches: near, tall: nearTall, which: [ 'low' ] } );
		this.wide = new Maps( kit, casters, { label: 'sky, everything', size, count: directions, reaches: wide, tall: wideTall, which: [ 'low', 'high', 'ground' ] } );
		this.skies = kit.uniform( 'skies', new Uint32Array( [ options ? directions : 0, wide.length, 0, 0 ] ) );
		this.picture = kit.texture( 'the sky', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.bindings = { nearMaps: this.near.depth, nears: this.near.numbers, skies: this.skies, wideMaps: this.wide.depth, wides: this.wide.numbers, skyTaps: kit.sampler( 'sky taps', false ), skyPicture: this.picture, skyBlend: kit.sampler( 'the sky, blended', true, 'repeat' ) };

	}

	aim( sky: Panorama, middle: Vec ): void {

		if ( ! this.options ) return;
		const shares = sharedOut( sky, this.toward );
		for ( const maps of [ this.near, this.wide ] ) maps.aim( this.toward, shares, middle );
		const { kit } = this, sizes = halves( sky );
		this.picture.destroy();
		this.picture = kit.device.createTexture( { label: 'the sky', format: 'rgba16float', size: [ sky.width, sky.height ], mipLevelCount: sizes.length, usage: TEXTURE.SAMPLED | TEXTURE.COPY_DST } );
		sizes.forEach( ( one, mipLevel ) => kit.device.queue.writeTexture( { texture: this.picture, mipLevel }, Uint16Array.from( one.data, ( v ) => DataUtils.toHalfFloat( Math.min( v, 65504 ) ) ), { bytesPerRow: one.width * 8 }, [ one.width, one.height ] ) );
		this.bindings = { ...this.bindings, skyPicture: this.picture };

	}

	draw(): void {

		if ( ! this.options ) return;
		for ( const maps of [ this.near, this.wide ] ) maps.draw();

	}

	destroy(): void {

		for ( const one of [ this.near, this.wide, this.skies, this.picture ] ) one.destroy();

	}

}
