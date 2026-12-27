// The plainest element there is, and the model for all others: beads that run along a shape, some of polished metal and
// some of glass, with dust that hangs round them. It takes every part in a frame that a drawer may take (Drawer.ts).
import { BUFFER, type Bindings, type GpuBuffer, type RenderPass } from '../../detail/Gpu.ts';
import { Specks } from '../../light/Specks.ts';
import { GREATER, SUNWARD, type Drawer, type Lent, type Moment, type Over, type Own } from '../Drawer.ts';
import { element } from '../Energy.ts';
import { muchOf, placesOn } from '../Held.ts';
import { Layer } from '../Layer.ts';
import { WRITES, type Writes } from '../Writes.ts';
import common from '../../light/common.wgsl?raw';
import volume from '../../light/volume.wgsl?raw';
import faces from '../../light/faces.wgsl?raw';
import shown from '../../light/shown.wgsl?raw';
import speck from '../../light/speck.wgsl?raw';
import shape from '../shape.wgsl?raw';
import power from '../power.wgsl?raw';
import castmap from '../castmap.wgsl?raw';
import castown from '../castown.wgsl?raw';
import behind from '../behind.wgsl?raw';
import seenpast from '../seenpast.wgsl?raw';
import beadsCode from './beads.wgsl?raw';
import drawn from './beadsdrawn.wgsl?raw';
import overCode from './beadsover.wgsl?raw';

/** What an energy says of them beside what every energy says (Energy.ts): how many there are, half how wide the widest is, metres, and what part of them is glass. */
export interface Strung { many: number; wide: number; glass: number }

export const beads = element<Strung>( 'beads', { many: 420, wide: 0.022, glass: 0.5, runs: 0.35, hot: [ 1, 0.55, 0.2 ], cool: [ 1, 0.35, 0.1 ], gives: 0.0015 } );

/** The most beads and energies at a time, the motes round them, the numbers of a bead and of an energy; and the corners of one bead (beadsdrawn.wgsl). */
const MOST = 4096, ENERGIES = 32, MOTES = 1024, BEAD = 8, NUMBERS = 8, CORNERS = 28 * 16 * 6;
/** So many places on a shape tell how far all of it reaches. */
const PLACES = 12;
const FINDS = [ common, shape, power, speck, beadsCode ], OVER = [ faces, shown, behind, seenpast, overCode ];
/** All that draws them, however a surface is written down. */
const drawnWith = ( writes: Writes ) => [ common, volume, writes.code, castmap, castown, drawn ];

export class Beads implements Drawer {

	private all: readonly Own[] = [];
	private count = 0;
	private time = 0;
	private readonly now: GpuBuffer;
	private readonly strung: GpuBuffer;
	private readonly beads: GpuBuffer;
	private readonly motes: Specks;
	private readonly glass: Layer;

	constructor( private readonly lent: Lent ) {

		const { kit } = lent;
		this.now = kit.uniform( 'now, for beads', new Float32Array( 4 ) );
		this.strung = kit.buffer( 'strings of beads', ENERGIES * NUMBERS * 4, BUFFER.STORAGE | BUFFER.COPY_DST );
		this.beads = kit.buffer( 'beads', MOST * BEAD * 4, BUFFER.STORAGE );
		this.motes = new Specks( kit, MOTES );
		this.glass = new Layer( kit, 'glass' );

	}

	hold( all: readonly Own[] ): void {

		const numbers = new Float32Array( ENERGIES * NUMBERS ), whole = new Uint32Array( numbers.buffer );
		this.all = all.slice( 0, ENERGIES );
		this.count = 0;
		this.all.forEach( ( { form, one }, i ) => {

			const { many, wide, glass, gives } = one.held.what as typeof beads, count = Math.min( many, MOST - this.count );
			whole.set( [ form, this.count, count ], i * NUMBERS );
			numbers.set( [ wide * one.size, glass, gives ], i * NUMBERS + 3 );
			this.count += count;

		} );
		this.lent.kit.device.queue.writeBuffer( this.strung, 0, numbers );

	}

	/** Whether there is anything of them just now: what is over, or has not begun, costs nothing. */
	private get there(): boolean { return this.all.some( ( { one } ) => muchOf( one, this.time ) > 0 && this.time >= one.from && this.time <= one.over ); }

	find( { time }: Moment ): void {

		const { lent: { kit, told }, now, strung, motes } = this, bindings = { ...told(), now, strung };
		this.time = time;
		if ( ! this.there ) return;
		kit.device.queue.writeBuffer( now, 0, Float32Array.of( time, this.all.length, 0, 0 ) );
		kit.computing( 'beads', ( pass ) => {

			kit.compute( 'beads', FINDS ).run( pass, { ...bindings, beads: this.beads }, MOST / 64 );
			kit.compute( 'dust round beads', FINDS, 'dusty' ).run( pass, { ...bindings, motes: motes.all }, MOTES / 64 );

		} );

	}

	stand( pass: RenderPass, eye: GpuBuffer ): void {

		const { lent: { kit, writes }, beads: all } = this;
		if ( ! this.there ) return;
		kit.render( 'beads', drawnWith( writes ), { targets: writes.targets.map( ( format ) => ( { format } ) ), depth: GREATER } ).set( pass, { eye, beads: all } );
		pass.draw( CORNERS, this.count );

	}

	round(): { at: [ number, number, number ]; far: number }[] {

		if ( ! this.there ) return [];
		return this.all.flatMap( ( { one } ) => placesOn( one, this.time, PLACES ).map( ( [ x, y, z ] ) => ( { at: [ x, y, z ] as [ number, number, number ], far: 0.25 * one.shape.size * one.size } ) ) );

	}

	cast( pass: RenderPass, sun: Bindings ): void {

		const { lent: { kit } } = this;
		if ( ! this.there ) return;
		kit.render( 'beads as the sun sees them', drawnWith( WRITES ), { vertex: 'sunward', fragment: null, depth: SUNWARD } ).set( pass, { ...sun, beads: this.beads } );
		pass.draw( CORNERS, this.count );

	}

	lay( over: Over ): void {

		const { lent: { kit }, glass, motes } = this, { light, seen, frame, turn, sees: eye } = over;
		if ( ! this.there ) return;
		glass.draw( over, ( pass ) => {

			kit.render( 'beads of glass', drawnWith( WRITES ), { targets: WRITES.targets.map( ( format ) => ( { format } ) ), depth: GREATER, constants: { GLASS: 1 } } ).set( pass, { eye, beads: this.beads } );
			pass.draw( CORNERS, this.count );

		} );
		light.looking( 'glass over the frame', OVER, 'main', seen, { ...glass.told, eye, depth: glass.depth, scene: seen.depth, lit: glass.lit, frame, behindIt: over.behind(), softly: kit.sampler( 'softly', true ) }, Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) );
		light.air( motes, seen, turn );
		motes.lay( seen, frame, light.mist );

	}

	destroy(): void { for ( const one of [ this.now, this.strung, this.beads, this.motes, this.glass ] ) one.destroy(); }

}
