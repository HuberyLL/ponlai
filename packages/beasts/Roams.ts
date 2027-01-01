// What a beast does left to itself: it stands and looks about, walks over to somewhere, now and then trots or
// runs, and keeps out of the way of others.
//
// All of it follows from its seed and the time it has lived, so the same beast goes the same way again.
import type { Bearing } from './Bearing.ts';
import type { GroundAt } from './FourLegs.ts';
import type { Wish } from './Goer.ts';
import type { Heeds } from './Haunt.ts';
import { Stares, type Passer } from './Passers.ts';
import { angle, chances, mix } from './turns.ts';

export interface Range {
	/** the middle of where it lives, and how far it strays from there ( m ) */
	x: number;
	z: number;
	far: number;
	/** its speeds: walking, trotting, running ( m/s ) */
	speeds: readonly [ number, number, number ];
	/** how high its eyes are ( m ) */
	eyes: number;
	ground: GroundAt;
}

interface At { x: number; z: number; heading: number; speed: number }

export class Roams {

	private readonly range: Range;
	private readonly heeds: Heeds;
	private readonly bears: Bearing;
	private readonly dice: () => number;
	/** how long it still stands ( s ), and where it goes after that and how fast */
	private rests = 2;
	private goal: { x: number; z: number; speed: number } | null = null;
	/** how long it still tries to get there ( s ) */
	private tries = 0;
	private look: [ number, number, number ] | null = null;
	/** whether it has its eyes on somebody now, and on whom */
	private minds = false;
	private readonly stares = new Stares();

	/** `heeds`: how it gets past what stands there, and past the others; `bears`: how it bears itself */
	constructor( range: Range, seed: number, heeds: Heeds, bears: Bearing ) { this.range = range; this.heeds = heeds; this.bears = bears; this.dice = chances( seed ); }

	step( dt: number, at: At, others: readonly Passer[] = [] ): Wish {

		const { dice, range, heeds, bears } = this, here = range.ground( at.x, at.z ) + range.eyes, eyes = this.stares.at( [ at.x, here, at.z ], others, 0.5 * range.far, this.minds && at.speed < 1.2 * range.speeds[ 1 ] );
		if ( ! this.goal ) {

			this.rests -= dt;
			if ( this.rests > 0 ) return { heading: at.heading, speed: 0, look: eyes ?? this.look };
			// (of a few places the first where it can stand)
			let x = at.x, z = at.z;
			for ( let k = 0; k < 8; k ++ ) {

				const way = dice() * 2 * Math.PI, far = range.far * Math.sqrt( dice() );
				x = range.x + Math.sin( way ) * far;
				z = range.z + Math.cos( way ) * far;
				if ( heeds.free( at, x, z, others ) ) break;

			}
			const how = dice(), speed = range.speeds[ how < bears.walks ? 0 : how < bears.trots ? 1 : 2 ] * mix( 0.9, 1.1, dice() );
			this.goal = { x, z, speed };
			this.tries = 6 + 2.5 * Math.hypot( x - at.x, z - at.z ) / speed;
			this.look = null;

		}
		const dx = this.goal.x - at.x, dz = this.goal.z - at.z, left = Math.hypot( dx, dz );
		const heading = Math.atan2( dx, dz );
		this.tries -= dt;
		// ( it is there, or passes it by as near as it can turn, or has had enough )
		if ( this.tries < 0 || left < 0.6 + 0.25 * at.speed || left < 3 + at.speed && Math.abs( angle( heading - at.heading ) ) > 1.4 ) {

			this.goal = null;
			// (after a run it often goes on to somewhere else at once)
			this.rests = dice() < 0.3 / bears.rests ? 0 : mix( 2, 9, dice() ) * bears.rests;
			this.minds = dice() < bears.stares;
			// ( as far off as it is large, and about as high as its own eyes )
			const way = at.heading + 1.2 * bears.wide * mix( - 1, 1, dice() ), off = 8 * range.eyes;
			this.look = dice() < 0.5 ? [ at.x + Math.sin( way ) * off, here + off * ( bears.over + mix( - 0.06, 0.04, dice() ) ), at.z + Math.cos( way ) * off ] : null;
			return { heading: at.heading, speed: 0, look: this.look };

		}
		const wants = Math.min( this.goal.speed, Math.max( range.speeds[ 0 ] * 0.7, Math.sqrt( 2 * 2.6 * left ) ) ), past = heeds.past( dt, at, heading, wants, others );
		if ( ! past ) {

			this.goal = null;
			this.rests = mix( 0.5, 2, dice() );
			return { heading: at.heading, speed: 0 };

		}
		return { heading: past.heading, speed: Math.min( wants, past.most ), look: eyes };

	}

}
