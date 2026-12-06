import * as THREE from 'three/webgpu';
import { clamp, exp, float, floor, fract, ivec2, max, min, smoothstep, step, texture, textureLoad, uniform, vec2, vec3 } from 'three/tsl';
import { MEADOW_EXTENT, MEADOW_MIN_UP, MEADOW_SIZE } from '../materials/Meadow.ts';
import { debugFlags, tune, tuneApply, tuneUniform } from '../../render/index.ts';
import { GROUND_A, HEIGHT_MAP, LIP, SINK, SWARD_DEPTH } from './GrassGround.ts';

// The meadow's layer: the ground maps its blades and its shade read, and the shade it casts on itself.
//
// The meadow (Grass.ts) generates its blades from the ground map and the lip's map here, which it
// fills as it is built; the island's ground (materials/TerrainMaterial.ts) reads the ground under the
// meadow (`GRASS_ROOTS`) and the layer's shade (`meadowGroundRuns`, `meadowLayerLight`), as the
// blades do (`meadowLayerDepth`). The layer stands on the blades' lengths: FULL_LENGTH is their
// height where the grass-height map stands at 1 (Grass.ts LENGTH).

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** The blades' height (m) where the grass-height map stands at 1: 0.4 m at its mean (Grass.ts
 * LENGTH's `full`). */
export const FULL_LENGTH = 0.5;

// --- the ground under the meadow (TerrainMaterial.ts, SwardField.ts)

/** The ground under the meadow (TerrainMaterial.ts's meadow ground): the key's and the sky's light
 * left there under the full sward (`key`, `sky`), the share of its colour the sward darkens
 * (`darkening`), the sward's depth where the meadow grows (`tall`) and the shadow left under the
 * shortest turf (`open`). `sky` is the sky a blade's root sees (AO at the median length), so the
 * gaps render darker than the blades by their shade alone, near the eye and far alike; tunable
 * (`grass.roots.sky`, the uniform `rootsSky` the ground reads). */
export const GRASS_ROOTS = {
	key: 1, sky: 0.407,
	darkening: 0, tall: SWARD_DEPTH, open: 1,
};
export const rootsSky = /*@__PURE__*/ tuneUniform( 'grass.roots.sky', GRASS_ROOTS.sky, { min: 0.2, max: 1 } );

export function groundTexture( ground: Float32Array, size = MEADOW_SIZE, name = 'grassGround' ): THREE.DataTexture {

	const map = new THREE.DataTexture( ground, size, size, THREE.RGBAFormat, THREE.FloatType );
	map.magFilter = map.minFilter = THREE.NearestFilter;
	map.generateMipmaps = false;
	map.name = name;
	map.needsUpdate = true;
	return map;

}

/** The ground map's node, which the blades' generation and the meadow's shade read: a texel of no
 * turf until the meadow is planted (`MeadowBlades`). */
export const groundMap = texture( groundTexture( new Float32Array( 4 ), 1 ) );
/** The lip's map beside it, of its size and set with it (`MeadowBlades`): per texel
 * the rim distance at its centre, the slope of its roots' line in that distance and the farthest
 * distance out a blade over it grows to (LIP); only the blades' generation reads it. */
export const lipMap = texture( groundTexture( new Float32Array( [ 0, 0, LIP.none, 0 ] ), 1, 'grassLip' ) );

/** The two height maps in a texel's A (GROUND_A): `free` of the land's edge, and `short`, as the
 * blades' lengths take it. */
export function groundHeights( a: F ): { free: F; short: F } {

	const free = fract( a );
	return { free, short: free.mul( float( 1 ).sub( floor( a ).div( GROUND_A.steps ) ) ) };

}

// --- the meadow's shadow
//
// The blades stay out of the sun's map: generated per view, they would need the whole pipeline run
// again for the light. The meadow shades its own layer instead: a layer whose top stands LAYER.top
// of the blades' mean length over their roots (the ground map's turf and grass-height map), as a
// volume the key's light crosses. A point under the top (a blade low in the sward, the turf under
// it, a stone's foot beside it) takes exp( -l / s ) of the key, l the length of its ray toward the
// light under the top (m: its depth under the top over the light's height over the horizon) and s
// LAYER.mean (m, along the ray); above the top it takes all of it. Blades, turf and stones take the
// one law, with no floor: the deeper and the lower the sun, the darker. It is the mean shade of a
// proxy of the ground raised to the layer's top whose depths are pushed down by exponentially
// distributed lengths along the light, as a filtered shadow map would give it, multiplied into the
// whole key light (wrap, light through, highlight); the translucency's floor raises the meadow's
// screen-space shadows only (post/MeadowShadows.ts), never this one, and the two multiply: the layer
// is the sward's mean depth, the screen-space march the shadowing of blade on blade. (A shadow proxy of the terrain
// raised to the grass's height, whose filtered shadow gives the grass's shadow density, and
// screen-space shadows for the fine detail: Wohllaib 21:14-21:47; working it out where it is
// received, not through the map, is ours.) Drawn into the sun's map with its depth dithered over
// 4 x 4 texels, the layer was averaged only by the blades' filter: every other receiver's,
// contact-hardened so near its caster, printed the dither as a grid of dots on the soil between the
// blades, the rock lip and the rim, at the game's views too. Worked out where it is received
// (`meadowLayerDepth`), it gives the dither's mean shade with no pattern, for two bilinear lookups
// of the ground map per blade fragment (the ground's eleven per vertex: the two at itself and at its
// ring's four points and one at its own column, forty-four texel loads for its two runs and the
// meadow's foot) where the dither's filter took thirty-two of the sun's map.

/** The meadow left out at load (`flags=bareGround`): the blades hidden, no shade of their layer,
 * and the turf lit as bare ground (TerrainMaterial.ts), for the lighting layer's reading of bare
 * ground under the light the sward takes (debug/LightLayer.ts). */
export const BARE_GROUND = debugFlags.bareGround === true;
/** The meadow shades its own layer (`meadowLayerLight`: the blades, the turf under them and the
 * ground beside it; on unless `flags=grassShadow:false` at load); the ground under it then takes no
 * crowns' shade of its own (TerrainMaterial.ts). */
export const GRASS_SHADOW = debugFlags.grassShadow !== false && ! BARE_GROUND;
// the least share of the ground map the layer stands on, and the share either side of it across
// which it fades in (`share`, `edge`); the layer's top over the roots as a share of the blades'
// mean upright length there (`top`; the mean length per unit of the grass-height map is
// FULL_LENGTH); the mean length (m) the key's light runs under the top for each 1 / e of it
// (`mean`, along the ray, `meadowLayerLight`); the light's least height over the horizon (sin) the
// ray's run divides by, so a low sun does not reach across the meadow (`least`: the lifted key's
// daytime height is at least sin 14° ≈ 0.24, so it acts only with the lift off,
// `flags=keyLift:false`); and the radius (m) of the ring the ground's depth is averaged over
// (`spread`), a shadow filter's footprint, so the ground beside the meadow (the rock lip, the rim)
// fades out of its shade over that width, as it did under the sun's filter, rather than where the
// layer's height falls to nothing (without it the rock lip beside the meadow rendered 6 % brighter
// at the game's view than under the filter, in a pale band along the meadow's edge; the mean alone,
// not held to the point's own depth, lit the sparse turf inside the edge as well). `top` 0.628 and
// `mean` 0.395 m are tunable (`grass.layer.top`, `grass.layer.mean`): the shaders read uniforms of
// the top's terms worked out here, the numbers they read as constants at the default. The mean is
// read once as the page loads (a new value reloads the page): the shader divides by it as a constant,
// which compiles to other code than any uniform form of it (a division, a reciprocal's product or
// an exp2's factor all moved pixels a level).
const LAYER = { share: 0.5, edge: 0.1, top: 0.628, mean: 0.395, least: 0.15, spread: 0.6 };
const layerDepthScale = uniform( 0 ), layerRunScale = uniform( 0 );
tuneApply( 'grass.layer.top', LAYER.top, { min: 0.4, max: 0.7 }, ( a ) => { layerDepthScale.value = a * FULL_LENGTH; layerRunScale.value = a * FULL_LENGTH * HEIGHT_MAP.mean; } );
const layerMean = tune( 'grass.layer.mean', LAYER.mean, { min: 0.2, max: 0.6, load: true } )();

/** The layer over ( x, z ), bilinear in the ground map: its top (the roots' height, the mean over
 * the texels that hold turf, less the blades' sink, and LAYER.top of the blades' mean length), the
 * share of the ground that holds turf, and the roots' height with the texels' weight that holds
 * turf (`held`: under 1e-6 the roots' height means nothing). */
function layerAt( xz: V2 ) {

	const f = xz.div( MEADOW_EXTENT ).add( 0.5 ).mul( MEADOW_SIZE ).sub( 0.5 ).toVar();
	const i0 = floor( f ).toVar();
	const t = f.sub( i0 ).toVar();
	let sum: F = float( 0 ), held: F = float( 0 ), share: F = float( 0 ), map: F = float( 0 ), free: F = float( 0 );
	for ( const [ dx, dz ] of [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ] ) {

		const p = ( textureLoad( groundMap, ivec2( clamp( i0.add( vec2( dx, dz ) ), 0, MEADOW_SIZE - 1 ) ) ) as unknown as V4 ).toVar();
		const w = ( dx ? t.x : t.x.oneMinus() ).mul( dz ? t.y : t.y.oneMinus() );
		const holds = w.mul( step( 1e-9, p.y ) );
		const heights = groundHeights( p.w );
		sum = sum.add( holds.mul( p.x ) );
		held = held.add( holds );
		share = share.add( w.mul( p.y ) );
		map = map.add( w.mul( heights.short ) );
		free = free.add( w.mul( heights.free ) );

	}
	const depth = map.mul( layerDepthScale ).toVar();
	const roots = sum.div( max( held, 1e-6 ) ).sub( SINK ).toVar();
	const freeDepth = free.mul( layerDepthScale );
	return { top: roots.add( depth ).toVar(), depth, share, freeTop: roots.add( freeDepth ), freeDepth, roots, held };

}

/** The ray from `at` (world) toward the key light (`key`, unit: the lifted key, KeyLift.ts
 * `liftKeyWorld`, as the layer's shade is part of the sun's shadow and falls along its map's
 * direction, under a low sun as well as the map's and the screen-space shade) under the meadow's
 * layer: how far (m) it runs there, its depth under the layer's top, held to the layer's depth, over
 * max( key.y, LAYER.least ), 0 above it and off the meadow, under the layer as the blades shorten
 * it (`run`) and free of the land's edge (`turf`), both at the second lookup of the first's ray: one
 * walk has one second look. `ground` is the roots' height where the ray meets the layer, and `path`
 * the higher of the roots' heights at the walk's two looks, each less the ray's climb to it, a height
 * at `at`: a point over it has its ray over the ground at both (`meadowGroundRuns`). */
function layerRuns( at: V3, key: V3 ): { run: F; turf: F; ground: F; path: F } {

	// where the ray toward the light meets the layer's top: the top looked up first where the ray
	// has climbed the layer's mean height, then where it reaches the top found there
	const rise = max( key.y, LAYER.least ).toVar();
	const run = key.xz.div( rise ).toVar();
	const first = layerAt( at.xz.add( run.mul( layerRunScale ) ) );
	const climb = max( first.top.sub( at.y ), 0 );
	const hit = layerAt( at.xz.add( run.mul( climb ) ) );
	// a point whose ray is over the top a step on (a blade or the turf where the layer's top falls
	// away toward the light) crosses at most its own depth under the top there; a point under the
	// layer's foot, which the same step finds (a cliff's face under the meadow's lip, the ground map
	// holding the lip's turf over it), is the ground's to leave out (`meadowGroundRuns`)
	const over = ( top: F, depth: F ) => clamp( top.sub( at.y ), 0, depth ).div( rise ).mul( smoothstep( LAYER.share - LAYER.edge, LAYER.share + LAYER.edge, hit.share ) );
	return { run: over( hit.top, hit.depth ), turf: over( hit.freeTop, hit.freeDepth ), ground: hit.roots, path: max( first.roots.sub( layerRunScale ), hit.roots.sub( climb ) ) };

}

/** How far (m) the ray from `at` toward the key runs under the meadow's layer as the blades stand
 * (`layerRuns`), for `meadowLayerLight`. Texel loads only: for any stage and inside any branch. */
export function meadowLayerDepth( at: V3, key: V3 ): F {

	return layerRuns( at, key ).run;

}

/** How far (m) under the turf's roots (or the ground at its ray's looks) a point of the ground lies
 * before it is under the meadow's foot (`under`), the band over which it leaves the layer's shade
 * (`band`), and the surface's least and most height of its normal over which it may (`up`): a face
 * under the lip lies its depth under the turf, and only a face steeper than any turf can lie under
 * it (the turf grows where the ground's normal rises MEADOW_MIN_UP and more), so the turf keeps its
 * runs where along the rim the bilinear mean of the roots (a texel's turf beside a higher one's)
 * lies over its own points. */
const FOOT = { under: 0.05, band: 0.1, up: [ MEADOW_MIN_UP - 0.25, MEADOW_MIN_UP - 0.05 ] };

/** The island's ground's two runs (`layerRuns`), for one set of texel loads: x as everything but the
 * turf takes it, y as the turf does, each at least its mean over four points on a level ring of
 * LAYER.spread around `at`. The second is free of the land's edge: the same run inland, and along
 * the rim the run of the turf inland, where a depth falling to nothing over HEIGHT_MAP.edge let the
 * key through to a band of turf about 1.3 m wide under the shortened blades, at about twice the
 * meadow's lightness at a low sun. The ground beside the meadow keeps the first: a depth held to the
 * rim darkens lit rock on the ring.
 * The first is taken only where the ray toward the key goes through the sward. On a face steeper
 * than the turf (`up`, the surface's normal's height), a ring's point that lies under the ground its
 * ray meets the layer over is inside the rock under the meadow's foot, and the point's own ray
 * leaves the layer out where the point lies under the turf of its own column (the ground map, of a
 * quarter metre, holds the lip's turf over the top of a cliff's face) and its walk finds the ground
 * over the ray at either look (`layerRuns`' `path`): such a face's light goes out from the face,
 * over the sea, and only rock lies between it and the sward (the sun's map shades it where that rock
 * does). Without it the faces under the lip took the full layer down their height when the key went
 * out over the sea (a ring's point under the lip and the point's own column fall back to the turf's
 * depth over them: `layerRuns`). The own ray's test is the ray's own, not the ground's height over
 * the point: a ray that crosses air to a higher sward in front, as from a gully's wall under its
 * rim (Cliff.ts' gullies are 0.4 - 0.84 m wide, the meadow on both rims), runs over the ground at
 * both looks and keeps its run where the walk's first look reaches the far rim (the ray's climb of
 * the layer's mean height: about a metre at a 14 degree key, a quarter of one at 45). A higher
 * sward beyond that, across a gap whose floor lies under the point, the walk does not see, and the
 * face there takes no shadow of the layer. A ring's point keeps the ground's test, and takes none
 * from a sward across a gap, so there the shadow is the point's own, not widened over the ring: it
 * lies off the surface, often in the rock under the lip, where the walk climbs over the lip's turf
 * and the path's test passes it (taken for the ring as well, it put the layer back on the top 0.3 m
 * or so of the faces under the lip, a darker band along the rims at every sun height). The meadow's
 * ground keeps its runs, and the turf's run (y) keeps its ring whole: the turf takes it, never a
 * face. */
export function meadowGroundRuns( at: V3, key: V3, up: F ): V2 {

	// the share of a point's run kept, by the height of the ground over it (where its ray meets the
	// layer, or along its own ray's walk) and by how steep the surface is
	const steep = float( 1 ).sub( smoothstep( FOOT.up[ 0 ], FOOT.up[ 1 ], up ) ).toVar();
	const kept = ( ground: F ) => float( 1 ).sub( smoothstep( FOOT.under, FOOT.under + FOOT.band, ground.sub( at.y ) ).mul( steep ) );
	// the turf's roots at the point itself, the most a ring's point's ground counts (a level ring's
	// points lie under a sloped turf's), or none where its column holds no turf
	const column = layerAt( at.xz );
	const cap = column.roots.add( float( 1 ).sub( step( 1e-6, column.held ) ).mul( 1e4 ) );
	// a ring turned off the ground map's axes, so its taps do not line up with the texels; the
	// point's own depth where it is deeper, so the footprint widens the shadow past the meadow's
	// edge without thinning it inside
	let run: F = float( 0 ), turf: F = float( 0 );
	for ( const [ x, z ] of [ [ 2, 1 ], [ - 1, 2 ], [ - 2, - 1 ], [ 1, - 2 ] ] ) {

		const ring = layerRuns( at.add( vec3( x, 0, z ).mul( LAYER.spread / Math.sqrt( 5 ) ) ), key );
		run = run.add( ring.run.mul( kept( min( ring.ground, cap ) ) ) );
		turf = turf.add( ring.turf );

	}
	const own = layerRuns( at, key );
	return vec2( max( own.run.mul( kept( min( own.path, column.roots ) ) ), run.mul( 0.25 ) ), max( own.turf, turf.mul( 0.25 ) ) );

}

/** The share of the key light the meadow's layer lets through to a point whose ray toward it runs
 * `run` m under the layer's top (`meadowLayerDepth`): exp( -run / LAYER.mean ), for the blades, the
 * turf and the stones alike. */
export function meadowLayerLight( run: F ): F {

	// held at 0: an interpolated run (the ground's, a varying) taken outside its triangle at an
	// edge can fall below it, where the exponential would light the pixel many times over
	return exp( max( run, 0 ).div( - layerMean ) );

}
