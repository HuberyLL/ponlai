// The sun, or the moon: its maps, its dapples, and the bindings a shader asks them with (sun.wgsl).
import type { Bindings, GpuBuffer, Kit } from './Gpu.ts';
import { Dapples, type Since } from './Dapples.ts';
import { discDirections, type Vec } from './Directions.ts';
import { Maps, type Casters } from './Maps.ts';

/** A light far off: toward its middle, and how bright a white card is that faces it. */
export interface Beam { toward: Vec; light: Vec }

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
	/** how far the dapples are blended, metres, and how high the crowns stand that make them */
	blend: number;
	crowns: number;
}

export class Sunlight {

	private readonly fixed: Bindings;
	private readonly low: Maps;
	private readonly high: Maps;
	private readonly dapples: Dapples;
	private readonly sunny: GpuBuffer;
	private there = false;

	constructor( private readonly kit: Kit, casters: Casters, private readonly options: SunlightOptions ) {

		// (a map's texel is as wide as the gaps between the disc's directions at the height its things stand:
		// fine for what grows on the ground, coarser for the crowns, or the edge of each direction shows)
		const { directions, size, low, high, lowTall, highTall, blend, crowns } = options;
		this.low = new Maps( kit, casters, { label: 'sun, low things', size, count: directions, reaches: low, tall: lowTall, which: [ 'low', 'ground' ], moving: true } );
		this.high = new Maps( kit, casters, { label: 'sun, high things', size, count: directions, reaches: high, tall: highTall, which: [ 'high', 'ground' ], moving: true } );
		this.dapples = new Dapples( kit, this.high, { size, step: 3, blend, crowns } );
		this.sunny = kit.uniform( 'sunny', new Uint32Array( 4 ) );
		this.fixed = { taps: kit.sampler( 'taps', false ), soft: kit.sampler( 'soft', true ), sunny: this.sunny, lowSunMaps: this.low.depth, lowSuns: this.low.numbers, highSunMaps: this.high.depth, highSuns: this.high.numbers, falls: this.dapples.numbers };

	}

	get bindings(): Bindings { return { ...this.fixed, dapples: this.dapples.picture }; }

	/** `lowest`: the height of the lowest ground in reach; `since`: what went on since the last picture, null if none went before. */
	aim( beam: Beam | null, middle: Vec, lowest: number, since: Since | null ): void {

		const { directions, low, high } = this.options;
		this.there = beam !== null;
		this.kit.device.queue.writeBuffer( this.sunny, 0, new Uint32Array( [ beam ? directions : 0, low.length, high.length, 0 ] ) );
		if ( ! beam ) { this.dapples.forget(); return; }
		const { toward, light } = beam, whole = light.map( ( c ) => c * Math.PI ) as unknown as Vec, each = whole.map( ( c ) => c / directions ) as unknown as Vec;
		const rays = discDirections( toward, directions ), lights = rays.map( () => each );
		for ( const maps of [ this.low, this.high ] ) maps.aim( rays, lights, middle );
		this.dapples.aim( toward, whole, middle, lowest, since );

	}

	draw(): void {

		if ( ! this.there ) return;
		for ( const maps of [ this.low, this.high ] ) maps.draw( true );
		this.dapples.draw();

	}

	destroy(): void {

		for ( const one of [ this.low, this.high, this.dapples, this.sunny ] ) one.destroy();

	}

}
