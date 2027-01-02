// The water near land (shore.wgsl), stepped from rest: the open sea's long waves come in over its edge (rim.wgsl), or, inland, it wells up in some places
// and drains away in others; and it is made ready for all that reads it (level.wgsl). The same start always gives the same water.
import type { GpuBuffer } from '../detail/Gpu.ts';
import { brinksOf, Falls, type FallsKind } from './Falls.ts';
import { felt } from './felt.ts';
import { everywhere, room, type Tiles } from './Lively.ts';
import { pour, type Block, type Given, type Kernels, type Work } from './Kernels.ts';
import type { Waves } from './Waves.ts';

/** How it moves: the numbers of shore.wgsl that a place may change. */
export interface ShoreKind {
	over: number; broken: number; calmed: number; shallow: number; soak: number; mixing: number; tumbling: number; rubbing: number; meets: number; calms: number; steepest: number; squeezed: number; keeps: number;
	/** how often the pressure's sums are swept in a step */
	sweeps: number;
	/** how much of the next shorter waves comes in with the longest */
	short: number;
}
export interface ShoreOptions extends Partial<ShoreKind> {
	corner: readonly [ number, number ];
	cells: readonly [ number, number ];
	cell: number;
	/** how high the ground of each cell stands, null where whoever moves this about lays it on the graphics card; how rough it is (Manning's n); how many times the depth it is smoothed over for the water's surface (felt.ts) */
	bed: Float32Array | null;
	rough?: number;
	feels?: number;
	/** which of its edges are open sea: west, east, south, north, none by default; and how broad a rim there takes it in, metres */
	sides?: readonly number[];
	rim?: number;
	/** where the still water is deeper than the first of these the outer sea is let in too, all of it from the second on, metres; by default nowhere */
	open?: readonly [ number, number ];
	/** how deep the water of each cell is at the start; by default the still sea's */
	still?: Float32Array;
	/** inland: how fast water wells up in each cell, or, below nothing, drains away, m/s */
	springs?: Float32Array;
	/** where the ground drops at once by so much as this says, the water falls free */
	falls?: Partial<FallsKind>;
	/** seconds of one step, and for how many of them the outer sea is a straight line */
	dt?: number;
	hold?: number;
	/** who tells what the sea outside is like at a moment, where it is not these waves alone: writes the surface and the velocities of every cell that lies in the rim into `outer`, from its number `first` on (rim.wgsl does so) */
	outside?: ( work: Work, outer: GpuBuffer, first: number, time: number ) => void;
	/** whether its steps run only where there is water, and round it ( wetting.wgsl ): the same water for less work where much of it is dry ground */
	wets?: boolean;
}

const KIND: ShoreKind = { over: 1.5, broken: 0.6, calmed: 0.3, shallow: 0.08, soak: 0.0015, mixing: 0.05, tumbling: 1, rubbing: 0.5, meets: 1, calms: 0.008, steepest: 1e9, squeezed: 0, keeps: 0, sweeps: 10, short: 1 };
/** Seconds of one step; and how many of them the outer sea is a straight line for. */
const STEP = 1 / 120;
const HOLD = 6;
/** Where the ground is not known yet it is said to lie so high. */
const NO_GROUND = 1e9;
/** Water thinner than this, metres, is a film where the ground is steep and some of it falls. */
const FILMS = 0.02;

/** Where all of it was laid anew its steps run over all of it so many times, until both its states tell of it. */
const ANEW = 3;
/** and where there is water is asked once in so many turns: in that time it gets six cells on, of the sixteen that wetting.wgsl allows */
const ASKS = 4;

export class Shore {

	corner: readonly [ number, number ];
	readonly cells: readonly [ number, number ];
	readonly cell: number;
	readonly sides: readonly number[];
	readonly bed: GpuBuffer;
	/** whether a front breaks in a cell, and how fast the surface rises there */
	readonly front: GpuBuffer;
	/** the surface run on under dry ground, the depth, the velocity: as they were when `level` last ran */
	flat: GpuBuffer;
	/** what falls free over a brink */
	readonly falls: Falls | null = null;
	/** seconds of one step */
	dt: number;
	time = 0;

	private readonly kind: ShoreKind;
	private readonly tells: ShoreOptions[ 'outside' ];
	private readonly rim: number;
	private readonly open: readonly [ number, number ];
	private hold: number;
	private last: GpuBuffer;
	private next: GpuBuffer;
	private spare: GpuBuffer;
	private readonly own: { press: GpuBuffer; weights: GpuBuffer; source: GpuBuffer; outer: GpuBuffer };
	private steps = 0;
	/** which half of `outer` is written next */
	private slot = 0;
	/** whether the outer sea is known as it is now */
	private known = false;
	/** where what is moved about lies meanwhile */
	private aside: GpuBuffer | null = null;
	/** the tiles that its steps run over: all of them, and those found to be wet */
	private readonly all: Tiles;
	private readonly wet: { tiles: Tiles; marks: GpuBuffer; count: GpuBuffer } | null;
	private tiles: Tiles;
	private anew = ANEW;
	private asked = 0;
	/** whether `flat` still tells of the water and the ground that were there before: many steps may pass until `level` runs, and what is dry by then is in no list */
	private untold = true;
	/** whether much of it is dry ground now, so that it is worth while to ask where there is water; only with `wets` */
	dry = true;

	constructor( private readonly kernels: Kernels, private readonly waves: Waves, { corner, cells, cell, bed, rough = 0.018, feels = 1, sides = [ 0, 0, 0, 0 ], rim = 1, still: deep, springs, falls, dt = STEP, hold = HOLD, wets = false, open = [ 0, 0 ], outside, ...kind }: ShoreOptions ) {

		const { kit } = kernels, n = cells[ 0 ] * cells[ 1 ], of = ( label: string, bytes: number ) => kit.buffer( label, n * bytes );
		if ( bed && bed.length !== n ) throw new Error( `sea: a shore of ${ cells } cells needs as many heights, not ${ bed.length }` );
		this.corner = corner;
		this.cells = cells;
		this.cell = cell;
		this.sides = sides;
		this.dt = dt;
		this.tells = outside;
		this.open = open;
		this.hold = hold;
		this.rim = rim / cell;
		this.kind = { ...KIND, ...kind };
		const heights = bed ? felt( bed, cells, cell, feels ) : new Float32Array( n ), own = new Float32Array( 2 * n ), still = new Float32Array( 4 * n );
		for ( let i = 0; i < n; i ++ ) {

			own[ 2 * i ] = heights[ i ];
			own[ 2 * i + 1 ] = rough;
			still[ 4 * i ] = deep ? deep[ i ] : Math.max( - heights[ i ], 0 );

		}
		if ( falls ) {

			const brinks = brinksOf( heights, cells, cell, falls.high ?? 0.22 ), step = [ 0, - 1, 0, - cells[ 0 ] ];
			// (each side is told by the cell west or south of it: shore.wgsl `falls_over`)
			for ( let k = 0; k < brinks.length; k += 2 ) own[ 2 * ( brinks[ k ] + step[ brinks[ k + 1 ] ] ) + 1 ] += 1 << brinks[ k + 1 ];
			if ( brinks.length > 0 ) this.falls = new Falls( kernels, corner, cells, cell, brinks, heights, springs ?? new Float32Array( n ), falls );

		}
		this.bed = kit.filled( 'shore bed', own );
		this.last = kit.filled( 'shore water', still );
		this.next = kit.filled( 'shore water after', still );
		this.front = of( 'shore fronts', 8 );
		this.flat = of( 'shore surface', 16 );
		this.spare = of( 'shore surface before', 16 );
		this.own = { press: of( 'shore pressure', 4 ), weights: of( 'shore weights', 16 ), source: of( 'shore source', 4 ), outer: of( 'sea outside', 32 ) };
		this.tiles = this.all = everywhere( kernels, cells );
		this.wet = wets ? { tiles: room( kernels, cells, 'wet tiles' ), marks: kit.buffer( 'which tiles are wet', Math.ceil( cells[ 0 ] / 8 ) * Math.ceil( cells[ 1 ] / 8 ) * 4 ), count: kit.buffer( 'how many wet tiles', 4 ) } : null;
		if ( springs ) {

			const wells = new Float32Array( 8 * n );
			for ( let i = 0; i < 2 * n; i ++ ) wells[ 4 * i + 3 ] = springs[ i % n ];
			pour( kit, this.own.outer, wells );

		}

	}

	private get groups(): [ number, number ] {

		return [ this.cells[ 0 ] / 8, this.cells[ 1 ] / 8 ];

	}

	/** The open sea at a moment, into the half that is not in use. */
	private outside( work: Work, time: number ): void {

		const { kernels, waves, corner, cells, cell, sides, rim, kind: { short }, own: { outer } } = this;
		const first = this.slot * cells[ 0 ] * cells[ 1 ];
		if ( this.tells ) this.tells( work, outer, first, time );
		else {

			waves.move( work, time, { maps: false } );
			work.run( kernels.kernel( 'rim.wgsl' ), { S: waves.sea(), P: { cells, cell, depth: waves.options.depth ?? 15, corner, reach: rim + 2, first, sides, short }, sums: waves.sums, outer }, ...this.groups );

		}
		this.slot ^= 1;

	}

	/** Its water as it is now, for whoever lays or fills it: the depth, the velocities on each cell's east and north sides, how fast it rises. */
	get now(): GpuBuffer { return this.last; }
	/** The outer sea at two moments, one after the other, and from which cell on the later one of them lies: what it is now, once `meet` has asked. */
	get outer(): { buffer: GpuBuffer; first: number } { return { buffer: this.own.outer, first: ( this.slot ^ 1 ) * this.cells[ 0 ] * this.cells[ 1 ] }; }

	/** Asks what the outer sea is like at this moment: at the start, and wherever this has been moved to. Only between two of its holds. */
	meet( work: Work ): this {

		if ( this.steps % this.hold > 0 ) throw new Error( 'sea: the outer sea is asked for anew only where its last straight line ends' );
		this.outside( work, this.time );
		this.known = true;
		this.anew = ANEW;
		this.untold = true;
		return this;

	}

	/** From here on its steps are so long, and the outer sea is a straight line for so many of them. Only between two of its holds. */
	pace( { dt, hold }: { dt: number; hold: number } ): void {

		if ( this.steps % this.hold > 0 ) throw new Error( 'sea: steps become longer or shorter only where the last straight line of the outer sea ends' );
		this.dt = dt;
		this.hold = hold;
		this.steps = 0;

	}

	/** It is another second from here on, with the water as it stands: the outer sea is asked for anew. */
	begin( time: number ): void {

		this.time = time;
		this.steps = 0;
		this.known = false;

	}

	/** Goes on over the still sea by so many cells: what it leaves behind is lost, and where it knows nothing yet its water's depth is -1 until someone fills it (within.wgsl `fresh`). */
	slide( work: Work, by: readonly [ number, number ] ): this {

		const { kernels, cells, cell, corner } = this, main = kernels.kernel( 'slide.wgsl' );
		this.aside ??= kernels.kit.buffer( 'shore aside', cells[ 0 ] * cells[ 1 ] * 16 );
		for ( const [ field, words, empty ] of [ [ this.last, 4, - 1 ], [ this.front, 2, 0 ], [ this.bed, 2, NO_GROUND ] ] as const ) {

			work.run( main, { P: { cells, by, words, empty }, from_: field, into: this.aside }, ...this.groups );
			work.copy( this.aside, field, { size: field.size } );

		}
		this.corner = [ corner[ 0 ] + by[ 0 ] * cell, corner[ 1 ] + by[ 1 ] * cell ];
		this.known = false;
		this.anew = ANEW;
		this.untold = true;
		return this;

	}

	/** Goes on by so many steps; `more`: what they do otherwise than the rest. */
	step( work: Work, times = 1, more: Partial<ShoreKind> = {} ): this {

		const { corner, cells, cell, sides, rim, open, hold, bed, front, own, dt, kind: own_ } = this, { sweeps, short: _, ...kind } = { ...own_, ...more }, sea = sides.some( ( s ) => s > 0 );
		if ( sea && ! this.known ) this.meet( work );
		this.tiles = this.wetted( work );
		for ( let i = 0; i < times; i ++ ) {

			if ( sea && this.steps % hold === 0 ) this.outside( work, this.time + hold * dt );
			const f = ( this.steps % hold + 1 ) / hold, P: Block = { cells, cell, dt, corner, time: this.time, late: this.slot === 0 ? f : 1 - f, rim, sides, open, ...kind }, given: Given = { P, bed, last: this.last, next: this.next, front, ...own };
			for ( const entry of [ 'push', 'weigh', ...Array.from( { length: sweeps }, () => [ 'red', 'black' ] ).flat(), 'pull', 'fill' ] ) this.over( work, 'shore.wgsl', entry, given );
			this.falls?.go( work, dt, { last: this.last, next: this.next, bed, outer: own.outer } );
			[ this.last, this.next ] = [ this.next, this.last ];
			this.time += dt;
			this.steps ++;

		}
		return this;

	}

	/** Where there is water, and round it. */
	private wetted( work: Work ): Tiles {

		const { kernels, cells, bed, last, next, wet, own: { outer } } = this;
		if ( ! wet || ! this.dry || this.anew > 0 ) { this.anew = Math.max( this.anew - 1, 0 ); this.asked = 0; return this.all; }
		if ( this.asked ++ % ASKS > 0 ) return wet.tiles;
		const { tiles, marks, count } = wet, { list, groups } = tiles, P = { cells }, [ x, y ] = this.groups;
		work.run( kernels.kernel( 'wetting.wgsl', 'mark' ), { P, bed, last, next, outer, wet: marks }, x, y );
		work.run( kernels.kernel( 'wetting.wgsl', 'choose' ), { P, wet: marks, count, list }, x / 8, y / 8 );
		work.run( kernels.kernel( 'lively.wgsl', 'tell' ), { count, list, groups }, 1 );
		return tiles;

	}

	/** Runs a step's kernel where there is water, or over all of it. */
	private over( work: Work, file: string, entry: string, given: Given ): void {

		const { kernels, tiles, all, groups: [ x, y ] } = this;
		if ( tiles === all ) work.run( kernels.kernel( file, entry, { CHOSEN: 0 } ), { ...given, tiles: all.list }, x, y );
		else work.over( kernels.kernel( file, entry ), given, tiles );

	}

	/** Makes `flat` of the water as it is now; `on`: over how many cells of dry ground its surface runs on, one after the other, or, with `wets`, ever farther at once. */
	level( work: Work, on: number ): this {

		const { bed, cells } = this, P = { cells, dry: 0.0006, films: this.falls ? FILMS : 0, far: 1 };
		if ( this.anew > 0 || this.untold ) this.tiles = this.all;
		this.over( work, 'level.wgsl', 'start', { P, bed, water: this.last, next: this.flat } );
		for ( let far = 1, left = on; left > 0; left -= far, far = this.wet ? Math.min( 2 * far, left ) : 1 ) {

			this.over( work, 'level.wgsl', 'run_on', { P: { ...P, far }, bed, last: this.flat, next: this.spare } );
			[ this.flat, this.spare ] = [ this.spare, this.flat ];

		}
		// ( both of them have been written by now, if the surface runs on at all )
		if ( on > 0 ) this.untold = false;
		return this;

	}

	destroy(): void {

		this.falls?.destroy();
		for ( const b of [ this.bed, this.front, this.flat, this.spare, this.last, this.next, this.aside, ...Object.values( this.own ), this.wet?.marks, this.wet?.count, this.all.list, this.all.groups, this.wet?.tiles.list, this.wet?.tiles.groups ] ) b?.destroy();

	}

}
