// The rain over the world: how wet it has left what is seen, what keeps it off, where it stands, and the drops themselves.
//
// How hard it rains and how wet all of it is tells the sky by its own clock ( render/heavens/Told.ts `rainsBy` ). From there every
// shader that draws a surface takes it by itself ( rained.wgsl ), and water its rings ( rings.wgsl ).
import { BUFFER, type Encoder, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { Specks, type Casters, type Vec } from '../../render/light/index.ts';
import type { Rains } from '../../render/heavens/index.ts';
import common from '../../render/light/common.wgsl?raw';
import speck from '../../render/light/speck.wgsl?raw';
import type { Draws, Guest, Lit } from '../guests/Guest.ts';
import type { View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import puddles from './puddles.wgsl?raw';
import rained from './rained.wgsl?raw';
import rainfall from './rainfall.wgsl?raw';
import rings from './rings.wgsl?raw';
import { Roofs } from './Roofs.ts';

/** A number a shader says of itself. */
const told = ( name: string ): number => + rainfall.match( new RegExp( `const ${ name } = (\\d+)u;` ) )![ 1 ];
const KINDS = { streaks: told( 'STREAKS' ), veils: told( 'VEILS' ), drips: told( 'DRIPS' ), splashes: told( 'SPLASHES' ) * told( 'THROWN' ) };
/** how far before the eye the rain near by is thickest, and how much farther that farther off, metres; how many times more is seen of a drop than it hides: a true one is lost on a film, whose rain is made of larger ones */
const BEFORE = 9, BEYOND = 24, SEEN = 24;
/** how long a picture lets light in, seconds */
const OPEN = 1 / 50;
/** from how wet a ground on water stands in its hollows */
const STANDS = 0.45;

export class Rainfall implements Guest {

	readonly roofs: Roofs;
	private readonly falling: GpuBuffer;
	private drops: Specks | null = null;
	private now: Rains = { hard: 0, wet: 0, drips: 0 };
	private middle: Vec = [ 0, 0, 0 ];

	/** `lean`: metres aside for each that the rain falls; `casters`: what stands round the eye ( light/Around.ts ), null: nobody knows. */
	constructor( private readonly kit: Kit, casters: Casters | null, private readonly lean: readonly [ number, number ] ) {

		this.roofs = new Roofs( kit, casters, lean );
		this.falling = kit.buffer( 'rain, falling', 32, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	/** Whether anything falls. */
	get falls(): boolean { return this.now.hard > 0 || this.now.drips > 0; }

	/** Whether what it has wetted is to be seen. */
	get wets(): boolean { return this.now.wet > 0; }

	/** Goes on to the next picture; `middle`: a place on the ground near the eye; `whole`: all that stands there is known. Hands back what the frame is told ( picture/frame.wgsl `rain`, `falls` ). */
	go( now: Rains, middle: Vec, whole: boolean ): number[] {

		const { roofs, lean } = this;
		this.now = now;
		this.middle = middle;
		if ( now.wet > 0 && whole ) roofs.follow( middle );
		return [ now.hard, now.wet, now.drips, roofs.tells ? 1 : 0, ...lean, ...roofs.corner ];

	}

	/** Lays the face of standing water over the ground that has told of it: into `faces` and `front`, as the other water ( water/Water.ts ); `depth` holds all that is seen without water. */
	stands( encoder: Encoder, uniform: GpuBuffer, { depth, front, colours, faces }: Record<'depth' | 'front' | 'colours' | 'faces', GpuTexture> ): void {

		if ( this.now.wet <= STANDS ) return;
		// ( how it moves the ground under it has told )
		const pass = encoder.beginRenderPass( { label: 'puddles', colorAttachments: [ { view: faces.createView(), loadOp: 'load', storeOp: 'store' } ], depthStencilAttachment: { view: front.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } } );
		this.kit.render( 'puddles', [ frame, rings, puddles ], { targets: [ { format: 'rgba16float' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } ).set( pass, { frame: uniform, depths: depth, colours } );
		pass.draw( 3 );
		pass.end();

	}

	/** Says where every drop is, lights it and lays it over the picture. */
	late( { light, seen, frame: uniform, turn, time, view }: Lit, gathered: GpuTexture ): Draws {

		const { kit, falling, middle } = this, { eye, toward } = view as View, level = Math.hypot( toward[ 0 ], toward[ 2 ] ) || 1;
		const drops = this.drops ??= new Specks( kit, Object.values( KINDS ).reduce( ( a, b ) => a + b, 0 ) );
		kit.device.queue.writeBuffer( falling, 0, Float32Array.of( time, OPEN, SEEN, middle[ 1 ], eye[ 0 ] + toward[ 0 ] / level * BEFORE, eye[ 1 ], eye[ 2 ] + toward[ 2 ] / level * BEFORE, BEYOND ) );
		kit.computing( 'rainfall', ( pass ) => {

			for ( const [ name, n ] of Object.entries( KINDS ) ) kit.compute( name, [ common, speck, frame, rained, rainfall ], name ).run( pass, { eye: seen.eye, falling, specks: drops.all, frame: uniform, depths: seen.told.depths, fronts: seen.told.fronts, moves: seen.told.moves, facing: seen.told.facing, roofs: this.roofs.heights }, n / 64 );

		} );
		light.air( drops, seen, turn );
		return drops.late( seen, gathered, light.mist );

	}

	destroy(): void {

		this.drops?.destroy();
		this.falling.destroy();

	}

}
