// Earth: rock that a shape is broken into. Its stones fit together, for they were one (EarthCut.ts): they come up out of the
// ground, close with a blow, come loose here and there and shut again, and fall at the end; or they are the ground, and rear up
// where something runs under it (earth.wgsl). Close by they are rock all through, banded and grained, old outside and fresh
// where they broke (earthhewn.wgsl). Lumps fall out between them, sand runs from their joints, and dust is driven out where they
// strike (earthloose.wgsl). Or it is one piece of flint, struck into a blade.
import { BUFFER, type Bindings, type GpuBuffer, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import { Specks } from '../../light/Specks.ts';
import type { Course } from '../Course.ts';
import { GREATER, SUNWARD, shareOf, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { nightly } from '../energies.ts';
import { muchOf, placesOn, standsAt, type Holding } from '../Held.ts';
import { going, lined, swells, type Shape } from '../Shape.ts';
import type { Fits } from '../trials.ts';
import { WRITES, type Writes } from '../Writes.ts';
import { CORNER, STONE, broken, knapped, lumps, type Broken, type Cut } from './EarthCut.ts';
import common from '../../light/common.wgsl?raw';
import levels from '../../light/levels.wgsl?raw';
import mist from '../../light/mist.wgsl?raw';
import probes from '../../light/probes.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import floor from '../../light/floor.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import shape from '../shape.wgsl?raw';
import power from '../power.wgsl?raw';
import curled from '../curled.wgsl?raw';
import lumpsCode from '../lumps.wgsl?raw';
import castmap from '../castmap.wgsl?raw';
import castown from '../castown.wgsl?raw';
import earthCode from './earth.wgsl?raw';
import aroundCode from './eartharound.wgsl?raw';
import setCode from './earthset.wgsl?raw';
import hewn from './earthhewn.wgsl?raw';
import drawn from './earthdrawn.wgsl?raw';
import looseCode from './earthloose.wgsl?raw';

/** What an energy says of it beside what every energy says (Energy.ts). */
export interface Hewn extends Broken {
	/** how wide the scars are of the flakes that were struck off it, metres: it is one blade of flint then, with its edges where the shape's are and `deep` to either side of its middle. 0: it is broken into stones that fit */
	struck: number;
	/** the second since it begins at which its stones all fit: as the shape lies then, it was broken */
	whole: number;
	/** how far its stones come off where they come loose, over how wide they are, and how often some part of it does, times a second */
	loose: number;
	often: number;
	/** how high they are pushed up out of the ground one after another, and left there broken, metres, where the shape lies on it; 0: they gather, and hold */
	heaves: number;
	/** how far they always stand off each other, over how wide they are */
	apart: number;
	/** how fast all of it turns round, radians a second */
	turns: number;
	/** how many lumps there are, half how wide the widest is, metres; what part of them hangs about it, and how far off it, metres */
	many: number;
	lump: number;
	hangs: number;
	about: number;
	/** how many of its joints sand runs out of, and how much dust there is about it */
	pours: number;
	dusty: number;
	/** how many grains there are of that sand, of the dust that is driven out where stones strike, and of the dust that hangs about it */
	sands: number;
	drives: number;
	hazes: number;
	/** how wide the motes of that dust are, and how far they drift apart, over what they do else */
	motes: number;
	/** the colour of a fresh break, and of its old outside; how strongly it is banded, 0 to 1, and how thick its beds are, metres, 0: it has none and is smooth, as flint is; how much moss there is on it, 0 to 1 */
	fresh: Vec;
	old: Vec;
	bands: number;
	beds: number;
	moss: number;
	/** how damp its outside is, as what was in the ground, and how much powder lies on what faces up, 0 to 1 */
	damp: number;
	dusted: number;
	/** how bright it is deep in its joints, in the colour of `hot`: a white thing in the sun is 1; and how bright the dust is that hangs about it, over that. By day nothing is seen of either */
	shines: number;
	/** in how much brighter a night than a plain one with a great moon it is told to shine so (brighter.ts) */
	nights: number;
	veiled: number;
}

export const earth = element<Hewn>( 'earth', {
	wide: 0.12, least: 0.011, drawn: 1.15, coarse: 0, over: 9, tapers: 0, scaled: 0, laps: 0, filled: 0, deep: 0.3, proud: 0.02, slants: 0, packed: 0, vents: 0, struck: 0, covers: 1, up: 1, mixed: 0.15, motley: 0.2, nests: 10, whole: 0, loose: 1, often: 1, heaves: 0, apart: 0, turns: 0,
	many: 700, lump: 0.02, hangs: 0.35, about: 0.05, pours: 30, dusty: 1, sands: 24576, drives: 12288, hazes: 6144, motes: 1,
	fresh: [ 0.66, 0.53, 0.37 ], old: [ 0.26, 0.18, 0.11 ], bands: 0.6, beds: 0.011, moss: 0.3, damp: 0.8, dusted: 0.9, hot: nightly( [ 1, 0.56, 0 ] ), shines: 0.005, nights: 1, veiled: 1,
	arrives: 0.9, reach: 1.1, lives: 1.3, throws: 0.35,
} );

/** It takes its time, coming and going, as what is heavy does. */
const heavy: Course = { points: [ [ 0, 0 ], [ 1, 1 ], [ 2.1, 0 ] ], holds: 1 };

/** A blade as a leaf is: narrow at its foot, widest a third of the way up, and drawn out to a point. Its first line runs down the middle of it, two along its edges, and one along either face. */
const leaf = ( long: number, wide: number ): Shape => lined( 0.5, 5, 33, ( _, along, n ) => {

	const [ x, z ] = [ [ 0, 0 ], [ 1, 0 ], [ - 1, 0 ], [ 0, 0.3 ], [ 0, - 0.3 ] ][ n ], half = 0.5 * wide * ( along < 0.38 ? 1 - 0.5 * ( 1 - along / 0.38 ) ** 2 : 1 - ( ( along - 0.38 ) / 0.62 ) ** 2 );
	return [ x * half, along * long, z * half, x, 0, x === 0 ? Math.sign( z ) || 1 : 0 ];

} );

/** Ground that something runs out under: lines over it from near the middle outward. */
const ground = ( wide: number ): Shape => lined( 0.7 * wide, 120, 33, ( line, along ) => {

	const a = 2 * Math.PI * line, far = wide * ( 0.12 + 0.88 * along );
	return [ Math.cos( a ) * far, 0, Math.sin( a ) * far, 0, 1, 0 ];

} );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const earthOn: Fits<typeof earth> = {
	ball: [ { how: heavy, what: { wide: 0.085, least: 0.008, drawn: 1, proud: 0.02, filled: 1, nests: 9, often: 0.8, apart: 0.05, turns: 0.35, about: 0.04, lump: 0.013, pours: 3, dusty: 0.45, reach: 0.5, shines: 0.1, veiled: 0.35 } } ],
	stream: [ { how: heavy, what: { whole: 2.4, wide: 0.11, least: 0.016, drawn: 1.6, coarse: 0.4, tapers: 0.5, scaled: 0.25, laps: 0.3, filled: 1, proud: 0.012, mixed: 0.5, motley: 0.3, nests: 16, often: 2, apart: 0.06, pours: 6, many: 1600, lump: 0.016, vents: 4, shines: 0.05, veiled: 1.3 } } ],
	person: [ { how: heavy, what: { wide: 0.07, least: 0.009, drawn: 1.45, coarse: 1, over: 0.9, scaled: 0.08, laps: 0.5, deep: 0.012, proud: 0.02, packed: 0.005, slants: 0.05, covers: 0.04, up: 0.83, shines: 0.018, veiled: 1.7, nests: 14, often: 1.4, lump: 0.01, about: 0.03, pours: 4, dusty: 0.7, reach: 0.8 } } ],
	// (blocks as wide as the ring is thick, each with its end in the next one's)
	ring: [ { how: heavy, what: { wide: 0.09, least: 0.04, drawn: 1.35, coarse: 1, scaled: 0.15, laps: 0.35, proud: 0.014, mixed: 0.6, motley: 0.35, nests: 8, loose: 0.6, apart: 0.04, turns: 0.5, many: 1200, lump: 0.014, hangs: 0.5, about: 0.07, pours: 5, shines: 0.08, hazes: 10240, motes: 0.55, veiled: 0.9 } } ],
	// (one blade of flint, struck into its shape from both edges. No dust, that would hide it; a few chips of it hang about it)
	blade: [ { how: heavy, where: leaf( 1, 0.155 ), what: { struck: 0.048, deep: 0.022, wide: 0.05, nests: 1, loose: 0, turns: 0, many: 16, lump: 0.008, hangs: 1, about: 0.1, pours: 0, dusty: 0, fresh: [ 0.125, 0.125, 0.13 ], old: [ 0.5, 0.43, 0.31 ], bands: 0, beds: 0, moss: 0, damp: 0, dusted: 0, shines: 0.02 } } ],
	// (it does not go: the ground it runs under is broken up into slabs that rear up outward, one row behind the other, and fall back)
	wave: [ { where: going( ground( 2.5 ), swells( () => 1, [ 0, - 0.88, 0 ] ) ), how: { points: [ [ 0, 0 ], [ 0.12, 0.08 ], [ 0.27, 0.27 ], [ 0.45, 0.5 ], [ 0.7, 0.76 ], [ 1.1, 1 ], [ 2, 1 ], [ 3, 0 ] ] }, what: { wide: 0.17, least: 0.03, drawn: 2.1, coarse: 0.3, deep: 0.1, proud: 0.02, slants: 0.55, mixed: 0.3, motley: 0.1, heaves: 0.5, fresh: [ 0.44, 0.33, 0.22 ], old: [ 0.17, 0.12, 0.075 ], moss: 0.8, dusted: 0.5, shines: 0.02, veiled: 0.65, many: 3000, lump: 0.035, hangs: 0, pours: 40, dusty: 5 } } ],
	phoenix: [
		{ how: heavy, what: { whole: 2, wide: 0.09, least: 0.007, drawn: 3, coarse: 1, tapers: - 0.8, scaled: - 0.08, laps: 0.6, deep: 0.01, proud: 0.004, slants: 0.05, nests: 16, often: 2, apart: 0.05, many: 1400, lump: 0.012, sands: 8192, drives: 5400, hazes: 14336, motes: 0.4, hangs: 0.6, about: 0.08, pours: 3, vents: 9, shines: 0.035, veiled: 9 } },
		// (its head is as large as a hand: with stones any wider it is a heap)
		{ how: heavy, what: { whole: 2, wide: 0.02, least: 0.006, drawn: 1.7, coarse: 0.8, scaled: 0.12, laps: 0.4, deep: 0.05, proud: 0.006, slants: 0.05, apart: 0.06, lump: 0.01, pours: 1, sands: 8192, drives: 1500, hazes: 6144, motes: 0.5, vents: 12, shines: 0.08, veiled: 2.5 } },
		{ how: heavy, what: { whole: 2, wide: 0.05, least: 0.007, drawn: 3.5, coarse: 1, tapers: - 0.8, scaled: - 0.08, laps: 0.4, deep: 0.01, proud: 0.004, slants: 0.05, apart: 0.05, many: 900, lump: 0.01, sands: 8192, drives: 5400, hazes: 8192, motes: 0.4, hangs: 0.6, about: 0.06, pours: 2, vents: 7, shines: 0.035, veiled: 5 } },
	],
};

/** The most lumps, grains and earths at a time; numbers to a stone or lump as it lies at a second, to an earth and to a rock; kinds of lumps, and the corners of one. */
const LUMPS = 24576, GRAINS = 172032, EARTHS = 128, SET = 36, EARTHEN = 26, ROCK = 16, KINDS = 16, EACH = 108;
/** So many ways a shape was broken are kept with it, and so many are on the graphics card though none is held by them just now. */
const WAYS = 12, SPARE = 32;
/** So many places on a shape tell how far all of it reaches. */
const PLACES = 14;
const FINDS = [ common, floor, shape, power, earthCode, setCode ], LOOSE = [ common, floor, curled, shape, power, earthCode, speck, looseCode ], AROUND = [ common, volume, levels, mist, probes, aroundCode ];

/** A surface as the scene writes it down, and how deep it lies: the scene's own words for the one, with one more. */
const carvedBy = ( { code }: Writes ): string => {

	const own = code.match( /struct Thing \{([^}]*)\}/ )![ 1 ], names = [ ...own.replace( /\/\/[^\n]*/g, '' ).matchAll( /@location\([^)]*\)(?:\s*@interpolate\([^)]*\))?\s*(\w+)\s*:/g ) ].map( ( [ , name ] ) => name );
	return `struct Carved { ${ own.trimEnd().replace( /,?(\s*\/\/[^\n]*)?$/, ',$1' ) }\n@builtin( frag_depth ) deep: f32 }\nfn carved( t: Thing, deep: f32 ) -> Carved { return Carved( ${ names.map( ( name ) => `t.${ name }` ).join( ', ' ) }, deep ); }`;

};
const carving = new WeakMap<Writes, string>();
/** All that draws it, however a surface is written down. */
const drawnWith = ( writes: Writes ): string[] => {

	if ( ! carving.has( writes ) ) carving.set( writes, carvedBy( writes ) );
	return [ common, volume, writes.code, carving.get( writes )!, castmap, castown, floor, shape, power, lumpsCode, earthCode, hewn, drawn ];

};

/** What was broken once is kept with its shape. A shape breaks one way, whichever event it is: a cut takes far longer than a frame, and an event's seed says only what costs nothing (which stones come first, how each is turned, where the sand goes). */
const cuts = new WeakMap<Shape, Map<string, Cut>>();
function cutOf( shape: Shape, how: Broken & Pick<Hewn, 'struck'>, large: number, second: number ): Cut {

	const key = JSON.stringify( [ how, large, second ] ), own = cuts.get( shape ) ?? new Map<string, Cut>();
	cuts.set( shape, own );
	const cut = own.get( key ) ?? ( how.struck > 0 ? knapped( shape, how, large ) : broken( shape, how, large, second ) );
	// (the one that was asked for longest ago goes)
	own.delete( key );
	own.set( key, cut );
	if ( own.size > WAYS ) own.delete( [ ...own.keys() ][ 0 ] );
	return cut;

}

/** The sides of what broke together, and the corners of its hulls. */
interface Hulls { sides: GpuBuffer; corners: GpuBuffer; many: number }

export class Earth implements Drawer {

	private all: readonly Own[] = [];
	private time = 0;
	private stoneCount = 0;
	private lumpCount = 0;
	/** each copy of a shape that is drawn: how it was broken, the first of its stones as they lie, and whose it is */
	private laid: { cut: Cut; first: number; one: Holding }[] = [];
	/** where the stones of each cut lie among all that are told */
	private readonly told = new Map<Cut, number>();
	private readonly hulls = new Map<Cut, Hulls>();
	private readonly now: GpuBuffer;
	private readonly blows: GpuBuffer;
	private readonly earths: GpuBuffer;
	private readonly rocks: GpuBuffer;
	private sets: GpuBuffer;
	private stones: GpuBuffer;
	private readonly kinds: GpuBuffer;
	/** where each earth stands, and how much of its own light is seen there (eartharound.wgsl) */
	private readonly places: GpuBuffer;
	private readonly around: GpuBuffer;
	private readonly lumpCorners: GpuBuffer;
	private readonly lumpSides: GpuBuffer;
	private readonly specks: Specks;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, own = lumps( KINDS, EACH ), holds = ( label: string, bytes: number ) => kit.buffer( label, bytes, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.now = kit.uniform( 'now, for earth', new Float32Array( 4 ) );
		this.blows = kit.uniform( 'the wind, for earth', new Float32Array( 4 ) );
		this.earths = holds( 'earths', EARTHS * EARTHEN * 4 );
		this.rocks = holds( 'rocks', EARTHS * ROCK * 4 );
		this.stones = holds( 'stones', STONE * 4 );
		this.sets = holds( 'stones and lumps as they lie', SET * 4 );
		this.places = holds( 'where earths stand', EARTHS * 16 );
		this.around = holds( 'how dark it is about earths', EARTHS * 4 );
		this.kinds = kit.filled( 'kinds of lumps', Uint32Array.from( own.first.flatMap( ( first, k ) => [ first, own.many[ k ], 0, 0 ] ) ) );
		this.lumpCorners = kit.filled( 'corners of lumps', own.corners );
		this.lumpSides = kit.filled( 'sides of lumps', own.sides );
		this.specks = new Specks( kit );

	}

	hold( all: readonly Own[] ): void {

		const { lent: { kit } } = this, { queue } = kit.device, earths = new Float32Array( EARTHS * EARTHEN ), whole = new Uint32Array( earths.buffer ), rocks = new Float32Array( EARTHS * ROCK );
		this.all = all.slice( 0, EARTHS );
		const cut = this.all.map( ( { one } ) => {

			// (large ones keep their stones: they have more of them, and wider ones)
			const { wide, least, drawn, coarse, over, tapers, scaled, laps, filled, deep, proud, slants, packed, vents, struck, whole: second, covers, up, mixed, motley, nests } = one.held.what as typeof earth, { size, shape } = one, m = standsAt( one, 0, second ), large = Math.hypot( m[ 0 ], m[ 4 ], m[ 8 ] ), by = Math.sqrt( size );
			return cutOf( shape, { wide: wide * by, least: least * by, drawn, coarse, over, tapers, scaled, laps, filled, deep: deep * size, proud: proud * by, slants, packed: packed * by, vents, struck: struck * by, covers, up, mixed, motley, nests }, large, second );

		} );
		this.tell( [ ...new Set( cut ) ] );
		const asked = this.all.map( ( { one: { held: { what }, much } } ) => { const { many, pours, dusty, sands, drives, hazes } = what as typeof earth; return [ many * Math.min( much, 3 ), pours > 0 ? sands : 0, dusty > 0 ? drives : 0, dusty > 0 ? hazes : 0 ]; } );
		const some = shareOf( asked.map( ( [ many ] ) => many ), LUMPS ), fine = shareOf( asked.map( ( [ , a, b, c ] ) => a + b + c ), GRAINS );
		let stone = 0, lump = 0, grain = 0;
		this.laid = [];
		this.all.forEach( ( { form, one }, i ) => {

			const { wide, packed, filled, covers, nests, loose, often, heaves, apart, turns, lump: widest, hangs, about, pours, deep, dusty, fresh, old, bands, beds, moss, damp, dusted, hot, shines, veiled, motes } = one.held.what as typeof earth, { size, shape } = one, by = Math.sqrt( size ), copies = shape.ways?.length ?? 1, each = cut[ i ].count;
			const [ sands, drives, hazes ] = asked[ i ].slice( 1 ).map( ( n ) => Math.floor( n * fine ) ), count = Math.floor( asked[ i ][ 0 ] * some );
			for ( let copy = 0; copy < copies; copy ++ ) this.laid.push( { cut: cut[ i ], first: stone + copy * each, one } );
			whole.set( [ form, lump, count ], i * EARTHEN );
			earths.set( [ loose, nests, often, turns, apart, hangs, about * by, widest * by, wide * by, pours ], i * EARTHEN + 3 );
			whole.set( [ stone, copies * each ], i * EARTHEN + 13 );
			// (closed: on what is under it, or in itself; but one that moves may open on its way, as a serpent's mouth does, and then its far side is seen)
			earths.set( [ covers, dusty, heaves * by, packed > 0 || filled > 0 && ( shape.moments ?? 1 ) === 1 ? 1 : 0 ], i * EARTHEN + 15 );
			whole.set( [ this.told.get( cut[ i ] )!, Math.max( each, 1 ), grain, sands, drives, hazes ], i * EARTHEN + 19 );
			earths[ i * EARTHEN + 25 ] = motes * Math.min( by, 1 );
			rocks.set( [ ...fresh, moss, ...old, bands, ...hot.map( ( c ) => c * shines ), beds, damp, dusted, deep * size, veiled ], i * ROCK );
			stone += copies * each;
			// (of which kind a lump is goes by its number: each earth begins with the first kind)
			lump += KINDS * Math.ceil( count / KINDS );
			grain += sands + drives + hazes;

		} );
		this.stoneCount = stone;
		this.lumpCount = lump;
		this.sets = kit.roomy( this.sets, ( stone + lump ) * SET * 4 );
		this.specks.hold( grain );
		queue.writeBuffer( this.earths, 0, earths );
		queue.writeBuffer( this.rocks, 0, rocks );

	}

	/** What broke is told once, however many hold it, and stays told: its stones, and the hulls they are drawn as. */
	private tell( cuts: readonly Cut[] ): void {

		const { lent: { kit }, told, hulls } = this;
		if ( cuts.some( ( cut ) => ! told.has( cut ) ) ) {

			const all = new Float32Array( cuts.reduce( ( n, { stones } ) => n + stones.length, 0 ) );
			told.clear();
			let first = 0;
			for ( const cut of cuts ) { told.set( cut, first ); all.set( cut.stones, first * STONE ); first += cut.count; }
			this.stones = kit.roomy( this.stones, all.byteLength );
			kit.device.queue.writeBuffer( this.stones, 0, all );

		}
		for ( const cut of cuts ) if ( ! hulls.has( cut ) && cut.corners.length > 0 ) hulls.set( cut, { sides: kit.filled( 'sides of stones', cut.sides ), corners: kit.filled( 'corners of stones', cut.corners ), many: cut.corners.length / CORNER } );
		const spare = [ ...hulls.keys() ].filter( ( cut ) => ! cuts.includes( cut ) );
		for ( const cut of spare.slice( 0, Math.max( spare.length - SPARE, 0 ) ) ) { hulls.get( cut )!.sides.destroy(); hulls.get( cut )!.corners.destroy(); hulls.delete( cut ); }

	}

	/** Whether there is anything of it just now: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.all.some( ( { one } ) => this.time >= one.from && this.time <= one.over ); }

	private get bound(): Bindings { return { ...this.lent.told(), now: this.now, earths: this.earths, stones: this.stones, sets: this.sets, rocks: this.rocks }; }

	find( { time, long, drift, light }: Moment ): void {

		const { lent: { kit }, specks } = this, { queue } = kit.device, bindings = { ...this.bound, ...light.ground };
		this.time = time;
		if ( ! this.there ) return;
		queue.writeBuffer( this.now, 0, Float32Array.of( time, this.all.length, this.stoneCount, long ) );
		queue.writeBuffer( this.blows, 0, Float32Array.of( ...drift, 0 ) );
		queue.writeBuffer( this.places, 0, Float32Array.from( this.all.flatMap( ( { one } ) => { const m = standsAt( one, 0, time - one.begins ); return [ m[ 3 ], m[ 7 ], m[ 11 ], ( one.held.what as typeof earth ).nights ]; } ) ) );
		kit.computing( 'earth', ( pass ) => {

			kit.compute( 'how dark it is about earths', AROUND ).run( pass, { ...light.mist, places: this.places, around: this.around }, this.all.length );
			kit.compute( 'stones', FINDS ).run( pass, bindings, Math.ceil( this.stoneCount / 64 ) );
			if ( this.lumpCount > 0 ) kit.compute( 'lumps', FINDS, 'lumps' ).run( pass, { ...bindings, kinds: this.kinds }, Math.ceil( this.lumpCount / 64 ) );
			kit.compute( 'sand', LOOSE ).run( pass, { ...bindings, specks: specks.all, blows: this.blows, around: this.around }, Math.ceil( specks.count / 64 ) );

		} );

	}

	/** Draws the stones, and then the lumps, with one step for both. */
	private draws( pass: RenderPass, label: string, writes: Writes, state: object, bindings: Bindings ): void {

		const { lent: { kit, uneven }, time, hulls, lumpSides, lumpCorners, lumpCount } = this, own = { ...this.bound, ...uneven, ...bindings, around: this.around }, code = drawnWith( writes );
		const stones = kit.render( label, code, { ...state, constants: { EACH: 0, KINDS: 1 } } ), there = this.laid.filter( ( { cut, one } ) => time >= one.from && time <= one.over && hulls.has( cut ) );
		for ( const cut of new Set( there.map( ( { cut } ) => cut ) ) ) {

			const { sides, corners, many } = hulls.get( cut )!;
			stones.set( pass, { ...own, sides, corners } );
			for ( const { cut: its, first } of there ) if ( its === cut ) pass.draw( many, 1, 0, first );

		}
		if ( lumpCount === 0 ) return;
		kit.render( label, code, { ...state, constants: { EACH, KINDS } } ).set( pass, { ...own, sides: lumpSides, corners: lumpCorners } );
		pass.draw( EACH, lumpCount );

	}

	stand( pass: RenderPass, eye: GpuBuffer ): void {

		const { lent: { writes } } = this;
		if ( this.there ) this.draws( pass, 'stones', writes, { targets: writes.targets.map( ( format ) => ( { format } ) ), depth: GREATER, primitive: { cullMode: 'back' } }, { eye } );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		if ( this.there ) this.draws( pass, 'stones as the sun sees them', WRITES, { vertex: 'sunward', fragment: null, depth: SUNWARD }, sun );

	}

	round(): { at: Vec; far: number }[] {

		if ( ! this.there ) return [];
		const { ground } = this.lent;
		return this.all.flatMap( ( { one } ) => placesOn( one, this.time, PLACES ).flatMap( ( [ x, y, z ] ) => { const low: Vec = [ x, ground( x, z ), z ], far = 3 * ( one.held.what as typeof earth ).wide * Math.sqrt( one.size ) + 0.1; return [ { at: [ x, y, z ] as Vec, far }, ...( muchOf( one, this.time ) < 1 ? [ { at: low, far: far + 0.2 } ] : [] ) ]; } ) );

	}

	lay( { light, seen, frame, turn }: Over ): void {

		if ( ! this.there ) return;
		light.air( this.specks, seen, turn );
		this.specks.lay( seen, frame, light.mist );

	}

	destroy(): void { for ( const one of [ this.now, this.blows, this.earths, this.rocks, this.stones, this.sets, this.kinds, this.places, this.around, this.lumpCorners, this.lumpSides, this.specks, ...[ ...this.hulls.values() ].flatMap( ( { sides, corners } ) => [ sides, corners ] ) ] ) one.destroy(); }

}
