// The water of a world: the sea with its waves, the swell that comes in along the coast, and the rivers.
//
// Waves are sums of many, made anew for each picture on the graphics card ( waves.wgsl ). The sea's face is a net laid from the
// eye, the rivers are bands along their beds. Both write down what they are like where they are seen, before the depth of what
// lies under them; water.wgsl lights them from that once everything else has its light.
import { BUFFER, TEXTURE, type ComputePass, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type GpuView, type Kit, type QuerySet, type RenderStep } from '../../render/detail/index.ts';
import { PIECE } from '../land/rivers.ts';
import { MAP } from '../land/format.ts';
import frame from '../picture/frame.wgsl?raw';
import lace from './lace.wgsl?raw';
import sea from './sea.wgsl?raw';
import surface from './surface.wgsl?raw';
import waves from './waves.wgsl?raw';

const N = 256, LEVELS = 9;
/** the tiles' sides, how each is turned, and the longest waves each has, metres */
const SIZES = [ 397, 97, 23.7, 5.3 ], TURNS = [ 0.2, 0.9, 1.7, 2.6 ], LONGEST = [ 1e6, 42, 10, 2.3, 0.045 ];
/** the wind at 10 m, m/s, and where it blows to; the swell: how high, its period, its way, how narrow; how far crests are pulled together */
const WIND = 7.5, WAY = Math.PI * 1.5 + 0.35, SWELL = [ 0.9, 8.5, Math.PI * 1.5, 14 ], SHARP = 1.05;
/** at the coast: seconds from one to the next, and how high they come in */
const PERIOD = 8.5, HIGH = 0.62;
const NET = { ACROSS: 480, DOWN: 300 };
/** and while none is seen, to find when some is */
const ASKING = { ACROSS: 96, DOWN: 60 };

/** What tides.mjs works out. */
export type Tides = Float32Array;

export class Water {

	/** what sea.wgsl reads, for whoever asks how the water lies */
	readonly lies: Record<string, GpuBuffer | GpuTexture | GpuSampler>;
	private readonly kit: Kit;
	private readonly waves: GpuTexture;
	private readonly slopes: GpuTexture;
	private readonly moment: GpuBuffer;
	private readonly tiles: GpuBuffer[];
	private readonly lines: GpuBuffer[];
	private readonly nears: GpuBuffer;
	private readonly drawn: GpuBuffer;
	private readonly sums: GpuBuffer;
	private readonly foams: GpuBuffer;
	private readonly lace: GpuTexture;
	private readonly bands: GpuBuffer;
	private readonly pieces: number;
	private readonly sea: boolean;

	constructor( kit: Kit, tides: Tides | null, heights: GpuTexture, highs: GpuTexture, rivers: Float32Array, level: number ) {

		this.kit = kit;
		this.sea = !! tides;
		const usage = TEXTURE.SAMPLED | TEXTURE.STORAGE, uniform = BUFFER.UNIFORM | BUFFER.COPY_DST;
		this.waves = kit.texture( 'waves', 'rgba16float', [ N, N, SIZES.length ], usage, '2d', LEVELS );
		this.slopes = kit.texture( 'slopes', 'rgba16float', [ N, N, SIZES.length ], usage, '2d', LEVELS );
		this.moment = kit.buffer( 'moment', 16, uniform );
		this.nears = kit.buffer( 'nears', 32, uniform );
		this.tiles = SIZES.map( ( size, k ) => kit.uniform( `tile ${ k }`, Float32Array.of( size, TURNS[ k ], LONGEST[ k ], LONGEST[ k + 1 ], WIND, WAY, k, 11, ...SWELL ) ) );
		this.lines = [ [ 1, N ], [ N, 1 ] ].map( ( [ apart, down ] ) => kit.uniform( 'line', Uint32Array.of( apart, down, 0, 0 ) ) );
		const all = N * N * SIZES.length;
		this.drawn = kit.buffer( 'waves drawn', all * 8 );
		this.sums = kit.buffer( 'waves sums', all * 8 * 4 );
		this.foams = kit.buffer( 'waves foam', all * 4 );
		this.lace = kit.texture( 'lace', 'rgba8unorm', [ 512, 512 ], usage );
		kit.computing( 'draw the waves', ( pass ) => {

			for ( const tile of this.tiles ) kit.compute( 'waves seed', waves, 'seed' ).run( pass, { tile, drawn: this.drawn }, N / 8, N / 8 );
			kit.compute( 'lace', lace ).run( pass, { lace: this.lace }, 64, 64 );

		} );
		const coast = kit.texture( 'coast', 'rg32float', [ MAP, MAP ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		if ( tides ) kit.device.queue.writeTexture( { texture: coast }, tides, { bytesPerRow: MAP * 8 }, [ MAP, MAP, 1 ] );
		this.lies = {
			tides: kit.uniform( 'tides', Float32Array.of( ...SIZES, ...TURNS, PERIOD, HIGH, 0, 0 ) ), waves: this.waves, slopes: this.slopes, coast, grounds: heights, highs, nears: this.nears,
			again: kit.sampler( 'again', true, 'repeat', 'repeat', 8 ), smooth_: kit.sampler( 'smooth', true ),
		};
		// ( a river that has come down to the sea is the sea )
		const bands: number[] = [];
		for ( let o = 0, along = 0; o < rivers.length; o += PIECE ) {

			const [ ax, ay, az, ah, bx, by, bz, bh ] = rivers.subarray( o, o + PIECE ), long = Math.hypot( bx - ax, bz - az );
			if ( ay <= level + 0.02 && by <= level + 0.02 || long < 1e-3 ) continue;
			// ( Manning: as fast as it is steep and deep )
			const speed = Math.min( 5, 14 * Math.sqrt( Math.max( 0.0004, ( ay - by ) / long ) ) * Math.cbrt( ah * 0.24 ) ** 2 ), way = [ ( bx - ax ) / long, ( bz - az ) / long ];
			bands.push( ax, ay, az, ah, ...way, speed, along, bx, by, bz, bh, ...way, speed, along + long );
			along += long;

		}
		this.pieces = bands.length / 16;
		// where two pieces meet they turn alike, or gaps would show at the outer bank
		for ( let k = 0; k + 1 < this.pieces; k ++ ) {

			const a = k * 16 + 8, b = k * 16 + 16;
			if ( Math.hypot( bands[ a ] - bands[ b ], bands[ a + 2 ] - bands[ b + 2 ] ) > 0.05 ) continue;
			const x = bands[ a + 4 ] + bands[ b + 4 ], z = bands[ a + 5 ] + bands[ b + 5 ], l = Math.hypot( x, z ) || 1, fast = ( bands[ a + 6 ] + bands[ b + 6 ] ) / 2;
			for ( const at of [ a, b ] ) { bands[ at + 4 ] = x / l; bands[ at + 5 ] = z / l; bands[ at + 6 ] = fast; }

		}
		// ( made now: a step made on the way stands in the way )
		for ( const net of [ NET, ASKING ] ) for ( const vertex of [ 'sea', 'river' ] ) this.faces( vertex, net );
		this.bands = kit.filled( 'river bands', Float32Array.from( bands.length ? bands : new Array<number>( 16 ).fill( 0 ) ) );

	}

	private static level( t: GpuTexture, k: number ): { texture: GpuTexture; view: GpuView } {

		return { texture: t, view: t.createView( { dimension: '2d-array', baseMipLevel: k, mipLevelCount: 1 } ) };

	}

	/** The waves of a moment. `nears`: where the pictures of the ground near the eye lie, x, z and half as wide as they are. */
	move( pass: ComputePass, time: number, step: number, nears: readonly number[] ): void {

		const { kit, moment, drawn, sums } = this, { queue } = kit.device, run = ( entry: string, bindings: Parameters<ReturnType<Kit[ 'compute' ]>[ 'run' ]>[ 1 ], x: number, y: number, z = 1 ): void => kit.compute( `waves ${ entry }`, waves, entry ).run( pass, bindings, x, y, z );
		queue.writeBuffer( moment, 0, Float32Array.of( time, step, SHARP, 0 ) );
		queue.writeBuffer( this.nears, 0, Float32Array.from( nears ) );
		for ( const tile of this.tiles ) run( 'go', { tile, moment, drawn, sums }, N / 8, N / 8 );
		for ( const line of this.lines ) run( 'add', { line, sums }, 1024, 4 * SIZES.length * N / 1024 );
		run( 'gather', { moment, sums, foams: this.foams, shape: Water.level( this.waves, 0 ), slope: Water.level( this.slopes, 0 ) }, N / 8, N / 8, SIZES.length );
		for ( let k = 1; k < LEVELS; k ++ ) for ( const t of [ this.waves, this.slopes ] ) run( 'halve', { large: Water.level( t, k - 1 ), small: Water.level( t, k ) }, Math.ceil( ( N >> k ) / 8 ), Math.ceil( ( N >> k ) / 8 ), SIZES.length );

	}

	private faces( vertex: string, constants: typeof NET ): RenderStep {

		return this.kit.render( vertex, frame + sea + surface, { vertex, constants, targets: [ { format: 'rgba16float' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } );

	}

	/** Draws what is seen of it; `depth` holds everything else and gets the water before it. `asked`: is told how many pixels that is; `dry`: there has been none for a while. */
	draw( encoder: Encoder, uniform: GpuBuffer, faces: GpuTexture, depth: GpuTexture, asked: QuerySet, dry: boolean ): void {

		const net = dry ? ASKING : NET, pass = encoder.beginRenderPass( { label: 'water faces', colorAttachments: [ { view: faces.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' }, occlusionQuerySet: asked } );
		pass.beginOcclusionQuery( 0 );
		for ( const vertex of [ 'sea', 'river' ] ) {

			if ( vertex === 'sea' ? ! this.sea : ! this.pieces ) continue;
			this.faces( vertex, net ).set( pass, { ...this.lies, frame: uniform, bands: this.bands, lace: this.lace } );
			if ( vertex === 'sea' ) pass.draw( net.ACROSS * net.DOWN * 6 ); else pass.draw( 8 * 6, this.pieces );

		}
		pass.endOcclusionQuery();
		pass.end();

	}

}
