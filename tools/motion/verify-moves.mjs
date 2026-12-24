// Checks everything the motion preview shows for what no person's body does: a part of it through another, through what it
// holds or through the ground, a foot that stands in the air or slides, a hand bent as no hand bends, a sudden start the
// captured person did not make. No browser.
//
// The islanders' own figures (figures.mjs), a grown man, a grown woman and a boy (FIGURES), play what the preview plays
// (app/motions/MotionPlay.ts): each way of moving of the libraries, and each thing of the general set (app/motions/things.ts)
// taken up, carried off and put down. The captured people went through nothing, so what a figure goes through came of giving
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
// - nothing jumps or jerks, and no arm is wrung, as verify-holds.mjs has it (seen.mjs).
//
// What it measures today is in its output; the limits stand about a half over that, and well under what a planted fault
// reads. `--faults` plants those (FAULTS): a body that does not feel itself, with its hands empty and with a box in them, one
// that does not feel what it holds, one lower than it stands and one higher, one whose feet follow the capture alone, one
// that passes from one moment of the library to another at once, one with a hand turned over and one with a hand bent back.
// Each must break the rule it is for.
//
// Run it with `--all --table` after a change to packages/motion/, to a figure's proportions or to the motion libraries
// (tools/motion/README.md). A play is looked at in the preview, or frame by frame with tools/island/motion-sheet.mjs, at the
// second it names.
//
// Usage:
//   node tools/motion/verify-moves.mjs [<play>,...] [--all] [--table] [--faults]
//
// Options:
//   <play>,...    only these: ways of moving and things, by name
//   --all         each play by every figure, over several threads; without it each is played by one of them, always the same
//   --table       prints a line for each play: every measure, with the second of the worst
//   --faults      its planted faults too: they prove the check
//
// Output: one line on stdout with the poses read, the worst of each measure and the count of assertions made; a failed
// assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: about a quarter of a minute, CPU only, on one thread; as long on several with `--all`.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown); 2 bad usage, or the assets are missing (fetch
// them: node tools/repo/assets.mjs pull).
import '../kit/help.mjs';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { MotionPlay, SHOWN, STEP, shownBy, waysOf } from '../../app/motions/MotionPlay.ts';
import { THINGS, fits } from '../../app/motions/things.ts';
import { Performer } from '../../packages/motion/index.ts';
import { newPose } from '../../packages/motion/Library.ts';
import { COUNT, J, STANDARD, chain } from '../../packages/motion/Skeleton.ts';
import { assert, assertions } from '../kit/assert-count.mjs';
import { ROOT } from '../kit/root.mjs';
import { Cut, Loose, Through, after, bodyWith, nothing, twisted } from './faults.mjs';
import { openFigures } from './figures.mjs';
import { Seen } from './seen.mjs';

const FIGURES = { man: [ 'male', 30 ], woman: [ 'female', 30 ], boy: [ 'male', 8 ] };
/** m, the shares of the poses, m; the same of the hands in what they hold; m */
const SEEN = 0.02, THROUGH = 0.15, ALL_THROUGH = 0.01, DEEP = 0.12, GRIPS = 0.05, GRIPPED = 0.08, SUNK = 0.09, SAT = 0.06;
/** legs a second (packages/motion Skeleton.ts), and times a minute */
const SUDDEN = 2, OFTEN = 6;
/** m/s in a frame, rad/s in a frame (of a grown body: a smaller one moves quicker); rad */
const JUMP = 4, JERK = 20, WRUNG = 1.3, ROLLED = 1.9, BENT = 1.75, GROWN = 0.92;
/** a foot is on the ground so near over it, and slips so fast; it hovers so high over it, and hardly goes anywhere (m, m/s; m,
 * m/s); and the shares of the steps for which the captured one stands */
const ON = 0.01, SLIP = 0.3, HIGH = 0.03, STILL = 0.15, SLIPPING = 0.08, HOVERING = 0.05;
/** its skin is looked at every so many steps */
const EVERY = 4;

// ---- the sudden starts
const POINTS = { head: J.head, hips: J.hips, 'left hand': J.leftHand, 'right hand': J.rightHand, 'left foot': J.leftFoot, 'right foot': J.rightFoot }, KEYS = Object.keys( POINTS ), HIPS = KEYS.indexOf( 'hips' );
/** the steps a gain is read over, either way; those about it in which the captured one's own is looked for; how much more than
 * that, and than a share of its own speed, passes unseen */
const HALF = 3, ABOUT = 12, MORE = 1.35, SHARE = 0.2;

/** The captured person's own speeds in the frames of a library (legs a second), by the names above. */
function speedsOf( library ) {

	const known = new Map(), pose = newPose(), turns = new Float32Array( COUNT * 4 ), places = new Float32Array( COUNT * 3 );
	const at = ( f ) => {

		library.pose( f, false, pose );
		places.set( pose.hips );
		chain( pose.turns, STANDARD, turns, places );
		const [ x, z, turn ] = library.root.subarray( f * 3, f * 3 + 3 ), c = Math.cos( turn ), s = Math.sin( turn );
		return Object.values( POINTS ).map( ( j ) => [ x + places[ j * 3 ] * c + places[ j * 3 + 2 ] * s, places[ j * 3 + 1 ], z + places[ j * 3 + 2 ] * c - places[ j * 3 ] * s ] );

	};
	return ( f, mirrored ) => {

		let own = known.get( f );
		if ( ! own ) {

			const { start, count } = library.stretches[ library.stretch[ f ] ], from = Math.max( f - 1, start ), to = Math.min( f + 1, start + count - 1 ), a = at( from ), b = at( to );
			known.set( f, own = a.map( ( p, i ) => Math.hypot( ...p.map( ( x, k ) => b[ i ][ k ] - x ) ) * library.fps / Math.max( to - from, 1 ) ) );

		}
		return mirrored ? own.map( ( _, i ) => own[ i < 2 ? i : i ^ 1 ] ) : own;

	};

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

// ---- the plays
/** The plays there are, by name: what each shows. */
const playsOf = ( { motions, further } ) => Object.fromEntries( [
	...new Set( [ ...waysOf( motions ), ...waysOf( further ) ] ),
].map( ( way ) => [ way, { ...SHOWN, way } ] ).concat( Object.keys( THINGS ).map( ( holds ) => [ holds, { ...SHOWN, holds } ] ) ) );
/** which of the figures plays one where not all do */
const oneOf = ( name ) => Object.keys( FIGURES )[ [ ...name ].reduce( ( sum, c ) => sum + c.charCodeAt( 0 ), 0 ) % Object.keys( FIGURES ).length ];

const speeds = new WeakMap(), FEET = [ 'left foot', 'right foot' ], level = () => 0;

/** What a play of a figure reads; null where its thing is too wide for it. */
function look( figure, showing, Body = Performer ) {

	const { motions, further, body } = figure, choice = shownBy( showing.way, motions, further ), play = new MotionPlay( new Body( choice, body ), showing ), { performer } = play, { library } = choice, { leg } = body, seen = new Seen( STEP, body );
	if ( play.load && ! fits( play.load, leg ) ) return null;
	if ( ! speeds.has( library ) ) speeds.set( library, speedsOf( library ) );
	const captured = speeds.get( library ), goes = [], theirs = [], own = [ 0, 0, 0 ], stands = [ false, false ], still = [ false, false ];
	const r = { seconds: play.length, poses: 0, itself: 0, inThing: 0, deep: [ 0, '', 0 ], thing: [ 0, '', 0 ], sunk: [ 0, '', 0 ], sat: [ 0, '', 0 ], gripped: 0, grip: [ 0, '', 0 ], jump: [ 0, '', 0 ], jerk: [ 0, '', 0 ], wrung: [ 0, '', 0 ], rolled: [ 0, '', 0 ], bent: [ 0, '', 0 ], stands: 0, hovers: 0, on: 0, slips: 0, over: [ 0, '', 0 ], slip: [ 0, '', 0 ] };
	const keep = ( rule, [ by, what ], t ) => {

		if ( by > r[ rule ][ 0 ] ) r[ rule ] = [ by, what, t ];

	};
	for ( let n = 0; n < play.length / STEP; n ++ ) {

		play.step();
		const { shown } = performer, t = play.steps * STEP;
		seen.read( shown );
		keep( 'jump', seen.jump, t );
		keep( 'jerk', [ seen.jerk[ 0 ] * leg / GROWN, seen.jerk[ 1 ] ], t );
		for ( const rule of [ 'wrung', 'rolled', 'bent' ] ) keep( rule, [ seen[ rule ], '' ], t );
		if ( seen.rate ) {

			goes.push( Object.values( POINTS ).map( ( j ) => Math.hypot( seen.rate[ j * 3 ], seen.rate[ j * 3 + 1 ], seen.rate[ j * 3 + 2 ] ) / leg ) );
			theirs.push( captured( shown.moment.frame, shown.moment.mirrored ).map( ( v ) => v * performer.quicker ) );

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
		FEET.forEach( ( part, i ) => {

			if ( ! stands[ i ] ) return;
			const over = figure.over( part, level );
			r.stands ++;
			if ( over < HIGH || ! still[ i ] ) return;
			r.hovers ++;
			keep( 'over', [ over, part ], t );

		} );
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
	return r;

}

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
	'sudden starts a minute': [ ( r ) => [ r.starts.length / r.seconds * 60, '', 0 ], OFTEN ],
	'jump of a joint\'s speed (m/s)': [ ( r ) => r.jump, JUMP ],
	'jerk of a joint (rad/s)': [ ( r ) => r.jerk, JERK ],
	'a hand wrung (rad)': [ ( r ) => r.wrung, WRUNG ],
	'a forearm turned about itself (rad)': [ ( r ) => r.rolled, ROLLED ],
	'a hand bent (rad)': [ ( r ) => r.bent, BENT ],
};
const told = ( [ by, what, t ] ) => `${ by.toFixed( 3 ) }${ what || t ? ` (${ [ what, t ? `${ t.toFixed( 1 ) } s` : '' ].filter( Boolean ).join( ', ' ) })` : '' }`;
const judge = ( r ) => Object.entries( RULES ).filter( ( [ , [ of, limit ] ] ) => ! ( of( r )[ 0 ] <= limit ) ).map( ( [ rule, [ of, limit ] ] ) => `${ rule }: ${ told( of( r ) ) }, at most ${ limit }` );

// ---- the planted faults (faults.mjs)
const Unfeeling = bodyWith( ( hands, { touches } ) => touches.ask = nothing );
const higher = ( by ) => bodyWith( ( hands, { shown } ) => after( shown, 'see', () => {

	for ( let j = 0; j < COUNT; j ++ ) shown.places[ j * 3 + 1 ] += by;

} ) );
const FAULTS = [
	[ 'not feeling itself', 'woman', 'swing', Unfeeling, /share of poses in itself/ ],
	[ 'not feeling itself with a box', 'man', 'over', Unfeeling, /share of poses with a hand in what it holds/ ],
	[ 'not feeling what it holds', 'man', 'bucket', Through, /share of poses in what it holds/ ],
	[ 'lower than it stands', 'woman', 'free', higher( - 0.15 ), /in the ground/ ],
	[ 'higher than it stands', 'man', 'free', higher( 0.05 ), /standing foot over/ ],
	[ 'its feet as the capture has them', 'boy', 'free', Loose, /standing foot slipping/ ],
	[ 'passing from one moment to another at once', 'man', 'mouth', Cut, /a sudden start/ ],
	[ 'a hand turned over', 'woman', 'reach', twisted( J.rightHand, 0, () => Math.PI / 2 ), /wrung/ ],
	[ 'a hand bent back', 'boy', 'tap', twisted( J.leftHand, 2, () => 1.9 ), /a hand bent/ ],
];

// ---- a thread of its own, or the command
let opened = null;
const loaded = new Map();
/** A figure, loaded once. */
async function figureOf( name ) {

	opened ??= await openFigures();
	if ( ! loaded.has( name ) ) loaded.set( name, await opened.load( ...FIGURES[ name ] ) );
	return loaded.get( name );

}

if ( ! isMainThread ) parentPort.on( 'message', async ( { id, who, name } ) => {

	const figure = await figureOf( who );
	parentPort.postMessage( { id, r: look( figure, playsOf( figure )[ name ] ) } );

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
	const plays = Object.keys( playsOf( await figureOf( 'man' ) ) ), unknown = only?.filter( ( name ) => ! plays.includes( name ) ) ?? [];
	if ( unknown.length ) usage( `no way of moving and no thing is called ${ unknown.join( ', ' ) }; there are ${ plays.join( ', ' ) }` );
	const jobs = plays.filter( ( name ) => ! only || only.includes( name ) ).flatMap( ( name ) => ( all ? Object.keys( FIGURES ) : [ oneOf( name ) ] ).map( ( who ) => ( { who, name } ) ) ), results = new Array( jobs.length );

	const threads = all ? Math.min( Math.max( Math.floor( availableParallelism() / 2 ), 1 ), 6, jobs.length ) : 1;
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

		const figure = await figureOf( who );
		results[ i ] = look( figure, playsOf( figure )[ name ] );

	}

	const broken = [], worst = new Map();
	let poses = 0, through = 0;
	jobs.forEach( ( { who, name }, i ) => {

		const r = results[ i ];
		if ( ! r ) return;
		poses += r.poses;
		through += r.itself;
		broken.push( ...judge( r ).map( ( said ) => `the ${ who }, ${ name }: ${ said }` ) );
		for ( const [ rule, [ of ] ] of Object.entries( RULES ) ) if ( ! ( of( r )[ 0 ] <= ( worst.get( rule )?.[ 0 ] ?? - 1 ) ) ) worst.set( rule, [ of( r )[ 0 ], `${ who }, ${ name }: ${ told( of( r ) ) }` ] );
		if ( table ) console.log( [ `${ who } ${ name }`.padEnd( 18 ), ...Object.entries( RULES ).map( ( [ rule, [ of ] ] ) => `${ rule } ${ told( of( r ) ) }` ) ].join( ' | ' ) );

	} );
	assert.equal( broken.join( '\n' ), '', 'every play moves as a person\'s body can' );
	assert.ok( through / poses <= ALL_THROUGH, `a part of the body is in another in ${ ( through / poses * 100 ).toFixed( 2 ) } % of the poses of all plays, at most ${ ALL_THROUGH * 100 }` );
	if ( args.includes( '--faults' ) ) for ( const [ fault, who, name, Body, message ] of FAULTS ) {

		const figure = await figureOf( who ), said = judge( look( figure, playsOf( figure )[ name ], Body ) );
		if ( table ) console.log( `the ${ who }, ${ name }, ${ fault }: ${ said.join( '; ' ) || 'none' }` );
		assert.ok( said.some( ( s ) => message.test( s ) ), `the ${ who }, ${ name }, ${ fault }, must break the rule ${ message }, and breaks: ${ said.join( '; ' ) || 'none' }` );

	}
	await opened.close();
	console.log( `verify-moves: ${ results.filter( Boolean ).length } plays, ${ poses } poses, ${ ( through / poses * 100 ).toFixed( 2 ) } % of them with a part of the body in another; at worst ${ [ ...worst ].map( ( [ rule, [ , said ] ] ) => `${ rule } ${ said }` ).join( '; ' ) }${ args.includes( '--faults' ) ? `; ${ FAULTS.length } planted faults found` : '' } (${ assertions() } assertions)` );

}
