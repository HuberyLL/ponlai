// Poison: ink that sinks. Thin sheets come off a shape, roll up at their heads, fold and hang down from it; they swallow the
// light behind them, and only where they are thin a sick yellow green shows. The shaders say how: where each sheet is
// (poisonflow.wgsl), how thick it is there and how it shades itself (poisonskin.wgsl), and how it is seen (poisondrawn.wgsl,
// poisonover.wgsl).
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import type { Seen } from '../../light/Light.ts';
import type { Lamp } from '../../light/Lamps.ts';
import { Specks } from '../../light/Specks.ts';
import { BEHIND_THINGS, SUNWARD, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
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
	/** how much the heads of its fingers roll up, over how fast they go */
	rolls: number;
	/** what part of the sheets hang open, as cloth does */
	veils: number;
	/** how brightly it glows where it is thin */
	glow: number;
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
	many: 120, thick: 1.2, sinks: 0.15, rolls: 2, veils: 0.2, glow: 0.004, fine: 0.6, body: [ 0.12, 0.05, 0.14 ], takes: [ 1, 1.4, 0.75 ],
	sheen: 0.5, bubbles: 14, drops: 6, blisters: 0.035,
	broad: 0.055, lifts: 0.11, runs: 0.05, long: 0.8, lives: 1.5, clings: 3, curls: 1, frays: 0.6,
	hot: nightly( [ 0.62, 0.85, 0.08 ] ), cool: nightly( [ 0.4, 0.6, 0.05 ] ), gives: 0.0004,
} );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const poisonOn: Fits<typeof poison> = {
	stream: [ { what: { many: 620, broad: 0.09, lifts: 0.2, sinks: 0.25, bubbles: 40, drops: 16 } } ],
	person: [ { what: { many: 600, broad: 0.06, runs: - 0.12, lifts: 0.05, bubbles: 30, drops: 12 } } ],
	ring: [ { what: { many: 420 } } ],
	blade: [ { what: { many: 260 } } ],
	wave: [ { what: { many: 700 } } ],
	phoenix: [ { what: { many: 500 } }, { what: { many: 180 } }, { what: { many: 320 } } ],
};

/** The most sheets and energies at a time; corners to a sheet, places on it at which light is asked for, numbers of an energy, and cells each way in which it shades itself (poison.wgsl). */
const SHEETS = 1024, ENERGIES = 32, ROUND = 24, ALONG = 32, ASKS = 4, NUMBERS = 16, CELLS = 48;
const CORNERS = ROUND * ALONG, EACH = ( ALONG - 1 ) * ROUND * 6;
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
	private readonly sheets: GpuBuffer;
	private readonly corners: GpuBuffer;
	private readonly skins: GpuBuffer;
	private readonly summed: GpuBuffer;
	private readonly lights: GpuBuffer;
	private readonly shade: GpuTexture;
	private readonly asked: Specks;
	private pictures: GpuTexture[] = [];

	constructor( private readonly lent: Lent ) {

		const { kit } = lent, { STORAGE, COPY_DST } = BUFFER;
		this.now = kit.uniform( 'now, for ink', new Float32Array( 4 ) );
		this.toward = kit.uniform( 'toward the sun, for ink', new Float32Array( 4 ) );
		this.box = kit.uniform( 'round ink', new Float32Array( 4 ) );
		this.takes = kit.uniform( 'what ink takes', new Float32Array( 4 ) );
		this.airy = kit.uniform( 'which frame, for ink', new Uint32Array( 4 ) );
		this.brews = kit.buffer( 'brews', ENERGIES * NUMBERS * 4, STORAGE | COPY_DST );
		this.sheets = kit.buffer( 'sheets of ink', SHEETS * 16, STORAGE | COPY_DST );
		this.corners = kit.buffer( 'corners of ink', SHEETS * CORNERS * 16, STORAGE );
		this.skins = kit.buffer( 'skins of ink', SHEETS * CORNERS * 8, STORAGE );
		this.summed = kit.buffer( 'cells of ink', CELLS ** 3 * 4, STORAGE | COPY_DST );
		this.lights = kit.buffer( 'light on ink', SHEETS * ASKS * 32, STORAGE );
		this.shade = kit.texture( 'ink in its own shade', 'rgba16float', [ CELLS, CELLS, CELLS ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.asked = new Specks( kit, SHEETS * ASKS );

	}

	hold( all: readonly Own[] ): void {

		const numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer ), sheets: number[] = [], { queue } = this.lent.kit.device;
		this.all = all.slice( 0, ENERGIES );
		const wanted = this.all.map( ( { one } ) => Math.round( ( one.held.what as typeof poison ).many * Math.min( Math.sqrt( one.much ), 2 ) ) ), small = this.all.reduce( ( n, { one } ) => { const { bubbles, drops } = one.held.what as typeof poison; return n + bubbles + drops; }, 0 ), fits = Math.min( ( SHEETS - small ) / Math.max( wanted.reduce( ( a, b ) => a + b, 0 ), 1 ), 1 );
		this.all.forEach( ( { form, one }, i ) => {

			const { thick, sinks, rolls, veils, glow, fine, body, takes, sheen, blisters, bubbles, drops } = one.held.what as typeof poison, count = Math.floor( wanted[ i ] * fits );
			whole.set( [ form, count ], i * NUMBERS );
			numbers.set( [ thick, sinks * Math.sqrt( one.size ), rolls, veils, glow, fine, ...body, blisters * one.size, ...takes, sheen ], i * NUMBERS + 2 );
			[ count, bubbles, drops ].forEach( ( n, what ) => { for ( let own = 0; own < n; own ++ ) sheets.push( i, own, what, 0 ); } );

		} );
		this.count = sheets.length / 4;
		queue.writeBuffer( this.brews, 0, numbers );
		if ( this.count === 0 ) return;
		queue.writeBuffer( this.sheets, 0, Uint32Array.from( sheets ) );
		queue.writeBuffer( this.takes, 0, Float32Array.of( ...( this.all[ 0 ].one.held.what as typeof poison ).takes, 0 ) );

	}

	/** Those of which there is anything just now: what is over, or has not begun, costs nothing. */
	private get there(): readonly Own[] { return this.all.filter( ( { one } ) => this.time >= one.from && this.time <= one.over ); }

	/** The cells round all of it: where its shapes are, where they have just been, and as far down as it sinks. */
	private around( there: readonly Own[] ): Float32Array {

		const low = [ Infinity, Infinity, Infinity ], high = [ - Infinity, - Infinity, - Infinity ];
		for ( const { one } of there ) {

			const { what } = one.held, { sinks, lifts = 0, lives, broad } = what as typeof poison & { lifts?: number }, root = Math.sqrt( one.size ), out = 2 * broad * one.size + 0.3 * lifts * root, down = out + sinks * lives * one.size;
			for ( const ago of [ 0, 0.3, 0.8 ] ) for ( const p of placesOn( one, this.time - ago * root, PLACES ) ) p.forEach( ( v, a ) => {

				low[ a ] = Math.min( low[ a ], v - ( a === 1 ? down : out ) );
				high[ a ] = Math.max( high[ a ], v + out );

			} );

		}
		const cell = Math.max( ...high.map( ( v, a ) => v - low[ a ] ) ) / CELLS;
		return Float32Array.of( ...low.map( ( v, a ) => ( v + high[ a ] ) / 2 - cell * CELLS / 2 ), cell );

	}

	find( { time, light, drift }: Moment ): void {

		const { lent: { kit, told }, now, brews, sheets, corners, skins, box, summed, toward, shade } = this, { queue } = kit.device;
		this.time = time;
		const { there } = this;
		if ( there.length === 0 || this.count === 0 ) return;
		queue.writeBuffer( now, 0, Float32Array.of( time, this.count, drift[ 0 ], drift[ 2 ] ) );
		queue.writeBuffer( toward, 0, Float32Array.of( ...light.toward, 0 ) );
		queue.writeBuffer( box, 0, this.around( there ) );
		const bindings = { ...told(), ...light.ground, now, brews, sheets, corners, skins, box, summed, toward, shade, asked: this.asked.all }, groups = this.count * CORNERS / 64;
		kit.submit( 'no ink', ( encoder ) => encoder.clearBuffer( summed ) );
		kit.computing( 'ink flows', ( pass ) => kit.compute( 'ink flows', FLOWS ).run( pass, bindings, groups ) );
		kit.computing( 'skin of ink', ( pass ) => {

			kit.compute( 'skin of ink', SKINS ).run( pass, bindings, groups );
			kit.compute( 'where ink asks', SKINS, 'asks' ).run( pass, bindings, SHEETS * ASKS / 64 );

		} );
		kit.computing( 'ink in its own shade', ( pass ) => kit.compute( 'ink in its own shade', SKINS, 'shades' ).run( pass, bindings, CELLS / 4, CELLS / 4, CELLS / 4 ) );

	}

	/** What little light it gives swells and sinks slowly, as breath does. */
	lamps( time: number ): Lamp[] {

		return this.all.flatMap( ( { one } ) => {

			const lamp = lampFor( one, time, ( x, z ) => this.lent.ground( x, z ) ), breath = 1 + 0.25 * Math.sin( 1.9 * time + one.of.seed ) + 0.15 * Math.sin( 3.1 * time + 2 * one.of.seed );
			return lamp ? [ { ...lamp, light: lamp.light.map( ( v ) => v * breath ) as unknown as Vec } ] : [];

		} );

	}

	round(): { at: Vec; far: number }[] {

		return this.there.flatMap( ( { one } ) => {

			const { broad, sinks, lives } = one.held.what as typeof poison, down = sinks * lives * one.size;
			return placesOn( one, this.time, PLACES ).map( ( [ x, y, z ] ) => ( { at: [ x, y - 0.4 * down, z ] as Vec, far: 2 * broad * one.size + 0.6 * down } ) );

		} );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		const { lent: { kit }, corners, skins, toward } = this;
		if ( this.there.length === 0 || this.count === 0 ) return;
		kit.render( 'ink as the sun sees it', DRAWN, { vertex: 'sunward', fragment: 'shaded', depth: SUNWARD } ).set( pass, { ...sun, corners, skins, toward } );
		pass.draw( EACH, this.count );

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
		light.looking( 'light on ink', OVER, 'parted', seen, { eye, asked: asked.all, lights, airy }, SHEETS * ASKS / 64, 1 );
		const [ ranges, nearer, farther, sent ] = this.sized( seen ), softly = kit.sampler( 'softly', true ), bindings = { ...uneven, eye, brews, sheets, corners, skins, lights, box, shade, softly, ranges, nearer, farther, toward };
		const draws = ( label: string, fragment: string, into: readonly GpuTexture[], blend: object, clear: number ) => kit.submit( label, ( encoder ) => {

			const pass = encoder.beginRenderPass( { label, colorAttachments: into.map( ( picture ) => ( { view: picture.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ clear, clear, clear, clear ] } ) ), depthStencilAttachment: { view: seen.depth.createView(), depthReadOnly: true } } );
			kit.render( label, DRAWN, { fragment, targets: into.map( ( { format } ) => ( { format, blend } ) ), depth: BEHIND_THINGS } ).set( pass, bindings );
			pass.draw( EACH, this.count );
			pass.end();

		} );
		draws( 'how far ink lies', 'ranged', [ ranges ], WIDEST, - 6e4 );
		draws( 'how deep ink lies', 'summed', [ nearer, farther ], ADDED, 0 );
		draws( 'ink', 'fs', [ sent ], ADDED, 0 );
		light.looking( 'ink over the frame', OVER, 'main', seen, { eye, ranges, farther, sent, frame, takes }, Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) );

	}

	destroy(): void { for ( const one of [ this.now, this.toward, this.box, this.takes, this.airy, this.brews, this.sheets, this.corners, this.skins, this.summed, this.lights, this.shade, this.asked, ...this.pictures ] ) one.destroy(); }

}
