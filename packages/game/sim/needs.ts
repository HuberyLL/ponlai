import { isNeed, itemKind, needs, yieldsOf } from './registry.ts';
import { reachable } from './resources.ts';
import type { Sim } from './Sim.ts';
import { SECONDS_PER_GAME_DAY } from './types.ts';
import { costFactor } from './warmth.ts';
import type { Needs } from './types.ts';

// An islander's needs: each registered need falls every tick and is raised by what answers it.
//
// An islander's needs, 0..NEED_MAX each: the needs registered (registry.ts; today's in content/),
// in the order registered, each starting where its definition says and falling every tick by its
// rate a day (faster where keeping warm or cool costs it: warmth.ts), raised by what answers it (an
// item's use: registry.ts ItemDef, `raiseNeed`). They clamp at 0. What a need low or at 0 does to an
// islander is a state's (states.ts: slower, then harmed). This module names no need: it is the rule
// every need follows.
//
// A body's needs are made at its landing (`startNeeds`), as a key of the body (body.ts). A game
// loaded from a save written before a need was registered gives each body that need where its
// definition starts it (`fillNeeds`), after the needs it has, so adding a need changes no save's
// shape; a need in a save that is no longer registered stays in the body as it was, and nothing
// reads it (../save.ts).
//
// A need falls only where something answers it: one that only the land's resources answer (its
// definition's `fromLand`: hydration, the sea being salt) falls only on a world where a resource the
// islanders can walk to gives, by a way of taking, an item that answers it (registry.ts ItemDef
// `answers`); elsewhere it holds where it is, and nobody is harmed for want of what their land
// cannot give (`answeredNeeds`). Which needs fall is the land's alone (its roster and its bare
// ground, before anything is built or felled), so a game and the same game saved and loaded agree.
//
// A need that falls to CRITICAL_NEED is an event (events.ts `need`), at the tick it crossed the
// line from above, which the record notes; it is noted again only once the need has risen above the
// line and fallen back. The interface's alert is what is true now, a need at or below the line, and
// samples the numbers.

export const NEED_MAX = 100;
/** a need at or below this is critical: the interface raises its alert and the record notes it
 * (docs/design/ui.md, Alerts), and below LOW_NEED its bar turns toward the alert's colour */
export const CRITICAL_NEED = 20;
export const LOW_NEED = 50;

/** A new islander's needs, each where its definition starts it. */
export function startNeeds(): Needs {

	const n: Needs = {};
	for ( const need of needs() ) n[ need.id ] = need.start;
	return n;

}

/** A loaded islander's needs made whole: each registered need the body lacks is given where its
 * definition starts it, after the needs it has, which keep their levels (as a save holds them). */
export function fillNeeds( n: Needs ): Needs {

	for ( const need of needs() ) if ( ! Object.hasOwn( n, need.id ) ) n[ need.id ] = need.start;
	return n;

}

/** Whether any need is at its critical line or below it. */
export function isPressed( n: Readonly<Needs> ): boolean {

	return needs().some( ( { id } ) => n[ id ] <= CRITICAL_NEED );

}

/** Whether a need went from above the critical line to on or below it. */
export function fellCritical( was: number, now: number ): boolean {

	return was > CRITICAL_NEED && now <= CRITICAL_NEED;

}

/** The needs that fall on a sim's world (see the header): every need but one `fromLand` that no
 * resource the islanders can walk to answers. Read on the bare land: call it before the land's
 * resources and the buildings block the ground (Sim's constructor). */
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
 * warmth.ts `costFactor`), those of `falling` only (`answeredNeeds`; all by default); the needs that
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

/** Raise a need by an amount, up to NEED_MAX. */
export function raiseNeed( n: Needs, need: string, amount: number ): void {

	n[ need ] = Math.min( NEED_MAX, n[ need ] + amount );

}

/** Raise needs by amounts (an item's `answers`), each up to NEED_MAX. */
export function raiseNeeds( n: Needs, amounts: Readonly<Record<string, number>> ): void {

	for ( const need in amounts ) raiseNeed( n, need, amounts[ need ] );

}

/** Set a need (the debug panel's), within 0..NEED_MAX: whether it fell to the critical line, as
 * when it falls by itself; false for a need there is not. */
export function setNeed( n: Needs, need: string, value: number ): boolean {

	if ( ! isNeed( need ) || ! Number.isFinite( value ) ) return false;
	const was = n[ need ];
	n[ need ] = Math.min( Math.max( value, 0 ), NEED_MAX );
	return fellCritical( was, n[ need ] );

}
