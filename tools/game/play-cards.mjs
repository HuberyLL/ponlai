// Plays small scenes many times over with the islanders' brain and counts how often each comes out.
//
// A language model answers differently each time, so whether the islanders behave is a count: so
// many times of ten. A card is one small scene: how it starts, how long it lasts, and a judge that
// reads what happened. The cards are a module of one's own; they are for judging what the models
// are given to read, never rules: a card that fails is answered by changing the words
// (packages/game/ui/i18n/, `mind`) or the list, and then all of them are played again. Each play is
// a run of tools/game/play-game.mjs, kept whole, so any of them can be read or played again.
//
// Usage:
//   node tools/game/play-cards.mjs --cards <module> [--times 10] [--only id]... [--agent brain]
//       [--model vendor:name] [--budget 3] [--jobs 4] [--out dir]
//   node tools/game/play-cards.mjs --cards <module> --from <dir>
//
// Options:
//   --cards F     the cards' module (below)
//   --times N     the plays of each card (default 10), the n-th with the game's seed n
//   --only ID     only this card (repeatable)
//   --agent A     play-game's --agent (default `brain`: it costs money)
//   --model M     play-game's --model
//   --budget D    no play starts once all of them have cost D US dollars, and each stops at what is
//                 left (default 3); the plays under way at once may together go past it by their own
//   --jobs N      the plays at once (default 4)
//   --out DIR     where the plays and the results go (default artifacts/cards/<UTC stamp>/)
//   --from DIR    judge the plays of an earlier --out again, playing none: for a judge that changed
//
// The cards: a module whose default export is a list of { id, title, hope, hours, start, play,
// script, act, judge }: `hours` how long it lasts (game hours), `start` the hour of day it begins,
// `play` more options of play-game's, `script` and `act` what it takes by the same names (as data,
// not as files), and `judge( run )`, which returns { ok, why }: ok true, false, or null for one
// that only a reader can tell. A run holds `events` (sim/events.ts, each with `hour`, the game
// hours since the start), `answers` (answers.jsonl) and `summary` (summary.json), and three
// shorthands: `said( who )`, `chose( who, beginning )` (the activities set out on, by the beginning
// of their id) and `woken( who )` (its mind's answers).
//
// Output: in the --out folder, a folder per play (<id>-<n>/) and results.json (each card's count,
// each play's verdict and reason, the cost); on stdout a line per play as it ends, then a line per
// card and the cost.
//
// GPU lock and browser: neither. Cost: a play takes about as long as its models take to answer.
//
// Exit codes: 0 every play ran; 1 one failed, or the budget ran out; 2 a bad option. How the cards
// come out never changes it.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../kit/root.mjs';

const USAGE = 'usage: node tools/game/play-cards.mjs --cards <module> [--times 10] [--only id]... [--agent brain] [--model vendor:name] [--budget 3] [--jobs 4] [--out dir] [--from dir] (see the header)';

function fail( message ) {

	console.error( `play-cards: ${ message }\n${ USAGE }` );
	process.exit( 2 );

}

const o = { cards: null, times: 10, only: [], agent: 'brain', model: [], budget: 3, jobs: 4, out: null, from: null };
for ( let i = 2; i < process.argv.length; i ++ ) {

	const name = process.argv[ i ].replace( /^--/, '' ), value = process.argv[ ++ i ];
	if ( ! Object.hasOwn( o, name ) || value === undefined ) fail( `bad option ${ process.argv.slice( i - 1 ).join( ' ' ) }` );
	if ( Array.isArray( o[ name ] ) ) o[ name ].push( value );
	else if ( typeof o[ name ] === 'number' ) {

		o[ name ] = Number( value );
		if ( ! ( o[ name ] > 0 ) ) fail( `bad value for --${ name }: ${ value }` );

	} else o[ name ] = value;

}
if ( ! o.cards ) fail( '--cards needs a module' );
const all = ( await import( pathToFileURL( path.resolve( o.cards ) ) ) ).default;
for ( const id of o.only ) if ( ! all.some( ( c ) => c.id === id ) ) fail( `there is no card ${ id } (${ all.map( ( c ) => c.id ).join( ', ' ) })` );
const cards = all.filter( ( c ) => o.only.length === 0 || o.only.includes( c.id ) );
const out = path.resolve( o.from ?? o.out ?? path.join( ROOT, 'artifacts', 'cards', new Date().toISOString().replace( /[-:]/g, '' ).replace( /\..*/, '' ) ) );

const lines = ( file ) => existsSync( file ) ? readFileSync( file, 'utf8' ).split( '\n' ).filter( Boolean ).map( ( l ) => JSON.parse( l ) ) : [];

/** A play as its judge reads it. */
function read( dir ) {

	const events = lines( path.join( dir, 'events.jsonl' ) ).map( ( e ) => ( { ...e, hour: e.tick / 3600 } ) ), answers = lines( path.join( dir, 'answers.jsonl' ) );
	return {
		events, answers, summary: JSON.parse( readFileSync( path.join( dir, 'summary.json' ), 'utf8' ) ),
		said: ( who ) => events.filter( ( e ) => e.kind === 'said' && e.who === who ),
		chose: ( who, beginning = '' ) => events.filter( ( e ) => e.kind === 'chose' && e.who === who && `${ [ e.does, ...Object.values( e.args ) ].join( ' ' ) } `.startsWith( beginning === '' ? '' : `${ beginning } ` ) ),
		woken: ( who ) => answers.filter( ( a ) => a.line === 'mind' && a.who === who && a.landed !== null ),
	};

}

let spent = 0, broken = 0;
const results = cards.map( ( c ) => ( { id: c.id, title: c.title, hope: c.hope, plays: [] } ) );

async function play( card, n ) {

	const allowed = Math.max( 0.001, o.budget - spent ), dir = path.join( out, `${ card.id }-${ n }` ), given = path.join( out, `${ card.id }.given` );
	if ( ! o.from ) {

		const args = [ path.join( ROOT, 'tools/game/play-game.mjs' ), '--days', String( card.hours / 24 ), '--hour', String( card.start ?? 8 ), '--seed', String( n ), '--agent', o.agent, '--latency', 'real', '--budget', String( allowed ), '--thoughts', '--out', dir, ...o.model.flatMap( ( m ) => [ '--model', m ] ), ...card.play ?? [] ];
		for ( const name of [ 'script', 'act' ] ) if ( card[ name ] ) args.push( `--${ name }`, `${ given }.${ name }.json` );
		const { code, said } = await new Promise( ( resolve ) => {

			const child = spawn( process.execPath, args, { stdio: [ 'ignore', 'ignore', 'pipe' ] } );
			let said = '';
			child.stderr.on( 'data', ( x ) => said += x );
			child.on( 'close', ( code ) => resolve( { code, said } ) );

		} );
		if ( code !== 0 ) {

			broken ++;
			console.log( `${ card.id }-${ n }: the run failed: ${ said.trim().split( '\n' ).find( ( l ) => l.startsWith( 'play-game: ' ) ) ?? said.trim().split( '\n' )[ 0 ] }` );

		}

	}
	if ( ! existsSync( path.join( dir, 'summary.json' ) ) ) {

		// (nothing says what it cost: as much as it was allowed)
		if ( ! o.from ) spent += allowed;
		return;

	}
	const run = read( dir ), dollars = run.summary.brain?.dollars ?? 0;
	spent += dollars;
	if ( ! run.summary.completed ) return;
	const { ok, why } = card.judge( run );
	results.find( ( r ) => r.id === card.id ).plays.push( { n, ok, why, dollars } );
	console.log( `${ card.id }-${ n }: ${ ok === null ? 'to be read' : ok ? 'yes' : 'no' } (${ why }), $${ dollars.toFixed( 4 ) }` );

}

mkdirSync( out, { recursive: true } );
for ( const c of cards ) for ( const name of [ 'script', 'act' ] ) if ( c[ name ] && ! o.from ) writeFileSync( path.join( out, `${ c.id }.given.${ name }.json` ), JSON.stringify( c[ name ] ) );
// (a round of every card before the next, so a budget that runs out leaves each with its plays)
const queue = Array.from( { length: o.times }, ( _, i ) => cards.map( ( c ) => [ c, i + 1 ] ) ).flat();
let unplayed = 0;
await Promise.all( Array.from( { length: o.jobs }, async () => {

	while ( queue.length > 0 ) {

		const [ card, n ] = queue.shift();
		if ( spent >= o.budget ) unplayed ++;
		else await play( card, n );

	}

} ) );

for ( const r of results ) {

	r.plays.sort( ( a, b ) => a.n - b.n );
	const judged = r.plays.filter( ( p ) => p.ok !== null );
	r.yes = judged.filter( ( p ) => p.ok ).length;
	r.of = judged.length;
	console.log( `${ r.id } ${ r.title }: ${ judged.length > 0 ? `${ r.yes } of ${ r.of }` : `${ r.plays.length } to be read` }` );

}
writeFileSync( path.join( out, 'results.json' ), JSON.stringify( { options: { ...o, out: undefined }, dollars: spent, cards: results }, null, '\t' ) + '\n' );
console.log( `$${ spent.toFixed( 4 ) } in all${ unplayed ? `; ${ unplayed } plays left out: the budget is spent` : '' } -> ${ path.relative( ROOT, out ) }/` );
process.exit( broken > 0 || unplayed > 0 ? 1 : 0 );
