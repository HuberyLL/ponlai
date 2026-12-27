// What an element is tried on: the same shapes for all of them, from the plainest to a bird that beats its wings. One that is
// good on these is good wherever an effect holds it, and a new effect of it is a sentence (Happening.ts `Held`).
import { bursts, steady } from './Course.ts';
import { like, type Energy } from './Energy.ts';
import { flame } from './energies.ts';
import { ELEMENTS, FITS } from './elements/index.ts';
import type { Held, Kind } from './Happening.ts';
import { ball, blade, going, outward, ring, shell } from './Shape.ts';
import { SPELLS } from './spells.ts';

/** What is other in an element on one of these, by the shape's name: for each sentence that holds it there (a ball is one, a bird three) what of its numbers, how much of it, how it comes and goes, what else comes off it, or where it is, if it comes another way: a wave of stone runs out over the ground, not through the air. */
export type Fits<T extends Energy = Energy> = Readonly<Record<string, readonly ( Partial<Omit<Held, 'what'>> & { what?: Partial<T> } )[]>>;

/** The shapes, and how it comes and goes on each: `what` it is still open. */
const SHAPES: Readonly<Record<string, readonly Omit<Held, 'what'>[]>> = {
	/** a ball over an open hand */
	ball: [ { where: ball( 0.15 ), how: steady } ],
	/** a stream that winds round someone: a serpent */
	stream: SPELLS.wyrm.holds!,
	/** on somebody's body, all over */
	person: [ { where: 'person', how: steady } ],
	/** a ring that lies round someone */
	ring: [ { where: ring( 0.8, 0.12 ), how: steady } ],
	/** something with an edge */
	blade: [ { where: blade( 1.1, 0.09 ), how: steady } ],
	/** a wave that runs out and is gone */
	wave: [ { where: going( shell( 0.3 ), outward() ), how: bursts( 0.6 ) } ],
	/** a bird: feathers, a body and a train, each its own shape */
	phoenix: SPELLS.phoenix.holds!,
};

/** Fire as it is held so far on the same shapes: what every other element is measured by. */
const licks = like( flame, { skeins: 1640, broad: 0.045, long: 0.3, lives: 0.36, cools: 0.2, rises: 1.6, clings: 0.12 } );
const FIRE: Readonly<Record<string, Kind>> = {
	ball: { holds: [ { what: like( licks, { skeins: 900, broad: 0.03, long: 0.22 } ), where: ball( 0.15 ), how: steady, much: 0.6 } ] },
	stream: SPELLS.wyrm,
	person: { holds: [ { what: like( licks, { broad: 0.05, long: 0.2, lives: 0.34, skeins: 2600, sparks: [] } ), where: 'person', how: steady, much: 0.35 } ] },
	ring: { holds: [ { what: licks, where: ring( 0.8, 0.12 ), how: steady, much: 1.4 } ] },
	blade: { holds: [ { what: like( licks, { broad: 0.02 } ), where: blade( 1.1, 0.09 ), how: steady, much: 0.6 } ] },
	wave: { holds: [ { what: flame, where: SHAPES.wave[ 0 ].where, how: bursts( 0.6 ), much: 1 } ] },
	phoenix: SPELLS.phoenix,
};

/** An element on a shape by the two names, `water@stream`; `with_`: numbers of its own that are others than it has. An element that has no such name, or a shape, is an error. */
export function tried( name: string, with_: Partial<Energy> = {} ): Kind {

	const [ element, shape ] = name.split( '@' ), holds = SHAPES[ shape ], what = ELEMENTS[ element ];
	if ( ! holds ) throw new Error( `no shape is called '${ shape }': ${ Object.keys( SHAPES ).join( ', ' ) }` );
	if ( element === 'fire' ) return { holds: FIRE[ shape ].holds!.map( ( held ) => ( { ...held, what: like( held.what, with_ ) } ) ) };
	if ( ! what ) throw new Error( `no element is called '${ element }': fire, ${ Object.keys( ELEMENTS ).join( ', ' ) }` );
	return { holds: holds.map( ( { where, how, after }, i ) => {

		const { what: own = {}, ...more } = FITS[ element ]?.[ shape ]?.[ i ] ?? {};
		return { where, how, after, ...more, what: like( like( what, own ), with_ ) };

	} ) };

}
