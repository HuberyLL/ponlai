// Water that is led by an unseen hand. It is told as strands (water.wgsl): thick ones that are its body, ropes that wind about them, veils
// drawn out thin between two rims, threads that part into beads, and drops. They are one water: its skin is where the distance to all of
// them together is nothing (waterfield.wgsl), and each pixel looks for it along its ray (watertrace.wgsl), going in and coming out. So
// whatever comes close runs together, whatever parts is round, and what is seen through it is bent twice, as water bends it (waterover.wgsl).
// Where it lies on something, half of its ropes are a film all over that, which takes its shape from what the picture shows there.
// Round somebody it winds: a few streams go up from the ground, each along a way that is found from the points of the skin (WaterWays.ts, watercoils.wgsl).
import { BUFFER, type Bindings, type GpuBuffer, type GpuSampler, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import { SUNWARD, shareOf, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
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
import coils from './watercoils.wgsl?raw';
import { LONG, ROUND, SLEEVES, sleevesOf } from './WaterWays.ts';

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
	/** as how many streams a mass that is wrung (`winds`) is poured in when it comes; and once it is let go: into how many ropes and ribbons that tears, and into how many drops all of it falls apart, beside those that leave it all the while; and how far below its middle the ground lies where they splash and leave it wet, metres, 0: none that is near */
	pours: number;
	tears: number;
	spills: number;
	lands: number;
	/** 1: its body winds round somebody, up from the ground and out along an arm (WaterWays.ts): `bodies` streams, of which the third goes with the first, now beside it and now across from it, and the fourth with the second; between how many such pairs hangs a curtain of water where they are near one another; and how many ropes run down the skin under all that, or lie on it as a film. The shape is a body whose skin its lines run over */
	coils: number;
	sheets: number;
	soaks: number;
	/** how many lines of water lie still along what of the shape stands out farthest, white with air: 2 for both edges of a blade; and where among the shape's lines its body lies, 0 to 1 of the room that each of `bodies` has there: a wing has the bone that bears it at the end of its lines */
	edges: number;
	along: number;
	/** half how thick its body is, half how thick a rope is, half how broad a veil is, and half how thick a thread is, metres: the largest of them */
	thick: number;
	wide: number;
	broad: number;
	fine: number;
	/** how long a rope is, metres; the others are parts of that */
	span: number;
	/** how far its body lies in from a line of the shape toward the one opposite, 1: in the middle between them; how far under the shape's lines all of it gathers, or, where it is wrung, how high ridges of it stand, metres; and how flat it lies on it, 0: round, 1: as a film on what is there */
	core: number;
	deep: number;
	level: number;
	/** 0: it runs along the shape's lines; else, where those go every way as a ball's do, it is wrung: all of it goes round one slanting axis, and climbs so much up that for each metre round */
	winds: number;
	/** how far a mass that is wrung swings to two sides and to three, over how thick it is, and never both at once; and how many tongues it puts out, now and then */
	swings: number;
	tongues: number;
	/** 1: its body is a crown, as water stands up all round where something falls into it: `bodies` strands go up the shape's lines, which must stand in a ring; every third is a ridge that goes on past the rim as a finger and throws the drops. Its ropes are the wet strips that it leaves behind on the ground */
	crowns: number;
	/** how steep the small waves on it are, over what they are on running water: a ball that hangs still has hardly any */
	ripples: number;
	/** how far its body is thicker here and thinner there, 0: not at all, 1: from a third to half as thick again */
	swells: number;
	/** how far it sways to and fro, or, where it is wrung, how far its bulges stand out, and how wide the eddies are that sway it, metres; and how often a rope turns round itself on a metre */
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
	bodies: 2, parts: 3, ropes: 44, veils: 24, threads: 110, drops: 320, mists: 1200, pours: 0, tears: 0, spills: 700, lands: 0, coils: 0, sheets: 0, soaks: 0, edges: 0, along: 0.37, thick: 0.075, wide: 0.034, broad: 0.08, fine: 0.006, span: 1.4, core: 0.5, deep: 0.02, level: 0, sways: 0.03, eddy: 0.4, twists: 0.7,
	winds: 0, swings: 0, tongues: 0, crowns: 0, ripples: 1, swells: 1, weighs: 0.7, keeps: 0.6, froths: 0.5, airs: 0.03, dyes: 1, glows: 0.002, runs: 0.7, lifts: 1.3, lives: 2.4,
} );

/** A wave that runs out over the ground all round: a little water runs ahead of it, then it stands up as a wall that leans outward, and at last lies down that way. Its lines run as the water does, from the ground before it up the wall to its rim.
 * `high`: how high it stands, and `far`: how far it comes, metres; `lasts`: how long it is told, seconds; `ground`: how high the ground lies so far off the event each way, over that: below nothing. */
export function surge( { high = 0.5, far = 2.2, lasts = 2.4, ground = () => - 1.2 }: { high?: number; far?: number; lasts?: number; ground?: ( x: number, z: number ) => number } = {} ): Shape {

	/** its side at its highest: how far before the foot of its wall, and how high, both over how high it stands */
	const SIDE = [ [ 0.55, 0 ], [ 0.38, 0.012 ], [ 0.2, 0.035 ], [ 0.06, 0.1 ], [ 0, 0.22 ], [ 0.03, 0.42 ], [ 0.11, 0.64 ], [ 0.22, 0.85 ], [ 0.34, 1.02 ] ] as const;
	const LINES = 88, POINTS = 33, STEPS = 64, each = 1 / 12, moments = Math.ceil( lasts / each ) + 1, at = new Float32Array( moments * LINES * POINTS * 3 ), off = new Float32Array( at.length );
	const soft = ( from: number, to: number, x: number ): number => { const k = Math.min( Math.max( ( x - from ) / ( to - from ), 0 ), 1 ); return k * k * ( 3 - 2 * k ); };
	for ( let m = 0; m < moments; m ++ ) for ( let n = 0; n < LINES; n ++ ) {

		const s = m * each, a = 2 * Math.PI * ( n + 0.5 ) / LINES, uneven = 0.5 * Math.sin( 2 * a + 1 ) + 0.4 * Math.sin( 3 * a + 2.1 ) + 0.35 * Math.sin( 5 * a + 0.7 );
		// (it comes up as it sets out, leans over farther and farther, and lies down at the end)
		const foot = 0.3 + ( far - 0.3 ) * ( 1 - Math.exp( - 2 * s ) ) * ( 1 + 0.05 * uneven ), stands = high * ( 1 + 0.25 * uneven ) * soft( 0, 0.22, s ) * ( 1 - soft( 0.75, 1.5, s - 0.15 * uneven ) ), leans = 0.75 + 0.2 * soft( 0.1, 0.6, s ) + 1.3 * soft( 0.85, 1.5, s - 0.15 * uneven ), spreads = ( 0.4 + 0.8 * soft( 0, 1.2, s ) ) * ( 1 + 0.3 * uneven );
		const side = Array.from( { length: STEPS }, ( _, i ): [ number, number ] => {

			const x = i / ( STEPS - 1 ) * ( SIDE.length - 1 ), k = Math.min( Math.floor( x ), SIDE.length - 2 ), t = x - k, by = ( c: 0 | 1 ): number => {

				const [ p, q, r, u ] = [ - 1, 0, 1, 2 ].map( ( j ) => SIDE[ Math.min( Math.max( k + j, 0 ), SIDE.length - 1 ) ][ c ] );
				return q + 0.5 * t * ( r - p + t * ( 2 * p - 5 * q + 4 * r - u + t * ( 3 * ( q - r ) + u - p ) ) );

			}, out = by( 0 ), up = by( 1 );
			return [ foot + high * out * ( spreads + ( leans - spreads ) * soft( 3, 4.5, x ) ), stands * up ];

		} );
		// (its points lie evenly along it)
		const run = side.map( () => 0 );
		for ( let i = 1; i < STEPS; i ++ ) run[ i ] = run[ i - 1 ] + Math.hypot( side[ i ][ 0 ] - side[ i - 1 ][ 0 ], side[ i ][ 1 ] - side[ i - 1 ][ 1 ] );
		for ( let k = 0, i = 1; k < POINTS; k ++ ) {

			const to = run[ STEPS - 1 ] * k / ( POINTS - 1 );
			while ( i < STEPS - 1 && run[ i ] < to ) i ++;
			const [ x0, y0 ] = side[ i - 1 ], [ x1, y1 ] = side[ i ], long = Math.max( run[ i ] - run[ i - 1 ], 1e-6 ), t = Math.min( Math.max( ( to - run[ i - 1 ] ) / long, 0 ), 1 ), out = x0 + ( x1 - x0 ) * t, rise = ( x1 - x0 ) / long, back = ( y0 - y1 ) / long, o = ( ( m * LINES + n ) * POINTS + k ) * 3;
			const [ x, z ] = [ Math.cos( a ) * out, Math.sin( a ) * out ];
			at.set( [ x, y0 + ( y1 - y0 ) * t + ground( x, z ), z ], o );
			off.set( [ Math.cos( a ) * back, rise, Math.sin( a ) * back ], o );

		}

	}
	return { at, off, long: POINTS, size: high, moments, each };

}

/** The ground of the clearing where it is tried, over the event: all but even, higher toward the camera and to all sides, and with a mound. */
const clearing = ( x: number, z: number ): number => - 1.12 + 0.06 * Math.max( z - 0.4, 0 ) + 0.06 * Math.max( Math.hypot( x, z ) - 1.2, 0 ) + 0.26 * Math.exp( - ( ( x + 1.6 ) ** 2 + ( z - 1 ) ** 2 ) / 0.9 );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const waterOn: Fits<typeof water> = {
	ball: [ { what: { bodies: 1, parts: 1, ropes: 6, veils: 0, threads: 6, drops: 24, mists: 100, pours: 3, swings: 0.15, tongues: 2, tears: 18, spills: 600, lands: 1.47, thick: 0.15, wide: 0.065, fine: 0.004, span: 0.5, core: 0, deep: 0.011, level: 0, sways: 0.031, eddy: 0.3, twists: 0, winds: 0.35, ripples: 0.55, swells: 0.12, dyes: 0.75, weighs: 1, froths: 0, airs: 0, runs: 0.45, lifts: 0.3, lives: 3 } } ],
	person: [ { how: { points: [ [ 0, 0 ], [ 0.85, 1 ], [ 1.15, 0 ] ], holds: 0.85 }, what: { coils: 1, bodies: 3, parts: 8, sheets: 1, soaks: 320, ropes: 60, veils: 12, threads: 170, drops: 700, mists: 900, spills: 900, lands: 0.01, thick: 0.05, wide: 0.015, broad: 0.055, fine: 0.004, span: 1, core: 0, deep: 0.006, sways: 0.018, eddy: 0.6, twists: 0.7, weighs: 1, froths: 0.3, ripples: 0.4, runs: 1.7, lifts: 1, lives: 2 } } ],
	ring: [ { what: { ropes: 24, veils: 14, thick: 0.055, wide: 0.024, deep: 0.02, sways: 0.02 } } ],
	blade: [ { what: { bodies: 1, parts: 1, ropes: 16, veils: 4, threads: 40, drops: 100, mists: 300, spills: 200, edges: 2, thick: 0.05, wide: 0.009, broad: 0.025, fine: 0.003, span: 0.8, core: 0, deep: 0.009, level: 0.55, sways: 0.003, eddy: 0.25, swells: 0.2, ripples: 0.6, lifts: 0.3 } } ],
	wave: [ { where: surge( { ground: clearing } ), how: { points: [ [ 0, 1 ], [ 0.9, 1 ], [ 1.9, 0 ] ] }, what: { bodies: 216, parts: 1, ropes: 44, veils: 0, threads: 0, drops: 3200, mists: 9000, spills: 0, thick: 0.09, fine: 0.006, core: 0, deep: 0, crowns: 1, ripples: 0.6, sways: 0.015, eddy: 0.5, swells: 0.6, weighs: 1, froths: 0.8, dyes: 0.85, runs: 1.6, lifts: 0.7, keeps: 0.7 } } ],
	phoenix: [
		{ what: { bodies: 2, parts: 1, ropes: 400, veils: 0, threads: 90, drops: 500, along: 0.97, thick: 0.036, wide: 0.021, fine: 0.004, span: 0.5, core: 0, deep: 0, level: 0.5, sways: 0.01, ripples: 1.6, froths: 0.9, airs: 0.1, runs: 0.5 } },
		{ what: { bodies: 10, parts: 1, ropes: 70, veils: 0, threads: 10, drops: 40, thick: 0.03, wide: 0.036, fine: 0.004, span: 0.4, core: 0, deep: 0.02, sways: 0.01, froths: 0.9, airs: 0.1, runs: 0.4 } },
		{ what: { bodies: 0, ropes: 110, veils: 10, threads: 50, drops: 160, wide: 0.016, broad: 0.04, fine: 0.004, span: 0.7, deep: 0, sways: 0.015, ripples: 1.6 } },
	],
};

/** The most strands (but for what is their body, which none does without), drops, droplets and energies at a time; the numbers of a knot, of a piece and of an energy; and the pixels to a tile. */
const STRANDS = 3072, KNOTS = 24, DROPS = 16384, MISTS = 49152, ENERGIES = 128, KNOT = 16, PIECE = 28, NUMBERS = 47, TILE = 8;
/** The most sorts of water at a time, by how much colour they have, how much light they give and whether their edges are soft (waterover.wgsl `tint`). */
const SORTS = 32;
/** Links in all tiles' lists together, for each tile. */
const LINKS = 64;
/** So many places on each shape say round what a shade is looked for. */
const PLACES = 24;
const FINDS = [ common, shape, curled, power, speck, knotsCode, strandsCode, coils ], BINS = [ common, knotsCode, field, bins ], TRACES = [ common, knotsCode, metCode, field, steep, trace ], CASTS = [ common, castmap, castown, knotsCode, castCode ], OVER = [ curled, behind, seenpast, knotsCode, metCode, overCode ];
/** What a metre of it takes of the light, red, green and blue: three or four times as much as clear water does (Pope and Fry, Absorption Spectrum of Pure Water, 1997). */
const TAKES = [ 1.1, 0.24, 0.17 ];
/** The colour of the light that it gives. */
const GLOWS = [ 0.14, 0.62, 0.74 ];

/** How many an energy asks for: strands of its body, its other ropes, veils, threads, drops, and droplets of mist. */
function asks( { bodies, parts, ropes, veils, threads, drops, mists, pours, tears, spills, edges, sheets, soaks, tongues }: typeof water, much: number ): readonly number[] {

	const more = Math.min( Math.sqrt( much ), 2 );
	return [ bodies * parts, ropes + tears + pours + edges + tongues + sheets * parts + soaks, veils * more, threads * more, ( drops + spills ) * more, mists * more ];

}

export class Water implements Drawer {

	private all: readonly Own[] = [];
	/** of each sort of water there is the light that it gives, and how much colour it has */
	private readonly sorts = new Float32Array( SORTS * 4 );
	private strands = 0;
	private drops = 0;
	private time = 0;
	private size = '';
	private readonly now: GpuBuffer;
	private readonly tint: GpuBuffer;
	private readonly poured: GpuBuffer;
	private knots: GpuBuffer;
	private pieces: GpuBuffer;
	private heads: GpuBuffer | null = null;
	private links: GpuBuffer | null = null;
	private met: GpuBuffer | null = null;
	private sleeves: GpuBuffer;
	private readonly sleeved: Shape[] = [];
	private readonly mist: Specks;
	private readonly softly: GpuSampler;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, numbers = ( label: string, many = 4 ) => kit.uniform( `${ label }, for water`, new Float32Array( many ) );
		this.now = numbers( 'now', 8 );
		this.tint = numbers( 'tint', 8 + SORTS * 4 );
		this.poured = kit.buffer( 'water poured', ENERGIES * NUMBERS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.knots = kit.buffer( 'knots of water', KNOT * 4, BUFFER.STORAGE );
		this.pieces = kit.buffer( 'pieces of water', PIECE * 4, BUFFER.STORAGE );
		this.sleeves = kit.buffer( 'sleeves for water', 16, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.mist = new Specks( kit );
		this.softly = kit.sampler( 'softly', true );

	}

	hold( all: readonly Own[] ): void {

		const { lent: { kit } } = this, numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer ), sorts = new Map<string, number>();
		this.all = all.slice( 0, ENERGIES );
		const asked = this.all.map( ( { one: { held: { what }, much } } ) => asks( what as typeof water, much ) ), share = ( of: readonly number[], room: number ) => shareOf( asked.map( ( each ) => of.reduce( ( n, k ) => n + each[ k ], 0 ) ), room ), fits = share( [ 0, 1, 2, 3 ], STRANDS ), fit = [ 1, fits, fits, fits, share( [ 4 ], DROPS ), share( [ 5 ], MISTS ) ];
		let first = 0, drop = 0, mist = 0;
		this.all.forEach( ( { form, one }, i ) => {

			const { bodies, parts, thick, core, wide, broad, fine, span, deep, level, sways, eddy, twists, weighs, keeps, froths, winds, ripples, crowns, swells, airs, drops: steady, pours, tears, spills, lands, edges, along, glows, dyes, coils, sheets, soaks, swings, tongues } = one.held.what as typeof water, { size, of: { kind: { holds = [] } }, held } = one, [ body, ropes, veils, threads, drops, mists ] = asked[ i ].map( ( n, k ) => Math.floor( n * fit[ k ] ) );
			const before = holds.slice( 0, holds.indexOf( held ) ).filter( ( { what } ) => what.of === held.what.of ).map( ( { what, much = 1 } ) => asks( what as typeof water, one.much * much / ( held.much ?? 1 ) ) ), soft = coils > 0, sort = `${ glows } ${ dyes } ${ soft }`;
			if ( ! sorts.has( sort ) && sorts.size < SORTS ) { this.sorts.set( [ ...GLOWS.map( ( c ) => c * glows ), soft ? - dyes : dyes ], sorts.size * 4 ); sorts.set( sort, sorts.size ); }
			whole.set( [ form, first, bodies, parts, ropes, veils, threads, drop, drops ], i * NUMBERS );
			numbers.set( [ level, thick * size, wide * size, broad * size, fine * Math.sqrt( size ), span * size, core, deep * size, sways * size, eddy * size, twists / size, weighs, froths, keeps, winds, ripples, crowns, swells, airs ], i * NUMBERS + 9 );
			whole.set( [ mist, mists, Math.floor( tears * fits ), Math.floor( drops * spills / Math.max( steady + spills, 1 ) ), pours, edges ], i * NUMBERS + 28 );
			numbers.set( [ lands, along ], i * NUMBERS + 34 );
			whole.set( [ before.reduce( ( n, [ a, b, c, d ] ) => n + a + Math.floor( b ) + Math.floor( c ) + Math.floor( d ), 0 ), before.reduce( ( n, each ) => n + Math.floor( each[ 4 ] ), 0 ), sorts.get( sort ) ?? 0, coils, coils > 0 ? this.sleeveOf( one.shape ) : 0 ], i * NUMBERS + 36 );
			if ( coils > 0 ) numbers.set( sleevesOf( one.shape ).far, i * NUMBERS + 41 );
			whole.set( [ sheets ], i * NUMBERS + 43 );
			numbers[ i * NUMBERS + 44 ] = swings;
			whole.set( [ tongues, soaks ], i * NUMBERS + 45 );
			first += body + ropes + veils + threads;
			drop += drops;
			mist += mists;

		} );
		this.strands = first;
		this.drops = drop;
		this.knots = kit.roomy( this.knots, ( first * KNOTS + drop * 3 ) * KNOT * 4 );
		this.pieces = kit.roomy( this.pieces, ( first * ( KNOTS - 2 ) + drop ) * PIECE * 4 );
		this.mist.hold( mist );
		kit.device.queue.writeBuffer( this.poured, 0, numbers );

	}

	/** Where the sleeves of a shape begin. They are handed over once, and stay as long as something winds round it. */
	private sleeveOf( shape: Shape ): number {

		const { lent: { kit }, sleeved } = this, many = SLEEVES * ROUND * LONG + 1, write = ( at: Shape, slot: number ) => kit.device.queue.writeBuffer( this.sleeves, slot * many * 16, sleevesOf( at ).points );
		let slot = sleeved.findIndex( ( { at } ) => at === shape.at );
		if ( slot < 0 ) {

			const free = sleeved.findIndex( ( { at } ) => ! this.all.some( ( { one } ) => one.shape.at === at ) );
			slot = free < 0 ? sleeved.length : free;
			sleeved[ slot ] = shape;
			const had = this.sleeves;
			this.sleeves = kit.roomy( had, sleeved.length * many * 16 );
			if ( this.sleeves === had ) write( shape, slot ); else sleeved.forEach( write );

		}
		return slot * many;

	}

	/** Whether there is any of it just now, what falls after it was let go too: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.all.some( ( { one } ) => this.time >= one.begins && this.time <= one.begins + overBy( one.course ) + 1.2 ); }

	find( { time, long }: Moment ): void {

		const { lent: { kit, told }, now, poured, knots } = this, bindings = { ...told(), now, poured, knots, sleeves: this.sleeves, mist: this.mist.all };
		this.time = time;
		if ( ! this.there ) return;
		const says = Float32Array.of( time, long, 0, 0, 0 );
		new Uint32Array( says.buffer ).set( [ this.all.length, this.strands, this.drops ], 2 );
		kit.device.queue.writeBuffer( now, 0, says );
		// (each sort that there is in a run of its own: water.wgsl `COILS`)
		const winds = this.all.map( ( { one } ) => Number( ( one.held.what as typeof water ).coils > 0 ) );
		kit.computing( 'strands of water', ( pass ) => {

			for ( const COILS of new Set( winds ) ) {

				kit.compute( 'strands of water', FINDS, 'main', { COILS } ).run( pass, bindings, Math.ceil( this.strands * KNOTS / 64 ) );
				kit.compute( 'drops of water', FINDS, 'dropping', { COILS } ).run( pass, bindings, Math.ceil( this.drops / 64 ) );
				kit.compute( 'mist of water', FINDS, 'misting', { COILS } ).run( pass, bindings, Math.ceil( this.mist.count / 64 ) );

			}

		} );

	}

	round(): { at: Vec; far: number }[] {

		if ( ! this.there ) return [];
		return this.all.flatMap( ( { one } ) => placesOn( one, this.time, PLACES ).map( ( at ) => ( { at, far: ( ( one.held.what as typeof water ).coils > 0 ? 0.4 : 0.25 ) * one.shape.size * one.size } ) ) );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		if ( ! this.there ) return;
		this.lent.kit.render( 'water as the sun sees it', CASTS, { vertex: 'sunward', fragment: 'through', targets: [], depth: SUNWARD, primitive: { topology: 'triangle-strip' } } ).set( pass, { ...sun, knots: this.knots } );
		pass.draw( 4, this.strands * ( KNOTS - 2 ) );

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

		const { lent: { kit }, knots, pieces, now, tint } = this, { light, seen, frame, turn, sees: eye } = over, { width, height } = seen;
		if ( ! this.there ) return;
		this.sized( width, height );
		const heads = this.heads!, links = this.links!, met = this.met!, across = Math.ceil( width / TILE ), down = Math.ceil( height / TILE );
		kit.device.queue.writeBuffer( tint, 0, Float32Array.of( ...TAKES, turn, this.time, 0, 0, 0, ...this.sorts ) );
		kit.submit( 'no water', ( encoder ) => encoder.clearBuffer( heads ) );
		kit.computing( 'water in tiles', ( pass ) => kit.compute( 'water in tiles', BINS ).run( pass, { eye, knots, pieces, heads, links, now }, Math.ceil( ( this.strands * ( KNOTS - 2 ) + this.drops ) / 64 ) ) );
		kit.computing( 'where water is met', ( pass ) => kit.compute( 'where water is met', [ ...TRACES, still, seen.reader?.faces ?? faces, seen.reader?.shown ?? shown ] ).run( pass, { ...seen.told, eye, pieces, heads, links, met, now, scene: seen.depth }, across, down ) );
		light.air( this.mist, seen, turn );
		for ( const layer of [ 1, 0 ] ) light.looking( 'water over the frame', [ ...OVER, `const LAYER = ${ layer }u;` ], 'main', seen, { eye, met, scene: seen.depth, frame, tint, behindIt: over.behind(), softly: this.softly }, across, down );
		this.mist.lay( seen, frame, light.mist );

	}

	destroy(): void { for ( const one of [ this.now, this.tint, this.poured, this.knots, this.pieces, this.sleeves, this.heads, this.links, this.met, this.mist ] ) one?.destroy(); }

}
