// A great light far off, a moon many degrees wide: maps of everything in many directions over its disc, and
// the bindings a shader asks them with (moon.wgsl).
import type { Bindings, GpuBuffer, Kit } from '../detail/Gpu.ts';
import { discDirections, type Vec } from './Directions.ts';
import { EVERYTHING, Maps, type Casters, type Level } from './Maps.ts';
import type { Beam, Beams } from './Sunlight.ts';
import code from './moon.wgsl?raw';
import unveiled from './unveiled.wgsl?raw';

/** So far may a map's direction have turned from where it belongs, over how far apart they lie on the disc: the moon is wide, and so are the edges of its shadows. */
const TURNS = 0.25;

export interface MoonlightOptions {
	/** directions over the disc */
	directions: number;
	/** texels across a map */
	size: number;
	levels: readonly Level[];
	/** and farther out, where one direction serves for all of the disc */
	beyond: readonly Level[];
	/** what stands farther than this toward the moon from the places its maps serve counts as standing there, metres */
	over: number;
	/** so far may a map lag behind the camera (Maps.ts) */
	slack: number;
}

export class Moonlight implements Beams {

	readonly code: string;
	readonly bindings: Bindings;
	private readonly maps: Maps;
	private readonly moony: GpuBuffer;

	constructor( private readonly kit: Kit, casters: Casters, private readonly options: MoonlightOptions ) {

		const { directions, size, levels, beyond, over, slack } = options, { veil } = casters;
		this.code = `${ veil?.code ?? unveiled }\n${ code }`;
		this.maps = new Maps( kit, casters, { label: 'moon, everything', size, count: directions, levels, beyond, over, slack, slides: true, which: EVERYTHING } );
		this.moony = kit.uniform( 'moony', new Uint32Array( 4 ) );
		this.bindings = { taps: kit.sampler( 'taps', false ), moony: this.moony, moonMaps: this.maps.depth, moons: this.maps.numbers, ...veil?.bindings };

	}

	/** Hands back how far each of its maps lags behind the camera and a moon that goes on (Maps.ts). */
	want( { toward, light, half = 0 }: Beam, middle: Vec ): number[] {

		const { directions, levels, beyond } = this.options, each = light.map( ( c ) => c * Math.PI / directions ) as unknown as Vec, numbers = new Uint32Array( [ directions, levels.length, 0, beyond.length ] );
		const gap = half / Math.sqrt( directions );
		new Float32Array( numbers.buffer )[ 2 ] = gap;
		this.kit.device.queue.writeBuffer( this.moony, 0, numbers );
		// (the first of them serves alone far out: it is near enough the middle)
		const rays = discDirections( toward, directions, half );
		return this.maps.want( rays, rays.map( () => each ), middle, { turns: gap * TURNS } );

	}

	/** Those that lag so far or farther are to be drawn. */
	aim( least: number ): void { this.maps.aim( least ); }

	draw(): void { this.maps.draw(); }

	/** What stands there has changed: the maps are to be drawn anew. */
	forget(): void { this.maps.forget(); }

	destroy(): void {

		this.maps.destroy();
		this.moony.destroy();

	}

}
