import type { Agent, Perception, SeenPlace, ToolCall } from './agent.ts';
import { weightOfKind } from './items.ts';
import { NEED_MAX } from './needs.ts';
import { isHeavy } from './work.ts';
import type { Work } from './work.ts';

// A stand-in agent of a few plain rules, which thinks for the islanders until their minds are made.
//
// A stand-in for the islanders' minds (a decision model with a language model, made later, which
// replaces this file whole). It reads only the Perception, keeps nothing but what its last action
// did, and answers with one call a thought. It names no item, need, supply or kind of building of
// the content's: what answers a need, what gives a supply and what a site or a mark wants it reads
// from the Perception. Of the options it names the plain ones every game has (put and take, build,
// sleep), of the kinds of place the ground and a pile, and of the words for warmth the two cold
// ones. Its rules, in order, the first that gives a call:
//
// 1. Eat and drink: a need that an item answers (Perception `answers`) and that has fallen by at
//    least what one piece gives (so none is wasted) is answered with one: carried, it is used; else
//    one is fetched (below).
// 2. Sleep when tired (energy below TIRED), until rested: in a free bed (a building that offers
//    `sleep` and that nobody is on); else, feeling the cold, beside a lit building that warms; else
//    where it stands.
// 3. Keep warm: feeling the cold (Perception body `feels` chilly or freezing) with a lit building
//    that warms in sight (one that shows it runs and warms), it goes to it, and at it waits there.
// 4. The work the player set (Perception `work`, in its order; the first it can do something for):
//    a site's lack is fetched and put in (what is already on its way not counted), and a site that
//    lacks nothing is built; a marked resource is taken from; a marked building is fed what gives its
//    supply (Perception `supplies`, what gives the most a piece first), fetched as a site's lack is,
//    until what it carries fills the building's room or there is no more to fetch.
// 5. What it carries that no work needs: a light thing goes into a store with room (a building that
//    offers `take`), the next one when the one it stands at has none, and lies where it stands when
//    none has; a heavy thing lies where it stands.
// 6. Otherwise it waits where it stands.
//
// Fetching an item: from a pile, a store or a resource it stands at; else from the first pile it sees
// that holds it (the Perception gives no distances: in the order seen); else, carrying none of it
// yet, from a store (its contents show only there); else from the first resource it sees that gives
// it by a way it may take (its own, or marked). A store is looked into only when it has just looked
// into none, so it never walks from one store to another and back. A call refused at its last
// thought is not made again at once, and a place it could not walk to is passed over.
// What the player keeps an islander from (`refuses`, tools/game/play-game.mjs `--forbid`) it never
// chooses. There is no time of day in it, no stock kept, no share of the work by who is who, no
// speech and no giving.

/** energy below which it sleeps (first value) */
const TIRED = 30;
/** the wait when there is nothing to do (game seconds) */
const IDLE = 30 * 60;
/** what it keeps clear of its load limit when it reckons what fits (kg): its load is told to a tenth */
const MARGIN = 0.1;

const go = ( place: string ): ToolCall => ( { tool: 'go', args: { place } } );
const doAt = ( action: string, place: string, more: Record<string, unknown> = {} ): ToolCall => ( { tool: 'do', args: { action, place, ...more } } );
const wait = ( seconds: number ): ToolCall => ( { tool: 'wait', args: { seconds } } );

type Shown = Record<string, unknown>;
const shows = ( s: SeenPlace | undefined ): Shown => s?.shows ?? {};
const numbers = ( value: unknown ): Record<string, number> => ( value ?? {} ) as Record<string, number>;
const cold = ( p: Perception ) => p.body.feels === 'chilly' || p.body.feels === 'freezing';

export class StandInAgent implements Agent {

	private readonly refuses: ( who: string, call: ToolCall ) => boolean;

	/** `refuses`: whether the player keeps an islander from a call now (none, by default). */
	constructor( refuses: ( who: string, call: ToolCall ) => boolean = () => false ) {

		this.refuses = refuses;

	}

	think( p: Perception, who = '' ): ToolCall[] {

		const last = p.last, gone = last?.call.tool === 'go' && last.outcome !== 'done' ? ( last.call.args as Shown ).place : undefined;
		const fresh = ( c: ToolCall | null ): c is ToolCall => c !== null && ! this.refuses( who, c ) && ! ( last?.outcome === 'refused' && JSON.stringify( last.call ) === JSON.stringify( c ) ) && ! ( c.tool === 'go' && ( c.args as Shown ).place === gone );
		return [ new Thought( p, fresh ).decide() ];

	}

}

// one thought: the rules above, over one perception
class Thought {

	private readonly p: Perception;
	private readonly fresh: ( c: ToolCall | null ) => c is ToolCall;

	constructor( p: Perception, fresh: ( c: ToolCall | null ) => c is ToolCall ) {

		this.p = p;
		this.fresh = fresh;

	}

	decide(): ToolCall {

		for ( const rule of [ () => this.eat(), () => this.sleep(), () => this.warm(), () => this.work(), () => this.store() ] ) {

			const call = rule();
			if ( call ) return call;

		}
		return wait( IDLE );

	}

	private at( id: string ) {

		return this.p.atHand.find( ( h ) => h.place === id );

	}

	// go to a place, or do there once at it
	private reach( place: string, action: string, more?: Record<string, unknown> ): ToolCall | null {

		const call = this.at( place ) ? doAt( action, place, more ) : go( place );
		return this.fresh( call ) ? call : null;

	}

	private carried( item: string ): number {

		return this.p.body.bag[ item ] ?? 0;

	}

	// how many more of an item the bag takes
	private fits( item: string ): number {

		return Math.max( 0, Math.floor( ( this.p.body.loadLimit - this.p.body.load - MARGIN ) / weightOfKind( item ) ) );

	}

	// the buildings that store things (offer `take`), in the order seen
	private stores(): SeenPlace[] {

		return this.p.seen.filter( ( s ) => s.offers?.includes( 'take' ) );

	}

	// a call that brings `want` more of an item into the bag (see the header), or null
	private fetch( item: string, want: number ): ToolCall | null {

		const n = Math.min( want, this.fits( item ) );
		if ( n <= 0 ) return null;
		const take = ( s: SeenPlace ) => this.reach( s.place, 'take', { item, count: Math.min( n, numbers( shows( s ).items )[ item ] ) } );
		const holds = ( s: SeenPlace ) => ( numbers( shows( s ).items )[ item ] ?? 0 ) > 0;
		const gather = ( s: SeenPlace ) => {

			const ways = ( shows( s ).ways ?? {} ) as Record<string, { gives: Record<string, number>; marked?: boolean }>;
			const way = Object.keys( ways ).find( ( id ) => ( ways[ id ].gives[ item ] ?? 0 ) > 0 && ways[ id ].marked !== false );
			return way ? this.reach( s.place, way, isHeavy( item ) ? {} : { count: n } ) : null;

		};
		for ( const s of this.p.seen ) if ( this.at( s.place ) ) {

			const call = holds( s ) ? take( s ) : gather( s );
			if ( call ) return call;

		}
		for ( const s of this.p.seen ) if ( s.kind === 'pile' && holds( s ) ) {

			const call = take( s );
			if ( call ) return call;

		}
		// a store's contents show only there: looked into once, carrying none yet, not straight after a look
		const last = this.p.last?.call, looked = last?.tool === 'go' && this.stores().some( ( s ) => s.place === ( last.args as Shown ).place );
		if ( this.carried( item ) === 0 && ! isHeavy( item ) && ! looked ) for ( const s of this.stores() ) if ( ! this.at( s.place ) ) {

			const call = this.reach( s.place, 'take' );
			if ( call ) return call;

		}
		for ( const s of this.p.seen ) {

			const call = gather( s );
			if ( call ) return call;

		}
		return null;

	}

	// 1: a need fallen by what a piece answering it gives
	private eat(): ToolCall | null {

		for ( const need in this.p.answers ) for ( const item in this.p.answers[ need ] ) {

			if ( ( this.p.body[ need ] as number ) > NEED_MAX - this.p.answers[ need ][ item ] ) continue;
			const call = this.carried( item ) > 0 ? { tool: 'use', args: { item } } : this.fetch( item, 1 );
			if ( this.fresh( call ) ) return call;

		}
		return null;

	}

	// a lit building that warms, the one at hand first
	private fire(): SeenPlace | undefined {

		const lit = this.p.seen.filter( ( s ) => shows( s ).running === true && shows( s ).warms === true );
		return lit.find( ( s ) => this.at( s.place ) ) ?? lit[ 0 ];

	}

	// 2: tired
	private sleep(): ToolCall | null {

		if ( ( this.p.body.energy as number ) >= TIRED ) return null;
		const bed = this.p.seen.find( ( s ) => s.offers?.includes( 'sleep' ) && ! ( shows( s ).by as unknown[] | undefined )?.length );
		const fire = cold( this.p ) ? this.fire() : undefined;
		const toFire = fire && ! this.at( fire.place ) ? go( fire.place ) : null;
		for ( const call of [ bed ? this.reach( bed.place, 'sleep' ) : null, toFire, doAt( 'sleep', 'ground' ) ] ) if ( this.fresh( call ) ) return call;
		return null;

	}

	// what the work wants brought, by item: the sites' lacks and what gives the marked buildings' supply
	private wanted(): Set<string> {

		const items = new Set<string>();
		for ( const w of this.p.work ) {

			for ( const item in lack( w ) ) items.add( item );
			for ( const supply in w.wants ?? {} ) for ( const item in this.p.supplies[ supply ] ?? {} ) items.add( item );

		}
		return items;

	}

	// 4: the work the player set
	private work(): ToolCall | null {

		for ( const w of this.p.work ) {

			const call = this.workAt( w );
			if ( call ) return call;

		}
		return null;

	}

	private workAt( w: Work ): ToolCall | null {

		if ( w.construction !== undefined ) {

			const lacks = lack( w ), kinds = Object.keys( lacks );
			if ( ! w.needs ) return this.reach( w.place, 'build' );
			// carrying some of what it lacks: more while there is more to fetch and room, else bring it
			const have = kinds.find( ( item ) => this.carried( item ) > 0 );
			const more = have && this.carried( have ) < lacks[ have ] ? this.fetch( have, lacks[ have ] - this.carried( have ) ) : null;
			if ( more ) return more;
			if ( have ) return this.reach( w.place, 'put', { item: have, count: Math.min( this.carried( have ), w.needs[ have ] ) } );
			for ( const item of kinds ) {

				const call = this.fetch( item, lacks[ item ] );
				if ( call ) return call;

			}
			return null;

		}
		if ( w.wants ) {

			for ( const supply in w.wants ) {

				// what gives the most a piece first
				const gives = this.p.supplies[ supply ] ?? {}, items = Object.keys( gives ).sort( ( a, b ) => gives[ b ] - gives[ a ] );
				const held = items.reduce( ( sum, item ) => sum + this.carried( item ) * gives[ item ], 0 );
				for ( const item of items ) if ( held < w.wants[ supply ] && ( held === 0 || this.carried( item ) > 0 ) ) {

					const more = this.fetch( item, Math.ceil( ( w.wants[ supply ] - held ) / gives[ item ] ) );
					if ( more ) return more;

				}
				if ( held > 0 ) return this.reach( w.place, w.action! );

			}
			return null;

		}
		// a marked resource: take from it while the bag takes what it gives
		const item = Object.keys( w.gives ?? {} )[ 0 ];
		return item !== undefined && ( isHeavy( item ) || this.fits( item ) > 0 ) ? this.reach( w.place, w.action! ) : null;

	}

	// 5: what it carries that no work needs
	private store(): ToolCall | null {

		const wanted = this.wanted(), loose = Object.keys( this.p.body.bag ).filter( ( item ) => ! wanted.has( item ) );
		const heavy = loose.find( isHeavy ), light = loose.find( ( item ) => ! isHeavy( item ) );
		if ( heavy ) return doAt( 'put', 'ground', { item: heavy, count: this.carried( heavy ) } );
		if ( ! light ) return null;
		// a store at hand with room takes it; else the next store after those at hand
		const stores = this.stores();
		let here = - 1;
		for ( const [ i, s ] of stores.entries() ) if ( this.at( s.place ) ) {

			here = i;
			const takes = Math.min( this.carried( light ), Math.floor( ( ( shows( s ).room as number ) ?? 0 ) / weightOfKind( light ) ) );
			if ( takes > 0 ) return doAt( 'put', s.place, { item: light, count: takes } );

		}
		for ( const s of stores.slice( here + 1 ) ) if ( this.fresh( go( s.place ) ) ) return go( s.place );
		return doAt( 'put', 'ground', { item: light, count: this.carried( light ) } );

	}

	// 3: cold
	private warm(): ToolCall | null {

		const fire = cold( this.p ) ? this.fire() : undefined;
		if ( ! fire ) return null;
		const call = this.at( fire.place ) ? wait( IDLE ) : go( fire.place );
		return this.fresh( call ) ? call : null;

	}

}

// what a site lacks: what it needs less what is on its way
function lack( w: Work ): Record<string, number> {

	const out: Record<string, number> = {};
	for ( const item in w.needs ?? {} ) {

		const n = w.needs![ item ] - ( w.coming?.[ item ] ?? 0 );
		if ( n > 0 ) out[ item ] = n;

	}
	return out;

}
