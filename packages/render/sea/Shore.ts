// The water near land (shore.wgsl), stepped from rest: the open sea's long waves come in over its edge (rim.wgsl), and it is made ready for
// all that reads it (level.wgsl). The same start always gives the same sea.
import type { GpuBuffer } from '../light/Gpu.ts';
import { felt } from './felt.ts';
import type { Block, Given, Kernels, Work } from './Kernels.ts';
import type { Waves } from './Waves.ts';

/** How it moves: the numbers of shore.wgsl that a place may change. */
export interface ShoreKind {
	over: number; broken: number; calmed: number; shallow: number; soak: number; mixing: number; tumbling: number; rubbing: number; meets: number; calms: number;
	/** how often the pressure's sums are swept in a step */
	sweeps: number;
	/** how much of the next shorter waves comes in with the longest */
	short: number;
}
export interface ShoreOptions extends Partial<ShoreKind> {
	corner: readonly [ number, number ];
	cells: readonly [ number, number ];
	cell: number;
	/** how high the ground of each cell stands; how rough it is (Manning's n); how many times the depth it is smoothed over for the water's surface (felt.ts) */
	bed: Float32Array;
	rough?: number;
	feels?: number;
	/** which of its edges are open sea: west, east, south, north; and how broad a rim there takes it in, metres */
	sides: readonly number[];
	rim: number;
}

const KIND: ShoreKind = { over: 1.5, broken: 0.6, calmed: 0.3, shallow: 0.08, soak: 0.0015, mixing: 0.05, tumbling: 1, rubbing: 0.5, meets: 1, calms: 0.008, sweeps: 10, short: 1 };
/** Seconds of one step; and how many of them the outer sea is a straight line for. */
export const STEP = 1 / 120;
const HOLD = 6;

export class Shore {

	readonly corner: readonly [ number, number ];
	readonly cells: readonly [ number, number ];
	readonly cell: number;
	readonly sides: readonly number[];
	readonly bed: GpuBuffer;
	/** whether a front breaks in a cell, and how fast the surface rises there */
	readonly front: GpuBuffer;
	/** the surface run on under dry ground, the depth, the velocity: as they were when `level` last ran */
	flat: GpuBuffer;
	time = 0;

	private readonly kind: ShoreKind;
	private readonly rim: number;
	private last: GpuBuffer;
	private next: GpuBuffer;
	private spare: GpuBuffer;
	private readonly own: { press: GpuBuffer; weights: GpuBuffer; source: GpuBuffer; outer: GpuBuffer };
	private steps = 0;
	/** which half of `outer` is written next */
	private slot = 0;

	constructor( private readonly kernels: Kernels, private readonly waves: Waves, { corner, cells, cell, bed, rough = 0.018, feels = 1, sides, rim, ...kind }: ShoreOptions ) {

		const { kit } = kernels, n = cells[ 0 ] * cells[ 1 ], room = ( label: string, bytes: number ) => kit.buffer( label, n * bytes );
		if ( bed.length !== n ) throw new Error( `sea: a shore of ${ cells } cells needs as many heights, not ${ bed.length }` );
		this.corner = corner;
		this.cells = cells;
		this.cell = cell;
		this.sides = sides;
		this.rim = rim / cell;
		this.kind = { ...KIND, ...kind };
		const heights = felt( bed, cells, cell, feels ), own = new Float32Array( 2 * n ), still = new Float32Array( 4 * n );
		for ( let i = 0; i < n; i ++ ) {

			own[ 2 * i ] = heights[ i ];
			own[ 2 * i + 1 ] = rough;
			still[ 4 * i ] = Math.max( - heights[ i ], 0 );

		}
		this.bed = kit.filled( 'shore bed', own );
		this.last = kit.filled( 'shore water', still );
		this.next = kit.filled( 'shore water after', still );
		this.front = room( 'shore fronts', 8 );
		this.flat = room( 'shore surface', 16 );
		this.spare = room( 'shore surface before', 16 );
		this.own = { press: room( 'shore pressure', 4 ), weights: room( 'shore weights', 16 ), source: room( 'shore source', 4 ), outer: room( 'sea outside', 32 ) };

	}

	private get groups(): [ number, number ] {

		return [ this.cells[ 0 ] / 8, this.cells[ 1 ] / 8 ];

	}

	/** The open sea at a moment, into the half that is not in use. */
	private outside( work: Work, time: number ): void {

		const { kernels, waves, corner, cells, cell, sides, rim, kind: { short }, own: { outer } } = this;
		waves.move( work, time, { maps: false } );
		work.run( kernels.kernel( 'rim.wgsl' ), { S: waves.sea(), P: { cells, cell, depth: waves.options.depth ?? 15, corner, reach: rim + 2, first: this.slot * cells[ 0 ] * cells[ 1 ], sides, short }, sums: waves.sums, outer }, ...this.groups );
		this.slot ^= 1;

	}

	step( work: Work, times = 1 ): this {

		const { kernels, corner, cells, cell, sides, rim, bed, front, own, kind: { sweeps, short: _, ...kind } } = this, k = ( entry: string ) => kernels.kernel( 'shore.wgsl', entry ), [ x, y ] = this.groups, half = cells[ 0 ] / 16;
		if ( this.steps === 0 ) this.outside( work, 0 );
		for ( let i = 0; i < times; i ++ ) {

			if ( this.steps % HOLD === 0 ) this.outside( work, this.time + HOLD * STEP );
			const f = ( this.steps % HOLD + 1 ) / HOLD, P: Block = { cells, cell, dt: STEP, corner, time: this.time, late: this.slot === 0 ? f : 1 - f, rim, sides, ...kind }, given: Given = { P, bed, last: this.last, next: this.next, front, ...own };
			work.run( k( 'push' ), given, x, y ).run( k( 'weigh' ), given, x, y );
			for ( let s = 0; s < sweeps; s ++ ) work.run( k( 'red' ), given, half, y ).run( k( 'black' ), given, half, y );
			work.run( k( 'pull' ), given, x, y ).run( k( 'fill' ), given, x, y );
			[ this.last, this.next ] = [ this.next, this.last ];
			this.time += STEP;
			this.steps ++;

		}
		return this;

	}

	/** Makes `flat` of the water as it is now; `on`: over how many cells of dry ground its surface runs on. */
	level( work: Work, on: number ): this {

		const { kernels, bed, cells } = this, P = { cells, dry: 0.0006 }, [ x, y ] = this.groups, run_on = kernels.kernel( 'level.wgsl', 'run_on' );
		work.run( kernels.kernel( 'level.wgsl', 'start' ), { P, bed, water: this.last, next: this.flat }, x, y );
		for ( let i = 0; i < on; i ++ ) {

			work.run( run_on, { P, bed, last: this.flat, next: this.spare }, x, y );
			[ this.flat, this.spare ] = [ this.spare, this.flat ];

		}
		return this;

	}

	destroy(): void {

		for ( const b of [ this.bed, this.front, this.flat, this.spare, this.last, this.next, ...Object.values( this.own ) ] ) b.destroy();

	}

}
