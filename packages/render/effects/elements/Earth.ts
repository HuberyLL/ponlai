// Earth: rock that a shape is broken into. Its stones fit together, for they were one (EarthCut.ts): they come up out of the
// ground, close with a blow, come loose here and there and shut again, and fall at the end (earth.wgsl). Close by they are rock
// all through, banded and grained, old outside and fresh where they broke (earthhewn.wgsl). Lumps fall out between them, sand
// runs from their joints, and dust is driven out where they strike (earthloose.wgsl).
import { BUFFER, type Bindings, type GpuBuffer, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import { Specks } from '../../light/Specks.ts';
import { GREATER, SUNWARD, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { nightly } from '../energies.ts';
import { muchOf, placesOn, standsAt } from '../Held.ts';
import type { Shape } from '../Shape.ts';
import type { Fits } from '../trials.ts';
import { WRITES, type Writes } from '../Writes.ts';
import { CORNER, SIDE, STONE, broken, lumps, type Broken, type Cut } from './EarthCut.ts';
import common from '../../light/common.wgsl?raw';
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
import setCode from './earthset.wgsl?raw';
import hewn from './earthhewn.wgsl?raw';
import drawn from './earthdrawn.wgsl?raw';
import looseCode from './earthloose.wgsl?raw';

/** What an energy says of it beside what every energy says (Energy.ts). */
export interface Hewn extends Broken {
	/** the second since it begins at which its stones all fit: as the shape lies then, it was broken */
	whole: number;
	/** how far its stones come off where they come loose, over how wide they are; how many seconds lie between two times, and at what part of the times they do */
	loose: number;
	beats: number;
	often: number;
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
	/** the colour of a fresh break, and of its old outside; how strongly it is banded, 0 to 1, and how thick its beds are, metres; how much moss there is on it, 0 to 1 */
	fresh: Vec;
	old: Vec;
	bands: number;
	beds: number;
	moss: number;
	/** how damp its outside is, as what was in the ground, 0 to 1 */
	damp: number;
	/** how bright the gleam is in a joint that strikes shut, in the colour of `hot`: a white thing in the sun is 1 */
	shines: number;
}

export const earth = element<Hewn>( 'earth', {
	wide: 0.12, least: 0.011, drawn: 1.15, coarse: 0, over: 9, deep: 0.3, proud: 0.02, covers: 1, up: 1, mixed: 0.15, whole: 0, loose: 0.55, beats: 3.2, often: 0.6, apart: 0, turns: 0,
	many: 700, lump: 0.02, hangs: 0.35, about: 0.05, pours: 30, dusty: 1,
	fresh: [ 0.6, 0.48, 0.34 ], old: [ 0.27, 0.24, 0.2 ], bands: 0.6, beds: 0.011, moss: 0.3, damp: 0.8, hot: nightly( [ 1, 0.45, 0.1 ] ), shines: 4e-4,
	arrives: 0.9, reach: 1.1, lives: 1.3, throws: 0.35,
} );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const earthOn: Fits<typeof earth> = {
	ball: [ { what: { wide: 0.085, least: 0.008, drawn: 1, proud: 0.016, turns: 0.35, about: 0.04, lump: 0.013, pours: 7, reach: 0.5 } } ],
	stream: [ { what: { whole: 2.4, wide: 0.13, least: 0.014, coarse: 0.1, proud: 0.035, mixed: 0.8, apart: 0.22, pours: 16, many: 1600 } } ],
	person: [ { what: { wide: 0.07, least: 0.009, drawn: 1.3, coarse: 1, over: 0.9, deep: 0.012, proud: 0.004, covers: 0.12, up: 0.84, lump: 0.01, about: 0.03, pours: 14, reach: 0.8 } } ],
	ring: [ { what: { wide: 0.055, turns: 0.25 } } ],
	blade: [ { what: { wide: 0.04, least: 0.008, drawn: 3, coarse: 0.5, proud: 0.003, lump: 0.01, about: 0.03, pours: 5 } } ],
	wave: [ { what: { wide: 0.05, deep: 0.05, whole: 0.05 } } ],
	phoenix: [ { what: { whole: 2, wide: 0.05, drawn: 1.8, deep: 0.014, proud: 0.008 } }, { what: { whole: 2, wide: 0.035, drawn: 1.6, deep: 0.05 } }, { what: { whole: 2, wide: 0.035, drawn: 1.9, deep: 0.014, proud: 0.008 } } ],
};

/** The most stones, lumps and earths at a time; grains of sand, of dust that is driven out and of dust that hangs in the air; numbers to a stone or lump as it lies at a second, to an earth and to a rock; kinds of lumps, and the corners of one. */
const STONES = 6144, LUMPS = 6144, EARTHS = 16, SAND = 40960, DUST = 12288, VEIL = 6144, SET = 28, EARTHEN = 18, ROCK = 16, KINDS = 16, EACH = 108;
/** So many places on a shape tell how far all of it reaches. */
const PLACES = 14;
const FINDS = [ common, floor, shape, power, earthCode, setCode ], LOOSE = [ common, floor, curled, shape, power, earthCode, speck, looseCode ];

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

/** What was broken once is kept with its shape. */
const cuts = new WeakMap<Shape, Map<string, Cut>>();
function cutOf( shape: Shape, how: Broken, large: number, second: number, seed: number ): Cut {

	const key = JSON.stringify( [ how, large, second, seed ] ), own = cuts.get( shape ) ?? new Map<string, Cut>();
	cuts.set( shape, own );
	if ( ! own.has( key ) ) own.set( key, broken( shape, how, large, second, seed ) );
	return own.get( key )!;

}

export class Earth implements Drawer {

	private all: readonly Own[] = [];
	private time = 0;
	private stoneCount = 0;
	private lumpCount = 0;
	private cornerCount = 0;
	private readonly now: GpuBuffer;
	private readonly blows: GpuBuffer;
	private readonly shares: GpuBuffer;
	private readonly earths: GpuBuffer;
	private readonly rocks: GpuBuffer;
	private readonly sets: GpuBuffer;
	private readonly stones: GpuBuffer;
	private readonly kinds: GpuBuffer;
	private readonly lumpCorners: GpuBuffer;
	private readonly lumpSides: Float32Array;
	/** of the shapes that are held just now */
	private sides: GpuBuffer | null = null;
	private corners: GpuBuffer | null = null;
	private readonly specks: Specks;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, own = lumps( KINDS, EACH ), holds = ( label: string, bytes: number ) => kit.buffer( label, bytes, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.now = kit.uniform( 'now, for earth', new Float32Array( 4 ) );
		this.blows = kit.uniform( 'the wind, for earth', new Float32Array( 4 ) );
		this.shares = kit.uniform( 'sand and dust', Uint32Array.of( SAND, DUST, VEIL, 0 ) );
		this.earths = holds( 'earths', EARTHS * EARTHEN * 4 );
		this.rocks = holds( 'rocks', 256 * ROCK * 4 );
		this.stones = holds( 'stones', STONES * STONE * 4 );
		this.sets = holds( 'stones and lumps as they lie', ( STONES + LUMPS ) * SET * 4 );
		this.kinds = kit.filled( 'kinds of lumps', Uint32Array.from( own.first.flatMap( ( first, k ) => [ first, own.many[ k ], 0, 0 ] ) ) );
		this.lumpCorners = kit.filled( 'corners of lumps', own.corners );
		this.lumpSides = own.sides;
		this.specks = new Specks( kit, SAND + DUST + VEIL );

	}

	hold( all: readonly Own[] ): void {

		const { lent: { kit }, lumpSides } = this, { queue } = kit.device;
		const earths = new Float32Array( EARTHS * EARTHEN ), whole = new Uint32Array( earths.buffer ), rocks = new Float32Array( 256 * ROCK ), stones: Float32Array[] = [], sides: Float32Array[] = [ lumpSides ], corners: Float32Array[] = [];
		this.all = all.slice( 0, EARTHS );
		this.stoneCount = 0;
		this.lumpCount = 0;
		let side = lumpSides.length / SIDE;
		this.all.forEach( ( { form, one }, i ) => {

			const { wide, least, drawn, coarse, over, deep, proud, whole: second, covers, up, mixed, loose, beats, often, apart, turns, many, lump, hangs, about, pours, dusty, fresh, old, bands, beds, moss, damp, hot, shines } = one.held.what as typeof earth, { size, much, shape } = one, copies = shape.ways?.length ?? 1;
			// (large ones keep their stones: they have more of them, and wider ones)
			const m = standsAt( one, 0, second ), large = Math.hypot( m[ 0 ], m[ 4 ], m[ 8 ] ), by = Math.sqrt( size );
			const cut = cutOf( shape, { wide: wide * by, least: least * by, drawn, coarse, over, deep: deep * size, proud: proud * by, covers, up, mixed }, large, second, one.of.seed & 1023 );
			const count = Math.min( Math.round( many * Math.min( much, 3 ) ), LUMPS - this.lumpCount );
			const from = this.stoneCount;
			for ( let copy = 0; copy < copies && this.stoneCount + cut.count <= STONES; copy ++ ) {

				const own = cut.stones.slice(), own_ = cut.sides.slice(), corners_ = cut.corners.slice();
				for ( let k = 0; k < cut.count; k ++ ) { own[ k * STONE + 13 ] += side; own[ k * STONE + 19 ] = i + 256 * copy; }
				for ( let k = 5; k < own_.length; k += SIDE ) if ( own_[ k ] >= 0 ) own_[ k ] += this.stoneCount;
				for ( let k = 3; k < corners_.length; k += CORNER ) corners_[ k ] += this.stoneCount;
				stones.push( own );
				sides.push( own_ );
				corners.push( corners_ );
				side += own_.length / SIDE;
				this.stoneCount += cut.count;

			}
			whole.set( [ form, this.lumpCount, count ], i * EARTHEN );
			earths.set( [ large, loose, beats, often, turns, apart, hangs, about * by, lump * by, wide * by, pours ], i * EARTHEN + 3 );
			whole.set( [ from, this.stoneCount - from ], i * EARTHEN + 14 );
			earths.set( [ covers, dusty ], i * EARTHEN + 16 );
			rocks.set( [ ...fresh, moss, ...old, bands, ...hot.map( ( c ) => c * shines ), beds, damp ], form * ROCK );
			this.lumpCount += count;

		} );
		const together = ( parts: Float32Array[] ): Float32Array => { const out = new Float32Array( Math.max( parts.reduce( ( n, p ) => n + p.length, 0 ), 8 ) ); let at = 0; for ( const p of parts ) { out.set( p, at ); at += p.length; } return out; };
		const triangles = together( corners );
		this.cornerCount = this.stoneCount > 0 ? corners.reduce( ( n, p ) => n + p.length, 0 ) / CORNER : 0;
		this.sides?.destroy();
		this.corners?.destroy();
		this.sides = kit.filled( 'sides of stones', together( sides ) );
		this.corners = kit.filled( 'corners of stones', triangles );
		queue.writeBuffer( this.earths, 0, earths );
		queue.writeBuffer( this.rocks, 0, rocks );
		if ( stones.length > 0 ) queue.writeBuffer( this.stones, 0, together( stones ) );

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
		kit.computing( 'earth', ( pass ) => {

			kit.compute( 'stones', FINDS ).run( pass, bindings, Math.ceil( this.stoneCount / 64 ) );
			if ( this.lumpCount > 0 ) kit.compute( 'lumps', FINDS, 'lumps' ).run( pass, { ...bindings, kinds: this.kinds }, Math.ceil( this.lumpCount / 64 ) );
			kit.compute( 'sand', LOOSE ).run( pass, { ...bindings, specks: specks.all, blows: this.blows, shares: this.shares }, Math.ceil( specks.count / 64 ) );

		} );

	}

	/** Draws the stones, and then the lumps, with one step for both. */
	private draws( pass: RenderPass, label: string, writes: Writes, state: object, bindings: Bindings ): void {

		const { lent: { kit, uneven } } = this, own = { ...this.bound, ...uneven, ...bindings, sides: this.sides! };
		for ( const [ corners, constants, count, copies ] of [ [ this.corners!, { EACH: 0, KINDS: 1 }, this.cornerCount, 1 ], [ this.lumpCorners, { EACH, KINDS }, EACH, this.lumpCount ] ] as const ) if ( count * copies > 0 ) {

			kit.render( label, drawnWith( writes ), { ...state, constants } ).set( pass, { ...own, corners } );
			pass.draw( count, copies );

		}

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

	destroy(): void { for ( const one of [ this.now, this.blows, this.shares, this.earths, this.rocks, this.stones, this.sets, this.kinds, this.lumpCorners, this.sides, this.corners, this.specks ] ) one?.destroy(); }

}
