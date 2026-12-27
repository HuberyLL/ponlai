// The air round the falls of a brook, and the mist that it carries off (breath.wgsl).
import { TEXTURE, type GpuBuffer, type GpuTexture } from '../detail/Gpu.ts';
import type { Falls } from './Falls.ts';
import type { Block, Given, Kernels, Work } from './Kernels.ts';
import type { Vec } from './View.ts';

/** The numbers of breath.wgsl that a place may change. */
export interface BreathKind {
	cell: number;
	/** how far past the falls its air is moved, and how far over their brinks, metres */
	round: number;
	over: number;
	drift: readonly [ east: number, north: number ];
	drags: number;
	veil: number;
	lasts: number;
	calms: number;
	/** how often the air is pushed in a step until as much goes out of every cell as comes in */
	pushes: number;
	/** how far the whirls that are finer than its cells tear the mist, 0: not at all, 1: into rags with clear air between; and how large the block is that those are told in, metres */
	torn: number;
	lump: number;
}
const KIND: BreathKind = { cell: 0.08, round: 1.4, over: 0.5, drift: [ 0.05, - 0.12 ], drags: 0.8, veil: 2.5e-5, lasts: 3, calms: 4, pushes: 12, torn: 0, lump: 1 };

export class Breath {

	/** what part of a beam a metre of the air stops, by its mist, and by the drops that fall through it; and where that lies: its lowest corner and its size, metres */
	readonly mist: GpuTexture;
	/** how the air goes there, m/s; one cell of nothing where the mist is not torn */
	readonly moves: GpuTexture;
	readonly corner: Vec;
	readonly size: Vec;
	/** the seconds it has been moved */
	time = 0;

	readonly kind: BreathKind;
	readonly cells: Vec;
	/** the air in each cell: its velocity, m/s, and what part of a beam a metre of its mist stops, below nothing where ground or water is */
	air: [ GpuBuffer, GpuBuffer ];
	private press: [ GpuBuffer, GpuBuffer ];
	private readonly sums: GpuBuffer;
	private readonly rock: GpuBuffer;
	private readonly swells: GpuBuffer;
	private readonly crowds: GpuBuffer;

	/** `box`: where the water falls (Falls.found). */
	constructor( private readonly kernels: Kernels, private readonly falls: Falls, box: { from: Vec; to: Vec }, kind: Partial<BreathKind> = {} ) {

		const { cell, round, over } = this.kind = { ...KIND, ...kind }, { kit } = kernels, wide: Vec = [ round, round, over ];
		this.corner = box.from.map( ( q, a ) => a < 2 ? q - round : q - cell ) as unknown as Vec;
		this.cells = this.corner.map( ( q, a ) => Math.ceil( ( box.to[ a ] + wide[ a ] - q ) / cell / 4 ) * 4 ) as unknown as Vec;
		this.size = this.cells.map( ( n ) => n * cell ) as unknown as Vec;
		const n = this.cells.reduce( ( a, b ) => a * b ), room = ( label: string, bytes: number ) => kit.buffer( label, n * bytes );
		this.air = [ room( 'air by the falls', 16 ), room( 'air by the falls after', 16 ) ];
		this.press = [ room( 'press of that air', 4 ), room( 'press of that air after', 4 ) ];
		this.sums = room( 'what falls through the air', 12 );
		this.rock = room( 'where there is no air', 4 );
		this.swells = room( 'air to make room for', 4 );
		this.crowds = room( 'how thick the water falls', 4 );
		this.mist = kit.texture( 'mist by the falls', 'rgba16float', this.cells, TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.moves = kit.texture( 'how the air goes by the falls', 'rgba16float', this.kind.torn > 0 ? this.cells : [ 1, 1, 1 ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );

	}

	/** Moves it on by a step. */
	go( work: Work, dt: number, { bed, water, corner, cells, cell }: { bed: GpuBuffer; water: GpuBuffer; corner: readonly [ number, number ]; cells: readonly [ number, number ]; cell: number } ): void {

		const { kernels, falls, sums, rock, swells, crowds, mist, moves, kind: { round: _, over: __, torn: ___, lump: ____, pushes, ...kind } } = this, k = ( entry: string ) => kernels.kernel( 'breath.wgsl', entry ), groups = this.cells.map( ( n ) => n / 4 ) as unknown as Vec;
		const P: Block = { ...kind, cells: this.cells, corner: this.corner, dt, from_corner: corner, from_cells: cells, from_cell: cell, count: falls.drops.count, parcel: falls.kind.parcel, hides: falls.hides }, run = ( entry: string, given: Given ) => work.run( k( entry ), { P, ...given }, ...groups );
		work.each( k( 'gather' ), { P, drops: falls.drops.list, sums }, falls.drops.count );
		run( 'portion', { last: this.air[ 0 ], swells } );
		run( 'go', { last: this.air[ 0 ], next: this.air[ 1 ], sums, bed, water, rock, crowds, swells } );
		run( 'swell', { last: this.air[ 1 ], rock, swells } );
		for ( let i = 0; i < pushes; i ++ ) {

			run( 'push', { rock, swells, press: this.press[ 0 ], pressed: this.press[ 1 ] } );
			this.press.reverse();

		}
		run( 'settle', { next: this.air[ 1 ], rock, crowds, press: this.press[ 0 ], into: mist, moves } );
		this.air.reverse();
		this.time += dt;

	}

	/** What aloft.wgsl looks up of it. */
	get given(): Given { return { breath: this.mist }; }

	destroy(): void {

		for ( const one of [ ...this.air, ...this.press, this.sums, this.rock, this.swells, this.crowds, this.mist, this.moves ] ) one.destroy();

	}

}
