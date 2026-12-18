// Rebuilds the islanders' clips (public/characters/motions/) from motion-capture takes, as tools/characters/motions.json lists them, and compares each with its take.
//
// The clips are made from people's captured motion (CMU's motion capture database, CREDITS.md):
// each is a stretch of one take, or one stride of a walk, carried over to the islanders' rig and
// then changed by the steps its manifest entry names. This tool is the one way to make them, so
// every change to a clip is a change to the manifest or to a step, and its effect can be measured.
// What the manifest holds, the steps and the comparison: tools/characters/README.md.
//
// Usage:
//   node tools/characters/build-motions.mjs [--clip <Name>] [--out <dir>] [--no-export]
//
// Options:
//   --clip <Name>   rebuilds that clip and every clip joined to it (a start, end or at naming one
//                   or the other) on the last build's file, the others kept as they were built
//   --out <dir>     where Motions.gltf and .bin go (public/characters/motions)
//   --no-export     builds and compares, and writes no clip file
//
// Steps, for the clips to build: download each take the manifest names that the cache lacks
// (artifacts/motions/takes/, from the manifest's mirror, checked against its SHA-256); cut each
// clip's stretch (tools/characters/cut.py; a cycle's search must land on the manifest's `range`);
// cut each take's stretch again without the loop's blend, for the comparison; then one Blender
// run (tools/characters/blender/build.py) loads the rig from the shipped model
// (public/characters/hanming-hips/, pulled by tools/repo/assets.mjs) or opens the last build's
// file, carries the clips over in the manifest's order (their feet and bodies kept out of the
// ground), relaxes the hands, saves the file, compares and exports. Blender is the one in the BLENDER environment variable, else
// `blender` on the PATH (Blender 4.4 or later: the scripts key actions through slots).
//
// After an export into public/characters/motions, the motion check runs on the new clips
// (tools/island/verify-motions.mjs, its report in artifacts/motions/verify.json) and its flags are
// summed up by rule and clip. Its result does not fail the build yet: today's clips still have
// flags (the check's own exit code is printed); a clip written elsewhere (--out) is not checked,
// since the check reads the shipped file.
//
// Output: under artifacts/motions/ (git-ignored): takes/ (the downloads), build/ (the cuts, the
// plan given to Blender, the build's motions.blend and stamp.json, the clips' specs it was built
// from), report.json and report.txt (the comparison: per clip, every stretch where it differs from
// its take, explained by a named step or not), verify.json and verify.txt (the motion check's
// report and its lines). stdout: progress lines, the report's text and the check's summary. With
// --clip, the comparison and the check still cover every clip.
//
// GPU lock and browser: neither. Cost: under half a minute for all ten clips, most of it in
// Blender, and some ten seconds for the check; downloads once.
//
// Exit codes: 0 built (whatever the check found); 1 a step failed (its output says which); 2 could
// not run: bad usage, no Blender, the rig missing, a download that failed or did not match its
// hash, or --clip with other clips' specs changed since the last build (rebuild all).
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { appPolicy } from '../kit/qos.mjs';
import { ROOT, outputDir } from '../kit/root.mjs';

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
let only = null, out = SHIPPED, doExport = true;
const argv = process.argv.slice( 2 );
for ( let i = 0; i < argv.length; i ++ ) {

	if ( argv[ i ] === '--clip' && argv[ i + 1 ] ) only = argv[ ++ i ];
	else if ( argv[ i ] === '--out' && argv[ i + 1 ] ) out = path.resolve( argv[ ++ i ] );
	else if ( argv[ i ] === '--no-export' ) doExport = false;
	else fail( 2, `unknown option '${ argv[ i ] }' (--help)` );

}

const manifest = JSON.parse( readFileSync( path.join( HERE, 'motions.json' ), 'utf8' ) );
const clips = manifest.clips;
const names = Object.keys( clips );
if ( only && ! clips[ only ] ) fail( 2, `no clip '${ only }' in the manifest (${ names.join( ', ' ) })` );

// the clips a clip waits on: a join's other clip and the clip it is placed after
const JOINS = [ 'start', 'end', 'at' ];
const needs = ( name ) => JOINS.map( ( k ) => clips[ name ].retarget[ k ] ).filter( Boolean );
for ( const name of names ) {

	for ( const k of JOINS ) {

		const other = clips[ name ].retarget[ k ];
		if ( other === undefined ) continue;
		if ( ! clips[ other ] ) fail( 2, `${ name }: ${ k } names '${ other }', no clip of the manifest` );
		// a join takes the other clip's frames as made before it in the run; an at only its place
		if ( k !== 'at' && names.indexOf( other ) > names.indexOf( name ) ) fail( 2, `${ name }: ${ k } names '${ other }', listed after it` );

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
			if ( needs( name ).some( ( n ) => set.has( n ) ) || [ ...set ].some( ( n ) => needs( n ).includes( name ) ) ) {

				set.add( name ); grew = true;

			}

		}

	}
	build = names.filter( ( n ) => set.has( n ) );

}

// Blender and the rig
const blender = process.env.BLENDER || 'blender';
if ( spawnSync( blender, [ '--version' ], { stdio: 'ignore' } ).status !== 0 ) fail( 2, `no Blender at '${ blender }': set BLENDER to its executable` );
const rig = path.join( ROOT, manifest.rig );
if ( ! only && ! existsSync( rig ) ) fail( 2, `no ${ manifest.rig }: pull the assets first (node tools/repo/assets.mjs pull)` );
const blend = path.join( BUILD, 'motions.blend' );
const stampFile = path.join( BUILD, 'stamp.json' );
if ( only ) {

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

// a cut of a take, made once per spec; returns its BVH and what cut.py says it cut
function cut( take, args, tag ) {

	const file = path.join( CUTS, `${ take }-${ tag }.bvh` );
	const info = file.replace( /\.bvh$/, '.json' );
	const [ cmd, cargs ] = appPolicy( 'python3', [ '-I', path.join( HERE, 'cut.py' ), takePath( take ), file, ...args, '--tpose', '--info', info ] );
	const r = spawnSync( cmd, cargs, { encoding: 'utf8' } );
	if ( r.status !== 0 ) fail( 1, `cut ${ take } ${ args.join( ' ' ) } failed:\n${ r.stdout }${ r.stderr }` );
	return { file, info: JSON.parse( readFileSync( info, 'utf8' ) ) };

}

const smooth = ( u ) => u * u * ( 3 - 2 * u );
const clamp = ( x ) => Math.min( Math.max( x, 0 ), 1 );

// per clip: its cut, the stretch of its take to compare with, the frames' rows and the steps active
const made = {};
for ( const name of names ) {

	const c = clips[ name ];
	let piece;
	if ( c.cut === 'cycle' ) {

		piece = cut( c.take, [ '--speed', c.speed.join( ',' ), '--pick', String( c.pick ?? 0 ) ], `cycle-${ c.speed.join( '-' ) }-${ c.pick ?? 0 }` );
		if ( piece.info.a !== c.range[ 0 ] || piece.info.b !== c.range[ 1 ] ) fail( 1, `${ name }: the cycle's search found frames ${ piece.info.a }-${ piece.info.b }, the manifest's range is ${ c.range.join( '-' ) }` );

	} else if ( c.cut === 'range' ) {

		piece = cut( c.take, [ '--range', c.range.join( ',' ), ...( c.loop ? [ '--loop' ] : [] ) ], `${ c.range.join( '-' ) }${ c.loop ? '-loop' : '' }` );

	} else fail( 2, `${ name }: cut '${ c.cut }' is neither cycle nor range` );
	const reference = c.cut === 'range' && ! c.loop ? piece : cut( c.take, [ '--range', `${ piece.info.a },${ piece.info.b }` ], `${ piece.info.a }-${ piece.info.b }` );
	if ( reference.info.rows !== piece.info.rows ) fail( 1, `${ name }: the take's stretch has ${ reference.info.rows } rows, the cut ${ piece.info.rows }` );
	const o = c.retarget;
	const from = o.from ?? 0, to = o.to ?? piece.info.rows - 1;
	let rows = [];
	for ( let r = from; r <= to; r ++ ) rows.push( r );
	if ( o.reverse ) rows = rows.reverse();
	const n = rows.length, join = o.join ?? 15;
	const steps = rows.map( ( r, j ) => {

		const s = [];
		const u = j / Math.max( n - 1, 1 );
		if ( piece.info.blended !== null && r >= piece.info.blended ) s.push( 'cut-loop' );
		if ( piece.info.cycle ) s.push( 'cut-cycle' );
		if ( o.start && j < join ) s.push( 'start' );
		if ( o.end && j > n - 1 - join ) s.push( 'end' );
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
	const named = [ ...( piece.info.cycle ? [ 'cut-cycle', 'cut-loop' ] : c.loop ? [ 'cut-loop' ] : [] ),
		...Object.entries( o ).map( ( [ k, v ] ) => v === true ? k : `${ k }=${ v }` ),
		...( c.floor ? [ 'floor' ] : [] ) ];
	const first = piece.info.a + ( piece.info.b - piece.info.a ) * rows[ 0 ] / ( piece.info.rows - 1 );
	const last = piece.info.a + ( piece.info.b - piece.info.a ) * rows[ n - 1 ] / ( piece.info.rows - 1 );
	made[ name ] = { piece, reference, rows, steps, named, takeFrames: [ Math.round( first ), Math.round( last ) ] };

}

// the retarget's run: each clip in the manifest's order, its options as the retarget reads them;
// a clip placed after one made later (Sit after SitDown, which ends in Sit) gets a copy of that
// clip without its joins first, only to place it (a leading _: not kept)
const sources = [];
const done = new Set();
for ( const name of build ) {

	const o = { ...clips[ name ].retarget };
	if ( o.at && ! done.has( o.at ) ) {

		const helper = Object.fromEntries( Object.entries( clips[ o.at ].retarget ).filter( ( [ k ] ) => ! JOINS.includes( k ) && k !== 'join' ) );
		sources.push( [ made[ o.at ].piece.file, [ [ `_${ o.at }`, { tpose: 1, ...helper } ] ] ] );
		o.at = `_${ o.at }`;

	}
	// (the build's own options: floor and fingers, from the manifest; cycle, a clip whose last frame
	// is its first)
	const own = { ...( clips[ name ].floor ? { floor: 1 } : {} ), ...( clips[ name ].loop || clips[ name ].cut === 'cycle' ? { cycle: 1 } : {} ),
		fingers: clips[ name ].fingers ?? 0 };
	sources.push( [ made[ name ].piece.file, [ [ name, { tpose: 1, ...o, ...own } ] ] ] );
	done.add( name );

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

// the motion check on the shipped clips, summed up by rule and clip (it fails no build yet)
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
		console.log( `motion check: ${ flags.length } flags (exit ${ v.status }; it does not fail the build); ${ path.relative( ROOT, json ) }, lines in verify.txt` );
		for ( const [ rule, clipsOf ] of [ ...byRule ].sort( ( a, b ) => a[ 0 ].localeCompare( b[ 0 ] ) ) ) {

			const total = [ ...clipsOf.values() ].reduce( ( a, b ) => a + b, 0 );
			console.log( `  ${ rule.padEnd( 12 ) } ${ String( total ).padStart( 4 ) }  ${ [ ...clipsOf ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ c, k ] ) => `${ c } ${ k }` ).join( ', ' ) }` );

		}

	} else console.log( `motion check: could not run (exit ${ v.status }); see ${ path.relative( ROOT, path.join( OUT, 'verify.txt' ) ) }` );

}
