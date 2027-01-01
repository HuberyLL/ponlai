// Checks that a body's parts can be at things of their own: its legs walk on whatever is done over its hips, and its fingers have the
// shape that was captured or is asked for. No browser.
//
// A grown man, a grown woman and a boy (FIGURES) walk twelve metres, with nothing asked of them and with each of ACTS done on
// the way, over the hips alone (packages/motion/Above.ts); begin each standing and are then sent off in the middle of it; and stand with each
// shape of a hand (packages/motion/Shapes.ts), one hand after the other. The check holds that
// - its legs go as the captured ones do that they follow, no further off than without it but for LEGS; it is where it would be
//   without it, to STRAYS; and while it lasts it goes just the same whatever it is that is done, to SAME;
// - what is done is done as the captured one does it: the hands, seen from the chest, are at most ARMS from where his are, by the
//   mean, and the chest at most LEANS from how his is turned from the way he goes, which a pelvis that sways with each step would
//   not leave;
// - nothing jumps as it begins, ends or gives way to another, within ON seconds of that: the speed of a joint changes in a frame by
//   at most JUMP more than that of the captured one's hands does about then, who may strike, and how fast it turns by at most JERK;
// - who is sent off in the middle of it goes on with it from the moment he is at, to SKIPS frames, and is on his way within GOES
//   seconds;
// - a finger is bent as the shape says, to WELL, on the bones that are drawn, and leans aside from how it lies flat as that says,
//   and is as the capture has it where its fingers were captured, to SHOWN; the other hand stays as it was, to STILL; and no finger is turned harder
//   than HARD as one shape gives way to another;
// - what a hand holds it holds as it does when no shape is asked for, to HELD.
//
// What it measures today is in its output; the limits stand about a half over that. `--faults` plants a body that breaks each of the
// rules it can be told from outside to break (FAULTS), and each must fail its rule.
//
// Run it after a change to packages/motion/ or to the motion libraries (tools/motion/README.md).
//
// Usage:
//   node tools/motion/verify-parts.mjs [--table] [--faults]
//
// Options:
//   --table    prints every measure of each figure and act
//   --faults   its planted faults too: they prove the check
//
// Output: one line on stdout with the worst of each measure and the count of assertions made; a failed assertion's message and stack on
// stderr.
//
// GPU lock and browser: neither. Cost: some seconds, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown); 2 bad usage, or the assets are missing (fetch them:
// node tools/repo/assets.mjs pull).
import '../kit/help.mjs';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { shownBy } from '../../demos/motions/MotionPlay.ts';
import { THINGS } from '../../demos/motions/things.ts';
import { Performer, HAND_SHAPES } from '../../packages/motion/index.ts';
import { ALONG, ASIDE, BENDS, BONES, FINGERS_A_HAND, SHAPE, TOLD, shaped } from '../../packages/motion/Fingers.ts';
import { newPose } from '../../packages/motion/Library.ts';
import { AHEAD } from '../../packages/motion/Shown.ts';
import { COUNT, J, chain } from '../../packages/motion/Skeleton.ts';
import { from, seenFrom, toVector } from '../../packages/motion/quat.ts';
import { assert, assertions } from '../kit/assert-count.mjs';
import { ROOT } from '../kit/root.mjs';
import { openFigures } from './figures.mjs';
import { Seen } from './seen.mjs';

const FIGURES = { man: 'p10', woman: 'p03', boy: 'cg8' }, DT = 1 / 60, WALK = 1.3, FAR = 12;
/** acts done once and ways that are gone on with */
const ACTS = [ 'spell', 'punch', 'wave', 'salute', 'talk', 'channel' ];
/** legs, m, m; legs, rad; m/s, rad/s in a frame; frames; seconds; rad, rad, rad/s², rad, rad */
const LEGS = 0.01, STRAYS = 0.5, SAME = 0.001, ARMS = 0.12, LEANS = 0.32, JUMP = 3, JERK = 20, SKIPS = 2, GOES = 1.5, WELL = 0.08, STILL = 0.001, HARD = 120, SHOWN = 0.05, HELD = 0.02;
/** when something is asked for, and until when (s); how long it takes to be at it; and when who stands is sent off */
const FROM = 3, UNTIL = 9, ON = 0.7, OFF = 1;
const args = process.argv.slice( 2 ), unknown = args.find( ( a ) => ! [ '--table', '--faults' ].includes( a ) );
if ( unknown !== undefined ) {

	console.error( `verify-parts: ${ unknown } is no option of it (--help)` );
	process.exit( 2 );

}
if ( ! existsSync( path.join( ROOT, 'public/characters/motions/man.motion' ) ) ) {

	console.error( 'verify-parts: public/ has no motion libraries (node tools/repo/assets.mjs pull)' );
	process.exit( 2 );

}
const level = () => 0, figures = await openFigures(), people = Object.fromEntries( await Promise.all( Object.entries( FIGURES ).map( async ( [ who, file ] ) => [ who, await figures.load( file ) ] ) ) );

/** A body stepped for so many seconds by what `ask( s )` adds to standing where it is; `see( performer, s )` after each step. */
function play( figure, way, seconds, ask, see, Body = Performer ) {

	const performer = new Body( shownBy( way, figure.motions, figure.further ), figure.body );
	performer.put( { x: 0, z: 0, turn: 0 }, 'free', 0.35, null, level );
	for ( let k = 1; k * DT < seconds; k ++ ) {

		const s = k * DT;
		performer.step( DT, { way: 'free', by: 'free', load: null, to: { x: 0, z: 0, turn: 0 }, where: ( ahead, out ) => out.fill( 0 ), ...ask( s ) }, level );
		see( performer, s );

	}
	return performer;

}
/** on its way from a second on */
const walks = ( since ) => ( s ) => ( { to: { x: 0, z: s < since ? 0 : FAR, turn: 0 }, where: ( ahead, out ) => {

	out[ 0 ] = 0;
	out[ 1 ] = Math.min( Math.max( s + ahead - since, 0 ) * WALK, FAR );
	return out;

} } );

const _pose = newPose(), _turns = new Float32Array( COUNT * 4 ), _places = new Float32Array( COUNT * 3 ), _v = [ 0, 0, 0 ], _q = new Float64Array( 4 );
const FEET = [ J.leftFoot, J.rightFoot ], PALMS = [ J.leftHand, J.rightHand ], LATE = Math.round( AHEAD / DT );
/** How far a foot of a body is, seen from its hips, from where the captured legs have it that it goes by (legs), at the most of the two; `then`: where in
 * the library those were as this was worked out. */
function treads( { library, shown, body }, then ) {

	library.sample( ...then, _pose );
	_places.fill( 0 );
	chain( _pose.turns, body.offsets, _turns, _places );
	return Math.max( ...FEET.map( ( j ) => Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => ( shown.places[ j * 3 + k ] - shown.places[ k ] ) / body.leg - _places[ j * 3 + k ] ) ) ) );

}
/** Where the hands are, seen from the chest. */
const fromChest = ( turns, places, leg ) => PALMS.map( ( j ) => {

	for ( let k = 0; k < 3; k ++ ) _v[ k ] = ( places[ j * 3 + k ] - places[ J.chest * 3 + k ] ) / leg;
	const out = [ 0, 0, 0 ];
	seenFrom( out, 0, turns, J.chest * 4, _v, 0 );
	return out;

} );

const paths = new Map();
/** What a figure walks like with nothing asked of it: how far its feet are from the captured ones, and where it is, at each step. */
function alone( figure, way ) {

	const library = shownBy( way, figure.motions, figure.further ), key = `${ figure.person.name ?? figure.body.leg } ${ library === figure.motions }`;
	if ( ! paths.has( key ) ) {

		const seen = [], at = [];
		play( figure, way, UNTIL + 3, walks( 1 ), ( performer ) => {

			at.push( [ performer.at, performer.mirrored ] );
			seen.push( [ treads( performer, at[ Math.max( at.length - 1 - LATE, 0 ) ] ), { ...performer.shown.place } ] );

		} );
		paths.set( key, seen );

	}
	return paths.get( key );

}

/** An act done by one who walks. */
function walking( figure, act, Body ) {

	const { library } = shownBy( act, figure.motions, figure.further ), stops = new Map(), hands = [];
	// how much the speed of a captured hand changes in a frame (m/s), about a moment
	const stop = ( { at } ) => {

		const f = Math.floor( at ), { start, count } = library.stretches[ library.stretch[ f ] ];
		let most = 0;
		for ( let g = Math.max( f - 2, start + 1 ); g <= Math.min( f + 2, start + count - 2 ); g ++ ) {

			if ( ! stops.has( g ) ) {

				[ - 1, 0, 1 ].forEach( ( by, i ) => {

					library.sample( g + by, false, _pose );
					_places.set( _pose.hips );
					chain( _pose.turns, figure.body.offsets, _turns, _places );
					hands[ i ] = PALMS.map( ( j ) => _places.slice( j * 3, j * 3 + 3 ) );

				} );
				stops.set( g, PALMS.map( ( _, i ) => Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => hands[ 2 ][ i ][ k ] - 2 * hands[ 1 ][ i ][ k ] + hands[ 0 ][ i ][ k ] ) ) * library.fps * figure.body.leg ) );

			}
			most = Math.max( most, ...stops.get( g ) );

		}
		return most;

	};

	const without = alone( figure, act ), seen = new Seen( DT, figure.body ), { leg } = figure.body, went = [], at = [], path = [], r = { legs: 0, strays: 0, arms: 0, leans: 0, jump: 0, jerk: 0 };
	let steps = 0, many = 0, since = 0, passed = 0, own = 0, others = 0;
	play( figure, act, UNTIL + 3, ( s ) => ( { ...walks( 1 )( s ), upper: s > FROM && s < UNTIL ? { way: act, nth: Math.floor( ( s - FROM ) / 2.5 ) } : null } ), ( performer, s ) => {

		const { shown, library, above: { now } } = performer, [ off, place ] = without[ steps ++ ];
		seen.read( shown );
		at.push( [ performer.at, performer.mirrored ] );
		if ( s > FROM && s < UNTIL + 1 ) {

			own += treads( performer, at[ at.length - 1 - LATE ] );
			others += off;

		}
		// (once it is over his arms and his legs go by one moment again, whichever that is)
		if ( s < UNTIL ) path.push( [ shown.place.x, shown.place.z, now !== null ] );
		r.strays = Math.max( r.strays, Math.hypot( shown.place.x - place.x, shown.place.z - place.z ) );
		// (what is seen is so many steps behind)
		went.push( now && { ...now } );
		const then = went[ went.length - 1 - LATE ], before = went[ went.length - 2 ];
		if ( ( now?.run ?? null ) !== ( before?.run ?? null ) ) passed = s;
		if ( passed && s < passed + AHEAD + ON ) {

			r.jump = Math.max( r.jump, seen.jump[ 0 ] - ( then ? stop( then ) : 0 ) );
			r.jerk = Math.max( r.jerk, seen.jerk[ 0 ] );

		}
		since = now && before && now.run === before.run ? since + DT : 0;
		if ( ! then || since < ON + AHEAD || then.run !== now.run ) return;
		library.sample( then.at, then.mirrored, _pose );
		_places.set( _pose.hips );
		chain( _pose.turns, figure.body.offsets, _turns, _places );
		const mine = fromChest( shown.turns, shown.places, leg ), his = fromChest( _turns, _places, 1 );
		many ++;
		r.arms += Math.max( ...mine.map( ( p, i ) => Math.hypot( ...p.map( ( x, k ) => x - his[ i ][ k ] ) ) ) );
		from( _q, 0, _turns, J.chest * 4, shown.turns, J.chest * 4 );
		toVector( _v, 0, _q, 0 );
		r.leans += Math.hypot( ..._v );

	}, Body );
	assert.ok( many > 60, `${ act }: hardly anything of it is seen (${ many } steps)` );
	return { ...r, path, legs: Math.max( own - others, 0 ) / ( UNTIL + 1 - FROM ) * DT, arms: r.arms / many, leans: r.leans / many };

}

/** An act begun standing, by one who is sent off in the middle of it: how far from where he is in it he then goes on with it (frames), and how long
 * it is until he is on his way (s). */
function sentOff( figure, act, Body ) {

	let sent = Infinity, last = 0, skips = null, goes = Infinity;
	play( figure, act, 9, ( s ) => s > sent ? { ...walks( sent )( s ), upper: { way: act } } : { way: s > 1 ? act : 'free' }, ( performer, s ) => {

		const { library, at, above: { now }, shown } = performer;
		// (or half way through, where the whole of it is shorter: who is at its end does it again)
		if ( sent === Infinity && s > 1 && library.ways[ library.way[ Math.floor( at ) ] ] === act ) sent = s + Math.min( OFF, ( library.runs[ library.ways.indexOf( act ) ].find( ( { start, end } ) => at >= start && at < end ).end - at ) / library.fps / 2 );
		if ( now ) skips ??= Math.abs( now.at - last );
		last = at;
		if ( s > sent && goes === Infinity && shown.place.z > 0.3 ) goes = s - sent;

	}, Body );
	assert.ok( skips !== null, `${ act }: it is not begun` );
	return { skips, goes };

}

const PARTS = [ 'Proximal', 'Intermediate' ], NAMES = [ [ 'ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal' ], ...[ 'Index', 'Middle', 'Ring', 'Little' ].map( ( f ) => [ ...PARTS, 'Distal' ].map( ( part ) => f + part ) ) ];
/** How a hand of a figure is drawn: of each finger how far its first bone leans aside and is bent from the palm, and the next from that (rad). */
function drawn( figure, shown, side ) {

	const turned = [ 0, Math.sin( shown.place.turn / 2 ), 0, Math.cos( shown.place.turn / 2 ) ], hand = ( side ? J.rightHand : J.leftHand ) * 4;
	return NAMES.map( ( bones ) => {

		const at = bones.map( ( bone ) => figure.group.getObjectByName( `${ side ? 'right' : 'left' }${ bone }` ).matrixWorld.elements.slice( 12, 15 ) ), [ a, b ] = [ 0, 1 ].map( ( k ) => {

			const way = at[ k + 1 ].map( ( x, n ) => x - at[ k ][ n ] ), long = Math.hypot( ...way );
			seenFrom( way, 0, turned, 0, way, 0 );
			seenFrom( way, 0, shown.turns, hand, way, 0 );
			return way.map( ( x, n ) => x / long * ( n === 0 && side ? - 1 : 1 ) );

		} );
		return [ Math.asin( a[ 2 ] ), Math.atan2( - a[ 1 ], a[ 0 ] ), Math.acos( Math.min( a.reduce( ( sum, x, n ) => sum + x * b[ n ], 0 ), 1 ) ) ];

	} );

}
/** a finger is bent so far at least that how far can be told from the angle between its bones (rad) */
const BENT = 0.6;

/** which hand one of the numbers of a body's fingers is of (packages/motion Fingers.ts `Grasp.bends`) */
const sideOf = ( k ) => k >= ALONG ? k - ALONG : k >= ASIDE ? Math.floor( ( k - ASIDE ) / FINGERS_A_HAND ) : Math.floor( k / BONES / FINGERS_A_HAND );

/** One who stands has each shape, a second and a half each: on the left hand, and then on the right one. */
function shapes( figure, Body ) {

	const names = Object.keys( HAND_SHAPES ), each = 1.5, r = { off: 0, other: 0, hard: 0 }, flat = [];
	let one = null, two = null;
	for ( const side of [ 0, 1 ] ) play( figure, 'free', 1 + names.length * each, ( s ) => {

		const name = names[ Math.floor( ( s - 1 ) / each ) ] ?? null;
		return { shapes: side ? [ null, name ] : [ name, null ] };

	}, ( { shown }, s ) => {

		const i = Math.floor( ( s - 1 ) / each ), now = shown.bends.slice();
		if ( one && s > 0.5 ) for ( let k = 0; k < BENDS; k ++ ) {

			r.hard = Math.max( r.hard, Math.abs( now[ k ] - 2 * one[ k ] + two[ k ] ) / DT / DT );
			if ( sideOf( k ) !== side ) r.other = Math.max( r.other, Math.abs( now[ k ] ) );

		}
		[ two, one ] = [ one ?? now, now ];
		if ( i < 0 || s - 1 - i * each < each - DT * 1.5 ) return;
		figure.pose( shown );
		// (a figure's finger may be crooked: how its first bone lies in one that is straight is its own, and how far the next goes aside from it,
		// which adds to the angle between the two the less the more they are bent)
		const hand = drawn( figure, shown, side ), shape = HAND_SHAPES[ names[ i ] ], says = ( n, k ) => shape[ n * TOLD + k ];
		if ( names[ i ] === 'flat' ) flat[ side ] = hand.map( ( [ lean, , next ], n ) => [ lean - says( n, 0 ), Math.min( Math.cos( next ) / Math.cos( says( n, 2 ) ), 1 ) ] );
		hand.forEach( ( [ lean, bent, next ], n ) => {

			const [ leans, aside ] = flat[ side ][ n ];
			r.off = Math.max( r.off, Math.abs( lean - leans - says( n, 0 ) ), Math.abs( bent - says( n, 1 ) ), says( n, 2 ) > BENT ? Math.abs( Math.acos( Math.min( Math.max( Math.cos( next ) / aside, - 1 ), 1 ) ) - says( n, 2 ) ) : 0 );

		} );

	}, Body );
	return r;

}

/** How far the fingers are from the captured ones' (rad), by the mean, as one goes through what was captured with them. */
function captured( figure, Body ) {

	const to = new Float64Array( BENDS ), before = [];
	let off = 0, many = 0;
	for ( const act of [ 'cheer', 'cleave' ] ) play( figure, act, 9, ( s ) => ( { way: s > 1 ? act : 'free' } ), ( performer ) => {

		const { library, at, mirrored, body, shown } = performer;
		before.push( [ at, mirrored ] );
		const then = before[ before.length - 1 - Math.round( AHEAD / DT ) ], late = before[ before.length - 1 - Math.round( ( AHEAD + 0.6 ) / DT ) ];
		// (as long as it has gone on by one capture)
		if ( ! late || then[ 1 ] !== late[ 1 ] || Math.abs( then[ 0 ] - late[ 0 ] ) > 30 || library.stretch[ Math.floor( then[ 0 ] ) ] !== library.stretch[ Math.floor( late[ 0 ] ) ] ) return;
		library.sample( then[ 0 ], then[ 1 ], _pose );
		if ( _pose.fingered !== 3 ) return;
		for ( const side of [ 0, 1 ] ) shaped( body.fingers[ side ], side, _pose.fingers, side * SHAPE, to );
		many ++;
		off += Math.max( ...shown.bends.map( ( v, k ) => Math.abs( v - to[ k ] ) ) );

	}, Body );
	assert.ok( many > 60, `the ways that were captured with fingers show none (${ many } steps)` );
	return off / many;

}

/** How much what a hand holds changes how its fingers lie for a shape that is asked for (rad). */
function holding( figure, Body ) {

	const [ plain, asked ] = [ null, [ 'flat', 'flat' ] ].map( ( shapes ) => {

		let bends = null;
		play( figure, 'free', 9, () => ( { load: { id: 'coconut', ...THINGS.coconut }, shapes } ), ( { shown } ) => bends = shown.held ? shown.bends.slice() : null, Body );
		assert.ok( bends, 'it does not take the nut up' );
		return bends;

	} );
	// (one hand may have it, and the other then has the shape)
	return Math.min( ...[ 0, 1 ].map( ( side ) => plain.reduce( ( most, v, k ) => sideOf( k ) === side ? Math.max( most, Math.abs( v - asked[ k ] ) ) : most, 0 ) ) );

}

const RULES = {
	'its feet further off the captured ones for what is done over them (legs)': LEGS, 'where it is off for that (m)': STRAYS, 'where it is off for another thing done (m)': SAME, 'the hands off where the captured ones are (legs)': ARMS, 'the chest off how the captured one is turned (rad)': LEANS,
	'a joint\'s speed changed in a frame (m/s)': JUMP, 'a joint\'s turning changed in a frame (rad/s)': JERK, 'gone on with from another moment (frames)': SKIPS, 'until it is on its way (s)': GOES,
	'a finger off its shape (rad)': WELL, 'a finger of the other hand moved (rad)': STILL, 'a finger turned (rad/s²)': HARD, 'the fingers off the captured ones (rad)': SHOWN, 'the fingers about a nut moved by a shape (rad)': HELD,
}, [ LEGS_OFF, STRAYS_OFF, OTHERWISE, ARMS_OFF, CHEST_OFF, JUMPS, JERKS, RESUMED, STAYS, SHAPED, OTHER, HARDLY, CAPTURED, HOLDS ] = Object.keys( RULES );

/** The worst of each measure of a figure. */
function read( figure, who, { acts = ACTS, Body, table = false } = {} ) {

	const worst = Object.fromEntries( Object.keys( RULES ).map( ( rule ) => [ rule, [ 0, '' ] ] ) ), keep = ( rule, by, what ) => {

		if ( ! ( by <= worst[ rule ][ 0 ] ) ) worst[ rule ] = [ by, `${ who } ${ what }` ];

	};
	const ways = new Map();
	for ( const act of acts ) {

		const { path, ...w } = walking( figure, act, Body ), { library } = shownBy( act, figure.motions, figure.further ), off = sentOff( figure, act, Body );
		// (beside the first of those that one library shows)
		if ( ! ways.has( library ) ) ways.set( library, path );
		// (for as long as both last: who has done with it goes by one capture again, and that may be another than his legs went by)
		const first = ways.get( library ), over = path.findIndex( ( [ , , does ], i ) => does !== first[ i ][ 2 ] );
		w.apart = Math.max( ...path.slice( 0, over < 0 ? undefined : over ).map( ( [ x, z ], i ) => Math.hypot( x - first[ i ][ 0 ], z - first[ i ][ 1 ] ) ) );
		for ( const [ rule, by ] of [ [ LEGS_OFF, w.legs ], [ STRAYS_OFF, w.strays ], [ OTHERWISE, w.apart ], [ ARMS_OFF, w.arms ], [ CHEST_OFF, w.leans ], [ JUMPS, w.jump ], [ JERKS, w.jerk ], [ RESUMED, off.skips ], [ STAYS, off.goes ] ] ) keep( rule, by, act );
		if ( table ) console.log( who.padEnd( 6 ), act.padEnd( 8 ), Object.entries( { ...w, ...off } ).map( ( [ k, v ] ) => `${ k } ${ v.toFixed( 3 ) }` ).join( '  ' ) );

	}
	const s = shapes( figure, Body ), c = captured( figure, Body ), h = holding( figure, Body );
	for ( const [ rule, by ] of [ [ SHAPED, s.off ], [ OTHER, s.other ], [ HARDLY, s.hard ], [ CAPTURED, c ], [ HOLDS, h ] ] ) keep( rule, by, '' );
	if ( table ) console.log( who.padEnd( 6 ), 'hands   ', Object.entries( { ...s, captured: c, holding: h } ).map( ( [ k, v ] ) => `${ k } ${ v.toFixed( 3 ) }` ).join( '  ' ) );
	return worst;

}

const all = Object.entries( people ).map( ( [ who, figure ] ) => read( figure, who, { table: args.includes( '--table' ) } ) );
const worst = Object.keys( RULES ).map( ( rule ) => [ rule, ...all.map( ( r ) => r[ rule ] ).sort( ( a, b ) => b[ 0 ] - a[ 0 ] )[ 0 ] ] );
for ( const [ rule, by, whose ] of worst ) assert.ok( by <= RULES[ rule ], `${ whose }: ${ rule } ${ by.toFixed( 3 ) }, at most ${ RULES[ rule ] }` );

if ( args.includes( '--faults' ) ) {

	/** A body of which `change( itself )` has made something else. */
	const but = ( change ) => class extends Performer {

		constructor( ...a ) {

			super( ...a );
			change( this );

		}

	};
	const whole = but( ( { above } ) => above.lay = ( library, later, out ) => above.now && library.sample( above.now.at + later * above.pace, above.now.mirrored, out ) );
	const FAULTS = {
		'its legs go by what is done over them': [ LEGS_OFF, whole ],
		'its legs do, and that is one thing or another': [ OTHERWISE, whole, [ 'spell', 'talk' ] ],
		'its chest goes with its pelvis': [ CHEST_OFF, but( ( { above } ) => {

			const { lay } = above, up = newPose();
			above.lay = ( library, later, out ) => {

				lay.call( above, library, later, out );
				if ( ! above.now ) return;
				library.sample( above.now.at + later * above.pace, above.now.mirrored, up );
				out.turns.set( up.turns.subarray( J.spine * 4, ( J.chest + 1 ) * 4 ), J.spine * 4 );

			};

		} ), [ 'salute' ] ],
		'it passes to it at once': [ JERKS, class extends Performer {

			pass( ...a ) {

				super.pass( ...a );
				if ( this.above.now ) this.inertia.reset();

			}

		} ],
		'it begins it anew as it sets off': [ RESUMED, but( ( { above } ) => {

			const { next } = above;
			above.next = ( library, upper, whole, ...a ) => next.call( above, library, upper, { ...whole, at: - 1 }, ...a );

		} ) ],
		'its hands are taken for each other': [ SHAPED, class extends Performer {

			step( dt, intent, ground ) {

				super.step( dt, { ...intent, shapes: intent.shapes?.toReversed() }, ground );

			}

		} ],
		'its fingers go to a shape at once': [ HARDLY, but( ( { play } ) => {

			const { step } = play;
			play.step = ( dt, to, soon ) => step.call( play, dt, to, soon, true );

		} ) ],
		'its hand keeps its shape about a thing': [ HOLDS, but( ( { hands: { grasp } } ) => {

			const { close } = grasp;
			grasp.close = ( dt, side, fingers, share, gap, atOnce, free ) => {

				close.call( grasp, dt, side, fingers, share, gap, atOnce, new Float64Array( BENDS ) );
				for ( let k = 0; k < BENDS; k ++ ) grasp.bends[ k ] += side ? free[ k ] : 0;

			};

		} ) ],
	};
	for ( const [ fault, [ rule, Body, acts = [ 'spell' ] ] ] of Object.entries( FAULTS ) ) {

		const [ by ] = read( people.man, 'man', { acts, Body } )[ rule ];
		assert.ok( by > RULES[ rule ], `${ fault }: ${ rule } reads ${ by.toFixed( 3 ) }, which passes` );
		if ( args.includes( '--table' ) ) console.log( `${ fault }: ${ rule } ${ by.toFixed( 3 ) }` );

	}

}
await figures.close();
console.log( `verify-parts: ${ worst.map( ( [ rule, by ] ) => `${ rule } ${ by.toFixed( 3 ) } of ${ RULES[ rule ] }` ).join( '; ' ) }; ${ args.includes( '--faults' ) ? 'its planted faults found; ' : '' }${ assertions() } assertions` );
process.exit( 0 );
