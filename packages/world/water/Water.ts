// The water of a world: the sea with its waves, the swell that comes in along the coast, and the rivers.
//
// The waves are the render pipeline's ( Swell.ts ). The sea's face is a net in rings round the eye, the rivers are bands along their
// beds. Both write down what they are like where they are seen, before the depth of what lies under them, and how far they have
// moved since the last picture; water.wgsl lights them from that once everything else has its light.
import { BUFFER, TEXTURE, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit, type QuerySet, type RenderStep } from '../../render/detail/index.ts';
import { PIECE } from '../land/rivers.ts';
import { MAP } from '../land/format.ts';
import frame from '../picture/frame.wgsl?raw';
import type { Things } from '../things/Things.ts';
import lace from './lace.wgsl?raw';
import sea from './sea.wgsl?raw';
import { Shallows } from './Shallows.ts';
import shallow from './shallows.wgsl?raw';
import surface from './surface.wgsl?raw';
import { Swell } from './Swell.ts';

/** at the coast: seconds from one to the next, and how high they come in */
const PERIOD = 8.5, HIGH = 0.62;
/** quads along a ring's side ( a multiple of 4 ), and while none is seen, to find when some is; how many rings ( surface.wgsl ), and over a river that really moves */
const NET = 192, ASKING = 48, RINGS = 13, FLOWS = 3;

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
	private readonly bands: GpuBuffer;
	private readonly pieces: number;
	private readonly sea: boolean;
	/** the water that really moves, near the eye */
	readonly shallows: Shallows;

	/** `heights`: how high the world lies, as a picture and as numbers; `highs`: the same near the eye. */
	constructor( kit: Kit, swell: Swell, things: Things, { tides, heights, height, highs, rivers, level, size }: { tides: Tides | null; heights: GpuTexture; height: Float32Array; highs: GpuTexture; rivers: Float32Array; level: number; size: number } ) {

		this.kit = kit;
		this.swell = swell;
		this.sea = !! tides;
		this.nears = kit.buffer( 'nears', 48, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.nets = new Map( [ NET, ASKING ].map( ( n ) => [ n, kit.filled( `net ${ n }`, Uint32Array.from( { length: n * n * 6 }, ( _, k ) => { const quad = Math.floor( k / 6 ), [ x, y ] = [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 0 ], [ 1, 1 ], [ 0, 1 ] ][ k % 6 ]; return ( Math.floor( quad / n ) + y ) * ( n + 1 ) + quad % n + x; } ), BUFFER.INDEX ) ] ) );
		this.lace = kit.texture( 'lace', 'rgba8unorm', [ 512, 512 ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		kit.computing( 'draw the foam', ( pass ) => kit.compute( 'lace', lace ).run( pass, { lace: this.lace }, 64, 64 ) );
		const coast = kit.texture( 'coast', 'rg32float', [ MAP, MAP ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		if ( tides ) kit.device.queue.writeTexture( { texture: coast }, tides, { bytesPerRow: MAP * 8 }, [ MAP, MAP, 1 ] );
		this.lies = {
			tides: kit.uniform( 'tides', Float32Array.of( ...Swell.tiles, PERIOD, HIGH, 0, 0 ) ), slopes: swell.slopes, coast, grounds: heights, highs, nears: this.nears,
			again: swell.again, evenly: kit.sampler( 'smooth', true ),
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
		for ( const net of [ NET, ASKING ] ) for ( const vertex of [ 'sea', 'river', 'flow' ] ) this.faces( vertex, net );
		this.bands = kit.filled( 'river bands', Float32Array.from( bands.length ? bands : new Array<number>( 16 ).fill( 0 ) ) );
		this.shallows = new Shallows( kit, swell, things, { lies: this.lies, heights: height, size, level, bands: this.bands, pieces: this.pieces, rivers: bands } );
		Object.assign( this.lies, this.shallows.given );

	}

	/** The waves of a second, `step` after the last picture's. */
	move( time: number, step: number ): void { this.swell.move( time, step ); }

	/** The waves stand as they were. */
	rest(): void { this.swell.rest(); }

	/** `nears`: where the pictures of the ground near the eye lie, x, z and half as wide as they are. */
	near( nears: readonly number[] ): void { this.kit.device.queue.writeBuffer( this.nears, 0, Float32Array.from( nears ) ); }

	private faces( vertex: string, MESH: number ): RenderStep {

		return this.kit.render( vertex, frame + sea + shallow + surface, { vertex, constants: vertex === 'river' ? {} : { MESH }, targets: [ { format: 'rgba16float' }, { format: 'rgba16float' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } );

	}

	/** Draws what is seen of it; `depth` holds everything else and gets the water before it. `asked`: is told how many pixels that is; `dry`: there has been none for a while. */
	draw( encoder: Encoder, uniform: GpuBuffer, faces: GpuTexture, moves: GpuTexture, depth: GpuTexture, asked: QuerySet, dry: boolean ): void {

		const net = dry ? ASKING : NET, pass = encoder.beginRenderPass( { label: 'water faces', colorAttachments: [ { view: faces.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' }, { view: moves.createView(), loadOp: 'load', storeOp: 'store' } ], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' }, occlusionQuerySet: asked } );
		pass.beginOcclusionQuery( 0 );
		for ( const vertex of [ 'sea', 'river', 'flow' ] ) {

			if ( vertex === 'sea' ? ! this.sea : vertex === 'river' ? ! this.pieces : ! this.shallows.rivers ) continue;
			this.faces( vertex, net ).set( pass, { ...this.lies, waves: this.swell.now, waves_before: this.swell.before, frame: uniform, bands: this.bands, lace: this.lace } );
			if ( vertex !== 'river' ) {

				pass.setIndexBuffer( this.nets.get( net )!, 'uint32' );
				pass.drawIndexed( net * net * 6, vertex === 'sea' ? RINGS : FLOWS );

			} else pass.draw( 8 * 6, this.pieces );

		}
		pass.endOcclusionQuery();
		pass.end();

	}

}
