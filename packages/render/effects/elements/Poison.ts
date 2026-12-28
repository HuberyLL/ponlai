// Poison: ink that sinks. Thin sheets come off a shape, roll up at their heads, fold and hang down from it; they swallow the
// light behind them, and only where they are thin a sick yellow green shows. The shaders say how: where each sheet is
// (poisonflow.wgsl), how thick it is there and how it shades itself (poisonskin.wgsl), and how it is seen (poisondrawn.wgsl,
// poisonover.wgsl).
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import type { Seen } from '../../light/Light.ts';
import type { Lamp } from '../../light/Lamps.ts';
import { Specks } from '../../light/Specks.ts';
import { BEHIND_THINGS, SUNWARD, shareOf, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { going, outward, ring } from '../Shape.ts';
import { lampFor, placesOn } from '../Held.ts';
import type { Fits } from '../trials.ts';
import { nightly } from '../energies.ts';
import common from '../../light/common.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import writes from '../../light/writes.wgsl?raw';
import floor from '../../light/floor.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import shape from '../shape.wgsl?raw';
import power from '../power.wgsl?raw';
import curled from '../curled.wgsl?raw';
import lumps from '../lumps.wgsl?raw';
import castmap from '../castmap.wgsl?raw';
import brewed from './poison.wgsl?raw';
import flow from './poisonflow.wgsl?raw';
import skin from './poisonskin.wgsl?raw';
import drawn from './poisondrawn.wgsl?raw';
import overCode from './poisonover.wgsl?raw';

/** What an energy says of its ink beside what every energy says (Energy.ts: `broad` is how wide a finger of it is, half across, `lifts` how fast it is let go, `long` for how long): */
export interface Brewed {
	/** how many sheets there are when it is full */
	many: number;
	/** how much light one stops face on: an optical depth */
	thick: number;
	/** how fast it comes to sink, metres a second */
	sinks: number;
	/** how fast the heads of its fingers roll up: turns times 2 pi a second */
	rolls: number;
	/** what part of the sheets hang open, as cloth does */
	veils: number;
	/** what part of them creeps over the ground under it */
	pools: number;
	/** what part of it stays on a shape that goes by; the rest is left hanging where that was */
	rides: number;
	/** what part of it hardly goes anywhere and lies thick in the middle of the shape, so that nothing is seen through it */
	hearts: number;
	/** what part of the sheets are veils, a third as thick as the others */
	gauze: number;
	/** how far one still sees into it where most of it lies: 0, it is black there; 1, fold behind fold */
	clear: number;
	/** how many films roll over the front of a shape that runs out over the ground, a flood of ink; how high that stands, metres; how many round heads it has; and how far some of them run ahead of the others, over how far it has come */
	floods: number;
	high: number;
	heads: number;
	tongues: number;
	/** how strongly the caps come apart into smaller ones */
	parts: number;
	/** on how much of each line of a shape it is let go, from where the line begins (a body's lines run on into the air above it, as flames do, and ink does not), or, less than 0, from where it ends */
	among: number;
	/** how many strokes of a brush lie on the shape, each along one of its lines and going with it */
	strokes: number;
	/** on every so many-th line there is one (a feather may be told by three) */
	apart: number;
	/** on how much of its line it lies; 1: on all of it. Nearly all of a ring: they begin together, and leave it open */
	reach: number;
	/** how wide it is at most, half across, metres */
	pen: number;
	/** how much more ink the brush had where it began than where it left off, where it is dry; less than 0: the shape is fullest at the end of its lines, and strokes run back from there */
	loads: number;
	/** how sharp one side of it is, 0 to 1; the other then runs out the farther */
	keen: number;
	/** how far its tip stands off the shape at most, metres */
	stands: number;
	/** how many thick drops it wells up in at first; 0: it is there at once */
	wells: number;
	/** how thin it is where it comes apart, and how brightly its edges glow there (in `hot`), and all of it (in `cool`) */
	tears: number;
	glow: number;
	smoulders: number;
	/** what its edges make of the light that falls on them, as the ink of a marker does: by day that is what draws them */
	dyed: Vec;
	/** how much of it lies in fine streaks */
	fine: number;
	/** the light it turns back, and how much it takes of red, green and blue */
	body: Vec;
	takes: Vec;
	/** how wet it looks: how much of the light on its skin that mirrors */
	sheen: number;
	/** how many bubbles swell on it and burst, how many drops fall from it, and how large the largest bubble is, across, metres */
	bubbles: number;
	drops: number;
	blisters: number;
}

export const poison = element<Brewed>( 'poison', {
	many: 140, thick: 2.6, sinks: 0.09, rolls: 14, veils: 0.12, pools: 0, rides: 0.5, hearts: 0.25, gauze: 0.35, clear: 0, floods: 0, high: 0.5, heads: 7, tongues: 0.15, parts: 1, among: 1, strokes: 0, apart: 1, reach: 1, loads: 0, keen: 0, stands: 0, pen: 0.05, wells: 3, tears: 0.06, glow: 0.024, smoulders: 0.01, fine: 0.6, body: [ 0.22, 0.08, 0.26 ], takes: [ 1, 1.4, 0.85 ], dyed: [ 3.4, 6.4, 0.3 ],
	sheen: 0.9, bubbles: 8, drops: 5, blisters: 0.07,
	broad: 0.05, lifts: 0.12, runs: 0.1, long: 1, lives: 2.2, clings: 3, curls: 0.4, frays: 0.28,
	hot: nightly( [ 0.5, 0.95, 0.05 ] ), cool: nightly( [ 0.26, 0.025, 0.46 ] ), gives: 0.0003,
} );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const poisonOn: Fits<typeof poison> = {
	// (seen from nearest: a crowd of thin sheets from the first, no thick drop, and none of them dark by itself)
	ball: [ { what: { many: 260, broad: 0.045, thick: 2.2, gauze: 0.4, hearts: 0.12, clear: 0.35, wells: 0, curls: 0.45, frays: 0.35, glow: 0.024 } } ],
	// (its body is strokes that lie along it, full at the head and faint at the tail, and what comes off them hangs down)
	stream: [ { what: { strokes: 54, apart: 5, reach: 0.38, loads: - 1.2, stands: 0.16, pen: 0.05, thick: 1.6, glow: 0.045, smoulders: 0.014, many: 420, broad: 0.055, frays: 0.5, lifts: 0.1, sinks: 0.2, veils: 0.2, lives: 1.8, hearts: 0, rides: 0.15, bubbles: 10, drops: 14, wells: 0 } } ],
	person: [ { what: { many: 640, thick: 1.6, frays: 0.5, broad: 0.045, runs: 0.3, lifts: 0.05, sinks: 0.17, pools: 0.22, hearts: 0, among: 0.12, bubbles: 24, drops: 6, wells: 0 } } ],
	// (a circle drawn at one go: the brush comes down full and leaves off dry, and does not quite close it)
	ring: [ { what: { strokes: 11, apart: 7, reach: 0.93, loads: 1, stands: 0.12, pen: 0.075, thick: 1.7, glow: 0.05, smoulders: 0.017, many: 160, hearts: 0, drops: 8, wells: 0 } } ],
	// (and the same stroke straight: down at the hilt, off at the point, sharp on one side; and a lesser one across it, so that it is not a line from anywhere)
	blade: [ { what: { strokes: 2, apart: 3, loads: 1, keen: 1, pen: 0.06, thick: 1.9, glow: 0.08, smoulders: 0.02, many: 90, broad: 0.022, hearts: 0, wells: 0 } } ],
	// (a flood: it rolls over itself, falls down in front, and what it has run over stays covered until it has soaked away)
	wave: [ { where: going( ring( 0.34, 0.03 ), outward( 0.87 ) ), how: { points: [ [ 0, 1 ], [ 0.85, 1 ], [ 1.85, 0 ] ] }, what: { many: 0, floods: 380, high: 0.55, heads: 9, tongues: 0.2, broad: 0.4, thick: 5, fine: 0.06, veils: 0.15, sheen: 0.2, body: [ 0.16, 0.06, 0.27 ], glow: 0.042, smoulders: 0.004, bubbles: 0, drops: 0, wells: 0, hearts: 0, long: 0.4, lives: 0.4 } } ],
	// (each feather is one stroke, and only its tip lets anything go)
	phoenix: [
		{ what: { strokes: 55, apart: 3, pen: 0.072, thick: 2, glow: 0.05, smoulders: 0.018, many: 90, broad: 0.032, among: - 0.12, hearts: 0, veils: 0, bubbles: 0, drops: 12, wells: 0 } },
		{ what: { strokes: 38, apart: 1, pen: 0.055, thick: 3.5, glow: 0.04, smoulders: 0.014, many: 40, broad: 0.036, among: - 0.45, hearts: 0, veils: 0, bubbles: 4, drops: 3, wells: 0 } },
		{ what: { strokes: 9, apart: 5, pen: 0.085, thick: 2, glow: 0.05, smoulders: 0.018, many: 60, broad: 0.032, among: - 0.2, hearts: 0, veils: 0, bubbles: 0, drops: 9, wells: 0 } },
	],
};

/** How far the front of a flood runs while one of its films enters a head, metres, for one of the common size. */
const ENTERS = 0.45;
/** From which number on its films carry its light, and how many of those go over every head (poison.wgsl). */
const LIT = 4096, CRESTS = 8;

/** The most sheets and energies at a time; corners to a sheet, places on it at which light is asked for, numbers of an energy, and cells each way in which it shades itself (poison.wgsl). */
const SHEETS = 3072, ENERGIES = 128, ROUND = 32, ALONG = 48, ASKS = 4, NUMBERS = 44, CELLS = 48;
const CORNERS = ROUND * ALONG;
/** The corners of every square of a sheet, two triangles each; as it is drawn a sheet has one corner more round it (poison.wgsl `cornerOf`). */
const SQUARES = Uint16Array.from( Array.from( { length: ( ALONG - 1 ) * ROUND }, ( _, n ) => { const a = Math.floor( n / ROUND ) * ( ROUND + 1 ) + n % ROUND, b = a + ROUND + 1; return [ a, a + 1, b + 1, a, b + 1, b ]; } ).flat() );
/** So many places on a shape tell how far all of it reaches. */
const PLACES = 24;
const FLOWS = [ common, shape, power, curled, volume, floor, brewed, flow ], SKINS = [ common, volume, writes, shape, power, speck, brewed, skin ], DRAWN = [ common, lumps, castmap, brewed, drawn ], OVER = [ speck, brewed, overCode ];
const MORE = { srcFactor: 'one', dstFactor: 'one' }, ADDED = { color: MORE, alpha: MORE }, WIDEST = { color: { ...MORE, operation: 'max' }, alpha: { ...MORE, operation: 'max' } };

export class Poison implements Drawer {

	private all: readonly Own[] = [];
	private count = 0;
	private time = 0;
	private readonly now: GpuBuffer;
	private readonly toward: GpuBuffer;
	private readonly box: GpuBuffer;
	private readonly takes: GpuBuffer;
	private readonly airy: GpuBuffer;
	private readonly brews: GpuBuffer;
	private sheets: GpuBuffer;
	private laid: GpuBuffer;
	private corners: GpuBuffer;
	private skins: GpuBuffer;
	private readonly summed: GpuBuffer;
	private lights: GpuBuffer;
	private readonly shade: GpuTexture;
	private readonly squares: GpuBuffer;
	private readonly asked: Specks;
	private pictures: GpuTexture[] = [];

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, { STORAGE, COPY_DST, INDEX } = BUFFER;
		this.now = kit.uniform( 'now, for ink', new Float32Array( 4 ) );
		this.toward = kit.uniform( 'toward the sun, and the second, for ink', new Float32Array( 4 ) );
		this.box = kit.uniform( 'round ink', new Float32Array( 4 ) );
		this.takes = kit.uniform( 'what ink takes', new Float32Array( 4 ) );
		this.airy = kit.uniform( 'which frame, for ink', new Uint32Array( 4 ) );
		this.brews = kit.buffer( 'brews', ENERGIES * NUMBERS * 4, STORAGE | COPY_DST );
		this.sheets = kit.buffer( 'sheets of ink', 16, STORAGE | COPY_DST );
		this.laid = kit.buffer( 'corners of ink as they flow', 16, STORAGE );
		this.corners = kit.buffer( 'corners of ink', 16, STORAGE );
		this.skins = kit.buffer( 'skins of ink', 8, STORAGE );
		this.summed = kit.buffer( 'cells of ink', CELLS ** 3 * 4, STORAGE | COPY_DST );
		this.lights = kit.buffer( 'light on ink', 32, STORAGE );
		this.shade = kit.texture( 'ink in its own shade', 'rgba16float', [ CELLS, CELLS, CELLS ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.squares = kit.buffer( 'squares of ink', SQUARES.byteLength, INDEX | COPY_DST );
		kit.device.queue.writeBuffer( this.squares, 0, SQUARES );
		this.asked = new Specks( kit );

	}

	hold( all: readonly Own[] ): void {

		const numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer ), sheets: number[] = [], { kit, kit: { device: { queue } } } = this.lent;
		this.all = all.slice( 0, ENERGIES );
		// (the films of a flood are as many as the sheets of anything else; and when there is too much of it, each has its share of every sort)
		const wanted = this.all.map( ( { one } ) => { const { many, floods, bubbles, drops, wells, strokes, heads } = one.held.what as typeof poison; return [ Math.round( ( many + floods ) * Math.min( Math.sqrt( one.much ), 2 ) ), bubbles, drops, wells, strokes, floods > 0 ? CRESTS * heads : 0 ]; } ), fits = shareOf( wanted.flat(), SHEETS );
		this.all.forEach( ( { form, one }, i ) => {

			const { many, hot, cool, thick, sinks, rolls, veils, pools, rides, hearts, gauze, clear, floods, high, heads, tongues, parts, among, apart, reach, loads, keen, stands, pen, wells, tears, glow, smoulders, fine, body, takes, dyed, sheen, blisters } = one.held.what as typeof poison, [ count, bubbles, drops, welling, strokes, crests ] = wanted[ i ].map( ( n ) => Math.floor( n * fits ) ), rolling = Math.round( count * floods / Math.max( many + floods, 1 ) );
			whole.set( [ form, count ], i * NUMBERS );
			numbers.set( [ thick, sinks * Math.sqrt( one.size ), rolls, veils, pools, fine, ...body, blisters * one.size, ...takes, sheen, ...hot.map( ( v ) => v * glow ), tears, ...cool.map( ( v ) => v * smoulders ), rides, among, hearts, parts, apart, pen * one.size, wells, reach, loads, keen, stands * one.size, gauze, clear, high * one.size, tongues, heads, ENTERS * one.size, ...dyed ], i * NUMBERS + 2 );
			[ count - rolling, bubbles, drops, welling, strokes, rolling ].forEach( ( n, what ) => { for ( let own = 0; own < n; own ++ ) sheets.push( i, own, what, 0 ); } );
			for ( let own = 0; own < crests; own ++ ) sheets.push( i, LIT + own, 5, 0 );

		} );
		this.count = sheets.length / 4;
		queue.writeBuffer( this.brews, 0, numbers );
		if ( this.count === 0 ) return;
		this.sheets = kit.roomy( this.sheets, this.count * 16 );
		this.laid = kit.roomy( this.laid, this.count * CORNERS * 16 );
		this.corners = kit.roomy( this.corners, this.count * CORNERS * 16 );
		this.skins = kit.roomy( this.skins, this.count * CORNERS * 8 );
		this.lights = kit.roomy( this.lights, this.count * ASKS * 32 );
		this.asked.hold( this.count * ASKS );
		queue.writeBuffer( this.sheets, 0, Uint32Array.from( sheets ) );
		queue.writeBuffer( this.takes, 0, Float32Array.of( ...( this.all[ 0 ].one.held.what as typeof poison ).takes, 0 ) );

	}

	/** Those of which there is anything just now: what is over, or has not begun, costs nothing. */
	private get there(): readonly Own[] { return this.all.filter( ( { one } ) => this.time >= one.from && this.time <= one.over ); }

	/** The cells round all of it: where its shapes are, where they have just been, and as far down as it sinks. */
	private around( there: readonly Own[] ): Float32Array {

		const low = [ Infinity, Infinity, Infinity ], high = [ - Infinity, - Infinity, - Infinity ];
		for ( const { one } of there ) {

			const { what } = one.held, { sinks, lifts = 0, lives, broad } = what as typeof poison & { lifts?: number }, root = Math.sqrt( one.size ), out = 2 * broad * one.size * ( 1 + 0.35 * lives ) + 0.3 * lifts * root, down = out + sinks * lives * one.size;
			for ( const ago of [ 0, 0.3, 0.8 ] ) for ( const p of placesOn( one, this.time - ago * root, PLACES ) ) p.forEach( ( v, a ) => {

				low[ a ] = Math.min( low[ a ], v - ( a === 1 ? down : out ) );
				high[ a ] = Math.max( high[ a ], v + out );

			} );

		}
		const cell = Math.max( ...high.map( ( v, a ) => v - low[ a ] ) ) / CELLS;
		return Float32Array.of( ...low.map( ( v, a ) => ( v + high[ a ] ) / 2 - cell * CELLS / 2 ), cell );

	}

	find( { time, light, drift }: Moment ): void {

		const { lent: { kit, told }, now, brews, sheets, laid, corners, skins, box, summed, toward, shade } = this, { queue } = kit.device;
		this.time = time;
		const { there } = this;
		if ( there.length === 0 || this.count === 0 ) return;
		queue.writeBuffer( now, 0, Float32Array.of( time, this.count, drift[ 0 ], drift[ 2 ] ) );
		queue.writeBuffer( toward, 0, Float32Array.of( ...light.toward, time ) );
		queue.writeBuffer( box, 0, this.around( there ) );
		const bindings = { ...told(), ...light.ground, now, brews, sheets, laid, corners, skins, box, summed, toward, shade, asked: this.asked.all }, groups = this.count * CORNERS / 256;
		kit.submit( 'no ink', ( encoder ) => encoder.clearBuffer( summed ) );
		kit.computing( 'ink flows', ( pass ) => kit.compute( 'ink flows', FLOWS ).run( pass, bindings, groups ) );
		kit.computing( 'skin of ink', ( pass ) => {

			kit.compute( 'skin of ink', SKINS ).run( pass, bindings, groups );
			kit.compute( 'where ink asks', SKINS, 'asks' ).run( pass, bindings, Math.ceil( this.asked.count / 64 ) );

		} );
		kit.computing( 'ink in its own shade', ( pass ) => kit.compute( 'ink in its own shade', SKINS, 'shades' ).run( pass, bindings, CELLS / 4, CELLS / 4, CELLS / 4 ) );

	}

	/** What little light it gives swells and sinks slowly, as breath does. */
	lamps( time: number ): Lamp[] {

		return this.all.flatMap( ( { one } ) => {

			const lamp = lampFor( one, time, ( x, z ) => this.lent.ground( x, z ) ), breath = 1 + 0.25 * Math.sin( 1.9 * time + one.of.seed ) + 0.15 * Math.sin( 3.1 * time + 2 * one.of.seed );
			return lamp ? [ { ...lamp, now: lamp.places.map( () => breath ) } ] : [];

		} );

	}

	round(): { at: Vec; far: number }[] {

		return this.there.flatMap( ( { one } ) => {

			const { broad, sinks, lives } = one.held.what as typeof poison, down = sinks * lives * one.size;
			return placesOn( one, this.time, PLACES ).map( ( [ x, y, z ] ) => ( { at: [ x, y - 0.4 * down, z ] as Vec, far: 2 * broad * one.size * ( 1 + 0.35 * lives ) + 0.6 * down } ) );

		} );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		const { lent: { kit }, corners, skins, toward } = this;
		if ( this.there.length === 0 || this.count === 0 ) return;
		kit.render( 'ink as the sun sees it', DRAWN, { vertex: 'sunward', fragment: 'shaded', depth: SUNWARD } ).set( pass, { ...sun, corners, skins, toward } );
		this.sheetsOf( pass );

	}

	private sheetsOf( pass: RenderPass ): void {

		pass.setIndexBuffer( this.squares, 'uint16' );
		pass.drawIndexed( SQUARES.length, this.count );

	}

	/** Four pictures as large as the frame: from where to where it lies, how much of it lies before what (two of them), and what it sends. */
	private sized( { width, height }: Seen ): GpuTexture[] {

		if ( this.pictures[ 0 ]?.width !== width || this.pictures[ 0 ].height !== height ) {

			for ( const one of this.pictures ) one.destroy();
			this.pictures = [ 'rg16float', 'rgba16float', 'rgba16float', 'rgba16float' ].map( ( format, i ) => this.lent.kit.texture( `ink, picture ${ i }`, format, [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED ) );

		}
		return this.pictures;

	}

	lay( { light, seen, frame, turn, sees: eye }: Over ): void {

		const { lent: { kit, uneven }, asked, lights, airy, brews, sheets, corners, skins, box, shade, takes, toward } = this;
		if ( this.there.length === 0 || this.count === 0 ) return;
		light.air( asked, seen, turn );
		kit.device.queue.writeBuffer( airy, 0, Uint32Array.of( turn, 0, 0, 0 ) );
		light.looking( 'light on ink', OVER, 'parted', seen, { eye, asked: asked.all, lights, airy }, Math.ceil( asked.count / 64 ), 1 );
		const [ ranges, nearer, farther, sent ] = this.sized( seen ), softly = kit.sampler( 'softly', true ), bindings = { ...uneven, eye, brews, sheets, corners, skins, lights, box, shade, softly, ranges, nearer, farther, toward };
		const draws = ( label: string, fragment: string, into: readonly GpuTexture[], blend: object, clear: number ) => kit.submit( label, ( encoder ) => {

			const pass = encoder.beginRenderPass( { label, colorAttachments: into.map( ( picture ) => ( { view: picture.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ clear, clear, clear, clear ] } ) ), depthStencilAttachment: { view: seen.depth.createView(), depthReadOnly: true } } );
			kit.render( label, DRAWN, { fragment, targets: into.map( ( { format } ) => ( { format, blend } ) ), depth: BEHIND_THINGS } ).set( pass, bindings );
			this.sheetsOf( pass );
			pass.end();

		} );
		draws( 'how far ink lies', 'ranged', [ ranges ], WIDEST, - 6e4 );
		draws( 'how deep ink lies', 'summed', [ nearer, farther ], ADDED, 0 );
		draws( 'ink', 'fs', [ sent ], ADDED, 0 );
		light.looking( 'ink over the frame', OVER, 'main', seen, { eye, ranges, farther, sent, frame, takes }, Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) );

	}

	destroy(): void { for ( const one of [ this.now, this.toward, this.box, this.takes, this.airy, this.brews, this.sheets, this.laid, this.corners, this.skins, this.summed, this.lights, this.shade, this.squares, this.asked, ...this.pictures ] ) one.destroy(); }

}
