// The one who fights against the player, as simply as that can be: it keeps its distance, goes round, gets out of the way or holds up a
// guard, and lets spells go.
//
// It gives the same commands that a player's keys do (packages/adept/Command.ts), and no body does more for it. A fight between two of
// them shows all of it with nobody at the keys. Its chances are drawn from its seed.
import { STEP, newCommand, type CastName, type Command, type DrawName, type MoveName, type Spell } from '../../packages/adept/index.ts';
import { room } from './arena.ts';
import type { Duel, Fighter, Flying } from './Duel.ts';

/** the spells it knows, each with how often it takes it */
const KNOWS: readonly ( readonly [ CastName, DrawName | null, Partial<Spell>, number ] )[] = [
	[ 'point', null, { time: 0.44, size: 0.3 }, 5 ], [ 'point', 'breast', { time: 0.9, size: 0.6 }, 3 ], [ 'sweep', 'hip', { time: 1, size: 0.7 }, 3 ], [ 'push', 'hip', { time: 1, size: 0.8 }, 3 ],
	[ 'raise', 'rise', { time: 1.7, size: 0.9 }, 2 ], [ 'spread', 'between', { time: 1.9, size: 1, hand: 'both' }, 2 ], [ 'lift', 'rise', { time: 1.7, size: 0.8 }, 1 ], [ 'seal', 'breast', { time: 0.85, size: 0.4 }, 1 ],
];
/** what it lets go with its whole body */
const GREAT: readonly MoveName[] = [ 'presses', 'calls', 'plants', 'slams', 'heaves' ];
/** how it sees what comes: this long before it is there (s) */
const SEES = 0.7;
/** how high it goes at most (m) */
const CEILING = 38;

export class Mind {

	private readonly random: () => number;
	private left = 0;
	private casts = 1.5;
	private side = 0;
	private high = 0;
	private far = 15;
	private fast = false;
	private ride = false;
	private guards = 0;
	private readonly seen = new Set<Flying>();
	private readonly look = { yaw: 0, pitch: 0 };
	private looked = false;

	constructor( seed: number ) {

		let s = seed * 48271 % 2147483647;
		this.random = () => ( s = s * 48271 % 2147483647 ) / 2147483647;

	}

	/** What it wants in this step. */
	wants( me: Fighter, duel: Duel ): Command {

		const c = newCommand(), other = duel.other( me ), at = me.middle, to = other.middle, way = { x: to.x - at.x, y: to.y - at.y, z: to.z - at.z }, d = Math.hypot( way.x, way.y, way.z ), { random } = this;
		this.left -= STEP;
		this.casts -= STEP;
		this.guards -= STEP;
		if ( this.left <= 0 ) this.changes( d );

		// where it looks: at the other, or past him as it flies by
		const aside = this.fast ? 9 : 0, l = Math.hypot( way.x, way.z ) || 1, x = way.x - way.z / l * this.side * aside, z = way.z + way.x / l * this.side * aside, yaw = Math.atan2( x, z ), pitch = Math.atan2( way.y + ( this.fast ? Math.min( this.high, CEILING - to.y ) : 0 ), Math.hypot( x, z ) );
		if ( ! this.looked ) Object.assign( this.look, { yaw, pitch } );
		this.looked = true;
		const k = 1 - Math.exp( - STEP * 9 );
		this.look.yaw += Math.atan2( Math.sin( yaw - this.look.yaw ), Math.cos( yaw - this.look.yaw ) ) * k;
		this.look.pitch += ( pitch - this.look.pitch ) * k;
		Object.assign( c.look, this.look );
		// (it aims at where he will be)
		const { x: sx, y: sy, z: sz } = other.adept.flight.speed, soon = Math.min( d / 50, 0.5 ) * 0.7;
		c.aim = { x: to.x + sx * soon, y: to.y + sy * soon, z: to.z + sz * soon };

		c.ride = this.ride;
		c.fast = this.fast && d > 9;
		if ( ! c.fast ) {

			c.go.x = this.side;
			c.go.z = Math.min( Math.max( ( d - this.far ) / 5, - 1 ), 1 );
			// (over him or under him, but not up and up)
			c.go.y = Math.min( Math.max( ( Math.min( to.y + this.high, CEILING ) - at.y ) / 3, - 1 ), 1 );

		}
		else c.go.z = 1;
		if ( at.y - room.ground( at.x, at.z ) < 3 ) c.go.y = 1;

		const comes = this.comes( me, duel );
		if ( comes ) {

			const r = random();
			if ( r < 0.45 ) {

				c.dodge = true;
				c.go = { x: random() < 0.5 ? - 1 : 1, y: random() * 0.6, z: 0 };

			} else if ( r < 0.8 ) this.guards = 0.7;

		}
		c.guard = this.guards > 0;
		if ( this.casts <= 0 && ! c.guard && d < 48 ) {

			// (a great one takes all of him, and the longer until the next)
			if ( d > 7 && random() < 0.3 ) c.move = { name: GREAT[ Math.floor( random() * GREAT.length ) ], mirrored: random() < 0.5 }, this.casts = 4 + 2 * random();
			else c.spell = this.takes();

		}
		return c;

	}

	private changes( d: number ): void {

		const { random } = this, r = random();
		this.left = 0.8 + 1.8 * random();
		this.side = random() < 0.25 ? 0 : random() < 0.5 ? - 1 : 1;
		this.high = - 3 + 9 * random();
		this.far = 11 + 12 * random();
		this.fast = d > 40 || r < 0.22;
		if ( random() < 0.2 ) this.ride = ! this.ride;

	}

	private takes(): Spell {

		const all = KNOWS.reduce( ( sum, [ , , , often ] ) => sum + often, 0 );
		let r = this.random() * all;
		const [ cast, draw, more ] = KNOWS.find( ( [ , , , often ] ) => ( r -= often ) <= 0 ) ?? KNOWS[ 0 ];
		// (a quick one is seldom alone)
		this.casts = draw === null && this.random() < 0.65 ? 0.8 : 2 + 2 * this.random();
		return { name: cast, cast, draw, hand: this.random() < 0.3 ? 'left' : 'right', time: 0.6, size: 0.6, ...more };

	}

	// whether something is about to be there that it had not seen
	private comes( me: Fighter, { flying }: Duel ): boolean {

		const at = me.middle;
		let fresh = false;
		for ( const f of this.seen ) if ( ! flying.includes( f ) ) this.seen.delete( f );
		for ( const f of flying ) {

			if ( f.by === me || f.waits > 0 || this.seen.has( f ) ) continue;
			const w = { x: at.x - f.at.x, y: at.y - f.at.y, z: at.z - f.at.z }, d = Math.hypot( w.x, w.y, w.z );
			if ( d > f.sends.speed * SEES || ( w.x * f.way.x + w.y * f.way.y + w.z * f.way.z ) / d < 0.85 ) continue;
			// (of many that come together it minds the first)
			fresh ||= this.seen.size === 0;
			this.seen.add( f );

		}
		return fresh;

	}

}
