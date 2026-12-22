import * as THREE from 'three/webgpu';
import { Fn, If, Loop, abs, clamp, float, floor, int, ivec2, max, min, mix, positionView, screenCoordinate, select, smoothstep, texture, textureLoad, uniform, vec2, vec4 } from 'three/tsl';
import { debugFlags } from '../debug/DebugFlags.ts';
import { loadTier, qualityProfile } from '../Quality.ts';
import { tuneUniform } from '../debug/Tune.ts';
import { onScreen } from './ScreenView.ts';
import { MATERIAL_FULL, materialQuality } from '../materials/MaterialQuality.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type M4 = THREE.UniformNode<'mat4', THREE.Matrix4>;

// The meadow's screen-space shadows: the shadows the blades and tussocks cast on each other.
//
// They hold the scale the sun's map cannot (the blades do not cast into it, MeadowCanopy.ts).
// Screen-space shadows over the depth (Graham Aldridge, Bend Studio, Days Gone, SIGGRAPH 2023) as a
// per-pixel march, for the grass's fine shadows beside the coarse shadow of its heights (Eric
// Wohllaib, "Procedural Grass in 'Ghost of Tsushima'", GDC 2021). The march runs from the point a
// pixel sees, toward the light, over the depth the vegetation's prepass drew, each step occluded by
// how far the depth there lies in front of the ray, relative to the view depth and squared, so a
// surface just in front of it barely counts and one well in front counts whole; the steps' mean
// occlusion goes through a narrow threshold band to the shadow, which is solid at a contact and
// leaves light through the narrow gaps between the blades. There is no Beer-Lambert accumulation
// along the march. It stands in for the canopy's mean shadowing of the blades (Grass.ts), which
// gave every blade at one depth the same share of the key, so that no blade was lit and none
// shaded. The ground under the sward is not in the vegetation's depth, so it runs a march of its
// own from its own point (`meadowGroundShadow`, TerrainMaterial.ts): the blades' shadows on the
// soil between them, which the crowns' cast (MeadowCanopy.ts), a field of quarter-metre texels,
// cannot hold.
//
// The frame (Pipeline.ts): the vegetation's depth copies draw first, in a scene and a pass of their
// own (VegetationPrepass.ts `prepassScene`), into the scene's depth; that depth is resolved to view
// z (`meadowDepthMaterial`), marched (`meadowShadowMaterial`), and the opaque pass then loads the
// depth. The blades take the shadow into their sun visibility (Grass.ts, `meadowShadowAt`). The
// ground marches over the resolved depth itself (`meadowDepthMap`); over the whole scene it reads
// the shadow texture's own second and third channels, half-float copies of that view z and its
// surface's thickness, so it binds one texture for all: the terrain's fragment stage holds sixteen,
// WebGPU's limit. The shadow is a function of the frame's depth alone, without noise, so a paused
// frame is bit-identical. Under the temporal modes its passes read the jittered projection.
//
// Over the whole scene (`SS_SHADOW`): the resolve takes the nearer of the vegetation's depth and
// the opaque scene's (post/OpaquePrepass.ts), so the march also finds the bamboo's culms, the
// stones and the island's own relief, and the shadow falls at a culm's foot and in a rock's seams,
// at the centimetres the sun's map cannot hold. A surface runs THICK behind its front unless its
// material says otherwise (`screenThickness`): the culms, a few centimetres across, run a grown
// culm's foot diameter. With THICK they were walls: the sunlit ground up to 0.3 m behind a culm
// took its shadow, which the steps cut into a stepped band of teeth beside the culm's foot (bare
// ground at noon, 1.6 levels darker over its box, 60 at most). More steps only made the teeth
// finer, a per-pixel jitter turned them into noise, and a thinner THICK everywhere would also thin
// a tussock's shadow. Thinner culms still count up to that diameter behind them, and the
// vegetation, the bamboo's leaves included, keeps THICK.
//
// Every receiver in that depth takes the shadow into its key's visibility: the blades (Grass.ts),
// the bamboo, the yunpeng and the shore's crabs through the sun's filter (`receiveScreenShadow`,
// lighting/SunShadow.ts), the island's ground and stones in their own light
// (materials/TerrainMaterial.ts). The islanders and the game's props do not: they are not in the
// depth (skinned, or outside the prepass's roots), so their pixels would take the shadow of what
// lies behind them. Nor does the sea floor, lit by the refracted sun. The march skips the pixels of
// a surface no receiver reads (`readsNoScreenShadow`: the sea floor and its corals, over most of
// the frame in a far island view): its copy writes its thickness as -( 1 + t ), the resolve carries
// the mark as a negative thickness, and the march writes them lit, their view z and thickness kept
// for the other pixels' marches. The shadow's own outline keeps the half-resolution copies'
// two-pixel steps.
//
// Both are built on every tier, and the tier's `meadowShadows` and `contactShadows` (Quality.ts)
// choose on a running page which run (`setScreenShade`): a shade turned off skips its passes and
// its receivers read exactly 1, so the page draws what a fresh load with the setting draws. Without
// the meadow's shadows the vegetation's depth pass still runs (the opaque pass loads its depth),
// but the resolve and the march do not, and neither do the shadows over the whole scene or the
// ambient occlusion (GTAO.ts), which read them. The flags override the tier at run time
// (`flags.meadowShadows`, `flags.ssShadow`: true or false), so tools/render/profile-frame.mjs
// --toggle "s.flags.ssShadow = on" times them; false at load builds without them.
export const MEADOW_SHADOWS = debugFlags.meadowShadows !== false;
export const SS_SHADOW = MEADOW_SHADOWS && debugFlags.ssShadow !== false;

// the load's tier's settings, until `setScreenShade` applies the running page's
const loaded = qualityProfile( loadTier() );
const screenShade = { meadow: loaded.meadowShadows, contact: loaded.contactShadows, ao: loaded.ao };
// a flag set at run time over the tier's setting
const flagOr = ( flag: unknown, setting: boolean ) => flag === undefined ? setting : flag !== false;

/**
 * Sets which built screen-space shades run: the receivers' switch at once, so a draw before the
 * next frame takes the new choice (the frame sets it again, with the flags: Pipeline.ts).
 */
export function setScreenShade( meadow: boolean, contact: boolean, ao: boolean ): void {

	screenShade.meadow = meadow;
	screenShade.contact = contact;
	screenShade.ao = ao;
	screenShadowView.meadow.value = meadowShadowsOn() ? 1 : 0;

}

export const meadowShadowsOn = (): boolean => MEADOW_SHADOWS && flagOr( debugFlags.meadowShadows, screenShade.meadow );
export const contactShadowsOn = (): boolean => SS_SHADOW && meadowShadowsOn() && flagOr( debugFlags.ssShadow, screenShade.contact );
export const aoSetting = (): boolean => flagOr( debugFlags.gtao, screenShade.ao );

// The march: STEPS lookups over REACH (m) toward the light. Step j occludes by c_j = saturate( (
// D_j K / z )^2 ) / STEPS, D_j how far the depth there lies in front of the ray (m; none behind it,
// and none past THICK, a tussock's depth: a surface farther in front is no wall behind which the
// ray runs), z the receiver's view depth; the shadow is 1 - saturate( ( sum c_j - O0 ) / DELTA ). K
// = 500 counts a step whole once the depth lies 0.2 % of the view depth in front; the square's soft
// start keeps a blade from shading itself. O0 and DELTA centre a band of 1.6 steps on a mean
// occlusion of 0.14; the steps weigh alike (no data for another profile). A march twice as long and
// a wall three times as thick shaded the game's view by about a quarter more, still in specks: the
// clumps' broad shadow is the crowns' on the ground (MeadowCanopy.ts `meadowGroundLight`) and the
// clumps' dome (Grass.ts).
const STEPS = 16, REACH = 0.8, THICK = 0.3, K = 500, O0 = 0.1, DELTA = 0.1;
type MarchTerms = { readonly steps: number; readonly reach: number; readonly thick: number };
const MARCH: MarchTerms = { steps: STEPS, reach: REACH, thick: THICK };
// The shadow's floor on a translucent receiver is F0 t, t the receiver's translucency; an opaque
// receiver (t 0, the ground) takes its shadow whole. A blade in the shadow of the blades between it
// and the sun still takes the light they let through, t of their diffuse (world/Grass.ts
// TRANSLUCENCY), their t taken as the receiver's own (one sward): F0 is the blades' albedo, 0.08
// (their mean over the meadow in our views, `flags=albedoOnly`). That light comes along the sun
// whatever the view; what a sun ahead of the view adds is the receiver's own light through
// (vegetation/Material.ts `transmission`), not its shadow's.
const F0 = /*@__PURE__*/ tuneUniform( 'post.meadowShadows.floor', 0.08, { min: 0, max: 0.5 } );

/**
 * The base node the blades load the shadow through, at their pixel (Pipeline.ts sets the frame
 * graph's texture); over the whole scene its second and third channels hold the resolved view z and
 * thickness the ground marches over.
 */
export const meadowShadows = texture( new THREE.DataTexture( new Uint8Array( [ 255, 255, 255, 255 ] ), 1, 1 ) );

/** The shadow at the fragment's pixel (1 lit, and exactly 1 while the shadows are off). */
export function meadowShadowAt(): F {

	const shade = ( textureLoad( meadowShadows, ivec2( screenCoordinate.xy ) ) as unknown as THREE.Node<'vec4'> ).x;
	return select( screenShadowView.meadow.greaterThan( 0.5 ), shade, float( 1 ) );

}

/**
 * The resolved view z the ground marches over, its size in pixels, the camera's projection and the
 * key's shading direction in view space (the lifted key, lighting/KeyLift.ts). Pipeline.ts sets
 * them.
 */
export const meadowDepthMap = texture( new THREE.DataTexture( new Float32Array( [ - 1e5, 0, 0, 0 ] ), 1, 1, THREE.RGBAFormat, THREE.FloatType ) );
export const meadowGroundView = { size: uniform( new THREE.Vector2( 1, 1 ) ), proj: uniform( new THREE.Matrix4() ), key: uniform( new THREE.Vector3( 0, 1, 0 ) ) };

/**
 * The whole scene's screen-space shadows: `on` 1 while the opaque pass draws with it on (else the
 * receivers read 1: other passes draw the same materials), `opaque` 1 while the resolve takes the
 * opaque scene's depth; `meadow` 1 while the meadow's shadows run (else the blades and the ground
 * read 1). Pipeline.ts sets them every frame.
 */
export const screenShadowView = { on: uniform( 0 ), opaque: uniform( 0 ), meadow: uniform( meadowShadowsOn() ? 1 : 0 ) };

/** Marks a material whose key light takes the whole scene's screen-space shadows through the sun's filter
 * (lighting/SunShadow.ts): one drawn into the vegetation's or the opaque scene's depth. */
export function receiveScreenShadow( material: THREE.Material ): void {

	if ( SS_SHADOW ) material.userData.screenShadow = true;

}

/**
 * Marks a material in the opaque copies whose surface reads none of the screen-space shadow: the
 * march skips its pixels, which stay in the depth the other pixels march over.
 */
export function readsNoScreenShadow( material: THREE.Material ): void {

	if ( SS_SHADOW ) material.userData.screenShadowUnread = true;

}

/**
 * Marks a material's surface as `thickness` m deep behind its front for the march over the whole
 * scene, where it is thinner than THICK.
 */
export function screenThickness( material: THREE.Material, thickness: number ): void {

	if ( SS_SHADOW ) material.userData.screenThickness = thickness;

}

/**
 * The whole scene's screen-space shadow at the fragment's pixel (1 lit). The opaque copies are at
 * half resolution, so along an edge a pixel can hold the depth, and the shadow, of the surface
 * beside it (a culm's rim the ground's behind it, the ground beside a culm the culm's): where the
 * view z beside the shadow lies farther than THICK from the fragment's own, the nearest in depth of
 * the pixels two away, in the next 2 x 2 blocks, gives the shadow instead (nearest-depth
 * upsampling). The loads run only where the receiver takes them, in a branch on uniforms.
 */
export function screenShadowAt(): F {

	const shadow = float( 1 ).toVar();
	const on = screenShadowView.on.mul( onScreen ).toVar();
	If( on.greaterThan( 0.5 ), () => {

		const own = positionView.z;
		const coord = screenCoordinate.xy;
		const load = ( dx: number, dy: number ) => textureLoad( meadowShadows, ivec2( dx === 0 && dy === 0 ? coord : max( min( coord.add( vec2( dx, dy ) ), meadowGroundView.size.sub( 1 ) ), vec2( 0 ) ) ) ) as unknown as THREE.Node<'vec4'>;
		const best = load( 0, 0 ).toVar();
		If( abs( best.y.sub( own ) ).greaterThan( THICK ), () => {

			for ( const [ dx, dy ] of [ [ - 2, 0 ], [ 2, 0 ], [ 0, - 2 ], [ 0, 2 ] ] ) {

				const next = load( dx, dy ).toVar();
				If( abs( next.y.sub( own ) ).lessThan( abs( best.y.sub( own ) ) ), () => {

					best.assign( next );

				} );

			}

		} );
		shadow.assign( mix( float( 1 ), best.x, on ) );

	} );
	return shadow;

}

export function meadowShadowFloor( t: F ): F {

	return F0.mul( t );

}

/** The ground's march runs out between GROUND_FADE[ 0 ] and [ 1 ] m from the eye: beyond them a
 * blade spans about a render pixel at the high tier's resolution and its shadow only darkens the ground
 * slightly, while the march over every turf pixel of an island view cost about 6 % of its frame
 * (with the fade, within the noise). */
const GROUND_FADE = [ 10, 20 ] as const;
/**
 * The ground's march takes lookups of its own: `steps` over `reach` m (past the blades' tops at a
 * high sun), a blade a sheet no more than `thick` m deep, through the same occlusion and band as
 * the blades'. With the blades' sixteen lookups over 0.8 m and their 0.3 m walls each blade cast a
 * comb of dashes on the soil, its lookups stepping over a centimetre-wide leaf, and a broad smear
 * behind it; the thin sheet casts the leaf's own shape. Measured with an exponential falloff of the
 * length run behind the blades in place of the band: in the close views the darkest tenth of the
 * sunlit lawn went from half its median to a third, the soil's p90 over p10 from 3.5 to 7, and the
 * sunlit soil came to the sunlit blades' value (tools/island/meadow-light.mjs `spread`, `soil`).
 * The fine lookups cost on the turf within GROUND_FADE only: little of a game view's.
 */
const GROUND: MarchTerms = { steps: 64, reach: 0.6, thick: 0.06 };

/** How much of the ground's screen-space shadow at view z `z` its own march gives. */
function meadowGroundNear( z: F ): F {

	return float( 1 ).sub( smoothstep( GROUND_FADE[ 0 ], GROUND_FADE[ 1 ], z.negate() ) );

}

/**
 * The blades' shadow on the ground at the view-space point `p` (1 lit), marched from the ground's
 * own point on its own terms (GROUND); beyond GROUND_FADE none, or over the whole scene the pixel's
 * shadow. Below the full material quality (materials/MaterialQuality.ts) the ground takes that
 * everywhere, without its march.
 */
export function meadowGroundShadow( p: V3 ): F {

	const far = SS_SHADOW ? screenShadowAt() : float( 1 );
	const shade = far.toVar();
	// (not in a mirror's draw: the march runs through the scene camera's projection, ScreenView.ts)
	If( p.z.greaterThan( - GROUND_FADE[ 1 ] ).and( onScreen.greaterThan( 0.5 ) ).and( screenShadowView.meadow.greaterThan( 0.5 ) ).and( materialQuality.greaterThanEqual( MATERIAL_FULL ) ), () => {

		const lit = SS_SHADOW
			? march( meadowShadows, p, p.z, meadowGroundView.size, meadowGroundView.proj, meadowGroundView.key, 'y', 'z', GROUND )
			: march( meadowDepthMap, p, p.z, meadowGroundView.size, meadowGroundView.proj, meadowGroundView.key, 'x', null, GROUND );
		shade.assign( mix( far, lit, meadowGroundNear( p.z ) ) );

	} );
	return shade;

}

/**
 * The resolve: the view z of the depth `depth` (-1e5 where nothing was drawn); over the whole scene
 * the nearer of it and the opaque copies' distance along the view `opaque` (0 where none drew), a
 * texel of `halfSize` per 2 x 2 pixels.
 */
export function meadowDepthMaterial( depth: THREE.Texture, size: V2, projInv: M4, opaque?: { map: THREE.Texture; halfSize: V2 } ): THREE.NodeMaterial {

	const depthMap = texture( depth );
	const copies = opaque ? texture( opaque.map ) : null;
	const m = new THREE.NodeMaterial();
	m.fragmentNode = Fn( () => {

		const coord = screenCoordinate.xy;
		// (the third argument is the mip level)
		const d = ( textureLoad( depthMap, ivec2( coord ), int( 0 ) ) as unknown as F ).toVar();
		const z = float( - 1e5 ).toVar();
		const thick = float( THICK ).toVar();
		If( d.lessThan( 0.999999 ), () => {

			const q = coord.div( size );
			const v = projInv.mul( vec4( q.x.mul( 2 ).sub( 1 ), float( 1 ).sub( q.y ).mul( 2 ).sub( 1 ), d, 1 ) ).toVar();
			z.assign( v.z.div( v.w ) );

		} );
		if ( copies && opaque ) {

			const texel = ivec2( min( floor( coord.mul( 0.5 ) ), opaque.halfSize.sub( 1 ) ) );
			const copy = ( textureLoad( copies, texel ) as unknown as THREE.Node<'vec4'> ).toVar();
			If( screenShadowView.opaque.greaterThan( 0 ).and( copy.x.greaterThan( 0 ) ).and( copy.x.negate().greaterThan( z ) ), () => {

				z.assign( copy.x.negate() );
				const unread = copy.y.lessThan( 0 );
				const t = select( unread, copy.y.negate().sub( 1 ), copy.y );
				const own = select( t.greaterThan( 0 ), t, float( THICK ) );
				thick.assign( select( unread, own.negate(), own ) );

			} );

		}
		return vec4( z, thick, 0, 0 );

	} )();
	m.name = 'meadowDepth';
	return m;

}

/**
 * The light left after the march from `p` (view space, its view z `z`) toward `key` (view space,
 * unit) over the resolved view z in channel `channel` of `zMap` of `size` pixels, projected by
 * `proj` (1 lit). Each surface's thickness in channel `thickness` (THICK without one), held to
 * `terms.thick`; `terms.steps` lookups over `terms.reach` m.
 */
function march( zMap: THREE.TextureNode, p: V3, z: F, size: V2, proj: THREE.Node<'mat4'>, key: V3, channel: 'x' | 'y' = 'x', thickness: 'y' | 'z' | null = null, terms: MarchTerms = MARCH ): F {

	const { steps, reach, thick } = terms;
	const scale = float( K ).div( max( z.negate(), 1e-3 ) ).toVar();
	const occlusion = float( 0 ).toVar();
	// A `Loop()`, not a JavaScript loop, which would unroll the ground's sixty-four lookups and
	// cost several times as much (docs/reference/three-behaviour.md, Long loops).
	Loop( { start: int( 1 ), end: int( steps + 1 ), type: 'int' }, ( { i } ) => {

		const at = p.add( key.mul( float( i ).mul( reach / steps ) ) ).toVar();
		const clip = proj.mul( vec4( at, 1 ) ).toVar();
		const uv = clip.xy.div( clip.w ).mul( vec2( 0.5, - 0.5 ) ).add( 0.5 );
		const pixel = uv.mul( size ).toVar();
		const inside = pixel.x.greaterThanEqual( 0 ).and( pixel.y.greaterThanEqual( 0 ) ).and( pixel.x.lessThan( size.x ) ).and( pixel.y.lessThan( size.y ) );
		const sample = ( textureLoad( zMap, ivec2( max( min( pixel, size.sub( 1 ) ), vec2( 0 ) ) ) ) as unknown as THREE.Node<'vec4'> ).toVar();
		const front = sample[ channel ].sub( at.z );
		// (the resolved thickness is negative where its surface reads no shadow: `readsNoScreenShadow`)
		const wall = thickness ? ( terms === MARCH ? abs( sample[ thickness ] ) : min( sample[ thickness ], thick ) ) : float( thick );
		const blocked = select( inside.and( front.greaterThan( 0 ) ).and( front.lessThan( wall ) ), front, float( 0 ) ).mul( scale );
		occlusion.addAssign( clamp( blocked.mul( blocked ), 0, 1 ).div( steps ) );

	} );
	return float( 1 ).sub( clamp( occlusion.sub( O0 ).div( DELTA ), 0, 1 ) );

}

/**
 * The march over the resolved view z `depth` toward `key` (view space, unit). Over the whole scene
 * the view z is written beside the shade, held to the half float's range.
 */
export function meadowShadowMaterial( depth: THREE.Texture, size: V2, proj: M4, projInv: M4, key: V3 ): THREE.NodeMaterial {

	const zMap = texture( depth );
	const m = new THREE.NodeMaterial();
	m.fragmentNode = Fn( () => {

		const coord = screenCoordinate.xy;
		const resolved = ( textureLoad( zMap, ivec2( coord ) ) as unknown as THREE.Node<'vec4'> ).toVar();
		const z = resolved.x;
		const shade = float( 1 ).toVar();
		// (a surface no receiver reads stays lit without its march)
		If( z.greaterThan( - 1e4 ).and( resolved.y.greaterThanEqual( 0 ) ), () => {

			// the point the pixel sees, from its ray through the far plane
			const q = coord.div( size );
			const ray = projInv.mul( vec4( q.x.mul( 2 ).sub( 1 ), float( 1 ).sub( q.y ).mul( 2 ).sub( 1 ), 1, 1 ) ).toVar();
			const p = ray.xyz.div( ray.w ).mul( z.div( ray.z.div( ray.w ) ) ).toVar();
			shade.assign( SS_SHADOW ? march( zMap, p, z, size, proj, key, 'x', 'y' ) : march( zMap, p, z, size, proj, key ) );

		} );
		return SS_SHADOW ? vec4( shade, max( z, - 6e4 ), abs( resolved.y ), 1 ) : vec4( shade, 0, 0, 1 );

	} )();
	m.name = 'meadowShadows';
	return m;

}
