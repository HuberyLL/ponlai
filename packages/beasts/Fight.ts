// A move of a fight, played on a living body: what is told of it ( Moves.ts ) comes over whatever the body is doing, at any moment, and
// goes from it again.
//
// A move is a few phases one after another: it gathers itself, so that whoever stands before it can see what is coming; it strikes; what
// it struck with goes on for a while; and it comes to rest. What each part of the body does is told as rows of keys over those phases, as
// shares of the body itself, so that one telling serves a hare and an elephant: the larger takes longer for it by the root of its size, and
// a leap is as long in the air as its width asks for. A body lays that over its own gait and finds by itself where its legs go.
//
// Before all that it turns to whom it is about to strike, and comes as near as the move reaches.
// Between its moves, as long as it is in a fight, it holds itself lower than it goes about ( `wary` ).
import type { FlyWish } from './Flyer.ts';
import { add, angle, blend, clamp, dot, ease, mix, size, sub, times, unit, wander, type Vec } from './turns.ts';

/** `at`: the phase, and how much of it is gone; `how`: whether it comes to that value faster and faster, as a blow does, or slower and slower; else evenly. */
export type Key = readonly [ at: number, value: number, how?: 'hits' | 'leaves' ];
export type Row = readonly Key[];

/** What the parts of a body do beside what they do anyway: turns in rad, nose up, to the side it strikes with, that side up; lengths in shares of how high it stands. */
const PARTS = [
	/** hips and chest up, the whole ahead and aside, and how far it rears: up before, or less than 0: up behind */
	'hips', 'chest', 'ahead', 'aside', 'rears',
	/** its back bent, up in the middle: as the hind legs are drawn in under it; less than 0: hollow, as it stretches */
	'arch',
	/** the trunk to a side, its chest beyond its hips, and over */
	'yaw', 'twist', 'roll',
	'neck', 'neckYaw', 'head', 'headYaw', 'headRoll', 'jaw', 'ears',
	/** its tail up, and to a side */
	'tail', 'tailSide',
	/** how far its wings are open, and how hard they beat */
	'wings', 'beats',
	/** how it trembles with what goes through it */
	'shakes',
	/** a bird's legs: 0 behind it, a half drawn up under it, 1 struck out before it, and by how much more the one of the side it strikes with than the other */
	'legs', 'kicks',
	/** a long body's front laid in bends, as a snake's before it strikes, and its end thrown to a side */
	'coils', 'lash',
] as const;
export type Part = typeof PARTS[ number ];

/** One of its feet off the ground: from and to when, and where it is carried: ahead of and out from where it stands under its shoulder or hip, and up ( 1: as high as that ), in shares of the leg. */
interface Carry { off: readonly [ number, number ]; ahead?: Row; up?: Row; aside?: Row; /** how far ahead of and out from its own place it comes down ( of how high the body stands ) */ lands?: readonly [ number, number ]; /** how soon it is where it is carried, and down again ( s ) */ quick?: readonly [ number, number ] }
/** the fore foot it strikes with, the other, and the hind ones of the same sides */
export type Limb = 'fore' | 'other' | 'hind' | 'hindOther';

type Doing = 'gathers' | 'runs' | 'strikes' | 'follows' | 'recovers';
/** How it goes where it is not led but its legs, its wings or its fins carry it. On the ground: at a run, until whom it runs at is before it; or coming to a halt. In the air: at
 * whom it strikes, until he is before it; on past him; holding itself in its place before him, and with him where he goes; staying where it is; rising; round him, as a snake does too; away to a side; or round in
 * a ring of its own, until it has him before it again. */
type Going = 'run' | 'halt' | 'at' | 'past' | 'holds' | 'stays' | 'rises' | 'round' | 'aside' | 'loops';
/** `lasts`: of one of a tiger's size ( s ); `fast`: of how fast it runs */
interface Phase { does: Doing; lasts: number; goes?: Going; fast?: number; /** how steeply it goes up as it goes round him */ climbs?: number }

/** Where what a spell is made of comes together: before its mouth, at its horn or brow, before its breast, between its wings, under the fore foot it holds up, at the tip of its tail, under its feet, over it in the sky, or all about it. */
export type Seat = 'mouth' | 'brow' | 'breast' | 'wings' | 'paw' | 'tail' | 'feet' | 'sky' | 'body';
/** How it goes from there: it flies at him; goes at him for as long as it is given out; falls on him; springs from the ground under him; spreads to all sides; draws him in; or stays about whoever has cast it, and keeps others off. */
export type Sent = 'flies' | 'streams' | 'falls' | 'springs' | 'spreads' | 'draws' | 'wards';
/** `forms`: from and to when it comes together; it is let go as the move strikes, each time; `till`: until when it is given out. */
interface Spell { from: Seat; goes: Sent; forms: readonly [ number, number ]; till?: number }

export interface Move {
	phases: readonly Phase[];
	/** it casts that, and stays where it is for it, however far off he is */
	spell?: Spell;
	/** its parts do not come to rest at each key but go on through it, as what is done slowly and in one does */
	flows?: boolean;
	/** how high one that goes on the ground is borne up into the air, and hangs there ( of how high it stands ) */
	lifts?: Row;
	/** how often a bird turns about as it stands upright in the air */
	spins?: Row;
	/** when it strikes, and with what: there and then is what comes of it */
	hits: readonly { at: number; by: 'jaws' | 'horns' | 'paw' | 'paws' | 'heels' | 'tail' | 'talons' | 'body' | 'spell' }[];
	/** how far it goes by it, or reaches where it stands, at least and at most ( of how high it stands ), and how much nearer than its nose what it strikes with is */
	far?: readonly [ number, number ];
	short?: number;
	/** or, for one that goes on legs, how far beyond its shoulders its feet are as they strike, beyond its root its tail, or beyond its nose its jaws; of how long that leg or tail is, or of how high it stands */
	comes?: number;
	/** it leaps in that phase: how steeply ( rad ), how far round it turns in the air, whether to a side or back rather than ahead, and how long it presses itself off and gives way as it lands ( s ) */
	leaps?: { phase: number; steep: number; spins?: number; aside?: number; back?: boolean; press?: number; gives?: number; /** how high at least ( of its own height ) */ high?: number; /** how far, where that is not what it takes to get to him ( of its own height ) */ far?: number };
	/** or it steps there: from and to when; and to its left and not ahead by so much ( of its height ), if it goes round him with its face to him */
	steps?: readonly [ number, number ];
	sidles?: number;
	parts: Readonly<Partial<Record<Part, Row>>>;
	feet?: Readonly<Partial<Record<Limb, readonly Carry[]>>>;
	/** which side it strikes with is its own to choose, else the left one; for the parts that have one */
	sided?: boolean;
	/** it does not turn to whom it strikes first */
	anyway?: boolean;
	/** how near to facing him it has to be ( rad ) */
	faces?: number;
	/** in the air: how much higher than he is it begins ( of its height; `far` is then how far off it begins ), where it is thrown meanwhile ( of its height, all in all ), and whether a bird does it standing too */
	over?: number;
	drives?: Readonly<Partial<Record<'ahead' | 'aside' | 'up', Row>>>;
	stands?: boolean;
}

/** One move as a beast has it: which, how much longer it takes, how much farther it goes and how much wider it is done than by most, and how often in a row it strikes. */
export interface Tuned { does: string; slow?: number; far?: number; much?: number; times?: number }

/** What is told of a move that is under way, to whoever is to be hit by it or draws what comes of it. */
export interface Fighting {
	does: string;
	phase: Doing | 'turns';
	/** how much of the phase is gone, 0 to 1, and how long until it strikes ( s; less than 0: it has ) */
	part: number;
	until: number;
	/** what it strikes with, in the step in which it does */
	hits: Move[ 'hits' ][ number ][ 'by' ] | null;
	at: Vec;
	/** the spell it casts: how much of it has come together, and whether it is given out just now */
	spell: Spell & { formed: number; given: boolean } | null;
}

/** how soon what is left of the last move is gone, how soon a part does what it is told, and how soon it is on its guard, or no longer ( 1/s ) */
const G = 9.81, FIRM = 11, GIVES = 42, MINDS = 2.6;
/** what comes after the rest of a body and not with it, as it hangs on that and is thrown by it: how soon, of `GIVES` */
const TRAILS: Readonly<Partial<Record<Part, number>>> = { tail: 0.3, tailSide: 0.3, ears: 0.4, headRoll: 0.55, aside: 0.7 };
/** how long a blow sticks where it lands ( s, of one of a tiger's size ), and how fast its time goes meanwhile */
const STICKS = 0.085, CREEPS = 0.07;
/** how near to facing whom it strikes it has to be ( rad ), how slow to be led ( of a hip's height a second ), how long it tries ( s ), and how fast it is taken to come near before that ( of how fast it runs ) */
const FACES = 0.16, STILL = 0.1, TRIES = 6, NEARS = 0.55;
/** one who does not stand still is never quite faced: how long he is near enough before it takes that less strictly ( s ), and how fast it does ( rad, and of a hip's height a second, for each second ), to what at most */
const LOOSE = { from: 0.7, faces: 0.5, still: 0.9, most: 0.3 };
/** how far from him one that creeps goes before it turns round to him ( of its height ) */
const ROOM = 2.6;
/** how near he is whom it runs into, of its height, and how much harder than by itself that brakes it */
const CHECKS = { near: 1.2, hard: 6 };
/** how much harder than by itself it brakes to hold itself in the air before him */
const BRAKES = 3.2;
/** how soon a stream bears it back by as much as it goes on, while it casts ( 1/s ) */
const STREAMS = 2.5;
/** how long the ring is that one goes round of its own ( of how high it is to a move ) */
const LOOPS = 4.2;
/** how far round it still follows one who runs from before it, while it gathers itself ( rad ) */
const TRACKS = 0.32;
/** how one that hangs in the air rises and sinks there ( of how high it stands, and how often a second ), and treads it, slower than that */
const BOBS = { far: 0.035, often: 0.4 }, TREADS = 0.33;
/** how each foot hangs meanwhile: drawn up, ahead, and how far it treads up and ahead ( of the leg ); how much later than the body it leaves the ground ( s ), and where in a tread it is */
const HANGING: Readonly<Record<Limb, { up: number; ahead: number; treads: readonly [ number, number ]; late: number; at: number }>> = {
	fore: { up: 0.34, ahead: 0.16, treads: [ 0.12, 0.13 ], late: - 0.24, at: 0 }, other: { up: 0.22, ahead: 0.02, treads: [ 0.1, 0.12 ], late: - 0.14, at: 0.5 },
	hind: { up: 0.13, ahead: - 0.2, treads: [ 0.06, 0.1 ], late: 0.06, at: 0.65 }, hindOther: { up: 0.19, ahead: - 0.08, treads: [ 0.07, 0.1 ], late: 0, at: 0.15 },
};
/** how much longer than a small one a large one takes for what has no weight to it: by that power of what its weight would ask for */
const HASTE = 0.5;
/** how much what is done slowly stirs as anything alive does, and how often ( rad, 1/s ) */
const STIRS: Readonly<Partial<Record<Part, readonly [ number, number ]>>> = { neckYaw: [ 0.07, 0.31 ], neck: [ 0.05, 0.27 ], head: [ 0.04, 0.43 ], headRoll: [ 0.05, 0.23 ], roll: [ 0.025, 0.21 ], tail: [ 0.12, 0.26 ], tailSide: [ 0.2, 0.3 ] };

const shaped = ( u: number, how: Key[ 2 ] ) => how === 'hits' ? u ** 2.3 : how === 'leaves' ? 1 - ( 1 - u ) ** 2.3 : u * u * u * ( u * ( u * 6 - 15 ) + 10 );
/** A row at a moment: the first key's value before it, the last one's after it. */
function rowAt( row: Row, at: number ): number {

	if ( at <= row[ 0 ][ 0 ] ) return row[ 0 ][ 1 ];
	for ( let i = 1; i < row.length; i ++ ) {

		const [ b, to, how ] = row[ i ];
		if ( at < b ) { const [ a, from ] = row[ i - 1 ]; return mix( from, to, shaped( ( at - a ) / ( b - a ), how ) ); }

	}
	return row[ row.length - 1 ][ 1 ];

}

/** And one that goes on through its keys, each as fast as those beside it ask for, and never beyond one; `when`: a key's moment ( s ). */
function flowing( row: Row, time: number, when: ( at: number ) => number ): number {

	const last = row.length - 1, t = row.map( ( [ at ] ) => when( at ) );
	if ( time <= t[ 0 ] ) return row[ 0 ][ 1 ];
	if ( time >= t[ last ] ) return row[ last ][ 1 ];
	let i = 1;
	while ( t[ i ] <= time ) i ++;
	const h = t[ i ] - t[ i - 1 ], from = row[ i - 1 ][ 1 ], [ , to, how ] = row[ i ], u = ( time - t[ i - 1 ] ) / h;
	if ( how ) return mix( from, to, shaped( u, how ) );
	const rate = ( k: number ): number => {

		if ( k < 1 || k >= last || row[ k ][ 2 ] || row[ k + 1 ][ 2 ] ) return 0;
		const a = t[ k ] - t[ k - 1 ], b = t[ k + 1 ] - t[ k ], p = ( row[ k ][ 1 ] - row[ k - 1 ][ 1 ] ) / a, q = ( row[ k + 1 ][ 1 ] - row[ k ][ 1 ] ) / b;
		return p * q > 0 ? 3 * ( a + b ) / ( ( 2 * b + a ) / p + ( b + 2 * a ) / q ) : 0;

	};
	const a = h * rate( i - 1 ), b = h * rate( i ), v = 1 - u;
	return v * v * ( ( 1 + 2 * u ) * from + u * a ) + u * u * ( ( 3 - 2 * u ) * to - v * b );

}

interface Place { x: number; z: number; heading: number; /** over the ground it goes over ( m ) */ up: number }
/** Where a foot is carried now: how far it has come from where it stood and how near it is to where it is to stand ( 0 to 1 ), and how long until then ( s ). */
export interface Carried { from: number; to: number; ahead: number; up: number; aside: number; left: number; lands: readonly [ number, number ]; part: number; /** which carry of the move it is; null: none of them, the body has taken it along */ by: Carry | null }

/** What a body is like to a move: how high it stands, how far ahead of its middle its nose is ( m ), how much more slowly it goes than one of a tiger's size, and how fast it runs ( m/s ); how hard it brakes ( m/s2 ); and whether it comes round only as it goes, as a snake does. */
interface Built { high: number; front: number; /** how far from its middle its shoulders and its tail's root are, and how long its legs and its tail ( m ) */ legs?: readonly [ number, number ]; tail?: readonly [ number, number ]; slow: number; runs: number; brakes?: number; creeps?: boolean; /** how fast it still goes as it holds itself in the air ( of how fast it runs ) */ hangs?: number; /** how much of a dragon's bends its body has in it: a fish goes at him flatter */ supple?: number; /** how it bears itself: how long it gathers itself, and how long its blow takes ( Bearing.ts ) */ bears?: { readonly gathers: number; readonly strikes: number }; /** how it holds itself between its moves, as long as it is in a fight */ guards?: Readonly<Partial<Record<Part, number>>> }
/** What a move wants of one in the air: as anybody wishes it to go, and how far it is thrown in this step ( m ). */
export interface Asks extends FlyWish { thrown: Vec; /** a leap from where it stands: ahead, to its left ( m ), and for how long ( s ) */ hops?: readonly [ number, number, number ] }

const N = PARTS.length;

export class Fight {

	readonly body: Built;
	private move: Move | null = null;
	private card: Tuned = { does: '' };
	/** how long he has been near enough ( s ) */
	private close = 0;
	/** the side it strikes with: 1 the left; and the one it was to strike with last */
	side = 1;
	chose = 1;
	private target: ( () => Vec ) | null = null;
	/** when each phase begins, and the whole ( s ) */
	private starts: number[] = [];
	private time = 0;
	/** how long it has been turning to it; less than 0: it is at it. And whether it does not turn first */
	private tries = 0;
	/** where he was a step ago whom it is at, and how fast he goes ( m/s ) */
	private went: Vec | null = null;
	private his: Vec = [ 0, 0, 0 ];
	/** how long it takes to come to him, as he stood when it began ( s ) */
	private comes = 0;
	private now = false;
	private origin: Place = { x: 0, z: 0, heading: 0, up: 0 };
	/** how far it goes, how fast through the air, and for how long ( s ) */
	private way = { ahead: 0, aside: 0, spins: 0, speed: 1, rises: 0, press: 0, gives: 0, from: 0, to: 0 };
	private hit: Fighting[ 'hits' ] = null;
	private rounds = 0;
	/** how long it still runs at him ( s ), and whether it goes away from him first, for it to have room */
	private left0 = 0;
	private leaves = false;
	private roomy = false;
	/** how fast a stream bears it back that swims on as it casts ( m/s ) */
	private stream = 0;
	/** how much longer it has gone round than it was told ( s ); and how far it is still turned about from a move that was broken off */
	private extra = 0;
	private turned = 0;
	/** where nobody is struck: the place it strikes at */
	private aim: Vec = [ 0, 0, 0 ];
	/** what each part does now, and what is left of what it did before this move ( and how fast that goes ) */
	private readonly told = new Float64Array( N );
	private readonly was = new Float64Array( N );
	private readonly left = new Float64Array( N );
	private readonly leaving = new Float64Array( N );
	private readonly out = new Float64Array( N );
	private readonly going = new Float64Array( N );

	constructor( body: Built ) { this.body = body; }

	/** whom it has its eyes on */
	get eyes(): Vec | null { return this.move ? this.target?.() ?? null : null; }
	/** of a leap: how long until it leaves the ground and until it is down again ( s; less than 0: it has ) */
	get air(): { from: number; to: number } | null { const { way, time } = this; return this.leads && this.move!.leaps ? { from: way.from - time, to: way.to - time } : null; }
	get does(): string | null { return this.move ? this.card.does : null; }
	/** whether where it is and where its feet are is told by the move */
	get leads(): boolean { return this.move !== null && this.tries < 0 && ! this.phase.goes; }
	private get phase(): Phase { return this.move!.phases[ this.index ]; }
	private get index(): number { const { starts, time } = this; let i = starts.length - 2; while ( i > 0 && time < starts[ i ] ) i --; return i; }
	/** Which phase it is at, and how much of that is gone, as one number. */
	private get at(): number { return this.atOf( this.time ); }
	private atOf( time: number ): number { const { starts } = this, last = starts.length - 2; let i = last; while ( i > 0 && time < starts[ i ] ) i --; return i + clamp( ( time - starts[ i ] ) / ( starts[ i + 1 ] - starts[ i ] ), 0, 1 ); }
	/** A row of the move at a moment. */
	private row( row: Row, time: number ): number { return this.move!.flows ? flowing( row, time, ( at ) => this.timeOf( at ) ) : rowAt( row, this.atOf( time ) ); }
	private timeOf( at: number ): number { const { starts } = this, i = Math.min( Math.floor( at ), starts.length - 2 ); return mix( starts[ i ], starts[ i + 1 ], at - i ); }

	tells(): Fighting | null {

		if ( ! this.move ) return null;
		const { x, z } = this.origin, p = this.target?.() ?? [ x, 0, z ], open = this.tries < 0 && OPEN.has( this.phase.goes ) ? this.starts[ this.index + 1 ] - this.time - this.left0 : 0, next = this.move.hits.map( ( h ) => this.timeOf( h.at ) - this.time - open ).find( ( t ) => t >= 0 );
		const { spell } = this.move, at = this.tries < 0 ? this.at : 0;
		return { spell: spell ? { ...spell, formed: clamp( ( at - spell.forms[ 0 ] ) / ( spell.forms[ 1 ] - spell.forms[ 0 ] ), 0, 1 ), given: at >= this.move.hits[ 0 ]?.at && at < ( spell.till ?? 0 ) } : null, does: this.card.does, phase: this.tries < 0 ? this.phase.does : 'turns', part: this.tries < 0 ? this.at - this.index : 0, until: next ?? - 1, hits: this.hit, at: p };

	}

	/** Begins a move against a place. `now`: it does not turn to it nor come nearer first. */
	begins( move: Move, card: Tuned, side: number, target: ( () => Vec ) | null, now = false ): void {

		this.keep();
		this.move = move;
		this.card = card;
		this.side = move.sided ? side : 1;
		this.chose = side;
		this.target = target;
		this.tries = 0;
		this.leaves = this.roomy = false;
		this.close = 0;
		this.went = null;
		this.his = [ 0, 0, 0 ];
		this.now = now || move.anyway === true || ! target;
		this.rounds = card.times ?? 1;
		this.time = this.sticks = this.extra = this.stream = 0;
		this.starts = [ 0 ];
		this.lasts( 0 );

	}
	/** It leaves off: whatever it was about goes from it as it came. */
	ends(): void { this.keep(); this.move = null; this.hit = null; }

	/** What the parts do now goes on from here, and fades. */
	private keep(): void { for ( let i = 0; i < N; i ++ ) { this.left[ i ] = this.out[ i ]; this.leaving[ i ] = clamp( ( this.out[ i ] - this.was[ i ] ) / Math.max( this.dt, 1e-3 ), - 12, 12 ); } this.turned = angle( this.spin ); this.fresh = true; }
	private dt = 1 / 60;
	private fresh = false;
	/** whether it has somebody to fight, and how much it is on its guard by now */
	wary = false;
	private guards = 0;
	/** how much longer its blow sticks ( s ) */
	private sticks = 0;

	/** Its blow has landed: for a moment it goes no farther, as one that meets something does. */
	lands(): void { if ( this.leads ) this.sticks = STICKS * Math.sqrt( this.body.slow ); }
	/** How much of a step goes by for the move. */
	private passing( dt: number ): number { if ( this.sticks <= 0 ) return dt; this.sticks -= dt; return CREEPS * dt; }

	/** How long the phases from one on take, with a flight of so many seconds. */
	private lasts( flight: number ): void {

		const { move, card, body } = this, slow = ( move!.flows ? body.slow ** HASTE : body.slow ) * ( card.slow ?? 1 );
		this.starts = [ 0 ];
		move!.phases.forEach( ( { does, lasts }, i ) => this.starts.push( this.starts[ i ] + ( move!.leaps?.phase === i && flight ? flight : Math.max( lasts * slow * ( does === 'gathers' || does === 'strikes' ? body.bears?.[ does ] ?? 1 : 1 ), 0.01 ) ) ) );

	}

	/** It begins in earnest where it is: how far it goes is what it takes to get there. */
	private sets( now: { x: number; z: number; heading: number } ): void {

		const move = this.move!, { body: { high, slow }, card } = this, to = this.target?.(), { leaps, steps } = move;
		this.tries = - 1;
		this.time = 0;
		this.origin = { x: now.x, z: now.z, heading: now.heading, up: 0 };
		const [ least, most ] = move.far ?? [ 0, 0 ], reach = leaps?.far ? leaps.far * high : to && ! leaps?.aside && ! leaps?.back ? Math.hypot( to[ 0 ] - now.x, to[ 2 ] - now.z ) - this.reaches() : high * mix( least, most, 0.6 ) * ( card.far ?? 1 );
		this.way = { ahead: 0, aside: 0, spins: 0, speed: 1, rises: 0, press: 0, gives: 0, from: 0, to: 0 };
		let flight = 0, far = leaps?.far ? reach : clamp( reach, least * high, most * high * ( card.far ?? 1 ) );
		if ( leaps ) {

			const press = ( leaps.press ?? 0.15 ) * slow, gives = ( leaps.gives ?? 0.26 ) * slow, hits = to && ! leaps.aside && ! leaps.back && ! leaps.far ? move.hits[ 0 ]?.at : undefined;
			// (it is at him as it strikes, and not only when it has come to rest)
			for ( const once of hits === undefined ? [ false ] : [ true, false ] ) {

				const way = Math.max( far, 0.05 * high );
				// (it is in the air for as long as its steepness gives it over so far; what it presses itself off and gives way by is a part of the way)
				flight = Math.sqrt( 2 * way * Math.tan( leaps.steep ) / G );
				for ( let k = 0; k < 3; k ++ ) flight = Math.sqrt( 2 * way * flight / ( flight + ( press + gives ) / 2.3 ) * Math.tan( leaps.steep ) / G );
				flight = Math.max( flight, Math.sqrt( 8 * ( leaps.high ?? 0 ) * high / G ) );
				this.lasts( flight );
				const from = this.starts[ leaps.phase ];
				// (whoever is thrown back is thrown away from him who has done it, and not the way his own back is turned)
				const off = leaps.back && ! leaps.far && to ? angle( Math.atan2( now.x - to[ 0 ], now.z - to[ 2 ] ) - now.heading ) : Math.PI;
				this.way = { ahead: leaps.aside ? 0 : leaps.back ? far * Math.cos( off ) : far, aside: leaps.back ? far * Math.sin( off ) : ( leaps.aside ?? 0 ) * far * this.side, spins: ( leaps.spins ?? 0 ) * this.side, speed: 1 / ( flight + ( press + gives ) / 2.3 ), rises: G * flight / 2, press, gives, from, to: from + flight };
				if ( once ) far = clamp( reach / Math.max( this.gone( this.timeOf( hits! ) ), 0.5 ), least * high, most * high * ( card.far ?? 1 ) );

			}

		} else {

			this.lasts( 0 );
			if ( steps ) this.way = { ...this.way, ...( move.sidles ? { aside: move.sidles * high * ( card.far ?? 1 ) * ( move.sided ? this.side : 1 ) } : { ahead: far } ), from: this.timeOf( steps[ 0 ] ), to: this.timeOf( steps[ 1 ] ) };

		}

	}

	/** How far ahead of its middle what it strikes with is as it strikes ( m ). */
	private reaches(): number {

		const { high, front, legs, tail } = this.body, { hits, comes, short = 0 } = this.move!, by = hits[ 0 ]?.by, limb = by === 'tail' ? tail : by === 'jaws' ? [ front, high ] as const : legs;
		return comes !== undefined && limb ? limb[ 0 ] + comes * limb[ 1 ] : front * ( 1 - short );

	}

	/** How much of its way is gone at a time, 0 to 1. */
	private gone( time: number ): number {

		const { from, to, press, gives, speed } = this.way;
		if ( ! this.move!.leaps ) return to > from ? ease( from, to, time ) : 0;
		const a = clamp( ( time - from + press ) / Math.max( press, 1e-3 ), 0, 1 ), b = clamp( ( time - to ) / Math.max( gives, 1e-3 ), 0, 1 ), air = clamp( time, from, to ) - from;
		return speed * ( press / 2.3 * a ** 2.3 + air + gives / 2.3 * ( 1 - ( 1 - b ) ** 2.3 ) );

	}
	/** Where it is, so long from now. */
	after( t = 0 ): Place {

		const { origin: { x, z, heading }, way: { ahead, aside, spins, rises, from, to } } = this, time = this.time + t, k = this.gone( time ), s = Math.sin( heading ), c = Math.cos( heading ), air = clamp( time, from, to ) - from;
		// (it turns as evenly as it flies)
		return { x: x + ( s * ahead + c * aside ) * k, z: z + ( c * ahead - s * aside ) * k, heading: heading + spins * k, up: this.move!.leaps ? air * ( rises - G * air / 2 ) : this.hangs( time ) };

	}
	/** How high it is borne up at a time ( m ). */
	private hangs( time: number ): number {

		const { move, body: { high, slow } } = this;
		if ( ! move!.lifts ) return 0;
		const up = this.row( move!.lifts, time );
		return high * ( up + BOBS.far * ease( 0.1, 0.6, up ) * Math.sin( 2 * Math.PI * BOBS.often * time / slow ) );

	}

	/** One step. What it wants of one that goes by itself: to come nearer, to turn, to run or to halt; or nothing, where the move leads it or there is none. */
	step( dt: number, now: { x: number; z: number; heading: number; speed: number } ): { heading: number; speed: number; look: Vec | null; checks?: number } | null {

		const { move, body: { high, front, runs, creeps }, card } = this;
		this.dt = dt;
		this.hit = null;
		let wish: ReturnType<Fight[ 'step' ]> = null;
		if ( move ) {

			const to = this.target?.() ?? null, on = to ? Math.atan2( to[ 0 ] - now.x, to[ 2 ] - now.z ) : now.heading, off = angle( on - now.heading ), far = to ? Math.hypot( to[ 0 ] - now.x, to[ 2 ] - now.z ) : 0;
			if ( this.tries >= 0 ) {

				// ---- it comes near enough, turns to it, and stands
				const charges = move.phases.some( ( p ) => p.goes === 'run' ), most = ( move.far?.[ 1 ] ?? 0 ) * ( card.far ?? 1 ) * high, over = far - this.reaches() - ( charges ? 14 * high : 0.9 * most );
				if ( ! this.tries ) this.comes = Math.max( 0, over ) / ( NEARS * runs );
				this.tries += dt;
				// (no faster than it can still stop there)
				const faces = move.faces ?? FACES;
				wish = { heading: on, speed: over > 0.12 * high ? Math.min( runs, Math.sqrt( 0.6 * G * over ) ) : creeps && Math.abs( off ) > faces ? 0.4 * runs : 0, look: to };
				// (one that comes round only as it goes does not get round to whoever lies beside it: it goes on first, until there is room for that)
				const left = this.leaves;
				if ( creeps && ! this.roomy ) this.leaves = left ? far < ROOM * high && Math.abs( off ) > 0.5 : Math.abs( off ) > 1.1 && far < 0.6 * ROOM * high;
				this.roomy ||= left && ! this.leaves;
				if ( this.leaves ) { wish = { heading: now.heading, speed: 0.8 * runs, look: to }; this.comes += dt; }
				const more = Math.max( 0, ( this.close = over <= 0.42 * high ? this.close + dt : 0 ) - LOOSE.from ), near = over <= ( 0.12 + Math.min( LOOSE.faces * more, LOOSE.most ) ) * high;
				if ( this.now || ! this.leaves && near && Math.abs( off ) < faces + Math.min( LOOSE.faces * more, LOOSE.most ) && now.speed < ( STILL + LOOSE.still * more ) * high || this.tries > this.comes + TRIES ) this.sets( now );

			}
			if ( this.tries < 0 ) {

				const before = this.at;
				this.time += this.passing( dt );
				const phase = this.phase;
				if ( phase.goes === 'run' && to ) this.nears( ( far - this.reaches() ) / Math.max( now.speed, 0.3 * runs ), Math.abs( off ) > 1.2 );
				if ( phase.goes ) {

					const wide = ( move.short ?? 1 ) * high;
					if ( phase.goes === 'round' ) wish = { heading: on - this.side * ( Math.PI / 2 - Math.atan( clamp( 1.6 * ( far - wide ) / wide, - 1, 1.6 ) ) ), speed: ( phase.fast ?? 1 ) * runs, look: to };
					else wish = { heading: phase.goes === 'run' && to && Math.abs( off ) < 1.2 ? on : now.heading, speed: phase.goes === 'run' ? runs : 0, look: phase.goes === 'run' ? to : null };
					// (he stops it who has not given way, and it does not run through him)
					if ( phase.goes === 'halt' && to && Math.abs( off ) < 0.55 && far - front < CHECKS.near * high ) wish.checks = CHECKS.hard;
					this.origin = { x: now.x, z: now.z, heading: now.heading, up: 0 };

				}
				// (as it gathers itself it still turns after him a little)
				else if ( to && ( move.sidles || phase.does === 'gathers' && this.gone( this.time ) === 0 && ! this.way.spins ) ) { const k = clamp( off, - TRACKS, TRACKS ) * Math.min( 1, 3 * dt ); this.origin.heading += k; }
				this.passes( before, now );

			}

		}
		this.tell( dt );
		return wish;

	}

	/** It runs or flies at him for as long as the way is: until, going on as now, it strikes as it is there; `long` from now ( s ). `gone`: it has missed him. */
	private nears( long: number, gone: boolean ): void {

		const { index: i, starts, move } = this, hit = move!.hits.find( ( h ) => h.at >= i + 1 );
		this.left0 = Math.max( 0, long - ( hit ? this.timeOf( hit.at ) - starts[ i + 1 ] : 0 ) );
		if ( this.time > starts[ i ] + 0.3 && ( this.left0 === 0 || gone ) ) { const by = starts[ i + 1 ] - this.time; for ( let k = i + 1; k < starts.length; k ++ ) starts[ k ] -= by; }

	}
	/** What it struck with since a moment before, and whether that was all of it. */
	private passes( before: number, now: { x: number; z: number; heading: number } ): void {

		const { move, card, starts } = this, at = this.at;
		for ( const h of move!.hits ) if ( before < h.at && at >= h.at ) this.hit = h.by;
		if ( this.time < starts[ starts.length - 1 ] ) return;
		if ( -- this.rounds > 0 ) { const { rounds, target, aim } = this; this.begins( move!, card, - this.side, target, true ); this.rounds = rounds; this.aim = aim; this.sets( now ); } else this.ends();

	}
	/** How fast he goes whom it is at, from where he has been; `most`: no faster than that ( his nearest side changes too, and that all at once ). */
	private goes( to: Vec, dt: number, most: number ): Vec {

		const { went, his } = this;
		this.went = this.target ? to : null;
		if ( ! went || ! this.target || dt <= 0 ) return his;
		const v = times( [ to[ 0 ] - went[ 0 ], 0, to[ 2 ] - went[ 2 ] ], 1 / dt ), fast = size( v );
		return this.his = blend( his, fast > most ? times( v, most / fast ) : v, 1 - Math.exp( - 5 * dt ) );

	}
	/** The phase it is in is over now: it has come down again, or whatever else that waits for. */
	next(): void { if ( this.move && this.tries < 0 ) this.nears( 0, true ); }

	/** One step of one in the air or in the water: where it goes for its move, or nothing, where there is none. `room`: how far it is from the ground, or from what else is under it, `beats`: how much more than that its wings want as they beat, which it lets them have until it is near him, and `round`: how tight a round it can go at most ( m ). */
	flies( dt: number, now: { at: Vec; way: Vec; speed: number; stands: boolean; room: number; beats?: number; round?: number } ): Asks | null {

		const { move, card, body: { high, front, runs, slow, brakes = 3, hangs, supple = 1 } } = this, heading = Math.atan2( now.way[ 0 ], now.way[ 2 ] ), flat: Vec = [ Math.sin( heading ), 0, Math.cos( heading ) ], place = { x: now.at[ 0 ], z: now.at[ 2 ], heading };
		this.dt = dt;
		this.hit = null;
		let asks: Asks | null = null;
		if ( move ) {

			const [ least, most ] = move.far ?? [ 0, 3 ], over = ( move.over ?? 0 ) * high * Math.sqrt( supple ) * ( move.spell ? ease( 3, 1, now.room / high ) : 1 ), reach = most * high * ( card.far ?? 1 ) + front;
			if ( this.tries === 0 && ! this.target ) this.aim = add( add( now.at, flat, mix( least * high, reach, 0.5 ) ), [ 0, 1, 0 ], now.stands ? 0 : - over );
			const to = this.target?.() ?? this.aim, d = sub( to, now.at ), far = Math.hypot( d[ 0 ], d[ 2 ] ), on: Vec = far > 1e-3 ? [ d[ 0 ] / far, 0, d[ 2 ] / far ] : flat, off = Math.abs( angle( Math.atan2( on[ 0 ], on[ 2 ] ) - heading ) ), low = move.spell ? over : d[ 1 ] + over, lifts = clamp( low / Math.max( 0.6 * far, 1.6 * high ), - 0.6, 0.7 ), wheels = Math.max( 1.9 / slow, now.speed / ( 1.9 * high ) ), still = move.phases[ 0 ].goes === 'holds';
			const wants = ( way: Vec, speed: number, hard = 1.3, turns = 0 ): Asks => ( { way: unit( way ), speed, look: this.target ? to : null, hard, turns, thrown: [ 0, 0, 0 ] } ), goes_ = this.goes( to, dt, 0.85 * runs ), his: Vec = move.spell ? [ 0, 0, 0 ] : goes_, fast_ = size( his ), after = ease( 0.12, 0.4, fast_ / runs ), with_ = ( v: Vec, hard: number, turns: number ): Asks => { const all = add( v, his ), speed = size( all ); return wants( all, speed, hard, turns ); };
			// (before one who hangs in the air it hangs, and with one who flies on it flies, behind him)
			const from = after > 0 ? unit( blend( on, times( his, 1 / fast_ ), after ) ) : on, holds = (): Asks => with_( times( unit( add( on, [ 0, lifts, 0 ] ) ), ( hangs ?? 0.012 ) * runs ), BRAKES, 2.4 / slow );
			if ( this.tries >= 0 ) {

				if ( ! this.tries ) this.comes = Math.max( 0, far - reach ) / ( NEARS * runs );
				this.tries += dt;
				if ( far < least * high ) this.leaves = true; else if ( far > mix( least * high, reach, 0.35 ) ) this.leaves = false;
				const waits = now.stands && ! move.stands, more = Math.min( LOOSE.faces * Math.max( 0, ( this.close = far < 1.2 * reach ? this.close + dt : 0 ) - LOOSE.from ), LOOSE.most ), near = far < ( 1 + 0.5 * more ) * reach && ! this.leaves && off < ( move.faces ?? 0.5 ) && ( now.stands || ( move.spell || ( still ? Math.abs( low ) : low ) < 0.5 * high ) && ( ! still || size( sub( times( now.way, now.speed ), his ) ) ** 2 < 1.2 * high * brakes * BRAKES ) );
				// (on its feet it turns to him where it is)
				if ( now.stands && move.stands && far < reach ) asks = wants( on, 0 );
				// (from too near it goes on over him, and comes back at him)
				else if ( this.leaves ) asks = wants( add( off < 1.5 ? flat : times( on, - 1 ), [ 0, Math.max( lifts, 0 ), 0 ] ), 0.6 * runs, 1.6 );
				// (whoever casts a spell does so from where it is, and only turns to him; it rises for that from the ground, and keeps its height else)
				else if ( move.spell && far < reach ) asks = holds();
				else if ( still ) { const there = sub( times( on, far ), times( from, ( 0.85 - more ) * reach ) ), over_ = after > 0 ? size( there ) : Math.max( 0, far - ( 0.85 - more ) * reach ), left = Math.hypot( over_, low ); asks = left < 0.4 * high ? holds() : with_( times( unit( add( after > 0 ? there : times( on, Math.max( over_, 0.15 * left ) ), [ 0, low, 0 ] ) ), clamp( Math.sqrt( brakes * left ), 0.1 * runs, off > 1 ? 0.5 * runs : runs ) ), 1.8, wheels ); if ( asks.speed > 1.15 * runs ) asks.speed = 1.15 * runs; } else asks = wants( add( on, [ 0, lifts, 0 ] ), Math.min( 1.15 * runs, ( far > 2 * reach && off < 1 ? 0.9 : 0.5 ) * runs + Math.max( 0, dot( his, on ) ) ), 1.6, wheels );
				if ( ! waits && ( this.now || near || this.tries > this.comes + 3 * TRIES ) ) this.sets( place );

			}
			if ( this.tries < 0 ) {

				const before = this.at, was = this.time;
				this.time += this.passing( dt );
				// (it goes round until it has him before it)
				if ( move.phases[ Math.floor( before ) ]?.goes === 'loops' && this.at >= Math.floor( before ) + 1 && off > 0.7 && this.extra < 3 * slow ) { this.extra += dt; this.time = was; }
				const { phase } = this, { goes, fast = 1 } = phase, long = Math.max( 0, size( d ) - this.reaches() );
				// (it goes where he will be)
				const nears = long / Math.max( mix( now.speed, ( move.phases[ this.index + 1 ]?.fast ?? 1 ) * runs, 0.45 ) - dot( his, unit( d ) ), 0.3 * runs ), ahead = add( d, his, Math.min( nears, 1.2 * slow ) );
				if ( goes === 'at' && phase.does === 'runs' ) this.nears( nears, dot( d, now.way ) < 0 && this.time > this.starts[ this.index ] + 1.1 * slow );
				if ( now.stands ) asks = wants( flat, move.stands ? 0 : runs );
				else if ( goes === 'at' ) asks = wants( phase.does === 'runs' || dot( d, now.way ) > 0 ? ahead : now.way, fast * runs, 2.6, phase.does === 'runs' || dot( d, now.way ) > 0 ? 1.9 * wheels : 0 );
				else if ( goes === 'past' ) asks = wants( add( flat, [ 0, Math.max( 0.35, lifts ), 0 ] ), fast * runs, 1.8, 1.2 * wheels );
				else if ( goes === 'rises' ) asks = wants( add( times( on, 0.7 ), [ 0, 0.7 * supple, 0 ] ), 0.45 * fast * runs, 2, 1.6 / slow );
				else if ( goes === 'round' ) { const wide = ( move.short ?? 1 ) * high, side = this.side; asks = wants( add( [ - on[ 2 ] * side, 0.6 * lifts + ( phase.climbs ?? 0 ), on[ 0 ] * side ], on, clamp( 1.6 * ( far - wide ) / wide, - 1, 1.6 ) ), fast * runs, 3, fast * runs / wide ); }
				else if ( goes === 'loops' ) asks = wants( add( [ now.way[ 2 ] * this.side, phase.climbs ?? 0, - now.way[ 0 ] * this.side ], flat, 0.35 ), fast * runs, 3, 2 * Math.PI * fast * runs / ( LOOPS * high ) );
				else if ( goes === 'aside' ) asks = wants( [ now.way[ 2 ] * this.side, 0.1, - now.way[ 0 ] * this.side ], fast * runs, 3, 2.4 * wheels );
				else if ( goes === 'stays' ) asks = wants( add( on, [ 0, lifts, 0 ] ), ( hangs ?? 0.012 ) * runs, BRAKES, 2.4 / slow );
				else asks = holds();
				const { drives } = move, a = this.atOf( was ), b = this.at, left: Vec = [ on[ 2 ], 0, - on[ 0 ] ], by = ( row: Row | undefined ) => row ? ( move.flows ? this.row( row, this.time ) - this.row( row, was ) : rowAt( row, b ) - rowAt( row, a ) ) * high : 0;
				if ( drives && ! now.stands ) asks.thrown = add( add( times( on, by( drives.ahead ) ), left, by( drives.aside ) * this.side ), [ 0, 1, 0 ], by( drives.up ) );
				if ( move.leaps && now.stands && this.at >= move.leaps.phase && ( before < move.leaps.phase || was === 0 && move.leaps.phase === 0 ) ) {

					const { aside = 0, back = false, phase: i } = move.leaps, way = high * mix( least, most, 0.6 );
					asks.hops = [ aside ? 0 : back ? - way : way, aside * way * this.side, this.starts[ i + 1 ] - this.starts[ i ] ];

				}
				this.passes( before, place );

			}
			// (one that cannot stand still in the air swims on as it casts, but as against a stream: it comes no nearer to him until it is done)
			if ( asks && this.move && move.spell && hangs && ! now.stands ) {

				const holds = far < reach && ( this.tries >= 0 || this.phase.goes !== 'loops' );
				this.stream = mix( this.stream, holds ? now.speed * ( this.tries < 0 && this.phase.does === 'recovers' ? 1 - ease( 0.35, 0.95, this.at - this.index ) : 1 ) * ease( 1.2, 0.4, off ) : 0, 1 - Math.exp( - STREAMS * dt ) );
				asks.thrown = add( asks.thrown, now.way, - this.stream * dt );

			}
			// (it does not fly into the ground)
			if ( asks && ! now.stands ) {

				// (it comes out of a dive the more slowly the nearer it is to the way it wants, so it begins to while there is room for two such rounds and for what it still sinks before it turns at all)
				const { beats = 0 } = now, turns = Math.max( asks.turns ?? 0, 2.7 / slow, now.speed / ( 1.3 * high ) ), least = - ( now.room - beats * ease( 1.5 * beats, 4 * beats + 1e-3, far ) + 0.8 * Math.min( 0, now.way[ 1 ] ) * now.speed / turns ) / Math.max( 0.3 * now.speed, 0.06 * runs, 2 * Math.max( now.speed / turns, now.round ?? 0 ) ), level = Math.hypot( asks.way[ 0 ], asks.way[ 2 ] ) || 1;
				if ( asks.way[ 1 ] < least ) { const up = clamp( least, - 0.95, 0.75 ), k = Math.sqrt( 1 - up * up ) / level; asks.way = [ asks.way[ 0 ] * k, up, asks.way[ 2 ] * k ]; asks.turns = turns; asks.thrown[ 1 ] = Math.max( asks.thrown[ 1 ], 0 ); }

			}

		}
		this.tell( dt );
		return asks;

	}
	/** What rides on it strikes with it: how far that is drawn back ( to 1 ) or thrown forward ( to - 1 ) by now. */
	get rides(): number {

		const { move } = this, hit = move?.hits[ 0 ]?.at;
		if ( hit === undefined || this.tries >= 0 ) return 0;
		// (it is told sooner than it is to be there: it comes after what it is told)
		const from = Math.ceil( hit ) - 1, n = move!.phases.length;
		return rowAt( [ [ 0, 0 ], [ 0.7 * from, 1 ], [ from - 0.12, 1 ], [ hit - 0.3, - 1, 'hits' ], [ Math.min( from + 1.9, n - 0.1 ), - 0.7 ], [ n, 0 ] ], this.at );

	}

	/** How far about it has turned as it stands upright in the air ( rad ). */
	get spin(): number { const { move } = this; return this.turned + ( move?.spins && this.tries < 0 ? 2 * Math.PI * this.row( move.spins, this.time ) * this.side : 0 ); }

	/** Every part as the move has it, and over that what is left of what went before. */
	private tell( dt: number ): void {

		const { move, told, left, leaving, out, was, going, card, body: { guards = {} } } = this, whole = GIVES / Math.sqrt( this.body.slow ), soon = this.time + 2 / whole, at = this.tries < 0 ? this.atOf( soon ) : 0, much = card.much ?? 1, w = FIRM / Math.sqrt( this.body.slow ), fades = Math.exp( - w * dt );
		this.guards += ( ( this.wary ? 1 : 0 ) - this.guards ) * ( 1 - Math.exp( - MINDS * dt ) );
		this.turned *= fades;
		// (what is done slowly is never quite still)
		const stirs = move?.flows && this.tries < 0 ? ease( 0, 0.6, this.time ) * ease( 0, 0.6, this.starts[ this.starts.length - 1 ] - this.time ) : 0;
		for ( let i = 0; i < N; i ++ ) {

			const part = PARTS[ i ], v = whole * ( TRAILS[ part ] ?? 1 ), gives = Math.exp( - v * dt ), row = move && this.tries < 0 ? move.parts[ part ] : undefined, side = SIDED.has( part ) ? this.side : 1;
			told[ i ] = row ? ( move!.flows ? this.row( row, soon ) : rowAt( row, at ) ) * side * ( part === 'jaw' || part === 'wings' ? 1 : much ) : 0;
			if ( stirs && STIRS[ part ] ) told[ i ] += stirs * STIRS[ part ][ 0 ] * wander( STIRS[ part ][ 1 ] * this.time / Math.sqrt( this.body.slow ), 7 * i + 3 * this.side );
			// (it drops its guard as it strikes, and has it up again as it comes back from that)
			told[ i ] += this.guards * ( guards[ part ] ?? 0 ) * ( move && this.tries < 0 ? 0 : 1 );
			if ( this.fresh ) left[ i ] -= told[ i ];
			// (critically damped, from where it was and as fast as it went)
			const a = left[ i ], b = leaving[ i ] + w * a;
			left[ i ] = ( a + b * dt ) * fades;
			leaving[ i ] = ( leaving[ i ] - w * b * dt ) * fades;
			was[ i ] = out[ i ];
			// (no part of a body stops dead: it follows what it is told by as little as is not seen, and is told that much sooner)
			const to = told[ i ] + left[ i ], o = out[ i ] - to, p = going[ i ] + v * o;
			out[ i ] = to + ( o + p * dt ) * gives;
			going[ i ] = ( going[ i ] - v * p * dt ) * gives;

		}
		this.fresh = false;

	}
	/** What a part does now. */
	of( part: Part ): number { return this.out[ INDEX[ part ] ]; }

	/** How a foot is carried now, or that it stands. */
	foot( limb: Limb ): Carried | null {

		const { move, time } = this;
		if ( ! this.leads ) return null;
		for ( const c of move!.feet?.[ limb ] ?? [] ) {

			const from = this.timeOf( c.off[ 0 ] ), to = this.timeOf( c.off[ 1 ] );
			if ( time < from || time >= to ) continue;
			// (nor does a foot stop dead that has struck)
			const { body: { slow }, at } = this, [ lifts, downs ] = c.quick ?? [ 0.17, 0.15 ], long = to - from, a = this.atOf( time - 0.032 * slow ), b = this.atOf( time + 0.032 * slow ), read = ( row: Row | undefined ) => row ? ( rowAt( row, a ) + 2 * rowAt( row, at ) + rowAt( row, b ) ) / 4 : 0;
			return { from: ease( 0, Math.min( lifts * slow, 0.5 * long ), time - from ), to: 1 - ease( 0, Math.min( downs * slow, 0.5 * long ), to - time ), ahead: read( c.ahead ), up: read( c.up ), aside: read( c.aside ), left: to - time, lands: c.lands ?? [ 0, 0 ], part: ( time - from ) / long, by: c };

		}
		return move!.lifts ? this.treads( limb, move!.lifts ) : null;

	}
	/** How a foot hangs under one that is borne up: it goes off the ground with the body, treads the air slowly, and is let down before the ground is there. */
	private treads( limb: Limb, lifts: Row ): Carried | null {

		const { time, body: { slow } } = this, { up, ahead, treads, late, at } = HANGING[ limb ], from = this.timeOf( lifts[ 0 ][ 0 ] ) + late * slow, to = this.timeOf( lifts[ lifts.length - 1 ][ 0 ] ) + 0.3 * late * slow;
		if ( time < from || time >= to ) return null;
		const a = 2 * Math.PI * ( TREADS * time / slow + at ), high = ease( 0.02, 0.5, this.row( lifts, time ) );
		return { from: ease( 0, 0.5 * slow, time - from ), to: 1 - ease( 0, 0.34 * slow, to - time ), ahead: ( ahead + treads[ 1 ] * Math.cos( a ) ) * high, up: 0.05 + ( up + treads[ 0 ] * Math.sin( a ) ) * high, aside: 0.02, left: to - time, lands: [ 0, 0 ], part: ( time - from ) / ( to - from ), by: HUNG };

	}

}
/** the carry of every foot that no move has told of */
const HUNG: Carry = { off: [ 0, 1 ] };
const INDEX = Object.fromEntries( PARTS.map( ( p, i ) => [ p, i ] ) ) as Record<Part, number>;
/** the parts that go to the side it strikes with */
const SIDED = new Set<Part>( [ 'aside', 'yaw', 'twist', 'roll', 'neckYaw', 'headYaw', 'headRoll', 'tailSide', 'kicks', 'coils', 'lash' ] );
/** the ways of going that last until it is there */
const OPEN = new Set<Going | undefined>( [ 'run', 'at' ] );
