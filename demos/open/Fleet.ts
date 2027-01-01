// A ship that goes round a place, to look at how what moves is drawn ( packages/world/guests/Movers.ts ).
import type { Kit } from '../../packages/render/detail/index.ts';
import { Movers, type OpenWorld } from '../../packages/world/index.ts';

/** how fast it goes, metres a second, and how far it leans into its ring */
const SPEED = 14, LEANS = 0.12;

export function fleet( kit: Kit, world: OpenWorld, asked: string ): Movers {

	const [ name, ...numbers ] = asked.split( ',' ), [ x = 0, z = 0, over = 30, round = 80, size = 1 ] = numbers.map( Number ), movers = new Movers( kit, world );
	movers.add( name, ( time ) => {

		const a = time * SPEED / round, bob = Math.sin( time * 0.7 );
		// ( it was made along x )
		return { at: [ x + Math.sin( a ) * round, over + 0.4 * bob, z + Math.cos( a ) * round ], turn: a + Math.PI / 2, roll: LEANS, pitch: 0.015 * bob, size, bow: Math.PI / 2 };

	} );
	return movers;

}
