// Checks the interface's words: no Chinese in the code outside the catalogues, and each language's drift.
//
// The catalogues are in packages/game/ui/i18n/ (its header has the rules); zh-CN.json is the
// source. Every word the player reads goes through one, so no Chinese is written in the code under
// packages/ or app/ outside them. For each other language it reports how far its catalogue has
// drifted from the source. Run it after a change to the interface's text; it is part of
// `npm run check`.
//
// Usage:
//   node tools/game/verify-i18n.mjs [--list]
//
// Options:
//   --list     prints every drifted key under its language
//
// It fails on a Chinese literal in the code outside ALLOWED (the content that is not the
// interface's words: the islanders' names, the debug panel's placeholder lines and days), on a
// source value that is not a non-empty string, and on another language's drift: the player chooses
// the language in the settings menu, so every catalogue is kept complete. The drift is the keys a
// catalogue lacks (the page would show the Chinese for them), the keys the source no longer has,
// and the values that name other values (`{{place}}`) than the source gives; a value that leaves
// one of the source's values unsaid is counted apart and never fails (a language may say it
// otherwise). What the islanders read (OWN) names the same values in every language, neither more
// nor fewer: a sentence that lost its place or its number reads as a whole one, so nobody would see
// it. The keys that must differ are listed one by one with why (DIFFER), and one listed that does
// not differ so fails too. A key's plural forms (`_one`, `_other`) count as the key, and may leave
// its `count` unsaid.
//
// Output: on stdout, the count of code files and Chinese literals, the source's count of strings,
// a line per other language with its drift (with --list, its keys), each failure as `FAIL ...`,
// and a closing `verify-i18n: ok` or `verify-i18n: FAILED`.
//
// GPU lock and browser: neither. Cost: about a second, CPU only (it reads the sources with
// TypeScript's parser).
//
// Exit codes: 0 no failure; 1 a failure. Other arguments are ignored.
import '../kit/help.mjs';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { ROOT } from '../kit/root.mjs';

const CATALOGUES = join( ROOT, 'packages/game/ui/i18n' );
const SOURCE = 'zh-CN';
const list = process.argv.includes( '--list' );

// Chinese characters, CJK punctuation and full-width forms
const CJK = /[　-〿㐀-䶿一-鿿豈-﫿＀-￯]/;
// the literals that are content, not the interface's words: the islanders' names and what they
// call the player, themselves and the island (they are the save's), and the debug panel's placeholder lines and days (what people say, as an agent's lines
// will be); by file and the variable they are declared in
const ALLOWED = {
	'packages/game/sim/Sim.ts': [ 'NAMES', 'CALLED' ],
	'packages/game/migrations.ts': [ 'FIRST_CALLED', 'FIRST_ISLAND', 'NOTED', 'STOP' ],
	'packages/game/GameDebug.ts': [ 'REPLIES' ],
	'packages/game/ScriptedMinds.ts': [ 'LINES', 'REPLIES', 'TO_PLAYER', 'PLANS', 'SELF' ],
	'packages/game/ui/data/record.ts': [ 'PLACEHOLDER_NAMES', 'PLACEHOLDER_DAYS' ],
};
// the part the islanders read
const OWN = 'islander.';
// the keys of that part that name other values than the source does, by language: why, the source's
// values they leave out, the values they name that the source does not, and the keys
const DIFFER = {
	en: [
		{ why: 'English has no measure words', without: [ 'unit' ], keys: [ 'some', 'someMore', 'room.couple', 'room.few', 'room.several', 'room.ten', 'number', 'now.takes.none', 'now.takesEach.none', 'now.part.none' ] },
		{ why: 'and says "a coconut", "one more coconut" for one', without: [ 'n', 'unit' ], keys: [ 'some_one', 'someMore_one' ] },
		{ why: 'Chinese wants to build it, English wants it built', without: [ 'do' ], with: [ 'done' ], keys: [ 'ready', 'spot', 'spotAt' ].flatMap( ( how ) => [ `now.site.${ how }`, `now.sites.${ how }` ] ) },
		{ why: 'the same, and a site begun is "not finished", whatever is built', without: [ 'do' ], keys: [ 'now.site.begun', 'now.sites.begun', 'now.site.begunAt', 'now.sites.begunAt' ] },
		{ why: 'nobody has "started building it" where in Chinese nobody has set a hand to it', with: [ 'doing' ], keys: [ 'now.takes.all', 'now.takes.allOne', 'now.takesEach.all', 'now.takesEach.allOne' ] },
		{ why: 'work is called by the doing of it: "搭床", "building a bed"', without: [ 'do' ], with: [ 'doing', 'a' ], keys: [ 'heavy', 'mostlyHeavy', 'half', 'mostlyFine', 'fine' ].map( ( of ) => `now.work.${ of }` ) },
		{ why: 'a thing is "less than half built" where Chinese has built less than half of it', without: [ 'do' ], with: [ 'done' ], keys: [ 'along.less', 'along.more' ] },
		{ why: 'and barely started, whatever is built', without: [ 'do' ], keys: [ 'along.little' ] },
		{ why: 'a site is a spot marked for the thing, whatever is done to have it stand', without: [ 'do' ], keys: [ 'spot', 'happened.placed', 'happened.placedAt', 'happened.placedNeeds', 'happened.placedAtNeeds' ] },
		{ why: 'one works on it in English, whatever is done to have it stand', without: [ 'doing' ], keys: [ 'did.construct' ] },
		{ why: 'and finishes building it, where Chinese has it built to its end', without: [ 'done' ], with: [ 'doing' ], keys: [ 'happened.builtBy', 'happened.builtMine', 'happened.builtWith' ] },
		{ why: 'the one left over is "the other one"', without: [ 'left' ], keys: [ 'did.leftOver_one' ] },
		{ why: 'an English sentence needs its subject; the Chinese one follows the fire it is about', with: [ 'place' ], keys: [ 'now.fireFull' ] },
		{ why: 'the Chinese sentence has its one place already, what is built needing no article', with: [ 'where', 'a' ], keys: [ 'others.build.one', 'others.build.many' ] },
		{ why: 'the Chinese sentence has its one place already', with: [ 'where' ], keys: [ 'put', 'take', 'feed' ].flatMap( ( does ) => [ `others.${ does }.one`, `others.${ does }.many` ] ) },
		{ why: 'coconuts are picked from the tree, not by it', without: [ 'where' ], keys: [ 'mine.harvest.palm' ] },
		{ why: 'English says it or they, and the building is in the first clause', without: [ 'place' ], keys: [ 'couldNot.gone', 'couldNot.gone_one' ] },
		{ why: 'English tells of the young and the old by their age alone', without: [ 'shows' ], keys: [ 'first.teen', 'firstSkin.teen', 'later.teen', 'laterSkin.teen', 'nth.teen' ].map( ( row ) => `stranger.${ row }` ) },
		{ why: 'and of the old in full by their hair or beard, which in Chinese is grey', with: [ 'shows' ], keys: [ 'stranger.first.old', 'stranger.firstSkin.old' ] },
		{ why: 'going on with it is said without the thing in English', without: [ 'item' ], keys: [ 'goOn.withdraw' ] },
	],
};
const PLURAL = /_(zero|one|two|few|many|other)$/;

let failed = false;
const fail = ( line ) => {

	failed = true;
	console.log( `FAIL ${ line }` );

};

// 1. Chinese literals in the code (the catalogues' folder aside: its formatter writes numerals)
function walk( dir, out ) {

	for ( const name of readdirSync( dir ) ) {

		const path = join( dir, name );
		if ( statSync( path ).isDirectory() ) {

			if ( path !== CATALOGUES ) walk( path, out );

		} else if ( /\.tsx?$/.test( name ) && ! name.endsWith( '.d.ts' ) ) out.push( path );

	}
	return out;

}

function declaredIn( node ) {

	for ( let n = node.parent; n; n = n.parent ) if ( ts.isVariableDeclaration( n ) && ts.isIdentifier( n.name ) ) return n.name.text;
	return null;

}

let files = 0, literals = 0;
for ( const path of [ 'packages', 'app' ].flatMap( ( root ) => walk( join( ROOT, root ), [] ) ) ) {

	const file = relative( ROOT, path ), allowed = ALLOWED[ file ] ?? [];
	const source = ts.createSourceFile( path, readFileSync( path, 'utf8' ), ts.ScriptTarget.Latest, true );
	files ++;
	const visit = ( node ) => {

		if ( ( ts.isStringLiteral( node ) || ts.isNoSubstitutionTemplateLiteral( node ) || ts.isTemplateHead( node ) || ts.isTemplateMiddle( node ) || ts.isTemplateTail( node ) ) && CJK.test( node.text ) ) {

			if ( ! allowed.includes( declaredIn( node ) ) ) {

				literals ++;
				const { line } = source.getLineAndCharacterOfPosition( node.getStart() );
				fail( `${ file }:${ line + 1 } Chinese in code: ${ JSON.stringify( node.text ) } (a key of the catalogue: packages/game/ui/i18n/i18n.ts)` );

			}

		}
		ts.forEachChild( node, visit );

	};
	visit( source );

}
console.log( `code: ${ files } files, ${ literals } Chinese literal(s) outside the catalogues` );

// 2. the catalogues: every leaf a string, keyed by its dotted path
function flatten( object, prefix = '', out = new Map() ) {

	for ( const [ key, value ] of Object.entries( object ) ) {

		const path = prefix ? `${ prefix }.${ key }` : key;
		if ( value !== null && typeof value === 'object' && ! Array.isArray( value ) ) flatten( value, path, out );
		else out.set( path, value );

	}
	return out;

}

const names = ( value ) => new Set( [ ...String( value ).matchAll( /\{\{\s*([\w.]+)\s*(?:,[^}]*)?\}\}/g ) ].map( ( m ) => m[ 1 ] ) );
const read = ( locale ) => flatten( JSON.parse( readFileSync( join( CATALOGUES, `${ locale }.json` ), 'utf8' ) ) );

const source = read( SOURCE );
for ( const [ key, value ] of source ) if ( typeof value !== 'string' || value === '' ) fail( `${ SOURCE }.json ${ key }: not a non-empty string` );
// the source's keys without their plural forms, each with the values it names
const base = new Map();
for ( const [ key, value ] of source ) {

	const k = key.replace( PLURAL, '' );
	base.set( k, new Set( [ ...( base.get( k ) ?? [] ), ...names( value ) ] ) );

}
console.log( `${ SOURCE }: ${ source.size } strings (the source)` );

for ( const name of readdirSync( CATALOGUES ) ) {

	const locale = name.replace( /\.json$/, '' );
	if ( ! name.endsWith( '.json' ) || locale === SOURCE ) continue;
	const other = read( locale );
	const keys = new Set( [ ...other.keys() ].map( ( k ) => k.replace( PLURAL, '' ) ) );
	const missing = [ ...base.keys() ].filter( ( k ) => ! keys.has( k ) );
	const stale = [ ...keys ].filter( ( k ) => ! base.has( k ) );
	// a value naming one the source does not give shows its {{name}} raw; one dropping a value may be the language's way
	const unknown = [], dropped = [], differ = new Map( ( DIFFER[ locale ] ?? [] ).flatMap( ( { without = [], with: more = [], keys: of } ) => of.map( ( k ) => [ OWN + k, { without, more } ] ) ) );
	for ( const [ key, value ] of other ) {

		const k = key.replace( PLURAL, '' ), given = base.get( k );
		if ( ! given ) continue;
		if ( typeof value !== 'string' ) {

			unknown.push( `${ key } (not a string)` );
			continue;

		}
		const said = names( value ), more = [ ...said ].filter( ( n ) => ! given.has( n ) ), without = [ ...given ].filter( ( n ) => ! said.has( n ) && ! ( n === 'count' && PLURAL.test( key ) ) );
		if ( k.startsWith( OWN ) ) {

			const as = differ.get( key ) ?? { without: [], more: [] };
			differ.delete( key );
			if ( String( more.sort() ) !== String( [ ...as.more ].sort() ) || String( without.sort() ) !== String( [ ...as.without ].sort() ) ) fail( `${ locale }.json ${ key }: names other values than ${ SOURCE }.json (more: ${ more.join( ', ' ) || 'none' }; without: ${ without.join( ', ' ) || 'none' }): ${ value } (one that must is listed in DIFFER with why)` );

		} else if ( more.length > 0 ) unknown.push( key );
		else if ( without.length > 0 ) dropped.push( key );

	}
	for ( const key of differ.keys() ) fail( `DIFFER lists ${ key }, which ${ locale }.json does not have` );
	const drift = missing.length + stale.length + unknown.length;
	const say = drift > 0 ? fail : ( line ) => console.log( line );
	say( `${ locale }: ${ other.size } strings; ${ missing.length } missing (shown in ${ SOURCE }), ${ stale.length } no longer in the source, ${ unknown.length } naming values the source does not give, ${ dropped.length } leaving a value unsaid` );
	if ( list ) {

		for ( const k of missing ) console.log( `  missing  ${ k }` );
		for ( const k of stale ) console.log( `  stale    ${ k }` );
		for ( const k of unknown ) console.log( `  unknown  ${ k }` );
		for ( const k of dropped ) console.log( `  unsaid   ${ k }` );

	}

}

console.log( failed ? 'verify-i18n: FAILED' : 'verify-i18n: ok' );
process.exit( failed ? 1 : 0 );
