// The sky's directions as the shading asks them: each has a map of the low things, and one of
// everything for the leaves of the crowns. None of them knows the sun: they are drawn again only when
// something moves.
import { DataUtils } from 'three/webgpu';
import { TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from './Gpu.ts';
import { skyDirections, type Vec } from './Directions.ts';
import { EVERYTHING, Maps, type Casters, type Level } from './Maps.ts';
import { halves, sharedOut, type Panorama } from './Sky.ts';

/** `near`: the levels of the low things' maps, `wide`: of those of everything; `over`: what stands farther than this toward a direction from the places they serve counts as standing there, metres */
export interface SkylightOptions { directions: number; size: number; near: readonly Level[]; wide: readonly Level[]; over: number; /** so far may a map lag behind the camera (Maps.ts) */ slack: number }

export class Skylight {

	bindings: Bindings;
	readonly toward: Vec[];
	/** the sky its picture is of */
	private shown: Float32Array | null = null;
	/** how many levels the maps of the low things have */
	readonly nearLevels: number;
	private readonly near: Maps;
	private readonly wide: Maps;
	private readonly skies: GpuBuffer;
	private picture: GpuTexture;

	constructor( private readonly kit: Kit, casters: Casters, { directions, size, near, wide, over, slack }: SkylightOptions ) {

		this.nearLevels = near.length;
		this.toward = skyDirections( directions );
		// (the probes know what the ground hides of the sky, softly: drawn here too, it would take the lowest light twice)
		this.near = new Maps( kit, casters, { label: 'sky, low things', size, count: directions, levels: near, over, slack, which: [ 'low', 'firm' ] } );
		this.wide = new Maps( kit, casters, { label: 'sky, everything', size, count: directions, levels: wide, over, slack, which: EVERYTHING } );
		this.skies = kit.uniform( 'skies', new Uint32Array( [ directions, wide.length, 0, 0 ] ) );
		this.picture = kit.texture( 'the sky', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.bindings = { nearMaps: this.near.depth, nears: this.near.numbers, skies: this.skies, wideMaps: this.wide.depth, wides: this.wide.numbers, skyTaps: kit.sampler( 'sky taps', false ), skyPicture: this.picture, skyBlend: kit.sampler( 'the sky, blended', true, 'repeat' ) };

	}

	/** `most`: so many maps of either kind go after the camera at a time (Maps.ts). */
	aim( sky: Panorama, middle: Vec, most: number ): void {

		const shares = sharedOut( sky, this.toward );
		for ( const maps of [ this.near, this.wide ] ) maps.aim( this.toward, shares, middle, most );
		if ( sky.data === this.shown ) return;
		this.shown = sky.data;
		const { kit } = this, sizes = halves( sky );
		this.picture.destroy();
		this.picture = kit.device.createTexture( { label: 'the sky', format: 'rgba16float', size: [ sky.width, sky.height ], mipLevelCount: sizes.length, usage: TEXTURE.SAMPLED | TEXTURE.COPY_DST } );
		sizes.forEach( ( one, mipLevel ) => kit.device.queue.writeTexture( { texture: this.picture, mipLevel }, Uint16Array.from( one.data, ( v ) => DataUtils.toHalfFloat( Math.min( v, 65504 ) ) ), { bytesPerRow: one.width * 8 }, [ one.width, one.height ] ) );
		this.bindings = { ...this.bindings, skyPicture: this.picture };

	}

	/** How far round a place its maps tell of everything (Maps.ts). */
	holding( middle: Vec ): number { return this.wide.holding( middle ); }

	/** Something else stands there. */
	forget(): void { for ( const maps of [ this.near, this.wide ] ) maps.forget(); }

	draw(): void {

		for ( const maps of [ this.near, this.wide ] ) maps.draw();

	}

	destroy(): void {

		for ( const one of [ this.near, this.wide, this.skies, this.picture ] ) one.destroy();

	}

}
