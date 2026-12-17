import type { Agent, Perception, SeenPlace, ToolCall } from './agent.ts';
import { weightOfKind } from './items.ts';
import { isHeavy } from './work.ts';
import type { Work } from './work.ts';

// A stand-in agent of plain rules that thinks for the islanders until the language model joins.
//
// A stand-in agent of plain rules, thinking for the islander until the language model is
// connected. It reads only the Perception and remembers nothing but how its last action ended, and
// answers with the five actions, as a person would act on what they see, hear and carry: one
// action a thought, with words said before it where it has something to say. Survival first, then
// the sites, then the player's marks, then carrying in what lies about, then its own stock:
//
// - given something (a gift among what it noticed): it says THANKS_WORDS, once a thought, beside
//   whatever it does.
// - hungry (satiety below HUNGRY): eat a carried fish; else take one at the chest; else (below)
//   fish.
// - having walked over to someone (its last action a `go` to a person in sight, arrived) with a
//   fish in the bag: give them one.
// - having heard HUNGRY_WORDS from someone in sight, fed and carrying a fish: give them one at
//   once if they are beside it, else go to them.
// - exhausted by day (energy below EXHAUSTED, from MORNING to BED): sleep where it stands for NAP
//   hours, enough to reach the evening, not to turn the day round.
// - hungry with nothing to eat at hand: fish at the shore, first putting down where it stands
//   anything heavy it carries (into a site it stands at that needs it; so nothing heavy is carried
//   off to the shore) and, if the bag would
//   not take a fish, what it carries, the heaviest first. Setting off for the shore from elsewhere, it says
//   HUNGRY_WORDS (only then, so a hungry spell is one line, not one per thought). Thirst is off
//   (needs.ts): nothing on the island gives water yet.
// - bed time (BED to MORNING): below SUPPER, eat a fish it carries; then sleep until MORNING, by
//   whole hours (a count of hours: content/sleep.ts; it wakes within the hour after MORNING), so it
//   is up by day and asleep by night every day. Sleeping only until rested would end a day of
//   sixteen hours awake at the critical line and let the hour drift; the night's length keeps
//   energy above it. It sleeps where it stands, unless a bed is free (a building that offers
//   `sleep`, nobody else going to it or in it; one in sight first): then it goes there at BED and
//   sleeps in it until BED_MORNING, an hour before the others. A bed gives energy back faster
//   (content/bed.ts): the day's loss in five hours, so a night from BED to BED_MORNING leaves it
//   rested, and a day from BED_MORNING to BED leaves some 25 at BED, five less than a day on the
//   ground from MORNING and still clear of the critical line. The first to go to the bed has it (going there, it is
//   on it); one who finds it taken sleeps where it stands. (The hour is taken in the morning, not
//   by staying up: every islander sees a free bed in the evening, but only the one who goes to it
//   gets it, so the others would stay up for nothing.)
// - carrying something heavy (work.ts `isHeavy`) that no site lacks and that it is not making a
//   tool of: put it down where it stands, so what is heavy is never carried off from where it was
//   taken.
// - then the work known to everyone (Perception `work`: the sites, then the marks). It turns
//   first to the first piece of work in its own order (the list turned by its number, v2 starting
//   at the second) that no one else is on, else the first, so three islanders take three pieces
//   where there are three; where that piece gives it nothing to do now (a site lacking what only a
//   mark gives), it turns to the next in its order. A site whose lack is all on its way
//   (`coming`) is no piece of work until it arrives, and a mark others are on is none once it gives
//   no more than they can carry between them (as much as it can carry itself, each). A mark whose
//   way needs a tool (work `tool`) is one person's: none while another is on it. To one who does
//   not carry the tool it is work only if it is among those to get one: as many tools are wanted
//   as there are marks needing it that nobody else is on, less the tools others carry, are making
//   or are getting ready to make (work `tool.by`) while on no such mark; those without one, itself
//   and the people it perceives, take them in the order of their numbers, and the rest turn to
//   other work at once. Each works this out alone from what it perceives, so two marks get two
//   tools and two fellers, one mark one, and nobody else picks up a thing for it. Such a mark open
//   to it comes before the rest of its work. A site that needs nothing more: build it, going there first (an hour for a chest). A
//   site that needs materials: fetch its share of the first it still lacks (what it needs less what
//   is coming, over the islanders in sight who would choose the same site, itself among them; no
//   more than it can carry): where it stands, from a pile, a chest or by hand from a resource that
//   gives it by a way it may take without a tool (`ways`: its own, or marked); else from a pile it
//   knows of that holds it (in sight, or among the nearest that hold what the work needs, wherever
//   they lie); a trip for a light item with nothing of it in the bag yet goes to look in a
//   built chest first (unless it just did); else to the nearest resource that gives it so, that no
//   one else is on (else the nearest); with its share in the bag (or nothing more to fetch it
//   from), bring it there (`put`, as many as it still needs). So it never fells for a site: logs
//   come from the marks. A mark: take from the marked resource until the bag is full (a heavy item:
//   a unit at a time, laid down beside it by the rule above); with the way's tool in the bag.
//   Without it: take one from a pile it knows of, or from a chest it stands at; with none of what
//   the tool is made of in the bag, look in the chests in their order, each once (taking there what
//   it is made of; a round begun as it turns to the tool, not on arriving from a walk); past the
//   last, make one (Perception `crafts`: fetch what it is made of as for a site, without the look
//   in a chest, then `craft` where it stands), unless something it is made of is nowhere to be had.
// - carrying what another site still lacks: bring it there.
// - a light load nothing needs (what it gathered for a mark, a site's share no longer needed, a tool
//   no mark needs; a tool a mark needs it keeps, and what it makes one of while it is making one): to a
//   built chest (one it stands at with room, else the first it knows of
//   after those it stands at: the island's buildings are known wherever they are, in the order
//   placed), as much as its room takes; past the last, put down where it stands (beside the last
//   chest, or where it was gathered with no chest built). It goes on in that order, never back to a
//   chest it found full.
// - then a pile of light things to carry in (work `haul`, listed only while a chest has room, so
//   this cannot go round): take what the bag and the stores take, by the order above, then store it
//   as a load nothing needs.
// - otherwise keep one fish in the bag; with a chest built (the first built one it knows, by
//   kind), catch a second and carry it there until it holds STOCK (it sees what it holds only
//   while standing at it); else wait a while.
//
// It never takes from a pile or a chest but for a site's needs, to carry a pile in or to eat, so
// nothing it carries goes back where it came from. A call refused or a way not found at its last
// thought (Perception `last`) is not made again at once: the place it could not reach is passed
// over, and a refused call gives way to a wait, so an unreachable or emptied target never holds it
// in a loop. It fishes only while it can carry another fish. It never follows anyone (the language
// model will).
//
// What the player keeps an islander from (`refuses`, tools/game/play-game.mjs `--forbid`) it never
// chooses: a rule whose call is refused does not apply, and the next one does, as a person kept from
// eating still sleeps and works. Hungry with a fish it may not eat, it does not fish for more.

const HUNGRY = 60;
/** at bed time it eats a fish it carries below SUPPER satiety: the night costs some 30 (first value) */
const SUPPER = 80;
/** bed time and the morning (hours of the day): it sleeps from BED until MORNING, in a bed until
 * BED_MORNING */
const BED = 20, MORNING = 6, BED_MORNING = 5;
/** by day it sleeps only below EXHAUSTED energy, and then for NAP hours (first values) */
const EXHAUSTED = 25, NAP = 2;
// what it says: content, like the islanders' names (Sim.ts NAMES), in the language the islanders
// speak, not the interface's words
export const HUNGRY_WORDS = '我饿了';
export const THANKS_WORDS = '谢谢';
/** what the islander stocks the chest up to */
const STOCK = 4;
/** the wait when there is nothing to do (game seconds) */
const IDLE_SECONDS = 30 * 60;
/** what it keeps clear of its load limit when it reckons what fits (kg): the load it perceives is
 * told to a tenth */
const MARGIN = 0.1;

const go = ( place: string ): ToolCall => ( { tool: 'go', args: { place } } );
const use = ( item: string ): ToolCall => ( { tool: 'use', args: { item } } );
const doAt = ( action: string ): ToolCall => ( { tool: 'do', args: { action } } );
const doAtPlace = ( action: string, place: string, item?: string, count?: number ): ToolCall => ( { tool: 'do', args: item ? { action, place, item, count } : { action, place } } );
const say = ( words: string ): ToolCall => ( { tool: 'say', args: { words } } );
const sleepFor = ( hours: number, place = 'ground' ): ToolCall => ( { tool: 'do', args: { action: 'sleep', place, count: hours } } );
const craft = ( item: string ): ToolCall => ( { tool: 'do', args: { action: 'craft', place: 'ground', item } } );
const giveFish = ( place: string ): ToolCall => ( { tool: 'do', args: { action: 'give', place, item: 'fish', count: 1 } } );
const wait = ( seconds: number ): ToolCall => ( { tool: 'wait', args: { seconds } } );

function number( value: unknown ): number {

	return typeof value === 'number' ? value : 0;

}

/** whether a place is at hand */
const at = ( p: Perception, id: string ) => p.atHand.some( ( h ) => h.place === id );
/** a record of numbers a place shows under a key (its items, what it gives or needs) */
const shown = ( s: SeenPlace | Work | undefined, key: string ): Record<string, number> => ( ( s && 'shows' in s ? s.shows?.[ key ] : ( s as Record<string, unknown> | undefined )?.[ key ] ) ?? {} ) as Record<string, number>;
/** what a site still lacks: what it needs less what is on its way */
function lacks( site: Work ): Record<string, number> {

	const needs = shown( site, 'needs' ), coming = shown( site, 'coming' ), lack: Record<string, number> = {};
	for ( const item in needs ) if ( needs[ item ] > ( coming[ item ] ?? 0 ) ) lack[ item ] = needs[ item ] - ( coming[ item ] ?? 0 );
	return lack;

}
/** the way of taking a resource seen gives an item by that it may take without a tool (its own, or
 * marked), or undefined */
function byHand( s: SeenPlace, item: string ): string | undefined {

	const ways = ( s.shows?.ways ?? {} ) as Record<string, { gives: Record<string, number>; tool?: string; marked?: boolean }>;
	return Object.keys( ways ).find( ( id ) => ( ways[ id ].gives[ item ] ?? 0 ) > 0 && ways[ id ].tool === undefined && ways[ id ].marked !== false );

}
/** the place an islander could not reach at its last thought (its last call a `go` that did not
 * arrive), passed over now */
function unreachedOf( p: Perception ): unknown {

	const last = p.last;
	return last && last.call.tool === 'go' && ! ( last.outcome === 'done' && last.result.ok ) ? ( last.call.args as Record<string, unknown> | undefined )?.place : undefined;

}
/** an islander's number (v2: 2) */
const numberOf = ( who: string ) => Number( who.replace( /\D/g, '' ) ) || 0;
/** whether two calls are the same */
const same = ( a: ToolCall, b: ToolCall ) => JSON.stringify( a ) === JSON.stringify( b );

export class StandInAgent implements Agent {

	/** `refuses`: whether the player keeps an islander from a call now (none, by default). */
	private readonly refuses: ( who: string, call: ToolCall ) => boolean;

	constructor( refuses: ( who: string, call: ToolCall ) => boolean = () => false ) {

		this.refuses = refuses;

	}

	think( p: Perception, who = '' ): ToolCall[] {

		const ok = ( call: ToolCall | null ) => call !== null && ! this.refuses( who, call );
		const calls = this.decide( p, who, ok );
		return p.noticed.some( ( n ) => 'gave' in n ) ? [ say( THANKS_WORDS ), ...calls ] : calls;

	}

	private decide( p: Perception, who: string, ok: ( call: ToolCall | null ) => boolean ): ToolCall[] {

		const call = this.respond( p, ok );
		if ( call ) return [ call ];
		// a free bed: up an hour earlier from it
		const bed = this.freeBed( p, who ), morning = bed ? BED_MORNING : MORNING;
		const minute = p.time.hour * 60 + p.time.minute, night = p.time.hour >= BED || p.time.hour < morning;
		// exhausted by day: a nap
		if ( ! night && number( p.body.energy ) < EXHAUSTED && ok( sleepFor( NAP ) ) ) return [ sleepFor( NAP ) ];
		// hungry, with nothing to eat at hand: off to fish, saying so
		if ( number( p.body.satiety ) < HUNGRY && ( p.body.bag.fish ?? 0 ) === 0 ) {

			// something heavy is put down where it stands first (it goes nowhere but to a site), and a
			// bag too full for a fish is emptied there, the heaviest kind first
			const kinds = Object.keys( p.body.bag ).filter( ( item ) => item !== 'fish' ).sort( ( a, b ) => weightOfKind( b ) - weightOfKind( a ) );
			const heavy = kinds.find( isHeavy ) ?? ( p.body.load + weightOfKind( 'fish' ) > p.body.loadLimit ? kinds[ 0 ] : undefined );
			// (into a site it stands at that needs it, rather than beside it)
			const site = heavy !== undefined ? p.work.find( ( w ) => w.construction !== undefined && at( p, w.place ) && ( shown( w, 'needs' )[ heavy ] ?? 0 ) > 0 ) : undefined;
			const into = site && doAtPlace( 'put', site.place, heavy, Math.min( p.body.bag[ heavy! ], shown( site, 'needs' )[ heavy! ] ) );
			if ( into && ok( into ) ) return [ into ];
			if ( heavy !== undefined && ok( doAtPlace( 'put', 'ground', heavy, p.body.bag[ heavy ] ) ) ) return [ doAtPlace( 'put', 'ground', heavy, p.body.bag[ heavy ] ) ];
			if ( at( p, 'shore' ) && ok( doAt( 'fish' ) ) ) return [ doAt( 'fish' ) ];
			if ( ! at( p, 'shore' ) && ok( go( 'shore' ) ) ) return [ say( HUNGRY_WORDS ), go( 'shore' ) ];

		}
		// bed time: supper from the bag first, then asleep until the morning, by whole hours (waking
		// within the hour after it)
		if ( night && number( p.body.satiety ) < SUPPER && ( p.body.bag.fish ?? 0 ) > 0 && ok( use( 'fish' ) ) ) return [ use( 'fish' ) ];
		const hours = Math.max( 1, Math.ceil( ( ( morning * 60 - minute + 1440 ) % 1440 ) / 60 ) );
		if ( night && bed ) {

			const inBed = at( p, bed.place ) ? sleepFor( hours, bed.place ) : go( bed.place );
			if ( ok( inBed ) ) return [ inBed ];

		}
		const sleep = sleepFor( hours );
		if ( night && ok( sleep ) ) return [ sleep ];
		const work = this.work( p, who );
		// a call refused at its last thought is not made again at once
		const refused = p.last?.outcome === 'refused' && same( p.last.call, work );
		return [ ok( work ) && ! refused ? work : wait( IDLE_SECONDS ) ];

	}

	/** A free bed: a built building that offers `sleep`, nobody else going to it or in it, not the
	 * place it could not reach at its last thought; one in sight first. */
	private freeBed( p: Perception, who: string ): SeenPlace | undefined {

		const unreached = unreachedOf( p );
		const free = p.seen.filter( ( s ) => s.offers?.includes( 'sleep' ) && s.shows?.construction === undefined && s.place !== unreached && ! ( ( s.shows?.by ?? [] ) as string[] ).some( ( id ) => id !== who ) );
		return free.find( ( s ) => ! s.far ) ?? free[ 0 ];

	}

	/** Eating what is at hand, and giving to those who need it; null: nothing of the kind to do. */
	private respond( p: Perception, ok: ( call: ToolCall | null ) => boolean ): ToolCall | null {

		const fish = p.body.bag.fish ?? 0;
		if ( number( p.body.satiety ) < HUNGRY ) {

			if ( fish > 0 ) return ok( use( 'fish' ) ) ? use( 'fish' ) : null;
			const chest = p.seen.find( ( s ) => s.kind === 'chest' && at( p, s.place ) && number( ( s.shows?.items as Record<string, unknown> | undefined )?.fish ) > 0 );
			const take: ToolCall | null = chest ? { tool: 'do', args: { action: 'take', place: chest.place, item: 'fish', count: 1 } } : null;
			return ok( take ) ? take : null;

		}
		if ( fish === 0 ) return null;
		const person = ( id: unknown ) => p.seen.some( ( s ) => s.kind === 'person' && s.place === id );
		// walked over to someone: hand them the fish
		const last = p.last;
		const to = ( last?.call.args as Record<string, unknown> | undefined )?.place;
		if ( last?.call.tool === 'go' && last.result.ok && person( to ) && at( p, String( to ) ) && ok( giveFish( String( to ) ) ) ) return giveFish( String( to ) );
		// someone in sight said they are hungry
		const asker = p.noticed.find( ( n ) => 'said' in n && n.said === HUNGRY_WORDS && person( n.who ) );
		const help = asker ? at( p, asker.who ) ? giveFish( asker.who ) : go( asker.who ) : null;
		if ( ok( help ) ) return help;
		return null;

	}

	/** How many more of an item the bag takes, as it reckons from its load. */
	private fits( p: Perception, item: string ): number {

		return Math.max( 0, Math.floor( ( p.body.loadLimit - p.body.load - MARGIN ) / weightOfKind( item ) ) );

	}

	/** The work: bring what a site needs, a piece of the work known to everyone, store a load, carry
	 * in a pile, keep a fish and stock the chest, else rest. */
	private work( p: Perception, who: string ): ToolCall {

		const bag = p.body.bag;
		const carried = ( item: string ) => bag[ item ] ?? 0;
		// a place it could not reach at its last thought is passed over now
		const unreached = unreachedOf( p );
		const sites = p.work.filter( ( w ) => w.construction !== undefined && w.place !== unreached );

		// bringing what a site needs
		const bring = ( site: Work, item: string ) => at( p, site.place ) ? doAtPlace( 'put', site.place, item, Math.min( carried( item ), shown( site, 'needs' )[ item ] ) ) : go( site.place );

		// the pieces of work open to it: a site whose lack is all on its way is none, a mark others are
		// on is none once they can take all it gives, and one whose way needs a tool is one person's
		const others = ( w: Work ) => w.by.filter( ( id ) => id !== who ).length;
		const open = ( w: Work ) => {

			if ( w.construction !== undefined ) return Object.keys( shown( w, 'needs' ) ).length === 0 || Object.keys( lacks( w ) ).length > 0;
			if ( w.tool ) return others( w ) === 0 && ( carried( w.tool.item ) > 0 || this.makes( p, w.tool, who ) );
			const item = Object.keys( shown( w, 'gives' ) )[ 0 ];
			return item !== undefined && shown( w, 'gives' )[ item ] > others( w ) * this.fits( p, item );

		};
		const jobs = p.work.filter( ( w ) => w.place !== unreached && w.haul === undefined && open( w ) );

		// what it keeps: the tools the marks need, and what it makes one of while a mark open to it
		// needs one it does not carry
		const keep = new Set<string>();
		for ( const w of p.work ) if ( w.tool ) keep.add( w.tool.item );
		for ( const w of jobs ) if ( w.tool && carried( w.tool.item ) === 0 ) for ( const item in this.madeOf( p, w.tool.item ) ) keep.add( item );

		// a heavy load no site lacks is put down where it stands before anything else, so it is never
		// carried off from where it was taken
		const heavy = Object.keys( bag ).find( ( item ) => isHeavy( item ) && ! keep.has( item ) && ! sites.some( ( site ) => lacks( site )[ item ] > 0 ) );
		if ( heavy !== undefined ) return doAtPlace( 'put', 'ground', heavy, carried( heavy ) );

		// a piece of the work: the first in its own order no one else is on, else the first; where it
		// gives nothing to do now, the next in its order
		// (a mark needing a tool open to it comes first: it is one of those to get the tool, or has it)
		const first = jobs.find( ( w ) => w.tool ) ?? this.choose( jobs, who );
		for ( const job of first ? [ first, ...this.turned( jobs, who ).filter( ( w ) => w !== first ) ] : [] ) {

			if ( job.construction !== undefined ) {

				const lack = lacks( job ), item = Object.keys( lack )[ 0 ];
				if ( item === undefined ) return at( p, job.place ) ? doAtPlace( 'build', job.place ) : go( job.place );
				const share = Math.min( lack[ item ], Math.ceil( lack[ item ] / this.sharers( p, jobs, job, who ) ) );
				const fetch = this.fetch( p, item, share, unreached );
				if ( fetch ) return fetch;
				if ( carried( item ) > 0 ) return bring( job, item );

			} else {

				// (a heavy item taken is laid down beside the resource above)
				const item = Object.keys( shown( job, 'gives' ) )[ 0 ];
				if ( item === undefined ) continue;
				if ( job.tool && carried( job.tool.item ) === 0 ) {

					const tool = this.tool( p, job.tool.item, unreached );
					if ( tool ) return tool;
					continue;

				}
				if ( isHeavy( item ) || this.fits( p, item ) > 0 ) return at( p, job.place ) ? doAtPlace( String( job.action ), job.place ) : go( job.place );

			}

		}

		// carrying what another site still lacks: bring it there
		for ( const site of sites ) for ( const item in lacks( site ) ) if ( carried( item ) > 0 ) return bring( site, item );

		// a load nothing needs: a heavy one down where it stands; a light one to a chest, else down
		const load = Object.keys( bag ).find( ( item ) => item !== 'fish' && ! keep.has( item ) );
		const chests = this.chests( p, unreached ), chest = chests[ 0 ];
		if ( load !== undefined ) {

			// a chest stood at with room, else the first after those stood at (the first of all when
			// none is), else the ground: in the order known, so it never goes back to one it left
			const room = ( s: SeenPlace ) => Math.floor( number( s.shows?.room ) / weightOfKind( load ) );
			const here = chests.filter( ( s ) => at( p, s.place ) ), roomy = here.find( ( s ) => room( s ) > 0 );
			if ( roomy ) return doAtPlace( 'put', roomy.place, load, Math.min( room( roomy ), carried( load ) ) );
			const next = chests.slice( here.length ? chests.indexOf( here[ here.length - 1 ] ) + 1 : 0 ).find( ( s ) => ! at( p, s.place ) );
			return next ? go( next.place ) : doAtPlace( 'put', 'ground', load, carried( load ) );

		}

		// a pile to carry in: what the stores take of it, as much as the bag takes
		const haul = this.choose( p.work.filter( ( w ) => w.haul !== undefined && w.place !== unreached ), who );
		if ( haul ) {

			const item = Object.keys( haul.haul! )[ 0 ], n = Math.min( haul.haul![ item ], this.fits( p, item ) );
			if ( n > 0 ) return at( p, haul.place ) ? doAtPlace( 'take', haul.place, item, n ) : go( haul.place );

		}

		return this.stock( p, chest );

	}

	/** Whether it is one of those to get a tool the marks still want (see the header): the marks
	 * needing it that nobody else is on, less the tools of it others carry, make or get ready to make
	 * and are on no such mark with, is how many; those without one, itself and the people it
	 * perceives, in the order of their numbers, get them. */
	private makes( p: Perception, tool: { item: string; by: string[] }, who: string ): boolean {

		const theirs = tool.by.filter( ( id ) => id !== who );
		const marks = p.work.filter( ( m ) => m.tool?.item === tool.item );
		const free = marks.filter( ( m ) => ! m.by.some( ( id ) => id !== who ) ).length;
		const spare = theirs.filter( ( id ) => ! marks.some( ( m ) => m.by.includes( id ) ) ).length;
		const people = [ who, ...p.seen.filter( ( s ) => s.kind === 'person' ).map( ( s ) => s.place ) ].filter( ( id ) => ! theirs.includes( id ) );
		people.sort( ( a, b ) => numberOf( a ) - numberOf( b ) );
		return people.indexOf( who ) < free - spare;

	}

	/** The built chests it knows of, in the order known, but the one it could not reach. */
	private chests( p: Perception, unreached: unknown ): SeenPlace[] {

		return p.seen.filter( ( s ) => s.kind === 'chest' && s.shows?.construction === undefined && s.place !== unreached );

	}

	/** What a thing made by hand is made of (Perception `crafts`); nothing for one nobody makes. */
	private madeOf( p: Perception, item: string ): Record<string, number> {

		return p.crafts.find( ( c ) => c.item === item )?.from ?? {};

	}

	/** Getting a tool a mark's way needs (see the header): from a pile, a chest stood at, the chests
	 * in their order, else made by hand; null when nothing gives what it is made of. */
	private tool( p: Perception, item: string, unreached: unknown ): ToolCall | null {

		const carried = ( kind: string ) => p.body.bag[ kind ] ?? 0;
		const take = ( place: string, kind: string, n: number ): ToolCall => ( { tool: 'do', args: { action: 'take', place, item: kind, count: n } } );
		const pile = p.seen.find( ( s ) => s.kind === 'pile' && s.place !== unreached && number( shown( s, 'items' )[ item ] ) > 0 );
		if ( pile ) return at( p, pile.place ) ? take( pile.place, item, 1 ) : go( pile.place );
		const chests = this.chests( p, unreached ), here = chests.filter( ( s ) => at( p, s.place ) );
		const holding = here.find( ( s ) => number( shown( s, 'items' )[ item ] ) > 0 );
		if ( holding && this.fits( p, item ) > 0 ) return take( holding.place, item, 1 );
		const from = this.madeOf( p, item ), kinds = Object.keys( from );
		// with none of what it is made of in the bag, the chests in their order, each once (taking what
		// it is made of where it lies), going on from the last it stands at. The round starts only
		// where it turns to the tool afresh (its last call no walk): one that walked off past the last
		// chest to fetch what the tool is made of does not start it again on arriving
		if ( ! kinds.some( ( kind ) => carried( kind ) > 0 ) && ( here.length > 0 || p.last?.call.tool !== 'go' ) ) {

			for ( const s of here ) for ( const kind of kinds ) {

				const n = Math.min( from[ kind ], number( shown( s, 'items' )[ kind ] ), this.fits( p, kind ) );
				if ( n > 0 ) return take( s.place, kind, n );

			}
			const next = chests.slice( here.length ? chests.indexOf( here[ here.length - 1 ] ) + 1 : 0 ).find( ( s ) => ! at( p, s.place ) );
			if ( next ) return go( next.place );

		}
		// make one: what it is made of fetched as for a site (no look in a chest), then made here; not
		// begun unless all of it is to be had (in the bag, lying in sight or given by hand)
		const known = ( kind: string ) => carried( kind ) >= from[ kind ] || p.seen.some( ( s ) => ( s.kind === 'pile' && number( shown( s, 'items' )[ kind ] ) > 0 ) || byHand( s, kind ) !== undefined );
		if ( kinds.length === 0 || ! kinds.every( known ) ) return null;
		for ( const kind of kinds ) if ( carried( kind ) < from[ kind ] ) return this.fetch( p, kind, from[ kind ], unreached, false );
		return craft( item );

	}

	/** The piece of work it takes: the first in its own order (the list turned by its number) that no
	 * one else is on, else the first; undefined when there is none. */
	private choose( jobs: readonly Work[], who: string ): Work | undefined {

		if ( jobs.length === 0 ) return undefined;
		const order = this.turned( jobs, who );
		return order.find( ( w ) => ! w.by.some( ( id ) => id !== who ) ) ?? order[ 0 ];

	}

	/** The pieces of work in its own order: the list turned by its number. */
	private turned( jobs: readonly Work[], who: string ): Work[] {

		if ( jobs.length === 0 ) return [];
		const turn = ( numberOf( who ) - 1 + jobs.length ) % jobs.length;
		return [ ...jobs.slice( turn ), ...jobs.slice( 0, turn ) ];

	}

	/** The islanders in sight, itself among them, who would take the same piece of work by their own
	 * order. */
	private sharers( p: Perception, jobs: readonly Work[], job: Work, who: string ): number {

		const people = [ who, ...p.seen.filter( ( s ) => s.kind === 'person' ).map( ( s ) => s.place ) ];
		return Math.max( 1, people.filter( ( id ) => {

			const turn = ( numberOf( id ) - 1 + jobs.length ) % jobs.length;
			return jobs[ turn ] === job;

		} ).length );

	}

	/** Fetching `share` of an item a site needs: from a pile it knows of, a chest, else the nearest
	 * resource that gives it by a way it may take without a tool; null when nothing gives it (or the
	 * bag takes no more: then it brings what it has). `look`: a trip for a light item may start at a
	 * chest. */
	private fetch( p: Perception, item: string, share: number, unreached: unknown, look = true ): ToolCall | null {

		const want = Math.min( share - ( p.body.bag[ item ] ?? 0 ), this.fits( p, item ) );
		if ( want <= 0 ) return null;
		// what is where it stands first: a pile, a chest, something that gives it
		const piles = p.seen.filter( ( s ) => s.kind === 'pile' && s.place !== unreached && number( shown( s, 'items' )[ item ] ) > 0 );
		const pileHere = piles.find( ( s ) => at( p, s.place ) );
		if ( pileHere ) return doAtPlace( 'take', pileHere.place, item, Math.min( want, shown( pileHere, 'items' )[ item ] ) );
		const chest = this.chests( p, unreached )[ 0 ];
		if ( chest && at( p, chest.place ) && number( shown( chest, 'items' )[ item ] ) > 0 ) return doAtPlace( 'take', chest.place, item, Math.min( want, shown( chest, 'items' )[ item ] ) );
		const gives = p.seen.filter( ( s ) => s.place !== unreached && byHand( s, item ) !== undefined );
		const gather = ( s: SeenPlace ): ToolCall => ( { tool: 'do', args: { action: byHand( s, item ), place: s.place, count: want } } );
		const here = gives.find( ( s ) => at( p, s.place ) );
		if ( here ) return gather( here );
		if ( piles.length ) return go( piles[ 0 ].place );
		// a trip starts at a chest, unless it was just looked in or something is carried already
		const looked = p.last?.call.tool === 'go' || p.last?.call.tool === 'do' ? ( p.last.call.args as Record<string, unknown> ).place : undefined;
		if ( look && chest && ! isHeavy( item ) && ! at( p, chest.place ) && looked !== chest.place && ( p.body.bag[ item ] ?? 0 ) === 0 ) return go( chest.place );
		const source = gives.find( ( s ) => ! ( ( s.shows?.by as string[] | undefined ) ?? [] ).length ) ?? gives[ 0 ];
		return source ? go( source.place ) : null;

	}

	/** Keep a fish, stock the chest, else rest. */
	private stock( p: Perception, chest: SeenPlace | undefined ): ToolCall {

		const carried = ( item: string ) => p.body.bag[ item ] ?? 0;
		const full = p.body.load + weightOfKind( 'fish' ) > p.body.loadLimit;
		const stored = ( item: string ) => number( ( chest?.shows?.items as Record<string, unknown> | undefined )?.[ item ] );

		// catch a fish at the shore
		const gather = (): ToolCall | null => full ? null : at( p, 'shore' ) ? doAt( 'fish' ) : go( 'shore' );

		// keep one in the bag
		if ( carried( 'fish' ) === 0 ) {

			const call = gather();
			if ( call ) return call;

		}

		if ( chest ) {

			if ( at( p, chest.place ) ) {

				if ( carried( 'fish' ) > 1 && stored( 'fish' ) < STOCK ) return doAtPlace( 'put', chest.place, 'fish', carried( 'fish' ) - 1 );
				if ( stored( 'fish' ) < STOCK && carried( 'fish' ) < 2 ) {

					const call = gather();
					if ( call ) return call;

				}
				return wait( IDLE_SECONDS );

			}
			if ( carried( 'fish' ) < 2 ) {

				const call = gather();
				if ( call ) return call;

			}
			if ( carried( 'fish' ) > 1 ) return go( chest.place );

		}
		return wait( IDLE_SECONDS );

	}

}
