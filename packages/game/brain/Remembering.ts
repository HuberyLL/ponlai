import type { Perception, RecentEvent } from '../sim/agent.ts';
import { contentOf } from '../sim/activities.ts';
import { SEA } from '../sim/content/sea.ts';
import type { SimEvent } from '../sim/events.ts';
import { countedBy, lengthOf } from '../sim/length.ts';
import { MEMORY_MOST, MEMORY_OLD } from '../sim/mind.ts';
import { buildingKind, yieldOf } from '../sim/registry.ts';
import type { Items, Landmark } from '../sim/types.ts';
import { isHeavy } from '../sim/work.ts';
import type { Telling } from './Reading.ts';

// What an islander remembers, in his own words: which of what happened makes a line, and how it reads.
//
// The rules keep what happened to him as it is (Villager.recent: sim/senses.ts), and here it is told:
// a line of memory a sentence, or a few that belong together, with the day and the part of the day,
// never a clock's minute. The sentences are the catalogue's (Reading.ts); what is decided here is
// which of them, and which things are one line. Nothing here says what is worth remembering: all that
// reached him is told, but for what nobody would tell (below), and nothing is weighed.
//
// - One line, one stretch of the day. Things of the same kind done one after another in the same part
//   of the day are one line, their numbers added up: three trips for branches are "I picked up 12
//   branches". Something else in between (words, how he feels, what he sees) begins a new line.
// - A number in a line is how many different things there were, never how often they changed hands
//   (`Whereabouts`): six branches put down, picked up and put down again are six, and a line all of
//   whose times were the same things says how many times. It holds for all that can come back: the
//   ground, a store, somebody's hands; what another did is counted the same way.
// - What he took and what he did with it are one line where it is the same things: "and carried them
//   to the spot marked for the chest": all he took and nothing else, each thing after he had it. What
//   he has left over, or had before, is told apart.
// - What another does with a store, a fire or a site is one line a stretch for each of them and each
//   place, at the first of it, so somebody's ten trips are one line whatever else goes on.
// - Walking is not told, but for going down to the sea and for going over to someone, and that only
//   where nothing he then did with them follows. A walk that could not be done is told as what could not be.
// - What he came upon that he had not seen before is told as he comes to it (events.ts `finished`
//   `saw`), all of one walk in one sentence, whatever he walked for. A look round that found nothing
//   says so, so he does not take it for one he never took.
// - A sleep is told at the time he fell asleep, before what happened during it.
// - A line says where, by the landmark kept with what happened (events.ts `landmark`): what he
//   took from the land, picked up, laid down or brought to a site, where he sat, lay down or
//   caught up with someone, where the player marked or set out something, where someone died.
//   Things done at different landmarks are different lines; what he took and brought by the same
//   one names it once.
// - What a take from the land left lying is said, whenever not all of it went into his hands
//   (`left`): what is heavy all stays where it was taken (sim/work.ts), and a full bag leaves the
//   rest. What stayed he got out of the rock pile or the bushes; that he picked it up is not said.
// - One thing that happened is one line: who built a building to its end reads that he did
//   (`built`), and the work that ended so is no line of its own; a tree he felled himself is not
//   told again as the marked tree being down.
// - A line of today begins with that word, one of yesterday with that, and an older one with its
//   day's number (`line`): we found that a model reading every day by its number tells this
//   morning's as yesterday's, where someone's words name yesterday. So a line reads otherwise on
//   each of the two days after its own, and the same from then on. What grows old is put to the
//   brain by the days' numbers alone (`grownOld`): what it retells is read long after.
// - His thoughts divide what he remembers (events.ts `thought`), and nothing is told together across
//   one: a line once read tells the same ever after, whatever word its day goes by, so what a
//   vendor keeps stays good (Models.ts).
//   What came while he thought, which that thought did not read, follows it. That he thought is no
//   line, nor that he made a plan: what he said is. A talk (sim/talk.ts) is no such thought: all of
//   it is among what came since the last one, and a plan he made in it is made at its place there
//   (`sincePlan`).
// - The days grown old stand first, as he retold them (sim/mind.ts). When all of it holds MEMORY_MOST,
//   the oldest lines up to MEMORY_OLD grow old together (`grownOld`), never half a line, never one
//   whose events are mixed with those of a line that stays, nor within one stretch of taking and
//   bringing: what stays would be told together otherwise.

/** what an islander's own act in a thought is, that belongs with it: all that its mind's tools leave
 * among what it remembers, what came to nothing too */
const OWN_ACTS: ReadonlySet<SimEvent[ 'kind' ]> = new Set( [ 'said', 'unsaid', 'planned', 'overran' ] );
/** what puts things in his hands, and what takes them out of them to somewhere */
const TAKES: ReadonlySet<string> = new Set( [ 'harvest', 'withdraw', 'lift' ] ), BRINGS: ReadonlySet<string> = new Set( [ 'fuel', 'deposit', 'deliver', 'hand', 'unload' ] );
/** what the rules' reasons come to, for one who feels them and does not read them */
const WHY: readonly ( readonly [ RegExp, string ] )[] = [
	[ /no longer marked|is not marked to/, 'unmarked' ], [ /cannot carry that much/, 'theirs' ], [ /too heavy|cannot carry|that fits/, 'heavy' ],
	[ /no room|is full|holds all/, 'full' ], [ /needs no more|does not need|needs only/, 'enough' ], [ /is built$/, 'built' ],
	[ / sleeps in /, 'taken' ], [ /is gone|no place called/, 'gone' ],
	[ /nothing (left|here)|nothing to go to|holds no |holds 0|no .* in the bag/, 'none' ], [ /no way|get there/, 'way' ],
];
/** how clouded each sky is; the others are all as overcast (render/weather.ts) */
const CLOUDS: Readonly<Record<string, number>> = { clear: 0, fair: 1, cloudy: 2 }, OVERCAST = 3;
/** the winds from the least */
const WINDS: readonly string[] = [ 'light', 'gentle', 'fresh', 'strong' ];

type Finished = Extract<SimEvent, { kind: 'finished' }>;

/** What happened from one thought to the next: the thought, his own acts in it, and what came after
 * he was asked for it, oldest first (the first has no thought: what came before any he remembers).
 * Each by its place among what he remembers. */
interface Chapter { thought?: number; own: number[]; rest: number[] }

/** A line of what he remembers: what it says, the tick it tells of (which `line` puts before it),
 * and which of what he remembers it tells. */
interface Line { what: string; tick: number; of: number[]; tied?: readonly number[] }

/** A line being made: what goes on it, and its words once nothing more does. */
interface Draft { tick: number; of: number[]; words: () => string; tied?: readonly number[] }

/** What a line counts: the different things it moved (`items`), over how many times, and whether each
 * of those times it was the same ones (`same`). */
interface Counted { items: Items; times: number; same: boolean }

/** A thing of his own, done once or more (`e`: the first; `left`: how many of what he took from the
 * land stayed lying there). */
interface Deed extends Counted { e: Finished; key: string; left: number; seconds: number; tick: number; of: number[] }

/** Deeds done one after another that may be one line (`moving`: taking and bringing, each time by
 * itself in `trips`). */
interface Group { moving: boolean; deeds: Deed[]; trips: Trip[] }

const add = ( to: Items, items: Items, sign = 1 ): void => {

	for ( const [ item, n ] of Object.entries( items ) ) if ( n * sign > 0 ) to[ item ] = ( to[ item ] ?? 0 ) + n * sign;

};
const total = ( items: Items ) => Object.values( items ).reduce( ( sum, n ) => sum + n, 0 );
const isDone = ( e: Finished ) => e.outcome === 'done';
/** done, or left off in the middle of what has no end of its own: he sat, he followed */
const asDone = ( e: Finished ) => isDone( e ) || ( e.outcome === 'interrupted' && ( e.does === 'repose' || e.does === 'trail' ) );

/** One time he took or brought something, before any are told together. */
interface Trip { takes: boolean; items: Items }
const trip = ( d: Deed ): Trip => ( { takes: TAKES.has( d.e.does ), items: { ...d.items } } );
/** whether all he brought away is what he had taken just before, and none of that is left */
function isBrought( trips: readonly Trip[] ): boolean {

	const held: Items = {};
	for ( const { takes, items } of trips ) for ( const item in items ) {

		held[ item ] = ( held[ item ] ?? 0 ) + ( takes ? 1 : - 1 ) * items[ item ];
		if ( held[ item ] < 0 ) return false;

	}
	return total( held ) === 0;

}

/** Things somebody has had in hand, by where they are now and which lines counted them already.
 * Things of a kind look alike, so of those at a place the ones a line counted before are taken for
 * the ones it moves again: a line never says more than there can have been. */
class Whereabouts {

	private readonly at = new Map<string, { n: number; counted: Set<Counted> }[]>();

	/** A line's things go from one place to another (undefined: from the land, or used up); the line
	 * counts those it had not counted. `left`: how many of what it took from the land stayed lying
	 * there, counted and in nobody's hands. */
	move( line: Counted, items: Items, from: string | undefined, to: string | undefined, left = 0 ): void {

		const first = line.times === 0;
		let fresh = 0;
		for ( const [ item, n ] of Object.entries( items ) ) for ( const lot of this.take( line, item, n, from ) ) {

			if ( ! lot.counted.has( line ) ) {

				lot.counted.add( line );
				line.items[ item ] = ( line.items[ item ] ?? 0 ) + lot.n;
				fresh += lot.n;

			}
			const moved = lot.n - ( from === undefined ? left : 0 );
			if ( to !== undefined && moved > 0 ) this.lots( to, item ).push( { ...lot, n: moved } );

		}
		line.times ++;
		if ( ! first && ( fresh > 0 || total( items ) !== total( line.items ) ) ) line.same = false;

	}

	private lots( place: string, item: string ) {

		const key = `${ place } ${ item }`;
		if ( ! this.at.has( key ) ) this.at.set( key, [] );
		return this.at.get( key )!;

	}

	// so many of an item from a place: those the line counted first, then any others known to be there,
	// then others nobody has told of
	private take( line: Counted, item: string, n: number, from: string | undefined ) {

		const out: { n: number; counted: Set<Counted> }[] = [], there = from === undefined ? [] : this.lots( from, item );
		for ( const lot of [ ...there ].sort( ( a, b ) => Number( b.counted.has( line ) ) - Number( a.counted.has( line ) ) ) ) {

			const taken = Math.min( n, lot.n );
			if ( taken === 0 ) break;
			lot.n -= taken;
			n -= taken;
			out.push( { n: taken, counted: new Set( lot.counted ) } );
			if ( lot.n === 0 ) there.splice( there.indexOf( lot ), 1 );

		}
		return n > 0 ? [ ...out, { n, counted: new Set<Counted>() } ] : out;

	}

}

/** a sentence begun with the name of a thing, whose first letter is small in the languages that have one */
export const begun = ( sentence: string ) => sentence.slice( 0, 1 ).toUpperCase() + sentence.slice( 1 );

/** One islander's memory, told in words. */
export class Remembering {

	private readonly t: Telling;
	private readonly p: Perception;
	private readonly recent: readonly RecentEvent[];

	constructor( t: Telling ) {

		this.t = t;
		this.p = t.p;
		this.recent = t.p.recent;

	}

	// ------------------------------------------------------------------ how it is told

	/** the days grown old as he retold them, and what he remembers since, a line each: what he had
	 * read when he last thought (`memory`, with the day each line tells of: `days`), and what came
	 * since (`news`: told once all that stands before it on the page is), the last `inTalk` of what he
	 * remembers in any case, his own words that began the talk among them */
	remembered( inTalk = 0 ): { earlier: string; memory: string[]; days: number[]; news: () => string[] } {

		const chapters = this.chapters(), last = chapters.at( - 1 )!, text = ( of: readonly Line[] ) => of.map( ( line ) => this.read( line ) );
		const from = this.recent.length - inTalk, memory = [ ...chapters.slice( 0, - 1 ).flatMap( ( c ) => this.linesOf( c ) ), ...this.lines( last.own.filter( ( i ) => i < from ) ) ];
		return { earlier: this.earlier(), memory: text( memory ), days: memory.map( ( line ) => this.t.timeAt( line.tick ).day ), news: () => text( this.lines( [ ...last.own.filter( ( i ) => i >= from ), ...last.rest ].sort( ( a, b ) => a - b ) ) ) };

	}

	/** the last `n` things that happened to him, a line each or several together: what has come in a
	 * talk since he was last asked in it */
	latest( n: number ): string[] {

		return this.lines( this.recent.map( ( _, i ) => i ).slice( this.recent.length - n ) ).map( ( line ) => this.read( line ) );

	}

	/** what happened since today's plan was made, a line each, his thoughts among it: the body's. A plan
	 * made in a thought is told with all he did in that thought; one made in a talk with what came
	 * after it there. */
	sincePlan(): string[] {

		const chapters = this.chapters(), isPlan = ( i: number ) => this.recent[ i ].event.kind === 'planned', planned = ( c: Chapter ) => c.own.some( isPlan );
		const says = ( i: number, row: 'planned' | 'kept' ) => this.line( this.recent[ i ].event.tick, this.t.say( `ask.${ row }` ) );
		let from = chapters.length - 1;
		while ( from > 0 && ! planned( chapters[ from ] ) && ! chapters[ from ].rest.some( isPlan ) ) from --;
		const { rest } = chapters[ from ], inTalk = rest.filter( isPlan ).at( - 1 );
		if ( inTalk !== undefined ) chapters[ from ] = { own: [], rest: rest.slice( rest.indexOf( inTalk ) + 1 ) };
		return [
			...inTalk === undefined ? [] : [ says( inTalk, 'planned' ) ],
			...chapters.slice( from ).flatMap( ( c ) => [
				...c.thought === undefined ? [] : [ says( c.thought, planned( c ) ? 'planned' : 'kept' ) ],
				...this.linesOf( c ).map( ( line ) => this.read( line ) ),
			] ),
		];

	}

	/** Once he remembers all he can: the oldest of it, as he reads it, how many of the first things he
	 * remembers that is, and the days it covers with what he had retold before; null until then. */
	grownOld(): { text: string; through: number; from: number; to: number } | null {

		const { language, mind } = this.p, by = countedBy( language ), chapters = this.chapters(), size = ( of: readonly string[] ) => lengthOf( language, of.join( '\n' ) );
		const lines = chapters.flatMap( ( c ) => this.linesOf( c ).map( ( line ) => ( { ...line, text: this.read( line, true ), thought: c.thought ?? - 1 } ) ) ), earlier = this.earlier();
		if ( lines.length === 0 || size( [ earlier, ...lines.map( ( line ) => line.text ) ] ) < MEMORY_MOST[ by ] ) return null;
		// the first of what stays after each line: where a line of the rest begins, or the thought it
		// came after; a cut there parts nothing only where all that goes came before it
		const stays: number[] = [];
		for ( let i = lines.length - 1, first = this.recent.length; i >= 0; i -- ) {

			stays[ i ] = first;
			first = Math.min( first, ...lines[ i ].tied ?? lines[ i ].of, lines[ i ].thought !== lines[ i - 1 ]?.thought && lines[ i ].thought >= 0 ? lines[ i ].thought : Infinity );

		}
		let last = - 1;
		for ( let i = 0, reach = - 1; i < lines.length; i ++ ) {

			reach = Math.max( reach, ...lines[ i ].of );
			if ( reach >= stays[ i ] ) continue;
			if ( last >= 0 && size( lines.slice( 0, i + 1 ).map( ( line ) => line.text ) ) > MEMORY_OLD[ by ] ) break;
			last = i;

		}
		const old = lines.slice( 0, last + 1 ), days = old.map( ( line ) => this.t.timeAt( line.tick ).day );
		return { text: this.column( earlier, old.map( ( line ) => line.text ) ), through: stays[ last ], from: mind.earlier?.from ?? Math.min( ...days ), to: Math.max( mind.earlier?.to ?? 0, ...days ) };

	}

	/** the days grown old and the lines after them, as they stand under one title */
	column( earlier: string, lines: readonly string[] ): string {

		return [ earlier, lines.join( '\n' ) ].filter( Boolean ).join( '\n\n' );

	}

	// the days grown old, as he retold them; empty while there are none
	private earlier(): string {

		const { earlier } = this.p.mind;
		return earlier ? this.t.say( `earlier.${ earlier.from < earlier.to ? 'days' : 'day' }`, { ...earlier } ) : '';

	}

	// ------------------------------------------------------------------ which things are one line

	// what he remembers, by his thoughts (see the header): what came while he thought, which that
	// thought did not read, follows it with what came after
	private chapters(): Chapter[] {

		const { recent } = this, me = this.p.self.id, out: Chapter[] = [ { own: [], rest: [] } ];
		for ( let i = 0; i < recent.length; i ++ ) {

			const e = recent[ i ].event, { rest } = out.at( - 1 )!;
			if ( e.kind !== 'thought' || e.failed ) {

				rest.push( i );
				continue;

			}
			const next: Chapter = { thought: i, own: [], rest: rest.splice( Math.max( 0, rest.length - e.unread ) ) };
			// (all he did at that moment, whatever else happened in between)
			for ( ; recent[ i + 1 ]?.event.tick === e.tick && recent[ i + 1 ].event.kind !== 'thought'; i ++ ) {

				const act = recent[ i + 1 ].event;
				( OWN_ACTS.has( act.kind ) && 'who' in act && act.who === me ? next.own : next.rest ).push( i + 1 );

			}
			out.push( next );

		}
		return out;

	}

	private linesOf( c: Chapter ): Line[] {

		return [ ...this.lines( c.own ), ...this.lines( c.rest ) ];

	}

	// when, then what: today's and yesterday's by those words, an older day's (and, `dated`, every
	// day's) by its number
	private line( tick: number, what: string, dated = false ): string {

		const { day, hour } = this.t.timeAt( tick ), ago = this.p.time.day - day;
		return dated || ago < 0 || ago > 1 ? this.t.say( 'line', { day, part: this.t.part( hour ), what } ) : this.t.say( `${ ago === 0 ? 'lineToday' : 'lineYesterday' }.${ this.t.partOf( hour ) }`, { what } );

	}

	// a line as he reads it, those told of before it on the page known (Reading.ts `told`)
	private read( line: Line, dated = false ): string {

		return this.t.told( this.line( line.tick, line.what, dated ) );

	}

	// things that happened, a line each or several together, in the order of the time they are told at
	private lines( of: readonly number[] ): Line[] {

		const me = this.p.self.id, drafts: Draft[] = [], flows = new Map<string, Counted & { draft: Draft }>(), things = new Whereabouts();
		const told = of.map( ( i ) => ( { i, e: this.recent[ i ].event } ) ).map( ( { i, e } ) => ( { i, e, tick: e.kind === 'finished' && e.does === 'doze' && isDone( e ) ? e.since : e.tick } ) ).sort( ( a, b ) => a.tick - b.tick );
		let run: Group[] = [], stretch = '', met: { ids: string[]; draft: Draft } | null = null;
		const close = () => {

			drafts.push( ...run.flatMap( ( { deeds, trips } ) => this.together( deeds, trips ) ) );
			run = [];

		};
		for ( const { i, e, tick } of told ) {

			const { day, hour } = this.t.timeAt( tick ), now = `${ day } ${ this.t.part( hour ) }`;
			if ( e.kind === 'finished' && e.who === me ) {

				const told = this.isTold( e ), { saw } = e;
				if ( ! told && ! saw ) continue;
				if ( now !== stretch ) close();
				stretch = now;
				met = null;
				if ( told ) this.done( run, this.deed( e, tick, i ), things );
				if ( ! saw ) continue;
				close();
				drafts.push( { tick, of: [ i ], words: () => this.t.say( 'found.here', { things: this.t.found( saw ) } ) } );
				continue;

			}
			const flow = this.flow( e );
			if ( flow ) {

				const key = `${ now } ${ flow.key }`, had = flows.get( key );
				let line = had;
				if ( line ) line.draft.of.push( i );
				else {

					const one: Counted = { items: {}, times: 0, same: true }, draft: Draft = { tick, of: [ i ], words: () => this.again( this.t.as( e, () => this.t.say( flow.row, { ...flow.values(), items: this.t.some( one.items ) } ) ), one ) };
					flows.set( key, line = Object.assign( one, { draft } ) );
					drafts.push( draft );

				}
				things.move( line, flow.items, flow.from, flow.to );
				continue;

			}
			const what = this.phrase( e );
			if ( ! what ) continue;
			// (those he sees come one after another are seen together)
			if ( e.kind === 'landed' && met && now === stretch ) {

				met.ids.push( e.who );
				met.draft.of.push( i );
				continue;

			}
			met = null;
			close();
			stretch = now;
			if ( e.kind === 'landed' ) {

				const ids = [ e.who ];
				met = { ids, draft: { tick, of: [ i ], words: () => this.t.say( 'happened.landed', { who: this.names( ids ) } ) } };
				drafts.push( met.draft );
				continue;

			}
			drafts.push( { tick, of: [ i ], words: () => what } );

		}
		close();
		// (what another did stands where it began, though it came to an end after what he did meanwhile)
		return drafts.sort( ( a, b ) => a.tick - b.tick ).map( ( { tick, of: tells, tied, words } ) => ( { tick, of: tells, tied, what: words() } ) );

	}

	// a line all of whose times were the same things says so, and how many times
	private again( line: string, { items, times, same }: Counted ): string {

		return times < 2 || ! same ? line : this.t.sentences( [ line, this.t.say( `again.${ times === 2 ? 'twice' : 'times' }`, { count: total( items ), times } ) ] );

	}

	// what another did with what is everyone's, or gave: whose and where it is one of, what it moved,
	// from where to where, and its sentence; null for anything else
	private flow( e: SimEvent ): { key: string; row: string; items: Items; from: string; to: string; values: () => Record<string, string> } | null {

		const { t } = this, me = this.p.self.id;
		if ( e.kind === 'gave' && e.who !== me ) return { key: `gave ${ e.who } ${ e.to }`, row: `saw.${ e.to === me ? 'given' : 'gave' }`, items: { [ e.item ]: e.count }, from: e.who, to: e.to, values: () => ( { who: t.person( e.who ), to: t.person( e.to ) } ) };
		if ( e.kind !== 'outcome' ) return null;
		const { place, action } = e.call.args as { place: string; action: string }, moved = e.moved?.[ e.who ] ?? {}, put: Items = {}, took: Items = {};
		add( put, moved, - 1 );
		add( took, moved );
		const into = total( put ) > 0, items = into ? put : took;
		if ( total( items ) === 0 ) return null;
		const kind = action === 'feed' ? 'fuel' : ! into ? 'withdraw' : e.names?.[ place ]?.site ? 'deliver' : 'deposit';
		// (a site by the building it is at)
		const where = kind === 'deliver' ? e.landmark : undefined;
		return { key: `${ kind } ${ e.who } ${ t.as( e, () => t.thing( place ) ) }`, row: `saw.${ kind }${ where ? 'At' : '' }`, items, from: into ? e.who : place, to: into ? place : e.who, values: () => ( { who: t.person( e.who ), place: t.thing( place ), ...t.at( where ) } ) };

	}

	// ------------------------------------------------------------------ what he did himself

	// whether a thing of his own is told (see the header): not walking, but over to someone or
	// down to the sea
	private isTold( e: Finished ): boolean {

		// (the work that built a building to its end is told as that: `built`)
		if ( e.does === 'construct' && isDone( e ) && this.recent.some( ( { event: b } ) => b.kind === 'built' && b.building === e.args.place && b.tick === e.tick && ( b.by?.includes( e.who ) ?? false ) ) ) return false;
		// (a look round that found something is told by what it found, and one left off is no more than a walk)
		if ( e.does === 'explore' ) return e.outcome === 'failed' || ( isDone( e ) && ! e.saw );
		return e.does !== 'approach' || e.outcome === 'failed' || ( isDone( e ) && ( this.t.isPerson( e.args.place ) || e.args.place === SEA ) );

	}

	// the landmark a thing of his own is told with (see the header): none for what is done at a
	// building, which tells where by itself, nor for what he does with what he carries
	private where( e: Finished ): Landmark | undefined {

		const { does, args: { place = '' } } = e;
		const tells = does === 'harvest' || does === 'lift' || does === 'deliver' || does === 'unload' || does === 'repose' || does === 'trail' || ( does === 'doze' && place === 'ground' ) || ( does === 'approach' && this.t.isPerson( place ) );
		return tells ? e.landmark : undefined;

	}

	private deed( e: Finished, tick: number, i: number ): Deed {

		const items: Items = {}, { args } = e, y = args.way ? yieldOf( this.t.kindOf( args.place ), args.way ) : undefined;
		// (what a harvest took counts wherever it went: heavy things are left lying where they were taken)
		if ( y && e.got ) items[ y.item ] = e.got;
		else add( items, e.changed ?? {}, TAKES.has( e.does ) ? 1 : - 1 );
		const left = y && e.got ? Math.max( 0, e.got - ( e.changed?.[ y.item ] ?? 0 ) ) : 0;
		if ( total( items ) === 0 && args.item ) items[ args.item ] = 1;
		const place = args.place === undefined ? '' : e.does === 'harvest' ? this.t.kindOf( args.place ) : this.t.as( e, () => this.t.thing( args.place ) );
		// (a thing eaten is one with the same eaten before it; what was not done, with the same not
		// done; what is told with a landmark, with the same done at that one)
		const landmark = asDone( e ) ? this.where( e ) : undefined;
		const key = [ e.does, asDone( e ) ? 'done' : e.outcome, place, args.use ?? args.side ?? '', landmark ? `${ landmark.place } ${ landmark.close }` : '', ...asDone( e ) ? [] : [ args.item ?? '', this.why( e ) ?? '' ] ].join( '|' );
		return { e, key, items, left, seconds: e.tick - e.since, times: 1, same: false, tick, of: [ i ] };

	}

	// where a thing of his own took its things from and brought them to: his hands, the land (none), a
	// pile (by its id; before that was kept, by its landmark), a store, a site, somebody; what he uses is gone
	private way( e: Finished ): { from?: string; to?: string } {

		const me = this.p.self.id, { does, args: { place } } = e, there = place === undefined || place === 'ground' ? e.pile ?? `ground ${ e.landmark?.place ?? '' }` : place;
		return does === 'harvest' ? { to: me } : TAKES.has( does ) ? { from: there, to: me } : BRINGS.has( does ) ? { from: me, to: there } : { from: me };

	}

	// one more thing he did, after those of a run: with those it is one line with, or by itself
	private done( run: Group[], d: Deed, things: Whereabouts ): void {

		const moving = isDone( d.e ) && ! this.isFelling( d.e ) && ( TAKES.has( d.e.does ) || BRINGS.has( d.e.does ) );
		// (going over to someone is left out where what he did with them follows)
		const before = run.at( - 1 )?.deeds.at( - 1 );
		if ( before?.e.does === 'approach' && isDone( before.e ) && asDone( d.e ) && d.e.does !== 'approach' && contentOf( d.e ) === contentOf( before.e ) ) run.pop();
		const group = run.at( - 1 ), had = moving && group?.moving ? group.deeds.find( ( one ) => one.key === d.key ) : ! moving && group?.deeds.at( - 1 )?.key === d.key ? group.deeds.at( - 1 ) : undefined;
		if ( moving && group?.moving ) group.trips.push( trip( d ) );
		if ( had ) {

			had.left += d.left;
			had.seconds += d.seconds;
			had.of.push( ...d.of );

		} else if ( moving && group?.moving ) group.deeds.push( d );
		else run.push( { moving, deeds: [ d ], trips: [ trip( d ) ] } );
		const { items } = d, { from, to } = this.way( d.e );
		if ( ! moving ) {

			// (what he used up is in his hands no more)
			if ( isDone( d.e ) && d.e.does === 'consume' ) things.move( { items: {}, times: 0, same: true }, items, from, to );
			if ( ! had ) return;
			add( had.items, items );
			had.times ++;
			return;

		}
		if ( ! had ) Object.assign( d, { items: {}, times: 0, same: true } );
		things.move( had ?? d, items, from, to, d.left );

	}

	// what he took and where he brought it, as one line where it is the same things; else a line each
	private together( deeds: readonly Deed[], trips: readonly Trip[] ): Draft[] {

		const { t } = this, takes = deeds.filter( ( d ) => TAKES.has( d.e.does ) ), brings = deeds.filter( ( d ) => BRINGS.has( d.e.does ) ), of = deeds.flatMap( ( d ) => d.of );
		// (the same things more than once over: only where it was so of all of it)
		const once = deeds.reduce( ( n, d ) => n + total( d.items ), 0 ) === trips.reduce( ( n, one ) => n + total( one.items ), 0 ), over = deeds.every( ( d ) => d.same && d.times === deeds[ 0 ].times );
		if ( takes.length > 0 && brings.length === 1 && ( once || over ) && isBrought( trips ) ) return [ {
			tick: deeds[ 0 ].tick, of,
			words: () => {

				const named = new Set<string>();
				return this.again( t.say( 'did.one', { step: t.join( 'did', [ ...takes.map( ( d ) => this.did( d, 'did', named ) ), this.did( brings[ 0 ], 'didThen', named ) ] ) } ), brings[ 0 ] );

			},
		} ];
		return deeds.map( ( d ) => ( { tick: d.tick, of: d.of, tied: of, words: () => this.sentence( d ) } ) );

	}

	private isFelling( e: Finished ): boolean {

		return e.does === 'harvest' && this.t.kindOf( e.args.place ) === 'pine';

	}

	private sentence( d: Deed ): string {

		const { t } = this, { e } = d;
		if ( asDone( e ) ) return this.again( t.say( 'did.one', { step: t.join( 'did', [ this.did( d ), ...this.kept( d ) ] ) } ), d );
		return t.as( e, () => {

			if ( e.outcome === 'interrupted' ) return e.does === 'doze' ? t.say( 'half.sleep' ) : t.say( 'half.one', { doing: t.act( 'half', e.does, e.args ) } );
			const why = this.why( e ), { place = '', item = '' } = e.args;
			// (a tree whose mark was wiped off is that one)
			const act = ( why === 'unmarked' && e.does === 'harvest' && t.say( `tried.harvest.${ t.kindOf( place ) }` ) ) || t.act( 'can', e.does, e.args );
			if ( ! why ) return t.say( 'tried.other', { act } );
			const someone = t.isPerson( place ), lying = ! someone && item !== '' && ( place === '' || place === 'ground' );
			// (who lies in the bed he wanted: the reason names them, by id; one from before it did, by nobody)
			const sleeper = why === 'taken' ? /^(\S+) sleeps in /.exec( e.reason ?? '' )?.[ 1 ] : undefined, who = sleeper !== undefined && t.isPerson( sleeper ) ? t.person( sleeper ) : '';
			const row = why === 'gone' && someone ? this.p.people[ place ].sex === 'female' ? 'goneHer' : 'goneHim' : who ? 'takenBy' : why;
			return t.say( 'tried.why', { act, why: t.say( `couldNot.${ row }`, { ...t.makes( place ), who, place: lying ? t.counted( item, 2 ) : t.thing( place ), count: lying ? 2 : 1 } ) } );

		} );

	}

	// what became of what he took from the land, after the taking: a tree's logs, and what stayed
	// lying where he took it, where not all of it went into his hands (see the header)
	private kept( d: Deed ): string[] {

		const { t } = this, n = total( d.items ), [ item ] = Object.keys( d.items );
		if ( d.e.does !== 'harvest' || n === 0 ) return [];
		if ( this.isFelling( d.e ) ) return [ t.say( d.left === n ? `did.logsLeft.${ d.times > 1 ? 'trees' : n === 1 ? 'one' : 'all' }` : 'did.got', { items: t.some( d.items ) } ) ];
		if ( d.left === 0 ) return [];
		const many = n === 1 ? 'one' : 'all';
		if ( d.left === n ) return [ t.say( `did.beside.${ t.kindOf( d.e.args.place ) }.${ many }` ) || t.say( `did.left.${ many }` ) ];
		return [ t.say( 'did.took', { took: t.number( item, n - d.left ) } ), t.say( 'did.leftOver', { count: d.left, left: t.number( item, d.left ) } ) ];

	}

	// a thing he did, as it stands in a sentence after "I"; `then`: of what he had just taken, not
	// named again; `named`: the landmarks the sentence has named, each said once
	private did( d: Deed, row: 'did' | 'didThen' = 'did', named = new Set<string>() ): string {

		const { t } = this, { e: { does, args }, items } = d, n = total( items );
		return t.as( d.e, () => {

			const place = args.place ?? '', kind = t.kindOf( place ), hours = Math.round( d.seconds / 3600 ), long = d.seconds < 3600 ? 'while' : 'hours';
			const how = does === 'harvest' ? `.${ kind }${ this.isFelling( d.e ) && d.times > 1 ? 's' : '' }` : does === 'consume' ? `.${ args.use }` : does === 'repose' ? `.${ long }` : does === 'approach' ? `.${ place === SEA ? SEA : 'other' }` : does === 'doze' ? `.${ place === 'ground' ? 'ground' : 'other' }.${ long }` : '';
			const landmark = this.where( d.e ), where = landmark && ! named.has( landmark.place ) ? t.at( landmark ) : undefined;
			if ( landmark ) named.add( landmark.place );
			// (what is taken only where the player marked it is that marked one)
			const asked = does === 'harvest' && yieldOf( kind, args.way )?.own === false;
			const values = { ...t.makes( place ), place: ! asked ? t.thing( place ) : where ? t.grows( kind, where, true ) : t.marked( kind ), items: t.some( items ), count: this.isFelling( d.e ) ? d.times : n, hours: t.say( 'hours', { count: hours } ), side: t.side( args.side ), ...where };
			// (whom he went over to is there, he or she; whom he followed, as far as there)
			// (what stayed lying there he did not pick up, though he got it out)
			const out = does === 'harvest' && d.left > 0 && t.say( `${ row }${ where ? 'At' : '' }.out.${ kind }`, values );
			if ( out ) return out;
			const there = where && t.say( `${ row }At.${ does }${ does === 'approach' ? `.${ this.p.people[ place ].sex }` : does === 'trail' ? `.${ landmark!.close ? 'close' : 'near' }` : how }`, values );
			return there || t.say( `${ row }.${ does }${ how }`, values ) || t.say( `${ row }.${ does }.other`, values ) || t.act( 'can', does, args );

		} );

	}

	private why( e: Finished ): string | undefined {

		return e.outcome === 'failed' ? WHY.find( ( [ reason ] ) => reason.test( e.reason ?? '' ) )?.[ 1 ] : undefined;

	}

	// ------------------------------------------------------------------ what happened, a sentence each

	// an event as he tells it, alone; empty for one nobody would tell
	private phrase( e: SimEvent ): string {

		return this.t.as( e, () => this.phraseOf( e ) );

	}

	private phraseOf( e: SimEvent ): string {

		const { t } = this, me = this.p.self.id, { player } = this.p.called;
		switch ( e.kind ) {

			case 'said': return this.spoken( e );
			case 'unsaid': return t.say( `said.unsaid.${ e.to.length > 1 ? 'many' : this.p.people[ e.to[ 0 ] ]?.sex ?? 'called' }`, { names: this.names( e.to, e.called ), words: e.words } );
			case 'left': return t.say( 'happened.left', { who: t.person( e.who ) } );
			case 'state': return t.say( `state.${ e.state }.${ e.on ? 'on' : 'off' }` );
			case 'landed': return e.who === me ? '' : t.say( 'happened.landed', { who: t.person( e.who ) } );
			case 'returned': return t.say( 'happened.back', { who: t.person( e.who ) } );
			case 'died': {

				// (he was there: only who is in sight of a death is told of it, sim/senses.ts)
				const values = { who: t.person( e.who ), there: t.there( e.landmark ) };
				return t.say( `died.${ e.cause }`, values ) || t.say( 'died.other', values );

			}
			case 'placed': {

				const where = t.at( e.landmark ), materials = buildingKind( e.of )?.materials ?? {}, items = t.some( materials );
				return t.say( `happened.placed${ where ? 'At' : '' }${ items ? 'Needs' : '' }`, { player, ...t.makes( e.of ), items, ...where } );

			}
			case 'built': {

				// (who built it to its end, where that is kept: himself, with whom, or the others)
				const by = e.by ?? [], others = by.filter( ( id ) => id !== me );
				// (with him, the others are a list: "我和小禾、阿凯", "Ruth, Tom and I")
				const values = { ...t.makes( e.building ), place: t.thing( e.building ), there: t.there( e.landmark ), who: t.join( by.includes( me ) ? 'with' : 'and', others.map( ( id ) => t.person( id ) ) ) };
				if ( by.length === 0 ) return begun( t.say( 'happened.built', values ) );
				return t.say( `happened.${ ! by.includes( me ) ? 'builtBy' : others.length > 0 ? 'builtWith' : 'builtMine' }`, values );

			}
			case 'started': case 'stopped': return begun( t.say( `happened.${ e.kind }`, { place: t.thing( e.building ) } ) );
			case 'low': return begun( t.say( 'happened.low', { place: t.thing( e.building ), count: Math.max( 1, Math.ceil( e.hours ) ) } ) );
			case 'marked': {

				const where = t.at( e.landmark );
				return t.say( `happened.${ where ? 'markedAt' : 'marked' }.${ e.action === 'feed' ? 'feed' : t.kindOf( e.place ) }`, { player, place: t.thing( e.place ), ...where } );

			}
			case 'unmarked': {

				const kind = t.kindOf( e.place ), feed = e.action === 'feed', where = t.at( e.landmark );
				if ( ! e.done ) return t.say( 'happened.unmarked', { player, place: where ? t.grows( kind, where, false ) : t.thing( e.place ) } );
				if ( feed ) return begun( t.say( 'happened.cleared.feed', { place: t.thing( e.place ) } ) );
				// (a tree he felled himself: he told that already)
				if ( e.by === me && kind === 'pine' ) return '';
				const place = where ? t.grows( kind, where, true ) : t.marked( kind, e.names?.[ e.place ]?.n ), item = yieldOf( kind, e.action )?.item;
				// (whose take ended it, where that is kept; a tree's logs lie where it fell, being heavy)
				if ( e.by !== undefined && e.by !== me && ( kind !== 'pine' || ( item !== undefined && isHeavy( item ) ) ) ) return t.say( `happened.clearedBy.${ kind }`, { who: t.person( e.by ), place } );
				return begun( t.say( `happened.cleared.${ kind }`, { place } ) );

			}
			case 'overran': return t.say( 'happened.overran' );
			case 'wind': {

				const from = WINDS.indexOf( e.from ), to = WINDS.indexOf( e.to );
				return t.say( `happened.wind.${ from === 0 ? 'up' : to === 0 ? 'down' : to > from ? 'stronger' : 'weaker' }` );

			}
			case 'sky': {

				const from = CLOUDS[ e.from ] ?? OVERCAST, to = CLOUDS[ e.to ] ?? OVERCAST;
				return from === to ? '' : t.say( `happened.sky.${ to === OVERCAST ? 'overcast' : to === 0 ? 'clear' : to > from ? 'more' : 'fewer' }` );

			}
			default: return '';

		}

	}

	// names told together, "me" first where he is among them; whom he called by a name he had only
	// heard (`called`), by that name
	private names( ids: readonly string[], called: Readonly<Record<string, string>> = {} ): string {

		const me = this.p.self.id;
		return this.t.join( 'and', [ ...ids.includes( me ) ? [ this.t.say( 'said.me' ) ] : [], ...ids.filter( ( id ) => id !== me ).map( ( id ) => called[ id ] ?? this.t.person( id ) ) ] );

	}

	// words said, as he tells them: his own to all are to those who heard them, by name
	private spoken( e: Extract<SimEvent, { kind: 'said' }> ): string {

		const { t } = this, words = e.words ?? '', who = t.person( e.who );
		if ( e.who === this.p.self.id ) return t.sentences( [
			t.say( 'said.mine', { to: this.names( e.to, e.called ), words } ),
			e.missed?.length ? t.say( 'said.missed', { names: this.names( e.missed, e.called ), count: e.missed.length } ) : '',
		] );
		if ( e.words === undefined ) return t.say( 'said.nudged', { who } );
		return e.all ? t.say( 'said.all', { who, words } ) : t.say( 'said.other', { who, to: this.names( e.to ), words } );

	}

}
