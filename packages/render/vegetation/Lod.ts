import { Fn, clamp, float, max, min, uniform } from 'three/tsl';
import type * as THREE from 'three/webgpu';

type F = THREE.Node<'float'>;

// The vegetation's level of detail by distance: the rule every plant kind thins by.
//
// It covers a plant kind drawn as instances with `thin` (PlantInstances.ts and THIN below), and in
// its form for strips the meadow's blades (the island's world/Grass.ts THIN_BLADES).
//
// Rules:
// - Beyond a reference distance a record keeps the share ( reference / distance )^2 of the parts it
//   keeps there, so its parts per pixel of screen hold: a tuft twice as far covers a quarter of the
//   pixels and draws a quarter of the parts. The kept parts stand in for the dropped ones (they
//   widen by the inverse of the share's root in both directions across), so the density, colour
//   and brightness of a far patch hold while the vertex work follows the screen instead of the
//   area planted.
// - A grass blade is a strip, one width across, so the meadow keeps reference / distance of its
//   blades and widens each by the inverse: its cover holds and a kept blade keeps its width on
//   screen, where the square would widen the kept blades on screen the further they stand.
// - It is a function of the view camera's distance to the record alone: no hysteresis and no
//   state, so a paused frame does not depend on the camera's path. Other cameras (the sun's map, the rain's bake) take every part.
// - Within the reference distance the share is exactly 1, so near records are untouched to the
//   bit: a kind multiplies its own near curve by it.
// - Two ways to land it: drop parts and widen the kept ones (the meadow, and the cull's bands of
//   the first parts: the parts are generated in a random order, so any first ones are a fair
//   subset), or scale a record to nothing by the same share.

/** The share of its parts a record keeps at `distance` (m) from the view camera, beyond
 * `reference` where it keeps them all (1 within it). */
export function screenShare( distance: number, reference: number ): number {

	const r = reference / Math.max( distance, 1e-3 );
	return Math.min( r * r, 1 );

}

/** `screenShare` as a node, for the vertex stage and the cull's kernels alike. */
export const screenShareNode = Fn( ( [ distance, reference ]: [ F, F ] ) => {

	const r = reference.div( max( distance, float( 1e-3 ) ) );
	return min( r.mul( r ), float( 1 ) );

} ).setLayout( { name: 'vegetationScreenShare', type: 'float', inputs: [
	{ name: 'distance', type: 'float' }, { name: 'reference', type: 'float' },
] } );

// A plant's two levels (PlantInstances.ts): the near one, the authored mesh, and a far one with
// fewer sides, rings and leaf cards. The switch starts where the plant's stem is `pixels` render
// pixels wide on screen, so it follows the screen as the share above does, not a distance in
// metres; over `band` of that distance on, both levels draw, the near one dropping out and the far
// one coming in by the same fade (`levelFade`), cut by the stipple (Coverage.ts `stippleThreshold`).
// The pixels are counted on a fixed design height of 1440 rows (the switch was tuned on 4K output
// rendered at 1440p), not the frame's: the dynamic resolution's steps and the tiers' render scales
// would otherwise move every switch, so a tier changes what a plant costs, never where it switches.
export const LEVEL_SWITCH = { pixels: 3, band: 0.15, designHeight: 1440 } as const;

/** Metres of distance per metre of stem width at which a stem is LEVEL_SWITCH.pixels wide, for a
 * camera whose projection's y scale ( 1 / tan( fov / 2 ) ) is `projectionY`. */
export function switchScale( projectionY: number ): number {

	return LEVEL_SWITCH.designHeight * projectionY / ( 2 * LEVEL_SWITCH.pixels );

}

// The detail distance (the tier's `detailDistance`, `setDetailDistance`): every switch's and every
// thinning's start, the plants' and the meadow's (world/Grass.ts), times this, so the far levels and
// the thinning begin nearer or farther in every view. 1 is the design's: the switch where a stem is
// LEVEL_SWITCH.pixels wide on the design height; ultra's 1.5 puts it there on a native 4K render's
// 2160 rows. Read by the CPU's tests and the cull through `viewSwitchScale`, and by the shaders
// through `detailDistance`, a uniform.
let detail = 1;
export const detailDistance = uniform( 1 );

/** Sets the detail distance (a share of the design's, above 0), on a running page too. */
export function setDetailDistance( share: number ): void {

	if ( ! ( share > 0 ) ) throw new RangeError( `Lod: a detail distance of ${ share }` );
	detail = detailDistance.value = share;

}

/** `switchScale` for `camera` at the detail distance: its `userData.switchScale` where it sets one
 * (the sea's mirror camera, ocean/SeaMirror.ts: its images' pixels per radian, so its plants switch
 * where their stems are LEVEL_SWITCH.pixels of its own pixels wide), else its projection's. */
export function viewSwitchScale( camera: THREE.Camera ): number {

	return ( ( camera.userData.switchScale as number | undefined ) ?? switchScale( camera.projectionMatrix.elements[ 5 ] ) ) * detail;

}

/** How a plant kind thins (PlantInstances.ts `thin`: a small plant set close, as a fern, which no
 * far mesh would save much on), by this file's rule: past the level switch's start, the reference
 * distance, a plant of rank r (a fixed hash of its foot, 0..1) draws while r < ( 1 + fade ) share,
 * shrinking to nothing over the last fade share of that (so it does not pop as the camera moves),
 * and the plants kept widen across by 1 / sqrt( share ), so a patch's cover holds (a few per cent
 * over, from the shrinking ones). The share stops at `least`: past that, a quarter of the plants
 * stays, each twice as wide, so a lone plant or a small patch never spreads into one giant (the
 * meadow in tidewater, whose thinning this is, widens its blades at most 3.5 times). */
export const THIN = { fade: 0.25, least: 0.25 } as const;

/** A thinning kind's share at `distance` past the reference distance `reference` (THIN). */
export const thinShareNode = ( distance: F, reference: F ): F => max( screenShareNode( distance, reference ), float( THIN.least ) );

/** The far level's share in the switch's band, 0 at `start` (m) and 1 at ( 1 + band ) start, as
 * v = saturate( a d^2 + b ): the band's ends in the screen share's square measure (`screenShare`),
 * so it eases in as the plant's area on screen shrinks. */
export const levelFade = Fn( ( [ distance, start ]: [ F, F ] ) => {

	const end = ( 1 + LEVEL_SWITCH.band ) ** 2 - 1;
	const r = distance.div( max( start, float( 1e-3 ) ) );
	return clamp( r.mul( r ).sub( 1 ).div( end ), 0, 1 );

} ).setLayout( { name: 'vegetationLevelFade', type: 'float', inputs: [
	{ name: 'distance', type: 'float' }, { name: 'start', type: 'float' },
] } );
