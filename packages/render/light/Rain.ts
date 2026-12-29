// What the rain meets on its way down, as the shaders ask it (rain.wgsl): two maps along the way it falls,
// of things as they rest. What lies open gets wet, what lies under a stone stays dry, drops end where
// they land.
import type { Bindings, Kit } from '../detail/Gpu.ts';
import type { Vec } from './Directions.ts';
import { Maps, type Casters, type Level } from './Maps.ts';

export interface RainOptions {
	/** texels across a map */
	size: number;
	/** how far round the middle the maps reach, and how high over it the places stand that ask them, the finest first */
	levels: readonly Level[];
	/** how much nearer to where the rain comes from than those places a map still tells one height from another, metres; all of it by default */
	over?: number;
	/** so far may a map lag behind the middle, over how far it reaches ( `follow` ) */
	slack?: number;
}

export class Rain {

	readonly bindings: Bindings;
	private readonly high: Maps;
	private readonly low: Maps;

	constructor( kit: Kit, casters: Casters, { size, levels, over, slack }: RainOptions ) {

		const options = { size, count: 1, levels, over, slack };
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

	/** Goes after a middle that moves: draws those that lag farther behind than they may, one kind in a call, but all of them the first time. Hands back whether any was drawn. */
	follow( from: Vec, middle: Vec ): boolean {

		let drew = false;
		for ( const maps of [ this.high, this.low ] ) {

			const lags = Math.max( ...maps.want( [ from ], [ [ 0, 0, 0 ] ], middle ) );
			if ( lags < 1 || drew && lags < Infinity ) continue;
			maps.aim( 1 );
			maps.draw();
			drew = true;

		}
		return drew;

	}

	/** Something else stands there: all of it is to be drawn anew. */
	forget(): void { for ( const maps of [ this.high, this.low ] ) maps.forget(); }

	destroy(): void {

		for ( const maps of [ this.high, this.low ] ) maps.destroy();

	}

}
