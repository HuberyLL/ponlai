// Things of any fineness on the graphics card: what a view needs of them is picked there, and drawn.
//
// Nothing is remembered from one frame to the next: the same things and the same view give the same picture.
import type { Packed } from './Pack.ts';
import { BLOCK, FORM, LOOSE_WORDS, NODE, PIECE, PLACE, WORDS } from './Pack.ts';
import { countsOf } from './Unpack.ts';
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type ComputeStep, type Encoder, type GpuBuffer, type GpuTexture, type GpuView, type Kit, type RenderPass, type RenderStep } from './Gpu.ts';
import asked from './asked.wgsl?raw';
import strayed from './strayed.wgsl?raw';
import cornersCode from './corners.wgsl?raw';
import reading from './packed.wgsl?raw';
import deeps from './deepest.wgsl?raw';
import draw from './draw.wgsl?raw';
import farthest from './farthest.wgsl?raw';
import format from './format.wgsl?raw';
import larges from './large.wgsl?raw';
import nears from './nearest.wgsl?raw';
import plain from './plain.wgsl?raw';
import raster from './raster.wgsl?raw';
import rounds from './rounds.wgsl?raw';
import shown from './shown.wgsl?raw';
import still from './still.wgsl?raw';
import walk from './walk.wgsl?raw';

const corners = reading + cornersCode;

/** walk.wgsl: how many views are walked at once at most, the numbers of one, and those before them */
const VIEWS = 16, VIEW = 60, WALK = 8;

/** How things move: a file in the place of still.wgsl, what it reads, and how far it takes anything from where it rests, metres; `draws`: one in the place of plain.wgsl, which reads the same, or nothing where `code` says that too;

 * `carries`: a function `carried( rest: vec3f, reach: f32, sways: vec2f ) -> vec4f` that tells more nearly than `strays` where a ball is that rests at a place, with all in it (carried.wgsl);
 * `leaves`: a function `leaves( place: vec3f ) -> bool` for a picture that leaves out what is at some places, though it stands before others. */
export interface Motion { code: string; bindings: Bindings; strays: number; draws?: string; carries?: string; leaves?: string }
/** (each function a shader names must be there, even where it is not used) */
const LEAVES_NOTHING = '\nfn leaves( place: vec3f ) -> bool { return false; }\n';
export const STILL: Motion = { code: still, bindings: {}, strays: 0 };

/** How a picture is drawn, where not as usual: into another kind of depth picture, or with corners that go otherwise than what they are picked for (a picture of things at rest). `close`: only what does not go through `sort`. */
export interface How { depth?: { format?: string; depthCompare?: string; depthBias?: number; depthBiasSlopeScale?: number }; motion?: Omit<Motion, 'strays'>; close?: boolean }

/** What stands in the world: which thing, the three rows of its matrix. */
export interface Standing { root: number; rows: ArrayLike<number> }
/** Many of them, written down already as they lie on the graphics card: PLACE numbers each (format.wgsl `Place`), a root's node among them (`Detail.nodeOf`). For tens of thousands, of which few change from picture to picture. */
export interface Crowd { count: number; places: Float32Array<ArrayBuffer> }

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
	/** its triangles go through `sort` before they are drawn */
	sorts?: boolean;
	/** only what lies so low is seen: what lies under water */
	beneath?: Beneath;
	/** what hides it: the last picture in the first go, the one that is being drawn in the second */
	behind?: Hiding;
}

/** Up to which height things are seen over each square of the ground, `cell` metres wide, the first from `corner` on along x and z; beyond them as at the edge. Each further level of `map` holds the highest of 2 x 2. */
export interface Beneath { map: GpuTexture; corner: readonly [ number, number ]; cell: number }

/** What a picture shows, and through which matrix it was seen: what stands behind it is left out. */
export interface Hiding { by: Depths; /** which of its pictures */ layer?: number; matrix: ArrayLike<number>; /** how wide and high a metre is, of half the picture, at a metre's distance if it was not taken from afar */ wide: readonly [ number, number ]; /** taken from afar: how much of its depth a metre is */ deep?: number }

/** How many of each fit: nodes waiting in a round, blocks picked in one go for all views together, places, and what waits for the second go. */
export interface Room { queue: number; picks: number; places: number; late?: number }

/** Which parts of a picture are asked (asked.wgsl): a buffer with the depths, picture by picture, how many a side there are, and how many pixels each is wide. */
export interface Wanted { wanted: GpuBuffer; tiles: number; pixels: number }

/** The farthest depth of every 2 x 2 pixels of a picture, of every 4 x 4, and so on; or of several pictures. */
export class Depths {

	readonly texture: GpuTexture;
	readonly width: number;
	readonly height: number;
	/** it is asked only in parts, and the rest is as good as hidden */
	private readonly wanted?: Wanted;
	private readonly levels: number;
	private readonly step: ComputeStep;
	private readonly first: ComputeStep;
	/** of a depth picture as it is, and of one where the farther has the larger depth: apart from `step`, for a step is bound to one kind of picture */
	private readonly straight: ComputeStep;
	private readonly turned: ComputeStep;
	private readonly asks: GpuBuffer;
	private readonly kit: Kit;

	constructor( kit: Kit, width: number, height: number, layers = 1, wanted?: Wanted ) {

		// (sides that are powers of two halve without a rest)
		const w = 2 ** Math.ceil( Math.log2( Math.max( 2, width ) / 2 ) ), h = 2 ** Math.ceil( Math.log2( Math.max( 2, height ) / 2 ) );
		this.kit = kit;
		this.width = width;
		this.height = height;
		this.levels = Math.log2( Math.max( w, h ) ) + 1;
		this.texture = kit.texture( 'farthest', 'r32float', [ w, h, layers ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', this.levels );
		this.step = kit.compute( 'farthest', farthest );
		this.first = kit.compute( 'asked', asked );
		this.straight = kit.compute( 'farthest, of depths', farthest, 'main', { TURNED: 0 } );
		this.turned = kit.compute( 'farthest, turned', farthest, 'main', { TURNED: 1 } );
		this.wanted = wanted;
		this.asks = kit.buffer( 'asks', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	/** From a depth picture, or from `count` of the layers of one, from the layer `from` on; into the same layers, or from the layer `into` on. `turned`: the farther
	 * has the larger depth there, and is told as 1 less it. With parts that are asked, one such run of layers in each submission. */
	take( encoder: Encoder, depth: GpuTexture, from = 0, count = this.texture.depthOrArrayLayers, { into = from, turned = false } = {} ): void {

		const pass = encoder.beginComputePass( { label: 'farthest' } ), { texture, wanted } = this, some = ( first: number ) => ( { dimension: '2d-array', baseArrayLayer: first, arrayLayerCount: count } );
		const views = Array.from( { length: this.levels }, ( _, k ) => texture.createView( { ...some( into ), baseMipLevel: k, mipLevelCount: 1 } ) ), shown = { texture: depth, view: depth.createView( { ...some( from ), aspect: 'depth-only' } ) };
		if ( wanted ) this.kit.device.queue.writeBuffer( this.asks, 0, Uint32Array.of( from, wanted.tiles, wanted.pixels, 0 ) );
		views.forEach( ( view, k ) => {

			const x = Math.ceil( texture.width / 2 ** k / 8 ), y = Math.ceil( texture.height / 2 ** k / 8 ), after = { texture, view };
			if ( k === 0 && wanted ) this.first.run( pass, { asks: this.asks, wanted: wanted.wanted, shown, after }, x, y, count );
			else ( k > 0 ? this.step : turned ? this.turned : this.straight ).run( pass, { before: k === 0 ? shown : { texture, view: views[ k - 1 ] }, after }, x, y, count );

		} );
		pass.end();

	}

}

/** What a graphics card must have for `Sorted` that keep what is seen, and not only how deep it lies. */
export const RASTER = 'atomic-vec2u-min-max';

/** A picture whose triangles are looked at one by one before the card has them (raster.wgsl): what was drawn on the way, how deep the nearest lies at each pixel, and with `ids` which triangle it is; and a list of what is left for the card. */
export class Sorted {

	readonly pixels: GpuBuffer;
	readonly large: GpuBuffer;
	readonly draws: GpuBuffer;
	readonly ids: boolean;
	private readonly none: GpuBuffer;

	/** `most`: how many triangles may be left for the card. */
	constructor( kit: Kit, label: string, width: number, height: number, ids: boolean, most: number ) {

		this.ids = ids;
		this.pixels = kit.buffer( `${ label } pixels`, width * height * ( ids ? 8 : 4 ) );
		this.large = kit.buffer( `${ label } large`, most * 4 );
		this.draws = kit.buffer( `${ label } draws`, 16, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_DST | BUFFER.COPY_SRC );
		this.none = kit.filled( `${ label } none`, Uint32Array.of( 0, 1, 0, 0 ), BUFFER.COPY_SRC );

	}

	/** Forgets what is left for the card; and with `all` what was drawn. */
	clear( encoder: Encoder, all: boolean ): void {

		encoder.copyBufferToBuffer( this.none, 0, this.draws, 0, 16 );
		if ( all ) encoder.clearBuffer( this.pixels );

	}

	destroy(): void {

		for ( const b of [ this.pixels, this.large, this.draws, this.none ] ) b.destroy();

	}

}

/** Where the tallies lie in `Picks.counts` (rounds.wgsl `Counts`), in bytes: how many places there are, which lists had no room, how much waited for the second go, the most that was picked for one view in one go and for how many there was room, and from where on each view's triangles. */
export const COUNTS = { places: 8, full: 12, late: 16, most: 20, each: 24, triangles: 160, bytes: 224 } as const;

/** The blocks a view needs, or several views that are walked together. With something to hide behind they are found in two goes (walk.wgsl), each with a list of its own. */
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
		this.counts = kit.buffer( `${ label } counts`, COUNTS.bytes );
		this.args = [ 1, 2 ].map( ( k ) => kit.buffer( `${ label } args ${ k }`, 16 + 48 * VIEWS, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_SRC | BUFFER.COPY_DST ) );
		this.uniforms = [ 1, 2 ].map( ( k ) => kit.buffer( `${ label } walk ${ k }`, ( WALK + VIEWS * VIEW ) * 4, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.most = kit.buffer( `${ label } most`, 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.queues = [ 0, 1 ].map( ( k ) => kit.buffer( `${ label } queue ${ k }`, room.queue * 8 ) );

	}

	/** Where in `picks` those begin that one go took for a view, of so many that were walked together, and how many fit there. */
	begins( go: 1 | 2, view = 0, views = 1 ): [ number, number ] {

		const each = Math.floor( this.room.picks / views );
		return [ ( go - 1 ) * this.room.picks + view * each, each ];

	}

	/** How much was picked; an error where a list was too short for it. */
	async count(): Promise<{ blocks: number; places: number; triangles: number }> {

		const [ counts, first, second ] = ( await Promise.all( [ this.counts, ...this.args ].map( ( b ) => this.kit.read( b ) ) ) ).map( ( b ) => new Uint32Array( b ) );
		const places = counts[ COUNTS.places / 4 ], full = counts[ COUNTS.full / 4 ], over = ( n: Uint32Array, from: number, step: number ) => Array.from( { length: VIEWS }, ( _, v ) => n[ from + v * step ] ).reduce( ( a, b ) => a + b );
		const triangles = over( counts, COUNTS.triangles / 4, 1 ), blocks = [ first, second ].reduce( ( n, a ) => n + over( a, 5, 8 ) + over( a, 9, 8 ), 0 );
		if ( full ) throw new RangeError( `detail: too much to pick: ${ [ 'queue', 'picks', 'places', 'rounds', 'late' ].filter( ( _, k ) => full & ( 1 << k ) ).join( ', ' ) } full (${ blocks } blocks, ${ places } places)` );
		return { blocks, places, triangles };

	}

	destroy(): void {

		for ( const b of [ this.places, this.picks, this.counts, this.most, ...this.args, ...this.uniforms, ...this.queues ] ) b.destroy();

	}

}

/** How many rounds the longest way down from a root takes, through parts and theirs: a round goes down two levels of nodes (walk.wgsl). */
function deepest( { nodes, parts, roots }: Packed ): number {

	const n = new Uint32Array( nodes ), p = new Uint32Array( parts ), known = new Uint8Array( n.length / NODE );
	const kindOf = ( k: number ): number => n[ k * NODE + 6 ] >>> 24, under = ( k: number ): number[] => Array.from( { length: n[ k * NODE + 6 ] & 0xffffff }, ( _, i ) => n[ k * NODE + 5 ] + i );
	const from = ( k: number ): number => {

		if ( known[ k ] > 0 ) return known[ k ];
		const after = ( m: number ): number[] => kindOf( m ) === 2 ? under( m ).map( ( i ) => p[ i * PLACE + 12 ] ) : [], next = kindOf( k ) === 0 ? under( k ).flatMap( ( m ) => kindOf( m ) === 0 ? under( m ) : after( m ) ) : after( k );
		return known[ k ] = 1 + next.reduce( ( most, m ) => Math.max( most, from( m ) ), 0 );

	};
	return Math.max( ...roots.map( ( r ) => from( r.node ) ) );

}

/** How far what lies in each node and in each block is bent by, the least and the most of it, in its own part (the first of a corner's sway). */
function swaysOf( kit: Kit, { nodes, blocks, parts, corners }: Packed ): { nodeSways: GpuBuffer; blockSways: GpuBuffer } {

	const cornerAt = corners instanceof Uint32Array ? ( k: number ): number => corners[ k ] : ( k: number ): number => corners[ Math.floor( k / PIECE ) ][ k % PIECE ];
	const n = new Uint32Array( nodes ), b = new Uint32Array( blocks ), p = new Uint32Array( parts ), part = new Float32Array( parts ), nodeSways = new Float32Array( n.length / NODE * 2 ), blockSways = new Float32Array( b.length / BLOCK * 2 );
	const real = ( half: number ): number => { const v = Math.abs( half ), e = v >>> 10, m = v & 1023; return Math.sign( half ) * ( e ? 2 ** ( e - 15 ) * ( 1 + m / 1024 ) : m * 2 ** - 24 ); };
	for ( let k = 0; k < blockSways.length; k += 2 ) {

		// (halves stand in the order of their bits)
		let least = 0x7fff, most = - 0x7fff;
		const { triangles, corners: many, loose } = countsOf( b[ k / 2 * BLOCK + 11 ] ), first = b[ k / 2 * BLOCK + 9 ];
		for ( let c = 0; c < ( loose ? triangles : many ); c ++ ) {

			const own = loose ? cornerAt( first + c * LOOSE_WORDS + 3 ) >>> 16 : cornerAt( first + c * WORDS + 5 ) & 0xffff, half = own & 0x8000 ? 0x8000 - own : own;
			if ( half < least ) least = half;
			if ( half > most ) most = half;

		}
		blockSways[ k ] = real( least );
		blockSways[ k + 1 ] = real( most );

	}
	// (what is under a node was packed before it)
	for ( let k = 0; k < nodeSways.length; k += 2 ) {

		const o = k / 2 * NODE, kind = n[ o + 6 ] >>> 24, end = n[ o + 5 ] + ( n[ o + 6 ] & 0xffffff );
		let least = Infinity, most = - Infinity;
		for ( let i = n[ o + 5 ]; i < end; i ++ ) {

			const a = i * PLACE, of = kind === 1 ? blockSways : nodeSways, at = kind === 2 ? p[ a + 12 ] * 2 : i * 2, size = kind === 2 ? Math.hypot( part[ a ], part[ a + 4 ], part[ a + 8 ] ) : 1, from = kind === 2 ? part[ a + 13 ] : 0;
			least = Math.min( least, from + size * of[ at ] );
			most = Math.max( most, from + size * of[ at + 1 ] );

		}
		nodeSways[ k ] = least;
		nodeSways[ k + 1 ] = most;

	}
	return { nodeSways: kit.filled( 'node sways', nodeSways ), blockSways: kit.filled( 'block sways', blockSways ) };

}

export class Detail {

	readonly nodes: GpuBuffer;
	readonly blocks: GpuBuffer;
	readonly parts: GpuBuffer;
	readonly corners: GpuBuffer;
	readonly triangles: GpuBuffer;
	readonly sheets: GpuBuffer;
	/** ( and nothing else of what was packed: the shapes are the card's from here on, and by far too large to be kept twice ) */
	private readonly roots: Packed[ 'roots' ];
	private readonly kit: Kit;
	private readonly steps: Record<'begin' | 'resume' | 'round' | 'finish' | 'walk' | 'again', ComputeStep>;
	private readonly drawn = new Map<string, RenderStep>();
	private readonly nothing: GpuTexture;
	/** how far what lies in each node and block is bent by (walk.wgsl); without `carries` nobody reads it */
	private readonly sways: { nodeSways: GpuBuffer; blockSways: GpuBuffer };
	/** how many rounds the longest way down takes */
	private readonly rounds: number;
	private readonly motion: Motion;

	constructor( kit: Kit, packed: Packed, motion = STILL ) {

		if ( packed.form !== FORM ) throw new RangeError( `detail: written in form ${ packed.form ?? 1 }, and form ${ FORM } is read here: build it anew ( for the open world: node tools/world/things.mjs )` );
		this.kit = kit;
		this.motion = motion;
		this.roots = packed.roots;
		this.nodes = kit.filled( 'nodes', new Uint8Array( packed.nodes ) );
		this.blocks = kit.filled( 'blocks', new Uint8Array( packed.blocks ) );
		this.parts = kit.filled( 'parts', new Uint8Array( packed.parts ) );
		const { corners, triangles } = packed.poured ?? { corners: null, triangles: null };
		if ( ! corners && ! ( packed.corners instanceof Uint32Array ) ) throw new RangeError( 'detail: corners in pieces have to be poured' );
		this.corners = corners ?? kit.filled( 'corners', packed.corners as Uint32Array );
		this.triangles = triangles ?? kit.filled( 'triangles', packed.triangles );
		this.sheets = kit.filled( 'sheets', Uint32Array.from( packed.materials, ( m ) => m.sheet ? 1 : 0 ) );
		this.nothing = kit.texture( 'nothing', 'r32float', [ 1, 1 ], TEXTURE.SAMPLED );
		this.rounds = deepest( packed );
		this.sways = motion.carries ? swaysOf( kit, packed ) : { nodeSways: kit.buffer( 'node sways', 8 ), blockSways: kit.buffer( 'block sways', 8 ) };
		this.steps = {
			begin: kit.compute( 'begin', format + rounds, 'begin' ), resume: kit.compute( 'resume', format + rounds, 'resume' ), round: kit.compute( 'round', format + rounds, 'again' ), finish: kit.compute( 'finish', format + rounds, 'finish' ),
			...this.walks( strayed ),
		};

	}

	/** The steps that go through the nodes, with what tells where things are carried to. */
	private walks( ...carries: string[] ): Record<'walk' | 'again', ComputeStep> {

		const { kit } = this, code = [ format, ...carries, walk ];
		return { walk: kit.compute( 'walk', code ), again: kit.compute( 'walk again', code, 'again' ) };

	}

	/** The node that a place of a thing begins with. */
	nodeOf( root: number ): number {

		return this.roots[ root ].node;

	}

	/** The places of what stands there. */
	private placed( things: readonly Standing[] ): Crowd {

		const places = new Float32Array( things.length * PLACE ), u = new Uint32Array( places.buffer );
		things.forEach( ( t, i ) => {

			places.set( t.rows, i * PLACE );
			u[ i * PLACE + 12 ] = this.nodeOf( t.root );
			places[ i * PLACE + 14 ] = 1;
			u[ i * PLACE + 15 ] = i;

		} );
		return { count: things.length, places };

	}

	/** Finds the blocks that each of `views` needs of what stands there. `go` 1 leaves out what a view's `behind` hides, and 2, once
	 * that is drawn and `behind` taken anew, finds which of those can be seen after all; 0 asks nothing of what stands before what.
	 * `strays`: how far things are from where they rest in these views, metres, where that is not as they always move. */
	pick( encoder: Encoder, to: Picks, things: readonly Standing[] | Crowd, views: readonly Seen[], go: 0 | 1 | 2 = 0, strays?: number ): void {

		const { queue } = this.kit.device, { room } = to, uniform = to.uniforms[ go === 2 ? 1 : 0 ], args = to.args[ go === 2 ? 1 : 0 ], each = Math.floor( room.picks / views.length );
		if ( views.length > VIEWS ) throw new RangeError( `detail: ${ views.length } views at once, ${ VIEWS } at most` );
		if ( go > 0 && room.late === 0 ) throw new Error( 'detail: no room for what waits for the second go' );
		const one = <T>( of: readonly ( T | undefined )[] ): T | undefined => {

			if ( of.some( ( t ) => t !== of[ 0 ] ) ) throw new Error( 'detail: views that are walked together share their pictures' );
			return of[ 0 ];

		};
		const hiding = one( views.map( ( v ) => v.behind?.by ) ), under = one( views.map( ( v ) => v.beneath?.map ) );
		if ( go < 2 ) {

			const { count, places } = 'places' in things ? things : this.placed( things ), words = new Uint32Array( places.buffer, places.byteOffset ), items = new Uint32Array( count * views.length * 2 );
			if ( count > room.places || count > 2 ** 20 || items.length / 2 > room.queue ) throw new RangeError( `detail: ${ count } things in ${ views.length } views, more than there is room for` );
			for ( let v = 0, o = 0; v < views.length; v ++ ) for ( let i = 0; i < count; i ++ ) {

				items[ o ++ ] = i;
				items[ o ++ ] = words[ i * PLACE + 12 ] + v * 2 ** 27;

			}
			queue.writeBuffer( to.places, 0, places, 0, count * PLACE );
			queue.writeBuffer( to.queues[ 0 ], 0, items );
			queue.writeBuffer( to.most, 0, Uint32Array.of( room.queue, each, room.late, items.length / 2, count, 0, 0, 0 ) );

		}
		const data = new ArrayBuffer( ( WALK + views.length * VIEW ) * 4 ), w = new Float32Array( data ), u = new Uint32Array( data );
		u.set( [ room.queue, each, room.places, room.late, 2 * room.picks, go === 2 ? room.picks : 0, hiding ? go : 0 ] );
		w[ 7 ] = strays ?? this.motion.strays;
		views.forEach( ( { planes, eye, focal, limit, near = 0.05, flat = 0, sorts = false, behind, beneath }, v ) => {

			const o = WALK + v * VIEW;
			for ( let k = 0; k < 6; k ++ ) w.set( planes ? Array.from( { length: 4 }, ( _, i ) => planes[ k * 4 + i ] ) : [ 0, 0, 0, 1 ], o + k * 4 );
			w.set( [ eye[ 0 ], eye[ 1 ], eye[ 2 ], focal, limit, near, flat, behind?.deep ?? 0 ], o + 24 );
			if ( behind ) {

				w.set( behind.matrix, o + 32 );
				w.set( [ ...behind.wide, behind.by.width, behind.by.height ], o + 48 );

			}
			u[ o + 52 ] = behind?.layer ?? 0;
			if ( beneath ) w.set( [ beneath.cell, ...beneath.corner ], o + 53 );
			u[ o + 56 ] = sorts ? 1 : 0;

		} );
		queue.writeBuffer( uniform, 0, data );
		// (until a second go is asked for it has nothing to draw)
		if ( go < 2 ) encoder.clearBuffer( to.args[ 1 ] );
		const pass = encoder.beginComputePass( { label: 'walk' } ), { steps, motion } = this, { walk, again } = strays === undefined && motion.carries ? this.walks( motion.code, motion.carries ) : steps, around = { most: to.most, counts: to.counts, args };
		const walking = ( k: number ) => ( { walk: uniform, nodes: this.nodes, blocks: this.blocks, parts: this.parts, places: to.places, waiting: to.queues[ k ], next: to.queues[ 1 - k ], picks: to.picks, counts: to.counts, farthest: hiding?.texture ?? this.nothing, beneath: under ?? this.nothing, ...this.sways, ...motion.bindings } );
		if ( go < 2 ) steps.begin.run( pass, around, 1 );
		else {

			steps.resume.run( pass, around, 1 );
			again.runAsMany( pass, walking( 1 ), args );

		}
		for ( let k = 0; k < this.rounds; k ++ ) {

			steps.round.run( pass, around, 1 );
			walk.runAsMany( pass, walking( k & 1 ), args );

		}
		steps.finish.run( pass, around, 1 );
		pass.end();

	}

	/** Draws what one go picked for one of the views: `look` holds the matrix, where the eye is and where its picks begin (corners.wgsl, `Picks.begins`). The nearer has the larger depth. Without `ids` only the depth is drawn. */
	draw( pass: RenderPass, of: Picks, look: GpuBuffer | { buffer: GpuBuffer; offset: number; size: number }, ids: boolean, go: 1 | 2 = 1, view = 0, { depth, motion = this.motion, close = false }: How = {} ): void {

		const bindings = { look, blocks: this.blocks, places: of.places, picks: of.picks, corners: this.corners, triangles: this.triangles, sheets: this.sheets, ...motion.bindings };
		for ( const FULL of close ? [ 1 ] : [ 0, 1 ] ) {

			const { leaves } = motion, some = leaves !== undefined, moves = motion.code + ( motion.draws ?? plain ) + ( leaves ?? LEAVES_NOTHING ), key = JSON.stringify( [ ids, depth, FULL ] ) + moves;
			if ( ! this.drawn.has( key ) ) this.drawn.set( key, this.kit.render( 'draw blocks', format + moves + corners + draw, { constants: { FULL }, vertex: some ? 'vsPlaced' : 'vs', fragment: ids ? some ? 'fsPlaced' : 'fs' : null, targets: ids ? [ { format: 'r32uint' } ] : undefined, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater', ...depth } } ) );
			this.drawn.get( key )!.set( pass, bindings );
			pass.drawIndirect( of.args[ go - 1 ], 16 + 32 * view + 16 * FULL );

		}

	}

	/** Goes through the triangles that one go picked for one of the views (`Seen.sorts`). `look` as for `draw`, and in the last of its numbers the picture's width and, 16 bits higher, its height. `slope`: how much deeper than it lies a surface that slants is drawn, for one that throws a shadow. */
	sort( pass: ComputePass, of: Picks, look: GpuBuffer, to: Sorted, go: 1 | 2 = 1, view = 0, slope = 0 ): void {

		const args = of.args[ go - 1 ], at = 4 + 8 * VIEWS + view * 4;
		this.kit.compute( 'sort', ( to.ids ? nears : deeps ) + format + this.motion.code + corners + raster, 'main', { AT: at + 3, SLOPE: slope } )
			.runAsMany( pass, { look, blocks: this.blocks, places: of.places, picks: of.picks, corners: this.corners, triangles: this.triangles, sheets: this.sheets, nearest: to.pixels, many: args, large: to.large, draws: to.draws, ...this.motion.bindings }, args, at * 4 );

	}

	/** Draws what `sort` has left for the card, and puts what it drew itself among it. */
	drawSorted( pass: RenderPass, of: Picks, look: GpuBuffer, from: Sorted, bias = { depthBias: 0, depthBiasSlopeScale: 0 } ): void {

		const { kit } = this, depth = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' }, targets = from.ids ? [ { format: 'r32uint' } ] : [];
		kit.render( 'draw large', format + this.motion.code + corners + larges, { fragment: from.ids ? 'fs' : null, targets, depth: { ...depth, ...bias } } )
			.set( pass, { look, blocks: this.blocks, places: of.places, picks: of.picks, corners: this.corners, triangles: this.triangles, sheets: this.sheets, large: from.large, ...this.motion.bindings } );
		pass.drawIndirect( from.draws, 0 );
		kit.render( 'show pixels', shown, { fragment: from.ids ? 'both' : 'deep', targets, depth } ).set( pass, { look, nearest: from.pixels, deepest: from.pixels } );
		pass.draw( 3 );

	}

}

/** The pictures `draw` draws into. */
export function idTarget( kit: Kit, width: number, height: number ): { ids: GpuTexture; depth: GpuTexture; idView: GpuView; depthView: GpuView } {

	const ids = kit.texture( 'ids', 'r32uint', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED | TEXTURE.COPY_SRC ), depth = kit.texture( 'depth', 'depth32float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );
	return { ids, depth, idView: ids.createView(), depthView: depth.createView() };

}
