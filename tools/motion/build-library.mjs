// Builds the library of motion: cuts the stretches the manifest names from their takes, says which
// way of moving each frame is, and writes one file per set.
//
// Usage: node tools/motion/build-library.mjs [--set name] [--takes folder] [--out folder] [--report]
//
// The manifest is tools/motion/library.json (tools/motion/README.md says what its fields mean). The
// takes it lacks are downloaded into --takes (default artifacts/motion-takes, git-ignored). The
// files go to --out (default public/characters/motions). --report: also prints, for each way of
// moving, how long the set shows it and in how many stretches.
//
// Runs in Node.js alone, some minutes for the largest set; the sets can be built side by side, a process each.
//
// Exit codes: 0 built; 1 a stretch does not hold what the manifest says, or holds a pose or a jerk that is
// no person's or a step that is not marked (sound.mjs), each named with its second in the take; 2 could not run.
import '../kit/qos.mjs';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { COUNT, J, MIRROR, PARENT, STANDARD, chain } from '../../packages/motion/Skeleton.ts';
import { Library, palmsOf } from '../../packages/motion/Library.ts';
import { COLUMNS, PLACE, TURN, encode } from '../../packages/motion/Coding.ts';
import { mul, normalize } from '../../packages/motion/quat.ts';
import { leavings } from './leaving.mjs';
import { LOW, STANCES, stances } from './stance.mjs';
import { unmarked, unsound } from './sound.mjs';
import { FPS } from './signal.mjs';
import { carriedOn } from './stride.mjs';
import { readTake } from './take.mjs';
import { readThings, unzip } from './things.mjs';
import { actsOf } from './together.mjs';

const ROOT = resolve( import.meta.dirname, '../..' );
const args = process.argv.slice( 2 );
const option = ( name, fallback ) => args.includes( `--${ name }` ) ? args[ args.indexOf( `--${ name }` ) + 1 ] : fallback;
if ( args.includes( '--help' ) ) {

	console.log( readFileSync( import.meta.filename, 'utf8' ).split( '\nimport ' )[ 0 ].replace( /^\/\/ ?/gm, '' ) );
	process.exit( 0 );

}

const manifest = JSON.parse( readFileSync( join( import.meta.dirname, 'library.json' ), 'utf8' ) );
const WAYS = Object.keys( manifest.ways ), BETWEEN = 255, HOLDS = WAYS.map( ( w ) => ( { hands: 3, shoulder: 2 } )[ manifest.holds[ w ] ] ?? 0 ), RESTING = new Set( manifest.resting.map( ( w ) => WAYS.indexOf( w ) ) );
const takes = resolve( ROOT, option( 'takes', 'artifacts/motion-takes' ) ), out = resolve( ROOT, option( 'out', 'public/characters/motions' ) );

async function download( url, file ) {

	const answer = await fetch( url );
	if ( ! answer.ok ) throw Object.assign( new Error( `${ url }: ${ answer.status }; downloaded by hand, it goes to ${ file }` ), { exit: 2 } );
	mkdirSync( dirname( file ), { recursive: true } );
	writeFileSync( `${ file }.part`, Buffer.from( await answer.arrayBuffer() ) );
	renameSync( `${ file }.part`, file );

}

/** A take's file, or what was tracked beside it (`kind`: a source's `things` or `meta`). A source that
 * is published as one `archive` is unpacked from `archive.zip` in its folder, as far as the manifest names its takes. */
async function fetched( source, take, kind = 'url' ) {

	const file = join( takes, source, `${ take }${ { url: '.bvh', things: '.objects.npz', meta: '.meta.json' }[ kind ] }` ), { archive, made } = manifest.sources[ source ];
	if ( existsSync( file ) ) return file;
	if ( made ) throw Object.assign( new Error( `no ${ file }: it is made by ${ made } (tools/motion/README.md)` ), { exit: 2 } );
	if ( archive ) {

		const zip = join( takes, source, 'archive.zip' );
		if ( ! existsSync( zip ) ) {

			console.log( `downloading ${ source }` );
			await download( archive, zip );

		}
		const named = new Set( Object.values( manifest.sets ).flatMap( ( set ) => set.stretches.flatMap( ( s ) => ( s.source ?? set.source ) === source ? [ s.take, s.skeleton ] : [] ) ) );
		for ( const [ name, content ] of unzip( readFileSync( zip ), ( n ) => n.endsWith( '.bvh' ) && named.has( basename( n, '.bvh' ) ) ) ) writeFileSync( join( takes, source, basename( name ) ), content() );
		if ( ! existsSync( file ) ) throw Object.assign( new Error( `${ archive } holds no ${ take }` ), { exit: 2 } );

	} else {

		console.log( `downloading ${ source } ${ take }${ kind === 'url' ? '' : `'s ${ kind }` }` );
		await download( manifest.sources[ source ][ kind ].replace( '{take}', take ).replace( '{subject}', take.split( '_' )[ 0 ].padStart( 3, '0' ) ), file );

	}
	return file;

}

/** legs a second: the quickest a hand, a foot, the head or the hips of a body at rest move */
const SETTLED = 0.12;

/** How quickly a body stirs about a frame: the quickest of its hands, feet, head and hips over a
 * third of a second. */
function stir( take, f ) {

	const a = Math.max( f - 5, 0 ), b = Math.min( f + 5, take.count - 1 );
	return Math.max( ...[ J.hips, J.leftFoot, J.rightFoot, J.leftHand, J.rightHand, J.head ].map( ( j ) => {

		const p = ( a * COUNT + j ) * 3, q = ( b * COUNT + j ) * 3;
		return Math.hypot( take.places[ q ] - take.places[ p ], take.places[ q + 1 ] - take.places[ p + 1 ], take.places[ q + 2 ] - take.places[ p + 2 ] );

	} ) ) / ( b - a ) * FPS;

}

/** Runs of equal values: [ value, first, end ). */
function* runs( values ) {

	for ( let f = 0; f < values.length; ) {

		let e = f;
		while ( e < values.length && values[ e ] === values[ f ] ) e ++;
		yield [ values[ f ], f, e ];
		f = e;

	}

}

/** m a second: a thing slower than that lies, though a hand is at it */
const LIES = 0.04;

/** The hands that hold a thing in each frame of the capture (1 the left, 2 the right), as it was
 * tracked: from when it first stirs in them until it lies. */
function tracked( things, count ) {

	const out = new Uint8Array( count ), per = 4;
	for ( const t of things ) {

		const at = ( f ) => Math.min( f * per, t.count - 1 ), held = Uint8Array.from( out, ( _, f ) => t.held( at( f ) ) );
		const goes = ( f ) => {

			const a = at( Math.max( f - 2, 0 ) ), b = at( Math.min( f + 2, count - 1 ) );
			if ( ! t.seen( a ) || ! t.seen( b ) || a === b ) return false;
			const p = t.pose( a ), q = t.pose( b );
			return Math.hypot( q[ 9 ] - p[ 9 ], q[ 10 ] - p[ 10 ], q[ 11 ] - p[ 11 ] ) / ( b - a ) * FPS * per > LIES;

		};
		for ( const [ hands, f, e ] of [ ...runs( held.map( ( h ) => h ? 1 : 0 ) ) ] ) {

			if ( ! hands ) continue;
			let a = f, b = e;
			while ( a > 0 && goes( a - 1 ) ) a --;
			while ( b < count && goes( b ) ) b ++;
			while ( b > a && ! goes( b - 1 ) ) b --;
			// (a hand that leaves it for a moment to shift its hold has not let go)
			const both = held.slice( f, e ).reduce( ( n, h ) => n + ( h === 3 ? 1 : 0 ), 0 ) > ( e - f ) / 2 ? 3 : 0;
			for ( let i = a; i < b; i ++ ) out[ i ] |= both || held[ Math.min( Math.max( i, f ), e - 1 ) ];

		}

	}
	return out;

}

/** the stances of a body with a hand up before it */
const HELD_UP = new Set( [ 'front', 'up', 'fore' ] );
/** seconds round a thing's being taken or let go of in which the arms are on their way to it or from it */
const REACHING = 0.6;

/** Each frame's way of moving, by the stretch's `as`: one way throughout (`within` its seconds, on
 * the feet with the hands empty outside them), or one by stance; `held`: on the feet, holding what was
 * tracked. For `upright` a list is taken in turn, passing to the next each time the body has been down. Whoever has a hand up
 * before him is at something, whatever that is: no part of that is `free`, unless the stretch says so of the stance itself. */
function waysOf( stretch, take, from, to, grip ) {

	const { as, within, close = 0.4 } = stretch, held = stances( take ).slice( from, to );
	const way = ( name ) => {

		if ( name === undefined || name === null ) return BETWEEN;
		const i = WAYS.indexOf( name );
		if ( i < 0 ) throw new Error( `${ stretch.take }: no way of moving is named ${ name }` );
		return i;

	};
	const free = ( s ) => HELD_UP.has( s ) ? BETWEEN : way( 'free' );
	if ( typeof as === 'string' ) return held.map( ( s, f ) => as !== 'free' && ( ! within || f + from >= within[ 0 ] * FPS && f + from < within[ 1 ] * FPS ) ? way( as ) : free( s ) );
	for ( const s of Object.keys( as ) ) if ( ! [ 'upright', 'held', 'touch', ...STANCES ].includes( s ) ) throw new Error( `${ stretch.take }: no stance is named ${ s }` );
	const turns = [ as.upright ].flat();
	let turn = 0, down = false;
	const out = held.map( ( s, f ) => {

		const low = LOW.has( s );
		if ( down && ! low ) turn ++;
		down = low;
		if ( grip && ! low ) {

			for ( let i = Math.max( f - Math.round( REACHING * FPS ), 0 ); i < Math.min( f + REACHING * FPS, held.length ); i ++ ) if ( ! grip[ from + i ] !== ! grip[ from + f ] ) return BETWEEN;
			if ( grip[ from + f ] ) return way( as.held );

		}
		const upright = turns[ turn % turns.length ];
		// (a load is on the shoulder once the hand is up there, not as soon as the body is upright)
		if ( ! low && upright && manifest.holds[ upright ] === 'shoulder' && s !== 'up' ) return BETWEEN;
		// (but who comes from a run or sets out for one has his arms up for that)
		if ( as[ s ] === undefined && upright === 'free' && ! low ) return s === 'run' || s === 'bow' ? BETWEEN : as.run ? way( 'free' ) : free( s );
		return way( as[ s ] ?? ( low || s === 'run' ? undefined : upright ) );

	} );
	// a gap in a way shorter than `close` is part of it (the arms pass by the sides between two blows)
	for ( const [ value, f, e ] of [ ...runs( out ) ] ) if ( value !== out[ f - 1 ] && f > 0 && e < out.length && out[ f - 1 ] === out[ e ] && out[ e ] !== BETWEEN && e - f < close * FPS && ( close > 0.4 ? out[ e ] !== way( 'free' ) : true ) ) out.fill( out[ e ], f, e );
	// a rest begins once the body has settled into it, and ends as it stirs to leave it
	for ( const [ w, f, e ] of [ ...runs( out ) ] ) if ( RESTING.has( w ) ) {

		let a = f, b = e;
		while ( a < b && stir( take, from + a ) > SETTLED ) a ++;
		while ( b > a && stir( take, from + b - 1 ) > SETTLED ) b --;
		out.fill( BETWEEN, f, a );
		out.fill( BETWEEN, b, e );

	}
	// and one shown for a moment only is none
	for ( const [ , f, e ] of [ ...runs( out ) ] ) if ( e - f < 0.25 * FPS ) out.fill( BETWEEN, f, e );
	return out;

}

/** how far under its shoulder the other hand is at most (legs) as it steadies what lies on the one, and the least
 * time it does or does not (s) */
const STEADIES = 0.2, SHORTEST = 0.4;

/** The hands that hold a load in each frame where it was not tracked: in a way of carrying those the
 * manifest says, taken and let go of where the hands are lowest between two ways. On a shoulder the other hand too,
 * where it is raised to it. */
function gripsOf( take, ways, from ) {

	const out = new Uint8Array( ways.length ), all = [ ...runs( ways.map( ( w ) => HOLDS[ w ] ? w : w === BETWEEN || WAYS[ w ] === 'grab' ? - 1 : - 2 ) ) ];
	const low = ( f ) => take.places[ ( ( from + f ) * COUNT + J.leftHand ) * 3 + 1 ] + take.places[ ( ( from + f ) * COUNT + J.rightHand ) * 3 + 1 ];
	all.forEach( ( [ w, f, e ], i ) => {

		if ( w >= 0 ) out.fill( HOLDS[ w ], f, e );
		if ( w !== - 1 ) return;
		const before = all[ i - 1 ]?.[ 0 ] ?? - 2, after = all[ i + 1 ]?.[ 0 ] ?? - 2;
		if ( before < 0 && after < 0 ) return;
		let least = f;
		for ( let k = f; k < e; k ++ ) if ( low( k ) < low( least ) ) least = k;
		if ( before >= 0 && after >= 0 ) out.fill( HOLDS[ before ], f, e );
		else if ( before >= 0 ) out.fill( HOLDS[ before ], f, i === all.length - 1 ? e : least + 1 );
		else out.fill( HOLDS[ after ], i === 0 ? f : least, e );

	} );
	const turns = new Float64Array( COUNT * 4 ), places = new Float64Array( COUNT * 3 );
	const steadies = out.map( ( held, f ) => {

		if ( held !== 2 || WAYS[ ways[ f ] ] !== 'shoulder' ) return 0;
		chain( take.local.subarray( ( from + f ) * COUNT * 4, ( from + f + 1 ) * COUNT * 4 ), STANDARD, turns, places );
		return places[ J.leftHand * 3 + 1 ] > places[ J.leftUpperArm * 3 + 1 ] - STEADIES ? 1 : 0;

	} );
	for ( const [ , f, e ] of [ ...runs( steadies ) ] ) if ( f > 0 && e < out.length && e - f < SHORTEST * FPS ) steadies.fill( steadies[ f - 1 ], f, e );
	return out.map( ( held, f ) => held | steadies[ f ] );

}

/** seconds about the one the manifest gives in which a hand touches what it goes down to; how far over its
 * lowest it is there still (legs); and the least it stays so (s) */
const ABOUT = 0.7, TOUCHES = 0.02, STAYS = 0.3;

/** The palms' heights in each frame of a take, the left's and the right's. */
function palmHeights( take ) {

	const turns = new Float64Array( COUNT * 4 ), palms = new Float64Array( 6 ), out = new Float64Array( take.count * 2 );
	for ( let f = 0; f < take.count; f ++ ) {

		const o = f * COUNT * 4;
		for ( let k = 0; k < 4; k ++ ) turns[ k ] = take.local[ o + k ];
		for ( let j = 1; j < COUNT; j ++ ) mul( turns, j * 4, turns, PARENT[ j ] * 4, take.local, o + j * 4 );
		palmsOf( turns, take.places.subarray( f * COUNT * 3, ( f + 1 ) * COUNT * 3 ), palms, 0 );
		out[ f * 2 ] = palms[ 1 ] - take.floor[ f * 3 ];
		out[ f * 2 + 1 ] = palms[ 4 ] - take.floor[ f * 3 ];

	}
	return out;

}

/** Where a hand goes down to something and touches it, about a second of a take: which hand, and from when
 * to when, from the last frame in which it lies there. */
function touched( take, second ) {

	const heights = palmHeights( take ), first = Math.max( Math.round( ( second - ABOUT ) * FPS ), 0 ), last = Math.min( Math.round( ( second + ABOUT ) * FPS ), take.count - 1 );
	let least = first * 2;
	for ( let i = first * 2; i < last * 2 + 2; i ++ ) if ( heights[ i ] < heights[ least ] ) least = i;
	const hand = least % 2, y = ( f ) => heights[ f * 2 + hand ];
	let at = least >> 1;
	while ( at < last && y( at + 1 ) < heights[ least ] + TOUCHES ) at ++;
	return { hand, at, until: at + Math.ceil( STAYS * FPS ) };

}

/** how many times as quick as the right hand the left one goes in what it leads in */
const LEADS = 1.5;

/** Whether the left hand leads in what a stretch shows of the ways that one hand does: far quicker than the other; or what lies on a
 * shoulder is on the left one, which the hands raised to it are nearer to. */
function leftLed( { places }, ways, from ) {

	let nearer = 0;
	const goes = [ 0, 0 ], hands = [ J.leftHand, J.rightHand ], far = ( f, a, g, b ) => Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => places[ ( f * COUNT + a ) * 3 + k ] - places[ ( g * COUNT + b ) * 3 + k ] ) );
	ways.forEach( ( w, i ) => {

		const f = from + i;
		if ( w === BETWEEN || ! manifest.handed.includes( WAYS[ w ] ) ) return;
		if ( manifest.holds[ WAYS[ w ] ] !== 'shoulder' ) hands.forEach( ( h, k ) => goes[ k ] += far( f, h, Math.max( f - 1, 0 ), h ) );
		else for ( const h of hands ) if ( places[ ( f * COUNT + h ) * 3 + 1 ] > places[ ( f * COUNT + J.leftUpperArm ) * 3 + 1 ] - STEADIES ) nearer += far( f, h, f, J.rightUpperArm ) - far( f, h, f, J.leftUpperArm );

	} );
	return nearer > 0 || goes[ 0 ] > goes[ 1 ] * LEADS;

}

/** A take's mirror image. */
function mirrored( take ) {

	const { count } = take, out = { ...take, local: new Float64Array( count * COUNT * 4 ), places: new Float64Array( count * COUNT * 3 ), hips: take.hips.slice(), root: take.root.slice(), floor: take.floor.slice(), contact: take.contact.map( ( c ) => ( c & 1 ) << 1 | c >> 1 & 1 ) };
	for ( let f = 0; f < count; f ++ ) {

		for ( let j = 0; j < COUNT; j ++ ) {

			const a = ( f * COUNT + MIRROR[ j ] ) * 4, b = ( f * COUNT + j ) * 4, p = ( f * COUNT + MIRROR[ j ] ) * 3, q = ( f * COUNT + j ) * 3;
			for ( let k = 0; k < 4; k ++ ) out.local[ b + k ] = take.local[ a + k ] * ( k === 1 || k === 2 ? - 1 : 1 );
			for ( let k = 0; k < 3; k ++ ) out.places[ q + k ] = take.places[ p + k ] * ( k === 0 ? - 1 : 1 );

		}
		for ( const k of [ 0, 2 ] ) out.root[ f * 3 + k ] *= - 1;
		out.hips[ f * 3 ] *= - 1;
		[ out.floor[ f * 3 + 1 ], out.floor[ f * 3 + 2 ] ] = [ take.floor[ f * 3 + 2 ], take.floor[ f * 3 + 1 ] ];

	}
	return out;

}

/** seconds of standing still a stretch keeps at each end of a longer one, whose middle is dropped */
const STILL = 1.2;
/** legs a second: a body that stirs no more stands still; one whose hands go no quicker is at the end of what they were at; and one
 * that goes no quicker is going nowhere */
const STANDS = 0.12, ENDED = 1, LINGERS = 0.4;
/** the seconds before its end in which that is looked for; and the frames before it at which a body that follows it is off it
 * (packages/motion Performer.ts `LAST`) */
const LATEST = 1, OFF = 6;

/** How fast the part of a body that goes the fastest goes from a frame to the next (legs a second). */
function stirs( { places }, f ) {

	return Math.max( ...[ J.leftFoot, J.rightFoot, J.leftHand, J.rightHand, J.head ].map( ( j ) => {

		const a = ( f * COUNT + j ) * 3, b = a + COUNT * 3;
		return Math.hypot( places[ b ] - places[ a ], places[ b + 1 ] - places[ a + 1 ], places[ b + 2 ] - places[ a + 2 ] ) * FPS;

	} ) );

}

/** Where a stretch ends that is cut off at `to`. Whoever follows a person to there leaves him in the middle of whatever he is at, so
 * it is where he last was at nothing, or at the least there was. (One who is on his way is always at the same.) */
function ended( take, from, to ) {

	const { root } = take, first = Math.max( to - LATEST * FPS, from + FPS ), r = ( to - 1 ) * 3, s = Math.max( to - 1 - FPS / 3, from ) * 3;
	if ( Math.hypot( root[ r ] - root[ s ], root[ r + 1 ] - root[ s + 1 ] ) * 3 > LINGERS ) return to;
	let best = to, least = Infinity;
	for ( let e = to; e >= first; e -- ) {

		const by = stirs( take, e - 1 - OFF );
		if ( by >= least ) continue;
		least = by;
		best = e;
		if ( by < ENDED ) break;

	}
	return best;

}

/** The parts of a stretch kept: broken where the capture has holes and where the body only stands. `paired`: it is one of two people
 * captured at once, who are at what they do together to its end; so it is one, across a foot that is a little under the ground too. */
function parts( take, ways, from, to, whole, paired ) {

	if ( paired ) return [ [ Math.max( take.good.indexOf( 1, from ), from ), Math.min( take.good.lastIndexOf( 1, to - 1 ) + 1, to ) ] ];
	const n = to - from, keep = new Uint8Array( n ).fill( 1 ), still = new Uint8Array( n );
	for ( let i = 0; i < n; i ++ ) {

		const f = from + i;
		keep[ i ] = take.good[ f ];
		if ( ! whole && ways[ i ] === 0 && f + 1 < take.count ) still[ i ] = stirs( take, f ) < STANDS ? 1 : 0;

	}
	const margin = Math.round( STILL * FPS );
	for ( const [ value, f, e ] of runs( still ) ) if ( value && e - f > 2 * margin + 10 ) keep.fill( 0, f + margin, e - margin );
	return [ ...runs( keep ) ].filter( ( [ value, f, e ] ) => value && e - f >= FPS ).map( ( [ , f, e ] ) => [ from + f, ended( take, from + f, from + e ) ] );

}

/** an arm's joints */
const ARM = [ 'Shoulder', 'UpperArm', 'LowerArm', 'Hand' ];

/** A joint's mean turn over some frames. */
function meanTurn( local, joint, from, to ) {

	const sum = [ 0, 0, 0, 0 ];
	for ( let f = from; f < to; f ++ ) {

		const q = local.subarray( ( f * COUNT + joint ) * 4, ( f * COUNT + joint + 1 ) * 4 ), sign = q[ 3 ] < 0 ? - 1 : 1;
		for ( let k = 0; k < 4; k ++ ) sum[ k ] += q[ k ] * sign;

	}
	normalize( sum, 0 );
	return sum;

}

/** How the right arm is held in each of the manifest's `arms`: the mean turn of each of its joints. */
async function armsOf() {

	const out = {};
	for ( const [ name, { source, take, cut } ] of Object.entries( manifest.arms ) ) {

		const { local } = readTake( await fetched( source, take ), { source, cutoff: manifest.sources[ source ].cutoff, cuts: [ cut ] } ), [ from, to ] = cut.map( ( s ) => Math.round( s * FPS ) );
		out[ name ] = ARM.flatMap( ( part ) => meanTurn( local, J[ `right${ part }` ], from, to ).map( ( v ) => Math.round( v * 1e4 ) / 1e4 ) );

	}
	return out;

}

async function build( name ) {

	const set = manifest.sets[ name ];
	const header = { fps: FPS, ways: WAYS, handed: manifest.handed, resting: manifest.resting, through: manifest.through, holds: manifest.holds, keeps: manifest.keeps, arms: await armsOf(), stretches: [], frames: 0 };
	const broken = [], columns = [], ways = [], contacts = [], cache = new Map(), shown = new Map(), longest = new Map();
	// how a stretch's take is read, and what of each is wanted
	const how = ( stretch ) => {

		const source = stretch.source ?? set.source, cutoff = stretch.cutoff ?? manifest.sources[ source ].cutoff, uneven = stretch.uneven ?? false;
		return { source, cutoff, uneven, key: `${ source } ${ stretch.take } ${ cutoff } ${ uneven }` };

	}, wanted = Map.groupBy( set.stretches, ( s ) => how( s ).key );
	for ( const stretch of set.stretches ) {

		// (the set's skeleton is a take of its own source, and says nothing of another's)
		const { source, cutoff, uneven, key } = how( stretch ), { on } = stretch, lent = stretch.skeleton ?? ( source === set.source ? set.skeleton : undefined );
		if ( ! cache.has( key ) ) cache.set( key, readTake( await fetched( source, stretch.take ), { source, cutoff, uneven, skeleton: lent && await fetched( source, lent ), cuts: wanted.get( key ).map( ( { cut } ) => cut ) } ) );
		const read = cache.get( key ), from = Math.round( stretch.cut[ 0 ] * FPS ), end = Math.min( Math.round( stretch.cut[ 1 ] * FPS ), read.count ), carried = on && carriedOn( read, from, end, on, `${ name } ${ stretch.take }` ), whole = carried ? carried.take : read, touch = stretch.touch && touched( whole, stretch.touch );
		if ( carried && args.includes( '--report' ) ) console.log( `  ${ stretch.take } goes on by its last ${ carried.told }` );
		const to = carried ? whole.count : end, things = stretch.things && tracked( readThings( await fetched( source, stretch.take, 'things' ), await fetched( source, stretch.take, 'meta' ) ), whole.count );
		const way = waysOf( stretch, whole, from, to, things ), left = touch ? touch.hand === 0 : leftLed( whole, way, from ), take = left ? mirrored( whole ) : whole;
		if ( left && args.includes( '--report' ) ) console.log( `  ${ stretch.take } ${ stretch.cut }: its left hand leads, so it is mirrored` );
		if ( touch ) way.fill( WAYS.indexOf( stretch.as.touch ), touch.at - from, touch.until - from );
		const grips = things ? things.subarray( from, to ) : gripsOf( take, way, from );
		for ( const w of new Set( [ stretch.as ].flatMap( ( a ) => typeof a === 'string' ? [ a ] : Object.values( a ).flat() ) ) ) if ( w !== null && ! way.includes( WAYS.indexOf( w ) ) ) broken.push( `${ name } ${ stretch.take } ${ stretch.cut }: shows no ${ w }` );
		// (a take of standing alone is kept whole: it is how a body stands)
		const moves = take.root.subarray( from * 3, to * 3 ).some( ( v, i, a ) => i % 3 < 2 && Math.abs( v - a[ i % 3 ] ) > 0.25 );
		for ( const [ f0, f1 ] of parts( take, way, from, to, ! moves, set.acts?.some( ( { takes } ) => takes.includes( stretch.take ) ) ) ) {

			broken.push( ...[ ...unsound( take, f0, f1, FPS, stretch.rough ), ...stretch.rough ? [] : unmarked( take, f0, f1, FPS ) ].map( ( fault ) => `${ name } ${ stretch.take }: ${ fault }` ) );
			if ( ! ( longest.get( stretch.take )?.f1 - longest.get( stretch.take )?.f0 >= f1 - f0 ) ) longest.set( stretch.take, { index: header.stretches.length, take: whole, f0, f1, mirrored: left } );
			header.stretches.push( { start: header.frames, count: f1 - f0, leg: Math.round( take.leg * 1e3 ) / 1e3, take: stretch.take } );
			header.frames += f1 - f0;
			for ( let f = f0; f < f1; f ++ ) {

				const row = new Int32Array( COLUMNS ), r = f * 3;
				for ( let j = 0; j < COUNT; j ++ ) {

					const q = ( f * COUNT + j ) * 4, s = take.local[ q + 3 ] < 0 ? - 1 : 1;
					for ( let k = 0; k < 3; k ++ ) row[ j * 3 + k ] = Math.round( take.local[ q + k ] * s * TURN );

				}
				// the hips and their turn, from the root and the way it faces
				const c = Math.cos( take.root[ r + 2 ] ), s = Math.sin( take.root[ r + 2 ] );
				const x = take.hips[ r ] - take.root[ r ], z = take.hips[ r + 2 ] - take.root[ r + 1 ];
				const h = take.root[ r + 2 ] / 2, q = f * COUNT * 4, [ qx, qy, qz, qw ] = take.local.subarray( q, q + 4 ), cy = Math.cos( h ), sy = - Math.sin( h );
				const turned = [ cy * qx + sy * qz, cy * qy + sy * qw, cy * qz - sy * qx, cy * qw - sy * qy ], sign = turned[ 3 ] < 0 ? - 1 : 1;
				for ( let k = 0; k < 3; k ++ ) row[ k ] = Math.round( turned[ k ] * sign * TURN );
				const at = COUNT * 3;
				row[ at ] = Math.round( ( x * c - z * s ) * PLACE );
				row[ at + 1 ] = Math.round( ( take.hips[ r + 1 ] - take.floor[ r ] ) * PLACE );
				row[ at + 2 ] = Math.round( ( x * s + z * c ) * PLACE );
				// the root's place from where the stretch begins, and the way it faces as the take
				// has it: the two are in the same axes
				row[ at + 3 ] = Math.round( ( take.root[ r ] - take.root[ f0 * 3 ] ) * PLACE );
				row[ at + 4 ] = Math.round( ( take.root[ r + 1 ] - take.root[ f0 * 3 + 1 ] ) * PLACE );
				row[ at + 5 ] = Math.round( ( take.root[ r + 2 ] - Math.round( take.root[ f0 * 3 + 2 ] / Math.PI / 2 ) * Math.PI * 2 ) * PLACE );
				// the ground: under the root from where the stretch begins, and under each foot from there
				row[ at + 6 ] = Math.round( ( take.floor[ r ] - take.floor[ f0 * 3 ] ) * PLACE );
				for ( const k of [ 1, 2 ] ) row[ at + 6 + k ] = Math.round( ( take.floor[ r + k ] - take.floor[ r ] ) * PLACE );
				if ( ! row.every( Number.isFinite ) ) throw new Error( `${ stretch.take }: frame ${ f } is not a pose` );
				columns.push( row );
				ways.push( way[ f - from ] );
				contacts.push( take.contact[ f ] | grips[ f - from ] << 2 );

			}

		}
		for ( const [ w, f, e ] of runs( way ) ) {

			const n = w === BETWEEN ? 'between' : WAYS[ w ], s = shown.get( n ) ?? [ 0, 0 ];
			shown.set( n, [ s[ 0 ] + ( e - f ) / FPS, s[ 1 ] + 1 ] );

		}

	}
	if ( broken.length > 0 ) throw Object.assign( new Error( broken.join( '\n' ) ), { exit: 1 } );
	if ( set.acts ) header.acts = actsOf( set.acts, longest, args.includes( '--report' ) );
	const flat = new Int32Array( header.frames * COLUMNS );
	columns.forEach( ( row, f ) => flat.set( row, f * COLUMNS ) );
	const raw = { header, columns: flat, ways: Uint8Array.from( ways ), contacts: Uint8Array.from( contacts ), leaving: new Uint8Array( header.frames ) };
	raw.leaving = leavings( await Library.of( [ raw ] ) );
	const file = deflateRawSync( encode( raw ), { level: 9 } );
	mkdirSync( out, { recursive: true } );
	writeFileSync( join( out, `${ name }.motion` ), file );
	console.log( `${ name }: ${ ( header.frames / FPS ).toFixed( 0 ) } s in ${ header.stretches.length } stretches, ${ ( file.length / 1e6 ).toFixed( 2 ) } MB (${ ( file.length / header.frames ).toFixed( 0 ) } bytes a frame)` );
	if ( args.includes( '--report' ) ) for ( const [ w, [ seconds, count ] ] of shown ) console.log( `  ${ w.padEnd( 9 ) } ${ seconds.toFixed( 1 ).padStart( 6 ) } s, ${ count }` );

}

try {

	for ( const name of option( 'set' ) ? [ option( 'set' ) ] : Object.keys( manifest.sets ) ) await build( name );

} catch ( e ) {

	console.error( e.exit ? e.message : e );
	process.exit( e.exit ?? 2 );

}
