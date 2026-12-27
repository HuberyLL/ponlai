// Nine tails, for a beast of legend that has them ( 九尾狐, Classic of Mountains and Seas: "in shape like a fox, with nine tails" ): nine
// brushes, each twice as long as the beast is high, that rise from its rump, bow over and come down again. No beast wears them
// yet. Their numbers are millimetres of a fox whose shoulder stands 410 high.
//
// They stand on an arch round the end of the pelvis, one in the middle and four to each side. In the resting body they lie half
// way between carried low and spread, so that neither stretches the skin far ( game/tools/creatures/tails.mjs ).
import { SILK, blend, unitVector, type Trail, type Triple } from '../../../packages/render/creatures.ts';

const DEG = Math.PI / 180;
export const LINKS = 9;

/** A way out from the rump: so far round from straight behind to the left, and so high above the level. */
const toward = ( round: number, high: number ): Triple => [ Math.sin( round * DEG ) * Math.cos( high * DEG ), Math.sin( high * DEG ), - Math.cos( round * DEG ) * Math.cos( high * DEG ) ];

/** The middle tail and the four of the left side, from the highest to the lowest: how long each is, and which way it goes from its root, over its bow and at its end, spread and carried low. */
export const TAILS = [
	{ long: 940, fan: [ [ 0, 80 ], [ 0, 34 ], [ 0, - 54 ] ] },
	{ long: 920, fan: [ [ 66, 74 ], [ 40, 42 ], [ 66, - 50 ] ] },
	{ long: 980, fan: [ [ 44, 52 ], [ 52, 20 ], [ 44, - 52 ] ] },
	{ long: 950, fan: [ [ 86, 34 ], [ 74, 6 ], [ 66, - 52 ] ] },
	{ long: 880, fan: [ [ 68, 4 ], [ 60, - 8 ], [ 48, - 60 ] ] },
].map( ( { long, fan }, i ) => {

	// ( low, they trail behind it in a sheaf, the middle one on top, and none on the ground )
	const [ way, mid, tip ] = fan.map( ( [ round, high ] ) => toward( round, high ) ), aside = [ 0, 13, 7, 24, 18 ][ i ], hang = { way: toward( 1.6 * aside, 40 - 8 * i ), mid: toward( aside, 12 - 5 * i ), tip: toward( 0.8 * aside, - 34 - i ) };
	return { name: `tail${ i }_`, long, rest: unitVector( blend( hang.way, way, 0.5 ) ), hang, fan: { way, mid, tip } };

} );

const trail = ( { name, hang, fan }: typeof TAILS[ number ], i: number ): Trail => ( {
	bones: Array.from( { length: LINKS }, ( _, k ) => `${ name }${ k + 1 }` ), hang, fan, both: i > 0,
	swing: [ 2.8, 1.5 ], damp: 0.6, weight: 0.3, late: 0.07 * i, sway: { far: [ 9, 15 ], often: 0.22, from: 0.23 * i },
} );

/** How they swing, and go from low to spread by an act's `fan`. */
export const TRAILS: readonly Trail[] = TAILS.map( trail );

/** Their hair: silky, ivory with snow in it. */
export const BRUSH = {
	tones: { ivory: 0.8, snow: 0.2 },
	fur: { sort: SILK, sag: 0.85, long: { tailRoot: 46, tail: 120, tailTip: 112 }, but: {
		tailRoot: { lift: 0.8, lock: 0.5, wild: 0.4, droop: 0 }, tail: { lift: 0.64, lock: 0.55, wild: 0.4, droop: 0.25, stout: 1.25 }, tailTip: { lift: 0.28, lock: 0.8, wild: 0.4, droop: 0.2, stout: 1.15 },
	} },
};
