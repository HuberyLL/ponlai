// What falls and splashes in the wood's air (rainfall.wgsl). Where each thing is, its shader tells from its
// number and the second alone; the light then lights them all alike, and they are laid over the frame.
import { Specks, along, unit, type GpuBuffer, type Kit, type Light } from '../../../packages/render/light/index.ts';
import type { Place, PlaceView } from './Place.ts';
import type { Things } from './Things.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import speck from '../../../packages/render/light/speck.wgsl?raw';
import rain from '../../../packages/render/light/rain.wgsl?raw';
import weather from './weather.wgsl?raw';
import rainfall from './rainfall.wgsl?raw';

/** While a frame is open: from which second on, and how long. */
export interface Open { from: number; long: number }

/** A number a shader says of itself. */
const told = ( code: string, name: string ) => + code.match( new RegExp( `const ${ name } = (\\d+)u;` ) )![ 1 ];

const RAIN = { streaks: told( rainfall, 'STREAKS' ), drips: told( rainfall, 'DRIPS' ), splashes: told( rainfall, 'SPLASHES' ) * told( rainfall, 'THROWN' ) };
/** How far before the camera the rain is thickest, metres; and how many times more is seen of a drop than it hides:
 * a true one is lost on a film, whose rain is made of larger ones. */
const BEFORE = 9, SEEN = 10;

export class Airborne {

	private readonly drops: Specks | null;
	private readonly falling: GpuBuffer;
	private middle: PlaceView[ 'eye' ] = [ 0, 0, 0 ];

	constructor( private readonly kit: Kit, private readonly place: Place ) {

		this.drops = place.weather.falls ? new Specks( kit, Object.values( RAIN ).reduce( ( a, b ) => a + b, 0 ) ) : null;
		this.falling = kit.uniform( 'falling', new Float32Array( 8 ) );

	}

	look( { eye, target }: PlaceView ): void {

		const ahead = unit( [ target[ 0 ] - eye[ 0 ], 0, target[ 2 ] - eye[ 2 ] ] );
		this.middle = along( eye, ahead, BEFORE );

	}

	/** Says where everything is while a frame is open, and lights it. */
	fly( seen: Things, light: Light, turn: number, { from, long }: Open ): void {

		const { kit, place, drops, falling, middle } = this;
		if ( ! drops ) return;
		kit.device.queue.writeBuffer( falling, 0, Float32Array.from( [ from, long, SEEN, 0, ...middle, place.floor[ 0 ] ] ) );
		const code = [ common, speck, rain, weather, rainfall ].join( '\n' ), all = { eye: seen.eye, falling, specks: drops.all, ...place.weather.bindings };
		kit.computing( 'rainfall', ( pass ) => {

			kit.compute( 'streaks', code, 'streaks' ).run( pass, all, RAIN.streaks / 64 );
			kit.compute( 'drips', code, 'drips' ).run( pass, all, RAIN.drips / 64 );
			kit.compute( 'splashes', code, 'splashes' ).run( pass, { ...all, depth: seen.depth, kind: seen.kind }, RAIN.splashes / 64 );

		} );
		light.air( drops, seen, turn );

	}

	/** Lays it over a frame's lit things. */
	lay( seen: Things, frame: GpuBuffer, light: Light ): void { this.drops?.lay( seen, frame, light.mist ); }

	destroy(): void {

		this.drops?.destroy();
		this.falling.destroy();

	}

}
