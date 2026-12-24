// The sun, or the moon: its maps, its dapples, and the bindings a shader asks them with (sun.wgsl).
import type { Bindings, GpuBuffer, GpuSampler, Kit } from './Gpu.ts';
import { Dapples } from './Dapples.ts';
import { discDirections, type Vec } from './Directions.ts';
import { Maps, type Casters } from './Maps.ts';

export interface SunlightOptions {
	/** directions over the disc */
	directions: number;
	/** texels across a map */
	size: number;
	/** how far the levels reach, metres: the low things' maps, then the high ones' */
	low: readonly number[];
	high: readonly number[];
	/** how high the places stand that a low thing may shade, metres; the same for the high */
	lowTall: readonly number[];
	highTall: readonly number[];
	/** how far the dapples are blended, texels */
	blend: number;
}

export class Sunlight {

	readonly bindings: Bindings;
	private readonly low: Maps;
	private readonly high: Maps;
	private readonly dapples: Dapples;
	private readonly sunny: GpuBuffer;

	/** Without options there is no sun, only the bindings a shader needs all the same. */
	constructor( kit: Kit, casters: Casters, samplers: { taps: GpuSampler; soft: GpuSampler }, private readonly options: SunlightOptions | null ) {

		// (a map's texel is as wide as the gaps between the disc's directions at the height its things stand:
		// fine for what grows on the ground, coarser for the crowns, or the edge of each direction shows)
		const { directions, size, low, high, lowTall, highTall, blend } = options ?? { directions: 1, size: 4, low: [ 1 ], high: [ 1 ], lowTall: [ 1 ], highTall: [ 1 ], blend: 1 };
		this.low = new Maps( kit, casters, { label: 'sun, low things', size, count: directions, reaches: low, tall: lowTall, which: [ 'low', 'ground' ] } );
		this.high = new Maps( kit, casters, { label: 'sun, high things', size, count: directions, reaches: high, tall: highTall, which: [ 'high', 'ground' ] } );
		this.dapples = new Dapples( kit, this.high, { size: options ? size : 8, step: 3, blend } );
		this.sunny = kit.uniform( 'sunny', new Uint32Array( [ options ? directions : 0, low.length, high.length, 0 ] ) );
		this.bindings = { ...samplers, sunny: this.sunny, lowSunMaps: this.low.depth, lowSuns: this.low.numbers, highSunMaps: this.high.depth, highSuns: this.high.numbers, falls: this.dapples.numbers, dapples: this.dapples.picture };

	}

	/** `light`: how bright a white card is that faces it. `lowest`: the height of the lowest ground in reach. */
	aim( toward: Vec, light: Vec, middle: Vec, lowest: number ): void {

		if ( ! this.options ) return;
		const { directions } = this.options, whole = light.map( ( c ) => c * Math.PI ) as unknown as Vec, each = whole.map( ( c ) => c / directions ) as unknown as Vec;
		const rays = discDirections( toward, directions ), lights = rays.map( () => each );
		for ( const maps of [ this.low, this.high ] ) maps.aim( rays, lights, middle );
		this.dapples.aim( toward, whole, middle, lowest );

	}

	draw(): void {

		if ( ! this.options ) return;
		for ( const maps of [ this.low, this.high ] ) maps.draw( true );
		this.dapples.draw();

	}

	destroy(): void {

		for ( const one of [ this.low, this.high, this.dapples, this.sunny ] ) one.destroy();

	}

}
