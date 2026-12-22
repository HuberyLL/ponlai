// Plays the game headless in node and writes what happened, day by day.
//
// A designer can read days of play without a browser, and an AI agent can be judged offline on the
// same island, the same day clock and the same record the page keeps. It answers what the islanders
// do over days of play, how the needs and the stock run, and how an agent plays from what it
// perceives; it replaces a loop over the simulation of one's own. To assert the rules instead, use
// tools/game/verify-game.mjs.
//
// Usage:
//   node tools/game/play-game.mjs [--days 5] [--seed 1] [--hour 8] [--population 0]
//       [--item id:kg]... [--body spec]... [--air C] [--forbid who:action[@when]]...
//       [--place kind[@x,z][:built=1,stored=6]]... [--script file.json] [--act file.json] [--reload when]...
//       [--agent standin|none|brain|<module>] [--latency 90|real] [--model vendor:name]...
//       [--budget 3] [--replay answers.jsonl] [--thoughts] [--out dir]
//
// Options:
//   --days N        game days to play (default 5; a fraction plays part of one)
//   --seed S        the game's seed (default 1: the islanders, their lifespans, the weather)
//   --hour H        the whole hour the game starts at (default 8, the page's)
//   --population N  N islanders more than the starting ones (default 0; Sim.addIslander: drawn sex
//                   and age)
//   --item ID:KG    an item ID of KG kilograms, with no use, for this run alone (repeatable)
//   --body SPEC     an islander to start with in place of the game's three (repeatable, in order:
//                   v1, v2, ...): its sex and age, `M30` or `F25.5`, then what to set on its body
//                   before the first tick, `:key=value,...`, each key a number already on the body
//                   by its path (`attributes.constitution=30`, `needs.satiety=0`, `temperature=33`,
//                   `health=60`, `lifespan=100`) or `bag.ITEM`, how many of a registered item it
//                   carries: `--body "M70:lifespan=200,attributes.athletics=40,bag.branch=2"
//   --air C         the air's temperature fixed at C °C all game, in place of the island's
//                   (Sim.airOverride)
//   --forbid W:A[@d2 08:00] islander W (an id, or `all`) may not do A until the time given (for
//                   the whole game without one): A is a kind of activity (`sleep`, `feed`, `use`:
//                   sim/activities.ts) or a way or a use of one (`gather`, `drink`). It is left
//                   out of the list the agent chooses from; the transcript notes the first time
//                   (repeatable). This is the player keeping someone from something, for a story
//   --place K[@x,z] a blueprint of kind K placed at the start (repeatable), at world metres x, z;
//                   without a point at the first open ground that takes it, outward from the
//                   island's middle (as verify-game's chests). With `:built=1` it stands built as
//                   the game starts, as if it always had; `stored=6` is what it holds of its supply
//   --script F      the leader's lines, JSON: [ { "at": "d1 08:30", "to": "all" | [ "v1", ... ],
//                   "words"? } ], as the speak bar says them (Session.speak: to everyone, or to the
//                   one or more islanders named, wherever they are; no words: a nudge,
//                   Session.nudge). Lines a moment apart are heard together
//   --act F         the player's commands, JSON: [ { "at": "d1 08:30", "who": "v1", "calls": [ ...
//                   ] } ], tool calls run as the debug panel's are (Session.act), { "at", "place":
//                   kind, "x"?, "z"? }, a blueprint placed as --place's (no point: its first open
//                   ground), or { "at", "mark": id, "action"? } and { "at", "unmark": id }, a
//                   resource of the land marked to be taken or a building to be fed (`"mark":
//                   "campfire1", "action": "feed"`), or the mark cleared (Session.mark, unmark)
//   --reload WHEN   at that time ("d2 08:00") the game saved and read back, as a page reload does
//                   (Session.save, read, install), then played on (repeatable)
//   --agent A       `standin` (sim/standin.ts, the default), `none` (the islanders do only what
//                   --act tells them), `brain` (packages/game/brain/: the decision model and a
//                   language model, over the network, with the keys of .env; it costs money), or a
//                   module's path: its `createAgent` or default export is called with the context
//                   below and returns an Agent (or a Promise of one)
//   --latency G     the game seconds an asynchronous answer takes (default 90: a real second and a
//                   half at the day clock's default 1440 s a game day, where a real second is 60
//                   game seconds), or `real` (the default with `--agent brain`): as many as the
//                   answer took in real time, as on the page
//   --model M       the language model the islanders think with, `vendor:name` (without it, the game's
//                   own: packages/game/brain/Waking.ts DEFAULTS), or one islander's,
//                   `v1=vendor:name` (repeatable)
//   --budget D      the run stops once its models have cost D US dollars (default 3)
//   --replay F      the answers of an earlier run's answers.jsonl in place of an agent, each at the
//                   tick it came at then: the same options play the same game again, free. Where a
//                   question differs from the one recorded, the run says which was the first
//   --thoughts      also write thoughts.jsonl: every question put to the agent (what to do, or its
//                   mind's, in a talk too, or the oldest it remembers told again), what the islander
//                   perceived and the answer (or why it failed), for judging an agent offline
//   --out DIR       where the outputs go (default artifacts/play/<UTC stamp>/, git-ignored)
//
// What it guarantees, how the world waits for an agent that answers late, how a recorded run plays
// again and what an agent's module is given: docs/reference/play-game.md.
//
// Output, in the --out folder: transcript.md (day by day: the record's entries in the words of the
// record page, packages/game/ui/data/record.ts, the building one is about by its id, a death with
// its cause; what each islander sets out to do, by its id (sim/activities.ts), and how it ended
// unless it was done; the islanders' actions with their outcomes (an interrupted one as
// `interrupted: <reason>`; a lone one that took time, in game seconds), consecutive alike ones
// merged, what they said (to whom, and who else heard it), each state starting and ending, the agent's answers when it is
// asynchronous, the body every six game hours (needs, health, body temperature, states, walking
// speed) with the air's temperature, and a table per day), timeline.json (each game hour, the air's
// temperature and every islander's position, body keys, states, abilities, bag and action),
// curves.json (every CURVE_MINUTES game minutes, the air's temperature and each islander's numbers,
// by their body key's path: `needs.satiety`, `health`, `temperature`, then `load` and `loadLimit`
// (kg) and `walk` (the walking speed as a share of an ordinary adult's, the load's slowing
// included); and each state it was in, from and to: for tools/game/plot-curves.mjs), summary.json
// (per islander its attributes, its walking speed at the start, the share of time by activity, each
// need's lowest, mean and highest, each item's flows by the call that moved it, the questions its
// agent was asked, its mind at the end (how it sees itself, its dream, its plan); the dead
// with their causes, the buildings, when they were placed and built and, for a kind that runs on a
// supply, what they hold of it at the end (sim/supply.ts), the island's stock, what lies on the
// ground, the record's entries by kind), record.json (the record as a save holds it), talk.md
// (every line said, in order: when, who, to whom, who else heard it, the words; and the lines not
// said, nobody named being in earshot); for an asynchronous agent, answers.jsonl (a line per
// question, in the order the answers landed, each written as it lands, those still on their way at
// the end last: who, what was read and answered word for word, the ticks it was asked and landed
// at, what the game did with the answer, its tokens and its cost) and, in summary.json, `brain` (the
// questions by islander, what woke their minds, the conversations and how long each was, the talks
// the rules held (sim/talk.ts) and how each ended, refusals and failures, tokens and dollars by
// model and by game day); and, with --thoughts, thoughts.jsonl (a line per thought: who, when it
// was asked and answered, the perception and the calls; about 1 MB a day for three islanders) and
// events.jsonl (every event of the game, sim/events.ts). On stdout a line per day played and a
// short summary; errors on stderr.
//
// GPU lock and browser: neither; pure CPU (Node 22.18+ strips the imported TypeScript), under the
// application scheduling policy (tools/kit/qos.mjs). Cost: five game days of the stand-in take
// about two seconds. A long run (many days, a language-model agent) goes through tools/kit/job.mjs.
//
// Exit codes: 0 the run played through; 1 it failed (an agent that kept failing, an error); 2 a bad
// option.
//
// Generic: no need, item, option, building, state, attribute or kind of record entry is named here.
// The needs and the body's numbers are its declared keys (sim/body.ts), the states their ids, the
// activities the calls under way, an item's flows what each call's outcome moved between bags, the
// buildings and the stock the state's, the record's lines its kinds' rows (a kind without one, the record's default row), and an event of a kind that neither
// the record notes nor this tool has a line for a line of its own (`[event]`, its kind and what it
// holds): a new rule shows in the outputs without a change to the tool.
import { headerOf, manualOf } from '../kit/help.mjs';
import '../kit/qos.mjs';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { newGame } from '../../packages/game/sim/Sim.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { activityId } from '../../packages/game/sim/activities.ts';
import { progressOf } from '../../packages/game/sim/buildings.ts';
import { buildingKind, buildingKinds, itemKind, register } from '../../packages/game/sim/registry.ts';
import { weightOf } from '../../packages/game/sim/items.ts';
import { Session } from '../../packages/game/Session.ts';
import { RECORDED } from '../../packages/game/Chronicle.ts';
import { stockOf } from '../../packages/game/sim/stock.ts';
import { clockText, tickAt, timeOf } from '../../packages/game/sim/clock.ts';
import { ageOf } from '../../packages/game/sim/life.ts';
import { SECONDS_PER_GAME_DAY, WALK_SPEED } from '../../packages/game/sim/types.ts';
import { bodyKeys } from '../../packages/game/sim/body.ts';
import { airAt } from '../../packages/game/sim/warmth.ts';
import { ABILITIES } from '../../packages/game/sim/abilities.ts';
import { VERSION, importCatalogues, input } from './game-fixture.mjs';
import { costOf, hasPrice } from './model-prices.mjs';
import { DEFAULTS, MODELS } from '../../packages/game/brain/Waking.ts';
import { ROOT } from '../kit/root.mjs';

// The record's lines in the interface's words (packages/game/ui/data/record.ts, its catalogue
// i18n/zh-CN.json): the page's bundler imports a catalogue as JSON, node as a module whose default
// export it is.
importCatalogues();
const { recordKind } = await import( '../../packages/game/ui/data/record.ts' );
const { BUILDINGS } = await import( '../../packages/game/ui/data/buildings.ts' );
const { t } = await import( '../../packages/game/ui/i18n/i18n.ts' );

const HOUR = 3600;
// the game minutes between two points of curves.json
const CURVE_MINUTES = 10;
// the keys of every body that hold its agent's side (what it set out to do, remembers and is to be
// asked): no curve of the body
const MINDS = new Set( [ 'activity', 'stores', 'recent', 'knownNames', 'sighted', 'wake', 'mind' ] );
// rejected answers in a row that end the run
const MAX_FAILURES = 10;
// the game seconds a real second is on the page (the day clock's default)
const GAME_PER_REAL = 60;
// messages with no more than this between them are one conversation (game seconds: half a
// minute on screen)
const CONVERSATION_GAP = 30 * 60;
const USAGE = 'usage: node tools/game/play-game.mjs [--days 5] [--seed 1] [--hour 8] [--population 0] [--item id:kg]... [--body spec]... [--air C] [--forbid who:action[@when]]... [--place kind[@x,z][:built=1,stored=6]]... [--script file.json] [--act file.json] [--reload when]... [--agent standin|none|brain|<module>] [--latency 90|real] [--model vendor:name]... [--budget 3] [--replay answers.jsonl] [--thoughts] [--out dir] (see the header)';

function fail( message ) {

	console.error( `play-game: ${ message }\n${ USAGE }` );
	process.exit( 2 );

}

// ------------------------------------------------------------------ options

function parseOptions( argv ) {

	const o = { days: 5, seed: 1, hour: 8, population: 0, item: [], body: [], air: null, forbid: [], place: [], script: null, act: null, reload: [], agent: 'standin', latency: null, model: {}, budget: 3, replay: null, thoughts: false, out: null };
	const number = ( name, text, ok ) => {

		const x = Number( text );
		if ( text === undefined || text === '' || ! Number.isFinite( x ) || ! ok( x ) ) fail( `bad value for ${ name }: ${ text }` );
		return x;

	};
	const whole = ( x ) => Number.isInteger( x ) && x >= 0;
	for ( let i = 0; i < argv.length; i ++ ) {

		const arg = argv[ i ], value = () => argv[ ++ i ];
		switch ( arg ) {

			case '--days': o.days = number( arg, value(), ( x ) => x > 0 ); break;
			case '--seed': o.seed = number( arg, value(), whole ); break;
			case '--hour': o.hour = number( arg, value(), ( x ) => whole( x ) && x < 24 ); break;
			case '--population': o.population = number( arg, value(), whole ); break;
			case '--air': o.air = number( arg, value(), () => true ); break;
			case '--body': {

				const text = value() ?? '';
				const m = /^([MF])(\d+(?:\.\d+)?)(?::(.+))?$/i.exec( text );
				if ( ! m ) fail( `bad value for --body: ${ text } (M30 or F25, then :key=value,...)` );
				const set = ( m[ 3 ] ?? '' ).split( ',' ).filter( Boolean ).map( ( pair ) => {

					const [ key, x ] = pair.split( '=' );
					if ( ! /^[a-z][\w.]*$/i.test( key ?? '' ) ) fail( `bad key in --body ${ text }: ${ key }` );
					return { key, value: number( `--body ${ key }`, x, () => true ) };

				} );
				o.body.push( { text, sex: m[ 1 ].toUpperCase() === 'F' ? 'female' : 'male', age: Number( m[ 2 ] ), set } );
				break;

			}
			case '--forbid': {

				const text = value() ?? '';
				const m = /^([\w]+):([a-z]+)(?:@(.+))?$/.exec( text );
				if ( ! m ) fail( `bad value for --forbid: ${ text } (who:action or who:action@d2 08:00)` );
				o.forbid.push( { text, who: m[ 1 ], action: m[ 2 ], until: m[ 3 ] ?? null } );
				break;

			}
			case '--latency': {

				const text = value();
				o.latency = text === 'real' ? text : number( arg, text, whole );
				break;

			}
			case '--model': {

				const text = value() ?? '';
				const m = /^(?:(\w+)=)?([a-z]+:\S+)$/.exec( text );
				if ( ! m ) fail( `bad value for --model: ${ text } (vendor:name or v1=vendor:name)` );
				if ( ! hasPrice( m[ 2 ] ) ) fail( `--model ${ text }: no price is known for it (tools/game/model-prices.mjs)` );
				o.model[ m[ 1 ] ?? 'all' ] = m[ 2 ];
				break;

			}
			case '--budget': o.budget = number( arg, value(), ( x ) => x > 0 ); break;
			case '--replay': o.replay = value() ?? fail( '--replay needs a file' ); break;
			case '--thoughts': o.thoughts = true; break;
			case '--place': {

				const text = value() ?? '';
				const m = /^([a-z]+)(?:@(-?[\d.]+),(-?[\d.]+))?(?::built=1(?:,stored=([\d.]+))?)?$/.exec( text );
				if ( ! m ) fail( `bad value for --place: ${ text } (kind or kind@x,z, then :built=1 or :built=1,stored=6)` );
				if ( ! buildingKind( m[ 1 ] ) ) fail( `there is no building called ${ m[ 1 ] } (${ buildingKinds().map( ( k ) => k.id ).join( ', ' ) })` );
				o.place.push( { text, kind: m[ 1 ], built: text.includes( ':' ), stored: number( '--place stored', m[ 4 ] ?? '0', () => true ), at: m[ 2 ] === undefined ? null : { x: number( '--place x', m[ 2 ], () => true ), z: number( '--place z', m[ 3 ], () => true ) } } );
				break;

			}
			case '--script': o.script = value() ?? fail( '--script needs a file' ); break;
			case '--act': o.act = value() ?? fail( '--act needs a file' ); break;
			case '--reload': {

				const text = value() ?? '';
				if ( ! /^d\d+ \d{1,2}:\d{2}$/.test( text ) ) fail( `bad value for --reload: ${ text } (d2 08:00)` );
				o.reload.push( text );
				break;

			}
			case '--item': {

				const text = value() ?? '';
				const m = /^([a-z]+):(.+)$/.exec( text );
				if ( ! m ) fail( `bad value for --item: ${ text } (id:kg)` );
				o.item.push( { id: m[ 1 ], weight: number( '--item kg', m[ 2 ], ( x ) => x > 0 ) } );
				break;

			}
			case '--agent': o.agent = value() ?? fail( '--agent needs standin or a module' ); break;
			case '--out': o.out = value() ?? fail( '--out needs a folder' ); break;
			// `--help` is answered by the kit's help module before this runs; `-h` prints the same manual
			case '-h': {

				const file = fileURLToPath( import.meta.url );
				writeSync( 1, manualOf( headerOf( readFileSync( file, 'utf8' ) ), file ) );
				process.exit( 0 );

			}

			default: fail( `unknown option ${ arg }` );

		}

	}
	if ( o.replay ) o.agent = 'replay';
	o.latency ??= o.agent === 'brain' ? 'real' : 90;
	return o;

}

/** The leader's lines, by the tick each is said at (a line before the game's start is an error). */
function readScript( file, startHour ) {

	let lines;
	try {

		lines = JSON.parse( readFileSync( file, 'utf8' ) );

	} catch ( error ) {

		fail( `cannot read the script ${ file }: ${ error.message }` );

	}
	if ( ! Array.isArray( lines ) ) fail( 'the script is a JSON array of { at, to, words? }' );
	return lines.map( ( line, n ) => {

		const m = /^d(\d+) (\d{1,2}):(\d{2})$/.exec( String( line?.at ) );
		if ( ! m || Number( m[ 2 ] ) > 23 || Number( m[ 3 ] ) > 59 ) fail( `script line ${ n + 1 }: "at" is "d<day> HH:MM"` );
		const tick = tickAt( Number( m[ 1 ] ), Number( m[ 2 ] ) * 60 + Number( m[ 3 ] ), startHour );
		if ( tick < 0 ) fail( `script line ${ n + 1 }: ${ line.at } is before the game starts` );
		const ids = ( x ) => x === 'all' || ( Array.isArray( x ) && x.length > 0 && x.every( ( id ) => typeof id === 'string' ) );
		const to = line.to ?? 'all';
		if ( ! ids( to ) ) fail( `script line ${ n + 1 }: "to" is "all" or a list of ids` );
		if ( line.words !== undefined && ( typeof line.words !== 'string' || line.words.trim() === '' ) ) fail( `script line ${ n + 1 }: "words" are words or left out (a nudge)` );
		return { tick, n, to, words: line.words };

	} ).sort( ( a, b ) => a.tick - b.tick || a.n - b.n );

}

/** The tick of a time "d<day> HH:MM", or null when it is not one. */
function tickOf( text, startHour ) {

	const m = /^d(\d+) (\d{1,2}):(\d{2})$/.exec( String( text ) );
	if ( ! m || Number( m[ 2 ] ) > 23 || Number( m[ 3 ] ) > 59 ) return null;
	return tickAt( Number( m[ 1 ] ), Number( m[ 2 ] ) * 60 + Number( m[ 3 ] ), startHour );

}

/** The player's commands (--act), by the tick each is given at. */
function readActs( file, startHour ) {

	let entries;
	try {

		entries = JSON.parse( readFileSync( file, 'utf8' ) );

	} catch ( error ) {

		fail( `cannot read the commands ${ file }: ${ error.message }` );

	}
	if ( ! Array.isArray( entries ) ) fail( 'the commands are a JSON array of { at, who, calls }' );
	return entries.map( ( e, n ) => {

		const tick = tickOf( e?.at, startHour );
		if ( tick === null || tick < 0 ) fail( `command ${ n + 1 }: "at" is "d<day> HH:MM", from the game's start` );
		if ( typeof e.place === 'string' ) return { tick, n, place: e.place, x: e.x, z: e.z };
		if ( typeof e.mark === 'string' ) return { tick, n, mark: e.mark, action: e.action };
		if ( typeof e.unmark === 'string' ) return { tick, n, unmark: e.unmark };
		if ( typeof e.who !== 'string' || ! Array.isArray( e.calls ) ) fail( `command ${ n + 1 }: "who" is an id and "calls" a list of tool calls, "place" a kind, or "mark" or "unmark" a resource` );
		return { tick, n, who: e.who, calls: e.calls };

	} ).sort( ( a, b ) => a.tick - b.tick || a.n - b.n );

}

const options = parseOptions( process.argv.slice( 2 ) );
const script = options.script ? readScript( options.script, options.hour ) : [];
const acts = options.act ? readActs( options.act, options.hour ) : [];
const reloads = options.reload.map( ( text ) => tickOf( text, options.hour ) ?? fail( `bad value for --reload: ${ text }` ) ).sort( ( a, b ) => a - b );
// the run's own items (--item), registered before the game is made
for ( const item of options.item ) {

	if ( itemKind( item.id ) ) fail( `--item ${ item.id }: there is an item called ${ item.id } already` );
	register( { items: [ { id: item.id, weight: item.weight, uses: {} } ] } );

}
const realStart = performance.now();

// ------------------------------------------------------------------ the game

// the page's session (Game.ts) without the page (installed below, once what hears its events is
// ready)
const session = new Session( input );
let sim = newGame( session.island, { seed: options.seed, startHour: options.hour, bodies: options.body.map( ( b ) => ( { sex: b.sex, age: b.age } ) ) } );
for ( let n = 0; n < options.population; n ++ ) sim.addIslander();
sim.airOverride = options.air;
// what --body sets, each a number already on the body by its path
options.body.forEach( ( b, i ) => {

	const v = sim.state.villagers[ i ];
	for ( const { key, value } of b.set ) {

		if ( key.startsWith( 'bag.' ) ) {

			const item = key.slice( 4 );
			if ( ! itemKind( item ) || ! Number.isInteger( value ) || value < 0 ) fail( `--body ${ b.text }: ${ key } is not a count of an item there is` );
			if ( value > 0 ) v.bag[ item ] = value;
			continue;

		}
		const path = key.split( '.' ), last = path.pop();
		const holder = path.reduce( ( at, k ) => ( at && typeof at === 'object' ? at[ k ] : undefined ), v );
		if ( ! holder || typeof holder !== 'object' || typeof holder[ last ] !== 'number' ) fail( `--body ${ b.text }: ${ key } is not a number on the body` );
		holder[ last ] = value;

	}

} );
// --model: what each islander thinks with is their own (types.ts Mind `model`)
for ( const who in options.model ) if ( who !== 'all' && ! sim.villager( who ) ) fail( `--model: there is no islander ${ who }` );
for ( const v of sim.state.villagers ) v.mind.model = options.model[ v.id ] ?? options.model.all ?? '';
const unpriced = DEFAULTS.map( ( id ) => MODELS[ id ] ).filter( ( name ) => ! hasPrice( name ) );
if ( options.agent === 'brain' && unpriced.length > 0 ) fail( `${ unpriced.join( ', ' ) } has no price (tools/game/model-prices.mjs)` );
// --forbid, each with the tick it ends at (null: never)
const forbids = options.forbid.map( ( f ) => {

	if ( f.who !== 'all' && ! sim.villager( f.who ) ) fail( `--forbid ${ f.text }: there is no islander ${ f.who }` );
	let until = null;
	if ( f.until !== null ) {

		const m = /^d(\d+) (\d{1,2}):(\d{2})$/.exec( f.until );
		if ( ! m ) fail( `--forbid ${ f.text }: the time is "d<day> HH:MM"` );
		until = tickAt( Number( m[ 1 ] ), Number( m[ 2 ] ) * 60 + Number( m[ 3 ] ), options.hour );

	}
	return { ...f, untilTick: until };

} );
const record = session.record;

// the time of a tick as the perception and the record tell it (clock.ts)
const clockOf = ( tick ) => clockText( timeOf( tick, options.hour ) );
const dayAt = ( tick ) => timeOf( tick, options.hour ).day;
const when = ( tick ) => `d${ dayAt( tick ) } ${ clockOf( tick ) }`;

// what the islanders are called in the outputs: by name, with the id where a name repeats
const people = new Map();
const label = ( id ) => {

	const v = people.get( id );
	if ( ! v ) return id;
	return [ ...people.values() ].some( ( o ) => o !== v && o.name === v.name ) ? `${ v.name } (${ id })` : v.name;

};

/** A call in a few words, people by name: "go chest1", "do give 李婷 coconut 1". */
function describe( call ) {

	const args = call.args && typeof call.args === 'object' ? call.args : {};
	// a `do` reads as its option and place first: "do put chest1 branch 1"
	const keys = call.tool === 'do' ? [ 'action', 'place', ...Object.keys( args ).filter( ( k ) => k !== 'action' && k !== 'place' ) ] : Object.keys( args );
	const values = keys.map( ( k ) => args[ k ] ).filter( ( x ) => x !== undefined ).map( ( x ) => people.has( x ) ? label( x ) : typeof x === 'object' ? JSON.stringify( x ) : String( x ) );
	return [ call.tool, ...values ].join( ' ' );

}

// ------------------------------------------------------------------ the transcript's lines

const lines = [];
let seq = 0;
const push = ( tick, text ) => lines.push( { tick, seq: seq ++, text } );

// each islander's current run of alike actions: consecutive calls of the same words (a gathering
// spell, a night of waits, a refusal repeated) make one line with their outcomes tallied
const spells = new Map();

function flush( id ) {

	const s = spells.get( id );
	if ( ! s ) return;
	spells.delete( id );
	const span = clockOf( s.end ) !== clockOf( s.start ) ? `${ clockOf( s.start ) }–${ clockOf( s.end ) }` : clockOf( s.start );
	const outcomes = [ ...s.outcomes ].map( ( [ text, n ] ) => s.count > 1 && n > 1 ? `${ text } ×${ n }` : text ).join( ', ' );
	const tail = s.open ? `${ outcomes ? `${ outcomes }, ` : '' }under way at the end` : outcomes;
	// a single action that took time, with how long in game seconds (a story's measure)
	const took = s.count === 1 && s.end > s.start ? ` (${ s.end - s.start } s)` : '';
	push( s.start, `${ span }${ took } ${ label( id ) }: ${ s.text }${ s.count > 1 ? ` ×${ s.count }` : '' }${ s.refused ? ' refused: ' : ' → ' }${ tail }` );

}

function open( id, call, tick, refused ) {

	const text = describe( call ), key = `${ refused ? 'x ' : '' }${ text }`;
	const s = spells.get( id );
	if ( s && ! s.open && s.key === key ) {

		s.count ++;
		s.open = true;
		s.end = tick;
		return;

	}
	flush( id );
	spells.set( id, { key, text, refused, start: tick, end: tick, count: 1, open: true, outcomes: new Map() } );

}

function close( id, outcome, tick ) {

	const s = spells.get( id );
	if ( ! s?.open ) return;
	s.open = false;
	s.end = tick;
	s.outcomes.set( outcome, ( s.outcomes.get( outcome ) ?? 0 ) + 1 );

}

// ------------------------------------------------------------------ statistics

// Nothing below names a need, an item, an option or a building: the needs are the body's own keys,
// the activities the calls under way, and an item's flows are what each outcome moved between bags
// (events.ts `moved`), put down to the call that moved it (its tool, and a do's option: "do gather",
// "use", "do feed") or, for what another's call brought, `received`; so new rules show here without
// a change to the tool.
const blank = () => ( { ticks: {}, needs: {}, samples: 0, items: {}, refused: 0, thoughts: 0 } );
const totals = new Map(), days = new Map();
function statsOf( id, day ) {

	if ( ! totals.has( id ) ) totals.set( id, blank() );
	if ( ! days.has( day ) ) days.set( day, new Map() );
	const today = days.get( day );
	if ( ! today.has( id ) ) today.set( id, blank() );
	return [ totals.get( id ), today.get( id ) ];

}
const bump = ( id, key, tick ) => {

	for ( const s of statsOf( id, dayAt( tick ) ) ) s[ key ] ++;

};

/** What a call is called in the item flows: its tool, and a do's option. */
const flowOf = ( call ) => call?.tool === 'do' ? `do ${ String( call.args?.action ) }` : String( call?.tool ?? 'other' );

/** What a call moved into or out of an islander's bag (signed counts), put down to a flow. */
function account( id, moved, flow, tick ) {

	for ( const [ item, delta ] of Object.entries( moved ) ) {

		for ( const s of statsOf( id, dayAt( tick ) ) ) {

			const flows = s.items[ item ] ??= {};
			flows[ flow ] = ( flows[ flow ] ?? 0 ) + delta;

		}

	}

}

/** What the body does this tick, for the share of time. */
function activity( v ) {

	const call = v.action?.call;
	if ( call?.tool === 'do' ) return String( call.args.action );
	if ( call ) return call.tool;
	if ( v.path ) return 'walk';
	return sim.thinking( v.id ) ? 'thinking' : 'idle';

}

const outcomeOf = ( result ) => result.ok ? result.value ?? 'done' : result.reason;

/** What happened, as the session hands it on (packages/game/sim/events.ts), into the transcript and the
 * statistics; the record's own entries come through `readRecord`. */
function onEvent( e ) {

	if ( options.thoughts ) events.push( e );
	if ( e.kind === 'said' ) talk( e );
	if ( e.kind === 'said' || e.kind === 'unsaid' ) spoken.push( e );
	// (which line of a beat is said is known once its last answer is there: sim/talk.ts)
	if ( acting && ( e.who === acting.who || acting.line === 'talk' ) && DEEDS.has( e.kind ) && ( e.kind !== 'outcome' || e.outcome === 'refused' ) ) acting.did.push( e );
	switch ( e.kind ) {

		case 'landed': {

			const v = sim.villager( e.who );
			people.set( e.who, { id: e.who, name: v.name, sex: v.sex, age: Math.floor( ageOf( v, e.tick ) ), attributes: { ...v.attributes }, walk: null } );
			break;

		}
		case 'said': {

			// (the player's lines are the record's)
			if ( e.who === 'player' ) break;
			push( e.tick, `${ clockOf( e.tick ) } ${ label( e.who ) } says #${ e.n } ${ audience( e ) }: ${ e.words ?? '(nudge)' }` );
			break;

		}
		case 'unsaid': push( e.tick, `${ clockOf( e.tick ) } ${ label( e.who ) } meant to say ${ audience( e ) }, nobody named in earshot: ${ e.words }` ); break;
		case 'voided': push( e.tick, `${ clockOf( e.tick ) } ${ label( e.who ) } (agent): what it thought is dropped, someone spoke to it meanwhile` ); break;
		case 'left': push( e.tick, `${ clockOf( e.tick ) } ${ label( e.who ) } stops talking and goes` ); break;
		case 'parted': {

			talks.push( { ended: when( e.tick ), who: e.of, lines: e.lines, how: e.how } );
			push( e.tick, `${ clockOf( e.tick ) } a talk of ${ e.of.map( label ).join( ', ' ) } ended after ${ e.lines } line${ e.lines === 1 ? '' : 's' }: ${ ENDED[ e.how ] }` );
			break;

		}
		case 'chose': flush( e.who ); push( e.tick, `${ clockOf( e.tick ) } ${ label( e.who ) } sets out: ${ activityId( e.does, e.args ) }` ); break;
		case 'finished': if ( e.outcome !== 'done' ) {

			flush( e.who );
			push( e.tick, `${ clockOf( e.tick ) } ${ label( e.who ) } ${ e.outcome === 'failed' ? 'could not' : 'left off' }: ${ activityId( e.does, e.args ) } (${ e.reason })` );

		}
			break;
		// (an answer that failed is told where it lands, and what grew old as it was told again; what was
		// taken, with its action)
		case 'unanswered': case 'gathered': case 'retold': break;
		case 'began': open( e.who, e.call, e.tick, false ); break;
		case 'outcome': ended( e ); break;
		case 'died': flush( e.who ); break;
		case 'state': push( e.tick, `${ clockOf( e.tick ) } ${ label( e.who ) } [state] ${ e.on ? 'became' : 'no longer' } ${ e.state }` ); break;
		default: {

			// a kind with no line here, which the record does not note either: as it is
			const { kind, tick, ...rest } = e;
			if ( ! RECORDED.has( kind ) || recordKind( kind ).own ) push( tick, `${ clockOf( tick ) } [event] ${ kind } ${ JSON.stringify( rest ) }` );

		}

	}

}

/** A call's outcome: it closes the action's line (an instant one opens and closes it at once), and
 * what it moved between bags is accounted. A refused call replaces nothing: beside an action under
 * way it is a line of its own. */
function ended( { who, tick, call, outcome, result, moved } ) {

	if ( outcome === 'refused' ) {

		bump( who, 'refused', tick );
		if ( spells.get( who )?.open ) push( tick, `${ clockOf( tick ) } ${ label( who ) }: ${ describe( call ) } refused: ${ result.reason }` );
		else {

			open( who, call, tick, true );
			close( who, result.reason, tick );

		}
		return;

	}
	if ( ! spells.get( who )?.open ) open( who, call, tick, false );
	close( who, outcome === 'interrupted' ? `interrupted: ${ result.reason }` : outcome === 'replaced' ? 'replaced' : outcomeOf( result ), tick );
	if ( moved ) for ( const [ id, items ] of Object.entries( moved ) ) account( id, items, id === who ? flowOf( call ) : 'received', tick );

}

// the conversations: runs of lines with no long silence between them, and who spoke in each
const conversations = [];
// the talks the rules held (sim/talk.ts), and how each ended
const talks = [], ENDED = { quiet: 'nobody said more', left: 'fewer than two were left', most: 'it had the most lines a talk has' };
/** whom words were said to, and who else heard them */
function audience( e ) {

	const to = e.all && e.who === 'player' ? 'to everyone' : e.all ? `to everyone near (${ e.to.map( label ).join( ', ' ) })` : `to ${ e.to.map( label ).join( ', ' ) || 'nobody' }`;
	const over = ( e.heard ?? [] ).filter( ( id ) => ! e.to.includes( id ) );
	return `${ to }${ over.length > 0 ? `, overheard by ${ over.map( label ).join( ', ' ) }` : '' }${ e.missed?.length ? `, missed by ${ e.missed.map( label ).join( ', ' ) }` : '' }`;

}

// every line said, and every one not said, in order (talk.md)
const spoken = [];

function talk( { who, tick } ) {

	let last = conversations.at( - 1 );
	if ( ! last || tick - last.to > CONVERSATION_GAP ) conversations.push( last = { from: tick, to: tick, lines: 0, who: new Set() } );
	last.to = tick;
	last.lines ++;
	last.who.add( who );

}

// ------------------------------------------------------------------ the agent

// every event (--thoughts); the question whose answer is being acted on, and the events that tell
// what the game did with it
const events = [];
let acting = null;
const DEEDS = new Set( [ 'chose', 'said', 'left', 'voided', 'planned', 'wrote', 'overran', 'retold', 'outcome' ] );
// what each question in flight was put as and took, by islander and line (the agent's `asked`)
const told = new Map();
let spent = 0, stopped = null;

const context = {
	note: ( id, text ) => push( sim.state.systems.clock.tick, `${ clockOf( sim.state.systems.clock.tick ) } ${ label( id ) } (agent): ${ text }` ),
	asked( id, line, details ) {

		const cost = details.usage ? costOf( details.model, details.usage ) : 0;
		spent += cost;
		told.set( `${ id } ${ line }`, { ...details, cost } );
		if ( spent > options.budget ) stopped ??= `the models have cost $${ spent.toFixed( 2 ) }, past the budget of $${ options.budget }`;

	},
	options: { ...options, out: undefined },
};

// --replay: the recorded questions, each islander's and line's in the order asked
const replayed = new Map();
let differs = null, recordedStop = null;
if ( options.replay ) {

	let lines;
	try {

		lines = readFileSync( options.replay, 'utf8' ).split( '\n' ).filter( Boolean ).map( ( l ) => JSON.parse( l ) );

	} catch ( error ) {

		fail( `cannot read the answers ${ options.replay }: ${ error.message }` );

	}
	recordedStop = lines.find( ( a ) => a.line === 'stopped' ) ?? null;
	lines.filter( ( a ) => a.line !== 'stopped' ).forEach( ( a, n ) => {

		const key = `${ a.who } ${ a.line }`;
		replayed.set( key, [ ...( replayed.get( key ) ?? [] ), { ...a, n } ] );

	} );
	for ( const list of replayed.values() ) list.sort( ( a, b ) => a.asked - b.asked || a.n - b.n );

}

/** The agent of a replay: the recorded answers, none where the record has no more. One whose minds
 * thought tells the oldest of a full memory again too, when and as far as the record says (without
 * `retell` the rules forget the oldest themselves: sim/senses.ts). */
const replaying = {
	choose: ( p, who ) => replaying.next( who, 'choice', p ),
	think: ( p, who ) => replaying.next( who, 'mind', p ),
	...( [ ...replayed.keys() ].some( ( key ) => key.endsWith( ' talk' ) ) ? { talk: ( p, who ) => replaying.next( who, 'talk', p ) } : {} ),
	...( [ ...replayed.keys() ].some( ( key ) => key.endsWith( ' mind' ) ) ? { retell( p, who ) {

		const next = replayed.get( `${ who } retell` )?.[ 0 ];
		if ( ! next || next.asked > sim.state.systems.clock.tick ) return null;
		return { ...next.old, text: replaying.next( who, 'retell', p ) };

	} } : {} ),
	next( who, line, p ) {

		const tick = sim.state.systems.clock.tick, a = replayed.get( `${ who } ${ line }` )?.shift();
		if ( ! a || a.asked !== tick || a.saw !== seen( p ) ) differs ??= `${ when( tick ) } ${ label( who ) }, ${ line }: ${ ! a ? 'asked once more than recorded' : a.asked !== tick ? `asked at ${ when( a.asked ) } then` : 'what they perceive is not what they perceived then' }`;
		if ( ! a || a.landed === null ) return Object.assign( new Promise( () => {} ), { never: true } );
		if ( a.details ) told.set( `${ who } ${ line }`, a.details );
		spent += a.details?.cost ?? 0;
		const answer = a.failed === undefined ? Promise.resolve( a.answer ) : Promise.reject( new Error( a.failed ) );
		return Object.assign( answer, { lands: Math.max( tick, a.landed ), order: a.n, took: a.ms } );

	},
};

/** A perception's mark: two alike have the same. */
const seen = ( perception ) => createHash( 'sha256' ).update( JSON.stringify( perception ) ).digest( 'hex' ).slice( 0, 16 );

async function loadAgent( spec ) {

	if ( spec === 'none' ) return null;
	if ( spec === 'standin' ) return new StandInAgent();
	if ( spec === 'replay' ) return replaying;
	if ( spec === 'brain' ) spec = fileURLToPath( new URL( 'brain-agent.mjs', import.meta.url ) );
	let module;
	try {

		module = await import( pathToFileURL( path.resolve( spec ) ).href );

	} catch ( error ) {

		fail( `cannot load the agent ${ spec }: ${ error.message }` );

	}
	const make = module.createAgent ?? module.default;
	const agent = typeof make === 'function' ? await make( context ) : make;
	if ( typeof agent?.choose !== 'function' ) fail( `${ spec } exports no agent: a createAgent or default function that returns one` );
	return agent;

}

const inner = await loadAgent( options.agent );
// answers on their way, in the order asked; every one that landed, and, of the same, what was
// perceived (--thoughts)
const pending = [], answers = [], thoughts = [];
const out = path.resolve( options.out ?? path.join( ROOT, 'artifacts', 'play', new Date().toISOString().replace( /[-:]/g, '' ).replace( /\..*/, '' ) ) );
mkdirSync( out, { recursive: true } );
const jsonl = ( list ) => list.map( ( x ) => JSON.stringify( x ) + '\n' ).join( '' );
// (an answer may have been paid for: each is kept as it lands, so a run cut off leaves them)
const answersFile = path.join( out, 'answers.jsonl' );
rmSync( answersFile, { force: true } );
let asked = 0, answered = 0, failed = 0, failures = 0, settled = 0;
/** What an islander perceives, less what --forbid keeps it from now; the first time a rule leaves
 * something out, the transcript notes it. */
const noted = new Set();
function allowed( perception, who ) {

	const tick = sim.state.systems.clock.tick;
	const rules = forbids.filter( ( f ) => ( f.who === 'all' || f.who === who ) && ( f.untilTick === null || tick < f.untilTick ) );
	if ( rules.length === 0 ) return perception;
	const keeps = ( c ) => rules.find( ( f ) => f.action === c.does || f.action === c.args.way || f.action === c.args.use );
	return { ...perception, can: perception.can.filter( ( c ) => {

		const rule = keeps( c );
		if ( rule && ! noted.has( `${ who } ${ rule.text }` ) ) {

			noted.add( `${ who } ${ rule.text }` );
			push( tick, `${ clockOf( tick ) } ${ label( who ) }: ${ c.id } forbidden (--forbid ${ rule.text }${ rule.untilTick === null ? '' : `, until ${ rule.until }` })` );

		}
		return ! rule;

	} ) };

}

/** A question put to the inner agent: its answer, held to its tick when it comes later. `more`: what
 * the recording keeps with it (what woke a mind; how far what is told again reaches). */
function put( who, about, perception, question, more = {} ) {

	asked ++;
	bump( who, 'thoughts', sim.state.systems.clock.tick );
	const answer = question();
	if ( ! ( answer instanceof Promise ) ) {

		if ( options.thoughts ) thoughts.push( { who, about, asked: when( sim.state.systems.clock.tick ), perception, answer } );
		return answer;

	}
	const tick = sim.state.systems.clock.tick, real = options.latency === 'real' && answer.lands === undefined;
	// (`due`: the tick it lands at, unknown while a real answer is on its way; `order`: which of two
	// due at one tick goes first)
	const entry = { who, about, more, asked: tick, saw: seen( perception ), began: performance.now(), due: answer.lands ?? ( real || answer.never ? null : tick + options.latency ), order: answer.order ?? asked, waits: real, answer, perception };
	// settled meanwhile (in real time) without counting as unhandled
	const land = () => {

		entry.ms = answer.took ?? Math.round( performance.now() - entry.began );
		entry.details = told.get( `${ who } ${ about }` );
		told.delete( `${ who } ${ about }` );
		if ( ! real ) return;
		entry.waits = false;
		entry.order = settled ++;
		entry.due = Math.max( sim.state.systems.clock.tick, tick + Math.ceil( entry.ms / 1000 * GAME_PER_REAL ) );

	};
	entry.settled = answer.then( land, land );
	const gate = new Promise( ( resolve, reject ) => {

		entry.resolve = resolve;
		entry.reject = reject;

	} );
	pending.push( entry );
	return gate;

}

// the agent in the islanders' slot: the inner agent, told only of what --forbid leaves, an
// asynchronous answer held to its tick (none with `--agent none`)
const agent = inner && {
	choose( perception, who ) {

		const p = allowed( perception, who );
		return put( who, 'choice', p, () => inner.choose( p, who ) );

	},
	...( inner.think ? { think( perception, who, why ) {

		const p = allowed( perception, who );
		return put( who, 'mind', p, () => inner.think( p, who, why ), { why: [ ...why ] } );

	} } : {} ),
	...( inner.talk ? { talk( perception, who, inTalk ) {

		return put( who, 'talk', allowed( perception, who ), () => inner.talk( perception, who, inTalk ), { inTalk } );

	} } : {} ),
	...( inner.retell ? { retell( perception, who ) {

		const told = inner.retell( perception, who );
		if ( ! told ) return null;
		const { text, ...old } = told;
		return { ...old, text: put( who, 'retell', perception, () => text, { old } ) };

	} } : {} ),
};
// what happened, heard from the start: the islanders the game starts with land as it is installed
session.listen( onEvent );
session.install( sim );
session.setAgent( agent );

/** The answers due by now: wait for each answer, then let it act on the body at this tick. */
async function answerDue() {

	for ( ;; ) {

		const tick = sim.state.systems.clock.tick, due = pending.filter( ( x ) => x.due !== null && x.due <= tick ).sort( ( a, b ) => a.due - b.due || a.order - b.order );
		if ( due.length === 0 || failures >= MAX_FAILURES ) return;
		const entry = due[ 0 ], span = `${ clockOf( entry.asked ) }–${ clockOf( tick ) }`;
		pending.splice( pending.indexOf( entry ), 1 );
		await entry.settled;
		// what came of the events before it is heard first, so what it brings about is told apart
		session.look();
		const landed = acting = { who: entry.who, line: entry.about, ...entry.more, asked: entry.asked, landed: tick, at: when( entry.asked ), ms: entry.ms, saw: entry.saw, details: entry.details, did: [] };
		try {

			const answer = await entry.answer;
			answered ++;
			failures = 0;
			landed.answer = answer;
			push( entry.asked, `${ span } ${ label( entry.who ) } ${ entry.about } → ${ Array.isArray( answer ) ? answer.map( describe ).join( '; ' ) || 'nothing' : JSON.stringify( answer ) }` );
			if ( options.thoughts ) thoughts.push( { who: entry.who, about: entry.about, asked: when( entry.asked ), answered: when( tick ), perception: entry.perception, answer } );
			entry.resolve( answer );

		} catch ( error ) {

			failed ++;
			failures ++;
			landed.failed = String( error?.message ?? error );
			if ( error?.permanent ) stopped ??= landed.failed;
			push( entry.asked, `${ span } ${ label( entry.who ) } ${ entry.about } failed: ${ landed.failed }` );
			if ( options.thoughts ) thoughts.push( { who: entry.who, about: entry.about, asked: when( entry.asked ), answered: when( tick ), perception: entry.perception, failed: landed.failed } );
			entry.reject( error );

		}
		// the simulation's continuation acts on the body before the world steps on
		await new Promise( ( resolve ) => setImmediate( resolve ) );
		session.look();
		acting = null;
		answers.push( landed );
		appendFileSync( answersFile, jsonl( [ landed ] ) );

	}

}

/** The questions whose answers never landed (asked anew after a reload, or under way at the end). */
function unlanded() {

	for ( const { who, about, more, asked: at, saw, details } of pending ) answers.push( { who, line: about, ...more, asked: at, landed: null, at: when( at ), saw, ...( details ? { details } : {} ) } );

}

/** While real answers are on their way, the world goes no faster than the page's: until the next
 * tick's time has come for each of them, or one has landed. */
async function keepPace() {

	for ( ;; ) {

		const waiting = pending.filter( ( x ) => x.waits );
		if ( waiting.length === 0 ) return;
		const early = Math.max( ...waiting.map( ( x ) => ( sim.state.systems.clock.tick + 1 - x.asked ) / GAME_PER_REAL * 1000 - ( performance.now() - x.began ) ) );
		if ( early <= 0 ) return;
		await Promise.race( [ ...waiting.map( ( x ) => x.settled ), new Promise( ( resolve ) => setTimeout( resolve, early ) ) ] );

	}

}

// ------------------------------------------------------------------ the start

// the player's, as from the build bar (Session.place)
for ( const spec of options.place ) {

	const refusal = spec.at ? session.place( spec.kind, spec.at.x, spec.at.z ) : placeAnywhere( spec.kind );
	if ( refusal ) fail( `--place ${ spec.text }: ${ refusal }` );
	const b = sim.state.buildings.at( - 1 ), kind = buildingKind( spec.kind );
	if ( spec.built ) {

		// as it always stood: nobody remembers it being asked for
		b.worked = { ...kind.work };
		if ( kind.runs ) b.stored = Math.min( kind.runs.most, spec.stored );
		for ( const v of sim.state.villagers ) v.recent = v.recent.filter( ( r ) => r.event.building !== b.id );

	}
	push( 0, `${ clockOf( 0 ) } [start] ${ b.id } ${ spec.built ? 'stands' : 'placed' } at ${ b.x.toFixed( 2 ) }, ${ b.z.toFixed( 2 ) }` );

}

/** A blueprint at the first open ground that takes it, outward from the island's middle; null when
 * placed, else why not. */
function placeAnywhere( kind ) {

	const grid = sim.grid, cells = [];
	for ( let k = 0; k < grid.open.length; k ++ ) if ( grid.region[ k ] === grid.main ) cells.push( k );
	cells.sort( ( a, b ) => Math.hypot( grid.centreX( a ), grid.centreZ( a ) ) - Math.hypot( grid.centreX( b ), grid.centreZ( b ) ) || a - b );
	for ( const k of cells ) if ( session.place( kind, grid.centreX( k ), grid.centreZ( k ) ) === null ) return null;
	return `no open ground takes a ${ kind }`;

}

// ------------------------------------------------------------------ the run

const timeline = [];
const end = Math.round( options.days * SECONDS_PER_GAME_DAY );
let line = 0, acted = 0, recorded = 0, ok = true;

/** A body's numbers by their key's path (`needs.satiety`, `health`, `attributes.strength`), from
 * its declared keys (sim/body.ts): what a story's curves and the timeline show. */
function numbersOf( v ) {

	const out = {};
	const walk = ( at, value ) => {

		if ( typeof value === 'number' ) out[ at ] = value;
		else if ( value && typeof value === 'object' && ! Array.isArray( value ) ) for ( const [ k, x ] of Object.entries( value ) ) walk( `${ at }.${ k }`, x );

	};
	for ( const { id } of bodyKeys() ) if ( ! MINDS.has( id ) ) walk( id, v[ id ] );
	out.load = weightOf( v.bag );
	out.loadLimit = sim.loadLimit( v );
	out.walk = sim.walkSpeed( v ) / WALK_SPEED;
	return out;

}

const statesText = ( v ) => sim.statesOf( v ).map( ( s ) => s.id ).join( ', ' );
const roundAll = ( o, digits ) => Object.fromEntries( Object.entries( o ).map( ( [ k, x ] ) => [ k, round( x, digits ) ] ) );

/** Every hour: the air and each islander's body (timeline.json); every six, the body in the
 * transcript. */
function sample() {

	const tick = sim.state.systems.clock.tick;
	timeline.push( { tick, day: dayAt( tick ), time: clockOf( tick ), islanders: sim.state.villagers.map( ( v ) => ( {
		id: v.id, x: round( v.pos.x, 2 ), z: round( v.pos.z, 2 ), air: round( airAt( sim, v.pos ), 2 ), body: roundAll( numbersOf( v ), 2 ),
		states: sim.statesOf( v ).map( ( s ) => s.id ), abilities: Object.fromEntries( ABILITIES.map( ( a ) => [ a, round( sim.ability( v, a ), 3 ) ] ) ),
		bag: { ...v.bag }, activity: v.activity && activityId( v.activity.does, v.activity.args ), doing: v.action ? describe( v.action.call ) : v.path ? 'walk' : sim.thinking( v.id ) ? 'thinking' : null,
	} ) ) } );
	if ( ( options.hour * HOUR + tick ) % ( 6 * HOUR ) !== 0 ) return;
	const bodies = sim.state.villagers.map( ( v ) => {

		const bag = Object.entries( v.bag ).map( ( [ item, n ] ) => `${ item } ${ n }` ).join( ', ' ), states = statesText( v );
		const needs = Object.entries( v.needs ).map( ( [ k, x ] ) => `${ k } ${ Math.round( x ) }` ).join( ', ' );
		const load = weightOf( v.bag ) > 0 ? `, carries ${ round( weightOf( v.bag ), 1 ) } of ${ round( sim.loadLimit( v ), 1 ) } kg` : '';
		return `${ label( v.id ) } ${ needs }, health ${ Math.round( v.health ) }, ${ v.temperature.toFixed( 1 ) } °C, walks ${ ( sim.walkSpeed( v ) / WALK_SPEED * 100 ).toFixed( 0 ) } %${ load }${ states ? ` [${ states }]` : '' }${ bag ? ` (${ bag })` : '' }`;

	} );
	const air = sim.state.villagers.length ? ` air ${ airAt( sim, sim.state.villagers[ 0 ].pos ).toFixed( 1 ) } °C ·` : '';
	push( tick, `${ clockOf( tick ) } [body]${ air } ${ bodies.join( ' · ' ) }` );

}

// curves.json: every CURVE_MINUTES, the air and each islander's numbers; their states as spans
const curves = { minutes: CURVE_MINUTES, t: [], air: [], islanders: {} };
function curvePoint() {

	const tick = sim.state.systems.clock.tick;
	curves.t.push( round( tick / HOUR, 3 ) );
	const n = curves.t.length - 1;
	curves.air.push( round( airAt( sim, sim.state.villagers[ 0 ]?.pos ?? { x: 0, z: 0 } ), 2 ) );
	for ( const v of sim.state.villagers ) {

		const c = curves.islanders[ v.id ] ??= { name: label( v.id ), from: n, series: {}, states: [] };
		for ( const [ k, x ] of Object.entries( numbersOf( v ) ) ) ( c.series[ k ] ??= Array( n - c.from ).fill( null ) ).push( round( x, 2 ) );
		for ( const s of sim.statesOf( v ) ) {

			const last = c.states.findLast( ( r ) => r.state === s.id );
			if ( last && last.to === n - 1 ) last.to = n;
			else c.states.push( { state: s.id, from: n, to: n } );

		}

	}

}

function round( x, digits ) {

	return Number( x.toFixed( digits ) );

}

// the record's namer, as the interface's (ui/Shared.ts): islanders by name, buildings by the
// build bar's row for their kind
const naming = { person: label, building: ( kind ) => BUILDINGS.find( ( r ) => r.kind === kind )?.name ?? kind };

/** The record's new entries as transcript lines, each as the record's page writes it (the kind's
 * row in ui/data/record.ts, a kind without one its default row); the building an entry is about by its
 * id. Words: the player's to whom (ui/Record.ts), an islander's come from its `say`. */
function readRecord() {

	for ( ; recorded < record.entries.length; recorded ++ ) {

		const e = record.entries[ recorded ], row = recordKind( e.kind );
		// (what only an islander's own page shows has a line of its own here: the events')
		if ( row.own ) continue;
		let text;
		if ( ! row.words ) text = row.deed( e, naming, false ) + ( e.subject ? ` (${ e.subject })` : '' );
		else if ( e.who === 'player' ) {

			const to = e.to === 'all' ? t( 'record.toAll' ) : t( 'record.toSome', { names: e.to.map( label ).join( t( 'list.and' ) ) } );
			text = `${ t( 'record.you', { to } ) }: ${ e.text }`;

		}
		if ( text ) push( e.tick, `${ clockOf( e.tick ) } [record] ${ text }` );

	}

}

readRecord();
sample();
curvePoint();
let lastDay = dayAt( 0 );
for ( ;; ) {

	// between frames: a reload due, the leader's lines and the player's commands due, the answers due
	while ( reloads.length && reloads[ 0 ] <= sim.state.systems.clock.tick ) {

		reloads.shift();
		const back = session.read( session.save( VERSION ) );
		if ( ! back ) fail( `the game saved at ${ when( sim.state.systems.clock.tick ) } could not be read back` );
		session.install( back.sim, back.record );
		// (an answer on its way is not saved: the question is put again)
		unlanded();
		pending.length = 0;
		// what the save does not hold: the air fixed for a story
		back.sim.airOverride = sim.airOverride;
		sim = back.sim;
		push( sim.state.systems.clock.tick, `${ clockOf( sim.state.systems.clock.tick ) } [reload] the game saved and read back` );

	}
	while ( line < script.length && script[ line ].tick <= sim.state.systems.clock.tick ) {

		const { words, to } = script[ line ++ ], refused = words === undefined ? session.nudge( to ) : session.speak( words, to );
		if ( refused ) fail( `the leader's line at ${ when( sim.state.systems.clock.tick ) } was refused: ${ refused }` );

	}
	while ( acted < acts.length && acts[ acted ].tick <= sim.state.systems.clock.tick ) {

		const { who, calls, place, x, z, mark, action, unmark } = acts[ acted ++ ];
		if ( mark !== undefined || unmark !== undefined ) {

			const refused = mark !== undefined ? session.mark( mark, action ) : session.unmark( unmark );
			push( sim.state.systems.clock.tick, `${ clockOf( sim.state.systems.clock.tick ) } [player] ${ mark !== undefined ? `mark ${ mark }${ action ? ` to ${ action }` : '' }` : `unmark ${ unmark }` }: ${ refused ?? 'done' }` );
			continue;

		}
		if ( place !== undefined ) {

			const refused = x === undefined ? placeAnywhere( place ) : session.place( place, x, z ), b = sim.state.buildings.at( - 1 );
			push( sim.state.systems.clock.tick, `${ clockOf( sim.state.systems.clock.tick ) } [player] place ${ place } at ${ refused ? `${ x }, ${ z }` : `${ b.x.toFixed( 2 ) }, ${ b.z.toFixed( 2 ) }` }: ${ refused ?? 'placed' }` );
			continue;

		}
		push( sim.state.systems.clock.tick, `${ clockOf( sim.state.systems.clock.tick ) } [player] ${ label( who ) }: ${ calls.map( describe ).join( ', ' ) }` );
		session.act( who, calls );

	}
	readRecord();
	if ( pending.length ) await answerDue();
	if ( failures >= MAX_FAILURES ) {

		ok = false;
		console.error( `play-game: the agent failed ${ failures } times in a row at ${ when( sim.state.systems.clock.tick ) }: the run stops` );
		break;

	}
	// (a recorded run that was stopped stops where it was)
	if ( recordedStop && sim.state.systems.clock.tick >= recordedStop.at ) stopped ??= recordedStop.reason;
	if ( stopped ) {

		ok = false;
		console.error( `play-game: ${ stopped } at ${ when( sim.state.systems.clock.tick ) }: the run stops` );
		break;

	}
	if ( sim.state.systems.clock.tick >= end ) break;
	if ( options.latency === 'real' ) await keepPace();
	// (one that has landed in the past of this tick lands now)
	if ( pending.some( ( x ) => x.due !== null && x.due <= sim.state.systems.clock.tick ) ) continue;
	// a frame of one tick (a real second at a day of as many): the tick, the look
	session.advance( 1, SECONDS_PER_GAME_DAY );
	session.look();
	const tick = sim.state.systems.clock.tick;
	for ( const v of sim.state.villagers ) {

		// the walking speed each starts with, once the first tick has found its states
		const p = people.get( v.id );
		if ( p && p.walk === null ) p.walk = { metresPerGameSecond: round( sim.walkSpeed( v ), 5 ), ability: round( sim.ability( v, 'walk' ), 3 ) };
		const kind = activity( v );
		for ( const s of statsOf( v.id, dayAt( tick ) ) ) {

			s.ticks[ kind ] = ( s.ticks[ kind ] ?? 0 ) + 1;
			for ( const [ need, value ] of Object.entries( v.needs ) ) {

				const n = s.needs[ need ] ??= { min: Infinity, max: - Infinity, sum: 0 };
				n.min = Math.min( n.min, value );
				n.max = Math.max( n.max, value );
				n.sum += value;

			}
			s.samples ++;

		}

	}
	readRecord();
	if ( tick % HOUR === 0 ) sample();
	if ( tick % ( CURVE_MINUTES * 60 ) === 0 ) curvePoint();
	if ( dayAt( tick ) !== lastDay ) {

		console.log( `day ${ lastDay } played` );
		lastDay = dayAt( tick );

	}

}
// what is under way at the end runs to the end
for ( const [ id, s ] of [ ...spells ] ) {

	if ( s.open ) s.end = sim.state.systems.clock.tick;
	flush( id );

}
readRecord();

// ------------------------------------------------------------------ outputs

unlanded();

const share = ( s ) => {

	const all = Object.values( s.ticks ).reduce( ( a, b ) => a + b, 0 ) || 1;
	return Object.fromEntries( Object.entries( s.ticks ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] || ( a[ 0 ] < b[ 0 ] ? - 1 : 1 ) ).map( ( [ k, n ] ) => [ k, round( n / all, 3 ) ] ) );

};
const shareText = ( s ) => Object.entries( share( s ) ).filter( ( [ , x ] ) => x >= 0.01 ).map( ( [ k, x ] ) => `${ k } ${ Math.round( x * 100 ) } %` ).join( ', ' );
// each need's lowest, mean and highest; each item's flows by call, gains first
const needsOf = ( s ) => Object.fromEntries( Object.entries( s.needs ).map( ( [ k, n ] ) => [ k, { min: round( n.min, 1 ), mean: round( n.sum / s.samples, 1 ), max: round( n.max, 1 ) } ] ) );
const needsText = ( s, mean = false ) => Object.entries( s.needs ).map( ( [ k, n ] ) => `${ k } ${ Math.round( n.min ) }–${ Math.round( n.max ) }${ mean ? ` (mean ${ Math.round( n.sum / s.samples ) })` : '' }` ).join( ', ' );
const flowsText = ( s ) => Object.entries( s.items ).map( ( [ item, flows ] ) => `${ item } ${ Object.entries( flows ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ f, n ] ) => `${ n > 0 ? '+' : '' }${ n } ${ f }` ).join( ', ' ) }` ).join( '; ' ) || 'no items';
const entryAt = ( kind, subject ) => {

	const e = record.entries.find( ( r ) => r.kind === kind && r.subject === subject );
	return e ? when( e.tick ) : null;

};
const kinds = {};
for ( const e of record.entries ) kinds[ e.kind ] = ( kinds[ e.kind ] ?? 0 ) + 1;
const islanders = [ ...people.values() ].map( ( p ) => {

	const s = totals.get( p.id ) ?? blank(), v = sim.villager( p.id ), dead = sim.state.systems.life.dead.find( ( d ) => d.id === p.id );
	return {
		id: p.id, name: p.name, sex: p.sex, ageAtStart: p.age, alive: Boolean( v ),
		died: dead ? when( dead.died ) : null, cause: dead?.cause ?? null,
		attributes: p.attributes, walkAtStart: p.walk,
		time: share( s ),
		needs: needsOf( s ),
		items: s.items,
		bag: v ? { ...v.bag } : null,
		mind: v ? v.mind : null,
		thoughts: s.thoughts, refused: s.refused,
	};

} );
const buildings = sim.state.buildings.map( ( b ) => ( { id: b.id, kind: b.kind, x: round( b.x, 2 ), z: round( b.z, 2 ), placed: entryAt( 'placed', b.id ), built: entryAt( 'built', b.id ), progress: round( progressOf( b ), 3 ), items: { ...b.items }, ...( buildingKind( b.kind ).runs ? { stored: round( b.stored ?? 0, 2 ), supply: buildingKind( b.kind ).runs.supply } : {} ) } ) );
/** How many choices came to nothing: the thing chosen could no longer be done. */
const unheeded = ( list ) => list.filter( ( a ) => a.line === 'choice' && a.answer?.id !== undefined && a.did.some( ( e ) => e.kind === 'outcome' && e.outcome === 'refused' ) ).length;

/** What the brain did and cost: the questions and what woke the minds, by islander; how many lines
 * each conversation ran to; tokens and dollars by model, and dollars by game day. */
function brainSummary() {

	const of = ( list, key ) => list.reduce( ( all, x ) => ( { ...all, [ key( x ) ]: ( all[ key( x ) ] ?? 0 ) + 1 } ), {} );
	const byIslander = {}, models = {}, dollars = {};
	for ( const id of people.keys() ) {

		const own = answers.filter( ( a ) => a.who === id && a.landed !== null ), minds = own.filter( ( a ) => a.line === 'mind' );
		byIslander[ id ] = { name: label( id ), choices: own.filter( ( a ) => a.line === 'choice' ).length, minds: minds.length, beats: own.filter( ( a ) => a.line === 'talk' ).length, retold: own.filter( ( a ) => a.line === 'retell' ).length, why: of( minds.flatMap( ( a ) => a.why ?? [] ), ( w ) => w ), refused: own.flatMap( ( a ) => a.did ).filter( ( e ) => e.kind === 'outcome' ).length, unheeded: unheeded( own ), failed: own.filter( ( a ) => a.failed !== undefined ).length };

	}
	for ( const { details, asked: at } of answers ) if ( details?.usage ) {

		const m = models[ details.model ] ??= { calls: 0, input: 0, cached: 0, stored: 0, output: 0, dollars: 0 };
		m.calls ++;
		for ( const k in details.usage ) m[ k ] += details.usage[ k ];
		m.dollars += details.cost;
		dollars[ dayAt( at ) ] = ( dollars[ dayAt( at ) ] ?? 0 ) + details.cost;

	}
	for ( const m of Object.values( models ) ) m.dollars = round( m.dollars, 5 );
	return {
		islanders: byIslander, models, dollars: round( spent, 5 ), dollarsByDay: Object.fromEntries( Object.entries( dollars ).map( ( [ d, x ] ) => [ d, round( x, 5 ) ] ) ),
		conversations: conversations.filter( ( c ) => c.who.size > 1 ).map( ( c ) => ( { from: when( c.from ), to: when( c.to ), lines: c.lines, who: [ ...c.who ] } ) ),
		talks,
		spokenAlone: conversations.filter( ( c ) => c.who.size === 1 ).reduce( ( n, c ) => n + c.lines, 0 ),
	};

}

const summary = {
	options: context.options,
	end: when( sim.state.systems.clock.tick ),
	completed: ok,
	population: sim.population(),
	islanders,
	deaths: sim.state.systems.life.dead.map( ( d ) => ( { id: d.id, name: d.name, at: when( d.died ), age: Math.floor( ( d.died - d.born ) / SECONDS_PER_GAME_DAY ), cause: d.cause } ) ),
	buildings,
	stock: stockOf( sim.state ),
	ground: sim.state.piles.map( ( p ) => ( { id: p.id, x: round( p.x, 2 ), z: round( p.z, 2 ), items: { ...p.items } } ) ),
	thoughts: { asked, answered, failed, inFlight: pending.length },
	record: kinds,
	...( answers.length > 0 ? { brain: brainSummary() } : {} ),
};
writeFileSync( path.join( out, 'summary.json' ), JSON.stringify( summary, null, '\t' ) + '\n' );
writeFileSync( path.join( out, 'timeline.json' ), JSON.stringify( { start: { seed: options.seed, hour: options.hour }, hours: timeline } ) + '\n' );
writeFileSync( path.join( out, 'record.json' ), JSON.stringify( record.save(), null, '\t' ) + '\n' );
writeFileSync( path.join( out, 'curves.json' ), JSON.stringify( { options: context.options, ...curves } ) + '\n' );
// (every line said, and not said, in order)
writeFileSync( path.join( out, 'talk.md' ), spoken.map( ( e ) => e.kind === 'said' ? `- ${ clockOf( e.tick ) } ${ label( e.who ) } ${ audience( e ) }: ${ e.words ?? '(nudge)' }` : `- ${ clockOf( e.tick ) } ${ label( e.who ) } (not said: nobody named in earshot) ${ audience( e ) }: ${ e.words }` ).join( '\n' ) + '\n' );
if ( answers.length > 0 ) writeFileSync( answersFile, jsonl( stopped ? [ ...answers, { line: 'stopped', at: sim.state.systems.clock.tick, reason: stopped } ] : answers ) );
if ( options.thoughts ) {

	writeFileSync( path.join( out, 'thoughts.jsonl' ), jsonl( thoughts ) );
	writeFileSync( path.join( out, 'events.jsonl' ), jsonl( events ) );

}

// the transcript, day by day
const command = [ 'node tools/game/play-game.mjs', `--days ${ options.days }`, `--seed ${ options.seed }`, `--hour ${ options.hour }`,
	options.population ? `--population ${ options.population }` : '', ...options.body.map( ( b ) => `--body "${ b.text }"` ),
	options.air === null ? '' : `--air ${ options.air }`, ...options.forbid.map( ( f ) => `--forbid "${ f.text }"` ), ...options.place.map( ( p ) => `--place ${ p.text }` ),
	...options.item.map( ( i ) => `--item ${ i.id }:${ i.weight }` ),
	options.script ? `--script ${ options.script }` : '', options.act ? `--act ${ options.act }` : '', ...options.reload.map( ( r ) => `--reload "${ r }"` ), options.replay ? `--replay ${ options.replay }` : `--agent ${ options.agent }`, `--latency ${ options.latency }`, ...Object.entries( options.model ).map( ( [ who, m ] ) => `--model ${ who === 'all' ? '' : `${ who }=` }${ m }` ) ].filter( Boolean ).join( ' ' );
const md = [
	`# Play: ${ options.days } game day${ options.days === 1 ? '' : 's' }, seed ${ options.seed }, ${ options.agent === 'standin' ? 'the stand-in agent' : `agent ${ options.agent }` }`,
	'',
	`\`${ command }\``,
	'',
	`Islanders: ${ [ ...people.values() ].map( ( p ) => `${ label( p.id ) } (${ p.id }, ${ p.sex === 'male' ? 'man' : 'woman' }, ${ p.age }; ${ Object.entries( p.attributes ).map( ( [ k, x ] ) => `${ k } ${ x }` ).join( ', ' ) }; walks ${ p.walk ? `${ Math.round( p.walk.ability * 100 ) } %` : '?' })` ).join( ', ' ) }.`,
	'',
	'Lines: `[record]` the record\'s entries (日志); `[body]` every six game hours, the air\'s temperature and each islander\'s needs, health, body temperature, walking ability, states and bag; `[state]` a state starting or ending; the other lines are the islanders\' actions from start to end, consecutive alike ones merged (×n) with their outcomes, their words (`says`) and, for an asynchronous agent, its thoughts from asked to answered.',
];
lines.sort( ( a, b ) => a.tick - b.tick || a.seq - b.seq );
const lastShown = Math.max( dayAt( Math.max( sim.state.systems.clock.tick - 1, 0 ) ), lines.length ? dayAt( lines.at( - 1 ).tick ) : 0 );
const dayRow = ( id, s ) => `| ${ label( id ) } | ${ needsText( s ) } | ${ flowsText( s ) } | ${ shareText( s ) } |`;
let at = 0;
for ( let day = dayAt( 0 ); day <= lastShown; day ++ ) {

	md.push( '', `## Day ${ day }`, '' );
	for ( ; at < lines.length && dayAt( lines[ at ].tick ) <= day; at ++ ) md.push( `- ${ lines[ at ].text }` );
	const today = days.get( day );
	if ( ! today ) continue;
	md.push( '', '| islander | needs, lowest–highest | items, by the call that moved them | time |', '|---|---|---|---|' );
	for ( const id of people.keys() ) if ( today.has( id ) ) md.push( dayRow( id, today.get( id ) ) );

}
md.push( '', '## At the end', '', `${ when( sim.state.systems.clock.tick ) }: ${ sim.population() } islanders. Stock: ${ JSON.stringify( summary.stock ) }. On the ground: ${ summary.ground.length ? summary.ground.map( ( p ) => `${ p.id } ${ JSON.stringify( p.items ) }` ).join( ', ' ) : 'nothing' }.` );
for ( const b of buildings ) md.push( `- ${ b.id }: placed ${ b.placed ?? 'before the record' }, ${ b.built ? `built ${ b.built }` : `${ Math.round( b.progress * 100 ) } % built` }, holds ${ JSON.stringify( b.items ) }${ b.supply ? ` and ${ b.stored } ${ b.supply }` : '' }` );
writeFileSync( path.join( out, 'transcript.md' ), md.join( '\n' ) + '\n' );

// ------------------------------------------------------------------ stdout

const rel = path.relative( process.cwd(), out ).startsWith( '..' ) ? out : path.relative( process.cwd(), out ) || '.';
console.log( `play-game: ${ summary.end }, ${ sim.population() } islanders, ${ ( ( performance.now() - realStart ) / 1000 ).toFixed( 1 ) } s -> ${ rel }/` );
for ( const p of islanders ) {

	const s = totals.get( p.id ) ?? blank();
	console.log( `  ${ label( p.id ) } ${ p.id }${ p.alive ? '' : ` (died ${ p.died }, ${ p.cause })` }: ${ shareText( s ) }; ${ needsText( s, true ) }; ${ flowsText( s ) }` );

}
console.log( `  deaths: ${ summary.deaths.length ? summary.deaths.map( ( d ) => `${ d.name } ${ d.at } (${ d.cause })` ).join( ', ' ) : 'none' }; stock ${ JSON.stringify( summary.stock ) }; buildings: ${ buildings.length ? buildings.map( ( b ) => `${ b.id } ${ b.built ? `built ${ b.built }` : `${ Math.round( b.progress * 100 ) } %` }` ).join( ', ' ) : 'none' }${ asked && pending.length + answered + failed ? `; thoughts answered ${ answered }, failed ${ failed }` : '' }` );
if ( summary.brain ) console.log( `  models: $${ summary.brain.dollars } (${ Object.entries( summary.brain.models ).map( ( [ m, x ] ) => `${ m } ×${ x.calls }, $${ x.dollars }` ).join( '; ' ) }); ${ summary.brain.conversations.length } conversations` );
if ( options.replay ) console.log( differs ? `  the replay first differs at ${ differs }` : '  the replay asked every question as it was recorded' );
process.exit( ok ? 0 : 1 );
