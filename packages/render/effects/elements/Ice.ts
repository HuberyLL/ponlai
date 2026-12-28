// Ice: crystals that grow out of a shape (iceplaced.wgsl, icegrown.wgsl). Tall ones stand in herds, small ones and the
// plates of a crust cover what lies between, ferns of frost creep ahead of them (icefrosted.wgsl), and mist as heavy as fine
// rain sinks off them. The white ones are things of the scene; through the clear ones one sees what is behind, on the way
// that light takes inside them (iceinner.wgsl).
import { BUFFER, type Bindings, type GpuBuffer, type RenderPass } from '../../detail/Gpu.ts';
import { GREATER, SUNWARD, shareOf, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { Specks } from '../../light/Specks.ts';
import { element } from '../Energy.ts';
import type { Release } from '../Happening.ts';
import { placesOn } from '../Held.ts';
import { Layer } from '../Layer.ts';
import { blade, figure, going, swells } from '../Shape.ts';
import { STEAM } from '../stuffs.ts';
import type { Fits } from '../trials.ts';
import { WRITES } from '../Writes.ts';
import common from '../../light/common.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import floor from '../../light/floor.wgsl?raw';
import faces from '../../light/faces.wgsl?raw';
import shown from '../../light/shown.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import shape from '../shape.wgsl?raw';
import power from '../power.wgsl?raw';
import lumps from '../lumps.wgsl?raw';
import castmap from '../castmap.wgsl?raw';
import castown from '../castown.wgsl?raw';
import behind from '../behind.wgsl?raw';
import seenpast from '../seenpast.wgsl?raw';
import crystal from './ice.wgsl?raw';
import fern from './icefern.wgsl?raw';
import placed from './iceplaced.wgsl?raw';
import grown from './icegrown.wgsl?raw';
import frosts from './icefrosted.wgsl?raw';
import inner from './iceinner.wgsl?raw';
import drawn from './icedrawn.wgsl?raw';
import clear from './iceclear.wgsl?raw';
import fernsDrawn from './icefernsdrawn.wgsl?raw';
import overCode from './iceover.wgsl?raw';

/** What an energy says of its ice beside what every energy says (Energy.ts). */
export interface Rimed {
	/** how many tall crystals there are, how many of them stand together, how long the longest is, metres, half how wide it is over that, and how far those that stand together lean apart */
	spires: number;
	herd: number;
	tall: number;
	slim: number;
	splays: number;
	/** how many small ones, and how long the longest of those is */
	druse: number;
	short: number;
	/** how many flakes the crust has, half how wide the widest is, and how far it stands out from the shape */
	crust: number;
	plate: number;
	thick: number;
	/** how many ferns of frost there are, how long the longest is, and how long before the ice they creep over the shape, seconds */
	frost: number;
	frond: number;
	creeps: number;
	/** how many grains of ice hang in the air round it */
	dust: number;
	/** how much more ice there seems to be under the crust, metres: the more, the bluer and the darker it is; on something that is to be seen through it, none */
	deep: number;
	/** where it is thickest, in the shape's own room, and how far round there: x, y, z and that, metres, eight at the most; and after those, below 0: there is none, nor any frost. Only frost lies elsewhere. Without: it is as thick all over */
	thickest: readonly ( readonly [ x: number, y: number, z: number, far: number ] )[];
	/** how far frost goes out from those places, thinning out, metres */
	spreads: number;
	/** what part of the crystals is clear, how much frost settles on them, and what part of the shape stays bare: 0 to 1 each */
	clear: number;
	rime: number;
	bare: number;
	/** how far they lean the way the shape goes: 0 straight off it, 1 half way */
	leans: number;
	/** which way all of them are swept besides, in the shape's own room, and how far: as armour is, back from the way one goes */
	sweeps: readonly [ x: number, y: number, z: number ];
	/** how much longer the one that leads a herd is than the others are for it: 1 a little, 4 it stands alone with small ones round its foot */
	leads: number;
	/** how much smaller and fewer they are where the lines of the shape begin than where they end, 0 to 1; below 0: where they end */
	tapers: number;
	/** how thick the tall ones are, over how wide: below 1 they are blades that lie flat on the shape */
	flat: number;
	/** 1: they stand on the ground under the shape */
	roots: number;
	/** how white the seam is that runs up the middle of the tall ones: 1 as the shaft of a feather, 2 as the heart of a blade */
	seams: number;
	/** how much the colour of each thins out from its foot to its tip, 0 to 1 */
	pales: number;
	/** how far the ground sinks in between the herds, metres: valleys, where only the crust lies */
	dips: number;
	/** how fast all of it turns about the middle of its shape, radians a second, so that light goes from face to face */
	turns: number;
	/** how bright what is white in it shines by itself, and hardly more than that: for the dark */
	glows: number;
	/** how long the longest takes to grow, seconds; and how long each stands where it grew, on a shape that moves on: 0, and it goes along with it */
	grows: number;
	stays: number;
}

/** What comes off it: `breath` kilograms a second of mist, whose drops are so large that it sinks and creeps along the ground, and `dust` kilograms of what breaking ice is ground to. */
const cold = ( breath: number, dust: number ): Release[] => [
	{ of: STEAM, leaves: 'stays', sizes: [ 5e-5, 9e-5 ], mass: breath, speed: [ 0.02, 0.14 ], opens: 0.7, lives: 1.8 },
	{ of: STEAM, leaves: 'goes', sizes: [ 2e-5, 1.4e-4 ], mass: dust, speed: [ 0.1, 0.9 ], opens: 0.8, lives: 2.2 },
];

export const ice = element<Rimed>( 'ice', { spires: 480, herd: 16, tall: 0.34, slim: 0.09, splays: 0.8, druse: 3600, short: 0.08, crust: 2000, plate: 0.06, thick: 0.014, frost: 2000, frond: 0.06, creeps: 0.25, dust: 200, deep: 0.12, thickest: [], spreads: 0.07, clear: 0.75, rime: 0.4, bare: 0, leans: 0.35, sweeps: [ 0, 0, 0 ], leads: 1, tapers: 0, flat: 1, roots: 0, seams: 0, pales: 0, grows: 0.7, stays: 0, dips: 0, turns: 0, glows: 0.0016, lives: 0.8, sparks: cold( 2e-3, 3e-3 ) } );

/** Lines from a middle outward, all as long: what runs over the ground comes to all sides at once. */
const SPOKES = Array.from( { length: 48 }, ( _, i ) => [ [ 0, 0 ], [ 0.5 * Math.cos( i / 24 * Math.PI ), 0.5 * Math.sin( i / 24 * Math.PI ) ] ] );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const iceOn: Fits<typeof ice> = {
	ball: [ { what: { spires: 110, herd: 22, tall: 0.3, slim: 0.09, splays: 0.7, druse: 1500, short: 0.065, crust: 900, plate: 0.034, thick: 0.007, frost: 500, frond: 0.035, dust: 200, leans: 0, dips: 0.055, turns: 0.22, sparks: cold( 7e-4, 1e-3 ) } } ],
	stream: [ { what: { stays: 2.2, grows: 0.3, spires: 2400, tall: 0.6, druse: 7200, short: 0.14, crust: 1200, plate: 0.045, deep: 0.08, pales: 0.7, clear: 0.92, dust: 1200, leans: 1.1, sparks: cold( 4e-3, 4e-3 ) } } ],
	person: [ { what: { spires: 168, herd: 14, tall: 0.3, slim: 0.11, splays: 0.6, druse: 162, short: 0.08, crust: 500, plate: 0.05, thick: 0.003, frost: 4200, frond: 0.095, spreads: 0.24, clear: 1, rime: 0.04, deep: 0.05, leans: 0.2, sweeps: [ 0.9, 0.5, 0 ], thickest: [ [ 0.1, 1.44, 0.2, 0.11 ], [ - 0.06, 1.44, - 0.18, 0.11 ], [ - 0.38, 1.4, 0, 0.12 ], [ 0.1, 0.96, 0.24, 0.12 ], [ 0.14, 0.35, 0.1, 0.13 ], [ 0.03, 0.35, - 0.12, 0.13 ], [ - 0.1, 1.6, 0.03, - 0.16 ] ], sparks: cold( 7e-4, 3e-3 ) } } ],
	ring: [ { what: { spires: 660, herd: 6, tall: 0.46, slim: 0.07, splays: 0.45, druse: 700, short: 0.07, crust: 500, plate: 0.03, thick: 0.006, leans: 1.7, tapers: 0.7, turns: - 0.5, frost: 600, deep: 0.08, pales: 0.7, clear: 0.9, sparks: cold( 1.2e-3, 2e-3 ) } } ],
	blade: [ { where: blade( 1.1, 0.17 ), what: { spires: 20, herd: 20, tall: 1.4, slim: 0.06, flat: 0.4, seams: 2, pales: 0.6, splays: 1, leads: 3.5, tapers: - 1, druse: 1100, short: 0.05, crust: 0, leans: 40, frost: 0, dust: 60, clear: 1, rime: 0.25, sparks: cold( 2e-4, 1e-3 ) } } ],
	wave: [ { where: going( figure( 3.2, SPOKES ), swells( () => 1, [ 0, - 0.9, 0 ] ) ), how: { points: [ [ 0, 0 ], [ 0.22, 1 ], [ 2.2, 1 ], [ 4, 0 ] ] }, what: { spires: 1680, herd: 7, tall: 1.3, slim: 0.065, splays: 0.3, druse: 3600, short: 0.12, crust: 3600, plate: 0.15, deep: 0.07, pales: 1, clear: 1, dust: 900, leans: 0.9, tapers: 0.85, roots: 1, grows: 0.18, creeps: 0.1, sparks: cold( 2e-2, 6e-3 ) } } ],
	phoenix: [
		{ what: { spires: 520, herd: 1, tall: 1.1, slim: 0.036, flat: 0.2, seams: 1, druse: 180, short: 0.08, crust: 0, leans: 12, frost: 0, clear: 1, rime: 0.3, grows: 0.5 } },
		{ what: { spires: 1300, herd: 1, tall: 0.17, slim: 0.17, flat: 0.35, seams: 0.4, druse: 0, crust: 2200, plate: 0.045, thick: 0.012, deep: 0.12, leans: 3, frost: 0, grows: 0.5, sparks: [] } },
		{ what: { spires: 400, herd: 1, tall: 0.8, slim: 0.036, flat: 0.2, seams: 1, druse: 90, short: 0.06, crust: 0, leans: 14, frost: 0, clear: 1, rime: 0.3, grows: 0.5, sparks: [] } },
	],
};

/** The most crystals and energies at a time; the numbers of a crystal and of an energy; the corners of one (ice.wgsl); and the same of ferns (icefern.wgsl). */
const MOST = 49152, ENERGIES = 128, CRYSTAL = 128, NUMBERS = 72, CORNERS = 54, FERNS = 24576, FERN = 16, FROND = 144, MOTES = 8192;
/** So many places on a shape tell how far all of it reaches. */
const PLACES = 12;
const GROWS = [ common, floor, shape, power, lumps, speck, crystal, fern, placed, grown, frosts ], OVER = [ faces, shown, behind, seenpast, lumps, crystal, inner, overCode ];
/** All that draws it, however a surface is written down. */
const drawnWith = ( writes: string, ...more: string[] ) => [ common, volume, writes, castmap, castown, lumps, crystal, inner, drawn, ...more ];

export class Ice implements Drawer {

	private all: readonly Own[] = [];
	private count = 0;
	private fronds = 0;
	private time = 0;
	private readonly now: GpuBuffer;
	private readonly asked: GpuBuffer;
	private readonly rimed: GpuBuffer;
	private ice: GpuBuffer;
	private ferns: GpuBuffer;
	private readonly motes: Specks;
	private readonly layer: Layer;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent;
		this.now = kit.uniform( 'now, for ice', new Float32Array( 4 ) );
		this.asked = kit.uniform( 'which frame, for ice', new Uint32Array( 4 ) );
		this.rimed = kit.buffer( 'what is iced over', ENERGIES * NUMBERS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.ice = kit.buffer( 'ice', CRYSTAL * 4, BUFFER.STORAGE );
		this.ferns = kit.buffer( 'frost', FERN * 4, BUFFER.STORAGE );
		this.motes = new Specks( kit );
		this.layer = new Layer( kit, 'clear ice' );

	}

	hold( all: readonly Own[] ): void {

		const numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer );
		this.all = all.slice( 0, ENERGIES );
		const fits = shareOf( this.all.map( ( { one: { held: { what }, much } } ) => { const { spires, druse, crust } = what as typeof ice; return ( spires + druse + crust ) * much; } ), MOST ), room = shareOf( this.all.map( ( { one: { held: { what }, much } } ) => ( what as typeof ice ).frost * much ), FERNS );
		let grains = 0;
		this.count = this.fronds = 0;
		this.all.forEach( ( { form, one: { held: { what }, size, much } }, i ) => {

			const { spires, herd, tall, slim, splays, druse, short, crust, plate, thick, clear, rime, bare, leans, grows, stays, frost, frond, creeps, dust, deep, turns, glows, dips, sweeps, leads, tapers, flat, roots, seams, pales, spreads, thickest } = what as typeof ice, own = Math.floor( frost * much * room ), hangs = Math.min( dust, MOTES - grains ), many = [ spires, druse, crust ].map( ( n ) => Math.floor( n * much * fits ) );
			whole.set( [ form, this.count, ...many, Math.max( Math.round( herd ), 1 ) ], i * NUMBERS );
			numbers.set( [ tall * size, slim, short * size, plate * size, thick * size, clear, leans, splays, grows * Math.sqrt( size ), stays * Math.sqrt( size ), bare, rime ], i * NUMBERS + 6 );
			whole.set( [ this.fronds, own ], i * NUMBERS + 18 );
			numbers.set( [ frond * size, creeps ], i * NUMBERS + 20 );
			whole.set( [ grains, hangs ], i * NUMBERS + 22 );
			numbers.set( [ deep * size, turns, glows, dips * size ], i * NUMBERS + 24 );
			numbers.set( [ ...sweeps, leads, tapers, flat, roots, seams, pales, spreads * size ], i * NUMBERS + 28 );
			numbers.set( thickest.slice( 0, 8 ).flat(), i * NUMBERS + 40 );
			this.fronds += own;
			grains += hangs;
			this.count += many.reduce( ( a, b ) => a + b, 0 );

		} );
		const { kit } = this.lent;
		this.ice = kit.roomy( this.ice, this.count * CRYSTAL * 4 );
		this.ferns = kit.roomy( this.ferns, this.fronds * FERN * 4 );
		this.motes.hold( grains );
		kit.device.queue.writeBuffer( this.rimed, 0, numbers );

	}

	/** Whether there is anything of it just now: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.all.some( ( { one } ) => this.time >= one.begins && this.time <= one.over ); }

	find( { time, long, light }: Moment ): void {

		const { lent: { kit, told, uneven }, now, rimed } = this;
		this.time = time;
		if ( ! this.there ) return;
		kit.device.queue.writeBuffer( now, 0, Float32Array.of( time, this.all.length, long, 0 ) );
		const all = { ...told(), ...uneven, ...light.ground, now, rimed, ice: this.ice, ferns: this.ferns, motes: this.motes.all };
		kit.computing( 'ice grows', ( pass ) => {

			kit.compute( 'ice grows', GROWS ).run( pass, all, Math.ceil( this.count / 64 ) );
			kit.compute( 'frost creeps', GROWS, 'frosted' ).run( pass, all, Math.ceil( this.fronds / 64 ) );
			kit.compute( 'dust of ice', GROWS, 'dusty' ).run( pass, all, Math.ceil( this.motes.count / 64 ) );

		} );

	}

	stand( pass: RenderPass, eye: GpuBuffer ): void {

		const { lent: { kit, writes, uneven } } = this;
		if ( ! this.there ) return;
		kit.render( 'white ice', drawnWith( writes.code ), { targets: writes.targets.map( ( format ) => ( { format } ) ), depth: GREATER } ).set( pass, { ...uneven, eye, ice: this.ice } );
		pass.draw( CORNERS, this.count );
		kit.render( 'frost', [ common, volume, writes.code, fern, fernsDrawn ], { targets: writes.targets.map( ( format ) => ( { format } ) ), depth: GREATER } ).set( pass, { eye, ferns: this.ferns } );
		pass.draw( FROND, this.fronds );

	}

	round(): { at: [ number, number, number ]; far: number }[] {

		if ( ! this.there ) return [];
		return this.all.flatMap( ( { one } ) => placesOn( one, this.time, PLACES ).map( ( [ x, y, z ] ) => ( { at: [ x, y, z ] as [ number, number, number ], far: 0.25 * one.shape.size * one.size + ( one.held.what as typeof ice ).tall * one.size } ) ) );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		const { lent: { kit } } = this;
		if ( ! this.there ) return;
		kit.render( 'ice as the sun sees it', drawnWith( WRITES.code ), { vertex: 'sunward', fragment: null, depth: SUNWARD } ).set( pass, { ...sun, ice: this.ice } );
		pass.draw( CORNERS, this.count );

	}

	lay( over: Over ): void {

		const { lent: { kit, uneven }, layer, asked, motes } = this, { light, seen, frame, turn, sees: eye } = over;
		if ( ! this.there ) return;
		layer.draw( over, ( pass ) => {

			kit.render( 'clear ice', drawnWith( WRITES.code, clear ), { fragment: 'clear', targets: WRITES.targets.map( ( format ) => ( { format } ) ), depth: GREATER, constants: { GLASS: 1 } } ).set( pass, { ...uneven, eye, ice: this.ice } );
			pass.draw( CORNERS, this.count );

		}, { whole: true } );
		kit.device.queue.writeBuffer( asked, 0, Uint32Array.of( turn, 0, 0, 0 ) );
		light.looking( 'clear ice over the frame', OVER, 'main', seen, { ...layer.told, ...uneven, eye, asked, ice: this.ice, depth: layer.depth, scene: seen.depth, lit: layer.lit, frame, behindIt: over.behind(), softly: kit.sampler( 'softly', true ) }, Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) );
		light.air( motes, seen, turn );
		motes.lay( seen, frame, light.mist );

	}

	destroy(): void { for ( const one of [ this.now, this.asked, this.rimed, this.ice, this.ferns, this.motes, this.layer ] ) one.destroy(); }

}
