import { contentOf } from '../sim/activities.ts';
import type { Choice } from '../sim/activities.ts';
import type { Perception, RecentEvent, SeenPlace, ToolCall } from '../sim/agent.ts';
import { ATTRIBUTES } from '../sim/attributes.ts';
import { timeOf } from '../sim/clock.ts';
import type { GameTime } from '../sim/clock.ts';
import { GROUND, carried, roomFor } from '../sim/content/carrying.ts';
import type { Named, SimEvent } from '../sim/events.ts';
import { NEED_GRADES, buildingKind, itemKinds, needs, yieldOf, yieldsOf } from '../sim/registry.ts';
import type { Items, Member } from '../sim/types.ts';
import { activitySentence } from '../ui/data/activities.ts';
import type { Naming } from '../ui/data/activities.ts';
import { wordsIn } from '../ui/i18n/catalogue.ts';
import type { Words } from '../ui/i18n/catalogue.ts';
import { SOURCE_LOCALE, matchLocale } from '../ui/i18n/locales.ts';
import type { Reading } from './Brain.ts';
import { parseModel } from './Waking.ts';
import type { ToolText } from './Waking.ts';

// What an islander reads, in his own words: what he perceives put into the first person, both ways.
//
// What the body and the brain read (Brain.ts Reading), put together from what one islander perceives
// (sim/agent.ts) and the catalogue's words (its `islander` part), in the language the game's
// islanders think in; and what the brain answers, put back into the game's ids. No wording is here,
// only which words when.
//
// He speaks as what he reads speaks, so every sentence is one he could say aloud: the catalogue has
// a whole sentence for each case, each language its own, never pieces joined with commas. What
// nobody says aloud (a name, an age, how hungry, what is in the hands) is a row of data with its
// label. The one sentence put together here is what his body is good and bad at (`build`), which
// has too many cases to be written out. Everything is the islander's own voice: "I", never "you are
// an islander" (after OpenLife, Masumori et al. 2026, arXiv 2606.31046, whose agents read files
// they wrote themselves, with the assistant's framing taken away). Nothing tells him how to speak,
// what he is a part of or what to do.
//
// - The brain reads six things under their titles, and nothing before them: his memory, what he
//   perceives now, what he can do now, himself, his dream, today's plan; then what has just
//   happened (`news`), left out when nothing has. They stand from what stays the same to what
//   changes most, so a vendor keeps the beginning (Models.ts): the memory only grows, a line a
//   block (`kept`), and the rest is new each time (`prompt`). A thing with nothing in it says so.
// - The memory goes up to what he had read when he last thought, and `news` is what came since
//   (events.ts `thought`, `unread`), so a thought reads what the last one did not. What he did in a
//   thought (his words) belongs to the memory with it. Each thought's news joins the memory as it
//   was read: his own steps told as one line (LINE_STEPS) are never told together across a thought.
// - Every model reads the same words. Where one vendor's models go wrong for want of a word in a
//   tool, the catalogue has that word for them alone (`islander.toolOf.<vendor>`, by the names of
//   `islander.tool`), read in place of everyone's; no line here knows a model.
// - The body reads today's plan, all that happened since that plan was made, in the memory's own
//   sentences, and what he perceives now, word for word the brain's; and one question (Brain.ts),
//   with every action he can do now by name, going on with the one in hand, or thinking it over.
//   Two lines are the body's alone: that he thought it over, and whether the plan came out new.
// - What can be counted by eye is told in numbers; what a person only feels, or judges roughly (how
//   heavy, how full, how much longer) is told in words, by grades (`HEAVY`, `ROOM`, `FULL`), never
//   in kilograms.
// - What his body is good and bad at (`build`) is told from his attributes as they are now, first
//   among how he sees himself; it is no part of what he wrote there, so his tools never reach it,
//   and it changes as he ages.
// - The player is told of on every page, by name, and never as he or she: the game does not know.
//   The player is not among those near him, nor among those who hear him.
// - Every line of what happened carries its fixed time (day and minute), never "just now", and
//   names its places as they were told apart when it happened (events.ts `names`), so what he read
//   before reads the same once a site is built or another of its kind is placed.
// - What others did in sight with what is everyone's (a store, a fire, a site, a hand-over) is among
//   what happened, with its numbers.
// - A call of a tool there is none of, and what the brain writes beside its tools, are as if they
//   had never been: neither reaches the game, and nobody is told.

/** what an islander's own act in a thought is, that belongs with it (see the header): all that its
 * mind's tools leave among what it remembers, what came to nothing too */
const OWN_ACTS: ReadonlySet<SimEvent[ 'kind' ]> = new Set( [ 'said', 'unsaid', 'planned', 'overran' ] );
/** the steps of one's own that one line of what happened tells at most */
const LINE_STEPS = 6;
/** the hours each part of the day begins at */
const HOURS = [ [ 19, 'evening' ], [ 17, 'dusk' ], [ 14, 'afternoon' ], [ 11, 'noon' ], [ 7, 'morning' ], [ 5, 'dawn' ], [ 0, 'night' ] ] as const;
/** the least an attribute is for each grade told of it; between them it is ordinary, and unsaid
 * (an ordinary adult's is 50, and people differ by about 10; first values) */
const GRADES = [ [ 65, 'most' ], [ 55, 'more' ], [ 46, '' ], [ 36, 'less' ], [ - Infinity, 'least' ] ] as const;
/** the attributes in the order he tells of them */
const TOLD: readonly ( typeof ATTRIBUTES[ number ] )[] = [ 'strength', 'constitution', 'athletics', 'dexterity' ];
/** how heavy what he carries is, by its share of what he can carry (first values) */
const HEAVY = [ [ 0.25, 'light' ], [ 0.5, 'easy' ], [ 0.75, 'heavy' ], [ Infinity, 'most' ] ] as const;
/** how many more of what he carries he could, in the words he has for it, by the most each covers */
const ROOM = [ [ 0, 'none' ], [ 2, 'couple' ], [ 5, 'few' ], [ 9, 'several' ], [ 19, 'ten' ], [ Infinity, 'lots' ] ] as const;
/** how full a store is, by the share of it used (first values) */
const FULL = [ [ 0.5, 'plenty' ], [ 0.75, 'half' ], [ Infinity, 'nearly' ] ] as const;
/** health (of 100) below which he feels it */
const HEALTH = [ [ 25, 'dying' ], [ 50, 'ill' ], [ 80, 'poor' ], [ Infinity, 'fine' ] ] as const;
/** the option ids the body may answer with beside its actions */
export const GO_ON = 'go on', THINK = 'think';
/** what the rules' reasons come to, for one who feels them and does not read them */
const WHY: readonly ( readonly [ RegExp, string ] )[] = [
	[ /no way|get there|nothing to go to/, 'way' ], [ /too heavy|cannot carry|fits/, 'heavy' ], [ /no longer marked/, 'unmarked' ],
	[ /holds no |holds 0|no .* in the bag|nothing here/, 'none' ], [ /full|no room|holds all/, 'full' ],
	[ /taken|asleep|occupied/, 'taken' ], [ /is gone|no place called/, 'gone' ],
];

type Values = Record<string, unknown>;
/** how names or things are told together (`join.*`) */
type Join = 'and' | 'unseen' | 'hear' | 'items' | 'or';

/** What happened from one thought to the next: the thought, his own acts in it, and what came after
 * he was asked for it, oldest first (the first has no thought: what came before any he remembers). */
interface Chapter { thought?: RecentEvent; own: RecentEvent[]; rest: RecentEvent[] }

/** The six things on an islander's mind, in his words, as he reads them. */
export interface MindPages { memory: string[]; now: string; actions: string; self: string; dream: string; plan: string }

// the word for a number by a table of grades: the first whose bound it is under (or at, `upTo`)
const under = <T extends string>( table: readonly ( readonly [ number, T ] )[], x: number ): T => table.find( ( [ most ] ) => x < most )![ 1 ];
const upTo = <T extends string>( table: readonly ( readonly [ number, T ] )[], x: number ): T => table.find( ( [ most ] ) => x <= most )![ 1 ];
/** a sentence begun with the name of a thing, whose first letter is small in the languages that have one */
const begun = ( sentence: string ) => sentence.slice( 0, 1 ).toUpperCase() + sentence.slice( 1 );

/** One islander's perception, told in words. */
class Telling {

	readonly words: Words;
	private readonly naming: Naming;
	private readonly p: Perception;
	/** while an event is told, how the places it names were told apart when it happened */
	private frozen: SimEvent[ 'names' ];

	constructor( p: Perception ) {

		this.p = p;
		this.words = wordsIn( matchLocale( p.language ) ?? SOURCE_LOCALE );
		this.naming = {
			resource: ( place ) => this.isResource( place ) ? this.kindOf( place ) : undefined,
			marked: ( place ) => this.kind( this.kindOf( place ) ),
			place: ( place ) => place === undefined ? '' : this.place( place, true ),
		};

	}

	/** words of the catalogue's `islander` part */
	say( key: string, values?: Values ): string {

		return this.words.lookup( `islander.${ key }`, '', values );

	}

	list( names: readonly string[] ): string {

		return names.join( this.words.t( 'list.and' ) );

	}

	/** several told as one, as a sentence has them: "小禾和阿凯", "Ruth or Tom" */
	private join( how: Join, names: readonly string[] ): string {

		if ( names.length < 2 ) return names[ 0 ] ?? '';
		return this.say( `join.${ how }.${ names.length === 2 ? 'two' : 'more' }`, { rest: names.slice( 0, - 1 ).join( this.say( `join.${ how }.then` ) ), last: names.at( - 1 ) } );

	}

	private sentences( of: readonly string[] ): string {

		return of.filter( Boolean ).reduce( ( said, next ) => said ? this.say( 'after', { said, next } ) : next, '' );

	}

	// ------------------------------------------------------------------ names, as what happened tells them

	private kindOf( id: string ): string {

		return ( this.p.seen.find( ( s ) => s.place === id ) ?? this.p.work.find( ( w ) => w.place === id ) )?.kind ?? id.replace( /[:\d].*$/, '' );

	}

	private isResource( id: string ): boolean {

		const kind = this.kindOf( id );
		return kind !== id && yieldsOf( kind ).length > 0;

	}

	person( id: string ): string {

		return id === 'player' ? this.p.called.player : this.p.names[ id ] ?? id;

	}

	people( ids: readonly string[] ): string {

		return this.list( ids.map( ( id ) => this.person( id ) ) );

	}

	// the name of a kind of place, as it stands inside a sentence
	private kind( kind: string ): string {

		const { lookup } = this.words;
		return buildingKind( kind ) ? lookup( `building.${ kind }.name`, kind ).toLowerCase() : lookup( `patch.${ kind }`, lookup( `place_kind.${ kind }`, kind ) );

	}

	// one of the land's resources that has a mark, the `n`th of its kind where there are several
	private marked( kind: string, n?: number ): string {

		return this.words.lookup( `islander.${ n ? 'markedNth' : 'marked' }.${ kind }`, this.kind( kind ), { n } );

	}

	// which of its kind a place is now, from 1, where there are several: buildings in the order they
	// were placed, marks by their place (sim/senses.ts `namesOf` tells what happened the same way)
	private among( id: string ): number | undefined {

		const kind = this.kindOf( id ), order = ( place: string ) => Number( /\d+$/.exec( place )?.[ 0 ] );
		const same = buildingKind( kind ) ? this.p.seen.filter( ( s ) => s.kind === kind ).map( ( s ) => s.place ).sort( ( a, b ) => order( a ) - order( b ) )
			: this.p.work.filter( ( w ) => w.action !== undefined && w.kind === kind ).map( ( w ) => w.place ).sort();
		return same.length > 1 && same.includes( id ) ? same.indexOf( id ) + 1 : undefined;

	}

	// one of several buildings of a kind: "第二个火堆", "the second campfire" (`bare`: "second campfire")
	private nth( kind: string, n: number, bare = false ): string {

		const name = this.say( `${ this.makeRow( kind ) }.nth`, { n, name: this.buildingName( kind ) } );
		return bare ? name : this.say( 'the', { name } );

	}

	/** a place by its id, a kind of the land's resources by its own, a mark's by the resource it was
	 * made on; `bare`: for a sentence that has the article itself */
	place( id: string, bare = false ): string {

		const { lookup } = this.words;
		if ( this.p.names[ id ] !== undefined ) return this.p.names[ id ];
		// (in an event, as it was told apart then)
		const then = this.frozen?.[ id ];
		if ( then ) {

			if ( ! buildingKind( then.kind ) ) return this.marked( then.kind, then.n );
			return then.n ? this.nth( then.kind, then.n, bare ) : this.kind( then.kind );

		}
		const kind = this.kindOf( id );
		if ( this.isResource( id ) ) {

			// (marks on several of a kind told apart, as buildings are)
			return this.marked( kind, this.among( id ) );

		}
		if ( ! buildingKind( kind ) ) return lookup( `place_kind.${ kind }`, kind );
		const n = this.among( id );
		return n ? this.nth( kind, n, bare ) : this.kind( kind );

	}

	item( id: string ): string {

		return this.words.lookup( `item.${ id }`, id );

	}

	/** items counted, as many as there are: "5根树枝、2个椰子" */
	items( items: Items, sign = 1 ): string {

		return this.list( Object.entries( items ).filter( ( [ , n ] ) => n * sign > 0 ).map( ( [ id, n ] ) =>
			this.say( 'count', { n: Math.abs( n ), unit: this.words.lookup( `islander.unit.${ id }`, this.say( 'unit.other' ) ), item: this.words.lookup( `item.${ id }`, id, { count: Math.abs( n ) } ) } ) ) );

	}

	/** an action as the body's option and the player's card have it */
	activity( does: string, args: Readonly<Record<string, string>> ): string {

		return activitySentence( this.words, { does, args }, this.naming );

	}

	/** what taking from a resource is called, by its way, as what happened tells it */
	verb( does: string, args: Readonly<Record<string, string>> ): string {

		const how = args.way ?? args.use ?? ( does === 'doze' && args.place === 'ground' ? 'ground' : 'other' );
		const y = args.way === undefined ? undefined : yieldOf( this.kindOf( args.place ), args.way ), values = { item: this.item( y?.item ?? '' ) };
		return this.words.lookup( `islander.verb.${ does }.${ how }`, this.words.lookup( `islander.verb.${ does }.other`, does, values ), values );

	}

	// ------------------------------------------------------------------ names, as he speaks of what is there now

	private buildingName( kind: string ): string {

		return this.words.lookup( `building.${ kind }.name`, kind ).toLowerCase();

	}

	private makeRow( kind: string ): string {

		return `make.${ this.words.lookup( `islander.make.${ kind }.do`, '' ) ? kind : 'hut' }`;

	}

	// what he does to have a building stand, and one of it: "搭", "一张"
	private make( kind: string ): Values {

		const row = this.makeRow( kind );
		return { name: this.buildingName( kind ), do: this.say( `${ row }.do` ), doing: this.say( `${ row }.doing` ), done: this.say( `${ row }.done` ), a: this.say( `${ row }.a` ) };

	}

	private isSite( id: string ): boolean {

		return this.p.work.some( ( w ) => w.place === id && w.construction !== undefined );

	}

	/** a place now: someone's name, a building, the spot marked for one, what grows by its kind, or
	 * the one with a mark on it; which of them where there are several */
	private thing( id: string ): string {

		const { p } = this;
		if ( p.names[ id ] !== undefined ) return p.names[ id ];
		const kind = this.kindOf( id );
		if ( ! buildingKind( kind ) ) return p.work.some( ( w ) => w.place === id && w.action !== undefined ) ? this.marked( kind, this.among( id ) ) : this.say( `thing.${ kind }` );
		const name = this.oneOf( id );
		return this.isSite( id ) ? this.say( 'spot', { ...this.make( kind ), name } ) : this.say( 'the', { name } );

	}

	// a building's name, without an article: which of them where there are several of its kind
	private oneOf( id: string ): string {

		const kind = this.kindOf( id ), n = this.among( id );
		return n ? this.nth( kind, n, true ) : this.buildingName( kind );

	}

	private counted( item: string, n: number ): string {

		return this.words.lookup( `item.${ item }`, item, { count: n } );

	}

	private unit( item: string ): string {

		return this.words.lookup( `islander.unit.${ item }`, this.say( 'unit.other' ) );

	}

	// items as a sentence of now counts them: "1块石头、6根树枝", "a rock and 6 branches"
	private some( items: Items ): string {

		return this.join( 'items', Object.entries( items ).filter( ( [ , n ] ) => n > 0 ).map( ( [ item, n ] ) => this.say( 'some', { n, count: n, unit: this.unit( item ), item: this.counted( item, n ) } ) ) );

	}

	// ------------------------------------------------------------------ time

	private at( time: GameTime ): string {

		return this.say( 'time', { day: time.day, clock: `${ String( time.hour ).padStart( 2, '0' ) }:${ String( time.minute ).padStart( 2, '0' ) }` } );

	}

	private tickTime( tick: number ): GameTime {

		return timeOf( tick, this.p.clock.startHour );

	}

	private part( hour: number, within = false ): string {

		return this.say( `${ within ? 'within' : 'part' }.${ HOURS.find( ( [ from ] ) => hour >= from )![ 1 ] }` );

	}

	// how long, from game seconds
	private lasted( seconds: number ): string {

		const minutes = Math.round( seconds / 60 );
		return minutes < 60 ? this.say( 'minutes', { n: Math.max( 1, minutes ) } ) : this.say( 'hours', { n: Math.round( minutes / 30 ) / 2 } );

	}

	// ------------------------------------------------------------------ himself

	/** what his body is good and bad at, in one sentence; empty where nothing stands out */
	private build(): string {

		const strong: ( readonly [ string, string ] )[] = [], weak: ( readonly [ string, string ] )[] = [];
		for ( const id of TOLD ) {

			const grade = GRADES.find( ( [ least ] ) => this.p.self.attributes[ id ] >= least )![ 1 ];
			if ( grade ) ( grade === 'most' || grade === 'more' ? strong : weak ).push( [ id, grade ] );

		}
		// (what goes with the one before it says so: "也")
		const side = ( of: readonly ( readonly [ string, string ] )[] ) => {

			const said = of.map( ( [ id, grade ], i ) => this.say( `build.${ i > 0 ? 'also.' : '' }${ id }.${ grade }` ) );
			return said.length < 2 ? said[ 0 ] ?? '' : this.say( `build.${ said.length === 2 ? 'two' : 'more' }`, { rest: said.slice( 0, - 1 ).join( this.say( 'build.then' ) ), last: said.at( - 1 ) } );

		};
		if ( strong.length === 0 || weak.length === 0 ) return strong.length + weak.length > 0 ? this.say( 'build.one', { side: side( strong ) || side( weak ) } ) : '';
		return strong.length > weak.length ? this.say( 'build.strongFirst', { first: side( strong ), second: side( weak ) } ) : this.say( 'build.weakFirst', { first: side( weak ), second: side( strong ) } );

	}

	/** who he is, and how he sees himself: what his body is good at, then what he wrote */
	self(): string {

		const { self, mind } = this.p, sees = [ this.build(), ...mind.self ].filter( Boolean );
		return [
			this.say( 'self.name', { name: self.name } ), this.say( `self.sex.${ self.sex }` ), this.say( 'self.age', { age: self.age } ),
			...sees.length > 0 ? [ this.say( 'self.sees' ), ...sees ] : [ this.say( 'self.seesNothing', { empty: this.say( 'empty' ) } ) ],
		].join( '\n' );

	}

	// ------------------------------------------------------------------ now

	// what someone stands at, of the places given: a building, else what grows
	private besideMe(): string | undefined {

		const here = this.p.atHand.map( ( h ) => h.place );
		return here.find( ( id ) => buildingKind( this.kindOf( id ) ) ) ?? here.find( ( id ) => this.p.names[ id ] === undefined && this.isResource( id ) );

	}

	private by( place: string ): string {

		return this.say( this.isSite( place ) ? 'where.spot' : 'where.thing', { place: this.thing( place ) } );

	}

	// where he is and what he is doing, as one sentence
	private doing(): string {

		const { activity } = this.p, beside = this.besideMe(), where = beside === undefined ? '' : this.by( beside );
		if ( ! activity || activity.does === 'repose' ) return this.say( `mine.${ activity ? 'sit' : 'idle' }${ where ? '' : 'Nowhere' }`, { where } );
		return this.act( 'mine', activity.does, activity.args, where );

	}

	// how his body is: a row each, all of them each time
	private body(): string[] {

		const { body } = this.p, items = Object.keys( body.bag ).filter( ( item ) => carried( this.p, item ) > 0 );
		const rows = needs().map( ( need ) => {

			const felt = this.say( `need.${ need.id }.${ NEED_GRADES.find( ( grade ) => ( body[ need.id ] as number ) > need.felt[ grade ] ) ?? 'dying' }` );
			return this.say( need.id === 'energy' && body.sleptUntil === 'resleep' ? 'body.energyMore' : `body.${ need.id }`, { felt } );

		} );
		rows.push( this.say( 'body.feels', { felt: this.say( `feels.${ body.feels }` ) } ), this.say( 'body.health', { felt: this.say( `health.${ under( HEALTH, body.health ) }` ) } ) );
		if ( items.length === 0 ) return [ ...rows, this.say( 'body.empty' ) ];
		const weight = this.say( `weight.${ under( HEAVY, body.load / body.loadLimit ) }` ), [ item ] = items;
		return [ ...rows, items.length > 1 ? this.say( 'body.carriesSeveral', { items: this.some( body.bag ), weight } )
			: this.say( 'body.carries', { items: this.some( body.bag ), weight, more: this.say( `room.${ upTo( ROOM, roomFor( this.p, item ) ) }`, { unit: this.unit( item ) } ) } ) ];

	}

	// someone in sight: which sentence tells of them, and what goes into it
	private seen( s: SeenPlace ): { row: string; values: Values } {

		const { doing, at, beside } = ( s.shows ?? {} ) as { doing?: string | null; at?: string; beside?: string }, mine = this.besideMe();
		const near = this.say( `where.${ s.near ? 'near' : 'far' }` ), side = s.near ? 'near' : 'far', kind = at === undefined ? '' : this.kindOf( at );
		// (whoever stands at the same thing as he does is beside him)
		const where = beside === undefined || beside === mine ? near : this.by( beside );
		const at_ = { where: near, place: at === undefined ? '' : this.thing( at ) };
		switch ( doing ?? 'idle' ) {

			case 'idle': return { row: 'idle', values: { where } };
			case 'wait': return { row: 'sit', values: { where } };
			case 'go': case 'walk': return { row: `walk.${ side }`, values: {} };
			case 'follow': return at === this.p.self.id ? { row: 'followMe', values: {} } : { row: `follow.${ side }`, values: { whom: this.person( at ?? '' ) } };
			case 'sleep': return buildingKind( kind ) ? { row: 'bed', values: at_ } : { row: 'sleep', values: { where } };
			case 'gather': case 'fell': return { row: kind, values: { where: near } };
			case 'build': return { row: 'build', values: { ...this.make( kind ), where: near } };
			case 'put': case 'take': case 'feed': if ( buildingKind( kind ) ) return { row: doing!, values: at_ };

		}
		return { row: 'busy', values: { where } };

	}

	// those in sight, whoever does the same in the same place together, and who is not in sight
	private company(): string {

		const { seen, names, self, dead } = this.p, near = seen.filter( ( s ) => s.kind === 'person' );
		const groups = new Map<string, { of: SeenPlace[]; row: string; values: Values; full: boolean }>();
		for ( const s of near ) {

			const told = this.seen( s ), full = this.isFull( s ), key = JSON.stringify( [ told, full ] ), group = groups.get( key );
			if ( group ) group.of.push( s );
			else groups.set( key, { of: [ s ], ...told, full } );

		}
		const away = Object.keys( names ).filter( ( id ) => id !== self.id && ! dead.includes( id ) && ! near.some( ( s ) => s.place === id ) );
		return this.sentences( [
			...[ ...groups.values() ].map( ( { of, row, values, full } ) => {

				const many = of.length > 1, line = this.say( `others.${ row }.${ many ? 'many' : 'one' }`, { who: this.join( 'and', of.map( ( s ) => this.person( s.place ) ) ), ...values } );
				return this.say( full ? `hands.full.${ many ? 'many' : of[ 0 ].shows?.sex }` : 'hands.free', { line } );

			} ),
			near.length === 0 ? this.say( 'now.alone' ) : '',
			away.length > 0 ? this.say( 'now.away', { names: this.join( 'unseen', away.map( ( id ) => this.person( id ) ) ) } ) : '',
		] );

	}

	// whether someone beside could take one more of nothing (sim/agent.ts `takes`)
	private isFull( s: SeenPlace ): boolean {

		return ( s.shows?.takes as string[] | undefined )?.length === 0;

	}

	private fire( s: SeenPlace ): string {

		const shows = s.shows ?? {}, place = this.thing( s.place );
		if ( ! shows.running ) return begun( this.say( 'now.fireOut', { place } ) );
		const runs = buildingKind( s.kind )?.runs, stored = shows.stored as number, room = ( shows.most as number ) - stored, hours = runs ? stored / runs.perHour : 0;
		const fits = Object.entries( this.p.supplies[ shows.supply as string ] ?? {} ).map( ( [ item, gives ] ) => ( { item, n: Math.floor( room / gives ) } ) ).filter( ( f ) => f.n > 0 );
		// (that there is room for more is said of the first alone: "30 more branches, or a log")
		const items = fits.map( ( { item, n }, i ) => this.say( i === 0 ? 'someMore' : 'some', { n, count: n, unit: this.unit( item ), item: this.counted( item, n ) } ) );
		return this.sentences( [
			hours < 1 ? this.say( 'now.fireShort', { place } ) : this.say( 'now.fire', { place, count: Math.round( hours ) } ),
			this.say( fits.length > 0 ? 'now.fireRoom' : 'now.fireFull', { place, items: this.join( 'or', items ) } ),
			shows.warms ? this.say( 'now.fireWarm', { place } ) : '',
		].map( begun ) );

	}

	private store( s: SeenPlace ): string {

		const { items: held, room, remembered, seenAt } = ( s.shows ?? {} ) as { items?: Items; room: number; remembered?: true; seenAt?: number }, place = this.thing( s.place );
		if ( held === undefined || ( remembered && seenAt === undefined ) ) return begun( this.say( 'now.storeUnseen', { place } ) );
		const items = this.some( held );
		if ( remembered ) {

			const { day, hour } = this.tickTime( seenAt! );
			return begun( this.say( items ? 'now.storeSeen' : 'now.storeSeenEmpty', { place, items, day, part: this.part( hour, true ) } ) );

		}
		if ( ! items ) return begun( this.say( 'now.storeEmpty', { place } ) );
		const full = itemKinds().every( ( i ) => i.weight > room ) ? 'full' : under( FULL, 1 - room / buildingKind( s.kind )!.capacity! );
		return begun( this.say( `now.store.${ full }`, { place, items } ) );

	}

	// what is there: the fires, a line each; what is kept and what lies about; what is picked bare
	private island(): string[] {

		const { seen } = this.p, fires: string[] = [], stores: string[] = [], bare: string[] = [];
		for ( const s of seen ) {

			const kind = buildingKind( s.kind );
			if ( ! kind || s.shows?.construction !== undefined ) continue;
			if ( s.shows?.supply !== undefined ) fires.push( this.fire( s ) );
			else if ( kind.capacity ) stores.push( this.store( s ) );

		}
		// (what lies in sight by number; what lies further off only by what it is)
		const lying: Items = {}, far = new Set<string>();
		for ( const { kind, shows, far: away } of seen ) if ( kind === 'pile' ) {

			if ( away ) for ( const item of shows?.lies as string[] ) far.add( item );
			else for ( const [ item, n ] of Object.entries( shows?.items as Items ) ) lying[ item ] = ( lying[ item ] ?? 0 ) + n;

		}
		const ground = this.some( lying ), further = [ ...far ].filter( ( item ) => ! ( item in lying ) ).sort();
		if ( ground ) stores.push( this.say( 'now.ground', { items: ground, count: Object.values( lying )[ 0 ] } ) );
		if ( further.length > 0 ) stores.push( this.say( ground ? 'now.groundFarToo' : 'now.groundFar', { items: this.join( 'items', further.map( ( item ) => this.counted( item, 2 ) ) ) } ) );
		// why going to or taking from a kind is not among the options: the one stood at is picked
		// bare, or every one on the island is (the perception holds the nearest with something to
		// take, wherever they are)
		const has = ( s: SeenPlace, way: string ) => ( s.shows?.ways as Record<string, unknown> | undefined )?.[ way ] !== undefined;
		for ( const y of yieldsOf().filter( ( one ) => one.own ) ) {

			const of = seen.filter( ( s ) => s.kind === y.of );
			if ( ! of.some( ( s ) => has( s, y.id ) ) ) bare.push( this.say( `spent.${ y.of }` ) );
			else if ( this.p.atHand.some( ( h ) => of.some( ( s ) => s.place === h.place && ! has( s, y.id ) ) ) ) bare.push( this.say( `bare.${ y.of }` ) );

		}
		return [ ...fires, this.sentences( stores ), this.sentences( bare ) ];

	}

	// what the player wants built and what the player marked, a line each; sites that would read the
	// same are one line with how many they are
	private wants(): string[] {

		const { work, called: { player } } = this.p, out: string[] = [], marks = new Map<string, number>();
		const sites = new Map<string, { at: number; n: number; how: string; kind: string; items: string }>();
		for ( const w of work ) {

			if ( w.construction !== undefined ) {

				const { kind } = w, how = w.needs ? 'needs' : w.construction > 0 ? 'begun' : 'ready', items = this.some( w.needs ?? {} );
				const one = this.say( `now.site.${ how }`, { player, ...this.make( kind ), items } ), same = sites.get( one );
				if ( same ) same.n ++;
				else sites.set( one, { at: out.push( one ) - 1, n: 1, how, kind, items } );

			} else if ( this.isResource( w.place ) ) marks.set( w.kind, ( marks.get( w.kind ) ?? 0 ) + 1 );
			else out.push( this.say( `asks.${ w.action }`, { player, place: this.thing( w.place ) } ) );

		}
		for ( const { at, n, how, kind, items } of sites.values() ) if ( n > 1 ) {

			const row = this.makeRow( kind ), make = this.make( kind );
			out[ at ] = this.say( `now.sites.${ how }`, { player, ...make, many: this.say( `${ row }.many`, { n } ), each: this.say( `${ row }.each` ), items } );

		}
		for ( const [ kind, n ] of marks ) out.push( this.say( `asks.${ n > 1 ? 'many.' : '' }${ kind }`, { player, n } ) );
		return out;

	}

	/** how things are for him now, the same for the body and the brain: the time and the sky, where
	 * he is and what he is doing, his body, those near him and who hears him, where they all are and
	 * where the player is, what is there, what the player wants */
	now(): string {

		const { time, weather, earshot, called: { player } } = this.p;
		return [
			this.say( 'now.when', { day: time.day, part: this.part( time.hour ), sky: this.say( `sky.${ weather.sky }` ) || this.say( 'sky.overcast' ), wind: this.say( `wind.${ weather.wind }` ) } ),
			this.doing(),
			...this.body(),
			this.company(),
			earshot.length > 0 ? this.say( 'now.hears', { names: this.join( 'hear', earshot.map( ( id ) => this.person( id ) ) ) } ) : '',
			this.say( 'now.crossed' ),
			this.say( 'now.player', { player } ),
			...this.island(),
			...this.wants(),
		].filter( Boolean ).join( '\n' );

	}

	// ------------------------------------------------------------------ words

	// whom words were said to, by name: "me" among them first
	private hearers( to: readonly Member[] ): string {

		const me = this.p.self.id, others = to.filter( ( id ) => id !== me );
		return to.includes( me ) ? others.length > 0 ? this.say( 'said.meAnd', { names: this.people( others ) } ) : this.say( 'said.me' ) : this.people( others );

	}

	// words said, as he tells them
	private spoken( e: Extract<SimEvent, { kind: 'said' }> ): string {

		const { player } = this.p.called, words = e.words ?? '', who = this.person( e.who );
		if ( e.who === this.p.self.id ) {

			const missed = e.missed?.length ? this.say( 'said.missed', { names: this.people( e.missed ) } ) : '';
			return this.sentences( [ this.say( e.all ? 'said.mineAll' : 'said.mine', { to: this.people( e.to ), words } ), missed ] );

		}
		if ( e.words === undefined ) return this.say( 'said.nudged', { who } );
		if ( e.all ) return this.say( e.who === 'player' ? 'said.playerAll' : 'said.all', { who, player, words } );
		return this.say( 'said.other', { who, to: this.hearers( e.to ), words } );

	}

	// ------------------------------------------------------------------ what happened

	// something told of an event or a message, its places named as they were then (events.ts `names`)
	private as<T>( e: Named, tell: () => T ): T {

		const was = this.frozen;
		this.frozen = e.names;
		try {

			return tell();

		} finally {

			this.frozen = was;

		}

	}

	// an event as he tells it, alone; empty for one he has no words for or keeps out of a reading
	phrase( e: SimEvent ): string {

		return this.as( e, () => this.phraseOf( e ) );

	}

	private phraseOf( e: SimEvent ): string {

		const me = this.p.self.id, { player } = this.p.called;
		switch ( e.kind ) {

			case 'finished': return e.who === me ? this.say( 'did.one', { step: this.step( e ) } ) : '';
			case 'said': return this.spoken( e );
			case 'unsaid': return this.say( 'said.unsaid', { names: this.people( e.to ), words: e.words } );
			// (what he gave himself, his own step tells)
			case 'gave': return e.who === me ? '' : this.say( `happened.${ e.to === me ? 'given' : 'gaveOther' }`, { who: this.person( e.who ), to: this.person( e.to ), items: this.items( { [ e.item ]: e.count } ) } );
			case 'outcome': {

				// (what another did with what is everyone's, in sight)
				const place = ( e.call.args as { place: string; action: string } ).place, action = ( e.call.args as { action: string } ).action, moved = e.moved?.[ e.who ] ?? {};
				const then = e.names?.[ place ], site = then ? then.site === true : this.p.work.some( ( w ) => w.place === place && w.construction !== undefined ) || /site/.test( place );
				const into = this.items( moved, - 1 ), out = this.items( moved );
				const kind = action === 'feed' ? 'fuel' : into ? site ? 'deliver' : 'deposit' : 'withdraw';
				return into || out ? this.say( `saw.${ kind }`, { who: this.person( e.who ), place: this.place( place, kind === 'deliver' ), items: into || out } ) : '';

			}
			case 'state': return this.say( `state.${ e.state }.${ e.on ? 'on' : 'off' }` );
			case 'landed': return e.who === me ? '' : this.say( 'happened.landed', { who: this.person( e.who ) } );
			case 'died': return this.words.lookup( `islander.died.${ e.cause }`, this.say( 'died.other', { who: this.person( e.who ) } ), { who: this.person( e.who ) } );
			case 'placed': return this.say( 'happened.placed', { player, place: this.kind( e.of ) } );
			case 'built': return this.say( 'happened.built', { place: this.place( e.building ) } );
			case 'started': case 'stopped': return this.say( `happened.${ e.kind }`, { place: this.place( e.building ) } );
			case 'low': return this.say( 'happened.low', { place: this.place( e.building, true ), time: this.lasted( e.hours * 3600 ) } );
			case 'marked': return this.say( 'happened.marked', { player, activity: this.markWords( e.place, e.action ) } );
			case 'unmarked': return this.say( `happened.${ e.done ? 'cleared' : 'unmarked' }`, { player, activity: this.markWords( e.place, e.action ) } );
			case 'overran': return this.say( 'happened.overran' );
			default: return '';

		}

	}

	// one action of his own that ended, as one tells it: done with what it brought or cost, or not
	private step( e: Extract<SimEvent, { kind: 'finished' }> ): string {

		if ( e.outcome === 'interrupted' ) return this.say( 'did.stopped', { activity: this.activity( e.does, e.args ) } );
		if ( e.outcome !== 'done' ) {

			const why = WHY.find( ( [ reason ] ) => reason.test( e.reason ?? '' ) )?.[ 1 ];
			return this.say( why ? 'did.failedWhy' : 'did.failed', { activity: this.activity( e.does, e.args ), why: why ? this.say( `couldNot.${ why }` ) : '' } );

		}
		const { args } = e, changed = e.changed ?? {}, gave = this.items( changed, - 1 ), item = args.way ? yieldOf( this.kindOf( args.place ), args.way )?.item : undefined;
		// (what a harvest took counts wherever it went: heavy things are left lying where they were taken)
		const took = item && e.got ? this.items( { [ item ]: e.got } ) : this.items( changed );
		const values = { place: args.place === undefined ? '' : this.place( args.place, e.does === 'deliver' ), item: this.item( args.item ?? '' ), took, gave, person: this.person( args.place ?? '' ), lasted: e.since === undefined ? '' : this.lasted( e.tick - e.since ) };
		const how = args.way ?? args.use ?? ( e.does === 'approach' && args.place === 'ground' ? 'ground' : e.does === 'doze' && args.place === 'ground' ? 'ground' : 'other' );
		return this.words.lookup( `islander.did.${ e.does }.${ how }`, this.say( `did.${ e.does }.other`, values ) || this.activity( e.does, args ), values );

	}

	// what a mark asks for, in words
	private markWords( place: string, action: string ): string {

		return this.isResource( place ) ? this.say( 'markTake', { verb: this.verb( 'harvest', { way: action, place } ), place: this.place( place ) } ) : this.say( 'markFuel', { place: this.place( place ) } );

	}

	private line( time: GameTime, what: string ): string {

		return what ? this.say( 'line', { when: this.at( time ), what } ) : '';

	}

	// what he remembers, by his thoughts (see the header): what came while he thought, which that
	// thought did not read, follows it with what came after
	private chapters(): Chapter[] {

		const { recent, self } = this.p, out: Chapter[] = [ { own: [], rest: [] } ];
		for ( let i = 0; i < recent.length; i ++ ) {

			const e = recent[ i ].event, { rest } = out.at( - 1 )!;
			if ( e.kind !== 'thought' || e.failed ) {

				rest.push( recent[ i ] );
				continue;

			}
			const next: Chapter = { thought: recent[ i ], own: [], rest: rest.splice( Math.max( 0, rest.length - e.unread ) ) };
			// (all he did at that moment, whatever else happened in between)
			for ( ; recent[ i + 1 ]?.event.tick === e.tick && recent[ i + 1 ].event.kind !== 'thought'; i ++ ) {

				const act = recent[ i + 1 ].event;
				( OWN_ACTS.has( act.kind ) && 'who' in act && act.who === self.id ? next.own : next.rest ).push( recent[ i + 1 ] );

			}
			out.push( next );

		}
		return out;

	}

	// events told a line each with its time, the steps of his own one after another as one line (at
	// most LINE_STEPS)
	private lines( of: readonly RecentEvent[] ): string[] {

		const lines: string[] = [];
		let steps: { time: GameTime; e: Extract<SimEvent, { kind: 'finished' }> }[] = [];
		const close = () => {

			if ( steps.length === 0 ) return;
			lines.push( this.line( steps[ 0 ].time, this.joined( steps.map( ( s ) => s.e ) ) ) );
			steps = [];

		};
		for ( const r of of ) {

			const e = r.event;
			if ( e.kind === 'finished' && e.who === this.p.self.id ) {

				if ( steps.length >= LINE_STEPS ) close();
				steps.push( { time: r.time, e } );
				continue;

			}
			const what = this.phrase( e );
			if ( ! what ) continue;
			close();
			lines.push( this.line( r.time, what ) );

		}
		close();
		return lines;

	}

	/** what he remembers, a line each: what he had read when he last thought (`memory`), and what
	 * came since (`news`) */
	remembered(): { memory: string[]; news: string[] } {

		const chapters = this.chapters(), last = chapters.at( - 1 )!;
		return { memory: [ ...chapters.slice( 0, - 1 ).flatMap( ( c ) => [ ...this.lines( c.own ), ...this.lines( c.rest ) ] ), ...this.lines( last.own ) ], news: this.lines( last.rest ) };

	}

	/** what happened since today's plan was made, a line each, his thoughts among it: the body's */
	sincePlan(): string[] {

		const chapters = this.chapters(), planned = ( c: Chapter ) => c.own.some( ( r ) => r.event.kind === 'planned' );
		let from = chapters.length - 1;
		while ( from > 0 && ! planned( chapters[ from ] ) ) from --;
		return chapters.slice( from ).flatMap( ( c ) => [
			...c.thought ? [ this.line( c.thought.time, this.say( planned( c ) ? 'ask.planned' : 'ask.kept' ) ) ] : [],
			...this.lines( c.own ), ...this.lines( c.rest ),
		] );

	}

	// steps of one's own told together: going somewhere is left out where what one did there follows
	private joined( steps: readonly Extract<SimEvent, { kind: 'finished' }>[] ): string {

		const told = steps.filter( ( e, i ) => ! ( e.does === 'approach' && e.outcome === 'done' && steps[ i + 1 ]?.outcome === 'done' && contentOf( steps[ i + 1 ] ) === contentOf( e ) ) );
		return this.say( 'did.joined', { steps: told.map( ( e ) => this.as( e, () => this.step( e ) ) ).join( this.words.t( 'list.then' ) ) } );

	}

	// ------------------------------------------------------------------ what he can do

	/** an action by its name (`can`), as the one in hand gone on with (`goOn`) or as what he is doing
	 * (`mine`): its row, by what it is about */
	private act( as: 'can' | 'goOn' | 'mine', does: string, args: Readonly<Record<string, string>>, where = '' ): string {

		const { place = '', item = '', use } = args, kind = this.kindOf( place ), { p } = this;
		const how = does === 'harvest' ? kind : does === 'approach' ? p.names[ place ] !== undefined ? 'person' : place === GROUND ? GROUND : this.isSite( place ) ? 'spot' : 'other' : does === 'doze' ? place === GROUND ? GROUND : 'other' : use ?? '';
		// (how many of an item it is about: of what he carries, or what lies there; from a store, as many
		// as he can)
		const lies = () => p.seen.filter( ( s ) => s.kind === 'pile' && ( does === 'approach' || p.atHand.some( ( h ) => h.place === s.place ) ) ).reduce( ( n, s ) => n + ( ( s.shows?.items as Items | undefined )?.[ item ] ?? ( s.far ? 2 : 0 ) ), 0 );
		const n = does === 'consume' ? 1 : does === 'withdraw' ? 2 : place === GROUND ? lies() : carried( p, item );
		const values = { ...buildingKind( kind ) && { ...this.make( kind ), name: this.oneOf( place ) }, place: place === '' || place === GROUND ? '' : yieldsOf( place ).length > 0 ? this.say( `thing.${ place }` ) : this.thing( place ), item: item && this.counted( item, n ), where };
		// (a fire fed with more than one kind he carries: which, so the two read apart)
		const several = as === 'can' && does === 'fuel' && p.can.filter( ( c ) => c.does === 'fuel' && c.args.place === place ).length > 1 ? 'fuelWith' : does;
		return this.say( `${ as }.${ several }${ how ? `.${ how }` : '' }`, values ) || this.say( `${ as }.${ does }.other`, values ) || this.activity( does, args );

	}

	/** the actions he can do now by name, each a different one, and the one in hand apart */
	options(): { named: Map<string, Choice>; inHand: Choice | undefined } {

		const named = new Map<string, Choice>();
		let inHand: Choice | undefined;
		for ( const c of this.p.can ) {

			if ( c.doing ) {

				inHand = c;
				continue;

			}
			const own = this.act( 'can', c.does, c.args );
			let name = own;
			for ( let n = 2; named.has( name ); n ++ ) name = this.say( 'another', { name: own, n } );
			named.set( name, c );

		}
		return { named, inHand };

	}

	/** the action in hand, gone on with */
	goOn( c: Choice ): string {

		return this.act( 'goOn', c.does, c.args );

	}

	/** what he can do now, as one sentence: told as a list, each reads as a tool there is */
	actions(): string {

		const names = [ ...this.options().named.keys() ];
		if ( names.length === 0 ) return this.say( 'empty' );
		return this.say( `actions.${ names.length === 1 ? 'one' : names.length === 2 ? 'two' : 'more' }`, { rest: names.slice( 0, - 1 ).join( this.say( 'actions.then' ) ), last: names.at( - 1 ) } );

	}

	/** the living islanders but him by name, back to their ids (those he may speak to) */
	persons(): Map<string, string> {

		return new Map( Object.keys( this.p.names ).filter( ( id ) => id !== this.p.self.id && ! this.p.dead.includes( id ) ).map( ( id ) => [ this.person( id ), id ] ) );

	}

	/** the six things on his mind (see the header) */
	pages(): MindPages & { news: string[] } {

		const { mind } = this.p, empty = this.say( 'empty' );
		return { ...this.remembered(), now: this.now(), actions: this.actions(), self: this.self(), dream: mind.dream || empty, plan: mind.plan || empty };

	}

}

const text = ( description?: string ) => ( { type: 'string', ...description && { description } } );
const tool = ( description: string, properties: Record<string, unknown> ): ToolText => ( { description, schema: { type: 'object', properties, required: Object.keys( properties ), additionalProperties: false } } );

/** The tools the brain is told of: the same words for every islander of a game who thinks with the
 * same model (its vendor's own few words, see the header). */
function tools( t: Telling, model = '' ): Record<string, ToolText> {

	const vendor = parseModel( model )?.vendor, say = ( key: string ) => vendor && t.say( `toolOf.${ vendor }.${ key }` ) || t.say( `tool.${ key }` );
	return {
		speak: tool( say( 'speak' ), { to: { type: 'array', items: { type: 'string' }, minItems: 1, description: say( 'speakTo' ) }, words: text( say( 'speakWords' ) ) } ),
		plan: tool( say( 'plan' ), { text: text( say( 'planText' ) ) } ),
		self_add: tool( say( 'selfAdd' ), { text: text() } ),
		self_change: tool( say( 'selfChange' ), { old: text( say( 'selfOld' ) ), text: text( say( 'selfText' ) ) } ),
		want: tool( say( 'want' ), { text: text() } ),
	};

}

/** The six things on an islander's mind, word for word as he reads them; what has just happened is
 * the last of his memory. */
export function mindPages( p: Perception ): MindPages {

	const { memory, news, ...rest } = new Telling( p ).pages();
	return { ...rest, memory: [ ...memory, ...news ] };

}

/** What the body and the brain read and what they mean by it, from the catalogues. */
export const wordsReading: Reading = {

	decide( p ) {

		const t = new Telling( p ), { named, inHand } = t.options(), think = t.say( 'ask.think' );
		const ids = new Map<string, string>( [ ...named ].map( ( [ name, c ] ) => [ name, c.id ] ) );
		if ( inHand ) ids.set( t.goOn( inHand ), GO_ON );
		ids.set( think, THINK );
		const { plan } = t.pages();
		return {
			request: {
				state: { [ t.say( 'ask.plan' ) ]: plan, [ t.say( 'ask.since' ) ]: t.sincePlan().join( '\n' ) || t.say( 'empty' ), [ t.say( 'ask.now' ) ]: t.now() },
				questions: { next: { type: 'choice', instructions: t.say( 'ask.next' ), criteria: Object.fromEntries( [ ...ids.keys() ].map( ( name ) => [ name, null ] ) ) } },
			},
			ids,
		};

	},

	write( p, model ) {

		const t = new Telling( p ), { memory, news, ...page } = t.pages();
		const column = ( key: string, text: string ) => `${ t.say( 'column', { title: t.say( `title.${ key }` ), text } ) }\n`;
		return {
			tools: tools( t, model ),
			kept: memory.map( ( line, i ) => i === 0 ? column( 'memory', line ) : `${ line }\n` ),
			prompt: [
				...memory.length === 0 ? [ column( 'memory', t.say( 'empty' ) ) ] : [ '' ],
				...( [ 'now', 'actions', 'self', 'dream', 'plan' ] as const ).map( ( key ) => column( key, page[ key ] ) ),
				...news.length > 0 ? [ column( 'news', news.join( '\n' ) ) ] : [],
			].join( '\n' ),
		};

	},

	calls( p, calls ) {

		const t = new Telling( p ), offered = tools( t ), persons = new Map( [ ...t.persons(), [ p.called.player, 'player' ] ] ), everyone = t.say( 'everyone' ).toLowerCase();
		const named = ( name: unknown ) => typeof name === 'string' ? persons.get( name.trim() ) : undefined;
		return calls.filter( ( { tool } ) => tool in offered ).map( ( { tool, args } ): ToolCall => {

			if ( typeof args !== 'object' || args === null ) return { tool, args };
			// (an argument left empty is one left out, but the new sentence, which strikes the old one out)
			const given: Record<string, unknown> = Object.fromEntries( Object.entries( args ).filter( ( [ , value ] ) => value !== null ) );
			if ( tool === 'self_change' ) given.text ??= '';
			if ( tool === 'speak' ) {

				// (whom he speaks to: everyone, or people by name, the player's among them; a name that is
				// nobody's is left out, and where none is anybody's they stay as written, and are refused)
				const to = typeof given.to === 'string' ? [ given.to ] : given.to;
				if ( Array.isArray( to ) ) {

					const ids = new Set( to.map( named ).filter( ( id ) => id !== undefined ) );
					given.to = to.some( ( name ) => typeof name === 'string' && name.trim().toLowerCase() === everyone ) ? 'all' : ids.size > 0 ? [ ...ids ] : to;

				}

			}
			return { tool, args: given };

		} );

	},

};
