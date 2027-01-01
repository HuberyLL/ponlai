// A picture of the clouds that goes on from frame to frame (sight.wgsl): each frame looks at a few of its texels, and what the last frames saw is
// carried along with the wind and with the camera. It may take another size at any time: the last picture, in the old size, is carried over into the
// new one as from any frame to the next.
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { Sizes } from '../detail/Sizes.ts';
import type { Round, View } from './Lists.ts';
import { shader } from './shaders.ts';
import type { CloudPicture } from './Steady.ts';

type V3 = readonly [ number, number, number ];
const SIDE = 4, FEW = 4, WORDS = 80;
/** s in which what a look saw of a stroke of lightning comes to count for a third. */
const BURNS = 0.4;
/** Texels a side of the squares that are told how deep the picture lies there (covers.wgsl). */
const SQUARE = 8;
/** Texels a side that share one way through the air, at least, and how many such ways there are down a picture, at most: the clouds' shade in the air is as soft in a fine picture as in a coarse one. And slices of a way (veil.wgsl). */
const PART = 8, WAYS = 88, SLICES = 32;

/** The share of the looks' news by which the whole picture goes with them, and of what one way through the air finds, each by a round of looks (fuse.wgsl, veil.wgsl). Rounds are counted up to so many. */
const NEW = 0.15, ROUNDS = 1024;
/** How many times in a round each way through the air is gone through: it takes dozens of steps, and the clouds' shade goes slowly. */
const TURNS = 2;
/** s: so far ahead of a camera that turns or flies it asks for what will come into sight; how many looks do that, as a share of the tiles; and how many of one that gets farther than so many metres in that time: out of a cloud it finds a whole sky that it knew nothing of. */
const AHEAD = 0.75, COMES = 1 / 32, FLIES = 1 / 10, FAR = 60;

export interface SightOptions {
	/** how long a step of its looks is, and how long it counts when it picks how fine a shape it asks for: 1 for the finest picture */
	fine?: number;
	coarse?: number;
	/** s in which what a look saw comes to count for a third */
	lasts?: number;
	/** so many looks there may be beside one for every tile, as a share of the tiles */
	more?: number;
	/** how many work at it at once, 64 looks each */
	groups?: number;
	/** a round of its looks takes so many of all the work; and it looks only when so much of one has come together, for each picture costs it something, however few its looks: what no eye sees may come late */
	every?: number;
	least?: number;
	/** other values for the numbers that glance.wgsl may be given, and fuse.wgsl */
	constants?: Record<string, number>;
	joins?: Record<string, number>;
}
/** What goes on between two frames: s; m that each air went, and that folds rise in it; how much brighter the last one's light is in the units of now; which stroke of lightning burns or is about to. */
export interface Between { seconds: number; moved: readonly V3[]; gain: number; stroke?: Struck }
/** `id`: over 0; its middle, and how far round that the clouds are lit by it, m */
export interface Struck { id: number; at: V3; round: number }
/** What a stroke of lightning needs beside: for each look the light it brings the clouds, and the pictures of that; and in their place next to nothing while there is none. */
interface Flashes { looks: GpuBuffer; pictures: readonly GpuTexture[]; gleam: GpuTexture }
/** What stands before the sky, in a picture of any size: how deep it lies, `near` metres over how far off it is along the way the camera looks, 0 where nothing stands. `foot`: m over the sea, under which there is no cloud. `reach`: beside what is seen of the sky so many squares of eight by eight texels are looked at too: 1 at least. `far`: m, how far off it may hide a cloud: whoever asks the picture what stands before farther things needs it there. */
export interface Before { depth: GpuTexture; near: number; foot: number; reach: number; far: number }
/** A picture that tells apart what the clouds' shade leaves of the clear air's own light. */
export interface Sighted extends CloudPicture { kept: GpuTexture }

/** Where a picture will be in a little while if the camera goes on as it did since the last one: which way it looks, and, the fourth of each three, how far its eye will have gone; null if it stands still. */
function going( view: View | Round, last: View | Round, seconds: number ): number[] | null {

	if ( 'round' in view || 'round' in last || seconds <= 0 ) return null;
	const sides = [ 'right', 'up', 'ahead' ] as const, turned = sides.map( ( k ) => view[ k ].map( ( v, c ) => v - last[ k ][ c ] ) ), gone = view.eye.map( ( v, c ) => ( v - last.eye[ c ] ) * AHEAD / seconds ), flies = Math.hypot( ...gone ) > FAR;
	return flies || turned.flat().some( ( v ) => Math.abs( v ) > 1e-6 ) ? sides.flatMap( ( k, n ) => [ ...view[ k ].map( ( v, c ) => v + turned[ n ][ c ] * AHEAD / seconds ), flies ? gone[ n ] : 0 ] ) : null;

}

/** The ways on which an eye sees what a stroke lights: the middle one, and the cosine of how far from it the others lie; - 1: all. */
function cone( { at, round }: Struck, eye: V3 ): number[] {

	const off = at.map( ( v, c ) => v - eye[ c ] ), far = Math.hypot( ...off );
	return far > round ? [ ...off.map( ( v ) => v / far ), Math.sqrt( 1 - ( round / far ) ** 2 ) ] : [ 0, 0, 1, - 1 ];

}

/** All that is as large as a picture. */
interface Sized {
	size: readonly [ number, number ];
	tiles: readonly [ number, number ];
	squares: readonly [ number, number ];
	columns: readonly [ number, number ];
	most: number;
	pictures: readonly Sighted[];
	shots: GpuBuffer;
	rays: GpuBuffer;
	crowded: GpuBuffer;
	/** how deep what stands before the sky lies in every square of eight by eight, and how much of that is open */
	covers: GpuBuffer;
	/** how much more the looks of every tile found than the picture had, and what of that is added to it */
	news: GpuBuffer;
	shifts: readonly GpuTexture[];
	veils: readonly GpuTexture[];
	flashes: Flashes | null;
}
const flashing = ( { looks, gleam, pictures }: Flashes ): ( GpuBuffer | GpuTexture )[] => [ looks, gleam, ...pictures ];
const allOf = ( { shots, rays, crowded, covers, news, shifts, pictures, veils, flashes }: Sized ): ( GpuBuffer | GpuTexture )[] => [ shots, rays, crowded, covers, news, ...shifts, ...pictures.flatMap( ( p ) => [ p.light, p.far, p.kept ] ), ...veils, ...flashes ? flashing( flashes ) : [] ];

export class Sight {

	private readonly sizes = new Sizes<Sized>( ( one ) => { for ( const it of allOf( one ) ) it.destroy(); } );
	/** what this frame's picture is made in, and what the last one's was: the same but where it has taken another size */
	private here: Sized;
	private from: Sized;
	private readonly E: GpuBuffer;
	private readonly C: GpuBuffer;
	/** whether anything stood before the sky in this frame */
	/** What stands before the sky in this picture, if anything does. */
	private front: GpuTexture | null = null;
	private readonly numbers = new ArrayBuffer( WORDS * 4 );
	private before: View | Round | null = null;
	private turn = 0;
	/** how many rounds of looks it went through, one at every tile in each */
	private round = 0;
	/** whether what its looks found new goes into the whole picture now, and whether it did the last time */
	private agrees = false;
	private agreed = true;
	/** in how many frames it has looked, and how many rounds of looks are through */
	looked = 0;
	through = 0;
	private stroke = 0;
	/** what went on since it looked last */
	private owed: { share: number; seconds: number; gain: number; moved: V3[] } = { share: 0, seconds: 0, gain: 1, moved: [] };
	private readonly none: Flashes;
	/** what stands before a sky that is free */
	private readonly nothing: GpuTexture;

	constructor( private readonly kit: Kit, /** px; another one counts from the next frame on */ public size: readonly [ number, number ], private readonly options: SightOptions = {} ) {

		this.E = kit.buffer( 'clouds, sight', WORDS * 4, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.C = kit.buffer( 'clouds, what covers them', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.here = this.from = this.sized();
		this.none = this.flashing( [ 1, 1 ], 1, [ 1, 1, 1 ] );
		this.nothing = kit.texture( 'clouds, nothing before them', 'depth32float', [ 1, 1 ], TEXTURE.SAMPLED );

	}

	/** All that is as large as the picture, for the size it has now. */
	private sized(): Sized {

		const { kit, size, options } = this;
		return this.sizes.take( size[ 0 ], size[ 1 ], () => {

			const usage = TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, tiles = [ Math.ceil( size[ 0 ] / SIDE ), Math.ceil( size[ 1 ] / SIDE ) ] as const, over = ( side: number ) => [ Math.ceil( size[ 0 ] / side ), Math.ceil( size[ 1 ] / side ) ] as const, squares = over( SQUARE ), columns = over( Math.max( PART, Math.ceil( size[ 1 ] / WAYS ) ) ), all = tiles[ 0 ] * tiles[ 1 ], most = Math.ceil( all * ( options.more ?? 1.5 ) );
			return {
				size, tiles, squares, columns, most, flashes: null,
				pictures: [ 0, 1 ].map( () => ( { light: kit.texture( 'clouds, seen', 'rgba16float', size, usage ), far: kit.texture( 'clouds, how far', 'rgba16float', size, usage ), kept: kit.texture( 'clouds, clear air left', 'rgba16float', size, usage ) } ) ),
				shots: kit.buffer( 'clouds, looks', all * FEW * 16 ),
				rays: kit.buffer( 'clouds, where to look', ( 2 + most ) * 4 ),
				crowded: kit.buffer( 'clouds, where to look more', all * 4 ),
				covers: kit.buffer( 'clouds, how deep it lies before them', squares[ 0 ] * squares[ 1 ] * 8 ),
				news: kit.buffer( 'clouds, what is new', all * 64 ),
				shifts: [ 0, 1, 2 ].map( () => kit.texture( 'clouds, how that shifts it', 'rgba16float', tiles, TEXTURE.SAMPLED | TEXTURE.STORAGE ) ),
				veils: [ 0, 1 ].map( () => kit.texture( 'clouds, shade in the air', 'rgba16float', [ ...columns, 2 * SLICES ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' ) ),
			};

		} );

	}

	private flashing( size: readonly [ number, number ], looks: number, air: readonly [ number, number, number ] ): Flashes {

		return { looks: this.kit.buffer( 'clouds, looks at a stroke', looks * 8 ), pictures: [ 0, 1 ].map( () => this.kit.texture( 'clouds, a stroke seen', 'rgba16float', size, TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC ) ), gleam: this.kit.texture( 'clouds, a stroke in the air', 'rgba16float', air, TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' ) };

	}

	/** The next frame's numbers. `top`: m, over which there is no cloud; `goes`: how much of a round of all the work goes by. Tells whether it looks in this one. */
	set( view: View | Round, { stroke: struck, ...now }: Between, top: number, goes = 1 ): boolean {

		const { owed, options: { every = 1, least = 0 } } = this, stroke = struck?.id ?? 0;
		owed.share += goes / every;
		owed.seconds += now.seconds;
		owed.gain *= now.gain;
		owed.moved = now.moved.map( ( m, k ) => m.map( ( v, c ) => v + ( owed.moved[ k ]?.[ c ] ?? 0 ) ) as unknown as V3 );
		if ( this.before && owed.share < least - 1e-6 ) return false;
		const { seconds, gain, moved } = owed, share = Math.min( owed.share, 1 );
		this.owed = { share: 0, seconds: 0, gain: 1, moved: [] };

		this.from = this.here;
		this.here = this.sized();
		const { here: { size, tiles, columns, most }, from, options: { fine = 1, coarse = 1, lasts = 1.2 }, numbers } = this, f = new Float32Array( numbers ), u = new Uint32Array( numbers ), ways = ( v: View | Round ) => 'round' in v ? [ 0, 0, 0, 0, 0, 0, 0, 0, ...v.toward ?? [ 0, 0 ], 0, 1 ] : [ ...v.right, 0, ...v.up, 0, ...v.ahead, 0 ], last = this.before ?? view;
		f.set( [ ...ways( view ), ...ways( last ), ...view.eye, 0, ...last.eye, 0, ...moved.flatMap( ( m ) => [ ...m, 0 ] ) ] );
		u.set( [ ...size, ...tiles, ++ this.looked, most ], 44 );
		const soon = going( view, last, seconds );
		if ( soon ) f.set( soon, 56 );
		const flies = !! soon && [ 3, 7, 11 ].some( ( k ) => soon[ k ] !== 0 );
		u[ 68 ] = soon ? Math.ceil( tiles[ 0 ] * tiles[ 1 ] * ( flies ? FLIES : COMES ) * share ) : 0;
		u.set( from.size, 70 );
		const stays = ( s: number ): number => this.before ? Math.exp( - seconds / s ) : 0;
		f.set( [ stays( lasts ), gain, fine, coarse, top, stroke === this.stroke ? stays( BURNS ) : 0 ], 50 );
		f[ 69 ] = seconds;
		this.stroke = stroke;
		const to = this.round + share;
		[ this.agreed, this.agrees ] = [ this.agrees || ! this.before, Math.floor( to ) > Math.floor( this.round ) ];
		f.set( [ this.round, to, 1 - ( 1 - NEW ) ** Math.max( share, 1 / TURNS ) ], 72 );
		u[ 75 ] = ( this.agreed ? 1 : 0 ) | ( this.agrees ? 2 : 0 );
		if ( this.agrees ) this.through ++;
		this.round = to % ROUNDS;
		if ( struck ) f.set( cone( struck, view.eye ), 76 );
		if ( stroke > 0 ) this.here.flashes ??= this.flashing( size, tiles[ 0 ] * tiles[ 1 ] * FEW, [ ...columns, SLICES ] );
		this.kit.device.queue.writeBuffer( this.E, 0, numbers );
		this.before = view;
		this.turn ^= 1;
		return true;

	}

	/** What a frame wipes before it begins: how many looks there are. */
	get wiped(): GpuBuffer {

		return this.here.rays;

	}

	/** The clouds' shade in the air before them, for every way of the picture. */
	veil( pass: ComputePass, around: Bindings, constants: Record<string, number> ): void {

		const { kit, E, turn, here: { veils, columns }, from } = this;
		kit.compute( 'clouds, veil', shader( 'veil.wgsl' ), 'veil', { ...constants, TURNS } ).run( pass, { ...around, E, veil0: from.veils[ turn ^ 1 ], veil_out: veils[ turn ], gleam_out: this.now.gleam }, Math.ceil( columns[ 0 ] / 8 ), Math.ceil( columns[ 1 ] / 8 ) );

	}

	/** Which texels to look at, and the looks. `around`: all that they need of the clouds; `before`: what stands before the sky, where none is needed. */
	look( pass: ComputePass, around: Bindings, constants: Record<string, number>, before?: Before ): void {

		const { kit, E, C, here: { rays, crowded, covers, shots, tiles, squares, veils }, options: { groups = 512, constants: own } } = this, flashes = this.now.looks, far0 = this.from.pictures[ this.turn ^ 1 ].far, COVERED = before ? 1 : 0;
		this.front = before?.depth ?? null;
		if ( before ) {

			const f = new Float32Array( [ before.foot, before.near, 0, before.far ] );
			new Int32Array( f.buffer )[ 2 ] = before.reach;
			kit.device.queue.writeBuffer( C, 0, f );
			kit.compute( 'clouds, covers', shader( 'covers.wgsl' ), 'covers' ).run( pass, { E, depths: before.depth, covers_out: covers }, Math.ceil( squares[ 0 ] / 8 ), Math.ceil( squares[ 1 ] / 8 ) );

		}
		kit.compute( 'clouds, pick', shader( 'pick.wgsl' ), 'pick', { COVERED, ...this.stroke > 0 ? { STRUCK: 1 } : {} } ).run( pass, { E, C, rays, crowded, shots, covers, far0, before: before?.depth ?? this.nothing }, Math.ceil( tiles[ 0 ] / 8 ), Math.ceil( tiles[ 1 ] / 8 ) );
		kit.compute( 'clouds, glance', shader( 'glance.wgsl' ), 'glance', { BARE_TOO: 0, COVERED, ...constants, ...own } ).run( pass, { ...around, E, rays, shots, flashes, veil: veils[ this.turn ], gleam: this.now.gleam }, groups );

	}

	/** Holds them against the picture, and puts them into it. */
	fuse( pass: ComputePass, smooth_: Bindings[ string ] ): void {

		const { kit, E, C, front, here: { crowded, shots, news, shifts, size, tiles, pictures }, from, turn, options: { joins = {} } } = this, COVERED = front ? 1 : 0, was = from.pictures[ turn ^ 1 ], now = pictures[ turn ], { looks: flashes, pictures: lit } = this.now, { pictures: lit0 } = this.flashesOf( from );
		const held = { E, C, before: front ?? this.nothing, crowded, shots, smooth_, light0: was.light, far0: was.far, kept0: was.kept }, [ shift, shift_kept, shift_far ] = shifts, across = [ Math.ceil( tiles[ 0 ] / 8 ), Math.ceil( tiles[ 1 ] / 8 ) ] as const;
		kit.compute( 'clouds, compare', shader( 'fuse.wgsl' ), 'compare', { COVERED } ).run( pass, { ...held, news }, ...across );
		if ( this.agrees ) kit.compute( 'clouds, agree', shader( 'fuse.wgsl' ), 'agree' ).run( pass, { E, news, shift_out: shift, shift_kept_out: shift_kept, shift_far_out: shift_far }, ...across );
		kit.compute( 'clouds, fuse', shader( 'fuse.wgsl' ), 'fuse', { COVERED, ...this.stroke > 0 ? { STRUCK: 1 } : {}, ...joins } ).run( pass, { ...held, flashes, shift, shift_kept, shift_far, flash0: lit0[ turn ^ 1 ], light_out: now.light, far_out: now.far, kept_out: now.kept, flash_out: lit[ turn ] }, Math.ceil( size[ 0 ] / 8 ), Math.ceil( size[ 1 ] / 8 ) );

	}

	/** Has the steps made that a stroke of lightning needs, in a pass that nobody sends. */
	foresees( pass: ComputePass, around: Bindings, constants: Record<string, number>, smooth_: Bindings[ string ], before?: Before ): void {

		const { stroke } = this, struck = { ...constants, STRUCK: 1 };
		this.stroke = 1;
		this.veil( pass, around, struck );
		this.look( pass, around, struck, before );
		this.fuse( pass, smooth_ );
		this.stroke = stroke;

	}

	/** The clouds' light and what is left of what stands beyond the air; how far they are, km, how much they hide, how much is known; and what is left of the clear air's own light, by colour. */
	get seen(): Sighted {

		return this.here.pictures[ this.turn ];

	}

	/** The same of the frame before, whatever size that had. */
	get had(): Sighted {

		return this.from.pictures[ this.turn ^ 1 ];

	}

	/** The clouds' shade in the air before them (before.wgsl). */
	get shade(): GpuTexture {

		return this.here.veils[ this.turn ];

	}

	/** What the clouds make of the stroke of lightning that burns, as if it did at its full strength; null if there is none. */
	get flash(): GpuTexture | null {

		return this.stroke > 0 ? this.now.pictures[ this.turn ] : null;

	}

	private get now(): Flashes {

		return this.flashesOf( this.here );

	}

	private flashesOf( { flashes }: Sized ): Flashes {

		return this.stroke > 0 && flashes ? flashes : this.none;

	}

	destroy(): void {

		this.sizes.clear();
		for ( const one of [ this.E, this.C, this.nothing, ...flashing( this.none ) ] ) one.destroy();

	}

}
