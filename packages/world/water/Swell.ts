// The open sea's waves: the render pipeline's ( packages/render/sea ), moved for each picture and laid out as this world reads them.
import { BUFFER, TEXTURE, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type GpuView, type Kit } from '../../render/detail/index.ts';
import { Kernels, TILE_SIZES, TILE_TURNS, Waves, WEATHERS, type SeaWeather } from '../../render/sea/index.ts';
import swell from './swell.wgsl?raw';

/** cells on a tile's side: half of what the pages of the sea have, for a quarter of the work. A tile's shortest wave has five of them still */
const N = 256, LEVELS = Math.log2( N ) + 1, TILES = TILE_SIZES.length, NORTH = Math.PI / 2;
/** A trade wind's sea, turned so that wind and swell come in from the south, as the tides of a cooked world do ( tools/world/tides.mjs ). */
const WEATHER: SeaWeather = { ...WEATHERS.trade, way: NORTH - 0.35, swell: [ 1.1, 6.2, NORTH, 14 ] };

export class Swell {

	/** each tile's side and how it is turned, x and z */
	static readonly tiles = TILE_SIZES.flatMap( ( size, k ) => [ size, - TILE_TURNS[ k ], 0, 0 ] );
	readonly slopes: GpuTexture;
	readonly again: GpuSampler;
	/** the waves of this picture and of the last */
	private readonly shapes: GpuTexture[];
	private readonly foams: GpuBuffer;
	private readonly moment: GpuBuffer;
	private turn = 0;
	private moved = false;

	private constructor( private readonly kit: Kit, readonly kernels: Kernels, readonly waves: Waves ) {

		const map = ( name: string ): GpuTexture => kit.texture( name, 'rgba16float', [ N, N, TILES ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', LEVELS );
		this.shapes = [ map( 'waves' ), map( 'waves before' ) ];
		this.slopes = map( 'slopes' );
		// ( of the sea's face most goes into these looks; with twice as many along a flat look its ripples are no finer )
		this.again = kit.sampler( 'again', true, 'repeat', 'repeat', 4 );
		this.foams = kit.buffer( 'waves foam', N * N * TILES * 4 );
		this.moment = kit.buffer( 'moment', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	static async draw( kit: Kit, seed = 11 ): Promise<Swell> {

		const kernels = new Kernels( kit );
		return new Swell( kit, kernels, await Waves.draw( kernels, { weather: WEATHER, seed, depth: 60, side: N } ) );

	}

	get now(): GpuTexture { return this.shapes[ this.turn ]; }
	/** where nothing has moved since the last picture, the same */
	get before(): GpuTexture { return this.shapes[ this.moved ? 1 - this.turn : this.turn ]; }

	/** They stand as they were. */
	rest(): void { this.moved = false; }

	/** The waves of a second, `step` after the last picture's. */
	move( time: number, step: number ): void {

		const { kit, waves, kernels } = this;
		this.turn = 1 - this.turn;
		this.moved = true;
		const work = kernels.work( 'move the waves' );
		// ( the smaller copies are made of what is laid out here )
		waves.move( work, time, { smaller: false } );
		work.go();
		kit.device.queue.writeBuffer( this.moment, 0, Float32Array.of( step, N, 0, 0 ) );
		kit.computing( 'waves', ( pass ) => this.gather( pass ) );

	}

	private gather( pass: ComputePass ): void {

		const { kit, waves, moment, foams, now, slopes } = this, level = ( texture: GpuTexture, k: number ): { texture: GpuTexture; view: GpuView } => ( { texture, view: texture.createView( { dimension: '2d-array', baseMipLevel: k, mipLevelCount: 1 } ) } );
		kit.compute( 'waves gather', swell, 'gather' ).run( pass, { moment, shapes: level( waves.shape, 0 ), leans: level( waves.slope, 0 ), foams, shape: level( now, 0 ), slope: level( slopes, 0 ) }, N / 8, N / 8, TILES );
		for ( let k = 1; k < LEVELS; k ++ ) for ( const t of [ now, slopes ] ) kit.compute( 'waves halve', swell, 'halve' ).run( pass, { large: level( t, k - 1 ), small: level( t, k ) }, Math.ceil( ( N >> k ) / 8 ), Math.ceil( ( N >> k ) / 8 ), TILES );

	}

}
