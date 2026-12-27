// The small waves of a pool or a brook (ripples.wgsl): what falls into it, drips on it and stands in its way.
import type { GpuBuffer } from '../detail/Gpu.ts';
import type { Block, Kernels, Work } from './Kernels.ts';

/** The numbers of ripples.wgsl that a place may change. */
export interface RipplesKind {
	hits: number;
	pushes: number;
	thick: number;
	wears: number;
	rubs: number;
	drives: number;
	heaves: number;
	most: number;
	hushed: number;
	/** seconds from one drop to the next that drips somewhere on all the place, water or not; 0: none does */
	drips: number;
	seed: number;
	/** so many of the foam's cells lie along a side of one of theirs */
	fine: number;
}
const KIND: RipplesKind = { hits: 0.012, pushes: 0.01, thick: 1e-5, wears: 0, rubs: 0, drives: 0.06, heaves: 0, most: 0.05, hushed: 0, drips: 0, seed: 83, fine: 1 };

export interface Square { readonly corner: readonly [ number, number ]; readonly cells: readonly [ number, number ]; readonly cell: number }

/** What each neighbour adds to the pull on a spot, up to six cells off, for waves that turn as w² = g k + s k³: that law's own transform, let out softly. */
function weights( cell: number ): number[] {

	const N = 64, step = 2 * Math.PI / ( N * cell ), out: number[] = [];
	let all = 0;
	for ( let y = 0; y < 7; y ++ ) for ( let x = 0; x < 7; x ++ ) {

		let sum = 0;
		for ( let a = - N / 2; a < N / 2; a ++ ) for ( let b = - N / 2; b < N / 2; b ++ ) {

			const k = Math.hypot( a, b ) * step;
			sum += ( 9.81 * k + 7.3e-5 * k ** 3 ) * Math.cos( a * step * x * cell ) * Math.cos( b * step * y * cell );

		}
		const w = sum / N ** 2 * Math.max( 1 - ( x * x + y * y ) / 49, 0 ) ** 2;
		out.push( w );
		all += w * ( x > 0 ? 2 : 1 ) * ( y > 0 ? 2 : 1 );

	}
	// (a level surface is pulled nowhere)
	out[ 0 ] -= all;
	return [ ...out, 0, 0, 0 ];

}

export class Ripples implements Square {

	readonly corner: readonly [ number, number ];
	readonly cells: readonly [ number, number ];
	readonly cell: number;
	/** whether the whirls of stirred water move them */
	readonly heaves: boolean;
	/** how high they stand in each cell, and how fast that grows */
	state: GpuBuffer;
	private before: GpuBuffer;
	/** what the surface hears of whirls where it is to feel none */
	private readonly calm: GpuBuffer;
	private readonly numbers: Block;
	private readonly drips: number;
	private step = 0;

	/** `foam`: the cells of the foam; `water`: those of the water that they ride on. */
	constructor( private readonly kernels: Kernels, foam: Square, water: Square, kind: Partial<RipplesKind> = {} ) {

		const { drips, ...numbers } = { ...KIND, ...kind }, { fine } = numbers, { corner } = foam, cells = [ foam.cells[ 0 ] / fine, foam.cells[ 1 ] / fine ] as const, cell = foam.cell * fine, room = ( label: string ) => kernels.kit.buffer( label, cells[ 0 ] * cells[ 1 ] * 8 );
		if ( ! cells.every( Number.isInteger ) ) throw new Error( `sea: ripples over ${ fine } × ${ fine } of the foam's cells do not cover ${ foam.cells } of them` );
		this.corner = corner;
		this.cells = cells;
		this.cell = cell;
		this.state = room( 'ripples' );
		this.before = room( 'ripples before' );
		this.calm = kernels.kit.buffer( 'no whirls', 16 );
		this.drips = drips;
		this.heaves = numbers.heaves > 0;
		this.numbers = { ...numbers, cells, cell, corner, from_cell: water.cell, from_corner: water.corner, from_cells: water.cells, weights: weights( cell ) };

	}

	/** `water`: height, depth and velocity (level.wgsl); `deep`: the depth over the ground in the foam's cells; `struck`: what came down since the last step; `foam`: how much the water is stirred there, `heads`: how high that holds the surface (foam.wgsl). */
	go( work: Work, dt: number, { water, deep, struck, foam, heads }: { water: GpuBuffer; deep: GpuBuffer; struck: GpuBuffer; foam: GpuBuffer; heads?: GpuBuffer } ): void {

		const { kernels, cells, numbers, drips } = this;
		[ this.state, this.before ] = [ this.before, this.state ];
		work.run( kernels.kernel( 'ripples.wgsl' ), { P: { ...numbers, dt, step: this.step ++, drip: drips > 0 ? Math.max( Math.round( drips / dt ), 1 ) : 0 }, water, deep, struck, foam, heads: heads ?? this.calm, last: this.before, next: this.state }, cells[ 0 ] / 8, cells[ 1 ] / 8 );

	}

	destroy(): void {

		this.state.destroy();
		this.before.destroy();
		this.calm.destroy();

	}

}
