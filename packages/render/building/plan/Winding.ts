// Stairs that wind round a newel: where each step lies and which way it looks.
//
// Every step is the same stone turned a little further and laid a little higher, with a piece of the newel
// at its narrow end; so a stair is one part and a number. It winds up inside a round wall, whose doors are
// where the steps are when they come to a floor.
import { type Vec } from '../../vegetation/grown/Axis.ts';

/** A stair about an upright line: its foot, how far the steps reach, how thick the newel is, how high one steps and how far each turns ( more than 0 goes from x toward z ), where it begins, how many. */
export interface Winding { at: Vec; radius: number; newel: number; rise: number; turn: number; from: number; count: number }
/** A step: the middle of its underside at the newel, the way its middle goes out. `angle`: that way, from x toward z. */
export interface Winder { at: Vec; out: Vec; angle: number }

export const winding = ( { at, rise, turn, from, count }: Winding ): Winder[] => Array.from( { length: count }, ( _, k ) => { const angle = from + ( k + 0.5 ) * turn; return { at: [ at[ 0 ], at[ 1 ] + k * rise, at[ 2 ] ], out: [ Math.cos( angle ), 0, Math.sin( angle ) ], angle }; } );

/** A stair that climbs so high in whole steps no higher than `most`, each so broad at the wall; it ends where it is to come out. */
export function windingTo( at: Vec, high: number, { radius, newel, most = 0.2, tread = 0.36, ends = 0, hand = 1 }: { radius: number; newel: number; most?: number; tread?: number; ends?: number; hand?: 1 | - 1 } ): Winding {

	const count = Math.ceil( high / most - 1e-6 ), turn = hand * 2 * Math.PI / Math.round( 2 * Math.PI * radius / tread );
	return { at, radius, newel, rise: high / count, turn, from: ends - count * turn, count };

}
