// The water near the eye, where it really moves: windows that go with the eye over the world, one inside the other, each a piece of
// the pipeline's shore ( packages/render/sea/Shore.ts ). What comes in over a window's edge is the next wider one's water, and over the
// widest one's what the world says of its sea and its rivers on the whole ( outside.wgsl ), so a wave seen far out is the one that breaks here.
//
// They move in steps of a fixed length on the scene's clock, a little behind it. A window goes on by whole blocks of cells and takes its
// water along; where it has only just come to, it begins with what lies round it. Its ground is the land as it is known near the
// eye ( lawn/Lawn.ts ) with the stones on it.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { Kernels, Shore, type Given, type ShoreKind, type Work } from '../../render/sea/index.ts';
import { MAP } from '../land/format.ts';
import { deepIn } from '../land/rivers.ts';
import type { Things } from '../things/Things.ts';
import { Beds, topsOf } from './Beds.ts';
import bed from './bed.wgsl?raw';
import foaming from './foaming.wgsl?raw';
import type { Under } from './Foams.ts';
import outside from './outside.wgsl?raw';
import { type Rivers, NUMBERS } from './Rivers.ts';
import rivering from './rivers.wgsl?raw';
import { LIQUID, type Liquids } from './Liquids.ts';
import sea from './sea.wgsl?raw';
import shown from './shown.wgsl?raw';
import stirs from './stirs.wgsl?raw';
import type { Swell } from './Swell.ts';

/** Cells on a side of every window, and in blocks of how many it goes on. */
const SIDE = 512, BLOCK = 64;
/** Seconds of one beat: all windows' steps are so long or whole numbers of it. */
const BEAT = 1 / 60;
interface WindowKind {
	/** metres; beats of one step, or how many steps make one beat, more in a deep river ( `stepsOf` ); for how many beats the water round it is a straight line */
	cell: number;
	beats: number;
	steps: number;
	hold: number;
	/** how broad its edge is, where the water round it comes in; deeper than the first of `open` that does so too, all of it from the second on; no ground is said to lie deeper than `deepest`: there a step would carry a wave too far. Metres */
	rim: number;
	open: readonly [ number, number ];
	deepest: number;
	/** how much of what holds a river back is its bed's grain: the rest are the stones that lie in it, where the cells are fine enough for them */
	stony: number;
	/** how high the stones lie in a river's bed that only the ground's picture shows ( bed.wgsl ): none where the cells are wider than they */
	stones: number;
	/** over so many dry cells its water's level runs on */
	on: number;
	/** higher than this over the water nobody sees what it shows, metres */
	above: number;
	/** only by the sea, only over a river, or over both */
	over: 'sea' | 'river' | 'both';
	kind: Partial<ShoreKind>;
	/** what it does otherwise where there is a river and no sea */
	river: Partial<ShoreKind>;
}
/**
 * The finest first. ( `meets`: a river deepens behind every stone in it, and where it runs slowly that is no jump of its water. `sweeps`: each goes on from the last step's pressure, so few are
 * enough; and a river runs by its weight alone, as the brook of the glade does: demos/scenes/glade/waters.ts. )
 */
const WINDOWS: readonly WindowKind[] = [
	{ cell: 0.08, beats: 1, steps: 3, hold: 1, rim: 2.5, open: [ 0, 0 ], deepest: 2.5, stony: 0.8, stones: 1, on: 8, above: 40, over: 'river', kind: { keeps: 1, shallow: 0.05, soak: 0.0002, squeezed: 1, steepest: 1.5, calms: 0.004, meets: 0.5, sweeps: 2 }, river: { shallow: 1e9, sweeps: 0 } },
	{ cell: 0.25, beats: 1, steps: 1, hold: 2, rim: 9, open: [ 3.2, 4.8 ], deepest: 5, stony: 0.75, stones: 0.5, on: 8, above: 130, over: 'both', kind: { keeps: 1, sweeps: 4, shallow: 0.1, soak: 0.001 }, river: { shallow: 1e9, sweeps: 0, squeezed: 1, steepest: 1.5, meets: 0.5 } },
	{ cell: 1, beats: 2, steps: 1, hold: 2, rim: 36, open: [ 7, 12 ], deepest: 14, stony: 1, stones: 0, on: 3, above: 500, over: 'sea', kind: { keeps: 1, sweeps: 4, shallow: 0.15, soak: 0.001 }, river: {} },
];
/** No river is told to run faster than this ( bed.wgsl `still` ), metres a second. */
const RUNS = 3;
/**
 * In how many steps a window goes through its beats. A river alone moves without the pressure that holds the shortest waves back by the sea: there no step may carry such a wave, with
 * the water under it, farther than about half a cell, or every other cell leaps up, by metres, and the next one down. So the deeper the river the shorter its steps.
 */
const stepsOf = ( { cell, beats, steps, deepest, river }: WindowKind, sea: boolean, deep: number ): number => sea || river.sweeps !== 0 ? steps : Math.max( steps, Math.ceil( ( Math.sqrt( 9.81 * Math.min( deepest, deep ) ) + RUNS ) * beats * BEAT / ( 0.45 * cell ) ) );
/** Manning's n of a coast's sand; how many seconds a river takes to come back to its level. */
const ROUGH = 0.022, SINKS = 3;
/** Seconds that the water has had to settle where the eye leaps to, how many beats of that are done in one picture, and over how many seconds a window comes in where the eye has walked. */
const SETTLES = 14, AT_ONCE = 30, COMES = 1.5;
/** The ground is known more finely after so many metres on the way. */
const FINER = 6;
/** Longer than this behind the clock, seconds, and nothing makes it up any more. */
const LATE = 0.25;
/** No wider cell shows a river ( shallows.wgsl ), metres. */
const RIVERS = 0.25;
/** From higher up the net over a river does not reach as far as the windows do ( Water.ts ), metres. */
const FLOWS = 70;
/** For so many of the last of them the foam moves too, once in so many beats. */
const FOAMS = 9, FOAM_BEATS = 2;
/** The world in squares of so many metres: whether there is sea in one, and which rivers. */
const SQUARE = 32;

/** Seconds of one step, and how many of them the water round a window is a straight line for. */
const paceOf = ( { beats, hold }: WindowKind, steps: number ): { dt: number; hold: number } => ( { dt: beats * BEAT / steps, hold: hold / beats * steps } );
/** What is more sluggish than this does not run as water does ( Liquids.ts ). */
const THICK = 0.3;

/** What of a picture's frame sea.wgsl reads. */
const FRAME = 'struct Frame { eye: vec4f, lens: vec4f, world: vec4f };\n@group( 0 ) @binding( 39 ) var<uniform> frame: Frame;\n';
/** All windows' turns begin at an even beat. */
const even = ( beat: number ): number => beat - beat % 2;
const bare = ( code: string ): string => code.replace( /\/\*[\s\S]*?\*\//g, '' );

/** `stands`: none of its water has been in sight for a while, and it stands as it was; `stood`: it has done so until now; `stirs`: how much its water is stirred, now and a beat ago ( stirs.wgsl ), and `white`: its fronts and what of it whitens by being stirred, null where no river is seen in it; `front`: what tells the foam where its water whitens; `beds`: draws its ground; `part`: how much of it is shown, 0 to 1; `laid`: in how many of its turns its ground is looked at again; `from`: where the eye was when it was laid with all known that lies near, else null. */
interface Window { kind: WindowKind; shore: Shore; stirs: [ GpuBuffer, GpuBuffer ] | null; white: GpuBuffer | null; front: GpuBuffer; lies: GpuTexture; layer: number; beds: Beds; live: boolean; stands: boolean; stood: boolean; part: number; laid: number; /** whether it moves as by the sea, or as a river alone; in how many steps */ sea: boolean; steps: number; from: readonly [ number, number ] | null }
/** Whether there is sea near a place; how high the nearest river stands there, null where none is; and how deep the broadest of them is. */
interface Near { sea: boolean; river: number | null; deep: number }
export interface Grounds { /** what sea.wgsl reads ( Water.ts ) */ lies: Readonly<Record<string, GpuBuffer | GpuTexture | GpuSampler>>; heights: Float32Array; size: number; level: number; rivers: Rivers; liquids: Liquids }

/** What goes along on this water ( Foams.ts ): it moves on after every few beats, and is shown with each picture. */
export interface Rider {
	jump(): void;
	step( work: Work, x: number, y: number, over: number, windows: readonly Under[], settled: boolean ): void;
	show( time: number, gone: number, comes: number, settled: boolean, windows: readonly Under[] ): void;
}

export class Shallows {

	/** cells on a side of every window */
	static readonly side = SIDE;
	rider: Rider | null = null;

	/** what shallows.wgsl binds */
	readonly given: { shallows: GpuBuffer; flows: GpuTexture; leans: GpuTexture; stirred: GpuTexture };
	/** how much the water of a window without a river is stirred */
	private readonly calm: GpuBuffer;
	readonly kernels: Kernels;
	private readonly windows: readonly Window[];
	private readonly numbers = new Float32Array( 16 );
	private readonly beds: GpuBuffer;
	private readonly squares: { side: number; sea: Uint8Array; rivers: ReadonlyMap<number, readonly number[]> };
	/** the beat that is done next, and how many are still to be made up after a leap */
	private beat = 0;
	private owes = 0;
	private leapt = true;
	/** whether what `numbers` tells is what the card has been told, or that there is no window at all */
	private shown = false;
	/** for how many pictures all has been known that lies near the eye */
	private knows = 0;
	private known = false;

	constructor( private readonly kit: Kit, private readonly swell: Swell, things: Things, private readonly grounds: Grounds ) {

		this.kernels = new Kernels( kit, { 'coast.wgsl': FRAME + bare( sea ), 'liquids.wgsl': bare( LIQUID ), 'rivers.wgsl': bare( rivering ), 'outside.wgsl': bare( outside ), 'bed.wgsl': bare( bed ), 'shown.wgsl': bare( shown ), 'foaming.wgsl': bare( foaming ), 'stirs.wgsl': bare( stirs ) } );
		const layers = WINDOWS.length, map = ( label: string, format: string, usage: number, size: readonly number[] = [ SIDE, SIDE ] ): GpuTexture => kit.texture( label, format, size, usage );
		const tops = topsOf( kit, things );
		this.calm = kit.buffer( 'no stirs', 16 );
		this.beds = kit.buffer( 'window beds', 6 * SIDE * SIDE * 4 );
		this.given = {
			shallows: kit.buffer( 'shallows', 64, BUFFER.UNIFORM | BUFFER.COPY_DST ),
			flows: map( 'flows', 'rgba32float', TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, [ SIDE, SIDE, Math.max( 2, layers ) ] ), leans: map( 'leans', 'rgba16float', TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, [ SIDE, SIDE, Math.max( 2, layers ) ] ),
			stirred: map( 'stirred', 'r32float', TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, [ SIDE, SIDE, Math.max( 2, layers ) ] ),
		};
		this.windows = WINDOWS.map( ( kind, layer ) => {

			const lies = map( `still water ${ layer }`, 'rgba32float', TEXTURE.SAMPLED | TEXTURE.TARGET ), wider = WINDOWS[ layer + 1 ] ? layer + 1 : null;
			const shore: Shore = new Shore( this.kernels, swell.waves, {
				corner: [ 0, 0 ], cells: [ SIDE, SIDE ], cell: kind.cell, bed: null, sides: [ 1, 1, 1, 1 ], rim: kind.rim, open: kind.open, ...paceOf( kind, kind.steps ), wets: true, ...kind.kind,
				outside: ( work, outer, first, time ) => this.meet( work, layer, wider, outer, first, time ),
			} );
			const stirs: Window[ 'stirs' ] = kind.over === 'sea' ? null : [ kit.buffer( 'stirs', SIDE * SIDE * 4 ), kit.buffer( 'stirs before', SIDE * SIDE * 4 ) ], white = stirs && kit.buffer( 'white water', SIDE * SIDE * 8 );
			return { kind, shore, stirs, white, front: shore.front, lies, layer, beds: new Beds( kit, this.kernels, things, SIDE, grounds.level, tops ), live: false, stands: false, stood: false, part: 0, laid: 0, sea: true, steps: kind.steps, from: null };

		} );
		this.squares = this.squared( grounds );

	}

	/** ( What is too thick to run as water does is drawn as it lies: no window is laid over it. ) */
	private squared( { heights, size, level, rivers, liquids }: Grounds ): { side: number; sea: Uint8Array; rivers: ReadonlyMap<number, readonly number[]> } {

		const side = Math.ceil( size / SQUARE ), sea = new Uint8Array( side * side ), by = new Map<number, number[]>(), on = ( v: number ): number => Math.min( Math.max( Math.floor( ( v + size / 2 ) / SQUARE ), 0 ), side - 1 );
		for ( let k = 0; k < MAP * MAP; k ++ ) if ( heights[ k ] < level ) sea[ Math.floor( Math.floor( k / MAP ) / MAP * side ) * side + Math.floor( k % MAP / MAP * side ) ] = 1;
		for ( let o = 0; o < rivers.told.length; o += NUMBERS ) { if ( liquids.stiffAt( rivers.told[ o ], rivers.told[ o + 2 ] ) > THICK ) continue; const key = on( rivers.told[ o + 2 ] ) * side + on( rivers.told[ o ] ); if ( ! by.has( key ) ) by.set( key, [] ); by.get( key )!.push( o ); }
		return { side, sea, rivers: by };

	}

	/** Whether there is sea within so many metres of a place; and how high the nearest river stands that is, null where none is, and how deep any of them may be. */
	private near( x: number, z: number, reach: number ): Near {

		const { squares: { side, sea, rivers }, grounds: { size, rivers: { told } } } = this, on = ( v: number ): number => Math.min( Math.max( Math.floor( ( v + size / 2 ) / SQUARE ), 0 ), side - 1 );
		let some = false, far = reach, deep = 0, river: number | null = null;
		for ( let j = on( z - reach ); j <= on( z + reach ); j ++ ) for ( let i = on( x - reach ); i <= on( x + reach ); i ++ ) {

			some ||= sea[ j * side + i ] > 0;
			for ( const o of rivers.get( j * side + i ) ?? [] ) {

				const d = Math.hypot( told[ o ] - x, told[ o + 2 ] - z );
				if ( d < reach ) deep = Math.max( deep, deepIn( 2 * told[ o + 3 ] ) );
				if ( d < far ) { far = d; river = told[ o + 1 ]; }

			}

		}
		return { sea: some, river, deep };

	}

	/** Whether all windows that are wanted have settled; and whether a river moves in one. */
	ready = false;
	rivers = false;
	/** and how high the still water beside the eye stands */
	get stands(): number { return this.numbers[ 14 ]; }

	/** The eye has leapt: all of it begins anew. */
	jump(): void {

		this.leapt = true;
		this.ready = this.rivers = false;
		this.knows = 0;
		this.rider?.jump();

	}

	/** Whether a window asks what the sea is like round it for an eye at x, y, z, or soon may; one that stands, for nobody sees it, does not. */
	wades( [ x, y, z ]: readonly number[] ): boolean { return this.leapt || this.owes > 0 || this.windows.some( ( w ) => w.live && ! w.stands ) || y - this.grounds.level < 1.2 * Math.max( ...this.windows.map( ( w ) => w.kind.above ) ) && this.near( x, z, SIDE ).sea; }

	/** On to a second, for an eye at x, y, z; `gone`: the seconds since the last picture; `known`: whether all of the ground there has come; `nearest`: no water is in sight that lies nearer, metres over the ground. After the swell has moved. */
	go( [ x, y, z ]: readonly number[], time: number, gone: number, known: boolean, nearest = 0 ): void {

		// ( the ground is laid a picture later than it is known )
		if ( known ) this.knows ++;
		this.known = known;
		if ( this.leapt && this.knows < 3 ) { this.hide(); return; }
		const { windows, grounds: { level }, numbers } = this, till = Math.floor( time / BEAT + 1e-3 ) - 2, about = { ...this.near( x, z, SIDE / 2 * RIVERS ), deep: this.near( x, z, SIDE * RIVERS ).deep }, { river } = about, wanted = windows.map( ( { kind } ) => {

			const near = this.near( x, z, SIDE / 2 * kind.cell );
			return kind.over !== 'river' && near.sea && y - level < kind.above || kind.over !== 'sea' && near.river !== null && y - near.river < Math.min( kind.above, FLOWS );

		} );
		// ( where nobody sees it the water stands; that it goes on again comes a few pictures late )
		for ( const w of windows ) w.stands = this.ready && nearest > SIDE / 2 * w.kind.cell * Math.SQRT2;
		if ( ! this.leapt && windows.every( ( w ) => w.stands ) ) return;
		const stand = (): boolean => windows.some( ( w ) => w.live ) && windows.every( ( w ) => ! w.live || w.stands );
		numbers[ 14 ] = river ?? level;
		if ( this.leapt ) {

			this.leapt = false;
			for ( const w of windows ) w.live = false;
			this.owes = wanted.some( Boolean ) ? Math.round( SETTLES / BEAT ) : 0;
			this.beat = even( till - this.owes );

		}
		// ( a machine that has slept, or water that nobody saw: it stands as it was and goes on from here )
		if ( ! this.owes && Math.abs( till - this.beat ) > LATE / BEAT ) {

			this.beat = even( till );
			for ( const w of windows ) w.shore.begin( this.beat * BEAT );

		}
		const beats = this.owes ? Math.min( this.owes, AT_ONCE ) : Math.max( till - this.beat, 0 ), settled = this.owes === 0;
		for ( let k = 0; k < beats; k ++ ) {

			const work = this.kernels.work( 'shallows' );
			this.pulse( work, x, - z, wanted, settled, about );
			// ( an odd beat is the last of all windows' steps: they have all come to the same second )
			if ( this.rider && ! stand() && this.beat % FOAM_BEATS === 0 && ( settled || this.owes - k <= FOAMS / BEAT ) ) {

				const finest = windows.find( ( w ) => w.live );
				if ( finest ) finest.shore.level( work, finest.kind.on );
				this.rider.step( work, x, - z, Math.min( y - level, y - ( river ?? level ) ), windows, settled );

			}
			work.go();

		}
		if ( this.owes ) this.owes -= beats;
		const work = this.kernels.work( 'shallows shown' );
		for ( const w of windows ) {

			// ( and is found where it was shown last, wherever its window has gone )
			if ( w.live && w.stands ) continue;
			w.part = w.live ? settled ? Math.min( 1, w.part + gone / COMES ) : 1 : 0;
			numbers.set( [ ...w.shore.corner, w.kind.cell, w.part ], w.layer * 4 );
			if ( ! w.live ) continue;
			const { shore, kind, layer, lies } = w;
			shore.level( work, kind.on );
			work.run( this.kernels.kernel( 'shown.wgsl' ), { P: { cells: shore.cells, cell: kind.cell, layer, late: settled ? time - shore.time : 0 }, flat_: shore.flat, front: shore.front, bed: shore.bed, lies, stirs: w.stirs?.[ 0 ] ?? this.calm, flows_out: this.given.flows, leans_out: this.given.leans, stirred_out: this.given.stirred }, SIDE / 8, SIDE / 8 );

		}
		work.go();
		numbers[ 12 ] = SIDE;
		numbers[ 13 ] = windows.length;
		numbers[ 15 ] = gone;
		this.shown = true;
		this.kit.device.queue.writeBuffer( this.given.shallows, 0, numbers );
		if ( ! stand() ) this.rider?.show( time, gone, COMES, settled, windows );
		this.ready = this.owes === 0;
		this.rivers = river !== null && windows.some( ( w ) => w.live && w.kind.cell <= RIVERS );

	}

	/** farther from the eye than this none of it is shown, metres: half a window from corner to corner, and as much as its middle may lie beside the eye */
	static readonly farthest = 0.75 * SIDE * Math.max( ...WINDOWS.map( ( { cell } ) => cell ) );

	/** Whether any of what is shown reaches between two corners, x and z. */
	reaches( x0: number, z0: number, x1: number, z1: number ): boolean {

		const { numbers } = this;
		return this.shown && this.windows.some( ( { layer, kind } ) => {

			const [ x, back, , part ] = numbers.subarray( layer * 4, layer * 4 + 4 ), wide = SIDE * kind.cell;
			return part > 0 && x1 > x && x0 < x + wide && z1 > - back - wide && z0 < - back;

		} );

	}

	/** None of it is shown. */
	private hide(): void { this.shown = false; this.kit.device.queue.writeBuffer( this.given.shallows, 0, new Float32Array( 16 ) ); }

	/** One beat for an eye at x, y of the still sea: first each window goes where it belongs, then those move on whose step begins, the widest first. */
	private pulse( work: Work, x: number, y: number, wanted: readonly boolean[], settled: boolean, near: Near ): void {

		const now = this.beat ++, { river } = near;
		for ( const w of [ ...this.windows ].reverse() ) {

			const { kind, shore } = w;
			if ( ! wanted[ w.layer ] ) { w.live = false; continue; }
			if ( now % kind.hold === 0 ) { this.pace( w, near ); this.follow( work, w, x, y, now, settled ); }
			if ( ! w.live || now % kind.beats !== 0 ) continue;
			if ( w.stands ) { w.stood = true; continue; }
			if ( w.stood ) {

				if ( now % 2 ) continue;
				w.stood = false;
				shore.begin( now * BEAT );

			}
			// ( by the sea next to nothing of it is dry )
			shore.dry = ! w.sea;
			shore.step( work, w.steps, w.sea ? {} : kind.river );
			w.front = shore.front;
			if ( w.stirs && w.white && river !== null ) {

				w.stirs.reverse();
				work.run( this.kernels.kernel( 'stirs.wgsl' ), { P: { cells: shore.cells, cell: kind.cell, dt: kind.beats * BEAT }, water: shore.now, front: shore.front, bed: shore.bed, last: w.stirs[ 1 ], next: w.stirs[ 0 ], white: w.white }, SIDE / 8, SIDE / 8 );
				w.front = w.white;

			}
			// ( for the edges of the next finer one, which lie in the water )
			if ( wanted[ w.layer - 1 ] ) shore.level( work, 1 );

		}

	}

	/** As the water moves that is near: only where the last straight line of what is round the window ends. */
	private pace( w: Window, { sea, deep }: Near ): void {

		const steps = stepsOf( w.kind, sea, deep );
		w.sea = sea;
		if ( steps === w.steps ) return;
		w.steps = steps;
		w.shore.pace( paceOf( w.kind, steps ) );

	}

	/** A window goes to where the eye is, if that is off its middle, and what is new to it is filled. */
	private follow( work: Work, w: Window, x: number, y: number, now: number, settled: boolean ): void {

		const { kind: { cell }, shore } = w, side = SIDE * cell, block = BLOCK * cell, off = [ x, y ].map( ( v, k ) => v - shore.corner[ k ] - side / 2 );
		const far = off.some( ( d ) => Math.abs( d ) > side * 0.75 );
		if ( ! w.live || far ) {

			// ( as if it had come from very far: all of it is new )
			shore.corner = [ x, y ].map( ( v ) => Math.round( v / block ) * block - side / 2 ) as [ number, number ];
			this.slide( work, w, [ 2 * SIDE, 0 ] );
			shore.corner = [ shore.corner[ 0 ] - 2 * side, shore.corner[ 1 ] ];
			shore.begin( now * BEAT );
			w.live = true;
			w.part = settled ? 0 : 1;

		} else {

			const by = off.map( ( d ) => Math.abs( d ) > 0.65 * block ? Math.sign( d ) * BLOCK : 0 ) as [ number, number ];
			if ( by[ 0 ] || by[ 1 ] ) this.slide( work, w, by );
			// ( the ground may have become finer meanwhile )
			else if ( -- w.laid > 0 ) return;
			// ( but not where the eye has hardly gone on: laying it all at once is dear )
			else if ( this.known && w.from && Math.hypot( x - w.from[ 0 ], y - w.from[ 1 ] ) < FINER ) { w.laid = 60; return; }

		}
		w.laid = 60;
		w.from = this.known ? [ x, y ] : null;
		this.lay( work, w );
		shore.meet( work );
		const { buffer: sea, first } = shore.outer;
		work.run( this.kernels.kernel( 'within.wgsl', 'fresh' ), { P: { cells: shore.cells, cell, first, corner: shore.corner, wide_cell: 1, wide_corner: [ 0, 0 ], wide_cells: [ 1, 1 ] }, sea, bed: shore.bed, water: shore.now }, SIDE / 8, SIDE / 8 );

	}

	/** All that a window knows goes on by so many cells. */
	private slide( work: Work, { shore, stirs }: Window, by: readonly [ number, number ] ): void {

		shore.slide( work, by );
		if ( ! stirs ) return;
		stirs.reverse();
		work.run( this.kernels.kernel( 'slide.wgsl' ), { P: { cells: shore.cells, by, words: 1, empty: - 1 }, from_: stirs[ 1 ], into: stirs[ 0 ] }, SIDE / 8, SIDE / 8 );

	}

	/** What sea.wgsl reads, for whoever asks from here. */
	get coast(): Given {

		const { grounds: { lies, size, level, rivers } } = this;
		return { ...lies, ...rivers.lies, frame: { eye: [ 0, 0, 0, 0 ], lens: [ 0, 0, 0, level ], world: [ size / 2, 0, 0, 0 ] } };

	}

	/** What is round a window at a second. */
	private meet( work: Work, layer: number, wider: number | null, outer: GpuBuffer, first: number, time: number ): void {

		const { kernels, windows, swell: { waves } } = this, { shore: { cells, cell, corner, bed, now }, lies } = windows[ layer ], wide = wider === null ? null : windows[ wider ];
		if ( wide?.live ) {

			const { shore } = wide;
			work.run( kernels.kernel( 'within.wgsl' ), { P: { cells, cell, first, corner, wide_cell: shore.cell, wide_corner: shore.corner, wide_cells: shore.cells }, wide: shore.flat, outer }, SIDE / 8, SIDE / 8 );
			// ( and a river's level holds here too, or what the windows think of its speed would part them )
			if ( windows[ layer ].kind.over !== 'sea' ) work.run( kernels.kernel( 'outside.wgsl', 'drawn' ), { ...this.coast, P: { cells, cell, first, corner, time, sinks: SINKS }, outer, bed, water: now, lies }, SIDE / 8, SIDE / 8 );
			return;

		}
		// ( the waves of the picture's second are there already; those of one long past are not )
		if ( this.owes ) waves.move( work, time, { maps: false } );
		work.run( kernels.kernel( 'outside.wgsl' ), { ...this.coast, S: waves.sea(), P: { cells, cell, first, corner, time, sinks: SINKS }, sums: waves.sums, outer, bed, water: now, lies }, SIDE / 8, SIDE / 8 );

	}

	/** The ground under a window, as the water feels it, and how high its water stands when it is still. */
	private lay( work: Work, w: Window ): void {

		const { kernels, beds, grounds: { level, rivers } } = this, { kind: { cell, deepest, stony, stones }, shore: { corner, cells, bed: into, now }, lies } = w;
		const P = { cells, cell, level, corner, rough: ROUGH, stony, stones, deepest, from_: 0, into: 0, step: 0 }, given = { P, ...this.coast, heights: w.beds.heights, beds, lies, bed: into, water: now };
		w.beds.draw( work, { corner, cell, least: 0.8 * cell }, this.coast );
		work.draw( { colorAttachments: [ { view: lies.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' } ] }, ( pass, set ) => {

			if ( ! rivers.count ) return;
			set( kernels.drawer( 'bed.wgsl', { vertex: 'everywhere', fragment: 'still', targets: [ { format: 'rgba32float' } ] } ), given );
			pass.draw( 3 );

		}, 'window rivers' );
		const run = ( entry: string, more = {} ): void => { work.run( kernels.kernel( 'bed.wgsl', entry ), { ...given, P: { ...P, ...more } }, SIDE / 8, SIDE / 8 ); };
		run( 'lay_out' );
		for ( let k = 0; k < 5; k ++ ) run( 'smooth_out', { from_: k, into: k + 1, step: 2 ** k } );
		run( 'settle' );

	}

}
