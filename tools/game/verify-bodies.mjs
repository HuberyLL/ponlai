// Checks that the islanders' figures move as bodies do, over a day of their work, with no browser.
//
// It plays a game in which one islander walks to a chest's site with a log on its shoulder, sets it
// down and builds, eats a coconut, takes the log up again and walks to a pine and fells it, walks to
// a lit campfire and sits by it, walks off, sleeps on the ground, is sent off as it wakes, and walks
// to a bed with stones, sets them down and sleeps on the bed: with each motion library, two bodies
// (BODIES), each in its own way. It steps the simulation as the page does at 60 frames a second and
// reads every frame what the page would draw (packages/game/view/Drawn.ts and the Performer it steps,
// packages/motion/): where each joint is. It holds that
// - nothing jumps: no joint's speed changes by more than JUMP in a frame, and the figure's place and
//   the way it faces by no more than STEP and SPIN. No joint jerks: its turning speed, from the joint
//   before it, changes by no more than JERK in a frame;
// - no arm is wrung: a hand is turned about its forearm by at most WRUNG, the forearm about its own
//   length by at most ROLLED, and a hand bends from it by at most BENT;
// - feet hold the ground: of the frames in which a foot is on it (the captured one stands, and the lowest
//   of its own sole is within ON of the ground), at most SLIPPING have that going over it faster than
//   SLIP; and none goes deeper into it than SUNK, up a slope or over an edge;
// - it walks in strides: of the frames in which it goes quicker than GOES, at most AGAIN are of a
//   moment of the library it left less than a stride (STRIDE) before, which would be the same half
//   step made over and over;
// - it goes where it is sent: while it walks it stays within TRAIL of its point, after a rest, a
//   piece of work or the taking up of its load once it has caught up, and within SETTLE seconds of
//   its point's stop (RISEN where it was sent off as it rested) it stands within REST of it, facing
//   as asked;
// - it goes there as quickly as its point: slower by at most the share HALTS of that, but as it sets
//   off and as it stops, and quicker by at most HASTES, but where it is behind (tools/motion/going.mjs);
// - it rests where it is to: seated and lying within SEATED of the seat and TURNED of its way, and
//   goes down no further than BESIDE from there: it walks to its seat and never slides to it;
// - each piece of work and each rest shows its movement (`shows`), for more than half of the time once
//   the figure has come to it;
// - a load goes from the ground to the hands and back without a jump (LOADED), and lies still on the
//   ground, within LAID of it, whenever no hand has it: while the body works and while it rests. It
//   is taken up from before the feet and put down there, not on them (TROD), and where the game says
//   that it lies it is taken from and laid, to PLACED. As it lies there, the feet that stand stand
//   beside it, but for WITHIN of the frames, not in it (IN);
// - hands really hold it: a palm of one on its shoulder, and both of one before it, within HELD of
//   its surface, out or in, but for LOOSE of the frames, and every one that is, turned to it within FACED but
//   for AWAY of them;
// - it is lifted and put down as people do: it goes no quicker than HURRIED, seen from the body;
// - the same game shows the same movements, to the last bit;
// - every way of moving a job of the rules is made with (sim/registry.ts `Motion`) is in both
//   libraries, as are those of rests and loads.
//
// The figures it holds today are in its output; the limits stand about a half over them, and far
// under what a planted fault reads. `--faults` plants those: a body that passes from one moment of
// the library to another at once, one whose feet follow the capture alone, one drawn on its point,
// one that makes each half step again, one that moves too slowly, one that slows down on its way, one
// that rests wherever it comes to, one that goes down where it stands when it is asked to, one that
// never sits down, one whose load is in its hands at once, one that lays it on its own foot, one
// that lays it wherever it stands, one whose feet do not know that it lies there, one that hurries to where
// it is to stand and waits there, one whose load stays in the air it was let go of in, one whose hands
// do not come to the load, one whose palms stay as the capture has them, one that lifts a load from the
// ground in the time the captured one took from a table, one that lays it down at the last moment, one that
// works with the load in its hands, one with a hand turned over, one whose shin twitches, and one whose feet
// are late over ground that rises. Each must fail the rule it breaks.
//
// Run it after a change to packages/motion/, to Drawn.ts, to the motion libraries
// (tools/motion/README.md) or to how the simulation walks.
//
// Usage:
//   node tools/game/verify-bodies.mjs [--faults] [--trace <man|woman>]
//
// Options:
//   --faults              its planted faults too: they prove the check, slowly
//   --trace <man|woman>   print every tenth frame of that library's play (time, the point, the
//             figure's place and the way it faces, the way of moving it has taken up and the one it
//             shows, and the moment of the library), for reading a fault
//
// Output: one line on stdout with the frames read, the measures' values and the count of assertions
// made; a failed assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: a few seconds, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown); 2 the motion
// libraries are missing (fetch them: node tools/repo/assets.mjs pull).
import '../kit/help.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { newGame } from '../../packages/game/sim/Sim.ts';
import { act } from '../../packages/game/sim/agent.ts';
import { SECONDS_PER_GAME_DAY } from '../../packages/game/sim/types.ts';
import { bagOf } from '../../packages/game/sim/items.ts';
import { mark } from '../../packages/game/sim/marks.ts';
import { MOTIONS, buildingKind } from '../../packages/game/sim/registry.ts';
import { Drawn } from '../../packages/game/view/Drawn.ts';
import { MotionChoice, J, Performer, readLibrary } from '../../packages/motion/index.ts';
import { STANDARD } from '../../packages/motion/Skeleton.ts';
import { Aloof, Cut, Loose, Snatching, Unturned, after, bodyWith, nothing, twisted } from '../motion/faults.mjs';
import { halts, hastes } from '../motion/going.mjs';
import { Seen } from '../motion/seen.mjs';
import { input, placeFirst, supply } from './game-fixture.mjs';
import { FAULTS_TOO } from './planted-faults.mjs';

const TRACE = process.argv.includes( '--trace' ) ? process.argv[ process.argv.indexOf( '--trace' ) + 1 ] : null;
const FRAME = 1 / 60, DAY = 1440, TICKS = SECONDS_PER_GAME_DAY / DAY;
/** m/s a joint's speed may change by in a frame; m, and rad, the place and the facing may move by */
const JUMP = 5, STEP = 0.06, SPIN = 0.2;
/** rad/s a joint's turning speed may change by in a frame; rad a hand may be turned about its forearm, and a
 * forearm about its own length, and a hand bend from it (as far back as one pressed on the ground does) */
const JERK = 15, WRUNG = 1.3, ROLLED = 1.9, BENT = 1.75;
/** how near the ground a foot that stands is on it (m), m/s from which it slips there, and the share of those frames in
 * which it may; and how deep in the ground the ball of one may be (m) */
const ON = 0.01, SLIP = 0.3, SLIPPING = 0.04, SUNK = 0.05;
/** m/s a load may go at, seen from the body that holds it */
const HURRIED = 2.5;
/** m/s, s, and the share of the frames */
const GOES = 0.35, STRIDE = 0.7, AGAIN = 0.02;
/** m a figure may trail its point as it walks; seconds to stand where it was sent, and to do so where it
 * was sent off as it rested, and more with a load to take up first; to do what it came for, and more with
 * a load to put down first; how near (m, rad) */
const TRAIL = 1.6, HALTS = 0.6, HASTES = 0.6, SETTLE = 4, RISEN = 12, TAKES = 2, TURNS = 9, LAYS = 5, REST = 0.35, FACING = 0.6;
/** m, and rad, off its seat (people shift a little as they sit) */
const SEATED = 0.02, TURNED = 0.09;
/** m, and the height of its hips (legs) under which it is going down */
const BESIDE = 0.8, LOW = 0.8;
/** s to take up what is to be carried; m/s a load's speed may change by in a frame; m it may be off
 * the ground it lies on, but for the ground's bumps under it, a foot in it, how far off the place it
 * is to lie at, and a palm off the load it holds, and the shares of the frames in which one may be
 * further, and turned further from the way to it (the cosine) */
const TAKEN = 8, LOADED = 2, LAID = 0.01, BUMP = 0.08, TROD = 0.06, IN = 0.02, WITHIN = 0.01, PLACED = 0.05, HELD = 0.05, LOOSE = 0.02, FACED = 0.5, AWAY = 0.05;
const FEET = [ [ J.leftFoot, J.leftToes ], [ J.rightFoot, J.rightToes ] ];
/** the loads (packages/motion Performer.ts `Load`), about as large as VillagerView.ts draws them */
const LOADS = { log: { id: 'log', half: [ 0.1, 0.1, 0.6 ], shape: 'roll', weight: 16 }, stone: { id: 'stone', half: [ 0.17, 0.1, 0.14 ], weight: 20 } };
// the bed as BedView.ts has it, about: its deck above the ground (m), along the way its sleeper faces
const DECK_TOP = 0.3;
const onDeck = ( { turn }, x, z ) => Math.abs( x * Math.sin( turn ) + z * Math.cos( turn ) ) <= 1 && Math.abs( x * Math.cos( turn ) - z * Math.sin( turn ) ) <= 0.45;
const FOLDER = 'public/characters/motions/';
const LIBRARIES = { man: [ 'man', 'work' ], woman: [ 'woman', 'work' ] };

const files = new Map();
for ( const name of new Set( Object.values( LIBRARIES ).flat() ) ) {

	const file = `${ FOLDER }${ name }.motion`;
	if ( ! existsSync( file ) ) {

		console.error( `verify-bodies: ${ file } is missing; fetch the assets (node tools/repo/assets.mjs pull)` );
		process.exit( 2 );

	}
	const b = readFileSync( file );
	files.set( name, b.buffer.slice( b.byteOffset, b.byteOffset + b.length ) );

}
const wrap = ( a ) => Math.atan2( Math.sin( a ), Math.cos( a ) );

// ---- the planted faults: a body is a Performer whose parts of a step are replaced
class Anywhere extends Performer { short( arrival, wish, out ) { out.fill( 0 ); } }
class Early extends Performer {

	aim( ...a ) {

		const anew = super.aim( ...a ), { wish, place } = this;
		if ( ! this.library.travels[ wish.way ] ) Object.assign( this.place, wish.goal ?? place, this.arrival ? {} : { turn: place.turn } );
		return anew;

	}

}
/** it goes down where it stands, as if that were its place, and is drawn there */
class Hasty extends Performer {

	before( wish ) {

		return this.library.travels[ wish.way ] ? super.before( wish ) : { ...this.place };

	}

	seen( wish ) {

		const goal = super.seen( wish );
		return goal && ! this.library.travels[ wish.way ] ? Object.assign( goal, { x: 0, z: 0, turn: null } ) : goal;

	}

}
/** it puts its loads down on its left foot, which does not step out of them */
const Trampling = bodyWith( ( hands, { feet } ) => {

	const fits = feet.fit.bind( feet );
	feet.fit = ( dt, how, ground ) => fits( dt, { ...how, thing: null }, ground );
	hands.offLegs = ( dt, { legs }, { mid } ) => mid.set( [ legs[ 6 ], mid[ 1 ], legs[ 8 ] ] );

} );
class Careless extends Performer { aim( intent, ground ) { return super.aim( { ...intent, lies: null }, ground ); } }
class Dawdling extends Performer { step( dt, ...a ) { super.step( dt * 0.5, ...a ); } }
/** it goes on at half its pace once it has been close to its point on its way */
class Flagging extends Performer {

	step( dt, intent, ...a ) {

		const { place, gait } = this, point = [ 0, 0 ];
		intent.where( 0, point );
		this.flags = Math.hypot( gait[ 0 ], gait[ 1 ] ) > GOES && ( this.flags || Math.hypot( point[ 0 ] - place.x, point[ 1 ] - place.z ) < TRAIL / 2 );
		super.step( this.flags ? dt * 0.5 : dt, intent, ...a );

	}

}
/** it does not know when it is to be where it is to stand */
class Rushing extends Performer {

	look( ...a ) {

		super.look( ...a );
		this.choice.due = 0;

	}

}
/** its feet do not know what lies on the ground */
const Heedless = bodyWith( ( hands, { feet } ) => {

	const fits = feet.fit.bind( feet );
	feet.fit = ( dt, how, ...a ) => fits( dt, { ...how, thing: null }, ...a );

} );
class Deaf extends Performer { wayOf( name ) { return super.wayOf( name === 'sit' ? 'free' : name ); } }
class Halting extends Performer {

	goOn( ...a ) {

		super.goOn( ...a );
		this.steps = ( this.steps ?? 0 ) + 1;
		const { library } = this, at = Math.floor( this.at );
		if ( this.steps % 12 === 0 && ! this.arrival && library.ways[ library.way[ at ] ] === 'free' ) this.follow( { frame: Math.max( at - 12, library.stretches[ library.stretch[ at ] ].start ), mirrored: this.mirrored, cost: 0, arrival: null }, this.quicker );

	}

}
/** its arms hold its load as it carries it until a third of a second before it lies there */
class Belated extends Performer {

	acts( at ) {

		const { arrival, took } = this, does = super.acts( at );
		return took || does === 0 || at >= arrival.at ? does : Math.max( ( at - arrival.at ) / 10 + 1, 0 );

	}

}
const Hurrying = bodyWith( ( hands ) => Object.defineProperty( hands, 'pace', { get: () => 1, set() {} } ) );
/** its feet in the air as high as the ground was a moment ago */
const Late = bodyWith( ( hands, { feet } ) => feet.ask = nothing );
const Clutching = bodyWith( ( hands ) => after( hands, 'settle', () => hands.held ||= hands.load !== null ) );
const FAULTS = [
	[ 'passing from one moment to another at once', { Body: Cut }, /its speed jumps/ ],
	[ 'its feet as the capture has them', { Body: Loose }, /feet slip/ ],
	[ 'drawn on its point', { glides: true }, /feet slip/ ],
	[ 'going back half a step each half step', { Body: Halting }, /the same part of a stride/ ],
	[ 'resting wherever it comes to', { Body: Anywhere }, /off its place/ ],
	[ 'put on its seat as it goes for it', { Body: Early }, /is moved by/ ],
	[ 'going down wherever it stands', { Body: Hasty }, /goes down/ ],
	[ 'moving at half its pace', { Body: Dawdling }, /s late/ ],
	[ 'slowing down on its way', { Body: Flagging }, /behind its point/ ],
	[ 'not knowing when it is to be there', { Body: Rushing, pick: 0.61 }, /hurries/ ],
	[ 'never sitting down', { Body: Deaf }, /shows it after/ ],
	[ 'its load in its hands at once', { Body: Snatching }, /load's speed jumps/ ],
	[ 'its load laid on its foot', { Body: Trampling }, /a foot in the load/ ],
	[ 'its feet where its load lies', { Body: Heedless, pick: 0.13 }, /stand in what lies there/ ],
	[ 'laying its load wherever it stands', { Body: Careless }, /load is laid/ ],
	[ 'its load let go of in the air', { floor: 0.1 }, /load lies/ ],
	[ 'its hands not coming to its load', { Body: Aloof }, /hands are off/ ],
	[ 'its palms as the capture has them', { Body: Unturned }, /palms are turned from the load/ ],
	[ 'its load up as soon as the capture\'s', { Body: Hurrying }, /load goes at/ ],
	[ 'its load laid down at the last moment', { Body: Belated }, /load goes at/ ],
	[ 'its load in its hands as it works', { Body: Clutching }, /with the log on the ground/ ],
	[ 'a hand turned over', { Body: twisted( J.leftHand, 0, () => Math.PI / 2 ) }, /wrung/ ],
	[ 'a shin that twitches', { Body: twisted( J.leftLowerLeg, 1, ( n ) => n % 300 < 3 ? 0.5 : 0 ) }, /jerks/ ],
	[ 'its feet late over ground that rises', { Body: Late }, /in the ground/ ],
];

/** the bodies that play the day, by their `pick` (Performer.ts `put`): each goes about its work in its own
 * order. The second gets up from it by way of a capture that has just let go of something. */
const BODIES = [ 0.37, 0.89 ];

/**
 * A day of one islander. `Body`: the performer that moves its figure. `glides`: its figure is drawn
 * on its point. `floor`: how high over the ground it takes that to be (m). `pick`: which body it is.
 */
function play( choice, { Body = Performer, glides = false, floor = 0, trace = false, pick = BODIES[ 0 ] } = {} ) {

	const sim = newGame( input, { startHour: 8 } ), v = sim.state.villagers[ 0 ], drawn = new Drawn();
	drawn.attach( choice, { leg: 0.9, offsets: STANDARD }, pick );
	const me = drawn.performer = new Body( choice, drawn.performer.body ), { shown, body: { leg } } = me, { library } = choice, seen = new Seen( FRAME, me.body );
	let deck = null, rest = null, load = null, lies = null, t = 0, last = null, catching = false, going = false, nears = false;
	const ground = ( x, z ) => sim.grid.height( x, z ) + ( deck && onDeck( deck, x - deck.x, z - deck.z ) ? DECK_TOP : 0 ), told = floor ? ( x, z ) => ground( x, z ) + floor : ground;
	const kindOf = ( place ) => typeof place === 'string' ? sim.resources.get( place )?.kind : undefined;
	const read = { frames: 0, jump: [ 0, '' ], step: 0, spin: 0, stands: 0, slips: 0, sunk: [ 0, 0 ], trail: 0, marks: 0, going: 0, replays: 0, load: [ 0, 0 ], lies: 0, laid: [], trod: 0, beside: 0, within: 0, held: 0, loose: 0, away: 0, goes: [ 0, 0 ], jerk: [ 0, '' ], wrung: 0, rolled: 0, bent: 0 }, visits = new Map();
	// where it is, and where it is to be, at each frame, from when it is after its point until it falls behind it for good reason
	const runs = [];
	let gone = false;
	// what its hands have to do with: how it moves, how it lies, and how near the palms are to it as
	// they hold it
	let thing = null;
	// how deep the middle of a foot is in it, from the heel by the ankle to the tip of the toes
	const within = ( i ) => Math.max( ...[ - 0.3, 0, 0.5, 1, 1.4 ].map( ( u ) => - seen.gap( [ 0, 1, 2 ].map( ( k ) => {

		const [ a, b ] = FEET[ i ].map( ( j ) => shown.places[ j * 3 + k ] );
		return k === 1 ? thing.from[ 1 ] : a + ( b - a ) * u;

	} ) ) ) );
	const carried = ( stands ) => {

		const { load: had, held, at } = shown, was = thing;
		thing = had && { had, held, at: [ ...at ], from: seen.body( at ) };
		if ( ! had ) return;
		if ( was?.had === had ) {

			const goes = Math.hypot( ...thing.from.map( ( p, k ) => p - was.from[ k ] ) ) / FRAME;
			if ( held && was.held && goes > read.goes[ 0 ] ) read.goes = [ goes, t ];
			if ( seen.flung > read.load[ 0 ] ) read.load = [ seen.flung, t ];
			// (where it lay as it is taken up, and where it is laid once it is no longer wanted)
			if ( lies && ( held && ! was.held && had === load || ! held && was.held && had !== load ) ) read.laid.push( Math.hypot( was.at[ 0 ] - lies.x, was.at[ 2 ] - lies.z ) );
			if ( held !== was.held ) read.trod = Math.max( read.trod, within( 0 ), within( 1 ) );

		}
		if ( ! held ) {

			// (the lowest of it is on the ground, and where the body chose the ground itself no end is further off
			// than a bump)
			const off = seen.lies( ground );
			read.lies = Math.max( read.lies, Math.abs( Math.min( ...off ) ), lies ? 0 : Math.max( ...off ) - BUMP );
			stands.forEach( ( on, i ) => {

				if ( ! on ) return;
				read.beside ++;
				if ( within( i ) > IN ) read.within ++;

			} );
			return;

		}
		const palms = [ 0, 1 ].map( ( i ) => seen.palm( i ) ), off = palms.map( ( { off } ) => Math.abs( off ) );
		read.held ++;
		if ( ( had.id === 'stone' ? Math.max( ...off ) : Math.min( ...off ) ) > HELD ) read.loose ++;
		if ( had.id === 'stone' ? ! palms.every( ( { faces } ) => faces > FACED ) : ! palms.every( ( { faces }, i ) => faces > FACED || off[ i ] > HELD ) ) read.away ++;

	};
	const frame = () => {

		sim.advance( FRAME, DAY );
		const { items } = bagOf( sim, v );
		load = items.log ? LOADS.log : items.stone ? LOADS.stone : null;
		drawn.step( v, sim.alpha, rest, load, lies, FRAME, TICKS, told, kindOf );
		t += FRAME;
		read.frames ++;
		const px = v.prev.x + ( v.pos.x - v.prev.x ) * sim.alpha, pz = v.prev.z + ( v.pos.z - v.prev.z ) * sim.alpha;
		const place = glides ? { x: px, z: pz, turn: shown.place.turn } : shown.place;
		seen.read( glides ? Object.create( shown, { place: { value: place } } ) : shown );
		if ( seen.jump[ 0 ] > read.jump[ 0 ] ) read.jump = [ seen.jump[ 0 ], `${ seen.jump[ 1 ] } at ${ t.toFixed( 2 ) } s` ];
		if ( seen.jerk[ 0 ] > read.jerk[ 0 ] ) read.jerk = [ seen.jerk[ 0 ], `${ seen.jerk[ 1 ] } at ${ t.toFixed( 2 ) } s` ];
		for ( const how of [ 'wrung', 'rolled', 'bent' ] ) read[ how ] = Math.max( read[ how ], seen[ how ] );
		const { frame: moment, mirrored } = shown.moment, visit = moment * 2 + ( mirrored ? 1 : 0 ), now = { x: place.x, z: place.z, turn: place.turn };
		const stands = FEET.map( ( _, i ) => {

			const { over, goes, sunk } = seen.foot( i, ground ), on = over < ON && ( library.contact[ moment ] >> ( mirrored ? 1 - i : i ) & 1 ) === 1;
			if ( on ) read.stands ++;
			if ( on && goes > SLIP ) read.slips ++;
			if ( sunk > read.sunk[ 0 ] ) read.sunk = [ sunk, t ];
			return on;

		} );
		if ( last ) {

			read.step = Math.max( read.step, Math.hypot( now.x - last.x, now.z - last.z ) );
			read.spin = Math.max( read.spin, Math.abs( wrap( now.turn - last.turn ) ) );
			going = Math.hypot( now.x - last.x, now.z - last.z ) > GOES * FRAME;
			nears = ( now.x - last.x ) * ( px - last.x ) + ( now.z - last.z ) * ( pz - last.z ) > 0;
			if ( going ) {

				read.going ++;
				const left = visits.get( visit );
				if ( left !== undefined && t - left > 3 * FRAME && t - left < STRIDE ) read.replays ++;

			}
		}
		last = now;
		carried( stands );
		visits.set( visit, t );
		read.marks = ( read.marks * 31 + visit ) % 1e9;
		// a figure that rested or worked, or has its load to take up first, trails by what that took and by
		// its turning round, until it goes after its point and is back
		const behind = Math.hypot( px - place.x, pz - place.z );
		if ( ! v.path || load && ! ( shown.held && shown.load === load ) || ! library.travels[ library.ways.indexOf( shown.way ) ] ) catching = true;
		else if ( going && nears && behind < TRAIL * 0.7 ) catching = false;
		if ( v.path && ! catching ) read.trail = Math.max( read.trail, behind );
		if ( ! v.path || ! catching ) {

			if ( ! runs.length || v.path && gone ) runs.push( { ways: [], asked: [] } );
			runs.at( - 1 ).ways.push( [ place.x, place.z ] );
			runs.at( - 1 ).asked.push( [ px, pz ] );
			gone = false;

		} else gone = true;
		if ( trace && read.frames % 10 === 0 ) console.log( [ t.toFixed( 2 ), px.toFixed( 2 ), pz.toFixed( 2 ), place.x.toFixed( 2 ), place.z.toFixed( 2 ), place.turn.toFixed( 2 ), me.moves, shown.way ?? '-', moment, shown.load ? shown.held ? 'holds' : 'lies' : '' ].join( '\t' ) );
		return { behind };

	};
	const begin = ( call ) => {

		const [ begun ] = act( sim, v.id, [ call ] );
		assert.equal( begun.ok, true, `${ call.tool } ${ JSON.stringify( call.args ) } begins: ${ begun.reason ?? '' }` );

	};
	const walk = ( place ) => {

		begin( { tool: 'go', args: { place } } );
		rest = null;
		// (what it is to carry it first takes up)
		let held = 0, frames = 0, taken = Infinity;
		for ( let n = 0; ( v.action || v.path ) && n < 60 * 600; n ++ ) {

			frame();
			const has = load && shown.held && shown.load === load;
			if ( has && taken === Infinity ) taken = n / 60;
			if ( taken === Infinity ) continue;
			frames ++;
			if ( has ) held ++;

		}
		assert.equal( v.path, null, `the walk to ${ place } ends` );
		let there = null;
		for ( let n = 0; n < 60 * 25 && there === null; n ++ ) {

			const { behind } = frame();
			if ( behind < REST && Math.abs( wrap( shown.place.turn - Math.atan2( v.facing.x, v.facing.z ) ) ) < FACING ) there = n / 60;

		}
		return { taken, held: held / frames, there };

	};
	// works or rests for some seconds: how much of them showed the way, from when it first did
	const stay = ( call, seconds, way, how = null ) => {

		if ( call ) begin( call );
		rest = how;
		const seat = how?.seat;
		let first = - 1, shows = 0, down = 0, slid = 0, up = false;
		for ( let n = 0; n < seconds * 60; n ++ ) {

			frame();
			// (from when it stands: it may have stooped to set its load down)
			const low = shown.places[ J.hips * 3 + 1 ] < LOW * leg;
			if ( me.moves === way && ! low ) {

				up = true;
				slid = 0;

			}
			if ( seat && up && me.moves === way && low ) slid = Math.max( slid, Math.hypot( shown.place.x - seat.x, shown.place.z - seat.z ) );
			if ( shown.way === way ) {

				if ( first < 0 ) first = n;
				shows ++;
				if ( shown.load && ! shown.held ) down ++;

			}

		}
		return { slid, after: first < 0 ? Infinity : first / 60, shown: first < 0 ? 0 : shows / ( seconds * 60 - first ), down: down / Math.max( shows, 1 ),
			off: seat ? Math.hypot( shown.place.x - seat.x, shown.place.z - seat.z ) : 0, turned: seat ? Math.abs( wrap( shown.place.turn - seat.turn ) ) : 0 };

	};
	const built = ( kind, dx, dz ) => {

		const site = placeFirst( sim, kind, ( x, z ) => Math.hypot( x - v.pos.x - dx, z - v.pos.z - dz ) );
		supply( sim, site.id );
		return sim.state.buildings.find( ( b ) => b.id === site.id );

	};
	for ( let n = 0; n < 30; n ++ ) frame();
	const chest = built( 'chest', 10, 0 );
	bagOf( sim, v ).items.log = 1;
	read.carry = walk( chest.id );
	read.build = stay( { tool: 'do', args: { action: 'build', place: chest.id } }, 14, 'low' );
	bagOf( sim, v ).items.coconut = 1;
	read.eat = stay( { tool: 'use', args: { item: 'coconut' } }, 6, 'mouth' );
	const pine = sim.resources.list.filter( ( r ) => r.kind === 'pine' ).sort( ( a, b ) => Math.hypot( a.x - v.pos.x, a.z - v.pos.z ) - Math.hypot( b.x - v.pos.x, b.z - v.pos.z ) )[ 0 ];
	assert.equal( mark( sim, pine.id, 'fell' ), null, 'the pine is marked to be felled' );
	read.again = walk( pine.id );
	begin( { tool: 'do', args: { action: 'put', item: 'log', count: 1 } } );
	lies = { x: sim.state.piles.at( - 1 ).x, z: sim.state.piles.at( - 1 ).z, turn: 0 };
	read.fell = stay( { tool: 'do', args: { action: 'fell', place: pine.id } }, 12, 'low', { face: { x: pine.x, z: pine.z } } );
	const fire = built( 'campfire', - 6, 8 );
	fire.worked = { ...buildingKind( 'campfire' ).work };
	fire.stored = 10;
	read.walks = [ walk( fire.id ) ];
	read.sit = stay( { tool: 'wait', args: { seconds: 100000 } }, 14, 'sit', { posture: 'sit', seat: { x: fire.x + 0.85, z: fire.z, turn: - Math.PI / 2 } } );
	read.walks.push( walk( chest.id ) );
	v.needs.energy = 25;
	read.lie = stay( { tool: 'do', args: { action: 'sleep', place: 'ground' } }, 16, 'lie', { posture: 'lie' } );
	read.walks.push( walk( pine.id ) );
	bagOf( sim, v ).items.stone = 2;
	lies = { x: v.pos.x + 0.5, z: v.pos.z + 0.5, turn: 1 };
	const bed = built( 'bed', 0, - 10 );
	bed.worked = { ...buildingKind( 'bed' ).work };
	deck = { x: bed.x, z: bed.z, turn: Math.atan2( - bed.x, - bed.z ) + Math.PI / 2 };
	read.walks.push( walk( bed.id ) );
	v.needs.energy = 25;
	read.bed = stay( { tool: 'do', args: { action: 'sleep', place: bed.id } }, 16, 'lie', { posture: 'lie', seat: deck } );
	[ read.halts, read.hastes ] = [ halts, hastes ].map( ( off ) => runs.map( ( { ways, asked } ) => off( ways, asked, FRAME, leg )[ 0 ] ).reduce( ( a, b ) => Math.max( a, b ) ) );
	return read;

}

/** The rules a play breaks, by what it read. */
function judge( name, r ) {

	const broken = [], rule = ( kept, said ) => {

		if ( ! kept ) broken.push( said );

	};
	const slipping = r.slips / r.stands, replays = r.replays / r.going;
	rule( r.jump[ 0 ] < JUMP, `the ${ name }'s ${ r.jump[ 1 ] }: its speed jumps by ${ r.jump[ 0 ].toFixed( 1 ) } m/s in a frame` );
	rule( r.jerk[ 0 ] < JERK, `the ${ name }'s ${ r.jerk[ 1 ] } jerks: its turning speed changes by ${ r.jerk[ 0 ].toFixed( 1 ) } rad/s in a frame` );
	rule( r.wrung < WRUNG && r.rolled < ROLLED && r.bent < BENT, `the ${ name }'s arm is wrung: a hand is turned about its forearm by ${ r.wrung.toFixed( 2 ) } rad and bent from it by ${ r.bent.toFixed( 2 ) }, a forearm turned by ${ r.rolled.toFixed( 2 ) }` );
	rule( r.step < STEP && r.spin < SPIN, `the ${ name } is moved by ${ r.step.toFixed( 3 ) } m and turned by ${ r.spin.toFixed( 3 ) } rad in a frame` );
	rule( replays < AGAIN, `the ${ name } makes the same part of a stride again in ${ ( replays * 100 ).toFixed( 1 ) } % of the frames it walks` );
	rule( slipping < SLIPPING, `the ${ name }'s feet slip in ${ ( slipping * 100 ).toFixed( 1 ) } % of the frames they are on the ground` );
	rule( r.sunk[ 0 ] < SUNK, `the ${ name }'s foot is ${ r.sunk[ 0 ].toFixed( 3 ) } m in the ground at ${ r.sunk[ 1 ].toFixed( 2 ) } s` );
	rule( r.trail < TRAIL, `the ${ name } walks ${ r.trail.toFixed( 2 ) } m behind its point` );
	rule( r.halts < HALTS, `the ${ name } nearly stops on its way: it goes slower than it is sent on by ${ r.halts.toFixed( 2 ) } of that` );
	rule( r.hastes < HASTES, `the ${ name } hurries: it goes quicker than it is sent on by ${ r.hastes.toFixed( 2 ) } of that` );
	for ( const [ what, walk, seconds ] of [ [ 'to the site', r.carry, SETTLE + TAKES ], [ 'to the pine', r.again, SETTLE + TAKES ], [ 'to the fire', r.walks[ 0 ], SETTLE ], [ 'up from its seat', r.walks[ 1 ], RISEN ], [ 'up from the ground', r.walks[ 2 ], RISEN ], [ 'to the bed', r.walks[ 3 ], SETTLE + TAKES ] ] ) {

		rule( walk.there !== null && walk.there < seconds, `the ${ name }, going ${ what }, stands there ${ walk.there === null ? 'never' : `${ walk.there.toFixed( 1 ) } s late` }` );

	}
	for ( const [ what, stay, seconds ] of [ [ 'building', r.build, LAYS ], [ 'felling', r.fell, LAYS ], [ 'sitting', r.sit, 0 ], [ 'lying on the ground', r.lie, 0 ], [ 'lying on a bed', r.bed, LAYS ] ] ) rule( stay.after < TURNS + seconds && stay.shown > 0.5, `the ${ name }, ${ what }, shows it after ${ stay.after.toFixed( 1 ) } s, for ${ ( stay.shown * 100 ).toFixed( 0 ) } % of the time from then` );
	rule( r.eat.shown > 0, `the ${ name } brings what it eats to its mouth` );
	for ( const [ what, walk ] of [ [ 'to the site', r.carry ], [ 'to the pine', r.again ], [ 'to the bed', r.walks[ 3 ] ] ] ) rule( walk.taken < TAKEN && walk.held === 1, `the ${ name }, going ${ what }, has its load after ${ walk.taken.toFixed( 1 ) } s, and for ${ ( walk.held * 100 ).toFixed( 0 ) } % of the way from there` );
	rule( r.load[ 0 ] < LOADED, `the ${ name }'s load's speed jumps by ${ r.load[ 0 ].toFixed( 1 ) } m/s in a frame at ${ r.load[ 1 ].toFixed( 2 ) } s` );
	rule( r.lies < LAID, `the ${ name }'s load lies ${ r.lies.toFixed( 3 ) } m off the ground` );
	rule( r.trod < TROD, `the ${ name } has a foot in the load, ${ r.trod.toFixed( 3 ) } m deep, as its hands come to it or leave it` );
	rule( r.within < r.beside * WITHIN, `the ${ name }'s feet stand in what lies there in ${ ( r.within / r.beside * 100 ).toFixed( 1 ) } % of the frames` );
	rule( r.laid.length === 2 && Math.max( ...r.laid ) < PLACED, `the ${ name }'s load is laid ${ r.laid.map( ( d ) => d.toFixed( 3 ) ).join( ', ' ) } m off where it is to lie, of 2 times` );
	rule( r.loose < r.held * LOOSE, `the ${ name }'s hands are off the load they hold in ${ ( r.loose / r.held * 100 ).toFixed( 1 ) } % of the frames` );
	rule( r.away < r.held * AWAY, `the ${ name }'s palms are turned from the load they hold in ${ ( r.away / r.held * 100 ).toFixed( 1 ) } % of the frames` );
	rule( r.goes[ 0 ] < HURRIED, `the ${ name }'s load goes at ${ r.goes[ 0 ].toFixed( 1 ) } m/s before the body at ${ r.goes[ 1 ].toFixed( 2 ) } s` );
	rule( r.build.down === 1, `the ${ name } builds with the log on the ground` );
	for ( const [ what, stay ] of [ [ 'sits', r.sit ], [ 'lies', r.bed ] ] ) rule( stay.off < SEATED && stay.turned < TURNED, `the ${ name } ${ what } ${ stay.off.toFixed( 3 ) } m and ${ stay.turned.toFixed( 3 ) } rad off its place` );
	for ( const [ what, stay ] of [ [ 'to its seat', r.sit ], [ 'on its bed', r.bed ] ] ) rule( stay.slid < BESIDE, `the ${ name } goes down ${ what } from ${ stay.slid.toFixed( 2 ) } m off` );
	rule( r.bed.down === 1, `the ${ name } sleeps with the stones on the ground` );
	return broken;

}

const said = [];
let frames = 0;
for ( const [ name, parts ] of Object.entries( LIBRARIES ) ) {

	const library = await readLibrary( parts.map( ( p ) => files.get( p ) ) ), choice = new MotionChoice( library );
	for ( const way of [ ...MOTIONS, 'free', 'front', 'shoulder', 'sit', 'lie' ] ) assert.ok( library.runs[ library.ways.indexOf( way ) ]?.length > 0, `the ${ name }'s library shows the way of moving '${ way }'` );
	const r = play( choice, { trace: TRACE === name } );
	assert.equal( judge( name, r ).join( '; ' ), '', `the ${ name }'s movements keep the rules` );
	assert.equal( play( choice ).marks, r.marks, `the same game shows the ${ name }'s same movements` );
	for ( const pick of BODIES.slice( 1 ) ) assert.equal( judge( name, play( choice, { pick } ) ).join( '; ' ), '', `the movements of the ${ name } of ${ pick } keep the rules` );
	frames += r.frames * BODIES.length;
	said.push( `${ name }: feet slip in ${ ( r.slips / r.stands * 100 ).toFixed( 1 ) } % of the frames they are on the ground and are ${ r.sunk[ 0 ].toFixed( 3 ) } m in it at most, a joint's speed jumps by ${ r.jump[ 0 ].toFixed( 1 ) } m/s and its turning by ${ r.jerk[ 0 ].toFixed( 1 ) } rad/s at most, a hand turned by ${ r.wrung.toFixed( 2 ) } and bent by ${ r.bent.toFixed( 2 ) } rad, a forearm by ${ r.rolled.toFixed( 2 ) }, ${ r.trail.toFixed( 2 ) } m behind at most, seated within ${ Math.max( r.sit.off, r.bed.off ).toFixed( 3 ) } m, down from ${ Math.max( r.sit.slid, r.bed.slid ).toFixed( 2 ) } m off at most, a load at ${ r.goes[ 0 ].toFixed( 1 ) } m/s, its speed jumping by ${ r.load[ 0 ].toFixed( 1 ) }, a foot in it by ${ r.trod.toFixed( 3 ) } m, one that stands in it as it lies there in ${ ( r.within / r.beside * 100 ).toFixed( 1 ) } %, laid ${ Math.max( ...r.laid ).toFixed( 3 ) } m off its place, hands off it in ${ ( r.loose / r.held * 100 ).toFixed( 1 ) } % and palms turned from it in ${ ( r.away / r.held * 100 ).toFixed( 1 ) } % of the frames that hold it` );
	if ( FAULTS_TOO ) for ( const [ fault, how, message ] of FAULTS ) {

		const broken = judge( name, play( choice, how ) );
		assert.ok( broken.some( ( said ) => message.test( said ) ), `the ${ name }, ${ fault }, must break the rule ${ message }, and breaks: ${ broken.join( '; ' ) || 'none' }` );

	}

}
console.log( `verify-bodies: ${ frames } frames; ${ said.join( '; ' ) }${ FAULTS_TOO ? `; ${ FAULTS.length } planted faults found with each library` : '' } (${ assertions() } assertions)` );
