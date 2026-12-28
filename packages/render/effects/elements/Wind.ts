// Wind: films of smoke as thin as silk that go along a shape side by side, roll up where the air shears, and are seen by the light
// that goes through them. Where each place of a film is follows from the second alone (windflow.wgsl); how thick the smoke is that the
// eye looks through there, from how the film lies (winddrawn.wgsl).
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type RenderPass } from '../../detail/Gpu.ts';
import type { Vec } from '../../light/Directions.ts';
import { Specks } from '../../light/Specks.ts';
import { BEHIND_THINGS, GREATER, SUNWARD, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { nightly } from '../energies.ts';
import { element } from '../Energy.ts';
import type { Release } from '../Happening.ts';
import type { Shape } from '../Shape.ts';
import { EARTH } from '../stuffs.ts';
import { muchOf, placesOn } from '../Held.ts';
import { WRITES, type Writes } from '../Writes.ts';
import type { Fits } from '../trials.ts';
import common from '../../light/common.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import mistCode from '../../light/mist.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import shape from '../shape.wgsl?raw';
import power from '../power.wgsl?raw';
import curled from '../curled.wgsl?raw';
import lumps from '../lumps.wgsl?raw';
import behind from '../behind.wgsl?raw';
import castmap from '../castmap.wgsl?raw';
import castown from '../castown.wgsl?raw';
import flow from './windflow.wgsl?raw';
import finds from './wind.wgsl?raw';
import drawn from './winddrawn.wgsl?raw';
import laid from './windover.wgsl?raw';
import borne from './windborne.wgsl?raw';
import leaf from './windleaf.wgsl?raw';

/** What an energy says of it beside what every energy says (Energy.ts): how many films there are at a time; how wide the whirls are that roll them up, metres, and how often one has turned when its film is gone; how much light its thickest lines stop, and how much what lies between them does, over that; how flat films lie on the shape, 0 to 1; what part of them go round the shape, not along its lines (where the lines go every way, as those of a ball do, all of them; round what stands, they wind up it), and how far those climb for each metre; how many main streams most of them keep to, 0: they are all over it, and how many go all along it side by side, broader in line and brighter, of which one stretch at a time shines; how many beside all those go along the arms of a winged shape, from the shoulder on; how many leaves it carries, how long the largest is, metres, how many grains of dust, and how large the largest is, metres; and what part of the films go along outside and roll up; what part are the air between the others, broad, even and faint; 0, or how far below the middle of a ball what goes round it does so, upright and as wide as that is, metres; whether what rolls up does so at the ends of an open shape, 1 or 0; how closely lines crowd to the edge of the shape that lies toward its own x; how far the tail of a film has come off the shape, over how long the film is (of one that goes round: over how far out that is, for each radian it is behind); how narrow its lines may turn, metres (where they would turn narrower they are not seen, and what whirls would roll up so runs off smoothly); how many seconds of a path the shape is, 0 if it is none (what of it was before the event is not there); and how brightly it shines by itself, over its colour (`hot`). */
export interface Blows { films: number; rolls: number; turns: number; thick: number; gauze: number; flat: number; orbits: number; climbs: number; streams: number; mains: number; bones: number; leaves: number; leaf: number; dust: number; grit: number; rolled: number; airs: number; lies: number; tips: number; edge: number; trails: number; least: number; path: number; glows: number }

export const wind = element<Blows>( 'wind', { films: 90, rolls: 0.12, turns: 1.9, thick: 4.5, gauze: 0.15, flat: 1, orbits: 0, climbs: 0.25, streams: 1, mains: 0, bones: 0, leaves: 20, leaf: 0.07, dust: 400, grit: 2e-3, rolled: 0.15, airs: 0.2, lies: 0, tips: 0, edge: 0, trails: 0.03, least: 0.05, path: 0, glows: 0.0015, hot: nightly( [ 0.8, 0.94, 1 ] ), runs: 3, long: 3.5, lives: 1.2, broad: 0.1, fine: 8e-4, lifts: 0.05, curls: 0.08, throws: 2 } );

/** What it takes up where it runs along the ground. */
const dust: Pick<Release, 'of' | 'sizes'> = { of: EARTH, sizes: [ 8e-6, 6e-5 ] };

/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const windOn: Fits<typeof wind> = {
	ball: [ { what: { films: 38, airs: 0.18, thick: 3.2, long: 0.8, broad: 0.026, runs: 3.6, fine: 5e-4, rolled: 0.25, curls: 0.03, trails: 0.14, leaf: 0.04, leaves: 14 } } ],
	stream: [ { what: { path: 2.3, films: 51, streams: 3, mains: 3, thick: 4, gauze: 0.06, broad: 0.065, runs: 4, long: 1.3, rolled: 0.3, rolls: 0.06, leaves: 36 } } ],
	ring: [ { what: { films: 44, streams: 3, thick: 4, gauze: 0.06, broad: 0.035, runs: 4, long: 0.9, rolled: 0.25, rolls: 0.045, leaves: 30 } } ],
	person: [ { what: { films: 50, orbits: 0.93, thick: 3, broad: 0.05, gauze: 0.1, leaves: 36 }, lets: [ { ...dust, mass: 0.0025, from: { wide: 0.6, high: 0.03 }, spreads: 0.9, speed: [ 0.1, 0.6 ], opens: 0.46, lives: 3 } ] } ],
	blade: [ { what: { films: 60, streams: 0, edge: 1.4, runs: 5, thick: 4.5, gauze: 0.06, broad: 0.1, fine: 4e-4, rolls: 0.05, rolled: 0.2, trails: 0.12, lifts: 0.02, leaves: 10 } } ],
	wave: [ { what: { films: 110, least: 0, lies: 0.75, runs: 5, thick: 6, broad: 0.16, long: 2, airs: 0.35, rolled: 0.3, trails: 0.14, leaves: 60, leaf: 0.06, dust: 1900, grit: 7e-3 }, lets: [ { ...dust, mass: 0.01, from: { wide: 1.6, high: 0.05, off: - 0.8 }, spreads: 3, speed: [ 0.1, 0.9 ], opens: 0.46, lives: 3 } ] } ],
	phoenix: [
		{ what: { films: 140, least: 0, bones: 8, streams: 0, tips: 1, rolled: 0.2, thick: 10, gauze: 0.25, broad: 0.045, fine: 6e-4, rolls: 0.05, leaves: 10 } },
		{ what: { films: 60, least: 0, streams: 0, tips: 0, rolled: 0.05, thick: 10, gauze: 0.25, broad: 0.035, fine: 6e-4, rolls: 0.04, leaves: 0 } },
		{ what: { films: 70, least: 0, streams: 0, tips: 1, rolled: 0.2, thick: 10, gauze: 0.25, broad: 0.05, fine: 6e-4, rolls: 0.06, leaves: 8 } },
	],
};

/** The most films, and those of them that are not of a wing's arms, energies, leaves and grains at a time; the numbers of an energy, of a film and of a leaf; lines of a film, places along each and places where light is asked for (windflow.wgsl); corners of a leaf (windleaf.wgsl), and places on a shape that tell how far they may be. */
const MOST = 896, ROOM = 768, ENERGIES = 128, LEAVES = 512, MOTES = 8192, NUMBERS = 29, FILM = 44, LEAF = 16, ROWS = 44, ALONG = 193, ASKED = 16, CORNERS = 8 * 4 * 6, PLACES = 12;
const FINDS = [ common, volume, shape, power, curled, lumps, speck, flow, finds ];
const BORNE = [ common, shape, power, curled, lumps, speck, flow, borne ];
const leafWith = ( writes: Writes ) => [ common, volume, writes.code, castmap, castown, leaf ];
const DRAWN = [ common, mistCode, shape, power, curled, lumps, speck, flow, drawn ];

/** Whether a shape's lines close on themselves and go every way: along those, wind would be a ball of wool. */
function astray( { at, long, round, moments = 1 }: Shape ): boolean {

	const lines = at.length / 3 / long / moments, sum = [ 0, 0, 0 ];
	if ( ! round ) return false;
	for ( let n = 0; n < lines; n ++ ) {

		const p = ( k: number, a: number ) => at[ ( n * long + k ) * 3 + a ], area = [ 0, 0, 0 ];
		for ( let k = 0; k < long - 1; k ++ ) for ( let a = 0; a < 3; a ++ ) area[ a ] += p( k, ( a + 1 ) % 3 ) * p( k + 1, ( a + 2 ) % 3 ) - p( k, ( a + 2 ) % 3 ) * p( k + 1, ( a + 1 ) % 3 );
		const large = Math.max( Math.hypot( ...area ), 1e-9 );
		for ( let a = 0; a < 3; a ++ ) sum[ a ] += area[ a ] / large / lines;

	}
	return Math.hypot( ...sum ) < 0.5;

}

/** Where a shape begins the way the event goes, and how long it is that way, metres. */
function standsOf( { at }: Shape ): [ number, number ] {

	let low = Infinity, high = - Infinity;
	for ( let k = 1; k < at.length; k += 3 ) { low = Math.min( low, at[ k ] ); high = Math.max( high, at[ k ] ); }
	return [ low, high - low ];

}

export class Wind implements Drawer {

	private all: readonly Own[] = [];
	private count = 0;
	private time = 0;
	private readonly now: GpuBuffer;
	private readonly blowings: GpuBuffer;
	private films: GpuBuffer;
	private places: GpuBuffer;
	private readonly asked: Specks;
	private leaves: GpuBuffer;
	private readonly motes: Specks;
	private leafy = 0;
	private pictures: GpuTexture[] = [];

	constructor( private readonly lent: Lent ) {

		const { kit } = lent;
		this.now = kit.uniform( 'now, for wind', new Float32Array( 4 ) );
		this.blowings = kit.buffer( 'winds', ENERGIES * NUMBERS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.films = kit.buffer( 'films', FILM * 4, BUFFER.STORAGE );
		this.places = kit.buffer( 'places of films', 16, BUFFER.STORAGE );
		this.asked = new Specks( kit );
		this.leaves = kit.buffer( 'leaves in the wind', LEAF * 4, BUFFER.STORAGE );
		this.motes = new Specks( kit );

	}

	hold( all: readonly Own[] ): void {

		const numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer ), sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
		this.all = all.slice( 0, ENERGIES );
		// (what stays comes before what is flung off; when there is too much of it, each has its share)
		const fitted = ( wanted: readonly number[], room: number ) => { const over = Math.min( room / Math.max( sum( wanted ), 1 ), 1 ); return wanted.map( ( n ) => Math.floor( n * over ) ); };
		const stay = fitted( this.all.map( ( { one } ) => ( one.held.what as typeof wind ).films * Math.min( Math.sqrt( one.much ), 2 ) ), ROOM ), flies = fitted( this.all.map( ( { one }, i ) => stay[ i ] * 0.8 * one.course.goes.whole ), ROOM - sum( stay ) );
		let dusty = 0;
		this.count = this.leafy = 0;
		this.all.forEach( ( { form, one }, i ) => {

			const { rolls, turns, thick, gauze, flat, orbits, climbs, streams, mains, bones, leaves, leaf: long, dust, grit, rolled, airs, lies, tips, edge, trails, least, path, glows } = one.held.what as typeof wind, leafs = Math.min( leaves, LEAVES - this.leafy ), motes = Math.min( dust, MOTES - dusty ), many = stay[ i ], flung = flies[ i ], bears = Math.min( bones, MOST - this.count - many - flung ), [ low, tall ] = orbits > 0 ? standsOf( one.shape ) : [ 0, 0 ];
			whole.set( [ form, this.count, many, flung ], i * NUMBERS );
			numbers.set( [ Math.min( rolls, 0.2 * one.shape.size ) * one.size, turns, thick, gauze, flat, astray( one.shape ) ? 1 : orbits, climbs, leafs, long, motes, grit, rolled, trails, glows, streams, mains, airs, lies * one.size, tips, edge, low * one.size, tall * one.size, least, bears, path ], i * NUMBERS + 4 );
			this.count += many + flung + bears;
			this.leafy += leafs;
			dusty += motes;

		} );
		const { kit } = this.lent;
		kit.device.queue.writeBuffer( this.blowings, 0, numbers );
		this.films = kit.roomy( this.films, this.count * FILM * 4 );
		this.places = kit.roomy( this.places, this.count * ROWS * ALONG * 16 );
		this.leaves = kit.roomy( this.leaves, this.leafy * LEAF * 4 );
		this.asked.hold( this.count * ASKED );
		this.motes.hold( dusty );

	}

	/** Whether there may be anything of it just now: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.count > 0 && this.all.some( ( { one } ) => this.time >= one.from && this.time <= one.over ); }

	find( { time, long }: Moment ): void {

		const { lent: { kit, told, uneven }, now, blowings, films, places, asked, count, leaves, motes } = this;
		this.time = time;
		if ( ! this.there ) return;
		const bindings = { ...told(), ...uneven, now, blowings, films, places, asked: asked.all, leaves, motes: motes.all };
		kit.device.queue.writeBuffer( now, 0, Float32Array.of( time, this.all.length, long, 0 ) );
		const groups = Math.ceil( count * ROWS * ALONG / 64 );
		kit.computing( 'wind', ( pass ) => {

			kit.compute( 'films of wind', FINDS, 'begins' ).run( pass, bindings, Math.ceil( count / 64 ) );
			kit.compute( 'where they are', FINDS, 'spreads' ).run( pass, bindings, groups );
			kit.compute( 'the light on them', FINDS, 'asks' ).run( pass, bindings, Math.ceil( asked.count / 64 ) );
			kit.compute( 'leaves in the wind', BORNE, 'leafs' ).run( pass, bindings, Math.ceil( this.leafy / 64 ) );
			kit.compute( 'dust in the wind', BORNE, 'dusts' ).run( pass, bindings, Math.ceil( motes.count / 64 ) );

		} );

	}

	stand( pass: RenderPass, eye: GpuBuffer ): void {

		const { lent: { kit, writes }, leaves, leafy } = this;
		if ( ! this.there || leafy === 0 ) return;
		kit.render( 'leaves in the wind', leafWith( writes ), { targets: writes.targets.map( ( format ) => ( { format } ) ), depth: GREATER } ).set( pass, { eye, leaves } );
		pass.draw( CORNERS, leafy );

	}

	/** (only leaves shade anything: the films take so little light that nobody would miss it) */
	round(): { at: Vec; far: number }[] {

		if ( ! this.there || this.leafy === 0 ) return [];
		return this.all.filter( ( { one } ) => muchOf( one, this.time ) > 0 ).flatMap( ( { one } ) => placesOn( one, this.time, PLACES ).map( ( at ) => ( { at, far: ( 0.3 * one.shape.size + 0.3 ) * one.size } ) ) );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		const { lent: { kit }, leaves, leafy } = this;
		if ( ! this.there || leafy === 0 ) return;
		kit.render( 'leaves in the wind as the sun sees them', leafWith( WRITES ), { vertex: 'sunward', fragment: null, depth: SUNWARD } ).set( pass, { ...sun, leaves } );
		pass.draw( CORNERS, leafy );

	}

	lay( over: Over ): void {

		const { lent: { kit, told }, films, places, asked, motes, count } = this, { light, seen, frame, turn, sees: eye } = over, { width, height } = seen;
		if ( ! this.there ) return;
		if ( this.pictures[ 0 ]?.width !== width || this.pictures[ 0 ].height !== height ) {

			for ( const picture of this.pictures ) picture.destroy();
			this.pictures = [ 'wind', 'wind, how far off' ].map( ( label ) => kit.texture( label, 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED ) );

		}
		light.air( asked, seen, turn );
		const [ sends, lies ] = this.pictures, more = { srcFactor: 'one', dstFactor: 'one' };
		kit.submit( 'wind', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'wind', colorAttachments: this.pictures.map( ( picture ) => ( { view: picture.createView(), loadOp: 'clear', storeOp: 'store' } ) ), depthStencilAttachment: { view: seen.depth.createView(), depthReadOnly: true } } );
			kit.render( 'wind', DRAWN, { primitive: { topology: 'triangle-strip' }, targets: this.pictures.map( ( { format } ) => ( { format, blend: { color: more, alpha: more } } ) ), depth: BEHIND_THINGS } ).set( pass, { ...told(), eye, places, films, asked: asked.all, ...light.mist } );
			pass.draw( 2 * ALONG, count * ROWS );
			pass.end();

		} );
		light.looking( 'wind over the frame', [ behind, laid ], 'main', seen, { eye, sends, lies, frame, depth: seen.depth, behindIt: over.behind(), softly: kit.sampler( 'softly', true ) }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) );
		light.air( motes, seen, turn );
		motes.lay( seen, frame, light.mist );

	}

	destroy(): void { for ( const one of [ this.now, this.blowings, this.films, this.places, this.asked, this.leaves, this.motes, ...this.pictures ] ) one.destroy(); }

}
