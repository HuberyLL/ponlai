// The foam on the water that really moves near the eye, and how wet that leaves the ground: the pipeline's one foam ( packages/render/sea/Foam.ts )
// on fields that go with the eye as the windows of water do ( Shallows.ts ), one inside the other. Each takes the water of the finest window over a
// place, on its own ground, and what it has only just come to begins as the next wider one has it. foams.wgsl reads them.
//
// All fields read the same boils, so where one takes over from the next both have the net at the same places.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { Boils, CARRY, Cover, Foam, type FoamOptions, type Given, type Kernels, level, type Shore, type Work } from '../../render/sea/index.ts';
import type { Things } from '../things/Things.ts';
import { Beds, topsOf } from './Beds.ts';

/** Cells on a side of every field. */
const SIDE = 1024;
interface FieldKind {
	/** metres; it moves on in every so manieth step of all of them, that one of its turn; in how many parts a step's boiling is cut */
	cell: number;
	every: number;
	turn: number;
	subs: number;
	/** in blocks of how many cells it goes on, where no window of water is just as wide: with such a one it goes along */
	block: number;
	/** higher than this over the water nobody sees what it shows, metres */
	above: number;
	/** how many times as large as the others' its boils are */
	larger: number;
}
/** The finest first. */
const FIELDS: readonly FieldKind[] = [
	{ cell: 0.03, every: 1, turn: 0, subs: 4, block: 64, above: 45, larger: 1 },
	{ cell: 0.125, every: 2, turn: 0, subs: 4, block: 128, above: 170, larger: 1 },
	{ cell: 0.5, every: 2, turn: 1, subs: 2, block: 128, above: 500, larger: 4.2 },
];
/** The boils that they share, by size, metres. */
const SIZES = [ 3, 1.3, 0.43, 0.21, 0.105 ];
/** Foam that a gentle swell leaves on sand, and what is otherwise on a river: the numbers of the accepted cove and brook ( demos/scenes/cove/coasts.ts, demos/scenes/glade/waters.ts ); a river's layer counts in the sea's `full`. */
const SEA: Partial<FoamOptions> = { yields: 0.026, rise: 4.5, lean: 0.1, long: 1.2, streak: 4, weak: 1.5, burst: 0.2, thin: 5, sharp: 1, keep: 1, swept: 2, calm: 1, press: 0.0008, broad: 5, filmy: 0.3, slip: 0.4, drags: 2.2, rides: 3, way: Math.PI / 2 };
const RIVER = { yields: 0.17, rise: 1.2, burst: 2.2, calm: 1.6, boil: 0.7, broad: 1 };
const BOILS = { spread: 0.35, pace: 0.9, seed: 5 };
const CARRIES = { ...CARRY, lip: 0.5, film: 6, ragged: 0.5, uneven: 0.08, torn: 0.08, rubs: 0.01, rivers: 1, river: [ 0.02, 0.5, 1, 0 ], ride: [ 0, 3.13 ] };
/** ( pricked with holes and frayed as from near by: it is looked at from where one stands ) */
const COVERS = { white: 0.3, one: 0.88, heaped: 14, whole: 0.7, air: 0.15, edge: 1, grainy: 0.7, holed: 2, ragged: 0.02, grains: 0.08 };
/** So high the sea has come at an open coast in the last hours, metres over its rest. */
const REACH = 0.8;
/** Ground that only dries is run over once in so many steps; its own ground is looked at again once in so many. */
const DRIES = 10, LOOKS = 60;
/** Stones less broad than so many cells, or than this, do not count, metres. */
const LEAST = 1.2, SMALLEST = 0.06;
/** Cells of water round a field that are given it too. */
const MORE = 4;

/** A window of water as the foam asks for it. */
export interface Under { readonly shore: Shore; /** where it whitens, and how fast it rises */ readonly front: GpuBuffer; readonly live: boolean; readonly part: number }
/** `water`, `front`: what lies under it, as one piece of shore, of so many cells so wide from a corner on */
interface Field { kind: FieldKind; layer: number; foam: Foam; ground: GpuBuffer; wet: GpuBuffer; beds: Beds; under: { water: GpuBuffer; front: GpuBuffer; cells: number; cell: number; corner: readonly [ number, number ] }; live: boolean; part: number; looks: number }

export class Foams {

	/** what foams.wgsl binds */
	readonly given: { froths: GpuBuffer; froth_map: GpuTexture; wet_map: GpuTexture; froth_smooth: object };
	private readonly boils: Boils;
	private readonly fields: readonly Field[];
	private readonly cover: Cover;
	private readonly aside: GpuBuffer;
	private readonly nothing: GpuBuffer;
	private readonly numbers = new Float32Array( 16 );
	private steps = 0;
	private boiled = false;
	/** whether any has moved since the last picture */
	private moved = false;

	/** `coast`: what sea.wgsl and rivers.wgsl read; `kernels`: those of the windows, which know foaming.wgsl; `side`: how many cells a window has on a side. */
	constructor( private readonly kit: Kit, private readonly kernels: Kernels, things: Things, private readonly coast: Given, private readonly sea: number, private readonly side: number ) {

		const cells = SIDE * SIDE, tops = topsOf( kit, things );
		this.boils = new Boils( kernels, SIZES, BOILS );
		this.aside = kit.buffer( 'foam aside', cells * 8 );
		this.nothing = kit.buffer( 'nothing lands', 16 );
		this.fields = FIELDS.map( ( kind, layer ) => {

			const foam = new Foam( kernels, { ...SEA, corner: [ 0, 0 ], cells: [ SIDE, SIDE ], cell: kind.cell, subs: kind.subs, lively: kind.every / 30, every: DRIES, shared: this.boils, larger: kind.larger, other: RIVER } );
			// ( until a shore gives them it has only one value for each )
			foam.deep.destroy();
			foam.deep = kit.buffer( 'foam depth', cells * 8 );
			foam.before = kit.buffer( 'foam depth before', cells * 8 );
			return { kind, layer, foam, ground: kit.buffer( 'ground under the foam', cells * 4 ), wet: kit.buffer( 'wet ground', cells * 8 ), beds: new Beds( kit, kernels, things, SIDE, sea, tops ), under: { water: kit.buffer( 'water under the foam', side * side * 16 ), front: kit.buffer( 'fronts under the foam', side * side * 8 ), cells: side, cell: 1, corner: [ 0, 0 ] as const }, live: false, part: 0, looks: 0 };

		} );
		this.cover = new Cover( kernels, this.fields.map( ( f ) => f.foam ), COVERS );
		this.given = {
			froths: kit.buffer( 'froths', 64, BUFFER.UNIFORM | BUFFER.COPY_DST ), froth_map: this.cover.map, froth_smooth: kit.sampler( 'froth', true ),
			wet_map: kit.texture( 'wet near the eye', 'rgba16float', [ SIDE, SIDE, FIELDS.length ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', this.cover.levels ),
		};

	}

	/** The eye has leapt: all of them begin anew. */
	jump(): void {

		for ( const f of this.fields ) { f.live = false; f.part = 0; }
		this.numbers.fill( 0 );
		this.kit.device.queue.writeBuffer( this.given.froths, 0, this.numbers );

	}

	/** One step for an eye at x, y of the still sea and so high over the water, after all windows have come to the same second and their surfaces are ready ( Shore.ts `level` ). `settled`: what comes now is seen coming. */
	step( work: Work, x: number, y: number, over: number, windows: readonly Under[], settled: boolean ): void {

		const step = this.steps ++, some = windows.find( ( w ) => w.live );
		if ( ! some ) { for ( const f of this.fields ) f.live = false; return; }
		const { time } = some.shore;
		let boils = false;
		for ( const f of [ ...this.fields ].reverse() ) {

			const { kind, foam } = f, dt = kind.every / 30, along = windows.find( ( w ) => Math.abs( w.shore.cell * this.side - kind.cell * SIDE ) < 1e-3 );
			if ( over > kind.above || along && ! along.live ) { f.live = false; continue; }
			if ( f.live && step % kind.every !== kind.turn ) continue;
			// ( they turn over so slowly that every other step sees them as they were )
			if ( ! boils && ( ! this.boiled || step % 2 === 0 ) ) { this.boils.move( work, time ); this.boiled = true; }
			boils = this.moved = true;
			const came = this.follow( work, f, x, y, along?.shore ?? null, settled );
			this.gather( work, f, windows );
			this.found( work, f, came, time );
			foam.time = time - dt;
			[ foam.deep, foam.before ] = [ foam.before, foam.deep ];
			const { water, front, cells, cell, corner } = f.under;
			work.over( this.kernels.kernel( 'carry.wgsl' ), {
				P: { cells: foam.cells, cell: foam.cell, corner: foam.corner, from_cells: [ cells, cells ], from_cell: cell, from_corner: corner, time, dt, apart: 0, ...CARRIES },
				water, front, ground: f.ground, flow: foam.flow, wet: f.wet, deep: foam.deep, landed: this.nothing, boil: this.nothing,
			}, foam.rouse( work, { water, front, landed: this.nothing, cells: [ cells, cells ], cell, corner, runs: 2.2 * CARRIES.ragged } ) );
			foam.step( work, dt, { drift: true } );

		}

	}

	/** A field goes to where it belongs; tells whether any of it is new. */
	private follow( work: Work, f: Field, x: number, y: number, along: Shore | null, settled: boolean ): boolean {

		const { kind: { cell, block }, foam } = f, side = SIDE * cell, wide = block * cell, to = along ? along.corner : [ x, y ].map( ( v, k ) => {

			const off = v - foam.corner[ k ] - side / 2;
			return ! f.live || Math.abs( off ) > 0.65 * wide ? Math.round( v / wide ) * wide - side / 2 : foam.corner[ k ];

		} ), by = to.map( ( v, k ) => Math.round( ( v - foam.corner[ k ] ) / cell ) ) as [ number, number ];
		if ( f.live && by[ 0 ] === 0 && by[ 1 ] === 0 ) return false;
		// ( from very far: all of it is new )
		if ( ! f.live || by.some( ( n ) => Math.abs( n ) >= SIDE ) ) {

			by[ 0 ] = 2 * SIDE;
			by[ 1 ] = 0;
			f.part = settled ? 0 : 1;
			f.live = true;

		}
		foam.slide( work, by );
		work.run( this.kernels.kernel( 'slide.wgsl' ), { P: { cells: foam.cells, by, words: 2, empty: 0 }, from_: f.wet, into: this.aside }, SIDE / 8, SIDE / 8 ).copy( this.aside, f.wet );
		foam.settle( to as [ number, number ] );
		this.cover.again( f.layer );
		f.looks = 0;
		return true;

	}

	/** The water over a field as one piece, of the finest windows that are not too fine to cover it. */
	private gather( work: Work, f: Field, windows: readonly Under[] ): void {

		const { side, kernels } = this, { foam, under } = f, most = SIDE * foam.cell, counts = windows.map( ( w ) => w.live && w.shore.cell * 1.001 >= most / side ), finest = windows[ Math.max( counts.indexOf( true ), 0 ) ].shore, { cell } = finest, more = most / cell + 2 * MORE > side ? 0 : MORE;
		under.cell = cell;
		under.cells = Math.min( Math.ceil( most / cell ) + 2 * more, side );
		under.corner = foam.corner.map( ( v, k ) => finest.corner[ k ] + ( Math.floor( ( v - finest.corner[ k ] ) / cell + 1e-3 ) - more ) * cell ) as [ number, number ];
		const one = ( k: number ): Under => windows[ k ] ?? windows[ 0 ], shore = ( k: number ): Shore => one( k ).shore;
		work.run( kernels.kernel( 'foaming.wgsl', 'gather' ), {
			A: { place: [ 0, 1, 2 ].map( ( k ) => counts[ k ] ? [ ...shore( k ).corner, shore( k ).cell, 1 ] : [ 0, 0, 1, 0 ] ), cells: [ under.cells, under.cells ], cell, side, corner: under.corner },
			water_a: shore( 0 ).flat, water_b: shore( 1 ).flat, water_c: shore( 2 ).flat, front_a: one( 0 ).front, front_b: one( 1 ).front, front_c: one( 2 ).front, water_out: under.water, front_out: under.front,
		}, under.cells / 8, under.cells / 8 );

	}

	/** Its ground, and what it begins with where it is new. */
	private found( work: Work, f: Field, came: boolean, time: number ): void {

		// ( the ground may have become finer meanwhile )
		if ( f.looks -- > 0 ) return;
		f.looks = LOOKS;
		const { kernels, coast, sea, fields } = this, { foam, foam: { cell, corner, cells }, under, beds, ground, wet } = f, wider = fields[ f.layer + 1 ], wide = wider?.live ? wider : null, { water } = under;
		beds.draw( work, { corner, cell, least: Math.max( LEAST * cell, SMALLEST ) }, coast );
		const P = { cells, cell, level: sea, corner, time, reach: REACH, from_cells: [ under.cells, under.cells ], from_cell: under.cell, from_corner: under.corner, wide_cell: wide?.foam.cell ?? 0, wide_corner: wide?.foam.corner ?? [ 0, 0 ] };
		work.run( kernels.kernel( 'foaming.wgsl', 'lay' ), { ...coast, P, heights: beds.heights, ground_out: ground }, SIDE / 8, SIDE / 8 );
		if ( came ) work.run( kernels.kernel( 'foaming.wgsl', 'fresh' ), { ...coast, P, state: foam.state, deep: foam.deep, wet, ground, water, wide_state: wide?.foam.state ?? this.nothing, wide_wet: wide?.wet ?? this.nothing }, SIDE / 8, SIDE / 8 );

	}

	/** Makes the pictures of them for a second; `gone`: the seconds since the last picture, `comes`: how many a field takes to come in; `windows`: as `step`. */
	show( time: number, gone: number, comes: number, settled: boolean, windows: readonly Under[] ): void {

		const { kernels, fields, cover, given, numbers } = this;
		if ( this.moved && settled ) {

			const work = kernels.work( 'foam shown' ), changed = cover.lay( work ), halve = kernels.kernel( 'cover.wgsl', 'halve' ), { wet_map: map } = given;
			fields.forEach( ( { wet, foam }, layer ) => work.over( kernels.kernel( 'foaming.wgsl', 'wets' ), { W: { cells: foam.cells, layer }, wet_now: wet, into: level( map, 0 ) }, changed[ layer ] ) );
			for ( let l = 1; l < cover.levels; l ++ ) work.run( halve, { large: level( map, l - 1 ), small: level( map, l ) }, ( SIDE >> l ) / 8, ( SIDE >> l ) / 8, fields.length );
			work.go();
			this.moved = false;

		}
		for ( const f of fields ) {

			const { kind, foam, layer } = f, along = windows.find( ( w ) => Math.abs( w.shore.cell * this.side - kind.cell * SIDE ) < 1e-3 );
			f.part = f.live ? settled ? Math.min( 1, f.part + gone / comes ) : 1 : 0;
			// ( one that goes along with a window is shown as that is: else there were a while without any foam )
			numbers.set( [ ...foam.corner, foam.cell, settled && f.live ? along ? along.part : f.part : 0 ], layer * 4 );
			numbers[ 12 + layer ] = settled ? Math.min( Math.max( time - foam.time, 0 ), 0.15 ) : 0;

		}
		numbers[ 15 ] = SIDE;
		this.kit.device.queue.writeBuffer( given.froths, 0, numbers );

	}

}
