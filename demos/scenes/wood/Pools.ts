// The water that stands in the hollows after rain (pools.wgsl): what it mirrors is drawn and lit like any
// other picture, by the same light, half as large.
import { BUFFER, type GpuBuffer, type Kit } from '../../../packages/render/detail/index.ts';
import type { Light } from '../../../packages/render/light/index.ts';
import type { Place, PlaceView } from './Place.ts';
import { Things } from './Things.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import mist from '../../../packages/render/light/mist.wgsl?raw';
import weather from './weather.wgsl?raw';
import pools from './pools.wgsl?raw';

/** The most pools pools.wgsl knows. */
const MOST = 16;

export class Pools {

	private readonly mirror: Things;
	private readonly mirrored: GpuBuffer;
	private readonly levels: GpuBuffer;
	private readonly height: number;

	constructor( private readonly kit: Kit, private readonly place: Place, private readonly width: number, private readonly tall: number ) {

		const { levels = [] } = place.file.pools ?? {}, w = Math.ceil( width / 2 ), h = Math.ceil( tall / 2 ), heights = levels.slice( 0, MOST ).map( ( l ) => l.at ), data = new Float32Array( 4 + MOST );
		// (one picture serves them all: it is that of the largest)
		this.height = heights[ 0 ] ?? 0;
		this.mirror = new Things( kit, place, w, h );
		this.mirrored = kit.buffer( 'mirrored', w * h * 16, BUFFER.STORAGE );
		data.set( heights, 4 );
		new Uint32Array( data.buffer )[ 0 ] = heights.length;
		this.levels = kit.uniform( 'levels', data );

	}

	look( { eye, target, fov }: PlaceView ): void {

		const down = ( [ x, y, z ]: PlaceView[ 'eye' ] ): PlaceView[ 'eye' ] => [ x, 2 * this.height - y, z ];
		this.mirror.look( { eye: down( eye ), target: down( target ), fov }, { above: this.height } );

	}

	/** Draws what the water mirrors in a frame. */
	draw( light: Light, turn: number, shift: readonly [ x: number, y: number ] ): void {

		this.mirror.draw( ...shift );
		light.shade( this.mirror, this.mirrored, { first: true, turn } );
		this.mirror.addFlames( this.mirrored, light.mist );

	}

	/** Lays the water over a frame's lit things. */
	lay( seen: Things, frame: GpuBuffer, light: Light ): void {

		const { kit, mirror, mirrored, levels, place } = this;
		kit.computing( 'pools', ( pass ) => kit.compute( 'pools', [ common, mist, weather, pools ] ).run( pass, { eye: seen.eye, under: mirror.eye, levels, depth: seen.depth, frame, mirrored, ...light.mist, ...place.weather.bindings }, Math.ceil( this.width / 8 ), Math.ceil( this.tall / 8 ) ) );

	}

	destroy(): void {

		for ( const one of [ this.mirror, this.mirrored, this.levels ] ) one.destroy();

	}

}
