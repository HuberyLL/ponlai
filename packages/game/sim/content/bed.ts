import { register } from '../registry.ts';
import type { BuildingState } from '../types.ts';
import { SLEEP_PER_DAY, sleepOption } from './sleep.ts';

// The bed: a raised bed of logs and culms the player places, slept in by one islander at a time.
//
// A frame of two two-metre side rails and the ends and legs cut from two more logs (heavy work, a
// third of it), under a deck of the culms split and laid across, lashed (fine work, the rest). Its
// materials (fell.ts) weigh some 90 kg: six or seven trips, the logs one at a time.
//
// While someone sleeps in it, it refuses another with a reason that names the sleeper by id, so who
// is refused can be told who it is. The sleep is that of the ground (sleep.ts `sleepOption`) at a
// faster rate. It does not change the warmth: the rules read the air alone (warmth.ts), which has
// no term for the ground under a sleeper.

/** m: its 2 x 0.9 m frame's half diagonal */
export const BED_RADIUS = 1.1;
export const BED_LOGS = 4, BED_CULMS = 3;
/** game seconds of an ordinary adult's work */
export const BED_WORK = { heavy: 3600, fine: 2 * 3600 } as const;
/** how many times as fast a bed gives back energy as the bare ground, being off it on a deck of
 * culms (first value): what fourteen hours awake took is made up in about seven hours instead of
 * ten */
export const BED_SLEEP = 1.5;

register( {
	buildings: [ { id: 'bed', radius: BED_RADIUS, work: BED_WORK, materials: { log: BED_LOGS, culm: BED_CULMS } } ],
	options: [ { id: 'sleep', at: 'bed', unaware: true, restores: 'energy', make: ( bed: BuildingState ) => sleepOption( BED_SLEEP * SLEEP_PER_DAY, ( sim, body ) => {

		const sleeper = sim.state.villagers.find( ( v ) => v !== body && v.action?.call.tool === 'do' && ( v.action.call.args as { action?: unknown; place?: unknown } ).place === bed.id && ( v.action.call.args as { action?: unknown } ).action === 'sleep' );
		return sleeper ? `${ sleeper.id } sleeps in ${ bed.id }` : null;

	} ) } ],
} );
