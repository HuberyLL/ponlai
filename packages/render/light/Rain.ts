// What the rain meets on its way down, as the shaders ask it (rain.wgsl): two maps along the way it falls,
// of things as they rest. What lies open gets wet, what lies under a stone stays dry, drops end where
// they land.
import type { Bindings, Kit } from '../detail/Gpu.ts';
import type { Vec } from './Directions.ts';
import { Maps, type Casters } from './Maps.ts';

export interface RainOptions {
	/** texels across a map */
	size: number;
	/** how far round the middle the maps reach, metres, the finest first; and how high over it the places stand that ask them */
	reaches: readonly number[];
	tall: number;
}

export class Rain {

	readonly bindings: Bindings;
	private readonly high: Maps;
	private readonly low: Maps;

	constructor( kit: Kit, casters: Casters, { size, reaches, tall }: RainOptions ) {

		const options = { size, count: 1, levels: reaches.map( ( reach ) => ( { reach, tall } ) ) };
		this.high = new Maps( kit, casters, { ...options, label: 'rain on high things', which: [ 'high' ] } );
		this.low = new Maps( kit, casters, { ...options, label: 'rain on low things', which: [ 'low', 'firm', 'ground' ] } );
		this.bindings = { highRains: this.high.depth, highRain: this.high.numbers, lowRains: this.low.depth, lowRain: this.low.numbers };

	}

	/** `from`: where the rain comes from. */
	draw( from: Vec, middle: Vec ): void {

		for ( const maps of [ this.high, this.low ] ) {

			maps.want( [ from ], [ [ 0, 0, 0 ] ], middle );
			maps.aim();
			maps.draw();

		}

	}

	destroy(): void {

		for ( const maps of [ this.high, this.low ] ) maps.destroy();

	}

}
