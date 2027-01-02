// The water of a world: the sea with its waves, the swell that comes in along the coast, and the rivers.
//
// The waves are the render pipeline's ( Swell.ts ). The sea's face is a net in rings round the eye, the rivers are bands along their
// beds. Both write down what they are like where they are seen, before the depth of what lies under them, and how far they have
// moved since the last picture; water.wgsl lights them from that once everything else has its light.
import { BUFFER, TEXTURE, type Bindings, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit, type QuerySet, type RenderPass, type RenderStep } from '../../render/detail/index.ts';
import hides from '../air/hides.wgsl?raw';
import { MAP, type Tile } from '../land/format.ts';
import unseen from '../land/unseen.wgsl?raw';
import frame from '../picture/frame.wgsl?raw';
import { planesOf, type Matrix, type Vec } from '../maths.ts';
import type { Things } from '../things/Things.ts';
import { Falls } from './Falls.ts';
import falling from './falls.wgsl?raw';
import { Glare } from './Glare.ts';
import { Foams } from './Foams.ts';
import foam from './foams.wgsl?raw';
import { lacework } from './Lace.ts';
import { LIQUID, Liquids, type Waters } from './Liquids.ts';
import { Nets, PATCHES, type Bare } from './Nets.ts';
import { Rivers } from './Rivers.ts';
import rivering from './rivers.wgsl?raw';
import sea from './sea.wgsl?raw';
import { Shallows } from './Shallows.ts';
import shallow from './shallows.wgsl?raw';
import rings from '../rain/rings.wgsl?raw';
import skins from './skins.wgsl?raw';
import surface from './surface.wgsl?raw';
import { Swell } from './Swell.ts';

/** at the coast: seconds from one to the next, and how high they come in */
const PERIOD = 8.5, HIGH = 0.85;
/** quads along a ring's side ( a multiple of 4 and of PATCHES ), and while none is seen, to find when some is */
const NET = 192, ASKING = 48;

/** into how many strips a river's band is cut, and a fall's curtain into columns ( surface.wgsl `ROWS`, falls.wgsl `COLUMNS` ) */
const STRIPS = 8;

/** What tides.mjs works out. */
export type Tides = Float32Array;

export class Water {

	/** what sea.wgsl reads, for whoever asks how the water lies */
	readonly lies: Record<string, GpuBuffer | GpuTexture | GpuSampler>;
	private readonly kit: Kit;
	private readonly swell: Swell;
	private readonly nears: GpuBuffer;
	/** one patch of a net, by how fine that is */
	private readonly quads: Map<number, GpuBuffer>;
	/** the corners of a river's band, strip by strip, and so of a fall's curtain: two to each line between them, so that each is worked out once */
	private readonly band: GpuBuffer;
	private readonly nets: Nets;
	private readonly lace: GpuTexture;
	/** the rivers for any place ( rivers.wgsl ) */
	readonly rivers: Rivers;
	readonly falls: Falls;
	readonly liquids: Liquids;
	/** what of them shines, for whoever is lit by it ( glared.wgsl ) */
	readonly glare: Glare;
	private readonly sea: boolean;
	/** where it is nothing but water that stands or that the rest of the sea's waves go over */
	private readonly bare: Bare;
	/** the water that really moves, near the eye */
	readonly shallows: Shallows;

	/** `heights`: how high the world lies, as a picture and as numbers; `tiles`: the pieces of its ground; `highs`: how high it lies near the eye; `side`: how wide the world is. */
	constructor( kit: Kit, swell: Swell, things: Things, { tides, heights, height, tiles, highs, rivers, level, side, liquids }: { tides: Tides | null; heights: GpuTexture; height: Float32Array; tiles: readonly Tile[]; highs: GpuTexture; rivers: Float32Array; level: number; side: number; /** which liquids it has but the plain ones */ liquids?: Waters } ) {

		this.kit = kit;
		this.swell = swell;
		this.sea = !! tides;
		this.nears = kit.buffer( 'nears', 48, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.quads = new Map( [ NET, ASKING ].map( ( net ) => [ net, net / PATCHES ] ).map( ( [ net, n ] ) => [ net, kit.filled( `net ${ net }`, Uint32Array.from( { length: n * n * 6 }, ( _, k ) => { const quad = Math.floor( k / 6 ), [ x, y ] = [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 0 ], [ 1, 1 ], [ 0, 1 ] ][ k % 6 ]; return ( Math.floor( quad / n ) + y ) * ( n + 1 ) + quad % n + x; } ), BUFFER.INDEX ) ] ) );
		this.band = kit.filled( 'band', Uint32Array.from( { length: STRIPS * 6 }, ( _, k ) => Math.floor( k / 6 ) * 2 + [ 0, 2, 3, 0, 3, 1 ][ k % 6 ] ), BUFFER.INDEX );
		this.lace = lacework( kit );
		this.liquids = new Liquids( kit, side, liquids );
		const coast = kit.texture( 'coast', 'rg32float', [ MAP, MAP ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		if ( tides ) kit.device.queue.writeTexture( { texture: coast }, this.calmed( tides, side ), { bytesPerRow: MAP * 8 }, [ MAP, MAP, 1 ] );
		this.lies = {
			tides: kit.uniform( 'tides', Float32Array.of( ...Swell.tiles, PERIOD, HIGH, 0, 0 ) ), slopes: swell.slopes, coast, grounds: heights, highs, nears: this.nears,
			again: swell.again, evenly: kit.sampler( 'smooth', true ), ...this.liquids.lies,
		};
		this.rivers = new Rivers( kit, rivers, side / 2, level );
		this.glare = new Glare( kit, this.liquids, { ...this.lies, ...this.rivers.lies } );
		Object.assign( this.lies, this.glare.lies );
		this.falls = new Falls( kit, this.rivers.told, this.rivers.after, ( x, z ) => this.liquids.stiffAt( x, z ) );
		this.nets = new Nets( kit, height, tiles, side, level, this.rivers, this.falls.dropped );
		// ( made now: a step made on the way stands in the way )
		for ( const net of [ NET, ASKING ] ) for ( const vertex of [ 'sea', 'bare', 'flow', 'river', 'brook', 'rill' ] ) this.faces( vertex, net );
		this.shallows = new Shallows( kit, swell, things, { lies: this.lies, heights: height, size: side, level, rivers: this.rivers, liquids: this.liquids } );
		this.bare = { sea: ( ...at ) => ! this.shallows.reaches( ...at ) && this.liquids.bare( 'sea', ...at ), land: ( ...at ) => this.liquids.bare( 'land', ...at ), past: Shallows.farthest };
		const foams = this.shallows.rider = new Foams( kit, this.shallows.kernels, things, this.shallows.coast, level, Shallows.side );
		Object.assign( this.lies, this.shallows.given, foams.given );

	}

	/** The swell as it comes in over what the seas are made of. */
	private calmed( tides: Tides, side: number ): Tides {

		const at = ( k: number ): number => ( ( k + 0.5 ) / MAP - 0.5 ) * side;
		return this.liquids.some ? tides.map( ( v, k ) => k % 2 ? v * this.liquids.wavesAt( at( ( k >> 1 ) % MAP ), at( Math.floor( ( k >> 1 ) / MAP ) ) ) : v ) : tides;

	}

	/** The waves of a second, `step` after the last picture's, for an eye at x, y, z and a pixel so many metres wide on the nearest water in sight; `open`: whether the sea is in sight. */
	move( eye: Vec, time: number, step: number, finest: number, open: boolean ): void { this.swell.move( time, step, finest, this.shallows.wades( eye ), open ); }

	/** The waves stand as they were. */
	rest(): void { this.swell.rest(); }

	/** `nears`: where the pictures of the ground near the eye lie, x, z and half as wide as they are. */
	near( nears: readonly number[] ): void { this.kit.device.queue.writeBuffer( this.nears, 0, Float32Array.from( nears ) ); }

	private faces( vertex: string, MESH: number ): RenderStep {

		return this.kit.render( vertex, [ frame, LIQUID, sea, rivering, shallow, foam, rings, skins, hides, unseen, surface ], { vertex: { bare: 'sea', brook: 'river', rill: 'river' }[ vertex ] ?? vertex, constants: { HANGS: this.nets.hangs ? 1 : 0, ...( { river: {}, brook: { ROWS: 1 }, rill: { ROWS: 1, BARE: 1 }, bare: { MESH, BARE: 1 } }[ vertex ] ?? { MESH } ) }, targets: [ { format: 'rgba16float' }, { format: 'rgba16float' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } );

	}

	private drops(): RenderStep {

		return this.kit.render( 'falls', [ frame, LIQUID, sea, falling ], { vertex: 'fall', fragment: 'falling', targets: [ { format: 'rgba16float' }, { format: 'rgba16float' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } );

	}

	/** Draws what is seen of it through `clip`; `depth` holds everything else and gets the water before it. `had`: the clouds of the last picture ( land/unseen.wgsl ). `asked`: is told how many pixels that is, of the sea and of other water; `dry`: there has been none for a while, or none of the sea; `also`: what else stands as water, in the same pass. */
	draw( encoder: Encoder, clip: Matrix, eye: Vec, uniform: GpuBuffer, had: Bindings, faces: GpuTexture, moves: GpuTexture, depth: GpuTexture, asked: QuerySet, dry: Readonly<Record<'all' | 'sea', boolean>>, also: ( pass: RenderPass ) => void ): void {

		const meshes = { sea: dry.sea ? ASKING : NET, flow: dry.all ? ASKING : NET }, nets = this.nets.find( clip, eye, meshes, this.sea, this.shallows.rivers ? this.shallows.stands : null, faces.height, this.bare ), pass = encoder.beginRenderPass( { label: 'water faces', colorAttachments: [ { view: faces.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' }, { view: moves.createView(), loadOp: 'load', storeOp: 'store' } ], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' }, occlusionQuerySet: asked } );
		pass.beginOcclusionQuery( 0 );
		for ( const [ vertex, { first, count } ] of Object.entries( nets ) ) {

			if ( vertex === 'flow' ) { pass.endOcclusionQuery(); pass.beginOcclusionQuery( 1 ); }
			if ( ! count ) continue;
			const net = vertex === 'flow' ? meshes.flow : meshes.sea;
			this.faces( vertex, net ).set( pass, { ...this.lies, waves: this.swell.now, waves_before: this.swell.before, frame: uniform, ...this.rivers.lies, patches: this.nets.patches, lace: this.lace, ...had } );
			if ( vertex === 'sea' || vertex === 'bare' || vertex === 'flow' ) {

				pass.setIndexBuffer( this.quads.get( net )!, 'uint32' );
				pass.drawIndexed( ( net / PATCHES ) ** 2 * 6, count, 0, 0, first );

			} else {

				pass.setIndexBuffer( this.band, 'uint32' );
				pass.drawIndexed( ( vertex === 'river' ? STRIPS : 1 ) * 6, count, 0, 0, first );

			}

		}
		const count = this.falls.find( planesOf( clip ), eye, faces.height );
		if ( count ) {

			this.drops().set( pass, { ...this.lies, frame: uniform, rows: this.falls.rows, stretches: this.falls.stretches } );
			pass.setIndexBuffer( this.band, 'uint32' );
			pass.drawIndexed( STRIPS * 6, count );

		}
		pass.endOcclusionQuery();
		also( pass );
		pass.end();

	}

}
