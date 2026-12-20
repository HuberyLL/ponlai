import { contentOf } from '../sim/activities.ts';
import type { Choice } from '../sim/activities.ts';
import type { PerceivedChat, Perception, RecentEvent, SeenPlace, ToolCall } from '../sim/agent.ts';
import { ATTRIBUTES, PEAK } from '../sim/attributes.ts';
import { ISLAND, ISLAND_POSTS, callsOn, directId, directWith } from '../sim/chat.ts';
import { timeOf } from '../sim/clock.ts';
import type { GameTime } from '../sim/clock.ts';
import type { Named, SimEvent } from '../sim/events.ts';
import { DIARY_MOST, DOCUMENTS, DOCUMENT_MOST, INTENT_MOST, NOTE_MOST, PLAYER, diaryLength } from '../sim/mind.ts';
import { NEED_GRADES, activityDef, activityDefs, bodyKeyDefs, buildingKind, itemKinds, needs, reactionKinds, yieldOf, yieldsOf } from '../sim/registry.ts';
import type { Attachment, ChatMessage, Items } from '../sim/types.ts';
import { activitySentence } from '../ui/data/activities.ts';
import type { Naming } from '../ui/data/activities.ts';
import { wordsIn } from '../ui/i18n/catalogue.ts';
import type { Words } from '../ui/i18n/catalogue.ts';
import { SOURCE_LOCALE, matchLocale } from '../ui/i18n/locales.ts';
import type { Reading } from './Brain.ts';
import type { ToolText } from './Models.ts';

// What an islander reads, in his own words: what he perceives put into the first person, both ways.
//
// What the body and the brain read (Brain.ts Reading), put together from what one islander perceives
// (sim/agent.ts) and the catalogue's words (its `islander` part), in the
// language the game's islanders think in; and what the brain answers, put back into the game's ids.
// No wording is here, only which words when.
//
// Everything is the islander's own voice: "I am a little cold", never "you are an islander who is
// cold", as the language model goes on from what it reads in the voice it reads (after OpenLife,
// Masumori et al. 2026, arXiv 2606.31046, whose agents read files they wrote themselves, with the
// assistant's framing taken away). Each side knows what it is: the body that it picks one action
// at a time and hands reading the chats, writing in them and deciding to the brain (`body.role`);
// the brain that the body does what its intent says, word for word (`brain.role`).
//
// - What he reads says what is so, never what to do about it. What can be counted by eye is told in
//   numbers (what he carries, what a store holds and when he last saw it, what lies about, what a
//   site still lacks, what an action brought in); what he feels is told in words, as a person feels
//   it.
// - Every line of what happened carries its fixed time (day and minute), never "just now", so what
//   he read before reads the same the next time.
// - The body reads its intent, the last few things that happened one by one (BODY_RECENT lines that
//   have words: it has to know the step it just took), and how things are now; it is asked one question, which of the
//   actions it can do now, going on with the one in hand, or thinking (Brain.ts).
// - The brain reads, from what stays the same to what changes most (Models.ts keeps the beginnings):
//   who it is and the island as everyone knows it, every content and what it offers
//   (`instructions`, word for word the same for every islander); then the chat of everyone, a
//   message a line, its writer by name, the island's own messages told as anyone tells what happened
//   (`shared`, word for word the same for every islander too, and it only grows); then who he is and
//   what happened, a line each, his chat with the player among it, steps of his own taken one after
//   another told as one line (`kept`, which only grows but where his diary changes, a day's few
//   times: it stands before what happened); then which of what happened he is soon to forget, his
//   three documents, his intent, what of his pool he disabled, how things are now, the notes he
//   reads now (sim/mind.ts `notesNow`: they change from one time to the next, so they stand among
//   what changes), what his body can do now, how far he has read each chat, and why he thinks
//   (`prompt`). What is in the chat of everyone is not told again among what happened
//   (sim/chat.ts ISLAND_POSTS).
// - His diary is read whole, each entry under the day it was written, after his account of earlier
//   days, with how much of it he has written of the most it holds. Which of what happened he is
//   soon to forget is told as the time up to which it goes (sim/senses.ts `fadingOf`), once, among
//   what changes, so the lines of what happened stay as they were read. The body reads none of it.
// - The body reads no message: how many of each chat he has not read, and from whom, is part of how
//   things are now.
// - A feeling that comes and goes is not a line of what happened, for either side: how he feels is
//   told now, with the last change and when it came.
// - A line of what happened names its places as they were told apart when it happened (events.ts
//   `names`), so what he read before reads the same once a site is built or another of its kind is
//   placed.
// - What others did in sight with what is everyone's (a store, a fire, a site, a hand-over) is among
//   what happened, with its numbers.

/** the last events the body reads, one by one */
const BODY_RECENT = 8;
/** what a mind's thought did beside writing in the chats, as the body is told it came with the
 * thought (`thought.*`) */
const MIND_KINDS: readonly string[] = [ 'planned', 'wrote', 'pooled', 'jotted', 'merged', 'noted' ];
/** the steps of one's own that one line of the brain's reading tells at most */
const LINE_STEPS = 6;
/** the hours each part of the day begins at */
const HOURS = [ [ 19, 'evening' ], [ 17, 'dusk' ], [ 14, 'afternoon' ], [ 11, 'noon' ], [ 7, 'morning' ], [ 5, 'dawn' ], [ 0, 'night' ] ] as const;
/** an attribute this far from an ordinary adult's is one he knows himself by */
const OUTSTANDING = 10;
/** the most names of the pool's rows told for one it does not have (first value) */
const NEAR_ROWS = 6;
/** the option ids the body may answer with beside its actions */
export const GO_ON = 'go on', THINK = 'think';
/** what the rules' reasons come to, for one who feels them and does not read them */
const WHY: readonly ( readonly [ RegExp, string ] )[] = [
	[ /no way|get there|nothing to go to/, 'way' ], [ /too heavy|cannot carry|fits/, 'heavy' ], [ /no longer marked/, 'unmarked' ],
	[ /holds no |holds 0|no .* in the bag|nothing here/, 'none' ], [ /full|no room|holds all/, 'full' ],
	[ /taken|asleep|occupied/, 'taken' ], [ /is gone|no place called/, 'gone' ],
];

type Values = Record<string, unknown>;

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
			place: ( place ) => place === undefined ? '' : this.place( place ),
		};

	}

	/** words of the catalogue's `islander` part */
	say( key: string, values?: Values ): string {

		return this.words.lookup( `islander.${ key }`, '', values );

	}

	list( names: readonly string[] ): string {

		return names.join( this.words.t( 'list.and' ) );

	}

	private sentences( of: readonly string[] ): string {

		return of.filter( Boolean ).join( this.words.locale === 'zh-CN' ? '' : ' ' );

	}

	// ------------------------------------------------------------------ names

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

	/** a place by its id, a kind of the land's resources by its own, a mark's by the resource it was
	 * made on */
	place( id: string ): string {

		const { lookup, t } = this.words;
		if ( this.p.names[ id ] !== undefined ) return this.p.names[ id ];
		// (in an event, as it was told apart then)
		const then = this.frozen?.[ id ];
		if ( then ) {

			const name = buildingKind( then.kind ) ? this.kind( then.kind ) : this.say( 'markedPlace', { place: this.kind( then.kind ) } );
			return then.n ? t( 'build.copy', { name, n: then.n } ) : name;

		}
		const kind = this.kindOf( id );
		if ( this.isResource( id ) ) {

			// (marks on several of a kind told apart, as buildings are)
			const name = this.say( 'markedPlace', { place: this.kind( kind ) } ), marks = this.p.work.filter( ( w ) => w.action !== undefined && w.kind === kind ).map( ( w ) => w.place ).sort(), n = marks.indexOf( id );
			return marks.length > 1 && n >= 0 ? t( 'build.copy', { name, n: n + 1 } ) : name;

		}
		if ( ! buildingKind( kind ) ) return lookup( `place_kind.${ kind }`, kind );
		const same = this.p.seen.filter( ( s ) => s.kind === kind ).map( ( s ) => s.place ).sort( ( a, b ) => Number( /\d+$/.exec( a )?.[ 0 ] ) - Number( /\d+$/.exec( b )?.[ 0 ] ) );
		const name = this.kind( kind ), n = same.indexOf( id );
		return same.length > 1 && n >= 0 ? t( 'build.copy', { name, n: n + 1 } ) : name;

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

	/** a content by its key, as the pool names it */
	content( key: string ): string {

		if ( key === 'self' ) return this.say( 'pool.self' );
		const [ ground, item ] = key.split( ':' );
		if ( ground === 'ground' && item && itemKinds().some( ( i ) => i.id === item ) ) return this.say( 'pool.ground', { item: this.item( item ) } );
		if ( yieldsOf( key ).length === 0 && itemKinds().some( ( i ) => i.id === key ) ) return this.item( key );
		return this.place( key );

	}

	/** what a kind of action is called in the pool: by its way or use where it has one */
	verb( does: string, args: Readonly<Record<string, string>> ): string {

		const how = args.way ?? args.use ?? ( does === 'doze' && args.place === 'ground' ? 'ground' : 'other' );
		const y = args.way === undefined ? undefined : yieldOf( this.kindOf( args.place ), args.way ), values = { item: this.item( y?.item ?? '' ) };
		return this.words.lookup( `islander.verb.${ does }.${ how }`, this.words.lookup( `islander.verb.${ does }.other`, does, values ), values );

	}

	// ------------------------------------------------------------------ time

	private at( time: GameTime ): string {

		return this.say( 'time', { day: time.day, clock: `${ String( time.hour ).padStart( 2, '0' ) }:${ String( time.minute ).padStart( 2, '0' ) }` } );

	}

	private tickTime( tick: number ): GameTime {

		return timeOf( tick, this.p.clock.startHour );

	}

	private part( hour: number ): string {

		return this.say( `part.${ HOURS.find( ( [ from ] ) => hour >= from )![ 1 ] }` );

	}

	// how long, from game seconds
	private lasted( seconds: number ): string {

		const minutes = Math.round( seconds / 60 );
		return minutes < 60 ? this.say( 'minutes', { n: Math.max( 1, minutes ) } ) : this.say( 'hours', { n: Math.round( minutes / 30 ) / 2 } );

	}

	// ------------------------------------------------------------------ who he is

	/** who he is, as he has always known it */
	self(): string {

		const { self, called, names, dead } = this.p, { people } = called;
		const known = ( ids: readonly string[] ) => this.list( ids.map( ( id ) => this.say( 'self.other', { name: this.person( id ), sex: this.say( `self.${ this.p.sexes[ id ] }` ) } ) ) );
		const others = known( Object.keys( names ).filter( ( id ) => id !== self.id && ! dead.includes( id ) ) );
		const build = ATTRIBUTES.map( ( a ) => self.attributes[ a ] >= PEAK + OUTSTANDING ? this.say( `self.more.${ a }` ) : self.attributes[ a ] <= PEAK - OUTSTANDING ? this.say( `self.less.${ a }` ) : '' );
		return [
			this.sentences( [ this.say( 'self.who', { name: self.name, age: self.age, sex: this.say( `self.${ self.sex }` ) } ), ...build ] ),
			this.sentences( [ others ? this.say( 'self.born', { people, names: others } ) : this.say( 'self.bornAlone', { people } ), dead.length > 0 ? this.say( 'self.dead', { names: known( dead ) } ) : '' ] ),
		].join( '\n\n' );

	}

	// ------------------------------------------------------------------ the island as everyone knows it

	/** every content of the island and what it offers, in an order that is the same for everyone:
	 * read as no one in particular, who knows of no death, so it is the same words for all */
	table(): string {

		const rows = new Map<string, string[]>(), people = new Set<string>(), anyone: Perception = { ...this.p, dead: [], self: { ...this.p.self, id: '' } };
		const order = ( key: string ) => [ key === 'self' ? 9 : yieldsOf( key ).length > 0 ? 2 : itemKinds().some( ( i ) => i.id === key ) ? 8 : this.p.names[ key ] !== undefined ? 7 : key.startsWith( 'ground:' ) ? 6 : this.isResource( key ) ? 3 : 1, key ] as const;
		for ( const def of activityDefs() ) for ( const entry of def.pool?.( anyone ) ?? [] ) {

			const key = def.content!( entry.args ), verb = this.verb( def.id, entry.args );
			if ( this.p.names[ key ] !== undefined ) people.add( key );
			const of = rows.get( key ) ?? [];
			if ( ! of.includes( verb ) ) of.push( verb );
			rows.set( key, of );

		}
		const lines: string[] = [], told = new Set<string>();
		for ( const key of [ ...rows.keys() ].sort( ( a, b ) => { const [ x, m ] = order( a ), [ y, n ] = order( b ); return x - y || m.localeCompare( n ); } ) ) {

			if ( this.p.names[ key ] !== undefined ) {

				// (every other person on one line, by no name: the same for all)
				if ( told.has( 'people' ) ) continue;
				told.add( 'people' );
				lines.push( this.say( 'table.people', { verbs: this.list( rows.get( [ ...people ][ 0 ] ) ?? [] ) } ) );
				continue;

			}
			const many = yieldsOf( key ).length > 0 && ! this.isResource( key );
			lines.push( this.say( many ? 'table.many' : 'table.row', { name: this.content( key ), verbs: this.list( rows.get( key ) ?? [] ) } ) );

		}
		return lines.join( '\n' );

	}

	/** what is so of the island for everyone: what can be eaten and drunk, what burns */
	facts(): string {

		const answers = itemKinds().filter( ( i ) => i.answers ).map( ( i ) => this.say( 'facts.answers', { item: this.item( i.id ), what: this.list( Object.keys( i.answers! ).map( ( need ) => this.say( `answers.${ need }` ) ) ) } ) );
		const burns = itemKinds().filter( ( i ) => i.supplies ).map( ( i ) => this.item( i.id ) );
		return this.sentences( [ ...answers, burns.length > 0 ? this.say( 'facts.burns', { items: this.list( burns ) } ) : '' ] );

	}

	// ------------------------------------------------------------------ now

	private body(): string[] {

		const { body, activity } = this.p, { health } = body;
		const felt = needs().map( ( need ) => this.say( `need.${ need.id }.${ NEED_GRADES.find( ( grade ) => ( body[ need.id ] as number ) > need.felt[ grade ] ) ?? 'dying' }` ) );
		for ( const { id } of bodyKeyDefs() ) if ( typeof body[ id ] === 'string' ) felt.push( this.say( `felt.${ id }.${ body[ id ] }` ) );
		felt.push( this.say( `feels.${ body.feels }` ) );
		if ( health < 80 ) felt.push( this.say( `health.${ health < 25 ? 'dying' : health < 50 ? 'ill' : 'poor' }` ) );
		const change = [ ...this.p.recent ].reverse().find( ( r ) => r.event.kind === 'state' );
		const carries = this.items( body.bag );
		return [
			this.say( 'now.time', { time: this.at( this.p.time ), part: this.part( this.p.time.hour ) } ),
			this.say( 'now.body', { feelings: felt.filter( Boolean ).join( this.words.t( 'list.then' ) ) } ),
			change ? this.say( 'now.change', { time: this.at( change.time ), what: this.stateWords( change.event ) } ) : '',
			carries ? this.say( 'now.bag', { items: carries } ) : this.say( 'now.bagNone' ),
			body.loadLimit - body.load < 1 ? this.say( 'now.bagFull' ) : '',
			activity ? this.say( 'now.doing', { activity: this.activity( activity.does, activity.args ) } ) : this.say( 'now.idle' ),
		];

	}

	private stateWords( e: SimEvent ): string {

		return e.kind === 'state' ? this.say( `state.${ e.state }.${ e.on ? 'on' : 'off' }` ) : '';

	}

	private company(): string[] {

		const { seen, names, self, dead } = this.p, near = seen.filter( ( s ) => s.kind === 'person' );
		const away = Object.keys( names ).filter( ( id ) => id !== self.id && ! dead.includes( id ) && ! near.some( ( s ) => s.place === id ) );
		return [
			...near.map( ( s ) => this.say( ! s.near ? 'now.personOff' : this.isFull( s ) ? 'now.personFull' : 'now.person', { name: this.person( s.place ), doing: this.words.lookup( `islander.seen.${ s.shows?.doing ?? 'idle' }`, this.say( 'seen.other' ) ) } ) ),
			near.length === 0 ? this.say( 'now.alone' ) : '',
			away.length > 0 ? this.say( 'now.away', { names: this.people( away ) } ) : '',
		];

	}

	// whether someone beside could take one more of nothing (sim/agent.ts `takes`)
	private isFull( s: SeenPlace ): boolean {

		return ( s.shows?.takes as string[] | undefined )?.length === 0;

	}

	// a finished building that has something to tell: a fire, a store
	private building( s: SeenPlace ): string {

		const shows = s.shows ?? {}, name = this.place( s.place );
		if ( shows.supply !== undefined ) {

			if ( ! shows.running ) return this.say( 'now.fireOut', { place: name } );
			const runs = buildingKind( s.kind )?.runs, stored = shows.stored as number, room = ( shows.most as number ) - stored;
			const fits = Object.entries( this.p.supplies[ shows.supply as string ] ?? {} ).map( ( [ item, gives ] ) => ( { item, n: Math.floor( room / gives ) } ) ).filter( ( f ) => f.n > 0 );
			return this.sentences( [
				this.say( 'now.fire', { place: name, hours: runs ? this.lasted( stored / runs.perHour * 3600 ) : '' } ),
				fits.length > 0 ? this.say( 'now.fireRoom', { items: fits.map( ( f ) => this.items( { [ f.item ]: f.n } ) ).join( this.say( 'or' ) ) } ) : this.say( 'now.fireFull' ),
				shows.warms ? this.say( 'now.fireWarm', { place: name } ) : '',
			] );

		}
		if ( ! buildingKind( s.kind )?.capacity ) return '';
		if ( shows.items === undefined ) return this.say( 'now.storeUnseen', { place: name } );
		const items = this.items( shows.items as Items ), room = shows.room as number;
		if ( ! shows.remembered ) return this.sentences( [ items ? this.say( 'now.store', { place: name, items } ) : this.say( 'now.storeEmpty', { place: name } ), this.say( 'now.storeRoom', { kg: Math.floor( room ) } ) ] );
		const when = shows.seenAt === undefined ? '' : this.at( this.tickTime( shows.seenAt as number ) );
		return items ? this.say( 'now.storeSeen', { place: name, items, time: when } ) : this.say( 'now.storeSeenEmpty', { place: name, time: when } );

	}

	private island(): string[] {

		const { seen, self } = this.p, out: string[] = [];
		for ( const s of seen ) {

			if ( ! buildingKind( s.kind ) || s.shows?.construction !== undefined ) continue;
			const told = this.building( s ), by = ( s.shows?.by as string[] | undefined ?? [] ).filter( ( id ) => id !== self.id );
			if ( told ) out.push( told );
			if ( by.length > 0 ) out.push( this.say( 'now.by', { names: this.people( by ), place: this.place( s.place ) } ) );

		}
		// (what lies in sight by number; what lies further off only by what it is)
		const lying: Items = {}, far = new Set<string>();
		for ( const { kind, shows, far: away } of seen ) if ( kind === 'pile' ) {

			if ( away ) for ( const item of shows?.lies as string[] ) far.add( item );
			else for ( const [ item, n ] of Object.entries( shows?.items as Items ) ) lying[ item ] = ( lying[ item ] ?? 0 ) + n;

		}
		const ground = this.items( lying ), further = [ ...far ].filter( ( item ) => ! ( item in lying ) ).sort();
		if ( ground ) out.push( this.say( 'now.ground', { items: ground } ) );
		if ( further.length > 0 ) out.push( this.say( 'now.groundFar', { items: this.list( further.map( ( item ) => this.item( item ) ) ) } ) );
		// why going to or taking from a kind is not among the options: the one stood at is picked
		// bare, or every one on the island is (the perception holds the nearest with something to
		// take, wherever they are)
		const has = ( s: SeenPlace, way: string ) => ( s.shows?.ways as Record<string, unknown> | undefined )?.[ way ] !== undefined;
		for ( const y of yieldsOf().filter( ( one ) => one.own ) ) {

			const of = seen.filter( ( s ) => s.kind === y.of );
			if ( ! of.some( ( s ) => has( s, y.id ) ) ) out.push( this.say( 'now.spent', { place: this.kind( y.of ) } ) );
			else if ( this.p.atHand.some( ( h ) => of.some( ( s ) => s.place === h.place && ! has( s, y.id ) ) ) ) out.push( this.say( 'now.bare', { place: this.kind( y.of ) } ) );

		}
		return out;

	}

	private asks(): string[] {

		const { work, called, self } = this.p, { player } = called, out = new Set<string>();
		for ( const w of work ) {

			const by = w.by.filter( ( id ) => id !== self.id ), place = this.place( w.place );
			if ( w.construction !== undefined ) {

				out.add( this.sentences( [ this.say( 'now.site', { player, place: this.kind( w.kind ) } ), w.needs ? this.say( 'now.siteNeeds', { items: this.items( w.needs ) } ) : this.say( 'now.siteReady' ) ] ) );

			} else if ( w.action !== undefined ) out.add( this.say( 'now.mark', { player, activity: this.markWords( w.place, w.action ) } ) );
			if ( by.length > 0 ) out.add( this.say( 'now.by', { names: this.people( by ), place } ) );

		}
		// (that none is waiting is said too: without it, a site only talked of in the chat reads as one there is)
		if ( ! work.some( ( w ) => w.construction !== undefined ) ) out.add( this.say( 'now.noSite', { player } ) );
		// (and that a site's needs are everyone's to see, said where they are read)
		else out.add( this.say( 'now.sitesSeen' ) );
		return [ ...out ];

	}

	// what a mark asks for, in words
	private markWords( place: string, action: string ): string {

		return this.isResource( place ) ? this.say( 'markTake', { verb: this.verb( 'harvest', { way: action, place } ), place: this.place( place ) } ) : this.say( 'markFuel', { place: this.place( place ) } );

	}

	/** how things are for him now: his body, those near him, what he has not read, the island, what
	 * the player asked for */
	now(): string {

		return [ this.body(), this.company(), this.unreadNow(), this.island(), this.asks() ].map( ( part ) => this.sentences( part ) ).filter( Boolean ).join( '\n' );

	}

	// ------------------------------------------------------------------ what he wrote to remember

	/** his diary whole: how much of it he has written, his account of earlier days, then each day's
	 * entries under the day */
	diary(): string {

		const { diary } = this.p.mind, out: string[] = [ this.say( 'diary.size', { n: diaryLength( diary ), most: DIARY_MOST } ) ];
		if ( diary.earlier ) out.push( this.say( 'diary.earlier', { text: diary.earlier } ) );
		let day = 0;
		for ( const e of diary.entries ) {

			const d = this.tickTime( e.tick ).day;
			if ( d !== day ) out.push( this.say( 'diary.day', { day: d } ) );
			day = d;
			out.push( this.say( 'entry', { name: e.text } ) );

		}
		return diary.earlier || diary.entries.length > 0 ? out.join( '\n' ) : this.say( 'blank' );

	}

	/** what a note is of, by name: the player, a person, a content as the pool names it */
	noteName( key: string ): string {

		return key === PLAYER || this.p.names[ key ] !== undefined ? this.person( key ) : this.content( key );

	}

	/** the notes he reads now, a line each with what it is of and when it was written; empty for
	 * none */
	notes(): string {

		return this.p.notes.map( ( n ) => this.say( 'note', { about: this.noteName( n.about ), text: n.text, time: this.at( this.tickTime( n.tick ) ) } ) ).join( '\n' );

	}

	/** which of what happened he is soon to forget: up to the time of the last of those to go that he
	 * has words for; empty for none */
	fading(): string {

		const going = this.p.recent.slice( 0, this.p.fading ).filter( ( r ) => ! ISLAND_POSTS.has( r.event.kind ) && this.phrase( r.event ) !== '' ).at( - 1 );
		return going ? this.say( 'fading', { time: this.at( going.time ) } ) : '';

	}

	/** everything he may write a note of by name, back to its key: the player, the islanders, every
	 * content of his pool but himself; and what is no longer there, so a note of it can be struck out
	 * and a new one told why it is not written: the dead, the contents of the notes he has */
	notables(): Map<string, string> {

		const out = new Map<string, string>();
		for ( const key of Object.keys( this.p.mind.notes ) ) out.set( this.noteName( key ), key );
		for ( const id of this.p.dead ) out.set( this.person( id ), id );
		for ( const [ name, key ] of this.rows() ) if ( ! key.includes( ' ' ) && key !== 'self' ) out.set( name, key );
		this.persons().forEach( ( id, name ) => out.set( name, id ) );
		out.set( this.p.called.player, PLAYER );
		return out;

	}

	// ------------------------------------------------------------------ the chats

	/** a chat by its name: the chat of everyone is the island's, his own with the player is named
	 * after the player */
	chatName( id: string ): string {

		return id === ISLAND ? this.p.called.island : directWith( id ) !== null ? this.say( 'chat.direct', { player: this.p.called.player } ) : id;

	}

	/** what of a chat he has not read: what others wrote since the last he read (reactions are read
	 * with the chat) */
	unread( c: PerceivedChat ): ChatMessage[] {

		return c.shown.filter( ( m ) => m.n > c.read && m.from !== this.p.self.id && m.reaction === undefined );

	}

	// how many of each chat he has not read, and from whom, and whether one names him
	private unreadNow(): string[] {

		const me = this.p.self.id;
		return this.p.chat.map( ( c ) => {

			const unread = this.unread( c );
			if ( unread.length === 0 ) return '';
			const by = new Map<string, number>();
			for ( const m of unread ) by.set( m.from, ( by.get( m.from ) ?? 0 ) + 1 );
			const from = this.list( [ ...by ].map( ( [ who, n ] ) => this.say( 'now.unreadFrom', { who: who === 'island' ? this.say( 'now.unreadIsland' ) : this.person( who ), n } ) ) );
			const named = unread.some( ( m ) => m.at === 'all' || ( Array.isArray( m.at ) && m.at.includes( me ) ) );
			return this.sentences( [ this.say( 'now.unread', { chat: this.chatName( c.id ), n: unread.length, from } ), named ? this.say( 'now.unreadNamed' ) : '' ] );

		} );

	}

	// what a message carries, by name
	private attached( a: Attachment ): string {

		if ( a.kind === 'person' ) return this.person( a.id );
		if ( a.kind === 'item' ) return this.item( a.id );
		return buildingKind( this.kindOf( a.id ) ) ? this.place( a.id ) : this.kind( this.kindOf( a.id ) );

	}

	private mentioned( at: readonly string[] | 'all' ): string {

		return at === 'all' ? this.say( 'chat.everyone' ) : this.people( at );

	}

	/** a reaction's name */
	reaction( id: string ): string {

		return this.say( `reaction.${ id }` );

	}

	/** a message of a chat as everyone reads it: its number, its time, who wrote it by name (never
	 * "I", so it reads the same to all), whom it names, its words, what it carries */
	message( m: ChatMessage ): string {

		const n = m.n, when = this.at( this.tickTime( m.tick ) );
		if ( m.event ) {

			const what = this.phrase( m.event );
			return what ? this.say( 'chat.island', { n, when, what } ) : '';

		}
		const who = this.person( m.from );
		if ( m.reaction ) return this.say( 'chat.reaction', { n, when, who, to: m.reaction.to, reaction: this.reaction( m.reaction.kind ) } );
		if ( m.words === undefined ) return this.say( 'chat.nudge', { n, when, who, names: this.mentioned( m.at ?? [] ) } );
		return this.say( 'chat.message', { n, when, who, words: m.words, at: m.at ? this.say( 'chat.at', { names: this.mentioned( m.at ) } ) : '', with: m.with ? this.as( m, () => this.say( 'chat.with', { what: this.attached( m.with! ) } ) ) : '' } );

	}

	/** the chat of everyone as everyone reads it, a block a message after its title */
	islandChat(): string[] {

		const c = this.p.chat.find( ( one ) => one.id === ISLAND );
		if ( ! c ) return [];
		const title = this.say( 'title.chat', { chat: this.p.called.island } );
		return [ `${ title }\n\n${ c.earlier ? `${ this.say( 'chat.earlier' ) }\n` : '' }`, ...c.shown.map( ( m ) => this.message( m ) ).filter( Boolean ).map( ( line ) => `${ line }\n` ) ];

	}

	/** how far he has read each chat that has more */
	readTo(): string {

		const lines = this.p.chat.filter( ( c ) => this.unread( c ).length > 0 ).map( ( c ) => this.say( 'read.upTo', { chat: this.chatName( c.id ), n: c.read } ) );
		return lines.length > 0 ? lines.join( '\n' ) : this.say( 'read.all' );

	}

	/** what the player wrote to him that he has not read: in their chat, naming him, a nudge */
	calledBy(): string[] {

		const me = this.p.self.id, { player } = this.p.called, out = new Set<string>();
		for ( const c of this.p.chat ) for ( const m of this.unread( c ) ) {

			if ( ! callsOn( m, me ) ) continue;
			out.add( this.say( m.group === directId( me ) ? 'why.direct' : m.words === undefined ? 'why.nudged' : 'why.named', { player, chat: this.chatName( m.group ) } ) );

		}
		return [ ...out ];

	}

	/** whether he has messages to read and none of them is to him (in his own chat, or naming him or
	 * everyone): told, so a call to read them does not read as someone waiting for his answer */
	unreadToOthers(): boolean {

		const me = this.p.self.id, unread = this.p.chat.flatMap( ( c ) => this.unread( c ) );
		return unread.length > 0 && ! unread.some( ( m ) => m.group === directId( me ) || m.at === 'all' || ( m.at?.includes( me ) ?? false ) );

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
			// (what is written in his chat with the player, as a line of what happened to him)
			case 'said': {

				if ( e.group !== directId( me ) ) return '';
				const values = { n: e.n, player, words: e.words ?? '', with: e.with ? this.say( 'chat.with', { what: this.attached( e.with ) } ) : '' };
				return this.say( e.who === me ? 'said.toPlayer' : e.words === undefined ? 'said.nudged' : 'said.fromPlayer', values );

			}
			case 'reacted': return e.group === directId( me ) ? this.say( e.who === me ? 'said.reactedMe' : 'said.reacted', { n: e.n, player, to: e.to, reaction: this.reaction( e.reaction ) } ) : '';
			// (what he gave himself, his own step tells)
			case 'gave': return e.who === me ? '' : this.say( `happened.${ e.to === me ? 'given' : 'gaveOther' }`, { who: this.person( e.who ), to: this.person( e.to ), items: this.items( { [ e.item ]: e.count } ) } );
			case 'outcome': {

				// (what another did with what is everyone's, in sight)
				const place = ( e.call.args as { place: string; action: string } ).place, action = ( e.call.args as { action: string } ).action, moved = e.moved?.[ e.who ] ?? {};
				const then = e.names?.[ place ], site = then ? then.site === true : this.p.work.some( ( w ) => w.place === place && w.construction !== undefined ) || /site/.test( place );
				const into = this.items( moved, - 1 ), out = this.items( moved );
				const kind = action === 'feed' ? 'fuel' : into ? site ? 'deliver' : 'deposit' : 'withdraw';
				return into || out ? this.say( `saw.${ kind }`, { who: this.person( e.who ), place: this.place( place ), items: into || out } ) : '';

			}
			case 'landed': return e.who === me ? '' : this.say( 'happened.landed', { who: this.person( e.who ) } );
			case 'died': return this.words.lookup( `islander.died.${ e.cause }`, this.say( 'died.other', { who: this.person( e.who ) } ), { who: this.person( e.who ) } );
			case 'placed': return this.say( 'happened.placed', { player, place: this.kind( e.of ) } );
			case 'built': return this.say( 'happened.built', { place: this.place( e.building ) } );
			case 'started': case 'stopped': return this.say( `happened.${ e.kind }`, { place: this.place( e.building ) } );
			case 'low': return this.say( 'happened.low', { place: this.place( e.building ), time: this.lasted( e.hours * 3600 ) } );
			case 'marked': return this.say( 'happened.marked', { player, activity: this.markWords( e.place, e.action ) } );
			case 'unmarked': return this.say( `happened.${ e.done ? 'cleared' : 'unmarked' }`, { player, activity: this.markWords( e.place, e.action ) } );
			case 'thought': return e.failed ? this.say( 'happened.blank' ) : '';
			case 'planned': return this.say( 'happened.intended' );
			case 'wrote': return this.say( 'happened.wrote', { document: this.say( `document.${ e.document }` ) } );
			case 'pooled': return this.say( e.on ? 'happened.enabled' : 'happened.disabled', { rows: this.list( e.rows.map( ( row ) => this.row( row ) ) ) } );
			case 'misnamed': {

				const maybe = [ ...new Set( e.rows.flatMap( ( row ) => this.nearRows( row ) ) ) ];
				return this.sentences( [ this.say( e.on ? 'happened.misnamedOn' : 'happened.misnamedOff', { rows: this.list( e.rows.map( ( text ) => this.say( 'quoted', { text } ) ) ) } ),
					maybe.length > 0 ? this.say( 'happened.maybe', { rows: this.list( maybe.map( ( text ) => this.say( 'quoted', { text } ) ) ) } ) : '' ] );

			}
			case 'overran': {

				if ( e.memory === 'diary' ) return e.text === undefined ? this.say( 'happened.diaryLong', { size: e.size ?? 0, most: DIARY_MOST } ) : this.say( 'happened.diaryFull', { room: e.room ?? 0, size: e.size ?? 0, text: e.text } );
				if ( e.memory === 'merge' ) return this.say( 'happened.unmerged' );
				if ( e.memory === 'note' ) return this.say( 'happened.noteLong', { about: this.noteName( e.about ?? '' ) } );
				return e.document ? this.say( 'happened.unwritten', { document: this.say( `document.${ e.document }` ) } ) : this.say( 'happened.unintended' );

			}
			case 'jotted': return this.say( 'happened.jotted' );
			case 'merged': return this.say( 'happened.merged', { day: e.through } );
			case 'noted': return this.say( e.cleared ? 'happened.unnoted' : 'happened.noted', { about: this.noteName( e.about ) } );
			case 'unnoted': return e.gone ? this.say( 'happened.gone', { about: this.noteName( e.about ) } ) : this.say( 'happened.nameless', { about: this.say( 'quoted', { text: e.about } ) } );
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
		const values = { place: args.place === undefined ? '' : this.place( args.place ), item: this.item( args.item ?? '' ), took, gave, person: this.person( args.place ?? '' ), lasted: e.since === undefined ? '' : this.lasted( e.tick - e.since ) };
		const how = args.way ?? args.use ?? ( e.does === 'approach' && args.place === 'ground' ? 'ground' : e.does === 'doze' && args.place === 'ground' ? 'ground' : 'other' );
		return this.words.lookup( `islander.did.${ e.does }.${ how }`, this.say( `did.${ e.does }.other`, values ) || this.activity( e.does, args ), values );

	}

	/** a row of the pool by its key, as the brain names it */
	row( key: string ): string {

		const [ content, does ] = key.split( ' ' );
		if ( does === undefined ) return this.content( content );
		const entry = activityDef( does )?.pool?.( this.p ).find( ( c ) => activityDef( does )!.content!( c.args ) === content );
		return this.say( 'pool.row', { content: this.content( content ), verb: this.verb( does, entry?.args ?? {} ) } );

	}

	/** what happened lately, a line each with its time, one by one: the body's reading */
	recentSteps(): string {

		// (what the brain did the line of its thought tells; how he feels, how things are now; what is
		// written in the chats the body never reads, only how many it has not and from whom (`now`); the
		// last lines that have words, so a run of what has none takes no room from its last step)
		const told = this.p.recent.filter( ( r ) => ! ( MIND_KINDS.includes( r.event.kind ) || [ 'unnoted', 'misnamed', 'overran', 'said', 'reacted' ].includes( r.event.kind ) ) );
		return told.map( ( r ) => this.line( r.time, this.phrase( r.event ) || this.thoughtWords( r ) ) ).filter( ( l ) => l !== '' ).slice( - BODY_RECENT ).join( '\n' );

	}

	// what thinking came to, for the body: the things the brain did that came with it
	private thoughtWords( r: RecentEvent ): string {

		const e = r.event;
		if ( e.kind !== 'thought' ) return '';
		if ( e.failed ) return this.say( 'happened.blank' );
		const me = this.p.self.id, after = this.p.recent.filter( ( o ) => o.event.tick === e.tick && 'who' in o.event && o.event.who === me && MIND_KINDS.includes( o.event.kind ) ).map( ( o ) => o.event.kind === 'merged' ? 'jotted' : o.event.kind as string );
		// (what it wrote in the chats, from the chats: the chat of everyone is not among what happened)
		const wrote = this.p.chat.flatMap( ( c ) => c.shown ).filter( ( m ) => m.from === me && m.tick === e.tick ).map( ( m ) => m.reaction ? 'reacted' : 'said' );
		const did = [ ...new Set( [ ...wrote, ...after ].map( ( kind ) => this.say( `thought.${ kind }` ) ) ) ];
		// (that the intent stands is said: told only what else it did, the body reads it as undone)
		return did.length === 0 ? this.say( 'thought.nothing' ) : this.say( after.includes( 'planned' ) ? 'thought.did' : 'thought.kept', { did: this.list( did ) } );

	}

	private line( time: GameTime, what: string ): string {

		return what ? this.say( 'line', { when: this.at( time ), what } ) : '';

	}

	/** what happened, oldest first, a line each, the steps of his own one after another as one line
	 * (at most LINE_STEPS): the brain's reading. The last line is apart: it may yet grow. */
	recentLines(): { kept: string[]; open: string } {

		const lines: string[] = [];
		let steps: { time: GameTime; e: Extract<SimEvent, { kind: 'finished' }> }[] = [];
		const close = () => {

			if ( steps.length === 0 ) return;
			lines.push( this.line( steps[ 0 ].time, this.joined( steps.map( ( s ) => s.e ) ) ) );
			steps = [];

		};
		for ( const r of this.p.recent ) {

			const e = r.event;
			if ( e.kind === 'finished' && e.who === this.p.self.id ) {

				if ( steps.length >= LINE_STEPS ) close();
				steps.push( { time: r.time, e } );
				continue;

			}
			// (what the island posted in the chat of everyone is read there)
			const what = ISLAND_POSTS.has( e.kind ) ? '' : this.phrase( e );
			if ( ! what ) continue;
			close();
			lines.push( this.line( r.time, what ) );

		}
		close();
		return { kept: lines.slice( 0, - 1 ), open: lines.at( - 1 ) ?? '' };

	}

	// steps of one's own told together: going somewhere is left out where what one did there follows
	private joined( steps: readonly Extract<SimEvent, { kind: 'finished' }>[] ): string {

		const told = steps.filter( ( e, i ) => ! ( e.does === 'approach' && e.outcome === 'done' && steps[ i + 1 ]?.outcome === 'done' && contentOf( steps[ i + 1 ] ) === contentOf( e ) ) );
		return this.say( 'did.joined', { steps: told.map( ( e ) => this.as( e, () => this.step( e ) ) ).join( this.words.t( 'list.then' ) ) } );

	}

	// ------------------------------------------------------------------ the body's options

	/** the actions he can do now by their sentence, each a different one, and the one in hand apart */
	options(): { named: Map<string, Choice>; inHand: Choice | undefined } {

		const named = new Map<string, Choice>();
		let inHand: Choice | undefined;
		for ( const c of this.p.can ) {

			if ( c.doing ) {

				inHand = c;
				continue;

			}
			let name = this.activity( c.does, c.args );
			for ( let n = 2; named.has( name ); n ++ ) name = this.words.t( 'build.copy', { name: this.activity( c.does, c.args ), n } );
			named.set( name, c );

		}
		return { named, inHand };

	}

	/** what there is to add to an option's sentence: the player asked for it, what it is good for */
	note( c: Choice ): string | null {

		const { player } = this.p.called, notes: string[] = [];
		if ( c.asked ) notes.push( this.say( c.does === 'deliver' || c.does === 'construct' ? 'option.site' : 'option.asked', { player } ) );
		if ( c.gives !== undefined ) for ( const need in this.p.answers ) if ( this.p.answers[ need ][ c.gives ] && ( c.does === 'consume' || c.does === 'harvest' ) ) notes.push( this.say( `answers.${ need }` ) );
		if ( c.does === 'doze' ) notes.push( this.say( 'option.sleep' ) );
		return notes.length > 0 ? notes.join( this.words.t( 'list.then' ) ) : null;

	}

	/** what of his pool he has disabled, by name */
	disabled(): string[] {

		return this.p.mind.disabled.map( ( key ) => this.row( key ) );

	}

	/** the names of his pool's rows a name not among them may have meant: those of a content whose
	 * name it holds, or that hold it (at most NEAR_ROWS) */
	nearRows( name: string ): string[] {

		const sep = this.say( 'pool.row', { content: '', verb: '' } ).trim(), wanted = name.trim();
		const out = [ ...this.rows().keys() ].filter( ( row ) => {

			const content = row.split( sep )[ 0 ].trim();
			return content !== '' && ( wanted.includes( content ) || row.includes( wanted ) );

		} );
		return out.slice( 0, NEAR_ROWS );

	}

	/** every row of his pool by its name, and every content alone, back to its key */
	rows(): Map<string, string> {

		const out = new Map<string, string>();
		for ( const def of activityDefs() ) for ( const entry of def.pool?.( this.p ) ?? [] ) {

			const key = def.content!( entry.args );
			out.set( this.content( key ), key );
			out.set( this.say( 'pool.row', { content: this.content( key ), verb: this.verb( def.id, entry.args ) } ), `${ key } ${ def.id }` );

		}
		return out;

	}

	/** the chats he is in by name, back to their ids */
	chats(): Map<string, string> {

		return new Map( this.p.chat.map( ( c ) => [ this.chatName( c.id ), c.id ] ) );

	}

	/** the islanders by name, back to their ids (those he can name in a message) */
	persons(): Map<string, string> {

		return new Map( Object.keys( this.p.names ).filter( ( id ) => id !== this.p.self.id && ! this.p.dead.includes( id ) ).map( ( id ) => [ this.person( id ), id ] ) );

	}

	/** what a message may carry, by name, back to its id: an islander, a kind of item, a place in
	 * sight or a building */
	things(): Map<string, string> {

		const out = new Map<string, string>();
		for ( const s of this.p.seen ) if ( s.kind !== 'pile' ) out.set( s.kind === 'person' ? this.person( s.place ) : this.place( s.place ), s.place );
		for ( const i of itemKinds() ) out.set( this.item( i.id ), i.id );
		for ( const [ name, id ] of this.persons() ) out.set( name, id );
		return out;

	}

	/** the kinds of reaction by name, back to their ids */
	reactions(): Map<string, string> {

		return new Map( reactionKinds().map( ( r ) => [ this.reaction( r.id ), r.id ] ) );

	}

}

/** Chats as one islander reads them, whole, each under its title, a line a message (the chat of
 * everyone as everyone reads it, his own with the player as one of the two): for a reader of the
 * game's own, never for the models, which read them as Telling lays them out. */
export function chatRecord( p: Perception, chats: readonly PerceivedChat[] ): string {

	const t = new Telling( p );
	return chats.map( ( c ) => [ t.say( 'title.chat', { chat: t.chatName( c.id ) } ), '', ...c.shown.map( ( m ) => t.message( m ) ).filter( Boolean ) ].join( '\n' ) ).join( '\n\n' );

}

const text = ( description: string ) => ( { type: 'string', description } );
const tool = ( description: string, properties: Record<string, unknown>, required: string[] ): ToolText => ( { description, schema: { type: 'object', properties, required, additionalProperties: false } } );

/** The tools the brain is told of: the same words for every islander of a game (the chats are
 * named alike for all: the island's, and the one with the player). */
function tools( t: Telling, player: string ): Record<string, ToolText> {

	const rows = { type: 'array', items: { type: 'string' }, description: t.say( 'tool.rows' ) };
	return {
		send: tool( t.say( 'tool.send' ), {
			chat: { type: 'string', enum: [ ...t.chats().keys() ], description: t.say( 'tool.sendChat' ) },
			words: text( t.say( 'tool.sendWords' ) ),
			at: { type: 'array', items: { type: 'string' }, description: t.say( 'tool.sendAt', { everyone: t.say( 'chat.everyone' ), player } ) },
			with: text( t.say( 'tool.sendWith' ) ),
		}, [ 'chat', 'words' ] ),
		react: tool( t.say( 'tool.react' ), { message: { type: 'integer', description: t.say( 'tool.reactMessage' ) }, reaction: { type: 'string', enum: [ ...t.reactions().keys() ], description: t.say( 'tool.reactReaction' ) } }, [ 'message', 'reaction' ] ),
		intend: tool( t.say( 'tool.intend', { most: INTENT_MOST } ), { text: text( t.say( 'tool.intendText' ) ) }, [ 'text' ] ),
		disable: tool( t.say( 'tool.disable' ), { rows }, [ 'rows' ] ),
		enable: tool( t.say( 'tool.enable' ), { rows }, [ 'rows' ] ),
		write: tool( t.say( 'tool.write', { most: DOCUMENT_MOST } ), { document: { type: 'string', enum: DOCUMENTS.map( ( d ) => t.say( `document.${ d }` ) ), description: t.say( 'tool.writeDocument' ) }, text: text( t.say( 'tool.writeText' ) ) }, [ 'document', 'text' ] ),
		diary: tool( t.say( 'tool.diary', { most: DIARY_MOST } ), { text: text( t.say( 'tool.diaryText' ) ) }, [ 'text' ] ),
		merge: tool( t.say( 'tool.merge', { most: DIARY_MOST } ), { through: { type: 'integer', description: t.say( 'tool.mergeThrough' ) }, text: text( t.say( 'tool.mergeText' ) ) }, [ 'through', 'text' ] ),
		note: tool( t.say( 'tool.note', { most: NOTE_MOST } ), { about: text( t.say( 'tool.noteAbout', { player } ) ), text: text( t.say( 'tool.noteText' ) ) }, [ 'about', 'text' ] ),
	};

}

/** What the body and the brain read and what they mean by it, from the catalogues. */
export const wordsReading: Reading = {

	decide( p ) {

		const t = new Telling( p ), { named, inHand } = t.options();
		const fields = { intent: t.say( 'field.intent' ), recent: t.say( 'field.recent' ), now: t.say( 'field.now' ) };
		const criteria: Record<string, string | null> = Object.fromEntries( [ ...named ].map( ( [ name, c ] ) => [ name, t.note( c ) ] ) );
		const goOn = t.say( 'body.goOn' ), think = t.say( 'body.think' );
		if ( inHand ) criteria[ goOn ] = t.say( 'body.goOnNote', { activity: t.activity( inHand.does, inHand.args ) } );
		criteria[ think ] = t.say( 'body.thinkNote' );
		const ids = new Map<string, string>( [ ...named ].map( ( [ name, c ] ) => [ name, c.id ] ) );
		if ( inHand ) ids.set( goOn, GO_ON );
		ids.set( think, THINK );
		return {
			request: {
				state: { [ fields.intent ]: p.mind.intent || t.say( 'empty' ), [ fields.recent ]: t.recentSteps() || t.say( 'empty' ), [ fields.now ]: t.now() },
				questions: { next: { type: 'choice', instructions: `${ t.say( 'body.role' ) }\n\n${ t.say( 'body.ask', fields ) }`, criteria } },
			},
			ids,
		};

	},

	write( p, why ) {

		const t = new Telling( p ), { player } = p.called, title = ( key: string, values?: Values ) => t.say( `title.${ key }`, values );
		const { named, inHand } = t.options(), { kept, open } = t.recentLines();
		const options = [ ...named ].map( ( [ name, c ] ) => t.say( 'entry', { name: [ name, t.note( c ) ].filter( Boolean ).join( t.say( 'noteJoin' ) ) } ) );
		if ( inHand ) options.unshift( t.say( 'entry', { name: t.say( 'option.inHand', { activity: t.activity( inHand.does, inHand.args ) } ) } ) );
		const called = why.includes( 'spoken-to' ) ? t.calledBy() : [], disabled = t.disabled(), fading = t.fading(), notes = t.notes();
		return {
			tools: tools( t, player ),
			instructions: t.say( 'brain.role', {
				people: p.called.people, island: p.called.island, leader: player, player: t.say( 'brain.player', { player } ), facts: t.facts(), table: t.table(),
				papers: t.say( 'brain.papers', Object.fromEntries( DOCUMENTS.map( ( d ) => [ d, t.say( `document.${ d }` ) ] ) ) ),
			} ),
			shared: t.islandChat(),
			kept: [ `${ t.self() }\n\n${ title( 'diary' ) }\n\n${ t.diary() }\n\n${ title( 'recent' ) }\n`, ...kept.map( ( line ) => `${ line }\n` ) ],
			prompt: [
				open,
				'',
				...fading ? [ fading, '' ] : [],
				...DOCUMENTS.map( ( d ) => `${ title( 'file', { title: t.say( `document.${ d }` ) } ) }\n\n${ p.mind.documents[ d ] || t.say( 'blank' ) }\n` ),
				`${ title( 'intent' ) }\n\n${ p.mind.intent || t.say( 'blank' ) }\n`,
				`${ title( 'disabled' ) }\n\n${ disabled.length > 0 ? disabled.map( ( name ) => t.say( 'entry', { name } ) ).join( '\n' ) : t.say( 'none' ) }\n`,
				`${ title( 'now' ) }\n\n${ t.now() }\n`,
				...notes ? [ `${ title( 'notes' ) }\n\n${ notes }\n` ] : [],
				`${ title( 'options' ) }\n\n${ options.join( '\n' ) }\n`,
				`${ title( 'read' ) }\n\n${ t.readTo() }\n`,
				[ ...called, why.some( ( w ) => w !== 'spoken-to' ) || called.length === 0 ? t.say( 'why.body' ) : '', t.unreadToOthers() ? t.say( 'why.unread' ) : '' ].filter( Boolean ).join( '\n' ),
			].join( '\n' ),
		};

	},

	// (a name it made up goes through as it wrote it, and the game refuses it: sim/agent.ts `act`)
	calls( p, calls ) {

		const t = new Telling( p ), rows = t.rows(), persons = new Map( [ ...t.persons(), [ p.called.player, 'player' ] ] ), everyone = t.say( 'chat.everyone' );
		const documents = new Map( DOCUMENTS.map( ( d ) => [ t.say( `document.${ d }` ), d as string ] ) );
		const back = ( names: ReadonlyMap<string, string>, name: unknown ) => names.get( typeof name === 'string' ? name.trim() : name as string ) ?? name;
		return calls.map( ( { tool, args } ): ToolCall => {

			if ( typeof args !== 'object' || args === null ) return { tool, args };
			// (an argument left empty is one left out)
			const given: Record<string, unknown> = Object.fromEntries( Object.entries( args ).filter( ( [ , value ] ) => value !== null ) );
			if ( tool === 'send' ) {

				given.chat = back( t.chats(), given.chat );
				// (whom it names: everyone, or islanders by name; none named, none)
				const at = typeof given.at === 'string' ? [ given.at ] : given.at;
				if ( Array.isArray( at ) ) given.at = at.some( ( name ) => typeof name === 'string' && name.trim() === everyone ) ? 'all' : at.map( ( name ) => back( persons, name ) );
				if ( Array.isArray( given.at ) && given.at.length === 0 ) delete given.at;
				if ( given.with === '' ) delete given.with;
				else if ( given.with !== undefined ) given.with = back( t.things(), given.with );
				if ( given.words === '' ) delete given.words;

			}
			if ( tool === 'react' ) {

				given.reaction = back( t.reactions(), given.reaction );
				if ( typeof given.message === 'string' ) given.message = Number( given.message.replace( /^#/, '' ) );

			}
			if ( tool === 'write' ) given.document = back( documents, given.document );
			if ( tool === 'note' ) given.about = back( t.notables(), given.about );
			// (a day as one may write it: 3, "3", "第3天", "day 3")
			if ( tool === 'merge' && typeof given.through === 'string' && /\d+/.test( given.through ) ) given.through = Number( /\d+/.exec( given.through )![ 0 ] );
			if ( ( tool === 'disable' || tool === 'enable' ) && Array.isArray( given.rows ) ) given.rows = given.rows.map( ( row ) => back( rows, row ) );
			return { tool, args: given };

		} );

	},

};
