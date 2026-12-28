import { decay } from './Inertia.ts';
import { smooth } from './Feet.ts';

// A hand's fingers, closed until they touch what it holds.
//
// The captures hold no fingers, and none could fit every thing. An empty hand hangs as it rests (Rig.ts). A finger is three bones in one plane that bend one
// way. It closes from open, all its joints together, until a part of it touches; what is nearer the palm then
// stays, and the rest closes on until it touches too. So one rule lays a hand flat on a box, curls it round
// a stick and puts the finger tips on a fruit. A finger that finds nothing hangs half closed.
//
// A hand on its way to a thing opens a little wider than that, and closes as it comes to it.

/** A finger of a hand at the T pose, in the hand's space (legs): from the wrist to its first joint, the way it
 * points when straight and the way it bends to, its bones' lengths, how far each is bent as the figure rests (rad),
 * and half its thickness. */
export interface Finger { base: ArrayLike<number>; straight: ArrayLike<number>; bends: ArrayLike<number>; lengths: ArrayLike<number>; rest: ArrayLike<number>; thick: number }
/** a hand's fingers, the thumb first */
export type Fingers = readonly Finger[];

export const FINGERS_A_HAND = 5, BONES = 3;
/** how far each joint is bent open and shut (rad), a thumb's and another finger's */
const THUMB = [ [ - 0.35, - 0.1, - 0.1 ], [ 0.75, 0.7, 1 ] ] as const, FINGER = [ [ - 0.2, 0, 0 ], [ 1.45, 1.75, 1.1 ] ] as const;
/** the share a finger that finds nothing to touch is closed by */
const IDLE = 0.5;
/** steps a finger closes in, and halvings of the one in which it touches */
const STEPS = 12, FINE = 4;
/** how much wider than it closes a hand opens on its way (rad), and the seconds in which a finger is half way */
const WIDER = 0.4, CLOSES = 0.035;

const _angle = new Float64Array( BONES ), _open = new Float64Array( BONES );

/** How near each of a finger's bones, bent so, comes to what it is to touch: the first one that touches it (-1: none). */
function touches( { base, straight, bends, lengths, thick }: Finger, from: number, gap: ( x: number, y: number, z: number ) => number ): number {

	let x = base[ 0 ], y = base[ 1 ], z = base[ 2 ], a = 0;
	for ( let k = 0; k < BONES; k ++ ) {

		a += _angle[ k ];
		const c = Math.cos( a ), s = Math.sin( a ), dx = straight[ 0 ] * c + bends[ 0 ] * s, dy = straight[ 1 ] * c + bends[ 1 ] * s, dz = straight[ 2 ] * c + bends[ 2 ] * s, l = lengths[ k ];
		if ( k >= from ) for ( const u of [ 0.5, 1 ] ) if ( gap( x + dx * l * u, y + dy * l * u, z + dz * l * u ) < thick ) return k;
		x += dx * l;
		y += dy * l;
		z += dz * l;

	}
	return - 1;

}

export class Grasp {

	/** how much further than the figure rests each joint of the left hand's fingers, and then of the right's, is bent
	 * (rad) */
	readonly bends = new Float64Array( 2 * FINGERS_A_HAND * BONES );
	private readonly rate = new Float64Array( 2 * FINGERS_A_HAND * BONES );
	private readonly to = new Float64Array( BONES );

	reset(): void {

		this.bends.fill( 0 );
		this.rate.fill( 0 );

	}

	/** The fingers of a hand that is on its way to a thing by a `share`, or lets go of it. `gap`: how far a point
	 * of the hand's space is from it (legs). `at once`: they were not shown before. */
	close( dt: number, side: number, fingers: Fingers, share: number, gap: ( ( x: number, y: number, z: number ) => number ) | null, atOnce: boolean ): void {

		const { bends, rate, to } = this;
		for ( let i = 0; i < FINGERS_A_HAND; i ++ ) {

			const finger = fingers[ i ], o = ( side * FINGERS_A_HAND + i ) * BONES, [ open, shut ] = i ? FINGER : THUMB;
			to.fill( 0 );
			if ( share > 0 && gap ) {

				this.shut( finger, open, shut, gap );
				const on = smooth( ( share - 0.6 ) / 0.4 ), near = smooth( share * 2 );
				for ( let k = 0; k < BONES; k ++ ) to[ k ] = ( Math.max( _angle[ k ] - WIDER * ( 1 - on ) / ( k + 1 ), _open[ k ] ) - finger.rest[ k ] ) * near;

			}
			for ( let k = 0; k < BONES; k ++ ) {

				bends[ o + k ] -= to[ k ];
				if ( atOnce ) bends[ o + k ] = rate[ o + k ] = 0;
				else if ( dt > 0 ) decay( bends, rate, o + k, CLOSES, dt );
				bends[ o + k ] += to[ k ];

			}

		}

	}

	// a finger's joints as it has closed on the thing, into `_angle`
	private shut( finger: Finger, open: readonly number[], shut: readonly number[], gap: ( x: number, y: number, z: number ) => number ): void {

		_open.set( open );
		const at = ( from: number, t: number ) => {

			for ( let k = from; k < BONES; k ++ ) _angle[ k ] = open[ k ] + ( shut[ k ] - open[ k ] ) * t;

		};
		let from = 0, was = 0;
		at( 0, 0 );
		for ( let n = 1; n <= STEPS && from < BONES; n ++ ) {

			at( from, n / STEPS );
			let touched = touches( finger, from, gap );
			while ( touched >= 0 ) {

				// (as far as it goes without going into it)
				let least = was, most = n / STEPS;
				for ( let i = 0; i < FINE; i ++ ) {

					const t = ( least + most ) / 2;
					at( from, t );
					if ( touches( finger, from, gap ) >= 0 ) most = t;
					else least = t;

				}
				at( from, least );
				from = touched + 1;
				if ( from >= BONES ) return;
				at( from, n / STEPS );
				touched = touches( finger, from, gap );
				was = least;

			}
			was = n / STEPS;

		}
		if ( from === 0 ) at( 0, IDLE );

	}

}
