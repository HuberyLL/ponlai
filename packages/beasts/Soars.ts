// What one that flies does left to itself: it goes from one place in the air to another, slower and faster, and now
// and then goes round and round, rising or sinking.
//
// All of it follows from its seed and the time it has lived.
import type { FlyWish } from './Flyer.ts';
import type { GroundAt } from './FourLegs.ts';
import type { Passer } from './Passers.ts';
import { add, clamp, cross, dot, mix, size, sub, unit, chances, type Vec } from './turns.ts';

export interface Skies {
	/** the middle of where it flies, and how far it strays ( m ) */
	x: number;
	z: number;
	far: number;
	/** how low and how high over the ground ( m ) */
	low: number;
	high: number;
	/** its slowest and its fastest ( m/s ) */
	speeds: readonly [ number, number ];
	/** the radius of its rounds, and how near it comes to a place it goes to ( m ) */
	round: number;
	/** how much room it takes up all round, and how far up and down ( m ) */
	room: number;
	tall: number;
	/** what it stays under, if anything: the top of the water that it swims in */
	under?: GroundAt;
}

/** How one goes that is in the air or in the water. */
export interface Flying { readonly at: Vec; readonly course: Vec; readonly speed: number }
/** how far ahead of its place in a flock it aims ( s ), how it hastens to come up to it ( 1/s ), and how near the others of its kind it lets come, over how near it lets anybody */
const NEARS = 2.2, HASTENS = 0.8, CLOSE = 0.3;

export class Soars {

	private readonly skies: Skies;
	private readonly dice: () => number;
	private goal: Vec | null = null;
	private speed: number;
	/** the rounds it still goes: about which place, which way round, how many seconds, and how it rises */
	private rounds: { about: Vec; side: number; left: number; rises: number } | null = null;

	constructor( skies: Skies, seed: number ) { this.skies = skies; this.dice = chances( seed ); this.speed = mix( ...skies.speeds, 0.4 ); }

	step( dt: number, at: Flying, ground: GroundAt, others: readonly Passer[] = [] ): FlyWish {

		const { dice, skies } = this;
		if ( this.rounds ) {

			const { about, side } = this.rounds, height = at.at[ 1 ] - ground( at.at[ 0 ], at.at[ 2 ] ), rises = height > skies.high ? - Math.abs( this.rounds.rises ) : height < skies.low ? Math.abs( this.rounds.rises ) : this.rounds.rises;
			this.rounds.left -= dt;
			if ( this.rounds.left < 0 ) this.rounds = null;
			return { way: this.kept( at, this.apart( at, add( circling( at.at, about, side, skies.round ), [ 0, 1, 0 ], rises ), others ), ground ), speed: this.speed };

		}
		if ( ! this.goal || size( sub( this.goal, at.at ) ) < skies.round * 1.3 ) {

			if ( this.goal && dice() < 0.3 ) {

				const left = cross( [ 0, 1, 0 ], unit( [ at.course[ 0 ], 0, at.course[ 2 ] ] ) ), side = dice() < 0.5 ? 1 : - 1, height = at.at[ 1 ] - ground( at.at[ 0 ], at.at[ 2 ] );
				this.rounds = { about: add( at.at, left, side * skies.round ), side, left: mix( 1.2, 2.4, dice() ) * 2 * Math.PI * skies.round / this.speed, rises: ( height > ( skies.low + skies.high ) / 2 ? - 1 : 1 ) * mix( 0.08, 0.22, dice() ) };

			}
			// (of a few places the one it need not turn round for)
			let best = - Infinity;
			for ( let k = 0; k < 6; k ++ ) {

				const a = dice() * 2 * Math.PI, far = skies.far * Math.sqrt( mix( 0.08, 1, dice() ) ), x = skies.x + Math.sin( a ) * far, z = skies.z + Math.cos( a ) * far, p: Vec = [ x, Math.min( ground( x, z ) + mix( skies.low, skies.high, dice() ), ( skies.under?.( x, z ) ?? Infinity ) - 0.6 * skies.low * mix( 1, 3, dice() ) ), z ], d = sub( p, at.at ), good = dot( unit( d ), at.course ) + Math.min( size( d ) / skies.far, 1 );
				if ( good > best && [ 0.3, 0.65, 1 ].every( ( t ) => this.deep( mix( at.at[ 0 ], x, t ), mix( at.at[ 2 ], z, t ), ground ) ) ) { best = good; this.goal = p; }

			}
			// ( in a bay with no way out it goes back to its middle )
			if ( best === - Infinity ) this.goal = [ skies.x, Math.min( ground( skies.x, skies.z ) + skies.low, ( skies.under?.( skies.x, skies.z ) ?? Infinity ) - skies.low ), skies.z ];
			this.speed = mix( ...skies.speeds, dice() ** 1.3 );

		}
		return { way: this.kept( at, this.apart( at, unit( sub( this.goal!, at.at ) ), others ), ground ), speed: this.speed };

	}

	/** With the one that leads its flock or its shoal: to its own place there. `place`: how far off to the east, over it and to the south ( m ): all of them turn round
	 *  as wide a bend each, as doves do, and none has to hurry round the outside of it. */
	keeps( at: Flying, lead: Flying, place: Vec, ground: GroundAt, others: readonly Passer[] ): FlyWish {

		const { speeds } = this.skies, off = sub( add( lead.at, place, 1 ), at.at );
		// (the way and the speed of the one that leads, and by as much more as it lies off its place, never by so much that it shoots past)
		const far = size( off ), goes = add( [ lead.course[ 0 ] * lead.speed, lead.course[ 1 ] * lead.speed, lead.course[ 2 ] * lead.speed ], off, Math.min( 1 / NEARS, HASTENS * lead.speed / Math.max( far, 1e-6 ) ) );
		return { way: this.kept( at, this.apart( at, unit( goes ), others, CLOSE ), ground ), speed: clamp( size( goes ), 0.75 * speeds[ 0 ], 1.35 * speeds[ 1 ] ) };

	}

	/** A way that somebody else has for it, past the others and not into the ground. */
	past( at: Flying, way: Vec, ground: GroundAt, others: readonly Passer[], speed: number ): FlyWish { return { way: this.kept( at, this.apart( at, way, others, CLOSE ), ground ), speed }; }

	/** Whether there is room for it between the ground and what it stays under. */
	private deep( x: number, z: number, ground: GroundAt ): boolean { const { under, low } = this.skies; return ! under || under( x, z ) - ground( x, z ) > 2 * low; }

	/** The way, past the others: the nearer one is, the more straight away from it, over it or under it rather than round. */
	private apart( { at, course, speed }: Flying, way: Vec, others: readonly Passer[], near = 1 ): Vec {

		let to = way;
		const soon = add( at, course, 0.8 * speed );
		for ( const o of others ) {

			// (from where it will be in a moment; what is broad and flat, as a kun is, is passed close over and under)
			const room = near * ( 1.35 * ( this.skies.room + o.room ) + speed ), x = soon[ 0 ] - o.x, z = soon[ 2 ] - o.z;
			// ( there may be hundreds of them, and most are far off )
			if ( x * x + z * z > 1.01 * room * room ) continue;
			const off: Vec = [ x, soon[ 1 ] - o.y, z ], d = size( [ off[ 0 ], off[ 1 ] * room / ( near * ( 1.35 * ( this.skies.tall + o.tall ) + speed ) ), off[ 2 ] ] );
			if ( d < room ) to = add( to, unit( [ off[ 0 ], 1.6 * off[ 1 ], off[ 2 ] ] ), 4 * ( 1 - d / room ) );

		}
		return unit( to );

	}

	/** To a place, and once there round it. */
	round( { at, course }: Flying, goal: Vec ): Vec {

		const off = sub( at, goal ), left = cross( [ 0, 1, 0 ], [ course[ 0 ], 0, course[ 2 ] ] ), side = dot( left, off ) < 0 ? 1 : - 1, { round } = this.skies, far = Math.hypot( off[ 0 ], off[ 2 ] );
		return unit( add( far > 1.6 * round ? unit( [ - off[ 0 ], 0, - off[ 2 ] ] ) : circling( at, goal, side, round ), [ 0, 1, 0 ], clamp( - off[ 1 ] / round, - 0.8, 0.8 ) ) );

	}

	/** The way, up again before the ground is near: the sooner the faster it comes down; and down before the top of the water is, and back from where it grows shallow. */
	kept( { at, course, speed }: Flying, way: Vec, ground: GroundAt ): Vec {

		const { low } = this.skies, on = unit( way ), sinks = Math.max( 0, - course[ 1 ] ) * speed;
		// (how far it still goes down when it turns up as hard as it easily can, and the highest ground on that way)
		const needs = sinks * 0.8 + sinks * sinks / 12;
		let over = Infinity;
		for ( const t of [ 0, 0.5, 1, 1.6 ] ) over = Math.min( over, at[ 1 ] - ground( at[ 0 ] + course[ 0 ] * speed * t, at[ 2 ] + course[ 2 ] * speed * t ) );
		const near = clamp( 1.4 - ( over - needs ) / low, 0, 1 );
		// (and never straight down: to what lies under it it goes round, on the way it has)
		const flat = Math.hypot( on[ 0 ], on[ 2 ] ), ahead = Math.max( near, 1 - flat / 0.75, 0 ), rises = Math.max( on[ 1 ], - 0.65 );
		let up = mix( rises, Math.max( rises, 0.5 ), near );
		const { under, x, z, round } = this.skies;
		if ( under ) {

			const far = 2 * round + speed, climbs = Math.max( 0, course[ 1 ] ) * speed, high = clamp( 1.4 - ( under( at[ 0 ], at[ 2 ] ) - at[ 1 ] - climbs * 0.8 ) / ( 0.6 * low ), 0, 1 );
			up = mix( up, Math.min( up, - 0.4 ), high );
			if ( ! this.deep( at[ 0 ] + course[ 0 ] * far, at[ 2 ] + course[ 2 ] * far, ground ) ) return unit( [ x - at[ 0 ], up * Math.hypot( x - at[ 0 ], z - at[ 2 ] ), z - at[ 2 ] ] );

		}
		return unit( [ on[ 0 ] + ahead * course[ 0 ], up, on[ 2 ] + ahead * course[ 2 ] ] );

	}

}

/** The way round a place, back to its circle when it is off it. */
function circling( at: Vec, about: Vec, side: number, round: number ): Vec {

	const off: Vec = [ at[ 0 ] - about[ 0 ], 0, at[ 2 ] - about[ 2 ] ], out = unit( off );
	return unit( add( cross( [ 0, side, 0 ], out ), out, clamp( ( round - size( off ) ) / round, - 0.8, 0.8 ) ) );

}
