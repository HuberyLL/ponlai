// More heads than one: each on a neck of its own that grows out of the chest beside the first.
//
// They are one beast and nine wills: now they turn together to what the first one looks at, now each looks where it stands to look, a
// little after its neighbour. None goes so far from its own way that it would come through the next. A neck bears its head as the first
// one does: what the trunk does is lost along it, and a slow wave runs up it.
import type { BodyHead } from './Body.ts';
import { after, clamp, ease, facing, slerp, Spring, wander, type Turn } from './turns.ts';

/** how far a head goes from its own way when it looks as it likes, to a side and up ( rad ), and how far with the first */
const OWN = [ 0.36, 0.2 ], WITH = [ 0.75, 0.8 ];
/** the wave that runs up a neck: how far it bends it ( rad ), how often a second, and how many of it lie along the neck */
const WAVES = { wide: 0.085, often: 0.21, along: 0.6 };

interface Neck { bones: readonly number[]; yaw: Spring; pitch: Spring; roll: Spring; brisk: number; at: number }

/** How a neck lies between what it grows from and a head that keeps out of what that does. */
export const borne = ( root: Turn, level: Turn ) => ( along: number ): Turn => slerp( root, level, 0.85 * ease( 0, 1, along ) );
/** The rows of bones that are such necks. */
export const necksOf = ( { grown = [] }: BodyHead ): number[][] => grown.filter( ( { kind } ) => kind === 'neck' ).map( ( { bones } ) => bones );

export class Heads {

	private readonly necks: Neck[];
	private readonly seed: number;
	private readonly slow: number;
	private time = 0;
	private calm = 1;

	/** `rows`: the bones of each neck, its head the last; `large`: how many times as large as a tiger's the body is */
	constructor( rows: readonly ( readonly number[] )[], seed: number, large = 1 ) {

		this.seed = seed;
		this.slow = 1 / Math.sqrt( large );
		this.necks = rows.map( ( bones, k ) => ( { bones, yaw: new Spring(), pitch: new Spring(), roll: new Spring(), brisk: 0.95 + 0.3 * wander( k + 0.5, seed + 90 ), at: 0.37 * k } ) );

	}
	/** `yaw`, `pitch`: where the first head turns from straight ahead; `calm`: 1 as it stands, 0 as it runs. */
	step( dt: number, time: number, yaw: number, pitch: number, calm: number ): void {

		const { necks, slow, seed } = this;
		this.time = time;
		this.calm = calm;
		necks.forEach( ( n, k ) => {

			const minds = ease( - 0.25, 0.35, wander( 0.16 * time * slow + 7.3 * k, seed + 60 + k ) ), free = ( 0.35 + 0.65 * calm ) * ( 1 - 0.7 * minds ), t = 0.34 * time * slow + 3.1 * k;
			n.yaw.step( clamp( yaw * WITH[ 0 ], - 0.8, 0.8 ) + OWN[ 0 ] * free * wander( t, seed + 70 + k ), n.brisk * slow, dt );
			n.pitch.step( clamp( pitch * WITH[ 1 ], - 0.45, 0.45 ) + OWN[ 1 ] * free * wander( 1.2 * t, seed + 110 + k ), n.brisk * slow, dt );
			n.roll.step( 0.16 * free * wander( 0.8 * t, seed + 150 + k ), 0.8 * n.brisk * slow, dt );

		} );

	}
	/** Points their bones. `leads`: how the first neck is turned so far along it, 0 to 1 at its head; `beat`, `stir`: where in its stride the beast is, and how much of one it makes. */
	lay( bones: { point( bone: number, turn: Turn ): void }, leads: ( along: number ) => Turn, beat = 0, stir = 0 ): void {

		const { time, slow, calm } = this;
		for ( const { bones: row, yaw, pitch, roll, at } of this.necks ) row.forEach( ( b, i ) => {

			const f = ( i + 1 ) / row.length, wave = 2 * Math.PI * ( WAVES.often * time * slow - WAVES.along * f + at ), wide = WAVES.wide * Math.sin( Math.PI * f ) * ( 0.5 + 0.5 * calm );
			const nods = 0.05 * stir * f * Math.cos( 2 * Math.PI * ( 2 * beat - 0.12 * f - 0.3 * at ) );
			bones.point( b, after( leads( f ), facing( yaw.value * f + wide * Math.sin( wave ), pitch.value * f + nods + 0.7 * wide * Math.cos( 0.8 * wave ), roll.value * f ) ) );

		} );

	}

}
