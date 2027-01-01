// One who fights with a sword, on the ground: it comes near, cuts two or three times, holds its blade up or gets out of the way when it is cut at, and draws off again.
//
// It gives the commands a player's keys give (packages/adept/Command.ts), as Mind.ts does for who fights in the air. Its chances are drawn from its seed.
import { STEP, newCommand, type Command, type MoveName } from '../../packages/adept/index.ts';
import type { Duel, Fighter } from './Duel.ts';

/** what it does one after another, each with how often */
const ROWS: readonly ( readonly [ readonly MoveName[], number ] )[] = [
	[ [ 'slash', 'returns' ], 4 ], [ [ 'sever', 'hacks' ], 3 ], [ [ 'thrust', 'slash', 'kicks' ], 3 ], [ [ 'slash', 'returns', 'rakes' ], 2 ], [ [ 'thrust' ], 2 ], [ [ 'cleave' ], 1 ], [ [ 'hacks', 'sweeps' ], 2 ],
];
/** how it gets out of the way */
const AVOIDS: readonly MoveName[] = [ 'bends', 'ducks', 'ducksRight' ];
/** from how far off it comes in to cut, how far off it waits, and from how near on it minds the other's blade (m) */
const COMES = 3.6, WAITS = 5, MINDS = 4;

export class Fencer {

	private readonly random: () => number;
	private row: MoveName[] = [];
	private rests = 1;
	private side = 1;
	private guards = 0;
	private minded: string | null = null;

	constructor( seed: number ) {

		let s = seed * 48271 % 2147483647;
		this.random = () => ( s = s * 48271 % 2147483647 ) / 2147483647;

	}

	wants( me: Fighter, duel: Duel ): Command {

		const c = newCommand(), other = duel.other( me ), { adept } = me, at = adept.at, to = other.adept.at, far = Math.hypot( to.x - at.x, to.z - at.z ), { random } = this;
		c.look.yaw = Math.atan2( to.x - at.x, to.z - at.z );
		c.aim = other.middle;
		c.armed = c.faces = true;
		if ( adept.carried !== 'feet' ) {

			c.go.y = - 1;
			return c;

		}
		this.guards -= STEP;
		// (it sees a blow begin, and has its mind made up about that one by the time it falls)
		const { moving } = other.adept, falls = moving.name ? moving.keys.blows[ 0 ] ?? 0 : 0, comes = moving.time < falls && far < MINDS ? moving.name : null;
		if ( comes && comes !== this.minded && adept.moving.opens ) {

			const r = random();
			if ( r < 0.45 ) this.guards = falls - moving.time + 0.35;
			else if ( r < 0.65 ) c.dodge = true, c.go = { x: random() < 0.3 ? - 1 : random() < 0.5 ? 1 : 0, y: 0, z: 0 };
			else if ( r < 0.78 ) c.move = { name: AVOIDS[ Math.floor( random() * AVOIDS.length ) ], mirrored: random() < 0.5 };

		}
		this.minded = comes;
		c.guard = this.guards > 0;
		if ( c.guard || c.move || c.dodge ) return c;

		this.rests -= STEP;
		// (nobody is cut at who lies on the ground)
		if ( other.adept.lies ) this.row.length = 0, this.rests = Math.max( this.rests, 0.5 );
		if ( this.row.length ) {

			// (the next one as soon as the last lets it)
			if ( far > COMES ) c.go.z = 1, c.fast = far > 7;
			else if ( adept.moving.opens ) c.move = { name: this.row.shift()! };
			if ( ! this.row.length ) this.rests = 0.8 + 1.6 * random(), this.side = random() < 0.5 ? - 1 : 1;

		} else if ( this.rests <= 0 ) {

			let r = random() * ROWS.reduce( ( sum, [ , often ] ) => sum + often, 0 );
			this.row = [ ...( ROWS.find( ( [ , often ] ) => ( r -= often ) <= 0 ) ?? ROWS[ 0 ] )[ 0 ] ];

		} else if ( ! adept.moving.name ) {

			c.go.x = this.side * 0.5;
			c.go.z = Math.min( Math.max( ( far - WAITS ) / 2, - 0.6 ), 1 );

		}
		return c;

	}

}
