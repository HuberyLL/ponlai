// The sky's directions as the shading asks them: each has a map of the low things, and one of
// everything for the leaves of the crowns. None of them knows the sun: they are drawn again only when
// something moves.
import { TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { skyDirections, type Vec } from './Directions.ts';
import { EVERYTHING, Maps, type Casters, type Level } from './Maps.ts';
import { sharedOut, type Panorama } from './Sky.ts';
import skyhalves from './skyhalves.wgsl?raw';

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
	/** its picture as it was handed over, and each size of the one that is asked */
	private given: GpuTexture;
	private sizes: { texture: GpuTexture; view: ReturnType<GpuTexture[ 'createView' ]> }[] = [];

	constructor( private readonly kit: Kit, casters: Casters, { directions, size, near, wide, over, slack }: SkylightOptions ) {

		this.nearLevels = near.length;
		this.toward = skyDirections( directions );
		// (the probes know what the ground hides of the sky, softly: drawn here too, it would take the lowest light twice)
		this.near = new Maps( kit, casters, { label: 'sky, low things', size, count: directions, levels: near, over, slack, which: [ 'low', 'firm' ] } );
		this.wide = new Maps( kit, casters, { label: 'sky, everything', size, count: directions, levels: wide, over, slack, which: EVERYTHING } );
		this.skies = kit.uniform( 'skies', new Uint32Array( [ directions, wide.length, 0, 0 ] ) );
		this.picture = kit.texture( 'the sky', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.given = kit.texture( 'the sky, as it is given', 'rgba32float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.bindings = { nearMaps: this.near.depth, nears: this.near.numbers, skies: this.skies, wideMaps: this.wide.depth, wides: this.wide.numbers, skyTaps: kit.sampler( 'sky taps', false ), skyPicture: this.picture, skyBlend: kit.sampler( 'the sky, blended', true, 'repeat' ) };

	}

	/** Hands back how far each of its maps lags behind the camera (Maps.ts). */
	want( sky: Panorama, middle: Vec ): number[] {

		const shares = sharedOut( sky, this.toward );
		this.show( sky );
		return [ this.near, this.wide ].flatMap( ( maps ) => maps.want( this.toward, shares, middle ) );

	}

	/** Those that lag so far or farther are to be drawn. */
	aim( least: number ): void { for ( const maps of [ this.near, this.wide ] ) maps.aim( least ); }

	/** The picture of the sky itself. */
	private show( sky: Panorama ): void {

		if ( sky.data === this.shown ) return;
		this.shown = sky.data;
		const { kit } = this, { width, height } = sky, levels = Math.max( 1, Math.log2( height ) - 1 );
		if ( this.picture.width !== width || this.picture.height !== height ) {

			for ( const one of [ this.picture, this.given ] ) one.destroy();
			this.given = kit.texture( 'the sky, as it is given', 'rgba32float', [ width, height ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
			// (down to a few texels)
			this.picture = kit.texture( 'the sky', 'rgba16float', [ width, height ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', levels );
			this.bindings = { ...this.bindings, skyPicture: this.picture };
			this.sizes = Array.from( { length: levels }, ( _, baseMipLevel ) => ( { texture: this.picture, view: this.picture.createView( { baseMipLevel, mipLevelCount: 1 } ) } ) );

		}
		kit.device.queue.writeTexture( { texture: this.given }, sky.data, { bytesPerRow: width * 16 }, [ width, height ] );
		kit.computing( 'the sky, halved', ( pass ) => this.sizes.forEach( ( halved, i ) => kit.compute( 'the sky, halved', skyhalves, i === 0 ? 'taken' : 'half_' ).run( pass, { finer: i === 0 ? this.given : this.sizes[ i - 1 ], halved }, Math.ceil( ( width >> i ) / 8 ), Math.ceil( ( height >> i ) / 8 ) ) ) );

	}

	/** How far round a place its maps tell of everything (Maps.ts). */
	holding( middle: Vec ): number { return this.wide.holding( middle ); }

	/** Something else stands there. */
	forget(): void { for ( const maps of [ this.near, this.wide ] ) maps.forget(); }

	draw(): void {

		for ( const maps of [ this.near, this.wide ] ) maps.draw();

	}

	destroy(): void {

		for ( const one of [ this.near, this.wide, this.skies, this.picture, this.given ] ) one.destroy();

	}

}
