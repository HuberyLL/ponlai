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
// - no arm is wrung: a hand is turned about its forearm, and the forearm about its own length, by at
//   most WRUNG, and a hand bends from it by at most BENT;
// - feet hold the ground: of the frames in which a foot is planted (the capture's own contact), at
//   most SLIPPING have its toes moving faster than SLIP over the ground;
// - it walks in strides: of the frames in which it goes quicker than GOES, at most AGAIN are of a
//   moment of the library it left less than a stride (STRIDE) before, which would be the same half
//   step made over and over;
// - it goes where it is sent: while it walks it stays within TRAIL of its point, after a rest, a
//   piece of work or the taking up of its load once it has caught up, and within SETTLE seconds of
//   its point's stop (RISEN where it was sent off as it rested) it stands within REST of it, facing
//   as asked;
// - it rests where it is to: seated and lying within SEATED of the seat and TURNED of its way, and
//   goes down no further than BESIDE from there: it walks to its seat and never slides to it;
// - each piece of work and each rest shows its movement (`shows`), for more than half of the time once
//   the figure has come to it;
// - a load goes from the ground to the hands and back without a jump (LOADED), and lies still on the
//   ground, within LAID of it, whenever no hand has it: while the body works and while it rests. It
//   is taken up from before the feet and put down there, not on them (TROD), and where the game says
//   that it lies it is taken from and laid, to PLACED;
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
// never sits down, one whose load is in its hands at once, one that treads in the load it takes up, one
// that lays it wherever it stands, one whose load stays in the air it was let go of in, one whose hands
// do not come to the load, one whose palms stay as the capture has them, one that lifts a load from the
// ground in the time the captured one took from a table, one that works with the load in its hands, one
// with a hand turned over, and one whose shin twitches. Each must fail the rule it breaks.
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
import { Choice, J, JOINTS, Performer, readLibrary } from '../../packages/motion/index.ts';
import { palmsOf } from '../../packages/motion/Library.ts';
import { PARENT, STANDARD } from '../../packages/motion/Skeleton.ts';
import { from as since, mul, toVector, turn as turned } from '../../packages/motion/quat.ts';
import { input, placeFirst, supply } from './game-fixture.mjs';
import { FAULTS_TOO } from './planted-faults.mjs';

const TRACE = process.argv.includes( '--trace' ) ? process.argv[ process.argv.indexOf( '--trace' ) + 1 ] : null;
const FRAME = 1 / 60, DAY = 1440, TICKS = SECONDS_PER_GAME_DAY / DAY;
/** m/s a joint's speed may change by in a frame; m, and rad, the place and the facing may move by */
const JUMP = 5, STEP = 0.06, SPIN = 0.2;
/** rad/s a joint's turning speed may change by in a frame; rad a hand may be turned about its forearm, and a
 * forearm about its own length, and a hand bend from it */
const JERK = 15, WRUNG = 1.3, BENT = 1.5;
/** m/s from which a planted foot slips, and the share of its frames in which it may */
const SLIP = 0.15, SLIPPING = 0.12;
/** m/s a load may go at, seen from the body that holds it; m round a load's edge that belong to both faces */
const HURRIED = 2.5, EDGE = 0.04;
/** m/s, s, and the share of the frames */
const GOES = 0.35, STRIDE = 0.7, AGAIN = 0.02;
/** m a figure may trail its point as it walks; seconds to stand where it was sent, and to do so where it
 * was sent off as it rested, and more with a load to take up first; to do what it came for, and more with
 * a load to put down first; how near (m, rad) */
const TRAIL = 1.6, SETTLE = 4, RISEN = 12, TAKES = 2, TURNS = 9, LAYS = 5, REST = 0.35, FACING = 0.6;
/** m, and rad, off its seat (people shift a little as they sit) */
const SEATED = 0.02, TURNED = 0.09;
/** m, and the height of its hips (legs) under which it is going down */
const BESIDE = 0.8, LOW = 0.8;
/** s to take up what is to be carried; m/s a load's speed may change by in a frame; m it may be off
 * the ground it lies on, but for the ground's bumps under it, a foot in it, how far off the place it
 * is to lie at, and a palm off the load it holds, and the shares of the frames in which one may be
 * further, and turned further from the way to it (the cosine) */
const TAKEN = 8, LOADED = 2, LAID = 0.01, BUMP = 0.08, TROD = 0.06, PLACED = 0.05, HELD = 0.05, LOOSE = 0.02, FACED = 0.5, AWAY = 0.05;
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
class Cut extends Performer { follow( ...a ) { super.follow( ...a ); this.inertia.reset(); this.rootOff.fill( 0 ); } }
class Loose extends Performer { fit( ...a ) { this.feet.reset(); super.fit( ...a ); } }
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
/** its loads are taken up, and put down, as if they were as thin as a line, and its feet nowhere, nor do they
 * step out of them */
class Trampling extends Performer {

	constructor( ...a ) {

		super( ...a );
		const { feet } = this, fits = feet.fit.bind( feet );
		feet.fit = ( dt, how, ground ) => fits( dt, { ...how, thing: null }, ground );

	}
	kind( ...a ) {

		super.kind( ...a );
		this.wish.deep = - 1;

	}

}
class Careless extends Performer { aim( intent, ground ) { return super.aim( { ...intent, lies: null }, ground ); } }
class Dawdling extends Performer { step( dt, ...a ) { super.step( dt * 0.5, ...a ); } }
/** it slows to half its pace once it has gone for a while */
class Flagging extends Performer {

	step( dt, ...a ) {

		this.gone = Math.hypot( this.going[ 0 ], this.going[ 1 ] ) > GOES ? ( this.gone ?? 0 ) + dt : 0;
		super.step( this.gone > 5 ? dt * 0.5 : dt, ...a );

	}

}
class Deaf extends Performer { wayOf( name ) { return super.wayOf( name === 'sit' ? 'free' : name ); } }
class Halting extends Performer {

	step( ...a ) {

		super.step( ...a );
		this.steps = ( this.steps ?? 0 ) + 1;
		const { library } = this, at = Math.floor( this.at );
		if ( this.steps % 24 === 0 && ! this.arrival && this.shows === 'free' ) this.follow( { frame: Math.max( at - 12, library.stretches[ library.stretch[ at ] ].start ), mirrored: this.mirrored, cost: 0, arrival: null }, this.quicker );

	}

}
/** a body whose hands' `fit` is `fit( fits, hands, args )` */
const handed = ( fit ) => class extends Performer {

	constructor( ...a ) {

		super( ...a );
		const { hands } = this, fits = hands.fit.bind( hands );
		hands.fit = ( ...args ) => fit( fits, hands, args );

	}

};
const Snatching = handed( ( fits, hands, args ) => {

	fits( ...args );
	if ( hands.held ) for ( const o of [ hands.gap, hands.gapRate ] ) o.fill( 0 );

} );
const Floating = handed( ( fits, hands, [ dt, by, ground ] ) => fits( dt, by, ( x, z ) => ground( x, z ) + 0.1 ) );
const Empty = handed( ( fits, hands, args ) => {

	hands.arms.reach = () => 0;
	fits( ...args );

} );
const Facing = handed( ( fits, hands, args ) => {

	hands.arms.lie = hands.arms.face = () => {};
	fits( ...args );

} );
const Hurrying = handed( ( fits, hands, args ) => {

	fits( ...args );
	hands.pace = 1;

} );
/** a joint of it turned about its own length by `by( the steps it has made )` (rad) */
const twisted = ( joint, axis, by ) => class extends Performer {

	step( ...a ) {

		super.step( ...a );
		const half = by( this.steps = ( this.steps ?? 0 ) + 1 ) / 2, q = [ 0, 0, 0, Math.cos( half ) ];
		q[ axis ] = Math.sin( half );
		mul( this.turns, joint * 4, this.turns, joint * 4, q, 0 );

	}

};
const Clutching = handed( ( fits, hands, args ) => {

	fits( ...args );
	hands.held ||= hands.load !== null;

} );
const FAULTS = [
	[ 'passing from one moment to another at once', { Body: Cut }, /its speed jumps/ ],
	[ 'its feet as the capture has them', { Body: Loose }, /planted feet slip/ ],
	[ 'drawn on its point', { glides: true }, /planted feet slip/ ],
	[ 'going back half a step each half step', { Body: Halting }, /the same part of a stride/ ],
	[ 'resting wherever it comes to', { Body: Anywhere }, /off its place/ ],
	[ 'put on its seat as it goes for it', { Body: Early }, /is moved by/ ],
	[ 'going down wherever it stands', { Body: Hasty }, /goes down/ ],
	[ 'moving at half its pace', { Body: Dawdling }, /s late/ ],
	[ 'slowing down on its way', { Body: Flagging }, /behind its point/ ],
	[ 'never sitting down', { Body: Deaf }, /shows it after/ ],
	[ 'its load in its hands at once', { Body: Snatching }, /load's speed jumps/ ],
	[ 'its feet in the load it takes up', { Body: Trampling }, /a foot in the load/ ],
	[ 'laying its load wherever it stands', { Body: Careless }, /load is laid/ ],
	[ 'its load let go of in the air', { Body: Floating }, /load lies/ ],
	[ 'its hands not coming to its load', { Body: Empty }, /hands are off/ ],
	[ 'its palms as the capture has them', { Body: Facing }, /palms are turned from the load/ ],
	[ 'its load up as soon as the capture\'s', { Body: Hurrying }, /load goes at/ ],
	[ 'its load in its hands as it works', { Body: Clutching }, /with the log on the ground/ ],
	[ 'a hand turned over', { Body: twisted( J.leftHand, 0, () => Math.PI / 2 ) }, /wrung/ ],
	[ 'a shin that twitches', { Body: twisted( J.leftLowerLeg, 1, ( n ) => n % 300 < 3 ? 0.5 : 0 ) }, /jerks/ ],
];

/** the bodies that play the day, by their `pick` (Performer.ts `put`): each goes about its work in its own
 * order. The second gets up from it by way of a capture that has just let go of something. */
const BODIES = [ 0.37, 0.89 ];

/**
 * A day of one islander. `Body`: the performer that moves its figure. `glides`: its figure is drawn
 * on its point. `pick`: which body it is.
 */
function play( choice, { Body = Performer, glides = false, trace = false, pick = BODIES[ 0 ] } = {} ) {

	const sim = newGame( input, { startHour: 8 } ), v = sim.state.villagers[ 0 ], drawn = new Drawn();
	drawn.attach( choice, { leg: 0.9, offsets: STANDARD }, pick );
	const me = drawn.performer = new Body( choice, drawn.performer.body );
	let deck = null, rest = null, load = null, lies = null, t = 0, last = null, catching = false, going = false, nears = false;
	const ground = ( x, z ) => sim.grid.height( x, z ) + ( deck && onDeck( deck, x - deck.x, z - deck.z ) ? DECK_TOP : 0 );
	const kindOf = ( place ) => typeof place === 'string' ? sim.resources.get( place )?.kind : undefined;
	const read = { frames: 0, jump: [ 0, '' ], step: 0, spin: 0, planted: 0, slips: 0, trail: 0, marks: 0, going: 0, replays: 0, load: [ 0, 0 ], lies: 0, laid: [], trod: 0, held: 0, loose: 0, away: 0, goes: [ 0, 0 ], jerk: [ 0, '' ], wrung: 0, rolled: 0, bent: 0 }, visits = new Map();
	// what its hands have to do with: how it moves, how it lies, and how near the palms are to it as
	// they hold it
	let thing = null;
	const palms = new Float64Array( 6 );
	const carried = ( { x, z, turn } ) => {

		const { load: had, held, at, turn: way, tip } = me.hands, { leg } = me.body;
		if ( ! had ) {

			thing = null;
			return;

		}
		const seen = [ at[ 0 ] - x, at[ 2 ] - z ], now = { had, held, at: [ ...at ], rate: null, from: [ seen[ 0 ] * Math.cos( turn ) - seen[ 1 ] * Math.sin( turn ), at[ 1 ], seen[ 0 ] * Math.sin( turn ) + seen[ 1 ] * Math.cos( turn ) ] };
		if ( thing?.had === had && held && thing.held ) {

			const goes = Math.hypot( ...now.from.map( ( p, k ) => p - thing.from[ k ] ) ) / FRAME;
			if ( goes > read.goes[ 0 ] ) read.goes = [ goes, t ];

		}
		if ( thing?.had === had ) {

			now.rate = now.at.map( ( p, k ) => ( p - thing.at[ k ] ) / FRAME );
			const jump = thing.rate ? Math.hypot( ...now.rate.map( ( r, k ) => r - thing.rate[ k ] ) ) : 0;
			if ( jump > read.load[ 0 ] ) read.load = [ jump, t ];
			// (where it lay as it is taken up, and where it is laid once it is no longer wanted)
			if ( lies && ( held && ! thing.held && had === load || ! held && thing.held && had !== load ) ) read.laid.push( Math.hypot( thing.at[ 0 ] - lies.x, thing.at[ 2 ] - lies.z ) );
			// (as it is taken up, and as it is let go of: how far in it the end of a foot is)
			if ( held !== thing.held ) for ( const [ a, b ] of [ [ J.leftFoot, J.leftToes ], [ J.rightFoot, J.rightToes ] ] ) for ( const u of [ 0, 1, 1.4 ] ) {

				const [ fx, fz ] = [ 0, 2 ].map( ( k ) => me.places[ a * 3 + k ] + ( me.places[ b * 3 + k ] - me.places[ a * 3 + k ] ) * u ), c = Math.cos( turn ), s = Math.sin( turn );
				const px = x + fx * c + fz * s - at[ 0 ], pz = z + fz * c - fx * s - at[ 2 ];
				read.trod = Math.max( read.trod, Math.min( had.half[ 0 ] - Math.abs( px * Math.cos( way ) - pz * Math.sin( way ) ), had.half[ 2 ] - Math.abs( px * Math.sin( way ) + pz * Math.cos( way ) ) ) );

			}

		}
		thing = now;
		if ( ! held ) {

			// (its middle and its ends: the lowest of them is on the ground, and where the body chose
			// the ground itself the highest no further off than a bump)
			const S = Math.sin( way ), C = Math.cos( way ), off = [ - 1, 0, 1 ].map( ( e ) => {

				const long = had.half[ 2 ] * e;
				return at[ 1 ] - had.half[ 1 ] + long * Math.tan( tip ) - ground( at[ 0 ] + S * long, at[ 2 ] + C * long );

			} );
			read.lies = Math.max( read.lies, Math.abs( Math.min( ...off ) ), lies ? 0 : Math.max( ...off ) - BUMP );
			return;

		}
		palmsOf( me.turns, me.places.map( ( v ) => v / leg ), palms, 0 );
		// (each palm in the load's own frame: how far off it, and whether it is turned to a face it is at)
		const c = Math.cos( turn ), s = Math.sin( turn ), C = Math.cos( way ), S = Math.sin( way ), level = ( [ px, py, pz ] ) => {

			const along = px * S + pz * C;
			return [ px * C - pz * S, py * Math.cos( tip ) - along * Math.sin( tip ), along * Math.cos( tip ) + py * Math.sin( tip ) ];

		};
		const faces = [], off = [ 0, 3 ].map( ( o, i ) => {

			const px = x + ( palms[ o ] * c + palms[ o + 2 ] * s ) * leg - at[ 0 ], pz = z + ( palms[ o + 2 ] * c - palms[ o ] * s ) * leg - at[ 2 ], py = me.height + palms[ o + 1 ] * leg - at[ 1 ];
			const flat = level( [ px, py, pz ] ), n = [ 0, 0, 0 ];
			turned( n, 0, me.turns, [ J.leftHand, J.rightHand ][ i ] * 4, [ 0, - 1, 0 ], 0 );
			const palm = level( [ n[ 0 ] * c + n[ 2 ] * s, n[ 1 ], n[ 2 ] * c - n[ 0 ] * s ] );
			faces.push( flat.some( ( d, k ) => Math.abs( d ) > had.half[ k ] - EDGE && palm[ k ] * Math.sign( d ) < - FACED ) );
			const out = flat.map( ( d, k ) => Math.abs( d ) - had.half[ k ] );
			return Math.max( Math.hypot( ...out.map( ( d ) => Math.max( d, 0 ) ) ), - Math.max( ...out ) );

		} );
		read.held ++;
		if ( ( had.id === 'stone' ? Math.max( ...off ) : Math.min( ...off ) ) > HELD ) read.loose ++;
		if ( had.id === 'stone' ? ! faces.every( Boolean ) : ! faces.every( ( to, i ) => to || off[ i ] > HELD ) ) read.away ++;

	};
	const frame = () => {

		sim.advance( FRAME, DAY );
		const { items } = bagOf( sim, v );
		load = items.log ? LOADS.log : items.stone ? LOADS.stone : null;
		drawn.step( v, sim.alpha, rest, load, lies, FRAME, TICKS, ground, kindOf );
		t += FRAME;
		read.frames ++;
		const px = v.prev.x + ( v.pos.x - v.prev.x ) * sim.alpha, pz = v.prev.z + ( v.pos.z - v.prev.z ) * sim.alpha;
		const place = glides ? { x: px, z: pz, turn: me.place.turn } : me.place, c = Math.cos( place.turn ), s = Math.sin( place.turn );
		const at = new Float64Array( JOINTS.length * 3 );
		for ( let j = 0; j < JOINTS.length; j ++ ) {

			const [ x, y, z ] = me.places.subarray( j * 3, j * 3 + 3 );
			at.set( [ place.x + x * c + z * s, me.height + y, place.z + z * c - x * s ], j * 3 );

		}
		const { frame: moment, mirrored } = me.moment, contact = choice.library.contact[ moment ];
		const planted = [ 0, 1 ].map( ( i ) => ( contact >> ( mirrored ? 1 - i : i ) & 1 ) === 1 );
		const now = { at, rate: null, planted, x: place.x, z: place.z, turn: place.turn, bends: new Float64Array( JOINTS.length * 4 ), spins: null };
		for ( let j = 1; j < JOINTS.length; j ++ ) since( now.bends, j * 4, me.turns, PARENT[ j ] * 4, me.turns, j * 4 );
		for ( const hand of [ J.leftHand, J.rightHand ] ) {

			const roll = ( o ) => Math.abs( wrap( 2 * Math.atan2( now.bends[ o ], now.bends[ o + 3 ] ) ) ), o = hand * 4;
			read.wrung = Math.max( read.wrung, roll( o ) );
			read.rolled = Math.max( read.rolled, roll( o - 4 ) );
			read.bent = Math.max( read.bent, 2 * Math.acos( Math.min( Math.hypot( now.bends[ o ], now.bends[ o + 3 ] ), 1 ) ) );

		}
		if ( last ) {

			now.rate = at.map( ( x, i ) => ( x - last.at[ i ] ) / FRAME );
			read.step = Math.max( read.step, Math.hypot( now.x - last.x, now.z - last.z ) );
			read.spin = Math.max( read.spin, Math.abs( wrap( now.turn - last.turn ) ) );
			going = Math.hypot( now.x - last.x, now.z - last.z ) > GOES * FRAME;
			nears = ( now.x - last.x ) * ( px - last.x ) + ( now.z - last.z ) * ( pz - last.z ) > 0;
			if ( going ) {

				read.going ++;
				const left = visits.get( moment * 2 + ( mirrored ? 1 : 0 ) );
				if ( left !== undefined && t - left > 3 * FRAME && t - left < STRIDE ) read.replays ++;

			}
			for ( let j = 0; last.rate && j < JOINTS.length; j ++ ) {

				const d = Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => now.rate[ j * 3 + k ] - last.rate[ j * 3 + k ] ) );
				if ( d > read.jump[ 0 ] ) read.jump = [ d, `${ JOINTS[ j ] } at ${ t.toFixed( 2 ) } s` ];

			}
			now.spins = new Float64Array( JOINTS.length * 3 );
			for ( let j = 1; j < JOINTS.length; j ++ ) {

				const q = [ 0, 0, 0, 0 ];
				since( q, 0, last.bends, j * 4, now.bends, j * 4 );
				toVector( now.spins, j * 3, q[ 3 ] < 0 ? q.map( ( v ) => - v ) : q, 0 );
				if ( ! last.spins ) continue;
				const d = Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => now.spins[ j * 3 + k ] - last.spins[ j * 3 + k ] ) ) / FRAME;
				if ( d > read.jerk[ 0 ] ) read.jerk = [ d, `${ JOINTS[ j ] } at ${ t.toFixed( 2 ) } s` ];

			}
			for ( const [ i, toes ] of [ J.leftToes, J.rightToes ].entries() ) {

				if ( ! ( planted[ i ] && last.planted[ i ] ) ) continue;
				read.planted ++;
				if ( Math.hypot( now.rate[ toes * 3 ], now.rate[ toes * 3 + 2 ] ) > SLIP ) read.slips ++;

			}

		}
		last = now;
		carried( place );
		visits.set( moment * 2 + ( mirrored ? 1 : 0 ), t );
		read.marks = ( read.marks * 31 + moment * 2 + ( mirrored ? 1 : 0 ) ) % 1e9;
		// a figure that rested or worked, or has its load to take up first, trails by what that took and by
		// its turning round, until it goes after its point and is back
		const behind = Math.hypot( px - place.x, pz - place.z );
		if ( ! v.path || load && ! ( me.hands.held && me.hands.load === load ) || ! choice.library.travels[ choice.library.ways.indexOf( me.shows ) ] ) catching = true;
		else if ( going && nears && behind < TRAIL * 0.7 ) catching = false;
		if ( v.path && ! catching ) read.trail = Math.max( read.trail, behind );
		if ( trace && read.frames % 10 === 0 ) console.log( [ t.toFixed( 2 ), px.toFixed( 2 ), pz.toFixed( 2 ), place.x.toFixed( 2 ), place.z.toFixed( 2 ), place.turn.toFixed( 2 ), me.moves, me.shows ?? '-', moment, me.hands.load ? me.hands.held ? 'holds' : 'lies' : '' ].join( '\t' ) );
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
			const has = load && me.hands.held && me.hands.load === load;
			if ( has && taken === Infinity ) taken = n / 60;
			if ( taken === Infinity ) continue;
			frames ++;
			if ( has ) held ++;

		}
		assert.equal( v.path, null, `the walk to ${ place } ends` );
		let there = null;
		for ( let n = 0; n < 60 * 25 && there === null; n ++ ) {

			const { behind } = frame();
			if ( behind < REST && Math.abs( wrap( me.place.turn - Math.atan2( v.facing.x, v.facing.z ) ) ) < FACING ) there = n / 60;

		}
		return { taken, held: held / frames, there };

	};
	// works or rests for some seconds: how much of them showed the way, from when it first did
	const stay = ( call, seconds, way, how = null ) => {

		if ( call ) begin( call );
		rest = how;
		const seat = how?.seat;
		let first = - 1, shown = 0, down = 0, slid = 0, up = false;
		for ( let n = 0; n < seconds * 60; n ++ ) {

			frame();
			// (from when it stands: it may have stooped to set its load down)
			const low = me.places[ J.hips * 3 + 1 ] < LOW * me.body.leg;
			if ( me.moves === way && ! low ) {

				up = true;
				slid = 0;

			}
			if ( seat && up && me.moves === way && low ) slid = Math.max( slid, Math.hypot( me.place.x - seat.x, me.place.z - seat.z ) );
			if ( me.shows === way ) {

				if ( first < 0 ) first = n;
				shown ++;
				if ( me.hands.load && ! me.hands.held ) down ++;

			}

		}
		return { slid, after: first < 0 ? Infinity : first / 60, shown: first < 0 ? 0 : shown / ( seconds * 60 - first ), down: down / Math.max( shown, 1 ),
			off: seat ? Math.hypot( me.place.x - seat.x, me.place.z - seat.z ) : 0, turned: seat ? Math.abs( wrap( me.place.turn - seat.turn ) ) : 0 };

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
	read.walks.push( walk( bed.id ) );
	deck = { x: bed.x, z: bed.z, turn: Math.atan2( - bed.x, - bed.z ) + Math.PI / 2 };
	v.needs.energy = 25;
	read.bed = stay( { tool: 'do', args: { action: 'sleep', place: bed.id } }, 16, 'lie', { posture: 'lie', seat: deck } );
	return read;

}

/** The rules a play breaks, by what it read. */
function judge( name, r ) {

	const broken = [], rule = ( kept, said ) => {

		if ( ! kept ) broken.push( said );

	};
	const slipping = r.slips / r.planted, replays = r.replays / r.going;
	rule( r.jump[ 0 ] < JUMP, `the ${ name }'s ${ r.jump[ 1 ] }: its speed jumps by ${ r.jump[ 0 ].toFixed( 1 ) } m/s in a frame` );
	rule( r.jerk[ 0 ] < JERK, `the ${ name }'s ${ r.jerk[ 1 ] } jerks: its turning speed changes by ${ r.jerk[ 0 ].toFixed( 1 ) } rad/s in a frame` );
	rule( r.wrung < WRUNG && r.rolled < WRUNG && r.bent < BENT, `the ${ name }'s arm is wrung: a hand is turned about its forearm by ${ r.wrung.toFixed( 2 ) } rad and bent from it by ${ r.bent.toFixed( 2 ) }, a forearm turned by ${ r.rolled.toFixed( 2 ) }` );
	rule( r.step < STEP && r.spin < SPIN, `the ${ name } is moved by ${ r.step.toFixed( 3 ) } m and turned by ${ r.spin.toFixed( 3 ) } rad in a frame` );
	rule( replays < AGAIN, `the ${ name } makes the same part of a stride again in ${ ( replays * 100 ).toFixed( 1 ) } % of the frames it walks` );
	rule( slipping < SLIPPING, `the ${ name }'s planted feet slip in ${ ( slipping * 100 ).toFixed( 1 ) } % of their frames` );
	rule( r.trail < TRAIL, `the ${ name } walks ${ r.trail.toFixed( 2 ) } m behind its point` );
	for ( const [ what, walk, seconds ] of [ [ 'to the site', r.carry, SETTLE + TAKES ], [ 'to the pine', r.again, SETTLE + TAKES ], [ 'to the fire', r.walks[ 0 ], SETTLE ], [ 'up from its seat', r.walks[ 1 ], RISEN ], [ 'up from the ground', r.walks[ 2 ], RISEN ], [ 'to the bed', r.walks[ 3 ], SETTLE + TAKES ] ] ) {

		rule( walk.there !== null && walk.there < seconds, `the ${ name }, going ${ what }, stands there ${ walk.there === null ? 'never' : `${ walk.there.toFixed( 1 ) } s late` }` );

	}
	for ( const [ what, stay, seconds ] of [ [ 'building', r.build, LAYS ], [ 'felling', r.fell, LAYS ], [ 'sitting', r.sit, 0 ], [ 'lying on the ground', r.lie, 0 ], [ 'lying on a bed', r.bed, LAYS ] ] ) rule( stay.after < TURNS + seconds && stay.shown > 0.5, `the ${ name }, ${ what }, shows it after ${ stay.after.toFixed( 1 ) } s, for ${ ( stay.shown * 100 ).toFixed( 0 ) } % of the time from then` );
	rule( r.eat.shown > 0, `the ${ name } brings what it eats to its mouth` );
	for ( const [ what, walk ] of [ [ 'to the site', r.carry ], [ 'to the pine', r.again ], [ 'to the bed', r.walks[ 3 ] ] ] ) rule( walk.taken < TAKEN && walk.held === 1, `the ${ name }, going ${ what }, has its load after ${ walk.taken.toFixed( 1 ) } s, and for ${ ( walk.held * 100 ).toFixed( 0 ) } % of the way from there` );
	rule( r.load[ 0 ] < LOADED, `the ${ name }'s load's speed jumps by ${ r.load[ 0 ].toFixed( 1 ) } m/s in a frame at ${ r.load[ 1 ].toFixed( 2 ) } s` );
	rule( r.lies < LAID, `the ${ name }'s load lies ${ r.lies.toFixed( 3 ) } m off the ground` );
	rule( r.trod < TROD, `the ${ name } has a foot in the load, ${ r.trod.toFixed( 3 ) } m deep, as its hands come to it or leave it` );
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

	const library = await readLibrary( parts.map( ( p ) => files.get( p ) ) ), choice = new Choice( library );
	for ( const way of [ ...MOTIONS, 'free', 'front', 'shoulder', 'sit', 'lie' ] ) assert.ok( library.runs[ library.ways.indexOf( way ) ]?.length > 0, `the ${ name }'s library shows the way of moving '${ way }'` );
	const r = play( choice, { trace: TRACE === name } );
	assert.equal( judge( name, r ).join( '; ' ), '', `the ${ name }'s movements keep the rules` );
	assert.equal( play( choice ).marks, r.marks, `the same game shows the ${ name }'s same movements` );
	for ( const pick of BODIES.slice( 1 ) ) assert.equal( judge( name, play( choice, { pick } ) ).join( '; ' ), '', `the movements of the ${ name } of ${ pick } keep the rules` );
	frames += r.frames * BODIES.length;
	said.push( `${ name }: feet slip in ${ ( r.slips / r.planted * 100 ).toFixed( 1 ) } % of planted frames, a joint's speed jumps by ${ r.jump[ 0 ].toFixed( 1 ) } m/s and its turning by ${ r.jerk[ 0 ].toFixed( 1 ) } rad/s at most, a hand turned by ${ r.wrung.toFixed( 2 ) } and bent by ${ r.bent.toFixed( 2 ) } rad, a forearm by ${ r.rolled.toFixed( 2 ) }, ${ r.trail.toFixed( 2 ) } m behind at most, seated within ${ Math.max( r.sit.off, r.bed.off ).toFixed( 3 ) } m, down from ${ Math.max( r.sit.slid, r.bed.slid ).toFixed( 2 ) } m off at most, a load at ${ r.goes[ 0 ].toFixed( 1 ) } m/s, its speed jumping by ${ r.load[ 0 ].toFixed( 1 ) }, a foot in it by ${ r.trod.toFixed( 3 ) } m, laid ${ Math.max( ...r.laid ).toFixed( 3 ) } m off its place, hands off it in ${ ( r.loose / r.held * 100 ).toFixed( 1 ) } % and palms turned from it in ${ ( r.away / r.held * 100 ).toFixed( 1 ) } % of the frames that hold it` );
	if ( FAULTS_TOO ) for ( const [ fault, how, message ] of FAULTS ) {

		const broken = judge( name, play( choice, how ) );
		assert.ok( broken.some( ( said ) => message.test( said ) ), `the ${ name }, ${ fault }, must break the rule ${ message }, and breaks: ${ broken.join( '; ' ) || 'none' }` );

	}

}
console.log( `verify-bodies: ${ frames } frames; ${ said.join( '; ' ) }${ FAULTS_TOO ? `; ${ FAULTS.length } planted faults found with each library` : '' } (${ assertions() } assertions)` );
