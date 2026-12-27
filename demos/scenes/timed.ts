// How long each step of a page's pictures keeps the GPU, as its tools ask for it.
import { Clock } from '../../packages/render/light/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';

/** A step by its name, how often it ran and how long all of them took together, milliseconds. */
export interface Time { name: string; times: number; ms: number }

/** Watches everything that is handed to the GPU from here on. */
export class Times {

	private readonly clock: Clock;
	private readonly sums = new Map<string, Time>();
	private missed = 0;

	/** `of`: what goes before the names of the steps just now. */
	constructor( private readonly kit: Kit, of: () => string = () => '' ) {

		const clock = this.clock = new Clock( kit.device );
		kit.watch = ( encoder ) => clock.watch( encoder, of() );

	}

	/** Takes down what has run since the last time, once in each picture: the clock has room for so many steps only. */
	async read(): Promise<void> {

		const { ms, passes, missed } = await this.clock.read();
		this.missed += missed;
		for ( const [ name, long ] of Object.entries( ms ) ) {

			const { times, ms: sum } = this.sums.get( name ) ?? { times: 0, ms: 0 };
			this.sums.set( name, { name, times: times + passes[ name ], ms: sum + long } );

		}

	}

	/** All of it, the longest first; nothing is watched any more. */
	told(): Time[] {

		this.kit.watch = null;
		if ( this.missed > 0 ) throw new Error( `timed: ${ this.missed } steps went by untimed` );
		return [ ...this.sums.values() ].sort( ( a, b ) => b.ms - a.ms );

	}

}
