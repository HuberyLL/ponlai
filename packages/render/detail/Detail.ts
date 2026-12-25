// Things of any fineness on the graphics card: what a view needs of them is picked there, and drawn.
//
// Nothing is remembered from one frame to the next: the same things and the same view give the same picture.
import type { Packed } from './Pack.ts';
import { PLACE } from './Pack.ts';
import { BUFFER, TEXTURE, type Bindings, type ComputeStep, type Encoder, type GpuBuffer, type GpuTexture, type GpuView, type Kit, type RenderPass, type RenderStep } from './Gpu.ts';
import asked from './asked.wgsl?raw';
import draw from './draw.wgsl?raw';
import farthest from './farthest.wgsl?raw';
import format from './format.wgsl?raw';
import rounds from './rounds.wgsl?raw';
import still from './still.wgsl?raw';
import walk from './walk.wgsl?raw';

/** the deepest a tree of trees is walked */
const ROUNDS = 20;

/** How things move: a file in the place of still.wgsl, what it reads, and how far it takes anything from where it rests, metres. */
export interface Motion { code: string; bindings: Bindings; strays: number }
export const STILL: Motion = { code: still, bindings: {}, strays: 0 };

/** What stands in the world: which thing, the three rows of its matrix. */
export interface Standing { root: number; rows: ArrayLike<number> }

export interface Seen {
	/** six planes, four numbers each; none: nothing is out of sight */
	planes?: ArrayLike<number>;
	eye: ArrayLike<number>;
	/** how many pixels a metre is, a metre away */
	focal: number;
	/** how far a surface may lie from the finest, pixels; 0 draws the finest */
	limit: number;
	/** a surface that lies no farther from the finest than this, metres, is fine enough wherever it is */
	flat?: number;
	near?: number;
}

/** What a picture shows, and through which matrix it was seen: what stands behind it is left out. */
export interface Hiding { by: Depths; matrix: ArrayLike<number>; /** how wide and high a metre is, of half the picture, at a metre's distance if it was not taken from afar */ wide: readonly [ number, number ]; /** taken from afar: how much of its depth a metre is */ deep?: number }

/** How many of each fit: nodes waiting in a round, blocks picked in one go, places, and what waits for the second go. */
export interface Room { queue: number; picks: number; places: number; late?: number }

/** Which parts of a picture are asked (asked.wgsl): a buffer with the depths, and where this picture's begin, how many a side there are, and how many pixels each is wide. */
export interface Wanted { wanted: GpuBuffer; begins: number; tiles: number; pixels: number }

/** The farthest depth of every 2 x 2 pixels of a picture, of every 4 x 4, and so on. */
export class Depths {

	readonly texture: GpuTexture;
	readonly width: number;
	readonly height: number;
	/** it is asked only in parts, and the rest is as good as hidden */
	private readonly wanted?: Wanted;
	private readonly views: GpuView[];
	private readonly step: ComputeStep;
	private readonly first: ComputeStep;
	private readonly asks: GpuBuffer;

	constructor( kit: Kit, width: number, height: number, wanted?: Wanted ) {

		// (sides that are powers of two halve without a rest)
		const w = 2 ** Math.ceil( Math.log2( Math.max( 2, width ) / 2 ) ), h = 2 ** Math.ceil( Math.log2( Math.max( 2, height ) / 2 ) ), levels = Math.log2( Math.max( w, h ) ) + 1;
		this.width = width;
		this.height = height;
		this.texture = kit.texture( 'farthest', 'r32float', [ w, h ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', levels );
		this.views = Array.from( { length: levels }, ( _, k ) => this.texture.createView( { baseMipLevel: k, mipLevelCount: 1 } ) );
		this.step = kit.compute( 'farthest', farthest );
		this.first = kit.compute( 'asked', asked );
		this.wanted = wanted;
		this.asks = kit.uniform( 'asks', Uint32Array.of( wanted?.begins ?? 0, wanted?.tiles ?? 0, wanted?.pixels ?? 1, 0 ) );

	}

	/** From a depth picture, or one layer of several. */
	take( encoder: Encoder, depth: GpuTexture | { texture: GpuTexture; view: GpuView } ): void {

		const pass = encoder.beginComputePass( { label: 'farthest' } );
		if ( this.wanted ) this.first.run( pass, { asks: this.asks, wanted: this.wanted.wanted, shown: depth, after: { texture: this.texture, view: this.views[ 0 ] } }, Math.ceil( this.texture.width / 8 ), Math.ceil( this.texture.height / 8 ) );
		this.views.forEach( ( view, k ) => k === 0 && this.wanted ? undefined : this.step.run( pass, { before: k === 0 ? depth : { texture: this.texture, view: this.views[ k - 1 ] }, after: { texture: this.texture, view } }, Math.ceil( this.texture.width / 2 ** k / 8 ), Math.ceil( this.texture.height / 2 ** k / 8 ) ) );
		pass.end();

	}

}

/** The blocks one view needs. With something to hide behind they are found in two goes (walk.wgsl), each with a list of its own. */
export class Picks {

	readonly places: GpuBuffer;
	readonly picks: GpuBuffer;
	readonly counts: GpuBuffer;
	/** of each go */
	readonly args: GpuBuffer[];
	readonly uniforms: GpuBuffer[];
	readonly most: GpuBuffer;
	readonly queues: GpuBuffer[];
	readonly room: Required<Room>;
	private readonly kit: Kit;

	constructor( kit: Kit, label: string, room: Room ) {

		this.kit = kit;
		this.room = { late: 0, ...room };
		this.places = kit.buffer( `${ label } places`, room.places * PLACE * 4 );
		this.picks = kit.buffer( `${ label } picks`, ( this.room.late > 0 ? 2 * room.picks + this.room.late : room.picks ) * 8 );
		this.counts = kit.buffer( `${ label } counts`, 28 );
		this.args = [ 1, 2 ].map( ( k ) => kit.buffer( `${ label } args ${ k }`, 32, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_SRC | BUFFER.COPY_DST ) );
		this.uniforms = [ 1, 2 ].map( ( k ) => kit.buffer( `${ label } walk ${ k }`, 240, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.most = kit.buffer( `${ label } most`, 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.queues = [ 0, 1 ].map( ( k ) => kit.buffer( `${ label } queue ${ k }`, room.queue * 8 ) );

	}

	/** How much was picked; an error where a list was too short for it. */
	async count(): Promise<{ blocks: number; places: number; triangles: number }> {

		const [ counts, first, second ] = ( await Promise.all( [ this.counts, ...this.args ].map( ( b ) => this.kit.read( b ) ) ) ).map( ( b ) => new Uint32Array( b ) );
		const [ , , , places, triangles, full ] = counts, blocks = first[ 5 ] + second[ 5 ];
		if ( full ) throw new RangeError( `detail: too much to pick: ${ [ 'queue', 'picks', 'places', 'rounds', 'late' ].filter( ( _, k ) => full & ( 1 << k ) ).join( ', ' ) } full (${ blocks } blocks, ${ places } places)` );
		return { blocks, places, triangles };

	}

	destroy(): void {

		for ( const b of [ this.places, this.picks, this.counts, this.most, ...this.args, ...this.uniforms, ...this.queues ] ) b.destroy();

	}

}

export class Detail {

	readonly nodes: GpuBuffer;
	readonly blocks: GpuBuffer;
	readonly parts: GpuBuffer;
	readonly corners: GpuBuffer;
	readonly triangles: GpuBuffer;
	readonly sheets: GpuBuffer;
	readonly packed: Packed;
	private readonly kit: Kit;
	private readonly steps: Record<'begin' | 'resume' | 'round' | 'finish' | 'walk' | 'again', ComputeStep>;
	private readonly drawn = new Map<string, RenderStep>();
	private readonly nothing: GpuTexture;
	private readonly motion: Motion;

	constructor( kit: Kit, packed: Packed, motion = STILL ) {

		this.kit = kit;
		this.motion = motion;
		this.packed = packed;
		this.nodes = kit.filled( 'nodes', new Uint8Array( packed.nodes ) );
		this.blocks = kit.filled( 'blocks', new Uint8Array( packed.blocks ) );
		this.parts = kit.filled( 'parts', new Uint8Array( packed.parts ) );
		this.corners = kit.filled( 'corners', packed.corners );
		this.triangles = kit.filled( 'triangles', packed.triangles );
		this.sheets = kit.filled( 'sheets', Uint32Array.from( packed.materials, ( m ) => m.sheet ? 1 : 0 ) );
		this.nothing = kit.texture( 'nothing', 'r32float', [ 1, 1 ], TEXTURE.SAMPLED );
		this.steps = {
			begin: kit.compute( 'begin', rounds, 'begin' ), resume: kit.compute( 'resume', rounds, 'resume' ), round: kit.compute( 'round', rounds, 'again' ), finish: kit.compute( 'finish', rounds, 'finish' ),
			walk: kit.compute( 'walk', format + walk ), again: kit.compute( 'walk again', format + walk, 'again' ),
		};

	}

	/** Finds the blocks that `seen` needs of what stands there. `go` 1 leaves out what `behind` hides, and 2, once that is
	 * drawn and `behind` taken anew, finds which of those can be seen after all; 0 asks nothing of what stands before what. */
	pick( encoder: Encoder, to: Picks, things: readonly Standing[], seen: Seen, go: 0 | 1 | 2 = 0, behind?: Hiding ): void {

		const { queue } = this.kit.device, { room } = to, uniform = to.uniforms[ go === 2 ? 1 : 0 ], args = to.args[ go === 2 ? 1 : 0 ];
		if ( go > 0 && room.late === 0 ) throw new Error( 'detail: no room for what waits for the second go' );
		if ( go < 2 ) {

			const first = new ArrayBuffer( things.length * PLACE * 4 ), f = new Float32Array( first ), u = new Uint32Array( first ), items = new Uint32Array( things.length * 2 );
			things.forEach( ( t, i ) => {

				f.set( t.rows, i * PLACE );
				u[ i * PLACE + 12 ] = this.packed.roots[ t.root ].node;
				f[ i * PLACE + 14 ] = 1;
				u[ i * PLACE + 15 ] = i;
				items.set( [ i, this.packed.roots[ t.root ].node ], i * 2 );

			} );
			queue.writeBuffer( to.places, 0, first );
			queue.writeBuffer( to.queues[ 0 ], 0, items );
			queue.writeBuffer( to.most, 0, Uint32Array.of( room.queue, room.picks, room.late, things.length ) );

		}
		const data = new ArrayBuffer( 240 ), w = new Float32Array( data );
		for ( let k = 0; k < 6; k ++ ) w.set( seen.planes ? Array.from( { length: 4 }, ( _, i ) => seen.planes![ k * 4 + i ] ) : [ 0, 0, 0, 1 ], k * 4 );
		w.set( [ seen.eye[ 0 ], seen.eye[ 1 ], seen.eye[ 2 ], seen.focal, seen.limit, seen.near ?? 0.05 ], 24 );
		new Uint32Array( data ).set( [ room.queue, room.picks, room.places, behind ? go : 0, go === 2 ? room.picks : 0, 2 * room.picks, room.late ], 30 );
		w.set( [ this.motion.strays, seen.flat ?? 0, behind?.deep ?? 0 ], 37 );
		if ( behind ) {

			w.set( behind.matrix, 40 );
			w.set( [ ...behind.wide, behind.by.width, behind.by.height ], 56 );

		}
		queue.writeBuffer( uniform, 0, data );
		// (until a second go is asked for it has nothing to draw)
		if ( go < 2 ) encoder.clearBuffer( to.args[ 1 ] );
		const pass = encoder.beginComputePass( { label: 'walk' } ), { steps } = this, around = { most: to.most, counts: to.counts, args };
		const walking = ( k: number ) => ( { walk: uniform, nodes: this.nodes, blocks: this.blocks, parts: this.parts, places: to.places, waiting: to.queues[ k ], next: to.queues[ 1 - k ], picks: to.picks, counts: to.counts, farthest: behind?.by.texture ?? this.nothing } );
		if ( go < 2 ) steps.begin.run( pass, around, 1 );
		else {

			steps.resume.run( pass, around, 1 );
			steps.again.runAsMany( pass, walking( 1 ), args );

		}
		for ( let k = 0; k < ROUNDS; k ++ ) {

			steps.round.run( pass, around, 1 );
			steps.walk.runAsMany( pass, walking( k & 1 ), args );

		}
		steps.finish.run( pass, around, 1 );
		pass.end();

	}

	/** Draws what one go picked: `look` holds the matrix, where the eye is and where that go's picks begin (draw.wgsl). The nearer has the larger depth. Without `ids` only the depth is drawn. */
	draw( pass: RenderPass, of: Picks, look: GpuBuffer, ids: boolean, go: 1 | 2 = 1, bias = { depthBias: 0, depthBiasSlopeScale: 0 } ): void {

		const key = JSON.stringify( [ ids, bias ] );
		if ( ! this.drawn.has( key ) ) this.drawn.set( key, this.kit.render( 'draw blocks', format + this.motion.code + draw, { fragment: ids ? 'fs' : null, targets: ids ? [ { format: 'r32uint' } ] : undefined, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater', ...bias } } ) );
		this.drawn.get( key )!.set( pass, { look, blocks: this.blocks, places: of.places, picks: of.picks, corners: this.corners, triangles: this.triangles, sheets: this.sheets, ...this.motion.bindings } );
		pass.drawIndirect( of.args[ go - 1 ], 16 );

	}

}

/** The pictures `draw` draws into. */
export function idTarget( kit: Kit, width: number, height: number ): { ids: GpuTexture; depth: GpuTexture; idView: GpuView; depthView: GpuView } {

	const ids = kit.texture( 'ids', 'r32uint', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED | TEXTURE.COPY_SRC ), depth = kit.texture( 'depth', 'depth32float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );
	return { ids, depth, idView: ids.createView(), depthView: depth.createView() };

}
