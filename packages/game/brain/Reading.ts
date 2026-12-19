import type { Choice } from '../sim/activities.ts';
import type { Perception, RecentEvent, SeenPlace, ToolCall } from '../sim/agent.ts';
import { ATTRIBUTES, PEAK } from '../sim/attributes.ts';
import { DOCUMENTS, DOCUMENT_MOST, PLAN_ENTRIES, PLAN_MOST } from '../sim/mind.ts';
import { weightOfKind } from '../sim/items.ts';
import { CRITICAL_NEED } from '../sim/needs.ts';
import { activityDef, activityDefs, buildingKind, itemKinds, needs, yieldsOf } from '../sim/registry.ts';
import type { Items, Plan } from '../sim/types.ts';
import { activitySentence } from '../ui/data/activities.ts';
import type { Naming } from '../ui/data/activities.ts';
import { wordsIn } from '../ui/i18n/catalogue.ts';
import type { Words } from '../ui/i18n/catalogue.ts';
import { SOURCE_LOCALE, matchLocale } from '../ui/i18n/locales.ts';
import type { Reading } from './Brain.ts';
import type { ToolText } from './Models.ts';

// What an islander reads, in his own words: what he perceives put into the first person, both ways.
//
// What the two models read (Brain.ts Reading), put together from what one islander perceives
// (sim/agent.ts) and the catalogues' `mind` words, in the language the game's islanders think in;
// and what they answer, put back into the game's ids. No wording is here, only which words when.
//
// The language model goes on from what it reads in the same voice, so everything it reads is the
// islander's own: "I am a little cold", never "you are an islander who is cold". After OpenLife
// (Masumori et al. 2026, arXiv 2606.31046), whose agents read files they wrote themselves, with the
// assistant's framing taken away.
//
// - What he reads says what is so, and never what to do about it. So it says what there is to eat
//   and drink here: a small model not told so set the coconuts aside, went to the fire for water
//   and all but died of thirst.
// - What he feels and sees is told as a person would, never as a number: how hungry in five words,
//   how many in three (one, a few, a lot), how often in two (some times, many), when by the part
//   of the day.
// - The language model reads who he is, his three documents, his plan, how things are now and what
//   has happened. The player's words he has not answered yet stand last of it, whatever came after
//   them.
// - It comes in the order it changes, since a vendor charges little for a beginning it has just read
//   (Models.ts): the tools, word for word the same at any moment, then who he is, then his
//   documents (`papers`), then the rest. So what a plan may name stands on the page, not in the
//   tools, where a list that changes each time had the whole read afresh.
// - One line of his own follows, what he stopped for: the player waits for his answer, he is about
//   to speak, or he thinks (`page.answer`, `page.speak`, `page.turn`). Without it a small model now
//   and then takes the pages for a file someone handed it and asks what to do with them; and one
//   who wished to speak, not told so, says nothing and wishes it again a moment later.
// - The decision model reads his plan, how things are now and the last few things that happened
//   (RECENT_FOR_CHOICE), since what has no part in a question misleads it; it alone reads that
//   nobody has talked for a while, which a language model would open every talk with. Its options
//   are the sentences the player reads on his card, so nothing means one thing to the one and
//   another to the other.
//   An option that undoes what he did just before says so (`mind.undo`): with nothing to do, the
//   model put a load down and picked it up again for hours, and "I have just put it down" alone
//   did not stop it.
// - Several places of a kind are numbered alike wherever he reads of them.
// - What the plan sets aside or puts first he names in words too: a kind of thing to do (`group`)
//   or one thing on his list. Gathering names all it gives: a small model that set it aside did not
//   know the coconuts went with it.
// - What has no words of its own (a kind of event, a state, a reason) is left out, and an item or a
//   building shows its id, as in the interface.

/** up to how long ago is just now (minutes) */
const JUST_NOW = 10;
/** the last events the decision model reads */
const RECENT_FOR_CHOICE = 10;
/** how much of a need is left (0..100) above which he feels it no more than so; below them all, as
 * one who can hardly go on */
const GRADES = [ [ 70, 'fine' ], [ 45, 'slight' ], [ CRITICAL_NEED, 'strong' ], [ 5, 'very' ] ] as const;
/** an attribute this far from an ordinary adult's is one he knows himself by */
const OUTSTANDING = 10;
/** with nobody's word heard for this long (minutes) it has been quiet */
const QUIET = 120;
/** more times than this are many */
const OFTEN = 4;
/** the hours each part of the day begins at */
const HOURS = [ [ 19, 'evening' ], [ 17, 'dusk' ], [ 14, 'afternoon' ], [ 11, 'noon' ], [ 7, 'morning' ], [ 5, 'dawn' ], [ 0, 'night' ] ] as const;
/** what the rules' reasons come to, for one who feels them and does not read them */
const WHY: readonly ( readonly [ RegExp, string ] )[] = [
	[ /no way|get there/, 'way' ], [ /too heavy|cannot carry/, 'heavy' ], [ /no longer marked/, 'unmarked' ],
	[ /lies about|no place called pile|holds no |holds 0|no .* in the bag|gives no/, 'none' ], [ /full|no room|holds all/, 'full' ],
	[ /taken|asleep|occupied/, 'taken' ], [ /is gone|no place called/, 'gone' ],
];

type Values = Record<string, unknown>;

/** One islander's perception, told in words. */
class Telling {

	readonly words: Words;
	private readonly naming: Naming;
	private readonly p: Perception;

	constructor( p: Perception ) {

		this.p = p;
		this.words = wordsIn( matchLocale( p.language ) ?? SOURCE_LOCALE );
		this.naming = {
			resource: ( place ) => this.isResource( place ) ? this.kindOf( place ) : undefined,
			marked: ( place, way ) => this.numbered( place, p.work.filter( ( w ) => w.action === way && w.kind === this.kindOf( place ) ).map( ( w ) => w.place ) ),
			place: ( place ) => place === undefined ? '' : this.place( place ),
		};

	}

	/** words of the catalogue's `mind` part */
	say( key: string, values?: Values ): string {

		return this.words.lookup( `mind.${ key }`, '', values );

	}

	list( names: readonly string[] ): string {

		return names.join( this.words.t( 'list.and' ) );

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

	// a place's name with its number, when it is one of several
	private numbered( id: string, same: readonly string[] ): string {

		const name = this.kind( this.kindOf( id ) ), n = same.indexOf( id );
		return same.length > 1 && n >= 0 ? this.words.t( 'build.copy', { name, n: n + 1 } ) : name;

	}

	/** a place by its id, or a kind of the land's resources by its own */
	place( id: string ): string {

		const { lookup } = this.words;
		if ( this.p.names[ id ] !== undefined ) return this.p.names[ id ];
		const kind = this.kindOf( id );
		if ( ! buildingKind( kind ) ) return lookup( `place_kind.${ kind }`, kind );
		const number = ( place: string ) => Number( /\d+$/.exec( place )?.[ 0 ] );
		return this.numbered( id, this.p.seen.filter( ( s ) => s.kind === kind ).map( ( s ) => s.place ).sort( ( a, b ) => number( a ) - number( b ) ) );

	}

	/** something to do, as the list and the card have it */
	activity( does: string, args: Readonly<Record<string, string>> ): string {

		return activitySentence( this.words, { does, args }, this.naming );

	}

	// what a mark asks for; `place` a mark's, or its kind alone
	private asked( place: string, action: string ): string {

		const kind = this.kindOf( place );
		if ( yieldsOf( kind ).length === 0 ) return this.say( 'now.feed', { place: this.place( place ) } );
		return this.words.lookup( `activity.take.${ action }`, this.words.t( 'activity.take.other', { place: '', item: '' } ), { place: this.kind( kind ), item: this.item( yieldsOf( kind ).find( ( y ) => y.id === action )?.item ?? '' ) } );

	}

	private item( id: string ): string {

		return this.words.lookup( `item.${ id }`, id );

	}

	private items( items: Items ): string {

		return this.list( Object.entries( items ).filter( ( [ , n ] ) => n > 0 ).map( ( [ id, n ] ) =>
			this.say( `amount.${ n < 2 ? 'one' : n < 6 ? 'few' : 'many' }`, { unit: this.words.lookup( `mind.unit.${ id }`, this.say( 'unit.other' ) ), item: this.item( id ) } ) ) );

	}

	// ------------------------------------------------------------------ what he reads

	private hour( hour: number ): string {

		return this.say( `hour.${ HOURS.find( ( [ from ] ) => hour >= from )![ 1 ] }` );

	}

	// the minutes since
	private ago( { day, hour, minute }: RecentEvent[ 'time' ] ): number {

		const now = this.p.time;
		return ( ( now.day - day ) * 24 + now.hour - hour ) * 60 + now.minute - minute;

	}

	private when( time: RecentEvent[ 'time' ] ): string {

		const { day, hour } = time, now = this.p.time, minutes = this.ago( time );
		if ( minutes <= JUST_NOW ) return this.say( 'when.now' );
		if ( minutes <= 60 ) return this.say( 'when.lately' );
		const days = now.day - day;
		return this.say( `when.${ [ 'today', 'yesterday', 'before' ][ days ] ?? 'long' }`, { part: this.hour( hour ) } );

	}

	/** who he is and what the world is, as he has always known it */
	self(): string {

		const { self, called, names, dead } = this.p, { player, people } = called;
		const known = ( ids: readonly string[] ) => this.list( ids.map( ( id ) => this.say( 'self.other', { name: this.person( id ), sex: this.say( `self.${ this.p.sexes[ id ] }` ) } ) ) );
		const others = known( Object.keys( names ).filter( ( id ) => id !== self.id && ! dead.includes( id ) ) );
		const build = ATTRIBUTES.map( ( a ) => self.attributes[ a ] >= PEAK + OUTSTANDING ? this.say( `self.more.${ a }` ) : self.attributes[ a ] <= PEAK - OUTSTANDING ? this.say( `self.less.${ a }` ) : '' );
		const documents = Object.fromEntries( DOCUMENTS.map( ( d ) => [ d, this.say( `document.${ d }` ) ] ) );
		return [
			this.sentences( [ this.say( 'self.who', { name: self.name, age: self.age, sex: this.say( `self.${ self.sex }` ) } ), ...build ] ),
			this.sentences( [ others ? this.say( 'self.born', { people, names: others } ) : this.say( 'self.bornAlone', { people } ), dead.length > 0 ? this.say( 'self.dead', { names: known( dead ) } ) : '' ] ),
			this.say( 'self.food', { items: this.list( itemKinds().filter( ( { answers } ) => answers ).map( ( { id } ) => this.item( id ) ) ) } ),
			this.say( 'self.player', { player } ),
			this.say( 'self.mind' ),
			this.say( 'self.papers', documents ),
			this.say( 'self.plan' ),
		].join( '\n\n' );

	}

	/** his plan, with what it puts first and sets aside; empty when there is none */
	plan(): string {

		const { text, first, not } = this.p.mind.plan;
		const named = ( key: string, entries: readonly string[] ) => entries.length > 0 ? this.say( key, { list: this.list( entries.map( ( e ) => this.entry( e ) ) ) } ) : '';
		return [ text, named( 'plan.first', first ), named( 'plan.not', not ) ].filter( Boolean ).join( '\n' );

	}

	private sentences( of: readonly string[] ): string {

		return of.filter( Boolean ).join( this.words.locale === 'zh-CN' ? '' : ' ' );

	}

	private body(): string[] {

		const { body, time, activity } = this.p, { health } = body;
		const felt = needs().map( ( { id } ) => {

			const v = body[ id ] as number;
			return this.say( `need.${ id }.${ GRADES.find( ( [ above ] ) => v > above )?.[ 1 ] ?? 'dying' }` );

		} );
		felt.push( this.say( `feels.${ body.feels }` ) );
		if ( health < 80 ) felt.push( this.say( `health.${ health < 25 ? 'dying' : health < 50 ? 'ill' : 'poor' }` ) );
		const carries = this.items( body.bag );
		return [
			this.say( 'now.time', { hour: this.hour( time.hour ) } ),
			this.say( 'now.body', { feelings: felt.filter( Boolean ).join( this.words.t( 'list.then' ) ) } ),
			carries ? this.say( 'now.bag', { items: carries } ) : this.say( 'now.bagNone' ),
			body.loadLimit - body.load < 1 ? this.say( 'now.bagFull' ) : '',
			activity ? this.say( 'now.doing', { activity: this.activity( activity.does, activity.args ) } ) : this.say( 'now.idle' ),
		];

	}

	private company(): string[] {

		const { seen, names, self, dead } = this.p, near = seen.filter( ( s ) => s.kind === 'person' );
		const away = Object.keys( names ).filter( ( id ) => id !== self.id && ! dead.includes( id ) && ! near.some( ( s ) => s.place === id ) );
		return [
			...near.map( ( s ) => this.say( s.earshot ? 'now.person' : 'now.personOff', { name: this.person( s.place ), doing: this.words.lookup( `mind.seen.${ s.shows?.doing ?? 'idle' }`, this.say( 'seen.other' ) ) } ) ),
			near.length === 0 ? this.say( 'now.alone' ) : '',
			away.length > 0 ? this.say( 'now.away', { names: this.people( away ) } ) : '',
		];

	}

	// whether there is someone to talk with, and nobody has for a while
	private quiet(): boolean {

		return this.p.seen.some( ( s ) => s.kind === 'person' && s.earshot && s.shows?.doing !== 'sleep' ) && ! this.p.recent.some( ( r ) => r.event.kind === 'said' && this.ago( r.time ) < QUIET );

	}

	// a finished building that has something to tell: a fire, a store
	private building( s: SeenPlace ): string {

		const shows = s.shows ?? {}, name = this.place( s.place ), place = s.far ? this.say( 'now.farPlace', { place: name } ) : name;
		if ( shows.supply !== undefined ) return this.sentences( [ this.say( `fire.${ ! shows.running ? 'out' : ( shows.stored as number ) > ( shows.most as number ) / 4 ? 'high' : 'low' }`, { place } ), shows.running && shows.warms ? this.say( 'fire.warm', { place: name } ) : '' ] );
		if ( ! buildingKind( s.kind )?.capacity ) return '';
		if ( shows.items === undefined ) return this.say( 'store.unseen', { place } );
		// (full: without room for one more of what is in it)
		const items = this.items( shows.items as Items ), full = Object.keys( shows.items as Items ).some( ( kind ) => weightOfKind( kind ) > ( shows.room as number ) );
		return this.sentences( [ this.say( `store.${ shows.remembered ? items ? 'held' : 'wasEmpty' : items ? 'holds' : 'empty' }`, { place, items } ), full ? this.say( 'store.full' ) : '' ] );

	}

	private island(): string[] {

		const { seen, self } = this.p, out: string[] = [], plain: { here: string[]; far: string[] } = { here: [], far: [] };
		for ( const s of seen ) {

			if ( ! buildingKind( s.kind ) || s.shows?.construction !== undefined ) continue;
			const told = this.building( s ), by = ( s.shows?.by as string[] | undefined ?? [] ).filter( ( id ) => id !== self.id );
			if ( told ) out.push( told );
			else plain[ s.far ? 'far' : 'here' ].push( this.place( s.place ) );
			if ( by.length > 0 ) out.push( this.say( 'now.by', { names: this.people( by ), place: this.place( s.place ) } ) );
			if ( s.shows?.coming ) out.push( this.say( 'now.coming', { place: this.place( s.place ), items: this.items( s.shows.coming as Items ) } ) );

		}

		for ( const where of [ 'here', 'far' ] as const ) if ( plain[ where ].length > 0 ) out.push( this.say( `now.${ where }`, { things: this.list( plain[ where ] ) } ) );
		const lying: Items = {}, land = new Set<string>();
		for ( const { kind, shows } of seen ) {

			if ( kind === 'pile' ) for ( const [ item, n ] of Object.entries( shows?.items as Items ) ) lying[ item ] = ( lying[ item ] ?? 0 ) + n;
			const ways = ( shows?.ways ?? {} ) as Record<string, { gives: Items; marked?: boolean }>;
			for ( const way in ways ) if ( ways[ way ].marked === undefined ) for ( const item in ways[ way ].gives ) land.add( this.say( 'now.landItem', { place: this.place( kind ), item: this.item( item ) } ) );

		}
		const ground = this.items( lying );
		if ( ground ) out.push( this.say( 'now.ground', { items: ground } ) );
		if ( land.size > 0 ) out.push( this.say( 'now.land', { items: this.list( [ ...land ] ) } ) );
		return out;

	}

	private asks(): string[] {

		const { work, called, self } = this.p, { player } = called, out = new Set<string>();
		for ( const w of work ) {

			const by = w.by.filter( ( id ) => id !== self.id );
			if ( w.construction !== undefined ) {

				const place = this.place( w.place );
				out.add( this.say( 'now.site', { player, place } ) + ( w.needs ? this.say( 'now.siteNeeds', { items: this.items( w.needs ) } ) : this.say( 'now.siteReady' ) ) );
				if ( w.coming ) out.add( this.say( 'now.coming', { place, items: this.items( w.coming ) } ) );
				if ( by.length > 0 ) out.add( this.say( 'now.by', { names: this.people( by ), place } ) );

			} else if ( w.action !== undefined ) {

				out.add( this.say( 'now.mark', { player, activity: this.asked( w.place, w.action ) } ) );
				if ( by.length > 0 ) out.add( yieldsOf( w.kind ).length > 0 ? this.say( 'now.byMark', { names: this.people( by ), place: this.kind( w.kind ) } ) : this.say( 'now.by', { names: this.people( by ), place: this.place( w.place ) } ) );

			}

		}
		return [ ...out ];

	}

	/** how things are for him now: a line each for his body, those near him, the island and what the
	 * player has asked for */
	now( wanted?: 'quiet' ): string {

		return [ this.body(), [ ...this.company(), wanted && this.quiet() ? this.say( 'now.quiet' ) : '' ], this.island(), this.asks() ].map( ( part ) => this.sentences( part ) ).filter( Boolean ).join( '\n' );

	}

	// an event as he tells it; empty for one he has no words for
	private event( { event: e, times = 1 }: RecentEvent ): string {

		const me = this.p.self.id, { player } = this.p.called;
		switch ( e.kind ) {

			case 'said': {

				const { words } = e, who = this.person( e.who );
				if ( e.who === me ) return e.to === undefined || e.to === 'all' ? this.say( 'said.me', { words } ) : this.say( 'said.meTo', { words, to: e.to === 'player' ? player : this.people( e.to ) } );
				if ( e.to === undefined ) return this.say( 'said.other', { who, words } );
				if ( e.to === 'all' ) return this.say( 'said.all', { who, words } );
				if ( e.to === 'player' ) return this.say( 'said.toOther', { who, words, to: player } );
				const others = e.to.filter( ( id ) => id !== me );
				if ( others.length === e.to.length ) return this.say( 'said.toOther', { who, words, to: this.people( others ) } );
				return others.length === 0 ? this.say( 'said.toMe', { who, words } ) : this.say( 'said.toOther', { who, words, to: this.say( 'said.meAnd', { names: this.people( others ) } ) } );

			}
			case 'landed': return e.who === me ? '' : this.say( 'happened.landed', { who: this.person( e.who ) } );
			case 'died': return this.words.lookup( `mind.died.${ e.cause }`, this.say( 'died.other', { who: this.person( e.who ) } ), { who: this.person( e.who ) } );
			case 'state': return this.say( `state.${ e.state }.${ e.on ? 'on' : 'off' }` );
			case 'gave': return this.say( `happened.${ e.to === me ? 'given' : e.who === me ? 'gave' : 'gaveOther' }`, { who: this.person( e.who ), to: this.person( e.to ), items: this.items( { [ e.item ]: e.count } ) } );
			case 'placed': return this.say( 'happened.placed', { player, place: this.place( e.building ) } );
			case 'built': return this.say( 'happened.built', { place: this.place( e.building ) } );
			case 'started': case 'stopped': return this.say( `happened.${ e.kind }`, { place: this.place( e.building ) } );
			case 'marked': return this.say( 'happened.marked', { player, activity: this.asked( e.place, e.action ) } );
			case 'unmarked': return this.say( `happened.${ e.done ? 'cleared' : 'unmarked' }`, { player, activity: this.asked( e.place, e.action ) } );
			case 'finished': {

				// (what he handed over is told as that: `gave`)
				if ( e.outcome === 'interrupted' || ( e.does === 'give' && e.outcome === 'done' ) ) return '';
				const activity = this.activity( e.does, e.args ), why = WHY.find( ( [ reason ] ) => reason.test( e.reason ?? '' ) )?.[ 1 ];
				const told = e.outcome === 'done' ? this.say( 'happened.done', { activity } ) : why ? this.say( 'happened.failedWhy', { activity, why: this.say( `why.${ why }` ) } ) : this.say( 'happened.failed', { activity } );
				return this.sentences( [ told, times > OFTEN ? this.say( 'happened.often' ) : times > 1 ? this.say( 'happened.again' ) : '' ] );

			}
			case 'thought': return this.say( 'happened.thought' );
			case 'planned': return this.say( 'happened.planned' );
			case 'wrote': return this.say( 'happened.wrote', { document: this.say( `document.${ e.document }` ) } );
			case 'overran': return e.document ? this.say( 'happened.unwritten', { document: this.say( `document.${ e.document }` ) } ) : this.say( 'happened.unplanned' );
			default: return '';

		}

	}

	/** what has happened, oldest first, what is said twice in a row once, the player's unanswered
	 * words last; at most the last `most` of it */
	recent( most = Infinity ): string {

		const { recent } = this.p, lines: string[] = [];
		for ( const r of [ ...recent.filter( ( r ) => ! r.unread ), ...recent.filter( ( r ) => r.unread ) ] ) {

			const what = this.event( r );
			if ( ! what ) continue;
			const line = this.say( 'page.line', { when: this.when( r.time ), what } );
			if ( lines.at( - 1 ) !== line ) lines.push( line );

		}
		return lines.slice( - most ).join( '\n' );

	}

	// ------------------------------------------------------------------ the things to do, in words and back

	/** the list's entries by their sentence, each a different one */
	options( list: readonly Choice[] ): Map<string, Choice> {

		const out = new Map<string, Choice>();
		for ( const c of list ) {

			const name = this.activity( c.does, c.args );
			let one = name;
			for ( let n = 2; out.has( one ); n ++ ) one = this.words.t( 'build.copy', { name, n } );
			out.set( one, c );

		}
		return out;

	}

	/** what there is to add to an entry's sentence */
	note( c: Choice ): string | null {

		const { answers, called } = this.p;
		const notes = [ c.doing ? this.say( 'option.doing' ) : '', c.asked ? this.say( 'option.asked', { player: called.player } ) : '', this.words.lookup( `mind.option.${ c.does }`, '' ) ];
		if ( c.gives !== undefined ) for ( const need in answers ) if ( answers[ need ][ c.gives ] ) notes.push( this.say( `answers.${ need }` ) );
		notes.push( this.undoes( c ) );
		return notes.filter( Boolean ).join( this.words.t( 'list.then' ) ) || null;

	}

	// what is told of an entry that undoes what he did just before, to the same thing (the catalogue
	// has the pairs); without it, one with nothing to do put a load down and picked it up for hours
	private undoes( { does, args }: Choice ): string {

		const last = this.p.recent.filter( ( { event } ) => event.kind === 'finished' && event.who === this.p.self.id ).at( - 1 );
		if ( last?.event.kind !== 'finished' || last.event.outcome !== 'done' || last.event.args.item !== args.item || this.ago( last.time ) > JUST_NOW ) return '';
		return this.words.lookup( `mind.undo.${ last.event.does }_${ does }`, '' );

	}

	// an entry of a plan in words: a group of things to do, or one thing
	private entry( entry: string ): string {

		const [ does, ...values ] = entry.split( ' ' ), args = activityDef( does )?.args ?? [];
		if ( values.length < args.length ) {

			const whole = this.words.lookup( this.groupKey( entry ), '' );
			const what = values.map( ( value, i ) => args[ i ] === 'place' ? this.place( value ) : args[ i ] === 'item' ? this.item( value ) : '' ).filter( Boolean );
			return whole || what.length === 0 ? this.group( whole ? entry : does ) : this.say( 'group.part', { group: this.label( does ), what: this.list( what ) } );

		}
		return this.activity( does, Object.fromEntries( args.map( ( name, i ) => [ name, values[ i ] ] ) ) );

	}

	private groupKey( entry: string ): string {

		return `mind.group.${ entry.replaceAll( ' ', '_' ) }`;

	}

	private label( entry: string ): string {

		return this.words.lookup( this.groupKey( entry ), this.say( 'group.other' ) );

	}

	// a group of things to do; one of taking from the land with all it takes
	private group( entry: string ): string {

		const [ does, way ] = entry.split( ' ' ), group = this.label( entry );
		if ( activityDef( does )?.args[ 0 ] !== 'way' ) return group;
		const items = new Set( yieldsOf().filter( ( y ) => way === undefined || y.id === way ).map( ( y ) => this.item( y.item ) ) );
		return this.say( 'group.part', { group, what: this.list( [ ...items ] ) } );

	}

	/** what a plan may name, by its words: the groups of things to do, then what is on the list and
	 * what the plan names already */
	plannable(): Map<string, string> {

		const { can, mind, seen, work } = this.p, out = new Map<string, string>();
		const ways = new Set( [ ...seen.flatMap( ( s ) => Object.keys( s.shows?.ways ?? {} ) ), ...work.filter( ( w ) => w.gives ).map( ( w ) => w.action! ) ] );
		for ( const { id, args, always } of activityDefs() ) {

			if ( always ) continue;
			out.set( this.group( id ), id );
			if ( args[ 0 ] === 'way' ) for ( const way of ways ) out.set( this.group( `${ id } ${ way }` ), `${ id } ${ way }` );

		}
		for ( const [ name, c ] of this.options( can ) ) if ( ! activityDef( c.does )?.always && ! out.has( name ) ) out.set( name, c.id );
		for ( const entry of [ ...mind.plan.first, ...mind.plan.not ] ) {

			// (one whose words now mean something else is left out: its mark is gone, and another made)
			const name = this.entry( entry );
			if ( ! out.has( name ) && ! [ ...out.values() ].includes( entry ) ) out.set( name, entry );

		}
		return out;

	}

	/** those he can speak to by name: whoever can hear him, the player, and everyone (`all`) */
	listeners(): Map<string, string> {

		return new Map( [ [ this.say( 'tool.everyone' ), 'all' ], [ this.p.called.player, 'player' ], ...this.p.seen.filter( ( s ) => s.earshot ).map( ( s ): [ string, string ] => [ this.person( s.place ), s.place ] ) ] );

	}

}

const text = ( description: string, more: Record<string, unknown> = {} ) => ( { type: 'string', description, ...more } );
const tool = ( description: string, properties: Record<string, unknown>, required: string[] ): ToolText => ( { description, schema: { type: 'object', properties, required, additionalProperties: false } } );

/** What an islander may name as he speaks and as he plans: whom he speaks to, what is to be done. */
export function nameable( p: Perception ): { to: string[]; entries: string[] } {

	const t = new Telling( p );
	return { to: [ ...t.listeners().keys() ], entries: [ ...t.plannable().keys() ] };

}

/** What the models read and what they mean by it, from the catalogues. */
export const wordsReading: Reading = {

	decide( p, list ) {

		const t = new Telling( p ), options = t.options( list );
		const fields = { plan: t.say( 'part.plan' ), now: t.say( 'part.now' ), recent: t.say( 'part.recent' ) };
		return {
			request: {
				state: { [ fields.plan ]: t.plan() || t.say( 'page.empty' ), [ fields.recent ]: t.recent( RECENT_FOR_CHOICE ), [ fields.now ]: t.now( 'quiet' ) },
				questions: {
					next: { type: 'choice', instructions: t.say( 'ask.next', fields ), criteria: Object.fromEntries( [ ...options ].map( ( [ name, c ] ) => [ name, t.note( c ) ] ) ) },
					speak: { type: 'noul', instructions: t.say( 'ask.speak' ), criteria: { true: t.say( 'ask.speakYes' ), false: t.say( 'ask.speakNo' ) } },
					think: { type: 'noul', instructions: t.say( 'ask.think' ), criteria: { true: t.say( 'ask.thinkYes', fields ), false: t.say( 'ask.thinkNo', fields ) } },
				},
			},
			ids: new Map( [ ...options ].map( ( [ name, c ] ) => [ name, c.id ] ) ),
		};

	},

	write( p, why ) {

		const t = new Telling( p ), part = ( title: string, body: string ) => `${ title }\n\n${ body || t.say( 'page.empty' ) }`;
		const entries = ( description: string ) => ( { type: 'array', description, items: { type: 'string' } } ), doable = t.say( 'part.doable' );
		return {
			instructions: t.self(),
			papers: DOCUMENTS.map( ( d ) => `${ part( t.say( 'page.file', { title: t.say( `document.${ d }` ) } ), p.mind.documents[ d ] ) }\n\n` ).join( '' ),
			prompt: [
				part( t.say( 'page.title', { title: t.say( 'part.plan' ) } ), t.plan() ),
				part( t.say( 'page.title', { title: doable } ), [ ...t.plannable().keys() ].map( ( name ) => t.say( 'page.entry', { name } ) ).join( '\n' ) ),
				part( t.say( 'page.title', { title: t.say( 'part.now' ) } ), t.now() ),
				part( t.say( 'page.title', { title: t.say( 'part.recent' ) } ), t.recent() ),
				p.recent.some( ( r ) => r.unread ) ? t.say( 'page.answer', { player: p.called.player } ) : t.say( why.includes( 'speak' ) ? 'page.speak' : 'page.turn' ),
			].join( '\n\n' ),
			tools: {
				say: tool( t.say( 'tool.say' ), { words: text( t.say( 'tool.sayWords' ) ), to: text( t.say( 'tool.sayTo', { player: p.called.player, everyone: t.say( 'tool.everyone' ) } ) ) }, [ 'words' ] ),
				plan: tool( t.say( 'tool.plan', { most: PLAN_MOST } ), { text: text( t.say( 'tool.planText' ) ), first: entries( t.say( 'tool.planFirst', { entries: PLAN_ENTRIES, doable } ) ), not: entries( t.say( 'tool.planNot', { entries: PLAN_ENTRIES, doable } ) ) }, [ 'text' ] ),
				write: tool( t.say( 'tool.write', { most: DOCUMENT_MOST } ), { document: text( t.say( 'tool.writeDocument' ), { enum: DOCUMENTS.map( ( d ) => t.say( `document.${ d }` ) ) } ), text: text( t.say( 'tool.writeText' ) ) }, [ 'document', 'text' ] ),
			},
		};

	},

	// (a name he made up goes through as he wrote it, and the game refuses it: sim/agent.ts `act`; but
	// one in a plan's lists is left out, since the plan's words say it and the whole would be lost)
	calls( p, calls ) {

		const t = new Telling( p ), listeners = t.listeners(), plannable = t.plannable();
		const documents = new Map( DOCUMENTS.map( ( d ) => [ t.say( `document.${ d }` ), d as string ] ) );
		const back = ( names: ReadonlyMap<string, string>, name: unknown ) => names.get( name as string ) ?? name;
		return calls.map( ( { tool, args } ): ToolCall => {

			if ( typeof args !== 'object' || args === null ) return { tool, args };
			// (an argument left empty is one left out)
			const given: Record<string, unknown> = Object.fromEntries( Object.entries( args ).filter( ( [ , value ] ) => value !== null ) );
			if ( tool === 'say' ) {

				given.to = back( listeners, given.to );
				if ( given.to === undefined || given.to === '' || given.to === 'all' ) delete given.to;

			}
			if ( tool === 'write' ) given.document = back( documents, given.document );
			if ( tool === 'plan' ) for ( const key of [ 'first', 'not' ] satisfies ( keyof Plan )[] ) if ( Array.isArray( given[ key ] ) ) given[ key ] = given[ key ].flatMap( ( name ) => plannable.get( name as string ) ?? [] );
			return { tool, args: given };

		} );

	},

};
