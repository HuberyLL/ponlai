import type { Choice } from './activities.ts';
import type { Agent, Choosing, Perception } from './agent.ts';
import type { EntityId } from './types.ts';
import { fits } from './content/carrying.ts';
import { CRITICAL_NEED, NEED_MAX } from './needs.ts';
import { isHeavy } from './work.ts';

// A stand-in agent of a few plain rules, which chooses for the islanders until their minds are made.
//
// A stand-in for the islanders' minds (a decision model with a language model, made later, which
// replaces this file whole; what plays without a network, the checks and the captures keep it). It
// picks from the list of what can be done (Perception `can`) in a fixed order, keeps nothing
// between questions, and has no mind: it hears nothing the player says, speaks to nobody and
// writes nothing. What answers a need, what gives a supply and what a site lacks it reads from the
// Perception; it names no item or kind of building. Its rules, the first that finds something:
//
// 0. It goes on with what it is doing, unless that is waiting, or a need is critical and rule 1 or
//    2 finds something for it.
// 1. Eat and drink: a need that has fallen by at least what a piece gives (so none is wasted): a
//    piece it carries, else from the ground, else out of a store, else taken from the land; with no
//    room to carry one, it puts down something else it carries first.
// 2. Sleep with energy below TIRED: in a free bed; else, feeling cold, beside a lit building that
//    warms; else where it stands.
// 3. Feeling cold, it goes to a lit building that warms, and waits there.
// 4. The work the player set: what it carries goes to the site that lacks it, then to the building
//    marked to be fed; a site that lacks nothing is built; what a site lacks is fetched, else taken
//    from the land, the first site's first; a building marked to be fed is fed from what lies about
//    or is stored, else from the land, never with what a site lacks; then the other marks, in the
//    order marked. It leaves to the others what they are bringing already.
// 5. What it still carries: a light thing goes into a store, else on the ground; a heavy one on the
//    ground.
// 6. It waits a long while.

/** energy below which it sleeps (first value) */
const TIRED = 30;

export class StandInAgent implements Agent {

	choose( p: Perception, _who: EntityId ): Choosing {

		const doing = p.can.find( ( c ) => c.doing );
		const pressing = doing && doing.does !== 'wait' ? this.need( p, CRITICAL_NEED ) ?? this.sleep( p, CRITICAL_NEED ) : undefined;
		// (what it is doing may be the answer already: the meal it is fetching)
		const answers = ( c: Choice ) => Object.keys( p.answers ).some( ( need ) => ( p.body[ need ] as number ) <= CRITICAL_NEED && c.gives !== undefined && c.gives in p.answers[ need ] );
		if ( doing && doing.does !== 'wait' && ( ! pressing || pressing.does === doing.does || answers( doing ) ) ) return { id: doing.id };
		const next = pressing ?? this.need( p, NEED_MAX ) ?? this.sleep( p, TIRED ) ?? this.warm( p ) ?? this.work( p ) ?? this.putAway( p ) ?? p.can.find( ( c ) => c.id === 'wait long' );
		return next ? { id: doing?.does === next.does && next.does === 'wait' ? doing.id : next.id } : {};

	}

	// 1: a need fallen by what a piece answering it gives, and at most `below`
	private need( p: Perception, below: number ): Choice | undefined {

		for ( const need in p.answers ) for ( const item in p.answers[ need ] ) {

			if ( ( p.body[ need ] as number ) > Math.min( below, NEED_MAX - p.answers[ need ][ item ] ) ) continue;
			const found = p.can.find( ( c ) => c.does === 'use' && c.gives === item ) ?? p.can.find( ( c ) => c.does === 'take' && c.gives === item );
			if ( found ) return found;
			// (no room for one: something else it carries goes down first)
			if ( ! fits( p, item ) ) return p.can.find( ( c ) => c.does === 'drop' && ! ( c.args.item in p.answers[ need ] ) );

		}
		return undefined;

	}

	// 2
	private sleep( p: Perception, below: number ): Choice | undefined {

		if ( ( p.body.energy as number ) > below ) return undefined;
		const beds = p.can.filter( ( c ) => c.does === 'sleep' ), free = ( place: string ) => ! ( p.seen.find( ( s ) => s.place === place )?.shows?.by as EntityId[] | undefined ?? [] ).some( ( id ) => id !== p.self.id );
		return beds.find( ( c ) => c.args.place !== 'ground' && free( c.args.place ) ) ?? this.toFire( p ) ?? beds[ 0 ];

	}

	// the walk to the nearest lit building that warms, feeling cold and not at it
	private toFire( p: Perception ): Choice | undefined {

		if ( ! this.fire( p ) ) return undefined;
		return p.can.find( ( c ) => c.does === 'goto' && c.args.place === this.fire( p ) );

	}

	private fire( p: Perception ): string | undefined {

		return p.body.feels === 'chilly' || p.body.feels === 'freezing' ? p.seen.find( ( s ) => s.shows?.running === true && s.shows.warms === true )?.place : undefined;

	}

	// 3
	private warm( p: Perception ): Choice | undefined {

		return this.fire( p ) ? this.toFire( p ) ?? p.can.find( ( c ) => c.id === 'wait long' ) : undefined;

	}

	// 4
	private work( p: Perception ): Choice | undefined {

		// what is still lacked, and what a marked building still has room for, with what the others bring
		// to each taken off: by item, and `at` each place
		const lacking = new Set<string>(), feeding = new Set<string>(), at = new Set<string>();
		for ( const w of p.work ) {

			const coming = w.coming ?? {};
			for ( const item in w.needs ?? {} ) if ( w.needs![ item ] > ( coming[ item ] ?? 0 ) ) {

				lacking.add( item );
				at.add( `${ w.place } ${ item }` );

			}
			for ( const supply in w.wants ?? {} ) {

				const gives = p.supplies[ supply ] ?? {}, room = w.wants![ supply ] - Object.keys( coming ).reduce( ( sum, item ) => sum + coming[ item ] * ( gives[ item ] ?? 0 ), 0 );
				for ( const item in gives ) if ( gives[ item ] <= room ) {

					feeding.add( item );
					at.add( `${ w.place } ${ item }` );

				}

			}

		}
		const find = ( does: string, test: ( c: Choice ) => boolean ) => p.can.find( ( c ) => c.does === does && test( c ) );
		const wanted = ( c: Choice ) => at.has( `${ c.args.place } ${ c.gives }` ), feed = ( c: Choice ) => c.asked === true && wanted( c ) && ! lacking.has( c.gives! );
		return find( 'bring', ( c ) => wanted( c ) && c.args.from === 'bag' ) ?? find( 'feed', ( c ) => feed( c ) && c.args.from === 'bag' )
			?? find( 'build', () => true ) ?? find( 'bring', wanted ) ?? [ ...lacking ].map( ( item ) => find( 'take', ( c ) => c.gives === item ) ).find( ( c ) => c )
			?? find( 'feed', feed ) ?? find( 'take', ( c ) => feeding.has( c.gives! ) && ! lacking.has( c.gives! ) )
			?? find( 'take', ( c ) => c.asked === true );

	}

	// 5
	private putAway( p: Perception ): Choice | undefined {

		const item = Object.keys( p.body.bag )[ 0 ];
		if ( item === undefined ) return undefined;
		return ( isHeavy( item ) ? undefined : p.can.find( ( c ) => c.does === 'store' && c.gives === item ) ) ?? p.can.find( ( c ) => c.does === 'drop' && c.args.item === item );

	}

}
