// Rebuilds the islanders' clips (public/characters/motions/) from motion-capture takes, as tools/characters/motions.json lists them, and compares each with its take.
//
// The clips are made from people's captured motion (CMU's motion capture database, CREDITS.md):
// each is a stretch of one take, or one stride of a walk, carried over to the islanders' rig and
// then changed by the steps its manifest entry names. This tool is the one way to make them, so
// every change to a clip is a change to the manifest or to a step, and its effect can be measured.
// What the manifest holds, the cuts' search, the steps and the comparison: tools/characters/README.md.
//
// Usage:
//   node tools/characters/build-motions.mjs [--clip <Name>] [--out <dir>] [--no-export]
//   node tools/characters/build-motions.mjs --search
//
// Options:
//   --clip <Name>   rebuilds that clip and every clip joined to it (an `at` or `origin` naming one
//                   or the other) on the last build's file, the others kept as they were built
//   --out <dir>     where Motions.gltf and .bin go (public/characters/motions)
//   --no-export     builds and compares, and writes no clip file
//   --search        runs the cuts' searches, writes the frames they find into the manifest's
//                   `range`s, prints them, and builds nothing
//
// Steps, for the clips to build: download each take the manifest names that the cache lacks
// (artifacts/motions/takes/, from the manifest's mirror, checked against its SHA-256); level each
// take's neck and head (cut.py --level), which the searches and the cuts then read; search each
// clip's `search` (tools/characters/poses.mjs: a loop's two ends, a first frame near the stand, the
// frames where one clip hands over to the next, where the poses are nearest) and stop unless it
// lands on the manifest's `range`; cut each clip's stretch (tools/characters/cut.py; a cycle's
// search must land on the manifest's `range` too); cut each take's stretch again without the
// loop's blend, for the comparison; then one Blender run (tools/characters/blender/build.py) loads
// the rig from the shipped model (public/characters/hanming-hips/, pulled by tools/repo/assets.mjs)
// or opens the last build's file, carries the clips over in the manifest's order (their feet and
// bodies kept out of the ground), relaxes the hands, saves the file, compares and exports. Blender
// is the one in the BLENDER environment variable, else `blender` on the PATH (Blender 4.4 or later:
// the scripts key actions through slots).
//
// After an export into public/characters/motions, the motion check runs on the new clips
// (tools/island/verify-motions.mjs, its report in artifacts/motions/verify.json), its flags are
// summed up by rule and clip, and any flag fails the build (exit 3); a clip written elsewhere
// (--out) is not checked, since the check reads the shipped file.
//
// Output: under artifacts/motions/ (git-ignored): takes/ (the downloads), build/ (the cuts, the
// plan given to Blender, the build's motions.blend and stamp.json, the clips' specs it was built
// from), report.json and report.txt (the comparison: per clip, its frames and how its search chose
// them, every stretch where it differs from its take, explained by a named step or not), verify.json
// and verify.txt (the motion check's report and its lines). stdout: each search's frames and
// distance, progress lines, the report's text and the check's summary. With --clip, the comparison
// and the check still cover every clip.
//
// GPU lock and browser: neither. Cost: under a minute for all the clips: the searches a few
// seconds, most of it in Blender, and some ten seconds for the check; downloads once.
//
// Exit codes: 0 built and nothing flagged (--search: the frames written); 1 a step failed (its
// output says which), or a search found frames other than the manifest's (--search writes them);
// 2 could not run: bad usage, no Blender, the rig missing, a download that failed or did not match
// its hash, or --clip with other clips' specs changed since the last build (rebuild all); 3 built,
// and the motion check flagged the new clips (or could not run).
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { appPolicy } from '../kit/qos.mjs';
import { ROOT, outputDir } from '../kit/root.mjs';
import { handover, loop, nearest, originAt, placeOf, readTake, seams, speedAt, standout } from './poses.mjs';

const HERE = path.join( ROOT, 'tools', 'characters' );
const SHIPPED = path.join( ROOT, 'public', 'characters', 'motions' );
const OUT = path.join( outputDir( ROOT ), 'motions' );
const TAKES = path.join( OUT, 'takes' );
const BUILD = path.join( OUT, 'build' );
const CUTS = path.join( BUILD, 'cuts' );

function fail( code, message ) {

	console.error( `build-motions: ${ message }` );
	process.exit( code );

}

// options
let only = null, out = SHIPPED, doExport = true, searchOnly = false;
const argv = process.argv.slice( 2 );
for ( let i = 0; i < argv.length; i ++ ) {

	if ( argv[ i ] === '--clip' && argv[ i + 1 ] ) only = argv[ ++ i ];
	else if ( argv[ i ] === '--out' && argv[ i + 1 ] ) out = path.resolve( argv[ ++ i ] );
	else if ( argv[ i ] === '--no-export' ) doExport = false;
	else if ( argv[ i ] === '--search' ) searchOnly = true;
	else fail( 2, `unknown option '${ argv[ i ] }' (--help)` );

}

const manifest = JSON.parse( readFileSync( path.join( HERE, 'motions.json' ), 'utf8' ) );
const clips = manifest.clips;
const names = Object.keys( clips );
if ( only && ! clips[ only ] ) fail( 2, `no clip '${ only }' in the manifest (${ names.join( ', ' ) })` );

// the clips a clip is joined to: the one it is placed after (`at`) and the one whose ground it shares
// (`origin`), each listed before it
const joinedTo = ( name ) => [ clips[ name ].retarget.at, clips[ name ].origin ].filter( Boolean );
for ( const name of names ) {

	for ( const other of joinedTo( name ) ) {

		if ( ! clips[ other ] ) fail( 2, `${ name }: '${ other }' is no clip of the manifest` );
		if ( names.indexOf( other ) > names.indexOf( name ) ) fail( 2, `${ name }: '${ other }' is listed after it` );

	}

}

// the clips to build: all, or the one asked for and every clip joined to it either way
let build = names;
if ( only ) {

	const set = new Set( [ only ] );
	for ( let grew = true; grew; ) {

		grew = false;
		for ( const name of names ) {

			if ( set.has( name ) ) continue;
			if ( joinedTo( name ).some( ( n ) => set.has( n ) ) || [ ...set ].some( ( n ) => joinedTo( n ).includes( name ) ) ) {

				set.add( name ); grew = true;

			}

		}

	}
	build = names.filter( ( n ) => set.has( n ) );

}

// Blender and the rig
const blender = process.env.BLENDER || 'blender';
if ( ! searchOnly && spawnSync( blender, [ '--version' ], { stdio: 'ignore' } ).status !== 0 ) fail( 2, `no Blender at '${ blender }': set BLENDER to its executable` );
const rig = path.join( ROOT, manifest.rig );
if ( ! only && ! searchOnly && ! existsSync( rig ) ) fail( 2, `no ${ manifest.rig }: pull the assets first (node tools/repo/assets.mjs pull)` );
const blend = path.join( BUILD, 'motions.blend' );
const stampFile = path.join( BUILD, 'stamp.json' );
if ( only && ! searchOnly ) {

	if ( ! existsSync( blend ) || ! existsSync( stampFile ) ) fail( 2, 'no last build to rebuild a clip on: rebuild all first' );
	const stamp = JSON.parse( readFileSync( stampFile, 'utf8' ) );
	const stale = names.filter( ( n ) => ! build.includes( n ) && JSON.stringify( stamp.clips[ n ] ) !== JSON.stringify( clips[ n ] ) );
	if ( stale.length || stamp.rig !== manifest.rig ) fail( 2, `the last build made ${ stale.join( ', ' ) || 'the rig' } from other specs: rebuild all` );

}

// the takes, downloaded once and checked
mkdirSync( TAKES, { recursive: true } );
mkdirSync( CUTS, { recursive: true } );
const takePath = ( take ) => path.join( TAKES, `${ take }.bvh` );
const sha256 = ( buf ) => createHash( 'sha256' ).update( buf ).digest( 'hex' );
for ( const take of new Set( names.map( ( n ) => clips[ n ].take ) ) ) {

	const want = manifest.source.sha256[ take ];
	if ( ! want ) fail( 2, `take ${ take } has no SHA-256 in the manifest's source` );
	const file = takePath( take );
	if ( existsSync( file ) && sha256( readFileSync( file ) ) === want ) continue;
	const url = manifest.source.url.replace( '{subject}', take.split( '_' )[ 0 ].padStart( 3, '0' ) ).replace( '{take}', take );
	console.log( `take ${ take }: downloading ${ url }` );
	let buf;
	try {

		const res = await fetch( url );
		if ( ! res.ok ) throw new Error( `HTTP ${ res.status }` );
		buf = Buffer.from( await res.arrayBuffer() );

	} catch ( e ) {

		fail( 2, `take ${ take }: download failed (${ e.message })` );

	}
	if ( sha256( buf ) !== want ) fail( 2, `take ${ take }: the download's SHA-256 is not the manifest's (the mirror changed?)` );
	writeFileSync( file, buf );

}

// The cuts' search (README, The cuts): each clip's frames a and b, found where its `search` asks
// (poses.mjs) and given as they are by its `range` where it has none. A clip stands where its
// `origin` clip's first frame does (clips of one take sharing their ground), or where its `at` clip's
// body ends, turned to face as it does, or else where its own first frame does.
// A take with its neck and head levelled (cut.py --level; README, The steps): over the whole take,
// or over its frames a to b. The searches and the cuts read these, never the take as downloaded, so
// a search compares the poses the clips will have.
const levelledFiles = new Set();
function levelled( take, a, b ) {

	const file = path.join( CUTS, `${ take }-level${ a === undefined ? '' : `-${ a }-${ b }` }.bvh` );
	if ( ! levelledFiles.has( file ) ) {

		const [ cmd, cargs ] = appPolicy( 'python3', [ '-I', path.join( HERE, 'cut.py' ), takePath( take ), file, '--level', ...( a === undefined ? [] : [ '--neutral', `${ a },${ b }` ] ) ] );
		const r = spawnSync( cmd, cargs, { encoding: 'utf8' } );
		if ( r.status !== 0 ) fail( 1, `levelling ${ take } failed:\n${ r.stdout }${ r.stderr }` );
		levelledFiles.add( file );
		console.log( `level ${ take }${ a === undefined ? '' : ` over ${ a }-${ b }` }: ${ r.stdout.split( '\n' ).filter( ( l ) => l.startsWith( 'levelled' ) ).join( '; ' ) }` );

	}
	return file;

}
// a clip's take as its cut reads it: levelled over the whole take, or with `neutral: "stretch"`
// over the clip's own frames, given by `ends` (a posture whose actor looks to one side throughout)
const sourceOf = ( name, ends ) => clips[ name ].neutral === 'stretch' ? levelled( clips[ name ].take, ...ends() ) : levelled( clips[ name ].take );
const takes = new Map();
const read = ( file ) => {

	if ( ! takes.has( file ) ) takes.set( file, readTake( file ) );
	return takes.get( file );

};
// a clip's take for another clip's search to compare with (it waits for a stretch's frames), and
// for the clip's own search and its place, which come before those frames: the whole take's
// levelling, under which a loop's two ends compare as they do under the stretch's, and the body
// is the same
const takeOf = ( name ) => read( sourceOf( name, () => [ frameOf( name, 'first' ), frameOf( name, 'last' ) ] ) );
const searchedTake = ( name ) => read( levelled( clips[ name ].take ) );
const frames = Object.fromEntries( names.map( ( n ) => [ n, {} ] ) );
const searched = Object.fromEntries( names.map( ( n ) => [ n, [] ] ) );
class Waiting extends Error {}
const frameOf = ( name, end ) => {

	const f = frames[ name ][ end ];
	if ( f === undefined ) throw new Waiting( `${ name } ${ end }` );
	return f;

};
// where a clip stands if its first frame is f
function originOf( name, f ) {

	const c = clips[ name ];
	if ( c.origin ) return originOf( c.origin, frameOf( c.origin, 'first' ) );
	if ( c.retarget.at ) {

		const at = c.retarget.at;
		const end = placeOf( searchedTake( at ), frameOf( at, 'last' ), originOf( at, frameOf( at, 'first' ) ) );
		return originAt( f, - end.facing, end.place );

	}
	return originAt( f );

}
// the moment a search compares with: `<Clip> first` or `<Clip> last`
function momentOf( spec ) {

	const [ name, end ] = spec.split( ' ' );
	if ( ! clips[ name ] || ! [ 'first', 'last' ].includes( end ) ) fail( 2, `a search names '${ spec }': not '<Clip> first' or '<Clip> last'` );
	return { take: takeOf( name ), frame: frameOf( name, end ), origin: originOf( name, frameOf( name, 'first' ) ) };

}
// with a clip's frame set for a moment (a clip placed after this one depends on where it ends)
function trying( name, end, f, fn ) {

	const was = frames[ name ][ end ];
	frames[ name ][ end ] = f;
	try {

		return fn();

	} finally {

		frames[ name ][ end ] = was;

	}

}
const at2 = ( x ) => x.toFixed( 2 );
// one search step of a clip; throws Waiting while a frame it needs is not found yet
function step( name, what ) {

	const c = clips[ name ], s = c.search, take = searchedTake( name );
	if ( what === 'loop' ) {

		const l = loop( take, s.loop.first, s.loop.last, s.loop, ( f ) => originAt( f ) );
		if ( ! l ) fail( 1, `${ name }: no loop of ${ s.loop.shortest ?? 0 } s or more in the windows without a gesture reaching ${ s.loop.calm ?? 1 } of what stands out` );
		Object.assign( frames[ name ], { first: l.first, last: l.last } );
		const g = standout( take, l.first, l.last, s.loop.work );
		searched[ name ].push( `loop ${ l.first }-${ l.last }: its end runs into its start in a blend of ${ at2( l.seconds ) } s (${ l.by }); its most standing-out gesture ${ at2( g.share ) } (${ g.bone } at ${ at2( g.time ) } s, ${ g.rate.toFixed( 0 ) } deg/s, the rest at most ${ g.rest.toFixed( 0 ) }); ${ l.calm } of ${ l.all } candidates calm` );

	} else if ( what === 'first' ) {

		if ( s.first.near ) {

			const n = nearest( take, s.first.in, () => momentOf( s.first.near ), ( f ) => trying( name, 'first', f, () => originOf( name, f ) ), ( f ) => misses( [ still( name, f, 1 ) ] ) );
			frames[ name ].first = n.frame;
			searched[ name ].push( `first ${ n.frame }: nearest ${ s.first.near }, a blend of ${ at2( n.seconds ) } s (${ n.by })${ unmet( n ) }` );

		}

	} else if ( what === 'last' ) {

		const first = frameOf( name, 'first' );
		const fits = ( f ) => [ still( name, f, - 1 ), calmEnds( name, first, f ) ];
		if ( s.last.into ) {

			const next = s.last.into;
			const h = handover( { take, window: s.last.in, originOf: () => originOf( name, first ) },
				{ take: searchedTake( next ), window: clips[ next ].search.first.in, originOf: ( f, last ) => trying( name, 'last', last, () => trying( next, 'first', f, () => originOf( next, f ) ) ) },
				( last, f ) => misses( [ ...fits( last ), still( next, f, 1 ) ] ) );
			frames[ name ].last = h.last;
			frames[ next ].first = h.first;
			searched[ name ].push( `last ${ h.last }: runs into ${ next }'s first, ${ h.first }, in a blend of ${ at2( h.seconds ) } s (${ h.by })${ unmet( h ) }` );
			searched[ next ].push( `first ${ h.first }: ${ name }'s last, ${ h.last }, runs into it (above)` );

		} else {

			const n = nearest( take, s.last.in, ( f ) => trying( name, 'last', f, () => momentOf( s.last.near ) ), () => originOf( name, first ), ( f ) => misses( fits( f ) ) );
			frames[ name ].last = n.frame;
			searched[ name ].push( `last ${ n.frame }: nearest ${ s.last.near }, a blend of ${ at2( n.seconds ) } s (${ n.by })${ unmet( n ) }` );

		}

	}

}
// what a clip's end frame must meet, where frames that do exist in its window: its body no faster
// along the ground than its pacing's `ends`, and its first and last 0.5 s turning no bone faster
// than the rest of it by more than the check's seam rule allows (poses.mjs `seams`)
const still = ( name, f, side ) => clips[ name ].pacing?.ends === undefined || speedAt( searchedTake( name ), f, side ) <= clips[ name ].pacing.ends;
const calmEnds = ( name, first, last ) => {

	const { start, end } = seams( searchedTake( name ), first, last );
	return start.share <= 1 && end.share <= 1;

};
const misses = ( met ) => met.filter( ( m ) => ! m ).length;
const unmet = ( n ) => n.miss ? ` (no frame of the window has a still body and calm ends: ${ n.miss } of them missed)` : '';
const pending = [];
for ( const name of names ) {

	const s = clips[ name ].search ?? {};
	if ( s.loop ) pending.push( [ name, 'loop' ] );
	if ( s.first ) pending.push( [ name, 'first' ] );
	else if ( ! s.loop ) frames[ name ].first = clips[ name ].range[ 0 ];
	if ( s.last ) pending.push( [ name, 'last' ] );
	else if ( ! s.loop ) frames[ name ].last = clips[ name ].range[ 1 ];

}
// (a first frame found by the clip before it, `into`, is no step of its own)
for ( const name of names ) {

	const into = clips[ name ].search?.last?.into;
	if ( into ) pending.splice( pending.findIndex( ( [ n, w ] ) => n === into && w === 'first' ), 1 );

}
for ( let progress = true; pending.length && progress; ) {

	progress = false;
	for ( let k = 0; k < pending.length; k ++ ) {

		try {

			step( ...pending[ k ] );

		} catch ( e ) {

			if ( e instanceof Waiting ) continue;
			throw e;

		}
		pending.splice( k --, 1 );
		progress = true;

	}

}
if ( pending.length ) fail( 2, `the searches wait on each other: ${ pending.map( ( p ) => p.join( ' ' ) ).join( ', ' ) }` );
// where each range cut stands: its origin frame, and the turn beyond its facing there (degrees)
const placing = {};
for ( const name of names ) {

	const f = frames[ name ];
	if ( clips[ name ].cut === 'range' ) {

		const o = originOf( name, f.first );
		placing[ name ] = { origin: o.frame, face: + ( o.turn * 180 / Math.PI ).toFixed( 2 ) };

	}
	if ( searched[ name ].length ) console.log( `search ${ name } (${ clips[ name ].take }): frames ${ f.first }-${ f.last }; ${ searched[ name ].join( '; ' ) }` );

}
const moved = names.filter( ( n ) => clips[ n ].search && ( clips[ n ].range[ 0 ] !== frames[ n ].first || clips[ n ].range[ 1 ] !== frames[ n ].last ) );
if ( searchOnly ) {

	const file = path.join( HERE, 'motions.json' );
	let text = readFileSync( file, 'utf8' );
	for ( const n of moved ) text = text.replace( new RegExp( `("${ n }": \\{[^\\n]*?"range": \\[ )\\d+, \\d+( \\])` ), `$1${ frames[ n ].first }, ${ frames[ n ].last }$2` );
	writeFileSync( file, text );
	console.log( moved.length ? `wrote the ranges of ${ moved.join( ', ' ) } into tools/characters/motions.json` : 'every range is the search\'s' );
	process.exit( 0 );

}
if ( moved.length ) fail( 1, `the searches found other frames than the manifest's ranges for ${ moved.map( ( n ) => `${ n } (${ frames[ n ].first }-${ frames[ n ].last })` ).join( ', ' ) }: run --search to write them, then build` );

// the most a range may be sped up (README, Pacing): a clip past its pacing's time is cut from a
// take at an ordinary pace first, its idle stretches trimmed next, and only then played faster
const QUICKEST = 1.1;
const rate = ( c ) => c.rate ? [ '--rate', String( c.rate ) ] : [];
// a cut of a clip's levelled take, made once per spec (its low-pass's cut-off in its name); returns
// its BVH and what cut.py says it cut
function cut( name, args, tag ) {

	const source = sourceOf( name, () => clips[ name ].range );
	const hz = args[ args.indexOf( '--smooth' ) + 1 ];
	const file = path.join( CUTS, `${ path.basename( source, '.bvh' ) }-${ tag }-lp${ hz }.bvh` );
	const info = file.replace( /\.bvh$/, '.json' );
	const [ cmd, cargs ] = appPolicy( 'python3', [ '-I', path.join( HERE, 'cut.py' ), source, file, ...args, '--tpose', '--info', info ] );
	const r = spawnSync( cmd, cargs, { encoding: 'utf8' } );
	if ( r.status !== 0 ) fail( 1, `cut ${ name } ${ args.join( ' ' ) } failed:\n${ r.stdout }${ r.stderr }` );
	return { file, info: JSON.parse( readFileSync( info, 'utf8' ) ) };

}

const smooth = ( u ) => u * u * ( 3 - 2 * u );
const clamp = ( x ) => Math.min( Math.max( x, 0 ), 1 );
// the low-pass's cut-off before a take is resampled (README, The low-pass): the clip's `smooth`, in
// Hz, else SMOOTH; a clip and the stretch it is compared with are cut through the same filter
const SMOOTH = 6;
const smoothing = ( c ) => [ '--smooth', String( c.smooth ?? SMOOTH ) ];

// per clip: its cut, the stretch of its take to compare with, the frames' rows and the steps active
const made = {};
for ( const name of names ) {

	const c = clips[ name ];
	let piece;
	if ( c.cut === 'cycle' ) {

		piece = cut( name, [ '--speed', c.speed.join( ',' ), '--pick', String( c.pick ?? 0 ), ...smoothing( c ) ], `cycle-${ c.speed.join( '-' ) }-${ c.pick ?? 0 }` );
		if ( piece.info.a !== c.range[ 0 ] || piece.info.b !== c.range[ 1 ] ) fail( 1, `${ name }: the cycle's search found frames ${ piece.info.a }-${ piece.info.b }, the manifest's range is ${ c.range.join( '-' ) }` );

	} else if ( c.cut === 'range' ) {

		const { origin, face } = placing[ name ];
		if ( c.rate !== undefined && ! ( c.rate >= 1 && c.rate <= QUICKEST ) ) fail( 2, `${ name }: rate ${ c.rate } is not from 1 to ${ QUICKEST } (README, Pacing)` );
		if ( ! [ undefined, true, false, 'even' ].includes( c.loop ) ) fail( 2, `${ name }: loop '${ c.loop }' is neither true nor 'even' (README, The manifest)` );
		if ( c.neutral !== undefined && c.neutral !== 'stretch' ) fail( 2, `${ name }: neutral '${ c.neutral }' is not 'stretch' (README, The steps)` );
		piece = cut( name, [ '--range', c.range.join( ',' ), '--origin', String( origin ), '--face', String( face ), ...( c.loop ? [ '--loop' ] : [] ), ...( c.loop === 'even' ? [ '--even' ] : [] ), ...rate( c ), ...smoothing( c ) ],
			`${ c.range.join( '-' ) }-at-${ origin }${ face ? `-${ face }` : '' }${ c.loop ? '-loop' : '' }${ c.loop === 'even' ? '-even' : '' }${ c.rate ? `-x${ c.rate }` : '' }` );

	} else fail( 2, `${ name }: cut '${ c.cut }' is neither cycle nor range` );
	const reference = c.cut === 'range' && ! c.loop ? piece : cut( name, [ '--range', `${ piece.info.a },${ piece.info.b }`, ...rate( c ), ...smoothing( c ) ], `${ piece.info.a }-${ piece.info.b }${ c.rate ? `-x${ c.rate }` : '' }` );
	if ( reference.info.rows !== piece.info.rows ) fail( 1, `${ name }: the take's stretch has ${ reference.info.rows } rows, the cut ${ piece.info.rows }` );
	const o = c.retarget;
	const rows = [ ...Array( piece.info.rows ).keys() ];
	const n = rows.length;
	const steps = rows.map( ( r, j ) => {

		const s = [];
		const u = j / Math.max( n - 1, 1 );
		if ( piece.info.blended !== null && r >= piece.info.blended ) s.push( 'cut-loop' );
		if ( piece.info.cycle ) s.push( 'cut-cycle' );
		if ( o.loop && j >= n - 1 - o.loop ) s.push( 'loop' );
		if ( o.home !== undefined && u > o.home ) s.push( 'home' );
		if ( o.alongside !== undefined ) {

			let reach = 1;
			if ( o.armsin !== undefined ) reach = clamp( ( u - o.armsin ) / ( 1 - o.armsin ) );
			if ( o.armsout !== undefined ) reach = 1 - clamp( u / o.armsout );
			if ( smooth( reach ) > 0 ) s.push( 'alongside' );

		}
		if ( o.armsback ) s.push( 'armsback' );
		for ( const k of [ 'gain', 'stance', 'stride', 'lift', 'sink' ] ) if ( o[ k ] !== undefined && o[ k ] !== 1 ) s.push( k );
		return s;

	} );
	const named = [ ...searched[ name ].map( ( t ) => `search: ${ t }` ),
		...( piece.info.cycle ? [ 'cut-cycle', 'cut-loop' ] : c.loop ? [ 'cut-loop' ] : [] ),
		...( c.origin ? [ `origin=${ c.origin }` ] : [] ),
		...( c.rate ? [ `rate=${ c.rate }` ] : [] ),
		`smooth=${ c.smooth ?? SMOOTH }`,
		...Object.entries( o ).map( ( [ k, v ] ) => v === true ? k : `${ k }=${ v }` ),
		...( c.floor ? [ 'floor' ] : [] ) ];
	const first = piece.info.a + ( piece.info.b - piece.info.a ) * rows[ 0 ] / ( piece.info.rows - 1 );
	const last = piece.info.a + ( piece.info.b - piece.info.a ) * rows[ n - 1 ] / ( piece.info.rows - 1 );
	made[ name ] = { piece, reference, rows, steps, named, takeFrames: [ Math.round( first ), Math.round( last ) ] };

}

// the retarget's run: each clip in the manifest's order, its options as the retarget reads them
const sources = [];
for ( const name of build ) {

	const o = { ...clips[ name ].retarget };
	// (the build's own options: floor and fingers, from the manifest; cycle, a clip whose last frame
	// is its first)
	const own = { ...( clips[ name ].floor ? { floor: 1 } : {} ), ...( clips[ name ].loop || clips[ name ].cut === 'cycle' ? { cycle: 1 } : {} ),
		fingers: clips[ name ].fingers ?? 0 };
	sources.push( [ made[ name ].piece.file, [ [ name, { tpose: 1, ...o, ...own } ] ] ] );

}

const plan = {
	rig: only ? null : rig,
	sources,
	acted: path.join( BUILD, 'acted.json' ),
	save: blend,
	export: doExport ? out : null,
	compare: names.map( ( name ) => ( { name, take: clips[ name ].take, take_frames: made[ name ].takeFrames, reference: made[ name ].reference.file,
		rows: made[ name ].rows, steps: made[ name ].steps, named_steps: made[ name ].named } ) ),
	report: { json: path.join( OUT, 'report.json' ), text: path.join( OUT, 'report.txt' ) },
};
const planFile = path.join( BUILD, 'plan.json' );
writeFileSync( planFile, JSON.stringify( plan, null, '\t' ) );

console.log( `building ${ build.join( ', ' ) }${ only ? ' on the last build' : '' } in Blender` );
const bargs = [ '-b', ...( only ? [ blend ] : [ '--factory-startup' ] ), '--python-exit-code', '1', '--python', path.join( HERE, 'blender', 'build.py' ), '--', planFile ];
const [ bcmd, bargv ] = appPolicy( blender, bargs );
const r = spawnSync( bcmd, bargv, { stdio: [ 'ignore', 'pipe', 'inherit' ], encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } } );
// Blender's own lines (its version, file reads and writes, the importers' notes) left out
const shown = ( r.stdout ?? '' ).split( '\n' ).filter( ( l ) => ! /^(Blender \d|Read |Info:|Warning:|\d\d:\d\d\.\d+ |Saved |INFO |WARNING |Writing:|Finished|Blender quit|$)/.test( l ) );
console.log( shown.join( '\n' ) );
if ( r.status !== 0 ) fail( 1, `Blender's build failed (exit ${ r.status })` );
writeFileSync( stampFile, JSON.stringify( { rig: manifest.rig, clips: only ? { ...JSON.parse( readFileSync( stampFile, 'utf8' ) ).clips, ...Object.fromEntries( build.map( ( n ) => [ n, clips[ n ] ] ) ) } : clips }, null, '\t' ) );
console.log( `built ${ build.join( ', ' ) }${ doExport ? ` into ${ path.relative( ROOT, out ) }` : '' }; report: ${ path.relative( ROOT, plan.report.text ) }` );

// the motion check on the shipped clips, summed up by rule and clip: a flag fails the build
if ( doExport && out === SHIPPED ) {

	const json = path.join( OUT, 'verify.json' );
	const v = spawnSync( process.execPath, [ path.join( ROOT, 'tools', 'island', 'verify-motions.mjs' ), '--report', json ], { encoding: 'utf8', maxBuffer: 1 << 26 } );
	writeFileSync( path.join( OUT, 'verify.txt' ), `${ v.stdout ?? '' }${ v.stderr ?? '' }` );
	if ( v.status === 0 || v.status === 1 ) {

		const { flags } = JSON.parse( readFileSync( json, 'utf8' ) );
		const byRule = new Map();
		for ( const f of flags ) {

			const clipsOf = byRule.get( f.rule ) ?? new Map();
			clipsOf.set( f.clip, ( clipsOf.get( f.clip ) ?? 0 ) + 1 );
			byRule.set( f.rule, clipsOf );

		}
		console.log( `motion check: ${ flags.length } flags; ${ path.relative( ROOT, json ) }, lines in verify.txt` );
		for ( const [ rule, clipsOf ] of [ ...byRule ].sort( ( a, b ) => a[ 0 ].localeCompare( b[ 0 ] ) ) ) {

			const total = [ ...clipsOf.values() ].reduce( ( a, b ) => a + b, 0 );
			console.log( `  ${ rule.padEnd( 12 ) } ${ String( total ).padStart( 4 ) }  ${ [ ...clipsOf ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ c, k ] ) => `${ c } ${ k }` ).join( ', ' ) }` );

		}
		if ( flags.length ) fail( 3, 'the motion check flagged the new clips (above)' );

	} else fail( 3, `the motion check could not run (exit ${ v.status }); see ${ path.relative( ROOT, path.join( OUT, 'verify.txt' ) ) }` );

}
