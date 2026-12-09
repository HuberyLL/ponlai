// Checks that no code file under packages/, app/ or tools/ grows past LIMIT lines (1500).
//
// A file past the limit holds several things that change for different reasons, and no reader,
// human or model, can hold one whole. A file that passes it is split by what its parts are (a
// table of the look, the kernels of one effect, the passes of one stage), never by halving. Lines
// are counted over the whole file, its header comment included. It is part of `npm run check`.
// A file at its limit that needs a lint exception writes it at the end of a line
// (tools/repo/lint/plugin.mjs).
//
// Usage:
//   node tools/repo/verify-file-size.mjs
//
// Options: none.
//
// It counts the code files git tracks or would track (.ts, .mts, .js, .mjs; not the Python tools)
// under packages/, app/ and tools/. What it checks, each a failure when broken:
// - No such file has more than LIMIT lines, except those in KNOWN, the files over it when the
//   check was written.
// - KNOWN only shrinks: a listed file may not grow past the count recorded for it (a change that
//   shortens one lowers its count with it), and one that is back within the limit, or gone, fails
//   until its entry is removed.
// A file over WARN lines and within the limit is printed as a warning, so it is split while the
// split is still a choice; a warning never fails the check.
//
// Output: a summary on stdout, the warnings, the listed files with their counts, then PASS or FAIL
// with the failures.
//
// GPU lock and browser: neither. Cost: well under a second, CPU only.
//
// Exit codes: 0 everything passes (warnings included); 1 a failure (listed) or an unknown option.
import '../kit/help.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from '../kit/root.mjs';

const SRC = ROOT;
const LIMIT = 1500;
const WARN = 1400;
const ROOTS = [ 'packages', 'app', 'tools' ];
const CODE = /\.(ts|mts|js|mjs)$/;

// The files over LIMIT (paths from the repository's root) and the most lines each may have. Lower a count, or
// remove the entry, with the change that shortens the file; never raise one or add an entry.
const KNOWN = {
	'packages/render/weather/VolumetricHaze.ts': 1808,
	'tools/game/verify-game.mjs': 1639,
	'tools/island/verify-sea-life.mjs': 1805,
	'tools/kit/gpu-lock-impl.mjs': 2000,
	'tools/render/profile-frame.mjs': 3469,
};

for ( const a of process.argv.slice( 2 ) ) {

	console.error( `verify-file-size: unknown option '${ a }'` );
	process.exit( 1 );

}

// the files git tracks or would track (untracked but not ignored), so nothing ignored is counted
function codeFiles() {

	const out = execFileSync( 'git', [ 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...ROOTS ], { cwd: SRC, encoding: 'utf8', maxBuffer: 1 << 26 } );
	return [ ...new Set( out.split( '\0' ).filter( ( f ) => CODE.test( f ) && existsSync( path.join( SRC, f ) ) ) ) ].sort();

}

// lines as an editor counts them (a final newline ends the last line, it does not start one)
function lines( file ) {

	const text = readFileSync( path.join( SRC, file ), 'utf8' );
	if ( text.length === 0 ) return 0;
	return text.split( '\n' ).length - ( text.endsWith( '\n' ) ? 1 : 0 );

}

const failures = [];
const warnings = [];
const files = codeFiles();
const counts = new Map( files.map( ( f ) => [ f, lines( f ) ] ) );
for ( const [ file, count ] of counts ) {

	if ( count <= WARN ) continue;
	if ( count <= LIMIT ) warnings.push( `${ file }: ${ count } lines, over ${ WARN } and near the limit of ${ LIMIT }: split it by what its parts are before it reaches the limit` );
	else if ( ! ( file in KNOWN ) ) failures.push( `${ file }: ${ count } lines, over the limit of ${ LIMIT }: split it by what its parts are` );
	else if ( count > KNOWN[ file ] ) failures.push( `${ file }: ${ count } lines, grown past its listed ${ KNOWN[ file ] }: a listed file may only shrink` );

}
for ( const [ file, most ] of Object.entries( KNOWN ) ) {

	const count = counts.get( file );
	if ( count === undefined ) failures.push( `KNOWN lists ${ file }, which does not exist: remove the entry` );
	else if ( count <= LIMIT ) failures.push( `KNOWN lists ${ file } (${ most }), now ${ count } lines, within the limit: remove the entry` );

}

console.log( `verify-file-size: ${ files.length } files under ${ ROOTS.join( '/, ' ) }/, limit ${ LIMIT } lines (a warning over ${ WARN }), ${ Object.keys( KNOWN ).length } listed over it` );
for ( const w of warnings ) console.log( `  warning ${ w }` );
for ( const [ file, most ] of Object.entries( KNOWN ) ) {

	const count = counts.get( file );
	const note = count !== undefined && count < most && count > LIMIT ? ` (lower its count to ${ count })` : '';
	console.log( `  listed ${ file }: ${ count ?? 'missing' } of ${ most }${ note }` );

}
if ( failures.length ) {

	console.log( `FAIL (${ failures.length })` );
	for ( const f of failures ) console.log( `  ${ f }` );
	process.exit( 1 );

}
console.log( 'PASS' );
