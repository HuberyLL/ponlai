// Two adepts over the arena, what flies out of their hands, and what it does to the other.
//
// All that the bodies do is packages/adept's. Here is the little a page has to add to it, as a game will: which spell sends what,
// how that flies, and whom it hits. It loads without three.js, runs in the adepts' own steps and has no clock and no chance of its
// own, so the same commands give the same fight.
import { Adept, STEP, newCommand, type CastName, type Command, type MoveName, type Release, type Solids } from '../../packages/adept/index.ts';
import { J } from '../../packages/motion/index.ts';
import { arena, room } from './arena.ts';
import { BUILT, GROUND, type Vec3 as Vec } from '../../packages/camera/index.ts';

export type Kind = 'sword' | 'ball' | 'wave' | 'bell';
/** what a spell sends out: how many of what, from where, how fast they go (m/s), how soon they come round to whom they are sent at (rad/s), how hard they push
 * (m/s) and how thick they are (m). None: they go round who sent them */
interface Sends { kind: Kind; count: number; from: 'hand' | 'behind' | 'sky' | 'round'; speed: number; seeks: number; power: number; thick: number }
const SENDS: Readonly<Record<CastName, Sends>> = {
	point: { kind: 'sword', count: 1, from: 'hand', speed: 55, seeks: 2.4, power: 7, thick: 0.2 },
	push: { kind: 'ball', count: 1, from: 'hand', speed: 32, seeks: 1.3, power: 15, thick: 0.5 },
	raise: { kind: 'sword', count: 9, from: 'sky', speed: 48, seeks: 0.9, power: 10, thick: 0.25 },
	spread: { kind: 'sword', count: 12, from: 'behind', speed: 46, seeks: 3.2, power: 6, thick: 0.2 },
	lift: { kind: 'bell', count: 1, from: 'hand', speed: 26, seeks: 2.2, power: 18, thick: 1.1 },
	seal: { kind: 'sword', count: 8, from: 'round', speed: 0, seeks: 0, power: 0, thick: 0 },
	sweep: { kind: 'wave', count: 1, from: 'hand', speed: 42, seeks: 0, power: 12, thick: 1.3 },
};
/** what a blow of the whole body sends out: as which spell, how great, and out of which hand (without one: the right; `both`: from between them). The great ones do nothing else; a light one
 * hits whom it reaches, and sends it only at who is farther off */
const SENT: Partial<Record<MoveName, { cast: CastName; size: number; hand?: 'left' | 'both'; great?: true }>> = {
	presses: { cast: 'push', size: 1.5, great: true }, heaves: { cast: 'sweep', size: 1.3, hand: 'both', great: true }, plants: { cast: 'spread', size: 1, hand: 'both', great: true }, slams: { cast: 'raise', size: 1, hand: 'both', great: true },
	calls: { cast: 'raise', size: 0.9, great: true },
	dots: { cast: 'point', size: 0.35 }, palms: { cast: 'push', size: 0.35, hand: 'left' }, shoves: { cast: 'push', size: 0.5, hand: 'left' }, flicks: { cast: 'sweep', size: 0.3 },
	lifts: { cast: 'point', size: 0.7 },
};
/** which blows of a blade or a leg throw who is hit by them, and with how much (m/s); the others do by LIGHT. How far a blade and a leg reach (m), and how far round before him (rad) */
const HEAVY: Partial<Record<MoveName, number>> = { cleave: 13, sweeps: 12, kicks: 9.5 }, LIGHT = 6.2, REACHES = { blade: 2.3, leg: 1.5 }, ROUND_HIM = 1.1;
/** from how far off on a cut sends its edge on (m) */
const SENT_FROM = 4;
/** how long what goes round one stays (s), and how long nothing throws one who was just thrown (s) */
const ROUND = 6, SPARED = 1.4, LIES = 4;
/** how long all stands still as a blade or a foot lands, a light blow and a heavy one (s) */
const HALTS = [ 0.05, 0.1 ] as const;
/** how soon before a blow is there a guard has to go up to turn it back on who sent it (s), and how long all stands still by that */
const TURNS_BACK = 0.24, TURNED = 0.11;
/** how slowly all goes for a moment (of its pace) as someone gets out of the way at the last one, and how long that is (s, by the clock on the wall) */
const LINGERS = { pace: 0.3, lasts: 0.55 } as const;
/** the push that counts as a heavy blow for who shows it (m/s) */
const HEAVIEST = 15;
/** how near the middles of two come to each other (m) */
const APART = 0.85;
/** how long a blade takes to come into the hand, or go (s) */
const DRAWS = 0.22;
/** what a blow takes of one's strength, a light one and a heavy one, how much of it is left at the least, and how much comes back in a second as one sits (of 1) */
const TAKES = [ 0.03, 0.12 ], LEAST = 0.05, MENDS = 0.06;
/** how much of its push a spell has that is nothing yet, and how much more the greater it is */
const SMALL = [ 0.15, 0.75 ] as const;

export interface Flying {
	kind: Kind; by: Fighter; at: Vec; was: Vec; way: Vec; size: number;
	/** how great the spell is that sent it (Spell.size) */
	great: number;
	/** seconds until it sets off, and since */
	waits: number; age: number;
	sends: Sends; to: Fighter | null;
	/** where it hangs until then, from who sent it, in their own space */
	hangs: Vec | null;
}
export interface Burst { at: Vec; age: number; size: number }
/** what somebody has just done, or what was done to them, for who shows it: how great it was (of a great spell, of a heavy blow) */
export interface Told { what: 'let go' | 'hit' | 'stopped' | 'turned back' | 'missed'; on: Fighter; hard: number }

const middle = ( { adept }: Fighter ): Vec => adept.point( J.spine );
const less = ( a: Vec, b: Vec ): Vec => ( { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z } ), long = ( { x, y, z }: Vec ) => Math.hypot( x, y, z );

// whether what comes so comes from before it
const faces = ( { adept: { turn } }: Fighter, way: Vec ): boolean => - ( way.x * Math.sin( turn ) + way.z * Math.cos( turn ) ) > - 0.2;

export class Fighter {

	readonly adept: Adept;
	command: Command = newCommand();
	/** how often it was hit, and thrown */
	hits = 0;
	/** how much of its strength it has (0 to 1): nobody dies of it here, but it is seen as he sits */
	health = 1;
	/** how long what goes round it still does (s) */
	warded = 0;
	spared = 0;
	/** how long its guard is up (s) */
	guards = 0;
	/** how much of the blade is in its hand (0 to 1) */
	drawn = 0;

	constructor( adept: Adept ) { this.adept = adept; }

	get middle(): Vec { return middle( this ); }

}

export class Duel {

	readonly fighters: readonly [ Fighter, Fighter ];
	readonly flying: Flying[] = [];
	readonly bursts: Burst[] = [];
	time = 0;
	/** what happened since somebody last looked, who empties it */
	readonly told: Told[] = [];
	// how long all of it still stands (s), and how long it goes slowly yet
	private halts = 0;
	private lingers = 0;

	// the arena, and the other in it: nobody goes through anybody
	private readonly rooms: readonly Solids[];

	constructor( a: Adept, b: Adept ) {

		this.fighters = [ new Fighter( a ), new Fighter( b ) ];
		this.rooms = [ b, a ].map( ( other ) => ( { ground: room.ground, clear( at: Vec, radius: number ) {

			const x = at.x - other.at.x, z = at.z - other.at.z, far = Math.hypot( x, z );
			if ( far < APART && far > 1e-6 && Math.abs( at.y - other.at.y - 0.9 ) < 1.7 ) at.x += x * ( APART / far - 1 ), at.z += z * ( APART / far - 1 );
			room.clear( at, radius );

		} } ) );

	}

	other( of: Fighter ): Fighter { return this.fighters[ of === this.fighters[ 0 ] ? 1 : 0 ]; }

	begin( places: readonly ( Vec & { turn: number } )[] ): void {

		this.time = this.halts = this.lingers = this.flying.length = this.bursts.length = this.told.length = 0;
		this.fighters.forEach( ( f, i ) => {

			f.command = { ...newCommand(), look: { yaw: places[ i ].turn, pitch: 0 } };
			f.hits = f.warded = f.spared = f.drawn = f.guards = 0;
			f.health = 1;
			f.adept.hurt = 0;
			f.adept.place( places[ i ], places[ i ].turn, room );

		} );

	}

	/** How fast all goes, of its usual pace, as `dt` goes by on the wall (s). */
	pace( dt: number ): number {

		this.lingers = Math.max( this.lingers - dt, 0 );
		return this.lingers > 0 ? LINGERS.pace : 1;

	}

	step(): void {

		// (a blade that lands stays for a moment in what it has hit, and all of it with it: the eye has the time to see that it did)
		this.halts -= STEP;
		if ( this.halts > 0 ) return;
		this.time += STEP;
		for ( const f of this.fighters ) {

			if ( f.adept.carried === 'seat' ) f.health = Math.min( f.health + MENDS * STEP, 1 );
			f.adept.hurt = 1 - f.health;
			f.adept.step( f.command, this.rooms[ this.fighters.indexOf( f ) ] );
			f.warded = Math.max( f.warded - STEP, 0 );
			f.spared = Math.max( f.spared - STEP, 0 );
			f.guards = f.command.guard ? f.guards + STEP : 0;
			f.drawn = Math.min( Math.max( f.drawn + ( f.adept.armed ? STEP : - STEP ) / DRAWS, 0 ), 1 );
			if ( f.adept.release ) this.send( f, f.adept.release );
			if ( f.adept.blow ) this.blows( f, f.adept.blow.name );

		}
		for ( let i = this.flying.length - 1; i >= 0; i -- ) if ( ! this.flies( this.flying[ i ] ) ) this.flying.splice( i, 1 );
		for ( let i = this.bursts.length - 1; i >= 0; i -- ) if ( ( this.bursts[ i ].age += STEP ) > 0.5 ) this.bursts.splice( i, 1 );

	}

	// What a blow of the whole body does: a great spell leaves him, a blade or a foot hits whom it reaches, and a blade sends its edge on past that.
	private blows( by: Fighter, name: MoveName ): void {

		const { adept, command: { aim, look } } = by, sent = SENT[ name ], other = this.other( by ), blade = adept.armed;
		const hands = [ adept.point( J.leftHand ), adept.point( J.rightHand ) ], [ l, r ] = hands, from = sent?.hand === 'both' ? { x: ( l.x + r.x ) / 2, y: ( l.y + r.y ) / 2, z: ( l.z + r.z ) / 2 } : blade ? adept.tip() : sent?.hand ? l : r;
		const w = aim ? less( aim, from ) : { x: Math.sin( look.yaw ), y: Math.tan( look.pitch ), z: Math.cos( look.yaw ) }, far = long( w ) || 1, way = { x: w.x / far, y: w.y / far, z: w.z / far };
		const sends = ( cast: CastName, size: number ) => this.send( by, { spell: { name, cast, draw: null, hand: 'right', time: 0, size }, from, way, side: - 1 } );
		if ( sent?.great ) {

			sends( sent.cast, sent.size );
			return;

		}
		const to = less( other.middle, by.middle ), d = Math.hypot( to.x, to.z ), round = Math.atan2( to.x, to.z ) - adept.turn;
		if ( d < ( blade ? REACHES.blade : REACHES.leg ) && Math.abs( to.y ) < 1.4 && ! other.adept.lies && Math.abs( Math.atan2( Math.sin( round ), Math.cos( round ) ) ) < ROUND_HIM ) {

			if ( other.adept.untouched ) {

				this.misses( other );
				return;

			}
			const way = { x: to.x / d, y: 0, z: to.z / d };
			this.hits( way, HEAVY[ name ] ?? LIGHT, other, { ...other.middle }, 0.35 );
			this.halts = HEAVY[ name ] ? HALTS[ 1 ] : HALTS[ 0 ];

		} else if ( blade && d > SENT_FROM ) sends( name === 'thrust' ? 'point' : 'sweep', HEAVY[ name ] ? 1 : 0.4 );
		else if ( sent ) sends( sent.cast, sent.size );

	}

	private send( by: Fighter, { spell, from, way }: Release ): void {

		const sends = SENDS[ spell.cast ], other = this.other( by ), { aim } = by.command, size = 0.75 + 0.5 * spell.size;
		this.told.push( { what: 'let go', on: by, hard: spell.size } );
		if ( sends.from === 'round' ) {

			by.warded = ROUND;
			return;

		}
		// (it goes after the other if that is whom it was sent at)
		const o = other.middle, to = aim && long( less( aim, o ) ) < 3 ? other : null;
		for ( let i = 0; i < sends.count; i ++ ) {

			const one: Flying = { kind: sends.kind, by, at: { ...from }, was: { ...from }, way: { ...way }, size, great: spell.size, waits: 0, age: 0, sends, to, hangs: null };
			if ( sends.from === 'behind' ) {

				// (a fan of them behind the shoulders)
				const a = ( i / ( sends.count - 1 ) - 0.5 ) * 2.7;
				one.hangs = { x: Math.sin( a ) * 1.9, y: 1.25 + Math.cos( a ) * 1.5, z: - 0.9 };
				one.waits = 0.25 + 0.07 * ( ( i * 5 ) % sends.count );

			} else if ( sends.from === 'sky' ) {

				// (over the other's head, one after another)
				const a = i * 2.39996, r = 0.7 * Math.sqrt( i ), under = aim ?? { x: from.x + way.x * 25, y: from.y + way.y * 25, z: from.z + way.z * 25 };
				one.at = { x: under.x + Math.sin( a ) * r, y: under.y + 17 + i * 0.5, z: under.z + Math.cos( a ) * r };
				one.was = { ...one.at };
				one.way = { x: 0, y: - 1, z: 0 };
				one.waits = 0.12 + 0.06 * i;

			}
			this.flying.push( one );

		}

	}

	// one step of what flies; whether it goes on
	private flies( f: Flying ): boolean {

		const { sends, at, way, to } = f;
		Object.assign( f.was, at );
		if ( f.waits > 0 ) {

			f.waits -= STEP;
			if ( f.hangs ) {

				const { at: a, turn } = f.by.adept, s = Math.sin( turn ), c = Math.cos( turn ), { x, y, z } = f.hangs;
				at.x = a.x + x * c + z * s;
				at.y = a.y + y;
				at.z = a.z - x * s + z * c;
				if ( f.age === 0 && f.waits > 0.2 ) f.was = { ...at };
				const aim = to ? to.middle : f.by.command.aim, w = aim ? less( aim, at ) : { x: s, y: 0, z: c }, l = long( w ) || 1;
				Object.assign( way, { x: w.x / l, y: w.y / l, z: w.z / l } );

			}
			return true;

		}
		f.age += STEP;
		if ( to && sends.seeks > 0 && f.age < 1.6 ) {

			const w = less( to.middle, at ), l = long( w ) || 1, on = ( way.x * w.x + way.y * w.y + way.z * w.z ) / l;
			// (what has gone by does not come back)
			if ( on > 0.2 ) {

				const k = Math.min( sends.seeks * STEP / Math.max( Math.acos( Math.min( on, 1 ) ), 1e-3 ), 1 );
				way.x += ( w.x / l - way.x ) * k;
				way.y += ( w.y / l - way.y ) * k;
				way.z += ( w.z / l - way.z ) * k;
				const n = long( way );
				way.x /= n;
				way.y /= n;
				way.z /= n;

			}

		}
		const pace = sends.speed * Math.min( 0.35 + f.age * 4, 1 ) * STEP;
		at.x += way.x * pace;
		at.y += way.y * pace;
		at.z += way.z * pace;
		if ( f.age > 2.4 ) return false;
		const other = this.other( f.by );
		if ( this.near( other, at ) < sends.thick * f.size + 0.28 ) {

			// (who slips out of the way has it go by; and who puts his guard up as it is there sends it back)
			if ( other.adept.untouched ) {

				this.misses( other );
				f.to = null;

			} else if ( other.command.guard && other.guards < TURNS_BACK && faces( other, way ) ) {

				this.turnsBack( f, other );
				return true;

			} else {

				this.strikes( f, other );
				return false;

			}

		}
		if ( arena.distance( at, GROUND | BUILT ) < 0.1 ) {

			this.bursts.push( { at: { ...at }, age: 0, size: 0.5 * sends.thick + 0.1 } );
			return false;

		}
		return true;

	}

	// how far a point is from a body, taken as a line from its feet to its head
	private near( { adept }: Fighter, p: Vec ): number {

		const head = adept.point( J.head ), hips = adept.point( J.hips ), feet = { x: 2 * hips.x - head.x, y: 2 * hips.y - head.y, z: 2 * hips.z - head.z }, d = less( head, feet ), q = less( p, feet );
		const t = Math.min( Math.max( ( q.x * d.x + q.y * d.y + q.z * d.z ) / ( d.x ** 2 + d.y ** 2 + d.z ** 2 ), 0 ), 1 );
		return long( less( q, { x: d.x * t, y: d.y * t, z: d.z * t } ) );

	}

	// It goes by, and time lingers for him: once for all that comes together.
	private misses( who: Fighter ): void {

		if ( this.lingers > 0 ) return;
		this.lingers = LINGERS.lasts;
		this.told.push( { what: 'missed', on: who, hard: 0 } );

	}

	private turnsBack( f: Flying, by: Fighter ): void {

		const { middle } = f.by, w = less( middle, f.at ), l = long( w ) || 1;
		this.bursts.push( { at: { ...f.at }, age: 0, size: 0.6 } );
		Object.assign( f, { by, to: this.other( by ), age: 0.1 } );
		Object.assign( f.way, { x: w.x / l, y: w.y / l, z: w.z / l } );
		this.halts = TURNED;
		this.told.push( { what: 'turned back', on: by, hard: 1 } );

	}

	// (a small spell is thrown one after another and only has whom it hits give way: who lay down from each would do nothing else)
	private strikes( { at, way, sends, size, great }: Flying, on: Fighter ): void { this.hits( way, sends.power * size * Math.min( SMALL[ 0 ] + SMALL[ 1 ] * great, 1 ), on, at, sends.thick ); }

	private hits( way: Vec, power: number, on: Fighter, at: Vec, thick: number ): void {

		const { adept } = on, wards = on.warded > 0 || adept.guarded > 0.5 && faces( on, way );
		this.bursts.push( { at: { ...at }, age: 0, size: ( wards ? 0.7 : 1 ) * ( 0.7 * thick + 0.15 ) } );
		if ( ! wards ) on.hits ++;
		const light = wards || on.spared > 0, push = light ? Math.min( power * 0.4, 5 ) : power;
		this.told.push( { what: wards ? 'stopped' : 'hit', on, hard: push / HEAVIEST } );
		// (all stands still for it, as long as it was hard)
		if ( ! wards ) this.halts = Math.max( this.halts, light ? HALTS[ 0 ] * 0.7 : HALTS[ 0 ] );
		if ( ! wards ) on.health = Math.max( on.health - TAKES[ light ? 0 : 1 ], LEAST );
		adept.strike( { x: way.x * push, y: way.y * push + ( light ? 0 : 1.5 ), z: way.z * push } );
		if ( ! light && ( adept.carried === 'struck' || adept.moving.name === 'fallsBack' || adept.moving.name === 'fallsAhead' ) ) on.spared = adept.carried === 'struck' ? SPARED : LIES;

	}

}
