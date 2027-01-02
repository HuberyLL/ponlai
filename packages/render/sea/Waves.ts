// The open sea: the waves of a weather, drawn once from the seed, and their sums at a moment as textures that any kernel or
// picture reads (read.wgsl). The same seed and the same moment give the same sea, whatever came before.
import { TEXTURE, type GpuBuffer, type GpuSampler, type GpuTexture } from '../detail/Gpu.ts';
import { level, pyramid, type Block, type Kernels, type Work } from './Kernels.ts';
import { TILE_CUTS, TILE_SIZES, TILE_TURNS, type SeaWeather } from './weathers.ts';

const TILES = TILE_SIZES.length, FIELDS = 5, TAU = 2 * Math.PI;
/** How much of each tile a reader takes; below nothing: the picture reads that tile's slopes itself. */
export type Shares = readonly number[];
export const ALL: Shares = [ 1, 1, 1, 1, 1 ];

export interface WavesOptions {
	weather: SeaWeather;
	seed: number;
	/** the water's depth, which the long waves feel */
	depth?: number;
	/** how far a crest is pulled together: 1 is the motion of real particles */
	sharp?: number;
	/** beside a shore of this depth, the shortest wave that the shore moves itself (the first two tiles); the shorter ones ride on it */
	cut?: number;
	/** of a model so many times smaller than what it shows: all else is told in true metres and seconds; its waves are so much shorter, as steep, and √model times sooner past */
	model?: number;
	/** cells on a tile's side, a power of two: 512. With fewer the same waves cost less, and the shortest of each tile are blunter */
	side?: number;
}

export class Waves {

	/** ( Dx, Dy, η, ∂Dx/∂y ) and ( ∂η/∂x, ∂η/∂y, ∂Dx/∂x, ∂Dy/∂y ), a layer for each tile, with their smaller copies (maps.wgsl) */
	readonly shape: GpuTexture;
	readonly slope: GpuTexture;
	private readonly blended: Partial<Record<'bend' | 'lean', { map: GpuTexture, time: number }>> = {};
	/** for `bent` and `tilts`: the tiles go on over and over */
	readonly again: GpuSampler;
	/** what each smaller copy of a tile leaves out of the slopes' variance */
	readonly lost: GpuBuffer;
	/** the variance of each tile's height and slopes */
	readonly height = new Float64Array( TILES );
	readonly steepness = new Float64Array( TILES );
	readonly cuts: readonly number[];
	time = 0;
	private readonly side: number;
	private readonly levels: number;

	private readonly amplitude: GpuBuffer;
	/** the same as `shape` holds, but not pulled together, one field after the other: what a shore's edge is fed with (rim.wgsl) */
	readonly sums: GpuBuffer;
	private readonly tiles: Block[];

	private constructor( private readonly kernels: Kernels, readonly options: WavesOptions ) {

		const { weather, seed, depth = 15, cut, side: N = 512 } = options, { kit } = kernels, LEVELS = this.levels = Math.log2( N ) + 1;
		this.side = N;
		this.cuts = [ ...TILE_CUTS.slice( 0, 2 ), cut ?? TILE_CUTS[ 2 ], ...TILE_CUTS.slice( 3 ) ];
		this.amplitude = kit.buffer( 'sea amplitudes', TILES * N * N * 8 );
		this.sums = kit.buffer( 'sea sums', FIELDS * TILES * N * N * 8 );
		this.lost = kit.buffer( 'sea lost slopes', TILES * 16 * 4 );
		const maps = ( label: string ) => pyramid( kit, label, 'rgba32float', [ N, N, TILES ], TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, LEVELS );
		this.shape = maps( 'sea shape' );
		this.slope = maps( 'sea slope' );
		this.again = kernels.kit.sampler( 'over and over', true, 'repeat', 'repeat' );
		this.tiles = TILE_SIZES.map( ( size, index ) => ( {
			size, turn: TILE_TURNS[ index ], longest: this.cuts[ index ], shortest: this.cuts[ index + 1 ], n: N, index, seed, depth: index < ( cut === undefined ? 1 : 2 ) ? depth : 0,
			wind: weather.wind, age: weather.age, way: weather.way, ripple: weather.ripple, swell: weather.swell, gain: [ weather.gain, weather.narrow, 0, 0 ],
		} ) );

	}

	static async draw( kernels: Kernels, options: WavesOptions ): Promise<Waves> {

		const waves = new Waves( kernels, options ), { side: N } = waves, work = kernels.work( 'draw the waves' ), seed = kernels.kernel( 'waves.wgsl', 'seed' );
		for ( const P of waves.tiles ) work.run( seed, { P, drawn: waves.amplitude }, N / 8, N / 8 );
		work.go();
		waves.measure( new Float32Array( await kernels.kit.read( waves.amplitude ) ) );
		return waves;

	}

	/** What the smaller copies leave out: a copy is a mean of its cells, then a cubic spline between them, and each wave comes through both by a known share. */
	private measure( amplitude: Float32Array ): void {

		const { side: N, levels: LEVELS } = this, signed = Array.from( { length: N }, ( _, i ) => i < N / 2 ? i : i - N ), sinc = ( x: number ) => x === 0 ? 1 : Math.sin( Math.PI * x ) / ( Math.PI * x );
		const kept = Array.from( { length: LEVELS }, ( _, level ) => signed.map( ( m ) => {

			const e = TAU * m / N;
			let share = 1;
			for ( let j = 0; j < level; j ++ ) share *= Math.cos( e * 2 ** j / 2 );
			return level === 0 ? 1 : share * sinc( e * 2 ** level / TAU ) ** 4 * 3 / ( 2 + Math.cos( e ) );

		} ) );
		const lost = new Float32Array( TILES * 16 ), { model = 1 } = this.options;
		TILE_SIZES.forEach( ( size, t ) => {

			const gone = new Float64Array( LEVELS );
			for ( let j = 0, at = 2 * t * N * N; j < N; j ++ ) for ( let i = 0; i < N; i ++, at += 2 ) {

				const power = ( amplitude[ at ] ** 2 + amplitude[ at + 1 ] ** 2 ) / 2;
				if ( power === 0 ) continue;
				const steep = ( signed[ i ] ** 2 + signed[ j ] ** 2 ) * ( TAU / size ) ** 2 * power;
				this.height[ t ] += power / model ** 2;
				this.steepness[ t ] += steep;
				for ( let level = 0; level < LEVELS; level ++ ) gone[ level ] += steep * ( 1 - Math.min( Math.abs( kept[ level ][ i ] * kept[ level ][ j ] ), 1 ) ** 2 );

			}
			for ( let level = 0; level < 16; level ++ ) lost[ t * 16 + level ] = level < LEVELS ? gone[ level ] : this.steepness[ t ];

		} );
		this.kernels.kit.device.queue.writeBuffer( this.lost, 0, lost );

	}

	/** The whole sea at a moment. */
	at( time: number ): this {

		const work = this.kernels.work( 'move the waves' );
		this.move( work, time );
		work.go();
		return this;

	}

	/** The same as a part of other work. `maps`: the textures too, not only the sums; `smaller`: and their smaller copies; `carried`: the water that the waves carry along, which only a shore asks for; `tiles`: of the first so many tiles alone, the others stay as they were. */
	move( work: Work, time: number, { maps: all = true, smaller = true, carried = true, tiles = TILES }: { maps?: boolean; smaller?: boolean; carried?: boolean; tiles?: number } = {} ): void {

		const { side: N, levels: LEVELS, kernels, sums, amplitude: drawn, shape, slope, options: { sharp = 1, model = 1 } } = this, move = kernels.kernel( 'waves.wgsl', 'move_on' ), add = kernels.kernel( 'fft.wgsl', 'main', { N, STAGES: LEVELS - 1 } ), halve = kernels.kernel( 'maps.wgsl', 'halve' );
		const fields = carried ? FIELDS : FIELDS - 1, runs = tiles === TILES ? [ { from_: 0, lines: fields * TILES * N } ] : Array.from( { length: fields }, ( _, k ) => ( { from_: k * TILES * N, lines: tiles * N } ) );
		for ( const P of this.tiles.slice( 0, tiles ) ) work.run( move, { P, M: { time: time * Math.sqrt( model ), sharp, fields, small: 1 / model }, amplitude: drawn, sums }, N / 8, N / 8 );
		for ( const [ apart, down ] of [ [ 1, N ], [ N, 1 ] ] ) for ( const { from_, lines } of runs ) work.run( add, { L: { apart, down, lines, from_ }, sums }, Math.min( lines, 1024 ), Math.ceil( lines / 1024 ) );
		this.time = time;
		if ( ! all ) return;
		work.run( kernels.kernel( 'maps.wgsl', 'gather' ), { S: { n: N, a: 0, b: 0, c: 0 }, sums, shape: level( shape, 0 ), slope: level( slope, 0 ) }, N / 8, N / 8, tiles );
		if ( smaller ) for ( let l = 1; l < LEVELS; l ++ ) for ( const maps of [ shape, slope ] ) work.run( halve, { large: level( maps, l - 1 ), small: level( maps, l ) }, Math.max( N >> l, 8 ) / 8, Math.max( N >> l, 8 ) / 8, tiles );

	}

	/** How the waves of the moment fold the water (maps.wgsl): a texture as `shape` is, that can be read blended (blended.wgsl, with `again`). */
	bent( work: Work ): GpuTexture {

		return this.told( work, 'bend' );

	}

	/** Their slopes and that, in the same way, one behind the other. */
	tilts( work: Work ): GpuTexture {

		return this.told( work, 'lean', 2 );

	}

	private told( work: Work, what: 'bend' | 'lean', layers = 1 ): GpuTexture {

		const { side: N, levels: LEVELS, kernels, shape, slope, time } = this, kept = this.blended[ what ] ??= { map: pyramid( kernels.kit, `sea ${ what }`, 'rgba16float', [ N, N, layers * TILES ], TEXTURE.SAMPLED | TEXTURE.STORAGE, LEVELS ), time: NaN };
		if ( kept.time !== time ) for ( let l = 0; l < LEVELS; l ++ ) work.run( kernels.kernel( 'maps.wgsl', what ), { shapes: level( shape, l ), slopes: level( slope, l ), bent: level( kept.map, l ) }, Math.max( N >> l, 8 ) / 8, Math.max( N >> l, 8 ) / 8, TILES );
		kept.time = time;
		return kept.map;

	}

	/** The numbers by which read.wgsl finds a place in the tiles. */
	sea( shares: Shares = ALL ): Block {

		const { weather: { wind, way, gust, patch }, model = 1 } = this.options, far = 0.8 * wind * this.time / Math.sqrt( model ), drift = [ far * Math.cos( way ), far * Math.sin( way ) ];
		return { tile: TILE_SIZES.map( ( size, t ) => [ size / model, TILE_TURNS[ t ], shares[ t ], t < 2 ? drift[ t ] : this.cuts[ t ] / model ] ), n: this.side, levels: this.levels, gust, gusts: patch / model };

	}

	destroy(): void {

		for ( const thing of [ this.shape, this.slope, ...Object.values( this.blended ).map( ( kept ) => kept.map ), this.lost, this.amplitude, this.sums ] ) thing.destroy();

	}

}
