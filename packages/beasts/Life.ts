// One beast that lives, whatever its kind: what moves it, what it does by itself, and what a hand makes of it. Whoever
// has beasts need not ask whether one walks or flies.
import { bearingOf, type Bearing } from './Bearing.ts';
import { Bird, type BirdHead } from './Bird.ts';
import type { BodyHead, BeastBody, Bones, FourLegged } from './Body.ts';
import type { Fight, Fighting, Move, Seat, Tuned } from './Fight.ts';
import type { FlyWish } from './Flyer.ts';
import { FourLegs, type GroundAt } from './FourLegs.ts';
import { GALLOP, TROT, WALK } from './gaits/cat.ts';
import { HORSE_GALLOP, HORSE_TROT, HORSE_WALK } from './gaits/horse.ts';
import { PIGEON } from './gaits/pigeon.ts';
import type { Means, Wish } from './Goer.ts';
import { MOVES } from './Moves.ts';
import { Heeds, type Haunt } from './Haunt.ts';
import { briskOf, weighed, LongBody, type LongHead } from './LongBody.ts';
import { bendOf, creepsBy, laneOf, meansOf, OnBelly } from './OnBelly.ts';
import { OneLeg, type OneLegged } from './OneLeg.ts';
import { lying, reachOf, Stares, type Lies, type Passer } from './Passers.ts';
import { Roams } from './Roams.ts';
import { seatsOf } from './Seats.ts';
import { Soars, type Flying } from './Soars.ts';
import { chances, clamp } from './turns.ts';
import type { Flies } from './Wings.ts';

export const PACES = [ 'walk', 'trot', 'run' ] as const;
export type BeastPace = typeof PACES[ number ];

type Vec = FlyWish[ 'way' ];

/** What is wanted of the one that is steered: a way over the ground, up or down, and how fast; or a place. `eyes`: whom it keeps its eyes on, and turns to where it stands. */
export interface Steered { way: Vec | null; pace: BeastPace; goal: Vec | null; eyes?: Vec | null }

export interface Life {
	readonly bones: Bones;
	/** how much larger it is to look at than a tiger, and how far it reaches up and down from its place ( m ) */
	readonly size: number;
	readonly tall: number;
	/** how thick it is about its bones ( m ) */
	readonly flesh: number;
	/** the place the camera follows, and where its nose points */
	place(): Vec;
	heading(): number;
	speed(): number;
	/** what it is doing, in a word */
	does(): string;
	/** how it goes in the air or in the water; null: it is on the ground */
	aloft(): Flying | null;
	/** One step by itself. `lead`: the one that it keeps with, if they are a flock or a shoal. */
	lives( dt: number, others: readonly Passer[], lead?: Life ): void;
	/** One step as it is told. */
	goes( dt: number, hand: Steered ): void;
	/** One step straight on, the way it began. */
	straight( dt: number, pace: BeastPace ): void;
	/** Begins a move of a fight against whoever is at a place, or against nobody, in the steps that follow, whatever it is about; false: its kind has no such move. */
	fights( move: Tuned, whom: ( () => Vec ) | null ): boolean;
	/** what is told of the move it is in */
	fighting(): Fighting | null;
	/** What of its fight others have a say in: whether it is in one, and whether its blow has landed. */
	readonly fight: Pick<Fight, 'wary' | 'lands'>;
	/** Where a spell of its comes together there, as it is just now: one place, or one for each of its heads or tails. */
	seats( from: Seat ): Vec[];
}

/** Where it begins, and the middle of where it lives. */
export interface Start { x: number; z: number; heading: number; home: { x: number; z: number } }

/** how hard one that goes on the ground starts, brakes and turns ( Goer.ts ) */
const MEANS: Means = { starts: 0.55, brakes: 0.6, bends: 0.6, turns: 1.15 };
/** how far one that goes on the ground strays from the middle of where it lives, at least and over its size, and how broad it is to either side, over its size ( m ) */
const STRAYS = 40, STRAYS_BY = 9, BROAD = 0.5;
const at = ( pace: BeastPace ) => PACES.indexOf( pace );
/** How much room it takes up in the air ( m ). */
const roomOf = ( { size }: Pick<Life, 'size'> ) => 2.7 * size;
/** Its place in a flock: how far to the east of the one that leads, over it and to the south, each about `room` from the next ( m ). They lie as the seeds of a sunflower do, so that no two of up to 23 whose seeds follow one another have the same. */
function placeIn( seed: number, room: number ): Vec {

	const n = seed % 23 + 1, dice = chances( seed ), a = n * Math.PI * ( 3 - Math.sqrt( 5 ) ), r = room * Math.sqrt( n );
	return [ r * Math.cos( a ), 0.45 * r * ( dice() - 0.5 ), 0.5 * room + r * ( 1 + Math.sin( a ) ) ];

}
/** What it is to the others that are about. */
export function passerOf( life: Life ): Passer { const [ x, y, z ] = life.place(), lies = liesOf( life ); return { x, y, z, room: roomOf( life ), tall: life.tall, lies, reach: reachOf( lies ), heading: life.heading(), speed: life.speed() }; }
function liesOf( life: Life ): Lies { const [ x, , z ] = life.place(); return lying( life.bones.at, { x, z, heading: life.heading() }, life.flesh ); }
/** Those that one on the ground has to go round: what is high over it is not in its way, however large. */
const besides = ( life: Life, others: readonly Passer[] ): readonly Passer[] => { const [ , y ] = life.place(); return others.filter( ( o ) => o.y - o.tall < y + life.tall ); };

/** What a hand wants of one that goes on the ground: a way, or to a place, slower as it comes near it. `turns`: whether it can on the spot. */
function onGround( { way, pace, goal, eyes: look = null }: Steered, now: { x: number; z: number; heading: number; speed: number }, speeds: readonly [ number, number, number ], turns = true ): Wish {

	const speed = speeds[ at( pace ) ];
	if ( way && Math.hypot( way[ 0 ], way[ 2 ] ) > 0.1 ) return { heading: Math.atan2( way[ 0 ], way[ 2 ] ), speed, look };
	if ( goal ) {

		const x = goal[ 0 ] - now.x, z = goal[ 2 ] - now.z, far = Math.hypot( x, z );
		if ( far > 0.4 + 0.2 * now.speed ) return { heading: Math.atan2( x, z ), speed: Math.min( speed, Math.max( speeds[ 0 ] * 0.6, Math.sqrt( 5 * far ) ) ), look };

	}
	return { heading: look && turns ? Math.atan2( look[ 0 ] - now.x, look[ 2 ] - now.z ) : now.heading, speed: 0, look };

}

/** Begins a move, if it is among those of its kind: from the other side than the last one. */
function begun( fight: Fight, all: Readonly<Record<string, Move>>, card: Tuned, whom: ( () => Vec ) | null ): boolean {

	const move = all[ card.does ];
	if ( move ) fight.begins( move, card, - fight.chose, whom );
	return move !== undefined;

}

/** On four legs. */
class Walker implements Life {

	readonly size: number;
	readonly tall: number;
	readonly flesh: number;
	readonly bones: Bones;
	private readonly seat: ReturnType<typeof seatsOf>;
	private readonly legs: FourLegs;
	private readonly high: number;
	private readonly roams: Roams;
	private readonly speeds: [ number, number, number ];
	private readonly start: Start;
	private readonly ground: GroundAt;

	constructor( head: FourLegged, start: Start, land: Haunt, seed: number ) {

		this.start = start;
		this.ground = land.ground;
		// (as much of it as shows: up to its head, its back, or what sits on that)
		this.high = Math.max( head.high, head.at[ head.head ][ 1 ], ...( head.grown ?? [] ).flatMap( ( { bones, kind } ) => kind === 'snake' ? bones.map( ( b ) => 0.9 * head.at[ b ][ 1 ] ) : [] ) );
		this.size = 0.35 + 0.6 * this.high;
		this.tall = 0.6 * this.high;
		this.legs = new FourLegs( head, head.hoof ? [ HORSE_WALK, HORSE_TROT, HORSE_GALLOP ] : [ WALK, TROT, GALLOP ], MEANS, this.ground, start, seed, PIGEON );
		this.flesh = 0.12 * this.size;
		// (walking, trotting, running)
		const [ walks, trots, runs ] = head.goes?.speeds ?? [ 1, 1, 1 ], unit = this.legs.unitSpeed;
		this.speeds = [ 0.42 * unit * walks, 1.3 * unit * trots, 3.1 * unit * runs ];
		this.roams = new Roams( { ...start.home, far: Math.max( STRAYS, STRAYS_BY * this.size ), speeds: this.speeds, eyes: head.at[ head.head ][ 1 ], ground: land.ground }, seed * 17, new Heeds( land, BROAD * this.size, () => liesOf( this ), MEANS, seed ), bearingOf( head ) );
		this.bones = this.legs.bones;
		this.seat = seatsOf( head, this.bones, this.size );

	}
	place(): Vec { const { x, z } = this.legs.goer; return [ x, this.ground( x, z ) + 0.62 * this.high + this.legs.hangs, z ]; }
	heading(): number { return this.legs.goer.heading; }
	speed(): number { return this.legs.goer.speed; }
	does(): string { return this.speed() < 0.05 ? 'stands' : [ 'walks', 'trots', 'gallops' ][ this.legs.gait ]; }
	aloft(): null { return null; }
	lives( dt: number, others: readonly Passer[] ): void { this.legs.step( dt, this.roams.step( dt, this.legs.goer, besides( this, others ) ) ); }
	straight( dt: number, pace: BeastPace ): void { this.legs.step( dt, { heading: this.start.heading, speed: this.speeds[ at( pace ) ] } ); }
	goes( dt: number, hand: Steered ): void { this.legs.step( dt, onGround( hand, this.legs.goer, this.speeds ) ); }
	fights( move: Tuned, whom: ( () => Vec ) | null ): boolean { return begun( this.legs.fight, MOVES.legs, move, whom ); }
	fighting(): Fighting | null { return this.legs.fight.tells(); }
	get fight(): Fight { return this.legs.fight; }
	seats( from: Seat ): Vec[] { return this.seat( from, this.fight.side, this.place() ); }

}

/** On one leg. */
class Hopper implements Life {

	readonly size: number;
	readonly tall: number;
	readonly flesh: number;
	readonly bones: Bones;
	private readonly seat: ReturnType<typeof seatsOf>;
	private readonly leg: OneLeg;
	private readonly high: number;
	private readonly roams: Roams;
	private readonly speeds: [ number, number, number ];
	private readonly start: Start;
	private readonly ground: GroundAt;

	constructor( head: OneLegged, start: Start, land: Haunt, seed: number ) {

		const unit = Math.sqrt( 9.81 * head.high );
		this.start = start;
		this.ground = land.ground;
		this.high = 1.5 * head.high;
		this.size = 0.35 + 0.6 * this.high;
		this.tall = 0.6 * this.high;
		this.speeds = [ 0.34 * unit, 0.72 * unit, 1.2 * unit ];
		this.leg = new OneLeg( head, this.ground, start, seed );
		this.flesh = 0.3 * this.size;
		this.roams = new Roams( { ...start.home, far: Math.max( STRAYS, STRAYS_BY * this.size ), speeds: this.speeds, eyes: head.at[ head.head ][ 1 ], ground: land.ground }, seed * 17, new Heeds( land, BROAD * this.size, () => liesOf( this ), MEANS, seed ), bearingOf( head ) );
		this.bones = this.leg.bones;
		this.seat = seatsOf( head, this.bones, this.size );

	}
	private get where() { const { at, yaw: { value: heading }, speed } = this.leg; return { x: at[ 0 ], z: at[ 2 ], heading, speed }; }
	place(): Vec { const { x, z } = this.where; return [ x, this.ground( x, z ) + 0.6 * this.high, z ]; }
	heading(): number { return this.leg.yaw.value; }
	speed(): number { return this.leg.speed; }
	does(): string { return this.leg.does === 'stands' ? 'stands' : 'hops'; }
	fights( move: Tuned, whom: ( () => Vec ) | null ): boolean { return begun( this.leg.fight, MOVES.one, move, whom ); }
	fighting(): Fighting | null { return this.leg.fight.tells(); }
	get fight(): Fight { return this.leg.fight; }
	seats( from: Seat ): Vec[] { return this.seat( from, this.fight.side, this.place() ); }
	aloft(): null { return null; }
	lives( dt: number, others: readonly Passer[] ): void { this.leg.step( dt, this.roams.step( dt, this.where, besides( this, others ) ) ); }
	straight( dt: number, pace: BeastPace ): void { this.leg.step( dt, { heading: this.start.heading, speed: this.speeds[ at( pace ) ] } ); }
	goes( dt: number, hand: Steered ): void { this.leg.step( dt, onGround( hand, this.where, this.speeds ) ); }

}

/** how far a small one goes from the middle of where it lives, and in how wide a round, at least ( m ) */
const FAR = 14, ROUND = 2;

/** A long body in the air, or in the water. */
class Dragon implements Life {

	readonly size: number;
	readonly tall: number;
	readonly flesh: number;
	readonly bones: Bones;
	private readonly seat: ReturnType<typeof seatsOf>;
	private readonly long: LongBody;
	private readonly soars: Soars;
	private readonly head: LongHead;
	private readonly speeds: [ number, number, number ];
	private readonly start: Start;
	private readonly ground: GroundAt;
	private readonly tops: GroundAt;
	private readonly shoal: Vec;

	constructor( head: LongHead, start: Start, land: Haunt, seed: number ) {

		const L = head.long;
		this.head = head;
		this.start = start;
		this.shoal = placeIn( seed, 1.15 * L );
		this.ground = land.ground;
		const water = head.wet ? land.water : undefined;
		this.tops = water ? land.ground : land.tops ?? land.ground;
		// (a dragon winds, and is never as long as it is; a fish or a whale is)
		this.size = L / ( head.swims === 'dragon' ? 5 : 3.2 );
		this.tall = Math.max( 0.14 * L, 0.3 * ( head.wings[ 0 ]?.long ?? 0 ) );
		this.flesh = 0.05 * L;
		// (the larger, the more slowly for its length: by the root of that, as all that swims)
		const brisk = briskOf( L ) * ( head.swims === 'winged' ? 1.3 : 1 ) * bearingOf( head ).pace, S = brisk * weighed( L, 25 ), soars = brisk * weighed( L, 100 );
		this.speeds = [ 0.18 * S, 0.32 * S, 0.6 * S ];
		// (its wings are not to touch the ground either)
		const low = Math.max( 0.32 * L, 0.8 * ( head.wings[ 0 ]?.long ?? 0 ) );
		this.long = new LongBody( head, PIGEON, this.ground, { x: start.x, y: Math.min( this.tops( start.x, start.z ) + 1.3 * low, ( water?.( start.x, start.z ) ?? Infinity ) - 0.6 * low ), z: start.z, heading: start.heading }, seed );
		this.soars = new Soars( { x: ( start.home.x + start.x ) / 2, z: ( start.home.z + start.z ) / 2, far: Math.max( 2.6 * L, FAR ), low, high: Math.max( 0.9 * L, 2 * low ), speeds: [ 0.16 * soars, 0.42 * soars ], round: Math.max( 0.24 * L, Math.min( 1.6 * L, ROUND ) ), room: roomOf( this ), tall: this.tall, under: water }, seed );
		this.bones = this.long.bones;
		this.seat = seatsOf( head, this.bones, this.size );

	}
	/** the middle of its body */
	place(): Vec {

		const { spine } = this.head, sum: Vec = [ 0, 0, 0 ];
		for ( const b of spine ) for ( let k = 0; k < 3; k ++ ) sum[ k ] += this.bones.at[ b ][ k ] / spine.length;
		return sum;

	}
	heading(): number { const { course } = this.long.goer; return Math.atan2( course[ 0 ], course[ 2 ] ); }
	speed(): number { return this.long.goer.speed; }
	does(): string { return this.head.wet ? 'swims' : 'flies'; }
	fights( move: Tuned, whom: ( () => Vec ) | null ): boolean { return begun( this.long.fight, MOVES.long, move, whom ); }
	fighting(): Fighting | null { return this.long.fight.tells(); }
	get fight(): Fight { return this.long.fight; }
	seats( from: Seat ): Vec[] { return this.seat( from, this.fight.side, this.place() ); }
	aloft(): Flying { return this.long.goer; }
	lives( dt: number, others: readonly Passer[], lead?: Life ): void {

		const { long, soars, tops } = this, with_ = lead?.aloft();
		long.step( dt, with_ ? soars.keeps( long.goer, with_, this.shoal, tops, others ) : soars.step( dt, long.goer, tops, others ) );

	}
	straight( dt: number, pace: BeastPace ): void { this.long.step( dt, { way: [ Math.sin( this.start.heading ), 0, Math.cos( this.start.heading ) ], speed: this.speeds[ at( pace ) ] } ); }
	goes( dt: number, { way, pace, goal, eyes: look = null }: Steered ): void {

		const { goer } = this.long, speed = this.speeds[ at( pace ) ];
		// (it cannot stand in the air: told nothing, it goes slowly on; at the place it was sent to it goes round)
		let wish: FlyWish = { way: [ goer.course[ 0 ], 0, goer.course[ 2 ] ], speed: this.speeds[ 0 ] };
		if ( way ) wish = { way, speed };
		else if ( goal ) wish = { way: this.soars.round( goer, [ goal[ 0 ], goal[ 1 ] + 0.4 * this.head.long, goal[ 2 ] ] ), speed };
		this.long.step( dt, { ...wish, way: this.soars.kept( goer, wish.way, this.tops ), look } );

	}

}

/** as most birds of some size do */
const FLIES: Flies = { beat: PIGEON, rate: 2.45, ease: 6.3, beats: [ 4, 9 ], glides: [ 1.2, 3 ], bends: 0.55 };

/** On wings. */
class Winged implements Life {

	readonly size: number;
	readonly tall: number;
	readonly flesh: number;
	readonly bones: Bones;
	private readonly seat: ReturnType<typeof seatsOf>;
	private readonly bird: Bird;
	private readonly soars: Soars;
	private readonly speeds: [ number, number, number ];
	private readonly start: Start;
	private readonly ground: GroundAt;
	private readonly tops: GroundAt;
	private readonly land: Haunt;
	private readonly long: number;
	private readonly flock: Vec;
	/** where it is on its way to stand or stands, by itself or as it is told, and until when it does as it does ( s ) */
	private goal: Vec | null = null;
	private told = false;
	private till: number;
	private time = 0;
	private readonly dice: () => number;
	private readonly bears: Bearing;
	/** whether it has its eyes on somebody as it stands, and on whom */
	private minds = false;
	private readonly stares = new Stares();

	constructor( head: BirdHead, start: Start, land: Haunt, seed: number ) {

		const L = this.long = head.wings[ 0 ].long;
		this.start = start;
		this.flock = placeIn( seed, 2.1 * L );
		this.ground = land.ground;
		this.land = land;
		this.tops = land.tops ?? land.ground;
		this.size = 0.4 + 0.55 * L;
		this.tall = roomOf( this );
		const { beats, glides } = this.bears = bearingOf( head );
		this.bird = new Bird( head, { ...FLIES, rate: FLIES.rate * beats, glides: [ FLIES.glides[ 0 ] * glides, FLIES.glides[ 1 ] * glides ] }, this.ground, { x: start.x, y: this.tops( start.x, start.z ) + 4 * L, z: start.z, heading: start.heading }, seed );
		this.bones = this.bird.bones;
		this.seat = seatsOf( head, this.bones, this.size );
		this.flesh = 0.08 * L;
		this.dice = chances( seed * 29 + 3 );
		this.till = 6 + 24 * this.dice();
		const { easy } = this.bird;
		this.speeds = [ 0.72 * easy, easy, 1.7 * easy ];
		this.soars = new Soars( { ...start.home, far: 16 * L ** 0.5 + 6 * L, low: 2.4 * L, high: 5 + 4.5 * L, speeds: [ 0.8 * easy, 1.4 * easy ], round: Math.max( 3.2 * L, 1.1 * this.bird.goer.wide( 1.4 * easy ) ), room: roomOf( this ), tall: this.tall }, seed );

	}
	place(): Vec { return this.bird.at; }
	heading(): number { const { course } = this.bird.goer; return Math.atan2( course[ 0 ], course[ 2 ] ); }
	speed(): number { return this.bird.goer.speed; }
	does(): string { const { does, gliding } = this.bird; return does === 'flies' ? gliding ? 'glides' : 'beats its wings' : does; }
	aloft(): Flying | null { return this.bird.does === 'flies' ? this.bird.goer : null; }
	fights( move: Tuned, whom: ( () => Vec ) | null ): boolean { return begun( this.bird.fight, MOVES.bird, move, whom ); }
	fighting(): Fighting | null { return this.bird.fight.tells(); }
	get fight(): Fight { return this.bird.fight; }
	seats( from: Seat ): Vec[] { return this.seat( from, this.fight.side, this.place() ); }
	lives( dt: number, others: readonly Passer[], lead?: Life ): void {

		const { bird, dice } = this, stands = bird.does === 'stands', with_ = lead?.aloft();
		this.time += dt;
		this.told = false;
		// (a flock comes down and goes up together, one shortly after another, and none of it by itself)
		const down = lead?.does() === 'stands';
		if ( lead && down !== this.down ) { this.down = down; if ( stands !== down && ! this.goal ) this.till = this.time + 0.3 + 2 * dice(); }
		if ( lead && this.time > this.till && ! this.goal && stands === down ) this.till = this.time + 3;
		if ( this.time > this.till ) {

			// (some way ahead of it where nobody is; and if it has not come down in half a minute it lets it be)
			if ( this.goal ) { this.goal = null; this.till = this.time + 20 + 25 * dice(); } else {

				const { at, course } = bird.goer, far = bird.landing * ( 1.6 + 1.5 * dice() ), yaw = Math.atan2( course[ 0 ], course[ 2 ] ) + 0.9 * ( dice() - 0.5 ), by = down && ! stands ? this.beside( lead!, at ) : null, x = by ? by[ 0 ] : at[ 0 ] + Math.sin( yaw ) * far, z = by ? by[ 1 ] : at[ 2 ] + Math.cos( yaw ) * far;
				if ( ( by || ! down || stands ) && Math.hypot( x - this.start.home.x, z - this.start.home.z ) < Math.max( 45, 12 * this.long ) && this.open( [ x, z ], at ) && others.every( ( o ) => Math.hypot( o.x - x, o.z - z ) > 1.2 * ( o.room + roomOf( this ) ) ) ) { this.goal = [ x, this.ground( x, z ), z ]; this.till = this.time + 30; } else this.till = this.time + 1;

			}

		}
		if ( stands && ! this.rested ) { this.till = this.time + ( 8 + 14 * dice() ) * this.bears.rests; this.minds = dice() < this.bears.stares; }
		this.rested = stands;
		if ( stands || this.goal ) bird.step( dt, { way: this.onward(), speed: this.speeds[ 1 ], land: this.goal, look: stands ? this.stares.at( bird.at, others, 14 * this.size, this.minds ) : null } );
		else if ( down ) bird.step( dt, this.soars.past( bird.goer, this.comes( lead! ), this.tops, others, this.speeds[ 1 ] ) );
		else bird.step( dt, with_ ? this.soars.keeps( bird.goer, with_, this.flock, this.tops, others ) : this.soars.step( dt, bird.goer, this.tops, others ) );

	}
	/** Its place on the ground by the one that leads. */
	private by( lead: Life ): Vec { const p = lead.place(), x = p[ 0 ] + this.flock[ 0 ], z = p[ 2 ] + this.flock[ 2 ]; return [ x, this.ground( x, z ), z ]; }
	/** The same, once it comes at it from where it can alight there. */
	private beside( lead: Life, at: Readonly<Vec> ): [ number, number ] | null {

		const [ x, , z ] = this.by( lead ), { course } = this.bird.goer, dx = x - at[ 0 ], dz = z - at[ 2 ], far = Math.hypot( dx, dz );
		return far > 1.4 * this.bird.landing && far < 4 * this.bird.landing && dx * course[ 0 ] + dz * course[ 2 ] > 0.8 * far * Math.hypot( course[ 0 ], course[ 2 ] ) ? [ x, z ] : null;

	}
	/** The way there: once past it, straight on until there is room to turn round and come at it. */
	private comes( lead: Life ): Vec {

		const { bird } = this, { at, course } = bird.goer, [ x, y, z ] = this.by( lead ), dx = x - at[ 0 ], dz = z - at[ 2 ], far = Math.hypot( dx, dz ), wide = bird.goer.wide( this.speeds[ 1 ] ), high = clamp( ( y + 0.9 * bird.landing + this.long - at[ 1 ] ) / ( 0.6 * wide ), - 0.5, 0.5 );
		if ( far > 2.4 * wide + 1.5 * bird.landing ) this.leaves = false;
		else if ( far < 1.4 * bird.landing || dx * course[ 0 ] + dz * course[ 2 ] < 0.5 * far ) this.leaves = true;
		const flat = this.leaves ? Math.hypot( course[ 0 ], course[ 2 ] ) : far;
		return this.leaves ? [ course[ 0 ] / flat, high, course[ 2 ] / flat ] : [ dx / flat, high, dz / flat ];

	}
	/** Whether there is room for it at a place, and nothing high on the last of its way there, along which it is low. */
	private open( [ x, z ]: [ number, number ], from: Readonly<Vec> ): boolean {

		const { land, long } = this, far = Math.hypot( x - from[ 0 ], z - from[ 2 ] ), last = Math.min( 1, this.bird.landing / far );
		return ( land.fits?.( x, z, 0.8 * long ) ?? true ) && [ 0, 0.25, 0.5, 0.75, 1 ].every( ( k ) => { const a = x + ( from[ 0 ] - x ) * k * last, b = z + ( from[ 2 ] - z ) * k * last; return this.tops( a, b ) - this.ground( a, b ) < 0.6 * long + 4 * k; } );

	}
	/** whether it stood already a step ago */
	private rested = false;
	/** whether the one that leads it stood a step ago */
	private down = false;
	/** whether it goes on past its place by that one, to turn round farther off */
	private leaves = false;
	/** level, the way it goes */
	private onward(): Vec { const { course } = this.bird.goer; return [ course[ 0 ], 0, course[ 2 ] ]; }
	straight( dt: number, pace: BeastPace ): void { this.bird.step( dt, { way: [ Math.sin( this.start.heading ), 0, Math.cos( this.start.heading ) ], speed: this.speeds[ at( pace ) ] } ); }
	goes( dt: number, { way, pace, goal, eyes: look = null }: Steered ): void {

		const { bird } = this, { goer } = bird, speed = this.speeds[ at( pace ) ], stands = bird.does === 'stands';
		// (sent down near the ground it lands, and it stays there until it is sent anywhere else)
		if ( ! this.told ) { this.goal = stands ? goer.at : null; this.told = true; }
		if ( goal ) this.goal = goal;
		else if ( way && way[ 1 ] < - 0.2 ) {

			const far = 1.3 * bird.landing, on = Math.hypot( way[ 0 ], way[ 2 ] ) > 0.1 ? way : goer.course, yaw = Math.atan2( on[ 0 ], on[ 2 ] ), x = goer.at[ 0 ] + Math.sin( yaw ) * far, z = goer.at[ 2 ] + Math.cos( yaw ) * far;
			if ( ! this.goal && goer.at[ 1 ] - this.ground( goer.at[ 0 ], goer.at[ 2 ] ) < 0.8 * bird.landing + this.long ) this.goal = [ x, this.ground( x, z ), z ];

		} else if ( way ) this.goal = null;
		if ( this.goal ) bird.step( dt, { way: this.onward(), speed, land: this.goal, look } );
		// (it cannot stand in the air: told nothing, it goes on)
		else if ( stands || ! way ) bird.step( dt, { way: this.onward(), speed: this.speeds[ 1 ], look } );
		else bird.step( dt, { way: this.soars.kept( goer, way, this.tops ), speed, look } );

	}

}

/** Whether it goes on its belly. */
export const creeps = ( head: BodyHead ): head is LongHead => head.plan === 'long' && ( head as LongHead ).swims === 'snake';
/** How far a body reaches to any side of its middle, as it lies at rest ( m ). */
export function broadOf( { at }: BodyHead ): number {

	const [ x, , z ] = [ 0, 1, 2 ].map( ( k ) => { const those = at.map( ( p ) => p[ k ] ); return ( Math.max( ...those ) - Math.min( ...those ) ) / 2; } );
	return Math.max( x, z );

}

/** On its belly. */
class Creeper implements Life {

	readonly size: number;
	readonly tall: number;
	readonly flesh: number;
	readonly bones: Bones;
	private readonly seat: ReturnType<typeof seatsOf>;
	private readonly body: OnBelly;
	private readonly roams: Roams;
	private readonly speeds: [ number, number, number ];
	private readonly start: Start;

	constructor( head: LongHead, start: Start, land: Haunt, seed: number ) {

		const L = head.long, thick = Math.max( ...head.girth ?? [ 0.025 * L ] ), by = creepsBy( L ), lane = laneOf( L, thick );
		this.start = start;
		this.size = L / 6;
		this.tall = 3 * thick;
		this.flesh = 1.2 * thick;
		this.speeds = [ 0.16 * by, 0.32 * by, 0.62 * by ];
		this.body = new OnBelly( head, land.ground, start, seed, ( x, z ) => land.fits?.( x, z, lane ) ?? true, PIGEON );
		this.bones = this.body.bones;
		this.seat = seatsOf( head, this.bones, this.size );
		this.roams = new Roams( { ...start.home, far: Math.max( STRAYS, 2.2 * L ), speeds: this.speeds, eyes: 0.1 * L, ground: land.ground }, seed * 17, new Heeds( land, lane, () => liesOf( this ), meansOf( L ), seed, bendOf( L ) ), bearingOf( head ) );

	}
	place(): Vec {

		const { at } = this.bones, { spine } = this.body.body, sum: Vec = [ 0, 0, 0 ];
		for ( const b of spine ) for ( let k = 0; k < 3; k ++ ) sum[ k ] += at[ b ][ k ] / spine.length;
		return sum;

	}
	heading(): number { return this.body.goer.heading; }
	speed(): number { return this.body.goer.speed; }
	does(): string { return this.speed() < 0.05 ? 'lies' : 'creeps'; }
	fights( move: Tuned, whom: ( () => Vec ) | null ): boolean { return begun( this.body.fight, MOVES.belly, move, whom ); }
	fighting(): Fighting | null { return this.body.fight.tells(); }
	get fight(): Fight { return this.body.fight; }
	seats( from: Seat ): Vec[] { return this.seat( from, this.fight.side, this.place() ); }
	aloft(): null { return null; }
	lives( dt: number, others: readonly Passer[] ): void { this.body.step( dt, this.roams.step( dt, this.body.goer, besides( this, others ) ) ); }
	straight( dt: number, pace: BeastPace ): void { this.body.step( dt, { heading: this.start.heading, speed: this.speeds[ at( pace ) ] } ); }
	goes( dt: number, hand: Steered ): void { this.body.step( dt, onGround( hand, this.body.goer, this.speeds, false ) ); }

}

export function lifeOf( { head }: BeastBody, start: Start, land: Haunt, seed: number ): Life {

	if ( creeps( head ) ) return new Creeper( head, start, land, seed );
	if ( head.plan === 'long' ) return new Dragon( head as LongHead, start, land, seed );
	if ( head.plan === 'bird' ) return new Winged( head as BirdHead, start, land, seed );
	if ( head.plan === 'one' ) return new Hopper( head as OneLegged, start, land, seed );
	return new Walker( head as FourLegged, start, land, seed );

}
