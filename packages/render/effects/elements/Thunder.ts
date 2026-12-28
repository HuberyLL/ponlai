// Thunder: a tree for a moment. Arcs that run over a shape or leap off it, each a trunk with limbs that grow thinner and
// fainter until they are hairs; webs that creep on its skin; brushes at its tips. They flash along one way a few times,
// glow on, and take another. What has arrived somewhere is white with a thin blue coat, what ends in the air is violet.
//
// The ways are grown once for a shape (ThunderTrees.ts). Which of them carries what at a second is told by the second
// alone (ThunderStrikes.ts); the shaders find where they are by then and tear them down to the last kink (thunder.wgsl),
// and draw them as lines of light (thunderdrawn.wgsl).
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import type { Lamp } from '../../light/Lamps.ts';
import type { Drawer, Lent, Moment, Over, Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { nightly } from '../energies.ts';
import { muchOf, placesOn } from '../Held.ts';
import { blade, going, outward, ring, type Shape } from '../Shape.ts';
import type { Fits } from '../trials.ts';
import { BLOCK, OF_AIR, OF_A_SHAPE, airs, knotAt, lastingOf, needsOf, strokesAt, waysOver, writtenDown, type Air, type Need, type Stroke, type Ways } from './ThunderStrikes.ts';
import { STRETCH, type Takes } from './ThunderTrees.ts';
import common from '../../light/common.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import mist from '../../light/mist.wgsl?raw';
import overlay from '../../light/overlay.wgsl?raw';
import shape from '../shape.wgsl?raw';
import curled from '../curled.wgsl?raw';
import finds from './thunder.wgsl?raw';
import drawn from './thunderdrawn.wgsl?raw';

/** What an energy says of it beside what every energy says (Energy.ts). */
export interface Discharged {
	/** how bright the arc is that goes all along each part of the shape and is never out, over a trunk when it strikes; 0: there is none; and the most fainter ones that go off it along the ribs of a part, as along the feathers of a wing */
	spine: number;
	ribs: number;
	/** what part of those that leap only dart out over an edge ahead and back, as far as a brush is long; what then still leaps far leaves at the end of the shape */
	darts: number;
	/** how many places strike by turns: over the shape, off it into the air, in webs on its skin, in brushes at its tips; and how fast one follows another there, over how fast they do by themselves, as a time: 2 is half as often */
	strikes: number;
	leaps: number;
	ferns: number;
	brushes: number;
	each: number;
	/** how far one leaps, and how long a brush is, at most; how high one bows that leaps to another part of it, over how far that is; how high one that runs over the shape may stand off it halfway; metres */
	far: number;
	tall: number;
	bows: number;
	lifts: number;
	/** half how wide the core of a trunk is, metres; how far apart the knots are that its way over a shape goes by; and how far the arcs that tell the shape stray from the straight way, 0 not at all */
	wide: number;
	knots: number;
	strays: number;
	/** how bright a trunk is when it strikes; how bright webs and brushes are over that; how much its coat of air shines, and what glows on, over that; how fast it thins out toward the hairs, less is more even; how crooked it is */
	bright: number;
	faint: number;
	coats: number;
	glows: number;
	/** and the silk that hangs between the ways a stroke has taken one after another */
	silks: number;
	hairs: number;
	kinks: number;
	/** how fast what it has made hot is carried off, metres a second */
	drifts: number;
	/** the colour of what glows on */
	after: Vec;
}

export const thunder = element<Discharged>( 'thunder', {
	spine: 0.2, ribs: 4, darts: 0, strikes: 4, leaps: 4, ferns: 8, brushes: 10, each: 1, far: 0.5, tall: 0.12, bows: 0.25, lifts: 0.05, wide: 0.0005, knots: 0.02, strays: 1,
	bright: 0.35, faint: 0.2, coats: 1.8, glows: 0.05, silks: 0.03, hairs: 0.8, kinks: 0.75, drifts: 0.3,
	hot: [ 0.86, 0.9, 1 ], cool: [ 0.26, 0.13, 1 ], after: [ 0.75, 0.2, 0.8 ], gives: 0.012, lives: 0.2,
} );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const thunderOn: Fits<typeof thunder> = {
	// (a ball has no end to go to, and somebody is told by his own body)
	ball: [ { what: { spine: 0 } } ],
	person: [ { what: { spine: 0 } } ],
	// (one arc from hilt to point, as crooked as a discharge and yet straight; what makes it as broad as a blade are short arcs that dart out of that)
	blade: [ { where: blade( 1.1, 0.03 ), what: { knots: 0.03, strays: 0.3, spine: 0.35, strikes: 0, leaps: 44, darts: 0.95, ferns: 2, brushes: 4, tall: 0.14, far: 0.6, kinks: 0.9 } } ],
	// (arcs along its wings, its feathers, its body and its tail tell the bird, and all else is far less)
	phoenix: [ { what: { spine: 0.35, ribs: 8, strikes: 0, leaps: 6, darts: 0.8, tall: 0.2, ferns: 4, brushes: 14 } }, { what: { spine: 0.6, ribs: 1, wide: 0.0009, strikes: 0, leaps: 6, darts: 0.8, tall: 0.15, ferns: 4, brushes: 4 } }, { what: { spine: 0.3, ribs: 2, strikes: 0, leaps: 4, darts: 0.8, tall: 0.2, ferns: 3, brushes: 5 } } ],
	// (a ring that runs out over the ground: its front is one arc, others leave it in high bows, and hairs creep behind)
	wave: [ { where: going( ring( 0.3, 0.03 ), outward( 0.87 ) ), what: { spine: 0.6, strikes: 0, leaps: 18, ferns: 12, brushes: 6, far: 0.7, bows: 0.65, each: 0.5 } } ],
};

/** The most blocks of stretches at a time, and energies; nine points to a stretch, eight pieces between them, and half as many of its coat; numbers to an energy; and the spots its light comes from. */
const BLOCKS = 16384, ENERGIES = 128, POINTS = 9, PIECES = 8, COATED = 4, NUMBERS = 16, SPOTS = 16;

/** What an energy comes to grows a little in each frame before it is needed, for no longer than this, milliseconds. So many can grow in a second from the second frame on, and how long a frame is, seconds: only what comes too soon for that grows at once. */
const TENDS = 0.9, GROW = 120, FRAME = 1 / 60;

// eslint-disable-next-line ponlai/scene-clock -- how long growing ahead has taken in a frame: each tree is the same whenever it grows
const spent = () => performance.now();

/** From farther off than the height of a picture, pixels, over this, no piece of an arc is long enough there to be seen straight, not even through a long lens. */
const NARROW = 90;

/** Lists of numbers one after the other. */
function joined( all: readonly Float32Array[] ): Float32Array {

	const out = new Float32Array( all.reduce( ( sum, { length } ) => sum + length, 0 ) );
	let to = 0;
	for ( const one of all ) { out.set( one, to ); to += one.length; }
	return out;

}

export class Thunder implements Drawer {

	private all: readonly Own[] = [];
	private readonly ways = new Map<Shape, ( Ways & { from: number; by: string } )[]>();
	/** how many shapes there are ways over */
	private forms = 0;
	private readonly air: Air;
	/** the stretches of all trees that have grown, where they lie among all there may be, and how many of those trees have been handed on; and all knots */
	private readonly grown: { first: number; stretches: Float32Array }[] = [];
	private written = 0;
	private readonly knots: Float32Array[];
	/** what is still to grow, that which is needed first first, and how much of that is there */
	private needs: Need[] = [];
	private tended = 0;
	/** whether all has only just been laid hold of: the frame that did so has done enough */
	private fresh = true;
	private held: { stretches?: GpuBuffer; knots?: GpuBuffer } = {};
	private readonly energies: GpuBuffer;
	private work: GpuBuffer;
	private points: GpuBuffer;
	private cores: GpuBuffer;
	private strokes: GpuBuffer;
	private picture: GpuTexture | null = null;
	/** the strokes of each energy in the frame that was last asked for: its light is asked for first, then its picture */
	private struck: { time: number; long: number; strokes: readonly ( readonly Stroke[] )[] } | null = null;
	/** blocks to be drawn just now */
	private count = 0;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, own = BUFFER.STORAGE | BUFFER.COPY_DST;
		this.energies = kit.buffer( 'energies that discharge', ENERGIES * NUMBERS * 4, own );
		this.strokes = kit.buffer( 'strokes', 4, own );
		this.work = kit.buffer( 'blocks of stretches', 16, own );
		this.points = kit.buffer( 'points of arcs', 16, BUFFER.STORAGE );
		this.cores = kit.buffer( 'cores of arcs', 16, BUFFER.STORAGE );
		this.air = airs( this.takes );
		this.knots = [ this.air.cloud.told ];

	}

	private readonly takes: Takes = ( first, stretches ) => { this.grown.push( { first, stretches } ); };

	/** The ways over a shape, grown when it is first seen. */
	private over( one: Own[ 'one' ] ): Ways & { from: number } {

		const { shape, held: { what } } = one, own = what as unknown as Discharged, by = `${ own.knots } ${ own.strays }`, all = this.ways.get( shape ) ?? [], known = all.find( ( w ) => w.by === by );
		if ( known ) return known;
		const ways = { ...waysOver( shape, own, OF_AIR + this.forms * OF_A_SHAPE, this.takes ), from: this.knots.reduce( ( sum, { length } ) => sum + length / 4, 0 ), by };
		this.knots.push( ways.cloud.told );
		this.ways.set( shape, [ ...all, ways ] );
		this.forms ++;
		return ways;

	}

	hold( all: readonly Own[] ): void {

		const { lent: { kit } } = this, before = this.forms, numbers = new Float32Array( ENERGIES * NUMBERS );
		this.all = all.slice( 0, ENERGIES );
		this.struck = null;
		this.all.forEach( ( { one }, i ) => {

			const { hot, cool, after, bright, kinks, coats, drifts, glows, hairs, silks } = one.held.what as unknown as Discharged & { hot: Vec; cool: Vec };
			numbers.set( [ ...hot, bright, ...cool, kinks, ...after, coats, drifts, glows, hairs, silks ], i * NUMBERS );
			this.over( one );

		} );
		kit.device.queue.writeBuffer( this.energies, 0, numbers );
		this.needs = this.all.flatMap( ( { one } ) => {

			const needs = needsOf( one, this.over( one ), this.air, this.beside( one ) ).filter( ( { grove, turn } ) => ! grove.has( turn ) ), late = needs.reduce( ( most, { at }, i ) => Math.max( i + 1 - GROW * Math.max( at - one.begins - FRAME, 0 ), most ), 0 );
			for ( const { grove, turn } of needs.splice( 0, Math.ceil( late ) ) ) grove.of( turn );
			return needs;

		} ).sort( ( a, b ) => a.at - b.at );
		this.tended = 0;
		this.fresh = true;
		if ( this.held.knots && this.forms === before ) return;
		this.held.stretches?.destroy();
		this.held.knots?.destroy();
		this.held = { stretches: kit.buffer( 'stretches of arcs', ( OF_AIR + this.forms * OF_A_SHAPE ) * STRETCH * 4, BUFFER.STORAGE | BUFFER.COPY_DST ), knots: kit.filled( 'knots of arcs', joined( this.knots ) ) };
		this.written = 0;

	}

	/** Grows what will be needed next, while there is time. */
	private tend(): void {

		const { needs } = this, start = spent();
		while ( this.tended < needs.length && spent() - start < TENDS ) { const { grove, turn } = needs[ this.tended ]; if ( grove.tend( turn ) ) this.tended ++; }

	}

	/** Hands on what has grown since it last did. */
	private handOn(): void {

		const { grown, held: { stretches } } = this;
		for ( ; this.written < grown.length; this.written ++ ) { const { first, stretches: own } = grown[ this.written ]; if ( own.length > 0 ) this.lent.kit.device.queue.writeBuffer( stretches!, first * STRETCH * 4, own ); }

	}

	/** The shapes of the same event that come after one, as the body and the tail of a bird do after its wings. */
	private beside( one: Own[ 'one' ] ): { one: Own[ 'one' ]; ways: Ways }[] {

		return this.all.slice( this.all.findIndex( ( o ) => o.one === one ) + 1 ).filter( ( o ) => o.one.of === one.of ).map( ( o ) => ( { one: o.one, ways: this.over( o.one ) } ) );

	}

	private at( time: number, long: number ): readonly ( readonly Stroke[] )[] {

		if ( this.struck?.time !== time || this.struck.long !== long ) this.struck = { time, long, strokes: this.all.map( ( { one, form }, i ) => time < one.from || time > one.over ? [] : strokesAt( one, i, form, this.over( one ), this.air, time, long, this.lent.ground, this.beside( one ) ) ) };
		return this.struck.strokes;

	}

	find( { time, long, light }: Moment ): void {

		const { lent: { kit, told }, energies } = this, { queue } = kit.device;
		if ( ! this.fresh ) this.tend();
		this.fresh = false;
		const { numbers, work: blocks } = writtenDown( this.at( time, long ), this.all.map( ( { one } ) => ( { what: one.held.what as unknown as Discharged, from: this.over( one ).from } ) ), this.air.cloud, BLOCKS );
		this.count = blocks.length / 4;
		if ( this.count === 0 ) return;
		this.handOn();
		this.strokes = kit.roomy( this.strokes, numbers.byteLength );
		this.work = kit.roomy( this.work, blocks.byteLength );
		this.points = kit.roomy( this.points, this.count * BLOCK * POINTS * 16 );
		this.cores = kit.roomy( this.cores, this.count * BLOCK * 16 );
		queue.writeBuffer( this.strokes, 0, numbers );
		queue.writeBuffer( this.work, 0, blocks );
		kit.computing( 'arcs', ( pass ) => kit.compute( 'arcs', [ common, shape, curled, volume, mist, finds ] ).run( pass, { ...told(), ...light.mist, strokes: this.strokes, stretches: this.held.stretches!, knots: this.held.knots!, work: this.work, energies, points: this.points, cores: this.cores }, this.count ) );

	}

	lay( { time, light, seen, frame, sees: eye, eye: from }: Over ): void {

		const { lent: { kit }, points, cores, work } = this, { width, height } = seen, more = { srcFactor: 'one', dstFactor: 'one' };
		if ( this.count === 0 ) return;
		if ( this.picture?.width !== width || this.picture.height !== height ) {

			this.picture?.destroy();
			this.picture = kit.texture( 'arcs', 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );

		}
		const picture = this.picture, how = { primitive: { topology: 'triangle-strip' }, targets: [ { format: 'rgba16float', blend: { color: more, alpha: more } } ], depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } }, all = { eye, points, cores, work, ...light.mist }, code = [ common, volume, mist, drawn ];
		kit.submit( 'arcs', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'arcs', colorAttachments: [ { view: picture.createView(), loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: seen.depth.createView(), depthReadOnly: true } } );
			kit.render( 'silk behind arcs', code, { ...how, vertex: 'silk', fragment: 'silkLight' } ).set( pass, all );
			pass.draw( 2 * POINTS, this.count * BLOCK );
			kit.render( 'coats of arcs', code, { ...how, vertex: 'coat', fragment: 'coatLight' } ).set( pass, all );
			pass.draw( 4, this.count * BLOCK * COATED );
			// (from near by each piece may be torn into four parts, of six corners each)
			const near = this.nearest( time, from ) < height / NARROW;
			kit.render( 'cores of arcs', code, { ...how, vertex: near ? 'coreNear' : 'core', fragment: 'coreLight' } ).set( pass, all );
			pass.draw( near ? 24 : 4, this.count * BLOCK * PIECES );
			pass.end();

		} );
		kit.computing( 'overlay', ( pass ) => kit.compute( 'overlay', overlay ).run( pass, { over: picture, frame }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	/** How far off the nearest of its shapes is, metres. */
	private nearest( time: number, [ x, y, z ]: Vec ): number {

		return Math.min( ...this.all.filter( ( { one } ) => time >= one.from && time <= one.over ).flatMap( ( { one } ) => placesOn( one, time, SPOTS ) ).map( ( p ) => Math.hypot( p[ 0 ] - x, p[ 1 ] - y, p[ 2 ] - z ) ) );

	}

	/** What strikes lights what stands round it from the places on the shape that are nearest to it: those stay where they are, and only how bright each is goes up and down. */
	lamps( time: number, long: number ): Lamp[] {

		const { lent: { ground } } = this, strokes = this.at( time, long );
		return this.all.flatMap( ( { one }, i ) => {

			const { held: { what: { gives, hot, cool } }, size, much } = one, there = time < one.from || time > one.over ? 0 : Math.min( muchOf( one, time ) + 0.02, 1 );
			if ( there <= 0 || gives <= 0 ) return [];
			let steady = 0;
			const ways = this.over( one ), places = placesOn( one, time, SPOTS ).map( ( [ x, y, z ] ) => ( { at: [ x, Math.max( y, ground( x, z ) + 0.06 ), z ] as Vec, much: 0.35 * there / SPOTS } ) );
			for ( const s of strokes[ i ] ) {

				// (what goes all along the shape lights all of it, the more the longer it is, and what runs along that, where it is just now)
				const { way, long } = s.tree, along = s.surge >= 0, part = along ? s.surge / long : 0.4, strong = along ? ( part < 1 ? 0.6 * s.limbs : 0 ) : s.white * s.trunk * s.wide;
				if ( along ) steady += s.trunk * long;
				if ( strong < 0.01 ) continue;
				const { at } = knotAt( one, ways.cloud, s.air ? s.knot : way[ Math.floor( part * ( way.length - 1 ) ) ], s.copy, s.second ), off = places.map( ( p ) => 1 / ( Math.hypot( ...p.at.map( ( v, a ) => v - at[ a ] ) ) ** 2 + 0.02 ) ), all = off.reduce( ( a, b ) => a + b );
				off.forEach( ( o, k ) => { places[ k ].much += 0.9 * strong * o / all; } );

			}
			// (however many strike at once, the whole picture may not flash)
			const flashes = places.reduce( ( sum, p ) => sum + p.much, 0 ), held = 1 / ( 1 + flashes / 2.4 );
			// (what strikes gives a quarter as much again on the whole as what is never out)
			const whole = 1.25 * there * ( 0.35 + lastingOf( one, ways ) ), light = nightly( hot.map( ( h, c ) => 0.65 * h + 0.35 * cool[ c ] ) as unknown as Vec, 1 ).map( ( c ) => c * Math.PI * gives * much * size * size * whole ) as unknown as Vec;
			return [ { places: places.map( ( { at } ) => ( { at, share: 1 / SPOTS } ) ), light, now: places.map( ( p ) => ( p.much * held * SPOTS + steady ) / whole ), top: 1, eyes: 3, size: 512, follows: true } ];

		} );

	}

	destroy(): void { for ( const one of [ this.energies, this.work, this.points, this.cores, this.strokes, this.picture, ...Object.values( this.held ) ] ) one?.destroy(); }

}
