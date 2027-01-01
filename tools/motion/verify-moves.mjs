// Checks everything the motion preview shows for what no person's body does: a part of it through another, through what it
// holds or through the ground, a foot that stands in the air or slides, a hand bent as no hand bends, a sudden start the
// captured person did not make, a twitch he did not have. No browser.
//
// The figures (figures.mjs), a grown man, a grown woman and a boy (FIGURES), play what the preview plays
// (demos/motions/MotionPlay.ts): each way of moving of the libraries, and each thing of the general set (demos/motions/things.ts)
// taken up, carried off and put down; the ways that end on the ground on a slope too (SLOPES); and each capture of what two do together, by it and another of them
// (demos/motions/TogetherPlay.ts). The captured people went through nothing, so what a figure goes through came of giving
// it their movement (packages/motion/README.md). The check reads the skin that is drawn, and holds that
// - no part of the body is seen in another: deeper than SEEN for at most the share THROUGH of a play and ALL_THROUGH of all
//   of them, and never deeper than DEEP; nor in what it holds. The hands that hold it, whose skin gives way to it, are read
//   apart, at closed things without a handle: as deep for at most the share GRIPS, and never deeper than GRIPPED;
// - none is in the ground: at most SUNK, and the trunk, which is soft where a body sits and lies, at most SAT;
// - a foot stands on it: of the poses in which the captured foot stands, at most HOVERING have the figure's still and its
//   skin more than HIGH over the ground, and of the frames in which the figure's is on it too, at most SLIPPING have it
//   going faster than SLIP;
// - nothing starts suddenly that did not in the capture: what the speed of the head, the hips, a hand or a foot gains or
//   loses in a tenth of a second is at most SUDDEN more than the captured person's did about then (`starts`), and more
//   than half of that at most OFTEN times a minute;
// - nothing twitches: a part of the body that is turned TWITCH harder than the captured person's was about then (`twitches`),
//   as it is where the body passes from one capture to another in too short a time, or something is asked of it at once, is
//   one of a leg at most LEGS times a minute and another at most ARMS, and either at most ALL_TWITCH times a minute of all
//   plays; and none is turned harder by more than HARD;
// - the body as a whole goes and turns no more suddenly than the captured one does about then, but for SHOVED and SPUN
//   (`shoves`);
// - it does not go to and fro between captures: it passes from one to another at most CHANGES times within a second (`changes`);
// - it keeps going on its way as quickly as it is sent on: slower by at most the share HALTS of that, but as it sets off and as it stops,
//   and quicker by at most HASTES, but where it is behind (going.mjs). A body that passes to a capture by which it cannot go on, as of
//   one who brakes to turn round, nearly stands, and sets off anew;
// - it goes down to what it takes up, and to lay it, along with the captured person: its head is never more than AHEAD further on its
//   way there than his is on his own (`stoops`). A body that goes down sooner waits there, bent, until he does;
// - a hand that is at nothing, or carries something alone, is where the captured person has his: for LONG seconds together at most AFIELD
//   from there, seen from the hips (`strays`). An arm turned half round to hold a shaft is drawn before the body for as long as it walks;
// - who lies, because he was asked to or because he fell, stays as he lies until he is asked for something else, and gets up then: for
//   the last LYING seconds before that his chest is under LOW, no joint goes faster than STIRS and a part of his trunk is on the ground,
//   to AIRY; and at the end of the play he is on his feet;
// - nothing jumps: the speed of no joint changes in a frame by more than JUMP beside what the captured person's does about then, who
//   may land from a leap or strike something (`jumps`);
// - nothing jerks, and no arm is wrung, as verify-holds.mjs has it (seen.mjs);
// - two who do something together begin within BEGINS seconds of being asked, from some steps off; a hand that is to be at the other is
//   on that one's skin, at most APART from it; no part of the one is more than INTO in the other; and they are where the act has them
//   from each other, but for ASTRAY.
//
// What it measures today is in its output; the limits stand about a half over that, and well under what a planted fault
// reads. `--faults` plants those (FAULTS): a body that does not feel itself, one whose hands take hold inside what it holds, one
// that does not feel what it holds, one lower than it stands and one higher, one whose feet follow the capture alone, one
// that passes from one moment of the library to another at once, one that does so in too short a time, one that goes at once as
// the one does whom it passes to, one that passes to another by which it would not set off either, one that does not see what a
// capture costs to leave, one that goes down before the captured one does, one whose thumb points
// back along what it carries, one with a hand turned over and one with a hand bent
// back; and two whose hands are not brought to each other, who do not keep out of each other, of whom one is late, and who are not
// brought to where the act has them; and one who begins to fall anew where he lies, one who sits up there, one who does not get up, one who stirs
// where he lies, and one on a slope who does not lean with it. Each must break the rule it is for.
//
// Run it with `--all --table` after a change to packages/motion/, to a figure's proportions or to the motion libraries
// (tools/motion/README.md). A play is looked at in the preview, or frame by frame with tools/motion/motion-sheet.mjs, at the
// second it names.
//
// Usage:
//   node tools/motion/verify-moves.mjs [<play>,...] [--all] [--table] [--faults]
//
// Options:
//   <play>,...    only these: ways of moving and things, by name, and what two do together, as `two greet` (all its captures)
//   --all         each play by every figure; without it each is played by one of them, always the same
//   --table       prints a line for each play: every measure, with the second of the worst
//   --faults      its planted faults too: they prove the check
//
// Output: one line on stdout with the poses read, the worst of each measure and the count of assertions made; a failed
// assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: some minutes, CPU only, on up to four threads; with `--all` several times that, on up to six.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown); 2 bad usage, or the assets are missing (fetch
// them: node tools/repo/assets.mjs pull).
import '../kit/help.mjs';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { MotionPlay, SHOWN, STEP, fells, shownBy, waysOf } from '../../demos/motions/MotionPlay.ts';
import { TogetherPlay, actsOf } from '../../demos/motions/TogetherPlay.ts';
import { THINGS, fits } from '../../demos/motions/things.ts';
import { MotionChoice, Performer } from '../../packages/motion/index.ts';
import { newPose } from '../../packages/motion/Library.ts';
import { COUNT, J, JOINTS, MIRROR, STANDARD, chain } from '../../packages/motion/Skeleton.ts';
import { from, mul, toVector, wrap } from '../../packages/motion/quat.ts';
import { assert, assertions } from '../kit/assert-count.mjs';
import { ROOT } from '../kit/root.mjs';
import { Cut, Loose, Shoved, Through, after, bodyWith, nothing, twisted } from './faults.mjs';
import { openFigures } from './figures.mjs';
import { halts, hastes } from './going.mjs';
import { Seen, apart } from './seen.mjs';

const FIGURES = { man: 'p10', woman: 'p03', boy: 'cg8' };
/** m, the shares of the poses, m; the same of the hands in what they hold; m */
const SEEN = 0.02, THROUGH = 0.15, ALL_THROUGH = 0.01, DEEP = 0.12, GRIPS = 0.05, GRIPPED = 0.08, SUNK = 0.09, SAT = 0.06;
/** legs a second (packages/motion Skeleton.ts), and times a minute */
const SUDDEN = 2, OFTEN = 6;
/** rad/s², and times a minute */
const TWITCH = 40, LEGS = 65, ARMS = 40, ALL_TWITCH = 24;
/** rad/s², of a leg and of another part */
const HARD = { legs: 180, arms: 165 };
/** legs/s², rad/s² */
const SHOVED = 10, SPUN = 20;
/** times within a second; and how many frames further on it is the same moment that is shown at the next step */
const CHANGES = 4, ON_BY = 4;
/** the share of the pace it is sent on at; legs */
const HALTS = 0.6, HASTES = 0.6, AHEAD = 0.2, AFIELD = 0.45;
/** m/s in a frame, rad/s in a frame (of a grown body: a smaller one moves quicker); rad */
const JUMP = 3, JERK = 20, WRUNG = 1.3, ROLLED = 1.9, BENT = 1.75, GROWN = 0.92;
/** a foot is on the ground so near over it, and slips so fast; it hovers so high over it, and hardly goes anywhere (m, m/s; m,
 * m/s); and the shares of the steps for which the captured one stands */
const ON = 0.01, SLIP = 0.3, HIGH = 0.03, STILL = 0.15, SLIPPING = 0.05, HOVERING = 0.05;
/** seconds; m, m, legs */
const BEGINS = 9, APART = 0.05, INTO = 0.09, ASTRAY = 0.25;
/** the seconds one who falls is asked to, and the last of those in which one lies that are looked at; legs, m/s, m; legs, over which the hips of one on his feet are */
const LAIN = 14, LYING = 4, LOW = 0.32, STIRS = 0.55, AIRY = 0.04, STANDS = 0.8;
/** the ways shown on a slope too, and how that rises to either side (m a metre) */
const SLOPES = [ 'lie', 'prone', 'fall', 'collapse' ], RISES = [ 0.18, 0.24 ];
/** the seconds a play takes, about, that is long enough for a rate */
const WHOLE = 20;
/** its skin is looked at every so many steps */
const EVERY = 4;

// ---- the sudden starts
const POINTS = { head: J.head, hips: J.hips, 'left hand': J.leftHand, 'right hand': J.rightHand, 'left foot': J.leftFoot, 'right foot': J.rightFoot }, KEYS = Object.keys( POINTS ), EVERY_JOINT = JOINTS.map( ( _, j ) => j ), HIPS = KEYS.indexOf( 'hips' );
/** the steps a gain is read over, either way; those about it in which the captured one's own is looked for; how much more than
 * that, and than a share of its own speed, passes unseen */
const HALF = 3, ABOUT = 12, MORE = 1.35, SHARE = 0.2;

/** The captured person in the frames of a library: his own speeds (legs a second), by the names above, how high his head is (legs), and by
 * how much the speed of each joint changes in a frame (legs a second). */
function himOf( library ) {

	const known = new Map(), stopped = new Map(), pose = newPose(), turns = new Float32Array( COUNT * 4 ), places = new Float32Array( COUNT * 3 );
	const at = ( f, joints = Object.values( POINTS ) ) => {

		library.pose( f, false, pose );
		places.set( pose.hips );
		chain( pose.turns, STANDARD, turns, places );
		const [ x, z, turn ] = library.root.subarray( f * 3, f * 3 + 3 ), c = Math.cos( turn ), s = Math.sin( turn );
		return joints.map( ( j ) => [ x + places[ j * 3 ] * c + places[ j * 3 + 2 ] * s, places[ j * 3 + 1 ], z + places[ j * 3 + 2 ] * c - places[ j * 3 ] * s ] );

	};
	const goes = ( f, mirrored ) => {

		let own = known.get( f );
		if ( ! own ) {

			const { start, count } = library.stretches[ library.stretch[ f ] ], from = Math.max( f - 1, start ), to = Math.min( f + 1, start + count - 1 ), a = at( from ), b = at( to );
			known.set( f, own = a.map( ( p, i ) => Math.hypot( ...p.map( ( x, k ) => b[ i ][ k ] - x ) ) * library.fps / Math.max( to - from, 1 ) ) );

		}
		return mirrored ? own.map( ( _, i ) => own[ i < 2 ? i : i ^ 1 ] ) : own;

	};
	const stops = ( frame, mirrored ) => {

		const { start, count } = library.stretches[ library.stretch[ frame ] ], f = Math.min( Math.max( frame, start + 1 ), start + count - 2 );
		if ( ! stopped.has( f ) ) {

			const [ a, b, c ] = [ f - 1, f, f + 1 ].map( ( g ) => at( g, EVERY_JOINT ) );
			stopped.set( f, b.map( ( p, j ) => Math.hypot( ...p.map( ( x, k ) => a[ j ][ k ] - 2 * x + c[ j ][ k ] ) ) * library.fps ) );

		}
		const own = stopped.get( f );
		return mirrored ? own.map( ( _, j ) => own[ MIRROR[ j ] ] ) : own;

	};
	// where his hands are, the left one first, from his hips as he faces
	const hands = ( f, mirrored ) => {

		library.pose( f, mirrored, pose );
		places.set( pose.hips );
		chain( pose.turns, STANDARD, turns, places );
		return HANDS.map( ( j ) => [ 0, 1, 2 ].map( ( k ) => places[ j * 3 + k ] - places[ k ] ) );

	};
	return { goes, stops, hands, high: ( f ) => at( f )[ 0 ][ 1 ] };

}

/** The mean of a row of numbers over so many either side of each. */
const mean = ( row, half ) => row.map( ( _, i ) => {

	const about = row.slice( Math.max( i - half, 0 ), i + half + 1 );
	return about.reduce( ( sum, x ) => sum + x, 0 ) / about.length;

} );
const most = ( row, i, half ) => {

	let m = 0;
	for ( let k = Math.max( i - half, 0 ); k <= Math.min( i + half, row.length - 1 ); k ++ ) m = Math.max( m, row[ k ] );
	return m;

};

/** Where a play starts or stops suddenly and the captured person did not: how much more its speed changes there (legs a second in
 * a tenth of one), of what and when. `goes`, `theirs`: the speeds of each of the points, step by step. */
function starts( goes, theirs ) {

	const found = [], row = ( of, q ) => of.map( ( now ) => now[ q ] );
	// (a body that goes quicker than the captured one swings its limbs as much quicker)
	const body = mean( row( goes, HIPS ), 15 ), other = mean( row( theirs, HIPS ), 15 ), quicker = other.map( ( v, i ) => v > 0.3 ? Math.min( Math.max( body[ i ] / v, 1 ), 2 ) : 1 );
	KEYS.forEach( ( part, q ) => {

		const own = mean( row( goes, q ), 1 ), captured = mean( row( theirs, q ), 1 ).map( ( v, i ) => v * quicker[ i ] );
		const gains = ( of ) => of.map( ( _, i ) => i < HALF || i >= of.length - HALF ? 0 : Math.abs( of[ i + HALF ] - of[ i - HALF ] ) ), gain = gains( own ), usual = gains( captured );
		const beyond = gain.map( ( g, i ) => i < ABOUT || i >= gain.length - ABOUT ? 0 : g - most( usual, i, ABOUT ) * MORE - most( own, i, HALF * 2 ) * SHARE );
		// (the top of each)
		beyond.forEach( ( by, i ) => {

			if ( by > SUDDEN / 2 && by === most( beyond, i, ABOUT ) ) found.push( { by, part, t: i * STEP } );

		} );

	} );
	return found.sort( ( a, b ) => b.by - a.by );

}

// ---- the twitches
const TURNED = { hips: J.hips, chest: J.chest, head: J.head, 'left upper arm': J.leftUpperArm, 'right upper arm': J.rightUpperArm, 'left forearm': J.leftLowerArm, 'right forearm': J.rightLowerArm, 'left thigh': J.leftUpperLeg, 'right thigh': J.rightUpperLeg, 'left shin': J.leftLowerLeg, 'right shin': J.rightLowerLeg }, LIMBS = Object.keys( TURNED );
/** the steps a turning speed is read over; those about one in which the captured person's is looked for; and those in which there is
 * but one of a part */
const OVER = 2, HIS = 4, ONE = 15;
const _q = new Float64Array( 4 ), _u = new Float64Array( 3 ), _v = new Float64Array( 3 );
/** The turns of a body in the world that faces so (rad), copied. */
function facing( turns, way ) {

	const out = new Float32Array( turns.length );
	_q.set( [ 0, Math.sin( way / 2 ), 0, Math.cos( way / 2 ) ] );
	for ( let o = 0; o < out.length; o += 4 ) mul( out, o, _q, 0, turns, o );
	return out;

}

/** How hard a part is turned (rad/s²) that is turned as `a`, `b` and `c`, so many seconds after one another. */
function turnedBy( a, b, c, o, dt ) {

	from( _q, 0, a, o, b, o );
	toVector( _u, 0, _q, 0 );
	from( _q, 0, b, o, c, o );
	toVector( _v, 0, _q, 0 );
	return Math.hypot( _v[ 0 ] - _u[ 0 ], _v[ 1 ] - _u[ 1 ], _v[ 2 ] - _u[ 2 ] ) / dt / dt;

}

/** How hard the captured person's parts are turned in the frames of a library (rad/s²), by the names above: at a frame or the one
 * before or after it, for a body that passes to another moment there goes on from what he was at. */
function pushesOf( library ) {

	const known = new Map(), poses = new Map(), pose = newPose(), places = new Float32Array( COUNT * 3 );
	const at = ( f ) => {

		if ( ! poses.has( f ) ) {

			const turns = new Float32Array( COUNT * 4 );
			library.pose( f, false, pose );
			chain( pose.turns, STANDARD, turns, places );
			poses.set( f, facing( turns, library.root[ f * 3 + 2 ] ) );

		}
		return poses.get( f );

	};
	const of = ( f ) => {

		if ( ! known.has( f ) ) known.set( f, Object.values( TURNED ).map( ( j ) => turnedBy( at( f - 1 ), at( f ), at( f + 1 ), j * 4, 1 / library.fps ) ) );
		return known.get( f );

	};
	return ( f, mirrored, part ) => {

		const { start, count } = library.stretches[ library.stretch[ f ] ], p = mirrored && part > 2 ? part + ( part % 2 ? 1 : - 1 ) : part;
		let most = 0;
		for ( let g = Math.max( f - 1, start + 1 ); g <= Math.min( f + 1, start + count - 2 ); g ++ ) most = Math.max( most, of( g )[ p ] );
		return most;

	};

}

/** Where a part is turned harder than the captured person's about then: how much (rad/s²), of what and when. `poses`: each step's
 * turns in the world, `theirs`: the frame shown, whether mirrored, and how many times as quick as the captured one it goes. */
function twitches( poses, theirs, pushes ) {

	const found = [];
	LIMBS.forEach( ( part, p ) => {

		const o = TURNED[ part ] * 4, own = [];
		for ( let i = OVER; i < poses.length - OVER; i ++ ) {

			const by = turnedBy( poses[ i - OVER ], poses[ i ], poses[ i + OVER ], o, OVER * STEP );
			if ( by <= TWITCH ) continue;
			let his = 0;
			for ( let k = Math.max( i - HIS, 0 ); k <= Math.min( i + HIS, theirs.length - 1 ); k ++ ) his = Math.max( his, pushes( theirs[ k ][ 0 ], theirs[ k ][ 1 ], p ) * theirs[ k ][ 2 ] ** 2 );
			if ( by - his > TWITCH ) own.push( { by: by - his, part, i, t: i * STEP } );

		}
		// (the top of each)
		for ( const e of own.sort( ( a, b ) => b.by - a.by ) ) if ( ! found.some( ( f ) => f.part === part && Math.abs( f.i - e.i ) < ONE ) ) found.push( e );

	} );
	return found.sort( ( a, b ) => b.by - a.by );

}

/** How much more the speed of a joint changes in a step than the captured person's does in a frame about then (m/s), at the most, whose and
 * when. `gains`: that of each joint, step by step; `theirs`: as `twitches` has it. */
function jumps( gains, theirs, him, leg ) {

	let worst = [ 0, '', 0 ];
	const his = theirs.map( ( [ frame, mirrored, quicker ] ) => him.stops( frame, mirrored ).map( ( by ) => by * quicker * leg ) );
	gains.forEach( ( own, i ) => own?.forEach( ( by, j ) => {

		if ( by <= worst[ 0 ] ) return;
		let captured = 0;
		for ( let k = Math.max( i - HIS, 0 ); k <= Math.min( i + HIS, his.length - 1 ); k ++ ) captured = Math.max( captured, his[ k ][ j ] );
		if ( by - captured > worst[ 0 ] ) worst = [ by - captured, JOINTS[ j ], i * STEP ];

	} ) );
	return worst;

}

/** How much more suddenly a body goes (legs/s²) and turns (rad/s²) than the captured one does about then, at the most, and when. `ways`: where
 * it is and how it faces at each step (m, rad), `theirs`: as `twitches` has it. */
function shoves( ways, theirs, { root, stretch, stretches, fps }, leg ) {

	const worst = { way: [ 0, '', 0 ], turn: [ 0, '', 0 ] }, pushed = ( at, i, d, dt ) => [ Math.hypot( at( i + d, 0 ) - 2 * at( i, 0 ) + at( i - d, 0 ), at( i + d, 1 ) - 2 * at( i, 1 ) + at( i - d, 1 ) ) / dt / dt, Math.abs( wrap( at( i + d, 2 ) - 2 * at( i, 2 ) + at( i - d, 2 ) ) ) / dt / dt ];
	const his = theirs.map( ( [ frame, , quicker ] ) => {

		const { start, count } = stretches[ stretch[ frame ] ], f = Math.min( Math.max( frame, start + 1 ), start + count - 2 );
		return pushed( ( f, k ) => root[ f * 3 + k ], f, 1, 1 / fps ).map( ( by ) => by * quicker ** 2 );

	} );
	for ( let i = OVER; i < ways.length - OVER; i ++ ) pushed( ( i, k ) => ways[ i ][ k ], i, OVER, OVER * STEP ).forEach( ( by, k ) => {

		let own = 0;
		for ( let n = Math.max( i - HIS, 0 ); n <= Math.min( i + HIS, his.length - 1 ); n ++ ) own = Math.max( own, his[ n ][ k ] );
		const more = by / ( k ? 1 : leg ) - own, kind = k ? 'turn' : 'way';
		if ( more > worst[ kind ][ 0 ] ) worst[ kind ] = [ more, '', i * STEP ];

	} );
	return worst;

}

/** The most times within a second that what is shown passes to another moment of the library, and from when on. */
function changes( shows ) {

	const at = shows.flatMap( ( [ frame, mirrored ], i ) => i && ( mirrored !== shows[ i - 1 ][ 1 ] || Math.abs( frame - shows[ i - 1 ][ 0 ] ) > ON_BY ) ? [ i * STEP ] : [] );
	return at.reduce( ( most, from ) => {

		const times = at.filter( ( t ) => t >= from && t < from + 1 ).length;
		return times > most[ 0 ] ? [ times, '', from ] : most;

	}, [ 0, '', 0 ] );

}

// ---- going down for something
/** the seconds before it has hold of it, or lets go of it, that are looked at; the least that is going down for it, and that he is taken to
 * go down (legs) */
const COMES = 3, DOWN = 0.2, LEAST = 0.05;

/** How much further on its way down a body's head is than the captured person's on his (legs), at the most, and when, as it takes something
 * up and as it lays it. `heads`: how high its own is at each step, and his (legs); `has`: whether it has hold of it. */
function stoops( heads, has ) {

	let worst = [ 0, '', 0 ];
	for ( const [ what, at ] of [ [ 'taking it up', has.indexOf( true ) ], [ 'laying it', has.lastIndexOf( true ) ] ] ) {

		if ( at < 1 ) continue;
		const from = Math.max( at - Math.round( COMES / STEP ), 0 ), way = heads.slice( from, at + 1 ), [ top, his ] = [ 0, 1 ].map( ( k ) => Math.max( ...way.map( ( h ) => h[ k ] ) ) ), goes = top - way.at( - 1 )[ 0 ], theirs = Math.max( his - way.at( - 1 )[ 1 ], LEAST );
		if ( goes > DOWN ) way.forEach( ( [ own, captured ], i ) => {

			const by = top - own - ( his - captured ) / theirs * goes;
			if ( by > worst[ 0 ] ) worst = [ by, what, ( from + i ) * STEP ];

		} );

	}
	return worst;

}

// ---- a hand held elsewhere
/** the seconds together that is looked at: an arm that makes way for the body, or lets go of something, is back sooner */
const LONG = 2;

/** The furthest a hand is from where his is in all of that time, by the mean (legs), and when. `off`: at each step, by hand, how far; null
 * where it is at something. */
function strays( off ) {

	const n = Math.round( LONG / STEP );
	let worst = [ 0, '', 0 ];
	[ 'left hand', 'right hand' ].forEach( ( part, i ) => {

		let sum = 0, many = 0;
		off.forEach( ( both, at ) => {

			if ( both[ i ] === null ) return void ( sum = many = 0 );
			sum += both[ i ];
			if ( ++ many > n ) sum -= off[ at - n ][ i ];
			if ( many >= n && sum / n > worst[ 0 ] ) worst = [ sum / n, part, at * STEP ];

		} );

	} );
	return worst;

}

// ---- the plays
/** The plays there are, by name: what each shows. */
const playsOf = ( { motions, further } ) => Object.fromEntries( [
	...new Set( [ ...waysOf( motions ), ...waysOf( further ) ] ),
].flatMap( ( way ) => {

	const shows = { ...SHOWN, way, stays: fells( further.library, way ) ? LAIN : SHOWN.stays };
	return [ [ way, shows ], ...SLOPES.includes( way ) ? [ [ `slope ${ way }`, { ...shows, ground: ( x, z ) => x * RISES[ 0 ] + z * RISES[ 1 ] } ] ] : [] ];

} ).concat( Object.keys( THINGS ).map( ( holds ) => [ holds, { ...SHOWN, holds } ] ), actsOf( further.library ).flatMap( ( act ) => {

	// (each of its captures, and of both who do it the one and the other)
	const n = further.library.acts.filter( ( { name } ) => name === act ).length;
	return Array.from( { length: n * 2 }, ( _, i ) => [ `two ${ act } ${ ( i >> 1 ) + 1 }${ i % 2 ? 'b' : 'a' }`, { ...SHOWN, act, side: i % 2, pick: ( ( i >> 1 ) + 0.5 ) / n } ] );

} ) ) );
/** whether a play is one of those a name asks for */
const isOf = ( play, name ) => play === name || play.startsWith( `${ name } ` ) && name.startsWith( 'two ' );
/** who does with each what two do together */
const WITH = { man: 'woman', woman: 'boy', boy: 'man' };
/** which of the figures plays one where not all do */
const oneOf = ( name ) => Object.keys( FIGURES )[ [ ...name ].reduce( ( sum, c ) => sum + c.charCodeAt( 0 ), 0 ) % Object.keys( FIGURES ).length ];

/** Something two do together as one of them (`side`) does it, for `look`; and what lies between the two. */
class Paired {

	constructor( Body, figure, other, { act, side, pick } ) {

		const two = side ? [ other, figure ] : [ figure, other ], bodies = two.map( ( { further, body } ) => new Body( further, body ) );
		Object.assign( this, { two, side, bodies, performer: bodies[ side ], play: new TogetherPlay( bodies, act, pick ), load: null, asked: 0 } );

	}

	get steps() {

		return this.play.steps;

	}

	get over() {

		return this.play.over;

	}

	step() {

		const { together } = this.play;
		this.play.step();
		if ( this.play.asks && ! together.begun ) this.asked += STEP;

	}

	/** what the two are to each other in the pose that was shown last, their figures posed: how far the hands that are to be at the other are
	 * from him, how deep the one is in the other, and how far off where the act has them they are from each other (legs) */
	between() {

		const { two, bodies, play: { together, asks } } = this, far = ( asks ? together.touching : [] ).map( ( { by, hand, part } ) => [ two[ by ].from( `${ [ 'left', 'right' ][ hand ] } hand`, two[ 1 - by ], BESIDE[ part ] ), `${ [ 'left', 'right' ][ hand ] } hand at the other's ${ BODY[ part ] }` ] );
		const off = asks ? together.astray : 0, leg = ( bodies[ 0 ].body.leg + bodies[ 1 ].body.leg ) / 2;
		return { far: far.sort( ( a, b ) => b[ 0 ] - a[ 0 ] )[ 0 ] ?? [ 0, '' ], into: two[ 0 ].inOther( two[ 1 ] ), off: [ off / leg, '' ] };

	}

}

/** the parts of a figure (figures.mjs), in the order of packages/motion Volume.ts `PARTS` */
const BODY = [ 'pelvis', 'waist', 'chest', 'neck', 'head', ...[ 'left', 'right' ].flatMap( ( s ) => [ 'upper arm', 'forearm', 'hand', 'thigh', 'shin', 'foot' ].map( ( part ) => `${ s } ${ part }` ) ) ];
/** each of them, and those it is joined to: a palm on a shoulder is on whichever of them is under it */
const JOINED = [ [ 0, 1 ], [ 1, 2 ], [ 2, 3 ], [ 3, 4 ], ...[ 5, 11 ].flatMap( ( arm ) => [ [ 2, arm ], [ 3, arm ], [ arm, arm + 1 ], [ arm + 1, arm + 2 ], [ 0, arm + 3 ], [ arm + 3, arm + 4 ], [ arm + 4, arm + 5 ] ] ) ];
const BESIDE = BODY.map( ( _, i ) => [ i, ...JOINED.filter( ( pair ) => pair.includes( i ) ).map( ( [ a, b ] ) => a === i ? b : a ) ].map( ( part ) => BODY[ part ] ) );
const HANDS = [ J.leftHand, J.rightHand ], people = new WeakMap(), pushed = new WeakMap(), FEET = [ 'left foot', 'right foot' ], TRUNK = [ 'pelvis', 'waist', 'chest' ];

/** What a play of a figure reads; null where its thing is too wide for it. */
function look( figure, showing, Body = Performer, other = null ) {

	const { motions, further, body } = figure, two = showing.act !== undefined, choice = two ? further : shownBy( showing.way, motions, further ), play = two ? new Paired( Body, figure, other, showing ) : new MotionPlay( new Body( choice, body ), showing ), { performer } = play, { library } = choice, { leg } = body, { ground: level } = showing, seen = new Seen( STEP, body );
	if ( play.load && ! fits( play.load, leg ) ) return null;
	if ( ! people.has( library ) ) people.set( library, himOf( library ) );
	if ( ! pushed.has( library ) ) pushed.set( library, pushesOf( library ) );
	const him = people.get( library ), goes = [], gains = [], theirs = [], poses = [], shows = [], ways = [], asked = [], heads = [], has = [], off = [], own = [ 0, 0, 0 ], stands = [ false, false ], still = [ false, false ];
	// (who is asked to lie, or for what leaves him lying)
	const lies = ! two && ( showing.way === 'lie' || fells( library, showing.way ) );
	const r = { high: [ 0, '', 0 ], stirs: [ 0, '', 0 ], airy: [ 0, '', 0 ], down: [ 0, '', 0 ], begins: [ 0, '', 0 ], apart: [ 0, '', 0 ], into: [ 0, '', 0 ], astray: [ 0, '', 0 ], seconds: play.length, poses: 0, itself: 0, inThing: 0, deep: [ 0, '', 0 ], thing: [ 0, '', 0 ], sunk: [ 0, '', 0 ], sat: [ 0, '', 0 ], gripped: 0, grip: [ 0, '', 0 ], jerk: [ 0, '', 0 ], wrung: [ 0, '', 0 ], rolled: [ 0, '', 0 ], bent: [ 0, '', 0 ], stands: 0, hovers: 0, on: 0, slips: 0, over: [ 0, '', 0 ], slip: [ 0, '', 0 ] };
	const keep = ( rule, [ by, what ], t ) => {

		if ( by > r[ rule ][ 0 ] ) r[ rule ] = [ by, what, t ];

	};
	let went = null;
	const ups = [];
	for ( let n = 0; two ? ! play.over : n < play.length / STEP; n ++ ) {

		play.step();
		const { shown } = performer, t = play.steps * STEP;
		seen.read( shown );
		gains.push( seen.rate && went && EVERY_JOINT.map( ( j ) => apart( seen.rate, went, j * 3 ) ) );
		went = seen.rate;
		keep( 'jerk', [ seen.jerk[ 0 ] * leg / GROWN, seen.jerk[ 1 ] ], t );
		for ( const rule of [ 'wrung', 'rolled', 'bent' ] ) keep( rule, [ seen[ rule ], '' ], t );
		poses.push( facing( shown.turns, shown.place.turn ) );
		shows.push( [ shown.moment.frame, shown.moment.mirrored, performer.quicker ] );
		ways.push( [ shown.place.x, shown.place.z, shown.place.turn ] );
		if ( ! two ) asked.push( play.place( t, 0, [ 0, 0 ] ) );
		heads.push( [ shown.places[ J.head * 3 + 1 ] / leg, him.high( shown.moment.frame ) ] );
		has.push( shown.held );
		const his = him.hands( Math.floor( shown.moment.frame ), shown.moment.mirrored );
		off.push( HANDS.map( ( j, i ) => {

			const { freed, hands: { single, near } } = performer;
			if ( freed[ i ] < 1 && ( ! single || ! shown.held || performer.share[ i ] || near[ i ] ) ) return null;
			return Math.hypot( ...his[ i ].map( ( x, k ) => ( shown.places[ j * 3 + k ] - shown.places[ k ] ) / leg - x ) );

		} ) );
		if ( seen.rate ) {

			goes.push( Object.values( POINTS ).map( ( j ) => Math.hypot( seen.rate[ j * 3 ], seen.rate[ j * 3 + 1 ], seen.rate[ j * 3 + 2 ] ) / leg ) );
			theirs.push( him.goes( shown.moment.frame, shown.moment.mirrored ).map( ( v ) => v * performer.quicker ) );

		}
		const lying = lies && t > play.off - LYING && t < play.off;
		if ( lying ) {

			keep( 'high', [ shown.places[ J.chest * 3 + 1 ] / leg, '' ], t );
			EVERY_JOINT.forEach( ( j ) => keep( 'stirs', [ Math.hypot( ...seen.rate.subarray( j * 3, j * 3 + 3 ) ), JOINTS[ j ] ], t ) );

		}
		// (at the end: as high as he is within the last second, since hips sink between two steps)
		if ( lies ) {

			ups.push( shown.places[ 1 ] / leg );
			r.down = [ Math.max( STANDS - Math.max( ...ups.slice( - 1 / STEP ) ), 0 ), '', t ];

		}
		FEET.forEach( ( part, i ) => {

			const { frame, mirrored } = shown.moment, { over, goes } = seen.foot( i, level );
			stands[ i ] = ( library.contact[ frame ] >> ( mirrored ? 1 - i : i ) & 1 ) === 1;
			still[ i ] = goes < STILL;
			if ( ! stands[ i ] || over > ON ) return;
			r.on ++;
			if ( goes > SLIP ) r.slips ++;
			keep( 'slip', [ goes, part ], t );

		} );
		if ( n % EVERY ) continue;
		figure.pose( shown );
		if ( two ) {

			other.pose( play.bodies[ 1 - play.side ].shown );
			const { far, into, off } = play.between();
			keep( 'apart', far, t );
			keep( 'into', into, t );
			keep( 'astray', off, t );

		}
		FEET.forEach( ( part, i ) => {

			if ( ! stands[ i ] ) return;
			const over = figure.over( part, level );
			r.stands ++;
			if ( over < HIGH || ! still[ i ] ) return;
			r.hovers ++;
			keep( 'over', [ over, part ], t );

		} );
		if ( lying ) keep( 'airy', [ Math.min( ...TRUNK.map( ( part ) => figure.over( part, level ) ) ), '' ], t );
		const itself = figure.inItself(), thing = shown.load ? figure.inThing( shown.load, shown.at, shown.turned ) : own, ground = figure.inGround( level );
		r.poses ++;
		if ( itself[ 0 ] > SEEN ) r.itself ++;
		if ( thing[ 0 ] > SEEN ) r.inThing ++;
		keep( 'deep', itself, t );
		keep( 'thing', thing, t );
		if ( shown.load && shown.held && ! shown.load.open && ! shown.load.handle ) {

			const grip = figure.inThing( shown.load, shown.at, shown.turned, true );
			if ( grip[ 0 ] > SEEN ) r.gripped ++;
			keep( 'grip', grip, t );

		}
		keep( /pelvis|waist|chest|thigh/.test( ground[ 1 ] ) ? 'sat' : 'sunk', ground, t );

	}
	r.starts = starts( goes, theirs );
	r.changes = changes( shows );
	r.shoved = shoves( ways, shows, library, leg );
	if ( two ) Object.assign( r, { seconds: play.steps * STEP, begins: [ play.play.together.begun ? play.asked : Infinity, '', 0 ], halts: [ 0, 0 ], hastes: [ 0, 0 ] } );
	else [ r.halts, r.hastes ] = [ halts, hastes ].map( ( off ) => off( ways, asked, STEP, leg ) );
	// (an act takes a body where it goes, not where it is sent)
	if ( library.through[ library.ways.indexOf( showing.way ) ] ) r.halts[ 0 ] = r.hastes[ 0 ] = 0;
	r.jump = jumps( gains, shows, him, leg );
	r.stoops = stoops( heads, has );
	r.strays = strays( off );
	const all = twitches( poses, shows, pushed.get( library ) );
	r.legs = all.filter( ( { part } ) => /thigh|shin/.test( part ) );
	r.arms = all.filter( ( { part } ) => ! /thigh|shin/.test( part ) );
	return r;

}

/** How often something comes, a minute. (Of a play too short for one more or less of it to be told from a rate, by as much less as one is.) */
const rate = ( n, seconds ) => Math.max( n - Math.max( 1 - seconds / WHOLE, 0 ), 0 ) / seconds * 60;
const often = ( found, seconds ) => [ rate( found.length, seconds ), found[ 0 ]?.part ?? '', found[ 0 ]?.t ?? 0 ];
const hardest = ( [ first ] ) => [ first?.by ?? 0, first?.part ?? '', first?.t ?? 0 ];
const RULES = {
	'share of poses in itself': [ ( r ) => [ r.itself / r.poses, ...r.deep.slice( 1 ) ], THROUGH ],
	'in itself (m)': [ ( r ) => r.deep, DEEP ],
	'share of poses in what it holds': [ ( r ) => [ r.inThing / r.poses, ...r.thing.slice( 1 ) ], THROUGH ],
	'in what it holds (m)': [ ( r ) => r.thing, DEEP ],
	'share of poses with a hand in what it holds': [ ( r ) => [ r.gripped / r.poses, ...r.grip.slice( 1 ) ], GRIPS ],
	'a hand in what it holds (m)': [ ( r ) => r.grip, GRIPPED ],
	'in the ground (m)': [ ( r ) => r.sunk, SUNK ],
	'its trunk in the ground (m)': [ ( r ) => r.sat, SAT ],
	'share of a standing foot over the ground': [ ( r ) => [ r.hovers / Math.max( r.stands, 1 ), ...r.over.slice( 1 ) ], HOVERING ],
	'share of a standing foot slipping': [ ( r ) => [ r.slips / Math.max( r.on, 1 ), ...r.slip.slice( 1 ) ], SLIPPING ],
	'a sudden start (legs a second)': [ ( r ) => r.starts.length ? [ r.starts[ 0 ].by, r.starts[ 0 ].part, r.starts[ 0 ].t ] : [ 0, '', 0 ], SUDDEN ],
	'sudden starts a minute': [ ( r ) => [ rate( r.starts.length, r.seconds ), '', 0 ], OFTEN ],
	'twitches of its legs a minute': [ ( r ) => often( r.legs, r.seconds ), LEGS ],
	'twitches of its arms, its trunk and its head a minute': [ ( r ) => often( r.arms, r.seconds ), ARMS ],
	'a twitch of its legs (rad/s²)': [ ( r ) => hardest( r.legs ), HARD.legs ],
	'a twitch of its arms, its trunk or its head (rad/s²)': [ ( r ) => hardest( r.arms ), HARD.arms ],
	'the whole of it shoved (legs/s²)': [ ( r ) => r.shoved.way, SHOVED ],
	'the whole of it turned at once (rad/s²)': [ ( r ) => r.shoved.turn, SPUN ],
	'passing to another moment, times within a second': [ ( r ) => r.changes, CHANGES ],
	'slower on its way than it is sent on (share)': [ ( r ) => [ r.halts[ 0 ], '', r.halts[ 1 ] ], HALTS ],
	'quicker on its way than it is sent on (share)': [ ( r ) => [ r.hastes[ 0 ], '', r.hastes[ 1 ] ], HASTES ],
	'going down ahead of the captured one (legs)': [ ( r ) => r.stoops, AHEAD ],
	'a hand from where the captured one has his (legs)': [ ( r ) => r.strays, AFIELD ],
	'its chest over the ground though it is to lie (legs)': [ ( r ) => r.high, LOW ],
	'a joint going as it lies (m/s)': [ ( r ) => r.stirs, STIRS ],
	'its trunk over the ground as it lies (m)': [ ( r ) => r.airy, AIRY ],
	'its hips under a standing one\'s at the end (legs)': [ ( r ) => r.down, 0 ],
	'jump of a joint\'s speed (m/s)': [ ( r ) => r.jump, JUMP ],
	'jerk of a joint (rad/s)': [ ( r ) => r.jerk, JERK ],
	'a hand wrung (rad)': [ ( r ) => r.wrung, WRUNG ],
	'a forearm turned about itself (rad)': [ ( r ) => r.rolled, ROLLED ],
	'a hand bent (rad)': [ ( r ) => r.bent, BENT ],
	'two begin what they do together after (s)': [ ( r ) => r.begins, BEGINS ],
	'a hand from what it is at of the other (m)': [ ( r ) => r.apart, APART ],
	'in the other (m)': [ ( r ) => r.into, INTO ],
	'two from where they are to be from each other (legs)': [ ( r ) => r.astray, ASTRAY ],
};
const told = ( [ by, what, t ] ) => `${ by.toFixed( 3 ) }${ what || t ? ` (${ [ what, t ? `${ t.toFixed( 1 ) } s` : '' ].filter( Boolean ).join( ', ' ) })` : '' }`;
const judge = ( r ) => Object.entries( RULES ).filter( ( [ , [ of, limit ] ] ) => ! ( of( r )[ 0 ] <= limit ) ).map( ( [ rule, [ of, limit ] ] ) => `${ rule }: ${ told( of( r ) ) }, at most ${ limit }` );

// ---- the planted faults (faults.mjs)
const Unfeeling = bodyWith( ( hands, { touches } ) => touches.ask = nothing );
const higher = ( by ) => bodyWith( ( hands, { shown } ) => after( shown, 'see', () => {

	for ( let j = 0; j < COUNT; j ++ ) shown.places[ j * 3 + 1 ] += by;

} ) );
/** It does not see what a capture costs to leave. */
class Blind extends Performer {

	constructor( { library }, body ) {

		super( new MotionChoice( Object.create( library, { leaving: { value: library.leaving.map( () => 0 ) } } ) ), body );

	}

}
/** Its hands come to what it takes up, and the body with them, sooner than the captured ones, by so many of their frames. */
const early = ( frames ) => bodyWith( ( hands ) => {

	const wish = hands.wish.bind( hands );
	hands.wish = ( dt, by, ground ) => wish( dt, { ...by, near: ( on ) => by.near( on + frames ) }, ground );

} );
/** It is asked for another way than the one it is asked for: `other( that, how many seconds ago it was first asked for more than going )`. */
const askedFor = ( other ) => class extends Performer {

	soFar = 0;

	step( dt, intent, ground ) {

		if ( intent.way !== 'free' || this.soFar ) this.soFar += dt;
		super.step( dt, { ...intent, way: other( intent.way, this.soFar ) }, ground );

	}

};
/** Two who do something together of whom `change( the act )` has been at what they share. */
const pairWith = ( change ) => class extends Performer {

	step( dt, intent, ground ) {

		if ( intent.with && ! intent.with.faulty ) change( intent.with );
		if ( intent.with ) intent.with.faulty = true;
		super.step( dt, intent, ground );

	}

};
const FAULTS = [
	[ 'not feeling itself', 'woman', 'swing', Unfeeling, /share of poses in itself/ ],
	[ 'a hand taking hold inside what it holds', 'man', 'over', bodyWith( ( hands ) => {

		const side = hands.onSide.bind( hands );
		hands.onSide = ( spot, ...at ) => {

			side( spot, ...at );
			for ( let k = 0; k < 3; k ++ ) spot.on[ k ] *= 0.7;

		};

	} ), /share of poses with a hand in what it holds/ ],
	[ 'not feeling what it holds', 'woman', 'shared', Through, /share of poses in what it holds/ ],
	[ 'lower than it stands', 'woman', 'free', higher( - 0.15 ), /in the ground/ ],
	[ 'higher than it stands', 'man', 'free', higher( 0.05 ), /standing foot over/ ],
	[ 'its feet as the capture has them', 'man', 'free', Loose, /standing foot slipping/ ],
	[ 'passing from one moment to another at once', 'woman', 'over', Cut, /a sudden start/ ],
	[ 'passing from one moment to another in a fifth of the time', 'woman', 'saw', bodyWith( ( hands, { inertia } ) => {

		const pass = inertia.pass.bind( inertia );
		inertia.pass = ( was, wasRates, is, isRates, quick ) => pass( was, wasRates, is, isRates, quick * 5 );

	} ), /twitches of its arms/ ],
	[ 'going at once as the one does whom it passes to', 'woman', 'run', Shoved, /the whole of it shoved/ ],
	[ 'turning at once as the one does whom it passes to', 'boy', 'dance', Shoved, /the whole of it turned at once/ ],
	[ 'leaving a moment for another by which it would not set off either', 'boy', 'push', bodyWith( ( hands, body ) => {

		const look = body.look.bind( body );
		body.look = ( ...a ) => {

			const { stalled } = body;
			body.stalled = 0;
			look( ...a );
			body.stalled = stalled;
			body.late += stalled * 0.4;

		};

	} ), /another moment, times within a second/ ],
	[ 'blind to what a capture costs to leave', 'woman', 'storm', Blind, /slower on its way/ ],
	[ 'going down before the captured one does', 'woman', 'log', early( 20 ), /going down ahead/ ],
	[ 'its thumb back along what it carries', 'man', 'axe', bodyWith( ( hands ) => Object.defineProperty( hands, 'points', { get: () => - 1, set: nothing } ) ), /a hand from where the captured/ ],
	[ 'a hand turned over', 'woman', 'reach', twisted( J.rightHand, 0, () => Math.PI / 2 ), /wrung/ ],
	[ 'hands that are not brought to each other', 'man', 'two greet 1a', pairWith( ( together ) => together.reaches = ( body, early, ground, at, share ) => share.fill( 0 ) ), /a hand from what it is at/ ],
	[ 'one who is late', 'woman', 'two pull 3a', pairWith( ( together ) => after( together, 'goes', ( body ) => {

		if ( together.begun && body === together.bodies[ 0 ] && ! ( together.lost > 0.5 ) ) together.clocks[ 0 ] -= STEP, together.lost = ( together.lost ?? 0 ) + STEP;

	} ) ), /a hand from what it is at|from where they are to be/ ],
	[ 'nearer to each other than the act has them, and not keeping out of each other', 'man', 'two console 1a', pairWith( ( together ) => {

		const placeOf = together.placeOf.bind( together );
		together.beside = () => null;
		together.placeOf = ( who, ...a ) => {

			const mate = placeOf( 1 - who, ...a.slice( 0, 4 ), { x: 0, z: 0, turn: 0 } ), own = placeOf( who, ...a );
			own.x += ( mate.x - own.x ) * 0.4;
			own.z += ( mate.z - own.z ) * 0.4;
			return own;

		};

	} ), /in the other/ ],
	[ 'not brought to where the act has them', 'man', 'two raise 1a', pairWith( ( together ) => {

		const { at } = together;
		together.at = ( ...a ) => {

			const part = at.apply( together, a );
			return part && { ...part, soon: 1e6 };

		};

	} ), /from where they are to be/ ],
	[ 'falling anew where it lies', 'man', 'fall', bodyWith( ( hands, body ) => Object.defineProperty( body, 'felled', { get: () => false, set: nothing } ) ), /a joint going as it lies/ ],
	[ 'sitting up where it is to lie', 'boy', 'fall', askedFor( ( way, soFar ) => soFar > 6 && way === 'fall' ? 'sit' : way ), /its chest over the ground/ ],
	[ 'not getting up', 'woman', 'fall', askedFor( ( way, soFar ) => soFar > 0 ? 'fall' : way ), /its hips under a standing one's/ ],
	[ 'a hand that stirs as it lies', 'boy', 'collapse', bodyWith( ( hands, { shown } ) => {

		let n = 0;
		after( shown, 'see', () => shown.places[ J.leftHand * 3 ] += 0.02 * Math.sin( n ++ ) );

	} ), /a joint going as it lies/ ],
	[ 'lying over the ground', 'man', 'collapse', higher( 0.08 ), /its trunk over the ground/ ],
	[ 'not leaning with the slope it lies on', 'man', 'slope fall', bodyWith( ( hands, { shown } ) => Object.defineProperty( shown, 'leans', { value: [ 0, 0, 0, 1 ] } ) ), /in the ground/ ],
	[ 'a hand bent back', 'boy', 'tap', twisted( J.leftHand, 2, () => 1.9 ), /a hand bent/ ],
];

// ---- a thread of its own, or the command
/** fewer plays than this are played by one thread */
const ALONE = 12;
let opened = null;
const loaded = new Map();
/** A figure, loaded once. */
async function figureOf( name ) {

	opened ??= await openFigures();
	if ( ! loaded.has( name ) ) loaded.set( name, await opened.load( FIGURES[ name ] ) );
	return loaded.get( name );

}

/** What a play by its name reads. */
async function played( figure, who, name, Body ) {

	const showing = playsOf( figure )[ name ];
	if ( ! showing ) throw new Error( `${ who } does not play ${ name }` );
	// (each goes as fast as people of their age do)
	return look( figure, { ...showing, sex: figure.person.sex, years: figure.person.age }, Body, showing.act === undefined ? null : await figureOf( WITH[ who ] ) );

}

if ( ! isMainThread ) parentPort.on( 'message', async ( { id, who, name } ) => {

	const figure = await figureOf( who );
	parentPort.postMessage( { id, r: await played( figure, who, name ) } );

} );
else {

	const args = process.argv.slice( 2 ), only = args.find( ( a ) => ! a.startsWith( '--' ) )?.split( ',' ), all = args.includes( '--all' ), table = args.includes( '--table' );
	const usage = ( why ) => {

		console.error( `verify-moves: ${ why }` );
		process.exit( 2 );

	};
	const odd = args.filter( ( a ) => a.startsWith( '--' ) && ! [ '--all', '--table', '--faults' ].includes( a ) );
	if ( odd.length ) usage( `unknown ${ odd.join( ', ' ) } (node tools/motion/verify-moves.mjs --help)` );
	if ( ! existsSync( path.join( ROOT, 'public/characters/motions/man.motion' ) ) ) usage( 'the motion libraries are missing; fetch the assets (node tools/repo/assets.mjs pull)' );
	const plays = Object.keys( playsOf( await figureOf( 'man' ) ) ), unknown = only?.filter( ( name ) => ! plays.some( ( play ) => isOf( play, name ) ) ) ?? [];
	if ( unknown.length ) usage( `no way of moving and no thing is called ${ unknown.join( ', ' ) }; there are ${ [ ...new Set( plays.map( ( play ) => play.replace( / \d+[ab]$/, '' ) ) ) ].join( ', ' ) }` );
	const jobs = plays.filter( ( name ) => ! only || only.some( ( asked ) => isOf( name, asked ) ) ).flatMap( ( name ) => ( all ? Object.keys( FIGURES ) : [ oneOf( name ) ] ).map( ( who ) => ( { who, name } ) ) ), results = new Array( jobs.length );

	// (each thread reads the figures for itself, in some seconds: for a few plays one is soonest done)
	const threads = jobs.length < ALONE ? 1 : Math.min( Math.max( Math.floor( availableParallelism() / 2 ), 1 ), all ? 6 : 4 );
	if ( threads > 1 ) {

		let next = 0;
		await Promise.all( Array.from( { length: threads }, () => new Promise( ( resolve, reject ) => {

			const worker = new Worker( fileURLToPath( import.meta.url ) ), give = () => {

				if ( next < jobs.length ) worker.postMessage( { id: next, ...jobs[ next ++ ] } );
				else resolve( worker.terminate() );

			};
			worker.on( 'message', ( { id, r } ) => {

				results[ id ] = r;
				give();

			} );
			worker.on( 'error', reject );
			give();

		} ) ) );

	} else for ( const [ i, { who, name } ] of jobs.entries() ) {

		results[ i ] = await played( await figureOf( who ), who, name );

	}

	const broken = [], worst = new Map();
	let poses = 0, through = 0, twitched = 0, seconds = 0;
	jobs.forEach( ( { who, name }, i ) => {

		const r = results[ i ];
		if ( ! r ) return;
		poses += r.poses;
		through += r.itself;
		twitched += r.legs.length + r.arms.length;
		seconds += r.seconds;
		broken.push( ...judge( r ).map( ( said ) => `the ${ who }, ${ name }: ${ said }` ) );
		for ( const [ rule, [ of ] ] of Object.entries( RULES ) ) if ( ! ( of( r )[ 0 ] <= ( worst.get( rule )?.[ 0 ] ?? - 1 ) ) ) worst.set( rule, [ of( r )[ 0 ], `${ who }, ${ name }: ${ told( of( r ) ) }` ] );
		if ( table ) console.log( [ `${ who } ${ name }`.padEnd( 18 ), ...Object.entries( RULES ).map( ( [ rule, [ of ] ] ) => `${ rule } ${ told( of( r ) ) }` ) ].join( ' | ' ) );

	} );
	assert.equal( broken.join( '\n' ), '', 'every play moves as a person\'s body can' );
	// (the plays that were asked for alone are not all of them)
	assert.ok( only || through / poses <= ALL_THROUGH, `a part of the body is in another in ${ ( through / poses * 100 ).toFixed( 2 ) } % of the poses of all plays, at most ${ ALL_THROUGH * 100 }` );
	assert.ok( only || twitched / seconds * 60 <= ALL_TWITCH, `the bodies of all plays twitch ${ ( twitched / seconds * 60 ).toFixed( 1 ) } times a minute, at most ${ ALL_TWITCH }` );
	if ( args.includes( '--faults' ) ) for ( const [ fault, who, name, Body, message ] of FAULTS ) {

		const figure = await figureOf( who ), said = judge( await played( figure, who, name, Body ) );
		if ( table ) console.log( `the ${ who }, ${ name }, ${ fault }: ${ said.join( '; ' ) || 'none' }` );
		assert.ok( said.some( ( s ) => message.test( s ) ), `the ${ who }, ${ name }, ${ fault }, must break the rule ${ message }, and breaks: ${ said.join( '; ' ) || 'none' }` );

	}
	await opened.close();
	console.log( `verify-moves: ${ results.filter( Boolean ).length } plays, ${ poses } poses, ${ ( through / poses * 100 ).toFixed( 2 ) } % of them with a part of the body in another, ${ ( twitched / seconds * 60 ).toFixed( 1 ) } twitches a minute; at worst ${ [ ...worst ].map( ( [ rule, [ , said ] ] ) => `${ rule } ${ said }` ).join( '; ' ) }${ args.includes( '--faults' ) ? `; ${ FAULTS.length } planted faults found` : '' } (${ assertions() } assertions)` );

}
