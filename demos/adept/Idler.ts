// One who has nothing against anybody: it comes down to the ground, goes about near the other, and does there one after another all that a body does
// on its feet (packages/adept/ `ACTS`). It is how those are seen from outside, and that a mind asks for them as the keys do.
import { ACTS, STEP, newCommand, type ActName, type Command } from '../../packages/adept/index.ts';
import { room } from './arena.ts';
import type { Duel, Fighter } from './Duel.ts';

const NAMES = Object.keys( ACTS ) as ActName[];
/** how near the other it goes about (m), for how long it keeps to what has no end of its own (s), and how long it waits between (s) */
const NEAR = 3.4, KEEPS = 3.6, WAITS = 1.1;

export class Idler {

	private next = 0;
	private left = 1;
	private does: ActName | null = null;
	private to: { x: number; z: number } | null = null;

	wants( me: Fighter, duel: Duel ): Command {

		const c = newCommand(), at = me.adept.at, other = duel.other( me ).adept.at, yaw = Math.atan2( other.x - at.x, other.z - at.z );
		c.look.yaw = yaw;
		if ( me.adept.carried !== 'feet' ) {

			c.go.y = - 1;
			return c;

		}
		this.left -= STEP;
		if ( this.to ) {

			// (to a place beside the other, round about)
			const x = this.to.x - at.x, z = this.to.z - at.z, far = Math.hypot( x, z );
			if ( far < 0.5 || this.left < - 9 ) this.to = null, this.left = WAITS;
			else {

				const round = Math.atan2( x, z ) - yaw;
				c.go.x = - Math.sin( round );
				c.go.z = Math.cos( round );
				c.fast = far > 9;

			}

		} else if ( this.does ) {

			c.act = this.does;
			if ( ACTS[ this.does ].holds ? this.left <= 0 : ! me.adept.doing && this.left < KEEPS - 0.5 ) this.does = null, this.left = WAITS;

		} else if ( this.left <= 0 ) {

			if ( this.next % 2 ) {

				const round = this.next * 2.4;
				this.to = { x: other.x + Math.sin( round ) * NEAR, z: other.z + Math.cos( round ) * NEAR };
				if ( Math.abs( room.ground( this.to.x, this.to.z ) - at.y ) > 3 ) this.to = null;

			} else {

				this.does = NAMES[ this.next / 2 % NAMES.length ];
				this.left = KEEPS;

			}
			this.next ++;

		}
		return c;

	}

}
