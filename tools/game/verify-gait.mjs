// Checks that an islander's figure moves and changes its clips smoothly, with no browser.
//
// The simulation moves a body in straight pieces at one speed; the figure follows it through
// packages/game/view/Gait.ts, its clips share its pose as packages/game/view/Pose.ts says, and
// packages/game/view/Drawn.ts joins the two with how the body rests (a seat walked to, a bed's deck
// stepped onto, a posture held where it was taken, a catch-up after it). This plays a game in
// which one islander walks to a chest's site, eats a coconut and builds the chest, walks to a pine
// and fells it, walks to a lit campfire and waits by it (sitting), walks off, sleeps on the ground,
// is sent off as it wakes, and walks to a bed and sleeps on it; it steps the simulation as the page
// does at 60 frames a second, and reads every frame what the page would draw: the figure's place,
// its heading, its gait and its clips' shares and times. It holds that
// - no frame's step is out of proportion to the last (HITCH, HITCH_SLACK), so the figure never
//   leaves at full speed, stops dead or jumps, the catch-up after a posture or a movement too;
// - the heading's rate never changes by more than TURN in a frame, so a turn starts and ends at
//   rest: the limit is about one and a half times an about-face through the spring, and a
//   first-order ease fails it at a right angle; and the heading turns no quicker than people turn
//   (Gait.ts TURN_RATE), on the spot or walking;
// - it faces the way it walks, within SIDEWAYS, while it walks quicker than MOVING, so it never
//   goes sideways or backwards to a seat or to its body;
// - the figure stays within TRAIL times the ground it covers in the spring's lag of its body while
//   it walks (after a posture or a movement, once it has caught up: it does so at no more than
//   CATCH_UP times its body's speed), and comes to rest on it, without passing it, within SETTLE
//   seconds of its stop;
// - its feet hold: where it moves, the ground its stride covers (the walk's and the jog's, by
//   their shares) and the ground the figure covers differ by at most SLIP of its walk's speed,
//   weighted by the moving share of the pose;
// - the clips' shares are each within 0 and 1 and sum to 1, and none changes by more than SHARE
//   in a frame, so no clip is cut to; a clip's time runs on while it shows (it starts over only
//   below SEEN of the pose), and a posture (or a movement with its ways) passes from one of its
//   clips to the next only by a blend into the next one's first frame;
// - no change of clip turns a bone faster than its group's ordinary rate, nor moves the body
//   faster than its drift (packages/game/view/Blend.ts TURNING, DRIFT, within TURN_SLACK): the
//   turn the change of shares makes in a frame, with each clip's pose where it is, read from
//   stand-in clips (SHAPES) whose joins are as far apart as the shipped clips' are, or as joins
//   with no blend baked into the clips would be (the clips' own data is the business of
//   tools/island/verify-motions.mjs, which judges their joins at the lengths the pose gives them);
// - every start, from a stand or out of a posture or a movement, and every stop is a person's:
//   the ground the figure covers on planted feet (its speed times the share of its pose that is
//   not its stride) between standing and its stride carrying the whole of its pose, either way,
//   is at most SLID; the seconds it takes to reach nine tenths of its body's speed and to stop are
//   reported;
// - a posture, or the low work with its way down and up, holds the figure where it took it,
//   within HELD, until its way up has played, on the ground and on a bed's deck alike, so the
//   figure never slides in a sitting, lying or kneeling clip (a sleeper steps up onto the deck
//   first and lies down there);
// - each action shows its movement: a reach for the coconut eaten, kneeling down, kneeling and
//   getting up while building, the kneeling while felling (a way of taking's own), sitting by the
//   fire, lying on the ground and on the bed; a figure whose clips lack the low work's way down and
//   up (WITHOUT_WAYS: a movement's ways are its own to have) plays its kneeling as a loop through
//   the spring;
// - the jog takes a share of the stride only above a fast walk (Pose.ts FAST_WALK times the walk's
//   speed), and a figure catching up walks, with no jog;
// - a lasting work that began and ended between two frames shows nothing.
// The same meter then reads ten planted faults, each with the rest as it is: the body drawn as it
// is (its place between two ticks, its facing eased by a first-order approach), which must fail the
// first two rules and turn quicker than people; a pose that gives the whole of itself to one clip
// at a time, its walk at the clip's own rate and its postures taken and left at once, which must
// fail the feet's rule and the shares'; a pose that lets the figure follow its body while it sits
// or lies, which must fail the holding rule; a figure that faces as its body does, not the way it
// goes, which must fail the facing rule as it catches up after getting up; a pose that blends every
// change of clip in the shortest blend, whatever the poses, which must fail the turning rule; a
// figure that sets off at the spring's pace with its stride's share by its speed alone, which must
// fail the start's rule (and the stop's, where it walks at a quarter of its stride's speed); a
// figure whose clips lack the low work's ways, whose kneeling goes out to the stand from any frame
// in one blend, too far for it, which must fail the turning rule; a figure that follows its body
// by a first-order approach, which must fail the trail; and a pose that jogs as soon as the walk's
// own speed is passed, which must jog as it catches up (where its catch-up is quicker than the
// walk's speed). A meter that cannot see those faults proves nothing. All are read at the game's
// day (a walk of 1.3 m a second) and at the art-review scene's (0.65 m a second). Run it after a
// change to Gait.ts, Pose.ts, Blend.ts or Drawn.ts, to how VillagerView.ts draws an islander or to
// how the simulation walks; it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-gait.mjs [--trace]
//
// Options:
//   --trace   print every frame of the walks (time, the body's place, the figure's place, its
//             heading and speed, the pose's shares, its stride's phase, its movement's clip and
//             time, and its posture's clip and time and the clip it passes from and its time) on
//             stdout, for reading a fault
//
// Output: one line on stdout with the frames read, the measures' worst values and the count of
// assertions made; a failed assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: a few seconds, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { newGame } from '../../packages/game/sim/Sim.ts';
import { act } from '../../packages/game/sim/agent.ts';
import { WALK_SPEED, SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { bagOf } from '../../packages/game/sim/items.ts';
import { mark } from '../../packages/game/sim/marks.ts';
import { buildingKind } from '../../packages/game/sim/registry.ts';
import { Gait, LAG, TURN_RATE } from '../../packages/game/view/Gait.ts';
import { Quaternion, Vector3 } from 'three';
import { BLEND_MIN, DRIFT, TURNING, blendTime, groupOf } from '../../packages/game/view/Blend.ts';
import { FAST_WALK, MOVEMENT_WAYS, MOVEMENTS, POSTURES, Pose, STAND, UNSEEN } from '../../packages/game/view/Pose.ts';
import { CATCH_UP, Drawn, SEATED } from '../../packages/game/view/Drawn.ts';
import { input, placeFirst, supply } from './game-fixture.mjs';

const TRACE = process.argv.includes( '--trace' );
// the page's frame, and a day's real seconds in the game and in the art-review scene (app/Frame.ts
// `sceneDefaults`): the day's length sets how far a body walks in a real second
const FRAME = 1 / 60, DAYS = [ 1440, 2880 ];
// a frame's step may be HITCH times the last one's and HITCH_SLACK metres more, and the other way round
const HITCH = 4, HITCH_SLACK = 0.004;
// rad a frame per frame
const TURN = 0.12;
// times LAG seconds of walking behind the body at most: a figure that sets off from a stand as a
// person does, turning about at a person's rate first (Gait.ts TURN_RATE) while its body leaves at
// once, falls about 3.5 times that behind (3.46 at the game's day, 3.27 at the art-review scene's,
// read here), and catches up as it walks; seconds to come to rest on its body, and how near (m, m
// per second)
const TRAIL = 3.75, SETTLE = 1.5, REST = 0.005;
// of the walk's speed
const SLIP = 0.01;
// a share's change in a frame at most (a spring of the pose's lag moves its share by about a
// tenth in its quickest frame), and the share under which a clip may start over
const SHARE = 0.13, SEEN = 0.01;
// metres a figure may drift from where it took a posture (on the ground or a bed) while it shows
const HELD = 0.02;
// rad the way a figure faces may be off the way it walks, while it walks quicker than MOVING m a
// second: a figure setting off as it turns faces about 0.8 rad off its way at that speed and less
// as it gathers pace; one going sideways or backwards, 1.5 rad and more
const SIDEWAYS = 0.9, MOVING = 0.5;
// the bed's deck above the ground (m), as BedView.ts's is, about
const DECK_TOP = 0.3;
// a figure's strides (m a second, and the cycles' lengths, s) and its clips' lengths (s), as
// tools/island/verify-motions.mjs reads them from public/characters/motions/Motions.gltf: the
// walk a usual pace, the jog a slow one
const STRIDES = { walk: 1.31, jog: 2.78, walkCycle: 36 / 30, jogCycle: 24 / 30 };
const LENGTHS = { Idle: 7.1667, KneelDown: 1, Kneel: 0.8333, KneelUp: 1, Reach: 5, SitDown: 2.3667, Sit: 1.8, StandUp: 2.2333, LieDown: 3.8, GetUp: 4.1 };
// the clips' lengths of a figure whose clips lack the low work's ways: it plays the low work
// through the pose's spring, as it plays a movement that has none
const WITHOUT_WAYS = Object.fromEntries( Object.entries( LENGTHS ).filter( ( [ clip ] ) => ! Object.values( MOVEMENT_WAYS ).some( ( w ) => w.down === clip || w.up === clip ) ) );
// the ways the posture and the movements with ways are played with
const WAYS = [ ...Object.values( POSTURES ), ...Object.entries( MOVEMENT_WAYS ).map( ( [ m, w ] ) => ( { ...w, there: MOVEMENTS[ m ] } ) ) ];
// a posture's clips (or a movement's with its ways) that may follow each other: the way down's
// end, the way of being there, the way up's start
const NEXT = new Set( WAYS.flatMap( ( p ) => p.there ? [ `${ p.down } ${ p.there }`, `${ p.there } ${ p.up }` ] : [ `${ p.down } ${ p.up }` ] ) );
// the ways down, which play back the way they came when cut short (Pose.ts)
const DOWNS = new Set( WAYS.map( ( p ) => p.down ) );
// Stand-in clips for the turning rule: a few bones, each of a group the clips' joins differ most
// in, turned (a rotation vector, degrees; a bone not named, not turned) at a clip's first and
// last frame and passed from one to the other as a body moves, from rest to rest (a loop swings
// about its first instead, by `swing`), and the body's place (m).
// Their joins are as far apart as clips cut from separate takes come (the stand to SitDown 67 deg
// in a thigh, Sit to StandUp 49 deg in the head, GetUp to the stand 70 deg in the head, the stand
// to Reach 72 deg in a forearm, SitDown to Sit 75 deg in the head and 79 in an arm, LieDown to
// GetUp 30 deg in the chest and 60 in an arm, Kneel to the stand the body 0.53 m apart, too far
// for a blend): further than the shipped clips', whose joins tools/island/verify-motions.mjs
// reads. The low work's way down and up run from the stand to Kneel's first frame and back. The
// walk and the jog are the stand's pose: the stride's share is the gait's, not a join of clips.
const SHAPES = {
	Idle: { first: {}, swing: { Head: [ 0, 4, 0 ] } },
	Walk: { first: {} },
	Jog: { first: {} },
	Reach: { first: { 'LowerArm.R': [ 72, 0, 0 ], Chest: [ 15, 0, 0 ] }, swing: { 'LowerArm.R': [ 30, 0, 0 ] } },
	KneelDown: { first: {}, last: { 'UpperLeg.R': [ 90, 0, 0 ], Chest: [ 30, 0, 0 ] }, place: [ 0, 0, 0 ], placeLast: [ 0, - 0.5, 0.18 ] },
	Kneel: { first: { 'UpperLeg.R': [ 90, 0, 0 ], Chest: [ 30, 0, 0 ] }, swing: { Chest: [ 4, 0, 0 ] }, place: [ 0, - 0.5, 0.18 ] },
	KneelUp: { first: { 'UpperLeg.R': [ 90, 0, 0 ], Chest: [ 30, 0, 0 ] }, last: {}, place: [ 0, - 0.5, 0.18 ], placeLast: [ 0, 0, 0 ] },
	SitDown: { first: { 'UpperLeg.R': [ 67, 0, 0 ] }, last: { 'UpperLeg.R': [ 95, 0, 0 ], Head: [ 0, 75, 0 ], 'UpperArm.L': [ 0, 0, 79 ], Chest: [ 10, 0, 0 ] }, place: [ 0, 0, 0 ], placeLast: [ 0, - 0.45, 0.1 ] },
	Sit: { first: { 'UpperLeg.R': [ 95, 0, 0 ], Chest: [ 10, 0, 0 ] }, swing: { Head: [ 0, 4, 0 ] }, place: [ 0, - 0.45, 0.1 ] },
	StandUp: { first: { 'UpperLeg.R': [ 95, 0, 0 ], Head: [ 0, - 24, 0 ], Chest: [ 10, 0, 0 ] }, last: { 'UpperLeg.R': [ 67, 0, 0 ] }, place: [ 0, - 0.45, 0.1 ], placeLast: [ 0, 0, 0 ] },
	LieDown: { first: { Head: [ 49, 0, 0 ], Neck: [ 39, 0, 0 ] }, last: { Body: [ 90, 0, 0 ], Chest: [ - 10, 0, 0 ] }, place: [ 0, 0, 0 ], placeLast: [ 0, - 0.7, - 0.3 ] },
	GetUp: { first: { Body: [ 90, 0, 0 ], Chest: [ 20, 0, 0 ], 'UpperArm.L': [ 0, 0, 60 ] }, last: { Head: [ 0, 70, 0 ], Neck: [ 0, 36, 0 ], Chest: [ 16, 0, 0 ] }, place: [ 0, - 0.7, - 0.3 ], placeLast: [ 0.15, 0, 0 ] },
};
const BONES = [ ...new Set( Object.values( SHAPES ).flatMap( ( c ) => [ c.first, c.last ?? {}, c.swing ?? {} ].flatMap( Object.keys ) ) ) ];
// the order the mixer mixes the clips in (packages/island/characters/Villagers.ts `CLIPS`): each
// slerped into the mix of those before it by its share of their sum
const ORDER = [ 'Idle', 'Walk', 'Jog', 'Reach', 'KneelDown', 'Kneel', 'KneelUp', 'SitDown', 'Sit', 'StandUp', 'LieDown', 'GetUp' ];
// how far over its limit a turn or the body's move may be read: a blend's length is read from its
// poses where it begins, and a clip that plays on through it may draw them a little further apart
// (the stand-in clips reach 4 %, a working forearm swinging on as the next clip comes in; blends of
// the shortest length whatever the poses, over twice)
const TURN_SLACK = 0.15;
// metres a figure starting from rest or coming to a stop may cover on its planted feet: about what
// a planted foot of the captures the clips come from slides over its run (verify-motions' `slide`)
const SLID = 0.1;

const _v = new Vector3();
/** A stand-in clip's pose at a time: each bone's turn and the body's place. */
function shapeAt( clip, time ) {

	const c = SHAPES[ clip ], length = LENGTHS[ clip ] ?? 1, x = Math.min( Math.max( time / length, 0 ), 1 ), u = x * x * ( 3 - 2 * x );
	const turns = new Map();
	for ( const bone of BONES ) {

		const a = c.first[ bone ] ?? [ 0, 0, 0 ], b = c.last ? c.last[ bone ] ?? [ 0, 0, 0 ] : a, s = c.swing?.[ bone ] ?? [ 0, 0, 0 ];
		const k = Math.sin( 2 * Math.PI * time / length );
		_v.set( ...[ 0, 1, 2 ].map( ( i ) => a[ i ] + ( b[ i ] - a[ i ] ) * u + s[ i ] * k ) ).multiplyScalar( Math.PI / 180 );
		const angle = _v.length();
		turns.set( bone, new Quaternion().setFromAxisAngle( angle > 0 ? _v.normalize() : _v.set( 1, 0, 0 ), angle ) );

	}
	const p = c.place ?? [ 0, 0, 0 ], q = c.placeLast ?? p;
	return { turns, place: new Vector3( ...[ 0, 1, 2 ].map( ( i ) => p[ i ] + ( q[ i ] - p[ i ] ) * u ) ) };

}

/** The blends between the stand-in clips, as a figure reads them from its own (VillagerView.ts
 * `clipBlends`); the stand is read at `stand()`'s time. */
const shapeBlends = ( stand ) => ( from, at, to, at2 ) => {

	const a = shapeAt( from, from === STAND ? stand() : at ), b = shapeAt( to, to === STAND ? stand() : at2 );
	return blendTime( { turns: BONES.map( ( bone ) => [ bone, a.turns.get( bone ).angleTo( b.turns.get( bone ) ) ] ), place: a.place.distanceTo( b.place ) } );

};

/** The mix of the stand-in clips at their shares, as the mixer makes it: each bone's turn and the
 * body's place. */
function mix( showing ) {

	const turns = new Map(), place = new Vector3();
	let sum = 0;
	for ( const clip of ORDER ) {

		const s = showing[ clip ];
		if ( ! s || ! ( s.share > 0 ) ) continue;
		const pose = shapeAt( clip, s.time );
		sum += s.share;
		for ( const bone of BONES ) {

			const q = pose.turns.get( bone );
			if ( ! turns.has( bone ) ) turns.set( bone, q.clone() );
			else turns.get( bone ).slerp( q, s.share / sum );

		}
		place.addScaledVector( pose.place, s.share );

	}
	return { turns, place };

}

const wrap = ( a ) => a - 2 * Math.PI * Math.round( a / ( 2 * Math.PI ) );

/** The body drawn as it is: its place between the ticks, its facing by a first-order approach. */
class Plain {

	placed = false;
	place( x, z, heading ) {

		Object.assign( this, { x, z, heading, speed: 0, walk: 0, placed: true } );

	}
	follow( x, z, heading, dt, stride ) {

		this.speed = Math.hypot( x - this.x, z - this.z ) / dt;
		this.x = x;
		this.z = z;
		this.heading += wrap( heading - this.heading ) * Math.min( 1, dt * 6 );
		this.walk = this.speed > 0 ? 1 : 0;

	}

}

/** A figure that follows its body by a first-order approach, about twice as far behind as the
 * trail allows. */
class Sluggish extends Plain {

	follow( x, z, heading, dt ) {

		const k = 1 - Math.exp( - dt / ( 2 * TRAIL * LAG ) ), nx = this.x + ( x - this.x ) * k, nz = this.z + ( z - this.z ) * k;
		this.speed = Math.hypot( nx - this.x, nz - this.z ) / dt;
		this.x = nx;
		this.z = nz;
		this.heading += wrap( heading - this.heading ) * Math.min( 1, dt * 6 );
		this.walk = this.speed > 0.05 ? 1 : 0;

	}

}

/** A pose that gives the whole of itself to one clip at a time, the walk at the clip's own rate,
 * a posture taken and left at once. */
class Cut extends Pose {

	follow( moving, speed, strides, work, posture, lengths, blends, dt ) {

		this.posture = posture;
		this.still = posture ? 1 : 0;
		this.stillClip = posture ? POSTURES[ posture ].there ?? POSTURES[ posture ].down : null;
		this.stillTime = posture && POSTURES[ posture ].there ? ( this.stillTime + dt ) % lengths[ this.stillClip ] : lengths[ this.stillClip ] ?? 0;
		this.walk = ! posture && moving > 0.5 ? 1 : 0;
		this.act = ! posture && ! this.walk && work ? 1 : 0;
		this.idle = 1 - this.walk - this.act - this.still;
		this.phase = ( this.phase + dt / strides.walkCycle ) % 1;
		if ( ! work ) return;
		const clip = MOVEMENTS[ work ];
		this.played = clip === this.clip ? this.played + dt : 0;
		this.clip = clip;
		this.time = this.played % lengths[ clip ];

	}

}

/** A pose whose postures never hold the figure: it follows its body while it sits or lies. */
class Slide extends Pose {

	get holds() {

		return false;

	}

}

/** Play the game with a way of drawing the islander and of posing it; returns what the meter read. */
function play( gait, pose, DAY, { facesWay = true, startsFromRest = true, blends = null, lengths = LENGTHS } = {} ) {

	const sim = newGame( input, { startHour: 8 } );
	const v = sim.state.villagers[ 0 ];
	const drawn = new Drawn( gait, pose );
	drawn.facesWay = facesWay;
	gait.startsFromRest = startsFromRest;
	// (the stand runs on its own clock, as a figure's does)
	const stand = () => t % LENGTHS.Idle;
	const measures = { strides: STRIDES, lengths, blends: blends ?? shapeBlends( stand ) };
	const height = ( x, z ) => sim.grid.height( x, z );
	// the bed's deck, once built: DECK_TOP above the ground over a patch round where it lies
	let deck = null;
	const above = ( x, z ) => deck && Math.abs( x - deck.x ) <= 1 && Math.abs( z - deck.z ) <= 0.45 ? DECK_TOP : 0;
	const kindOf = ( place ) => typeof place === 'string' ? sim.resources.get( place )?.kind : undefined;
	const ticksPerSecond = SECONDS_PER_GAME_DAY / DAY;
	const read = { sideways: 0, catchUp: 0, frames: 0, hitches: [], turns: [], trail: 0, slip: 0, rest: 0, restSpeed: 0, passed: 0, corner: 0, shares: [], shift: 0, skips: [], jog: 0, shown: {}, held: 0, stills: [], turning: 0, turnedAt: '', bent: [], startSlid: 0, stopSlid: 0, toSpeed: [], toStop: [], spin: 0, catchJog: 0 };
	const past = [];
	let t = 0, before = null, rest = null, spot = null, catching = false, pace = 0, glide = 0, startAt = null, stopAt = null;
	const frame = () => {

		sim.advance( FRAME, DAY );
		const bx = v.prev.x + ( v.pos.x - v.prev.x ) * sim.alpha, bz = v.prev.z + ( v.pos.z - v.prev.z ) * sim.alpha;
		drawn.step( v, sim.alpha, rest, FRAME, measures, ticksPerSecond, height, above, kindOf );
		t += FRAME;
		read.frames ++;
		past.push( [ drawn.x, drawn.z, drawn.heading ] );
		if ( past.length > 3 ) past.shift();
		if ( past.length === 3 ) {

			const [ a, b, c ] = past;
			const s1 = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), s2 = Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] );
			if ( s2 > HITCH * s1 + HITCH_SLACK || s1 > HITCH * s2 + HITCH_SLACK ) read.hitches.push( `at ${ t.toFixed( 2 ) } s: a step of ${ ( s1 * 1000 ).toFixed( 1 ) } mm, then ${ ( s2 * 1000 ).toFixed( 1 ) } mm` );
			const d = Math.abs( wrap( c[ 2 ] - b[ 2 ] ) - wrap( b[ 2 ] - a[ 2 ] ) );
			read.corner = Math.max( read.corner, d );
			// the way it faces against the way it goes, while it walks
			if ( ! pose.holds && s2 / FRAME > MOVING ) read.sideways = Math.max( read.sideways, Math.abs( wrap( c[ 2 ] - Math.atan2( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) ) ) );
			if ( d > TURN ) read.turns.push( `at ${ t.toFixed( 2 ) } s: the heading changed its rate by ${ d.toFixed( 3 ) } rad in a frame` );

		}
		pace = Math.max( pace, Math.hypot( v.pos.x - v.prev.x, v.pos.z - v.prev.z ) * ticksPerSecond );
		// (a figure catching up after a posture or a movement trails by what it lost as it stood up,
		// until it is back in its trail
		// and no quicker than its body or its walk)
		const behind = Math.hypot( bx - drawn.x, bz - drawn.z ), trail = TRAIL * LAG * WALK_SPEED * ticksPerSecond;
		if ( pose.holds || pose.act > SEEN ) catching = true;
		else if ( catching && behind <= trail && drawn.gait.speed <= ( pace || STRIDES.walk ) ) catching = false;
		if ( v.path && ! catching ) read.trail = Math.max( read.trail, behind );
		if ( catching && ! pose.holds ) read.catchUp = Math.max( read.catchUp, drawn.gait.speed / ( pace || STRIDES.walk ) );
		// (a catch-up is a quicker walk: the jog's share while it lasts)
		if ( catching && ! pose.holds ) read.catchJog = Math.max( read.catchJog, pose.jog );
		// a posture holds the figure where it took it, on the ground or on a bed
		if ( pose.posture ) {

			spot ??= [ drawn.x, drawn.z ];
			read.held = Math.max( read.held, Math.hypot( drawn.x - spot[ 0 ], drawn.z - spot[ 1 ] ) );

		} else spot = null;
		const now = { idle: pose.idle, walk: pose.walk, jog: pose.jog, act: pose.act, still: pose.still, was: pose.was, phase: pose.phase, clip: pose.clip, time: pose.time, stillClip: pose.stillClip, stillTime: pose.stillTime, wasClip: pose.wasClip, wasTime: pose.wasTime, stand: stand() };
		const shares = [ now.idle, now.walk, now.jog, now.act, now.still, now.was ];
		if ( shares.some( ( x ) => ! ( x >= - 1e-9 && x <= 1 + 1e-9 ) ) || Math.abs( shares.reduce( ( a, b ) => a + b ) - 1 ) > 1e-9 ) read.shares.push( `at ${ t.toFixed( 2 ) } s: the shares are ${ shares.map( ( x ) => x.toFixed( 3 ) ).join( ', ' ) }` );
		// every start (from a stand, or out of a posture or a movement) and every stop: the ground
		// covered on planted feet (the speed times the share of the pose that is not the stride)
		// between standing at rest and the stride carrying the whole of the pose, either way; the
		// seconds from the body setting off to the figure at nine tenths of its speed, and from the
		// body stopping to the figure at a twentieth of the speed it walked at
		const striding = now.walk + now.jog, bodySpeed = Math.hypot( v.pos.x - v.prev.x, v.pos.z - v.prev.z ) * ticksPerSecond;
		if ( ! pose.holds ) {

			glide += drawn.gait.speed * ( 1 - striding ) * FRAME;
			if ( striding >= 1 - SEEN || drawn.gait.speed < 0.01 ) {

				const kind = striding >= 1 - SEEN ? 'startSlid' : 'stopSlid';
				read[ kind ] = Math.max( read[ kind ], glide );
				glide = 0;

			}

		} else glide = 0;
		if ( startAt === null && bodySpeed > 0 && drawn.gait.speed < 0.01 && ! pose.holds ) startAt = t;
		if ( startAt !== null && ( pose.holds || drawn.gait.speed >= 0.9 * bodySpeed ) ) {

			if ( ! pose.holds && bodySpeed > 0 ) read.toSpeed.push( t - startAt );
			startAt = null;

		}
		// (a stop of a figure walking in its trail, not one still catching up)
		if ( stopAt === null && bodySpeed === 0 && drawn.gait.speed > 0.5 * pace && behind <= 1.25 * LAG * pace && ! pose.holds ) stopAt = t;
		if ( stopAt !== null && ( bodySpeed > 0 || drawn.gait.speed < 0.05 * pace ) ) {

			if ( bodySpeed === 0 ) read.toStop.push( t - stopAt );
			stopAt = null;

		}
		// the heading's rate, on the spot or walking
		if ( past.length === 3 ) read.spin = Math.max( read.spin, Math.abs( wrap( past[ 2 ][ 2 ] - past[ 1 ][ 2 ] ) ) / FRAME );
		if ( before ) {

			// (each clip's share, whichever part of the pose it is: a posture's clip passed from moves
			// from its clip to its clip passed from)
			const byClip = ( x ) => {

				const m = { Idle: x.idle, Walk: x.walk, Jog: x.jog };
				for ( const [ clip, share ] of [ [ x.clip, x.act ], [ x.stillClip, x.still ], [ x.wasClip, x.was ] ] ) if ( clip ) m[ clip ] = ( m[ clip ] ?? 0 ) + share;
				return m;

			};
			const was = byClip( before ), is = byClip( now );
			read.shift = Math.max( read.shift, ...[ ...new Set( [ ...Object.keys( was ), ...Object.keys( is ) ] ) ].map( ( k ) => Math.abs( ( is[ k ] ?? 0 ) - ( was[ k ] ?? 0 ) ) ) );
			// the stride's ground against the figure's
			const moving = now.walk + now.jog, j = moving > 0 ? now.jog / moving : 0;
			const length = STRIDES.walk * STRIDES.walkCycle * ( 1 - j ) + STRIDES.jog * STRIDES.jogCycle * j;
			const turned = ( now.phase - before.phase + 1 ) % 1;
			read.slip = Math.max( read.slip, Math.abs( turned * length / FRAME - drawn.gait.speed ) * moving / STRIDES.walk );
			// a clip that shows runs on: the frame's time, or a loop's turn
			if ( now.act > SEEN && before.act > SEEN ) {

				const on = now.time - before.time, loop = on + LENGTHS[ now.clip ];
				if ( now.clip !== before.clip || ( on < - 1e-9 && Math.abs( loop - FRAME ) > 1e-6 ) || on > FRAME + 1e-9 ) read.skips.push( `at ${ t.toFixed( 2 ) } s: ${ before.clip } at ${ before.time.toFixed( 3 ) } s, then ${ now.clip } at ${ now.time.toFixed( 3 ) } s, with ${ now.act.toFixed( 2 ) } of the pose` );

			}
			// and a posture's: each of its clips that shows runs on (held, on, round its loop, or
			// back the way it came), and a clip comes in only from its first frame, unseen, as the
			// next of the one it takes over from
			const posed = ( x ) => new Map( [ [ x.stillClip, [ x.still, x.stillTime ] ], [ x.wasClip, [ x.was, x.wasTime ] ] ].filter( ( [ c ] ) => c ) );
			const shown = posed( before );
			for ( const [ clip, [ share, time ] ] of posed( now ) ) {

				const old = shown.get( clip );
				if ( old && old[ 0 ] > SEEN && share > SEEN ) {

					const on = time - old[ 1 ];
					// (a way down cut short plays back the way it came)
					const back = DOWNS.has( clip ) && on <= 1e-9 && on >= - FRAME - 1e-9;
					if ( ! ( ( on >= - 1e-9 && on <= FRAME + 1e-9 ) || back || Math.abs( on + LENGTHS[ clip ] - FRAME ) < 1e-6 ) ) read.stills.push( `at ${ t.toFixed( 2 ) } s: ${ clip } at ${ old[ 1 ].toFixed( 3 ) } s, then at ${ time.toFixed( 3 ) } s, with ${ share.toFixed( 2 ) } of the pose` );

				}
				if ( ! old && before.stillClip && clip === now.stillClip && ( share > SEEN || time > FRAME + 1e-9 || now.wasClip !== before.stillClip || ! NEXT.has( `${ before.stillClip } ${ clip }` ) ) ) read.stills.push( `at ${ t.toFixed( 2 ) } s: ${ before.stillClip } at ${ before.stillTime.toFixed( 3 ) } s, then ${ clip } at ${ time.toFixed( 3 ) } s, with ${ share.toFixed( 2 ) } of the pose, ${ now.wasClip ?? 'nothing' } passed from` );

			}
			// the turn the change of shares makes in a frame, each clip where it is now: no bone
			// quicker than its group's ordinary rate, nor the body than its drift
			const where = ( x ) => {

				const m = { Idle: { share: x.idle, time: now.stand }, Walk: { share: x.walk, time: 0 }, Jog: { share: x.jog, time: 0 } };
				// (each clip where it is now; one gone, where it was)
				const times = [ now, before ].flatMap( ( y ) => [ [ y.clip, y.time ], [ y.stillClip, y.stillTime ], [ y.wasClip, y.wasTime ] ] );
				for ( const [ clip, share ] of [ [ x.clip, x.act ], [ x.stillClip, x.still ], [ x.wasClip, x.was ] ] ) if ( clip ) m[ clip ] = { share, time: times.find( ( [ c ] ) => c === clip )[ 1 ] };
				return mix( m );

			};
			const a = where( before ), b = where( now );
			for ( const bone of BONES ) {

				const rate = a.turns.get( bone ).angleTo( b.turns.get( bone ) ) * 180 / Math.PI / FRAME / TURNING[ groupOf( bone ) ];
				if ( rate > read.turning ) [ read.turning, read.turnedAt ] = [ rate, `${ bone } at ${ t.toFixed( 2 ) } s` ];
				if ( rate > 1 + TURN_SLACK ) read.bent.push( `at ${ t.toFixed( 2 ) } s: ${ bone } turned at ${ ( rate * TURNING[ groupOf( bone ) ] ).toFixed( 0 ) } deg/s by the shares, from ${ [ now.clip, now.stillClip, now.wasClip ].filter( Boolean ).join( ', ' ) }` );

			}
			const drift = a.place.distanceTo( b.place ) / FRAME / DRIFT;
			if ( drift > read.turning ) [ read.turning, read.turnedAt ] = [ drift, `the body at ${ t.toFixed( 2 ) } s` ];
			if ( drift > 1 + TURN_SLACK ) read.bent.push( `at ${ t.toFixed( 2 ) } s: the body moved at ${ ( drift * DRIFT ).toFixed( 2 ) } m/s by the shares` );

		}
		before = now;
		// (a catch-up may jog: it walks quicker than the body)
		if ( ! catching && now.jog > read.jog ) {

			read.jog = now.jog;
			read.jogAt = t;

		}
		if ( now.clip ) read.shown[ now.clip ] = Math.max( read.shown[ now.clip ] ?? 0, now.act );
		if ( now.stillClip ) read.shown[ now.stillClip ] = Math.max( read.shown[ now.stillClip ] ?? 0, now.still );
		if ( now.wasClip ) read.shown[ now.wasClip ] = Math.max( read.shown[ now.wasClip ] ?? 0, now.was );
		if ( TRACE ) console.log( [ t.toFixed( 3 ), bx.toFixed( 3 ), bz.toFixed( 3 ), drawn.x.toFixed( 3 ), drawn.z.toFixed( 3 ), drawn.heading.toFixed( 3 ), drawn.gait.speed.toFixed( 3 ), ...shares.map( ( x ) => x.toFixed( 3 ) ), now.phase.toFixed( 3 ), now.clip ?? '-', now.time.toFixed( 3 ), now.stillClip ?? '-', now.stillTime.toFixed( 3 ), now.wasClip ?? '-', now.wasTime.toFixed( 3 ) ].join( '\t' ) );
		return { bx, bz };

	};
	const begin = ( call ) => {

		const [ begun ] = act( sim, v.id, [ call ] );
		assert.equal( begun.ok, true, `${ call.tool } ${ call.args.action ?? call.args.item ?? call.args.place ?? '' } begins: ${ begun.reason ?? '' }` );

	};
	const walk = ( call ) => {

		begin( call );
		rest = null;
		let moved = 0;
		for ( let n = 0; ( v.action || v.path ) && n < 60 * 600; n ++ ) {

			const before = { x: v.pos.x, z: v.pos.z };
			frame();
			moved += Math.hypot( v.pos.x - before.x, v.pos.z - before.z );

		}
		assert.equal( v.path, null, `the walk to ${ call.args.place } ends` );
		assert.ok( moved > 3, `the walk to ${ call.args.place } covers ground (${ moved.toFixed( 1 ) } m)` );
		// the body stands: a figure still catching up after a posture or a movement comes up to it, then it stops,
		// and never passes it
		for ( let n = 0; catching && n < 60 * 20; n ++ ) frame();
		assert.equal( catching, false, `the figure catches up with its body after the walk to ${ call.args.place }` );
		const from = { x: drawn.x, z: drawn.z };
		let body = null;
		for ( let n = 0; n < SETTLE * 60; n ++ ) {

			body = frame();
			const along = ( body.bx - from.x ) * ( body.bx - drawn.x ) + ( body.bz - from.z ) * ( body.bz - drawn.z );
			read.passed = Math.max( read.passed, - along );

		}
		read.rest = Math.max( read.rest, Math.hypot( body.bx - drawn.x, body.bz - drawn.z ) );
		read.restSpeed = Math.max( read.restSpeed, drawn.gait.speed );

	};
	// an action under way for some seconds of the page (resting as `how` says), then what its clip
	// showed at most and the shares it had each time it started over
	const work = ( call, seconds, clip, how = null ) => {

		begin( call );
		rest = how;
		read.shown[ clip ] = 0;
		const starts = [];
		for ( let n = 0; n < seconds * 60; n ++ ) {

			const time = pose.time, share = pose.act, was = pose.clip;
			frame();
			if ( pose.clip === clip && ( was !== clip || pose.time < time ) ) starts.push( share );

		}
		return { shown: read.shown[ clip ], starts };

	};
	const built = ( kind, far ) => {

		const site = placeFirst( sim, kind, far );
		supply( sim, site.id );
		const b = sim.state.buildings.find( ( x ) => x.id === site.id );
		return { site, b };

	};
	const near = ( p, dx, dz ) => ( x, z ) => Math.hypot( x - p.x - dx, z - p.z - dz );
	for ( let n = 0; n < 30; n ++ ) frame();
	const chest = built( 'chest', near( v.pos, 10, 0 ) );
	walk( { tool: 'go', args: { place: chest.site.id } } );
	bagOf( sim, v ).items.coconut = 1;
	read.eat = work( { tool: 'use', args: { item: 'coconut' } }, 4, 'Reach' );
	read.after = pose.act;
	read.build = work( { tool: 'do', args: { action: 'build', place: chest.site.id } }, 8, 'Kneel' );
	const pine = sim.resources.list.filter( ( r ) => r.kind === 'pine' ).sort( ( a, b ) => Math.hypot( a.x - v.pos.x, a.z - v.pos.z ) - Math.hypot( b.x - v.pos.x, b.z - v.pos.z ) )[ 0 ];
	assert.equal( mark( sim, pine.id, 'fell' ), null, 'the pine is marked to be felled' );
	walk( { tool: 'go', args: { place: pine.id } } );
	read.fell = work( { tool: 'do', args: { action: 'fell', place: pine.id } }, 4, 'Kneel', { face: { x: pine.x, z: pine.z } } );
	// a lit fire, and a wait by it: sitting, then sent off at once
	const fire = built( 'campfire', near( v.pos, - 6, 8 ) );
	fire.b.worked = { ...buildingKind( 'campfire' ).work };
	fire.b.stored = 10;
	walk( { tool: 'go', args: { place: fire.site.id } } );
	// (its seat a step off where its body stands, facing the fire, as GameView seats it)
	const seat = { x: fire.b.x + 0.85, z: fire.b.z, turn: - Math.PI / 2 };
	read.sit = work( { tool: 'wait', args: { seconds: 10 * ticksPerSecond } }, 8, 'Sit', { posture: 'sit', seat } );
	read.seated = Math.hypot( drawn.x - seat.x, drawn.z - seat.z );
	walk( { tool: 'go', args: { place: chest.site.id } } );
	// asleep on the ground (sleepy enough to fall asleep), then sent off as it wakes
	v.needs.energy = 25;
	read.lie = work( { tool: 'do', args: { action: 'sleep', place: 'ground' } }, 6, 'LieDown', { posture: 'lie' } );
	walk( { tool: 'go', args: { place: pine.id } } );
	// asleep on a bed: stepping up onto its deck (a spot a little off the body, facing along the
	// bed, away from the body) and lying down there
	const bed = built( 'bed', near( v.pos, 0, - 10 ) );
	bed.b.worked = { ...buildingKind( 'bed' ).work };
	walk( { tool: 'go', args: { place: bed.site.id } } );
	deck = { x: v.pos.x + 0.6, z: v.pos.z + 0.3, turn: 2 };
	read.bed = work( { tool: 'do', args: { action: 'sleep', place: bed.site.id } }, 6, 'LieDown', { posture: 'lie', seat: deck } );
	read.onBed = Math.hypot( drawn.x - deck.x, drawn.z - deck.z ) + Math.abs( drawn.y - height( deck.x, deck.z ) - DECK_TOP );
	walk( { tool: 'go', args: { place: chest.site.id } } );
	return read;

}

if ( TRACE ) console.log( [ 't', 'body x', 'body z', 'x', 'z', 'heading', 'speed', 'idle', 'walk', 'jog', 'act', 'still', 'was', 'phase', 'clip', 'time', 'posture clip', 'time', 'passed from', 'time' ].join( '\t' ) );
const lines = [];
const span = ( a ) => `${ Math.min( ...a ).toFixed( 2 ) } to ${ Math.max( ...a ).toFixed( 2 ) }`;
// (the stop's planted fault shows only well under half the stride's speed: a day four times the game's)
const crawl = play( new Gait(), new Pose(), 4 * DAYS[ 0 ], { startsFromRest: false } );
assert.ok( crawl.stopSlid > SLID, `a figure whose stride gives way to the stand by its speed alone slides as it walks slowly and stops, and the meter reads it: ${ crawl.stopSlid.toFixed( 3 ) } m` );
for ( const DAY of DAYS ) {

	const speed = WALK_SPEED * SECONDS_PER_GAME_DAY / DAY, at = `at ${ speed.toFixed( 1 ) } m a second`;
	const gait = play( new Gait(), new Pose(), DAY );
	assert.equal( gait.hitches.length, 0, `no step out of proportion ${ at } (${ gait.hitches.length }): ${ gait.hitches[ 0 ] }` );
	assert.equal( gait.turns.length, 0, `no turn that starts or ends at its fastest ${ at } (${ gait.turns.length }): ${ gait.turns[ 0 ] }` );
	assert.ok( gait.trail <= TRAIL * LAG * speed, `the figure stays within ${ ( TRAIL * LAG * speed ).toFixed( 2 ) } m of its body as it walks ${ at }: ${ gait.trail.toFixed( 3 ) } m` );
	assert.ok( gait.trail >= 0.5 * LAG * speed, `the figure trails its body as it walks ${ at }: ${ gait.trail.toFixed( 3 ) } m` );
	assert.ok( gait.rest <= REST && gait.restSpeed <= REST, `the figure comes to rest on its body within ${ SETTLE } s ${ at }: ${ ( gait.rest * 1000 ).toFixed( 1 ) } mm off, at ${ ( gait.restSpeed * 1000 ).toFixed( 1 ) } mm a second` );
	assert.ok( gait.passed <= 1e-6, `the figure never passes the body it stops at ${ at }: ${ gait.passed }` );
	assert.ok( gait.slip <= SLIP, `the feet hold within ${ SLIP } of the walk's speed ${ at }: ${ gait.slip.toFixed( 3 ) }` );
	assert.equal( gait.shares.length, 0, `the clips' shares are within 0 and 1 and sum to 1 ${ at } (${ gait.shares.length }): ${ gait.shares[ 0 ] }` );
	assert.ok( gait.shift <= SHARE, `no clip's share changes by more than ${ SHARE } in a frame ${ at }: ${ gait.shift.toFixed( 3 ) }` );
	assert.equal( gait.skips.length, 0, `a clip that shows runs on ${ at } (${ gait.skips.length }): ${ gait.skips[ 0 ] }` );
	assert.equal( gait.stills.length, 0, `a posture's clips run on, and pass to the next only by a blend into its first frame ${ at } (${ gait.stills.length }): ${ gait.stills[ 0 ] }` );
	assert.equal( gait.bent.length, 0, `no change of clip turns a bone or moves the body quicker than ordinary ${ at } (${ gait.bent.length }): ${ gait.bent[ 0 ] }` );
	assert.ok( gait.spin <= TURN_RATE * ( 1 + 1e-6 ), `the figure turns no quicker than people do, at most ${ TURN_RATE } rad a second ${ at }: ${ gait.spin.toFixed( 2 ) } rad a second` );
	assert.ok( gait.startSlid <= SLID && gait.stopSlid <= SLID, `the figure starts from rest and comes to a stop on its feet, covering at most ${ SLID } m on planted feet ${ at }: ${ gait.startSlid.toFixed( 3 ) } m starting, ${ gait.stopSlid.toFixed( 3 ) } m stopping` );
	assert.ok( gait.held <= HELD, `a posture on the ground holds the figure within ${ HELD } m ${ at }: ${ gait.held.toFixed( 4 ) } m` );
	// the jog makes up the stride only where a fast walk is not enough, and a catch-up walks
	if ( speed > FAST_WALK * STRIDES.walk ) assert.ok( gait.jog > 0 && gait.jog < 0.5, `the jog takes a share of the stride ${ at }: ${ gait.jog.toFixed( 2 ) }` );
	else assert.ok( gait.jog < 1e-3, `the walk alone is the stride ${ at }: the jog takes ${ gait.jog.toFixed( 4 ) } at ${ gait.jogAt?.toFixed( 2 ) } s` );
	if ( CATCH_UP * speed <= FAST_WALK * STRIDES.walk + 1e-9 ) assert.ok( gait.catchJog < 1e-3, `a figure catching up walks quicker and does not jog ${ at }: the jog takes ${ gait.catchJog.toFixed( 4 ) }` );
	// the low work: kneeling down, kneeling while it lasts and getting up, held where it works
	assert.ok( gait.shown.KneelDown > 0.99 && gait.build.shown > 0.99 && gait.shown.KneelUp > 0.99, `building kneels down, kneels and gets up again ${ at }: ${ [ gait.shown.KneelDown, gait.build.shown, gait.shown.KneelUp ].map( ( x ) => x.toFixed( 3 ) ) }` );
	assert.ok( gait.fell.shown > 0.99, `felling a pine shows the kneeling (the pine's own movement) ${ at }: ${ gait.fell.shown.toFixed( 3 ) } of the pose` );
	assert.ok( gait.eat.shown > 0.99 && gait.eat.starts.length === 1 && gait.eat.starts[ 0 ] <= SEEN && gait.after < SEEN, `eating makes a reach, once, which comes in unseen ${ at }: ${ gait.eat.shown.toFixed( 3 ) } of the pose, starts at ${ gait.eat.starts.map( ( x ) => x.toFixed( 3 ) ) }, ${ gait.after.toFixed( 3 ) } two seconds after` );
	assert.ok( gait.sit.shown > 0.99 && gait.shown.SitDown > 0.99 && gait.shown.StandUp > 0.99, `waiting by a lit fire sits down, sits and stands up again ${ at }: ${ [ gait.shown.SitDown, gait.sit.shown, gait.shown.StandUp ].map( ( x ) => x.toFixed( 3 ) ) }` );
	assert.ok( gait.lie.shown > 0.99 && gait.bed.shown > 0.99 && gait.shown.GetUp > 0.99, `sleeping lies down and gets up again, on the ground and on a bed ${ at }: ${ [ gait.lie.shown, gait.bed.shown, gait.shown.GetUp ].map( ( x ) => x.toFixed( 3 ) ) }` );
	assert.ok( gait.catchUp > 0.7 && gait.catchUp <= CATCH_UP + 1e-6, `after a posture or a movement the figure catches up with its body a little quicker than it walks, at most ${ CATCH_UP } times its body's speed ${ at }: ${ gait.catchUp.toFixed( 3 ) } times` );
	// a figure whose clips lack the low work's ways plays it as a loop through the spring
	const bare = play( new Gait(), new Pose(), DAY, { lengths: WITHOUT_WAYS } );
	// (its first start is its coming in after the walk, its second the loop's turn)
	assert.ok( ! bare.shown.KneelDown && bare.build.shown > 0.99 && bare.build.starts.length > 2 && bare.build.starts[ 0 ] <= SEEN, `without its ways, building shows the kneeling, which comes in unseen and loops ${ at }: ${ bare.build.shown.toFixed( 3 ) } of the pose, starts at ${ bare.build.starts.map( ( x ) => x.toFixed( 3 ) ) }` );
	assert.ok( bare.fell.shown > 0.99 && bare.fell.starts[ 0 ] <= SEEN, `without its ways, felling a pine shows the kneeling, which comes in unseen ${ at }: ${ bare.fell.shown.toFixed( 3 ) } of the pose` );
	assert.ok( gait.seated <= SEATED, `a sitter walks to its seat and sits there ${ at }: ${ gait.seated.toFixed( 3 ) } m off it` );
	assert.ok( gait.onBed <= 0.01, `a sleeper steps up onto the bed's deck and lies there ${ at }: ${ gait.onBed.toFixed( 4 ) } m off it` );
	assert.ok( gait.sideways <= SIDEWAYS, `the figure faces the way it walks, within ${ SIDEWAYS } rad ${ at }: ${ gait.sideways.toFixed( 3 ) } rad` );

	// the meter sees the faults the gait and the pose are for
	// (each fault alone with the rest as it is, so each reading is that fault's)
	const plain = play( new Plain(), new Pose(), DAY );
	assert.ok( plain.hitches.length > 0, `the body drawn as it is leaves or stops at full speed ${ at }, and the meter counts it` );
	assert.ok( plain.turns.length > 0, `the body drawn as it is starts a turn at its fastest ${ at }, and the meter counts it: ${ plain.corner }` );
	assert.ok( plain.spin > TURN_RATE, `the body's facing eased by a first-order approach turns about quicker than people do ${ at }, and the meter reads it: ${ plain.spin.toFixed( 2 ) } rad a second` );
	const cut = play( new Gait(), new Cut(), DAY );
	assert.ok( cut.shift > SHARE, `a pose cut from clip to clip changes a share at once ${ at }, and the meter reads it: ${ cut.shift.toFixed( 2 ) }` );
	assert.ok( cut.slip > SLIP, `a walk played at its own rate slides ${ at }, and the meter reads it: ${ cut.slip.toFixed( 2 ) }` );
	const slide = play( new Gait(), new Slide(), DAY );
	const crab = play( new Gait(), new Pose(), DAY, { facesWay: false } );
	assert.ok( crab.sideways > SIDEWAYS, `a figure that faces as its body does walks sideways as it catches up ${ at }, and the meter reads it: ${ crab.sideways.toFixed( 2 ) } rad` );
	assert.ok( slide.held > HELD, `a posture that lets the figure follow its body slides it ${ at }, and the meter reads it: ${ slide.held.toFixed( 3 ) } m` );
	const hasty = play( new Gait(), new Pose(), DAY, { blends: () => BLEND_MIN } );
	assert.ok( hasty.bent.length > 0 && hasty.shift <= SHARE, `a pose that blends every change of clip in the shortest blend turns a bone quicker than ordinary ${ at }, with its shares as smooth, and the meter reads it: ${ hasty.turning.toFixed( 2 ) } times the rate (${ hasty.turnedAt })` );
	const jump = play( new Gait(), new Pose(), DAY, { startsFromRest: false } );
	assert.ok( jump.startSlid > SLID, `a figure that sets off at the spring's pace slides on its planted feet ${ at }, and the meter reads it: ${ jump.startSlid.toFixed( 3 ) } m` );
	assert.ok( bare.bent.length > 0, `a movement played without its ways goes out from any of its frames in one blend, too far for it, and the meter reads it ${ at }: ${ bare.turning.toFixed( 2 ) } times the rate (${ bare.turnedAt })` );
	const sluggish = play( new Sluggish(), new Pose(), DAY );
	assert.ok( sluggish.trail > TRAIL * LAG * speed, `a figure that follows its body by a first-order approach trails it too far ${ at }, and the meter reads it: ${ sluggish.trail.toFixed( 3 ) } m` );
	const hurried = play( new Gait(), Object.assign( new Pose(), { fastWalk: 1 } ), DAY );
	if ( CATCH_UP * speed > STRIDES.walk ) assert.ok( hurried.catchJog > 1e-3, `a pose that jogs as soon as the walk's own speed is passed half-runs as it catches up ${ at }, and the meter reads it: ${ hurried.catchJog.toFixed( 3 ) } of the pose` );
	lines.push( `${ at }, ${ gait.frames } frames of walks, building, eating, felling, sitting by a fire and sleeping on the ground and on a bed: the figure at most ${ ( gait.trail * 100 ).toFixed( 0 ) } cm behind its body as it walks, at rest ${ ( gait.rest * 1000 ).toFixed( 1 ) } mm off it, held within ${ ( gait.held * 1000 ).toFixed( 1 ) } mm in a posture, the heading's rate changing by at most ${ gait.corner.toFixed( 3 ) } rad a frame per frame, at most ${ gait.sideways.toFixed( 2 ) } rad off the way it walks, the feet within ${ gait.slip.toFixed( 3 ) } of the walk's speed, a clip's share changing by at most ${ gait.shift.toFixed( 3 ) } a frame, a change of clip turning at most ${ gait.turning.toFixed( 2 ) } times the ordinary rate (${ gait.turnedAt }), turning at most ${ ( gait.spin * 180 / Math.PI ).toFixed( 0 ) } deg a second, reaching nine tenths of its body's speed ${ span( gait.toSpeed ) } s after its body sets off and stopping ${ span( gait.toStop ) } s after its body stops, ${ ( gait.startSlid * 100 ).toFixed( 1 ) } cm on planted feet as it starts and ${ ( gait.stopSlid * 100 ).toFixed( 1 ) } cm as it stops, the jog at most ${ gait.jog.toFixed( 2 ) } of the pose; the body drawn as it is fails ${ plain.hitches.length } steps and ${ plain.turns.length } turns, a sliding posture ${ ( slide.held * 100 ).toFixed( 0 ) } cm, one facing as its body does ${ crab.sideways.toFixed( 2 ) } rad off its way, the shortest blends ${ hasty.turning.toFixed( 2 ) } times the ordinary rate, a figure setting off at the spring's pace ${ ( jump.startSlid * 100 ).toFixed( 0 ) } cm on planted feet, one following by a first-order approach ${ ( sluggish.trail * 100 ).toFixed( 0 ) } cm behind, a movement without its ways ${ bare.turning.toFixed( 2 ) } times the ordinary rate, a pose jogging past the walk's own speed ${ hurried.catchJog.toFixed( 2 ) } of the jog as it catches up, as they must` );

}
// A lasting work that began and ended between two frames shows nothing: its movement is a loop,
// with nothing to end it. An instant action's reach is the only gesture.
{

	const pose = new Pose();
	pose.read( { action: null, last: null } );
	const done = { action: null, last: { call: { tool: 'do', args: { action: 'build' } }, outcome: 'done', result: { ok: true } } };
	let shown = 0;
	for ( let n = 0; n < 120; n ++ ) {

		pose.follow( 0, 0, STRIDES, pose.read( done ), null, LENGTHS, shapeBlends( () => 0 ), FRAME );
		shown = Math.max( shown, pose.act, pose.still );

	}
	assert.equal( shown, 0, `a building finished between two frames shows no kneeling: ${ shown.toFixed( 3 ) } of the pose` );
	assert.equal( UNSEEN < SEEN, true, 'a clip starts over under the share the meter calls unseen' );

}
console.log( `The islander's gait: ${ lines.join( '. And ' ) } (${ assertions() } assertions).` );
