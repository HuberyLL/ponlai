// A bird, live, in the air and on the ground.
//
// Its way is one that turns no tighter than it can ( Flyer.ts ). It beats its wings as hard as that asks of it, and
// between a few beats and the next it glides. The beat itself is read off living birds ( gaits/pigeon.ts ); a glide is
// the same wing held still, so that one goes over into the other at any moment. Whatever its body does in a beat, its
// head stays on its way, as a bird's does.
//
// To land it comes in low over the last stretch, leans back until its wings beat against its way, reaches out its legs and
// lets itself down on them ( BirdLegs.ts ); then it folds its wings. A stander looks about by jerks. To rise it crouches
// with its wings up, and leaps: the first stroke goes with the leap.
import { ahead, BirdLegs, Descent, Hop, type BirdLeg, type Stance } from './BirdLegs.ts';
import { bearingOf, type Bearing } from './Bearing.ts';
import { Bones, type BodyHead } from './Body.ts';
import { Fight, type Asks } from './Fight.ts';
import { Flyer, type FlyWish } from './Flyer.ts';
import type { GroundAt } from './FourLegs.ts';
import { Heads, necksOf } from './Heads.ts';
import { Tail } from './Tail.ts';
import { Beating, BORNE, Wings, type Flies, type WingBones } from './Wings.ts';
import { about, add, after, angle, blend, chances, clamp, cross, dot, ease, facing, mix, size, slerp, Spring, sub, times, turned, unit, wander, type Turn, type Vec } from './turns.ts';

/** At rest it glides: level, its wings spread flat, its feet behind it. */
export interface BirdHead extends BodyHead {
	plan: 'bird';
	spine: number[];
	neck: number[];
	head: number;
	nose: Vec;
	wings: WingBones[];
	tail: { root: number; fans: number[]; end: number };
	/** long plumes, and what stands on its head */
	hangs: { bones: number[]; kind: string; long: number }[];
	legs: BirdLeg[];
}

const LEFT: Vec = [ 1, 0, 0 ], UP: Vec = [ 0, 1, 0 ], AHEAD: Vec = [ 0, 0, 1 ], G = 9.81, ROUND = 2 * Math.PI;
/** how hard it slows down to land, on the whole ( m/s2 ) */
const SLOWS = 3;
/** how far up it bears its neck in the air from how that lies at rest, and by how much more a neck twice as long as its trunk is bent up from the breast, to come over again towards the head ( rad ). Its head sits on the end of the neck as on a post, looking ahead: with the neck laid level under it the nape folds in behind the head, and it looks drawn into a hood; and a neck that hangs from its bow looks broken off */
const BEARS = 0.5, CURLS = 0.3;
/** how far under it its wings reach as they beat down, and it goes down meanwhile ( of a wing's length ) */
const DOWN = 1;
export class Bird {

	readonly body: BirdHead;
	readonly bones: Bones;
	readonly goer: Flyer;
	/** what it does when it fights */
	readonly fight: Fight;
	private hop: Hop | null = null;
	/** whom it fights, and how far it has its eyes on him: they leave him as slowly as they came */
	private foe: Vec | null = null;
	private readonly minds = new Spring();
	private readonly bearing: Bearing;
	/** the speed it goes at with ease ( m/s ) */
	readonly easy: number;
	time = 0;
	readonly beating: Beating;

	private readonly flies: Flies;
	private readonly ground: GroundAt;
	private readonly seed: number;
	/** the root of its wing's length */
	private readonly slow: number;
	private readonly wings: Wings;
	private readonly middle: Vec;
	private readonly plumes: Tail[];
	private readonly bank = new Spring();
	private readonly nose = new Spring( 0.06 );
	private readonly swept = new Spring();
	private readonly brakes = new Spring();
	private gaze: Vec;
	/** what it is about, for how long ( s ), and where it stands, is to stand or stood last */
	does: 'flies' | 'lands' | 'stands' | 'leaps' = 'flies';
	private since = 0;
	private stance: Stance | null = null;
	private path: Descent | null = null;
	/** past the place it is to land at, to come back to it from farther off */
	private past = false;
	/** how far its legs have come from trailing to standing, all together */
	private grips = 0;
	/** how far its body lies as it is told and not as its way does, and how it is pitched then */
	private readonly told = new Spring();
	private readonly lean = new Spring();
	/** how far it is at rest: its neck up, its plumes hanging */
	private readonly rests = new Spring();
	private readonly shut = new Spring();
	/** how fast it goes on its feet, and what it stands off their middle by */
	private sways: Vec = [ 0, 0, 0 ];
	private readonly shifts = new Spring();
	private shiftTo = 0;
	private readonly legs: BirdLegs;
	/** how far its tail reaches behind it, without the plumes ( m ) */
	private readonly fan: number;
	/** how each bone of its neck lies in the air, from how it lies at rest: a long neck is borne in a bow, up from the breast and over to the head, as a heron's is; straight out before it, it would look pulled */
	private readonly curls: Turn[];
	/** what heads it has besides the first */
	private readonly heads: Heads;
	private readonly dice: () => number;
	/** where its head turns to from where its body does ( to its left, up, on its side ), and when it looks elsewhere */
	private readonly glance = [ new Spring(), new Spring(), new Spring() ];
	private looks = { at: [ 0, 0, 0 ] as Vec, till: 0, moves: 6, ruffles: 9 };

	constructor( body: BirdHead, flies: Flies, ground: GroundAt, at: { x: number; y: number; z: number; heading: number }, seed = 1 ) {

		this.body = body;
		this.bearing = bearingOf( body );
		this.flies = flies;
		this.ground = ground;
		this.seed = seed;
		this.bones = new Bones( body );
		const long = body.wings[ 0 ].long, slow = this.slow = Math.sqrt( long ), way: Vec = [ Math.sin( at.heading ), 0, Math.cos( at.heading ) ], p = body.at;
		this.easy = flies.ease * slow;
		this.goer = new Flyer( { starts: 3.2, brakes: 3, tight: 1.5 * long, load: 1.5, nimble: 1.9 / slow, steep: 0.9 }, [ at.x, at.y, at.z ], way, this.easy );
		this.gaze = way;
		this.dice = chances( seed * 13 + 5 );
		this.wings = new Wings( body, flies, this.easy, seed );
		this.beating = new Beating( flies, slow, seed );
		const roots = body.wings.map( ( w ) => p[ w.bones[ 0 ] ] );
		this.middle = times( roots.reduce( ( s, r ) => add( s, r ), [ 0, 0, 0 ] as Vec ), 1 / roots.length );
		this.legs = new BirdLegs( body, this.middle );
		this.fight = new Fight( { high: long, front: body.nose[ 2 ] - this.middle[ 2 ], slow: Math.max( 0.5, Math.sqrt( long / 1.1 ) ), runs: 1.7 * this.easy, bears: bearingOf( body ) } );
		const { neck, head } = body, necked = neck.reduce( ( s, b, i ) => s + size( sub( p[ neck[ i + 1 ] ?? head ], p[ b ] ) ), 0 ), trunk = size( sub( p[ neck[ 0 ] ?? head ], p[ body.tail.root ] ) );
		this.curls = neck.map( ( _, i ) => facing( 0, BEARS * Math.min( ( i + 1.5 ) / 3, 1 ) + CURLS * ease( 0.5, 1.6, necked / trunk ) * ( 0.6 * Math.cos( Math.PI * i / Math.max( neck.length - 1, 1 ) ) + 0.4 ) ) );
		this.heads = new Heads( necksOf( body ), body.at, seed, long );
		this.fan = Math.max( 2 * size( sub( p[ body.tail.end ], p[ body.tail.root ] ) ), 0.1 );
		this.plumes = body.hangs.map( ( h ) => new Tail( h.bones, p, h.kind === 'crest' ? { root: 3.2, tip: 2.2, damp: 0.45, air: 0.012 } : { root: 1.7 / slow, tip: 0.6 / slow, damp: 0.55, air: 0.045 } ) );
		this.lay( 1 / 60, true );
		this.plumes.forEach( ( h, k ) => h.put( this.bones.at[ h.bones[ 0 ] ], ( i ) => this.hung( h, k, i ) ) );
		this.lay( 1 / 60, true );

	}

	get at(): Vec { return this.goer.at; }
	get gliding(): boolean { return this.beating.strength.value < 0.25; }

	/** The way it needs to slow down and land in ( m ), from the speed it has. */
	get landing(): number { return this.goer.speed ** 2 / ( 2 * SLOWS ) + 0.8 * this.body.wings[ 0 ].long; }

	step( dt: number, wish: FlyWish ): void {

		this.time += dt;
		this.since += dt;
		const { goer, fight } = this, asks = fight.flies( dt, { at: goer.at, way: goer.course, speed: goer.speed, stands: this.does !== 'flies', room: goer.at[ 1 ] - this.ground( goer.at[ 0 ], goer.at[ 2 ] ) - 1.1 * this.legs.long, beats: Math.max( 0, DOWN * this.body.wings[ 0 ].long - 1.1 * this.legs.long ) } );
		if ( asks ) wish = asks;
		if ( this.does === 'stands' ) this.stands( dt, wish, asks );
		else if ( this.does === 'leaps' ) this.leaps( dt );
		else if ( this.does === 'lands' ) this.lands( dt, wish );
		else this.fly( dt, wish.land ? this.comes( dt, wish, wish.land ) : wish );
		if ( asks && this.does === 'flies' ) goer.at = add( goer.at, asks.thrown );
		if ( asks?.look ) this.foe = asks.look;
		this.minds.step( asks?.look ? 1 : 0, 1.6 / this.slow, dt );
		this.look( dt, asks ? { ...wish, look: null } : wish );
		this.heads.step( dt, this.time, 0, 0, clamp( this.rests.value, 0, 1 ) );
		this.lay( dt, false );

	}
	private now( does: Bird[ 'does' ] ): void { this.does = does; this.since = 0; }

	/** Through the air. */
	private fly( dt: number, wish: FlyWish ): void {

		const { goer, slow, easy } = this;
		// (down it goes faster and up slower, and every stroke takes it on a little)
		const w = this.beating.strength.value, was = goer.at;
		goer.step( dt, { ...wish, speed: wish.speed * clamp( 1 - 0.85 * goer.way[ 1 ] + 0.08 * ( w - 0.4 ), 0.62, wish.hard ? 1.2 : 1.7 ) } );
		const fast = goer.speed / easy, climb = goer.way[ 1 ];
		// ---- how hard it must beat, and whether it may glide
		const need = 0.45 + 3.2 * climb + ( climb < - 0.1 ? 0 : 0.14 * goer.gain ) + 1.2 * Math.max( 0, 0.85 - fast );
		this.beats( dt, need, climb );
		this.lies( dt );
		this.grips = Math.max( 0, this.grips - dt / ( 0.5 * slow ) );
		// (its feet leave the ground as gently as they came: more and more they go with it)
		if ( this.stance && this.grips ) { const by = add( goer.at, was, - 1 ), k = Math.min( 1, 2.5 * ( 1 - this.grips ) ); this.stance.feet = this.stance.feet.map( ( f ) => add( f, by, k ) ); }
		this.told.step( 0, 0.75 / slow, dt );
		this.lean.step( this.pitched, 0.75 / slow, dt );
		this.rests.step( 0, 1.1 / slow, dt );
		const folds = - this.fight.of( 'wings' );
		this.shut.step( clamp( folds, 0, 0.92 ), ( this.fight.does ? 4.5 : 2.4 ) / slow, dt );

	}
	/** It beats its wings as hard as it must, and as a move asks: harder, or it holds them up for the stroke that comes. */
	private beats( dt: number, need: number, climb: number ): void {

		const told = this.fight.of( 'beats' );
		if ( told < - 0.4 ) this.beating.raises( dt, 1 );
		else this.beating.step( dt, need + 1.5 * told, climb );

	}

	/** How it lies in the air: by its bends, its speed and how it slows down. */
	private lies( dt: number ): void {

		const { goer, slow, easy } = this, fast = goer.speed / easy, pull = cross( goer.bending, goer.course ), side = dot( pull, unit( cross( UP, goer.course ) ) ) * goer.speed;
		this.bank.step( - Math.atan( side / G ), 0.95 / slow, dt, 0.9 );
		this.nose.step( 0.05 + 0.4 * ease( 0.95, 0.4, fast ), 0.7 / slow, dt );
		this.swept.step( ease( 1.05, 1.9, fast ), 0.5 / slow, dt );
		this.brakes.step( clamp( - goer.gain / 2.5, 0, 1 ) + ease( 0.9, 0.5, fast ), 0.7 / slow, dt );

	}
	/** How its body is pitched by its way ( rad ). */
	private get pitched(): number { return Math.asin( clamp( this.goer.way[ 1 ], - 1, 1 ) ) + this.nose.value; }

	/** The way to a place it is to stand at: low over the ground to where it can let itself down, and round again from farther off where it comes to it badly. */
	private comes( dt: number, wish: FlyWish, land: Vec ): FlyWish {

		const { goer, legs, easy, ground } = this, long = this.body.wings[ 0 ].long, needs = this.landing, dx = land[ 0 ] - goer.at[ 0 ], dz = land[ 2 ] - goer.at[ 2 ], far = Math.hypot( dx, dz );
		const yaw = Math.atan2( goer.course[ 0 ], goer.course[ 2 ] ), off = Math.abs( angle( Math.atan2( dx, dz ) - yaw ) ), high = goer.at[ 1 ] - ground( land[ 0 ], land[ 2 ] ) - legs.long;
		if ( far < 1.15 * needs && far > 0.7 * needs && off < 0.6 && high < 0.75 * needs ) {

			// (it stands the way it comes, and still goes a little as it touches the ground)
			const heading = Math.atan2( dx, dz ), stance = this.stance = legs.stance( land[ 0 ], land[ 2 ], heading, ground ), v = add( ahead( heading ), UP, - 0.55 ), to = { at: add( legs.over( stance, 0.97 ), ahead( heading ), - 0.1 * legs.long ), v: times( v, 0.13 * easy ) };
			const fast = times( goer.way, goer.speed ), a = add( times( goer.way, goer.gain ), cross( goer.bending, goer.course ), goer.speed );
			this.path = new Descent( { at: goer.at, v: fast, a }, to, 1.9 * size( sub( to.at, goer.at ) ) / goer.speed );
			this.past = false;
			this.lean.put( this.pitched );
			this.lean.speed = 0;
			this.now( 'lands' );
			// (this step it still goes by itself)
			this.since = dt;

		}
		if ( this.past ? far > 2.2 * needs : far > needs || off < 0.5 && high < needs && far > 0.75 * needs ) this.past = false;
		else if ( far < 0.75 * needs || off > 1.1 ) this.past = true;
		const flat = this.past ? unit( [ goer.course[ 0 ], 0, goer.course[ 2 ] ] ) : unit( [ dx, 0, dz ] ), over = Math.min( ...[ 0, 0.6, 1.2 ].map( ( s ) => goer.at[ 1 ] - ground( goer.at[ 0 ] + goer.course[ 0 ] * goer.speed * s, goer.at[ 2 ] + goer.course[ 2 ] * goer.speed * s ) ) );
		// (it climbs no higher than it is for the slope it comes down by)
		const to = Math.min( ( this.past ? 0.42 * needs : 0.36 * needs + 0.3 * Math.max( 0, far - needs ) ) - high, Math.max( 0, 0.4 * needs - high ) ), sinks = Math.max( 0, - goer.course[ 1 ] ) * goer.speed, rises = clamp( to / Math.max( 0.45 * ( this.past ? 0 : far ), 1.7 * goer.speed ), - 0.6, 0.5 );
		return { ...wish, way: unit( add( flat, UP, over - 0.9 * sinks < 1.3 * long ? Math.max( rises, 0.25 ) : rises ) ), speed: Math.min( Math.max( wish.speed, 0.8 * easy ), mix( 0.85 * easy, 1.6 * easy, ease( 1.5, 4, far / needs ) ) ) };

	}

	/** Down to the ground on the way it has laid out, slower and slower, leaning back. */
	private lands( dt: number, wish: FlyWish ): void {

		const { goer, slow, path, since } = this, { at, v, a } = path!.at( since ), part = since / path!.seconds;
		goer.led( at, unit( v ), size( v ), a );
		this.lies( dt );
		this.beating.step( dt, part < 0.3 ? 0.3 : 1.25, part < 0.3 ? - 0.05 : 0.3 );
		this.grips = clamp( ( part - 0.42 ) / 0.45, 0, 1 );
		this.told.step( ease( 0.25, 0.6, part ), 1.6 / slow, dt );
		this.lean.step( mix( 0.25, this.legs.pitch ? 0.5 + 0.95 * this.legs.pitch : 0.5, ease( 0.35, 0.72, part ) ), 1.5 / slow, dt );
		if ( part >= 1 ) { this.sways = v; this.now( 'stands' ); }
		// (it may think better of it while it is still high and fast enough to; later it touches the ground first)
		else if ( ! wish.land && part < 0.45 ) this.now( 'flies' );

	}

	/** On its feet: it gives way as it comes down on them, folds its wings, and shifts its weight now and then. */
	private stands( dt: number, wish: FlyWish, asks: Asks | null ): void {

		const { goer, slow, legs, since, time, looks, dice, fight } = this, land = wish.land ?? null;
		this.steps( dt, asks );
		const stance = this.stance!, heading = ahead( stance.yaw ), opens = clamp( fight.of( 'wings' ), 0, 1 );
		if ( since > 0.8 * slow && wish.speed > 0 && ( ! land || Math.hypot( land[ 0 ] - stance.x, land[ 2 ] - stance.z ) > this.body.wings[ 0 ].long ) ) { this.now( 'leaps' ); return; }
		if ( time > looks.moves ) { looks.moves = time + mix( 4, 11, dice() ); looks.at[ 2 ] = 0; this.shiftTo = mix( - 1, 1, dice() ); }
		if ( time > looks.ruffles ) looks.ruffles = time + mix( 7, 18, dice() );
		const side = 0.05 * legs.long * this.shifts.step( this.shiftTo, 0.8 / slow, dt ), breath = 0.006 * legs.long * Math.sin( ROUND * 0.32 * time / slow );
		this.bears( dt, add( add( legs.over( stance, legs.easy ), turned( about( UP, stance.yaw ), LEFT ), side ), UP, breath ), ( this.hop ? 3.4 : 1.5 ) / slow );
		goer.led( goer.at, heading, 0, [ 0, 0, 0 ] );
		this.settles( dt, legs.pitch, 1.25 / slow );
		if ( Math.abs( fight.of( 'beats' ) ) > 0.06 ) this.beats( dt, 0, 1 ); else this.beating.rests( dt );
		// (it shakes its wings into place)
		const ruffled = looks.ruffles - time < 0.32 * slow ? 0.86 : 1;
		this.shut.step( since > 0.16 * slow ? ruffled * ( 1 - opens ) : 0, ( fight.does ? 4.5 : ruffled < 1 ? 3.2 : 1.35 ) / slow, dt );
		this.rests.step( since > 0.1 * slow ? 1 : 0, 1.0 / slow, dt );

	}
	/** Who fights turns on its feet to face the other, a step at a time, and leaps aside or back. */
	private steps( dt: number, asks: Asks | null ): void {

		const { legs, slow, ground } = this, from = this.stance!;
		if ( asks?.hops ) {

			const [ on, aside, lasts ] = asks.hops, at = add( add( [ from.x, 0, from.z ], ahead( from.yaw ), on ), turned( about( UP, from.yaw ), LEFT ), aside );
			this.hop = new Hop( from, legs.stance( at[ 0 ], at[ 2 ], from.yaw, ground ), lasts, 0.3 * legs.long + 0.12 * Math.hypot( on, aside ), true );

		} else if ( asks && ! this.hop && ( asks.way[ 0 ] || asks.way[ 2 ] ) ) {

			const off = angle( Math.atan2( asks.way[ 0 ], asks.way[ 2 ] ) - from.yaw );
			if ( Math.abs( off ) > 0.22 ) this.hop = new Hop( from, legs.stance( from.x, from.z, from.yaw + clamp( off, - 0.9, 0.9 ), ground ), 0.36 * slow, 0.22 * legs.long, false );

		}
		if ( ! this.hop ) return;
		this.stance = this.hop.step( dt );
		if ( this.hop.done ) this.hop = null;

	}
	/** Down on its legs with its wings up, and off. */
	private leaps( dt: number ): void {

		this.hop = null;
		const { goer, slow, legs, since, easy } = this, stance = this.stance!, crouch = 0.42 * slow, push = 0.13 * slow, heading = ahead( stance.yaw ), rises = 0.86;
		if ( since < crouch ) {

			this.bears( dt, add( legs.over( stance, 0.86 * legs.easy ), heading, 0.12 * legs.long * ease( 0, crouch, since ) ), 2 / slow );
			goer.led( goer.at, heading, 0, [ 0, 0, 0 ] );
			this.beating.raises( dt, since / crouch );

		} else {

			const fast = 0.42 * easy * Math.min( 1, ( since - crouch ) / push + 0.1 ), way = ahead( stance.yaw, rises );
			this.sways = blend( this.sways, times( way, fast ), 0.5 );
			goer.led( add( goer.at, this.sways, dt ), way, size( this.sways ), [ 0, 0, 0 ] );
			this.beating.step( dt, 1.3, 1 );
			if ( since > crouch + push ) this.now( 'flies' );

		}
		this.settles( dt, since < crouch ? legs.pitch - 0.12 : legs.pitch + 0.25, 1.8 / slow );
		this.shut.step( 0, 1.9 / slow, dt );
		this.rests.step( 0, 1.2 / slow, dt );

	}

	/** The middle of its body, borne by its legs as by springs. */
	private bears( dt: number, to: Vec, rate: number ): void {

		const w = ROUND * rate, k = w * w * dt, f = 1 + 2 * dt * 0.85 * w + k * dt, { goer } = this;
		this.sways = [ 0, 1, 2 ].map( ( i ) => ( this.sways[ i ] + k * ( to[ i ] - goer.at[ i ] ) ) / f ) as Vec;
		goer.at = add( goer.at, this.sways, dt );

	}
	/** On its legs: what it does in the air comes to rest. */
	private settles( dt: number, pitch: number, rate: number ): void {

		this.grips = 1;
		this.told.step( 1, 2 * rate, dt );
		this.lean.step( pitch, rate, dt );
		for ( const s of [ this.bank, this.swept, this.brakes ] ) s.step( 0, rate, dt );
		this.nose.step( 0.3, rate, dt );

	}

	/** It looks where it is going to be, and about. */
	private look( dt: number, wish: FlyWish ): void {

		const { goer, time, seed, slow, looks, dice, glance, bearing: { quick, often, wide, over, tilts } } = this, soon = Math.sqrt( slow );
		// (standing it holds its head quite still, and turns it all at once to look at something else)
		if ( time > looks.till ) {

			const side = mix( - 1, 1, dice() );
			looks.at = [ 1.25 * wide * side * Math.abs( side ) ** 0.4, over + wide * mix( - 0.35, 0.22, dice() ), dice() < 0.3 + tilts ? ( 1 + 2 * tilts ) * mix( - 0.4, 0.4, dice() ) : 0 ];
			looks.till = time + soon / often * ( dice() < 0.35 ? mix( 0.25, 0.6, dice() ) : mix( 0.8, 3, dice() ) );

		}
		if ( wish.look && this.stance ) { const to = sub( wish.look, this.bones.at[ this.body.head ] ); looks.at = [ clamp( angle( Math.atan2( to[ 0 ], to[ 2 ] ) - this.stance.yaw ), - 1.6, 1.6 ), clamp( Math.atan2( to[ 1 ], Math.hypot( to[ 0 ], to[ 2 ] ) ), - 0.8, 0.6 ), looks.at[ 2 ] ]; }
		const { foe } = this, minds = clamp( this.minds.value, 0, 1 );
		if ( foe && minds > 1e-3 && this.stance ) { const to = sub( foe, this.bones.at[ this.body.head ] ); looks.at = [ mix( looks.at[ 0 ], clamp( angle( Math.atan2( to[ 0 ], to[ 2 ] ) - this.stance.yaw ), - 1.6, 1.6 ), minds ), mix( looks.at[ 1 ], clamp( Math.atan2( to[ 1 ], Math.hypot( to[ 0 ], to[ 2 ] ) ), - 0.9, 0.6 ), minds ), looks.at[ 2 ] * ( 1 - minds ) ]; }
		glance.forEach( ( s, i ) => s.step( looks.at[ i ], 3.4 * Math.min( quick, 1.4 ) / soon, dt ) );
		const on = add( goer.course, cross( goer.bending, goer.course ), 0.35 ), left = unit( cross( UP, goer.course ) );
		const at = foe && minds > 1e-3 ? unit( sub( foe, goer.at ) ) : null, to = wish.look ? unit( sub( wish.look, goer.at ) ) : unit( add( add( on, left, 0.22 * wander( time * 0.4 / slow, seed ) ), UP, 0.12 * wander( time * 0.45 / slow, seed + 3 ) - 0.05 ) );
		this.gaze = unit( blend( this.gaze, unit( blend( goer.course, to, wish.look ? 0.85 * ease( - 0.4, 0.6, dot( to, goer.course ) ) : 1 ) ), 1 - Math.exp( - 5 * dt ) ) );
		if ( at ) this.gaze = unit( blend( this.gaze, unit( blend( goer.course, at, 0.9 * ease( - 0.4, 0.6, dot( at, goer.course ) ) ) ), minds * ( 1 - Math.exp( - 9 * dt ) ) ) );

	}

	private lay( dt: number, first: boolean ): void {

		const { bones, body, goer, beating: { phase, strength: { value: w } }, slow, time, seed, middle } = this, { rest } = bones, f = this.flies.rate / slow, roll = this.bank.value;
		const way = goer.way, yaw = Math.atan2( way[ 0 ], way[ 2 ] ), pitch = Math.asin( clamp( way[ 1 ], - 1, 1 ) ), told = clamp( this.told.value, 0, 1 ), rests = clamp( this.rests.value, 0, 1 ), shut = clamp( this.shut.value, 0, 1 );
		// ---- what a move asks of it, over all that
		const { fight } = this, { spin } = fight, turns = fight.of( 'yaw' ) + spin, rears = fight.of( 'rears' ), scale = mix( 0.5 * body.wings[ 0 ].long, this.legs.long, told ), shakes = fight.of( 'shakes' ), shake = ( k: number ): number => shakes ? shakes * Math.sin( ROUND * ( 8.5 + 1.7 * k ) * time / slow + 2 * k ) : 0;
		const bows = fight.of( 'neck' ), winds = Math.abs( fight.of( 'coils' ) ), sways = fight.of( 'neckYaw' ), curl = ( i: number, n: number ): Turn => facing( sways * ( i + 1 ) / n, bows * ( 0.4 + 0.6 * ( i + 1 ) / n ) + winds * ( n > 1 ? 1.25 * Math.cos( Math.PI * i / ( n - 1 ) ) : 0.4 ) + 0.02 * shake( 1 ) );
		// ---- its body: every beat bears it up, and it sinks between
		const bears = 0.85 * G / ( ROUND * f ) ** 2, heave = - bears * w * Math.cos( ROUND * ( phase - BORNE ) ), nods = 0.045 * w * Math.sin( ROUND * ( phase - 0.1 ) );
		const even = facing( yaw + turns, mix( pitch + this.nose.value, this.lean.value, told ) + rears + 0.012 * shake( 0 ), roll + fight.of( 'roll' ) ), trunk = after( even, about( LEFT, nods ) ), up = turned( even, UP );
		const goes = turned( facing( yaw ), times( [ fight.of( 'aside' ), fight.of( 'hips' ), fight.of( 'ahead' ) ], scale ) ), middled = add( goer.at, goes ), root = add( add( middled, turned( trunk, sub( rest[ 0 ], middle ) ) ), up, heave );
		bones.clear();
		for ( const b of body.spine ) bones.point( b, trunk );
		// ---- its neck gives way so that its head stays on its way
		const steady = facing( yaw + turns, ( pitch + 0.6 * this.nose.value ) * ( 1 - told ) + 0.45 * rears, 0.45 * roll ), n = body.neck.length, from = body.neck[ 0 ] ?? body.head, base = add( root, turned( trunk, sub( rest[ from ], rest[ 0 ] ) ) );
		const off = sub( add( middled, turned( steady, sub( rest[ body.head ], middle ) ) ), add( base, turned( trunk, sub( rest[ body.head ], rest[ from ] ) ) ) ), long = size( sub( rest[ body.head ], rest[ from ] ) );
		// (a short neck does a part of it all the time, and none is stretched to its end)
		const part = times( off, Math.min( 1, 0.24 * long / bears ) ), far = size( part ), most = 0.6 * long, by = times( part, most * Math.tanh( far / Math.max( most, 1e-6 ) ) / Math.max( far, 1e-6 ) );
		let bend: Vec = [ 0, 0, 0 ];
		const curls = bows || winds || sways || shakes ? this.curls.map( ( q, i ) => after( curl( i, n ), q ) ) : this.curls;
		for ( let k = 0; k < 4 && n; k ++ ) {

			const b = size( bend ), axis = times( bend, 1 / Math.max( b, 1e-9 ) );
			let at: Vec = [ 0, 0, 0 ], was: Vec = [ 0, 0, 0 ];
			body.neck.forEach( ( bone, i ) => {

				const q = b < 1e-6 ? trunk : after( about( axis, b * ( i + 1 ) / n ), trunk ), curled = curls[ i ], link = turned( curled, sub( rest[ body.neck[ i + 1 ] ?? body.head ], rest[ bone ] ) );
				bones.point( bone, after( q, curled ) );
				at = add( at, turned( q, link ) );
				was = add( was, turned( trunk, link ) );

			} );
			bend = add( bend, cross( at, sub( by, sub( at, was ) ) ), 1 / Math.max( dot( at, at ), 1e-6 ) );

		}
		const [ aside, lifts, tilts ] = this.glance.map( ( s ) => s.value ), nods_ = fight.of( 'head' ) + 0.02 * shake( 2 ), wags = fight.of( 'headYaw' ), looks = facing( Math.atan2( this.gaze[ 0 ], this.gaze[ 2 ] ) + spin + 0.6 * sways + wags, ( 1 - 0.6 * told ) * Math.asin( clamp( this.gaze[ 1 ], - 1, 1 ) ) + nods_, 0.2 * roll + fight.of( 'headRoll' ) );
		// (standing its neck goes up in a bow, and a part of the way round with its head)
		if ( rests > 1e-3 && this.legs.pitch ) body.neck.forEach( ( bone, i ) => { const f = ( i + 0.5 ) / n; bones.point( bone, slerp( bones.pointed( bone )!, after( facing( yaw + turns + 0.5 * f * aside, mix( 0.95, 0.7, f ) + 0.55 * Math.sin( Math.PI * f ) + 0.2 * f * lifts + 0.5 * rears ), curl( i, n ) ), rests ) ); } );
		bones.point( body.head, rests > 1e-3 ? slerp( looks, this.legs.pitch ? facing( yaw + turns + aside + 0.6 * sways + wags, lifts + nods_, tilts + fight.of( 'headRoll' ) ) : after( trunk, facing( 0.16 * aside + wags, 0.2 * lifts + nods_, 0.2 * tilts ) ), rests ) : looks );
		// (the others go as the first does, joint by joint, and look where they like)
		if ( body.grown ) this.heads.tells( { neck: bows, head: nods_, yaw: sways, wags, coils: winds } );
		if ( body.grown ) this.heads.lay( bones, ( along ) => bones.pointed( body.neck[ Math.round( along * ( n + 1 ) ) - 1 ] ?? body.head )! );
		// ---- its legs hang a little behind what the body does
		this.legs.lay( bones, root, trunk, this.stance, ( l ) => ease( 0, 0.94, this.grips - 0.06 * ( l % 2 ) ), ( l, j ) => after( trunk, about( LEFT, 0.035 * ( j + 1 ) * w * Math.sin( ROUND * ( phase - 0.2 - 0.12 * j ) ) - 0.1 * this.brakes.value + 0.03 * wander( time * 0.7 + 5 * l, seed + 20 + j ) ) ), ( side ) => fight.of( 'legs' ) + ( side === 0 || side === fight.side ? Math.abs( fight.of( 'kicks' ) ) : 0 ) );
		// ---- its tail: opened and let down to brake, twisted against its roll
		const { tail } = body, open = clamp( - 0.2 + 0.55 * this.brakes.value + 0.25 * Math.abs( roll ) + 0.7 * Math.abs( fight.of( 'tail' ) ), - 0.22, 0.4 );
		// (and no lower than the ground lets it)
		const grown = add( root, turned( trunk, sub( rest[ tail.root ], rest[ 0 ] ) ) ), high = ( grown[ 1 ] - this.ground( grown[ 0 ], grown[ 2 ] ) - 0.06 * this.legs.long ) / this.fan, room = Math.asin( clamp( high, - 0.6, 0.85 ) ) + 1.9 * Math.max( 0, high - 0.85 ), lowers = - 0.05 - 0.35 * this.brakes.value - 0.07 * w * Math.sin( ROUND * ( phase - 0.18 ) ) + fight.of( 'tail' );
		const sinks = Math.asin( clamp( turned( trunk, AHEAD )[ 1 ], - 1, 1 ) ) - lowers, lifted = 0.08 * Math.log1p( Math.exp( ( sinks - room ) / 0.08 ) );
		const tailed = after( after( after( trunk, about( AHEAD, - 0.35 * roll ) ), about( UP, - fight.of( 'tailSide' ) ) ), about( LEFT, lowers + lifted ) );
		bones.point( tail.root, tailed );
		tail.fans.forEach( ( b, k ) => bones.point( b, after( tailed, about( UP, ( k ? 1 : - 1 ) * open ) ) ) );
		bones.point( tail.end, after( tailed, about( LEFT, 0.04 - 0.11 * w * Math.sin( ROUND * ( phase - 0.33 ) ) ) ) );
		this.wings.spread( bones, trunk, this.beating, this.swept.value, time, dt, shut, goer.at[ 1 ] - this.ground( goer.at[ 0 ], goer.at[ 2 ] ) );
		this.plumes.forEach( ( h, k ) => h.turns( body.hangs[ k ].kind === 'crest' ? bones.pointed( body.head )! : tailed ).forEach( ( q, i ) => bones.point( h.bones[ i ], q ) ) );
		bones.lay( root );
		this.wings.came( bones, first ? times( goer.way, goer.speed * dt ) : null );
		if ( ! first ) this.plumes.forEach( ( h, k ) => h.step( dt, bones.at[ h.bones[ 0 ] ], ( i ) => this.hung( h, k, i ), this.ground ) );

	}

	/** The way a link of a plume is held: as it grows, and more and more as the air takes it. */
	private hung( h: Tail, k: number, i: number ): Vec {

		const { goer, bones, body, time, slow, seed } = this, f = i / Math.max( h.bones.length - 1, 1 ), crest = body.hangs[ k ].kind === 'crest', grows = turned( bones.turn[ crest ? body.head : body.tail.root ], h.resting( i ) ), left = unit( cross( UP, goer.way ) );
		// (a wave runs down each, none quite as its neighbour's)
		const own = k * 1.9 + seed, t = time / slow, sway = 0.2 * Math.sin( ROUND * ( 0.62 * t - 0.85 * f ) + own ) + 0.16 * wander( 0.8 * t - 1.2 * f, k + 31 ), lifts = 0.14 * Math.sin( ROUND * ( 0.47 * t - 0.75 * f ) + 2.3 * own ) + 0.12 * wander( 0.7 * t - f, k + 57 );
		const blown = add( add( times( goer.way, - 1 ), left, sway ), UP, lifts - 0.03 );
		// (where no wind of its own bears it, it hangs)
		const borne = ease( 0.1, 0.8, goer.speed / this.easy ), hangs = crest ? 0 : ( 1 - borne ) * ( 0.2 + 0.9 * f );
		return unit( add( blend( grows, blown, crest ? 0.12 + 0.2 * f : borne * ( 0.15 + 0.8 * f ) ), UP, - hangs ) );

	}

}
