// What the building's parts are made of: the plants' two kinds of surface, a sheet that light comes
// through and a rind, with this folder's paints beside theirs, and how each grows old.
//
// How old and how damp a part is stands in its line (Build.ts), so one grown log serves the new
// house and the ruin. Its material says once what those two numbers do to it: how far it goes along
// its own ramp of colours, how much of the sun's grey it takes, where the mould gets into it, what the
// wet does to it, and what grows on it where it stays wet.
import type { BladePaint, RindPaint } from '../vegetation/grown/Paint.ts';
import type { Rgb, Rind, Sheet } from '../vegetation/grown/Surface.ts';
import type { PartPaint } from './Paint.ts';

export interface Weathering {
	/** how far along its colours the oldest is from the new */
	ages: number;
	/** the colour the sun and the rain bleach it to, and how much of it the oldest has */
	bleached: Rgb;
	bleach: number;
	/** the mould that takes it in clouds along the grain: its colour, how much of it the newest has already, how far a cloud reaches along it and across, metres */
	mould: { colour: Rgb; share: number; long: number; wide: number };
	/** soaked, against dry: its colour, and how much smoother it is */
	soaked: Rgb;
	slick: number;
	/** how much moss and algae take it where it is old and damp, 0 to 1 */
	moss: number;
}

type Painted<S> = Omit<S, 'paint'> & { paint: BladePaint | RindPaint | PartPaint; weathering: Weathering };
export type PartMaterial = Painted<Sheet> | Painted<Rind>;
