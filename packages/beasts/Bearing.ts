// How a beast bears itself. Two of one build are two beasts if one stands and looks far over whoever is there, and the other keeps its
// head under its shoulders and its eyes on them: what is told here is that, by a few numbers which hold for all kinds, on legs, on wings
// and on the air. A build names the one that is its own ( Build.ts ); what it says of its neck and of its gait itself goes before this.
import type { Manner } from './Gait.ts';

/** All but the angles are shares of what an animal does that nothing is said of. */
export interface Bearing {
	/** how much farther up its neck stands, and how much its head is bowed on it ( degrees ) */
	rears: number;
	bows: number;
	/** by how much it lowers its neck as it goes ( degrees ): one that stalks has its head under its shoulders */
	stalks: number;
	goes: Manner & { speeds?: [ number, number, number ] };
	/** how long it stands; and of the ways it goes, how many at a walk, and how many at no more than a trot ( of 1 ) */
	rests: number;
	walks: number;
	trots: number;
	/** how soon its head is where it looks, how often it looks elsewhere, and how far about */
	quick: number;
	often: number;
	wide: number;
	/** how far over what is before it it looks ( rad ) */
	over: number;
	/** how likely it is to have its eyes on whoever is nearest ( of 1 ), and how far it lays its head to a side then ( rad ) */
	stares: number;
	tilts: number;
	/** in the air or in the water: how fast it goes, how often it beats its wings, how long it glides, and how far it winds */
	pace: number;
	beats: number;
	glides: number;
	winds: number;
	/** in a fight: how long it gathers itself before it strikes, and how long the blow takes */
	gathers: number;
	strikes: number;
}

const PLAIN: Bearing = { rears: 0, bows: 0, stalks: 0, goes: {}, rests: 1, walks: 0.55, trots: 0.75, quick: 1, often: 1, wide: 1, over: 0, stares: 0, tilts: 0, pace: 1, beats: 1, glides: 1, winds: 1, gathers: 1, strikes: 1 };

export const BEARINGS = {
	/** a god: it has time, it stands high and still, and looks far over all that is near it */
	august: { ...PLAIN, rears: 8, bows: 6, goes: { lift: 1.08, bounce: 0.65, sway: 0.9, nods: 0.45, speeds: [ 0.86, 0.9, 0.95 ] }, rests: 1.7, walks: 0.86, trots: 0.97, quick: 0.5, often: 0.4, wide: 0.65, over: 0.12, stares: 0.15, pace: 0.86, beats: 0.8, glides: 1.7, winds: 1.08, gathers: 1.2, strikes: 1 },
	/** one that eats men: its neck low, its shoulders over it, and it does not let them out of its eyes */
	fierce: { ...PLAIN, rears: - 6, bows: - 5, stalks: 13, goes: { sway: 1.3, nods: 1.2, bounce: 1.05 }, rests: 0.6, walks: 0.62, trots: 0.76, quick: 1.3, often: 0.7, wide: 0.8, over: - 0.05, stares: 0.9, pace: 1.12, beats: 1.05, glides: 0.8, winds: 0.9, gathers: 0.85, strikes: 0.95 },
	/** one that brings a good year: a high neck, a light foot, and no fear of anybody */
	gentle: { ...PLAIN, rears: 6, bows: 6, goes: { stride: 1.04, lift: 1.25, bounce: 1.1, sway: 0.8, nods: 0.8 }, rests: 1.1, walks: 0.62, trots: 0.92, quick: 0.8, often: 0.9, over: 0.04, stares: 0.3, tilts: 0.08, pace: 0.95, beats: 0.92, glides: 1.3, gathers: 1.05, strikes: 1.05 },
	/** one that bodes ill: it stands too long and too still, turns its head at once, lays it to a side; and it goes as if it slid */
	uncanny: { ...PLAIN, rears: - 2, stalks: 5, goes: { stride: 0.88, lift: 0.75, stands: 1.06, bounce: 0.35, sway: 1.35, nods: 0.25 }, rests: 2.2, walks: 0.88, trots: 0.9, quick: 2.6, often: 0.25, wide: 1.25, stares: 0.8, tilts: 0.34, pace: 0.9, beats: 0.88, glides: 1.4, winds: 1.15, gathers: 1.5, strikes: 0.85 },
	/** a hill that walks: each step is its whole weight */
	massive: { ...PLAIN, rears: - 2, bows: 3, stalks: 4, goes: { stride: 0.92, lift: 0.85, stands: 1.05, bounce: 0.8, sway: 1.15, nods: 1.35, speeds: [ 0.86, 0.9, 0.9 ] }, rests: 1.4, walks: 0.8, trots: 0.95, quick: 0.5, often: 0.6, wide: 0.7, stares: 0.25, pace: 0.85, beats: 0.8, glides: 1.2, winds: 0.85, gathers: 1.2, strikes: 1.1 },
	/** a small one that is never still: up on its toes, off at a trot, and looking everywhere */
	nimble: { ...PLAIN, rears: 4, goes: { stride: 0.95, lift: 1.15, bounce: 1.35, sway: 0.8, nods: 0.8, speeds: [ 1.1, 1.15, 1.15 ] }, rests: 0.5, walks: 0.3, trots: 0.66, quick: 2.2, often: 2, wide: 1.2, stares: 0.4, tilts: 0.16, pace: 1.18, beats: 1.12, glides: 0.7, winds: 1.1, gathers: 0.78, strikes: 0.95 },
} satisfies Record<string, Bearing>;
export type BearingName = keyof typeof BEARINGS;

/** Two ways of going, the one over the other. */
export function together( a: Bearing[ 'goes' ] = {}, b: Bearing[ 'goes' ] = {} ): Bearing[ 'goes' ] {

	const { speeds: by = [ 1, 1, 1 ], ...most } = b, goes: Bearing[ 'goes' ] = { ...a, speeds: ( a.speeds ?? [ 1, 1, 1 ] ).map( ( s, i ) => s * by[ i ] ) as [ number, number, number ] };
	for ( const k of Object.keys( most ) as ( keyof Manner )[] ) goes[ k ] = ( a[ k ] ?? 1 ) * most[ k ]!;
	return goes;

}
/** The bearing of a body, or that of one that nothing is said of. */
export const bearingOf = ( { bears }: { bears?: BearingName } ): Bearing => bears ? BEARINGS[ bears ] : PLAIN;
