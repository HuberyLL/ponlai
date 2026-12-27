// Checks that nothing leaves the machine without its owner's word, and that nothing needed is cleared.
//
// It builds a small library in a temporary folder, with one planted fault a case, and sees each refused:
// - `release` leaves out a file that is held, one whose source's licence is unchecked and one with no
//   card, and packs the one that may ship; `publish` refuses a pack that holds any of them, before
//   anything is uploaded (a stand-in for `gh` writes down every call); `release --local` still packs all.
// - A card is marked to ship only when its licence, and that of everything it was made from, allows it.
// - Work is cleared only when it can be made again, nothing outside its own line names it, no branch
//   loads it, nothing else lies inside it and it has lain still for a day; what is cleared comes back
//   whole, and is deleted for good only after its days in the trash.
// - Without a library, on another machine, a release packs what it always did.
//
// Usage:
//   node tools/repo/verify-library.mjs
//
// Options: none.
//
// Output: a line a case that fails, or `library: <n> cases hold`. Exit 1 when one fails.
// GPU lock and browser: neither. Cost: about two seconds.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import PROJECT from '../project.mjs';
import { publishAssets, releaseAssets } from './assets.mjs';
import { Library } from './library/store.mjs';

// (a hook's own variables would point every git call below at this repository)
for ( const key of Object.keys( process.env ) ) if ( key.startsWith( 'GIT_' ) ) delete process.env[ key ];

const main = realpathSync( mkdtempSync( path.join( tmpdir(), 'library-' ) ) ), at = ( ...p ) => path.join( main, ...p );
const put = ( file, text ) => { mkdirSync( path.dirname( at( file ) ), { recursive: true } ); writeFileSync( at( file ), text ); };
const age = ( file, days ) => { const t = Date.now() / 1000 - days * 86400; utimesSync( at( file ), t, t ); };
const failed = [];
let cases = 0;
function holds( what, fine ) { cases ++; if ( ! fine ) failed.push( what ); }
function refuses( what, act, why ) { let said = null; try { act(); } catch ( error ) { said = error.message; } holds( `${ what }: ${ said ?? 'it was let through' }`, said !== null && why.test( said ) ); }

const git = ( ...args ) => execFileSync( 'git', args, { cwd: main, stdio: 'ignore' } );
const calls = at( 'gh-calls' ), packed = () => Object.keys( JSON.parse( readFileSync( at( 'assets.lock.json' ), 'utf8' ) ).files ).sort().join( ' ' );

try {

	git( 'init', '-q', '-b', 'main' );
	git( 'remote', 'add', 'origin', 'https://github.com/nobody/nothing.git' );
	put( 'bin/gh', `#!/bin/sh\necho "$@" >> '${ calls }'\n` );
	chmodSync( at( 'bin/gh' ), 0o755 );
	process.env.PATH = `${ at( 'bin' ) }${ path.delimiter }${ process.env.PATH }`;
	const uploads = () => existsSync( calls ) ? readFileSync( calls, 'utf8' ).split( '\n' ).filter( ( l ) => l.startsWith( 'release create' ) ).length : 0;
	for ( const name of [ 'free', 'held', 'tainted', 'stray' ] ) put( `public/${ name }.bin`, name );

	releaseAssets( main, {} );
	holds( 'without a library everything is packed', packed() === 'free.bin held.bin stray.bin tainted.bin' && uploads() === 1 );

	const library = new Library( main );
	const card = ( id, more ) => library.write( id, { name: id, kind: 'other', class: 'made', licence: 'own', publish: 'hold', ...more } );
	card( 'other/unchecked', { class: 'source', licence: 'unknown', files: [] } );
	card( 'other/not-for-sale', { class: 'source', licence: 'CC-BY-NC-4.0', files: [] } );
	card( 'other/free', { files: [ 'public/free.bin' ], publish: 'ship' } );
	card( 'other/held', { files: [ 'public/held.bin' ] } );
	card( 'other/tainted', { files: [ 'public/tainted.bin' ], publish: 'ship', from: [ 'other/unchecked' ] } );
	releaseAssets( main, {} );
	holds( `only what may ship is packed: ${ packed() }`, packed() === 'free.bin' && uploads() === 2 );
	put( 'public/more.bin', 'more' );
	releaseAssets( main, { local: true } );
	holds( `a local pack holds everything: ${ packed() }`, packed() === 'free.bin held.bin more.bin stray.bin tainted.bin' && uploads() === 2 );
	refuses( 'publishing a pack with held files', () => publishAssets( main, {} ), /held\.bin[^]*more\.bin[^]*stray\.bin[^]*tainted\.bin/ );
	holds( 'nothing was uploaded', uploads() === 2 );

	refuses( 'shipping what was made of an unchecked source', () => { library.set( 'other/tainted', { publish: 'hold' } ); library.set( 'other/tainted', { publish: 'ship' } ); }, /licence/ );
	card( 'other/toll', { files: [], from: [ 'other/not-for-sale' ] } );
	refuses( 'shipping what was made of a source not for sale', () => library.set( 'other/toll', { publish: 'ship' } ), /licence/ );
	refuses( 'a card outside the library', () => library.card( '../../x' ), /not a card/ );

	const line = 'artifacts/plans/look/a/lab', work = ( name, more ) => { put( `${ line }/${ name }/one.bin`, name ); age( `${ line }/${ name }/one.bin`, 3 ); card( `other/${ name }`, { class: 'work', files: [ `${ line }/${ name }` ], remake: 'yes', ...more } ); };
	work( 'ready' );
	work( 'unsure', { remake: undefined } );
	work( 'kept', { keep: 'the answers' } );
	work( 'named' );
	work( 'lent' );
	work( 'fresh' );
	age( `${ line }/fresh/one.bin`, 0.1 );
	work( 'outer' );
	card( 'other/inner', { files: [ `${ line }/outer/one.bin` ] } );
	put( 'artifacts/plans/look/b/lab/read.py', 'open( "../../a/lab/named/one.bin" )' );
	put( 'artifacts/plans/look/c/lab/try.mjs', 'read( "a/lab/lent/one.bin" )' );
	card( 'other/whole-line', { class: 'work', files: [ 'artifacts/plans/look/c' ] } );
	put( `${ line }/own.py`, 'open( "a/lab/ready/one.bin" )' );
	put( path.join( PROJECT.library, 'rules.json' ), JSON.stringify( { roots: [ 'artifacts', 'public' ], rules: [] } ) );
	library.survey();
	refuses( 'clearing what nobody knows how to make again', () => library.trash( 'other/unsure' ), /made again/ );
	refuses( 'clearing what is kept', () => library.trash( 'other/kept' ), /kept: the answers/ );
	refuses( 'clearing what another line reads', () => library.trash( 'other/named' ), /b\/lab\/read\.py/ );
	refuses( 'clearing what a script inside another thing reads', () => library.trash( 'other/lent' ), /c\/lab\/try\.mjs/ );
	refuses( 'clearing what was changed today', () => library.trash( 'other/fresh' ), /last day/ );
	refuses( 'clearing what holds another thing', () => library.trash( 'other/outer' ), /other\/inner/ );
	refuses( 'clearing a finished thing', () => library.trash( 'other/free' ), /not work/ );
	library.trash( 'other/ready' );
	holds( 'what is cleared leaves its place', ! existsSync( at( line, 'ready' ) ) && ! library.card( 'other/ready' ) );
	holds( 'the trash keeps its days', library.empty( 7 ).length === 0 && library.trashed().length === 1 );
	library.restore( 'other/ready' );
	holds( 'it comes back whole', readFileSync( at( line, 'ready/one.bin' ), 'utf8' ) === 'ready' && library.card( 'other/ready' )?.class === 'work' && library.trashed().length === 0 );
	library.trash( 'other/ready' );
	holds( 'after its days it is gone', library.empty( - 1 ).length === 1 && library.trashed().length === 0 && ! existsSync( at( line, 'ready' ) ) );

} finally { rmSync( main, { recursive: true, force: true } ); }

for ( const what of failed ) console.error( `library: ${ what }` );
if ( failed.length ) process.exit( 1 );
console.log( `library: ${ cases } cases hold` );
