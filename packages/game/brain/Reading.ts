import { contentOf } from '../sim/activities.ts';
import type { Choice } from '../sim/activities.ts';
import type { Perception, RecentEvent, SeenPlace, ToolCall } from '../sim/agent.ts';
import { ATTRIBUTES, PEAK } from '../sim/attributes.ts';
import { timeOf } from '../sim/clock.ts';
import type { GameTime } from '../sim/clock.ts';
import type { Named, SimEvent } from '../sim/events.ts';
import { DIARY_MOST, DOCUMENTS, DOCUMENT_MOST, INTENT_MOST, NOTE_MOST, PLAYER, diaryLength } from '../sim/mind.ts';
import { NEED_GRADES, activityDef, activityDefs, bodyKeyDefs, buildingKind, itemKinds, needs, reactionKinds, yieldOf, yieldsOf } from '../sim/registry.ts';
import type { Items, Member } from '../sim/types.ts';
import { activitySentence } from '../ui/data/activities.ts';
import type { Naming } from '../ui/data/activities.ts';
import { wordsIn } from '../ui/i18n/catalogue.ts';
import type { Words } from '../ui/i18n/catalogue.ts';
import { SOURCE_LOCALE, matchLocale } from '../ui/i18n/locales.ts';
import type { Reading } from './Brain.ts';
import type { ToolText } from './Waking.ts';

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
// at a time and hands listening, speaking and deciding to the brain (`body.role`);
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
//   (`instructions`, word for word the same for every islander); then who he is and what happened,
//   a line each, the words he heard and said among it, steps of his own taken one after another
//   told as one line (`kept`, which only grows but where his diary changes, a day's few times: it
//   stands before what happened); then which of what happened he is soon to forget, his three
//   documents, his intent, what of his pool he disabled, how things are now (his age and who hears
//   him now among it: an age that changes once a game day would rewrite the whole of `kept`), the notes he reads now (sim/mind.ts `notesNow`: they change from one time to the
//   next, so they stand among what changes), what his body can do now, and why he thinks
//   (`prompt`).
// - His diary is read whole, each entry under the day it was written, after his account of earlier
//   days, with how much of it he has written of the most it holds. Which of what happened he is
//   soon to forget is told as the time up to which it goes (sim/senses.ts `fadingOf`), once, among
//   what changes, so the lines of what happened stay as they were read. The body reads none of it.
// - The body reads no words: that someone spoke to him, or to someone else beside him, is a line of
//   what happened without them. The brain reads every line he heard with whom it was said to.
// - A feeling that comes and goes is not a line of what happened, for either side: how he feels is
//   told now, with the last change and when it came.
// - A line of what happened names its places as they were told apart when it happened (events.ts
//   `names`), so what he read before reads the same once a site is built or another of its kind is
//   placed.
// - What others did in sight with what is everyone's (a store, a fire, a site, a hand-over) is among
//   what happened, with its numbers.

/** the last events the body reads, one by one */
const BODY_RECENT = 8;
/** what a mind's thought did beside speaking, as the body is told it came with the thought
 * (`thought.*`) */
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
			this.sentences( [ this.say( 'self.who', { name: self.name, sex: this.say( `self.${ self.sex }` ) } ), ...build ] ),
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
		// (that none is waiting is said too: without it, a site only talked of reads as one there is)
		if ( ! work.some( ( w ) => w.construction !== undefined ) ) out.add( this.say( 'now.noSite', { player } ) );
		// (and that a site's needs are everyone's to see, said where they are read)
		else out.add( this.say( 'now.sitesSeen' ) );
		return [ ...out ];

	}

	// what a mark asks for, in words
	private markWords( place: string, action: string ): string {

		return this.isResource( place ) ? this.say( 'markTake', { verb: this.verb( 'harvest', { way: action, place } ), place: this.place( place ) } ) : this.say( 'markFuel', { place: this.place( place ) } );

	}

	/** how things are for him now: his body (and, for the brain, his age), those near him (and, for
	 * the brain, who hears him), the island, what the player asked for */
	now( brain = false ): string {

		// (his age, for the brain: it changes once a game day, so it stands among what changes, never in
		// his own beginning that the vendor keeps)
		return [ [ brain ? this.say( 'now.age', { age: this.p.self.age } ) : '', ...this.body() ], [ ...this.company(), brain ? this.earshot() : '' ], this.island(), this.asks() ].map( ( part ) => this.sentences( part ) ).filter( Boolean ).join( '\n' );

	}

	// who hears him now, so whom he can speak to beside the player
	private earshot(): string {

		const { earshot, called } = this.p;
		return earshot.length > 0 ? this.say( 'now.hears', { names: this.people( earshot ), player: called.player } ) : this.say( 'now.hearsNone', { player: called.player } );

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

		const going = this.p.recent.slice( 0, this.p.fading ).filter( ( r ) => this.phrase( r.event ) !== '' ).at( - 1 );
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

	// ------------------------------------------------------------------ words

	/** a reaction's words */
	reaction( id: string ): string {

		return this.say( `reaction.${ id }` );

	}

	// whom words were said to, by name: "me" among them first
	private hearers( to: readonly Member[] ): string {

		const me = this.p.self.id, others = to.filter( ( id ) => id !== me );
		return to.includes( me ) ? others.length > 0 ? this.say( 'said.meAnd', { names: this.people( others ) } ) : this.say( 'said.me' ) : this.people( others );

	}

	/** the player's words to him since his mind last thought: why he is asked (a nudge, or words) */
	calledBy(): string[] {

		const me = this.p.self.id, { player } = this.p.called, out = new Set<string>();
		for ( let i = this.p.recent.length - 1; i >= 0; i -- ) {

			const e = this.p.recent[ i ].event;
			if ( e.kind === 'thought' && e.who === me && ! e.failed ) break;
			if ( e.kind === 'said' && e.who === 'player' && e.to.includes( me ) ) out.add( this.say( e.words === undefined ? 'why.nudged' : 'why.spoken', { player } ) );

		}
		return [ ...out ];

	}

	// words said, as he tells them: with the words for the brain, without them for the body
	private spoken( e: Extract<SimEvent, { kind: 'said' }>, body: boolean ): string {

		const me = this.p.self.id, { player } = this.p.called, words = e.words ?? '', who = this.person( e.who );
		if ( body ) {

			if ( e.who === me ) return '';
			if ( e.words === undefined ) return this.say( 'heard.nudged', { who } );
			return e.to.includes( me ) ? this.say( 'heard.toMe', { who } ) : this.say( 'heard.toOther', { who, to: this.hearers( e.to ) } );

		}
		if ( e.who === me ) {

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
			case 'said': return this.spoken( e, false );
			case 'unsaid': return this.say( e.all ? 'said.unsaidAll' : 'said.unsaid', { names: this.people( e.to ), words: e.words } );
			case 'reacted': {

				const what = this.reaction( e.reaction );
				return e.who === me ? this.say( 'reacted.mine', { to: this.person( e.to ), what } ) : this.say( e.to === me ? 'reacted.toMe' : 'reacted.other', { who: this.person( e.who ), to: this.person( e.to ), what } );

			}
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

		// (what the brain did, its words included, the line of its thought tells; how he feels, how things
		// are now; words heard, without the words; the last lines that have words, so a run of what has
		// none takes no room from its last step)
		const told = this.p.recent.filter( ( r ) => ! ( MIND_KINDS.includes( r.event.kind ) || [ 'unnoted', 'misnamed', 'overran', 'unsaid', 'reacted' ].includes( r.event.kind ) ) );
		return told.map( ( r ) => this.line( r.time, r.event.kind === 'said' ? this.heardWords( r.event ) : this.phrase( r.event ) || this.thoughtWords( r ) ) ).filter( ( l ) => l !== '' ).slice( - BODY_RECENT ).join( '\n' );

	}

	// words heard, as the body is told them: without the words
	private heardWords( e: Extract<SimEvent, { kind: 'said' }> ): string {

		return this.as( e, () => this.spoken( e, true ) );

	}

	// what thinking came to, for the body: the things the brain did that came with it
	private thoughtWords( r: RecentEvent ): string {

		const e = r.event;
		if ( e.kind !== 'thought' ) return '';
		if ( e.failed ) return this.say( 'happened.blank' );
		const me = this.p.self.id, after = this.p.recent.filter( ( o ) => o.event.tick === e.tick && 'who' in o.event && o.event.who === me && MIND_KINDS.includes( o.event.kind ) ).map( ( o ) => o.event.kind === 'merged' ? 'jotted' : o.event.kind as string );
		// (what it said and how it reacted, from what it keeps of its own)
		const wrote = this.p.recent.filter( ( o ) => o.event.tick === e.tick && ( o.event.kind === 'said' || o.event.kind === 'reacted' ) && o.event.who === me ).map( ( o ) => o.event.kind );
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
			const what = this.phrase( e );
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

	/** the living islanders but him by name, back to their ids (those he may speak to) */
	persons(): Map<string, string> {

		return new Map( Object.keys( this.p.names ).filter( ( id ) => id !== this.p.self.id && ! this.p.dead.includes( id ) ).map( ( id ) => [ this.person( id ), id ] ) );

	}

	/** the kinds of reaction by name, back to their ids */
	reactions(): Map<string, string> {

		return new Map( reactionKinds().map( ( r ) => [ this.reaction( r.id ), r.id ] ) );

	}

}

const text = ( description: string ) => ( { type: 'string', description } );
const tool = ( description: string, properties: Record<string, unknown>, required: string[] ): ToolText => ( { description, schema: { type: 'object', properties, required, additionalProperties: false } } );

/** The tools the brain is told of: the same words for every islander of a game (whom he may speak
 * to is told among how things are now). */
function tools( t: Telling, player: string ): Record<string, ToolText> {

	const rows = { type: 'array', items: { type: 'string' }, description: t.say( 'tool.rows' ) };
	return {
		say: tool( t.say( 'tool.say', { player } ), {
			to: { type: 'array', items: { type: 'string' }, minItems: 1, description: t.say( 'tool.sayTo', { everyone: t.say( 'everyone' ), player } ) },
			words: text( t.say( 'tool.sayWords' ) ),
		}, [ 'to', 'words' ] ),
		react: tool( t.say( 'tool.react' ), { to: text( t.say( 'tool.reactTo', { player } ) ), reaction: { type: 'string', enum: [ ...t.reactions().keys() ], description: t.say( 'tool.reactReaction' ) } }, [ 'to', 'reaction' ] ),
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
			kept: [ `${ t.self() }\n\n${ title( 'diary' ) }\n\n${ t.diary() }\n\n${ title( 'recent' ) }\n`, ...kept.map( ( line ) => `${ line }\n` ) ],
			prompt: [
				open,
				'',
				...fading ? [ fading, '' ] : [],
				...DOCUMENTS.map( ( d ) => `${ title( 'file', { title: t.say( `document.${ d }` ) } ) }\n\n${ p.mind.documents[ d ] || t.say( 'blank' ) }\n` ),
				`${ title( 'intent' ) }\n\n${ p.mind.intent || t.say( 'blank' ) }\n`,
				`${ title( 'disabled' ) }\n\n${ disabled.length > 0 ? disabled.map( ( name ) => t.say( 'entry', { name } ) ).join( '\n' ) : t.say( 'none' ) }\n`,
				`${ title( 'now' ) }\n\n${ t.now( true ) }\n`,
				...notes ? [ `${ title( 'notes' ) }\n\n${ notes }\n` ] : [],
				`${ title( 'options' ) }\n\n${ options.join( '\n' ) }\n`,
				[ ...called, why.some( ( w ) => w !== 'spoken-to' ) || called.length === 0 ? t.say( 'why.body' ) : '' ].filter( Boolean ).join( '\n' ),
			].join( '\n' ),
		};

	},

	// (a name it made up goes through as it wrote it, and the game refuses it: sim/agent.ts `act`)
	calls( p, calls ) {

		const t = new Telling( p ), rows = t.rows(), persons = new Map( [ ...t.persons(), [ p.called.player, 'player' ] ] ), everyone = t.say( 'everyone' );
		const documents = new Map( DOCUMENTS.map( ( d ) => [ t.say( `document.${ d }` ), d as string ] ) );
		const back = ( names: ReadonlyMap<string, string>, name: unknown ) => names.get( typeof name === 'string' ? name.trim() : name as string ) ?? name;
		return calls.map( ( { tool, args } ): ToolCall => {

			if ( typeof args !== 'object' || args === null ) return { tool, args };
			// (an argument left empty is one left out)
			const given: Record<string, unknown> = Object.fromEntries( Object.entries( args ).filter( ( [ , value ] ) => value !== null ) );
			if ( tool === 'say' ) {

				// (whom it speaks to: everyone near, or people by name, the player's among them)
				const to = typeof given.to === 'string' ? [ given.to ] : given.to;
				if ( Array.isArray( to ) ) given.to = to.some( ( name ) => typeof name === 'string' && name.trim() === everyone ) ? 'all' : [ ...new Set( to.map( ( name ) => back( persons, name ) ) ) ];

			}
			if ( tool === 'react' ) {

				given.to = back( persons, given.to );
				given.reaction = back( t.reactions(), given.reaction );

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
