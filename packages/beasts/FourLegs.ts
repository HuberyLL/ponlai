// A beast on four legs, live: it is told each moment where to go, and stands, walks, trots, gallops, turns and
// stops there on whatever ground there is.
//
// Nothing is played back. What the gaits ( Gait.ts ) say is how a leg goes through its round; when it does and
// where it lands is found as it goes. Each leg keeps a round of its own, drawn toward its place in the gait: a foot
// on the ground stays where it stands until its round takes it off; in the air it goes to where its shoulder or
// hip will be over it in the middle of its next stand. So a gait passes into another, a bend is taken and a halt
// made leg by leg. The trunk is carried over the feet, and the legs between are bent to fit.
import { bearingOf, type Bearing } from './Bearing.ts';
import { Bones, type FourLegged, type Leg } from './Body.ts';
import { along, climbed, gone, inManner, legRound, Mixed, type Gait, type LegGait, type LegName } from './Gait.ts';
import { Goer, type Means, type Wish } from './Goer.ts';
import { borne, Heads, necksOf } from './Heads.ts';
import { Tail, type Swing } from './Tail.ts';
import { Beating, Wings, type Beat, type Flies } from './Wings.ts';
import { about, add, after, angle, between, blend, chances, clamp, cross, dot, ease, facing, flick, laid, mix, part, RAD, size, slerp, Spring, sub, times, turned, unit, wander, type Turn, type Vec } from './turns.ts';

/** How high the ground is at x, z. */
export type GroundAt = ( x: number, z: number ) => number;

/** One leg as it goes. */
export interface Foot {
	readonly name: LegName;
	readonly leg: Leg;
	/** the part of its round it is at: under a half it stands */
	at: number;
	/** the same as its bones are bent by: it follows, where that jumps */
	seen: number;
	/** whether it is off the ground */
	up: boolean;
	/** the ball of the foot and the way the foot points, now, where it left the ground, and where it is to land */
	place: Vec;
	yaw: number;
	from: Vec;
	fromYaw: number;
	to: Vec;
	toYaw: number;
	/** how high over the ground it is ( m ) */
	high: number;
	/** where its ball is drawn */
	shown: Vec;
	/** how near its leg is to its whole length, 0 to 1, and how far it fell short ( m ) */
	tight: number;
	/** how far it was from its joint when it last stood */
	leash: number;
	/** how far its heel was pulled up as it last stood, where it stands on a hoof ( rad, down is less than 0 ) */
	heel: number;
	short: number;
	/** how far from under its shoulder or hip it is to land ( m ) */
	off: number;
	/** how much lower its shoulder or hip has to be for it to stand well ( m ) */
	lack: number;
	/** how this step differs from the one before: further ahead, further out ( m ), and higher or lower */
	strays: Vec;
	/** rounds a second, now */
	rate: number;
	/** the same without haste */
	beat: number;
	/** the foot's long bone, what folding adds to it, its toes and the shoulder blade, each a little behind what it is told ( rad ) */
	readonly late: { foot: Spring; fold: Spring; toes: Spring; blade: Spring; bladeUp: Spring; bladeAhead: Spring };
}

/** The way a leg's bones lie as the body stands. `sole`: how high what it stands on is over the ground; `toe`: how its toes lie
 * ( rad ), and `toes` how long they are when it stands on their tips. */
interface Standing { upper: Vec; lower: Vec; long: Vec; lengths: [ number, number, number ]; foot: number; blade: number; under: number; side: number; sole: number; toe: number; toes: number; splay: { knee: Vec; side: Vec } | null; /** how far ahead of the hips it hangs ( m ) */ along: number }

const G = 9.81;
const SIDE: Vec = [ 1, 0, 0 ], UP: Vec = [ 0, 1, 0 ], NOWHERE: Vec = [ 0, 0, 0 ];
const rise = ( a: Readonly<Vec>, b: Readonly<Vec> ) => Math.atan2( b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ) / RAD;
/** From level: how a tail is carried from its root to its tip at a walk, and at a run, back and up ( deg ), how far it
 * swings from side to side ( deg, at its root and more at its tip ), and how many waves of that lie along it. */
interface Carriage { walks: number[]; runs: number[]; sways: [ number, number ]; waves: number; swing: Swing }
const TAIL: Carriage = { walks: [ - 34, - 46, - 60, - 70, - 74, - 72, - 60, - 38, - 16 ], runs: [ - 14, - 8, 0, 6, 9, 8, 4, 0, - 4 ], sways: [ 5, 15 ], waves: 0.6, swing: { root: 2.2, tip: 1.1, damp: 0.55, air: 0.02 } };
/** the tail of one under a shell stands out stiffly behind and sways little */
const STUMP: Carriage = { walks: [ - 14, - 10, - 4, 4, 10, 14, 14, 12, 8 ], runs: [ - 8, - 4, 0, 4, 6, 6, 4, 2, 0 ], sways: [ 2, 16 ], waves: 0.7, swing: { root: 1.6, tip: 0.8, damp: 0.8, air: 0.02 } };
/** a tail several times as long as a leg is high floats behind, first down and then up in long waves */
const LONG_TAIL: Carriage = { walks: [ - 38, - 44, - 24, 4, 26, 34, 24, 4, - 14 ], runs: [ - 10, - 4, 6, 12, 10, 2, - 6, - 6, 2 ], sways: [ 8, 34 ], waves: 1.15, swing: { root: 1.7, tip: 0.55, damp: 0.7, air: 0.16 } };
/** a tail that is carried as a flame stands: up from its root, back in a bend, and its tip up again */
const FLAG: Carriage = { walks: [ 54, 68, 60, 42, 26, 20, 32, 56, 78 ], runs: [ 30, 38, 34, 20, 6, - 2, 2, 16, 32 ], sways: [ 5, 24 ], waves: 0.8, swing: { root: 1.9, tip: 0.8, damp: 0.75, air: 0.08 } };
/** how often a second a tail may be flicked, and an ear */
const FLICKS = 0.24, TWITCHES = 0.4;
/** how tails that stand in a fan swing, and a snake */
const FAN: Swing = { root: 1.5, tip: 0.6, damp: 0.6, air: 0.05 }, SNAKE: Swing = { root: 1.1, tip: 0.7, damp: 0.9, air: 0 };
/** how far under shoulder or hip a foot stays in the air ( of the leg's length ), and what is over nought, without a corner */
const LOWER = 0.3, soft = ( x: number, wide: number ) => wide * Math.log1p( Math.exp( x / wide ) );
/** How straight a leg gets, of its whole length: from where on it is held back in the air, how far at most, and from where on it
 * hurries off the ground. A paw's leg is never straight; a hoofed one stands on a column of bones. */
const BENT = [ 0.94, 0.985, 0.92 ], STRAIGHT = [ 0.975, 0.992, 0.972 ];
/** from how straight a leg on it pulls a hoof's heel up */
const PULLS = 0.955;
/** how far a body turns over a foot that stands ( rad ), and how much of that its leg goes along with */
const TWIST = 0.42, ALONG = 0.4;
/** how far a loose paw's toes stand up from the line of the foot ( deg ) */
const HANGS = 28;
// an upper arm or a thigh that is drawn up in the air comes no nearer to level than so much of the angle at which it stands below it,
// and is held back from so much of it on: past that the elbow would push up into the shoulder
const RAISED = 0.42, RISES = 0.78;
/** how long a pastern the rows of a hoof's folding are for ( of the hip's height ): a longer one that folds as far would lift the whole leg, and its knee comes up to its chest */
const PASTERN = 0.13;
/** how much of the way to the feet that bear it a body goes aside, and how much of the way they are behind it goes ahead */
const OVER = 0.34, PUSH = 0.07;
/** by how much two steps differ: ahead and aside ( of the hip's height ), and in how high the foot is lifted ( of that ) */
const STRAYS = [ 0.09, 0.05, 0.45 ];
/** how one with wings beats them as it runs: they help it along, and do not bear it. Shut they lie on its flanks, which stand steeper than a bird's */
const FLIES: Omit<Flies, 'beat' | 'ease'> = { rate: 2.1, beats: [ 2, 5 ], glides: [ 0.7, 1.6 ], bends: 0.45, shut: { wrist: [ 0.66, - 0.75, 0.1 ], hand: [ 0.01, - 0.02, - 1 ], inner: [ 1, 0.4, 0 ], outer: [ 1, 0.3, 0 ] } };
const SPINE = [ 0, 0.08, 0.3, 0.55, 0.8, 1 ];

/** how much of the way a cat's foot tips over its toes that of one under a shell does: it stands on the whole of it, as on the end of a pillar */
const PILLAR = 0.45;
/** and that of one that rolls over a flat foot from its heel to its toes */
const ROLLS = 0.8;
/** A gait whose feet say how far they are tipped from how they stand in the middle of a step, not how steep they are: for a foot no cat has. */
function tipped( gait: Gait, much: number ): Gait {

	const leg = ( l: LegGait ): LegGait => { const stands = along( l.foot, 0.25 ); return { ...l, foot: l.foot.map( ( x ) => much * ( x - stands ) ) }; };
	return { ...gait, legs: { fore: leg( gait.legs.fore ), hind: leg( gait.legs.hind ) } };

}

/** Where a knee is that stands out to the side of the line from hip to heel, and what is square to the leg there; none of a leg that goes under its body. */
function splayed( a: Vec, b: Vec, c: Vec ): Standing[ 'splay' ] {

	const down = unit( sub( c, a ) ), out = sub( b, a ), knee = unit( add( out, down, - dot( out, down ) ) );
	return Math.abs( knee[ 0 ] ) > 0.6 ? { knee, side: cross( knee, down ) } : null;

}

export class FourLegs {

	readonly body: FourLegged;
	readonly goer: Goer;
	readonly bones: Bones;
	readonly feet: Foot[];
	readonly mixed: Mixed;
	/** which gait it is going over to: 0 walk, 1 trot, 2 gallop */
	gait = 0;
	/** the part of the stride, by the left hind foot */
	at = 0;
	/** strides a second, now */
	pace = 0;
	/** how much of a gait's movement there is: 0 it stands, 1 at the walk's own speed and over */
	stir = 0;
	time = 0;

	private dt = 0;
	private readonly ground: GroundAt;
	private readonly high: number;
	/** the speed and the time that go with its size */
	readonly unitSpeed: number;
	private readonly unitTime: number;
	/** how much of a horse's or a cat's lift its feet have: what is heavy lifts them no higher than it has to, and folds its legs the less */
	private readonly light: number;
	private readonly standing: Standing[];
	private readonly hips0: Vec;
	private readonly chest0: Vec;
	private readonly long: number;
	/** all that swings on it, and how each link of that is carried */
	private readonly tails: { tail: Tail; on: number; carried: ( i: number ) => Vec }[] = [];
	private readonly carriage: Carriage;
	/** what heads it has besides the first */
	private readonly heads: Heads;
	/** how far ahead of its girdle a fore and a hind foot land at most, and how far behind it they leave the ground ( m ) */
	private readonly reach: [ number, number ][];
	private readonly seed: number;
	private readonly bend = new Spring();
	/** how far it leans into a bend: to the left, its left side down */
	private readonly lean = new Spring();
	private readonly nod = new Spring();
	private readonly under: [ Spring, Spring ];
	/** how far its hips and its chest are let down for a leg that would not reach the ground */
	private readonly sinks: [ Spring, Spring ] = [ new Spring(), new Spring() ];
	/** how far hips and chest are carried over the feet that bear them, to the left, and the whole ahead by their push ( m ) */
	private readonly over: [ Spring, Spring ] = [ new Spring(), new Spring() ];
	private readonly surge = new Spring();
	private readonly dice: () => number;
	private readonly lag = new Spring();
	private readonly lookYaw = new Spring();
	/** how many times as large as a tiger its body is, and no less than one */
	private readonly large: number;
	private readonly lookPitch = new Spring();
	private readonly lookRoll = new Spring();
	private readonly bears: Bearing;
	private readonly run = new Spring();
	private readonly stirred = new Spring();
	/** its wings, if it has any, how they beat, and how far they are folded */
	private readonly wings: Wings | null = null;
	private readonly beating: Beating | null = null;
	private readonly shut = new Spring( 1 );

	/** `beat`: how wings beat, for one that has them */
	constructor( body: FourLegged, gaits: readonly Gait[], means: Means, ground: GroundAt, at: { x: number; z: number; heading: number }, seed = 1, beat: Beat | null = null ) {

		this.body = body;
		this.bears = bearingOf( body );
		this.ground = ground;
		this.seed = seed;
		this.dice = chances( seed + 101 );
		this.goer = new Goer( means, at.x, at.z, at.heading );
		this.bones = new Bones( body );
		this.mixed = new Mixed( gaits.map( ( g ) => inManner( body.stiff ? tipped( g, PILLAR ) : body.flat ? tipped( g, ROLLS ) : g, body.goes ?? {} ) ) );
		this.high = body.high;
		// (one larger than the animal it is like goes more slowly by the root of its size, and that is how the eye tells that it is large:
		// only a little of that is taken back)
		this.unitSpeed = Math.sqrt( G * this.high ) * Math.max( 1, this.high / ( body.hoof ? 1.45 : 0.95 ) ) ** 0.12;
		this.unitTime = this.high / this.unitSpeed;
		this.light = Math.min( 1, body.hoof ? ( 1.4 / this.high ) ** 0.9 : ( 1 / this.high ) ** 0.5 );
		const rest = body.at, joint = ( kind: Leg[ 'kind' ] ): Vec => { const [ a, b ] = body.legs.filter( ( l ) => l.kind === kind ).map( ( l ) => rest[ l.bones[ 0 ] ] ); return [ 0, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ]; };
		this.hips0 = joint( 'hind' );
		this.chest0 = joint( 'fore' );
		this.long = this.chest0[ 2 ] - this.hips0[ 2 ];
		this.standing = body.legs.map( ( { kind, bones: [ a, b, c ], ball, blade, tip, sole, times }, _i, _all, on = body.hoof ? tip : ball ) => ( {
			upper: unit( sub( rest[ b ], rest[ a ] ) ), lower: unit( sub( rest[ c ], rest[ b ] ) ), long: unit( sub( rest[ ball ], rest[ c ] ) ),
			lengths: [ size( sub( rest[ b ], rest[ a ] ) ), size( sub( rest[ c ], rest[ b ] ) ), size( sub( rest[ ball ], rest[ c ] ) ) ],
			foot: rise( rest[ c ], rest[ ball ] ), blade: blade < 0 ? 0 : rise( rest[ blade ], rest[ a ] ), under: ( rest[ on ][ 2 ] - rest[ a ][ 2 ] ) / this.high, side: rest[ on ][ 0 ], sole: sole ?? rest[ on ][ 1 ], toe: rise( rest[ ball ], rest[ tip ] ) * RAD, toes: body.hoof ? size( sub( rest[ tip ], rest[ ball ] ) ) : 0, splay: splayed( rest[ a ], rest[ b ], rest[ c ] ), along: times ? rest[ a ][ 2 ] - ( kind === 'fore' ? this.chest0 : this.hips0 )[ 2 ] : 0,
		} ) );
		this.reach = [ 'fore', 'hind' ].map( ( kind ) => {

			const i = body.legs.findIndex( ( l ) => l.kind === kind ), { lengths: [ a, b, c ], sole, toes, toe } = this.standing[ i ], more = kind === 'fore' ? 0.06 * this.high : 0;
			const far = ( long: number, down: number ) => Math.sqrt( Math.max( 0, long * long - down * down ) ) + more, down = 0.93 * rest[ body.legs[ i ].bones[ 0 ] ][ 1 ] - sole;
			if ( toes === 0 ) { const all = far( 0.95 * ( a + b ) + 0.93 * c, down ); return [ all, all ]; }
			// (a hoof lands with its fetlock over its heel, and leaves with it straight over its toe)
			const most = a + b + c;
			return [ far( 0.95 * most, 1.03 * down + toes * Math.sin( toe ) ) + toes * Math.cos( toe ), far( 0.98 * most, 1.03 * down - 0.97 * toes ) + 0.2 * toes ];

		} );
		this.under = [ new Spring( ground( at.x, at.z ) ), new Spring( ground( at.x, at.z ) ) ];
		const { tail, grown = [], wings } = body, large = this.large = Math.max( 1, this.high / 1.2 );
		if ( wings && beat ) {

			const ease = 2.4 * this.unitSpeed;
			this.beating = new Beating( FLIES, Math.sqrt( wings[ 0 ].long ), seed );
			this.wings = new Wings( { ...body, wings }, { ...FLIES, beat, ease }, ease, seed );

		}
		this.carriage = body.stiff ? STUMP : body.flies ? FLAG : tail.length && size( sub( rest[ tail[ tail.length - 1 ] ], rest[ tail[ 0 ] ] ) ) > 1.8 * this.high ? LONG_TAIL : TAIL;
		if ( tail.length ) this.tails.push( { tail: new Tail( tail, rest, this.carriage.swing, large ), on: body.pelvis, carried: ( i ) => this.carried( i ) } );
		this.heads = new Heads( necksOf( body ), seed, large );
		grown.filter( ( g ) => g.kind !== 'neck' ).forEach( ( { bones, kind }, k ) => { const row = new Tail( bones, rest, kind === 'tail' ? FAN : SNAKE, large ), on = body.up[ bones[ 0 ] ]; this.tails.push( { tail: row, on, carried: ( i ) => kind === 'tail' ? this.fanned( row, on, k, i ) : this.coiled( row, on, i ) } ); } );
		this.feet = body.legs.map( ( leg, i ) => {

			const place = this.stands( i, this.goer, 0 );
			return { name: leg.times ?? `${ leg.kind }${ leg.side > 0 ? 'L' : 'R' }`, leg, at: 0.25, seen: 0.25, up: false, place, high: 0, yaw: at.heading, from: place, fromYaw: at.heading, to: place, toYaw: at.heading, shown: place, tight: 0, leash: 0, heel: 0, short: 0, off: 0, lack: 0, strays: [ 0, 0, 0 ], rate: 0, beat: 0, late: { foot: new Spring(), fold: new Spring(), toes: new Spring(), blade: new Spring(), bladeUp: new Spring(), bladeAhead: new Spring() } };

		} );
		this.under.forEach( ( s, i ) => s.put( this.groundUnder( i ) ) );
		this.lay();
		for ( const { tail: row, carried } of this.tails ) row.put( this.bones.at[ row.bones[ 0 ] ], carried );
		this.lay();

	}

	/** The speeds at which it goes over from a gait to the next faster one ( m/s ). */
	get changes(): [ number, number ] { return [ 0.62 * this.unitSpeed, 1.55 * this.unitSpeed ]; }

	step( dt: number, wish: Wish ): void {

		const { goer, mixed, feet } = this;
		this.dt = dt;
		this.time += dt;
		goer.step( dt, wish );

		// ---- how it goes: which gait, how long a stride, how many of them
		const slow = goer.speed / this.unitSpeed, quick = Math.max( slow, Math.abs( goer.turning ) * this.long * 0.55 / this.unitSpeed ), bound = goer.bound / this.unitSpeed;
		if ( this.gait === 0 && slow > 0.62 ) this.gait = bound > 1.6 ? 2 : 1;
		else if ( this.gait === 1 && slow < 0.5 ) this.gait = 0;
		else if ( this.gait === 1 && slow > 1.55 ) this.gait = 2;
		else if ( this.gait === 2 && slow < 1.25 && bound < 1.5 ) this.gait = slow < 0.5 ? 0 : 1;
		mixed.toward( this.gait, Math.max( this.pace, 0.5 ) * dt / 0.7 );
		const stride = Math.max( mixed.stride( quick ), 0.42 ) * this.high;
		// (from nothing where it stands, by the length of its steps)
		const least = mixed.stride( 0 ), whole = mixed.of( ( g ) => Math.min( g.stride, 1.4 ) );
		this.stir = clamp( this.stirred.step( clamp( ( mixed.stride( quick ) - least ) / ( whole - least ), 0, 1 ), 2.5, dt ), 0, 1 );

		// (it goes on stepping after it has stopped until every foot is where it stands well)
		const off = feet.map( ( f, i ) => { const n = this.stands( i, goer, 0 ); return Math.hypot( n[ 0 ] - f.place[ 0 ], n[ 2 ] - f.place[ 2 ] ) / this.high + ( f.up ? 0 : 0.3 * Math.abs( angle( f.yaw - goer.heading ) ) ); } );
		const going = quick > 0.03 || wish.speed > 0, needs = off.some( ( o ) => o > 0.09 ) || feet.some( ( f ) => f.up );
		// (and turning, it steps round so often that no foot stays far behind the way its body faces)
		const round = Math.abs( goer.turning ) * Math.min( 0.65, this.stand( 'fore', quick ) ) / TWIST;
		const pace = going || needs ? Math.max( quick * this.unitSpeed / stride, 0.2 / this.unitTime, Math.min( round, 0.5 / this.unitTime ) ) : 0;
		if ( pace > 0 && this.pace === 0 ) this.begin( off );
		this.pace = pace;
		this.at = part( this.at + pace * dt );

		// ---- the feet
		// (no foot stays on the ground for longer than its leg reaches from the front to the back)
		const longest = ( kind: Leg[ 'kind' ], i: number ) => Math.min( this.stand( kind, quick ), 0.9 * ( this.reach[ i ][ 0 ] + this.reach[ i ][ 1 ] ) / stride );
		const stands = { fore: longest( 'fore', 0 ), hind: longest( 'hind', 1 ) };
		feet.forEach( ( foot, i ) => {

			const { kind } = foot.leg, share = stands[ kind ], since = gone( foot.at, share );
			// (a leg can be hurried, but one that carries the body can hardly be held back: only a little too early it waits,
			// else it takes a quick step more)
			const late = part( this.at - mixed.lands( foot.name ) - since + 0.22 ) - 0.22, rate = pace * ( 1 + clamp( 3 * late, - 0.45, 0.6 ) );
			foot.beat = pace * 0.5 / ( foot.up ? 1 - share : share );
			if ( ! foot.up ) {

				// (the ground of a large world comes more finely as one nears it: who stands goes with it)
				foot.place[ 1 ] = this.ground( foot.place[ 0 ], foot.place[ 2 ] );
				// (a leg behind that is stretched nearly as far as it goes leaves the ground before its time)
				const pulled = foot.tight === 1 && foot.at > 0.15, other = share > 0.5 && feet.some( ( o ) => o !== foot && o.up && o.leg.kind === kind );
				foot.rate = pace > 0 ? rate * 0.5 / share * ( foot.at > 0.2 ? 1 + 3 * foot.tight : 1 ) : ( 0.25 - foot.at ) * 3;
				const next = pulled ? 0.5 : foot.at + dt * foot.rate;
				if ( next < 0.5 ) foot.at = next;
				else if ( pace > 0 && ( going || off[ i ] > 0.04 ) && ( pulled || ! other ) ) {

					// (what is left of the moment goes by the pace of the air)
					foot.at = 0.5 + Math.min( ( next - 0.5 ) * share / ( 1 - share ), 0.02 );
					foot.up = true;
					foot.from = foot.place;
					foot.fromYaw = foot.yaw;
					// (no two steps of a living thing are the same)
					foot.strays = [ ( this.dice() - 0.5 ) * STRAYS[ 0 ] * this.high, ( this.dice() - 0.5 ) * STRAYS[ 1 ] * this.high, ( this.dice() - 0.5 ) * STRAYS[ 2 ] ];
					foot.to = this.within( i, this.stands( i, goer.after( ( 1 - 0.5 * share ) / pace ), this.stir ), goer.after( ( 1 - share ) / pace ) );

				} else foot.rate = 0;
				if ( ! foot.up ) return;

			} else {

				foot.rate = Math.max( rate * 0.5 / ( 1 - share ), 0.5 / ( 1.5 * this.unitTime ) );
				foot.at += dt * foot.rate;

			}

			const left = Math.max( 0, 1 - foot.at ) / Math.max( foot.rate, 0.5 * pace / ( 1 - share ), 0.1 ), then = goer.after( left + 0.5 * share / Math.max( pace, 1e-3 ) * ( going ? 1 : 0 ) );
			// (the nearer it is to landing, the less it changes its mind)
			const mind = ( 1 - ease( 0.78, 0.97, foot.at ) ) * Math.min( 1, 14 * dt );
			const lands = goer.after( left );
			foot.to = blend( foot.to, this.within( i, this.stands( i, then, this.stir ), lands ), mind );
			foot.off = Math.hypot( ...this.offs( i, foot.to, lands ) );
			foot.toYaw = mix( foot.toYaw, foot.toYaw + angle( then.heading - foot.toYaw ), mind );
			if ( foot.at >= 1 ) {

				foot.leash = Math.min( foot.leash, 0 );
				foot.at = Math.min( ( foot.at - 1 ) * ( 1 - share ) / share, 0.05 );
				foot.up = false;
				foot.place = [ foot.shown[ 0 ], this.ground( foot.shown[ 0 ], foot.shown[ 2 ] ), foot.shown[ 2 ] ];
				foot.yaw = foot.toYaw;

			} else {

				const way = this.legs( kind, ( g ) => climbed( g.over, foot.at ) ), p = blend( foot.from, foot.to, way ), far = Math.hypot( foot.to[ 0 ] - foot.from[ 0 ], foot.to[ 2 ] - foot.from[ 2 ] );
				const high = this.legs( kind, ( g ) => along( g.lift, foot.at ) ) * Math.sqrt( clamp( far / ( 1.1 * this.high ), 0.14, 1 ) ) * ( 1 + foot.strays[ 2 ] ) * this.light;
				foot.high = Math.max( 0, high ) * this.high;
				foot.place = [ p[ 0 ], Math.max( p[ 1 ], this.ground( p[ 0 ], p[ 2 ] ) ) + foot.high, p[ 2 ] ];
				foot.yaw = foot.fromYaw + angle( foot.toYaw - foot.fromYaw ) * way;

			}

		} );

		// (a leg that leaves before its time is bent as quickly as it can be, not at once)
		for ( const f of feet ) f.seen = part( f.seen + Math.min( part( f.at - f.seen + 0.02 ) - 0.02, Math.max( 1.8 * Math.min( f.rate, 1.6 * f.beat ), 2.2 * pace, 1.5 ) * dt ) );

		// ---- what follows on springs
		const { speed, turning, gain } = goer;
		this.bend.step( clamp( turning * this.long / Math.max( speed, 0.55 * this.unitSpeed ) * 1.1, - 0.6, 0.6 ), 1.4, dt );
		this.lean.step( clamp( Math.atan( speed * turning / G ) * 0.75, - 0.4, 0.4 ), 1.3, dt );
		this.nod.step( clamp( gain / G * 0.16, - 0.08, 0.07 ), 1.6, dt );
		this.run.step( clamp( ( slow - 0.5 ) / 1.1, 0, 1 ), 0.9, dt );
		this.under.forEach( ( s, i ) => s.step( this.groundUnder( i ), 2.2, dt ) );
		this.sinks.forEach( ( s, i ) => s.step( Math.min( 0.14 * this.high, Math.max( 0, ...feet.filter( ( f ) => ( f.leg.kind === 'fore' ) === ( i === 1 ) ).map( ( f ) => f.lack ) ) ), 5.5, dt ) );
		this.weigh( dt );
		this.look( dt, wish );
		for ( const { tail, carried } of this.tails ) tail.step( dt, this.bones.at[ tail.bones[ 0 ] ], carried, this.ground );
		if ( this.beating ) this.flaps( dt, gain );
		this.lay();

	}

	/** Its wings open as it begins to run, and beat the harder the more it hastens; at rest it shakes them into place now and then. */
	private flaps( dt: number, gain: number ): void {

		const beating = this.beating!, runs = ease( 0.3, 0.75, this.run.value ), shakes = 0.16 * ease( 0.75, 0.95, wander( 0.21 * this.time, this.seed + 61 ) );
		this.shut.step( clamp( 1 - runs - shakes, 0, 1 ), runs > 0.5 ? 1.1 : 0.7, dt );
		if ( runs > 0.2 ) beating.step( dt, 0.45 * runs + 1.2 * gain / G, 0 );
		else beating.rests( dt );

	}

	/** The mean of what the gaits say of a leg. */
	private legs( kind: Leg[ 'kind' ], say: ( leg: LegGait ) => number ): number { return this.mixed.of( ( g ) => say( g.legs[ kind ] ) ); }

	/** The share of a stride that a leg stands: less the faster it goes. */
	private stand( kind: Leg[ 'kind' ], quick: number ): number {

		return clamp( this.mixed.of( ( g ) => g.legs[ kind ].stands * ( Math.max( quick, 0.05 ) / g.speed ) ** ( g.legs[ kind ].stands > 0.5 ? - 0.12 : - 0.35 ) ), 0.16, 0.8 );

	}

	/** It sets off: the stride begins where the leg that needs it most, or a hind one, is about to leave the ground. */
	private begin( off: number[] ): void {

		const { mixed, feet } = this, share = ( f: Foot ) => this.stand( f.leg.kind, 0.1 );
		let best = 0;
		off.forEach( ( o, i ) => { if ( o + ( feet[ i ].leg.kind === 'hind' ? 0.02 : 0 ) > off[ best ] + ( feet[ best ].leg.kind === 'hind' ? 0.02 : 0 ) ) best = i; } );
		this.at = part( mixed.lands( feet[ best ].name ) + share( feet[ best ] ) - 0.03 );
		for ( const f of feet ) f.at = Math.min( legRound( part( this.at - mixed.lands( f.name ) ), share( f ) ), 0.47 );

	}

	/** Where a foot stands well under a body that is at a place: `stir` of the gait's way, the rest as it stands still. */
	private stands( i: number, at: { x: number; z: number; heading: number }, stir: number ): Vec {

		const s = this.standing[ i ], { kind } = this.body.legs[ i ], front = kind === 'fore' ? 1 : - 1, bend = this.bend.value * front / 2, yaw = at.heading + bend;
		const under = mix( s.under, this.legs( kind, ( g ) => g.under ), stir ) * this.high, beside = s.side * mix( 1, this.legs( kind, ( g ) => g.near ), stir ) - Math.tan( this.lean.value ) * 0.25 * this.high;
		const strays = this.feet?.[ i ].strays ?? NOWHERE, ahead = s.along + under + stir * strays[ 0 ], side = beside + stir * strays[ 1 ];
		const half = this.long / 2 * front, x = at.x + Math.sin( at.heading + bend / 2 ) * half + Math.sin( yaw ) * ahead + Math.cos( yaw ) * side, z = at.z + Math.cos( at.heading + bend / 2 ) * half + Math.cos( yaw ) * ahead - Math.sin( yaw ) * side;
		return [ x, this.ground( x, z ), z ];

	}

	/** No further ahead than its leg reaches when it lands. */
	private within( i: number, to: Vec, at: { x: number; z: number; heading: number } ): Vec {

		const [ ahead, aside ] = this.offs( i, to, at ), sin = Math.sin( at.heading ), cos = Math.cos( at.heading ), far = this.reach[ this.body.legs[ i ].kind === 'fore' ? 0 : 1 ][ 0 ];
		const over = ahead - Math.sqrt( Math.max( far * far - aside * aside, 0.04 * far * far ) );
		if ( over <= 0 ) return to;
		const x = to[ 0 ] - sin * over, z = to[ 2 ] - cos * over;
		return [ x, this.ground( x, z ), z ];

	}

	/** How far ahead of its joint, and to the left of it, a foot at a place is, the body being somewhere. */
	private offs( i: number, to: Vec, at: { x: number; z: number; heading: number } ): [ number, number ] {

		const { kind, bones } = this.body.legs[ i ], sin = Math.sin( at.heading ), cos = Math.cos( at.heading ), x = to[ 0 ] - at.x, z = to[ 2 ] - at.z;
		return [ x * sin + z * cos - this.long / 2 * ( kind === 'fore' ? 1 : - 1 ) - this.standing[ i ].along, x * cos - z * sin - this.body.at[ bones[ 0 ] ][ 0 ] ];

	}

	private groundUnder( girdle: number ): number {

		// (as far ahead as the spring that follows it is behind)
		const { x: x0, z: z0, heading } = this.goer.after( 0.14 ), half = this.long / 2 * ( girdle ? 1 : - 1 ), x = x0 + Math.sin( heading ) * half, z = z0 + Math.cos( heading ) * half, a = 0.2 * this.high;
		return ( this.ground( x, z ) * 2 + this.ground( x + a, z ) + this.ground( x - a, z ) + this.ground( x, z + a ) + this.ground( x, z - a ) ) / 6;

	}

	/** Its weight goes over to the feet that stand, and what they brake and push is felt along the body. */
	private weigh( dt: number ): void {

		const { goer, high } = this, sin = Math.sin( goer.heading ), cos = Math.cos( goer.heading );
		let push = 0;
		this.over.forEach( ( s, i ) => {

			let load = 0, aside = 0;
			for ( const [ k, f ] of this.feet.entries() ) {

				if ( f.up || ( f.leg.kind === 'fore' ) !== ( i === 1 ) ) continue;
				const w = Math.sin( Math.PI * clamp( 2 * f.at, 0.02, 0.98 ) ), x = f.place[ 0 ] - goer.x, z = f.place[ 2 ] - goer.z;
				load += w;
				aside += w * ( x * cos - z * sin );
				push -= w * ( x * sin + z * cos - this.long / 2 * ( i ? 1 : - 1 ) - this.standing[ k ].along );

			}
			// (a foot that bears nothing yet does not pull it over)
			s.step( clamp( aside / Math.max( load, 0.7 ), - 0.2 * high, 0.2 * high ) * OVER, 2.2 / Math.sqrt( high ), dt );

		} );
		this.surge.step( clamp( push, - 0.5 * high, 0.5 * high ) * PUSH * this.stir, 2.6 / Math.sqrt( high ), dt );

	}

	private look( dt: number, wish: Wish ): void {

		const { goer, seed, bears: { quick, often, wide, over, tilts } } = this, calm = 1 - this.run.value, still = calm * ( 1 - this.stir ), time = this.time * often / Math.sqrt( this.large );
		// ( one that is quick holds its head still and then turns it at once; the others are never quite still )
		const about = ( t: number, more: number ): number => wander( quick > 1.5 ? Math.floor( 2 * t ) / 2 : t, seed + more );
		let yaw = clamp( goer.turning * 0.45, - 0.5, 0.5 ) + 0.5 * clamp( angle( wish.heading - goer.heading ), - 1, 1 ) * ( wish.speed > 0 ? 1 : 0 ), pitch = 0;
		if ( wish.look ) {

			const d = sub( wish.look, this.bones.at[ this.body.head ] );
			yaw = clamp( angle( Math.atan2( d[ 0 ], d[ 2 ] ) - goer.heading ), - 1.25, 1.25 );
			pitch = clamp( Math.atan2( d[ 1 ], Math.hypot( d[ 0 ], d[ 2 ] ) ), - 0.6, 0.5 );

		} else {

			yaw += calm * ( 1 - 0.7 * this.stir ) * 0.45 * wide * about( 0.32 * time, 0 );
			pitch += calm * ( over + 0.09 * wide * about( 0.4 * time, 7 ) );

		}
		const rate = 0.9 * quick / this.large ** 0.25;
		this.lookYaw.step( yaw, rate, dt );
		this.lookPitch.step( pitch, rate, dt );
		this.lookRoll.step( tilts * still * clamp( 3 * about( 0.45 * time, 15 ), - 1, 1 ), rate, dt );
		this.heads.step( dt, time, this.lookYaw.value, this.lookPitch.value, calm );

	}

	/** The way link `i` of the tail is carried. */
	private carried( i: number ): Vec {

		const { goer, at, stir, time, seed, carriage: { walks, runs, sways, waves } } = this, run = this.run.value, f = i / Math.max( this.body.tail.length - 1, 1 ), j = f * 8, k = Math.min( 7, Math.floor( j ) ), row = ( r: number[] ) => mix( r[ k ], r[ k + 1 ], j - k );
		// (one swing a stride, and the wave of it runs to the tip; standing, it moves as it likes)
		const wide = mix( sways[ 0 ], sways[ 1 ], f ) * RAD, slope = Math.atan2( this.under[ 1 ].value - this.under[ 0 ].value, this.long );
		const up = mix( row( walks ), row( runs ), run ) * RAD - slope + 0.1 * run * Math.sin( 2 * Math.PI * ( at - 0.1 - 0.4 * f ) ) + 0.5 * wide * ( 1 - run ) * wander( time * 0.4 - waves * f, seed + 5 );
		const sway = stir * ( 1 - 0.6 * run ) * wide * Math.cos( 2 * Math.PI * ( at - 0.06 - waves * f ) ) + ( 1 - stir ) * 1.6 * wide * wander( time * 0.45 - 1.7 * waves * f, seed + 3 )
			+ ( 1 - 0.8 * run ) * ( 0.3 + 0.9 * f ) * flick( time * FLICKS / Math.sqrt( this.large ), seed + 9, f );
		const yaw = goer.heading - this.bend.value * ( 0.5 + 0.5 * f ) + Math.PI + sway;
		return [ Math.sin( yaw ) * Math.cos( up ), Math.sin( up ), Math.cos( yaw ) * Math.cos( up ) ];

	}

	/** The way a link of one of many tails is carried: as it stands in its fan, and drawn out behind as the beast runs; each moves
	 * a little after the next. */
	private fanned( row: Tail, on: number, k: number, i: number ): Vec {

		const { goer, at, stir, time, seed, bones } = this, run = this.run.value, f = i / Math.max( row.bones.length - 1, 1 ), stands = turned( bones.turn[ on ], row.resting( i ) ), left: Vec = [ Math.cos( goer.heading ), 0, - Math.sin( goer.heading ) ];
		const aside = dot( stands, left ), behind: Vec = add( [ - Math.sin( goer.heading ), 0.12 + 0.35 * stands[ 1 ], - Math.cos( goer.heading ) ], left, 0.4 * aside + 0.35 * f * this.bend.value );
		const slow = 0.24 * time + 0.137 * k - 0.45 * f, wide = 0.08 + 0.34 * f, sway = wide * ( Math.sin( 2 * Math.PI * slow ) + 0.6 * wander( 0.3 * time - f, seed + 20 + k ) ) + stir * wide * 0.5 * Math.cos( 2 * Math.PI * ( at - 0.1 - 0.5 * f + 0.05 * k ) ) + 0.6 * f * flick( time * FLICKS * 0.7 / Math.sqrt( this.large ) + 0.31 * k, seed + 40 + k, f );
		return unit( add( add( blend( stands, behind, run * ( 0.45 + 0.4 * f ) + 0.2 * stir * f ), left, sway ), [ 0, 1, 0 ], 0.5 * wide * Math.sin( 2 * Math.PI * ( slow * 0.8 + 0.3 ) ) ) );

	}

	/** The way a link of a snake on its back is carried: it holds itself up as it was, and sways and looks about. */
	private coiled( row: Tail, on: number, i: number ): Vec {

		const { time, seed, goer, bones } = this, f = ( i + 1 ) / row.bones.length, t = time * 0.16;
		return turned( after( facing( goer.heading + f * 0.7 * wander( t, seed + 31 ), f * 0.3 * wander( t * 1.3, seed + 37 ), 0 ), after( facing( - goer.heading ), slerp( facing( goer.heading ), bones.turn[ on ], 1 - 0.8 * f ) ) ), row.resting( i ) );

	}

	/** Lays the bones for the moment. */
	private lay(): void {

		const { body, bones, goer, mixed, stir, high } = this, rest = body.at, u = this.at, { heading } = goer;
		const more = 1 + 0.14 * wander( 0.55 * this.time, this.seed + 43 ), say = ( row: ( g: Gait ) => number[] ) => more * stir * mixed.of( ( g ) => along( row( g ), u ) );
		const breath = Math.sin( 2 * Math.PI * this.time * mix( 0.28, 0.9, this.run.value ) );
		bones.clear();

		// ---- hips and chest, each as the gait has it, and the back between them
		const slope = Math.atan2( this.under[ 1 ].value - this.under[ 0 ].value, this.long ), bend = this.bend.value, lean = this.lean.value;
		const girdle = ( g: 'hips' | 'chest', yaw: number ): Turn => facing( yaw + say( ( x ) => x.trunk[ g ].yaw ) * RAD, slope + this.nod.value + say( ( x ) => x.trunk[ g ].pitch ) * RAD, say( ( x ) => x.trunk[ g ].roll ) * RAD - lean );
		const [ { value: hipsOver }, { value: chestOver } ] = this.over, twist = ( chestOver - hipsOver ) / this.long;
		let hips = girdle( 'hips', heading - bend / 2 + twist ), chest = girdle( 'chest', heading + bend / 2 + twist );
		if ( body.stiff ) hips = chest = slerp( hips, chest, 0.5 );
		// (a back of fewer bones bends by the same shares)
		const share = ( i: number ) => { const n = body.spine.length - 1, x = n ? i / n * 5 : 5, k = Math.min( Math.floor( x ), 4 ); return mix( SPINE[ k ], SPINE[ k + 1 ], x - k ); };
		const back = ( h: Turn, c: Turn ) => { bones.point( 0, h ); bones.point( body.pelvis, h ); body.spine.forEach( ( b, i ) => bones.point( b, slerp( h, c, share( i ) ) ) ); bones.lay( [ 0, 0, 0 ] ); };
		back( hips, chest );
		const last = body.spine[ body.spine.length - 1 ], ends = (): [ Vec, Vec ] => [ bones.carry( body.pelvis, this.hips0 ), bones.carry( last, this.chest0 ) ];
		let [ h, c ] = ends();
		// (how high each is, is told; so the whole of it is tipped until they are)
		const wantH = this.hips0[ 1 ] + this.under[ 0 ].value + ( say( ( g ) => g.trunk.hips.up ) + 0.002 * breath ) * high - this.sinks[ 0 ].value, wantC = this.chest0[ 1 ] + this.under[ 1 ].value + ( say( ( g ) => g.trunk.chest.up ) + 0.004 * breath ) * high + this.nod.value * 0.3 * high - this.sinks[ 1 ].value;
		const d = sub( c, h ), tip = Math.asin( clamp( ( wantC - wantH ) / size( d ), - 0.9, 0.9 ) ) - Math.asin( d[ 1 ] / size( d ) ), left: Vec = [ Math.cos( heading ), 0, - Math.sin( heading ) ], tipped = about( left, - tip );
		hips = after( tipped, hips );
		chest = after( tipped, chest );
		back( hips, chest );

		// ---- neck and head: they keep level and out of the swing, and turn to what is looked at
		const rel = wantC - this.under[ 1 ].value, slowly = this.lag.value ? this.lag.step( rel, 0.6, 1 / 60 ) : ( this.lag.put( rel ), rel ), neck = body.neck, reach = size( sub( rest[ body.head ], rest[ neck[ 0 ] ] ) );
		const level = - Math.asin( clamp( ( rel - slowly ) / reach, - 0.6, 0.6 ) ), yaw = this.lookYaw.value, pitch = this.lookPitch.value, stalks = this.bears.stalks * RAD * stir * ( 1 - 0.6 * this.run.value ), chestPitch = say( ( g ) => g.trunk.chest.pitch ) * RAD;
		neck.forEach( ( b, i ) => {

			const w = [ 0.6, 0.35, 0.2 ][ i ] ?? 0.2, k = ( i + 1 ) / ( neck.length + 1 );
			bones.point( b, facing( mix( heading, heading + bend / 2, 0.8 ) + yaw * k, slope * 0.6 + stir * ( mixed.of( ( g ) => along( g.trunk.neck, u ) ) - 2 ) * RAD + chestPitch * w * 0.6 + level + pitch * k * 0.8 - stalks, - lean * 0.4 + w * say( ( g ) => g.trunk.chest.roll ) * RAD ) );

		} );
		bones.point( body.head, facing( heading + bend * 0.5 + yaw, slope * 0.4 + say( ( g ) => g.trunk.head ) * RAD + pitch, this.lookRoll.value - lean * 0.2 ) );
		body.ears.forEach( ( b, i ) => bones.point( b, after( bones.pointed( body.head )!, facing( ( rest[ b ][ 0 ] > 0 ? 1 : - 1 ) * ( 0.35 * this.run.value + 0.12 * wander( 0.5 * this.time, this.seed + 70 + i ) ) + 0.7 * flick( this.time * TWITCHES + 0.37 * i, this.seed + 80 + i ), - 0.3 * this.run.value, 0 ) ) ) );
		this.heads.lay( bones, borne( chest, facing( heading + 0.6 * bend, 0.4 * slope, - 0.2 * lean ) ), u, stir );
		for ( const { tail, on } of this.tails ) tail.turns( bones.pointed( on ) ?? hips ).forEach( ( q, i ) => bones.point( tail.bones[ i ], q ) );

		// ---- over its place: the middle between hips and chest, toward the inside of a bend
		[ h, c ] = ends();
		const inward = Math.tan( lean ) * 0.6 * high + ( hipsOver + chestOver ) / 2, on = this.surge.value, at: Vec = [ goer.x + left[ 0 ] * inward + Math.sin( heading ) * on - ( h[ 0 ] + c[ 0 ] ) / 2, ( wantH + wantC - h[ 1 ] - c[ 1 ] ) / 2, goer.z + left[ 2 ] * inward + Math.cos( heading ) * on - ( h[ 2 ] + c[ 2 ] ) / 2 ];
		bones.lay( at );
		this.feet.forEach( ( foot, i ) => this.leg( foot, this.standing[ i ], chest, last, slope ) );
		// (and shut they go with the whole of the back)
		if ( this.wings ) this.wings.spread( bones, slerp( chest, hips, 0.4 * clamp( this.shut.value, 0, 1 ) ), this.beating!, this.run.value, this.time, this.dt || 1 / 60, clamp( this.shut.value, 0, 1 ), 0.6 * high );
		bones.lay( at );
		bones.halve();
		this.wings?.came( bones, this.dt ? null : NOWHERE );

	}

	/** Bends one leg to its foot: blade and foot as the gait has them, and what is between them to fit. */
	private leg( foot: Foot, s: Standing, chest: Turn, last: number, slope: number ): void {

		const { bones, stir, mixed, high, body } = this, rest = body.at, { leg } = foot, [ a, b, c ] = leg.bones, { kind } = leg, fore = kind === 'fore', { dt } = this;
		// (read as far ahead as the springs are behind, and those are the quicker the quicker it steps, or they would smooth away
		// how sharply a leg folds and strikes)
		const brisk = Math.max( 1, 1.6 * this.pace * this.unitTime / 0.34 ), q = foot.seen + foot.beat * 0.04 / brisk, late = ( s: Spring, to: number, quick: number ) => dt ? s.step( to, quick * brisk, dt ) : ( s.put( to ), to );
		const row = ( still: number, say: ( g: LegGait ) => number[] | undefined ) => mix( still, mixed.of( ( g ) => along( say( g.legs[ kind ] )!, q ) ), stir );
		let joint = bones.at[ a ];
		if ( fore ) {

			const up = about( SIDE, - late( foot.late.blade, ( row( s.blade, ( g ) => g.blade ) - s.blade ) * RAD, 6 ) ), turn = after( chest, up ), slide: Vec = [ 0, late( foot.late.bladeUp, row( 0, ( g ) => g.bladeUp ), 6 ) * high, late( foot.late.bladeAhead, row( 0, ( g ) => g.bladeAhead ), 6 ) * high ];
			bones.point( leg.blade, turn );
			bones.slide( leg.blade, slide );
			joint = add( add( bones.carry( last, rest[ leg.blade ] ), turned( chest, slide ) ), turned( turn, sub( rest[ a ], rest[ leg.blade ] ) ) );

		}
		// (the leg is bent in one plane, and that leans with it where the foot is off to a side)
		// ( the leg goes with the body more than with a foot that still points another way; the rest of that is shared by heel and toes )
		const { yaw } = foot, faces = this.goer.heading + ( fore ? 0.5 : - 0.5 ) * this.bend.value, goes = faces + ALONG * angle( yaw - faces ), on: Vec = [ Math.sin( goes ), 0, Math.cos( goes ) ], hangs = sub( joint, foot.place ), [ l1, l2, l3 ] = s.lengths, stood = l1 + l2 + l3;
		// (a leg that is drawn up leans no further than one that stands)
		const upward = s.splay ? UP : unit( add( [ hangs[ 0 ] - on[ 0 ] * dot( hangs, on ), 0, hangs[ 2 ] - on[ 2 ] * dot( hangs, on ) ], UP, Math.max( hangs[ 1 ], 0.8 * stood ) + 0.25 * stood ) ), left = cross( upward, on ), most = 0.985 * ( l1 + l2 ), least = 0.42 * ( l1 + l2 );
		const way = ( e: number ): Vec => { return add( times( on, Math.cos( e ) ), upward, Math.sin( e ) ); }, heel = ( e: number ) => add( ball, way( e ), - l3 );
		// ---- the toes lie on the ground, and hang in the air. A paw's go with the foot, never bent far up against it; a hoof stands
		// on its tip, and turns over that as it leaves the ground
		const hoof = s.toes > 0, fold = row( 0, ( g ) => g.toes ) * ( hoof ? Math.min( 1, PASTERN * high / s.toes ) * this.light : 1 ), whole = most + l3, [ near, far, taut ] = hoof ? STRAIGHT : BENT;
		let ball: Vec = [ foot.place[ 0 ], foot.place[ 1 ] + s.sole, foot.place[ 2 ] ], bent = 0;
		if ( hoof ) {

			// (the leg pulls the heel up as it comes to be stretched, and so reaches further back; the heel does not sink again before
			// the hoof is folded)
			// (and on the ground it stands up on its tip at most; it folds back once it is off)
			const lie = ( foot.up ? 0.5 : 1 ) * slope, upright = - Math.PI / 2 - s.toe;
			bent = late( foot.late.toes, lie + Math.max( fold * RAD, foot.up ? - Math.PI : upright ), 9 / brisk );
			if ( ! foot.up ) {

				const d = sub( joint, ball ), long = size( d ), flat = size( sub( add( ball, way( s.toe + lie ), - s.toes ), joint ) ) / whole, most = whole * ( flat > PULLS ? PULLS + ( near - PULLS ) * ( 1 - Math.exp( ( PULLS - flat ) / ( near - PULLS ) ) ) : flat );
				foot.heel = ease( - 0.1, 0.15, dot( d, on ) / high ) * clamp( Math.atan2( dot( d, upward ), dot( d, on ) ) + Math.acos( clamp( ( long * long + s.toes ** 2 - most * most ) / ( 2 * long * s.toes ), - 1, 1 ) ) - Math.PI - s.toe, upright, 0 );

			}
			bent = Math.min( bent, foot.up ? foot.heel * ( 1 - ease( 0.55, 0.92, foot.seen ) ) : foot.heel );
			ball = add( ball, way( s.toe + bent ), - s.toes );
			// (as a pastern folds it comes to stand upright under its joint; by as much as a long one lifts the leg more than one of the common length would, the hoof is lifted less)
			if ( foot.up ) ball = add( ball, UP, - Math.min( Math.max( s.toes - PASTERN * high, 0 ) * Math.max( Math.sin( s.toe ) - Math.sin( s.toe + bent ), 0 ), 0.8 * foot.high ) );

		}
		let e = late( foot.late.foot, ( body.stiff || body.flat ? s.foot + row( 0, ( g ) => g.foot ) : row( s.foot, ( g ) => g.foot ) ) * RAD + ( foot.up ? 0 : slope ), 8 );
		// (between shoulder or hip and ball the foot may be off the straight line by only so much, or the bones above it would not
		// reach, and by no less than so much, or they would fold up: it comes near both without a corner)
		if ( foot.up ) {

			// (in the air it is never left so far behind, or put so far ahead, that the leg would be pulled straight)
			// (and never drawn up so far that there is no room for the bones between, nor higher than elbow or knee: the upper bone would
			// have to point up)
			// (and it swings in the plane of its leg: the higher it is drawn up the more it comes in under its shoulder or hip, or the
			// leg would lean over as it shortens)
			const drawn = Math.max( ease( 0.5, 0.64, foot.seen ), ease( 0.02, 0.3, 1 - size( sub( ball, joint ) ) / foot.leash ) ) * ( 1 - ease( 0.8, 1, foot.seen ) );
			ball = add( ball, left, - dot( sub( ball, joint ), left ) * drawn );
			ball = add( ball, upward, - soft( LOWER + dot( sub( ball, joint ), upward ) / whole, 0.03 ) * whole );
			const d = sub( ball, joint ), long = size( d ), more = whole * soft( 0.5 - long / whole, 0.035 );
			if ( long < 0.75 * whole ) ball = add( ball, d, more / long );
			if ( long > near * whole ) {

				const eased = ( near + ( far - near ) * ( 1 - Math.exp( ( near - long / whole ) / ( far - near ) ) ) ) * whole, to = mix( Math.min( long, Math.max( foot.leash, near * whole ) ), eased, ease( 0.5, 0.6, foot.at ) );
				ball = add( joint, d, to / long );

			}

		}
		foot.shown = hoof ? add( ball, way( s.toe + bent ), s.toes ) : ball;
		const line = e + angle( Math.atan2( dot( sub( ball, joint ), upward ), dot( sub( ball, joint ), on ) ) - e ), long = size( sub( ball, joint ) );
		const bound = ( d: number ) => Math.acos( clamp( ( long * long + l3 * l3 - d * d ) / ( 2 * long * l3 ), - 1, 1 ) ), off = Math.abs( e - line ), open = bound( most ), shut = bound( least );
		const within = open > 0 ? off * open / ( off ** 4 + open ** 4 + 1e-9 ) ** 0.25 : 0;
		// (a leg folded that far has its foot on one side of that line or the other, and swings through from side to side, never at once)
		const side = e < line ? - 1 : 1, more = shut > 0 ? Math.min( ( within ** 4 + shut ** 4 ) ** 0.25, 2.6 ) - within : 0;
		e = line + side * within + late( foot.late.fold, side * more, 7 );
		const over = long - whole;
		// (from before it lands until the body is over it: later it may well be stretched)
		const reaches = foot.up ? Math.hypot( foot.off + s.toes * Math.cos( s.toe ), joint[ 1 ] - foot.to[ 1 ] - s.sole + s.toes * Math.sin( s.toe ) ) : long;
		const holds = foot.up ? ease( 0.6, 0.88, foot.at ) : 1 - ease( 0.36, 0.52, foot.at ), sunk = this.sinks[ fore ? 1 : 0 ].value;
		foot.lack = holds * Math.max( 0, ( reaches - ( near - 0.01 ) * whole ) / Math.max( 0.6, Math.sin( - line ) ) + sunk );
		// (as it will be the next moment)
		foot.tight = clamp( ( ( long + 1.2 * ( foot.up ? 0 : long - foot.leash ) ) / whole - taut ) / ( near + 0.025 - taut ), 0, 1 );
		if ( ! foot.up ) foot.leash = long;
		foot.short = Math.max( 0, over );
		if ( over > 0 ) ball = add( ball, unit( sub( joint, ball ) ), over );
		let at = heel( e );
		const d = sub( at, joint ), long2 = clamp( size( d ), 0.2 * ( l1 + l2 ), 0.9999 * ( l1 + l2 ) ), down = unit( d );
		// (a knee or an elbow lies ahead or behind; under a shell it stands out to the side)
		const { splay } = s, toward = splay ? turned( facing( goes ), splay.knee ) : on, front = splay ? unit( add( toward, down, - dot( toward, down ) ) ) : unit( cross( down, left ) ), n = cross( front, down ), side0 = splay ? splay.side : SIDE, k = ( l1 * l1 - l2 * l2 + long2 * long2 ) / ( 2 * long2 ), out = Math.sqrt( Math.max( 0, l1 * l1 - k * k ) ) * ( fore && ! splay ? - 1 : 1 );
		let knee = add( add( joint, down, k ), front, out );
		if ( foot.up && ! splay ) {

			// (the two bones are turned down about the shoulder or hip as one, so the leg keeps its fold and the foot goes with it)
			const u = unit( sub( knee, joint ) ), low = - Math.asin( clamp( dot( u, upward ), - 1, 1 ) ), stands = - Math.asin( s.upper[ 1 ] ), from = RISES * stands, room = ( RISES - RAISED ) * stands;
			if ( low < from ) {

				const t = unit( add( upward, u, - dot( upward, u ) ) ), to = ( v: Vec, by: number ): Vec => {

					const x = dot( v, u ), y = dot( v, t ), co = Math.cos( by ) - 1, si = Math.sin( by );
					return add( add( v, u, x * co + y * si ), t, y * co - x * si );

				};
				// (and only as far as there is room under the foot)
				const whole = from - room * ( 1 - Math.exp( ( low - from ) / room ) ) - low, was = at, [ x, y, z ] = foot.shown;
				const sinks = Math.max( 0, dot( sub( at, add( joint, to( sub( at, joint ), whole ) ) ), upward ) ), under = Math.max( 0.01 * high, 0.6 * ( y - this.ground( x, z ) - ( hoof ? 0 : s.sole ) ) ), by = whole / ( 1 + ( sinks / under ) ** 4 ) ** 0.25;
				knee = add( joint, to( sub( knee, joint ), by ) );
				at = add( joint, to( sub( at, joint ), by ) );
				ball = add( ball, sub( at, was ) );
				foot.shown = add( foot.shown, sub( at, was ) );

			}

		}
		bones.point( a, laid( s.upper, side0, unit( sub( knee, joint ) ), n ) );
		bones.point( b, laid( s.lower, side0, unit( sub( at, knee ) ), n ) );
		const half = goes + 0.5 * angle( yaw - goes ), flat = cross( upward, [ Math.sin( half ), 0, Math.cos( half ) ] );
		bones.point( c, laid( s.long, SIDE, way( e ), unit( add( flat, way( e ), - dot( flat, way( e ) ) ) ) ) );
		const hang = foot.up ? Math.min( fold, e / RAD + HANGS ) * ease( 0.5, 0.58, q ) * ( 1 - ease( 0.88, 0.98, q ) ) : 0, free = hoof ? 1 : mix( 0.4, 1, ease( 0.5, 0.6, foot.seen ) * ( 1 - ease( 0.82, 1, foot.seen ) ) );
		// (in the air a paw leans with its leg, and on the ground it gives until it lies nearly flat)
		// (and its toes hang no lower than the ground is under them: as the heel comes up they stay flat, and the foot rolls off over them)
		const tip = size( sub( rest[ leg.tip ], rest[ leg.ball ] ) ), lowest = Math.asin( clamp( Math.sin( s.toe ) - ( ball[ 1 ] - this.ground( ball[ 0 ], ball[ 2 ] ) - s.sole ) / tip, - 1, 1 ) ) - s.toe + slope;
		const toes = after( slerp( [ 0, 0, 0, 1 ], between( UP, upward ), free ), facing( yaw, hoof ? bent : Math.max( lowest, late( foot.late.toes, slope * ( foot.up ? 0.5 : 1 ) + hang * RAD, 5.5 / brisk ) ) ) );
		for ( const t of leg.toes ) bones.point( t, toes );

	}

}
