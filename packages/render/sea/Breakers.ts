// A piece of shore whose sea breaks: its water (Shore.ts), the foam that this carries and leaves (carry.wgsl, Foam.ts), the crumbs in it
// (bubbles.wgsl), the drops that it throws (throw.wgsl, spray.wgsl), the sand that it stirs up (silt.wgsl), all moved on in step.
import { BUFFER, type GpuBuffer } from '../detail/Gpu.ts';
import { Breath, type BreathKind } from './Breath.ts';
import type { Falls } from './Falls.ts';
import { Foam, type FoamOptions } from './Foam.ts';
import type { Block, Kernels, Work } from './Kernels.ts';
import { Ripples, type RipplesKind } from './Ripples.ts';
import { Shore, type ShoreOptions } from './Shore.ts';
import type { Coast } from './Surf.ts';
import type { Waves } from './Waves.ts';

/** How the water hands itself to the foam: the numbers of carry.wgsl that a place may change. */
export interface CarryKind { air: number; stir: number; ragged: number; dry: number; film: number; damp: number; uneven: number; torn: number; lip: number; beats: number; rubs: number; spats: number; holds: number; gouts: number; spills: number; /** whether the ground tells where the water is a river's, and what is otherwise there: `ragged`, `holds`, `gouts`, `rubs` */ rivers: number; river: readonly [ number, number, number, number ] }
export interface CrumbKind {
	/** of how many there is room, and how many a full layer of foam holds in a m² */
	count: number;
	crowd: number;
	life: number;
	small: number;
	large: number;
	/** how fast they drift apart, m²/s */
	wander: number;
	seed: number;
}
export interface SprayKind {
	count: number; seed: number; least: number; throws: number; jet: number; back: number; drag: number; wind: readonly [ number, number ]; strand: number; large: number; small: number; settles: number;
	loose: number; churns: number; alike: number; pace: number; fine: number; lumps: number; gathers: number; draws: number; frays: number; whole: number;
}
/** What goes through the water (bodies.wgsl): where it is and where it heads, a unit long; half its length and width at the water; how deep it presses the water down, metres; how fast it drives it back, m/s; how much air its stern beats in, metres, how hard it stirs, m²/s², and how much of that its bow does. */
export interface WaterBody { at: readonly [ number, number ]; way: readonly [ number, number ]; long: number; wide: number; draft: number; jet: number; air: number; stir: number; bow: number; seed: number }
export interface SiltKind { lifts: number; scours: number; sinks: number; spreads: number; puff: number; brings: number; above: number }

export interface BreakersOptions {
	shore: ShoreOptions;
	foam: FoamOptions;
	/** the height of the ground under each of the foam's cells */
	ground: Float32Array;
	/** up to which height the ground is wet from the start; by default as high as the sea's waves have come of late */
	damp?: number;
	/** how the fronts run, m/s */
	ride: readonly [ number, number ];
	carry?: Partial<CarryKind>;
	crumbs?: Partial<CrumbKind>;
	spray?: Partial<SprayKind>;
	silt?: Partial<SiltKind>;
	/** small waves of its own */
	ripples?: Partial<RipplesKind>;
	/** the air round its falls, and the mist in it */
	breath?: Partial<BreathKind>;
	/** what goes through it at a moment, eight at most: it needs ripples that heave */
	bodies?: ( time: number ) => readonly WaterBody[];
}

export const CARRY: CarryKind = { air: 0.5, stir: 0.05, ragged: 0.35, dry: 0.0015, film: 9, damp: 300, uneven: 0.12, torn: 0.1, lip: 0.35, beats: 0, rubs: 0, spats: 0, holds: 1e9, gouts: 0, spills: 0, rivers: 0, river: [ 0, 0, 0, 0 ] };
const CRUMBS: CrumbKind = { count: 2e6, crowd: 4000, life: 7, small: 0.004, large: 0.025, wander: 0.004, seed: 17 };
const SPRAY: SprayKind = { count: 1e6, seed: 9, least: 1.2, throws: 900, jet: 2.6, back: 0.5, drag: 2.3e-4, wind: [ 0, 0 ], strand: 0.55, large: 0.012, small: 0.0008, settles: 0.5, loose: 1, churns: 0, alike: 0, pace: 0.935, fine: 0.6, lumps: 1, gathers: 0, draws: 0.3, frays: 0, whole: 0 };
const SILT: SiltKind = { lifts: 1.6, scours: 9, sinks: 0.02, spreads: 0.05, puff: 2.6, brings: 0, above: 1e9 };
const NOBODY: WaterBody = { at: [ 0, 0 ], way: [ 1, 0 ], long: 1, wide: 1, draft: 0, jet: 0, air: 0, stir: 0, bow: 0, seed: 0 };
/** Two cells of water whose surfaces lie so far apart, metres, are not one water where some of it falls. */
const APART = 0.15;
/** The foam moves on once for so many steps of the water, the sand in it once for so many, and the air round what falls once for so many of the foam's. */
const FOAM_STEPS = 2, SILT_STEPS = 4, AIR_STEPS = 2;

export class Breakers implements Coast {

	readonly foam: Foam;
	readonly ride: readonly [ number, number ];
	readonly wet: GpuBuffer;
	readonly bubbles?: { list: GpuBuffer; count: number; seed: number };
	/** the drops: place, radius ( 0: there is none ), velocity, age */
	readonly drops?: { list: GpuBuffer; count: number };
	readonly ripples?: Ripples;
	/** the air round what falls: there is some once it is known where that is */
	breath: Breath | null = null;

	private readonly breathes: Partial<BreathKind> | null;
	private readonly bodies: ( ( time: number ) => readonly WaterBody[] ) | null;
	private readonly shore: Shore;
	private readonly carry: Block;
	private readonly ground: GpuBuffer;
	private readonly landed: GpuBuffer;
	/** what the ripples hear of what comes down, where nothing falls */
	private readonly quiet: GpuBuffer | null = null;
	private readonly unmoved: GpuBuffer;
	private readonly crumbs: Block | null = null;
	private readonly spray: { numbers: Block; tiles: [ number, number ]; chances: GpuBuffer; air: GpuBuffer; pulls: GpuBuffer } | null = null;
	private readonly sand: { numbers: Block; last: GpuBuffer; next: GpuBuffer } | null = null;
	private since = 0;
	private steps = 0;

	constructor( private readonly kernels: Kernels, readonly waves: Waves, { shore, foam, ground, damp, ride, carry, crumbs, spray, silt, ripples, breath, bodies }: BreakersOptions ) {

		const { kit } = kernels, n = foam.cells[ 0 ] * foam.cells[ 1 ], m = shore.cells[ 0 ] * shore.cells[ 1 ];
		if ( ground.length !== n ) throw new Error( `sea: ${ foam.cells } cells of foam need as many heights of ground, not ${ ground.length }` );
		this.shore = new Shore( kernels, waves, shore );
		const { falls } = this.shore;
		this.drops = falls?.drops;
		// (small waves run over all of the water, and with falls it comes down where no front is: only dry ground is left out there)
		this.foam = new Foam( kernels, { ...foam, lively: FOAM_STEPS * this.shore.dt, shallow: ripples || falls ? 1e9 : undefined } );
		this.foam.deep.destroy();
		this.foam.deep = kit.buffer( 'foam depth', n * 8 );
		this.foam.before = kit.buffer( 'foam depth before', n * 8 );
		this.ground = kit.filled( 'ground under the foam', ground );
		// Ground low enough for the waves of the last hours is damp from the start.
		const wet = new Float32Array( 2 * n );
		for ( let i = 0; i < n; i ++ ) {

			wet[ 2 * i ] = damp === undefined || ground[ i ] < damp ? 1 : 0;
			wet[ 2 * i + 1 ] = damp === undefined ? Math.min( Math.max( ( 1.15 - ground[ i ] ) / 0.75, 0 ), 1 ) : wet[ 2 * i ];

		}
		this.wet = kit.filled( 'wet ground', wet, BUFFER.STORAGE | BUFFER.COPY_DST | BUFFER.COPY_SRC );
		this.ride = ride;
		this.unmoved = kit.buffer( 'nothing comes up', 16 );
		this.landed = falls?.landed ?? kit.buffer( 'drops landed', spray ? m * 4 : 16 );
		this.carry = { ...CARRY, ...carry, ride, ...( spray || falls ? {} : { beats: 0 } ), ...( falls ? {} : { spats: 0, spills: 0 } ) };
		if ( crumbs ) {

			const { count, crowd, wander, ...kind } = { ...CRUMBS, ...crumbs }, { yields, rise, full, press } = this.foam.look;
			this.bubbles = { list: kit.buffer( 'crumbs of foam', count * 16 ), count, seed: kind.seed };
			this.crumbs = { ...kind, count, full, press, births: crowd * yields * rise / full, spread: [ wander, 0 ], laid: 0 };

		}
		if ( spray ) {

			const numbers = { ...SPRAY, pace: 1.7 * ( spray.strand ?? SPRAY.strand ), ...spray }, tiles: [ number, number ] = [ Math.ceil( shore.cells[ 0 ] / 16 ), Math.ceil( shore.cells[ 1 ] / 16 ) ], chances = kit.buffer( 'where drops rise', ( 2 + tiles[ 0 ] * tiles[ 1 ] * 257 ) * 4 );
			kit.device.queue.writeBuffer( chances, 0, new Uint32Array( [ numbers.count, numbers.count ] ) );
			this.drops = { list: kit.buffer( 'drops', numbers.count * 32 ), count: numbers.count };
			// (still air: there is no grid of it that the drops could pull at)
			this.spray = { numbers: { ...numbers, weighs: 0, air_cells: [ 0, 0, 0 ], air_cell: 0, air_corner: [ 0, 0, 0 ], one: 1 }, tiles, chances, air: kit.buffer( 'no air', 16 ), pulls: kit.buffer( 'no pulls', 16 ) };

		}
		if ( ripples ) {

			this.ripples = new Ripples( kernels, foam, shore, ripples );
			if ( ! falls ) this.quiet = kit.buffer( 'nothing comes down', m * 4 );

		}
		if ( bodies && ! this.ripples?.heaves ) throw new Error( 'sea: what goes through the water makes its waves in ripples that heave' );
		this.bodies = bodies ?? null;
		this.breathes = falls && breath ? breath : null;
		if ( silt ) this.sand = { numbers: { ...SILT, ...silt }, last: kit.buffer( 'sand in the water', m * 4 ), next: kit.buffer( 'sand in the water before', m * 4 ) };

	}

	get time(): number { return this.shore.time; }
	/** what falls free over a brink of its ground */
	get falls(): Falls | null { return this.shore.falls; }
	get apart(): number { return this.falls ? APART : 0; }
	get corner(): readonly [ number, number ] { return this.shore.corner; }
	get cells(): readonly [ number, number ] { return this.shore.cells; }
	get cell(): number { return this.shore.cell; }
	get sides(): readonly number[] { return this.shore.sides; }
	get water(): GpuBuffer { return this.shore.flat; }
	get silt(): GpuBuffer | undefined { return this.sand?.last; }

	/** Runs the water alone from rest until its waves have come in, then all of it; the air moves only round what falls, and where that is shows once the water has found its ways. */
	async start( before: number, seconds: number ): Promise<this> {

		await this.many( Math.round( before / this.shore.dt / SILT_STEPS ), ( work ) => {

			this.shore.step( work, SILT_STEPS );
			if ( this.sand ) this.stir( work, SILT_STEPS * this.shore.dt, true );

		} );
		if ( ! this.falls || ! this.breathes ) return this.go( seconds );
		await this.go( seconds / 2 );
		const box = await this.falls.found();
		if ( box ) this.breath = new Breath( this.kernels, this.falls, box, this.breathes );
		return this.go( seconds / 2 );

	}

	async go( seconds: number ): Promise<this> {

		return this.many( Math.round( seconds / this.shore.dt / FOAM_STEPS ), ( work ) => this.step( work ) );

	}

	/** So many times the same, with a pause for the GPU to catch up now and then. */
	private async many( times: number, what: ( work: Work ) => void ): Promise<this> {

		for ( let i = 0; i < times; i ++ ) {

			const work = this.kernels.work( 'the shore' );
			what( work );
			work.go();
			if ( i % 32 === 31 || i === times - 1 ) await this.kernels.kit.device.queue.onSubmittedWorkDone();

		}
		return this;

	}

	private step( work: Work ): void {

		const { kernels, shore, foam, crumbs, bubbles, spray, drops, landed, wet, ground, ripples, quiet } = this, dt = FOAM_STEPS * shore.dt, first = this.steps === 0;
		shore.step( work, FOAM_STEPS ).level( work, 6 );
		const { cells, cell, corner, front, bed, flat: water, time } = shore;
		[ foam.deep, foam.before ] = [ foam.before, foam.deep ];
		work.over( kernels.kernel( 'carry.wgsl' ), { P: { cells: foam.cells, cell: foam.cell, corner: foam.corner, from_cells: cells, from_cell: cell, from_corner: corner, time, dt, apart: shore.falls ? APART : 0, ...this.carry }, water, front, ground, flow: foam.flow, wet, deep: foam.deep, landed, boil: shore.falls?.boil ?? this.unmoved }, foam.rouse( work, { water, front, landed, cells, cell, corner, runs: 2.2 * Number( this.carry.ragged ) } ) );
		const bodies = this.bodies?.( time ), P: Block = { cells: foam.cells, cell: foam.cell, corner: foam.corner, time, count: bodies?.length ?? 0, body: Array.from( { length: 8 }, ( _, i ) => {

			const { at, way, long, wide, draft, jet, air, stir, bow, seed } = bodies?.[ i ] ?? NOBODY;
			return [ [ ...at, ...way ], [ long, wide, draft, jet ], [ air, stir, bow, seed ] ];

		} ).flat() };
		if ( bodies ) work.run( kernels.kernel( 'bodies.wgsl', 'churn' ), { P, flow: foam.flow }, foam.cells[ 0 ] / 8, foam.cells[ 1 ] / 8 );
		// (nothing was there a step before the first)
		if ( first ) work.copy( foam.deep, foam.before );
		foam.step( work, dt, { drift: true } );
		if ( ripples ) {

			const struck = shore.falls?.struck ?? quiet!, heads = ripples.heaves ? foam.heads( work ) : undefined;
			if ( bodies && heads ) work.run( kernels.kernel( 'bodies.wgsl', 'press' ), { P, heads }, foam.cells[ 0 ] / 8, foam.cells[ 1 ] / 8 );
			ripples.go( work, dt, { water, deep: foam.deep, struck, foam: foam.state, heads } );
			if ( shore.falls ) work.clear( struck );

		}
		if ( crumbs && bubbles ) work.each( kernels.kernel( 'bubbles.wgsl' ), { P: { ...crumbs, cells: foam.cells, cell: foam.cell, corner: foam.corner, dt, step: this.steps }, foam: foam.state, flow: foam.flow, sides: foam.sides, bubbles: bubbles.list }, bubbles.count );
		if ( spray && drops ) {

			const { numbers, tiles, chances, air, pulls } = spray, given = { P: { ...numbers, cells, cell, corner, dt, time, step: this.steps }, water, front, bed, drops: drops.list, landed, air, chances, pulls };
			work.each( kernels.kernel( 'spray.wgsl', 'settle' ), given, cells[ 0 ] * cells[ 1 ] );
			work.run( kernels.kernel( 'throw.wgsl', 'weigh' ), given, tiles[ 0 ] / 8, tiles[ 1 ] / 8 ).run( kernels.kernel( 'throw.wgsl', 'add' ), given, 1 );
			work.each( kernels.kernel( 'spray.wgsl' ), given, drops.count );

		}
		this.steps ++;
		if ( this.steps % AIR_STEPS === 0 ) this.breath?.go( work, AIR_STEPS * dt, { bed, water, corner, cells, cell } );
		this.since += FOAM_STEPS;
		if ( this.sand && this.since >= SILT_STEPS ) {

			this.stir( work, this.since * shore.dt );
			this.since = 0;

		}

	}

	private stir( work: Work, dt: number, level = false ): void {

		const { kernels, shore, sand } = this;
		if ( ! sand ) return;
		if ( level ) shore.level( work, 0 );
		const { cells, cell, corner, front, flat: water, time } = shore;
		work.run( kernels.kernel( 'silt.wgsl' ), { P: { ...sand.numbers, cells, cell, corner, dt, time }, water, front, last: sand.last, next: sand.next, boil: shore.falls?.boil ?? this.unmoved }, cells[ 0 ] / 8, cells[ 1 ] / 8 );
		[ sand.last, sand.next ] = [ sand.next, sand.last ];

	}

	/** Makes its water ready for a picture. */
	level( work: Work ): this {

		this.shore.level( work, 10 );
		return this;

	}

	destroy(): void {

		const { shore, foam, wet, ground, landed, bubbles, drops, spray, sand, ripples, quiet } = this;
		shore.destroy();
		foam.destroy();
		ripples?.destroy();
		this.breath?.destroy();
		quiet?.destroy();
		for ( const b of [ wet, ground, landed, this.unmoved, bubbles?.list, drops?.list, spray?.chances, spray?.air, spray?.pulls, sand?.last, sand?.next ] ) b?.destroy();

	}

}
