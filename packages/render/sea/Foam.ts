// The one foam of the whole sea, on a field of cells that lies on the still sea or, near a shore, on the water that moves there
// (foam.wgsl): what breaks gives it air and stirring, the boils of the stirred water sweep it into a net, and it bursts.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { level, pour, type Block, type Given, type Kernels, type Work } from './Kernels.ts';
import { everywhere, Lively, type Stirring, type Tiles } from './Lively.ts';
import type { WaterView } from './View.ts';
import type { Shares, Waves } from './Waves.ts';

const BANDS = 4, N = 512;

/** How a field's foam behaves: the numbers of foam.wgsl that are not worked out from others. */
export interface FoamLook {
	boil: number; rise: number; calm: number; burst: number; thin: number; full: number; press: number; yields: number; most: number; way: number; grain: number; weak: number;
	streak: number; skin: number; sharp: number; keep: number; swept: number; broad: number; filmy: number; slip: number; drags: number; sheds: number;
}
export interface BoilKind {
	/** of the boils, as wave lengths, metres */
	largest: number;
	smallest: number;
	/** the welling's share of their energy; how fast one a metre long changes; how much longer than broad they are */
	spread: number;
	pace: number;
	long: number;
	/** what the small ones get beyond the share that turbulence gives them, as a power of size */
	lean: number;
	seed: number;
	/** into how many parts a step's boiling is cut: the boils cannot bring foam farther than a quarter of a cell in one */
	subs: number;
	/** for how many seconds the fine pattern in the foam goes with the water before it sets out anew; 0: there is none */
	rides: number;
}
/** What foam does otherwise where carry.wgsl says that the water is another: a river's beside the sea. Its layer is told in the same `full`. */
export interface OtherFoam { yields: number; rise: number; burst: number; calm: number; boil: number; broad: number }
export interface FoamOptions extends Partial<FoamLook>, Partial<BoilKind> {
	other?: OtherFoam;
	/** boils that several fields read, so that all show the same net at a place; whoever made them moves them on. `larger`: how many times as large as they are this field has them */
	shared?: Boils;
	larger?: number;
	corner: readonly [ number, number ];
	cells: readonly [ number, number ];
	cell: number;
	fades?: number;
	/** a step's length, s, where it runs only over the tiles that anything happens in; by default it runs over all */
	lively?: number;
	/** water less deep than this is run over even where nothing happens in it, metres */
	shallow?: number;
	/** and all the rest once in so many steps */
	every?: number;
}

const LOOK: FoamLook = { boil: 1, rise: 0.8, calm: 1.2, burst: 0.12, thin: 6, full: 0.02, press: 0.0008, yields: 1, most: 2.5, way: 0, grain: 0.06, weak: 0, streak: 3.5, skin: 5e-5, sharp: 0, keep: 1, swept: 0, broad: 1, filmy: 1, slip: 0, drags: 0, sheds: 0 };
const BOILS: BoilKind = { largest: 6, smallest: 0.35, spread: 0.75, pace: 2.5, long: 1, lean: 0, seed: 5, subs: 1, rides: 0 };

const pick = <T extends object>( of: T, given: Partial<T> ): T => Object.fromEntries( Object.entries( of ).map( ( [ k, v ] ) => [ k, given[ k as keyof T ] ?? v ] ) ) as T;

/** The boils' velocities, a tile for each size of them ( boils.wgsl ). `sizes`: from the largest wave length on, one more than there are tiles. */
export class Boils {

	readonly all: GpuBuffer;
	readonly tiles: readonly { v: GpuBuffer; size: number; largest: number; smallest: number }[];

	constructor( private readonly kernels: Kernels, sizes: readonly number[], private readonly kind: Pick<BoilKind, 'spread' | 'pace' | 'seed'> ) {

		const { kit } = kernels;
		if ( sizes.length !== BANDS + 1 ) throw new Error( `sea: boils are of ${ BANDS } sizes` );
		this.tiles = Array.from( { length: BANDS }, ( _, i ) => ( { v: kit.buffer( 'boils', N * N * 8 ), size: N * sizes[ i + 1 ] / 4, largest: sizes[ i ], smallest: sizes[ i + 1 ] } ) );
		this.all = kit.buffer( 'boils of all sizes', BANDS * N * N * 8 );

	}

	/** As they are at a second. */
	move( work: Work, time: number ): void {

		const { kernels, tiles, all, kind: { spread, pace, seed } } = this, boil = kernels.kernel( 'boils.wgsl' ), add = kernels.kernel( 'fft.wgsl' );
		tiles.forEach( ( { v, size, largest, smallest }, i ) => {

			work.run( boil, { P: { size, largest, smallest, spread, time, pace, n: N, seed: seed + 7 * i }, sums: v }, N / 8, N / 8 );
			for ( const [ apart, down ] of [ [ 1, N ], [ N, 1 ] ] ) work.run( add, { L: { apart, down, lines: N, from_: 0 }, sums: v }, N );

		} );
		tiles.forEach( ( { v }, i ) => work.copy( v, all, { at: i * N * N * 8 } ) );

	}

	destroy(): void { for ( const b of [ this.all, ...this.tiles.map( ( t ) => t.v ) ] ) b.destroy(); }

}

/** A field of foam as it is at a moment: all that a picture of it asks for. */
export interface FoamField {
	readonly corner: readonly [ number, number ];
	readonly cells: readonly [ number, number ];
	readonly cell: number;
	readonly look: Pick<FoamLook, 'full'>;
	readonly boils: Pick<BoilKind, 'rides'>;
	readonly time: number;
	readonly state: GpuBuffer;
	readonly ways: GpuBuffer;
	/** over how many metres it fades out at its edge, into the next field or into nothing */
	readonly fades?: number;
	/** how often it has moved on */
	readonly steps: number;
	/** the tiles that have changed since it had moved so many times: a picture has to be made anew of those */
	changed( work: Work, since: number ): Tiles;
}

export class Foam implements FoamField {

	corner: readonly [ number, number ];
	readonly cells: readonly [ number, number ];
	readonly cell: number;
	readonly fades?: number;
	readonly look: FoamLook;
	readonly boils: BoilKind;
	/** foam, air, stirring, weakness of each cell (foam.wgsl) */
	state: GpuBuffer;
	/** what the water does there: its velocity, the air and the stirring that what breaks holds */
	readonly flow: GpuBuffer;
	/** the boils' speed on each cell's right and upper sides */
	readonly sides: GpuBuffer;
	/** how far the water has come, twice (grain.wgsl) */
	ways: GpuBuffer;
	/** how high the whirls of the stirred water hold its surface, metres; made when it is first asked for */
	private raised?: GpuBuffer;
	/** how deep the water is, and was a step ago; one value for all the open sea */
	deep: GpuBuffer;
	before: GpuBuffer;
	time = 0;
	steps = 0;
	/** which tiles there is anything to do in; none: in all */
	readonly lively: Lively | null;
	/** those that a step runs over */
	private now: Tiles;
	private readonly all_: Tiles | null;
	private readonly alive: GpuBuffer;
	/** the layer alone, before and after a part of a step */
	private readonly layers: GpuBuffer;

	private spare: GpuBuffer;
	private spareWays: GpuBuffer | null;
	private readonly whirls: Boils;
	private readonly own: boolean;
	private readonly band: number[][];
	private readonly tile: readonly number[] = [ 0, 1, 2, 3 ];
	private readonly other: number[][];

	constructor( private readonly kernels: Kernels, { corner, cells, cell, fades, lively, shallow, every, other, shared, larger = 1, ...rest }: FoamOptions ) {

		const { kit } = kernels, n = cells[ 0 ] * cells[ 1 ], boils = pick( BOILS, rest ), least = Math.max( boils.smallest, 3.5 * cell );
		this.corner = corner;
		this.cells = cells;
		this.cell = cell;
		this.fades = fades;
		this.look = pick( LOOK, rest );
		this.boils = { ...boils, smallest: least, largest: Math.max( boils.largest, 6 * least ) };
		const { largest, smallest, lean, long } = this.boils, even = Array.from( { length: BANDS + 1 }, ( _, i ) => largest * ( smallest / largest ) ** ( i / BANDS ) );
		this.own = ! shared;
		this.whirls = shared ?? new Boils( kernels, even, this.boils );
		// ( of shared ones those that its cells can show; where they are fewer the smallest of them still counts as the last, the largest as the first )
		const fit = this.whirls.tiles.map( ( _, i ) => i ).filter( ( i ) => ! shared || this.whirls.tiles[ i ].smallest * larger > 3.4 * cell );
		if ( fit.length === 0 ) throw new Error( `sea: none of the boils is large enough for cells of ${ cell } m` );
		const slots = Array.from( { length: BANDS }, ( _, b ) => b < fit.length - 1 ? fit[ b ] : b === BANDS - 1 ? fit[ fit.length - 1 ] : null );
		const shares = slots.map( ( i ) => { if ( i === null ) return 0; const t = this.whirls.tiles[ i ], [ a, b ] = [ t.largest * larger, t.smallest * larger ]; return ( a ** ( 2 / 3 ) - b ** ( 2 / 3 ) ) * ( a * b ) ** ( - 0.5 * lean ); } ), whole = shares.reduce( ( a, b ) => a + b );
		this.tile = slots.map( ( i ) => i ?? 0 );
		this.band = slots.map( ( i, b ) => { const t = this.whirls.tiles[ i ?? fit[ 0 ] ]; return [ t.size * larger, Math.sqrt( t.largest * t.smallest ) * larger, Math.sqrt( shares[ b ] / whole ), long ]; } );
		this.other = other ? [ [ other.yields, other.rise, other.burst, other.calm ], [ other.boil, other.broad, 0, 0 ] ] : [ [ 0, 0, 0, 0 ], [ 0, 0, 0, 0 ] ];
		const room = ( label: string, bytes: number ) => kit.buffer( label, n * bytes );
		this.state = room( 'foam', 16 );
		this.spare = room( 'foam before', 16 );
		this.flow = room( 'foam flow', 8 );
		this.sides = room( 'foam sides', 4 );
		this.layers = room( 'foam layers', 8 );
		this.lively = lively ? new Lively( kernels, { corner, cells, cell, dt: lively, shallow, every } ) : null;
		this.now = this.all_ = everywhere( kernels, cells );
		this.alive = this.lively?.alive ?? kit.buffer( 'tiles with foam', Math.ceil( cells[ 0 ] / 8 ) * Math.ceil( cells[ 1 ] / 8 ) * 4 );
		this.ways = boils.rides ? room( 'foam ways', 16 ) : kit.buffer( 'foam ways', 16 );
		this.spareWays = boils.rides ? room( 'foam ways before', 16 ) : null;
		this.deep = this.before = kit.filled( 'foam depth', new Float32Array( [ 1e3, 1e3 ] ), BUFFER.STORAGE );

	}

	private numbers( dt: number, from_ = 0, into_ = 0 ): Block {

		return { cells: this.cells, cell: this.cell, dt, corner: this.corner, time: this.time, from_, into_, step: this.steps, ...this.look, rides: this.boils.rides || 1, band: this.band, tile: this.tile, other: this.other };

	}

	/** Finds the tiles of the next step on a shore whose water has just moved. */
	rouse( work: Work, by: Stirring ): Tiles {

		if ( this.lively ) this.now = this.lively.ashore( work, by );
		return this.now;

	}

	/** The same on the open sea, where `tell` writes for each tile whether anything stirs it. */
	roused( work: Work, tell: ( stirs: GpuBuffer, size: readonly [ number, number ] ) => void ): Tiles {

		if ( this.lively ) this.now = this.lively.afloat( work, tell );
		return this.now;

	}

	changed( work: Work, since: number ): Tiles { return this.lively?.changed( work, since ) ?? this.now; }

	/** Goes on over the still sea by so many cells, whole tiles of them: what it leaves behind is lost, and where it knows nothing yet all of its state is -1 until someone fills it, with the depth of the last step. */
	slide( work: Work, by: readonly [ number, number ] ): this {

		const { kernels, cells, cell, corner, lively } = this, main = kernels.kernel( 'slide.wgsl' ), on = ( from_: GpuBuffer, into: GpuBuffer, words: number ): void => { work.run( main, { P: { cells, by, words, empty: - 1 }, from_, into }, cells[ 0 ] / 8, cells[ 1 ] / 8 ); };
		if ( by.some( ( n ) => n % 8 !== 0 ) ) throw new Error( 'sea: foam goes on by whole tiles' );
		on( this.state, this.spare, 4 );
		[ this.state, this.spare ] = [ this.spare, this.state ];
		on( this.deep, this.before, 2 );
		[ this.deep, this.before ] = [ this.before, this.deep ];
		if ( this.spareWays ) {

			on( this.ways, this.spareWays, 4 );
			[ this.ways, this.spareWays ] = [ this.spareWays, this.ways ];

		}
		this.corner = [ corner[ 0 ] + by[ 0 ] * cell, corner[ 1 ] + by[ 1 ] * cell ];
		lively?.slide( work, [ by[ 0 ] / 8, by[ 1 ] / 8 ], this.corner );
		return this;

	}

	/** It lies with its first corner there from now on: where all of it is new. */
	settle( corner: readonly [ number, number ] ): void {

		this.corner = corner;
		this.lively?.settle( corner );

	}

	/** One step on. `drift`: the water carries the foam along. */
	step( work: Work, dt: number, { drift = false } = {} ): void {

		const { kernels, cells, boils: { subs, rides }, now, alive, layers, whirls } = this, nudge = kernels.kernel( 'foam.wgsl', 'nudge' );
		this.steps ++;
		if ( this.own ) whirls.move( work, this.time );
		const { flow, deep, before, sides } = this;
		if ( drift ) {

			work.over( kernels.kernel( 'foam.wgsl', 'drift' ), { P: this.numbers( dt ), last: this.state, next: this.spare, flow, deep, before }, now );
			[ this.state, this.spare ] = [ this.spare, this.state ];

		}
		work.over( kernels.kernel( 'foam.wgsl' ), { P: this.numbers( dt ), last: this.state, next: this.spare, flow, deep, sides, alive }, now );
		[ this.state, this.spare ] = [ this.spare, this.state ];
		work.over( kernels.kernel( 'foam.wgsl', 'sweep' ), { P: this.numbers( dt ), last: this.state, boils: whirls.all, flow, deep, sides }, now );
		// (the layer goes out of the state and at the end back into it)
		const parts = Math.max( subs, 2 ), given = { layers, state: this.state, sides };
		for ( let q = 0; q < parts; q ++ ) work.over( nudge, { P: this.numbers( dt / parts, q === 0 ? 2 : ( q + 1 ) % 2, q === parts - 1 ? 2 : q % 2 ), ...given }, now );
		if ( rides && this.spareWays ) {

			work.over( kernels.kernel( 'grain.wgsl' ), { P: { cells, cell: this.cell, dt, time: this.time, anew: rides }, last: this.ways, next: this.spareWays, flow, sides }, now );
			[ this.ways, this.spareWays ] = [ this.spareWays, this.ways ];

		}
		this.time += dt;

	}

	/** How high the whirls hold the surface now; asked for once a step, after it. */
	heads( work: Work ): GpuBuffer {

		if ( ! this.boils.rides ) throw new Error( 'sea: only the whirls of water that carries its foam\'s grain along ( `rides` ) raise its surface' );
		this.raised ??= this.kernels.kit.buffer( 'heads of the whirls', this.cells[ 0 ] * this.cells[ 1 ] * 4 );
		work.over( this.kernels.kernel( 'foam.wgsl', 'heave' ), { P: this.numbers( 0 ), last: this.state, boils: this.whirls.all, deep: this.deep, ways: this.ways, heads: this.raised }, this.now );
		return this.raised;

	}

	/** Lays foam that is there from the start. */
	lay( state: Float32Array ): void {

		pour( this.kernels.kit, this.state, state );

	}

	destroy(): void {

		this.lively?.destroy();
		for ( const b of [ this.all_?.list, this.all_?.groups, this.alive, this.layers, this.state, this.spare, this.flow, this.sides, this.ways, this.spareWays, this.deep, this.before, this.raised ] ) b?.destroy();
		if ( this.own ) this.whirls.destroy();

	}

}

/** How foam hides the water (cover.wgsl). */
export interface CoverLook { white: number; whole: number; air: number; one: number; heaped: number; edge: number; grains: number; grainy: number; holed: number; ragged: number; strands: number; bulk: number; heads: number }
const COVER: CoverLook = { white: 1e3, whole: 0.45, air: 0.06, one: 1, heaped: 3.5, edge: 2, grains: 0.045, grainy: 0, holed: 2, ragged: 0.012, strands: 0, bulk: 0, heads: 0.1 };

/** The foam of several fields, the finest first, as pictures to shade by: how much it covers, the bubbles under it, how thick it is, how heaped. */
export class Cover {

	readonly map: GpuTexture;
	readonly levels: number;
	private readonly look: CoverLook;
	/** how often each field had moved on when this was laid last */
	private readonly laid: number[];

	constructor( private readonly kernels: Kernels, readonly fields: readonly FoamField[], look: Partial<CoverLook> = {} ) {

		const [ w, h ] = fields[ 0 ].cells;
		this.look = pick( COVER, look );
		this.levels = Math.floor( Math.log2( Math.min( w, h ) ) ) - 1;
		this.laid = fields.map( () => - 1 );
		this.map = layers( kernels.kit, 'foam cover', [ w, h, Math.max( fields.length, 2 ) ], this.levels );

	}

	/** The fields as they are now; gives the tiles of each that have changed since the last time. */
	lay( work: Work ): Tiles[] {

		const { kernels, map, fields, look: { grains, grainy, ...look } } = this, [ w, h ] = fields[ 0 ].cells, main = kernels.kernel( 'cover.wgsl' ), halve = kernels.kernel( 'cover.wgsl', 'halve' ), changed = fields.map( ( f, i ) => f.changed( work, this.laid[ i ] + 1 ) );
		fields.forEach( ( f, layer ) => work.over( main, { P: { cells: f.cells, layer, full: f.look.full, cell: f.cell, corner: f.corner, grains: Math.max( grains, 2.5 * f.cell ), grainy: f.boils.rides ? grainy : 0, time: f.time, anew: f.boils.rides || 1, ...look }, state: f.state, into: level( map, 0 ), ways: f.ways }, changed[ layer ] ) );
		fields.forEach( ( f, i ) => this.laid[ i ] = f.steps );
		for ( let l = 1; l < this.levels; l ++ ) work.run( halve, { large: level( map, l - 1 ), small: level( map, l ) }, ( w >> l ) / 8, ( h >> l ) / 8, fields.length );
		return changed;

	}

	/** A field has gone on: all of its picture is made anew with the next. */
	again( layer: number ): void { this.laid[ layer ] = - 1; }

	/** Where the fields lie, for drape.wgsl and water.wgsl. */
	get numbers(): Block {

		const { fields } = this;
		return { field: Array.from( { length: 4 }, ( _, i ) => fields[ i ] ? [ ...fields[ i ].corner, fields[ i ].cell, fields[ i ].fades ?? 0.06 * fields[ i ].cells[ 0 ] * fields[ i ].cell ] : [ 0, 0, 1, 1 ] ), n: fields[ 0 ].cells, fields: fields.length, levels: this.levels };

	}

	/** What froth.wgsl binds. */
	get given(): Given {

		return { T: this.numbers, cover: this.map };

	}

	destroy(): void {

		this.map.destroy();

	}

}

function layers( kit: Kit, label: string, size: readonly number[], levels: number ): GpuTexture {

	return kit.device.createTexture( { label, format: 'rgba16float', size, usage: TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, mipLevelCount: levels } );

}

/** What breaks on the open sea (whitecaps.wgsl). */
export interface Breaking {
	/** the area below which a crest spills: the higher, the more of them do */
	limit: number;
	/** metres of air that it holds then, and its stirring, m²/s² */
	air?: number;
	stir?: number;
	/** the waves that count */
	shares: Shares;
	/** how much the limit differs along a front, and how far under it a crest spills with its full strength */
	ragged?: number;
	soon?: number;
}

/** How long one step of the open sea's foam is, s; the fields farther off take two at once: their cells are so much larger that a crest crosses no more of them. */
const STEP = 1 / 30;

/** The whitecaps before a camera: four fields one behind the other, the nearest the finest, and what has broken on them in the last seconds. */
export class Whitecaps {

	readonly fields: readonly Foam[];
	readonly cover: Cover;
	private time: number;
	private steps = 0;

	constructor( private readonly kernels: Kernels, private readonly waves: Waves, view: WaterView, till: number, private readonly breaking: Breaking, { cells = 2048, sizes = [ 0.06, 0.15, 0.375, 0.94 ], seconds = 14, look = {} as Partial<CoverLook> } = {} ) {

		const [ x, y ] = view.ground( view.width / 2, view.height ), { at } = view.camera, near = [ x - at[ 0 ], y - at[ 1 ] ], far = Math.hypot( near[ 0 ], near[ 1 ] );
		this.fields = sizes.map( ( cell, k ) => {

			const side = cells * cell, corner = [ 0, 1 ].map( ( k ) => at[ k ] + near[ k ] * ( 1 + side * 0.47 / far ) - side / 2 ) as [ number, number ];
			return new Foam( kernels, { corner, cells: [ cells, cells ], cell, lively: k > 0 ? 2 * STEP : STEP, yields: 0.08, burst: 0.3, rise: 1.5, smallest: 0.22, largest: 5, lean: 0.1, long: 2, way: waves.options.weather.way, weak: 1.5, grain: 0.25, spread: 0.35, sharp: 1, pace: 0.9, swept: 2, calm: 0.5, subs: 2 } );

		} );
		this.cover = new Cover( kernels, this.fields, { white: 0.25, one: 0.9, heaped: 5, ...look } );
		this.time = till - seconds;

	}

	/** On to a moment. */
	async go( till: number ): Promise<this> {

		const { kernels, waves, fields, breaking: { limit, air = 0.8, stir = 0.25, shares, ragged = 0.03, soon = 0.06 } } = this, dt = STEP, main = kernels.kernel( 'whitecaps.wgsl' );
		while ( this.time < till - 1e-6 ) {

			this.time += dt;
			const n = ++ this.steps;
			waves.at( this.time );
			const work = kernels.work( 'whitecaps' ), bent = waves.bent( work );
			fields.forEach( ( f, k ) => {

				if ( k > 0 && ( n + k ) % 2 > 0 ) return;
				const given = { S: waves.sea( shares ), P: { cells: f.cells, cell: f.cell, limit, corner: f.corner, air, stir, way: waves.options.weather.way, ragged, soon }, bent, again: waves.again };
				work.over( main, { ...given, flow: f.flow }, f.roused( work, ( stirs, size ) => work.run( kernels.kernel( 'whitecaps.wgsl', 'near' ), { ...given, stirs }, size[ 0 ] / 8, size[ 1 ] / 8 ) ) );
				f.step( work, k > 0 ? 2 * dt : dt );

			} );
			work.go();
			if ( n % 16 === 0 ) await kernels.kit.device.queue.onSubmittedWorkDone();

		}
		const work = kernels.work( 'whitecaps cover' );
		this.cover.lay( work );
		work.go();
		waves.at( till );
		return this;

	}

	destroy(): void {

		this.cover.destroy();
		for ( const f of this.fields ) f.destroy();

	}

}
