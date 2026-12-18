import { allWork } from '../abilities.ts';
import type { Perception } from '../agent.ts';
import { hourOf } from '../clock.ts';
import { CRITICAL_NEED, NEED_MAX, raiseNeed } from '../needs.ts';
import type { Place, PlaceOption } from '../places.ts';
import { optionsAt, register } from '../registry.ts';
import type { Sim } from '../Sim.ts';
import { SECONDS_PER_GAME_DAY } from '../types.ts';
import type { Villager } from '../types.ts';
import { DONE, at, doAt, go } from './carrying.ts';

// Sleep: the need `energy`, the state tired, and sleeping on the ground, wherever one stands.
//
// - energy: falls ENERGY_PER_DAY a game day while awake, from its start of NEED_MAX (a body that
//   appears has slept).
// - tired, a state (states.ts): at or below the critical line (needs.ts CRITICAL_NEED) the islander
//   works at TIRED_WORK and walks at TIRED_WALK; at 0 it loses EXHAUSTED_HARM of health a day
//   (health.ts), recorded as exhaustion if that kills it. The chain is hunger's and thirst's
//   (food.ts, water.ts), with no exception: nothing makes an islander sleep. One may stay up and
//   work through the night, at the cost of slower work and lost health; whether to sleep is the
//   islander's own choice (the agent's).
// - the ground: a place, by the id `ground`, that every islander stands at wherever it stands (its
//   reach is every cell), which shows nothing and is never walked to. What it offers is the options
//   registered at `ground`.
// - `sleep` at the ground: it raises energy SLEEP_PER_DAY a game day on the bare ground (net of its
//   fall), times the sleeper's rest (abilities.ts: less for a cold body, content/condition.ts),
//   until energy is full (done, `woke rested`) or a new action replaces it; or, with a count,
//   for that many hours, sleeping on once full (a night's sleep to the morning) or waking short of it.
//   A bed is a building with a `sleep` of its own that raises it faster (bed.ts): the same option
//   (`sleepOption`) at another rate, for one sleeper at a time.
//
// The activity `sleep` is how a person sleeps: set out on at night (NIGHT), it lasts to the morning,
// or past it until rested; by day it is a nap, until rested, and one who has just slept (AWAKE) does
// not fall asleep. Without that, one who lay down rested would wake at once and lie down again, over
// and over.
//
// Awake sixteen hours, energy falls 80; eight hours asleep on the ground give it back. So a day of
// sixteen hours awake and eight asleep that wakes rested ends it at 20, on the critical line: one
// who keeps clear of it sleeps longer than it takes to be rested (a count), as people sleep the
// night through. Values are first values, each written once.

/** energy lost a game day awake: 5 an hour */
export const ENERGY_PER_DAY = 120;
/** energy regained a game day asleep on the ground, net: 10 an hour */
export const SLEEP_PER_DAY = 240;
// a game hour (s): a count of `sleep` is in hours
const HOUR = 3600;
/** what tiredness leaves of work and of walking (first values) */
export const TIRED_WORK = 0.75, TIRED_WALK = 0.85;
/** health lost a game day with no energy left (first value) */
export const EXHAUSTED_HARM = 20;

/** the hours of day the night begins and ends at, for one who sleeps it through (first values) */
const NIGHT = { from: 20, to: 6 } as const;
/** by day nobody falls asleep with more energy than this: two hours up after a sleep (first value) */
const AWAKE = 90;

const isNight = ( hour: number ) => hour >= NIGHT.from || hour < NIGHT.to;

// the hours to sleep to the morning, for one who would be rested before it; by day, and for one who
// would not, none: until rested
function throughNight( sim: Sim, body: Villager ): { count?: number } {

	const hour = hourOf( sim.state.systems.clock );
	if ( ! isNight( hour ) ) return {};
	const left = ( NIGHT.to - hour + 24 ) % 24, rested = ( NEED_MAX - body.needs.energy ) / ( SLEEP_PER_DAY * sim.ability( body, 'rest' ) / 24 );
	return rested < left ? { count: Math.ceil( left ) } : {};

}

/** Sleeping at a place: energy raised `perDay` a game day net of its fall, until full or for a count
 * of hours (see the header). `taken`: why the place takes no sleeper now (someone else sleeps there),
 * or null; by default it takes everyone. */
export function sleepOption( perDay: number, taken: ( sim: Sim, body: Villager | null ) => string | null = () => null ): PlaceOption {

	return {
		open: ( sim ) => taken( sim, null ) === null,
		start: ( sim, body, args ) => {

			const no = taken( sim, body );
			return no ? { ok: false, reason: no } : { ok: true, seconds: args.count === undefined ? null : args.count * HOUR };

		},
		during: ( sim, body, args ) => {

			// the need fell this tick as it does awake; sleep gives that back and its own gain on top,
			// as deep as the sleeper rests
			raiseNeed( body.needs, 'energy', ( ENERGY_PER_DAY + perDay * sim.ability( body, 'rest' ) ) / SECONDS_PER_GAME_DAY );
			return args.count === undefined && body.needs.energy >= NEED_MAX ? { ok: true, value: 'woke rested' } : null;

		},
		finish: () => ( { ok: true, value: 'woke' } ),
	};

}

// whether someone in sight is seen asleep (people.ts `shows`): a bed is taken by its sleeper, never
// by who is on their way to it
const asleep = ( p: Perception, id: string ) => p.seen.some( ( s ) => s.place === id && s.shows?.doing === 'sleep' );

function ground( sim: Sim ): Place {

	return {
		id: 'ground',
		kind: 'ground',
		reaches: ( k ) => k >= 0,
		// never walked to: one stands on it already
		near: () => [],
		distance: () => 0,
		shows: () => null,
		options: optionsAt( 'ground', sim ),
	};

}

register( {
	needs: [ { id: 'energy', start: NEED_MAX, perDay: ENERGY_PER_DAY } ],
	states: [ { id: 'tired', holds: ( v ) => v.needs.energy <= CRITICAL_NEED, effects: { walk: TIRED_WALK, ...allWork( TIRED_WORK ) },
		harm: { while: ( v ) => v.needs.energy <= 0, perDay: EXHAUSTED_HARM, cause: 'exhaustion' } } ],
	places: [ { id: 'ground', all: ( sim ) => [ ground( sim ) ], byId: ( sim, id ) => id === 'ground' ? ground( sim ) : null } ],
	options: [ { id: 'sleep', at: 'ground', unaware: true, make: () => sleepOption( SLEEP_PER_DAY ) } ],
	activities: [ {
		id: 'sleep', args: [ 'place' ],
		list: ( p ) => ( p.body.energy as number ) > AWAKE && ! isNight( p.time.hour ) ? [] : [ ...p.atHand.filter( ( h ) => h.place === 'ground' && h.options.includes( 'sleep' ) ), ...p.seen.filter( ( s ) => s.offers?.includes( 'sleep' ) && ! ( s.shows?.by as string[] | undefined ?? [] ).some( ( id ) => id !== p.self.id && asleep( p, id ) ) ) ].map( ( { place } ) => ( { args: { place } } ) ),
		step: ( sim, body, { args: { place }, did } ) => did.sleep ? DONE : at( sim, body, place ) ? doAt( 'sleep', place, throughNight( sim, body ) ) : go( place ),
	} ],
} );
