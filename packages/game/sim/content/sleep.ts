import { allWork } from '../abilities.ts';
import { CRITICAL_NEED, NEED_MAX, raiseNeed } from '../needs.ts';
import type { Place, PlaceOption } from '../places.ts';
import { optionsAt, register } from '../registry.ts';
import type { Sim } from '../Sim.ts';
import { SECONDS_PER_GAME_DAY } from '../types.ts';
import type { Villager } from '../types.ts';

// Sleep: the need `energy`, the state tired, and sleeping on the ground, wherever one stands.
//
// - Nothing makes an islander sleep, and no hour of the day is for sleeping: the rules read energy
//   and how long one has slept, never the clock. One may stay up and work through the night, at the
//   cost of slower work and lost health; whether to sleep is the agent's choice.
// - Falling asleep: only at or below SLEEPY, energy as the body feels it (whole: agent.ts
//   `perceivedNeeds`), so what the body's actions list (actions.ts `doze`) is what `sleep` takes.
//   SLEEPY is where the body feels sleepy (its need's `felt` grades: `strong`). Once asleep, one
//   sleeps on above it.
// - Falling asleep again: one whose sleep ended short of rested (woken by the cold or by thirst, or
//   gone to do something else) can still fall asleep for one sleep cycle after, whatever its
//   energy; after that it is wide awake and waits to be sleepy. The new sleep starts light like any
//   other, which is what waking costs, so a sleep broken on purpose still pays.
// - A short sleep gives little, and every sleep pays the first cycle once (`depthOf`): a long sleep
//   is worth more than the same hours in pieces.
//
// The values come from human sleep and from the day: a sleep cycle lasts about ninety minutes, and
// its first part, light sleep, restores little; one who wakes rested, stays up until sleepy and
// sleeps on the ground until rested lives a day of 24 hours, fourteen awake and ten asleep, with
// nothing reading the clock. Staying up past SLEEPY reaches the critical line (20) two hours later.

/** awake: 5 an hour */
export const ENERGY_PER_DAY = 120;
// a count of `sleep` is in hours
const HOUR = 3600;
/** fourteen hours awake from rested */
export const SLEEPY = 30;
/** game seconds: one sleep cycle */
export const DEEP_AFTER = 1.5 * HOUR;
/** game seconds: one sleep cycle */
export const RESLEEP_WITHIN = DEEP_AFTER;
/** that day's fourteen hours, and its ten */
const DAY_AWAKE = ( NEED_MAX - SLEEPY ) / ENERGY_PER_DAY * SECONDS_PER_GAME_DAY, DAY_ASLEEP = SECONDS_PER_GAME_DAY - DAY_AWAKE;
/** energy regained a game day of deep sleep on the ground (about 7.6 an hour): so much that one
 * sleep of DAY_ASLEEP, its first cycle's ramp included, gives back what DAY_AWAKE awake took */
export const SLEEP_PER_DAY = ( NEED_MAX - SLEEPY ) * SECONDS_PER_GAME_DAY / ( DAY_ASLEEP - DEEP_AFTER / 2 );
/** what tiredness leaves of work and of walking (first values) */
export const TIRED_WORK = 0.75, TIRED_WALK = 0.85;
/** health lost a game day with no energy left (first value) */
export const EXHAUSTED_HARM = 20;

/** The share of its rate a sleep gives, 0..1, after so many game seconds asleep. */
export function depthOf( asleep: number ): number {

	return Math.min( Math.max( asleep / DEEP_AFTER, 0 ), 1 );

}

// body keys, so a loaded game sleeps on as deep as it slept: the tick the sleep under way, or the
// last, began; and the last tick of a sleep that ended short (null once it woke rested, or it never
// slept)
type Sleeper = Villager & { asleepSince: number | null; sleptUntil: number | null };

/** Whether one ended a sleep short of rested so lately that it can still fall asleep. */
export function mayResleep( sim: Sim, body: Villager ): boolean {

	const until = ( body as Sleeper ).sleptUntil ?? null;
	return until !== null && sim.state.systems.clock.tick - until <= RESLEEP_WITHIN && body.needs.energy < NEED_MAX;

}

/** Whether a body can fall asleep now. */
export function canSleep( sim: Sim, body: Villager ): boolean {

	return Math.round( body.needs.energy ) <= SLEEPY || mayResleep( sim, body );

}

/** Sleeping at a place, `perDay` the energy it gives a game day when deep: until full, or for a
 * count of hours, sleeping on once full or waking short of it. `taken`: why the place takes no
 * sleeper now (someone else sleeps there), or null. */
export function sleepOption( perDay: number, taken: ( sim: Sim, body: Villager | null ) => string | null = () => null ): PlaceOption {

	return {
		open: ( sim ) => taken( sim, null ) === null,
		start: ( sim, body, args ) => {

			const no = taken( sim, body ) ?? ( canSleep( sim, body ) ? null : 'not sleepy' );
			if ( no ) return { ok: false, reason: no };
			( body as Sleeper ).asleepSince = sim.state.systems.clock.tick;
			return { ok: true, seconds: args.count === undefined ? null : args.count * HOUR };

		},
		during: ( sim, body, args ) => {

			// the need fell this tick as it does awake; sleep gives that back, and its own gain on top as
			// deep as the sleep is and as well as the sleeper rests
			const sleeper = body as Sleeper, tick = sim.state.systems.clock.tick, asleep = tick - ( sleeper.asleepSince ??= tick );
			raiseNeed( body.needs, 'energy', ( ENERGY_PER_DAY + perDay * depthOf( asleep ) * sim.ability( body, 'rest' ) ) / SECONDS_PER_GAME_DAY );
			// (whatever ends it from here ends it short, unless it is rested)
			const rested = body.needs.energy >= NEED_MAX;
			sleeper.sleptUntil = rested ? null : tick;
			return args.count === undefined && rested ? { ok: true, value: 'woke rested' } : null;

		},
		finish: () => ( { ok: true, value: 'woke' } ),
	};

}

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
	// (sleepy, `strong`, where one can fall asleep)
	needs: [ { id: 'energy', start: NEED_MAX, perDay: ENERGY_PER_DAY, felt: { fine: 70, slight: SLEEPY, strong: CRITICAL_NEED, very: 5 } } ],
	// a body loaded from a save without it starts its sleep's depth from the tick it is next asleep
	body: [
		{ id: 'asleepSince', make: () => null, fill: ( saved ) => saved ?? null },
		{ id: 'sleptUntil', make: () => null, fill: ( saved ) => saved ?? null, felt: ( sim, body ) => mayResleep( sim, body ) ? 'resleep' : null },
	],
	states: [ { id: 'tired', holds: ( v ) => v.needs.energy <= CRITICAL_NEED, effects: { walk: TIRED_WALK, ...allWork( TIRED_WORK ) },
		harm: { while: ( v ) => v.needs.energy <= 0, perDay: EXHAUSTED_HARM, cause: 'exhaustion' } } ],
	places: [ { id: 'ground', all: ( sim ) => [ ground( sim ) ], byId: ( sim, id ) => id === 'ground' ? ground( sim ) : null } ],
	options: [ { id: 'sleep', at: 'ground', unaware: true, restores: 'energy', make: () => sleepOption( SLEEP_PER_DAY ) } ],
} );
