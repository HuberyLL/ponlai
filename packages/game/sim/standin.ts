import type { Agent, Perception, SeenPlace, ToolCall } from './agent.ts';
import { weightOfKind } from './items.ts';
import { NEED_MAX } from './needs.ts';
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
// - eating and drinking at hand, the lower of satiety and hydration first. Hungry (satiety below
//   HUNGRY): eat a carried fish; else take one at the chest; else (below) fish. The drink is the item
//   that raises hydration most (Perception `answers`; it names none): one carried is drunk once
//   hydration is at most what it gives short of full, so none of it is wasted; at that line, one is
//   taken at a chest stood at.
// - having walked over to someone (its last action a `go` to a person in sight, arrived) with a
//   fish in the bag: give them one.
// - having heard HUNGRY_WORDS from someone in sight, fed and carrying a fish: give them one at
//   once if they are beside it, else go to them.
// - exhausted by day (energy below EXHAUSTED, from MORNING to BED): sleep where it stands for NAP
//   hours, enough to reach the evening, not to turn the day round.
// - thirsty with nothing to drink (hydration below THIRSTY, none carried) and hungry with nothing to
//   eat, the lower need first. Thirsty: go for a drink, fetched as a site's materials are (from where
//   it stands, a pile, the chest, else the nearest resource that gives one by hand that nobody else
//   is on, so two do not walk to one palm while another bears). A step of its work at hand (a `do`)
//   and a task under way (what a site or a tool is made of in the bag) come first, unless hydration
//   is at URGENT or below: then what is heavy is put down first, as for fishing. Hungry: fish at the shore, first putting
//   down where it stands anything heavy it carries (into a site it stands at that needs it; so
//   nothing heavy is carried off to the shore) and, if the bag would not take a fish, what it
//   carries, the heaviest first. Setting off for the shore from elsewhere, it says HUNGRY_WORDS
//   (only then, so a hungry spell is one line, not one per thought).
// - a drink taken along: below KEEP, before setting out on a piece of work afresh (its next call a
//   walk, carrying nothing for a task but a tool the marks need, so a task under way, an axe half
//   gathered or a load for a site, is never left for it), and at bed time whatever its hydration,
//   with none carried it fetches one first. So it drinks between jobs, not in the middle of one: the
//   longest job (JOB) begun at KEEP or above ends above THIRSTY. Unless thirsty, it sets
//   out only for a drink it knows of (a resource that gives one, a pile, a chest it stands at), so
//   on an island where nothing gives one it never walks to look.
// - bed time (BED to MORNING): below SUPPER, eat a fish it carries; a drink kept for the night or the
//   morning (the night costs 40 of hydration); then sleep until MORNING, by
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
//   where there are three; where that piece gives it nothing to do now (a site all of whose lacks only
//   a mark gives; one kind nothing gives keeps none of the others waiting), it turns to the next in
//   its order. A site whose lack is all on its way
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
//   chest it found full. A drink is never such a load: it keeps what it carries of it.
// - then a pile of light things to carry in (work `haul`, listed only while a chest has room, so
//   this cannot go round): take what the bag and the stores take, by the order above, then store it
//   as a load nothing needs.
// - otherwise keep one fish and one drink in the bag; with a chest built (the first built one it
//   knows, by kind), catch a second fish and carry it there until it holds STOCK (it sees what it
//   holds only while standing at it), and fetch the drinks it lacks of STOCK and one to keep in one
//   trip, picked where they grow (never from that chest: what it cannot see the chest lack it
//   picks as if the chest were empty, and keeps what the chest does not take); else wait a while.
//
// It never takes from a pile or a chest but for a site's needs, to carry a pile in, to eat or to
// drink, so nothing it carries goes back where it came from. A call refused or a way not found at its last
// thought (Perception `last`) is not made again at once: the place it could not reach is passed
// over, and a refused call gives way to a wait, so an unreachable or emptied target never holds it
// in a loop. It fishes only while it can carry another fish. It never follows anyone (the language
// model will).
//
// What the player keeps an islander from (`refuses`, tools/game/play-game.mjs `--forbid`) it never
// chooses: a rule whose call is refused does not apply, and the next one does, as a person kept from
// eating still sleeps and works. Hungry with a fish it may not eat, it does not fish for more.

const HUNGRY = 60;
/** the hydration the longest job takes (some four hours of felling at 4 an hour); below THIRSTY
 * hydration with nothing to drink in the bag it goes for a drink, at URGENT or below even from a task
 * under way (the longest job then still ends clear of the critical line, 20), and below KEEP it takes
 * a drink along before setting out (so the job ends above THIRSTY); first values */
const JOB = 16, THIRSTY = 50, URGENT = 20 + JOB, KEEP = THIRSTY + JOB;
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
/** what the islander stocks the chest up to, of fish and of drink */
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
		// a call refused at its last thought is not made again at once
		const fresh = ( c: ToolCall ) => ok( c ) && ! ( p.last?.outcome === 'refused' && same( p.last.call, c ) );
		const drink = this.drink( p ), carries = drink ? p.body.bag[ drink.item ] ?? 0 : 0, hydration = number( p.body.hydration );
		let work: ToolCall | undefined;
		const next = () => work ??= this.work( p, who );
		// midway through a task: carrying what a site or a tool is made of (anything but food, drink
		// and a tool the marks need)
		const tools = new Set( p.work.flatMap( ( w ) => w.tool ? [ w.tool.item ] : [] ) );
		const midway = Object.keys( p.body.bag ).some( ( item ) => item !== 'fish' && item !== drink?.item && ! tools.has( item ) );
		// thirsty, with nothing to drink: off for a drink. A step of its work at hand, or a task under
		// way, comes first unless it is urgent; then what is heavy is put down first
		const thirst = (): ToolCall[] | null => {

			if ( ! drink || carries > 0 || hydration >= THIRSTY ) return null;
			const fetch = this.fetchDrink( p, 1 );
			if ( ! fetch || ! fresh( fetch ) ) return null;
			const heavy = Object.keys( p.body.bag ).some( isHeavy );
			if ( hydration > URGENT && ( midway || next().tool === 'do' ) ) return null;
			const down = heavy ? this.unload( p, ok, drink.item ) : null;
			return [ down ?? fetch ];

		};
		// hungry, with nothing to eat at hand: off to fish, saying so
		const hunger = (): ToolCall[] | null => {

			if ( number( p.body.satiety ) >= HUNGRY || ( p.body.bag.fish ?? 0 ) > 0 ) return null;
			const down = this.unload( p, ok, 'fish' );
			if ( down ) return [ down ];
			if ( at( p, 'shore' ) && ok( doAt( 'fish' ) ) ) return [ doAt( 'fish' ) ];
			if ( ! at( p, 'shore' ) && ok( go( 'shore' ) ) ) return [ say( HUNGRY_WORDS ), go( 'shore' ) ];
			return null;

		};
		for ( const rule of hydration <= number( p.body.satiety ) ? [ thirst, hunger ] : [ hunger, thirst ] ) {

			const calls = rule();
			if ( calls ) return calls;

		}
		// bed time: supper from the bag first, a drink kept for the night or the morning, then asleep
		// until the morning, by whole hours (waking within the hour after it)
		if ( night && number( p.body.satiety ) < SUPPER && ( p.body.bag.fish ?? 0 ) > 0 && ok( use( 'fish' ) ) ) return [ use( 'fish' ) ];
		const nightcap = night ? this.fetchDrink( p, 1 ) : null;
		if ( nightcap && fresh( nightcap ) ) return [ nightcap ];
		const hours = Math.max( 1, Math.ceil( ( ( morning * 60 - minute + 1440 ) % 1440 ) / 60 ) );
		if ( night && bed ) {

			const inBed = at( p, bed.place ) ? sleepFor( hours, bed.place ) : go( bed.place );
			if ( ok( inBed ) ) return [ inBed ];

		}
		const sleep = sleepFor( hours );
		if ( night && ok( sleep ) ) return [ sleep ];
		// setting out on a piece of work afresh: a drink in the bag first
		const keep = hydration < KEEP && next().tool === 'go' && ! midway ? this.fetchDrink( p, 1 ) : null;
		if ( keep && fresh( keep ) ) return [ keep ];
		return [ fresh( next() ) ? next() : wait( IDLE_SECONDS ) ];

	}

	/** Before a trip for food or drink: something heavy put down where it stands (into a site it
	 * stands at that needs it, rather than beside it: it goes nowhere but to a site), and a bag too full
	 * for what it goes to fetch emptied there, the heaviest kind first; null: nothing to put down. */
	private unload( p: Perception, ok: ( call: ToolCall | null ) => boolean, fetching: string ): ToolCall | null {

		const kinds = Object.keys( p.body.bag ).filter( ( item ) => item !== fetching ).sort( ( a, b ) => weightOfKind( b ) - weightOfKind( a ) );
		const heavy = kinds.find( isHeavy ) ?? ( p.body.load + weightOfKind( fetching ) > p.body.loadLimit ? kinds[ 0 ] : undefined );
		if ( heavy === undefined ) return null;
		const site = p.work.find( ( w ) => w.construction !== undefined && at( p, w.place ) && ( shown( w, 'needs' )[ heavy ] ?? 0 ) > 0 );
		const into = site && doAtPlace( 'put', site.place, heavy, Math.min( p.body.bag[ heavy ], shown( site, 'needs' )[ heavy ] ) );
		if ( into && ok( into ) ) return into;
		const down = doAtPlace( 'put', 'ground', heavy, p.body.bag[ heavy ] );
		return ok( down ) ? down : null;

	}

	/** A free bed: a built building that offers `sleep`, nobody else going to it or in it, not the
	 * place it could not reach at its last thought; one in sight first. */
	private freeBed( p: Perception, who: string ): SeenPlace | undefined {

		const unreached = unreachedOf( p );
		const free = p.seen.filter( ( s ) => s.offers?.includes( 'sleep' ) && s.shows?.construction === undefined && s.place !== unreached && ! ( ( s.shows?.by ?? [] ) as string[] ).some( ( id ) => id !== who ) );
		return free.find( ( s ) => ! s.far ) ?? free[ 0 ];

	}

	/** Eating and drinking what is at hand (the lower need first), and giving to those who need it;
	 * null: nothing of the kind to do. */
	private respond( p: Perception, ok: ( call: ToolCall | null ) => boolean ): ToolCall | null {

		const fish = p.body.bag.fish ?? 0, hungry = number( p.body.satiety ) < HUNGRY;
		const feed = (): ToolCall | null => {

			if ( ! hungry ) return null;
			if ( fish > 0 ) return ok( use( 'fish' ) ) ? use( 'fish' ) : null;
			const chest = p.seen.find( ( s ) => s.kind === 'chest' && at( p, s.place ) && number( ( s.shows?.items as Record<string, unknown> | undefined )?.fish ) > 0 );
			const take: ToolCall | null = chest ? { tool: 'do', args: { action: 'take', place: chest.place, item: 'fish', count: 1 } } : null;
			return ok( take ) ? take : null;

		};
		const first = number( p.body.hydration ) <= number( p.body.satiety ) ? this.quench( p, ok ) ?? feed() : feed() ?? this.quench( p, ok );
		if ( first ) return first;
		if ( hungry || fish === 0 ) return null;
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

	/** The drink: the item that raises hydration most (Perception `answers`), and by how much; null
	 * where nothing does. */
	private drink( p: Perception ): { item: string; gives: number } | null {

		const by = p.answers.hydration ?? {};
		let best: { item: string; gives: number } | null = null;
		for ( const item in by ) if ( ! best || by[ item ] > best.gives ) best = { item, gives: by[ item ] };
		return best;

	}

	/** Drinking: one carried once it wastes none of it (hydration at most what it gives short of
	 * full), else one taken at a chest stood at; null: nothing to drink at hand, or no need. */
	private quench( p: Perception, ok: ( call: ToolCall | null ) => boolean ): ToolCall | null {

		const drink = this.drink( p );
		if ( ! drink || number( p.body.hydration ) > NEED_MAX - drink.gives ) return null;
		if ( ( p.body.bag[ drink.item ] ?? 0 ) > 0 ) return ok( use( drink.item ) ) ? use( drink.item ) : null;
		const chest = p.seen.find( ( s ) => s.kind === 'chest' && at( p, s.place ) && number( shown( s, 'items' )[ drink.item ] ) > 0 );
		const take = chest ? doAtPlace( 'take', chest.place, drink.item, 1 ) : null;
		return ok( take ) ? take : null;

	}

	/** Getting a drink to carry when the bag holds fewer than `n`: from where it stands, a pile, the
	 * chest, else the nearest resource that gives one by hand and nobody else is on (as a site's
	 * materials are fetched); null when it carries enough or nothing gives one. Unless it is thirsty, it
	 * sets out only for a drink it knows of (given by a resource or lying in a pile it perceives, or in a
	 * chest it stands at), never to look in a chest on the chance: on an island where nothing gives one,
	 * that would send it to the chest before every walk. */
	private fetchDrink( p: Perception, n: number ): ToolCall | null {

		const drink = this.drink( p );
		if ( ! drink || ( p.body.bag[ drink.item ] ?? 0 ) >= n ) return null;
		const holds = ( s: SeenPlace ) => number( shown( s, 'items' )[ drink.item ] ) > 0;
		const known = p.seen.some( ( s ) => byHand( s, drink.item ) !== undefined || ( s.kind === 'pile' && holds( s ) ) || ( s.kind === 'chest' && at( p, s.place ) && holds( s ) ) );
		if ( ! known && number( p.body.hydration ) >= THIRSTY ) return null;
		return this.fetch( p, drink.item, n, unreachedOf( p ) );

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
		const drink = this.drink( p );
		if ( drink ) keep.add( drink.item );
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

				const lack = lacks( job );
				if ( Object.keys( lack ).length === 0 ) return at( p, job.place ) ? doAtPlace( 'build', job.place ) : go( job.place );
				// each kind it lacks in turn: one nothing gives now keeps none of the others waiting
				for ( const item in lack ) {

					const share = Math.min( lack[ item ], Math.ceil( lack[ item ] / this.sharers( p, jobs, job, who ) ) );
					const fetch = this.fetch( p, item, share, unreached );
					if ( fetch ) return fetch;
					if ( carried( item ) > 0 ) return bring( job, item );

				}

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

	/** Keep a fish and a drink, stock the chest with both, else rest. */
	private stock( p: Perception, chest: SeenPlace | undefined ): ToolCall {

		const carried = ( item: string ) => p.body.bag[ item ] ?? 0;
		const stored = ( item: string ) => number( ( chest?.shows?.items as Record<string, unknown> | undefined )?.[ item ] );
		const drink = this.drink( p )?.item;

		// catch a fish at the shore; pick a drink where it is given by hand (never from the chest it
		// stocks)
		const fish = (): ToolCall | null => p.body.load + weightOfKind( 'fish' ) > p.body.loadLimit ? null : at( p, 'shore' ) ? doAt( 'fish' ) : go( 'shore' );
		// (away from the chest it does not see what the chest lacks: as much as it would lack at worst)
		const pick = (): ToolCall | null => drink === undefined ? null : this.pick( p, drink, STOCK + 1 - carried( drink ) );

		// keep one of each in the bag
		if ( carried( 'fish' ) === 0 ) {

			const call = fish();
			if ( call ) return call;

		}
		if ( drink !== undefined && carried( drink ) === 0 ) {

			const call = this.fetchDrink( p, 1 );
			if ( call ) return call;

		}

		if ( chest ) {

			if ( at( p, chest.place ) ) {

				if ( carried( 'fish' ) > 1 && stored( 'fish' ) < STOCK ) return doAtPlace( 'put', chest.place, 'fish', carried( 'fish' ) - 1 );
				if ( drink !== undefined && carried( drink ) > 1 && stored( drink ) < STOCK ) return doAtPlace( 'put', chest.place, drink, Math.min( carried( drink ) - 1, STOCK - stored( drink ) ) );
				if ( stored( 'fish' ) < STOCK && carried( 'fish' ) < 2 ) {

					const call = fish();
					if ( call ) return call;

				}
				if ( drink !== undefined && stored( drink ) < STOCK && carried( drink ) < 2 ) {

					// (what the chest lacks, and one to keep, in one trip: it sees the chest now)
					const call = this.pick( p, drink, STOCK - stored( drink ) + 1 - carried( drink ) );
					if ( call ) return call;

				}
				return wait( IDLE_SECONDS );

			}
			// (a second drink first where it stands at what gives one: the walk for it is done)
			const here = drink !== undefined && carried( drink ) < 2 && p.seen.some( ( s ) => at( p, s.place ) && byHand( s, drink ) !== undefined );
			if ( carried( 'fish' ) < 2 && ! here ) {

				const call = fish();
				if ( call ) return call;

			}
			if ( drink !== undefined && carried( drink ) < 2 ) {

				const call = pick();
				if ( call ) return call;

			}
			if ( carried( 'fish' ) > 1 || ( drink !== undefined && carried( drink ) > 1 ) ) return go( chest.place );

		}
		return wait( IDLE_SECONDS );

	}

	/** Picking `n` of an item where a resource gives it by hand: at one stood at, else going to the
	 * nearest nobody else is on (else the nearest); null where none in sight gives it or the bag takes
	 * none. */
	private pick( p: Perception, item: string, n: number ): ToolCall | null {

		const want = Math.min( n, this.fits( p, item ) );
		if ( want <= 0 ) return null;
		const unreached = unreachedOf( p ), gives = p.seen.filter( ( s ) => s.place !== unreached && byHand( s, item ) !== undefined );
		const here = gives.find( ( s ) => at( p, s.place ) );
		if ( here ) return { tool: 'do', args: { action: byHand( here, item ), place: here.place, count: Math.min( want, number( shown( here, 'gives' )[ item ] ) ) } };
		const source = gives.find( ( s ) => ! ( ( s.shows?.by as string[] | undefined ) ?? [] ).length ) ?? gives[ 0 ];
		return source ? go( source.place ) : null;

	}

}
