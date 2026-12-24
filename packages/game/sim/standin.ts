import type { Choice } from './activities.ts';
import type { Agent, Choosing, Perception } from './agent.ts';
import type { EntityId } from './types.ts';
import { GROUND, fits } from './content/carrying.ts';
import { CRITICAL_NEED, NEED_MAX } from './needs.ts';
import { yieldsOf } from './registry.ts';
import { isHeavy } from './work.ts';

// A stand-in for the islanders' agent, for the checks: a few plain rules over the same options.
//
// What plays without a network (the checks, the captures, the play tool's headless days) picks with
// this: from the options as they are (Perception `can`: activities.ts), in a fixed order, keeping
// nothing between questions. It has no mind: it hears nothing the player says, speaks to nobody and
// writes nothing, and it never asks to think. It names no item or kind of building: it reads what
// answers a need, gives a supply or is lacked by a site from the perception. It is not the game's
// agent (brain/): it shows that the options are enough to live and work by.
//
// Each rule takes the action that does what it wants where the islander stands, else the approach
// to a content where it can, else a look round. The first that finds something:
//
// 0. It goes on with what it is doing, unless that is resting, or a need is critical and rule 1 or
// 3 finds something else for it.
// 1. Eat and drink: a need that has fallen by at least what a piece gives (so none is wasted): a
// piece it carries, else, unless it is tired enough to sleep (rule 3) and the need is not
// critical, one it fetches; with no room to carry one, it puts down something else it carries
// first.
// 2. A heavy thing it carries goes into the site it stands at that lacks it; one that no site lacks
// and no building marked to be fed has room for goes on the ground.
// 3. Sleep with energy below TIRED, or while it can still fall asleep again after a sleep that
// ended short (content/sleep.ts `sleptUntil`): in a free bed, going to it first; else, feeling
// cold, it goes to a lit building that warms first; else where it stands.
// 4. Feeling cold, it goes to a lit building that warms, and rests there, unless that one is marked
// to be fed and what it has room for lies ready: then it is fed first (rule 5), or it would go out
// with all of them resting by it.
// 5. The work the player set: what a site lacks, carried, goes to it; a site that lacks nothing is
// built; what it lacks is fetched, the first site's first, and what it knows nowhere to get looked
// for last; a building marked to be fed is fed
// with what it carries, else with what it fetches (what lies or is stored somewhere before what has
// to be gathered, what gives most of the supply first), never with what a site lacks; then the
// other marks, in the order marked, what each gives taken where it stands.
// 6. What it still carries goes into a store, else on the ground.
// 7. It rests.

/** energy below which it sleeps (first value) */
const TIRED = 30;

export class StandInAgent implements Agent {

	choose( p: Perception, _who: EntityId ): Choosing {

		const doing = p.can.find( ( c ) => c.doing );
		const pressing = doing && doing.does !== 'repose' ? this.need( p, CRITICAL_NEED ) ?? this.sleep( p, CRITICAL_NEED ) : undefined;
		// (what it is doing may be the answer already: the walk to the meal)
		if ( doing && doing.does !== 'repose' && ( ! pressing || pressing.id === doing.id ) ) return { id: doing.id };
		const next = pressing ?? this.need( p, CRITICAL_NEED ) ?? this.need( p, NEED_MAX, ( p.body.energy as number ) > TIRED ) ?? this.heavy( p ) ?? this.sleep( p, TIRED, true ) ?? this.warm( p ) ?? this.work( p ) ?? this.putAway( p ) ?? this.find( p, 'repose' );
		return next ? { id: next.id } : {};

	}

	private find( p: Perception, does: string, test: ( c: Choice ) => boolean = () => true ): Choice | undefined {

		return p.can.find( ( c ) => c.does === does && test( c ) );

	}

	// an item into the bag: taken where it stands, else the way to it: the nearest pile, a store
	// that holds it, a kind of the land's resources whose own way gives it, one the player marked that
	// gives it, else a look round
	private fetch( p: Perception, item: string ): Choice | undefined {

		return this.known( p, item ) ?? this.look( p );

	}

	// the same without the look round
	private known( p: Perception, item: string ): Choice | undefined {

		const here = p.can.find( ( c ) => ( c.does === 'lift' || c.does === 'withdraw' || c.does === 'harvest' ) && c.gives === item );
		if ( here ) return here;
		const store = ( place: string ) => ( p.seen.find( ( s ) => s.place === place )?.shows?.items as Record<string, number> | undefined )?.[ item ] ?? 0;
		return this.find( p, 'approach', ( c ) => c.args.place === GROUND && c.args.item === item )
			?? this.find( p, 'approach', ( c ) => store( c.args.place ) > 0 )
			?? this.find( p, 'approach', ( c ) => yieldsOf( c.args.place ).some( ( y ) => y.own && y.item === item ) )
			?? this.find( p, 'approach', ( c ) => p.work.some( ( w ) => w.place === c.args.place && w.gives !== undefined && item in w.gives ) );

	}

	// a look round for what it knows nowhere to get, on the way it last looked where there is more
	// there
	private look( p: Perception ): Choice | undefined {

		const last = p.recent.flatMap( ( { event: e } ) => e.kind === 'finished' && e.does === 'explore' ? [ e.args.side ] : [] ).at( - 1 );
		return this.find( p, 'explore', ( c ) => c.args.side === last ) ?? this.find( p, 'explore' );

	}

	// a place: what it does there, else the way to it
	private toward( p: Perception, place: string, there: Choice | undefined ): Choice | undefined {

		return there ?? ( p.atHand.some( ( h ) => h.place === place ) ? undefined : this.find( p, 'approach', ( c ) => c.args.place === place ) );

	}

	// 1: a need fallen by what a piece answering it gives, and at most `below`; what it does not carry
	// fetched only with `fetching`
	private need( p: Perception, below: number, fetching = true ): Choice | undefined {

		for ( const need in p.answers ) for ( const item in p.answers[ need ] ) {

			if ( ( p.body[ need ] as number ) > Math.min( below, NEED_MAX - p.answers[ need ][ item ] ) ) continue;
			const eat = this.find( p, 'consume', ( c ) => c.gives === item );
			if ( eat ) return eat;
			if ( ! fetching ) continue;
			// (no room for one: something else it carries goes down first)
			if ( ! fits( p, item ) ) return this.find( p, 'unload', ( c ) => ! ( c.args.item in p.answers[ need ] ) );
			const found = this.fetch( p, item );
			if ( found ) return found;

		}
		return undefined;

	}

	// 2: a heavy thing carried, to the site stood at, or that nothing is waiting for (a log fetched for
	// a fire stays in hand until rule 5 puts it in)
	private heavy( p: Perception ): Choice | undefined {

		return this.find( p, 'deliver', ( c ) => isHeavy( c.args.item ) ) ?? this.find( p, 'unload', ( c ) => isHeavy( c.args.item ) && ! p.work.some( ( w ) => ( w.needs?.[ c.args.item ] ?? 0 ) > 0 || this.wanted( p, w ).some( ( { item } ) => item === c.args.item ) ) );

	}

	// 3
	private sleep( p: Perception, below: number, again = false ): Choice | undefined {

		if ( ( p.body.energy as number ) > below && ! ( again && p.body.sleptUntil === 'resleep' ) ) return undefined;
		const free = ( place: string ) => ! ( p.seen.find( ( s ) => s.place === place )?.shows?.by as EntityId[] | undefined ?? [] ).some( ( id ) => id !== p.self.id );
		const fire = this.fire( p ), bed = p.seen.find( ( s ) => s.offers?.includes( 'sleep' ) && s.shows?.construction === undefined && free( s.place ) );
		return this.find( p, 'doze', ( c ) => c.args.place !== GROUND && free( c.args.place ) ) ?? ( bed === undefined ? undefined : this.toward( p, bed.place, undefined ) )
			?? ( fire === undefined ? undefined : this.toward( p, fire, undefined ) ) ?? this.find( p, 'doze' );

	}

	// a lit building that warms, feeling cold
	private fire( p: Perception ): string | undefined {

		return p.body.feels === 'chilly' || p.body.feels === 'freezing' ? p.seen.find( ( s ) => s.shows?.running === true && s.shows.warms === true )?.place : undefined;

	}

	// whether some of an item lies on the ground or in a store it knows
	private ready( p: Perception, item: string ): boolean {

		return p.seen.some( ( s ) => ( ( s.shows?.items as Record<string, number> | undefined )?.[ item ] ?? 0 ) > 0 || ( s.shows?.lies as string[] | undefined )?.includes( item ) );

	}

	// the items a marked building has room for
	private wanted( p: Perception, w: Perception[ 'work' ][ number ] ): { place: string; item: string; gives: number }[] {

		return Object.entries( w.wants ?? {} ).flatMap( ( [ supply, room ] ) => Object.entries( p.supplies[ supply ] ?? {} ).filter( ( [ , gives ] ) => gives <= room ).map( ( [ item, gives ] ) => ( { place: w.place, item, gives } ) ) );

	}

	// 4
	private warm( p: Perception ): Choice | undefined {

		const fire = this.fire( p );
		if ( fire === undefined ) return undefined;
		if ( p.work.some( ( w ) => w.place === fire && this.wanted( p, w ).some( ( { item } ) => ( p.body.bag[ item ] ?? 0 ) > 0 || this.ready( p, item ) ) ) ) return undefined;
		return p.atHand.some( ( h ) => h.place === fire ) ? this.find( p, 'repose' ) : this.toward( p, fire, undefined );

	}

	// 5
	private work( p: Perception ): Choice | undefined {

		// what is still lacked, by item, and what a marked building has room for
		const lacking: { place: string; item: string }[] = [], feeding = p.work.flatMap( ( w ) => this.wanted( p, w ) );
		for ( const w of p.work ) for ( const item in w.needs ?? {} ) lacking.push( { place: w.place, item } );
		const lacks = ( item: string ) => lacking.some( ( l ) => l.item === item );
		for ( const { place, item } of lacking ) if ( ( p.body.bag[ item ] ?? 0 ) > 0 ) {

			const there = this.toward( p, place, this.find( p, 'deliver', ( c ) => c.args.place === place && c.args.item === item ) );
			if ( there ) return there;

		}
		const build = p.work.find( ( w ) => w.construction !== undefined && ! w.needs );
		if ( build ) {

			const there = this.toward( p, build.place, this.find( p, 'construct', ( c ) => c.args.place === build.place ) );
			if ( there ) return there;

		}
		// (all it knows where to get before a look round for the rest: a large island takes days to look over)
		for ( const { item } of lacking ) {

			const found = this.known( p, item );
			if ( found ) return found;

		}
		if ( lacking.length > 0 ) {

			const found = this.look( p );
			if ( found ) return found;

		}
		for ( const { place, item } of feeding ) if ( ! lacks( item ) && ( p.body.bag[ item ] ?? 0 ) > 0 ) {

			const there = this.toward( p, place, this.find( p, 'fuel', ( c ) => c.args.place === place && c.args.item === item ) );
			if ( there ) return there;

		}
		for ( const { item } of [ ...feeding.filter( ( f ) => this.ready( p, f.item ) ).sort( ( a, b ) => b.gives - a.gives ), ...feeding ] ) if ( ! lacks( item ) ) {

			const found = this.fetch( p, item );
			if ( found ) return found;

		}
		// (a mark stood at offers no way to it: what it gives is taken here, by whichever way)
		const marked = p.work.filter( ( w ) => w.gives !== undefined ), there = marked.filter( ( w ) => ! p.can.some( ( c ) => c.does === 'approach' && c.args.place === w.place ) );
		return this.find( p, 'harvest', ( c ) => c.asked === true ) ?? this.find( p, 'harvest', ( c ) => there.some( ( w ) => c.gives !== undefined && c.gives in w.gives! ) )
			?? this.find( p, 'approach', ( c ) => marked.some( ( w ) => w.place === c.args.place ) );

	}

	// 6
	private putAway( p: Perception ): Choice | undefined {

		const item = Object.keys( p.body.bag )[ 0 ];
		if ( item === undefined ) return undefined;
		const store = isHeavy( item ) ? undefined : p.seen.find( ( s ) => s.offers?.includes( 'put' ) && s.shows?.construction === undefined && ( ( s.shows?.room as number | undefined ) ?? Infinity ) > 0 && p.can.some( ( c ) => c.does === 'deposit' && c.args.place === s.place || c.does === 'approach' && c.args.place === s.place ) );
		return ( store === undefined ? undefined : this.toward( p, store.place, this.find( p, 'deposit', ( c ) => c.args.place === store.place && c.args.item === item ) ) ) ?? this.find( p, 'unload', ( c ) => c.args.item === item );

	}

}
