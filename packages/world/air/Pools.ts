// The sea of clouds: mist that fills the hollows of the land as water would, with bands of it at the sides of mountains.
//
// It is told in four steps, each cheaper to ask than the last is to work out. `grow`, once for a world, finds where such mist would gather:
// low land with high land about it. `lay`, with each picture, works out one map of how high it stands now, which every shader that has to
// know of it reads ( pools.wgsl ): so the ground under it lies in its shade and the air under it is dim. `look` follows the eye's way
// through it in a picture of half as many lines ( poolsseen.wgsl ), `settle` gathers that from picture to picture, and heaven.wgsl lays it
// over the land and the sky. How much of it there is follows from the sky alone ( render/heavens/Pooled.ts ).
import { shadersOf } from '../../render/clouds/index.ts';
import { BUFFER, Sizes, TEXTURE, type Bindings, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { SHADERS, type Pooled } from '../../render/heavens/index.ts';
import { MAP } from '../land/format.ts';
import { AIR_OF } from './Airs.ts';
import frame from '../picture/frame.wgsl?raw';
import grain from './poolsgrain.wgsl?raw';
import evened from './poolsgrainevened.wgsl?raw';
import lie from './poolslie.wgsl?raw';
import seen from './poolsseen.wgsl?raw';
import code from './pools.wgsl?raw';

/** what a shader that asks for its shade begins with */
export const POOLS = code;

/** the texels along the map of where it gathers, and along the one of how high it stands; along the block of noise */
const LIES = 512, STANDS = 1024, GRAINS = 128, GRAIN_LEVELS = 8;
/** the map of how high it stands is worked out anew in so many pictures, a strip in each: it drifts a few metres in a second, over texels many times as wide */
const STRIPS = 4;
/** s: where so many have gone by at once it is another sky, and all of the map is due */
const LONG = 0.5;
/** m that it reaches over the lowest land of a place at the most ( poolslie.wgsl ) */
const REACHES = 2100;
/** the picture of it has so many times the lines of what stands before it, but no more than so many */
const LINES = 0.5, MOST = 675;
/** m: a land no wider than this has no hollows of its own, and none of it */
const SMALL = 4000;
/** how much of it is left close to the eye */
const CLOSE = 0.3;

interface Seen { fresh: GpuTexture; fresh_far: GpuTexture; light: GpuTexture[]; far: GpuTexture[] }
/** One of the passes of a picture ( World.ts `run` ). */
export type Runs = ( name: string, code: readonly string[], bindings: Bindings, x: number, y: number, z?: number, entry?: string ) => void;

export class Pools {

	private readonly numbers: GpuBuffer;
	private readonly stands: GpuTexture;
	private readonly smooth: GpuSampler;
	private readonly rolling: GpuSampler;
	private readonly grains: GpuTexture;
	private readonly gathers: GpuTexture;
	private readonly highest: number;
	/** a picture of it where there is none */
	private readonly none: GpuTexture;
	private readonly seen = new Sizes<Seen>( ( { fresh, fresh_far, light, far } ) => [ fresh, fresh_far, ...light, ...far ].forEach( ( one ) => one.destroy() ) );
	/** the last picture of it, whatever size that had */
	private last: { light: GpuTexture; far: GpuTexture } | null = null;
	private much: Pooled = { much: 0, bands: 0, thick: 1 };
	/** which strip of the map comes next, and the second of the last one; none of it is there yet */
	private strip = 0;
	private second = - Infinity;

	/** `heights`: how high the land lies, MAP by MAP ( and `height`, the same as numbers ), `side` metres wide; `sea`: its level. */
	constructor( private readonly kit: Kit, private readonly heights: GpuTexture, height: Float32Array, private readonly side: number, private readonly sea: number ) {

		this.numbers = kit.buffer( 'pools', 48, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.stands = kit.texture( 'pools, how high', 'rgba16float', [ STANDS, STANDS ] );
		this.smooth = kit.sampler( 'pools, smooth', true );
		this.rolling = kit.sampler( 'pools, rolling', true, 'repeat', 'repeat' );
		this.grains = kit.texture( 'pools, grain', 'rgba8unorm', [ GRAINS, GRAINS, GRAINS ], undefined, '3d', GRAIN_LEVELS );
		this.none = kit.texture( 'pools, none', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		kit.device.queue.writeTexture( { texture: this.none }, Uint16Array.of( 0, 0, 0, 0x3c00 ), { bytesPerRow: 8 }, [ 1, 1 ] );
		// ( the highest hollow there is: nothing of it lies higher than so far over that )
		const blocks = 32, wide = MAP / blocks;
		let highest = sea;
		for ( let b = 0; b < blocks * blocks; b ++ ) {

			let low = Infinity;
			for ( let j = 0; j < wide; j += 2 ) for ( let i = 0; i < wide; i += 2 ) low = Math.min( low, height[ ( Math.floor( b / blocks ) * wide + j ) * MAP + b % blocks * wide + i ] );
			highest = Math.max( highest, low );

		}
		this.highest = highest + REACHES;
		this.gathers = this.grow();

	}

	/** Where it gathers. */
	private grow(): GpuTexture {

		const { kit, heights, grains } = this, places = [ 0, 1 ].map( ( k ) => kit.texture( `pools, where ${ k }`, 'rgba16float', [ LIES, LIES ] ) ), B = kit.uniform( 'pools, grain', Uint32Array.of( GRAINS, 11, 0, 0 ) ), level = ( k: number ) => ( { texture: grains, view: grains.createView( { baseMipLevel: k, mipLevelCount: 1 } ) } );
		this.tell( 0, { much: 0, bands: 0, thick: 1 } );
		kit.computing( 'pools, grain', ( pass ) => kit.compute( 'pools, grain', [ shadersOf( SHADERS )( 'noise.wgsl' ), grain ], 'grain' ).run( pass, { B, grain_out: level( 0 ) }, GRAINS / 4, GRAINS / 4, GRAINS / 4 ) );
		for ( let k = 1; k < GRAIN_LEVELS; k ++ ) kit.computing( 'pools, grain evened', ( pass ) => kit.compute( 'pools, grain evened', evened, 'even' ).run( pass, { larger: level( k - 1 ), smaller: level( k ) }, ...[ 0, 1, 2 ].map( () => Math.ceil( ( GRAINS >> k ) / 4 ) ) as [ number, number, number ] ) );
		for ( const [ k, entry ] of [ 'begin', 'gather_x', 'gather_y', 'smooth_x', 'smooth_y' ].entries() ) kit.computing( `pools, ${ entry }`, ( pass ) => kit.compute( `pools, ${ entry }`, [ frame, code, AIR_OF, lie ], entry ).run( pass, { pools: this.numbers, land: heights, from_: places[ ( k + 1 ) % 2 ], into: places[ k % 2 ] }, LIES / 8, LIES / 8 ) );
		B.destroy();
		places[ 1 ].destroy();
		return places[ 0 ];

	}

	private tell( time: number, { much, bands, thick }: Pooled ): void {

		this.kit.device.queue.writeBuffer( this.numbers, 0, Float32Array.of( much, time, this.highest, CLOSE, this.side, this.sea, bands, thick, this.strip * STANDS / STRIPS, 0, 0, 0 ) );

	}

	/** What makes it uneven, for whoever else makes clouds of anything. */
	get grain(): Bindings { return { grains: this.grains, rolling_: this.rolling }; }

	/** What the eye saw of it in the last picture ( land/unseen.wgsl ). */
	get had(): Bindings { return { had_pools: this.last?.light ?? this.none, had_pools_far: this.last?.far ?? this.none }; }

	/** What a shader that asks for its shade is given. */
	get lies(): Bindings { return { pools: this.numbers, pooled: this.stands, pools_by: this.smooth }; }

	/** How it lies at a second. `airs`: of whose air there is how much where, for not all places have as much of it ( Airs.ts ). */
	lay( pass: ComputePass, frames: GpuBuffer, time: number, much: Pooled, airs: Bindings ): void {

		const had = this.some, gone = time - this.second, whole = ! had || gone < 0 || gone > LONG;
		this.much = this.side > SMALL ? much : { ...much, much: 0, bands: 0 };
		this.strip = whole ? 0 : ( this.strip + 1 ) % STRIPS;
		this.second = time;
		this.tell( time, this.much );
		if ( ! this.some ) return;
		this.kit.compute( 'pools, lay', [ frame, code, AIR_OF, lie ], 'lay' ).run( pass, { ...airs, ...this.grain, frame: frames, pools: this.numbers, pools_by: this.smooth, from_: this.gathers, into: this.stands }, STANDS / 8, STANDS / 8 / ( whole ? 1 : STRIPS ) );

	}

	/** As the eye sees it: `asks` is what such a shader begins with ( aloft.wgsl, frame.wgsl, pools.wgsl, shadows.wgsl ). What heaven.wgsl needs of it. */
	look( run: Runs, asks: readonly string[], fronts: GpuTexture, fog: GpuTexture, turn: number ): Bindings {

		const { kit, none } = this;
		if ( ! this.some ) { this.last = null; return { pools_seen: none, pools_far: none }; }
		const high = Math.min( MOST, Math.ceil( fronts.height * LINES ) ), wide = Math.ceil( fronts.width * high / fronts.height );
		const texture = ( name: string ): GpuTexture => kit.texture( name, 'rgba16float', [ wide, high ] ), t = this.seen.take( wide, high, () => ( { fresh: texture( 'pools, fresh' ), fresh_far: texture( 'pools, how far' ), light: [ 0, 1 ].map( ( k ) => texture( `pools, seen ${ k }` ) ), far: [ 0, 1 ].map( ( k ) => texture( `pools, seen how far ${ k }` ) ) } ) );
		const now = t.light[ turn % 2 ] === this.last?.light ? ( turn + 1 ) % 2 : turn % 2, light = t.light[ now ], far = t.far[ now ], had = this.last ?? { light: t.light[ 1 - now ], far: t.far[ 1 - now ] }, whole = [ Math.ceil( wide / 8 ), Math.ceil( high / 8 ) ] as const;
		run( 'pools, look', [ ...asks, seen ], { fronts, fog, grains: this.grains, rolling_: this.rolling, into: t.fresh, into_far: t.fresh_far }, Math.ceil( wide / 16 ), Math.ceil( high / 16 ), 1, 'look' );
		run( 'pools, settle', [ ...asks, seen ], { fronts, fresh: t.fresh, fresh_far: t.fresh_far, last: had.light, last_far: had.far, into: light, into_far: far }, ...whole, 1, 'settle' );
		this.last = { light, far };
		return { pools_seen: light, pools_far: far };

	}

	/** Whether there is any of it. */
	private get some(): boolean { return this.much.much > 0; }

}
