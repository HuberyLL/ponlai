// Checks that every file a code comment names exists, and that a name the comment places in that file occurs there.
//
// A comment that points at a module ("the tiers are in Quality.ts `qualityProfile`") is how a
// reader finds the code a rule or a number lives in. When the module is deleted, renamed or loses
// the name, the comment points nowhere and nothing else fails: the type check and the lint read
// code, and tools/repo/verify-doc-paths.mjs reads only full paths to docs, skills and tools. This
// check reads the comments (never the code, strings included) of every code file under packages/,
// app/ and tools/ (.ts, .mts, .mjs, .js; the Python tools are not read). It is part of
// `npm run check`.
//
// Usage:
//   node tools/repo/verify-comment-refs.mjs
//
// Options: none.
//
// What it checks, each a failure when broken:
// - Rule A, the file exists. A file name with a code extension of ours (.ts, .mts, .mjs, .py),
//   bare or with folders in front, names a file git tracks or would track (untracked but not
//   ignored): a bare name passes when some such file has that name, a name with folders when some
//   such file's path ends with it (a leading `./`, `../` or `/` is dropped first: Vite writes a path
//   from the root as `/packages/...`). So `Quality.ts`, `render/Quality.ts` and `../kit/root.mjs`
//   all pass while the file is there. A .md or .json name is as often a file a tool writes or reads
//   at run time (a report, a record, a capture's index) as one of ours, so it is checked only when
//   written with folders in front that name a folder of the repository
//   (`docs/reference/tools.md`); a bare one (`summary.md`, `owner.json`) is not.
// - Rule B, the name is in the file. A file name that resolves, followed directly (spaces and at
//   most one line break of the same comment between them; a parenthesis, a comma or a colon ends
//   the reference) by an identifier in backticks (`RenderStages.ts \`applySkyQuality\``, `()` after
//   it allowed) or by an ALL_CAPS constant of three or more characters (`Quality.ts
//   RUNTIME_SETTINGS`), claims that the name is in that file: it must occur as a whole word in the
//   text of a file the name resolves to (any one of them, for a bare name several files share).
//   Backticks around anything else (a dotted tunable's key, an option, a value, code) are not
//   checked, nor is a constant written with a glob (`FFX_*`).
//
// What it does not check, by design:
// - Other projects' files: names ending in .js, .h, .c, .cpp, .glsl, .wgsl or .hlsl are never read
//   (three.js, tidewater's sources, FSR's headers). A name with one of our extensions that is
//   another project's file goes in EXTERNAL, with whose file it is.
// - Generated, ignored and example names: a name with a placeholder or a glob in it (`<`, `>`,
//   `*`, `$`, `{`), a name inside a URL (`://` or `www.` in the same word), a name under a home
//   folder (`~/`), and a name with folders that git ignores (`public/` assets, `artifacts/`,
//   `dist/`; asked of `git check-ignore`) pass.
// - That the name means the same thing as when the comment was written; a name placed in a file any
//   other way ("in Quality.ts, `x`", "Quality.ts's `x`"); the comments of Markdown, JSON or Python
//   files. Imports and full paths to docs, skills and tools are checked elsewhere (the type check;
//   tools/repo/verify-doc-paths.mjs).
//
// Output: on success one line with the counts of files, references and names checked; on failure
// the count, then a line per stale reference (`file:line: what is wrong: what to write instead`).
// Both on stdout.
//
// GPU lock and browser: neither; it runs git, reads files and parses them with the TypeScript
// scanner. Cost: about a second, CPU only.
//
// Exit codes: 0 every reference resolves; 1 a stale reference (listed) or an unknown option.
import '../kit/help.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { ROOT } from '../kit/root.mjs';

const ROOTS = [ 'packages', 'app', 'tools' ];
const CODE = /\.(ts|mts|mjs|js)$/;

// Names with one of our extensions that are not files of this repository, each with whose file it
// is. Keep it short: a rule (an extension not read, an ignored folder) beats an entry.
const EXTERNAL = {};

for ( const a of process.argv.slice( 2 ) ) {

	console.error( `verify-comment-refs: unknown option '${ a }'` );
	process.exit( 1 );

}

const git = ( ...args ) => execFileSync( 'git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 } );
const known = new Set( git( 'ls-files', '-z', '--cached', '--others', '--exclude-standard' ).split( '\0' ).filter( Boolean ) );
const byName = new Map();
for ( const f of known ) {

	const base = path.posix.basename( f );
	if ( ! byName.has( base ) ) byName.set( base, [] );
	byName.get( base ).push( f );

}

// every folder that holds a known file, as a path from the root
const folders = new Set();
for ( const f of known ) for ( let d = path.posix.dirname( f ); d !== '.'; d = path.posix.dirname( d ) ) folders.add( d );

// A .json or .md name is as often a file a tool writes or reads at run time (a report, a record, a
// capture's index) as a file of ours, so it is checked only when written with folders in front that
// name a folder of the repository.
const DATA = /\.(json|md)$/;
function inFolderOfOurs( name ) {

	const dir = path.posix.dirname( name.replace( /^(\.\.?\/)+|^\//, '' ) );
	if ( dir === '.' ) return false;
	if ( folders.has( dir ) ) return true;
	for ( const d of folders ) if ( d.endsWith( '/' + dir ) ) return true;
	return false;

}

// the files a written name resolves to: by basename, then by the end of the path
function resolve( name ) {

	const clean = name.replace( /^(\.\.?\/)+|^\//, '' );
	const candidates = byName.get( path.posix.basename( clean ) ) ?? [];
	if ( ! clean.includes( '/' ) ) return candidates;
	return candidates.filter( ( f ) => f === clean || f.endsWith( '/' + clean ) );

}

// The comments of a file as a string of the file's length: comment text kept, comment markers and
// a block comment's leading `*` turned to spaces, code turned to \x01 (so no pattern runs across
// it), line breaks kept, so an offset is the file's offset.
function commentsOf( text ) {

	const out = new Array( text.length ).fill( '\x01' );
	for ( let i = 0; i < text.length; i ++ ) if ( text[ i ] === '\n' ) out[ i ] = '\n';
	const source = ts.createSourceFile( 'x.ts', text, ts.ScriptTarget.Latest, false );
	const seen = new Set();
	const keep = ( ranges ) => {

		for ( const r of ranges ?? [] ) {

			if ( seen.has( r.pos ) ) continue;
			seen.add( r.pos );
			const body = text.slice( r.pos, r.end );
			let start = r.pos + 2, end = r.kind === ts.SyntaxKind.MultiLineCommentTrivia ? r.end - 2 : r.end;
			if ( body.startsWith( '/**' ) ) start ++;
			for ( let i = r.pos; i < r.end; i ++ ) out[ i ] = text[ i ] === '\n' ? '\n' : ' ';
			for ( let i = start; i < end; i ++ ) if ( text[ i ] !== '\n' ) out[ i ] = text[ i ];
			// a block comment's line opens with spaces and a `*`, which are not its text
			for ( const m of body.matchAll( /\n[ \t]*\*(?!\/)/g ) ) for ( let i = 0; i < m[ 0 ].length; i ++ ) if ( m[ 0 ][ i ] !== '\n' ) out[ r.pos + m.index + i ] = ' ';

		}

	};
	const visit = ( node ) => {

		keep( ts.getLeadingCommentRanges( text, node.pos ) );
		keep( ts.getTrailingCommentRanges( text, node.end ) );
		keep( ts.getLeadingCommentRanges( text, node.end ) );
		ts.forEachChild( node, visit );

	};
	visit( source );
	keep( ts.getLeadingCommentRanges( text, 0 ) );
	return out.join( '' );

}

// a file name with one of our extensions, written as a word of its own; the characters of a
// placeholder or a glob are taken in so such a name can be recognised and passed
const NAME = /(?<![\w.@/~:-])((?:\.\.?\/)*\/?[\w.<>*${}-]+(?:\/[\w.<>*${}-]+)*\.(?:ts|mts|mjs|py|md|json))(?![\w])/g;
// what directly follows a file name: a name in backticks, or an ALL_CAPS constant
const AFTER = /^[ \t]*\n?[ \t]*(?:`([A-Za-z_$][\w$]*)(?:\(\))?`|([A-Z][A-Z0-9_]{2,})(?![\w*]))/;

const texts = new Map();
const textOf = ( f ) => {

	if ( ! texts.has( f ) ) texts.set( f, readFileSync( path.join( ROOT, f ), 'utf8' ) );
	return texts.get( f );

};
const hasWord = ( text, word ) => new RegExp( `(?<![\\w$])${ word.replace( /\$/g, '\\$' ) }(?![\\w$])` ).test( text );

const files = git( 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...ROOTS ).split( '\0' ).filter( ( f ) => CODE.test( f ) && known.has( f ) );
const missing = [];
const failures = [];
const problems = ( file, line, message ) => failures.push( `${ file }:${ line }: ${ message }` );
let refs = 0, names = 0;
for ( const file of files ) {

	let text;
	try {

		text = textOf( file );

	} catch {

		continue; // deleted in the working tree but still in the index

	}
	const comments = commentsOf( text );
	const lineAt = ( offset ) => text.slice( 0, offset ).split( '\n' ).length;
	for ( const m of comments.matchAll( NAME ) ) {

		const name = m[ 1 ];
		const word = comments.slice( comments.lastIndexOf( ' ', m.index ) + 1, m.index + name.length + 1 );
		if ( /[<>*${}]/.test( name ) || /:\/\/|www\./.test( word ) ) continue;
		if ( path.posix.basename( name ) in EXTERNAL || DATA.test( name ) && ! inFolderOfOurs( name ) ) continue;
		refs ++;
		const found = resolve( name );
		if ( found.length === 0 ) {

			missing.push( { file, line: lineAt( m.index ), name } );
			continue;

		}
		const after = comments.slice( m.index + name.length, m.index + name.length + 200 ).match( AFTER );
		if ( ! after ) continue;
		const claimed = after[ 1 ] ?? after[ 2 ];
		names ++;
		if ( ! found.some( ( f ) => hasWord( textOf( f ), claimed ) ) ) {

			const where = found.length === 1 ? found[ 0 ] : `any of ${ found.join( ', ' ) }`;
			problems( file, lineAt( m.index ), `${ name } ${ after[ 1 ] ? `\`${ claimed }\`` : claimed }: ${ claimed } does not occur in ${ where }: name the file that holds it now, or rewrite the sentence to say what is true now` );

		}

	}

}

// A name with folders that no tracked file ends with may be one git ignores (public/, artifacts/):
// those pass, being generated or local.
const withFolders = [ ...new Set( missing.filter( ( m ) => m.name.includes( '/' ) ).map( ( m ) => m.name.replace( /^(\.\.?\/)+|^\//, '' ) ) ) ];
let ignored = new Set();
if ( withFolders.length ) {

	try {

		ignored = new Set( execFileSync( 'git', [ 'check-ignore', '--no-index', '--stdin' ], { cwd: ROOT, encoding: 'utf8', input: withFolders.join( '\n' ) } ).split( '\n' ).filter( Boolean ) );

	} catch ( e ) {

		if ( e.status !== 1 ) throw e; // 1: none is ignored

	}

}
for ( const m of missing ) {

	if ( ignored.has( m.name.replace( /^(\.\.?\/)+|^\//, '' ) ) ) continue;
	problems( m.file, m.line, `${ m.name }: no file of the repository has this ${ m.name.includes( '/' ) ? 'path' : 'name' }: name the file that holds the thing now, or rewrite the sentence to say what is true now (another project's file: EXTERNAL in tools/repo/verify-comment-refs.mjs)` );

}

failures.sort( ( a, b ) => a.localeCompare( b, 'en', { numeric: true } ) );
if ( failures.length ) {

	console.log( `verify-comment-refs: FAIL (${ failures.length } stale references in the comments of ${ files.length } files)` );
	for ( const f of failures ) console.log( `  ${ f }` );
	process.exit( 1 );

}
console.log( `verify-comment-refs: PASS (${ refs } file names and ${ names } names in them, in the comments of ${ files.length } files)` );
