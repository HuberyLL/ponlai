// The sun, or a moon as small: its maps, its dapples, and the bindings a shader asks them with (sun.wgsl).
import type { Bindings, GpuBuffer, Kit } from '../detail/Gpu.ts';
import { Dapples } from './Dapples.ts';
import { discDirections, type Vec } from './Directions.ts';
import { Maps, type Casters, type Level } from './Maps.ts';
import landed from './landed.wgsl?raw';
import sun from './sun.wgsl?raw';
import unveiled from './unveiled.wgsl?raw';

/** A light far off: toward its middle, how bright a white card is that faces it, and half the angle its disc is wide, radians (the sun's by default). */
export interface Beam { toward: Vec; light: Vec; half?: number }

/** What a shader asks a beam with: the code that knows how (sun.wgsl, or what stands in for it), and what that binds. */
export interface Beams { readonly code: string; readonly bindings: Bindings }

export interface SunlightOptions {
	/** directions over the disc */
	directions: number;
	/** texels across a map, and across the dapples' pictures */
	size: number;
	fallen: number;
	/** the levels of the low things' maps, then of the high ones' */
	low: readonly Level[];
	high: readonly Level[];
	/** and farther out, where one direction serves for all of the disc */
	beyond: readonly Level[];
	/** what stands farther than this toward the sun from the places its maps serve counts as standing there, metres */
	over: number;
	/** how far the dapples are blended, metres, and how high the crowns stand that make them */
	blend: number;
	crowns: number;
	/** how far its maps may lag behind the camera, over how far they reach (Maps.ts) */
	slack: number;
}

const code = `${ landed }\n${ sun }`;

export class Sunlight implements Beams {

	readonly code: string;
	private readonly fixed: Bindings;
	private readonly low: Maps;
	private readonly high: Maps;
	private readonly dapples: Dapples;
	private readonly sunny: GpuBuffer;

	/** `ground`: how high it is (floor.wgsl). */
	constructor( private readonly kit: Kit, casters: Casters, ground: Bindings, private readonly options: SunlightOptions ) {

		// (a map's texel is as wide as the gaps between the disc's directions at the height its things stand:
		// fine for what grows on the ground, coarser for the crowns, or the edge of each direction shows.
		// The low ones hold only what sways, and as what sways low they are asked: a stone's shade stays where it is)
		const { directions, size, fallen, low, high, beyond, over, blend, crowns, slack } = options, { veil } = casters;
		this.code = `${ veil?.code ?? unveiled }\n${ code }`;
		this.low = new Maps( kit, casters, { label: 'sun, low things', size, count: directions, levels: low, over, slack, slides: true, which: [ 'low' ] } );
		this.high = new Maps( kit, casters, { label: 'sun, high things', size, count: directions, levels: high, beyond, over, slack, slides: true, which: [ 'high', 'firm', 'ground' ] } );
		this.dapples = new Dapples( kit, this.high, ground, { size: fallen, step: 3, blend, crowns } );
		this.sunny = kit.uniform( 'sunny', new Uint32Array( 8 ) );
		this.fixed = { taps: kit.sampler( 'taps', false ), soft: kit.sampler( 'soft', true ), sunny: this.sunny, lowSunMaps: this.low.depth, lowSuns: this.low.numbers, highSunMaps: this.high.depth, highSuns: this.high.numbers, falls: this.dapples.numbers, lands: this.dapples.lands, ...veil?.bindings };

	}

	get bindings(): Bindings { return { ...this.fixed, dapples: this.dapples.picture }; }

	/** `afresh`: it does not go on from the last picture. Hands back how far each of its maps lags behind the sun and the camera (Maps.ts). */
	want( { toward, light }: Beam, middle: Vec, afresh: boolean ): number[] {

		const { directions, low, high, beyond } = this.options, whole = light.map( ( c ) => c * Math.PI ) as unknown as Vec, each = whole.map( ( c ) => c / directions ) as unknown as Vec;
		const rays = discDirections( toward, directions ), lights = rays.map( () => each );
		const sunny = new Uint32Array( 8 );
		sunny.set( [ directions, low.length, high.length, beyond.length ] );
		new Float32Array( sunny.buffer ).set( toward, 4 );
		this.kit.device.queue.writeBuffer( this.sunny, 0, sunny );
		this.dapples.aim( toward, whole, middle, afresh );
		// (something else may stand there by now)
		if ( afresh ) for ( const maps of [ this.low, this.high ] ) maps.forget();
		return [ this.low, this.high ].flatMap( ( maps ) => maps.want( rays, lights, middle ) );

	}

	/** Those that lag so far or farther are to be drawn. */
	aim( least: number ): void { for ( const maps of [ this.low, this.high ] ) maps.aim( least ); }

	/** It has not shone for a while: there is no light to go on from. */
	forget(): void { this.dapples.forget(); }

	draw(): void {

		for ( const maps of [ this.low, this.high ] ) maps.draw( true );
		this.dapples.draw();

	}

	destroy(): void {

		for ( const one of [ this.low, this.high, this.dapples, this.sunny ] ) one.destroy();

	}

}
