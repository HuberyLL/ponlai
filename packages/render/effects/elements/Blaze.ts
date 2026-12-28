// Blaze: fire as thin skins of burning gas that fold, are torn off and burn away. (Threads.ts is the fire that is drawn as threads.)
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture } from '../../detail/Gpu.ts';
import { PARTS } from '../Course.ts';
import { BEHIND_THINGS, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { flame, nightly } from '../energies.ts';
import { Specks } from '../../light/Specks.ts';
import { element, like, type Energy } from '../Energy.ts';
import { going, lined, outward, type Shape } from '../Shape.ts';
import { SPELLS } from '../spells.ts';
import { Threads } from '../Threads.ts';
import type { Vec } from '../../light/Directions.ts';
import { POWER, lampFor } from '../Held.ts';
import type { Lamp } from '../../light/Lamps.ts';
import type { Fits } from '../trials.ts';
import common from '../../light/common.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import mistCode from '../../light/mist.wgsl?raw';
import shape from '../shape.wgsl?raw';
import floor from '../../light/floor.wgsl?raw';
import curled from '../curled.wgsl?raw';
import power from '../power.wgsl?raw';
import lumps from '../lumps.wgsl?raw';
import behind from '../behind.wgsl?raw';
import toldCode from './blazetold.wgsl?raw';
import blazeCode from './blaze.wgsl?raw';
import drawn from './blazedrawn.wgsl?raw';
import past from './blazepast.wgsl?raw';
import flecksCode from './blazeflecks.wgsl?raw';
import linesCode from './blazelines.wgsl?raw';
import hazeCode from './blazehaze.wgsl?raw';
import overCode from './blazeover.wgsl?raw';
import aroundCode from './blazearound.wgsl?raw';

/** What a blaze says beside what every energy says (Energy.ts). */
export interface Burning {
	/** how much of what burns the eye runs through where it looks straight at a skin, and how much the soot in it hides, as optical depths; soot that no longer shines there is most of where it goes out */
	thick: number;
	soot: number;
	/** how brightly shines what is hottest in it by night, over `hot`; by day it is more (blazearound.wgsl); what is cooler shines much less (blazetold.wgsl `shinesAt`) */
	bright: number;
	/** how uneven a skin is, 0 to 1 */
	veins: number;
	/** the colour at its foot, where no soot shines yet */
	root: Vec;
	/** how much the hot air over it bends what is seen through it */
	haze: number;
	/** how many flecks of soot float up from it, how brightly they shine over what is hottest in it, and how long they last over what is usual */
	flecks: number;
	glow: number;
	flies: number;
	/** how many tongues of smoke go up from it, and how much a skin of one hides */
	smokes: number;
	smoke: number;
	/** how brightly shine the threads that the tips of its tongues are drawn out into, over what is hottest in it */
	strands: number;
	/** how much older it is where an open line begins than where it ends, 1 or so; less than 0: where it ends, and smaller, too, as a feather gets thin toward its tip */
	ages: number;
	/** it burns on the ground, 1, and goes up and down with that; it is not thrown when it goes, but goes out in one place after the other and leaves embers; 0: it burns in the air */
	hugs: number;
	/** so far before a thing it is thin, metres: the hand that holds it is then seen through it */
	clears: number;
	/** so far apart lie the threads that a skin is made of, metres: from where a pixel is wider than that it is a sheet, and nearer what is as thin as a feather is made of threads, not of leaves; 0: it is a sheet from everywhere */
	combed: number;
	/** how much fire that is drawn as threads (Threads.ts) goes with it, and what that is like: where the lines of a shape are as thin as a barb, a flame is no more than threads */
	silk: number;
	threads: Energy;
}

/** Fire as threads, as it goes with a blaze: a body, a stream, a flame over a hand. */
const licks = like( flame, { skeins: 1640, broad: 0.045, long: 0.3, lives: 0.36, cools: 0.2, rises: 1.6, clings: 0.12, sparks: [] } );

export const blaze = element<Burning>( 'blaze', {
	hot: nightly( [ 1, 0.68, 0.06 ] ), cool: nightly( [ 1, 0.1, 0.004 ] ), gives: flame.gives, curls: 1.6, frays: 0.6, long: 0.18, lives: 0.42, cools: 0.2, runs: 1.2, lifts: 0.15, rises: 6,
	broad: 0.055, fine: flame.fine, skeins: 750, arrives: 0.33, reach: 0.5, whirls: 2, throws: 5, clings: 0.12,
	thick: 0.03, soot: 0.16, bright: 0.3, veins: 0.8, root: [ 0.54, 1.05, 0.5 ], haze: 1, flecks: 120, glow: 1.2, flies: 1.5, smokes: 60, smoke: 0.022, strands: 0.7, ages: 0, hugs: 0, clears: 0.03, combed: 0, silk: 0, threads: licks, sparks: flame.sparks,
} );

const bird = SPELLS.phoenix.holds!.map( ( { what } ) => ( { threads: like( what, { sparks: [] } ), sparks: what.sparks } ) );
/** The front of a wave that runs out over the ground: its lines go a little way outward. */
const front = lined( 0.3, 128, 9, ( line, along ) => {

	const a = 2 * Math.PI * line, x = Math.cos( a ), z = Math.sin( a ), far = 0.275 + 0.05 * along;
	return [ x * far, 0, z * far, 0.86 * x, 0.51, 0.86 * z ];

} );
/** What of it is other on the shapes it is tried on (trials.ts), where it has to be. */
export const blazeOn: Fits<typeof blaze> = {
	ball: [ { what: { hot: nightly( [ 1, 0.78, 0.07 ] ), skeins: 260, broad: 0.05, long: 0.18, lives: 0.36, runs: 0.5, rises: 8, bright: 0.23, clears: 0.35, strands: 0.35, silk: 0.1, threads: like( licks, { skeins: 900, broad: 0.03, long: 0.22 } ) } } ],
	stream: [ { what: { ages: 1, combed: 0.005, silk: 0.6 } } ],
	person: [ { what: { skeins: 1900, broad: 0.036, long: 0.12, lives: 0.34, cools: 0.15, bright: 0.24, combed: 0.008, sparks: [] } } ],
	blade: [ { what: { skeins: 800, broad: 0.022, lives: 0.32 } } ],
	// (it grows out of the ground and leans the way it runs; what is left of it is low, then embers and a little smoke)
	wave: [ {
		where: going( front, outward( 1.22 ) ), how: { points: [ [ 0, 1 ], [ 0.6, 0.95 ], [ 1.1, 0.25 ], [ 1.7, 0.06 ], [ 2.4, 0 ] ] },
		what: { hugs: 1, skeins: 2200, broad: 0.08, long: 0.17, lives: 0.36, cools: 0.17, curls: 1.4, runs: 0.7, lifts: 0.55, rises: 8, bright: 0.25, clings: 1.5, thick: 0.04, soot: 0.07, strands: 0.5, flecks: 900, smokes: 90, smoke: 0.035 },
	} ],
	// (wings that lick upward, a breast that keeps close to its shape so that the head is read, and a train that is drawn out long)
	phoenix: [
		{ what: { skeins: 1500, broad: 0.019, curls: 0.9, long: 0.45, thick: 0.05, soot: 0.6, lives: 0.32, ages: - 0.8, strands: 1, rises: 2, lifts: 0.06, runs: 1.1, clings: 0.13, reach: 0.6, flecks: 0, combed: 0.0032, silk: 0.5, ...bird[ 0 ], threads: like( bird[ 0 ].threads, { hot: nightly( [ 1, 0.27, 0.025 ] ) } ) } },
		{ what: { skeins: 560, broad: 0.02, curls: 0.4, long: 0.2, strands: 1, thick: 0.06, soot: 0.9, lives: 0.2, cools: 0.16, rises: 1, lifts: 0.05, runs: 0.7, clings: 0.3, reach: 0.5, flecks: 0, smokes: 0, combed: 0.0032, silk: 0.2, ...bird[ 1 ] } },
		{ what: { skeins: 500, broad: 0.015, curls: 0.7, long: 0.4, thick: 0.05, soot: 0.45, ages: - 0.8, strands: 1, lives: 0.38, cools: 0.24, rises: 1, lifts: 0.04, runs: 1.1, clings: 0.2, reach: 0.6, flecks: 0, combed: 0.0032, silk: 0.6, ...bird[ 2 ], threads: like( bird[ 2 ].threads, { hot: nightly( [ 1, 0.33, 0.04 ] ) } ) } },
	],
};

/** The most tongues at a time, and the numbers of one (blazetold.wgsl); rings to a tongue and places to a ring; the bytes of a place and of its skin; the most energies, and the numbers of one; threads that each tongue is drawn out into, and the places on one; the most flecks, and the places on the way of one (blazeflecks.wgsl); and the most tongues of smoke. */
const MOST = 3072, TONGUE = 8, LONG = 28, ROUND = 32, PLACE = 16, SKIN = 8, ENERGIES = 32, BURNING = 20, STRANDS = 4, DRAWN = 24, FLECKS = 4096, BENDS = 8, SMOKES = 512;
/** From so near, metres, the threads of a skin are told apart and are drawn as curves, in so many steps from place to place. */
const NEAR = 2, STEPS = 4;
/** Which number of an energy says what shape holds it (power.wgsl `form`). */
const FORM_OF = 15;
/** The same shape without its places: the threads that go with a blaze find those where the scene keeps them already (`told`), for to pack so many anew, whenever something happens, is a stutter. */
const named = ( shape: Shape ): Shape => ( { ...shape, at: NOWHERE_AT_ALL, off: NOWHERE_AT_ALL, long: 2, moments: 1, ways: undefined } );
const NOWHERE_AT_ALL = new Float32Array( 6 );
/** How many times smaller the picture of the hot air is than the frame. */
const COARSE = 4;
const FLOWS = { comes: 0, stays: 1, goes: 2, smokes: 4 };
const FINDS = [ common, floor, shape, curled, power, speck, toldCode, blazeCode ], DRAWS = [ common, lumps, power, speck, toldCode, past, drawn ], HAZES = [ common, power, toldCode, hazeCode ], FLIES = [ common, floor, shape, curled, power, toldCode, flecksCode ], LINES = [ common, mistCode, power, toldCode, past, linesCode ], OVER = [ behind, lumps, overCode ];
const MORE = { srcFactor: 'one', dstFactor: 'one' }, FARTHEST = { ...MORE, operation: 'max' };
/** So far before the eye nothing is that has not been drawn (blazedrawn.wgsl `reach`). */
const NOWHERE = - 1000;

interface Pictures { width: number; height: number; ends: GpuTexture; hidden0: GpuTexture; hidden1: GpuTexture; shone: GpuTexture; heat: GpuTexture }

export class Blaze implements Drawer {

	private all: readonly Own[] = [];
	private count = 0;
	private flying = 0;
	private readonly now: GpuBuffer;
	private readonly tongues: GpuBuffer;
	private readonly burnings: GpuBuffer;
	private readonly flecks: GpuBuffer;
	private readonly trails: GpuBuffer;
	/** which of the tongues are smoke, and the light on each of those */
	private readonly smokes: GpuBuffer;
	private readonly airs: Specks;
	private smoking = 0;
	private places: GpuBuffer | null = null;
	private skins: GpuBuffer | null = null;
	private strands: GpuBuffer | null = null;
	private pictures: Pictures | null = null;
	private readonly silk: Threads;
	/** the shapes it was told itself, which are none (`named`) */
	private own: GpuBuffer;
	/** how much brighter than by night it is drawn, one number (blazearound.wgsl) */
	private readonly around: GpuBuffer;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent;
		this.silk = new Threads( kit );
		this.own = this.silk.forms;
		this.now = kit.uniform( 'now, for a blaze', new Float32Array( 4 ) );
		this.tongues = kit.buffer( 'tongues', MOST * TONGUE * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.flecks = kit.buffer( 'flecks', FLECKS * TONGUE * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.trails = kit.buffer( 'the ways of flecks', FLECKS * BENDS * 16, BUFFER.STORAGE );
		this.smokes = kit.uniform( 'which tongues are smoke', new Float32Array( 4 ) );
		this.airs = new Specks( kit, SMOKES );
		this.around = kit.buffer( 'how bright it is about a blaze', 4, BUFFER.STORAGE );
		this.burnings = kit.buffer( 'what a blaze is like', ENERGIES * BURNING * 4, BUFFER.STORAGE | BUFFER.COPY_DST );

	}

	hold( all: readonly Own[] ): void {

		this.all = all.slice( 0, ENERGIES );
		const { silk } = this, { queue } = this.lent.kit.device, with_ = this.all.filter( ( { one } ) => ( one.held.what as typeof blaze ).silk > 0 );
		silk.forms = this.own;
		silk.hold( with_.map( ( { one } ) => {

			const { silk, threads } = one.held.what as typeof blaze;
			return { ...one, shape: named( one.shape ), held: { ...one.held, what: threads }, much: one.much * silk };

		} ) );
		this.own = silk.forms;
		with_.forEach( ( { form }, i ) => queue.writeBuffer( silk.powers, ( i * POWER + FORM_OF ) * 4, Uint32Array.of( form ) ) );
		const numbers = Float32Array.from( this.all.flatMap( ( { one: { held, size } } ) => {

			const { thick, soot, bright, veins, root, haze, glow, flies, smoke, strands, ages, hugs, clears, combed } = held.what as typeof blaze;
			return [ thick, bright, veins, size, ...root, haze, glow, flies, soot, smoke, strands, ages, hugs, clears, combed, 0, 0, 0 ];

		} ) );
		if ( numbers.length > 0 ) queue.writeBuffer( this.burnings, 0, numbers );

	}

	find( { time, drift, light }: Moment ): void {

		this.silk.forms = this.lent.told().forms;
		this.silk.find( time, drift );
		const { lent: { kit, told }, now, tongues } = this, { queue } = kit.device, flames = tonguesAt( this.all, time, MOST - SMOKES, this.lent.ground, ( { skeins = 200 } ) => skeins ), flecks = tonguesAt( this.all, time, FLECKS, this.lent.ground, ( { flecks } ) => flecks ), smoke = tonguesAt( this.all, time, SMOKES, this.lent.ground, ( { smokes } ) => smokes, true );
		this.smoking = smoke.length / TONGUE;
		this.count = flames.length / TONGUE + this.smoking;
		this.flying = flecks.length / TONGUE;
		if ( this.count === 0 ) return;
		const each = this.count * LONG * ROUND;
		if ( ! this.places || this.places.size < each * PLACE ) {

			const room = Math.min( Math.ceil( this.count * 1.25 / 64 ) * 64, MOST ) * LONG * ROUND;
			this.places?.destroy();
			this.skins?.destroy();
			this.strands?.destroy();
			this.places = kit.buffer( 'places on tongues', room * PLACE, BUFFER.STORAGE );
			this.skins = kit.buffer( 'skins of tongues', room * SKIN, BUFFER.STORAGE );
			this.strands = kit.buffer( 'threads of tongues', room / LONG / ROUND * STRANDS * DRAWN * 16, BUFFER.STORAGE );

		}
		queue.writeBuffer( tongues, 0, flames );
		queue.writeBuffer( tongues, flames.byteLength, smoke );
		queue.writeBuffer( this.smokes, 0, Float32Array.of( this.count - this.smoking, this.smoking, 0, 0 ) );
		queue.writeBuffer( this.flecks, 0, flecks );
		queue.writeBuffer( now, 0, Float32Array.of( time, ...drift ) );
		const bindings = { ...told(), ...light.ground, now, tongues, places: this.places, skins: this.skins!, smokes: this.smokes, airs: this.airs.all, burnings: this.burnings, drawnOut: this.strands! };
		kit.computing( 'tongues', ( pass ) => {

			kit.compute( 'tongues', FINDS ).run( pass, bindings, Math.ceil( each / 64 ) );
			kit.compute( 'skins', FINDS, 'faced' ).run( pass, bindings, Math.ceil( each / 64 ) );
			kit.compute( 'threads of tongues', FINDS, 'strands' ).run( pass, bindings, Math.ceil( ( this.count - this.smoking ) * STRANDS * DRAWN / 64 ) );
			if ( this.smoking > 0 ) kit.compute( 'the light on smoke', FINDS, 'asks' ).run( pass, bindings, SMOKES / 64 );
			if ( this.flying > 0 ) kit.compute( 'flecks', FLIES ).run( pass, { ...bindings, flecks: this.flecks, trails: this.trails }, Math.ceil( this.flying * BENDS / 64 ) );

		} );

	}

	/** The light it gives, a little stronger and a little weaker all the while, and not everywhere at once (Lamps.ts). */
	lamps( time: number ): Lamp[] {

		return this.all.flatMap( ( { one } ) => {

			const lamp = lampFor( one, time, this.lent.ground ), { seed } = one.of;
			if ( ! lamp ) return [];
			const shares = lamp.places.map( ( { share }, i ) => share * ( 1 + 0.45 * flickers( time, seed + 7.3 * i ) ) );
			return [ { ...lamp, places: lamp.places.map( ( place, i ) => ( { ...place, share: shares[ i ] } ) ) } ];

		} );

	}

	private sized( width: number, height: number ): Pictures {

		if ( this.pictures?.width !== width || this.pictures.height !== height ) {

			this.clear();
			const { kit } = this.lent, picture = ( label: string, format: string, coarse = 1 ) => kit.texture( label, format, [ Math.ceil( width / coarse ), Math.ceil( height / coarse ) ], TEXTURE.TARGET | TEXTURE.SAMPLED );
			this.pictures = { width, height, ends: picture( 'how deep a blaze is', 'rg16float' ), hidden0: picture( 'what a blaze hides, near', 'rgba16float' ), hidden1: picture( 'what a blaze hides, far', 'rgba16float' ), shone: picture( 'what a blaze sends', 'rgba16float' ), heat: picture( 'the hot air over a blaze', 'rg16float', COARSE ) };

		}
		return this.pictures;

	}

	lay( over: Over ): void {

		const { lent: { kit, told, uneven } } = this, { light, seen, frame, turn, sees: eye } = over, { width, height } = seen;
		if ( this.count === 0 ) return;
		if ( this.smoking > 0 ) light.air( this.airs, seen, turn );
		light.looking( 'how bright it is about a blaze', [ aroundCode ], 'main', seen, { around: this.around }, 1, 1 );
		const { ends, hidden0, hidden1, shone, heat } = this.sized( width, height ), blend = { color: MORE, alpha: MORE }, primitive = { topology: 'triangle-strip', cullMode: 'none' };
		const near = this.all.some( ( { one: { of: { at }, held: { what }, shape, size } } ) => ( what as typeof blaze ).combed > 0 && Math.hypot( ...at.map( ( v, a ) => v - over.eye[ a ] ) ) < NEAR + 0.5 * shape.size * size ), steps = near ? STEPS : 1;
		const bindings = { ...uneven, eye, places: this.places!, skins: this.skins!, tongues: this.tongues, burnings: this.burnings, powers: told().powers, smokes: this.smokes, airs: this.airs.all, around: this.around, ends_: ends, hidden0, hidden1, scene: seen.depth };
		const step = ( fragment: string, targets: object[] ) => kit.render( `a blaze ${ fragment }`, DRAWS, { fragment, primitive, targets, depth: BEHIND_THINGS, constants: { STEPS: steps } } );
		const passes = [
			{ step: step( 'reach', [ { format: 'rg16float', blend: { color: FARTHEST, alpha: FARTHEST } } ] ), into: [ ends ], clear: [ NOWHERE, NOWHERE, 0, 0 ] },
			{ step: step( 'hides', [ hidden0, hidden1 ].map( () => ( { format: 'rgba16float', blend } ) ) ), into: [ hidden0, hidden1 ], clear: [ 0, 0, 0, 0 ] },
			{ step: step( 'shines', [ { format: 'rgba16float', blend } ] ), into: [ shone ], clear: [ 0, 0, 0, 0 ] },
		];
		const hazes = kit.render( 'the hot air over a blaze', HAZES, { primitive, targets: [ { format: 'rg16float', blend } ] } ), thin = ( label: string, constants: Record<string, number> ) => kit.render( label, LINES, { primitive, targets: [ { format: 'rgba16float', blend } ], depth: BEHIND_THINGS, constants } );
		const strands = thin( 'threads of tongues', { PLACES: DRAWN, EACH: STRANDS, FLIES: 0, STEPS: steps } ), flies = thin( 'flecks', { PLACES: BENDS, EACH: 1, FLIES: 1, STEPS: 1 } );
		kit.submit( 'a blaze', ( encoder ) => {

			for ( const { step, into, clear } of passes ) {

				const pass = encoder.beginRenderPass( { label: 'a blaze', colorAttachments: into.map( ( picture ) => ( { view: picture.createView(), loadOp: 'clear', clearValue: clear, storeOp: 'store' } ) ), depthStencilAttachment: { view: seen.depth.createView(), depthReadOnly: true } } );
				step.set( pass, bindings );
				pass.draw( 2 * ( steps * ( LONG - 1 ) + 1 ), this.count * ROUND );
				if ( into[ 0 ] === shone ) {

					strands.set( pass, { ...bindings, ...light.mist, lines: this.strands!, owners: this.tongues } );
					pass.draw( 2 * ( steps + 1 ), ( this.count - this.smoking ) * STRANDS * ( DRAWN - 1 ) );
					if ( this.flying > 0 ) {

						flies.set( pass, { ...bindings, ...light.mist, lines: this.trails, owners: this.flecks } );
						pass.draw( 4, this.flying * ( BENDS - 1 ) );

					}

				}
				pass.end();

			}
			const pass = encoder.beginRenderPass( { label: 'the hot air over a blaze', colorAttachments: [ { view: heat.createView(), loadOp: 'clear', clearValue: [ 0, 0, 0, 0 ], storeOp: 'store' } ] } );
			hazes.set( pass, bindings );
			pass.draw( 4, this.count );
			pass.end();

		} );
		light.looking( 'a blaze over the frame', OVER, 'main', seen, { ...uneven, eye, now: this.now, ends_: ends, hidden0, hidden1, shone, heat, scene: seen.depth, frame, behindIt: over.behind(), softly: kit.sampler( 'softly', true ) }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) );
		this.silk.lay( seen, frame, light.mist );

	}

	private clear(): void { if ( this.pictures ) for ( const one of [ this.pictures.ends, this.pictures.hidden0, this.pictures.hidden1, this.pictures.shone, this.pictures.heat ] ) one.destroy(); }

	destroy(): void {

		this.clear();
		this.silk.forms = this.own;
		for ( const one of [ this.silk, this.now, this.tongues, this.burnings, this.flecks, this.trails, this.smokes, this.airs, this.around, this.places, this.skins, this.strands ] ) one?.destroy();

	}

}

/** From - 1 to 1, and never the same again: a flame of a hand's breadth beats some four times a second, and what tears at it faster and less. */
const flickers = ( time: number, own: number ): number => 0.5 * Math.sin( 23 * time + 5.1 * own ) + 0.3 * Math.sin( 37.7 * time + 1.7 * own ) + 0.2 * Math.sin( 61.3 * time + 9.2 * own );

/** The tongues that may be seen at a second (blazetold.wgsl `Tongue`): those that come, those that stay, and those that go, as skeins of threads do (Held.ts `skeinsAt`); and its flecks, which have the same numbers. `room`: the most there may be; `asks`: how many an energy has when it is full; `smoke`: they are what has burnt, and are there a while longer. */
function tonguesAt( all: readonly Own[], time: number, room: number, ground: Lent[ 'ground' ], asks: ( what: Energy & Burning ) => number, smoke = false ): Float32Array {

	const flows: { form: number; which: number; flow: number; many: number; eddy: number; high: number }[] = [];
	all.forEach( ( { form, one }, which ) => {

		const { of: { at }, held: { what }, shape, course: { comes, goes, long, holds, until }, begins, from, over, size, much } = one;
		if ( time < from || time > over ) return;
		const { lives, long: drawnOut, throws = 4, reach = 2.4, arrives = 0.6, hugs } = what as typeof blaze, root = Math.sqrt( size ), since = time - begins, wide = shape.size * size, last = ( due: Float32Array ) => due[ PARTS - 1 ];
		const many = asks( what as typeof blaze ) * Math.min( Math.sqrt( much ), 2 ), add = ( flow: number, part: number, eddy: number ) => flows.push( { form, which, flow, many: Math.round( many * part ), eddy, high: ground( at[ 0 ], at[ 2 ] ) } );
		if ( smoke ) {

			if ( since > 0 && since < long + until - holds + 6 * lives * root ) add( FLOWS.smokes, 1, Math.min( 2 * wide, 2.5 ) );
			return;

		}
		if ( comes.whole > 0.02 && since < last( comes.due ) + ( drawnOut + arrives ) * root ) add( FLOWS.comes, 0.5 * comes.whole, Math.min( 0.6 * reach * Math.sqrt( shape.size ) * size, 2.5 ) );
		if ( since > 0 && since < long + until - holds + lives * root * 2.3 ) add( FLOWS.stays, 1, Math.min( wide, 2.5 ) );
		if ( ! hugs && goes.whole > 0.02 && since > goes.due[ 0 ] - 0.1 && since < last( goes.due ) + 3.5 * lives * root ) add( FLOWS.goes, goes.whole, Math.min( Math.max( wide, 0.14 * throws * root * Math.max( ...[ 64, 256, 448 ].map( ( k ) => goes.rate[ k ] ) ) ** 0.72 ), 2.5 ) );

	} );
	const fits = Math.min( room / flows.reduce( ( n, { many } ) => n + many, 0 ), 1 ), counts = flows.map( ( { many } ) => Math.floor( many * fits ) ), numbers = new Float32Array( counts.reduce( ( a, b ) => a + b, 0 ) * TONGUE ), whole = new Uint32Array( numbers.buffer );
	let o = 0;
	flows.forEach( ( { form, which, flow, eddy, high }, i ) => {

		for ( let own = 0; own < counts[ i ]; own ++, o += TONGUE ) {

			whole.set( [ form, flow, own, counts[ i ] ], o );
			numbers.set( [ eddy, 1 ], o + 4 );
			whole[ o + 6 ] = which;
			numbers[ o + 7 ] = high;

		}

	} );
	return numbers;

}
