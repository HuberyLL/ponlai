// What falls and splashes in the wood's air (rainfall.wgsl), and the mist that lies on its ground (lying.wgsl).
// Where each drop is, its shader tells from its number and the second alone; the light then lights them all alike,
// and they are laid over the frame. What an event lets go, a fire, a stone that falls, is told in numbers instead (Happens.ts).
import { TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../../../packages/render/detail/index.ts';
import { Specks, along, unit, type Light, type Vapour } from '../../../packages/render/light/index.ts';
import type { Place, PlaceView } from './Place.ts';
import type { Things } from './Things.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import speck from '../../../packages/render/light/speck.wgsl?raw';
import rain from '../../../packages/render/light/rain.wgsl?raw';
import weather from './weather.wgsl?raw';
import rainfall from './rainfall.wgsl?raw';
import cloudy from './cloudy.wgsl?raw';
import lying from './lying.wgsl?raw';

/** While a frame is open: from which second on, and how long. */
export interface Open { from: number; long: number }

/** What drifts in the air: how many leaves fall, 0 to 1 (Leaffall.ts); how thick the mist is that lies on the ground, as what part of a beam a metre of it turns aside; how high it lies, metres. */
export interface Drifting { leaves?: number; mist?: number; high?: number }

/** A number a shader says of itself. */
const told = ( code: string, name: string ) => + code.match( new RegExp( `const ${ name } = (\\d+)u;` ) )![ 1 ];

const RAIN = { streaks: told( rainfall, 'STREAKS' ), drips: told( rainfall, 'DRIPS' ), splashes: told( rainfall, 'SPLASHES' ) * told( rainfall, 'THROWN' ), hanging: 2 * told( rainfall, 'TIPS' ) };
/** How far before the camera the rain is thickest, metres; and how many times more is seen of a drop than it hides: a true one is lost on a film, whose rain is made of larger ones. */
const BEFORE = 9, SEEN = 16;
/** Texels across the block of uneven air. */
const BLOCK = 64;

export class Airborne {

	private readonly drops: Specks | null;
	private readonly falling: GpuBuffer;
	/** the mist on the ground: where it is asked for, and its numbers */
	private readonly lies: { vapour: Vapour; numbers: GpuBuffer; cloud: GpuTexture } | null = null;
	private view: PlaceView = { eye: [ 0, 0, 0 ], target: [ 0, 0, - 1 ], fov: 40 };

	constructor( private readonly kit: Kit, private readonly place: Place, { mist, high = 0.35 }: Drifting = {} ) {

		this.drops = place.weather.falls ? new Specks( kit, Object.values( RAIN ).reduce( ( a, b ) => a + b, 0 ) ) : null;
		this.falling = kit.uniform( 'falling', new Float32Array( 8 ) );
		if ( ! mist ) return;
		const cloud = kit.texture( 'uneven air', 'rgba8unorm', [ BLOCK, BLOCK, BLOCK ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' ), numbers = kit.uniform( 'lying', Float32Array.of( mist, high, 0, 0 ) );
		kit.computing( 'uneven air', ( pass ) => kit.compute( 'uneven air', cloudy ).run( pass, { out: cloud }, BLOCK / 4, BLOCK / 4, BLOCK / 4 ) );
		this.lies = { cloud, numbers, vapour: { code: place.sway.code + lying, bindings: { lying: numbers, cloud, cloudy: kit.sampler( 'cloudy', true, 'repeat', 'repeat' ), ...place.sway.bindings } } };

	}

	look( view: PlaceView ): void { this.view = view; }

	/** Says where every drop is while a frame is open, and lights it. */
	fly( seen: Things, light: Light, turn: number, { from, long }: Open ): void {

		const { kit, place, falling, drops, view: { eye, target } } = this;
		if ( ! drops ) return;
		kit.device.queue.writeBuffer( falling, 0, Float32Array.from( [ from, long, SEEN, place.tips.count, ...along( eye, unit( [ target[ 0 ] - eye[ 0 ], 0, target[ 2 ] - eye[ 2 ] ] ), BEFORE ), place.floor[ 0 ] ] ) );
		const code = [ common, speck, rain, weather, place.sway.code, rainfall ].join( '\n' ), all = { eye: seen.eye, falling, specks: drops.all, depth: seen.depth, kind: seen.kind, tips: place.tips.at, ...place.sway.bindings, ...place.weather.bindings };
		kit.computing( 'rainfall', ( pass ) => {

			for ( const [ name, n ] of Object.entries( RAIN ) ) kit.compute( name, code, name ).run( pass, all, n / 64 );

		} );
		light.air( drops, seen, turn );

	}

	/** Lays it over a frame's lit things. */
	lay( seen: Things, frame: GpuBuffer, light: Light, turn: number ): void {

		if ( this.lies ) light.wisps( this.lies.vapour, seen, frame, turn );
		this.drops?.lay( seen, frame, light.mist );

	}

	destroy(): void {

		for ( const one of [ this.drops, this.falling, this.lies?.numbers, this.lies?.cloud ] ) one?.destroy();

	}

}
