import * as THREE from 'three/webgpu';
import {
	Fn, If, attribute, float, vec2, vec3, color, sin, cos, mix, smoothstep, floor, fract, abs, select, dot, max, min,
	cross, fwidth, positionGeometry, normalGeometry, normalLocal, positionPrevious, cameraPosition, distance, step, length,
	normalize, sign, dFdx, dFdy, positionView, normalView, positionWorld, varying,
} from 'three/tsl';
import { type PlantVertex, type Shared, type WaveMaps, readsNoScreenShadow, receiveScreenAO, underwaterLight, UnderwaterLightingModel, TEMPORAL, writeMeter } from '../../render/index.ts';
import { CLAM, FLOOR_PART, TABLE_RIM } from './FloorGeometry.ts';
import type { FloorPalette } from './FloorSpecies.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

// The material of the sea floor's fixed life.
//
// The material of the sea floor's fixed life, one per kind: placed from its instance, moved by the
// swell, painted from the vertex's data.
//
// A colony is read through a FloorInstance: by default from the instances' attributes, iPlace
// ( x, y, z, scale ), iTurn (a unit quaternion: the model's up onto the surface it grows on, and
// its own heading) and iVary ( a random number, the morph, the plate's tier, unused ) (FloorLife.ts's
// corals and animals); a plant drawn through the shared plants (render/vegetation/PlantInstances.ts:
// the seagrass, the Sargassum) gives its own (`plantFloorInstance`), placed by the plants' rule and
// switched and thinned by them, so it takes neither `lod` nor `thin` here. The vertex stage:
//   - gives a colony its own outline (`warp`, a share): the model is stretched round its axis by
//     1 + warp ( 0.6 sin( 2 a + phi1 ) + 0.4 sin( 3 a + phi2 ) ) at the angle a of a point round
//     it, the phases from the colony's random number (FloorLife.ts `tiers` reads the same outline)
//   - gives a colony its own height (`tall`, a share): the model's height is scaled by
//     1 + tall ( 2 r - 1 ), r the fraction of its random number times TALL_PHASE, and its normals by
//     the inverse transpose, so one piece of a thicket is low and the next taller
//   - raises a plate to its tier (`lift`: the stalk's height at scale 1, m): the parts over the
//     stalk rise by iVary.z (at scale 1, m) and the stalk stretches to meet them (FloorLife.ts
//     `tiers`)
//   - widens a thin blade seen from far (`thin`: the blade's full width at scale 1, m): where the
//     blade is narrower than MIN_PIXELS times the pixel's footprint at the instance, by the ratio,
//     and keeps only that share of the shoots (by their random number), so the meadow keeps its
//     coverage as it recedes instead of breaking into flickering sub-pixel blades (the meadow's
//     grass does the same: world/Grass.ts). The footprint is `pixelAngle` (the view's angle per
//     pixel) times the distance. A dropped shoot collapses to a point before the swell's work.
//   - moves the free parts of a kind that sways (`sway`: the seagrass, the Sargassum) with the
//     water. The water moves back and forth under the waves seen over it, the more the nearer the
//     surface: each cascade's excursion and velocity at the point's own height (WaveMaps.ts
//     `flowAt`, read at the colony's xz, so in step with the waves over it), a cycle in one to
//     five seconds, growing with the weather's wind. A tip near the surface follows the waves
//     passing over it; a base on a deep bed hardly moves. A kind may keep a least share of the
//     surface's motion however deep it grows (`least`): a meadow a few metres down, where the
//     water hardly moves, still sways in step with the waves over it. The coast's slow swell is left out: the
//     eye follows the short waves on the water, and a plant swaying with the swell reads out of step
//     with them. A flexible blade goes with the water, its base held: the displacement at an arc
//     length s from the holdfast is the excursion times s^2 / ( s^2 + l^2 ), l the kind's
//     stiffness length, at most its `lean` times s, and the point sinks by the displacement's
//     square over twice s, so the blade keeps about its length. A blade's motion falls behind the water's
//     the further it is from its holdfast (`lag` seconds a metre: the water's drag takes time to
//     turn the blade's inertia and the water it carries), so it curls through each wave instead of
//     tilting as a rod; each system's excursion a time tau back is its excursion and velocity
//     turned back by omega tau, as for one harmonic wave. Over all of it lies the kind's own
//     flutter (FloorFlutter): the vortices the flow sheds off a blade flap it across its face in a
//     wave running up it, about once a second, more the faster the water runs past; a Sargassum's
//     crown, held up by its bladders, quivers as one. The flutter fades out where it is under half
//     a pixel on the screen, where it would only shimmer.
// Every term is a function of the scene clock. Under the temporal modes the previous position is the
// bend at the lagged excursion a step of the clock back along its rate, and the flutter at the
// previous scene time.
//
// It is lit as everything under the water is (Underwater.ts), its specular at living tissue's share
// under the water (TISSUE_UNDER_WATER), and receives the refracted sun's shadow
// (`refractedSolarReceiver`: RefractedSun.ts bindTerrain), so a reef in the cliff's shadow is in
// shade; it casts into neither map (its sway would not follow there). A kind of thin leaves
// (`translucency`: the seagrass, the Sargassum) lets the key's light through and wraps its diffuse
// round, as the land's blades do (Underwater.ts `translucency`): lit as an opaque sheet, every leaf
// turned from the sun stood near black beside the lit ones. A kind with its own shade
// baked (`baked`: a model's aLight, FloorGeometry.ts `bakeShade`) shades itself with it: the share
// of the sky a point sees occludes its ambient (`aoNode`), the share of the sun's cone its key light
// (the lighting model's `keyShade`), so a Sargassum's lower leaves lie in its crown's shade, which
// the shadow map, far coarser than a leaf, cannot draw. A painter may add a relief finer than
// the model's triangles (FloorSurface `height`), whose slopes tilt the shading normal (`reliefNormal`),
// and the share of the ambient its hollows let in (`ao`), times the baked shade where there is one.
// A canopy of small leaves (`canopy`: the height of a plane through its top and a leaf's width, at
// scale 1, m) is resolved where a leaf spans CANOPY_PIXELS[ 1 ] pixels or more and not at
// CANOPY_PIXELS[ 0 ] or fewer (`resolved`, smooth between, from the instance's footprint in the
// vertex stage, so both levels of a kind with two agree at the switch). As it goes from resolved, its
// leaves read the caustics on the canopy's plane instead of at their own heights (Underwater.ts
// `causticsHeight`: leaves at different heights read unrelated caustics, which twinkled as the
// pattern moved), and the painter fades each leaf's own shade to its mean (the painter's `resolved`),
// as a pixel of a far canopy holds many leaves.
// It takes the screen-space ambient occlusion as the sea floor does (post/GTAO.ts `receiveScreenAO`;
// the opaque prepass draws the colonies into the depth it reads), the occlusion of what stands round
// a colony: its neighbours in a stand and the floor's relief, which the bake of a lone colony does
// not hold.

/** The clock and the view the sway reads, set each frame (FloorLife.ts). */
export interface FloorSwell {
	time: THREE.UniformNode<'float', number>;
	previousTime: THREE.UniformNode<'float', number>;
	// the view's angle per pixel (rad)
	pixelAngle: THREE.UniformNode<'float', number>;
}

/** A kind's own flutter (see the header): `amplitude` (m) plus `gain` (s) times the water's speed
 * past it, at `rate` (Hz, a range the leaves or the colonies take their own from), in a wave
 * `wave` metres long; a 'blade' flaps across its face, a 'crown' moves as one. */
export interface FloorFlutter { mode: 'blade' | 'crown'; amplitude: number; gain: number; rate: readonly [ number, number ]; wave: number }

/** How a kind that moves with the water sways (see the header): the length (m) over which a part
 * bends with the water, the most it leans (its reach over its arc length), the least share of the
 * surface's motion it keeps however deep it grows (WaveMaps.ts `flowAt`), how far (s) its motion
 * falls behind the water's for each metre of it, and its own flutter. */
export interface FloorSway { stiffness: number; lean: number; least: number; lag: number; flutter: FloorFlutter }

/** What a painter returns: the albedo (linear) and the roughness; and a relief finer than the
 * model's triangles, its height over the surface along the normal (m; the material lights its
 * slopes: `reliefNormal`), and the share of the ambient its hollows let in (the ambient occlusion). */
export interface FloorSurface { color: V3; rough: F; height?: F; ao?: F }

/** A painter: from aData, the part, the model's rest position, the morph's colours, the colony's
 * random number and its scale; and for a canopy, how far its leaves are resolved on the screen (1
 * where each shows, 0 where a pixel holds many: `canopy`). */
export type FloorPainter = ( aData: V4, part: F, p: V3, main: V3, tip: V3, seed: F, scale: F, resolved?: F ) => FloorSurface;

// the most the water moves a plant's tip (m): a cap for a storm's swell, far past what a kept
// weather's swell moves at the plants' depths
export const MAX_EXCURSION = 0.8;
// The reflectance of living tissue under the water over its reflectance in the air (three's 0.04):
// Fresnel's at normal incidence for an index of about 1.40, ( ( 1.40 - 1.33 ) / ( 1.40 + 1.33 ) )^2.
// At the air's reflectance the sky lay over the leaves and corals as a pale sheen.
export const TISSUE_UNDER_WATER = 0.016;
// the least width of a thin kind's blade on screen (render pixels): a narrower one is widened and
// its shoots thinned to keep the coverage; two, as a blade a pixel wide shades about twice its
// pixels in the GPU's 2x2 quads
export const MIN_PIXELS = 2;
// the screen size (render pixels, the colony's bounding radius across) below which a kind with two
// levels draws its far one: there a far level's hundred-odd triangles still give each a few
// pixels, while the near level's hundreds crowd into the GPU's 2x2 quads
export const LOD_PIXELS = 60;
// a canopy's leaf on the screen (render pixels across): read on the canopy's plane and at its mean
// shade at the first or fewer, at its own height and shade at the second or more (`canopy`)
const CANOPY_PIXELS = [ 2, 8 ] as const;
// a colony's outline's phases (`warp`): its random number times these (rad)
export const WARP_PHASE = [ 37.1, 53.7 ] as const;
// a colony's height's own number (`tall`): the fraction of its random number times this
export const TALL_PHASE = 91.3;
// A table's top (`tablePaint`): the range of a colony's own shade; the top's patches (`patches` a
// metre) and the range of their shade; the growth bands round the plate (`bands` a metre of its
// diameter) and the range of theirs; the growing rim, paler from the first share of the way out to
// the second and how far toward the rim's colour, on the arcs where a noise round the plate (`arcs`
// cells across it) passes `arc`; the underside's and the stalk's shade. The patches and the bands
// fade to their means where one is under a pixel. A plate under another is darkened by the light,
// not here: the plates over it cast into the refracted sun's map (FloorLife.ts `casters`).
const TABLE_PAINT = { tone: [ 0.68, 1.2 ], patches: 2.5, mottle: [ 0.72, 1.18 ], bands: 9, band: [ 0.9, 1.06 ], rim: [ TABLE_RIM, 0.985 ], pale: 0.6, arcs: 1.8, arc: [ 0.35, 0.65 ], under: 0.5, stalk: 0.6 } as const;
// A thicket (`thicketPaint`). The tips too small to draw: two lattices of `tips` cells a metre over
// the canopy, a tip in each cell, its radius a share of the cell within `dot`, and the tips' mean
// share of the canopy, to which they fade where a cell is under a pixel; the canopy's shade in its
// hollows and at its edge and on its top, how far a tip on it goes toward the tip's colour, and the
// share of the ambient the canopy lets in likewise. A branch: its shade at its foot, from where
// along it its tip is paler and how far toward the tip's colour.
const THICKET_PAINT = { tips: [ 13, 19 ], dot: [ 0.2, 0.32 ], mean: 0.24, shade: [ 0.3, 0.7 ], pale: 0.42, open: [ 0.5, 0.9 ], foot: 0.55, tipFrom: 0.35, tipPale: 0.8 } as const;

// The giant clam's mantle (`giantClamPaint`): its spots' cells a metre (at scale 1), the noise's level
// over which a cell is a spot (none at the first, all at the second), and the spots' share at the
// noise's mean, toward which they fade where a cell is under a few pixels (`fade`: cells per pixel,
// at full and at none); the band of the second colour along its rim (from none at the first share of
// the way out to all at the second); the incurrent slit along the midline of one half (its half-width,
// m, and the shares of the half-length it runs between), dark, faded out where a pixel is wider than
// it. The shell's growth bands (`growth`: over its height) and its coralline crusts' patches
// (`crust`: cells a metre, and the level as for the spots, and their share at the mean) fade to their
// means the same way. Both means measured over a million points of the noise.
const CLAM_PAINT = {
	spots: 70, level: [ 0.62, 0.72 ], mean: 0.239, fade: [ 0.25, 0.6 ], band: [ 0.8, 0.95 ], slit: 0.0035, slitAlong: [ 0.12, 0.7 ],
	growth: 40, crust: 30, crustLevel: [ 0.45, 0.7 ], crustMean: 0.381,
} as const;
// A sea star's mottle (`seaStarPaint`): its spots' cells a metre (at scale 1), the noise's level over
// which a cell is a spot, and the spots' share at the noise's mean.
const STAR_PAINT = { spots: 160, level: [ 0.55, 0.7 ], mean: 0.33 } as const;
const c = ( hex: number ): V3 => color( hex ) as unknown as V3;
// rotates v by the unit quaternion q
const rotateQ = ( q: V4, v: V3 ): V3 => v.add( cross( q.xyz, cross( q.xyz, v ).add( v.mul( q.w ) ) ).mul( 2 ) );
const hash21 = ( p: V2 ): F => fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ).mul( 43758.5453 ) );
const vnoise = ( p: V2 ): F => {

	const i = floor( p ), f = fract( p );
	const w = f.mul( f ).mul( f.mul( - 2 ).add( 3 ) );
	const a = hash21( i ), b = hash21( i.add( vec2( 1, 0 ) ) ), cc = hash21( i.add( vec2( 0, 1 ) ) ), d = hash21( i.add( vec2( 1, 1 ) ) );
	return mix( mix( a, b, w.x ), mix( cc, d, w.x ), w.y );

};
const isPart = ( part: F, id: number ) => abs( part.sub( id ) ).lessThan( 0.5 );
// 1 on the part `id`, else 0: a weight to blend by, where the values blended take screen derivatives
// and so may not be built in a branch (docs/reference/three-behaviour.md, select() of large operands)
const onPart = ( part: F, id: number ): F => step( abs( part.sub( id ) ), 0.5 );
// the morph's colour of a list, by the morph index
const pick = ( list: readonly number[], m: F ): V3 => {

	let out = c( list[ list.length - 1 ] );
	for ( let i = list.length - 2; i >= 0; i -- ) out = select( m.lessThan( i + 0.5 ), c( list[ i ] ), out );
	return out;

};

// The view-space normal of a relief `height` (m, along the surface's normal) over the surface, from
// the screen derivatives of the height and of the position: the surface gradient of Mikkelsen's
// "Bump Mapping Unparametrized Surfaces on the GPU" (2010), not normalised as three's bumpMap does,
// so the relief keeps its slopes in metres at any distance. Taken in the fragment's uniform control
// flow (the material's normal, outside any branch).
const reliefNormal = ( height: F ): V3 => {

	const dpx = dFdx( positionView ), dpy = dFdy( positionView ), n = normalView;
	const r1 = cross( dpy, n ), r2 = cross( n, dpx );
	const det = dot( dpx, r1 );
	const grad = r1.mul( dFdx( height ) ).add( r2.mul( dFdy( height ) ) ).mul( sign( det ) );
	return normalize( n.mul( max( abs( det ), 1e-12 ) ).sub( grad ) );

};

/** A colony as the material reads it (see the header): its foot and scale and its random number in
 * the vertex stage; a model point (at scale 1) and a model direction placed in the world at rest;
 * and, for the painter in the fragment stage, its random number, morph and scale. */
export interface FloorInstance {
	foot: V3; scale: F; seed: F;
	at( p: V3 ): V3;
	turn( d: V3 ): V3;
	paint: { seed: F; morph: F; scale: F };
}

// a colony read from the instances' attributes (see the header)
function attributeInstance(): FloorInstance {

	const place = attribute( 'iPlace', 'vec4' ), turn = attribute( 'iTurn', 'vec4' ), vary = attribute( 'iVary', 'vec4' );
	return {
		foot: place.xyz, scale: place.w, seed: vary.x,
		at: ( p ) => rotateQ( turn, p.mul( place.w ) ).add( place.xyz ),
		turn: ( d ) => rotateQ( turn, d ),
		paint: { seed: vary.x, morph: vary.y, scale: place.w },
	};

}

/** A model point (or direction) `p` turned by a plant's own heading `angle` (rad, about the
 * vertical, as three turns an object): what a colony drawn through the shared plants does to its
 * model before the plants place it (`plantFloorInstance`, and its casters at rest, FloorLife.ts). */
export const floorHeading = ( p: V3, angle: F ): V3 => {

	const c = cos( angle ), n = sin( angle );
	return vec3( p.x.mul( c ).add( p.z.mul( n ) ), p.y, p.z.mul( c ).sub( p.x.mul( n ) ) );

};

/** A plant of the shared plants (render/vegetation/PlantInstances.ts) as a colony: its `look` is
 * ( random number, morph, its own heading, scale ), the heading applied to the model before the
 * plants place it (`floorHeading`), so it turns as the colony did on its own. The plants lean the
 * placed model over the floor, but turn its normals by the heading and their yaw alone: the lean
 * is a few degrees (FloorLife.ts's sites). */
export function plantFloorInstance( v: PlantVertex ): FloorInstance {

	return {
		foot: v.foot, scale: v.scale, seed: v.look.x,
		at: ( p ) => v.place( floorHeading( p, v.look.z ) ),
		turn: ( d ) => v.turn( floorHeading( d, v.look.z ) ),
		paint: { seed: v.lookVarying.x, morph: v.lookVarying.y, scale: v.lookVarying.w },
	};

}

/** How a kind's model is shaped at rest, per colony: warped round its axis by `warp`, stretched up by
 * up to `tall`, its plate lifted on a stalk of `lift` (FloorLife.ts FloorKind). */
export interface FloorShape { warp?: number; tall?: number; lift?: number }

// Shapes the model's point `p` (a variable) at rest for its colony (iVary); returns the stretch up,
// whose inverse the normal takes, for a kind that has one.
function restShape( p: V3, o: FloorShape ): F | null {

	const vary = attribute( 'iVary', 'vec4' );
	let tall: F | null = null;
	if ( o.warp ) {

		// sin( n a + phi ) from the point's direction round the axis, by the double- and
		// triple-angle formulas
		const r = max( length( p.xz ), 1e-4 ), cs = p.x.div( r ), sn = p.z.div( r );
		const s2 = cs.mul( sn ).mul( 2 ), c2 = cs.mul( cs ).sub( sn.mul( sn ) );
		const s3 = sn.mul( float( 3 ).sub( sn.mul( sn ).mul( 4 ) ) ), c3 = cs.mul( cs.mul( cs ).mul( 4 ).sub( 3 ) );
		const phi1 = vary.x.mul( WARP_PHASE[ 0 ] ), phi2 = vary.x.mul( WARP_PHASE[ 1 ] );
		const wave = s2.mul( cos( phi1 ) ).add( c2.mul( sin( phi1 ) ) ).mul( 0.6 ).add( s3.mul( cos( phi2 ) ).add( c3.mul( sin( phi2 ) ) ).mul( 0.4 ) );
		const k = wave.mul( o.warp ).add( 1 );
		p.assign( vec3( p.x.mul( k ), p.y, p.z.mul( k ) ) );

	}
	if ( o.tall ) {

		tall = fract( vary.x.mul( TALL_PHASE ) ).mul( 2 ).sub( 1 ).mul( o.tall ).add( 1 );
		p.assign( vec3( p.x, p.y.mul( tall ), p.z ) );

	}
	if ( o.lift ) {

		const lift = vary.z, part = floor( attribute( 'aData', 'vec4' ).y.add( 0.01 ) );
		p.assign( vec3( p.x, select( isPart( part, FLOOR_PART.STALK ), p.y.mul( lift.div( o.lift ).add( 1 ) ), p.y.add( lift ) ), p.z ) );

	}
	return tall;

}

/** Where a colony's vertex lies at rest (world): shaped and placed as the material does, without the
 * water's sway or the levels' switch. The refracted sun's map draws the tables with it
 * (render/lighting/RefractedSun.ts `addPlaced`): it is drawn only when the sun turns, and a
 * plate's sway of a few centimetres is lost in its shadow's penumbra. */
export function floorCasterPosition( o: FloorShape ): V3 {

	return Fn( () => {

		const place = attribute( 'iPlace', 'vec4' ), turn = attribute( 'iTurn', 'vec4' );
		const p = positionGeometry.toVar();
		restShape( p, o );
		return rotateQ( turn, p.mul( place.w ) ).add( place.xyz );

	} )() as V3;

}

/** The material of a kind drawn from instances (FloorLife.ts). */
export function makeFloorMaterial( o: { name: string; palette: FloorPalette; paint: FloorPainter; thin?: number; doubleSided?: boolean; translucency?: number; canopy?: { height: number; leaf: number }; lod?: { extent: number; pixels: number; farthest?: number }; baked?: boolean; warp?: number; tall?: number; lift?: number; sway?: FloorSway; shared: Shared; waveMaps: WaveMaps; swell: FloorSwell; instance?: FloorInstance } ): THREE.MeshStandardNodeMaterial {

	const mat = new THREE.MeshStandardNodeMaterial();
	mat.name = o.name;
	if ( o.doubleSided ) mat.side = THREE.DoubleSide;
	const aData = attribute( 'aData', 'vec4' ), aSide = attribute( 'aSide', 'vec3' );
	const I = o.instance ?? attributeInstance();
	const part = floor( aData.y.add( 0.01 ) );
	const S = o.swell;

	// A point swayed by the water (`sway`), at its arc length `s` (m) from the holdfast, placed at
	// rest at `at`: bent by the water's excursion `e` (m, xz) and fluttered by `flutter` (m, world).
	const bent = ( at: V3, e: V2, s: F, W: FloorSway, flutter: V3 ): V3 => {

		const s2 = s.mul( s );
		const reach = e.mul( s2.div( s2.add( W.stiffness ** 2 ) ) ).toVar();
		const r = length( reach );
		const capped = reach.mul( min( float( 1 ), s.mul( W.lean ).div( max( r, 1e-6 ) ) ) ).toVar();
		const sink = dot( capped, capped ).div( max( s, 0.05 ).mul( 2 ) );
		return at.add( vec3( capped.x, sink.negate(), capped.y ) ).add( flutter );

	};
	// The point's own flutter at scene time t (m, world), of `size` metres (FloorFlutter): a 'blade'
	// flaps across its face (the world normal `face`) in a wave running up it, at its leaf's own rate
	// and phase (aData.z); a 'crown' moves on two horizontal ways of its colony in waves through the
	// model's rest position `p`, so the parts that meet move together.
	const flutterAt = ( own: FloorFlutter, t: F, s: F, p: V3, face: V3, size: F ): V3 => {

		const TAU = 2 * Math.PI;
		if ( own.mode === 'blade' ) {

			const seed = fract( aData.z.mul( 7.13 ).add( I.seed.mul( 13.7 ) ) );
			const rate = mix( float( own.rate[ 0 ] ), float( own.rate[ 1 ] ), seed );
			return face.mul( size.mul( sin( t.mul( rate ).sub( s.div( own.wave ) ).add( seed.mul( 7.31 ) ).mul( TAU ) ) ) );

		}
		const a = I.seed.mul( TAU * 3 ), one = vec3( cos( a ), 0, sin( a ) ), two = vec3( sin( a ).negate(), 0, cos( a ) );
		const rate = mix( float( own.rate[ 0 ] ), float( own.rate[ 1 ] ), fract( I.seed.mul( 5.3 ) ) );
		const k = 1 / own.wave;
		const first = sin( t.mul( rate ).add( dot( p, vec3( 0.71 * k, 0.45 * k, 0.54 * k ) ) ).mul( TAU ) );
		const second = sin( t.mul( rate.mul( 1.37 ) ).add( dot( p, vec3( - 0.48 * k, 0.62 * k, 0.62 * k ) ) ).add( I.seed.mul( 3.1 ) ).mul( TAU ) );
		return one.mul( first ).add( two.mul( second ).mul( 0.6 ) ).mul( size );

	};

	mat.positionNode = Fn( () => {

		normalLocal.assign( I.turn( normalGeometry ) );
		// the model's point, widened with the distance (a thin kind); a shoot past its share is not
		// drawn: its vertices collapse to one point, without the swell's work
		const p = positionGeometry.toVar();
		const keep = float( 1 ).toVar();
		const tall = restShape( p, o );
		// its normal by the stretch's inverse transpose, as the stretch tilts its sides
		if ( tall ) normalLocal.assign( I.turn( normalize( vec3( normalGeometry.x, normalGeometry.y.div( tall ), normalGeometry.z ) ) ) );
		if ( o.thin ) {

			const footprint = distance( cameraPosition, I.foot ).mul( S.pixelAngle );
			const widen = max( footprint.mul( MIN_PIXELS ).div( I.scale.mul( o.thin ) ), 1 ).toVar();
			keep.assign( step( I.seed, float( 1 ).div( widen ) ) );
			p.addAssign( aSide.mul( widen.sub( 1 ) ) );

		}
		if ( o.lod ) {

			// a kind with two levels (FloorLife.ts): each mesh draws the instances of its own level,
			// the near one while the colony spans more than its kind's pixels on screen (LOD_PIXELS
			// unless the kind sets its own); a kind with a third the farthest while it spans fewer than
			// its `farthest` pixels
			const size = I.scale.mul( o.lod.extent ).div( distance( cameraPosition, I.foot ).mul( S.pixelAngle ) );
			const far = step( size, o.lod.pixels );
			const level = attribute( 'aLod', 'float' );
			if ( o.lod.farthest === undefined ) keep.mulAssign( select( level.greaterThan( 0.5 ), far, float( 1 ).sub( far ) ) );
			else keep.mulAssign( step( abs( level.sub( far.add( step( size, o.lod.farthest ) ) ) ), 0.5 ) );

		}
		const now = vec3( 0 ).toVar(), before = vec3( 0 ).toVar();
		If( keep.greaterThan( 0.5 ), () => {

			const at = I.at( p ).toVar();
			const W = o.sway;
			if ( ! W ) {

				now.assign( at );
				if ( TEMPORAL ) before.assign( at );
				return;

			}
			// the water at the point's height over the colony (built here, with the shader: the sea's
			// waves are attached after the world is made), as the point at the arc length s follows it,
			// `lag` seconds a metre late: each cascade's excursion and its rate a phase omega tau back
			const flow = o.waveMaps.flowAt( I.foot.xz, at.y, W.least );
			const s = aData.x.mul( I.scale ).toVar();
			const tau = s.mul( W.lag ).toVar();
			let e: V2 = vec2( 0 ), rate: V2 = vec2( 0 ), speed: V2 = vec2( 0 );
			for ( const f of flow ) {

				const back = f.omega.mul( tau ), cb = cos( back ), sb = sin( back );
				e = e.add( f.excursion.mul( cb ).sub( f.velocity.div( f.omega ).mul( sb ) ) );
				rate = rate.add( f.velocity.mul( cb ).add( f.excursion.mul( f.omega ).mul( sb ) ) );
				speed = speed.add( f.velocity );

			}
			const cap = min( float( 1 ), float( MAX_EXCURSION ).div( max( length( e ), 1e-6 ) ) ).toVar();
			const lagged = e.mul( cap ).toVar(), moving = rate.mul( cap ).toVar();
			// the flutter: its size (m), grown from the holdfast as the bend is and faded out where it
			// is under half a pixel (a far meadow's leaves are under one)
			const own = W.flutter, s2 = s.mul( s );
			const footprint = distance( cameraPosition, I.foot ).mul( S.pixelAngle );
			const size = length( speed ).mul( own.gain ).add( own.amplitude ).mul( s2.div( s2.add( W.stiffness ** 2 ) ) )
				.mul( smoothstep( 0.5, 2, float( own.amplitude ).div( footprint ) ) ).toVar();
			const face = I.turn( normalGeometry ).toVar();
			now.assign( bent( at, lagged, s, W, flutterAt( own, S.time, s, p, face, size ) ) );
			if ( TEMPORAL ) before.assign( bent( at, lagged.sub( moving.mul( S.time.sub( S.previousTime ) ) ), s, W, flutterAt( own, S.previousTime, s, p, face, size ) ) );

		} );
		if ( TEMPORAL ) positionPrevious.assign( before );
		return now;

	} )();
	if ( TEMPORAL ) mat.userData.previousPosition = true;

	// a canopy: how far its leaves are resolved, and its plane's height (world y), per instance
	const resolved = o.canopy ? varying( smoothstep( CANOPY_PIXELS[ 0 ], CANOPY_PIXELS[ 1 ], I.scale.mul( o.canopy.leaf ).div( distance( cameraPosition, I.foot ).mul( S.pixelAngle ) ) ) ) : undefined;
	const canopyHeight = o.canopy ? varying( I.foot.y.add( I.turn( vec3( 0, o.canopy.height, 0 ) ).y.mul( I.scale ) ) ) : undefined;
	const { seed, morph, scale } = I.paint;
	const surface = o.paint( aData, part, positionGeometry, pick( o.palette.main, morph ), pick( o.palette.tip, morph ), seed, scale, resolved );
	mat.colorNode = surface.color;
	mat.roughnessNode = surface.rough;
	mat.metalnessNode = float( 0 );
	if ( surface.height ) mat.normalNode = reliefNormal( surface.height );

	// (the swimmers' shadows fall on the plants as on the floor under them: a turtle over the
	// seagrass or a school over a coral shades the leaves and the branches it covers)
	const light = underwaterLight( o.shared, o.waveMaps, { specular: TISSUE_UNDER_WATER, causticsHeight: canopyHeight && resolved ? mix( canopyHeight, positionWorld.y, resolved ) : undefined } );
	// the model's own shade, baked: the sky's share for the ambient, the sun's for the key
	const baked = o.baked ? attribute( 'aLight', 'vec2' ) : null;
	const ao = baked && surface.ao ? baked.x.mul( surface.ao ) : baked?.x ?? surface.ao;
	if ( ao ) mat.aoNode = ao;
	( mat as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new UnderwaterLightingModel( light, { terminator: false, keyShade: baked ? baked.y : undefined, translucency: o.translucency } );
	mat.userData.refractedSolarReceiver = true;
	receiveScreenAO( mat );
	// (the floor's life, lit by the refracted sun, takes no screen-space shadow: the march skips it)
	readsNoScreenShadow( mat );
	writeMeter( mat );
	return mat;

}

// ------------------------------------------------------------------ painters

/** The tape seagrass: the morph's green, paler at the sheath, browner toward the old leaves' tips,
 * where epiphytes settle. */
export const seagrassPaint = ( rough: number ): FloorPainter => ( aData, _part, _p, main, tip, seed ) => {

	const t = aData.w, leaf = aData.z;
	const old = smoothstep( 0.35, 0.9, fract( leaf.add( seed ) ) );
	let col: V3 = mix( main, main.mul( 1.15 ), leaf );
	col = mix( col, tip, smoothstep( 0.55, 1, t ).mul( old ) );
	col = mix( c( 0x8a8c5e ), col, smoothstep( 0.0, 0.08, t ) );
	return { color: col, rough: float( rough ) };

};

/** A table Acropora: a dark solid plate, each colony its own shade of the morph's colour, in faint
 * patches and growth bands (TABLE_PAINT), paler only along its thin growing rim, and there only on
 * the arcs that grow; its underside and its stalk in its own shade. */
export const tablePaint = ( rough: number ): FloorPainter => ( aData, part, p, main, tip, seed, scale ) => {

	const T = TABLE_PAINT, w = aData.w, flat = vec2( p.x, p.z );
	const q = flat.mul( scale.mul( T.patches ) ).add( vec2( seed.mul( 31.7 ), seed.mul( 17.3 ) ) );
	const patches = mix( float( 0.5 ), vnoise( q ), smoothstep( 1.2, 0.4, length( fwidth( q ) ) ) );
	const g = w.mul( scale.mul( T.bands ) ).add( seed.mul( 3.7 ) );
	const bands = mix( float( 0.5 ), smoothstep( 0.2, 0.8, abs( fract( g ).sub( 0.5 ) ).mul( 2 ) ), smoothstep( 0.6, 0.3, fwidth( g ) ) );
	const tone = mix( float( T.tone[ 0 ] ), float( T.tone[ 1 ] ), fract( seed.mul( 57.3 ) ) );
	let col: V3 = main.mul( tone ).mul( mix( float( T.mottle[ 0 ] ), float( T.mottle[ 1 ] ), patches ) ).mul( mix( float( T.band[ 0 ] ), float( T.band[ 1 ] ), bands ) );
	// the rim's growing arcs: a noise round the plate, read along its direction from the stalk
	const round = flat.div( max( length( flat ), 1e-4 ) ).mul( T.arcs ).add( vec2( seed.mul( 9.1 ), seed.mul( 5.3 ) ) );
	const growing = smoothstep( T.arc[ 0 ], T.arc[ 1 ], vnoise( round ) );
	col = mix( col, tip, smoothstep( T.rim[ 0 ], T.rim[ 1 ], w ).mul( growing ).mul( T.pale ) );
	col = select( isPart( part, FLOOR_PART.PLATE ).and( aData.z.lessThan( 0.5 ) ), main.mul( T.under ), col );
	col = select( isPart( part, FLOOR_PART.STALK ), main.mul( T.stalk ), col );
	return { color: col, rough: float( rough ) };

};

/** A branching Acropora's thicket: its canopy the shade between the branches, darker in its hollows
 * and toward its edge, stippled with the tips of the branches too small to draw (THICKET_PAINT); a
 * branch the morph's colour, darker at its foot in the canopy, paler at its tip, each a little
 * lighter or darker than the next. */
export const thicketPaint = ( rough: number ): FloorPainter => ( aData, part, p, main, tip, seed, scale ) => {

	const T = THICKET_PAINT, w = aData.w, m = vec2( p.x, p.z ).mul( scale );
	// a tip in each cell of a lattice, of its own size, at a jittered place
	const dots = ( b: V2 ): F => {

		const i = floor( b ), at = vec2( hash21( i ), hash21( i.add( 17.3 ) ) ).mul( 0.5 ).add( 0.25 );
		const r = hash21( i.add( 31.1 ) ).mul( T.dot[ 1 ] - T.dot[ 0 ] ).add( T.dot[ 0 ] );
		return float( 1 ).sub( smoothstep( r.mul( 0.6 ), r, length( fract( b ).sub( at ) ) ) );

	};
	// two lattices, one turned against the other, so that neither's rows show
	const a = m.mul( T.tips[ 0 ] ).add( vec2( seed.mul( 41.3 ), seed.mul( 23.9 ) ) );
	const b = vec2( m.x.mul( 0.8 ).sub( m.y.mul( 0.6 ) ), m.x.mul( 0.6 ).add( m.y.mul( 0.8 ) ) ).mul( T.tips[ 1 ] ).add( vec2( seed.mul( 13.7 ), seed.mul( 67.1 ) ) );
	// (faded to the tips' mean share where a cell is under a pixel)
	const tips = mix( float( T.mean ), max( dots( a ), dots( b ) ), smoothstep( 1.2, 0.4, length( fwidth( b ) ) ) );
	const canopy = mix( main.mul( mix( float( T.shade[ 0 ] ), float( T.shade[ 1 ] ), w ) ), mix( main, tip, T.pale ), tips );
	const branch = mix( main.mul( mix( float( T.foot ), float( 1 ), smoothstep( 0, 0.4, w ) ) ), tip, smoothstep( T.tipFrom, 1, w ).mul( T.tipPale ) ).mul( aData.z.mul( 0.3 ).add( 0.85 ) );
	const isBranch = isPart( part, FLOOR_PART.BRANCH );
	return { color: select( isBranch, branch, canopy ), rough: float( rough ), ao: select( isBranch, float( 1 ), mix( float( T.open[ 0 ] ), float( T.open[ 1 ] ), w ) ) };

};

/** A sea cucumber: black, speckled with its papillae, browner on its sole. */
export const seaCucumberPaint = ( rough: number ): FloorPainter => ( _aData, _part, p, main, tip ) => {

	const papillae = smoothstep( 0.62, 0.8, vnoise( vec2( p.x.mul( 120 ), p.z.add( p.y ).mul( 120 ) ) ) );
	let col: V3 = main.mul( papillae.mul( 0.6 ).add( 1 ) );
	col = mix( col, tip, smoothstep( 0.03, 0.012, p.y ) );
	return { color: col, rough: float( rough ) };

};

/** A sea star: the morph's colour, each arm a little lighter or darker than the next, mottled with
 * its second colour (faded to the mottle's mean where a spot is under a pixel); a horned star's
 * horns are its second colour whole (`horned`), and its body is not mottled. */
export const seaStarPaint = ( rough: number, horned: boolean ): FloorPainter => ( aData, part, p, main, tip, seed ) => {

	const q = vec2( p.x, p.z ).mul( STAR_PAINT.spots ).add( seed.mul( 29.3 ) ).toVar();
	const spots = mix( float( STAR_PAINT.mean ), smoothstep( STAR_PAINT.level[ 0 ], STAR_PAINT.level[ 1 ], vnoise( q ) ), smoothstep( 1.2, 0.4, length( fwidth( q ) ) ) );
	const body = main.mul( aData.z.mul( 0.2 ).add( 0.9 ) );
	const col = horned ? mix( mix( body, body.mul( 0.8 ), spots ), tip, onPart( part, FLOOR_PART.HORN ) ) : mix( body, tip, spots.mul( 0.7 ) );
	return { color: col, rough: float( rough ) };

};

/** A giant clam: the mantle the morph's colour, spotted with its second colour and banded with
 * it along the rim, the incurrent slit a dark line along the midline of one half, the siphon paler
 * round its dark opening; the shell an encrusted grey-cream, banded by its growth (`shell`: its
 * colours, one picked per clam, its coralline crusts' and its roughness). */
export const giantClamPaint = ( rough: number, shell: { colours: readonly number[]; crust: number; rough: number } ): FloorPainter => ( aData, part, p, main, tip, seed ) => {

	const C = CLAM_PAINT;
	const q = vec2( p.x, p.z ).mul( C.spots ).add( seed.mul( 53.1 ) ).toVar();
	const spots = mix( float( C.mean ), smoothstep( C.level[ 0 ], C.level[ 1 ], vnoise( q ) ), smoothstep( C.fade[ 1 ], C.fade[ 0 ], length( fwidth( q ) ) ) );
	let mantle: V3 = mix( main, tip, max( spots.mul( 0.85 ), smoothstep( C.band[ 0 ], C.band[ 1 ], aData.w ) ) );
	const along = p.x.negate().div( CLAM.length / 2 );
	const slit = smoothstep( C.slit, C.slit * 0.4, abs( p.z ) ).mul( step( C.slitAlong[ 0 ], along ) ).mul( step( along, C.slitAlong[ 1 ] ) );
	mantle = mix( mantle, main.mul( 0.25 ), slit.mul( smoothstep( 1, 0.4, fwidth( p.z ).div( C.slit ) ) ) );
	const siphon = mix( mix( main, c( 0xb4ac94 ), 0.45 ), c( 0x161410 ), smoothstep( 0.85, 0.95, aData.w ) );
	// the shell
	const g = aData.w.mul( C.growth );
	const growth = mix( float( 0.5 ), smoothstep( 0.3, 0.7, fract( g ) ), smoothstep( 0.6, 0.3, fwidth( g ) ) );
	const r = vec2( p.x.add( p.y ), p.z.sub( p.y ) ).mul( C.crust ).add( seed.mul( 17.3 ) ).toVar();
	const crust = mix( float( C.crustMean ), smoothstep( C.crustLevel[ 0 ], C.crustLevel[ 1 ], vnoise( r ) ), smoothstep( C.fade[ 1 ], C.fade[ 0 ], length( fwidth( r ) ) ) );
	const which = floor( seed.mul( shell.colours.length ) );
	const shellColour = mix( pick( shell.colours, which ), c( shell.crust ), crust.mul( 0.7 ) ).mul( growth.mul( 0.15 ).add( 0.85 ) );
	const isShell = onPart( part, FLOOR_PART.SHELL );
	return { color: mix( mix( mantle, siphon, onPart( part, FLOOR_PART.SIPHON ) ), shellColour, isShell ), rough: mix( float( rough ), float( shell.rough ), isShell ) };

};

// Sargassum (`sargassumPaint`): the share of the way up the plant from which a leaf turns golden and
// at which it is whole; the leaves' mottle, its cells a metre and the range of its shade, which
// breaks a card of the far level into the leaves it stands for.
const WEED_PAINT = { gold: [ 0.45, 0.95 ], mottle: 45, shade: [ 0.62, 1.08 ] } as const;

/** Sargassum: the morph's olive brown, golden on its young upper laterals (WEED_PAINT), the axes
 * darker, the air bladders paler, each leaf its own shade and mottled, the mottle faded to its mean
 * where a cell is under a pixel and the shade to about its mean (the leaf's random number at its
 * mean of 1/2) where the leaves are not resolved (`canopy`). */
export const sargassumPaint = ( rough: number ): FloorPainter => ( aData, part, p, main, tip, _seed, scale, resolved ) => {

	const W = WEED_PAINT;
	const own = resolved ? mix( float( 0.5 ), aData.z, resolved ) : aData.z;
	const q = vec2( p.x.add( p.y.mul( 0.7 ) ), p.z.sub( p.y.mul( 0.7 ) ) ).mul( scale.mul( W.mottle ) ).toVar();
	const mottle = mix( float( 0.5 ), vnoise( q ), smoothstep( 1.2, 0.4, length( fwidth( q ) ) ) );
	let col: V3 = mix( main, tip, smoothstep( W.gold[ 0 ], W.gold[ 1 ], aData.w ).mul( 0.75 ).add( own.mul( 0.25 ) ) );
	col = col.mul( own.mul( 0.25 ).add( 0.88 ) ).mul( mix( float( W.shade[ 0 ] ), float( W.shade[ 1 ] ), mottle ) );
	col = select( isPart( part, FLOOR_PART.STIPE ), main.mul( 0.7 ), col );
	col = select( isPart( part, FLOOR_PART.BLADDER ), tip.mul( 1.1 ), col );
	return { color: col, rough: float( rough ) };

};
