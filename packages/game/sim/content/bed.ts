import { register } from '../registry.ts';
import type { BuildingState } from '../types.ts';
import { SLEEP_PER_DAY, sleepOption } from './sleep.ts';

// The bed: a raised bed of logs and culms the player places, slept in by one islander at a time.
//
// A building (buildings.ts) of BED_LOGS logs and BED_CULMS culms (fell.ts), brought to its site
// before work on it begins, and BED_WORK of building: a frame of two two-metre side rails and the
// ends and legs cut from two more logs (heavy work, a third of it), under a deck of the culms split
// and laid across, lashed (fine work, the rest). It stands on a disc of BED_RADIUS, the half
// diagonal of its two metres by 0.9. Its materials weigh some 90 kg: six or seven trips, the logs
// one at a time.
//
// Built, it offers `sleep` of its own (sleep.ts `sleepOption`, its `count` of hours as on the
// ground), for one sleeper at a time: while someone sleeps in it, it is not open and refuses
// another, with a reason that names the sleeper by id, so who is refused can be told who it is. Off the ground on a deck of culms the sleep is deeper: it gives back energy BED_SLEEP
// times as fast as the bare ground (a first value), with the same first cycle of light sleep and
// the same need to be sleepy first (sleep.ts), so what fourteen hours awake took is made up in
// about seven hours instead of ten. It does not change the warmth: the rules read
// the air alone (warmth.ts), which has no term for the ground under a sleeper.

/** the bed blocks a disc this wide (m, radius): its 2 x 0.9 m frame's half diagonal */
export const BED_RADIUS = 1.1;
/** what a bed is made of */
export const BED_LOGS = 4, BED_CULMS = 3;
/** the bed's work (game seconds of an ordinary adult's): three game hours, mostly fine */
export const BED_WORK = { heavy: 3600, fine: 2 * 3600 } as const;
/** how many times as fast a bed gives back energy as the bare ground */
export const BED_SLEEP = 1.5;

register( {
	buildings: [ { id: 'bed', radius: BED_RADIUS, work: BED_WORK, materials: { log: BED_LOGS, culm: BED_CULMS } } ],
	options: [ { id: 'sleep', at: 'bed', unaware: true, restores: 'energy', make: ( bed: BuildingState ) => sleepOption( BED_SLEEP * SLEEP_PER_DAY, ( sim, body ) => {

		const sleeper = sim.state.villagers.find( ( v ) => v !== body && v.action?.call.tool === 'do' && ( v.action.call.args as { action?: unknown; place?: unknown } ).place === bed.id && ( v.action.call.args as { action?: unknown } ).action === 'sleep' );
		return sleeper ? `${ sleeper.id } sleeps in ${ bed.id }` : null;

	} ) } ],
} );
