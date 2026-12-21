import type { Choice } from '../sim/activities.ts';
import type { Perception, SeenPlace, ToolCall } from '../sim/agent.ts';
import { ATTRIBUTES } from '../sim/attributes.ts';
import { timeOf } from '../sim/clock.ts';
import type { GameTime } from '../sim/clock.ts';
import { GROUND, carried, roomFor } from '../sim/content/carrying.ts';
import type { Named, SimEvent } from '../sim/events.ts';
import { countedBy } from '../sim/length.ts';
import { RETOLD_MOST } from '../sim/mind.ts';
import { NEED_GRADES, buildingKind, itemKinds, needs, yieldsOf } from '../sim/registry.ts';
import type { Items } from '../sim/types.ts';
import { activitySentence } from '../ui/data/activities.ts';
import type { Naming } from '../ui/data/activities.ts';
import { wordsIn } from '../ui/i18n/catalogue.ts';
import type { Words } from '../ui/i18n/catalogue.ts';
import { SOURCE_LOCALE, matchLocale } from '../ui/i18n/locales.ts';
import type { Reading } from './Brain.ts';
import { Remembering, begun } from './Remembering.ts';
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
//   block (`kept`), after the days grown old as he retold them, and the rest is new each time
//   (`prompt`). A thing with nothing in it says so.
// - The memory goes up to what he had read when he last thought, and `news` is what came since
//   (events.ts `thought`, `unread`), so a thought reads what the last one did not. What makes a line
//   of either, and what is told together: Remembering.ts.
// - Once what he remembers is full, the oldest of it is put to the brain by itself (`retell`): those
//   lines after what it retold before, how he sees himself in his own words alone, and one tool.
// - Every model reads the same words. Where one vendor's models go wrong for want of a word in a
//   tool, the catalogue has that word for them alone (`islander.toolOf.<vendor>`, by the names of
//   `islander.tool`), read in place of everyone's; no line here knows a model.
// - The body reads today's plan, all that happened since that plan was made, in the memory's own
//   sentences, and what he perceives now, word for word the brain's; and one question (Brain.ts),
//   with every action he can do now by name, going on with the one in hand, or thinking it over.
//   Two lines are the body's alone: that he thought it over, and whether the plan came out new.
// - What can be counted by eye is told in numbers; what a person only feels, or judges roughly (how
//   heavy, how full, how much longer) is told in words, by grades (`HEAVY`, `ROOM`, `FULL`, `ALONG`, `WORK`), never
//   in kilograms.
// - What his body is good and bad at (`build`) is told from his attributes as they are now, first
//   among how he sees himself; it is no part of what he wrote there, so his tools never reach it,
//   and it changes as he ages.
// - The player is told of on every page, by name, and never as he or she: the game does not know.
//   The player is not among those near him, nor among those who hear him.
// - What happened names its places as they were told apart when it happened (events.ts `names`,
//   `frozen` here), so what he read before reads the same once a site is built or another of its
//   kind is placed.
// - A call of a tool there is none of, and what the brain writes beside its tools, are as if they
//   had never been: neither reaches the game, and nobody is told.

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
/** how far along a site begun is, by the percent of its work done below which each is said (first
 * values) */
const ALONG = [ [ 15, 'little' ], [ 50, 'less' ], [ 85, 'more' ], [ Infinity, 'nearly' ] ] as const;
/** which kind of work what is left on a site is, by the most percent of it that is fine work (first
 * values) */
const WORK = [ [ 0, 'heavy' ], [ 39, 'mostlyHeavy' ], [ 60, 'half' ], [ 99, 'mostlyFine' ], [ Infinity, 'fine' ] ] as const;
/** health (of 100) below which he feels it */
const HEALTH = [ [ 25, 'dying' ], [ 50, 'ill' ], [ 80, 'poor' ], [ Infinity, 'fine' ] ] as const;
/** the option ids the body may answer with beside its actions */
export const GO_ON = 'go on', THINK = 'think';
type Values = Record<string, unknown>;
/** how names or things are told together (`join.*`) */
type Join = 'and' | 'unseen' | 'hear' | 'items' | 'or' | 'did';

/** The six things on an islander's mind, in his words, as he reads them. */
export interface MindPages { memory: string[]; now: string; actions: string; self: string; dream: string; plan: string }

// the word for a number by a table of grades: the first whose bound it is under (or at, `upTo`)
const under = <T extends string>( table: readonly ( readonly [ number, T ] )[], x: number ): T => table.find( ( [ most ] ) => x < most )![ 1 ];
const upTo = <T extends string>( table: readonly ( readonly [ number, T ] )[], x: number ): T => table.find( ( [ most ] ) => x <= most )![ 1 ];

/** One islander's perception, told in words. */
export class Telling {

	readonly words: Words;
	readonly p: Perception;
	private readonly naming: Naming;
	/** while an event is told, how the places it names were told apart when it happened (events.ts
	 * `names`), and nothing of how things are now */
	private frozen: SimEvent[ 'names' ];

	constructor( p: Perception ) {

		this.p = p;
		this.words = wordsIn( matchLocale( p.language ) ?? SOURCE_LOCALE );
		this.naming = {
			resource: ( place ) => this.isResource( place ) ? this.kindOf( place ) : undefined,
			marked: ( place ) => this.say( `thing.${ this.kindOf( place ) }` ),
			place: ( place ) => place === undefined ? '' : this.thing( place ),
		};

	}

	/** words of the catalogue's `islander` part */
	say( key: string, values?: Values ): string {

		return this.words.lookup( `islander.${ key }`, '', values );

	}

	/** several told as one, as a sentence has them: "小禾和阿凯", "Ruth or Tom" */
	join( how: Join, names: readonly string[] ): string {

		if ( names.length < 2 ) return names[ 0 ] ?? '';
		return this.say( `join.${ how }.${ names.length === 2 ? 'two' : 'more' }`, { rest: names.slice( 0, - 1 ).join( this.say( `join.${ how }.then` ) ), last: names.at( - 1 ) } );

	}

	/** sentences one after another */
	sentences( of: readonly string[] ): string {

		return of.filter( Boolean ).reduce( ( said, next ) => said ? this.say( 'after', { said, next } ) : next, '' );

	}

	// ------------------------------------------------------------------ names

	/** the kind of a place, by its id (one of the land's resources, a building), or the kind itself */
	kindOf( id: string ): string {

		return ( this.p.seen.find( ( s ) => s.place === id ) ?? this.p.work.find( ( w ) => w.place === id ) )?.kind ?? id.replace( /[:\d].*$/, '' );

	}

	private isResource( id: string ): boolean {

		const kind = this.kindOf( id );
		return kind !== id && yieldsOf( kind ).length > 0;

	}

	person( id: string ): string {

		return id === 'player' ? this.p.called.player : this.p.names[ id ] ?? id;

	}

	/** one of the land's resources that has a mark, the `n`th of its kind where there are several */
	marked( kind: string, n?: number ): string {

		return this.say( `${ n ? 'markedNth' : 'marked' }.${ kind }`, { n } );

	}

	// which of its kind a place is now, from 1, where there are several: buildings in the order they
	// were placed, marks by their place (sim/senses.ts `namesOf` tells what happened the same way)
	private among( id: string ): number | undefined {

		const kind = this.kindOf( id ), order = ( place: string ) => Number( /\d+$/.exec( place )?.[ 0 ] );
		const same = buildingKind( kind ) ? this.p.seen.filter( ( s ) => s.kind === kind ).map( ( s ) => s.place ).sort( ( a, b ) => order( a ) - order( b ) )
			: this.p.work.filter( ( w ) => w.action !== undefined && w.kind === kind ).map( ( w ) => w.place ).sort();
		return same.length > 1 && same.includes( id ) ? same.indexOf( id ) + 1 : undefined;

	}

	// one of several buildings of a kind, without an article: "第二个火堆", "second campfire"
	private nth( kind: string, n: number ): string {

		return this.say( `${ this.makeRow( kind ) }.nth`, { n, name: this.buildingName( kind ) } );

	}

	// an action as the player's card has it, for one the islanders have no words of their own for
	private activity( does: string, args: Readonly<Record<string, string>> ): string {

		return activitySentence( this.words, { does, args }, this.naming );

	}

	private buildingName( kind: string ): string {

		return this.words.lookup( `building.${ kind }.name`, kind ).toLowerCase();

	}

	private makeRow( kind: string ): string {

		return `make.${ this.words.lookup( `islander.make.${ kind }.do`, '' ) ? kind : 'hut' }`;

	}

	// what he does to have a building stand, and one of it: "搭", "一张"
	private make( kind: string ): Record<string, string> {

		const row = this.makeRow( kind );
		return { name: this.buildingName( kind ), do: this.say( `${ row }.do` ), doing: this.say( `${ row }.doing` ), done: this.say( `${ row }.done` ), a: this.say( `${ row }.a` ) };

	}

	/** the same of one there is, by its id, with which of them it is; nothing for what is no building */
	makes( id: string ): Record<string, string> {

		const kind = this.kindOf( id );
		return buildingKind( kind ) ? { ...this.make( kind ), name: this.oneOf( id ) } : {};

	}

	private isSite( id: string ): boolean {

		return this.frozen ? this.frozen[ id ]?.site === true : this.p.work.some( ( w ) => w.place === id && w.construction !== undefined );

	}

	/** a place as it is now, or was when what is told happened: someone's name, a building, the spot
	 * marked for one, what grows by its kind, or (now) the one with a mark on it; which of them where
	 * there are several */
	thing( id: string ): string {

		const { p } = this;
		if ( p.names[ id ] !== undefined ) return p.names[ id ];
		const kind = this.kindOf( id );
		if ( ! buildingKind( kind ) ) return ! this.frozen && p.work.some( ( w ) => w.place === id && w.action !== undefined ) ? this.marked( kind, this.among( id ) ) : this.say( `thing.${ kind }` );
		const name = this.oneOf( id );
		return this.isSite( id ) ? this.say( 'spot', { ...this.make( kind ), name } ) : this.say( 'the', { name } );

	}

	// a building's name, without an article: which of them where there are several of its kind
	private oneOf( id: string ): string {

		const kind = this.kindOf( id ), n = this.frozen ? this.frozen[ id ]?.n : this.among( id );
		return n ? this.nth( kind, n ) : this.buildingName( kind );

	}

	/** an item by name, as many as there are of it are called: "rock", "rocks" */
	counted( item: string, n: number ): string {

		return this.words.lookup( `item.${ item }`, item, { count: n } );

	}

	private unit( item: string ): string {

		return this.words.lookup( `islander.unit.${ item }`, this.say( 'unit.other' ) );

	}

	/** items counted: "1块石头、6根树枝", "a rock and 6 branches" */
	some( items: Items ): string {

		return this.join( 'items', Object.entries( items ).filter( ( [ , n ] ) => n > 0 ).map( ( [ item, n ] ) => this.say( 'some', { n, count: n, unit: this.unit( item ), item: this.counted( item, n ) } ) ) );

	}

	// ------------------------------------------------------------------ time

	timeAt( tick: number ): GameTime {

		return timeOf( tick, this.p.clock.startHour );

	}

	/** the part of the day an hour is in; `within`: as a sentence has it inside */
	part( hour: number, within = false ): string {

		return this.say( `${ within ? 'within' : 'part' }.${ HOURS.find( ( [ from ] ) => hour >= from )![ 1 ] }` );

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

	/** who he is, and how he sees himself: what his body is good at, then what he wrote; `own`: what
	 * he wrote alone */
	self( own = false ): string {

		const { self, mind } = this.p, sees = [ own ? '' : this.build(), ...mind.self ].filter( Boolean );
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

			const { day, hour } = this.timeAt( seenAt! );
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

	// what the player wants built, with which kind of work it is, and what the player marked, a line
	// each; sites that would read the same are one line with how many they are
	private wants(): string[] {

		const { work, called: { player } } = this.p, out: string[] = [], marks = new Map<string, number>();
		const sites = new Map<string, { at: number; place: string; n: number; kind: string; how: string; items: string; along: string; of: string }>();
		for ( const w of work ) {

			if ( w.construction !== undefined ) {

				const { kind, place } = w, how = w.needs ? 'needs' : w.construction > 0 ? 'begun' : 'ready';
				const told = { kind, how, items: this.some( w.needs ?? {} ), along: how === 'begun' ? under( ALONG, w.construction ) : '', of: upTo( WORK, w.fine! ) };
				const key = JSON.stringify( told ), same = sites.get( key );
				if ( same ) same.n ++;
				else sites.set( key, { at: out.push( '' ) - 1, place, n: 1, ...told } );

			} else if ( this.isResource( w.place ) ) marks.set( w.kind, ( marks.get( w.kind ) ?? 0 ) + 1 );
			else out.push( this.say( `asks.${ w.action }`, { player, place: this.thing( w.place ) } ) );

		}
		for ( const { at, place, n, kind, how, items, along, of } of sites.values() ) {

			const row = this.makeRow( kind ), make = this.make( kind ), many = n > 1, each = this.say( `${ row }.each` );
			out[ at ] = this.sentences( [
				this.say( `now.${ many ? 'sites' : 'site' }.${ how }`, { player, ...make, many: this.say( `${ row }.many`, { n } ), each, items } ),
				begun( along ? this.say( `now.along.${ many ? 'many' : 'one' }`, { place: many ? each : this.say( 'the', { name: this.oneOf( place ) } ), along: this.say( `along.${ along }`, make ), left: this.say( `left.${ of }` ) } )
					: this.say( `now.work.${ of }`, make ) ),
			] );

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

	// ------------------------------------------------------------------ what happened

	/** something told of an event, its places named as they were then (events.ts `names`) */
	as<T>( e: Named, tell: () => T ): T {

		const was = this.frozen;
		this.frozen = e.names ?? {};
		try {

			return tell();

		} finally {

			this.frozen = was;

		}

	}

	// ------------------------------------------------------------------ what he can do

	/** an action by its name (`can`), as the one in hand gone on with (`goOn`), as what he is doing
	 * (`mine`) or was when he left off (`half`): its row, by what it is about */
	act( as: 'can' | 'goOn' | 'mine' | 'half', does: string, args: Readonly<Record<string, string>>, where = '' ): string {

		const { place = '', item = '', use } = args, kind = this.kindOf( place ), { p } = this;
		const how = does === 'harvest' ? kind : does === 'approach' ? p.names[ place ] !== undefined ? 'person' : place === GROUND ? GROUND : this.isSite( place ) ? 'spot' : 'other' : does === 'doze' ? place === GROUND ? GROUND : 'other' : use ?? '';
		// (how many of an item it is about: of what he carries, or what lies there; from a store, as many
		// as he can; of what happened, how many there were is not known)
		const lies = () => p.seen.filter( ( s ) => s.kind === 'pile' && ( does === 'approach' || p.atHand.some( ( h ) => h.place === s.place ) ) ).reduce( ( n, s ) => n + ( ( s.shows?.items as Items | undefined )?.[ item ] ?? ( s.far ? 2 : 0 ) ), 0 );
		const n = does === 'consume' ? 1 : does === 'withdraw' || this.frozen ? 2 : place === GROUND ? lies() : carried( p, item );
		const values = { ...this.makes( place ), place: place === '' || place === GROUND ? '' : yieldsOf( place ).length > 0 ? this.say( `thing.${ place }` ) : this.thing( place ), item: item && this.counted( item, n ), where };
		// (a fire fed with more than one kind he carries: which, so the two read apart)
		const several = as === 'can' && ! this.frozen && does === 'fuel' && p.can.filter( ( c ) => c.does === 'fuel' && c.args.place === place ).length > 1 ? 'fuelWith' : does;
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
	pages(): MindPages & { news: string[]; earlier: string } {

		const { mind } = this.p, empty = this.say( 'empty' );
		return { ...new Remembering( this ).remembered(), now: this.now(), actions: this.actions(), self: this.self(), dream: mind.dream || empty, plan: mind.plan || empty };

	}

}

/** the one tool that retells the days grown old */
const EARLIER = 'earlier';

const columnOf = ( t: Telling, key: string, text: string ) => `${ t.say( 'column', { title: t.say( `title.${ key }` ), text } ) }\n`;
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

/** The six things on an islander's mind, word for word as he reads them; the days grown old are the
 * first of his memory, and what has just happened the last. */
export function mindPages( p: Perception ): MindPages {

	const { earlier, memory, news, ...rest } = new Telling( p ).pages();
	return { ...rest, memory: [ earlier, ...memory, ...news ].filter( Boolean ) };

}

/** What the body and the brain read and what they mean by it, from the catalogues. */
export const wordsReading: Reading = {

	decide( p ) {

		const t = new Telling( p ), { named, inHand } = t.options(), think = t.say( 'ask.think' );
		const ids = new Map<string, string>( [ ...named ].map( ( [ name, c ] ) => [ name, c.id ] ) );
		if ( inHand ) ids.set( t.goOn( inHand ), GO_ON );
		ids.set( think, THINK );
		return {
			request: {
				state: { [ t.say( 'ask.plan' ) ]: p.mind.plan || t.say( 'empty' ), [ t.say( 'ask.since' ) ]: new Remembering( t ).sincePlan().join( '\n' ) || t.say( 'empty' ), [ t.say( 'ask.now' ) ]: t.now() },
				questions: { next: { type: 'choice', instructions: t.say( 'ask.next' ), criteria: Object.fromEntries( [ ...ids.keys() ].map( ( name ) => [ name, null ] ) ) } },
			},
			ids,
		};

	},

	write( p, model ) {

		const t = new Telling( p ), { earlier, memory, news, ...page } = t.pages(), column = ( key: string, text: string ) => columnOf( t, key, text );
		// (the days grown old a block, then a line each: a blank line stands between them)
		const kept = [ ...earlier ? [ memory.length > 0 ? `${ earlier }\n` : earlier ] : [], ...memory ];
		return {
			tools: tools( t, model ),
			kept: kept.map( ( line, i ) => i === 0 ? column( 'memory', line ) : `${ line }\n` ),
			prompt: [
				...kept.length === 0 ? [ column( 'memory', t.say( 'empty' ) ) ] : [ '' ],
				...( [ 'now', 'actions', 'self', 'dream', 'plan' ] as const ).map( ( key ) => column( key, page[ key ] ) ),
				...news.length > 0 ? [ column( 'news', news.join( '\n' ) ) ] : [],
			].join( '\n' ),
		};

	},

	retell( p ) {

		const t = new Telling( p ), old = new Remembering( t ).grownOld();
		if ( ! old ) return null;
		const { text: memory, ...grown } = old;
		return {
			...grown,
			request: {
				tools: { [ EARLIER ]: tool( t.say( 'earlier.tool', { n: RETOLD_MOST[ countedBy( p.language ) ] } ), { text: text() } ) },
				kept: [],
				prompt: [ columnOf( t, 'memory', memory ), columnOf( t, 'self', t.self( true ) ), columnOf( t, 'news', t.say( 'earlier.ask', { day: old.to } ) ) ].join( '\n' ),
			},
			told: ( calls ) => ( calls.find( ( call ) => call.tool === EARLIER )?.args as { text?: unknown } | undefined )?.text,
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
