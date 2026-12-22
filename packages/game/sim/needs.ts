import { isNeed, itemKind, needs, yieldsOf } from './registry.ts';
import { reachable } from './resources.ts';
import type { Sim } from './Sim.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';
import { costFactor } from './warmth.ts';
import type { Needs } from './types.ts';

// An islander's needs: each registered need falls every tick and is raised by what answers it.
//
// The needs, 0..NEED_MAX each, are content's (registry.ts NeedDef), held in the order registered.
// What a need low or at 0 does to an islander is a state's (states.ts: slower, then harmed). This
// module names no need: it is the rule every need follows.
//
// Adding a need changes no save's shape: a loaded body is given what it lacks (`fillNeeds`), and a
// need in a save that is no longer registered stays in the body as it was, read by nothing
// (../save.ts).
//
// A need that falls to CRITICAL_NEED is an event (events.ts `need`) at the tick it crossed the line
// from above, and again only once it has risen above the line and fallen back. The interface's
// alert is what is true now, a need at or below the line, and samples the numbers.

export const NEED_MAX = 100;
/** a need at or below this is critical: the interface raises its alert and the record notes it
 * (docs/design/ui.md, Alerts), and below LOW_NEED its bar turns toward the alert's colour */
export const CRITICAL_NEED = 20;
export const LOW_NEED = 50;

export function startNeeds(): Needs {

	const n: Needs = {};
	for ( const need of needs() ) n[ need.id ] = need.start;
	return n;

}

/** Each registered need the body lacks is given where its definition starts it, after those it has,
 * which keep their levels. */
export function fillNeeds( n: Needs ): Needs {

	for ( const need of needs() ) if ( ! Object.hasOwn( n, need.id ) ) n[ need.id ] = need.start;
	return n;

}

/** Whether any need is critical. */
export function isPressed( n: Readonly<Needs> ): boolean {

	return needs().some( ( { id } ) => n[ id ] <= CRITICAL_NEED );

}

export function fellCritical( was: number, now: number ): boolean {

	return was > CRITICAL_NEED && now <= CRITICAL_NEED;

}

/** The needs that fall on a sim's world: every need but one `fromLand` (as hydration is, the sea
 * being salt) for which no resource the islanders can walk to gives, by a way of taking, an item
 * that answers it. That one holds where it is, so nobody is harmed for want of what their land
 * cannot give.
 *
 * Read on the bare land, so a game and the same game saved and loaded agree: call it before the
 * land's resources and the buildings block the ground (Sim's constructor). */
export function answeredNeeds( sim: Sim ): Set<string> {

	const falling = new Set<string>(), kinds = new Map<string, Set<string>>();
	// the needs answered by what a way of taking from each kind gives
	const answeredBy = ( kind: string ) => {

		let found = kinds.get( kind );
		if ( ! found ) {

			kinds.set( kind, found = new Set() );
			for ( const y of yieldsOf( kind ) ) for ( const need in itemKind( y.item )?.answers ?? {} ) found.add( need );

		}
		return found;

	};
	for ( const need of needs() ) {

		if ( ! need.fromLand || sim.resources.list.some( ( r ) => answeredBy( r.kind ).has( need.id ) && reachable( sim, r ) ) ) falling.add( need.id );

	}
	return falling;

}

/** One game second of the needs falling in air of a temperature (°C: keeping warm or cool costs,
 * warmth.ts `costFactor`), only those of `falling` where given (`answeredNeeds`); the needs that
 * fell to the critical line, or null. */
export function fallNeeds( n: Needs, air: number, falling?: ReadonlySet<string> ): string[] | null {

	let fell: string[] | null = null;
	for ( const need of needs() ) {

		if ( falling && ! falling.has( need.id ) ) continue;

		const was = n[ need.id ];
		n[ need.id ] = Math.max( 0, was - need.perDay * costFactor( air, need ) / SECONDS_PER_GAME_DAY );
		if ( fellCritical( was, n[ need.id ] ) ) ( fell ??= [] ).push( need.id );

	}
	return fell;

}

export function raiseNeed( n: Needs, need: string, amount: number ): void {

	n[ need ] = Math.min( NEED_MAX, n[ need ] + amount );

}

/** By an item's `answers`. */
export function raiseNeeds( n: Needs, amounts: Readonly<Record<string, number>> ): void {

	for ( const need in amounts ) raiseNeed( n, need, amounts[ need ] );

}

/** The debug panel's, clamped: whether it fell to the critical line, as when it falls by itself;
 * false for a need there is not. */
export function setNeed( n: Needs, need: string, value: number ): boolean {

	if ( ! isNeed( need ) || ! Number.isFinite( value ) ) return false;
	const was = n[ need ];
	n[ need ] = Math.min( Math.max( value, 0 ), NEED_MAX );
	return fellCritical( was, n[ need ] );

}
