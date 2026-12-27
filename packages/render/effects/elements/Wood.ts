// Wood: it grows while one looks. Stems run along a shape, wound into ropes, their tips rolled up as a fern's are; behind
// the tip they grow thick and their skin becomes bark, leaves unfold on them one after another, tendrils roll up and a few
// flowers open; and what is old dries, drops its leaves and crumbles, while others come. The sap that runs in it shines a little.
//
// Nothing of it is kept: a bit of a stem has a second at which the tip passed it, and how it looks follows from how long
// ago that is (wood.wgsl). Which stems there are just now is worked out here, all their places by the shaders.
import { BUFFER, type Bindings, type GpuBuffer, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import { PARTS } from '../Course.ts';
import { Specks } from '../../light/Specks.ts';
import { GREATER, SUNWARD, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { nightly } from '../energies.ts';
import type { Lamp } from '../../light/Lamps.ts';
import { lampFor, placesOn, standsAt, type Holding } from '../Held.ts';
import { lots } from '../Shape.ts';
import type { Fits } from '../trials.ts';
import { WRITES, type Writes } from '../Writes.ts';
import { POINT, heart, windings, type Ways } from './WoodWays.ts';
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
	/** how far off the shape its tips end, how tightly they are rolled up, and at 0 are pointed buds */
	lifts: number;
	rolls: number;
	/** how long a leaf takes to open, seconds; a bit of a stem grows thick in as long, and then its bark comes */
	opens: number;
	/** how far it strays from its way, how high over the shape it runs and how deep in it the deepest, and how long its rolled tip is */
	strays: number;
	high: number;
	deep?: number;
	crook: number;
	/** how many times it winds round the shape in a metre, for one whose lines lie side by side all round it: a serpent, a ring, a blade */
	winds?: number;
	/** how long the last of them comes behind the first, seconds, where the shape moves on and leaves them */
	lags?: number;
	/** how far its leaves are apart, how much of it is bare of them, 0 to 1, how long the largest are, and how much they lie on the shape, 0 to 1 */
	every: number;
	bare: number;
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
	ropes: 6, twines: 3, runners: 1, keeps: 1, thick: 0.02, least: 0.35, loose: 1.05, pitch: 0.45, reaches: 1.6, lifts: 0.04, rolls: 1, opens: 0.8, strays: 0.02, high: 0.012, crook: 0.12, every: 0.08, bare: 0.4, leaf: 0.14, lies: 0, blooms: 19, tendrils: 6, withers: 0.7, sap: 0.004, pollen: 30, lights: 0.0011,
	runs: 1.6, lives: 2.6, hot: nightly( [ 0.8, 1, 0.24 ] ), cool: nightly( [ 0.42, 0.8, 0.16 ], 0.4 ), gives: 0,
} );
/** The light that comes out from among its leaves: warm, so that bark, leaf and flower each keep a colour of their own in it. */
const LIGHT = nightly( [ 1, 0.84, 0.5 ] );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const woodOn: Fits<typeof wood> = {
	ball: [ { what: { ropes: 11, keeps: 1.5, thick: 0.017, least: 0.25, pitch: 0.2, reaches: 0.75, lifts: 0.08, strays: 0.014, high: 0, deep: 0.075, crook: 0.08, opens: 0.45, every: 0.07, leaf: 0.12, runs: 1.3, blooms: 13, within: 0.04, lights: 0.0017 } } ],
	stream: [ { what: { clings: 0, sets: 0.88, ropes: 7, thick: 0.027, least: 0.3, deep: 0.13, winds: 0.45, lags: 0.25, strays: 0.03, pitch: 0.6, crook: 0.2, opens: 0.4, every: 0.12, bare: 0.42, leaf: 0.17, within: 0.05, lights: 0.0005 } } ],
	person: [ { what: { ropes: 25, twines: 1, keeps: 1.3, thick: 0.013, least: 0.5, climbs: 0.42, clear: 0.13, reaches: 1.5, pitch: 0.2, lifts: 0.05, strays: 0.008, high: 0.018, crook: 0.06, every: 0.055, bare: 0.25, leaf: 0.11, lies: 0.75, runs: 1.4, lives: 6, blooms: 17, tendrils: 7 } } ],
	ring: [ { what: { ropes: 6, thick: 0.024, reaches: 3.8, runs: 4.5, opens: 0.5, winds: 0.8, deep: 0.06, every: 0.09, leaf: 0.15 } } ],
	blade: [ { what: { ropes: 1, thick: 0.016, heart: true, pitch: 0.3, reaches: 1.2, lifts: 0, rolls: 0, sets: 0, strays: 0.004, high: 0, crook: 0.16, every: 0.026, bare: 0, leaf: 0.17, lies: 1, runs: 1.8, opens: 0.35, lives: 6, blooms: 0, tendrils: 9, lights: 0.003 } } ],
	wave: [ { what: { ropes: 60, twines: 1, keeps: 0, thick: 0.026, clings: 0, strays: 0.2, crook: 0.2, opens: 0.12, every: 0.08, leaf: 0.17, lives: 1.2, lights: 0.003 }, how: { points: [ [ 0, 1 ], [ 0.55, 1 ], [ 1.2, 0 ] ] } } ],
	phoenix: [
		{ what: { ropes: 166, twines: 1, runners: 0, keeps: 0.3, thick: 0.008, least: 0.8, reaches: 1.3, lifts: 0, sets: 0, strays: 0.004, high: 0, crook: 0.05, every: 0.036, bare: 0.1, leaf: 0.1, lights: 0.003, lies: 1, runs: 1.6, lives: 6, blooms: 0, tendrils: 0 } },
		{ what: { ropes: 38, twines: 1, runners: 0, keeps: 0, thick: 0.012, least: 0.8, reaches: 1.6, lifts: 0, sets: 0, strays: 0.006, high: 0, crook: 0.03, every: 0.035, bare: 0.3, leaf: 0.07, lights: 0.003, lies: 0.9, runs: 2.2, lives: 6, blooms: 0, tendrils: 0 } },
		{ what: { ropes: 45, twines: 1, runners: 0, keeps: 0.3, thick: 0.009, least: 0.7, reaches: 2.2, lifts: 0, sets: 0, strays: 0.012, high: 0, crook: 0.08, every: 0.036, bare: 0.1, leaf: 0.1, lights: 0.003, lies: 1, runs: 2.2, lives: 6, blooms: 31, tendrils: 9 } },
	],
};

/** The most stems, nodes, tendrils and leaves there are at a time; numbers to a stem and to a node (wood.wgsl), nodes to a tendril; and corners of a flower. */
const STEMS = 1024, NODES = 32768, TENDRILS = 1024, LEAVES = 8192, STEM = 40, NODE = 16, CURL = 40, LEAF = 16;
const THIN = 5, BLOOM = 8 * 2 * 6 * 5;
/** How finely a stem and a leaf are drawn, near by and from where a leaf is seen no larger than `SMALL`, its length over how far off it is. */
const FINE = { SIDES: 10, sheet: { ROWS: 13, STALKS: 2, ACROSS: 4 } }, COARSE = { SIDES: 6, sheet: { ROWS: 7, STALKS: 1, ACROSS: 2 } }, SMALL = 0.045;
/** Nodes that tell a rolled tip, and what a flower is told with (woodgrows.wgsl). */
const TIP = 20, FLOWER = 65536;
/** The most grains of pollen there are at a time, and how many energies have some. */
const POLLEN = 512, ENERGIES = 32;
/** So long is a loose leaf on its way, seconds. */
const FALLS = 1.6;
/** So many places on a shape tell how far all of it reaches; and the most points of ways found beforehand. */
const PLACES = 16, WAYS = 16384;

/** How far a place on a shape goes on the whole while the shape moves, metres a second. */
function carried( one: Holding, sets: number ): number {

	const { shape: { at, long, moments = 1, each = 1 }, course } = one, lines = at.length / 3 / long / moments, STEPS = 12, lasts = Math.min( course.long + course.until - course.holds, 6 );
	const place = ( second: number ): Vec => {

		const moment = Math.min( Math.max( Math.round( second / each ), 0 ), moments - 1 ), p = ( moment * lines * long + Math.round( sets * ( long - 1 ) ) ) * 3, m = standsAt( one, 0, second );
		return [ 0, 4, 8 ].map( ( r ) => m[ r ] * at[ p ] + m[ r + 1 ] * at[ p + 1 ] + m[ r + 2 ] * at[ p + 2 ] + m[ r + 3 ] ) as unknown as Vec;

	};
	const places = Array.from( { length: STEPS + 1 }, ( _, k ) => place( k / STEPS * lasts ) );
	return places.slice( 1 ).reduce( ( sum, p, k ) => sum + Math.hypot( ...p.map( ( v, a ) => v - places[ k ][ a ] ) ), 0 ) / lasts;

}

/** One energy, and what of it does not change: the ways it goes, if those are not the shape's lines, and where the first of them lies among all; it again as what gives its light; how long each of the shape's lines is, how fast the shape leaves behind what does not cling to it, and how high the ground is under it. */
interface Rooted { form: number; one: Holding; what: typeof wood; lines: number; far: ( line: number ) => number; carried: number; ground: number; trails: Ways | null; lit: Holding }

export class Wood implements Drawer {

	private all: Rooted[] = [];
	private time = 0;
	private near = true;
	private counts = { nodes: 0, tendrils: 0, leaves: 0, flowers: 0 };
	private readonly now: GpuBuffer;
	private readonly flowersNow: GpuBuffer;
	private readonly glows: GpuBuffer;
	private readonly stems: GpuBuffer;
	private readonly whose: Record<'nodes' | 'tendrils' | 'leaves' | 'flowers', GpuBuffer>;
	private readonly nodes: GpuBuffer;
	private readonly tendrils: GpuBuffer;
	private readonly leaves: GpuBuffer;
	private readonly flowers: GpuBuffer;
	private readonly trodden: GpuBuffer;
	private readonly dusty: GpuBuffer;
	private readonly dustNow: GpuBuffer;
	private readonly pollen: Specks;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, told = ( label: string, words: number ) => kit.buffer( label, words * 4, BUFFER.STORAGE | BUFFER.COPY_DST ), found = ( label: string, words: number ) => kit.buffer( label, words * 4, BUFFER.STORAGE );
		this.now = kit.uniform( 'now, for wood', new Float32Array( 4 ) );
		this.flowersNow = kit.uniform( 'now, for flowers', new Float32Array( 4 ) );
		this.glows = kit.uniform( 'how sap shines', new Float32Array( 4 ) );
		this.stems = told( 'stems', STEMS * STEM );
		this.whose = { nodes: told( 'whose nodes', NODES ), tendrils: told( 'whose tendrils', TENDRILS * 2 ), leaves: told( 'whose leaves', LEAVES * 2 ), flowers: told( 'whose flowers', TENDRILS * 2 ) };
		this.nodes = found( 'nodes of stems', NODES * NODE );
		this.tendrils = found( 'nodes of tendrils', TENDRILS * CURL * NODE );
		this.leaves = found( 'leaves', LEAVES * LEAF );
		this.flowers = found( 'flowers', TENDRILS * LEAF );
		this.trodden = told( 'ways found beforehand', WAYS * POINT );
		this.dusty = told( 'whose pollen', ENERGIES * 4 );
		this.dustNow = kit.uniform( 'now, for pollen', new Float32Array( 4 ) );
		this.pollen = new Specks( kit, POLLEN );

	}

	hold( all: readonly Own[] ): void {

		const points: number[] = [];
		this.all = all.map( ( { form, one } ) => {

			const what = one.held.what as typeof wood, { shape, size } = one, { at, long, moments = 1 } = shape, middle = placesOn( one, one.begins + 0.5, PLACES );
			// (twice as many as there are at a time: where one has died another grows elsewhere)
			const found = what.heart ? heart( shape ) : what.climbs ? windings( shape, { many: 2 * what.ropes, long: 1.15 * what.reaches, climbs: what.climbs, clear: what.clear ?? 0, seed: one.of.seed } ) : null, before = points.length / POINT;
			const trails = found && found.points.length + points.length <= WAYS * POINT ? { ...found, first: found.first.map( ( n ) => n + before ) } : null;
			if ( trails ) for ( const n of trails.points ) points.push( n );
			// (places are asked for so far off the shape as `size` says: inside it, for one less than nothing)
			const inside = { ...one, shape: what.within ? { ...shape, size: - 20 * what.within } : shape }, lights = placesOn( inside, one.begins + 1, PLACES );
			const apart = lights.reduce( ( sum, p, i ) => sum + Math.min( ...lights.map( ( q, j ) => i === j ? 1e6 : Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) ) ), 0 ) / PLACES;
			return {
				form, one, what, trails, lines: at.length / 3 / long / moments, carried: carried( one, what.sets ?? 0 ), ground: Math.min( ...middle.map( ( [ x, , z ] ) => this.lent.ground( x, z ) ) ),
				far: ( line ) => Math.hypot( ...[ 0, 1, 2 ].map( ( a ) => at[ ( line * long + 1 ) * 3 + a ] - at[ line * long * 3 + a ] ) ) * ( long - 1 ) * size,
				// (each of its lights falls on what grows between it and the next, so a small shape needs so much less than a large one)
				lit: { ...inside, held: { ...one.held, what: { ...what, hot: LIGHT, cool: LIGHT, gives: what.lights * PLACES * apart ** 1.4 / size ** 2 } } },
			};

		} );
		if ( points.length > 0 ) this.lent.kit.device.queue.writeBuffer( this.trodden, 0, Float32Array.from( points ) );

	}

	/** Whether there is anything of it just now: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.counts.nodes + this.counts.leaves > 0; }

	/** The stems there are at a second, and what grows on them. */
	private grown( time: number ): void {

		const stems = new Float32Array( STEMS * STEM ), whole = new Uint32Array( stems.buffer ), nodes: number[] = [], tendrils: number[] = [], leaves: number[] = [], flowers: number[] = [];
		let count = 0, used = 0;
		for ( const { form, one, what, trails, lines, far, carried, ground } of this.all ) {

			const { shape: { round, ways }, size, course: { comes, goes }, begins, held } = one, root = Math.sqrt( size ), since = time - begins;
			const { twines, runners, runs, lives, withers, clings, pitch, loose, crook, every, bare, blooms, tendrils: curls } = what, ropes = Math.max( Math.round( what.ropes * ( one.of.much ?? 1 ) ), 1 ), each = twines + runners, left = clings !== undefined && carried > 0.05, dries = withers * root;
			if ( since < 0 || time > one.over ) continue;
			for ( let slot = 0; slot < ropes * each; slot ++ ) {

				const rope = Math.floor( slot / each ), member = slot % each, runner = member >= twines, own = lots( held.what.of!.length + slot * 7 + form * 1013 + one.of.seed * 7919 ), lot = Array.from( { length: 8 }, own ), ropes_ = lots( rope * 31 + form * 977 + one.of.seed * 104729 ), shared = Array.from( { length: 6 }, ropes_ );
				// (those of a rope set out one soon after the other, and the ropes one after another as the whole comes)
				const share = ( rope * 0.618034 + 0.5 ) % 1, late = ropes > 1 ? rope / ( ropes - 1 ) : 0, first = ( comes.whole > 0 ? comes.due[ Math.floor( share * PARTS ) ] : 0 ) + ( 0.12 * lot[ 0 ] + ( left ? 0 : what.keeps * late ** 2 ) ) * root, dies = begins + ( goes.whole > 0 ? goes.due[ Math.floor( lot[ 1 ] * 0.6 * PARTS ) ] : 1e6 );
				// (`inner`: 0 in the middle of the whole, 1 at its skin: what runs there comes later)
				const inner = runner && what.winds ? 1 : late;
				// (a few are strong and wound of many, most are thin)
				const bulk = 1 + ( what.least - 1 ) * late ** 0.6, strands = Math.max( Math.round( twines * bulk ), 1 );
				if ( ! runner && member >= strands ) continue;
				const trailOf = ( rope: number, turn: number ) => trails && trails.first.length > 0 ? ( rope + turn * ropes ) % trails.first.length : - 1;
				const reach = what.reaches * size * ( trails ? 1 : 0.72 + 0.4 * shared[ 0 ] ) * ( runner ? 0.9 : 1 ) * ( 0.92 + 0.08 * lot[ 2 ] ), stands = lives * root * ( 0.75 + 0.5 * shared[ 1 ] );
				// where the shape moves on, a stem is one with its way and goes on as long as that does; else it comes to its end, dries after a while, and another grows elsewhere
				const takes = left ? 60 : 2 * reach / ( runs * root ), period = left ? Infinity : takes + stands + 0.4 * dries, last = left ? 0 : Math.max( Math.floor( ( since - first ) / period ), 0 );
				for ( let turn = Math.max( last - 1, 0 ); turn <= last; turn ++ ) {

					const sets = begins + first + ( turn > 0 ? turn * period : 0 );
					if ( time < sets || sets > dies || time > dies + 1.7 * dries + FALLS || count >= STEMS ) continue;
					const from = ( shared[ 2 ] + turn * 0.381966 ) % 1, trod = trailOf( rope, turn ), line = Math.min( Math.floor( ( ( rope * 0.618034 + one.of.seed * 0.7548 + turn * 0.236068 ) % 1 ) * lines ), lines - 1 ), long = trod < 0 ? far( line ) : ( trails!.many[ trod ] - 1 ) * trails!.step * size;
					const reaches = left ? carried * takes : round && trod < 0 ? reach : Math.min( reach, long ), starts = what.sets ?? ( round ? from : from * Math.max( 1 - reaches / long, 0 ) );
					const bold = what.thick * size * bulk, thick = bold * ( runner ? 0.22 + 0.14 * lot[ 3 ] : 0.75 + 0.25 * lot[ 3 ] ), wound = strands > 1 ? loose * bold * 0.85 / Math.sin( Math.PI / strands ) : 0, gap = Math.min( pitch / 11, 0.05 ) * size;
					const grown = ( at: number ) => { const part = Math.min( Math.max( ( at - sets ) / takes, 0 ), 1 ); return reaches * ( left ? part : part * ( 2 - part ) ); };
					const rolled = crook * size * ( runner ? 0.7 : 1 ), tip = grown( time ), begin = Math.max( Math.floor( grown( time - stands - 1.3 * dries ) / gap ), 0 ), many = Math.max( Math.floor( Math.max( tip - rolled, 0 ) / gap ) - begin, 0 ) + 1 + TIP, o = count * STEM;
					const there = time < dies + 1.7 * dries && used + many <= NODES;
					whole.set( [ form, line, Math.floor( lot[ 4 ] * ( ways?.length ?? 1 ) ), slot + turn * 4099 ], o );
					stems.set( [
						starts, left ? 0 : trod < 0 ? 1 : 1 / ( trails!.step * size ), sets, takes, reaches, left ? 0 : 1, ( clings ?? 1e6 ) * root, thick,
						runner ? wound + ( 1.3 + lot[ 5 ] ) * bold : wound, 2 * Math.PI / ( pitch * size ) * ( runner ? 0.55 + 0.5 * lot[ 6 ] : 1 ), 2 * Math.PI * ( runner ? lot[ 7 ] : member / strands + shared[ 4 ] ), ( what.high - ( what.deep ?? 0 ) * ( 1 - inner ) ) * size + wound, what.strays * size * ( runner ? 1.4 : 0.25 + 0.5 * inner ), rolled, stands, dries, dies, gap,
					], o + 4 );
					whole.set( [ used, begin, there ? many : 0 ], o + 22 );
					stems.set( [ every * size * ( runner ? 1 : 1.6 ), what.leaf * size, what.lies, ground, what.sap, ( what.winds ?? 0 ) / size * lines * ( 0.75 + 0.5 * shared[ 3 ] ) * ( runner ? 1.7 : inner ), left ? ( what.lags ?? 0 ) * root * ( 0.7 * inner + 0.3 * lot[ 6 ] ) : 0 ], o + 25 );
					whole[ o + 32 ] = trod < 0 ? 0 : trails!.first[ trod ] + 1;
					stems.set( [ trod < 0 ? 0 : trails!.many[ trod ] - 1, what.rolls, what.lifts * size * ( 0.5 + lot[ 7 ] ), what.opens * root ], o + 33 );
					if ( there ) for ( let k = 0; k < many; k ++, used ++ ) nodes.push( count );
					// (those that are still on their way down come from what is gone already)
					const apart = every * size * ( runner ? 1 : 1.6 ), kept = Math.max( Math.floor( grown( time - stands - 0.4 * dries - FALLS ) / apart ), 0 ), until = Math.floor( tip / apart );
					for ( let j = kept; j <= until && every > 0 && leaves.length < LEAVES * 2; j ++ ) {

						// (they stand together in some stretches, and others are bare: most of an old thick stem)
						const x = j * apart / size;
						if ( 0.5 + 0.27 * ( Math.sin( 7.3 * x + 6.28 * lot[ 5 ] ) + Math.sin( 12.1 * x + 6.28 * lot[ 6 ] ) ) < bare * ( runner ? 0.8 : 0.6 + 0.8 * ( bulk - what.least ) ) ) continue;
						leaves.push( count, j );
						if ( blooms > 0 && ( j * 5 + slot * 3 ) % blooms === 0 && flowers.length < TENDRILS * 2 ) flowers.push( count + FLOWER, j );
						if ( curls > 0 && there && ( j + slot ) % curls === 0 && tendrils.length < TENDRILS * 2 ) tendrils.push( count, j );

					}
					count ++;

				}

			}

		}
		const { queue } = this.lent.kit.device;
		this.counts = { nodes: nodes.length, tendrils: tendrils.length / 2, leaves: leaves.length / 2, flowers: flowers.length / 2 };
		if ( count === 0 ) return;
		queue.writeBuffer( this.stems, 0, stems, 0, count * STEM );
		for ( const [ name, list ] of Object.entries( { nodes, tendrils, leaves, flowers } ) ) if ( list.length > 0 ) queue.writeBuffer( this.whose[ name as keyof Wood[ 'whose' ] ], 0, Uint32Array.from( list ) );
		queue.writeBuffer( this.now, 0, Float32Array.of( time, nodes.length, tendrils.length / 2, leaves.length / 2 ) );
		queue.writeBuffer( this.flowersNow, 0, Float32Array.of( time, 0, 0, flowers.length / 2 ) );
		const dusty = this.all.slice( 0, ENERGIES );
		queue.writeBuffer( this.dustNow, 0, Float32Array.of( time, dusty.length, 0, 0 ) );
		queue.writeBuffer( this.dusty, 0, Float32Array.from( dusty.flatMap( ( { form, what: { pollen, sap, clings = 1e6 } } ) => [ form, pollen, 4 * sap, clings ] ) ) );
		queue.writeBuffer( this.glows, 0, Float32Array.of( ...this.all[ 0 ].what.hot, 0 ) );

	}

	find( { time, eye }: Moment ): void {

		const { lent: { kit, told, breeze }, now, stems, whose } = this;
		this.time = time;
		this.grown( time );
		this.near = this.all.some( ( { one, what } ) => placesOn( one, time, PLACES ).some( ( p ) => what.leaf * one.size > SMALL * Math.hypot( p[ 0 ] - eye[ 0 ], p[ 1 ] - eye[ 1 ], p[ 2 ] - eye[ 2 ] ) ) );
		const { counts } = this, finds = [ common, shape, breeze.code, code, grows ], bindings = { ...told(), ...breeze.bindings, now, stems, trodden: this.trodden };
		if ( counts.leaves + counts.nodes === 0 ) return;
		kit.computing( 'wood', ( pass ) => {

			if ( counts.nodes > 0 ) kit.compute( 'stems', finds, 'stand' ).run( pass, { ...bindings, whose: whose.nodes, nodes: this.nodes }, Math.ceil( counts.nodes / 64 ) );
			if ( counts.tendrils > 0 ) kit.compute( 'tendrils', finds, 'curl' ).run( pass, { ...bindings, whose: whose.tendrils, nodes: this.tendrils }, Math.ceil( counts.tendrils / 16 ) );
			if ( counts.leaves > 0 ) kit.compute( 'leaves', finds, 'unfold' ).run( pass, { ...bindings, whose: whose.leaves, leaves_: this.leaves }, Math.ceil( counts.leaves / 64 ) );
			if ( this.there ) kit.compute( 'pollen', [ common, shape, power, speck, breeze.code, dust ] ).run( pass, { ...bindings, now: this.dustNow, dusty: this.dusty, motes: this.pollen.all }, POLLEN / 64 );
			if ( counts.flowers > 0 ) kit.compute( 'flowers', finds, 'unfold' ).run( pass, { ...bindings, now: this.flowersNow, whose: whose.flowers, leaves_: this.flowers }, Math.ceil( counts.flowers / 64 ) );

		} );

	}

	/** Draws all of it: as the eye sees it, or as the sun does. */
	private drawn( pass: RenderPass, more: Bindings, writes: Writes | null ): void {

		const { lent: { kit, told, uneven }, stems, glows, counts } = this, { powers } = told(), { SIDES, sheet } = this.near && writes ? FINE : COARSE, bindings = { ...more, ...uneven, stems, powers, glows };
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

		return this.all.flatMap( ( { lit, what } ) => {

			// (it comes on as they grow)
			const lamp = lampFor( lit, time, this.lent.ground ), grown = Math.min( Math.max( ( time - lit.begins ) / ( Math.sqrt( lit.size ) * ( 0.3 + 0.8 * what.reaches / what.runs ) ), 0 ), 1 );
			return lamp ? { ...lamp, light: lamp.light.map( ( c ) => c * grown ** 2 ) as unknown as Vec } : [];

		} );

	}

	round(): { at: Vec; far: number }[] {

		const { time } = this;
		return this.there ? this.all.filter( ( { one } ) => time >= one.begins && time <= one.over ).flatMap( ( { one } ) => placesOn( one, time, PLACES ).map( ( at ) => ( { at, far: 0.3 * one.shape.size * one.size + 0.15 } ) ) ) : [];

	}

	destroy(): void { for ( const one of [ this.now, this.flowersNow, this.glows, this.stems, this.nodes, this.tendrils, this.leaves, this.flowers, this.trodden, this.dusty, this.dustNow, this.pollen, ...Object.values( this.whose ) ] ) one.destroy(); }

}
