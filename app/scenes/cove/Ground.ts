// The stand-in ground of the cove, a field of heights with its colours (the lab's beds.py): it only shows what the water does with a
// ground under it. The ground's own conversation makes the real one.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type RenderPass } from '../../../packages/render/detail/index.ts';
import type { Vec } from '../../../packages/render/light/index.ts';
import { level, NEARER, pour, pyramid, wide, type Block, type Drawer, type Given, type SkyOverWater, type Heights, type Kernels, type SeenAs, type Shade, type StandingBy, type WaterKind, type Work } from '../../../packages/render/sea/index.ts';

/** What a bed's file tells; its numbers follow in another, the heights and then the colours in half floats, four to a cell. */
interface BedFile { corner: [ number, number ]; cell: number; cells: [ number, number ] }

export class Bed implements Heights {

	private constructor( readonly corner: [ number, number ], readonly cell: number, readonly cells: [ number, number ], readonly heights: Heights[ 'heights' ], readonly low: number, readonly tall: number, readonly colours: GpuTexture ) {}

	static async load( { kit }: Kernels, address: string, name: string ): Promise<Bed> {

		const { corner, cell, cells } = await fetch( `${ address }beds/${ name }.json` ).then( ( r ) => r.json() as Promise<BedFile> ), data = await fetch( `${ address }beds/${ name }.bin` ).then( ( r ) => r.arrayBuffer() );
		const count = cells[ 0 ] * cells[ 1 ], z = new Float32Array( data, 0, count ), heights = kit.buffer( 'ground heights', z.byteLength, BUFFER.STORAGE | BUFFER.COPY_DST ), colours = kit.texture( 'ground colours', 'rgba16float', cells, TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		pour( kit, heights, z );
		kit.device.queue.writeTexture( { texture: colours }, new Uint16Array( data, count * 4, count * 4 ), { bytesPerRow: cells[ 0 ] * 8 }, cells );
		return new Bed( corner, cell, cells, heights, z.reduce( ( a, b ) => Math.min( a, b ) ), z.reduce( ( a, b ) => Math.max( a, b ) ), colours );

	}

}

/** In how many ways round a cell looks for its light, and how often it passes from one to the next. */
const ROUND = 48, TIMES = 2;

/** The light on a bed and on the water over it: what of the sun and of the sky gets to them past each other and past themselves, and what they send to each other (relief.wgsl). */
export class Relief {

	/** the sun and the open sky, for the ground, the water and what lies in it */
	readonly shade: Shade & { land: { around: GpuTexture; upward: GpuTexture } };
	private readonly sunny: GpuBuffer;
	private readonly got: GpuBuffer;
	private readonly levels: number;
	private readonly numbers: Block;
	private readonly none: GpuTexture;
	private readonly clean: GpuTexture;
	private readonly crown: GpuBuffer;

	constructor( private readonly kernels: Kernels, private readonly bed: Bed, private readonly heaven: SkyOverWater, { absorb, over = [ 0.46, 0.49, 0.59 ], white = [ 0.86, 0.88, 0.89 ], milk = [ 0.05, 0.3, 0.36 ] }: WaterKind, deep: Vec, still = 0 ) {

		const { kit } = kernels, { corner, cell, cells } = bed, count = cells[ 0 ] * cells[ 1 ], usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		this.levels = Math.max( Math.floor( Math.log2( Math.min( ...cells ) ) ) - 2, 1 );
		this.shade = {
			map: kit.texture( 'shade of the ground', 'rgba16float', cells, usage ), corner, side: [ cells[ 0 ] * cell, cells[ 1 ] * cell ],
			land: { around: kit.texture( 'light round the ground', 'rgba16float', cells, usage ), upward: pyramid( kit, 'light from the ground', 'rgba16float', cells, usage, this.levels ) },
		};
		this.sunny = kit.buffer( 'sun on the ground', count * 16 );
		this.got = kit.buffer( 'light on the ground', count * 16 );
		this.crown = kit.buffer( 'highest of all', 4 );
		this.none = kit.texture( 'no foam', 'rgba16float', [ 1, 1, 2 ], TEXTURE.SAMPLED );
		this.clean = kit.texture( 'no mist', 'rgba16float', [ 1, 1, 1 ], TEXTURE.SAMPLED, '3d' );
		this.numbers = { corner, cell, level: still, cells, toward: [ ...heaven.toward, 0.265 * Math.PI / 180 ], sunlight: [ ...heaven.sun, 2 * Math.PI / ROUND ], deep: [ ...deep, 0 ], absorb: [ ...absorb, 0 ], over: [ ...wide( over ), 0 ], white: [ ...wide( white ), 0 ], milk: [ ...wide( milk ), 0 ] };

	}

	/** The land's own shadow, on itself and on the water over it, a point for each cell (WaterSheet.water): what the light in the mist asks for. */
	cast( work: Work, water: GpuBuffer ): this {

		work.clear( this.got ).clear( this.crown );
		for ( const entry of [ 'crowned', 'sun' ] ) this.run( work, entry, { water } );
		return this.tell( work, { water } );

	}

	private run( work: Work, entry: string, given: Given ): void {

		const { kernels, bed: { cells, heights }, heaven: { map: sky, smooth: smooth_round }, sunny, got, crown, numbers } = this;
		work.run( kernels.kernel( 'relief.wgsl', entry ), { P: { ...numbers, first: 1, way: [ 1, 0 ] }, heights, crown, sunny, got, sky, smooth_round, ...given }, cells[ 0 ] / 8, cells[ 1 ] / 8 );

	}

	private tell( work: Work, given: Given ): this {

		const { map, land: { around } } = this.shade;
		this.run( work, 'lay', { ...given, into: map, into_round: around } );
		return this;

	}

	/** All the light after `cast`, with this foam on the water (Foam.ts `Cover.given`) and this mist in the air (Flying.shading). */
	lay( work: Work, water: GpuBuffer, mist: Given = { M: { corner: [ 0, 0, 0, 0 ] }, crossed: this.clean, aside: this.clean }, foam: Given = { T: { field: new Array( 16 ).fill( 0 ), n: [ 1, 1 ], fields: 0, levels: 1 }, cover: this.none } ): this {

		const { kernels, bed: { cells, colours }, shade: { land: { upward } }, numbers } = this;
		for ( let time = 0; time <= TIMES; time ++ ) {

			this.run( work, 'back', { water, colours, into_upward: level( upward, 0, '2d' ), ...foam, ...mist } );
			for ( let l = 1; l < this.levels; l ++ ) work.run( kernels.kernel( 'sky.wgsl', 'halve' ), { large: level( upward, l - 1, '2d' ), into: level( upward, l, '2d' ) }, ( cells[ 0 ] >> l ) / 8 + 1, ( cells[ 1 ] >> l ) / 8 + 1 );
			if ( time === TIMES ) break;
			work.clear( this.got );
			for ( let i = 0; i < ROUND; i ++ ) {

				// (each way starts elsewhere, so that no ring round a rock is looked past by all of them)
				const a = 2 * Math.PI * ( i + 0.5 ) / ROUND;
				this.run( work, 'gather', { P: { ...numbers, first: 1 + 0.3 * ( ( i * 0.6180339887 ) % 1 ), way: [ Math.cos( a ), Math.sin( a ) ] }, water, upward } );

			}

		}
		return this.tell( work, { water } );

	}

	destroy(): void {

		for ( const thing of [ this.shade.map, this.shade.land.around, this.shade.land.upward, this.sunny, this.got, this.crown, this.none, this.clean ] ) thing.destroy();

	}

}

/** What shines on the ground at night: how bright, how much of the ground it covers, how large its patches and its single plants are, metres. */
export type Vines = readonly [ bright: number, covers: number, patch: number, plant: number ];

export class Ground implements StandingBy {

	readonly seen: readonly SeenAs[] = [ 'standing', 'twin', 'sunken' ];
	readonly low: number;

	/** what the water leaves on the ground (Surf.left) */
	private readonly left: Given;

	/** `below`: what lights things in the water (WaterDepths.given). */
	constructor( private readonly kernels: Kernels, private readonly bed: Bed, private readonly heaven: SkyOverWater, private readonly below: Given, left?: Given, private readonly lit: Vines = [ 0, 0, 1, 1 ] ) {

		const nothing = ( layers: number ) => kernels.kit.texture( 'nothing', 'rgba16float', [ 1, 1, layers ], TEXTURE.SAMPLED );
		this.low = bed.low;
		this.left = left ?? { T: { field: new Array( 16 ).fill( 0 ), n: [ 1, 1 ], fields: 0, levels: 1 }, cover: nothing( 2 ), wet: nothing( 1 ), V: { over: [ 0, 0, 0, 1 ], white: [ 0, 0, 0, 0 ], uneven: 0, shown: 0, sun: 0, damp: 0 } };

	}

	draw( pass: RenderPass, set: ( drawer: Drawer, given: Given ) => void, how: SeenAs, { E, A }: { E: Block; A: Block } ): void {

		const { bed: { corner, cell, cells, heights, colours }, heaven, below, left } = this, [ vertex, fragment ] = { standing: [ 'standing', 'seen_there' ], twin: [ 'twin', 'mirrored_there' ], sunken: [ 'lying', 'seen_below' ] }[ how ];
		set( this.kernels.drawer( 'ground.wgsl', { vertex, fragment, targets: [ { format: 'rgba16float' } ], depth: NEARER, primitive: { topology: 'triangle-strip' } } ), { E, ...( how === 'sunken' ? {} : { A } ), H: { corner, cell, cells, lit: this.lit }, heights, colours, sky: heaven.map, bright: heaven.bright, ...below, ...left } );
		pass.draw( 2 * cells[ 0 ], cells[ 1 ] - 1 );

	}

}
