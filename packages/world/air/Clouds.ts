// The clouds over a world ( clouds.wgsl ): as the eye sees them, as water mirrors them, and the shadows they throw.
import { TEXTURE, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { Sizes } from '../Sizes.ts';
import frame from '../picture/frame.wgsl?raw';
import air from './air.wgsl?raw';
import light from './around.wgsl?raw';
import clouds from './clouds.wgsl?raw';
import overcast from './overcast.wgsl?raw';
import puffs from './puffs.wgsl?raw';

const BLOCK = 128, MAP = 512, DOME = 256, SHADE = 512;
/** the land's shadows of them are made anew once in so many pictures, a strip in each */
const EVERY = 16;
/** by how much the square they are on moves at once, metres ( overcast.wgsl ) */
const STRIDE = 200;

export class Clouds {

	/** what water mirrors: all ways over the horizon on one square */
	readonly dome: GpuTexture;
	readonly shade: GpuTexture;
	/** the sky's light and the sun's as Air.ts's, with the clouds before the sky */
	readonly around: GpuBuffer;
	private readonly kit: Kit;
	private readonly block: GpuTexture;
	private readonly gathers: GpuTexture;
	private readonly again: GpuSampler;
	/** two for each size a picture is drawn in; and the last picture's */
	private readonly views = new Sizes<GpuTexture[]>( ( two ) => { for ( const t of two ) t.destroy(); } );
	private last: GpuTexture | null = null;
	private fresh = true;
	private square = '';

	constructor( kit: Kit ) {

		const usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		this.kit = kit;
		this.block = kit.texture( 'puffs', 'rgba8unorm', [ BLOCK, BLOCK, BLOCK ], usage, '3d' );
		this.gathers = kit.texture( 'gathers', 'rgba8unorm', [ MAP, MAP ], usage );
		this.dome = kit.texture( 'cloud dome', 'rgba16float', [ DOME, DOME ], usage );
		this.shade = kit.texture( 'cloud shade', 'rgba16float', [ SHADE, SHADE ], usage );
		this.around = kit.buffer( 'around, clouded', 160 );
		this.again = kit.sampler( 'clouds again', true, 'repeat', 'repeat' );
		kit.computing( 'puffs', ( pass ) => {

			kit.compute( 'puffs', puffs ).run( pass, { block: this.block }, BLOCK / 4, BLOCK / 4, BLOCK / 4 );
			kit.compute( 'gathers', puffs, 'gather' ).run( pass, { gathers: this.gathers }, MAP / 8, MAP / 8 );

		} );

	}

	/** Starts over: the hour or the place has jumped. */
	jump(): void {

		this.fresh = true;

	}

	/** Before anything is lit: the shadows, and what light comes from the sky with them before it. */
	cover( pass: ComputePass, given: { frame: GpuBuffer; smoothly: GpuSampler; around: GpuBuffer; through: GpuTexture; sky: GpuTexture; depths: GpuTexture }, eye: readonly number[] ): void {

		// ( where the square has moved on, nothing on it is right any more )
		const square = `${ Math.floor( eye[ 0 ] / STRIDE ) } ${ Math.floor( eye[ 2 ] / STRIDE ) }`, strips = this.fresh || square !== this.square ? 1 : EVERY;
		this.square = square;
		this.run( pass, 'shade', { ...given, last: this.gathers, clouds: this.shade }, SHADE / 8, SHADE / 8 / strips, { STRIPS: strips } );
		const all = this.fresh ? 1 : 4;
		this.run( pass, 'dome', { ...given, last: this.gathers, clouds: this.dome }, DOME / 8 / all, DOME / 8 / all, { ONE_IN: all } );
		this.kit.compute( 'around, clouded', frame + air + light, 'clouded' ).run( pass, { ...given, dome: this.dome, around: this.around }, 1 );
		this.fresh = false;

	}

	/** As they are seen in a picture, half as large as it is. */
	view( pass: ComputePass, given: { frame: GpuBuffer; smoothly: GpuSampler; around: GpuBuffer; through: GpuTexture; depths: GpuTexture } ): GpuTexture {

		const w = Math.ceil( given.depths.width / 2 ), h = Math.ceil( given.depths.height / 2 );
		const two = this.views.take( w, h, () => [ 0, 1 ].map( ( k ) => this.kit.texture( `clouds ${ k }`, 'rgba16float', [ w, h ], TEXTURE.SAMPLED | TEXTURE.STORAGE ) ) ), now = two[ this.last === two[ 0 ] ? 1 : 0 ];
		this.run( pass, 'main', { ...given, last: this.last ?? two[ 1 ], clouds: now }, Math.ceil( w / 8 ), Math.ceil( h / 8 ) );
		return this.last = now;

	}

	private run( pass: ComputePass, entry: string, given: Record<string, GpuBuffer | GpuTexture | GpuSampler>, x: number, y: number, constants: Record<string, number> = {} ): void {

		this.kit.compute( `clouds ${ entry }`, frame + air + overcast + clouds, entry, constants ).run( pass, { ...given, again: this.again, block: this.block, gathers: this.gathers }, x, y );

	}

}
