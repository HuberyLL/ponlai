// A great light far off, a moon many degrees wide: maps of everything in many directions over its disc, and
// the bindings a shader asks them with (moon.wgsl).
import type { Bindings, GpuBuffer, Kit } from './Gpu.ts';
import { discDirections, type Vec } from './Directions.ts';
import { Maps, type Casters } from './Maps.ts';
import type { Beam, Beams } from './Sunlight.ts';
import code from './moon.wgsl?raw';

export interface MoonlightOptions {
	/** directions over the disc */
	directions: number;
	/** texels across a map */
	size: number;
	/** how far the levels reach, metres, and how high the places stand that each serves */
	reaches: readonly number[];
	tall: readonly number[];
}

export class Moonlight implements Beams {

	readonly code = code;
	readonly bindings: Bindings;
	private readonly maps: Maps;
	private readonly moony: GpuBuffer;
	private drawn = '';
	private wanted = '';

	constructor( private readonly kit: Kit, casters: Casters, private readonly options: MoonlightOptions ) {

		const { directions, size, reaches, tall } = options;
		this.maps = new Maps( kit, casters, { label: 'moon, everything', size, count: directions, reaches, tall, which: [ 'low', 'high', 'ground' ] } );
		this.moony = kit.uniform( 'moony', new Uint32Array( 4 ) );
		this.bindings = { taps: kit.sampler( 'taps', false ), moony: this.moony, moonMaps: this.maps.depth, moons: this.maps.numbers };

	}

	aim( { toward, light, half = 0 }: Beam, middle: Vec ): void {

		const { directions, reaches } = this.options, each = light.map( ( c ) => c * Math.PI / directions ) as unknown as Vec, numbers = new Uint32Array( [ directions, reaches.length, 0, 0 ] );
		new Float32Array( numbers.buffer )[ 2 ] = half / Math.sqrt( directions );
		this.kit.device.queue.writeBuffer( this.moony, 0, numbers );
		const rays = discDirections( toward, directions, half );
		this.maps.aim( rays, rays.map( () => each ), middle );
		this.wanted = [ ...toward, half, ...middle ].join();

	}

	/** Draws the maps, if it stands elsewhere than when they were drawn last. */
	draw(): void {

		if ( this.wanted === this.drawn ) return;
		this.maps.draw();
		this.drawn = this.wanted;

	}

	/** What stands there has changed: the maps are to be drawn anew. */
	forget(): void { this.drawn = ''; }

	destroy(): void {

		this.maps.destroy();
		this.moony.destroy();

	}

}
