// A long body, live: a dragon in the air, a fish or a whale.
//
// Its head goes a way of its own ( Flyer.ts ), in wide bends, and every part of the body comes where the head has been.
// Three things are laid over that: a wave that runs down the body faster than the body gets on, by which it swims, small
// at the head and wide at the tail; its weight, by which it is flung wide in a turn and comes back, each part drawing the
// next along; and its roll, which the head begins and the rest takes over as it comes there. Its legs are carried
// along late, its whiskers later still. One with wings beats them when it climbs or hastens, and is borne up by that.
import { bearingOf } from './Bearing.ts';
import { Bent, lifted } from './Bent.ts';
import { Bones, type BodyHead } from './Body.ts';
import { Fight } from './Fight.ts';
import { Flyer, type FlyWish } from './Flyer.ts';
import { Tail } from './Tail.ts';
import type { GroundAt } from './FourLegs.ts';
import { Beating, BORNE, Wings, type Flies, type WingBones } from './Wings.ts';
import { about, add, after, between, blend, clamp, cross, dot, ease, laid, mix, RAD, size, slerp, soft, Spring, sub, times, turned, unit, wander, type Turn, type Vec } from './turns.ts';

export interface LongHead extends BodyHead {
	plan: 'long';
	/** from behind its head to the end of its tail, straight at rest */
	spine: number[];
	/** ( m ) */
	long: number;
	head: number;
	nose: Vec;
	jaw: number;
	/** ( a snake does not: it goes on its belly, OnBelly.ts ) */
	swims: keyof typeof SWIMS | 'snake';
	/** how thick it is at each joint of its spine, half through ( m ) */
	girth?: number[];
	/** it lives in the water, where the land has any */
	wet?: boolean;
	wings: WingBones[];
	legs: { bones: number[]; side: number; tip: Vec }[];
	/** whiskers and what else hangs from it */
	hangs: { bones: number[]; kind: string }[];
}

/** How a kind of long body swims. Lengths are parts of its own. */
export interface Swims {
	/** the bends of its way: how far it turns to a side and up ( rad ), and how long each is */
	winds: { side: number; up: number; long: number };
	/** the wave in the body: how wide at the tail, to a side and up, how long, and how much of it slips back through the air */
	wave: { side: number; up: number; long: number; slip: number };
	/** how much more of that is at its tail than before it: 1 grows evenly, 2 is all behind */
	grows: number;
	/** a few strokes, then it glides for a time: none swims on evenly */
	coasts?: Pick<Flies, 'rate' | 'beats' | 'glides'>;
	/** how it beats its wings, if it has any */
	flies?: Omit<Flies, 'beat' | 'ease'>;
	/** how far its head turns to what it looks at, or out of the bends of its way: a fish has no neck */
	looks: number;
	/** waves a second when it hardly gets on */
	idle: number;
	/** how it bears its weight: swings a second at its head, behind it and at its tail, how soon it is still, and how fast one part draws the next along ( lengths a second ) */
	firm: [ number, number, number ];
	damp: number;
	draws: number;
	/** how much of a turn it leans into */
	banks: number;
	/** its tightest turn, the hardest ( in g ), and how soon it is in it ( 1/s ) */
	tight: number;
	load: number;
	nimble: number;
	/** the steepest it climbs and dives ( rad ) */
	steep: number;
	/** how far its front bends and its end is thrown when it fights: 1 as a dragon's */
	supple: [ number, number ];
}

/** Winds in every bend of its way. */
const DRAGON: Swims = { winds: { side: 0.72, up: 0.5, long: 0.52 }, wave: { side: 0.03, up: 0.027, long: 0.62, slip: 0.76 }, grows: 1.1, idle: 0.2, looks: 1, firm: [ 2.6, 1.15, 0.62 ], damp: 0.42, draws: 0.55, banks: 0.5, tight: 0.115, load: 1.7, nimble: 1.6, steep: 1, supple: [ 1, 1 ], flies: { rate: 2.45, beats: [ 3, 7 ], glides: [ 0.9, 2.2 ], bends: 0.5 } };
/** Swims with its tail from side to side, a few strokes and a glide, and turns on the spot. */
const CARP: Swims = { winds: { side: 0.2, up: 0.2, long: 1.7 }, wave: { side: 0.1, up: 0, long: 0.95, slip: 0.72 }, grows: 1.9, idle: 0.35, looks: 0.35, firm: [ 3, 1.9, 1.3 ], damp: 0.5, draws: 1.2, banks: 0.7, tight: 0.42, load: 1.6, nimble: 2.4, steep: 1.1, supple: [ 0.34, 0.8 ], coasts: { rate: 2.2, beats: [ 3, 6 ], glides: [ 0.6, 1.5 ] } };
/** Swims with its tail up and down, slowly. */
const WHALE: Swims = { winds: { side: 0.1, up: 0.14, long: 2.4 }, wave: { side: 0, up: 0.05, long: 1.25, slip: 0.8 }, grows: 2, idle: 0.1, looks: 0.12, firm: [ 1.3, 0.8, 0.55 ], damp: 0.7, draws: 1.5, banks: 0.6, tight: 0.7, load: 0.7, nimble: 0.55, steep: 0.7, supple: [ 0.2, 0.6 ], flies: { rate: 1.7, beats: [ 2, 4 ], glides: [ 0.8, 1.8 ], bends: 0.5 } };
/** A fish that has a bird's wings: it goes by both. */
const WINGED: Swims = { ...CARP, wave: { side: 0.07, up: 0.012, long: 0.95, slip: 0.72 }, flies: { rate: 2.45, beats: [ 3, 6 ], glides: [ 0.8, 2 ], bends: 0.5 } };
const SWIMS = { dragon: DRAGON, carp: CARP, winged: WINGED, whale: WHALE };

/** `bend`: how its course was bent there ( 1/m, toward the inside ) */
interface Been { s: number; at: Vec; way: Vec; up: Vec; bend: Vec }

const AHEAD: Vec = [ 0, 0, 1 ], LEFT: Vec = [ 1, 0, 0 ], UP: Vec = [ 0, 1, 0 ], G = 9.81;
/** how often its weight is worked out in a step */
const FINE = 4;
/** how high over the ground its middle and its jaw stay at least when it fights ( of how high it is to a move ), and how far its legs are laid back for want of room under it ( rad ) */
const LIES = 0.1, NOSE = 0.03, FOLDS = 1.35;
/** how high one with wings stays, of how long they are */
const UNDER = 0.55;

/** The length that the speeds of one so long are told by: a small one goes faster for its length than a large one, by the root of that, as all that swims ( m ). */
export const briskOf = ( long: number ): number => Math.max( long, Math.sqrt( 10 * long ) );

/** What of that is left to one longer than `from`: at a giant's own length in the same time its turns would throw it on its side, and it would look small. */
export const weighed = ( long: number, from: number ): number => Math.min( 1, Math.sqrt( from / long ) );

export class LongBody {

	readonly body: LongHead;
	readonly bones: Bones;
	readonly goer: Flyer;
	/** what it does when it fights, how far that has all of it, and how it bends by it */
	readonly fight: Fight;
	private readonly fights = new Spring();
	private readonly bent: Bent;
	private at0: Vec | null = null;
	time = 0;

	private readonly swims: Swims;
	private readonly brisk: number;
	private readonly ground: GroundAt;
	private readonly seed: number;
	/** where its joints are along it, from its head ( m ) */
	private readonly along: number[];
	/** where the head has been, the last of them where it is now, and how it lay there */
	private been: Been[] = [];
	private run = 0;
	private wound = 0;
	/** how far each joint is flung off its way, and how fast */
	private readonly flung: Vec[];
	private readonly flying: Vec[];
	private readonly lateLegs: Turn[];
	/** how far each leg reaches ( m ) */
	private readonly reaches: readonly number[];
	private readonly hangs: Tail[];
	private readonly tuck = new Spring( 0.6 );
	/** where its head points, in the world */
	private gaze: Vec;
	private readonly stroke = new Spring( 0.5 );
	/** its strokes, where it does not swim on evenly; its wings, and how they beat */
	private readonly strokes: Beating | null;
	private readonly beating: Beating | null = null;
	private readonly wings: Wings | null = null;
	private readonly swept = new Spring();

	constructor( body: LongHead, beat: Flies[ 'beat' ], ground: GroundAt, at: { x: number; y: number; z: number; heading: number }, seed = 1 ) {

		const its = SWIMS[ body.swims as keyof typeof SWIMS ], { winds, beats, glides } = bearingOf( body ), flies = <T extends Pick<Flies, 'rate' | 'glides'>>( f: T | undefined ): T | undefined => f && { ...f, rate: f.rate * beats, glides: [ f.glides[ 0 ] * glides, f.glides[ 1 ] * glides ] };
		const swims: Swims = { ...its, winds: { side: its.winds.side * winds, up: its.winds.up * winds, long: its.winds.long * winds }, coasts: flies( its.coasts ), flies: flies( its.flies ) };
		this.body = body;
		this.swims = swims;
		this.ground = ground;
		this.seed = seed;
		this.bones = new Bones( body );
		const L = body.long, brisk = this.brisk = briskOf( L ), way: Vec = [ Math.sin( at.heading ), 0, Math.cos( at.heading ) ], start: Vec = [ at.x, at.y, at.z ];
		this.strokes = swims.coasts ? new Beating( swims.coasts, Math.sqrt( L / 4 ), seed ) : null;
		if ( swims.flies && body.wings.length ) {

			this.beating = new Beating( swims.flies, Math.sqrt( body.wings[ 0 ].long ), seed );
			this.wings = new Wings( body, { ...swims.flies, beat, ease: 0.3 * brisk }, 0.3 * brisk, seed );

		}
		this.goer = new Flyer( { starts: 0.12 * brisk, brakes: 0.09 * brisk, tight: swims.tight * L, load: swims.load, nimble: swims.nimble, steep: swims.steep }, start, way, 0.2 * brisk );
		this.along = [ 0 ];
		for ( const [ i, b ] of body.spine.entries() ) this.along.push( i + 1 < body.spine.length ? size( sub( body.at[ body.spine[ i + 1 ] ], body.at[ body.spine[ 0 ] ] ) ) : Math.max( L, this.along[ i ] + 1e-3 * b ) );
		const high = 0.2 * L, slow = clamp( Math.sqrt( high / 1.1 ), 0.5, 3 );
		this.fight = new Fight( { high, front: size( sub( body.nose, body.at[ body.head ] ) ), slow, runs: 0.6 * brisk * weighed( L, 25 ), brakes: 0.12 * brisk, hangs: 0.14, supple: swims.supple[ 0 ], bears: bearingOf( body ) } );
		this.bent = new Bent( this.fight, this.along, 0.42, swims.supple );
		// (it comes from behind, on the level, so that its body lies on a way that it has gone)
		this.been.push( { s: 0, at: start, way, up: UP, bend: [ 0, 0, 0 ] } );
		while ( this.been[ this.been.length - 1 ].s < 1.2 * L ) this.goes( 1 / 60, { way, speed: 0.2 * L * weighed( L, 25 ) } );
		const off = sub( start, this.goer.at );
		this.goer.at = start;
		for ( const b of this.been ) b.at = add( b.at, off );
		this.gaze = this.goer.course;
		this.flung = this.along.map( () => [ 0, 0, 0 ] );
		this.flying = this.along.map( () => [ 0, 0, 0 ] );
		this.lateLegs = body.legs.map( () => laid( AHEAD, LEFT, way, cross( UP, way ) ) );
		this.reaches = body.legs.map( ( { bones: ids, tip } ) => size( sub( tip, body.at[ ids[ 0 ] ] ) ) );
		this.hangs = body.hangs.map( ( h ) => new Tail( h.bones, body.at, { root: 1.5, tip: 0.5, damp: 0.6, air: 0.03 }, Math.max( 1, L / 25 ) ) );
		this.lay( 1 / 60 );
		this.hangs.forEach( ( h ) => h.put( this.bones.at[ h.bones[ 0 ] ], ( i ) => this.hung( h, i ) ) );
		this.lay( 1 / 60 );

	}

	get at(): Vec { return this.goer.at; }

	/** Its head's way, and what is kept of it. */
	private goes( dt: number, wish: FlyWish, thrown = 0 ): void {

		const { goer, been, swims: { winds, banks }, body: { long: L } } = this;
		// (the faster, the straighter it stretches out)
		const fast = goer.speed / L, wide = clamp( 1.12 - 0.6 * fast, 0.6, 1.05 ) * ( 1 - 0.8 * this.fights.value );
		this.wound += goer.speed * dt / ( winds.long * L * ( 0.72 + fast ) ) * 2 * Math.PI;
		const swing = wide * winds.side * ( Math.sin( this.wound ) + 0.3 * Math.sin( 0.43 * this.wound + this.seed ) ), lift = wide * winds.up * ( Math.sin( 0.87 * this.wound + 1.4 ) + 0.25 * Math.sin( 0.37 * this.wound ) );
		// (it gets on a little faster with every stroke)
		goer.step( dt, { ...wish, speed: wish.speed * ( 1 + ( this.strokes ? 0.3 * ( this.strokes.strength.value - 0.6 ) : 0.08 * Math.sin( 2 * this.run ) ) ) }, swing, lift );
		// (what it throws itself ahead by is a part of its way: the rest of it comes along there)
		if ( thrown ) goer.at = add( goer.at, goer.way, thrown );

		const last = been[ been.length - 1 ], moved = goer.speed * dt + thrown, s = last.s + moved, across = times( cross( goer.turning, goer.way ), goer.speed );
		let up = turned( between( last.way, goer.way ), last.up );
		const lean = add( [ 0, G, 0 ], across, banks ), to = add( lean, goer.way, - dot( lean, goer.way ) ), level = size( to ) / size( lean );
		if ( level > 0.05 ) {

			// (its roll goes with how far it has come, so that it does not lie twisted; where its way stands on end it keeps it)
			const off = Math.atan2( dot( cross( up, to ), goer.way ), dot( up, to ) );
			up = turned( about( goer.way, clamp( off * ( 1 - Math.exp( - ( moved + 0.02 * L * dt ) / ( 0.1 * L ) ) ) * ease( 0.05, 0.5, level ), - 2 * dt, 2 * dt ) ), up );

		}
		up = unit( add( up, goer.way, - dot( up, goer.way ) ) );
		const now = { s, at: goer.at, way: goer.way, up, bend: times( cross( goer.bending, goer.course ), 1 / Math.max( goer.speed, 0.05 * L ) ) };
		// (the last one goes along with the head until it is far enough from the one before)
		if ( been.length > 1 && s - been[ been.length - 2 ].s < L / 300 ) been[ been.length - 1 ] = now; else been.push( now );
		while ( been[ 1 ].s < s - 1.1 * L ) been.shift();

	}

	step( dt: number, wish: FlyWish ): void {

		const { goer, swims: { wave, idle }, body: { long: L }, brisk, strokes, beating } = this;
		this.time += dt;
		// (it comes round no closer than its body bends)
		const { fight } = this, round = ( 1.7 - 1.05 * this.swims.supple[ 0 ] ) * this.swims.tight * L, asks = fight.flies( dt, { at: goer.at, way: goer.course, speed: goer.speed, stands: false, room: goer.at[ 1 ] - this.ground( goer.at[ 0 ], goer.at[ 2 ] ) - Math.max( 0.35 * fight.body.high, UNDER * ( this.body.wings[ 0 ]?.long ?? 0 ) ), beats: 0.4 * ( this.body.wings[ 0 ]?.long ?? 0 ), round } );
		if ( asks ) { asks.turns = Math.min( asks.turns ?? 0, goer.speed / round ); wish = asks; }
		this.fights.step( fight.does ? 1 : 0, 1.2 / fight.body.slow, dt );
		// (its eyes leave him as slowly as they came to him)
		if ( asks?.look ) this.at0 = asks.look; else if ( this.fights.value < 0.01 ) this.at0 = null;
		this.goes( dt, wish, asks ? Math.max( 0, dot( asks.thrown, goer.course ) ) : 0 );
		this.bent.step( dt, goer.at, goer.way, asks?.look ?? null );
		// ---- how hard it swims, and beats its wings: to climb and to hasten
		const hastens = goer.gain / ( 0.1 * brisk ), fast = goer.speed / brisk, climb = goer.course[ 1 ];
		strokes?.step( dt, 0.5 + fight.of( 'beats' ) + 0.9 * hastens + 0.6 * climb + 0.25 * size( goer.bending ), climb );
		if ( fight.of( 'beats' ) < - 0.4 ) beating?.raises( dt, 1 ); else beating?.step( dt, 0.5 + 1.5 * fight.of( 'beats' ) + 1.6 * climb + 0.7 * hastens, climb );
		this.swept.step( ease( 0.34, 0.6, fast ) + ease( - 0.35, - 0.8, climb ), 0.4 / Math.sqrt( L / 10 ), dt );
		// ---- the wave
		const pulls = strokes ? 0.3 + 0.8 * strokes.strength.value : 1;
		this.stroke.step( pulls *  clamp( 0.45 + 0.5 * hastens + 0.9 * fast, 0.35, 1.25 ), strokes ? 1 : 0.4, dt );
		this.run += ( strokes ? 0.4 + 0.6 * pulls : 1 ) * 2 * Math.PI * Math.max( goer.speed / L / wave.slip / wave.long, idle ) * dt;
		this.tuck.step( ease( 0.08, 0.3, fast ), 0.5, dt );
		this.look( dt, wish );
		this.lay( dt );

	}

	/** Its head keeps to its course while its neck winds, or turns to what it looks at; and it looks about. */
	private look( dt: number, wish: FlyWish ): void {

		const { goer, time, seed, swims: { looks } } = this, left = unit( cross( UP, goer.course ) ), to = wish.look ? unit( sub( wish.look, goer.at ) ) : add( add( goer.course, left, 0.16 * wander( time * 0.35, seed ) ), UP, 0.1 * wander( time * 0.42, seed + 3 ) );
		// (no further round than its neck lets it)
		const far = dot( unit( to ), goer.way ), way = unit( blend( goer.way, to, wish.look ? ease( - 0.6, 0.6, far ) * 0.85 * looks : 0.65 * looks ) );
		this.gaze = unit( blend( this.gaze, this.at0 ? unit( blend( way, unit( sub( this.at0, this.bones.at[ this.body.head ] ) ), 0.9 * this.fights.value * Math.sqrt( looks ) * ease( - 0.5, 0.3, dot( unit( sub( this.at0, this.bones.at[ this.body.head ] ) ), goer.way ) ) ) ) : way, 1 - Math.exp( - 7 * dt ) ) );

	}

	/** The turn of what lies along a way with its back up. */
	private lying( way: Vec, up: Vec ): Turn { return laid( AHEAD, LEFT, way, cross( up, way ) ); }

	/** Where its way was so far behind the head, and how it lay there. */
	private behind( far: number, from: number ): Been & { from: number } {

		const { been } = this, s = been[ been.length - 1 ].s - far;
		let i = from;
		while ( i > 0 && been[ i ].s > s ) i --;
		const a = been[ i ], b = been[ i + 1 ], h = b.s - a.s || 1e-9, t = clamp( ( s - a.s ) / h, 0, 1 ), t2 = t * t, t3 = t2 * t;
		const at = add( add( add( times( a.at, 2 * t3 - 3 * t2 + 1 ), b.at, 3 * t2 - 2 * t3 ), a.way, h * ( t3 - 2 * t2 + t ) ), b.way, h * ( t3 - t2 ) );
		return { s, at, way: unit( blend( a.way, b.way, t ) ), up: unit( blend( a.up, b.up, t ) ), bend: blend( a.bend, b.bend, t ), from: i };

	}

	private lay( dt: number ): void {

		const { bones, body, swims: { wave, grows, firm, damp, draws, looks }, along, goer, flung, flying, time, seed, wings, beating } = this, L = body.long, n = along.length;
		// ---- the way, and the wave on it
		const line: Vec[] = [], ups: Vec[] = [], push: Vec[] = [];
		// (every beat bears it up where the wings are, and it sinks between)
		const wingsAt = wings ? - body.at[ body.wings[ 0 ].bones[ 0 ] ][ 2 ] / L : 0, bears = beating ? 0.8 * G * beating.strength.value * Math.cos( 2 * Math.PI * ( beating.phase - BORNE ) ) : 0;
		let from = this.been.length - 2;
		for ( const far of along ) {

			const z = far / L, b = this.behind( far, from ), side = cross( b.up, b.way ), phase = this.run - 2 * Math.PI * z / wave.long, wide = this.stroke.value * L * ( 0.1 + 0.9 * z ** grows );
			from = b.from;
			line.push( add( add( b.at, side, wide * wave.side * Math.sin( phase + 1.2 ) ), b.up, wide * wave.up * Math.sin( phase ) ) );
			ups.push( b.up );
			push.push( add( times( b.bend, - goer.speed * goer.speed ), b.up, bears * Math.exp( - ( ( ( z - wingsAt ) / 0.14 ) ** 2 ) ) ) );

		}
		// ---- its weight ( what it swims in bends by, it does itself: only the turns of its course fling it )
		const h = dt / FINE, c = ( draws * ( n - 1 ) ) ** 2;
		for ( let k = 0; k < FINE; k ++ ) {

			const was = [ ...flung ];
			for ( let i = 1; i < n; i ++ ) {

				const z = along[ i ] / L, w = 2 * Math.PI * ( z < 0.15 ? mix( firm[ 0 ], firm[ 1 ], z / 0.15 ) : mix( firm[ 1 ], firm[ 2 ], ( z - 0.15 ) / 0.85 ) ), e = was[ i ], v = flying[ i ], a = was[ i - 1 ], b = was[ i + 1 ] ?? e, f = 1 / ( 1 + 2 * damp * w * h );
				const next = ( q: 0 | 1 | 2 ) => ( v[ q ] + h * ( - w * w * e[ q ] + c * ( a[ q ] + b[ q ] - 2 * e[ q ] ) + push[ i ][ q ] ) ) * f;
				flying[ i ] = [ next( 0 ), next( 1 ), next( 2 ) ];
				flung[ i ] = add( e, flying[ i ], h );

			}

		}
		const { fight, bent } = this, { joints, ups: over } = bent.lay( line.map( ( p, i ) => add( p, flung[ i ] ) ), ups );
		// (whatever way it winds, it lies on the ground at most and not in it, nor does its nose go into it)
		const fights = this.fights.value, { high, front } = fight.body, over_ = ( [ x, y, z ]: Vec ): number => y - this.ground( x, z );
		let { gaze } = this;
		if ( fights > 1e-3 ) {

			for ( const p of joints ) p[ 1 ] += fights * soft( LIES * high - over_( p ), 0.3 * LIES * high );
			const down = - ( over_( joints[ 0 ] ) - NOSE * high ) / front;
			if ( gaze[ 1 ] < down ) gaze = unit( [ gaze[ 0 ], mix( gaze[ 1 ], Math.min( down, 0.3 ), fights ), gaze[ 2 ] ] );

		}

		// ---- the bones along it
		bones.clear();
		body.spine.forEach( ( b, i ) => bones.point( b, this.lying( unit( sub( joints[ i ], joints[ i + 1 ] ) ), over[ i ] ) ) );
		const head = after( after( this.lying( gaze, this.at0 ? lifted( over[ 0 ], unit( sub( joints[ 0 ], joints[ 1 ] ) ), gaze ) : over[ 0 ] ), bent.head ), about( LEFT, 0.05 * looks * Math.sin( this.run + 0.6 ) ) );
		bones.point( body.head, head );
		if ( body.jaw >= 0 ) bones.point( body.jaw, after( head, about( LEFT, ( 5 + 4 * Math.sin( time * 1.3 + seed ) ) * RAD + Math.max( 0, fight.of( 'jaw' ) ) ) ) );
		// ---- its legs: laid back as it speeds along, let down as it slows, and left behind when the body turns
		const slow = 0.9 / Math.sqrt( L / 6 ), { value: tuck } = this.tuck, k = 1 - Math.exp( - dt * ( 5 + 3 * Math.abs( this.bent.rolls ) ) );
		body.legs.forEach( ( { bones: ids, side }, l ) => {

			const carried = bones.pointed( body.up[ ids[ 0 ] ] )!, lies = fights > 1e-3 ? fights * ease( 1.15, 0.35, over_( bones.at[ ids[ 0 ] ] ) / this.reaches[ l ] ) : 0, claws = l < 2 ? fight.of( 'legs' ) + ( side === fight.side ? Math.abs( fight.of( 'kicks' ) ) : 0 ) : 0.4 * fight.of( 'legs' );
			this.lateLegs[ l ] = slerp( this.lateLegs[ l ], carried, k );
			ids.forEach( ( b, j ) => {

				const beat = ( 9 + 4 * j ) * ( 0.45 + 0.55 * tuck ) * RAD * Math.sin( 2 * Math.PI * ( slow * time - 0.1 * j ) + ( side > 0 ? Math.PI : 0 ) + 1.7 * ( l >> 1 ) ), down = ( 1 - tuck ) * ( [ - 34, - 6, 22 ][ j ] ?? 0 ) * RAD - claws * ( [ 1.35, 0.35, - 0.7 ][ j ] ?? 0 );
				bones.point( b, after( slerp( carried, this.lateLegs[ l ], Math.min( 1, 0.45 + 0.3 * j ) ), about( LEFT, beat * ( 1 - lies ) + mix( down, j ? 0 : FOLDS, lies ) ) ) );

			} );

		} );
		if ( beating ) wings?.spread( bones, bones.pointed( body.up[ body.wings[ 0 ].bones[ 0 ] ] )!, beating, this.swept.value, time, dt, clamp( - fight.of( 'wings' ), 0, 0.9 ), fights > 1e-3 ? over_( bones.at[ body.wings[ 0 ].bones[ 0 ] ] ) / fights : Infinity );
		this.hangs.forEach( ( h ) => h.turns( head ).forEach( ( q, i ) => bones.point( h.bones[ i ], q ) ) );
		bones.lay( joints[ 0 ] );
		wings?.came( bones, this.time ? null : times( goer.way, goer.speed * dt ) );
		this.hangs.forEach( ( h ) => h.step( dt, bones.at[ h.bones[ 0 ] ], ( i ) => this.hung( h, i ), this.ground ) );

	}

	/** The way a link of a whisker is held: as it grows, and more and more as the air takes it. */
	private hung( h: Tail, i: number ): Vec {

		const { goer, body, bones, time, seed } = this, f = i / Math.max( h.bones.length - 1, 1 ), head = bones.turn[ body.head ], air = ease( 0.02, 0.3, goer.speed / body.long ), grows = turned( head, h.resting( i ) );
		const blown = add( add( times( goer.way, - 1 ), UP, 0.25 * wander( time * 0.8 - 1.3 * f, seed + 11 ) ), turned( head, LEFT ), 0.35 * Math.sin( 2 * Math.PI * ( 0.55 * time - 0.9 * f ) + h.bones[ 0 ] ) );
		return unit( blend( grows, blown, air * ( 0.1 + 0.75 * f ) ) );

	}

}
