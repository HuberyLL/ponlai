// Water that is led by an unseen hand. It is told as strands (water.wgsl): ropes that wind about one another, veils drawn
// out thin between two rims, threads that part into beads, and drops. They are one body: its skin is where the distance to all of them
// together is nothing (waterfield.wgsl), and each pixel looks for it along its ray (watertrace.wgsl), going in and coming out. So
// whatever comes close runs together, whatever parts is round, and what is seen through it is bent twice, as water bends it (waterover.wgsl).
import { BUFFER, type GpuBuffer, type GpuSampler } from '../../detail/Gpu.ts';
import { GREATER, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { overBy } from '../Course.ts';
import { Specks } from '../../light/Specks.ts';
import { Layer } from '../Layer.ts';
import type { Fits } from '../trials.ts';
import { WRITES } from '../Writes.ts';
import common from '../../light/common.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import shape from '../shape.wgsl?raw';
import curled from '../curled.wgsl?raw';
import power from '../power.wgsl?raw';
import behind from '../behind.wgsl?raw';
import seenpast from '../seenpast.wgsl?raw';
import knotsCode from './waterknots.wgsl?raw';
import strandsCode from './water.wgsl?raw';
import bins from './waterbins.wgsl?raw';
import field from './waterfield.wgsl?raw';
import steep from './watersteep.wgsl?raw';
import metCode from './watermet.wgsl?raw';
import trace from './watertrace.wgsl?raw';
import drawn from './waterdrawn.wgsl?raw';
import overCode from './waterover.wgsl?raw';

/** What an energy says of it beside what every energy says (Energy.ts): of those `lives` is how long a rope lasts, `runs` how fast it goes along the shape, and `lifts` how fast threads and drops leave it. */
export interface Poured {
	/** how many thick strands its body is of, each as long as the shape's lines are, and in how many parts each of those is told: the longer it is, the more */
	bodies: number;
	parts: number;
	/** how many of each of the others there are at a time */
	ropes: number;
	veils: number;
	threads: number;
	drops: number;
	mists: number;
	/** half how thick its body is, half how thick a rope is, half how broad a veil is, and half how thick a thread is, metres: the largest of them */
	thick: number;
	wide: number;
	broad: number;
	fine: number;
	/** how long a rope is, metres; the others are parts of that */
	span: number;
	/** how far its body lies in from a line of the shape toward the one opposite, 1: in the middle between them; how far under the shape's lines all of it gathers, metres; and how flat it lies on it, 0: round, 1: as a skin */
	core: number;
	deep: number;
	level: number;
	/** how far it sways to and fro, and how wide the eddies are that sway it, metres; and how often a rope turns round itself on a metre */
	sways: number;
	eddy: number;
	twists: number;
	/** how much of its weight it has once it is let go, and how much of its speed it keeps */
	weighs: number;
	keeps: number;
	/** how much of it turns to foam where it is torn about */
	froths: number;
}

export const water = element<Poured>( 'water', {
	bodies: 2, parts: 3, ropes: 60, veils: 36, threads: 140, drops: 400, mists: 1200, thick: 0.075, wide: 0.034, broad: 0.08, fine: 0.006, span: 1.4, core: 0.5, deep: 0.02, level: 0, sways: 0.03, eddy: 0.4, twists: 0.7, weighs: 0.7, keeps: 0.6, froths: 0,
	runs: 0.7, lifts: 1.3, lives: 2.4,
} );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const waterOn: Fits<typeof water> = {
	ball: [ { what: { bodies: 3, parts: 1, ropes: 14, veils: 6, threads: 24, drops: 60, mists: 200, thick: 0.05, wide: 0.026, broad: 0.03, fine: 0.004, span: 0.42, core: 0, deep: 0.03, sways: 0.016, eddy: 0.16, lifts: 0.4 } } ],
	person: [ { what: { bodies: 0, ropes: 420, veils: 0, threads: 90, drops: 160, mists: 400, wide: 0.018, broad: 0.04, fine: 0.004, span: 0.28, deep: - 0.002, level: 1, sways: 0.008, eddy: 0.25, runs: - 0.5, lifts: 0.1, lives: 0.8 } } ],
	ring: [ { what: { ropes: 34, thick: 0.045, wide: 0.022, deep: 0.02, sways: 0.02 } } ],
	blade: [ { what: { bodies: 1, parts: 1, ropes: 24, veils: 8, threads: 40, drops: 100, mists: 300, thick: 0.03, wide: 0.012, broad: 0.03, fine: 0.003, span: 0.5, core: 0, deep: 0.006, level: 0.5, sways: 0.006, eddy: 0.2, lifts: 0.3 } } ],
	wave: [ { what: { bodies: 0, ropes: 60, veils: 120, wide: 0.03, broad: 0.12, deep: 0, lifts: 1.4 } } ],
	phoenix: [ { what: { bodies: 0, ropes: 120, wide: 0.016, deep: 0, sways: 0.012, span: 0.6 } }, { what: { bodies: 0, ropes: 50, wide: 0.03, deep: 0.02, sways: 0.008, span: 0.4 } }, { what: { bodies: 0, ropes: 60, wide: 0.012, deep: 0, sways: 0.012, span: 0.7 } } ],
};

/** The most strands, drops and energies at a time, as waterknots.wgsl has them; the numbers of a knot and of an energy, and the pixels to a tile. */
const STRANDS = 768, KNOTS = 24, DROPS = 4096, MISTS = 12288, ENERGIES = 32, KNOT = 16, NUMBERS = 25, TILE = 8;
/** Links in all tiles' lists together, for each tile. */
const LINKS = 40;
const PIECES = STRANDS * ( KNOTS - 2 ) + DROPS;
const FINDS = [ common, shape, curled, power, speck, knotsCode, strandsCode ], BINS = [ common, knotsCode, bins ], TRACES = [ common, knotsCode, field, metCode, steep, trace ], DRAWN = [ common, volume, WRITES.code, metCode, drawn ], OVER = [ behind, seenpast, metCode, overCode ];
/** What a metre of it takes of the light, red, green and blue: a few times more than clear water does, as of a lake (Pope and Fry, Absorption Spectrum of Pure Water, 1997). */
const TAKES = [ 2.6, 0.55, 0.4 ];

export class Water implements Drawer {

	private all: readonly Own[] = [];
	private time = 0;
	private size = '';
	private readonly now: GpuBuffer;
	private readonly tint: GpuBuffer;
	private readonly poured: GpuBuffer;
	private readonly knots: GpuBuffer;
	private heads: GpuBuffer | null = null;
	private links: GpuBuffer | null = null;
	private met: GpuBuffer | null = null;
	private readonly mist: Specks;
	private readonly skin: Layer;
	private readonly softly: GpuSampler;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, numbers = ( label: string ) => kit.uniform( `${ label }, for water`, new Float32Array( 4 ) );
		this.now = numbers( 'now' );
		this.tint = numbers( 'tint' );
		this.poured = kit.buffer( 'water poured', ENERGIES * NUMBERS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.knots = kit.buffer( 'knots of water', ( STRANDS * KNOTS + DROPS * 3 ) * KNOT * 4, BUFFER.STORAGE );
		this.mist = new Specks( kit, MISTS );
		this.skin = new Layer( kit, 'water' );
		this.softly = kit.sampler( 'softly', true );

	}

	hold( all: readonly Own[] ): void {

		const numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer );
		this.all = all.slice( 0, ENERGIES );
		// (where there is no room for so many, all have fewer of them)
		const asked = this.all.map( ( { one: { held: { what }, much } } ) => { const { bodies, parts, ropes, veils, threads, drops, mists } = what as typeof water, more = Math.min( Math.sqrt( much ), 2 ); return [ ropes, veils * more, threads * more, drops * more, mists * more, bodies * parts ]; } );
		const fits = Math.min( 1, STRANDS / asked.reduce( ( n, [ a, b, c,,, d ] ) => n + a + b + c + d, 0 ) ), fit = [ DROPS, MISTS ].map( ( room, k ) => Math.min( 1, room / asked.reduce( ( n, each ) => n + each[ 3 + k ], 0 ) ) );
		let first = 0, drop = 0, mist = 0;
		this.all.forEach( ( { form, one }, i ) => {

			const { bodies, parts, thick, core, wide, broad, fine, span, deep, level, sways, eddy, twists, weighs, keeps, froths } = one.held.what as typeof water, { size } = one, [ ropes, veils, threads ] = asked[ i ].map( ( n ) => Math.floor( n * fits ) ), [ drops, mists ] = fit.map( ( f, k ) => Math.floor( asked[ i ][ 3 + k ] * f ) );
			whole.set( [ form, first, bodies, parts, ropes, veils, threads, drop, drops ], i * NUMBERS );
			numbers.set( [ level, thick * size, wide * size, broad * size, fine * Math.sqrt( size ), span * size, core, deep * size, sways * size, eddy * size, twists / size, weighs, froths, keeps ], i * NUMBERS + 9 );
			whole.set( [ mist, mists ], i * NUMBERS + 23 );
			first += bodies * parts + ropes + veils + threads;
			drop += drops;
			mist += mists;

		} );
		this.lent.kit.device.queue.writeBuffer( this.poured, 0, numbers );

	}

	/** Whether there is any of it just now, what falls after it was let go too: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.all.some( ( { one } ) => this.time >= one.begins && this.time <= one.begins + overBy( one.course ) + 1.2 ); }

	find( { time, long }: Moment ): void {

		const { lent: { kit, told }, now, poured, knots } = this, bindings = { ...told(), now, poured, knots, mist: this.mist.all };
		this.time = time;
		if ( ! this.there ) return;
		kit.device.queue.writeBuffer( now, 0, Float32Array.of( time, this.all.length, long, 0 ) );
		kit.computing( 'strands of water', ( pass ) => {

			kit.compute( 'strands of water', FINDS ).run( pass, bindings, STRANDS * KNOTS / 64 );
			kit.compute( 'drops of water', FINDS, 'dropping' ).run( pass, bindings, DROPS / 64 );
			kit.compute( 'mist of water', FINDS, 'misting' ).run( pass, bindings, MISTS / 64 );

		} );

	}

	/** Room for a picture's tiles and pixels. */
	private sized( width: number, height: number ): number {

		const { lent: { kit } } = this, tiles = Math.ceil( width / TILE ) * Math.ceil( height / TILE ), size = `${ width } ${ height }`;
		if ( this.size !== size ) {

			for ( const one of [ this.heads, this.links, this.met ] ) one?.destroy();
			this.heads = kit.buffer( 'tiles of water', ( tiles + 1 ) * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
			this.links = kit.buffer( 'what is in tiles of water', tiles * LINKS * 8, BUFFER.STORAGE );
			this.met = kit.buffer( 'where water is met', width * height * 2 * 20, BUFFER.STORAGE );
			this.size = size;

		}
		return tiles;

	}

	lay( over: Over ): void {

		const { lent: { kit }, knots, skin, now, tint } = this, { light, seen, frame, turn, sees: eye } = over, { width, height } = seen;
		if ( ! this.there ) return;
		this.sized( width, height );
		const heads = this.heads!, links = this.links!, met = this.met!, across = Math.ceil( width / TILE ), down = Math.ceil( height / TILE );
		kit.device.queue.writeBuffer( tint, 0, Float32Array.of( TAKES[ 0 ], TAKES[ 1 ], TAKES[ 2 ], turn ) );
		kit.submit( 'no water', ( encoder ) => encoder.clearBuffer( heads ) );
		kit.computing( 'water in tiles', ( pass ) => kit.compute( 'water in tiles', BINS ).run( pass, { eye, knots, heads, links }, Math.ceil( PIECES / 64 ) ) );
		kit.computing( 'where water is met', ( pass ) => kit.compute( 'where water is met', TRACES ).run( pass, { eye, knots, heads, links, met, now, scene: seen.depth }, across, down ) );
		skin.draw( over, ( pass ) => {

			kit.render( 'the skin of water', DRAWN, { targets: WRITES.targets.map( ( format ) => ( { format } ) ), depth: GREATER } ).set( pass, { eye, met } );
			pass.draw( 3 );

		}, { whole: true } );
		// (what lies behind first: the water before it shows it bent)
		light.air( this.mist, seen, turn );
		for ( const layer of [ 1, 0 ] ) light.looking( 'water over the frame', [ ...OVER, `const LAYER = ${ layer }u;` ], 'main', seen, { eye, met, scene: seen.depth, lit: skin.lit, frame, tint, behindIt: over.behind(), softly: this.softly }, across, down );
		this.mist.lay( seen, frame, light.mist );

	}

	destroy(): void { for ( const one of [ this.now, this.tint, this.poured, this.knots, this.heads, this.links, this.met, this.mist, this.skin ] ) one?.destroy(); }

}
