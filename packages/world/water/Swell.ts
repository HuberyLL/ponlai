// The open sea's waves: the render pipeline's ( packages/render/sea ), moved for each picture and laid out as this world reads them.
import { BUFFER, TEXTURE, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type GpuView, type Kit } from '../../render/detail/index.ts';
import { Kernels, TILE_SIZES, TILE_TURNS, Waves, WEATHERS, type SeaWeather } from '../../render/sea/index.ts';
import swell from './swell.wgsl?raw';

/** cells on a tile's side: half of what the pages of the sea have, for a quarter of the work. A tile's shortest wave has five of them still */
const N = 256, LEVELS = Math.log2( N ) + 1, TILES = TILE_SIZES.length, NORTH = Math.PI / 2;
/** m/s, as fast as the longest waves run that there are any of: the swell's, of some six seconds, and a little longer ones; and how many pixels of the finished picture they may have gone on before they have to be worked out anew: about one of those that are drawn */
const RUNS = 12, UNSEEN = 1.5;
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
	private drawn = 0;
	/** seconds since they moved last */
	private owed = 0;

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

	/** The waves of a second, `step` after the last picture's. `finest`: metres, a pixel of the picture on the nearest water in sight: waves shorter than two of them stay as they were, for nobody sees them move; `carried`: whether a shore asks for the water that they carry along; `open`: whether the sea is in sight. */
	move( time: number, step: number, finest = 0, carried = true, open = true ): void {

		const { kit, waves, kernels } = this, since = this.owed + step, shown = waves.cuts.slice( 0, TILES ).filter( ( longest ) => longest > 2 * finest ).length;
		// ( from so far off that none of them goes about a pixel they wait; and rivers have only the shortest of them, so where no sea is in sight and those are too short to be seen nothing moves )
		if ( this.drawn >= 2 && ! carried && ( since * RUNS < UNSEEN * finest || ! open && shown < TILES ) ) { this.owed = since; return this.rest(); }
		this.owed = 0;
		this.turn = 1 - this.turn;
		this.moved = true;
		// ( both of the pictures' maps have to hold them once )
		const tiles = this.drawn < 2 ? TILES : Math.max( shown, 1 );
		this.drawn ++;
		const work = kernels.work( 'move the waves' );
		// ( the smaller copies are made of what is laid out here )
		waves.move( work, time, { smaller: false, carried, tiles } );
		work.go();
		kit.device.queue.writeBuffer( this.moment, 0, Float32Array.of( since, N, 0, 0 ) );
		kit.computing( 'waves', ( pass ) => this.gather( pass, tiles ) );

	}

	private gather( pass: ComputePass, tiles: number ): void {

		const { kit, waves, moment, foams, now, slopes } = this, level = ( texture: GpuTexture, k: number ): { texture: GpuTexture; view: GpuView } => ( { texture, view: texture.createView( { dimension: '2d-array', baseMipLevel: k, mipLevelCount: 1 } ) } );
		kit.compute( 'waves gather', swell, 'gather' ).run( pass, { moment, shapes: level( waves.shape, 0 ), leans: level( waves.slope, 0 ), foams, shape: level( now, 0 ), slope: level( slopes, 0 ) }, N / 8, N / 8, tiles );
		for ( let k = 1; k < LEVELS; k ++ ) for ( const t of [ now, slopes ] ) kit.compute( 'waves halve', swell, 'halve' ).run( pass, { large: level( t, k - 1 ), small: level( t, k ) }, Math.ceil( ( N >> k ) / 8 ), Math.ceil( ( N >> k ) / 8 ), tiles );

	}

}
