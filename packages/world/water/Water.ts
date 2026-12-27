// The water of a world: the sea with its waves, the swell that comes in along the coast, and the rivers.
//
// The waves are the render pipeline's ( Swell.ts ). The sea's face is a net in rings round the eye, the rivers are bands along their
// beds. Both write down what they are like where they are seen, before the depth of what lies under them, and how far they have
// moved since the last picture; water.wgsl lights them from that once everything else has its light.
import { BUFFER, TEXTURE, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit, type QuerySet, type RenderStep } from '../../render/detail/index.ts';
import { MAP } from '../land/format.ts';
import frame from '../picture/frame.wgsl?raw';
import { lacework } from './Lace.ts';
import { Rivers } from './Rivers.ts';
import rivering from './rivers.wgsl?raw';
import sea from './sea.wgsl?raw';
import surface from './surface.wgsl?raw';
import { Swell } from './Swell.ts';

/** at the coast: seconds from one to the next, and how high they come in */
const PERIOD = 8.5, HIGH = 0.85;
/** quads along a ring's side ( a multiple of 4 ), and while none is seen, to find when some is; how many rings ( surface.wgsl ) */
const NET = 192, ASKING = 48, RINGS = 13;

/** What tides.mjs works out. */
export type Tides = Float32Array;

export class Water {

	/** what sea.wgsl reads, for whoever asks how the water lies */
	readonly lies: Record<string, GpuBuffer | GpuTexture | GpuSampler>;
	private readonly kit: Kit;
	private readonly swell: Swell;
	private readonly nears: GpuBuffer;
	private readonly nets: Map<number, GpuBuffer>;
	private readonly lace: GpuTexture;
	/** the rivers for any place ( rivers.wgsl ) */
	readonly rivers: Rivers;
	private readonly sea: boolean;

	constructor( kit: Kit, swell: Swell, tides: Tides | null, heights: GpuTexture, highs: GpuTexture, rivers: Float32Array, level: number, side: number ) {

		this.kit = kit;
		this.swell = swell;
		this.sea = !! tides;
		this.nears = kit.buffer( 'nears', 48, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.nets = new Map( [ NET, ASKING ].map( ( n ) => [ n, kit.filled( `net ${ n }`, Uint32Array.from( { length: n * n * 6 }, ( _, k ) => { const quad = Math.floor( k / 6 ), [ x, y ] = [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 0 ], [ 1, 1 ], [ 0, 1 ] ][ k % 6 ]; return ( Math.floor( quad / n ) + y ) * ( n + 1 ) + quad % n + x; } ), BUFFER.INDEX ) ] ) );
		this.lace = lacework( kit );
		const coast = kit.texture( 'coast', 'rg32float', [ MAP, MAP ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		if ( tides ) kit.device.queue.writeTexture( { texture: coast }, tides, { bytesPerRow: MAP * 8 }, [ MAP, MAP, 1 ] );
		this.lies = {
			tides: kit.uniform( 'tides', Float32Array.of( ...Swell.tiles, PERIOD, HIGH, 0, 0 ) ), slopes: swell.slopes, coast, grounds: heights, highs, nears: this.nears,
			again: swell.again, evenly: kit.sampler( 'smooth', true ),
		};
		this.rivers = new Rivers( kit, rivers, side / 2, level );
		// ( made now: a step made on the way stands in the way )
		for ( const net of [ NET, ASKING ] ) for ( const vertex of [ 'sea', 'river' ] ) this.faces( vertex, net );

	}

	/** The waves of a second, `step` after the last picture's. */
	move( time: number, step: number ): void { this.swell.move( time, step ); }

	/** The waves stand as they were. */
	rest(): void { this.swell.rest(); }

	/** `nears`: where the pictures of the ground near the eye lie, x, z and half as wide as they are. */
	near( nears: readonly number[] ): void { this.kit.device.queue.writeBuffer( this.nears, 0, Float32Array.from( nears ) ); }

	private faces( vertex: string, MESH: number ): RenderStep {

		return this.kit.render( vertex, [ frame, sea, rivering, surface ], { vertex, constants: vertex === 'sea' ? { MESH } : {}, targets: [ { format: 'rgba16float' }, { format: 'rgba16float' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } );

	}

	/** Draws what is seen of it; `depth` holds everything else and gets the water before it. `asked`: is told how many pixels that is; `dry`: there has been none for a while. */
	draw( encoder: Encoder, uniform: GpuBuffer, faces: GpuTexture, moves: GpuTexture, depth: GpuTexture, asked: QuerySet, dry: boolean ): void {

		const net = dry ? ASKING : NET, pass = encoder.beginRenderPass( { label: 'water faces', colorAttachments: [ { view: faces.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' }, { view: moves.createView(), loadOp: 'load', storeOp: 'store' } ], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' }, occlusionQuerySet: asked } );
		pass.beginOcclusionQuery( 0 );
		for ( const vertex of [ 'sea', 'river' ] ) {

			if ( vertex === 'sea' ? ! this.sea : ! this.rivers.count ) continue;
			this.faces( vertex, net ).set( pass, { ...this.lies, waves: this.swell.now, waves_before: this.swell.before, frame: uniform, ...this.rivers.lies, lace: this.lace } );
			if ( vertex === 'sea' ) {

				pass.setIndexBuffer( this.nets.get( net )!, 'uint32' );
				pass.drawIndexed( net * net * 6, RINGS );

			} else pass.draw( 8 * 6, this.rivers.count );

		}
		pass.endOcclusionQuery();
		pass.end();

	}

}
