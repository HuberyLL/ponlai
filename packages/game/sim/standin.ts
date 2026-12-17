import type { Agent, Perception, SeenPlace, ToolCall } from './agent.ts';
import { weightOfKind } from './items.ts';
import type { Work } from './work.ts';

// A stand-in agent of plain rules that thinks for the islanders until the language model joins.
//
// A stand-in agent of plain rules, thinking for the islander until the language model is
// connected. It reads only the Perception and remembers nothing but how its last action ended, and
// answers with the five actions, as a person would act on what they see, hear and carry: one
// action a thought, with words said before it where it has something to say. Survival first, then
// the sites, then the player's marks, then its own stock:
//
// - given something (a gift among what it noticed): it says THANKS_WORDS, once a thought, beside
//   whatever it does.
// - hungry (satiety below HUNGRY): eat a carried fish; else take one at the chest; else fish
//   at the shore, first putting down what it carries where it stands if the bag would not take a
//   fish. Setting off for the shore from elsewhere with nothing to eat, it says
//   HUNGRY_WORDS (only then, so a hungry spell is one line, not one per thought). Thirst is off
//   (needs.ts): nothing on the island gives water yet.
// - having walked over to someone (its last action a `go` to a person in sight, arrived) with a
//   fish in the bag: give them one.
// - tired (energy below SLEEPY), or at night (NIGHT to MORNING) with energy below RESTED: sleep
//   where it stands, until rested; before it fetches food it has none of at hand.
// - having heard HUNGRY_WORDS from someone in sight, fed and carrying a fish: give them one at
//   once if they are beside it, else go to them.
// - then the work known to everyone (Perception `work`: the sites, then the marks). It takes the
//   first piece of work in its own order (the list turned by its number, v2 starting at the
//   second) that no one else is on, else the first, so three islanders take three pieces where
//   there are three. A site that needs nothing more: build it, going there first (an hour for a
//   chest). A site that needs materials: fetch its share of the first it needs (what it needs over
//   the islanders in sight who would choose the same site, itself among them; no more than it can
//   carry): from a pile in sight that holds it, from a chest it stands at that holds it, by hand
//   from a resource it stands at that gives it; a trip with nothing of it in the bag yet goes to look
//   in a built chest first (unless it just did); else to the nearest resource that gives it that no
//   one else is on (else the nearest); with its share in the bag (or
//   nothing more to fetch it from), bring it there (`put`, as many as it still needs). A mark: take
//   from the marked resource until the bag is full.
// - carrying what another site needs: bring it there.
// - a load nothing needs (what it gathered for a mark, a site's share no longer needed): to a built
//   chest (one it stands at with room, else the first it knows of after those it stands at: the
//   island's buildings are known wherever they are, in the order placed), as much as its room
//   takes; past the last, put down where it stands (beside the last chest, or where it was gathered
//   with no chest built). It goes on in that order, never back to a chest it found full.
// - otherwise keep one fish in the bag; with a chest built (the first built one it knows, by
//   kind), catch a second and carry it there until it holds STOCK (it sees what it holds only
//   while standing at it); else wait a while.
//
// It never takes from a pile or a chest but for a site's needs or to eat, so nothing it carries goes
// back where it came from. A call refused or a way not found at its last thought (Perception
// `last`) is not made again at once: the place it could not reach is passed over, and a refused call
// gives way to a wait, so an unreachable or emptied target never holds it in a loop. It fishes only
// while it can carry another fish. It never follows anyone (the language model will).
//
// What the player keeps an islander from (`refuses`, tools/game/play-game.mjs `--forbid`) it never
// chooses: a rule whose call is refused does not apply, and the next one does, as a person kept from
// eating still sleeps and works. Hungry with a fish it may not eat, it does not fish for more.

const HUNGRY = 60;
// when it goes to sleep: energy below SLEEPY at any hour, below RESTED from NIGHT to MORNING
const SLEEPY = 30, RESTED = 70, NIGHT = 22, MORNING = 6;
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
const giveFish = ( place: string ): ToolCall => ( { tool: 'do', args: { action: 'give', place, item: 'fish', count: 1 } } );
const wait = ( seconds: number ): ToolCall => ( { tool: 'wait', args: { seconds } } );

function number( value: unknown ): number {

	return typeof value === 'number' ? value : 0;

}

/** whether a place is at hand */
const at = ( p: Perception, id: string ) => p.atHand.some( ( h ) => h.place === id );
/** a record of numbers a place shows under a key (its items, what it gives or needs) */
const shown = ( s: SeenPlace | Work | undefined, key: string ): Record<string, number> => ( ( s && 'shows' in s ? s.shows?.[ key ] : ( s as Record<string, unknown> | undefined )?.[ key ] ) ?? {} ) as Record<string, number>;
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
		const night = p.time.hour >= NIGHT || p.time.hour < MORNING;
		const sleep = doAt( 'sleep' );
		if ( ( number( p.body.energy ) < SLEEPY || ( night && number( p.body.energy ) < RESTED ) ) && ok( sleep ) ) return [ sleep ];
		// hungry, with nothing to eat at hand: off to fish, saying so
		if ( number( p.body.satiety ) < HUNGRY && ( p.body.bag.fish ?? 0 ) === 0 ) {

			// a bag too full for a fish is emptied where it stands first
			const heavy = p.body.load + weightOfKind( 'fish' ) > p.body.loadLimit ? Object.keys( p.body.bag ).find( ( item ) => item !== 'fish' ) : undefined;
			if ( heavy !== undefined && ok( doAtPlace( 'put', 'ground', heavy, p.body.bag[ heavy ] ) ) ) return [ doAtPlace( 'put', 'ground', heavy, p.body.bag[ heavy ] ) ];
			if ( at( p, 'shore' ) && ok( doAt( 'fish' ) ) ) return [ doAt( 'fish' ) ];
			if ( ! at( p, 'shore' ) && ok( go( 'shore' ) ) ) return [ say( HUNGRY_WORDS ), go( 'shore' ) ];

		}
		const work = this.work( p, who );
		// a call refused at its last thought is not made again at once
		const refused = p.last?.outcome === 'refused' && same( p.last.call, work );
		return [ ok( work ) && ! refused ? work : wait( IDLE_SECONDS ) ];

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

	/** The work: bring what a site needs, a piece of the work known to everyone, store a load, keep a
	 * fish and stock the chest, else rest. */
	private work( p: Perception, who: string ): ToolCall {

		const bag = p.body.bag;
		const carried = ( item: string ) => bag[ item ] ?? 0;
		// a place it could not reach at its last thought is passed over now
		const last = p.last, lastPlace = ( last?.call.args as Record<string, unknown> | undefined )?.place;
		const unreached = last && last.call.tool === 'go' && ! ( last.outcome === 'done' && last.result.ok ) ? lastPlace : undefined;
		const sites = p.work.filter( ( w ) => w.construction !== undefined && w.place !== unreached );

		// bringing what a site needs
		const bring = ( site: Work, item: string ) => at( p, site.place ) ? doAtPlace( 'put', site.place, item, Math.min( carried( item ), shown( site, 'needs' )[ item ] ) ) : go( site.place );

		// a piece of the work: the first in its own order no one else is on, else the first
		const jobs = p.work.filter( ( w ) => w.place !== unreached );
		const job = this.choose( jobs, who );
		if ( job && job.construction !== undefined ) {

			const needs = shown( job, 'needs' ), item = Object.keys( needs )[ 0 ];
			if ( item === undefined ) return at( p, job.place ) ? doAtPlace( 'build', job.place ) : go( job.place );
			const share = Math.min( needs[ item ], Math.ceil( needs[ item ] / this.sharers( p, jobs, job, who ) ) );
			const fetch = this.fetch( p, item, share, unreached );
			if ( fetch ) return fetch;
			if ( carried( item ) > 0 ) return bring( job, item );

		} else if ( job ) {

			const item = Object.keys( shown( job, 'gives' ) )[ 0 ];
			if ( item !== undefined && this.fits( p, item ) > 0 ) return at( p, job.place ) ? doAtPlace( String( job.action ), job.place ) : go( job.place );

		}

		// carrying what another site needs: bring it there
		for ( const site of sites ) for ( const item in shown( site, 'needs' ) ) if ( carried( item ) > 0 ) return bring( site, item );

		// a load nothing needs: to a chest, else down where it stands
		const load = Object.keys( bag ).find( ( item ) => item !== 'fish' );
		const chest = p.seen.find( ( s ) => s.kind === 'chest' && s.shows?.construction === undefined && s.place !== unreached );
		if ( load !== undefined ) {

			// a chest stood at with room, else the first after those stood at (the first of all when
			// none is), else the ground: in the order known, so it never goes back to one it left
			const chests = p.seen.filter( ( s ) => s.kind === 'chest' && s.shows?.construction === undefined && s.place !== unreached );
			const room = ( s: SeenPlace ) => Math.floor( number( s.shows?.room ) / weightOfKind( load ) );
			const here = chests.filter( ( s ) => at( p, s.place ) ), roomy = here.find( ( s ) => room( s ) > 0 );
			if ( roomy ) return doAtPlace( 'put', roomy.place, load, Math.min( room( roomy ), carried( load ) ) );
			const next = chests.slice( here.length ? chests.indexOf( here[ here.length - 1 ] ) + 1 : 0 ).find( ( s ) => ! at( p, s.place ) );
			return next ? go( next.place ) : doAtPlace( 'put', 'ground', load, carried( load ) );

		}

		return this.stock( p, chest );

	}

	/** The piece of work it takes: the first in its own order (the list turned by its number) that no
	 * one else is on, else the first; undefined when there is none. */
	private choose( jobs: readonly Work[], who: string ): Work | undefined {

		if ( jobs.length === 0 ) return undefined;
		const turn = ( numberOf( who ) - 1 + jobs.length ) % jobs.length;
		const order = [ ...jobs.slice( turn ), ...jobs.slice( 0, turn ) ];
		return order.find( ( w ) => ! w.by.some( ( id ) => id !== who ) ) ?? order[ 0 ];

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

	/** Fetching `share` of an item a site needs: from a pile in sight, a chest, else the nearest
	 * resource that gives it; null when nothing gives it (or the bag takes no more: then it brings
	 * what it has). */
	private fetch( p: Perception, item: string, share: number, unreached: unknown ): ToolCall | null {

		const want = Math.min( share - ( p.body.bag[ item ] ?? 0 ), this.fits( p, item ) );
		if ( want <= 0 ) return null;
		const pile = p.seen.find( ( s ) => s.kind === 'pile' && s.place !== unreached && number( shown( s, 'items' )[ item ] ) > 0 );
		if ( pile ) return at( p, pile.place ) ? doAtPlace( 'take', pile.place, item, Math.min( want, shown( pile, 'items' )[ item ] ) ) : go( pile.place );
		const chest = p.seen.find( ( s ) => s.kind === 'chest' && s.shows?.construction === undefined && s.place !== unreached );
		if ( chest && at( p, chest.place ) && number( shown( chest, 'items' )[ item ] ) > 0 ) return doAtPlace( 'take', chest.place, item, Math.min( want, shown( chest, 'items' )[ item ] ) );
		const gives = p.seen.filter( ( s ) => s.place !== unreached && number( shown( s, 'gives' )[ item ] ) > 0 );
		const gather = ( place: string ): ToolCall => ( { tool: 'do', args: { action: 'gather', place, count: want } } );
		// standing at something that gives it: take it here
		const here = gives.find( ( s ) => at( p, s.place ) );
		if ( here ) return gather( here.place );
		// a trip starts at a chest, unless it was just looked in or something is carried already
		const looked = p.last?.call.tool === 'go' || p.last?.call.tool === 'do' ? ( p.last.call.args as Record<string, unknown> ).place : undefined;
		if ( chest && ! at( p, chest.place ) && looked !== chest.place && ( p.body.bag[ item ] ?? 0 ) === 0 ) return go( chest.place );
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
