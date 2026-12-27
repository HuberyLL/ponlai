// The light in the wood's air, for what flies in it (packages/render/sea/aloft.wgsl): the wood is asked with white cards that hang in every cell of a box (Cards.ts).
import { TEXTURE, type GpuTexture } from '../../../packages/render/detail/index.ts';
import type { Light, Shining, Vec } from '../../../packages/render/light/index.ts';
import type { Breath, Given, SkyOverWater, Kernels } from '../../../packages/render/sea/index.ts';
import type { Basin } from './Basin.ts';
import { Cards, HIGH, NEAR } from './Cards.ts';
import { TO_WIDE } from './colours.ts';

/** How thick the curtain of a small fall is, metres. */
const THICK = 0.14;

export class Airlight {

	private readonly cells: Vec;
	/** the cards of all the cells over one another stand in so many pixels to a side */
	private readonly block: number;
	private readonly cards: Cards;
	private readonly aloft: GpuTexture;
	/** where nothing falls so far that the air is known */
	private readonly none: GpuTexture;
	private readonly heaven: SkyOverWater;

	/** A box from one corner to the other, metres in the water's own room, in cells of so many. */
	constructor( private readonly kernels: Kernels, heaven: SkyOverWater, private readonly from: Vec, to: Vec, private readonly cell = 0.2 ) {

		const [ x, y, z ] = this.cells = to.map( ( q, a ) => Math.ceil( ( q - from[ a ] ) / cell ) ) as unknown as Vec;
		this.heaven = heaven;
		this.block = Math.ceil( Math.sqrt( 6 * z ) );
		this.cards = new Cards( kernels, [ from[ 0 ], from[ 1 ] ], [ x * cell, y * cell ], [ x * this.block, y * this.block ], ( from[ 2 ] + to[ 2 ] ) / 2 );
		this.aloft = kernels.kit.texture( 'light in the air', 'rgba16float', [ 6 * x, y, z ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.none = kernels.kit.texture( 'no crowds', 'rgba16float', [ 1, 1, 1 ], TEXTURE.SAMPLED, '3d' );

	}

	ask( light: Light, shining: Shining, basin: Basin ): void {

		const { kernels, heaven, from: corner, cell, cells, block, cards, aloft: into } = this, sun = ( shining.sun?.light ?? [ 0, 0, 0 ] ).reduce( ( s, c, a ) => s + c * [ 0.2126, 0.7152, 0.0722 ][ a ], 0 );
		const A = { to_wide: TO_WIDE, corner, cell, cells, block, toward: heaven.toward, sun, bed_corner: basin.corner, bed_cell: basin.cell, bed_cells: basin.cells, high: HIGH, near: NEAR };
		cards.ask( light, shining, [ 'airing.wgsl', 'hang' ], { A } );
		kernels.work( 'the light in the air' ).run( kernels.kernel( 'airing.wgsl', 'gather' ), { A, all_: cards.all, round: cards.round, bed: basin.heights, into }, cells[ 0 ] / 4, cells[ 1 ] / 4, cells[ 2 ] / 4 ).go();

	}

	/** What aloft.wgsl binds. `breath`: the air that the water falls through. */
	given( breath: Breath | null ): Given {

		const { heaven, from: corner, cell, cells, aloft } = this;
		return { O: { corner, cell, cells, toward: [ ...heaven.toward, 0 ], sunlight: [ ...heaven.sun, 0 ], breath_corner: [ ...breath?.corner ?? [ 0, 0, 0 ], THICK ], breath_size: [ ...breath?.size ?? [ 0, 0, 0 ], 0 ] }, aloft, breath: breath?.mist ?? this.none, smooth_round: heaven.smooth };

	}

	destroy(): void {

		this.cards.destroy();
		this.aloft.destroy();
		this.none.destroy();

	}

}
