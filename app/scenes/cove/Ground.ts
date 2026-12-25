// The stand-in ground of the cove, a field of heights with its colours (the lab's beds.py): it only shows what the water does with a
// ground under it. The ground's own conversation makes the real one.
import { BUFFER, TEXTURE, type GpuTexture, type RenderPass } from '../../../packages/render/light/Gpu.ts';
import { NEARER, pour, type Block, type Depths, type Drawer, type Given, type Heaven, type Heights, type Kernels, type Seen, type Shade, type Standing } from '../../../packages/render/sea/index.ts';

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

export class Ground implements Standing {

	readonly seen: readonly Seen[] = [ 'standing', 'sunken' ];
	readonly low: number;

	constructor( private readonly kernels: Kernels, private readonly bed: Bed, private readonly heaven: Heaven, private readonly depths: Depths, private readonly level: number, private readonly shade?: Shade ) {

		this.low = bed.low;

	}

	draw( pass: RenderPass, set: ( drawer: Drawer, given: Given ) => void, how: Seen, { E, A }: { E: Block; A: Block } ): void {

		const { bed: { corner, cell, cells, heights, colours }, heaven, depths, level, shade } = this, below = how === 'sunken', drawer = this.kernels.drawer( 'ground.wgsl', { vertex: below ? 'lying' : 'standing', fragment: below ? 'seen_below' : 'seen_there', targets: [ { format: 'rgba16float' } ], depth: NEARER, primitive: { topology: 'triangle-strip' } } );
		set( drawer, { E, A, H: { corner, cell, cells }, heights, colours, bright: heaven.bright, ...depths.given( level, shade ) } );
		pass.draw( 2 * cells[ 0 ], cells[ 1 ] - 1 );

	}

}
