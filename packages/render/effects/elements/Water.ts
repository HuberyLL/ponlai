// Water that is led by an unseen hand. It is told as strands (water.wgsl): thick ones that are its body, ropes that wind about them, veils
// drawn out thin between two rims, threads that part into beads, and drops. They are one water: its skin is where the distance to all of
// them together is nothing (waterfield.wgsl), and each pixel looks for it along its ray (watertrace.wgsl), going in and coming out. So
// whatever comes close runs together, whatever parts is round, and what is seen through it is bent twice, as water bends it (waterover.wgsl).
// Where it lies on something, half of its ropes are a film all over that, which takes its shape from what the picture shows there.
import { BUFFER, type Bindings, type GpuBuffer, type GpuSampler, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import { SUNWARD, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import type { Shape } from '../Shape.ts';
import { overBy } from '../Course.ts';
import { Specks } from '../../light/Specks.ts';
import { placesOn } from '../Held.ts';
import type { Fits } from '../trials.ts';
import common from '../../light/common.wgsl?raw';
import still from '../../light/still.wgsl?raw';
import faces from '../../light/faces.wgsl?raw';
import shown from '../../light/shown.wgsl?raw';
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
import overCode from './waterover.wgsl?raw';
import castmap from '../castmap.wgsl?raw';
import castown from '../castown.wgsl?raw';
import castCode from './watercast.wgsl?raw';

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
	/** how far its body lies in from a line of the shape toward the one opposite, 1: in the middle between them; how far under the shape's lines all of it gathers, metres; and how flat it lies on it, 0: round, 1: as a film on what is there */
	core: number;
	deep: number;
	level: number;
	/** 0: it runs along the shape's lines; else, where those go every way as a ball's do, it is wrung: all of it goes round one slanting axis, and climbs so much up that for each metre round */
	winds: number;
	/** 1: its body is a sheet, as a wave's wall is: `bodies` strands of it lie side by side across the shape's lines, which must stand in a ring, from where those begin to where they end; and its ropes are the wet strips that it leaves behind on the ground */
	sheets: number;
	/** how steep the small waves on it are, over what they are on running water: a ball that hangs still has hardly any */
	ripples: number;
	/** how far its body is thicker here and thinner there, 0: not at all, 1: from a third to half as thick again */
	swells: number;
	/** how far it sways to and fro, or, where it is wrung, how far all of it is drawn out as it wobbles, and how wide the eddies are that sway it, metres; and how often a rope turns round itself on a metre */
	sways: number;
	eddy: number;
	twists: number;
	/** how much of its weight it has once it is let go, and how much of its speed it keeps */
	weighs: number;
	keeps: number;
	/** how much of it turns to foam where it is torn about */
	froths: number;
	/** how much air it carries along, as fine bubbles that make it milky in streaks */
	airs: number;
	/** how much colour it has where it is thick, over what a clear sea has near a beach, which is 1 */
	dyes: number;
	/** how much light it gives of itself, for the dark: by day nothing is seen of it */
	glows: number;
}

export const water = element<Poured>( 'water', {
	bodies: 2, parts: 3, ropes: 44, veils: 24, threads: 110, drops: 320, mists: 1200, thick: 0.075, wide: 0.034, broad: 0.08, fine: 0.006, span: 1.4, core: 0.5, deep: 0.02, level: 0, sways: 0.03, eddy: 0.4, twists: 0.7,
	winds: 0, sheets: 0, ripples: 1, swells: 1, weighs: 0.7, keeps: 0.6, froths: 0.5, airs: 0.03, dyes: 1, glows: 0.002, runs: 0.7, lifts: 1.3, lives: 2.4,
} );

/** A wave that runs out over the ground all round: thin water runs ahead of it, then it stands up as a wall, and its crest leans over and curls down in front. Its lines run as the water does, from the ground before it up the wall and over the crest.
 * `high`: how high it stands, `far`: how far it comes, and `under`: how far below the event the ground lies, metres; `lasts`: how long it is told, seconds. */
export function surge( high = 0.5, far = 2.2, under = 1.2, lasts = 2.4 ): Shape {

	/** its side at its highest: how far before the foot of its wall, and how high, both over how high it stands */
	const SIDE = [ [ 1.0, 0 ], [ 0.62, 0.015 ], [ 0.27, 0.05 ], [ 0.02, 0.16 ], [ - 0.09, 0.4 ], [ - 0.07, 0.67 ], [ 0.05, 0.88 ], [ 0.22, 0.99 ], [ 0.4, 0.95 ], [ 0.52, 0.8 ], [ 0.54, 0.62 ] ] as const;
	const LINES = 88, POINTS = 33, STEPS = 64, each = 1 / 12, moments = Math.ceil( lasts / each ) + 1, at = new Float32Array( moments * LINES * POINTS * 3 ), off = new Float32Array( at.length );
	const soft = ( from: number, to: number, x: number ): number => { const k = Math.min( Math.max( ( x - from ) / ( to - from ), 0 ), 1 ); return k * k * ( 3 - 2 * k ); };
	for ( let m = 0; m < moments; m ++ ) for ( let n = 0; n < LINES; n ++ ) {

		const s = m * each, a = 2 * Math.PI * ( n + 0.5 ) / LINES, uneven = 0.5 * Math.sin( 2 * a + 1 ) + 0.4 * Math.sin( 3 * a + 2.1 ) + 0.35 * Math.sin( 5 * a + 0.7 );
		// (it comes up as it sets out, leans over farther and farther, and lies down at the end)
		const foot = 0.3 + ( far - 0.3 ) * ( 1 - Math.exp( - 2 * s ) ) * ( 1 + 0.05 * uneven ), stands = high * ( 1 + 0.25 * uneven ) * soft( 0, 0.22, s ) * ( 1 - soft( 0.75, 1.5, s - 0.15 * uneven ) ), leans = 0.35 + 0.9 * soft( 0.05, 0.75, s + 0.15 * uneven ), spreads = ( 0.4 + 0.8 * soft( 0, 1.2, s ) ) * ( 1 + 0.3 * uneven );
		const side = Array.from( { length: STEPS }, ( _, i ): [ number, number ] => {

			const x = i / ( STEPS - 1 ) * ( SIDE.length - 1 ), k = Math.min( Math.floor( x ), SIDE.length - 2 ), t = x - k, by = ( c: 0 | 1 ): number => {

				const [ p, q, r, u ] = [ - 1, 0, 1, 2 ].map( ( j ) => SIDE[ Math.min( Math.max( k + j, 0 ), SIDE.length - 1 ) ][ c ] );
				return q + 0.5 * t * ( r - p + t * ( 2 * p - 5 * q + 4 * r - u + t * ( 3 * ( q - r ) + u - p ) ) );

			}, out = by( 0 ), up = by( 1 );
			return [ foot + high * out * ( out < 0 ? 1 : x < 4 ? spreads : leans ), stands * up ];

		} );
		// (its points lie evenly along it)
		const run = side.map( () => 0 );
		for ( let i = 1; i < STEPS; i ++ ) run[ i ] = run[ i - 1 ] + Math.hypot( side[ i ][ 0 ] - side[ i - 1 ][ 0 ], side[ i ][ 1 ] - side[ i - 1 ][ 1 ] );
		for ( let k = 0, i = 1; k < POINTS; k ++ ) {

			const to = run[ STEPS - 1 ] * k / ( POINTS - 1 );
			while ( i < STEPS - 1 && run[ i ] < to ) i ++;
			const [ x0, y0 ] = side[ i - 1 ], [ x1, y1 ] = side[ i ], long = Math.max( run[ i ] - run[ i - 1 ], 1e-6 ), t = Math.min( Math.max( ( to - run[ i - 1 ] ) / long, 0 ), 1 ), out = x0 + ( x1 - x0 ) * t, rise = ( x1 - x0 ) / long, back = ( y0 - y1 ) / long, o = ( ( m * LINES + n ) * POINTS + k ) * 3;
			at.set( [ Math.cos( a ) * out, y0 + ( y1 - y0 ) * t - under, Math.sin( a ) * out ], o );
			off.set( [ Math.cos( a ) * back, rise, Math.sin( a ) * back ], o );

		}

	}
	return { at, off, long: POINTS, size: high, moments, each };

}

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const waterOn: Fits<typeof water> = {
	ball: [ { what: { bodies: 1, parts: 1, ropes: 5, veils: 0, threads: 10, drops: 30, mists: 100, thick: 0.165, wide: 0.024, fine: 0.004, span: 0.75, core: 0, deep: 0.016, level: 0.75, sways: 0.014, eddy: 0.3, twists: 0, winds: 0.35, ripples: 0.3, swells: 0.12, dyes: 0.35, weighs: 0.6, froths: 0, runs: 0.45, lifts: 0.3, lives: 3 } } ],
	person: [ { what: { bodies: 0, ropes: 320, veils: 0, threads: 90, drops: 160, mists: 300, wide: 0.015, fine: 0.004, span: 0.5, deep: 0, level: 1, sways: 0.012, eddy: 0.25, froths: 0, runs: - 0.5, lifts: 0.1, lives: 0.8 } } ],
	ring: [ { what: { ropes: 24, veils: 14, thick: 0.055, wide: 0.024, deep: 0.02, sways: 0.02 } } ],
	blade: [ { what: { bodies: 1, parts: 1, ropes: 36, veils: 4, threads: 40, drops: 100, mists: 300, thick: 0.03, wide: 0.009, broad: 0.025, fine: 0.003, span: 0.8, core: 0, deep: 0.003, level: 0.5, sways: 0.003, eddy: 0.25, swells: 0.2, lifts: 0.3 } } ],
	wave: [ { where: surge(), how: { points: [ [ 0, 1 ], [ 0.9, 1 ], [ 1.9, 0 ] ] }, what: { bodies: 26, parts: 4, ropes: 44, veils: 0, threads: 420, drops: 3200, mists: 9000, thick: 0.09, broad: 0.05, fine: 0.008, span: 0.5, core: 0, deep: 0, sheets: 1, ripples: 0.6, sways: 0.015, eddy: 0.5, swells: 0.6, weighs: 1, froths: 0.7, dyes: 0.85, runs: 1.6, lifts: 0.7, keeps: 0.7 } } ],
	phoenix: [
		{ what: { bodies: 0, ropes: 300, veils: 0, threads: 60, drops: 200, wide: 0.02, fine: 0.004, span: 0.5, deep: 0, level: 0.5, sways: 0.01, runs: 0.5 } },
		{ what: { bodies: 0, ropes: 70, veils: 0, threads: 10, drops: 40, wide: 0.036, fine: 0.004, span: 0.4, deep: 0.02, sways: 0.01, runs: 0.4 } },
		{ what: { bodies: 0, ropes: 110, veils: 10, threads: 50, drops: 160, wide: 0.016, broad: 0.04, fine: 0.004, span: 0.7, deep: 0, sways: 0.015 } },
	],
};

/** The most strands, drops and energies at a time, as waterknots.wgsl has them; the numbers of a knot and of an energy, and the pixels to a tile. */
const STRANDS = 768, KNOTS = 24, DROPS = 4096, MISTS = 12288, ENERGIES = 32, KNOT = 16, NUMBERS = 30, TILE = 8;
/** Links in all tiles' lists together, for each tile. */
const LINKS = 64;
/** So many places on each shape say round what a shade is looked for. */
const PLACES = 24;
const PIECES = STRANDS * ( KNOTS - 2 ) + DROPS;
const FINDS = [ common, shape, curled, power, speck, knotsCode, strandsCode ], BINS = [ common, knotsCode, bins ], TRACES = [ common, metCode, knotsCode, field, steep, trace ], CASTS = [ common, castmap, castown, knotsCode, castCode ], OVER = [ behind, seenpast, metCode, overCode ];
/** What a metre of it takes of the light, red, green and blue: three or four times as much as clear water does (Pope and Fry, Absorption Spectrum of Pure Water, 1997). */
const TAKES = [ 1.1, 0.24, 0.17 ];
/** The colour of the light that it gives. */
const GLOWS = [ 0.14, 0.62, 0.74 ];

export class Water implements Drawer {

	private all: readonly Own[] = [];
	private glows: readonly number[] = [ 0, 0, 0 ];
	private dyes = 0;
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
	private readonly softly: GpuSampler;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, numbers = ( label: string, many = 4 ) => kit.uniform( `${ label }, for water`, new Float32Array( many ) );
		this.now = numbers( 'now' );
		this.tint = numbers( 'tint', 8 );
		this.poured = kit.buffer( 'water poured', ENERGIES * NUMBERS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.knots = kit.buffer( 'knots of water', ( STRANDS * KNOTS + DROPS * 3 ) * KNOT * 4, BUFFER.STORAGE );
		this.mist = new Specks( kit, MISTS );
		this.softly = kit.sampler( 'softly', true );

	}

	hold( all: readonly Own[] ): void {

		const numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer );
		this.all = all.slice( 0, ENERGIES );
		// (they are drawn as one: it shines as the one does that shines the most)
		const glows = Math.max( 0, ...this.all.map( ( { one } ) => ( one.held.what as typeof water ).glows ) );
		this.glows = GLOWS.map( ( c ) => c * glows );
		this.dyes = Math.max( 0, ...this.all.map( ( { one } ) => ( one.held.what as typeof water ).dyes ) );
		// (where there is no room for so many, all have fewer of them)
		const asked = this.all.map( ( { one: { held: { what }, much } } ) => { const { bodies, parts, ropes, veils, threads, drops, mists } = what as typeof water, more = Math.min( Math.sqrt( much ), 2 ); return [ ropes, veils * more, threads * more, drops * more, mists * more, bodies * parts ]; } );
		const fits = Math.min( 1, STRANDS / asked.reduce( ( n, [ a, b, c,,, d ] ) => n + a + b + c + d, 0 ) ), fit = [ DROPS, MISTS ].map( ( room, k ) => Math.min( 1, room / asked.reduce( ( n, each ) => n + each[ 3 + k ], 0 ) ) );
		let first = 0, drop = 0, mist = 0;
		this.all.forEach( ( { form, one }, i ) => {

			const { bodies, parts, thick, core, wide, broad, fine, span, deep, level, sways, eddy, twists, weighs, keeps, froths, winds, ripples, sheets, swells, airs } = one.held.what as typeof water, { size } = one, [ ropes, veils, threads ] = asked[ i ].map( ( n ) => Math.floor( n * fits ) ), [ drops, mists ] = fit.map( ( f, k ) => Math.floor( asked[ i ][ 3 + k ] * f ) );
			whole.set( [ form, first, bodies, parts, ropes, veils, threads, drop, drops ], i * NUMBERS );
			numbers.set( [ level, thick * size, wide * size, broad * size, fine * Math.sqrt( size ), span * size, core, deep * size, sways * size, eddy * size, twists / size, weighs, froths, keeps, winds, ripples, sheets, swells, airs ], i * NUMBERS + 9 );
			whole.set( [ mist, mists ], i * NUMBERS + 28 );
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

	round(): { at: Vec; far: number }[] {

		if ( ! this.there ) return [];
		return this.all.flatMap( ( { one } ) => placesOn( one, this.time, PLACES ).map( ( at ) => ( { at, far: 0.25 * one.shape.size * one.size } ) ) );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		if ( ! this.there ) return;
		this.lent.kit.render( 'water as the sun sees it', CASTS, { vertex: 'sunward', fragment: 'through', targets: [], depth: SUNWARD, primitive: { topology: 'triangle-strip' } } ).set( pass, { ...sun, knots: this.knots } );
		pass.draw( 4, STRANDS * ( KNOTS - 2 ) );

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

		const { lent: { kit }, knots, now, tint } = this, { light, seen, frame, turn, sees: eye } = over, { width, height } = seen;
		if ( ! this.there ) return;
		this.sized( width, height );
		const heads = this.heads!, links = this.links!, met = this.met!, across = Math.ceil( width / TILE ), down = Math.ceil( height / TILE );
		kit.device.queue.writeBuffer( tint, 0, Float32Array.of( ...TAKES.map( ( c ) => c * this.dyes ), turn, ...this.glows, this.dyes ) );
		kit.submit( 'no water', ( encoder ) => encoder.clearBuffer( heads ) );
		kit.computing( 'water in tiles', ( pass ) => kit.compute( 'water in tiles', BINS ).run( pass, { eye, knots, heads, links }, Math.ceil( PIECES / 64 ) ) );
		kit.computing( 'where water is met', ( pass ) => kit.compute( 'where water is met', [ ...TRACES, still, seen.reader?.faces ?? faces, seen.reader?.shown ?? shown ] ).run( pass, { ...seen.told, eye, knots, heads, links, met, now, scene: seen.depth }, across, down ) );
		light.air( this.mist, seen, turn );
		for ( const layer of [ 1, 0 ] ) light.looking( 'water over the frame', [ ...OVER, `const LAYER = ${ layer }u;` ], 'main', seen, { eye, met, scene: seen.depth, frame, tint, behindIt: over.behind(), softly: this.softly }, across, down );
		this.mist.lay( seen, frame, light.mist );

	}

	destroy(): void { for ( const one of [ this.now, this.tint, this.poured, this.knots, this.heads, this.links, this.met, this.mist ] ) one?.destroy(); }

}
