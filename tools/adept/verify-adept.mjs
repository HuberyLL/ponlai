// Checks that a body which walks, runs, leaps, flies, rides a sword, sits, lets spells go and is struck (packages/adept/) moves as one body
// does whatever it is told and whenever, with no browser.
//
// It plays every thing the body can do (PLAYS), and then has it told at random what to do next, with no regard to what it is
// at (WILD), since a player's keys come so: a spell in the middle of a roll, a seat while it lands. A man and a woman play it,
// their skin as the page draws it (tools/motion/figures.mjs). It reads every frame, and holds that
// - nothing jumps: a joint's speed changes by at most JUMP in a frame, as its body sees it (as the world does where its feet leave the ground or meet
//   it), and its turning by JERK;
// - nor does the body: its own speed changes by at most LEAPT in a frame, which is what the hardest blow gives it;
// - who is on his feet stands on the ground, within STANDS of it, and stays there until he is told something else; and no sole goes
//   deeper into that than SINKS, or, of one who stands, is higher over it than FLOATS;
// - no part goes through another by more than INSIDE; of a body that is told at random one frame in a hundred may, and none by more
//   than DEEPEST;
// - no hand is wrung about its forearm by more than WRUNG, or bent from it by more than BENT;
// - what stands on a sword stands on it: its soles are within OFF of it, once it has stood for a moment;
// - a spell leaves the hand when it was to, within LATE, and two fingers that point at something point at it, within AIMED;
// - one that is held back stays in the hand until it is let go, and is out of it within LOOSED of that;
// - the keys are answered: the hand is under way ANSWERED after the word, and the body has its pace in SPED;
// - who asks for the next strike while he comes back from the last is at it AGAIN within that, whenever he asks;
// - and nothing is hasty for it: no hand goes faster than HASTY, as its chest sees it, or than THROWS, of who cuts or casts with his whole body;
// - a foot that has come to stand stays there until it is lifted: it goes along the ground no faster than SLIPS;
// - and who walks or runs goes as people do: his knees are bent as theirs are who were measured, within KNEES over a stride (its root mean square);
// - what he is asked to do on his feet he is at within SHOWN of the word;
// - and who goes down for it goes down, and comes up again: his hips do not turn back on the way by more than BOBS;
// - who has stood for a moment, wherever he came from, has each foot under its own hip, within UNDER, unless he stands ready for a fight;
// - on its feet: it is on its way SETSOFF after the word, at a walk as at a run, and goes on by no more than HALTS when it is let go of;
// - sent another way from a stand or a run, it faces that and goes there within TURNED;
// - and comes round as people do: its head gets there first and does not go PAST, and from a run its chest neither, by more than its arms have it swing;
// - its head goes with its trunk: its neck is CROOKED to a side by no more than a person's, and its trunk LIES over into a bend by no more than so;
// - and who goes straight on goes smoothly: nothing JOLTS his hips up or down, and nothing of his trunk or his head SWAYS farther from side to side, which is what
//   is seen of him from behind;
// - in the air, as fast as it can, it goes any way it is sent, back and aside too, as whoever looks at it sees that: at half its pace that way within SENT;
// - and who leaps, takes off or comes down goes on the way he went, within VEERS, and on the spot goes on facing as he did;
// - it looks at what it aims at: its face is within FACES of the way there, to either side, and its head tilted by no more;
// - a hand that has had the time gets to where it is to rest, but for RESTS: nothing of the body lies in its way;
// - seated, it is still, wherever it is looked at from: no joint goes faster than STILL;
// - the same calls give the same movements, to the last bit.
//
// Where a recording of a person tells what is natural, the limit is his. JUMP and JERK stand half over what recorded blows read (kicks
// are over it, and a body that is told at random may be as sudden as one of those: HURRIED; and runners who come round read more than those who run
// straight on: TURNING), and INSIDE is what one frame in a
// hundred of the library reads on these same two bodies, a hand that lies on a thigh above all, and DEEPEST what the deepest play at random does here.
// HASTY is what the hands of captured fighters go over in one frame of a hundred. THROWS is the same for what is done with the whole body, where the quickest
// of them is captured as it is: a fifth over the quickest hand of all the moves. The knees are those of Winter, "The Biomechanics and Motor Control of Human
// Gait" (1991), for a walk, and of runners at four metres a second (Novacheck, "The biomechanics of running", 1998).
// An adept goes by one person's strides, so his knees may be as far off the mean of many as those of the captured people the library was read from are on their takes alone, at
// the most (KNEES' limit).
// The others stand about a fifth over what is measured today. `--faults` plants a fault for each rule (FAULTS), and that rule must
// fail.
//
// Run it after a change to packages/adept/ or to how a rig is posed.
//
// Usage:
//   node tools/adept/verify-adept.mjs [<play>,...] [--table] [--faults] [--who p10,p03] [--wild n]
//
// Options:
//   <play>,...   only these plays (`wild0`, `wild1`, …: those at random)
//   --table      prints a line for each body and play: the worst of every measure, and its second
//   --faults     its planted faults too, those of the plays that are played: they prove the check
//   --who        the people it is played by
//   --wild n     how many plays at random (6), each of WILD seconds
//
// Output: one line on stdout with the frames read and the worst of each measure; a failed rule's play, second and joint
// on stderr.
//
// GPU lock and browser: neither. Cost: a minute or more for one person, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed; 2 bad usage, or the assets are missing (fetch them:
// node tools/repo/assets.mjs pull).
import '../kit/help.mjs';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { openFigures } from '../motion/figures.mjs';
import { Seen } from '../motion/seen.mjs';
import { seenFrom } from '../../packages/motion/quat.ts';
import { J, JOINTS } from '../../packages/motion/Skeleton.ts';

const ROOT = resolve( import.meta.dirname, '../..' ), FRAME = 2, ONE = 1 / 60, WILD = 20;
/** how much of a stride after it is farthest ahead a foot comes down at the most */
const LANDS = 0.14;
/** the share of its speed a joint may gain or lose in a frame */
const THROWN = 0.45;
/** m/s and rad/s in a frame, beyond that; m/s (hasty); m (halts and sways too); rad (faces and veers too); legs (rests); legs/s² (jolts); seconds; leapt: m/s in a frame */
const LIMITS = { throws: 11, jump: 1.6, jerk: 8, inside: 0.07, wrung: 1.35, bent: 1.3, off: 0.03, late: 0.03, loosed: 0.52, again: 0.4, aimed: 0.12, faces: 0.1, rests: 0.05, answered: 0.13, hasty: 4, slips: 1, sped: 0.55, setsOff: 0.88, halts: 1.8, turned: 0.7, sent: 1.42, veers: 0.32, still: 0.05, leapt: 24, stands: 0.1, sinks: 0.045, floats: 0.045, knees: 17, past: 0.14, crooked: 0.24, lies: 0.28, jolts: 14, sways: 0.037, bobs: 0.02, under: 0.15, shown: 0, same: 0 };
/** the same for one who turns round again and again at a run: what recorded runners read as they come round, in all but one frame of a thousand (jump) and at the most (jerk) */
const TURNING = { ...LIMITS, jump: 2.2, jerk: 8.7 };
/** and for what is done with the whole body, as captured fighters do it (jerk: a forearm that swings a blade is turned about itself as his arm is all but straight; floats: both heels are off the ground in
 * the middle of a step) */
const MOVING = { ...LIMITS, jump: 2.8, jerk: 18, slips: 1.6, inside: 0.087, floats: 0.085 };
/** and for one that is told at random, and in the middle of anything (jump: a recorded kick reads 2.2; throws: a hand begins what it is told from wherever it is) */
const HURRIED = { ...LIMITS, throws: 12.5, jump: 3.2, jerk: 18, floats: 0.085, hasty: 5.5, slips: 1.6, deepest: 0.085 };

const args = process.argv.slice( 2 ), value = ( name, other ) => args.includes( name ) ? args[ args.indexOf( name ) + 1 ] : other;
const only = args[ 0 ] && ! args[ 0 ].startsWith( '--' ) ? args[ 0 ].split( ',' ) : null, table = args.includes( '--table' ), who = value( '--who', 'p10,p03' ).split( ',' ), wilds = Number( value( '--wild', 6 ) );
if ( ! existsSync( resolve( ROOT, 'public/people' ) ) ) {

	console.error( 'verify-adept: public/people is missing; fetch the assets (node tools/repo/assets.mjs pull)' );
	process.exit( 2 );

}

const figures = await openFigures(), { Adept, MAN, STEP, WOMAN, newCommand } = await import( '../../packages/adept/index.ts' );
// how each of them bears himself (a man, if nothing is said)
const MANNERS = { p03: WOMAN };
const { ACTS, CASTS, DRAWS, EASES, REST } = await import( '../../packages/adept/Poses.ts' ), { Flight, PACE } = await import( '../../packages/adept/Flight.ts' );
const { MOVES } = await import( '../../packages/adept/moves.data.ts' ), { Moving } = await import( '../../packages/adept/Moves.ts' );
const { Flow } = await import( '../../packages/adept/Flow.ts' ), { Clear } = await import( '../../packages/adept/Clear.ts' ), { Walk } = await import( '../../packages/adept/Walk.ts' ), { EACH: EACH_LIMB, LIMB, ROLL, jointsOf } = await import( '../../packages/adept/Stance.ts' ), { Planted, soleOf } = await import( '../../packages/adept/Tread.ts' );
const HILL = { ground: ( x, z ) => 1.5 * Math.sin( x * 0.05 ) * Math.sin( z * 0.04 ), clear() {} }, FLAT = { ground: () => 0, clear() {} }, CLIFF = { ground: ( x, z ) => z < 2.5 ? 20 : 0, clear() {} }, STAIRS = { ground: ( x, z ) => Math.min( Math.max( Math.floor( ( z - 1.5 ) / 0.32 ), 0 ), 12 ) * 0.17, clear() {} };
// how far people's knees are bent at every tenth of a stride, from when the foot comes down (degrees): at a walk and at a run
const KNEES = { walk: [ 6, 19, 20, 13, 8, 14, 37, 62, 55, 20 ], run: [ 17, 38, 42, 26, 26, 62, 95, 100, 70, 26 ] };

// ---- the plays: what is asked at each second

const spell = ( cast, draw, more = {} ) => ( { name: cast, draw, cast, hand: 'right', time: 0.6, size: 0.6, ...more } );
/** how far round one is sent (rad), each from a stand and then from a run, and for how long (s) */
const TURNS = [ 180, - 135, 90, - 170, 135, - 100, 160, - 75 ].map( ( by ) => by * Math.PI / 180 ), EACH = 4;
const TURN = { n: 0, at: 0 };
function inTurn( c, t, a, names, after ) {

	if ( t === 0 ) Object.assign( TURN, { n: 0, at: 0.5 } );
	if ( a.blow && a.blow.index === a.moving.keys.blows.length - 1 && TURN.at === Infinity ) TURN.at = t + after[ TURN.n - 1 ];
	c.move = null;
	if ( t < TURN.at || TURN.n >= names.length ) return;
	c.move = { name: names[ TURN.n ++ ] };
	TURN.at = Infinity;

}
const PLAYS = {
	hovers: { lasts: 3, asks() {} },
	goes: { lasts: 5, asks( t, c ) { c.go.z = t > 0.5 && t < 1.8 ? 1 : 0; c.go.x = t > 2.4 && t < 3.6 ? - 1 : 0; c.go.y = t > 3.8 && t < 4.5 ? 1 : 0; }, sped: 0.5 },
	flies: { lasts: 7, asks( t, c ) { c.fast = t > 0.5 && t < 5; c.look.yaw = Math.max( Math.min( t, 3.5 ) - 2, 0 ) * 1.7; c.look.pitch = t > 3.8 && t < 4.6 ? 0.8 : 0; } },
	anyWay: { lasts: 11, ways: true, asks( t, c ) { c.fast = t > 0.4; [ c.go.x, c.go.z ] = [ [ 0, 1 ], [ 0, - 1 ], [ 1, 0 ], [ - 1, 0 ], [ 0, - 1 ], [ 0, 1 ] ][ Math.min( Math.floor( t / 1.8 ), 5 ) ]; c.look.yaw = 0.6; } },
	darts: { lasts: 4, asks( t, c, on ) { c.fast = t > 1.6; c.go.x = on( 0.5 ) || on( 1 ) || on( 2.8 ) ? ( t > 0.9 ? 1 : - 1 ) : 0; c.dodge = on( 0.5 ) || on( 1 ) || on( 2.8 ); } },
	rides: { lasts: 8, sword: true, asks( t, c ) { c.ride = t > 0.5 && t < 7; c.go.z = t > 1.5 && t < 3 ? 1 : 0; c.fast = t > 3 && t < 5.4; c.look.yaw = Math.max( Math.min( t, 4.8 ) - 3.8, 0 ) * 1.4; } },
	sits: { lasts: 7, still: [ 3, 5 ], asks( t, c ) { c.sit = t > 0.5 && t < 5; c.look.yaw = t > 3 && t < 5 ? 1.4 * ( t - 3 ) : 0; } },
	hurt: { lasts: 9, low: true, still: [ 4, 8 ], rests: [ 4 ], asks( t, c, on, a ) { c.sit = t > 0.5; a.hurt = 1; } },
	mends: { lasts: 9, low: true, rests: [ 4, 8.5 ], asks( t, c, on, a ) { c.sit = true; a.hurt = t < 4 ? 1 : 0; } },
	sitsDown: { lasts: 9, low: true, still: [ 3, 5 ], asks( t, c ) { c.sit = t > 0.5 && t < 5; } },
	comesDown: { lasts: 7, goes: true, asks( t, c ) { c.go.y = t > 0.3 && t < 2.6 || t > 4.4 ? - 1 : t > 3.4 && t < 4.2 ? 1 : 0; c.go.z = t > 4 && t < 6 ? 1 : 0; } },
	upAndDown: { lasts: 6, low: true, asks( t, c ) { c.go.z = t > 0.3 ? 0.5 : 0; c.go.y = t > 1 && t < 2 ? 1 : t > 2.6 ? - 1 : 0; } },
	// (a key that is let go of at once is a leap, one that is held a flight: each from a stand, a walk and a run)
	leaps: { lasts: 9, low: true, asks( t, c, on ) { c.go.z = t > 2.5 ? t > 5.5 ? 1 : 0.4 : 0; c.go.y = [ 0.5, 4.2, 7 ].some( ( at ) => t >= at && t < at + 0.08 ) ? 1 : 0; } },
	takesOff: { lasts: 9, low: true, asks( t, c ) { c.go.z = t > 0.3 && t < 7 ? 1 : 0; c.go.y = t > 1.8 && t < 2.6 ? 1 : t > 3 && t < 5 || t > 7 ? - 1 : 0; c.fast = t > 5.9 && t < 6.6; } },
	isStruck: { lasts: 6, asks( t, c, on, a ) { if ( on( 0.6 ) ) a.strike( { x: 4, y: 0, z: - 4 } ); if ( on( 1.6 ) ) a.strike( { x: 2, y: 3, z: - 17 } ); if ( on( 4 ) ) a.strike( { x: - 14, y: 2, z: 6 } ); } },
	isStruckAgain: { lasts: 7, low: true, stays: [ 4.6, 7 ], asks( t, c, on, a ) { c.go.y = t > 0.2 && t < 1 ? 1 : t > 2.2 ? - 1 : 0; if ( on( 1 ) || on( 1.75 ) ) a.strike( { x: 0, y: 3, z: - 14 } ); } },
	// (who darts aside out of full flight is swung upright by it, and his legs go round as those of one who kicks)
	breaksOff: { lasts: 4, hurried: true, asks( t, c, on ) { c.fast = t > 0.3 && t < 1.6; c.dodge = on( 1.6 ); c.go.x = on( 1.6 ) ? 1 : 0; } },
	getsUp: { lasts: 7, low: true, stays: [ 5.5, 7 ], asks( t, c ) { c.go.y = t > 0.3 && t < 0.6 ? 1 : t > 2.9 ? - 1 : 0; c.sit = t > 1.2 && t < 2.8; } },
	aimsBehind: { lasts: 4, asks( t, c, on ) { c.fast = true; c.ride = true; c.look.yaw = 2.6 * Math.max( Math.min( t - 0.6, 0.5 ), 0 ); if ( on( 0.6 ) || on( 2.4 ) ) c.spell = spell( 'sweep', t > 1 ? 'hip' : 'breast', { time: 0.5 } ); } },
	guards: { lasts: 3, asks( t, c, on, a ) { c.guard = t > 0.5 && t < 2; if ( on( 1.2 ) ) a.strike( { x: 0, y: 0, z: - 7 } ); } },
	walks: { lasts: 12, low: true, asks( t, c ) { const n = Math.floor( t / 0.9 ); c.go.x = [ 0, 0, 1, 0, - 1, 0, 0 ][ n % 7 ]; c.go.z = [ 0, 1, 1, 0, 0, - 1, 1 ][ n % 7 ]; c.look.yaw = 0.8 * Math.sin( t * 0.7 ); } },
	stepsOut: { lasts: 10.4, low: true, afoot: [ [ 0.5, 2.5 ], [ 4.7, 7.2 ] ], asks( t, c ) { c.go.z = t > 0.5 && t < 2.5 ? 0.4 : t > 4.7 && t < 7.2 ? 1 : 0; c.fast = t > 3; } },
	turnsRound: { lasts: EACH * TURNS.length * 2, low: true, round: true, turning: true, asks( t, c ) { const n = Math.floor( t / EACH ), way = TURNS.reduce( ( sum, by, i ) => sum + by * ( i * 2 <= n ) + by * ( i * 2 + 1 <= n ), 0 ), goes = n % 2 || t % EACH > 1.2; c.go = { x: goes ? - Math.sin( way ) : 0, y: 0, z: goes ? Math.cos( way ) : 0 }; c.fast = true; } },
	// (at one pace for as long as it takes to read a few strides of it)
	strolls: { lasts: 7, low: true, knees: 'walk', asks( t, c ) { c.go.z = 0.66; } },
	goesOn: { lasts: 7, low: true, knees: 'walk', asks( t, c ) { c.go.z = 1; } },
	runs: { lasts: 6, low: true, knees: 'run', asks( t, c ) { c.go.z = 1; c.fast = true; } },
	runsAbout: { lasts: 14, low: true, turning: true, asks( t, c ) { const n = Math.floor( t / 1.3 ); c.fast = n % 5 !== 4; c.go.x = [ 0, 1, 1, 0, - 1, - 1, 0 ][ n % 7 ]; c.go.z = [ 1, 1, 0, - 1, - 1, 0, 0 ][ n % 7 ]; } },
	dartsAfoot: { lasts: 8, low: true, moves: true, asks( t, c, on ) { const at = [ 0.5, 2, 3.5, 5, 6.5 ].findIndex( ( at ) => on( at ) ); c.dodge = at >= 0; c.go.z = t > 3 && t < 6 ? 1 : 0; c.go.x = at === 0 ? 1 : at === 1 ? - 1 : 0; c.fast = t > 5 && t < 6; } },
	sidesteps: { lasts: 8, low: true, asks( t, c ) { c.guard = t > 0.3; c.go.x = [ 0, 1, - 1, 0, 1, 0 ][ Math.floor( t / 1.1 ) % 6 ]; c.go.z = [ 0, 0, 0, - 1, - 1, 1 ][ Math.floor( t / 1.1 ) % 6 ]; } },
	upStairs: { lasts: 7, low: true, room: STAIRS, asks( t, c ) { c.go.z = t > 0.4 && t < 5 ? 1 : t > 5.3 ? - 1 : 0; } },
	overAnEdge: { lasts: 5, low: true, room: CLIFF, asks( t, c ) { c.go.z = t > 0.3 && t < 3 ? 1 : 0; } },
	// (each is asked for so long after the one before struck)
	cutsLate: { lasts: 14, low: true, moves: true, strikes: true, asks( t, c, on, a ) { c.armed = true; inTurn( c, t, a, [ 'slash', 'returns', 'sever', 'hacks', 'rakes', 'thrust', 'slash' ], [ 0.5, 0.75, 1, 1.25, 0.6, 0.9 ] ); } },
	strikesLate: { lasts: 14, low: true, moves: true, strikes: true, asks( t, c, on, a ) { a.ready = 7; inTurn( c, t, a, [ 'dots', 'palms', 'flicks', 'shoves', 'lifts', 'presses', 'palms' ], [ 0.3, 0.6, 1, 0.8, 0.5, 1.2 ] ); } },
	holdsBack: { lasts: 6, asks( t, c, on ) { if ( on( 0.5 ) || on( 3 ) ) c.spell = spell( 'push', 'hip', { time: 0.55, size: 0.4, hand: t > 2 ? 'left' : 'right' } ); c.charge = t > 0.4 && t < 2 || t > 2.9 && t < 3.3; c.go.x = t > 2.5 ? 1 : 0; } },
	inARow: { lasts: 4, asks( t, c, on ) { if ( on( 0.5 ) ) c.spell = spell( 'point', null, { time: 0.16, size: 0.3 } ); if ( on( 0.85 ) ) c.spell = spell( 'sweep', null, { time: 0.2, size: 0.3 } ); if ( on( 1.25 ) ) c.spell = spell( 'point', null, { time: 0.16, size: 0.3, hand: 'left' } ); if ( on( 1.6 ) ) c.spell = spell( 'spread', 'between', { time: 0.9, size: 1, hand: 'both' } ); } },
};
for ( const cast of Object.keys( CASTS ) ) PLAYS[ cast ] = { lasts: 9, spells: true, asks( t, c, on ) {

	Object.keys( DRAWS ).forEach( ( draw, i ) => { if ( on( 0.5 + i * 2 ) ) c.spell = spell( cast, draw, { time: 1.2, hand: draw === 'between' ? 'both' : i % 2 ? 'left' : 'right', size: 0.4 + 0.2 * i } ); } );
	c.look.pitch = 0.2 * Math.sin( t );

} };
for ( const by of [ 'fast', 'ride', 'sit' ] ) PLAYS[ `casts while ${ by }` ] = { lasts: 7, sword: by === 'ride', asks( t, c, on ) {

	c[ by ] = true;
	if ( by === 'ride' ) c.go.z = 1;
	[ 'point', 'push', 'sweep' ].forEach( ( cast, i ) => { if ( on( 1.8 + i * 1.6 ) ) c.spell = spell( cast, [ 'breast', 'hip', 'rise' ][ i ], { time: 1 } ); } );

} };

for ( const ease of Object.keys( EASES ) ) PLAYS[ `rests ${ ease }` ] = { lasts: 13, low: true, ease, rests: [ 1.9, 5.3, 8.1, 11 ], asks( t, c ) { c.go.z = t > 2 && t < 3.4 ? 0.4 : 0; c.go.y = t > 5.4 && t < 6 ? 1 : 0; c.sit = t > 8.2 && t < 11.1; } };

// (each is seen to its end, or kept up for a while; and two are left in the middle)
for ( const [ act, { holds } ] of Object.entries( ACTS ) ) PLAYS[ act ] = {
	lasts: holds ? 5.5 : 6.5, low: true, act: [ 0.5, act ], rests: ( { acts } ) => { const [ { seconds, stays } ] = acts[ act ].moments; return [ 0.5 + seconds + ( holds ? 1.6 : stays * 0.9 ) ]; },
	asks( t, c, on, { manner } ) { c.act = t > 0.5 && t < ( holds ? 3 : 0.7 + manner.acts[ act ].moments[ 0 ].seconds ) ? act : null; },
};
PLAYS.breaksActs = { lasts: 12, low: true, steps: true, asks( t, c, on ) { const n = Math.floor( t / 2 ), into = t % 2; c.act = into > 0.1 && into < 1.1 ? [ 'kneels', 'gathers', 'greets', 'watches', 'folds', 'bows' ][ n ] : null; c.go.z = into > 1.1 && n % 2 === 0 ? 1 : 0; if ( on( 3.1 ) || on( 7.1 ) ) c.spell = spell( 'point', null, { time: 0.6 } ); } };

// (what is done with the whole body: each from a stand; then one after another as soon as it may, on the ground, in the air and on a sword; and who goes down gets up)
const longOf = ( name ) => ( MOVES[ name ].keys.length - 1 ) / MOVES[ name ].rate, goesOn = ( name ) => longOf( name ) + ( MOVES[ name ].then ? MOVES[ name ].then.after + longOf( MOVES[ name ].then.name ) : 0 ), LYING = new Set( [ 'risesBack', 'risesAhead' ] );
const DONE = Object.keys( MOVES ).filter( ( name ) => ! LYING.has( name ) ), row = ( names, every = 0 ) => ( t, c ) => { const n = Math.floor( ( t - 0.5 ) / every ); c.armed = true; c.move = t > 0.5 && n < names.length ? { name: names[ n ], mirrored: n % 3 === 2 } : null; };
for ( const name of DONE ) PLAYS[ name ] = { lasts: 1.9 + goesOn( name ), low: true, moves: true, asks( t, c, on ) { c.armed = MOVES[ name ].blade; c.move = on( 0.5 ) ? { name } : null; } };
// (a stance is nobody's to ask for: he comes to stand so)
const ASKED = DONE.filter( ( name ) => ! MOVES[ name ].stance );
const BLADES = ASKED.filter( ( name ) => MOVES[ name ].blade ), UPRIGHT = DONE.filter( ( name ) => ! MOVES[ name ].then && ! MOVES[ name ].stance );
PLAYS.bladeWork = { lasts: BLADES.length * 1.1 + 2, low: true, moves: true, asks: row( BLADES, 1.1 ) };
PLAYS.movesAloft = { lasts: UPRIGHT.length * 1.2 + 2, moves: true, asks: row( UPRIGHT, 1.2 ) };
PLAYS.movesOnASword = { lasts: UPRIGHT.length * 1.2 + 2, moves: true, asks( t, c ) { row( UPRIGHT, 1.2 )( t, c ); c.ride = true; c.go.z = 1; } };
PLAYS.movesAndGoes = { lasts: 16, low: true, moves: true, asks( t, c ) { row( [ 'slash', 'returns', 'kicks', 'presses', 'hacks', 'ducks' ], 2.5 )( t, c ); c.go.z = t % 2.5 > 1 ? 1 : 0; c.fast = t > 7; } };
// (at somebody two and a half metres off: he goes to them for it; and his blade held up between)
PLAYS.lunges = { lasts: 13, low: true, moves: true, asks( t, c, on, a ) { row( [ 'slash', 'thrust', 'kicks', 'sever', 'cleave' ], 2.4 )( t, c ); c.aim = { x: 0, y: a.at.y + 1, z: a.at.z + 2.6 }; c.guard = t % 2.4 > 1.9; } };
// (a blade taken along: at a run, in flight and on a sword)
PLAYS.carriesABlade = { lasts: 15, low: true, asks( t, c ) { c.armed = t > 0.4 && t < 14; c.go.z = t % 5 > 1 && t % 5 < 3.6 ? 1 : 0; c.fast = true; c.go.y = t > 5 && t < 5.8 ? 1 : 0; c.ride = t > 9.6; c.look.yaw = Math.sin( t ) * 0.5; } };
PLAYS.isFelled = { lasts: 24, low: true, moves: true, stays: [ 23, 24 ], asks( t, c, on, a ) { [ [ 0, - 14 ], [ 0, 14 ], [ 12, - 5 ], [ - 7.5, 0 ], [ 5, 6 ] ].forEach( ( [ x, z ], i ) => { if ( on( 0.5 + i * ( i > 3 ? 4.5 : 5 ) ) ) a.strike( { x, y: 1, z } ); } ); } };

const seeded = ( a ) => () => ( ( a = Math.imul( a ^ a >>> 15, 0x2c1b3c6d ) + 0x9e3779b9 | 0 ) >>> 0 ) / 2 ** 32;
for ( let n = 0; n < wilds; n ++ ) {

	// a hand on the keys that thinks of nothing
	let random, next, held, more;
	PLAYS[ `wild${ n }` ] = { lasts: WILD, wild: true, low: n % 2 === 1, room: HILL, begins() { more = seeded( n * 977 + 6 ); random = seeded( n * 977 + 5 ); next = 0; held = newCommand(); }, asks( t, c, on, a ) {

		a.hurt = t % 7 > 3.5 ? 1 : 0;
		c.move = null;
		if ( t >= next ) {

			next = t + 0.08 + random() * random() * 1.6;
			const was = held, pick = ( list ) => list[ Math.floor( random() * list.length ) ];
			held = { ...newCommand(), look: { yaw: was.look.yaw + ( random() - 0.5 ) * 2.4, pitch: ( random() - 0.5 ) * 1.2 }, act: random() < 0.25 ? pick( Object.keys( ACTS ) ) : null, fast: random() < 0.3, ride: random() < 0.25 ? ! was.ride : was.ride, sit: random() < 0.08, guard: random() < 0.12, go: { x: pick( [ - 1, 0, 0, 1 ] ), y: pick( [ - 1, - 1, 0, 0, 0, 1 ] ), z: pick( [ - 1, 0, 1, 1 ] ) } };
			c.dodge = random() < 0.15;
			if ( random() < 0.35 ) c.spell = spell( pick( Object.keys( CASTS ) ), pick( [ null, ...Object.keys( DRAWS ) ] ), { hand: pick( [ 'left', 'right', 'right', 'both' ] ), time: 0.15 + random() * 0.9, size: random() } );
			c.armed = more() < 0.3 ? ! c.armed : c.armed;
			if ( more() < 0.3 ) c.move = { name: ASKED[ Math.floor( more() * ASKED.length ) ], mirrored: more() < 0.3, pace: 0.8 + more() * 0.5 };
			if ( random() < 0.08 ) a.strike( { x: ( random() - 0.5 ) * 30, y: random() * 5, z: ( random() - 0.5 ) * 30 } );

		}
		// (a hand on a mouse does not leap)
		c.look.yaw += ( held.look.yaw - c.look.yaw ) * 0.08;
		c.look.pitch += ( held.look.pitch - c.look.pitch ) * 0.08;
		Object.assign( c, { go: held.go, fast: held.fast, ride: held.ride, sit: held.sit, guard: held.guard, act: held.act } );

	} };

}

// ---- what is read of one

const wrap = ( a ) => Math.atan2( Math.sin( a ), Math.cos( a ) );
const v = ( a, b ) => Math.hypot( a.x - b.x, a.y - b.y, a.z - b.z );
function play( { figure, manner }, { lasts, asks, begins, wild = false, low = false, steps = false, room = FLAT, sword = false, still = null, stays = null, spells = false, strikes = false, sped = null, afoot = [], round = false, ways = false, leans = round || sword, ease, rests: when = [], knees = null, act = null }, { skin = true, plant = null } = {} ) {

	const rests = typeof when === 'function' ? when( manner ) : when;
	const adept = new Adept( figure.body, { seed: 3, ease, manner } ), c = newCommand(), seen = new Seen( ONE, figure.body ), worst = {}, limits = wild ? HURRIED : LIMITS, sum = new Float64Array( 8 );
	const take = ( rule, by, t, what = '' ) => { if ( ! ( by <= ( worst[ rule ]?.[ 0 ] ?? - Infinity ) ) ) worst[ rule ] = [ by, t, `${ what } (${ adept.moving.name ?? adept.carried }${ adept.leap.does ? ', leaps' : '' }${ adept.doing ? `, ${ adept.doing }` : '' })` ]; };
	adept.place( { x: 0, y: low ? room.ground( 0, 0 ) : 6, z: 0 }, 0, room );
	begins?.();
	plant?.begins?.( adept );
	const legs = afoot.map( ( [ from, to ], i ) => ( { from, to, next: afoot[ i + 1 ]?.[ 0 ] ?? Infinity, at: null, end: null, off: false } ) );
	const depths = [], hands = {}, feet = [ null, null ];
	let asked = null, charging = null, next = null, sent = null, flown = null, faced = null, sat = - Infinity, stood = 0, idle = 0, struck = adept.carried, felled = 0, goesDown = null, meets = 0, downs = adept.down, abroad = null, rate = null, spin = null, was = null, went = null;
	const bent = [];
	let high = [];
	const aside = [];
	for ( let i = 0; i < lasts / STEP; i ++ ) {

		const t = i * STEP;
		c.dodge = false;
		c.spell = null;
		asks( t, c, ( at ) => Math.round( at / STEP ) === i, adept );
		if ( c.spell ) asked = { spell: c.spell, at: t, hand: adept.tips( c.spell.hand === 'left' ? 1 : - 1 ), base: { ...adept.at }, went: false, turn: adept.turn };
		c.aim = spells ? { x: 0.8, y: 8.5, z: 12 } : null;
		adept.step( plant?.told ? plant.told( c, t ) : c, room );
		plant?.after?.( adept, t );
		if ( asked && ! asked.went ) {

			// (its place as its body has it)
			const now = adept.tips( asked.spell.hand === 'left' ? 1 : - 1 ), moved = v( { x: now.x - adept.at.x, y: now.y - adept.at.y, z: now.z - adept.at.z }, { x: asked.hand.x - asked.base.x, y: asked.hand.y - asked.base.y, z: asked.hand.z - asked.base.z } );
			if ( moved > 0.01 ) {

				asked.went = true;
				if ( spells ) take( 'answered', t - asked.at, t );

			}

		}
		if ( strikes && c.move ) next = { name: c.move.name, at: t };
		if ( next && adept.moving.name === next.name ) take( 'again', t - next.at, t ), next = null;
		else if ( next && t - next.at > 1 ) take( 'again', Infinity, t ), next = null;
		if ( c.charge ) charging = t;
		if ( adept.release && charging !== null ) {

			take( 'loosed', c.charge ? Infinity : t - charging, t );
			charging = null;

		}
		if ( adept.release && spells ) {

			const { side, spell: gone } = adept.release;
			take( 'late', Math.abs( t - asked.at - asked.spell.time ) - asked.spell.time * 0.04, t );
			if ( gone.cast === 'point' ) asked.points = { side, until: t + 0.12 };

		}
		if ( asked?.points && Math.abs( t - asked.points.until ) < STEP / 2 ) {

			const wrist = adept.point( asked.points.side > 0 ? 8 : 12 ), tip = adept.tips( asked.points.side ), a = [ tip.x - wrist.x, tip.y - wrist.y, tip.z - wrist.z ], b = [ c.aim.x - wrist.x, c.aim.y - wrist.y, c.aim.z - wrist.z ];
			take( 'aimed', Math.acos( Math.min( ( a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ] ) / Math.hypot( ...a ) / Math.hypot( ...b ), 1 ) ), t );

		}
		if ( rests.some( ( at ) => Math.abs( t - at ) < STEP / 2 ) ) for ( const [ l, { off: { at: [ x, y, z ] } } ] of adept.clear.arms.entries() ) take( 'rests', Math.hypot( x, y, z ), t, l ? 'right hand' : 'left hand' );
		if ( act && Math.abs( t - act[ 0 ] - 0.1 ) < STEP / 2 ) take( 'shown', adept.doing === act[ 1 ] ? 0 : 1, t );
		if ( knees && t > 3 ) bent.push( [ adept.now.places[ J.leftFoot * 3 + 2 ] - adept.now.places[ J.hips * 3 + 2 ], bendOf( adept, J.leftUpperLeg, J.leftLowerLeg, J.leftFoot ) ] );
		if ( sped !== null && t > sped && worst.sped === undefined && adept.flight.pace > PACE.hover * 0.95 ) take( 'sped', t - sped, t );
		if ( i % FRAME ) continue;
		const { turns, places, bends, place } = adept.show( 1 ), shown = { turns, places, bends, tilt: [ 0, 0 ], load: null, at: null, place: { x: 0, z: 0, turn: place.turn }, height: 0 };
		seen.read( shown );
		const goes = was && { x: ( place.x - was.x ) / ONE, y: ( place.y - was.y ) / ONE, z: ( place.z - was.z ) / ONE };
		if ( went ) take( 'leapt', v( goes, went ), t );
		for ( const leg of legs ) if ( t >= leg.from && t < leg.next ) {

			leg.at ??= place;
			if ( ! leg.off && ( leg.off = v( place, leg.at ) > 0.3 || t > leg.to ) ) take( 'setsOff', t - leg.from, t );
			if ( t > leg.to ) take( 'halts', v( place, leg.end ??= place ), t );

		}
		if ( round ) {

			const way = c.go.x || c.go.z ? Math.atan2( - c.go.x, c.go.z ) : null;
			if ( way !== ( sent?.way ?? null ) ) sent = way === null ? null : { way, at: t, there: false, side: 0 };
			if ( sent && ! sent.there ) {

				sent.side = Math.sign( wrap( place.turn - ( was ?? place ).turn ) ) || sent.side;
				sent.there = Math.abs( wrap( place.turn - way ) ) < 0.45 && goes.x * Math.sin( way ) + goes.z * Math.cos( way ) > 2;
				take( 'turned', t - sent.at, t );

			}

		}
		{

			// (how its chest lies over to a side, and its head beside that; of who does nothing else, or it is his to do)
			const over = ( j ) => Math.asin( Math.min( Math.max( 2 * ( turns[ j * 4 ] * turns[ j * 4 + 1 ] + turns[ j * 4 + 2 ] * turns[ j * 4 + 3 ] ), - 1 ), 1 ) ), faces = ( j ) => { const [ x, y, z, w ] = turns.subarray( j * 4, j * 4 + 4 ); return Math.atan2( 2 * ( x * z + w * y ), 1 - 2 * ( x * x + y * y ) ) + place.turn; };
			if ( leans ) {

				take( 'crooked', Math.abs( over( J.head ) - over( J.chest ) ), t );
				take( 'lies', Math.abs( over( J.chest ) ), t );

			}
			if ( round && sent?.there ) {

				// (which way it came round is told by how it has turned)
				take( 'past', wrap( faces( J.head ) - sent.way ) * sent.side, t, 'head' );

			}

		}
		if ( knees && t > 3 ) {

			const hips = places[ J.hips * 3 + 1 ] / figure.body.leg;
			for ( const [ k, j ] of [ J.hips, J.chest, J.head ].entries() ) {

				const to = aside[ k ] ??= [ places[ j * 3 ], places[ j * 3 ] ], x = places[ j * 3 ];
				to[ 0 ] = Math.min( to[ 0 ], x );
				to[ 1 ] = Math.max( to[ 1 ], x );
				take( 'sways', to[ 1 ] - to[ 0 ], t, [ 'hips', 'chest', 'head' ][ k ] );

			}
			if ( high.length > 1 ) take( 'jolts', Math.abs( hips - 2 * high[ 1 ] + high[ 0 ] ) / ONE ** 2, t );
			high = [ high.at( - 1 ), hips ].filter( ( x ) => x !== undefined );

		}
		if ( ways && c.fast ) {

			const way = Math.atan2( - c.go.x, c.go.z ) + c.look.yaw;
			if ( way !== flown?.way ) flown = { way, at: t, there: false };
			if ( ! flown.there ) {

				flown.there = goes.x * Math.sin( way ) + goes.z * Math.cos( way ) > PACE.fast / 2;
				take( 'sent', t - flown.at, t );

			}

		}
		// (who was struck comes down as he was thrown, and one who is told at random looks elsewhere in the middle of it)
		// (a runner's body swings round over his legs as he leaps, and he goes straight on all the same: where he goes is what counts, and of one who
		// leaps on the spot how he faces)
		const pace = goes ? Math.hypot( goes.x, goes.z ) : 0, way = pace > 1 ? Math.atan2( goes.x, goes.z ) : null;
		if ( ! adept.leap.does || adept.carried === 'struck' ) faced = null;
		else faced ??= { goes: way !== null, at: way ?? place.turn };
		if ( faced && ! wild && ( ! faced.goes || way !== null ) ) take( 'veers', Math.abs( wrap( ( faced.goes ? way : place.turn ) - faced.at ) ), t );
		was = place;
		if ( adept.down ) {

			// (his height is that of the ground under him or under a foot of his, or between: on stairs his feet are on two of them, and he goes up as they do)
			const under = [ place, ...[ J.leftToes, J.rightToes ].map( ( j ) => adept.point( j ) ) ].map( ( { x, z } ) => room.ground( x, z ) );
			take( 'stands', Math.max( Math.min( ...under ) - place.y, place.y - Math.max( ...under ) ), t );

		}
		{

			// (on the way down or up for what he does; one who is called off half way has a step to take, and goes up and down by that as whoever walks)
			const { sinks } = adept.acts.posture, way = goesDown ? Math.sign( Math.round( ( sinks - goesDown.sinks ) * 2e3 ) ) : 0, hips = places[ J.hips * 3 + 1 ];
			if ( adept.carried !== 'feet' || adept.comes || way === 0 || way !== goesDown?.way ) goesDown = { sinks, way, end: hips };
			else {

				goesDown.end = way < 0 ? Math.max( goesDown.end, hips ) : Math.min( goesDown.end, hips );
				goesDown.sinks = sinks;
				if ( ! wild && ! steps ) take( 'bobs', ( hips - goesDown.end ) * way, t );

			}

		}
		// (who fights or does something on his feet has them as it asks for)
		idle = adept.down && ! adept.doing && ! adept.leap.does && ! c.guard && ! spells && ! ( Math.hypot( goes?.x, goes?.z ) > 0.05 ) && ! c.go.x && ! c.go.z ? idle + ONE : 0;
		if ( idle > 1.5 && ! wild ) for ( const s of [ 'left', 'right' ] ) {

			const a = J[ `${ s }Foot` ] * 3, h = J[ `${ s }UpperLeg` ] * 3;
			if ( ! adept.moving.name ) take( 'under', Math.hypot( places[ a ] - places[ h ], places[ a + 2 ] - places[ h + 2 ] ) / figure.body.leg, t, s );

		}
		went = goes;
		turns.forEach( ( x, k ) => sum[ k % 8 ] = ( sum[ k % 8 ] * 1.0001 + x ) % 1e6 );
		// (what a body's place is told by goes off at a stroke as its feet leave the ground, and stops so as they meet it: the body does not, in the world, but where a blow throws it)
		const world = goes && seen.rate.map( ( x, k ) => x + goes[ 'xyz'[ k % 3 ] ] );
		meets = adept.down === downs || adept.carried === 'struck' ? meets - 1 : 2;
		downs = adept.down;
		// (nor does a foot that stays where it was as a blow throws him up from it: what is thrown goes with the body or is left behind by it)
		// (and who is felled has his legs struck from under him)
		felled = adept.moving.name?.startsWith( 'falls' ) ? felled + ONE : 0;
		if ( ! ( felled > 0 && felled < 0.12 ) && ( meets > 0 ? abroad : rate ) ) take( 'jump', ...( meets > 0 ? sudden( world, abroad, t ) : sudden( seen.rate, rate, t, false, adept.carried === 'struck' && struck !== 'struck' && abroad ? [ world, abroad ] : null ) ) );
		struck = adept.carried;
		abroad = world;
		if ( spin ) take( 'jerk', ...sudden( seen.spin, spin, t, adept.carried === 'feet' ) );
		rate = seen.rate;
		spin = seen.spin;
		if ( spells && t > 0.4 ) {

			const o = JOINTS.indexOf( 'head' ) * 4, [ x, y, z, w ] = turns.subarray( o, o + 4 );
			take( 'faces', Math.abs( Math.asin( 2 * ( x * y + w * z ) ) ), t, 'tilted' );
			take( 'faces', Math.abs( wrap( Math.atan2( 2 * ( x * z + w * y ), 1 - 2 * ( x * x + y * y ) ) + place.turn - Math.atan2( c.aim.x - place.x, c.aim.z - place.z ) ) ), t );

		}
		for ( const hand of [ J.leftHand, J.rightHand ] ) {

			const now = seenByChest( turns, places, hand, 1 ), last = hands[ hand ];
			if ( last ) take( adept.steadies ? 'throws' : 'hasty', v( now, last ) / ONE, t, JOINTS[ hand ] );
			hands[ hand ] = now;

		}
		if ( adept.carried === 'seat' ) sat = t;
		// (the ball of a foot, once it has had the time to stop)
		const stand = adept.down ? adept.steadies ? adept.treading : adept.standing : [ false, false ];
		for ( const [ i, ball ] of [ J.leftToes, J.rightToes ].entries() ) {

			// (who gets up from where he sits puts his feet under him along the ground)
			const now = adept.point( ball ), low = soleOf( adept.now, figure.body.offsets, i + 2 ) < 0.05, stands = stand[ i ] && low && t - sat > 1.2, before = feet[ i ];
			if ( stands && before?.since > 0.08 && ! ( felled > 0 && felled < 0.12 ) ) take( 'slips', Math.hypot( now.x - before.now.x, now.z - before.now.z ) / ONE, t, JOINTS[ ball ] );
			feet[ i ] = { now, since: stands ? ( before?.since ?? 0 ) + ONE : 0 };

		}
		take( 'wrung', seen.wrung, t );
		take( 'bent', seen.bent, t );
		if ( still && t > still[ 0 ] && t < still[ 1 ] ) for ( let j = 0; j < seen.rate.length; j += 3 ) take( 'still', Math.hypot( seen.rate[ j ], seen.rate[ j + 1 ], seen.rate[ j + 2 ] ), t, JOINTS[ j / 3 ] );
		if ( stays && t > stays[ 0 ] && t < stays[ 1 ] ) take( 'stands', adept.down ? 0 : 1, t, 'not on his feet' );
		stood = adept.carried === 'sword' ? stood + ONE : 0;
		if ( ! skin ) continue;
		figure.pose( shown );
		const deep = reads( figure.inItself(), t );
		depths.push( deep );
		take( wild ? 'deepest' : 'inside', ...deep );
		if ( FALLS.has( adept.carried ) ) {

			const under = room.ground( place.x, place.z ), [ a, b ] = [ 'left foot', 'right foot' ].map( ( foot ) => figure.lowest( foot, [ 0, 1, 0 ] ) + place.y - under );
			if ( room === FLAT ) take( 'sinks', - Math.min( a, b ), t, a < b ? 'left' : 'right' );
			if ( room === FLAT && adept.doing ) for ( const part of [ 'left shin', 'right shin', 'left hand', 'right hand' ] ) take( 'sinks', - figure.lowest( part, [ 0, 1, 0 ] ) - place.y + under, t, part );
			if ( adept.down && Math.hypot( goes?.x, goes?.z ) < 0.15 && ! c.go.x && ! c.go.z && ( ! adept.steadies || adept.moving.name && adept.treading.some( ( on ) => on ) ) ) take( 'floats', Math.min( a, b ), t );

		}
		if ( sword && stood > 0.9 ) for ( const foot of [ 'left foot', 'right foot' ] ) take( 'off', Math.abs( solesOff( figure, foot, adept, place.turn ) ), t, foot );

	}
	if ( knees ) take( 'knees', offPeoples( bent, KNEES[ knees ] ), lasts );
	if ( wild && skin ) take( 'inside', ...depths.sort( ( a, b ) => b[ 0 ] - a[ 0 ] )[ Math.floor( depths.length / 100 ) ] );
	return { worst, sum };

}
// how far a leg is bent at its knee (degrees), and what a list that comes round again reads at a share of it
function bendOf( adept, ...joints ) {

	const [ a, b, c ] = joints.map( ( j ) => adept.point( j ) ), u = [ b.x - a.x, b.y - a.y, b.z - a.z ], w = [ c.x - b.x, c.y - b.y, c.z - b.z ];
	return Math.acos( Math.min( u.reduce( ( sum, x, k ) => sum + x * w[ k ], 0 ) / Math.hypot( ...u ) / Math.hypot( ...w ), 1 ) ) * 180 / Math.PI;

}
function reading( list, share ) {

	const n = list.length, at = share * n, i = Math.floor( at ), t = at - i;
	return list[ i % n ] * ( 1 - t ) + list[ ( i + 1 ) % n ] * t;

}
// where a hand is as the chest sees it (m)
function seenByChest( turns, places, hand, by ) {

	const at = new Float64Array( 3 );
	seenFrom( at, 0, turns, J.chest * 4, Float64Array.from( at, ( _, k ) => ( places[ hand * 3 + k ] - places[ J.chest * 3 + k ] ) * by ), 0 );
	return { x: at[ 0 ], y: at[ 1 ], z: at[ 2 ] };

}
// How far a knee is bent off what people's are (degrees, in the root mean square), stride for stride. A foot comes down about when it is farthest ahead of the
// hips (Zeni et al., "Two simple methods for determining gait events", 2008), a runner's some way after that: so by the moment about then that agrees best.
function offPeoples( bent, people ) {

	const near = Math.round( 0.2 / STEP ), lands = bent.flatMap( ( [ ahead ], i ) => i >= near && i < bent.length - near && bent.slice( i - near, i + near + 1 ).every( ( [ x ], k ) => k < near ? x < ahead : x <= ahead ) ? [ i ] : [] );
	let least = Infinity;
	for ( let late = 0; late <= LANDS; late += 0.02 ) {

		let sum = 0, n = 0;
		for ( let k = 1; k < lands.length; k ++ ) for ( let i = lands[ k - 1 ]; i < lands[ k ]; i ++, n ++ ) sum += ( bent[ i ][ 1 ] - reading( people, ( ( i - lands[ k - 1 ] ) / ( lands[ k ] - lands[ k - 1 ] ) - late + 1 ) % 1 ) ) ** 2;
		if ( n ) least = Math.min( least, Math.sqrt( sum / n ) );

	}
	return least;

}
const reads = ( [ by, what ], t ) => [ by, t, what ];

// The most any joint's speed changed by since the last frame beyond what a blow of the arm has: a hand that is thrown gains nearly
// half its speed in a frame, and one that leaps all of it. (`treads`: toes that come down on the ground are stopped by it at once.)
// (`or`: the same in the world, where a part that is still there is as good as one that goes along)
function sudden( now, was, t, treads = false, or = null ) {

	let most = 0, whose = 0;
	for ( let j = 0; j < now.length; j += 3 ) {

		if ( treads && JOINTS[ j / 3 ].endsWith( 'Toes' ) ) continue;
		const by = or ? Math.min( change( now, was, j ), change( ...or, j ) ) : change( now, was, j );
		if ( by > most ) most = by, whose = j / 3;

	}
	return [ most, t, JOINTS[ whose ] ];

}

function change( now, was, j ) {

	return Math.hypot( now[ j ] - was[ j ], now[ j + 1 ] - was[ j + 1 ], now[ j + 2 ] - was[ j + 2 ] ) - THROWN * Math.max( Math.hypot( now[ j ], now[ j + 1 ], now[ j + 2 ] ), Math.hypot( was[ j ], was[ j + 1 ], was[ j + 2 ] ) );

}

// How far the lowest of a foot's skin is from the sword under it, as the sword is turned.
function solesOff( figure, foot, { mount }, turn ) {

	const [ x, y, z, w ] = mount, up = [ 2 * ( x * y - w * z ), 1 - 2 * ( x * x + z * z ), 2 * ( y * z + w * x ) ], s = Math.sin( turn ), c = Math.cos( turn ), n = [ up[ 0 ] * c + up[ 2 ] * s, up[ 1 ], - up[ 0 ] * s + up[ 2 ] * c ];
	return figure.lowest( foot, n );

}

// ---- what is planted

/** what carries who may touch the ground */
const FALLS = new Set( [ 'feet', 'air', 'struck' ] );
/** the plays that are played twice */
const AGAIN = [ 'flies', 'inARow', 'wild0' ];
// (one method of a class is another for as long as its play lasts)
const instead = ( { prototype }, name, make ) => {

	const own = prototype[ name ];
	prototype[ name ] = make( own );
	return () => { prototype[ name ] = own; };

};
// (who is so slow to do as he is told)
const slowly = ( by, when = () => true ) => instead( Walk, 'step', ( own ) => function ( dt, x, z, ...told ) { const { sets } = this; own.call( this, dt, x, z, ...told ); if ( when( x, z ) ) this.sets = sets + ( this.sets - sets ) * by; } );
// (and whose stance is told otherwise)
const stands = ( told ) => () => instead( Walk, 'stance', ( own ) => function ( out, ...how ) { own.call( this, out, ...how ); told( out.numbers, this ); } );
const late = [];
const FAULTS = [
	[ 'a flow that forgets what was before', 'jump', 'push', { put: () => instead( Flow, 'step', ( own ) => function ( dt, stance ) { this.cut(); own.call( this, dt, stance ); } ) } ],
	[ 'a flow that forgets how fast it was', 'jump', 'sweep', { put: () => instead( Flow, 'step', ( own ) => function ( dt, stance ) { this.pace.fill( 0 ); own.call( this, dt, stance ); } ) } ],
	[ 'hands twice as quick as a person\'s', 'hasty', 'push', { put: () => instead( Flow, 'step', ( own ) => function ( dt, stance ) { own.call( this, dt * 2, stance ); } ) } ],
	[ 'a cut that is twice as quick as anybody\'s', 'throws', 'rakes', { told: ( c ) => ( { ...c, move: c.move && { ...c.move, pace: 2 } } ) } ],
	[ 'one who is felled and turned to the blow at a stroke', 'jerk', 'isFelled', { put: () => instead( Flow, 'rounds', () => () => {} ) } ],
	[ 'arms that are led into the body of one who is told at random', 'deepest', 'wild3', { put: () => instead( Clear, 'step', () => ( dt, stance, body, out ) => { stance.numbers[ LIMB ] -= 0.5; stance.numbers[ LIMB + EACH_LIMB ] -= 0.5; jointsOf( stance, body, out ); } ) } ],
	[ 'arms that go through the body', 'inside', 'sitsDown', { put: () => instead( Clear, 'step', () => ( dt, stance, body, out ) => jointsOf( stance, body, out ) ) } ],
	[ 'a body that is somewhere else at once', 'leapt', 'hovers', { after( adept, t ) { if ( Math.abs( t - 1 ) < STEP / 2 ) adept.flight.at.x += 0.5; } } ],
	[ 'a walker who walks on over an edge', 'stands', 'overAnEdge', { put: () => instead( Walk, 'moves', () => function ( dt, dx, dz ) { this.place.x += dx; this.place.z += dz; } ) } ],
	[ 'a second blow that is taken for the first', 'jump', 'isStruckAgain', { put: () => instead( Adept, 'carry', ( own ) => function ( by, seconds ) { if ( by !== this.carried ) own.call( this, by, seconds ); } ) } ],
	[ 'one who comes down onto ground that is higher than it is', 'floats', 'comesDown', { put: () => instead( Clear, 'step', ( own ) => function ( dt, stance, body, out ) { stance.numbers[ 1 ] += 0.06; own.call( this, dt, stance, body, out ); } ) } ],
	[ 'feet that go along with him while they stand', 'slips', 'walks', { put: () => instead( Planted, 'step', () => () => {} ) } ],
	[ 'feet that know nothing of the ground', 'sinks', 'comesDown', { put: () => instead( Clear, 'step', ( own ) => function ( dt, stance, body, out ) { stance.numbers[ 1 ] -= 0.06; own.call( this, dt, stance, body, out ); } ) } ],
	[ 'a wrist that is wrung', 'wrung', 'push', { put: () => instead( Clear, 'step', ( own ) => function ( dt, stance, body, out ) { stance.numbers[ ROLL ] *= 3; stance.numbers[ ROLL + 1 ] *= 3; own.call( this, dt, stance, body, out ); for ( const j of [ 8, 12 ] ) out.turns.set( spun( out.turns.subarray( j * 4, j * 4 + 4 ), 1.2 ), j * 4 ); } ) } ],
	[ 'a wrist that is bent back', 'bent', 'push', { put: () => instead( Clear, 'step', ( own ) => function ( dt, stance, body, out ) { own.call( this, dt, stance, body, out ); for ( const j of [ 8, 12 ] ) out.turns.set( spun( out.turns.subarray( j * 4, j * 4 + 4 ), 1.2, 2 ), j * 4 ); } ) } ],
	[ 'a sword that turns without the feet', 'off', 'rides', { after( adept ) { adept.mount.set( spun( adept.mount, 0.2 ) ); } } ],
	[ 'a spell that leaves at the word', 'late', 'push', { told: ( c ) => ( { ...c, spell: c.spell && { ...c.spell, time: 0.3 } } ) } ],
	[ 'a strike that is heard only as he stands again', 'again', 'cutsLate', { put: () => instead( Moving, 'into', ( own ) => function ( next, dt ) { return this.isStance || this.time > this.long - 0.1 ? own.call( this, next, dt ) : null; } ) } ],
	[ 'a button that is held for nothing', 'loosed', 'holdsBack', { told: ( c ) => ( { ...c, charge: false } ) } ],
	[ 'a caster who does not look where he points', 'aimed', 'point', { told: ( c ) => ( { ...c, aim: null } ) } ],
	[ 'a head that is told where to look by the chest', 'faces', 'sweep', { put: () => instead( Adept, 'heads', ( own ) => function ( stance ) { const { turns } = this.stance, is = stance.turns.slice( 4, 12 ); stance.turns.set( turns.subarray( 4, 12 ), 4 ); own.call( this, stance ); stance.turns.set( is, 4 ); } ) } ],
	[ 'a head that is tilted', 'faces', 'point', { put: () => instead( Adept, 'heads', ( own ) => function ( stance ) { own.call( this, stance ); stance.turns.set( spun( stance.turns.subarray( 16, 20 ), 0.3, 1 ), 16 ); } ) } ],
	[ 'a hand that is to rest where his back is', 'rests', 'rests one', { put() { const { behind } = REST, { at } = behind; behind.at = [ at[ 0 ], at[ 1 ], at[ 2 ] + 0.2 ]; return () => { behind.at = at; }; } } ],
	[ 'keys that are heard late', 'answered', 'push', { begins() { late.length = 0; }, told( c ) { late.push( { ...c } ); return late.length > 9 ? late.shift() : newCommand(); } } ],
	[ 'a walker on ice', 'setsOff', 'stepsOut', { put: () => slowly( 0.12 ) } ],
	[ 'a walker who cannot stop', 'halts', 'stepsOut', { put: () => slowly( 0.05, ( x, z ) => x === 0 && z === 0 ) } ],
	[ 'a flyer who goes only where he looks', 'sent', 'anyWay', { put: () => instead( Flight, 'sent', ( own ) => function ( go, look, down ) { own.call( this, { ...go, x: 0, z: 1 }, look, down ); } ) } ],
	[ 'a walker who comes round at his leisure', 'turned', 'turnsRound', { put: () => instead( Walk, 'step', ( own ) => function ( ...told ) { const { turn } = this.place; own.apply( this, told ); this.place.turn = turn + ( this.place.turn - turn ) * 0.2; } ) } ],
	[ 'a leap that turns round in the air', 'veers', 'leaps', { put: () => instead( Walk, 'step', ( own ) => function ( dt, x, z, face, room, air, push ) { own.call( this, dt, x, z, face, room, air, push ); if ( air ) this.place.turn += dt * 2; } ) } ],
	[ 'a runner whose hips are held low', 'knees', 'runs', { put: stands( ( numbers ) => { for ( const l of [ 2, 3 ] ) numbers[ LIMB + l * EACH_LIMB + 3 ] *= 0.3; } ) } ],
	[ 'a walker who never straightens his legs', 'knees', 'goesOn', { put: stands( ( numbers ) => { for ( const l of [ 2, 3 ] ) numbers[ LIMB + l * EACH_LIMB + 3 ] += 0.5; } ) } ],
	[ 'feet that stand where they came down, and he does not know of it', 'under', 'sitsDown', { put: () => instead( Planted, 'strays', () => ( i, out ) => { out.x = out.z = 0; } ) } ],
	[ 'one who does nothing he is asked for on his feet', 'shown', 'greets', { told: ( c ) => ( { ...c, act: null } ) } ],
	[ 'legs that know nothing of how low he is', 'bobs', 'kneels', { put: () => instead( Walk, 'stance', ( own ) => function ( out, lower, sinks ) { own.call( this, out, lower, sinks ); out.numbers[ 1 ] += sinks > 0.3 ? ( sinks - 0.3 ) * 1.6 : 0; } ) } ],
	[ 'one who kneels deeper than his knee is over the ground', 'sinks', 'kneels', { put() { const [ , moment ] = ACTS.kneels.moments, { sinks } = moment; moment.sinks = sinks + 0.16; return () => { moment.sinks = sinks; }; } } ],
	[ 'a body that takes its time', 'sped', 'goes', { told: ( c, t ) => ( { ...c, go: { ...c.go, z: c.go.z * Math.min( ( t - 0.5 ) * 2, 1 ) } } ) } ],
	[ 'a body that sways as it sits', 'still', 'sits', { put: () => instead( Clear, 'step', ( own ) => function ( dt, stance, body, out ) { this.t = ( this.t ?? 0 ) + dt; stance.numbers[ 0 ] += 0.03 * Math.sin( this.t * 4 ); own.call( this, dt, stance, body, out ); } ) } ],
	[ 'one who sits and turns with the view', 'still', 'sits', { put: () => instead( Flight, 'step', ( own ) => function ( dt, command, room, how ) { own.call( this, dt, command, room, { ...how, faces: true } ); } ) } ],
	[ 'a head that is carried on past where he is sent', 'past', 'turnsRound', { put: () => instead( Adept, 'heads', ( own ) => function ( stance ) { const { looks: { at } } = this, [ yaw ] = at; at[ 0 ] += this.on = ( this.on ?? 0 ) * 0.97 + ( this.ground?.turning ?? 0 ) * 0.01; own.call( this, stance ); at[ 0 ] = yaw; } ) } ],
	[ 'a neck that is bent out of the bend he lies in', 'crooked', 'rides', { put: () => instead( Adept, 'heads', ( own ) => function ( stance ) { const { tilts: { at } } = this, [ lies ] = at; at[ 0 ] = - lies; own.call( this, stance ); at[ 0 ] = lies; } ) } ],
	[ 'one who is thrown about by every bend', 'lies', 'rides', { put: () => instead( Flight, 'step', ( own ) => function ( ...told ) { const { bank: { at } } = this; at[ 0 ] /= 3; own.apply( this, told ); at[ 0 ] *= 3; } ) } ],
	[ 'a walker who rocks from side to side', 'sways', 'goesOn', { put: stands( ( numbers, { phase } ) => { numbers[ 0 ] += 0.03 * Math.sin( phase * 2 * Math.PI ); } ) } ],
	[ 'a walker whose hips are let down at a stroke at every step', 'jolts', 'goesOn', { put: stands( ( numbers, { phase } ) => { if ( phase % 0.5 < 0.06 ) numbers[ 1 ] -= 0.015; } ) } ],
	[ 'a body that goes by a clock of its own', 'same', 'flies', { told: ( c ) => ( { ...c, look: { ...c.look, yaw: c.look.yaw + 1e-7 * Math.random() } } ) } ],
];
// a turn, and one more after it about an axis of its own
function spun( [ x, y, z, w ], by, axis = 0 ) {

	const s = Math.sin( by / 2 ), c = Math.cos( by / 2 );
	return axis === 0 ? [ x * c + w * s, y * c + z * s, z * c - y * s, w * c - x * s ] : [ x * c + y * s, y * c - x * s, z * c + w * s, w * c - z * s ];

}

// ---- all of them

let frames = 0, failed = 0;
const all = {}, names = Object.keys( PLAYS ).filter( ( name ) => ! only || only.includes( name ) ), limitsOf = ( name ) => PLAYS[ name ].wild || PLAYS[ name ].hurried ? HURRIED : PLAYS[ name ].moves ? MOVING : PLAYS[ name ].turning ? TURNING : LIMITS;
if ( ! names.length ) {

	console.error( `verify-adept: no such play; there are ${ Object.keys( PLAYS ).join( ', ' ) }` );
	process.exit( 2 );

}
// (played again without its skin, which nothing it does depends on)
const again = ( first, second ) => first.sum.reduce( ( most, x, k ) => Math.max( most, Math.abs( x - second.sum[ k ] ) ), 0 );
for ( const name of who ) {

	const figure = await figures.load( name ), one = { figure, manner: MANNERS[ name ] ?? MAN };
	for ( const of of names ) {

		const first = play( one, PLAYS[ of ] ), { worst } = first, limits = limitsOf( of );
		if ( AGAIN.includes( of ) ) worst.same = [ again( first, play( one, PLAYS[ of ], { skin: false } ) ), 0, '' ];
		frames += PLAYS[ of ].lasts * 60;
		if ( table ) console.log( `${ name } ${ of.padEnd( 18 ) } ${ Object.entries( worst ).map( ( [ rule, [ by, t, what ] ] ) => `${ rule } ${ by.toFixed( 3 ) }@${ t.toFixed( 2 ) }${ what ? ` ${ what }` : '' }` ).join( '  ' ) }` );
		for ( const [ rule, [ by, t, what ] ] of Object.entries( worst ) ) {

			const over = by / ( limits[ rule ] || 1e-9 );
			if ( ! all[ rule ] || over > all[ rule ][ 0 ] ) all[ rule ] = [ over, by, limits[ rule ] ];
			if ( by <= limits[ rule ] ) continue;
			failed ++;
			console.error( `verify-adept: ${ name }, ${ of }, second ${ t.toFixed( 2 ) }: ${ rule } ${ by.toFixed( 3 ) } of ${ limits[ rule ] } ${ what }` );

		}

	}
	if ( args.includes( '--faults' ) && name === who[ 0 ] ) for ( const [ fault, rule, of, plant ] of FAULTS.filter( ( [ , , of ] ) => ! only || only.includes( of ) ) ) {

		const mended = plant.put?.(), limit = limitsOf( of )[ rule ];
		let by;
		try {

			const read = play( one, PLAYS[ of ], { plant, skin: [ 'inside', 'deepest', 'off', 'sinks', 'floats' ].includes( rule ) } );
			by = rule === 'same' ? again( play( one, PLAYS[ of ], { skin: false } ), read ) : read.worst[ rule ]?.[ 0 ] ?? 0;

		} finally { mended?.(); }
		const caught = by > limit;
		console.log( `planted ${ fault }: ${ rule } ${ by.toFixed( 3 ) } of ${ limit }, ${ caught ? 'caught' : 'NOT caught' }` );
		if ( ! caught ) {

			failed ++;
			console.error( `verify-adept: ${ fault } is not caught by ${ rule }` );

		}

	}

}
console.log( `verify-adept: ${ frames } frames; the nearest to its limit: ${ Object.entries( all ).map( ( [ rule, [ , by, limit ] ] ) => `${ rule } ${ by.toFixed( 3 ) } of ${ limit }` ).join( ', ' ) }` );
process.exitCode = failed ? 1 : 0;
await figures.close();
