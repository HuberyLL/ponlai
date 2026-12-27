// The light that a wood lets through to the water in it, as the water asks for it (packages/render/sea/Depths.ts `Shade`): the wood is asked with a white card at every
// cell of the water's surface (Cards.ts).
import { TEXTURE, type GpuBuffer, type GpuTexture } from '../../../packages/render/detail/index.ts';
import type { Light, Shining } from '../../../packages/render/light/index.ts';
import type { SkyOverWater, Kernels, Shade } from '../../../packages/render/sea/index.ts';
import { Cards, HIGH, NEAR } from './Cards.ts';
import { TO_WIDE } from './colours.ts';

export class Canopy {

	readonly shade: Shade & { land: { around: GpuTexture; upward: GpuTexture } };
	private readonly cards: Cards;

	/** Cells from a south-west corner on, metres in the water's own room: x goes east, y north. `level`: about where they lie. */
	constructor( private readonly kernels: Kernels, corner: readonly [ number, number ], private readonly cells: readonly [ number, number ], cell: number, level: number ) {

		const map = ( label: string ) => kernels.kit.texture( label, 'rgba16float', cells, TEXTURE.SAMPLED | TEXTURE.STORAGE ), side: [ number, number ] = [ cells[ 0 ] * cell, cells[ 1 ] * cell ];
		this.cards = new Cards( kernels, corner, side, cells, level );
		this.shade = { map: map( 'shade of the wood' ), corner, side, land: { around: map( 'light in the wood' ), upward: map( 'where there is water' ) } };

	}

	/** `shining`: what shines on the wood now; `water`: the surface over each cell, two for each (Sheet.ts). */
	ask( light: Light, shining: Shining, water: GpuBuffer, heaven: SkyOverWater ): void {

		const { kernels, cells, cards, shade: { map, land } } = this, { mist } = shining, high = Math.max( heaven.toward[ 2 ], 0 );
		cards.ask( light, shining, [ 'asking.wgsl', 'ask' ], { P: { cells, high: HIGH, near: NEAR }, water } );
		// (what the mist on the way down to the far eye stops is given back there)
		kernels.work( 'the light on the water' ).run( kernels.kernel( 'canopy.wgsl' ), {
			P: { to_wide: TO_WIDE, sun: [ ...heaven.sun.map( ( c ) => c * high ), 0 ], open: [ ...heaven.sky, 0 ], cells, thick: mist?.thick ?? 0, top: mist?.top ?? 0 }, all_: cards.all, round: cards.round, water, into_shade: map, into_around: land.around, into_upward: land.upward,
		}, cells[ 0 ] / 8, cells[ 1 ] / 8 ).go();

	}

	destroy(): void {

		const { cards, shade: { map, land } } = this;
		for ( const thing of [ cards, map, land.around, land.upward ] ) thing.destroy();

	}

}
