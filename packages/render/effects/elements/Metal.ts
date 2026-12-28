// Metal: a shoal of ground steel. Scales lie on the shape one over the other, open and shut as waves run over them, and
// send the light on from one to the next; blades fly beside them, all the same way; and filings as fine as hairs are drawn out
// between in strands, as they are round a magnet. It gives no light but at its edges: all else it mirrors.
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import type { Lamp } from '../../light/Lamps.ts';
import type { Light } from '../../light/Light.ts';
import { Specks } from '../../light/Specks.ts';
import { GREATER, SUNWARD, BEHIND_THINGS, shareOf, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { nightly } from '../energies.ts';
import { placesOn, type Holding } from '../Held.ts';
import type { Shape } from '../Shape.ts';
import type { Fits } from '../trials.ts';
import { sparks } from '../stuffs.ts';
import { WRITES, type Writes } from '../Writes.ts';
import { PIECE, laid, patches, type Laid } from './MetalLaid.ts';
import common from '../../light/common.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import levels from '../../light/levels.wgsl?raw';
import mist from '../../light/mist.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import overlay from '../../light/overlay.wgsl?raw';
import castmap from '../castmap.wgsl?raw';
import castown from '../castown.wgsl?raw';
import curled from '../curled.wgsl?raw';
import lumps from '../lumps.wgsl?raw';
import power from '../power.wgsl?raw';
import shape from '../shape.wgsl?raw';
import metalCode from './metal.wgsl?raw';
import foundCode from './metalfound.wgsl?raw';
import drawnCode from './metaldrawn.wgsl?raw';
import filingsCode from './metalfilings.wgsl?raw';
import needles from './metalneedles.wgsl?raw';

/** What an energy says of it beside what every energy says (Energy.ts). */
export interface Keen {
	/** from one scale to the next beside it, and from one row to the next, metres; and what part of them there are */
	scale: number;
	row: number;
	/** how pointed they are, 0 blunt as armour's to 1; and what part of the shape they cover, in patches, 1: all of it */
	sharp: number;
	fills: number;
	/** what part of the scales is blue and brown from the fire and the oil, the others are polished */
	dark: number;
	/** how many blades there are, how long the longest is, and how far off the shape they fly at the most, metres */
	blades: number;
	blade: number;
	away: number;
	/** how many filings, and how far off the shape they go, metres */
	filings: number;
	spreads: number;
	/** which way the points look: 1 the way the shape's lines go, - 1 back; and 1: each the way it moves, whichever way the lines go, as what bursts does */
	heads: 1 | - 1;
	darts: 0 | 1;
	/** 1: they lock into one another, all in one plane, and are one thing with one edge, as a sword is */
	locks: 0 | 1;
	/** over what part of its way it comes apart toward its end, 0: nowhere */
	frays: number;
	/** how far the scales stand open, 0 shut to 1, and how much farther where a wave goes by; how many waves are on their way at a time, and how many go by in a second */
	opens: number;
	swells: number;
	waves: number;
	pace: number;
	/** how fast all of it turns about its own axis, radians a second, where the shape's lines go every way across one another */
	turns: number;
	/** in how many seconds by night one band of light goes over the scales, from where the shape's lines begin to their end, the others dark meanwhile; 0: all that face the light are white */
	sweeps: number;
	/** by how much some patches have larger scales than others, 1: twice as large and half as large; and how far on they lie on the way that the shape's lines go, 1: all of it */
	varied: number;
	upTo: number;
	/** how brightly its edges shine, and the light that a blade draws behind it */
	edge: number;
	trail: number;
}

const GOLD = nightly( [ 1, 0.5, 0.12 ] ), WHITE = nightly( [ 0.8, 0.9, 1 ] );

export const metal = element<Keen>( 'metal', {
	scale: 0.06, row: 0.05, sharp: 1, fills: 0.6, dark: 0.5, blades: 110, blade: 0.6, away: 0.1, filings: 9000, spreads: 0.16, heads: 1, darts: 0, locks: 0, frays: 0, opens: 0.1, swells: 0.4, waves: 1.6, pace: 0.7, turns: 0, sweeps: 0, varied: 0.7, upTo: 1, edge: 0.008, trail: 0.002,
	reach: 1.1, arrives: 0.55, throws: 2.4, lives: 0.55,
	sparks: [ { of: sparks( nightly( [ 1, 0.6, 0.2 ], 0.4 ) ), leaves: 'stays', sizes: [ 1.2e-4, 5e-4 ], many: 26, law: - 1, along: 0.7, speed: [ 0.4, 2.2 ], opens: 0.5, lives: 0.5 } ],
} );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const metalOn: Fits<typeof metal> = {
	stream: [ { what: { fills: 0.45, away: 0.17, frays: 0.45, waves: 2.6, pace: 1.1 } } ],
	ball: [ { what: { scale: 0.034, row: 0.03, fills: 0.8, blades: 16, blade: 0.22, away: 0.05, opens: 0.3, filings: 1250, spreads: 0.07, turns: 2.6 } } ],
	person: [ { what: { scale: 0.042, row: 0.032, sharp: 0.35, fills: 1, dark: 0.1, blades: 0, filings: 2500, spreads: 0.05, heads: - 1, away: 0.03, opens: 0.04, swells: 0.3, sweeps: 1.8, varied: 0.2, upTo: 0.77 } } ],
	ring: [ { what: { scale: 0.045, row: 0.036, blades: 40, blade: 0.42, away: 0.1, runs: 1.2 } } ],
	blade: [ { what: { scale: 0.13, row: 0.17, fills: 1, dark: 0, locks: 1, blades: 0, filings: 1500, spreads: 0.05, opens: 0, swells: 0, varied: 0, edge: 0.02 } } ],
	wave: [ { what: { scale: 0.1, row: 0.12, fills: 1, blades: 35, blade: 0.9, away: 0.25, opens: 1, darts: 1 } } ],
	phoenix: [
		{ what: { scale: 0.05, row: 0.06, fills: 1, blades: 60, blade: 0.5, away: 0.05, opens: 0.1, swells: 0.4 } },
		{ what: { scale: 0.035, row: 0.03, fills: 1, blades: 0, filings: 2000, opens: 0.05, swells: 0.3 } },
		{ what: { scale: 0.045, row: 0.06, fills: 0.6, blades: 40, blade: 0.6, away: 0.08 } },
	],
};

/** The most pieces over one shape; and the most of all, metals and filings at a time; how many numbers a metal is told in, a piece, and one that is found; the corners of a piece (metaldrawn.wgsl); and what the light behind a blade is made of. */
const LAID = 20480, MOST = 81920, METALS = 128, FILINGS = 196608, NUMBERS = 36, TOLD = 8, FOUND = 24, CORNERS = 2 * 2 * 5 * 6, TRAIL = 6;
/** So many places on a shape tell how far all of it reaches. */
const PLACES = 24;
const FINDS = [ common, shape, power ];
/** All that draws them, however a surface is written down. */
const drawnWith = ( writes: Writes ) => [ common, volume, mist, writes.code, castmap, castown, drawnCode ];

/** What has been laid over a shape, by how close: it is always the same. */
const kept = new WeakMap<Float32Array, Map<string, Laid>>();
function laidOn( where: Shape, wide: number, long: number, varied = 0, upTo = 1 ): Laid {

	const own = kept.get( where.at ) ?? new Map<string, Laid>(), key = `${ wide } ${ long } ${ varied } ${ upTo }`, there = own.get( key ) ?? laid( where, { wide, long, most: LAID, varied, upTo } );
	kept.set( where.at, own.set( key, there ) );
	return there;

}

/** What an energy wears, as the shader has it (metal.wgsl `Piece`) but for which of all metals it is; how far on the last of its scales is on the way that all go, where they lock; and how long that way is. */
interface Worn { scales: Float32Array<ArrayBuffer>; blades: Float32Array<ArrayBuffer>; last: number; way: number }

/** As many of some pieces as there is room for: where that is not all, some are left out here and there. */
function some( pieces: Float32Array<ArrayBuffer>, room: number ): Float32Array<ArrayBuffer> {

	if ( room === 1 ) return pieces;
	const out = new Float32Array( Math.floor( pieces.length / TOLD * room ) * TOLD );
	for ( let n = 0; n < out.length; n += TOLD ) { const from = Math.floor( n / TOLD / room ) * TOLD; out.set( pieces.subarray( from, from + TOLD ), n ); }
	return out;

}

/** How long the first of its lines is, metres. */
function lengthOf( { at, long }: Shape ): number {

	let sum = 0;
	for ( let n = 3; n < 3 * long; n += 3 ) sum += Math.hypot( at[ n ] - at[ n - 3 ], at[ n + 1 ] - at[ n - 2 ], at[ n + 2 ] - at[ n - 1 ] );
	return sum;

}

/** Two numbers from - 1 to 1 in one. */
const packed = ( a: number, b: number ): number => ( ( Math.round( a * 32767 ) & 0xffff ) | ( Math.round( b * 32767 ) << 16 ) ) >>> 0;

export class Metal implements Drawer {

	private all: readonly Own[] = [];
	private readonly wears = new WeakMap<Holding, Worn>();
	private count = 0;
	private time = 0;
	private light: Light | null = null;
	private readonly now: GpuBuffer;
	private readonly edges: GpuBuffer;
	private readonly keen: GpuBuffer;
	private pieces: GpuBuffer;
	private found: GpuBuffer;
	private readonly filings: Specks;
	private picture: GpuTexture | null = null;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent;
		this.now = kit.uniform( 'now, for metal', new Float32Array( 12 ) );
		this.edges = kit.uniform( 'the light on an edge', Float32Array.from( [ ...WHITE, 0, ...GOLD, 0 ] ) );
		this.keen = kit.buffer( 'metals', METALS * NUMBERS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.pieces = kit.buffer( 'pieces of metal', TOLD * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.found = kit.buffer( 'pieces of metal, found', FOUND * 4, BUFFER.STORAGE );
		this.filings = new Specks( kit );

	}

	/** What an energy wears never changes: it is worked out once. */
	private worn( one: Holding ): Worn {

		const there = this.wears.get( one );
		if ( there ) return there;
		const { held: { what }, shape: where, size, much } = one, w = what as typeof metal, copies = where.ways?.length ?? 1, scales = laidOn( where, w.scale, w.row, w.varied, w.upTo ), blades = w.blades > 0 ? laidOn( where, 0.22 * w.blade, 0.55 * w.blade, 0, w.upTo ) : null;
		// (what locks has a last piece, and that ends in a point)
		const last = w.locks ? scales.pieces.reduce( ( most, v, k ) => k % PIECE === 7 ? Math.max( most, v ) : most, 0 ) : 1;
		let lot = 0;
		const put = ( { pieces: own, count }: Laid, many: number, together: number, blade = 0 ): Float32Array<ArrayBuffer> => {

			// (of more than are asked for some are taken here and there, always the same ones; `together`: how much rather those that lie near one another)
			const picked = Array.from( { length: count }, ( _, n ) => ( { n, lot: ( n * 0.618034 ) % 1 + together * patches( own[ n * PIECE + 7 ], own[ n * PIECE ] / 64, 0, 0.23 ) } ) ).sort( ( a, b ) => a.lot - b.lot ).slice( 0, Math.round( many ) );
			const pieces = new Float32Array( copies * picked.length * TOLD ), bits = new Uint32Array( pieces.buffer );
			for ( let copy = 0, o = 0; copy < copies; copy ++ ) for ( const { n } of picked ) {

				const [ line, along, x, y, z, turn, large, on, fits ] = own.subarray( n * PIECE, ( n + 1 ) * PIECE );
				bits.set( [ line, 0, packed( x, y ), packed( z, turn ), 0, 0, ( copy << 8 | Math.round( 255 * ( w.locks ? own[ PIECE - 1 ] : fits ) ) << 24 ) >>> 0, ( lot | blade << 31 ) >>> 0 ], o );
				pieces[ o + 1 ] = along;
				pieces.set( [ large, on / last ], o + 4 );
				o += TOLD;
				lot ++;

			}
			return pieces;

		};
		const worn = { scales: put( scales, scales.count * Math.min( much * w.fills, 1 ), w.fills < 1 ? 1.5 : 0 ), blades: blades ? put( blades, Math.min( w.blades * much, blades.count ), 0.45, 1 ) : new Float32Array(), last, way: last * lengthOf( where ) * size };
		this.wears.set( one, worn );
		return worn;

	}

	hold( all: readonly Own[] ): void {

		const { kit } = this.lent, numbers = new Float32Array( METALS * NUMBERS ), whole = new Uint32Array( numbers.buffer );
		this.all = all.slice( 0, METALS );
		const each = this.all.map( ( { one } ) => this.worn( one ) ), grains = this.all.map( ( { one: { held: { what }, much } } ) => Math.round( ( what as typeof metal ).filings * much ) );
		const room = shareOf( each.map( ( { scales, blades } ) => ( scales.length + blades.length ) / TOLD ), MOST ), finer = shareOf( grains, FILINGS );
		const worn = each.map( ( { scales, blades } ) => ( { scales: some( scales, room ), blades: some( blades, room ) } ) ), pieces = new Float32Array( worn.reduce( ( sum, { scales, blades } ) => sum + scales.length + blades.length, 0 ) ), bits = new Uint32Array( pieces.buffer );
		let filings = 0;
		this.count = 0;
		this.all.forEach( ( { form, one: { held: { what }, shape: where, size } }, i ) => {

			const w = what as typeof metal, root = Math.sqrt( size ), { scales, blades } = worn[ i ], first = this.count, fine = Math.floor( grains[ i ] * finer );
			pieces.set( scales, first * TOLD );
			pieces.set( blades, first * TOLD + scales.length );
			this.count += ( scales.length + blades.length ) / TOLD;
			for ( let n = first; n < this.count; n ++ ) bits[ n * TOLD + 6 ] |= i;
			whole.set( [ form, first, scales.length / TOLD, blades.length / TOLD ], i * NUMBERS );
			numbers.set( [
				w.heads, w.scale * size, w.row * size, w.blade * size, w.away * size, w.opens, w.swells, w.waves, w.pace / root, w.turns / root, w.runs * root,
				( w.reach ?? 1 ) * size, ( w.arrives ?? 0.5 ) * root, ( w.throws ?? 3 ) * root, w.lives * root, w.edge,
			], i * NUMBERS + 4 );
			whole.set( [ filings, fine ], i * NUMBERS + 20 );
			numbers.set( [ w.spreads * size, where.size * size, w.trail, w.sharp, w.darts, w.locks, w.frays, each[ i ].way, w.dark, w.sweeps * root, w.upTo ], i * NUMBERS + 22 );
			// (behind them the light that its blades draw)
			filings += fine + blades.length / TOLD * TRAIL;

		} );
		this.pieces = kit.roomy( this.pieces, pieces.byteLength );
		this.found = kit.roomy( this.found, this.count * FOUND * 4 );
		this.filings.hold( filings );
		kit.device.queue.writeBuffer( this.keen, 0, numbers );
		kit.device.queue.writeBuffer( this.pieces, 0, pieces );

	}

	/** Whether there is anything of it just now: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.count > 0 && this.all.some( ( { one } ) => this.time >= one.from && this.time <= one.over ); }

	find( { time, light, eye }: Moment ): void {

		const { lent: { kit, told, uneven }, now, keen, pieces, found, filings, edges } = this, fine = Math.ceil( filings.count / 64 ), bindings = { ...told(), now, keen, pieces };
		this.time = time;
		this.light = light;
		if ( ! this.there ) return;
		kit.device.queue.writeBuffer( now, 0, Float32Array.of( time, this.all.length, 0, 0, ...light.toward, 0, ...eye, 0 ) );
		kit.computing( 'metal', ( pass ) => {

			const finds = [ ...FINDS, lumps, speck, metalCode, foundCode ];
			kit.compute( 'metal', finds ).run( pass, { ...bindings, ...uneven, found }, Math.ceil( this.count / 64 ) );
			kit.compute( 'filings', [ ...FINDS, curled, speck, metalCode, filingsCode ] ).run( pass, { ...bindings, filings: filings.all }, fine );
			kit.compute( 'light behind blades', finds, 'trails' ).run( pass, { ...bindings, ...uneven, filings: filings.all, edges }, fine );

		} );

	}

	stand( pass: RenderPass, eye: GpuBuffer ): void {

		const { lent: { kit, writes }, found, edges, light } = this;
		if ( ! this.there || ! light ) return;
		kit.render( 'metal', drawnWith( writes ), { targets: writes.targets.map( ( format ) => ( { format } ) ), depth: GREATER } ).set( pass, { eye, found, edges, ...light.mist } );
		pass.draw( CORNERS, this.count );

	}

	round(): { at: Vec; far: number }[] {

		if ( ! this.there ) return [];
		return this.all.flatMap( ( { one } ) => placesOn( one, this.time, PLACES ).map( ( at ) => ( { at, far: 0.35 * one.shape.size * one.size + 0.1 } ) ) );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		const { lent: { kit }, found } = this;
		if ( ! this.there ) return;
		kit.render( 'metal as the sun sees it', drawnWith( WRITES ), { vertex: 'sunward', fragment: null, depth: SUNWARD } ).set( pass, { ...sun, found } );
		pass.draw( CORNERS, this.count );

	}

	lay( { light, seen, frame, turn }: Over ): void {

		const { lent: { kit }, filings } = this, { width, height } = seen;
		if ( ! this.there ) return;
		if ( this.picture?.width !== width || this.picture.height !== height ) {

			this.picture?.destroy();
			this.picture = kit.texture( 'filings', 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );

		}
		const picture = this.picture, over = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
		light.air( filings, seen, turn );
		const step = kit.render( 'filings', [ common, volume, levels, mist, speck, needles ], { primitive: { topology: 'triangle-strip' }, targets: [ { format: 'rgba16float', blend: { color: over, alpha: over } } ], depth: BEHIND_THINGS } );
		kit.submit( 'filings', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'filings', colorAttachments: [ { view: picture.createView(), loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: seen.depth.createView(), depthReadOnly: true } } );
			step.set( pass, { eye: seen.eye, filings: filings.all, ...light.mist } );
			pass.draw( 4, filings.count );
			pass.end();

		} );
		kit.computing( 'overlay', ( pass ) => kit.compute( 'overlay', overlay ).run( pass, { over: picture, frame }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	/** Steel gives no light of its own. */
	lamps(): Lamp[] { return []; }

	destroy(): void {

		for ( const one of [ this.now, this.edges, this.keen, this.pieces, this.found, this.filings ] ) one.destroy();
		this.picture?.destroy();

	}

}
