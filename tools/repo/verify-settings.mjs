// Checks the URL options against their docs, the entries that install them and the tools' addresses.
//
// The pages declare their options in one table (demos/AppSettings.ts); docs/reference/url-options.md
// documents them. Run it after adding or changing an option.
//
// Usage:
//   node tools/repo/verify-settings.mjs [--write]
//
// Options:
//   --write   rewrites the docs' table of every option first, then checks
//
// Guarantees, each a failure (exit 1) when broken:
// - docs/reference/url-options.md ends with a table of every declared option (between the markers
//   TABLE_START and TABLE_END), and the table is the one `--write` writes from the declarations, in
//   their order.
// - Every declared option is also named in the page's prose (a backticked `name`,
//   `name=...` or `?name...` outside the table and the code blocks), anywhere in it: the table
//   lists, the prose explains. Which of the prose's groups names an option is not checked.
// - Every option the prose writes with a value (a backticked `name=...` or `?name`) is declared:
//   the prose names no option the pages do not read.
// - A page installs the settings before any module that reads them loads: its entry (demos/*Boot.ts)
//   imports only INSTALLS statically and the page itself dynamically. (A page imported statically may sit
//   in a shared chunk the bundle evaluates first, and every module in it that reads a setting as it loads
//   would take the default.)
// - No address the tools put on a page draws a `[settings]` warning (settingProblems): every query written as a literal in tools/**/*.mjs (a
//   string with `&`, `=` or a leading `?` whose parts are all `name` or `name=value` and one of
//   them a declared option; a part built from `${ ... }` is left out, a literal with a placeholder
//   (`<` or `|`) is usage text, a lone `name=` is a prefix to match, and a literal passed to
//   parseSettings tests the parser). A usage a tool needs is declared, not changed in the tool.
//   Queries assembled from separate pieces are outside this scan.
// - Every declared option is read: a call `<any>.get( 'name' )` or `.has( 'name' )` in a file under
//   `packages/`, `game/` or `demos/`.
//
// Output: a summary line on stdout (with --write, first a line saying the table was rewritten),
// then PASS or FAIL with the failures.
//
// GPU lock and browser: neither. Cost: well under a second, CPU only (plain node, which strips the
// module's types).
//
// Exit codes: 0 everything passes; 1 a failure (listed) or an unknown option.
import '../kit/help.mjs';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from '../kit/root.mjs';

const DOC = path.join( ROOT, 'docs', 'reference', 'url-options.md' );
const TABLE_START = '<!-- every-option:start (written by tools/repo/verify-settings.mjs --write) -->';
const TABLE_END = '<!-- every-option:end -->';

let write = false;
for ( const a of process.argv.slice( 2 ) ) {

	if ( a === '--write' ) write = true;
	else {

		console.error( `verify-settings: unknown option '${ a }' (only --write)` );
		process.exit( 1 );

	}

}

const { parseSettings, settingProblems } = await import( path.join( ROOT, 'packages', 'render', 'Settings.ts' ) );
const { PAGE_SETTINGS } = await import( path.join( ROOT, 'demos', 'AppSettings.ts' ) );

const code = ( v ) => `\`${ v }\``;
const number = ( n ) => n === Infinity ? 'any' : n === - Infinity ? 'any' : String( n );

function values( spec ) {

	switch ( spec.type ) {

		case 'switch': return 'named (its value unread)';
		case 'choice': return spec.values.map( ( v ) => v === '' ? 'named bare' : code( v ) ).join( ', ' );
		case 'list': return spec.values ? `a comma list of ${ spec.values.map( code ).join( ', ' ) }` : 'a comma list';
		case 'text': return 'text';
		default: {

			const [ lo, hi ] = spec.range ?? [ - Infinity, Infinity ];
			const kind = spec.type === 'integer' ? 'a whole number' : 'a number';
			const range = lo === - Infinity && hi === Infinity ? kind : hi === Infinity ? `${ kind } from ${ lo }` : `${ kind }, ${ number( lo ) } to ${ number( hi ) }`;
			return spec.words ? `${ range }, or ${ spec.words.map( code ).join( ', ' ) }` : range;

		}

	}

}

function table() {

	const rows = [
		'| Option | Takes | Without it | What it sets |',
		'| --- | --- | --- | --- |',
	];
	for ( const [ name, spec ] of Object.entries( PAGE_SETTINGS ) ) rows.push( `| ${ code( name ) } | ${ values( spec ) } | ${ spec.default } | ${ spec.about } |` );
	return rows.join( '\n' );

}

const failures = [];
let doc = readFileSync( DOC, 'utf8' );
const start = doc.indexOf( TABLE_START ), end = doc.indexOf( TABLE_END );
if ( start < 0 || end < start ) failures.push( `${ path.relative( ROOT, DOC ) }: no table between its markers (${ TABLE_START } ... ${ TABLE_END })` );
else {

	const written = `${ TABLE_START }\n\n${ table() }\n\n${ TABLE_END }`;
	if ( doc.slice( start, end + TABLE_END.length ) !== written ) {

		if ( write ) {

			doc = doc.slice( 0, start ) + written + doc.slice( end + TABLE_END.length );
			writeFileSync( DOC, doc );
			console.log( `verify-settings: rewrote the table in ${ path.relative( ROOT, DOC ) }` );

		} else failures.push( `${ path.relative( ROOT, DOC ) }: the table of every option differs from the declarations: run node tools/repo/verify-settings.mjs --write` );

	}

}

// the page without the table and the fenced code
const prose = ( start >= 0 && end > start ? doc.slice( 0, start ) + doc.slice( end ) : doc ).replace( /^```[^\n]*\n[\s\S]*?^```$/gm, '' );
const named = new Set(), valued = new Map();
for ( const [ , token ] of prose.matchAll( /`([^`\n]+)`/g ) ) {

	const m = /^\??([A-Za-z][\w.]*)(=|$|\s*\(|\|)/.exec( token );
	if ( ! m ) continue;
	named.add( m[ 1 ] );
	if ( token.startsWith( '?' ) || m[ 2 ] === '=' ) valued.set( m[ 1 ], token );

}
const declared = ( name ) => Object.hasOwn( PAGE_SETTINGS, name );
for ( const name of Object.keys( PAGE_SETTINGS ) ) if ( ! named.has( name ) ) failures.push( `option ${ name }: declared in demos/AppSettings.ts, but the prose of url-options.md never names it` );
for ( const [ name, token ] of valued ) if ( ! declared( name ) ) failures.push( `url-options.md writes \`${ token }\`, but demos/AppSettings.ts declares no option ${ name }` );

const read = new Set();
for ( const root of [ 'packages', 'game', 'demos' ] ) for ( const f of readdirSync( path.join( ROOT, root ), { recursive: true } ) ) {

	if ( ! /\.(ts|mts|js|mjs)$/.test( f ) ) continue;
	const text = readFileSync( path.join( ROOT, root, f ), 'utf8' ).replace( /^\s*\/\/.*$/gm, '' );
	for ( const [ , name ] of text.matchAll( /\.(?:get|has)\(\s*'([^']+)'/g ) ) if ( declared( name ) ) read.add( name );

}
for ( const name of Object.keys( PAGE_SETTINGS ) ) if ( ! read.has( name ) ) failures.push( `option ${ name }: declared in demos/AppSettings.ts, but no file reads it` );

// the entries' order
const INSTALLS = [ '../packages/render/setup.ts', './AppSettings.ts' ];
for ( const entry of readdirSync( path.join( ROOT, 'demos' ) ).filter( ( f ) => f.endsWith( 'Boot.ts' ) ) ) {

	const boot = readFileSync( path.join( ROOT, 'demos', entry ), 'utf8' ).replace( /^\s*\/\/.*$/gm, '' );
	for ( const m of boot.matchAll( /^import\s+(?:[^;]*?from\s+)?'([^']+)';$/gm ) ) if ( ! INSTALLS.includes( m[ 1 ] ) ) failures.push( `demos/${ entry }: imports ${ m[ 1 ] } statically: load it by \`await import( ... )\` after the install` );
	if ( boot.indexOf( 'installSettings(' ) < 0 || boot.indexOf( 'installSettings(' ) > boot.indexOf( 'await import(' ) ) failures.push( `demos/${ entry }: must install the settings before it loads its page` );

}

// the tools' addresses
let queries = 0;
const PART = /^([A-Za-z][\w.]*)(?:=([^&\s'"`]*))?$/;
const BUILT = '\u0001';
for ( const file of readdirSync( path.join( ROOT, 'tools' ), { recursive: true } ).filter( ( f ) => f.endsWith( '.mjs' ) ) ) {

	const text = readFileSync( path.join( ROOT, 'tools', file ), 'utf8' ).replace( /^\s*(\/\/|\*).*$/gm, '' );
	for ( const m of text.matchAll( /(parseSettings\(\s*)?(?:'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`)/g ) ) {

		if ( m[ 1 ] ) continue;
		const literal = ( m[ 2 ] ?? m[ 3 ] ?? m[ 4 ] ).replace( /\$\{[^}]*\}/g, BUILT );
		const query = literal.replace( /^\?/, '' );
		if ( ! ( literal.startsWith( '?' ) || query.includes( '&' ) || query.includes( '=' ) ) ) continue;
		if ( /[<|]/.test( query ) || /^[\w.]+=$/.test( query ) ) continue;
		const parts = query.split( '&' ).filter( Boolean );
		const fixed = parts.filter( ( p ) => ! p.includes( BUILT ) );
		if ( ! parts.length || ! fixed.every( ( p ) => PART.test( p ) ) ) continue;
		if ( ! fixed.some( ( p ) => declared( PART.exec( p )[ 1 ] ) ) ) continue;
		queries ++;
		const shown = literal.replaceAll( BUILT, '${...}' );
		for ( const p of settingProblems( parseSettings( fixed.join( '&' ) ), PAGE_SETTINGS ) ) failures.push( `tools/${ file }: '${ shown }' draws the warning ${ p }` );

	}

}

console.log( `verify-settings: ${ Object.keys( PAGE_SETTINGS ).length } options declared, ${ read.size } read in the code, ${ named.size } names in the docs' prose, ${ valued.size } written with a value, ${ queries } tool queries checked` );
if ( failures.length ) {

	console.log( `FAIL (${ failures.length })` );
	for ( const f of failures ) console.log( `  ${ f }` );
	process.exit( 1 );

}
console.log( 'PASS' );
