import type { Intent, Performer, BodyPlace } from './Performer.ts';
import { palmsOf } from './Library.ts';
import type { Act } from './Coding.ts';
import type { Bodily } from './Hands.ts';
import { Space } from './Space.ts';
import type { Beside } from './Touch.ts';
import { STEP } from './Shown.ts';
import { smooth, type Ground } from './Feet.ts';
import { PARTS, placeOn, type Part as Flesh } from './Volume.ts';
import { COUNT, J, MIRROR } from './Skeleton.ts';
import { wrap } from './quat.ts';

// Two bodies at one act: they meet, begin at the same moment, and what the one does to the other is done.
//
// What two do together is one motion of two bodies, and was captured as that: two people at once, each where he was from the
// other. So there is nothing here of one who acts and one who answers him, and no signal from the one to the other. The act is
// one thing in the world, with one clock and one place, and says of any time where each of the two is, in which moment of the
// library, and what his hands are at. Either body asks it that at its own steps, which are not the other's, and both get the same
// answer.
//
// - It is put where the two have the least way to it (`laid`): as they were from each other at its beginning, turned and moved
//   so that both are as near there as can be. Each goes there as it goes anywhere, and as they come it is put anew, from where they
//   then are. Who sits stays, and so does who has stood for a while, whether there or not gone at all: the other comes to him.
// - It begins when both are where they can (`meets`): the same search as a body's own for the moment to go on from (Choice.ts), of
//   both at once, for the moment of the act that lies nearest to how the two are and how they stand to each other. So two who
//   walk up to each other may begin as they walk, and else they stand until both are there. The longer they stand, the less near does.
// - What can be gone on with (walking side by side, talking) goes on from its end by the same search, to wherever in the captures
//   of it the two are nearest to be, for as long as it is asked for.
// - Two who walk so go where they are sent (`where`): the whole act is turned about the middle between them, so far as people turn who walk.
// - From then on both go by the act's clock, between what the size of the one asks for and of the other, and each is drawn to where the
//   act has it by the time the first of them touches the other. How far they are from each other is as captured, by their mean size.
// - What touches (`reaches`): hands that have hold of each other come to one place, in the middle of where the two have theirs; a
//   hand that lies on the other comes to the same place of him, on the skin he has. It is asked of the whole body, with all else that is
//   (Fit.ts). Where that is follows from the act and never from what the other's fit made of it, or the two would answer each other;
//   but for how far off the act's own place the other still is.
//
// A thing that is handed over, or thrown and caught, is where `thing` says; whoever shows it draws it there.

/** What a body is at in an act at one time. */
export interface Part {
	/** the part of the act this is (each beginning of it and each going on is another), the library's moment, and how much quicker than
	 * the captured people both go */
	readonly nth: number;
	readonly frame: number;
	readonly mirrored: boolean;
	readonly quicker: number;
	/** where the act has it; and the seconds from this part's beginning in which it is to come there */
	readonly place: Readonly<BodyPlace>;
	readonly since: number;
	readonly soon: number;
}

/** A capture of the act played from one of its moments on. */
interface Played { act: number; mirrored: boolean; from: number; begins: number; place: BodyPlace }

/** seconds between two searches; those the act is known before it begins, so that no body has gone past that yet */
const SEARCH = 0.1, SOON = 2 * STEP;
/** what it costs to be so far (legs, rad) from where the act has one */
const OFF = 0.14, TURNED = 0.3;
/** what both may cost at once to begin, and how much more for each second in which they are as near to where it begins as NEAR costs, or both
 * stand; from what on they are too far for that; and as near as what they are there, and how many times the more it then counts: nothing
 * nearer comes of standing there longer */
const READY = 12, IMPATIENT = 18, NEAR = 12, FAR = 30, ARE_THERE = 1, SETTLED = 2.5;
/** and the share of all that where nothing goes from hand to hand and no hand touches the other: nothing there makes up for arms that set out from elsewhere */
const APART = 0.7;
/** how far off (m) the other is no longer in the way of a limb; and the hands of one who is at nothing with him */
const CLOSE = 1.6, NOWHERE = [ - 1, - 1 ] as const;
/** how much more it counts where one is who stays; and who has not gone faster than that (m/s) for so many seconds stays */
const STAYS = 50, SLOW = 0.15, LINGERS = 1.6;
/** frames before the end of a capture at which it is over (Performer.ts `LAST`), the least it is gone on by, and every how many it is looked at */
const LAST = 6, LEAST = 24, EVERY = 2;
/** and the last from which on one begins that is done once: from its beginning, and not from amidst it */
const FIRST = 15;
/** what a rad counts for against a leg in how the act is laid */
const TURNS = 0.6;
/** seconds in which a hand gets to what it is to touch, and back; and those in which one place it is at passes over to another */
const COMES = 0.4, PASSES = 0.5;
/** and those at the least and at the most in which a body comes to its place in it */
const SOONEST = 0.5, LATEST = 1.8;
/** what it costs that one takes twice the time there is to come there */
const HURRIES = 6;
/** how fast (m/s) two go who walk */
const WALKS = 0.6;
/** seconds ahead of the two at which who sends them is looked at; how fast they turn at the most (rad/s), and the seconds in which they do so */
const SEES = 0.8, TURNING = 0.7, EASES = 0.6;
/** seconds in which a thing goes over from one hand to another that has it too; and m/s² */
const HANDS_OVER = 0.15, GRAVITY = 9.81;

export class Together {

	readonly name: string;
	readonly bodies: readonly [ Performer, Performer ];
	/** whether it has begun */
	begun = false;
	private readonly where: ( ( seconds: number, out: Float64Array ) => void ) | null;
	private readonly acts: readonly Act[][];
	private readonly over = [ false, false ];
	/** the seconds each has gone since this was asked for: the same scene for both */
	private readonly clocks = [ 0, 0 ];
	private readonly plays: Played[] = [];
	/** until it begins: which capture they set out for, where that has them at its beginning, and the point each goes after there */
	private readonly plan: { act: number; mirrored: boolean };
	private readonly starts: [ BodyPlace, BodyPlace ];
	private readonly points: [ BodyPlace, BodyPlace ];
	private readonly seated: [ boolean, boolean ];
	private searched = 0;
	private stood = 0;
	/** who of them stays, for the other to come to him (-1: neither yet); the seconds each has stood, and where he was as that was last looked at */
	private stays: number;
	/** where whoever stays came to stand: the other comes to him there, however he sways or turns about since, and he goes back to it. (Were
	 * it wherever he now is, what he strays by would be the place he is sent to, and he would stray further.) */
	private readonly stand: BodyPlace = { x: 0, z: 0, turn: 0 };
	private readonly rests = [ 0, 0 ];
	private readonly was: [ BodyPlace, BodyPlace ];
	/** how far each of them last was off where the act has him (m) */
	private readonly strays = [ new Float64Array( 3 ), new Float64Array( 3 ) ];
	/** whether it is over by itself; what can be gone on with is, once it is no longer asked for */
	readonly ends: boolean;

	/** `bodies`: the one who does it, where one does it to the other, and the other. `name`: which act. `pick` in [ 0, 1): which of its
	 * captures it is begun by, as near as may be. `where`: where the two are to be so many seconds from now (x, z in m), for what is done walking. */
	constructor( bodies: readonly [ Performer, Performer ], name: string, pick = 0, where: Together[ 'where' ] = null ) {

		this.name = name;
		this.bodies = bodies;
		this.where = where;
		const known = bodies.map( ( { library } ) => library.acts.filter( ( a ) => a.name === name ) );
		if ( ! known[ 0 ].length || known[ 0 ].length !== known[ 1 ].length ) throw new Error( `the libraries of both show no act named ${ name }` );
		this.acts = known;
		this.ends = ! known[ 0 ][ 0 ].on;
		const act = Math.floor( pick * known[ 0 ].length ), { begins } = known[ 0 ][ act ];
		this.seated = begins.map( ( way, i ) => way !== 'free' && bodies[ i ].moves === way ) as [ boolean, boolean ];
		this.stays = this.seated.indexOf( true );
		if ( this.stays >= 0 ) Object.assign( this.stand, bodies[ this.stays ].place );
		this.was = bodies.map( ( { place } ) => ( { ...place } ) ) as [ BodyPlace, BodyPlace ];
		this.points = bodies.map( ( { place } ) => ( { ...place } ) ) as [ BodyPlace, BodyPlace ];
		this.starts = bodies.map( ( { place } ) => ( { ...place } ) ) as [ BodyPlace, BodyPlace ];
		this.plan = { act, mirrored: this.sides( act ).reduce( ( a, b ) => this.laid( act, 0, b ).off < this.laid( act, 0, a ).off ? b : a ) };
		this.plans();

	}

	/** Whether it is over for both. */
	get done(): boolean {

		return this.over[ 0 ] && this.over[ 1 ];

	}

	private whoIs( body: Performer ): number {

		const who = this.bodies.indexOf( body );
		if ( who < 0 ) throw new Error( `the body is not one of the two who ${ this.name }` );
		return who;

	}

	/** `dt` seconds go by for one of them. */
	goes( body: Performer, dt: number ): void {

		const who = this.whoIs( body ), point = this.points[ who ];
		this.clocks[ who ] += dt;
		if ( ! this.begun ) this.ahead( who, dt * body.strolls, point );

	}

	/** What one of them is at `early` seconds from now; null: it has not begun, or is over for him. */
	at( body: Performer, early: number ): Part | null {

		const who = this.whoIs( body ), t = this.clocks[ who ] + early;
		if ( this.over[ who ] ) return null;
		if ( ! this.begun ) this.meets( t );
		else if ( ! this.ends ) this.goesOn( t );
		const nth = this.nth( t );
		if ( nth < 0 ) return null;
		const played = this.plays[ nth ], { frames, who: roles } = this.acts[ who ][ played.act ], at = this.frameAt( nth, t );
		if ( at > frames - LAST ) {

			this.over[ who ] = true;
			return null;

		}
		return { nth, frame: roles[ who ].from + at, mirrored: roles[ who ].mirrored !== played.mirrored, quicker: this.quicker( played.act ), place: this.placeOf( who, played.act, at, played.mirrored, this.lies( nth, t ), { x: 0, z: 0, turn: 0 } ), since: t - played.begins, soon: this.soon( played ) };

	}

	/** What one of them is to do until it begins: to go to where it does, with nothing in its hands. */
	sends( body: Performer, intent: Intent ): Intent {

		const who = this.whoIs( body ), pace = body.strolls, at: BodyPlace = { x: 0, z: 0, turn: 0 };
		return { way: this.waited( who ), by: intent.by, load: null, to: this.seated[ who ] ? this.points[ who ] : this.starts[ who ], where: ( ahead, out ) => {

			this.ahead( who, ahead * pace, at );
			out[ 0 ] = at.x;
			out[ 1 ] = at.z;

		} };

	}

	// where the point one goes after is once that has gone so far toward where he begins
	private ahead( who: number, far: number, out: BodyPlace ): void {

		const { x, z } = this.points[ who ], to = this.starts[ who ], left = Math.hypot( to.x - x, to.z - z ), by = left > far ? far / left : 1;
		out.x = x + ( to.x - x ) * by;
		out.z = z + ( to.z - z ) * by;

	}

	// where the two begin, from where they now are
	private plans(): void {

		const { act, mirrored } = this.plan, { place } = this.laid( act, 0, mirrored );
		this.starts.forEach( ( start, who ) => {

			if ( ! this.seated[ who ] ) this.placeOf( who, act, 0, mirrored, place, start );

		} );

	}

	private waited( who: number ): string {

		return this.acts[ who ][ this.plan.act ].begins[ who ];

	}

	// ---- when, and where

	private sides( act: number ): readonly boolean[] {

		return this.acts[ 0 ][ act ].handed ? [ false ] : [ false, true ];

	}

	/** how much quicker than the captured people the two go: between them */
	private quicker( act: number ): number {

		return this.mean( act, ( was, leg ) => Math.sqrt( was / leg ) );

	}

	private mean( act: number, of: ( was: number, leg: number ) => number ): number {

		const [ a, b ] = this.both( act, of );
		return ( a + b ) / 2;

	}

	private both( act: number, of: ( was: number, leg: number ) => number ): number[] {

		return this.bodies.map( ( { library, body }, i ) => of( library.stretches[ this.acts[ i ][ act ].who[ i ].stretch ].leg, body.leg ) );

	}

	/** Where the root of one of them is at a moment of an act, on the captured people's own floor (m), and which way it faces. */
	private rootOf( who: number, act: number, at: number, out: Float64Array ): Float64Array {

		const role = this.acts[ who ][ act ].who[ who ], { library } = this.bodies[ who ], { leg } = library.stretches[ role.stretch ];
		library.rootAt( role.from + at, role.mirrored, out );
		out[ 0 ] = role.at[ 0 ] + out[ 0 ] * leg;
		out[ 1 ] = role.at[ 1 ] + out[ 1 ] * leg;
		return out;

	}

	private nth( t: number ): number {

		let nth = this.plays.length - 1;
		while ( nth >= 0 && this.plays[ nth ].begins > t + 1e-9 ) nth --;
		return nth;

	}

	/** the seconds until something first touches in a part of it: by then both are to be in their places */
	private soon( { act, from }: Pick<Played, 'act' | 'from'> ): number {

		const first = Math.min( ...this.acts[ 0 ][ act ].touches.map( ( touch ) => touch.from - from ) );
		return Math.min( Math.max( first / this.bodies[ 0 ].library.fps / this.quicker( act ), SOONEST ), LATEST );

	}

	/** the moment of its capture a part of it is at (frames; it stays at the last) */
	private frameAt( nth: number, t: number ): number {

		const { act, from, begins } = this.plays[ nth ];
		return Math.min( from + ( t - begins ) * this.quicker( act ) * this.bodies[ 0 ].library.fps, this.acts[ 0 ][ act ].frames - 1 );

	}

	/** Where one of them is in the act at a moment of it: seen from the middle between the two at its beginning, on the captured people's
	 * own floor, or laid at a `place` in the world. The two are as far from each other as goes with their mean size, and get as far with each
	 * step as the smaller can: who walks with a child takes shorter ones. */
	private placeOf( who: number, act: number, at: number, mirrored: boolean, place: Readonly<BodyPlace> | null, out: BodyPlace ): BodyPlace {

		const mid = this.middleOf( act ), [ a, b ] = this.both( act, ( was, own ) => own / was ), size = ( a + b ) / 4, steps = Math.min( a, b ), flip = mirrored ? - 1 : 1, r = this.rootOf( who, act, at, _r ), o = this.rootOf( 1 - who, act, at, _o );
		const x = ( ( ( r[ 0 ] + o[ 0 ] ) / 2 - mid[ 0 ] ) * steps + ( r[ 0 ] - o[ 0 ] ) * size ) * flip, z = ( ( r[ 1 ] + o[ 1 ] ) / 2 - mid[ 1 ] ) * steps + ( r[ 1 ] - o[ 1 ] ) * size, turn = r[ 2 ] * flip;
		const c = place ? Math.cos( place.turn ) : 1, s = place ? Math.sin( place.turn ) : 0;
		out.x = ( place?.x ?? 0 ) + x * c + z * s;
		out.z = ( place?.z ?? 0 ) + z * c - x * s;
		out.turn = ( place?.turn ?? 0 ) + turn;
		return out;

	}

	private middleOf( act: number ): readonly [ number, number ] {

		const [ a, b ] = this.acts[ 0 ][ act ].who;
		return [ ( a.at[ 0 ] + b.at[ 0 ] ) / 2, ( a.at[ 1 ] + b.at[ 1 ] ) / 2 ];

	}

	/** Where the act is to be for both to be as near as can be to where it has them at one of its moments (least squares; a turn counts
	 * for TURNS of a leg); and how far off they are there: more or less what it costs them. */
	private laid( act: number, at: number, mirrored: boolean ): { place: BodyPlace; mirrored: boolean; off: number } {

		const own = [ 0, 1 ].map( ( who ) => this.placeOf( who, act, at, mirrored, null, { x: 0, z: 0, turn: 0 } ) ), are = this.bodies.map( ( { place } ) => place ), to = are.map( ( place, i ) => i === this.stays && ! this.begun ? this.stand : place );
		const heavy = this.seated.map( ( _, i ) => i === this.stays ? STAYS : 1 ), all = heavy[ 0 ] + heavy[ 1 ], legs = this.bodies.map( ( { body } ) => body.leg ), mean = ( of: ( i: number ) => number ) => ( of( 0 ) * heavy[ 0 ] + of( 1 ) * heavy[ 1 ] ) / all;
		const px = mean( ( i ) => own[ i ].x ), pz = mean( ( i ) => own[ i ].z ), qx = mean( ( i ) => to[ i ].x ), qz = mean( ( i ) => to[ i ].z );
		let sin = 0, cos = 0;
		for ( const i of [ 0, 1 ] ) {

			const ax = own[ i ].x - px, az = own[ i ].z - pz, bx = to[ i ].x - qx, bz = to[ i ].z - qz, turns = ( TURNS * legs[ i ] ) ** 2, a = to[ i ].turn - own[ i ].turn;
			sin += heavy[ i ] * ( az * bx - ax * bz + turns * Math.sin( a ) );
			cos += heavy[ i ] * ( ax * bx + az * bz + turns * Math.cos( a ) );

		}
		const turn = Math.atan2( sin, cos ), c = Math.cos( turn ), s = Math.sin( turn ), place = { x: qx - px * c - pz * s, z: qz - pz * c + px * s, turn };
		let off = 0;
		for ( const i of [ 0, 1 ] ) {

			const x = place.x + own[ i ].x * c + own[ i ].z * s - are[ i ].x, z = place.z + own[ i ].z * c - own[ i ].x * s - are[ i ].z;
			off += ( Math.hypot( x, z ) / legs[ i ] / OFF ) ** 2 + ( wrap( turn + own[ i ].turn - are[ i ].turn ) / TURNED ) ** 2;

		}
		return { place, mirrored, off };

	}

	/** The moment of the act that lies nearest to how the two are, within `most`. `whole`: of all of it, not only of what leads up to what
	 * the two do. */
	private nearest( most: number, whole: boolean ): ( Played & { cost: number } ) | null {

		let found: ( Played & { cost: number } ) | null = null, best = most;
		this.acts[ 0 ].forEach( ( { frames, touches, passes }, act ) => {

			const first = Math.min( this.ends ? FIRST : frames / 3, ...touches.map( ( { from } ) => from - COMES * 30 ), ...passes.map( ( { at } ) => at - COMES * 30 ) ), end = whole ? frames - LAST - LEAST : Math.max( first, 1 );
			for ( const mirrored of this.sides( act ) ) for ( let at = 0; at < end; at += EVERY ) {

				const { place, off } = this.laid( act, at, mirrored ), soon = this.soon( { act, from: at } ), quicker = this.quicker( act );
				let cost = off;
				for ( let i = 0; i < 2 && cost < best; i ++ ) {

					const role = this.acts[ i ][ act ].who[ i ];
					// (and either is to be in his place by the time they touch)
					cost += HURRIES * Math.max( this.bodies[ i ].comesTo( this.placeOf( i, act, at, mirrored, place, _place ), role.from + at, role.mirrored !== mirrored, quicker ) / soon - 1, 0 ) ** 2;
					if ( cost < best ) cost += this.bodies[ i ].offBy( role.from + at, role.mirrored !== mirrored );

				}
				if ( cost >= best ) continue;
				best = cost;
				found = { act, mirrored, from: at, begins: 0, place, cost };

			}

		} );
		return found;

	}

	// Both may be where it can begin.
	private meets( t: number ): void {

		if ( t < this.searched + SEARCH ) return;
		const dt = t - this.searched, { act, mirrored } = this.plan, { bodies } = this, { off } = this.laid( act, 0, mirrored );
		this.searched = t;
		this.waits( dt, off );
		this.plans();
		// (who stands sways: from as near as that on they are, until one of them leaves)
		this.stood = off < ( this.stood ? FAR : NEAR ) || Math.min( ...this.rests ) > LINGERS ? this.stood + dt * ( off < ARE_THERE ? SETTLED : 1 ) : 0;
		if ( bodies.some( ( { holding } ) => holding ) || off > FAR && ! this.stood || bodies.some( ( { moves }, i ) => this.seated[ i ] && moves !== this.waited( i ) ) ) return;
		const { touches, passes } = this.acts[ 0 ][ act ];
		const found = this.nearest( ( READY + this.stood * IMPATIENT ) * ( touches.length || passes.length ? 1 : APART ), false );
		if ( ! found ) return;
		this.begun = true;
		this.plays.push( { ...found, begins: t + SOON } );

	}

	// Who has stood for a while stays, for good: the other sees him stand, and comes. Where both are there already nobody has to: they are
	// where the act fits the two best, and to fit it to the one alone would send the other off again.
	private waits( dt: number, off: number ): void {

		const { bodies, was, rests } = this;
		bodies.forEach( ( { place }, i ) => {

			rests[ i ] = Math.hypot( place.x - was[ i ].x, place.z - was[ i ].z ) > SLOW * dt ? 0 : rests[ i ] + dt;
			Object.assign( was[ i ], place );

		} );
		if ( this.stays < 0 && off >= NEAR && Math.max( ...rests ) > LINGERS ) {

			this.stays = rests[ 1 ] > rests[ 0 ] ? 1 : 0;
			Object.assign( this.stand, bodies[ this.stays ].place );

		}

	}

	// It is nearly at the end of a capture, and goes on by another, or by the same from further back.
	private goesOn( t: number ): void {

		const nth = this.plays.length - 1, { act, begins } = this.plays[ nth ];
		if ( begins > t || this.frameAt( nth, t + SOON + STEP ) <= this.acts[ 0 ][ act ].frames - LAST ) return;
		const found = this.nearest( Infinity, true );
		if ( found ) this.plays.push( { ...found, begins: t + SOON } );

	}

	// ---- what touches

	/** Where the hands of one of them are to be for what they are at, `early` seconds from now: into `at` the place of each palm in the world
	 * (m), and into `share` how far it is there. */
	reaches( body: Performer, early: number, ground: Ground, at: Float64Array, share: Float64Array ): void {

		const who = this.whoIs( body ), t = this.clocks[ who ] + early, nth = this.nth( t );
		share.fill( 0 );
		at.fill( 0 );
		if ( nth < 0 ) return;
		const passes = nth > 0 ? smooth( ( t - this.plays[ nth ].begins ) / PASSES ) : 1;
		for ( const [ n, by ] of [ [ nth, passes ], [ nth - 1, 1 - passes ] ] ) if ( by > 0 ) this.touch( n, t, who, ground, by, at, share );
		for ( const hand of [ 0, 1 ] ) if ( share[ hand ] > 0 ) for ( let k = 0; k < 3; k ++ ) at[ hand * 3 + k ] /= share[ hand ];

	}

	// the same of one part of it, each counting for `by`
	private touch( nth: number, t: number, who: number, ground: Ground, by: number, at: Float64Array, share: Float64Array ): void {

		const { act, mirrored, begins } = this.plays[ nth ], { touches, frames } = this.acts[ who ][ act ], fps = this.bodies[ 0 ].library.fps * this.quicker( act ), f = this.frameAt( nth, t );
		// (what it is at as it begins it gets to from wherever it is, in the time the whole body has for its place; and it lets go before it is over)
		const now = ( from: number, to: number ) => Math.min( smooth( ( f - from ) / fps / COMES + 1 ), smooth( ( to - f ) / fps / COMES + 1 ), nth ? 1 : smooth( ( t - begins ) / this.soon( this.plays[ nth ] ) ), this.ends ? smooth( ( frames - LAST - f ) / fps / COMES ) : 1 );
		const side = ( hand: number ) => mirrored ? 1 - hand : hand, put = ( hand: number, much: number ) => {

			const h = side( hand );
			for ( let k = 0; k < 3; k ++ ) at[ h * 3 + k ] += _at[ k ] * much * by;
			share[ h ] += much * by;

		};
		for ( const { by: whose, hand, part, from, to, spot } of touches ) {

			const much = now( from, to ), other = spot ? null : HANDS.indexOf( part );
			if ( ! much || spot && whose !== who ) continue;
			if ( other !== null ) {

				// (both to the middle between where the two have theirs, or as near to that as the arm of either gets, the smaller one's above all)
				this.palm( whose, nth, f, hand, ground, _a );
				this.palm( 1 - whose, nth, f, other, ground, _b );
				for ( let k = 0; k < 3; k ++ ) _at[ k ] = ( _a[ k ] + _b[ k ] ) / 2;
				const [ a, b ] = this.bodies, small = a.body.leg < b.body.leg ? 0 : 1;
				for ( const i of [ 1 - small, small ] ) this.within( i, nth, f, i === whose ? hand : other, ground, _at );
				put( whose === who ? hand : other, much );
				continue;

			}
			const { volume } = this.bodies[ 1 - who ], own = volume[ mirrored ? MIRRORED[ part ] : part ], { space, bodily } = this.stands( 1 - who, nth, f, ground );
			_spot.set( spot! );
			if ( mirrored ) for ( const [ k, way ] of [ [ 1, 'wide' ], [ 2, 'deep' ] ] as const ) _spot[ k ] *= alike( volume[ part ][ way ], own[ way ] );
			placeOn( own, bodily.turns, bodily.places, _spot, 0, _at );
			space.outOf( _at, 0, _at, 0 );
			for ( let k = 0; k < 3; k ++ ) _at[ k ] += this.strays[ 1 - who ][ k ];
			put( hand, much );

		}

	}

	/** How far off where the act has him one of them is, `early` seconds from now, once he is fitted: `x`, `z` of his own (m). */
	tells( body: Performer, { place }: Part ): void {

		const stray = this.strays[ this.whoIs( body ) ];
		stray[ 0 ] = body.place.x - place.x;
		stray[ 2 ] = body.place.z - place.z;

	}

	/** The other of one of them, `early` seconds from now, for that one to keep out of: as the act has him, or, where that one is not at it
	 * (`acts`), as he is now, since two who come to each other are near before they begin. Null: he is far off. */
	beside( body: Performer, early: number, ground: Ground, acts: boolean ): Beside | null {

		const who = this.whoIs( body ), t = this.clocks[ who ] + early, nth = this.nth( t );
		if ( ! acts || nth < 0 ) {

			const other = this.bodies[ 1 - who ], { place } = other, { space, bodily } = this.them[ 1 - who ];
			if ( Math.hypot( place.x - body.place.x, place.z - body.place.z ) > CLOSE ) return null;
			other.appears( bodily );
			space.set( place, ground( place.x, place.z ), 0, 0, other.body.leg );
			return { volume: other.volume, space, bodily, on: NOWHERE };

		}
		const { act, mirrored } = this.plays[ nth ], f = this.frameAt( nth, t ), { space, bodily } = this.stands( 1 - who, nth, f, ground, this.strays[ 1 - who ] ), on = [ - 1, - 1 ];
		for ( const { by, hand, part, from, to, spot } of this.acts[ who ][ act ].touches ) if ( spot && by === who && f > from - COMES * 30 && f < to + COMES * 30 ) on[ mirrored ? 1 - hand : hand ] = mirrored ? MIRRORED[ part ] : part;
		return { volume: this.bodies[ 1 - who ].volume, space, bodily, on };

	}

	/** What touches in it as it is seen now: whose hand (1 the right one) is at which part of the other (Volume.ts `PARTS`), for a check. */
	get touching(): { nth: number; by: number; hand: number; part: number }[] {

		const t = this.clocks[ 0 ], nth = this.nth( t );
		if ( nth < 0 || this.over[ 0 ] || t < this.plays[ nth ].begins + PASSES ) return [];
		const { act, mirrored } = this.plays[ nth ], f = this.frameAt( nth, t ), last = this.ends ? this.acts[ 0 ][ act ].frames - LAST - COMES * 30 : Infinity;
		return this.acts[ 0 ][ act ].touches.filter( ( { from, to } ) => f >= from && f <= Math.min( to, last ) ).map( ( { by, hand, part } ) => ( { nth, by, hand: mirrored ? 1 - hand : hand, part: mirrored ? MIRRORED[ part ] : part } ) );

	}

	/** How far the two are now off where the act has them from each other (m), for a check. */
	get astray(): number {

		const [ a, b ] = this.strays, nth = this.nth( this.clocks[ 0 ] );
		return nth < 0 || this.done || this.clocks[ 0 ] < this.plays[ nth ].begins + LATEST ? 0 : Math.hypot( a[ 0 ] - b[ 0 ], a[ 2 ] - b[ 2 ] );

	}

	/** Where the thing is that goes from the one to the other, as the two are seen now: in the hand of one, or on its way (its middle, m;
	 * `deep`: how far that is from what lies on the palm). False: there is none, or it has not begun. */
	thing( deep: number, ground: Ground, out: Float64Array ): boolean {

		const t = this.clocks[ 0 ], nth = this.nth( t );
		if ( nth < 0 ) return false;
		const { act, mirrored } = this.plays[ nth ], { passes } = this.acts[ 0 ][ act ], f = this.frameAt( nth, t ), { flight, bodies } = this, i = passes.filter( ( { at } ) => at <= f ).length - 1;
		if ( ! passes.length ) return false;
		const { by, hand, at, to, then } = passes[ Math.max( i, 0 ) ], side = ( h: number ) => mirrored ? 1 - h : h, fps = this.bodies[ 0 ].library.fps * this.quicker( act );
		if ( i < 0 ) {

			bodies[ by ].shown.palm( side( hand ), deep, out );
			flight.from.set( out );
			return true;

		}
		bodies[ 1 - by ].shown.palm( side( to ), deep, out );
		if ( f < then ) {

			// (to where that hand will be: where the act has it, but for how far off that it now is)
			const { from: a } = flight, all = ( then - at ) / fps, s = ( f - at ) / fps;
			this.palm( 1 - by, nth, then, to, ground, _a );
			this.palm( 1 - by, nth, f, to, ground, _b );
			for ( let k = 0; k < 3; k ++ ) _at[ k ] = a[ k ] + ( _a[ k ] + ( out[ k ] - _b[ k ] ) - a[ k ] ) * s / all;
			_at[ 1 ] += GRAVITY / 2 * s * ( all - s );
			out.set( _at );

		} else {

			// (what was not thrown goes over from the one hand to the other)
			const over = then > at ? 1 : smooth( ( f - at ) / fps / HANDS_OVER );
			if ( over < 1 ) {

				bodies[ by ].shown.palm( side( hand ), deep, _a );
				for ( let k = 0; k < 3; k ++ ) out[ k ] = _a[ k ] + ( out[ k ] - _a[ k ] ) * over;

			} else flight.from.set( out );

		}
		return true;

	}

	/** from where the thing last left a hand */
	private readonly flight = { from: new Float64Array( 3 ) };
	// ---- where it goes

	// How the act lies in the world at a time: as it was laid, or for two who are sent somewhere as far turned that way as they can be
	// by then. It is worked out every STEP once, for both.
	private lies( nth: number, t: number ): Readonly<BodyPlace> {

		const { place, begins, act } = this.plays[ nth ], { where, turned } = this;
		if ( ! where || ! this.walks( act ) ) return place;
		const way = turned[ nth ] ??= [ place ], n = Math.max( t - begins, 0 ) / STEP, i = Math.floor( n );
		while ( way.length < i + 2 ) way.push( this.turns( nth, way[ way.length - 1 ], begins + way.length * STEP, where ) );
		const { x, z, turn } = way[ i ], b = way[ i + 1 ], u = n - i;
		return { x: x + ( b.x - x ) * u, z: z + ( b.z - z ) * u, turn: turn + ( b.turn - turn ) * u };

	}

	// whether it is something done walking, as long as one likes
	private walks( act: number ): boolean {

		const { frames, on } = this.acts[ 0 ][ act ], [ from, to ] = [ 0, frames - 1 ].map( ( at ) => [ 0, 1 ].map( ( who ) => this.placeOf( who, act, at, false, null, { x: 0, z: 0, turn: 0 } ) ) );
		return on && Math.hypot( to[ 0 ].x + to[ 1 ].x - from[ 0 ].x - from[ 1 ].x, to[ 0 ].z + to[ 1 ].z - from[ 0 ].z - from[ 1 ].z ) / 2 > WALKS * frames / this.bodies[ 0 ].library.fps;

	}

	// the same a step further on
	private turns( nth: number, was: Readonly<BodyPlace>, t: number, where: ( seconds: number, out: Float64Array ) => void ): BodyPlace {

		const { act, mirrored } = this.plays[ nth ], f = this.frameAt( nth, t ), ahead = Math.min( f + 10, this.acts[ 0 ][ act ].frames - 1 ), mid = ( at: number ) => {

			const [ a, b ] = [ 0, 1 ].map( ( who ) => this.placeOf( who, act, at, mirrored, was, { x: 0, z: 0, turn: 0 } ) );
			return [ ( a.x + b.x ) / 2, ( a.z + b.z ) / 2 ];

		}, [ x, z ] = mid( f ), [ x1, z1 ] = mid( Math.max( ahead, f ) ), [ x0, z0 ] = mid( Math.max( f - 10, 0 ) );
		where( t - this.clocks[ 0 ] + SEES, _to );
		const dx = _to[ 0 ] - x, dz = _to[ 1 ] - z, goes = Math.hypot( x1 - x0, z1 - z0 );
		if ( Math.hypot( dx, dz ) < 0.3 || goes < 0.05 ) return was;
		const off = wrap( Math.atan2( dx, dz ) - Math.atan2( x1 - x0, z1 - z0 ) ), last = this.turning;
		this.turning += Math.min( Math.max( Math.min( Math.max( off / SEES, - TURNING ), TURNING ) - last, - TURNING * STEP / EASES ), TURNING * STEP / EASES );
		const by = this.turning * STEP, c = Math.cos( by ), s = Math.sin( by ), px = was.x - x, pz = was.z - z;
		return { x: x + px * c + pz * s, z: z + pz * c - px * s, turn: was.turn + by };

	}

	private turning = 0;
	private readonly turned: BodyPlace[][] = [];

	private readonly them = [ 0, 1 ].map( () => ( { space: new Space(), bodily: { turns: new Float64Array( COUNT * 4 ), places: new Float64Array( COUNT * 3 ), high: 0 } as Bodily } ) );

	/** One of them as the act has him at a moment of it, on his own bones. */
	private stands( who: number, nth: number, f: number, ground: Ground, stray: ArrayLike<number> = STILL ): { space: Space; bodily: Bodily } {

		const { act, mirrored, begins, from } = this.plays[ nth ], role = this.acts[ who ][ act ].who[ who ], it = this.bodies[ who ], place = this.lies( nth, begins + ( f - from ) / it.library.fps / this.quicker( act ) ), own = this.placeOf( who, act, f, mirrored, place, _place ), out = this.them[ who ];
		it.showing( role.from + f, role.mirrored !== mirrored, out.bodily );
		own.x += stray[ 0 ];
		own.z += stray[ 2 ];
		out.space.set( own, ground( own.x, own.z ), 0, 0, it.body.leg );
		return out;

	}

	/** A place, brought to within the reach of an arm of one of them as he stands in the act. */
	private within( who: number, nth: number, f: number, hand: number, ground: Ground, at: Float64Array ): void {

		const { mirrored } = this.plays[ nth ], { space, bodily: { turns, places } } = this.stands( who, nth, f, ground ), arm = ARMS[ mirrored ? 1 - hand : hand ].map( ( j ) => j * 3 );
		palmsOf( turns, places, _palms, 0, this.bodies[ who ].body.palm ?? undefined );
		const off = ( p: ArrayLike<number>, i: number, q: ArrayLike<number>, j: number ) => Math.hypot( p[ i ] - q[ j ], p[ i + 1 ] - q[ j + 1 ], p[ i + 2 ] - q[ j + 2 ] );
		const most = ( off( places, arm[ 0 ], places, arm[ 1 ] ) + off( places, arm[ 1 ], places, arm[ 2 ] ) + off( places, arm[ 2 ], _palms, ( mirrored ? 1 - hand : hand ) * 3 ) ) * REACHES * this.bodies[ who ].body.leg;
		space.outOf( _from, 0, places, arm[ 0 ] );
		const far = off( at, 0, _from, 0 );
		if ( far > most ) for ( let k = 0; k < 3; k ++ ) at[ k ] = _from[ k ] + ( at[ k ] - _from[ k ] ) * most / far;

	}

	private palm( who: number, nth: number, f: number, hand: number, ground: Ground, out: Float64Array ): void {

		const { mirrored } = this.plays[ nth ], { space, bodily } = this.stands( who, nth, f, ground );
		palmsOf( bodily.turns, bodily.places, _palms, 0, this.bodies[ who ].body.palm ?? undefined );
		space.outOf( out, 0, _palms, ( mirrored ? 1 - hand : hand ) * 3 );

	}

}

/** the joints of each arm, and how much of its length it reaches with at the most */
const ARMS = [ [ J.leftUpperArm, J.leftLowerArm, J.leftHand ], [ J.rightUpperArm, J.rightLowerArm, J.rightHand ] ], REACHES = 0.95;
const HANDS = [ J.leftHand, J.rightHand ].map( ( j ) => PARTS.indexOf( j ) );
/** each part's on the body's other side; and whether a way across a part is the other's in the mirror (1), or the opposite of that (-1) */
const MIRRORED = PARTS.map( ( j ) => PARTS.indexOf( MIRROR[ j ] ) ), alike = ( a: Flesh[ 'wide' ], b: Flesh[ 'wide' ] ) => Math.sign( a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ] - a[ 0 ] * b[ 0 ] ) || 1;
const STILL = [ 0, 0, 0 ];
const _r = new Float64Array( 3 ), _o = new Float64Array( 3 ), _a = new Float64Array( 3 ), _b = new Float64Array( 3 ), _at = new Float64Array( 3 ), _spot = new Float64Array( 4 ), _palms = new Float64Array( 6 );
const _to = new Float64Array( 2 ), _from = new Float64Array( 3 );
const _place: BodyPlace = { x: 0, z: 0, turn: 0 };
