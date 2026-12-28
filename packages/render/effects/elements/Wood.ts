// Wood: it grows while one looks. Stems run along a shape, wound into ropes, their tips rolled up as a fern's are; behind
// the tip they grow thick and their skin becomes bark, leaves unfold on them one after another, tendrils roll up and a few
// flowers open; and what is old dries, drops its leaves and crumbles, while others come. The sap that runs in it shines a little.
//
// Nothing of it is kept: a bit of a stem has a second at which the tip passed it, and how it looks follows from how long
// ago that is (wood.wgsl). Which stems there are just now is worked out here, all their places by the shaders.
import { BUFFER, type Bindings, type GpuBuffer, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import { Specks } from '../../light/Specks.ts';
import { GREATER, SUNWARD, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { nightly } from '../energies.ts';
import type { Lamp } from '../../light/Lamps.ts';
import { lampFor, placesOn, standsAt, type Holding } from '../Held.ts';
import { disc, going, shell, swells } from '../Shape.ts';
import type { Fits } from '../trials.ts';
import { WRITES, type Writes } from '../Writes.ts';
import { Growing, STEM, isLeft, type Rooted, type Standing } from './WoodStems.ts';
import { POINT, arches, heart, windings } from './WoodWays.ts';
import common from '../../light/common.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import shape from '../shape.wgsl?raw';
import power from '../power.wgsl?raw';
import lumps from '../lumps.wgsl?raw';
import castmap from '../castmap.wgsl?raw';
import castown from '../castown.wgsl?raw';
import code from './wood.wgsl?raw';
import grows from './woodgrows.wgsl?raw';
import drawn from './wooddrawn.wgsl?raw';
import leaves from './woodleaves.wgsl?raw';
import dust from './wooddust.wgsl?raw';

/** What an energy says of it beside what every energy says (Energy.ts: `runs` is how fast it grows, metres a second; `lives` how long a bit of it stands before it dries). Lengths are metres. */
export interface Grown {
	/** how many ropes there are when it is full, how many stems are wound into each, and how many thin ones run round it */
	ropes: number;
	twines: number;
	runners: number;
	/** for how long the thinner of them keep coming, seconds, once the first are there */
	keeps: number;
	/** half how thick the thickest stem is, and what part of that the thinnest are; how far those of a rope lie apart, 1: they touch; and how long one turn of it is */
	thick: number;
	least: number;
	loose: number;
	pitch: number;
	/** how far one grows, at the most; where on its line it sets out, 0 to 1, if not anywhere */
	reaches: number;
	sets?: number;
	/** how steeply it climbs round the limbs of the shape, 0 to 1, if it does not go the way of its lines, and what part of its height is kept clear of it at the top, for a face; or that it goes through the middle of it */
	climbs?: number;
	clear?: number;
	heart?: boolean;
	/** how high its last arch is, for roots that run out from the middle of a flat shape in and out of the ground, and how far it is from one arch to the next */
	leaps?: number;
	bounds?: number;
	/** how many of those roots are great ones: they reach as high as that, at the rim; the others are small */
	great?: number;
	/** how far off the shape its tips end, how tightly they are rolled up, and at 0 are pointed buds */
	lifts: number;
	rolls: number;
	/** how long a leaf takes to open, seconds; a bit of a stem grows thick in as long, and then its bark comes */
	opens: number;
	/** how much thinner it is toward its end; 0.8 if nothing is said */
	tapers?: number;
	/** how far it strays from its way, how high over the shape it runs and how deep in it the deepest, and how long its rolled tip is */
	strays: number;
	high: number;
	deep?: number;
	crook: number;
	/** how many times it winds round the shape in a metre, for one whose lines lie side by side all round it: a serpent, a ring, a blade */
	winds?: number;
	/** how long the last of them comes behind the first, seconds, where the shape moves on and leaves them */
	lags?: number;
	/** how far its leaves are apart, how much of it is bare of them, 0 to 1, up to what part of its length there are any, how long the largest are, and how much they lie on the shape, 0 to 1 */
	every: number;
	bare: number;
	leafy?: number;
	leaf: number;
	lies: number;
	/** how many leaves there are to a flower, and to a tendril; 0: none */
	blooms: number;
	tendrils: number;
	/** how long it takes to dry and fall to pieces, seconds */
	withers: number;
	/** how brightly its sap shines, over `hot` and `cool`; and how many grains of pollen hang round it */
	sap: number;
	pollen: number;
	/** how brightly it is lit from among its leaves, whatever its shape is; and how deep inside that the light hangs */
	lights: number;
	within?: number;
}

export const wood = element<Grown>( 'wood', {
	ropes: 6, twines: 3, runners: 1, keeps: 1, thick: 0.02, least: 0.35, loose: 1.05, pitch: 0.45, reaches: 1.6, lifts: 0.04, rolls: 1, opens: 0.8, strays: 0.02, high: 0.012, crook: 0.12, every: 0.08, bare: 0.4, leaf: 0.14, lies: 0, blooms: 19, tendrils: 6, withers: 0.7, sap: 0.0014, pollen: 20, lights: 0.0004,
	runs: 1.6, lives: 2.6, hot: nightly( [ 0.8, 1, 0.24 ] ), cool: nightly( [ 0.42, 0.8, 0.16 ], 0.4 ), gives: 0,
} );
/** The light that comes out from among its leaves: warm, so that bark, leaf and flower each keep a colour of their own in it. */
const LIGHT = nightly( [ 1, 0.88, 0.62 ] );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const woodOn: Fits<typeof wood> = {
	// (on its skin: the lines of a ball lie at any depth, and whether it is full or hollow was up to the seed)
	ball: [ { what: { ropes: 13, keeps: 1.3, thick: 0.017, least: 0.25, pitch: 0.2, reaches: 0.75, lifts: 0.08, strays: 0.014, high: 0, deep: 0.075, crook: 0.11, opens: 0.5, every: 0.07, leaf: 0.12, runs: 0.95, blooms: 9, within: 0.065, lights: 0.0009 }, where: shell( 0.135 ) } ],
	stream: [ { what: { clings: 0, sets: 0.88, ropes: 7, thick: 0.027, least: 0.3, deep: 0.13, winds: 0.45, lags: 0.25, strays: 0.03, pitch: 0.6, crook: 0.2, opens: 0.4, every: 0.12, bare: 0.42, leaf: 0.17, within: 0.05, lights: 0.0032 } } ],
	person: [ { what: { ropes: 25, twines: 1, keeps: 1.3, thick: 0.02, least: 0.3, climbs: 0.42, clear: 0.13, reaches: 1.5, pitch: 0.2, lifts: 0.05, strays: 0.008, high: 0.022, crook: 0.075, every: 0.048, bare: 0.15, leaf: 0.135, lies: 0.75, runs: 1.4, lives: 6, blooms: 17, tendrils: 7, lights: 0.0015 } } ],
	ring: [ { what: { ropes: 7, thick: 0.026, keeps: 0.6, reaches: 3.8, runs: 4.5, opens: 0.5, winds: 0.8, deep: 0.06, every: 0.09, leaf: 0.17, blooms: 13, lights: 0.0022 } } ],
	blade: [ { what: { ropes: 1, twines: 4, thick: 0.022, loose: 0.8, heart: true, pitch: 0.2, reaches: 1.2, lifts: 0, rolls: 0, sets: 0, strays: 0.003, high: 0, crook: 0.03, tapers: 1.1, every: 0.1, bare: 0.2, leafy: 0.45, leaf: 0.12, lies: 0.6, runs: 2, opens: 0.24, lives: 6, blooms: 0, tendrils: 9, lights: 0.007 } } ],
	// (it runs out through the ground: roots that arch out of it one behind the other)
	wave: [ { what: { ropes: 31, great: 9, twines: 1, keeps: 0, thick: 0.06, least: 0.4, leaps: 0.69, bounds: 1, tapers: 0.2, reaches: 4, lifts: 0, rolls: 0, strays: 0.012, high: 0, pitch: 0.28, crook: 0.06, opens: 0.12, every: 0.04, bare: 0.2, leaf: 0.13, tendrils: 5, runs: 31, lives: 1.6, lights: 0.002 }, where: going( disc( 1.8, 0.15 ), swells( () => 1, [ 0, - 0.88, 0 ] ) ), how: { points: [ [ 0, 1 ], [ 1.1, 1 ], [ 1.9, 0 ] ] } } ],
	phoenix: [
		{ what: { ropes: 166, twines: 1, runners: 0, keeps: 0.3, thick: 0.008, least: 0.8, reaches: 1.3, lifts: 0, sets: 0, strays: 0.004, high: 0, crook: 0.05, every: 0.036, bare: 0.1, leaf: 0.1, lights: 0.0038, lies: 1, runs: 1.6, lives: 6, blooms: 0, tendrils: 0 } },
		{ what: { ropes: 38, twines: 1, runners: 0, keeps: 0, thick: 0.012, least: 0.8, reaches: 1.6, lifts: 0, sets: 0, strays: 0.006, high: 0, crook: 0.03, every: 0.035, bare: 0.3, leaf: 0.07, lights: 0.0038, lies: 0.9, runs: 2.2, lives: 6, blooms: 0, tendrils: 0 } },
		{ what: { ropes: 45, twines: 1, runners: 0, keeps: 0.3, thick: 0.009, least: 0.7, reaches: 2.2, lifts: 0, sets: 0, strays: 0.012, high: 0, crook: 0.08, every: 0.036, bare: 0.1, leaf: 0.1, lights: 0.0038, lies: 1, runs: 2.2, lives: 6, blooms: 31, tendrils: 9 } },
	],
};

/** Numbers to a node and to a leaf (wood.wgsl), nodes to a tendril and its sides; and corners of a flower. */
const NODE = 16, LEAF = 16, CURL = 40, THIN = 5, BLOOM = 8 * 2 * 6 * 5;
/** How finely a stem and a leaf are drawn, near by and from where a leaf is seen no larger than `SMALL`, its length over how far off it is. */
const FINE = { SIDES: 10, sheet: { ROWS: 13, STALKS: 2, ACROSS: 4 } }, COARSE = { SIDES: 6, sheet: { ROWS: 7, STALKS: 1, ACROSS: 2 } }, SMALL = 0.045;
/** The most grains of pollen there are at a time, and how many energies have some. */
const POLLEN = 2048, ENERGIES = 128;
/** So many places on a shape tell how far all of it reaches. */
const PLACES = 16;

/** Where a place of a shape is so long after it began: on one of its lines, so far along that, 0 to 1, and so deep under its skin. */
function placeOn( one: Holding, line: number, along: number, second: number, deep = 0 ): Vec {

	const { shape: { at, off, long, moments = 1, each = 1 }, size } = one, lines = at.length / 3 / long / moments;
	const moment = Math.min( Math.max( Math.round( second / each ), 0 ), moments - 1 ), p = ( ( moment * lines + line ) * long + Math.round( along * ( long - 1 ) ) ) * 3, m = standsAt( one, 0, second ), q = [ 0, 1, 2 ].map( ( a ) => at[ p + a ] - off[ p + a ] * deep / size );
	return [ 0, 4, 8 ].map( ( r ) => m[ r ] * q[ 0 ] + m[ r + 1 ] * q[ 1 ] + m[ r + 2 ] * q[ 2 ] + m[ r + 3 ] ) as unknown as Vec;

}

/** How far a place on a shape goes on the whole while the shape moves, metres a second. */
function carried( one: Holding, sets: number ): number {

	const { course } = one, STEPS = 12, lasts = Math.min( course.long + course.until - course.holds, 6 ), places = Array.from( { length: STEPS + 1 }, ( _, k ) => placeOn( one, 0, sets, k / STEPS * lasts ) );
	return places.slice( 1 ).reduce( ( sum, p, k ) => sum + Math.hypot( ...p.map( ( v, a ) => v - places[ k ][ a ] ) ), 0 ) / lasts;

}

/** How long it is from one light to the next, seconds, on wood that its shape has left behind: there are some all along what still stands. */
const beatOf = ( { lives, withers }: typeof wood, size: number ): number => Math.sqrt( size ) * ( lives + 0.4 * withers ) / ( PLACES - 2 );
const smooth = ( t: number ): number => { const x = Math.min( Math.max( t, 0 ), 1 ); return x * x * ( 3 - 2 * x ); };

export class Wood implements Drawer {

	private all: Standing[] = [];
	private readonly roots = new WeakMap<Holding, Rooted>();
	private readonly growing = new Growing();
	private time = 0;
	private near = true;
	private counts = { nodes: 0, tendrils: 0, leaves: 0, flowers: 0 };
	private readonly now: GpuBuffer;
	private readonly flowersNow: GpuBuffer;
	private stems: GpuBuffer;
	private readonly whose: Record<'nodes' | 'tendrils' | 'leaves' | 'flowers', GpuBuffer>;
	private nodes: GpuBuffer;
	private tendrils: GpuBuffer;
	private leaves: GpuBuffer;
	private flowers: GpuBuffer;
	private trodden: GpuBuffer;
	private readonly dusty: GpuBuffer;
	private readonly dustNow: GpuBuffer;
	private readonly pollen: Specks;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, told = ( label: string, words: number ) => kit.buffer( label, words * 4, BUFFER.STORAGE | BUFFER.COPY_DST ), found = ( label: string, words: number ) => kit.buffer( label, words * 4, BUFFER.STORAGE );
		this.now = kit.uniform( 'now, for wood', new Float32Array( 4 ) );
		this.flowersNow = kit.uniform( 'now, for flowers', new Float32Array( 4 ) );
		this.stems = told( 'stems', STEM );
		this.whose = { nodes: told( 'whose nodes', 1 ), tendrils: told( 'whose tendrils', 2 ), leaves: told( 'whose leaves', 2 ), flowers: told( 'whose flowers', 2 ) };
		this.nodes = found( 'nodes of stems', NODE );
		this.tendrils = found( 'nodes of tendrils', CURL * NODE );
		this.leaves = found( 'leaves', LEAF );
		this.flowers = found( 'flowers', LEAF );
		this.trodden = told( 'ways found beforehand', POINT );
		this.dusty = told( 'whose pollen', ENERGIES * 4 );
		this.dustNow = kit.uniform( 'now, for pollen', new Float32Array( 4 ) );
		this.pollen = new Specks( kit );

	}

	/** What of an energy never changes: it is worked out once. */
	private rooted( one: Holding ): Rooted {

		const there = this.roots.get( one );
		if ( there ) return there;
		const what = one.held.what as typeof wood, { shape, size } = one, { at, long, moments = 1 } = shape, middle = placesOn( one, one.begins + 0.5, PLACES );
		// (twice as many as there are at a time: where one has died another grows elsewhere)
		const ways = what.heart ? heart( shape ) : what.leaps ? arches( shape, { many: what.ropes, great: what.great ?? 0, high: what.leaps, bounds: what.bounds ?? 0.5, seed: one.of.seed, ground: this.over( one ) } ) : what.climbs ? windings( shape, { many: 2 * what.ropes, long: 1.15 * what.reaches, climbs: what.climbs, clear: what.clear ?? 0, seed: one.of.seed } ) : null;
		// (places are asked for so far off the shape as `size` says: inside it, for one less than nothing)
		const goes = carried( one, what.sets ?? 0 ), inside = { ...one, shape: what.within ? { ...shape, size: - 20 * what.within } : shape }, lights = placesOn( inside, one.begins + 1, PLACES );
		const apart = isLeft( { what, carried: goes } ) ? goes * beatOf( what, size ) : lights.reduce( ( sum, p, i ) => sum + Math.min( ...lights.map( ( q, j ) => i === j ? 1e6 : Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) ) ), 0 ) / PLACES;
		const root: Rooted = {
			one, what, part: one.of.kind.holds!.indexOf( one.held ), trails: ways && { ways, points: Float32Array.from( ways.points ) }, lines: at.length / 3 / long / moments, carried: goes, ground: Math.min( ...middle.map( ( [ x, , z ] ) => this.lent.ground( x, z ) ) ),
			far: ( line ) => Math.hypot( ...[ 0, 1, 2 ].map( ( a ) => at[ ( line * long + 1 ) * 3 + a ] - at[ line * long * 3 + a ] ) ) * ( long - 1 ) * size,
			// (each of its lights falls on what grows between it and the next, so a small shape needs so much less than a large one)
			lit: { ...inside, held: { ...one.held, what: { ...what, hot: LIGHT, cool: LIGHT, gives: what.lights * PLACES * apart ** 1.4 / size ** 1.4 } } },
		};
		this.roots.set( one, root );
		return root;

	}

	hold( all: readonly Own[] ): void {

		const { kit, kit: { device: { queue } } } = this.lent, dusty = all.slice( 0, ENERGIES ).map( ( { form, one: { held: { what } } } ) => { const { pollen, sap, clings = 1e6 } = what as typeof wood; return [ form, pollen, 4 * sap, clings ]; } );
		let trod = 0;
		this.all = all.map( ( { form, one } ) => { const root = this.rooted( one ), stands = { ...root, form, trod }; trod += ( root.trails?.points.length ?? 0 ) / POINT; return stands; } );
		this.trodden = kit.roomy( this.trodden, trod * POINT * 4 );
		for ( const { trails, trod } of this.all ) if ( trails ) queue.writeBuffer( this.trodden, trod * POINT * 4, trails.points );
		queue.writeBuffer( this.dusty, 0, Float32Array.from( dusty.flat() ) );
		this.pollen.hold( Math.min( dusty.length * Math.max( 0, ...dusty.map( ( [ , grains ] ) => Math.ceil( grains ) ) ), POLLEN ) );

	}

	/** How high the ground is over a place of a shape that lies flat, in the shape's own room. */
	private over( one: Holding ): ( x: number, z: number ) => number {

		const m = standsAt( one, 0, 0.5 );
		return ( x, z ) => ( this.lent.ground( m[ 0 ] * x + m[ 2 ] * z + m[ 3 ], m[ 8 ] * x + m[ 10 ] * z + m[ 11 ] ) - m[ 4 ] * x - m[ 6 ] * z - m[ 7 ] ) / m[ 5 ];

	}

	/** Whether there is anything of it just now: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.counts.nodes + this.counts.leaves > 0; }

	/** Works out which stems there are at a second, and tells the shaders. */
	private grown( time: number ): void {

		const { lent: { kit }, growing, growing: { nodes, tendrils, leaves, flowers } } = this, { queue } = kit.device;
		growing.at( this.all, time );
		this.counts = { nodes: nodes.count, tendrils: tendrils.count / 2, leaves: leaves.count / 2, flowers: flowers.count / 2 };
		if ( growing.count === 0 ) return;
		this.stems = kit.roomy( this.stems, growing.count * STEM * 4 );
		queue.writeBuffer( this.stems, 0, growing.told );
		for ( const name of [ 'nodes', 'tendrils', 'leaves', 'flowers' ] as const ) {

			const { count, told } = growing[ name ];
			this.whose[ name ] = kit.roomy( this.whose[ name ], count * 4 );
			if ( count > 0 ) queue.writeBuffer( this.whose[ name ], 0, told );

		}
		this.nodes = kit.roomy( this.nodes, this.counts.nodes * NODE * 4 );
		this.tendrils = kit.roomy( this.tendrils, this.counts.tendrils * CURL * NODE * 4 );
		this.leaves = kit.roomy( this.leaves, this.counts.leaves * LEAF * 4 );
		this.flowers = kit.roomy( this.flowers, this.counts.flowers * LEAF * 4 );
		queue.writeBuffer( this.now, 0, Float32Array.of( time, this.counts.nodes, this.counts.tendrils, this.counts.leaves ) );
		queue.writeBuffer( this.flowersNow, 0, Float32Array.of( time, 0, 0, this.counts.flowers ) );
		queue.writeBuffer( this.dustNow, 0, Float32Array.of( time, Math.min( this.all.length, ENERGIES ), 0, 0 ) );

	}

	find( { time, eye }: Moment ): void {

		this.time = time;
		this.grown( time );
		this.near = this.all.some( ( { one, what } ) => placesOn( one, time, PLACES ).some( ( p ) => what.leaf * one.size > SMALL * Math.hypot( p[ 0 ] - eye[ 0 ], p[ 1 ] - eye[ 1 ], p[ 2 ] - eye[ 2 ] ) ) );
		const { lent: { kit, told, breeze }, now, stems, whose, counts } = this, finds = [ common, shape, breeze.code, code, grows ], bindings = { ...told(), ...breeze.bindings, now, stems, trodden: this.trodden };
		if ( counts.leaves + counts.nodes === 0 ) return;
		kit.computing( 'wood', ( pass ) => {

			if ( counts.nodes > 0 ) kit.compute( 'stems', finds, 'stand' ).run( pass, { ...bindings, whose: whose.nodes, nodes: this.nodes }, Math.ceil( counts.nodes / 64 ) );
			if ( counts.tendrils > 0 ) kit.compute( 'tendrils', finds, 'curl' ).run( pass, { ...bindings, whose: whose.tendrils, nodes: this.tendrils }, Math.ceil( counts.tendrils / 16 ) );
			if ( counts.leaves > 0 ) kit.compute( 'leaves', finds, 'unfold' ).run( pass, { ...bindings, whose: whose.leaves, leaves_: this.leaves }, Math.ceil( counts.leaves / 64 ) );
			if ( this.there ) kit.compute( 'pollen', [ common, shape, power, speck, breeze.code, dust ] ).run( pass, { ...bindings, now: this.dustNow, dusty: this.dusty, motes: this.pollen.all }, Math.ceil( this.pollen.count / 64 ) );
			if ( counts.flowers > 0 ) kit.compute( 'flowers', finds, 'unfold' ).run( pass, { ...bindings, now: this.flowersNow, whose: whose.flowers, leaves_: this.flowers }, Math.ceil( counts.flowers / 64 ) );

		} );

	}

	/** Draws all of it: as the eye sees it, or as the sun does. */
	private drawn( pass: RenderPass, more: Bindings, writes: Writes | null ): void {

		const { lent: { kit, told, uneven }, stems, counts } = this, { powers } = told(), { SIDES, sheet } = this.near && writes ? FINE : COARSE, bindings = { ...more, ...uneven, stems, powers };
		const parts = [ common, volume, ( writes ?? WRITES ).code, castmap, castown, lumps, power, code ], targets = ( writes ?? WRITES ).targets.map( ( format ) => ( { format } ) );
		const step = ( label: string, file: string, vertex: string, fragment: string, constants: Record<string, number> = {} ) => kit.render( writes ? label : `${ label } as the sun sees them`, [ ...parts, file ], writes ? { vertex, fragment, targets, depth: GREATER, constants } : { vertex: 'sunward', fragment: null, depth: SUNWARD, constants } );
		if ( counts.nodes > 1 ) {

			step( 'stems', drawn, 'vs', 'fs', { SIDES } ).set( pass, { ...bindings, nodes: this.nodes } );
			pass.draw( SIDES * 6, counts.nodes - 1 );

		}
		if ( counts.tendrils > 0 ) {

			step( 'tendrils', drawn, 'vs', 'fs', { SIDES: THIN } ).set( pass, { ...bindings, nodes: this.tendrils } );
			pass.draw( THIN * 6, counts.tendrils * CURL - 1 );

		}
		if ( counts.leaves > 0 ) {

			step( 'leaves', leaves, 'vs', 'fs', sheet ).set( pass, { ...bindings, leaves_: this.leaves } );
			pass.draw( sheet.ROWS * sheet.ACROSS * 6, counts.leaves );

		}
		if ( counts.flowers > 0 && writes ) {

			step( 'flowers', leaves, 'blooms', 'petals' ).set( pass, { ...bindings, leaves_: this.flowers } );
			pass.draw( BLOOM, counts.flowers );

		}

	}

	stand( pass: RenderPass, eye: GpuBuffer ): void { this.drawn( pass, { eye }, this.lent.writes ); }

	cast( pass: RenderPass, sun: Bindings ): void { this.drawn( pass, sun, null ); }

	lay( { light, seen, frame, turn }: Over ): void {

		if ( ! this.there ) return;
		light.air( this.pollen, seen, turn );
		this.pollen.lay( seen, frame, light.mist );

	}

	/** It is lit from among its own leaves: that light is what lights the ground and the people too. */
	lamps( time: number ): Lamp[] {

		return this.all.flatMap( ( root ) => {

			const { lit, what } = root, lamp = lampFor( lit, time, this.lent.ground ), slow = Math.sqrt( lit.size ), since = time - lit.begins;
			if ( ! lamp ) return [];
			if ( isLeft( root ) ) return this.left( root, lamp, since );
			// (it comes on as they grow)
			const grown = Math.min( Math.max( since / ( slow * ( 0.3 + 0.8 * what.reaches / what.runs ) ), 0 ), 1 );
			return { ...lamp, light: lamp.light.map( ( c ) => c * grown ** 2 ) as unknown as Vec };

		} );

	}

	/** The lights of wood that its shape has left behind stay with it: each comes on once the wood has grown there and goes out as that withers. (Gone along with the shape, they passed whatever stands beside its way one after another, and that flickered.)
	 * Two places to a lamp: how near a lamp its light is counted from, and where its shade is seen from, depend on all of its places, and with all of them in one lamp each new one made the light of the others jump */
	private left( { lit, one: { course }, what, lines }: Rooted, lamp: Lamp, since: number ): Lamp[] {

		const beat = beatOf( what, lit.size ), stands = beat * ( PLACES - 2 ), first = Math.max( Math.ceil( ( since - stands ) / beat / 2 ), 0 ), last = Math.floor( Math.min( since, course.until ) / beat / 2 );
		return Array.from( { length: Math.max( last - first + 1, 0 ) }, ( _, i ) => {

			const n = ( first + i ) * 2, age = since - n * beat, burns = smooth( age / 0.6 ) * smooth( ( stands - age ) / 0.6 ) * 2 / PLACES;
			const places = [ n, n + 1 ].map( ( k ) => {

				const [ x, y, z ] = placeOn( lit, Math.floor( k * 0.618034 % 1 * lines ), what.sets ?? 0, k * beat, what.within ?? 0 );
				return { at: [ x, Math.max( y, this.lent.ground( x, z ) + 0.06 ), z ] as const, share: 0.5 };

			} );
			return { ...lamp, places, light: lamp.light.map( ( c ) => c * burns ) as unknown as Vec, eyes: 1, size: 256 };

		} );

	}

	round(): { at: Vec; far: number }[] {

		const { time } = this;
		return this.there ? this.all.filter( ( { one } ) => time >= one.begins && time <= one.over ).flatMap( ( { one } ) => placesOn( one, time, PLACES ).map( ( at ) => ( { at, far: 0.3 * one.shape.size * one.size + 0.15 } ) ) ) : [];

	}

	destroy(): void { for ( const one of [ this.now, this.flowersNow, this.stems, this.nodes, this.tendrils, this.leaves, this.flowers, this.trodden, this.dusty, this.dustNow, this.pollen, ...Object.values( this.whose ) ] ) one.destroy(); }

}
