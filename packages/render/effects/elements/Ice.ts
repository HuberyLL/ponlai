// Ice: crystals that grow out of a shape (icegrown.wgsl). Tall ones stand in herds, small ones and the flakes of a crust
// cover what lies between, and ferns of frost creep ahead of them. The white ones are things of the scene, and through the clear ones one sees what is behind, on
// the way that light takes inside them (iceinner.wgsl).
import { BUFFER, type Bindings, type GpuBuffer, type RenderPass } from '../../detail/Gpu.ts';
import { GREATER, SUNWARD, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { Specks } from '../../light/Specks.ts';
import { element } from '../Energy.ts';
import { placesOn } from '../Held.ts';
import { Layer } from '../Layer.ts';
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
import grown from './icegrown.wgsl?raw';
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
	/** what part of the crystals is clear, how much frost settles on them, and what part of the shape stays bare: 0 to 1 each */
	clear: number;
	rime: number;
	bare: number;
	/** how far they lean the way the shape goes: 0 straight off it, 1 half way */
	leans: number;
	/** how long the longest takes to grow, seconds; and how long each stands where it grew, on a shape that moves on: 0, and it goes along with it */
	grows: number;
	stays: number;
}

export const ice = element<Rimed>( 'ice', { spires: 210, herd: 6, tall: 0.34, slim: 0.1, splays: 0.5, druse: 2700, short: 0.07, crust: 2600, plate: 0.06, thick: 0.014, frost: 2000, frond: 0.06, creeps: 0.25, dust: 200, clear: 0.7, rime: 0.4, bare: 0, leans: 0.35, grows: 0.5, stays: 0, lives: 0.6 } );

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const iceOn: Fits<typeof ice> = {
	ball: [ { what: { spires: 24, tall: 0.27, slim: 0.085, druse: 450, short: 0.055, crust: 420, plate: 0.055, thick: 0.01, frost: 900, frond: 0.04, dust: 80, leans: 0 } } ],
	stream: [ { what: { stays: 2.2, spires: 420, tall: 0.42, druse: 3600, crust: 4200, plate: 0.08, leans: 1.5 } } ],
	person: [ { what: { spires: 120, tall: 0.16, druse: 2700, short: 0.03, crust: 4200, plate: 0.04, thick: 0.006, frond: 0.05, bare: 0.45 } } ],
	ring: [ { what: { spires: 420, tall: 0.24, druse: 4500, short: 0.055, crust: 2600, leans: 0.8 } } ],
	blade: [ { what: { spires: 210, tall: 0.16, slim: 0.08, druse: 2700, short: 0.03, crust: 1800, plate: 0.022, thick: 0.006, leans: 1.6, frond: 0.035 } } ],
	wave: [ { what: { spires: 560, tall: 0.5, druse: 4500, short: 0.09, crust: 2600, plate: 0.06, grows: 0.25, creeps: 0.1 } } ],
	phoenix: [
		{ what: { spires: 350, tall: 0.2, slim: 0.06, druse: 2700, short: 0.05, crust: 1400, plate: 0.022, thick: 0.006, leans: 2.4 } },
		{ what: { spires: 140, tall: 0.12, druse: 1350, short: 0.035, crust: 900, plate: 0.02, thick: 0.006, leans: 1.2 } },
		{ what: { spires: 210, tall: 0.18, slim: 0.06, druse: 1800, short: 0.04, crust: 900, plate: 0.02, thick: 0.006, leans: 2.4 } },
	],
};

/** The most crystals and energies at a time; the numbers of a crystal and of an energy; the corners of one (ice.wgsl); and the same of ferns (icefern.wgsl). */
const MOST = 12288, ENERGIES = 16, CRYSTAL = 120, NUMBERS = 24, CORNERS = 54, FERNS = 6144, FERN = 12, FROND = 108, MOTES = 2048;
/** So many places on a shape tell how far all of it reaches. */
const PLACES = 12;
const GROWS = [ common, floor, shape, power, lumps, speck, crystal, fern, grown ], OVER = [ faces, shown, behind, seenpast, lumps, crystal, inner, overCode ];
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
	private readonly ice: GpuBuffer;
	private readonly ferns: GpuBuffer;
	private readonly motes: Specks;
	private readonly layer: Layer;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent;
		this.now = kit.uniform( 'now, for ice', new Float32Array( 4 ) );
		this.asked = kit.uniform( 'which frame, for ice', new Uint32Array( 4 ) );
		this.rimed = kit.buffer( 'what is iced over', ENERGIES * NUMBERS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.ice = kit.buffer( 'ice', MOST * CRYSTAL * 4, BUFFER.STORAGE );
		this.ferns = kit.buffer( 'frost', FERNS * FERN * 4, BUFFER.STORAGE );
		this.motes = new Specks( kit, MOTES );
		this.layer = new Layer( kit, 'clear ice' );

	}

	hold( all: readonly Own[] ): void {

		const numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer );
		this.all = all.slice( 0, ENERGIES );
		// (where there is no room for so many, every shape has fewer)
		const wanted = this.all.reduce( ( n, { one: { held: { what }, much } } ) => { const { spires, druse, crust } = what as typeof ice; return n + ( spires + druse + crust ) * much; }, 0 ), fits = Math.min( MOST / Math.max( wanted, 1 ), 1 );
		const frosted = this.all.reduce( ( n, { one: { held: { what }, much } } ) => n + ( what as typeof ice ).frost * much, 0 ), room = Math.min( FERNS / Math.max( frosted, 1 ), 1 );
		let grains = 0;
		this.count = this.fronds = 0;
		this.all.forEach( ( { form, one: { held: { what }, size, much } }, i ) => {

			const { spires, herd, tall, slim, splays, druse, short, crust, plate, thick, clear, rime, bare, leans, grows, stays, frost, frond, creeps, dust } = what as typeof ice, own = Math.floor( frost * much * room ), hangs = Math.min( dust, MOTES - grains ), many = [ spires, druse, crust ].map( ( n ) => Math.floor( n * much * fits ) );
			whole.set( [ form, this.count, ...many, Math.max( Math.round( herd ), 1 ) ], i * NUMBERS );
			numbers.set( [ tall * size, slim, short * size, plate * size, thick * size, clear, leans, splays, grows * Math.sqrt( size ), stays * Math.sqrt( size ), bare, rime ], i * NUMBERS + 6 );
			whole.set( [ this.fronds, own ], i * NUMBERS + 18 );
			numbers.set( [ frond * size, creeps ], i * NUMBERS + 20 );
			whole.set( [ grains, hangs ], i * NUMBERS + 22 );
			this.fronds += own;
			grains += hangs;
			this.count += many.reduce( ( a, b ) => a + b, 0 );

		} );
		this.lent.kit.device.queue.writeBuffer( this.rimed, 0, numbers );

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

			kit.compute( 'ice grows', GROWS ).run( pass, all, MOST / 64 );
			kit.compute( 'frost creeps', GROWS, 'frosted' ).run( pass, all, FERNS / 64 );
			kit.compute( 'dust of ice', GROWS, 'dusty' ).run( pass, all, MOTES / 64 );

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
