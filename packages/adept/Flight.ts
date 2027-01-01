import type { Command, Vec } from './Command.ts';
import { DEG, clamp, mix, smooth } from './Hands.ts';
import { PACES } from './Poses.ts';
import { Spring } from './Spring.ts';

// How a body goes through the air: where it is, how fast it goes, which way it faces and how it leans.
//
// This is all a player steers. What the limbs do is read off it (Adept.ts), so whatever is asked for looks like something a body does
// that has a weight.
//
// Hanging in the air it goes any way as it looks, at a run's pace, and stops at once. As fast as it can, it goes the way it is sent just so, whichever
// that is as it looks: ahead, aside or back. It is pushed there by so much and no more, so a little off its way it comes round in a bend, without losing its
// pace, and lies into that as whatever flies does: the lift that holds it up is tilted until it carries it round. The more it is to turn back, the more it stops
// itself first: it draws itself up, comes about, and is off again.
//
// It leans by its acceleration, as whoever stands on something that sets off does, and by its pace. The faster, the more it lies along
// its way, until it is stretched out on it, head first, whether that goes up or down.

/** where a body goes: how high the ground is, and what puts it out of what is solid */
export interface Solids { ground( x: number, z: number ): number; clear( at: Vec, radius: number ): void }

const GRAVITY = 9.81;
/** metres a second: hanging in the air, up and down, as fast as it can; and on something it stands on */
export const PACE = { hover: 7.5, rise: 6, fast: 28, ride: 14, ridden: 38, dodge: 19 } as const;
/** how soon it goes as it is asked to (s), how hard it is pushed for that at most (m/s²): along, to a hang, as fast as it can, aside; and how soon it is pushed so (s) */
const SOON = 0.14, PUSH = 22, BRAKE = 32, SURGE = 26, DART = 110, BEGINS = 0.05;
/** as fast as it can: how soon it has the way and the pace it is to (s), how soon it comes round at most (rad/s), how hard it stops itself for a bend and to turn back (m/s²),
 * how soon it is pushed so (s), and how much sooner than it goes another way it faces that (s) */
const HAS = 0.2, ROUND = 2.5, STOPS = [ 9, 46 ] as const, SURGES = 0.09, LEADS = 0.3;
/** how much up or down there is in the way of who is sent there as fast as it can, and how steep that is at the most (rad) */
const CLIMBS = 0.75, STEEPEST = 1.35;
/** how hard it is turned at most (rad/s²) */
const SPINS = 60;
/** how long it darts aside (s), and rolls over as it does so in full flight (who stands on something does not) */
const DARTS = 0.34, ROLLS = 0.85;
/** whoever comes down on purpose comes down on his feet: how fast he is at the ground (m/s), as one is who has jumped a little, and how hard he stops himself for
 * that (m/s²) */
const SETTLES = 1.6, LIGHTLY = 9;
/** and how hard he does so who is about to fly into it, whatever he is at (m/s²), and how high over it he is to be no faster than the other (m) */
const PULLS = 60, LAST = 0.1;
/** and from how high over the ground on he slows down to what he can run (m): who comes down, and who only goes along over it */
const NEAR = 3, SKIMS = 0.2;
/** an easy run; and how fast he may go at the most to come down on his feet and run on, ahead and any other way: they stop him from there on (m/s) */
const EASY = 2.8, RUNS_ON = [ 2.6, 4.7 ] as const;
/** how soon he is to be so slow who comes down (s), how hard he is held up for it to take that long (m/s²), and how high he is as he begins to (m, and so many
 * seconds of his way) */
const SLOWS_BY = 0.16, HOLDS_UP = 60, FLARES = [ 1.6, 0.19 ] as const;
/** how far from its feet the middle of it is (m) */
const MIDDLE = 0.9;

/** how far it is tilted at the most into a bend, standing on something and lying along its way, and with a push from the side and from before or behind (rad): a body
 * that flew as steep as it is pushed round would be thrown about by every key */
const BANKS = { ride: 0.3, fast: 0.55 } as const, LEANS = { aside: 0.2, ahead: 0.42, ride: 0.24 } as const;
const upTo = ( x: number, most: number ): number => most * Math.tanh( x / most );

const AXES = [ 'x', 'y', 'z' ] as const;

export const wrap = ( a: number ): number => Math.atan2( Math.sin( a ), Math.cos( a ) );

/** how much of the way to lying flat along its way a body goes that flies as fast as it can (all of it, and it is only a pair of soles to whoever
 * follows it) */
const LIES = 0.8;

/** How fast one goes down who comes down on his feet, so high over the ground (m/s). */
const settling = ( high: number ): number => - SETTLES - Math.sqrt( 2 * LIGHTLY * Math.max( high, 0 ) );
/** And at the most, whoever it is: he stops as hard as he can first, and is as light at the end. */
const stopping = ( high: number ): number => high < LAST ? settling( high ) : - Math.sqrt( settling( LAST ) ** 2 + 2 * PULLS * ( high - LAST ) );

export class Flight {

	/** where its feet are as it stands upright (m) */
	readonly at: Vec = { x: 0, y: 0, z: 0 };
	readonly speed: Vec = { x: 0, y: 0, z: 0 };
	/** round from +z toward +x; and which way it turns to while nothing it wants counts */
	heading = 0;
	faces = 0;
	/** how much of it goes as fast as it can, and how much of it is stretched out along its way (0 to 1) */
	surge = 0;
	along = 0;
	// how fast it goes, as the body has it by now (m/s): who darts aside is another way at a stroke, and nobody stretches out or draws himself up so soon
	private readonly paced = new Spring( 1, 8, 1 );
	/** how it leans: to its left and ahead (rad); how it is tilted into its turn, to the left; how far it has rolled over */
	readonly lean = new Spring( 2, 7.5, 0.88 );
	readonly bank = new Spring( 1, 6, 0.92 );
	rolled = 0;
	/** how it is pushed: to its left, up, ahead (m/s²), softened as flesh does */
	readonly pushed = new Spring( 3, 20, 1 );
	/** how soon it comes round (rad/s) */
	turning = 0;
	/** how hard it pushes itself (m/s²), and the way it is sent */
	private readonly force: Vec = { x: 0, y: 0, z: 0 };
	private readonly way: Vec = { x: 0, y: 0, z: 1 };
	private darts = 0;
	private rolls = 0;
	private rollSide = 1;
	private readonly dart: Vec = { x: 0, y: 0, z: 0 };
	private seeks = false;

	place( at: Vec, heading: number, speed: Vec = { x: 0, y: 0, z: 0 }, turning = 0 ): void {

		Object.assign( this.at, at );
		Object.assign( this.speed, speed );
		this.heading = this.faces = heading;
		this.turning = turning;
		this.surge = this.along = this.darts = this.rolls = this.rolled = 0;
		this.lean.reset( 0, 0 );
		this.bank.reset( 0 );
		this.pushed.reset( 0, 0, 0 );
		this.paced.reset( this.pace );
		Object.assign( this.force, { x: 0, y: 0, z: 0 } );
		this.seeks = false;

	}

	/** How fast it is to go on its feet the way it goes, as it faces: nobody runs back or aside as fast as ahead (m/s). `fast`: it is to run on. Who is not
	 * comes down at an easy run, and falls into a walk from that. */
	afoot( fast: boolean ): number {

		const { speed: { x, z }, heading } = this, flat = Math.hypot( x, z ), run = fast ? PACES.run : EASY;
		return flat < 0.1 ? run : PACES.walk + ( run - PACES.walk ) * smooth( ( x * Math.sin( heading ) + z * Math.cos( heading ) ) / flat );

	}

	/** How fast he may be at the most as his feet come to the ground, the way he goes, as he faces (m/s). */
	get landing(): number {

		const { speed: { x, z }, heading } = this, flat = Math.hypot( x, z );
		return flat < 0.1 ? RUNS_ON[ 1 ] : mix( RUNS_ON[ 0 ], RUNS_ON[ 1 ], smooth( ( ( x * Math.sin( heading ) + z * Math.cos( heading ) ) / flat - 0.3 ) / 0.5 ) );

	}

	/** And from how high on he has to begin to slow down for that (m). */
	get flares(): number { return FLARES[ 0 ] + FLARES[ 1 ] * this.pace; }

	/** One step down to a ground so high, to be there in so many seconds and then so fast (m/s), of who puts his feet down already. */
	settle( dt: number, floor: number, until: number, fast: number ): void {

		const { at, speed } = this, high = at.y - floor;
		if ( until > dt * 2 ) speed.y += ( ( 2 * fast - 4 * speed.y ) / until - 6 * high / until ** 2 ) * dt;
		else speed.y = - high / Math.max( until, dt );
		at.y = Math.max( at.y + speed.y * dt, floor );

	}

	/** which way over the ground it is sent, or goes (rad) */
	get goesTo(): number { return this.surge > 0 ? Math.atan2( this.way.x, this.way.z ) : Math.atan2( this.speed.x, this.speed.z ); }
	get pace(): number { return Math.hypot( this.speed.x, this.speed.y, this.speed.z ); }
	get darting(): boolean { return this.darts > 0; }

	/** Something strikes it: it goes on by that. `thrown`: and no longer the way it went. */
	struck( by: Vec, thrown: boolean ): void {

		const { speed } = this;
		speed.x += by.x;
		speed.y += by.y;
		speed.z += by.z;
		if ( ! thrown ) return;
		this.surge = 0;
		Object.assign( this.force, { x: 0, y: 0, z: 0 } );

	}

	/** One step. `faces`: it turns to where it looks (else only when that is far round). `helpless`: nothing it wants counts. `still`:
	 * it goes nowhere, and does not turn but for `faces`. `upright`: how little it lies down, for one whose hands are at something.
	 * `lands`: it comes down to run on. */
	step( dt: number, { go, look, fast, dodge }: Command, room: Solids, { ride = false, faces = false, helpless = false, still = false, upright = 0, lands = false } = {} ): void {

		const { at, speed, way } = this, was = { ...speed }, full = fast && ! helpless && ! still && ! lands, s = Math.sin( look.yaw ), c = Math.cos( look.yaw );
		if ( dodge && ! helpless && ! still && this.darts <= 0 ) {

			// (the way it goes, or back from what it looks at)
			const l = Math.hypot( go.x, go.y, go.z ), x = l ? go.x / l : 0, y = l ? go.y / l : 0, z = l ? go.z / l : - 1;
			this.darts = DARTS;
			Object.assign( this.force, { x: 0, y: 0, z: 0 } );
			this.dart.x = - x * c + z * s;
			this.dart.y = y;
			this.dart.z = x * s + z * c;
			if ( this.surge > 0.6 && x !== 0 && ! ride ) {

				this.rolls = ROLLS;
				this.rollSide = - Math.sign( x );

			}

		}
		this.darts = Math.max( this.darts - dt, 0 );
		if ( full ) {

			this.surge = Math.min( this.surge + dt / 0.6, 1 );
			this.sent( go, look, Math.asin( clamp( stopping( at.y - room.ground( at.x, at.z ) ) / Math.max( this.pace, 1 ), - 1, 0 ) ) );
			// (what it lacks along the way it goes, and across that: it is pushed there no harder than carries it round so soon)
			const pace = this.pace, top = ride ? PACE.ridden : PACE.fast, e = pace > 1 ? { x: speed.x / pace, y: speed.y / pace, z: speed.z / pace } : way, on = way.x * e.x + way.y * e.y + way.z * e.z;
			const along = clamp( ( top * on - pace ) / HAS, - mix( STOPS[ 0 ], STOPS[ 1 ], smooth( - on * 1.5 ) ), SURGE ), most = Math.max( pace * ROUND, SURGE ), a = { x: 0, y: 0, z: 0 };
			for ( const k of AXES ) a[ k ] = ( way[ k ] - e[ k ] * on ) * top / HAS;
			const across = Math.hypot( a.x, a.y, a.z ), by = across > most ? most / across : 1;
			for ( const k of AXES ) a[ k ] = a[ k ] * by + e[ k ] * along;
			this.pushes( a, SURGES, dt );
			if ( this.darts > 0 ) this.push( this.dart, PACE.dodge * 0.7, DART * 0.6, dt, true );

		} else {

			this.surge = Math.max( this.surge - dt / 0.5, 0 );
			// (who comes down reckons with how high he will be by the time he has done as he wants to)
			const comes = go.y < 0 && ! ride, high = Math.max( at.y - room.ground( at.x, at.z ) + speed.y * SOON, 0 ), most = ride ? PACE.ride : PACE.hover, afoot = this.afoot( lands ), pace = ride || go.y > 0 ? most : afoot + ( most - afoot ) * smooth( high / ( comes ? NEAR : SKIMS ) ), wish = helpless || still ? { x: 0, y: 0, z: 0 } : { x: ( - go.x * c + go.z * s ) * pace, y: comes ? Math.max( go.y * PACE.rise, settling( high ) ) : go.y * PACE.rise, z: ( go.x * s + go.z * c ) * pace };
			const l = Math.hypot( go.x, go.z );
			if ( l > 1 ) wish.x /= l, wish.z /= l;
			// (he is no sooner at the ground than he is slow enough for it: he rears up, and it carries him so far)
			const over = Math.max( Math.hypot( speed.x, speed.z ) - this.landing, 0 ), lasts = over / BRAKE;
			if ( comes && lasts > 0 && high < this.flares ) wish.y = Math.max( wish.y, - high / ( lasts + SLOWS_BY ) );
			if ( this.darts > 0 ) this.push( this.dart, PACE.dodge, DART, dt, false );
			else if ( helpless ) for ( const k of AXES ) speed[ k ] *= Math.exp( - 2.1 * dt );
			else {

				// (what holds him up does not take from what stops him)
				const dx = wish.x - speed.x, dy = wish.y - speed.y, dz = wish.z - speed.z, flares = comes && high < this.flares, d = Math.hypot( dx, flares ? 0 : dy, dz ), faster = flares || this.pace > most * 1.15, a = Math.min( d / ( flares ? SLOWS_BY : faster ? 0.3 : SOON ), faster ? BRAKE : PUSH );
				const by = d > 1e-6 ? a / d : 0;
				this.pushes( { x: dx * by, y: flares ? clamp( dy / SOON, - PUSH, HOLDS_UP ) : dy * by, z: dz * by }, BEGINS, dt );

			}

		}
		// (nobody flies himself into the ground: he turns along it, and who is fast keeps his pace)
		const least = stopping( at.y - room.ground( at.x, at.z ) );
		if ( ! helpless && speed.y < least ) {

			const { pace } = this, flat = Math.hypot( speed.x, speed.z ), by = full && flat > 1 ? Math.sqrt( Math.max( pace ** 2 - least ** 2, 0 ) ) / flat : 1;
			speed.x *= by;
			speed.y = least;
			speed.z *= by;
			this.force.y = Math.max( this.force.y, 0 );

		}
		at.x += speed.x * dt;
		at.y += speed.y * dt;
		at.z += speed.z * dt;
		const free = { x: at.x, y: at.y + MIDDLE, z: at.z };
		room.clear( free, 0.45 );
		const ex = free.x - at.x, ey = free.y - MIDDLE - at.y, ez = free.z - at.z, e = Math.hypot( ex, ey, ez );
		if ( e > 1e-6 ) {

			const into = Math.min( ( speed.x * ex + speed.y * ey + speed.z * ez ) / e, 0 );
			speed.x -= ex / e * into;
			speed.y -= ey / e * into;
			speed.z -= ez / e * into;
			at.x += ex;
			at.y += ey;
			at.z += ez;

		}
		const floor = room.ground( at.x, at.z );
		if ( at.y < floor ) {

			at.y = floor;
			speed.y = Math.max( speed.y, 0 );

		}

		// which way it faces
		const flat = Math.hypot( speed.x, speed.z );
		let to = this.heading, quick = 6.5;
		if ( full ) {

			// (he looks to where he will be going in a moment: into a bend he goes head first, and to turn back he comes about while he still stops himself)
			to = Math.atan2( speed.x + this.force.x * LEADS + way.x * 4, speed.z + this.force.z * LEADS + way.z * 4 );
			quick = 8.5;

		} else if ( helpless ) {

			to = this.faces;
			quick = 8.5;

		}
		else {

			const off = Math.abs( wrap( look.yaw - this.heading ) );
			// (who is to keep still looks round and stays as he is)
			if ( still && ! faces ) this.seeks = false;
			else if ( faces || Math.hypot( go.x, go.z ) > 0.1 ) this.seeks = true;
			else if ( off > 1.1 ) this.seeks = true;
			else if ( off < 0.06 ) this.seeks = false;
			if ( this.seeks ) to = look.yaw;

		}
		// (it has a weight that way too)
		this.turning += clamp( quick * quick * wrap( to - this.heading ) - 2 * quick * this.turning, - SPINS, SPINS ) * dt;
		this.heading = wrap( this.heading + this.turning * dt );

		// how it leans
		const hs = Math.sin( this.heading ), hc = Math.cos( this.heading ), left = ( v: Vec ) => v.x * hc - v.z * hs, ahead = ( v: Vec ) => v.x * hs + v.z * hc, a: Vec = { x: ( speed.x - was.x ) / dt, y: ( speed.y - was.y ) / dt, z: ( speed.z - was.z ) / dt };
		this.pushed.step( dt, clamp( left( a ), - 60, 60 ), clamp( a.y, - 60, 60 ), clamp( ahead( a ), - 60, 60 ) );
		const { pace } = this, [ pl, , pa ] = this.pushed.at;
		// (who goes another way than he faces is not stretched out along it, nor is he who comes down)
		this.paced.step( dt, lands ? 0 : pace - flat + Math.max( ahead( speed ), 0 ) );
		this.along = smooth( this.surge ) * smooth( ( this.paced.at[ 0 ] - 9 ) / 12 );
		const lie = this.along * ( 1 - 0.3 * upright ), climb = pace > 1 ? Math.asin( clamp( speed.y / pace, - 1, 1 ) ) : 0;
		// (how hard he is pushed round a bend: across the way he goes)
		const round = flat > 1 ? ( this.force.x * speed.z - this.force.z * speed.x ) / flat * smooth( flat / 8 ) : 0;
		// (aside less than ahead: a trunk gives way to the side, and does not fall over like a plank)
		const by = ( push: number, go: number, much = 0.62 ) => Math.atan( push * much / GRAVITY ) * 0.62 + clamp( go / PACE.hover, - 1.6, 1.6 ) * 8 * DEG;
		if ( ride ) {

			// (who stands on it leans as the push has it: ahead as it sets off, back as it stops)
			this.lean.step( dt, upTo( by( pl, 0, 0.3 ), LEANS.aside ) * ( 1 - smooth( flat / 8 ) ), upTo( Math.atan( pa * 0.5 / GRAVITY ) * 0.6, LEANS.ride ) );
			this.bank.step( dt, upTo( Math.atan( round / GRAVITY ) * 0.4, BANKS.ride ) );

		} else {

			const helps = helpless ? 0 : 1;
			this.lean.step( dt, upTo( by( pl, left( speed ), 0.3 ), LEANS.aside ) * ( 1 - lie ) * helps, ( upTo( by( pa, ahead( speed ) ), LEANS.ahead ) * ( 1 - lie ) + ( Math.PI / 2 - climb ) * LIES * lie ) * helps );
			this.bank.step( dt, upTo( Math.atan( round / GRAVITY ) * 0.6, BANKS.fast ) * this.along );

		}
		if ( this.rolls > 0 ) {

			this.rolls = Math.max( this.rolls - dt, 0 );
			const t = 1 - this.rolls / ROLLS;
			this.rolled = this.rolls > 0 ? this.rollSide * 2 * Math.PI * t * t * t * ( 10 + t * ( 6 * t - 15 ) ) : 0;

		}

	}

	// Which way it is sent that is to be as fast as it can: ahead if nothing else is said; and no steeper down than so (rad).
	private sent( go: Readonly<Vec>, look: Command[ 'look' ], down: number ): void {

		const { way } = this, s = Math.sin( look.yaw ), c = Math.cos( look.yaw ), on = Math.hypot( go.x, go.y, go.z ) > 0.05 ? go.z : 1, flat = on * Math.cos( look.pitch );
		let x = flat * s - go.x * c, z = flat * c + go.x * s, l = Math.hypot( x, z );
		// (up and nothing else is up the way he faces)
		if ( l < 0.05 ) x = Math.sin( this.heading ) * 0.05, z = Math.cos( this.heading ) * 0.05, l = 0.05;
		const pitch = clamp( Math.atan2( on * Math.sin( look.pitch ) + go.y * CLIMBS, l ), Math.max( - STEEPEST, down ), STEEPEST );
		way.x = x / l * Math.cos( pitch );
		way.y = Math.sin( pitch );
		way.z = z / l * Math.cos( pitch );

	}

	// It pushes itself so hard (m/s²), or will in a moment: nobody does at a stroke.
	private pushes( so: Readonly<Vec>, soon: number, dt: number ): void {

		const { force, speed } = this, k = 1 - Math.exp( - dt / soon );
		for ( const axis of AXES ) {

			force[ axis ] += ( so[ axis ] - force[ axis ] ) * k;
			speed[ axis ] += force[ axis ] * dt;

		}

	}

	private push( way: Vec, pace: number, hard: number, dt: number, beside: boolean ): void {

		const { speed } = this, along = way.x * speed.x + way.y * speed.y + way.z * speed.z, more = Math.min( Math.max( pace - along, 0 ), hard * dt );
		speed.x += way.x * more;
		speed.y += way.y * more;
		speed.z += way.z * more;
		if ( beside ) return;
		// (and what it went by before goes)
		const k = 1 - Math.exp( - dt / 0.05 ), now = way.x * speed.x + way.y * speed.y + way.z * speed.z;
		speed.x += ( way.x * now - speed.x ) * k;
		speed.y += ( way.y * now - speed.y ) * k;
		speed.z += ( way.z * now - speed.z ) * k;

	}

}
