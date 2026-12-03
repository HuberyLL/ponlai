import * as THREE from 'three/webgpu';
import {
	Fn, If, attribute, float, vec2, vec3, color, sin, cos, mix, smoothstep, floor, fract, abs, select, dot, max, min,
	cross, fwidth, positionGeometry, normalGeometry, normalLocal, positionPrevious, cameraPosition, distance, exp, step, length, pow,
	normalize, sqrt, sign, dFdx, dFdy, positionView, normalView, positionWorld, mx_noise_float, varying,
} from 'three/tsl';
import { type Shared, type WaveMaps, receiveScreenAO, underwaterLight, UnderwaterLightingModel, TEMPORAL, writeMeter } from '../../render/index.ts';
import { CLAM, FLOOR_PART } from './FloorGeometry.ts';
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
// The instances carry iPlace ( x, y, z, scale ), iTurn (a unit quaternion: the model's up onto the
// surface it grows on, and its own heading) and iVary ( a random number, the morph, the plate's
// tier, the kind's stiffness length in metres ). The vertex stage:
//   - gives a colony its own outline (`warp`, a share): the model is stretched round its axis by
//     1 + warp ( 0.6 sin( 2 a + phi1 ) + 0.4 sin( 3 a + phi2 ) ) at the angle a of a point round
//     it, the phases from the colony's random number (FloorLife.ts `tiers` reads the same outline)
//   - gives a colony its own height (`tall`, a share): the model's height is scaled by
//     1 + tall ( 2 r - 1 ), r the fraction of its random number times TALL_PHASE, and its normals by
//     the inverse transpose, so one dome is a low helmet and the next a tall one
//   - raises a plate to its tier (`lift`: the stalk's height at scale 1, m): the parts over the
//     stalk rise by iVary.z (at scale 1, m) and the stalk stretches to meet them (FloorLife.ts
//     `tiers`)
//   - draws a kind of the small life only within its `reach` of the camera (m): past it every vertex
//     collapses to one point, as a dropped shoot's does
//   - widens a thin blade seen from far (`thin`: the blade's full width at scale 1, m): where the
//     blade is narrower than MIN_PIXELS times the pixel's footprint at the instance, by the ratio,
//     and keeps only that share of the shoots (by their random number), so the meadow keeps its
//     coverage as it recedes instead of breaking into flickering sub-pixel blades (the meadow's
//     grass does the same: world/Grass.ts). The footprint is `pixelAngle` (the view's angle per
//     pixel) times the distance. A dropped shoot collapses to a point before the swell's work.
//   - moves the free parts with the water: under a swell the water near the bed moves back and forth
//     along the swell's heading, its excursion that of linear wave theory, a / sinh( k h ) for a
//     surface amplitude a, wavenumber k at the depth h and the swell's peak frequency (the orbit
//     flattens to a line at the bed; a long swell reaches the bed of the shelf almost whole). The
//     amplitude is the open sea's times the share the surface keeps there (WaveMaps.swellShare:
//     the shallows and the island's lee), so the bed moves with the sea seen over it. A
//     flexible blade goes with the water, its base held: the displacement at an arc length s from the
//     holdfast is the excursion times s^2 / ( s^2 + l^2 ), l the kind's stiffness length (iVary.w),
//     at most 0.7 s, and the point sinks by the displacement's square over twice s, so the blade
//     keeps about its length. The phase runs with the wave, omega t - k x, so the meadow sways in
//     travelling bands; a smaller beat across it is the turbulence of the flow round the plants.
//     FloorLife.ts sets the swell's terms from the sea's spectrum each frame.
// Under the temporal modes the previous position is the same at the previous scene time.
//
// It is lit as everything under the water is (Underwater.ts), its specular at living tissue's share
// under the water (TISSUE_UNDER_WATER), and receives the refracted sun's
// shadow (`refractedSolarReceiver`: RefractedSun.ts bindTerrain), so a reef in the cliff's shadow
// is in shade; it casts into neither map (its sway would not follow there). A kind with its own
// shade baked (`baked`: a model's aLight, FloorGeometry.ts `bakeShade`) shades itself with it: the
// share of the sky a point sees occludes its ambient (`aoNode`), the share of the sun's cone its key
// light (the lighting model's `keyShade`), so a coral thicket's interior lies in its branches' shade,
// which the shadow map, far coarser than a branch, cannot draw. A painter may add a relief finer than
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

/** What the swell does at the bed, set each frame (FloorLife.ts). */
export interface FloorSwell {
	// the travel direction ( x, z ) and the peak angular frequency (rad/s)
	wave: THREE.UniformNode<'vec3', THREE.Vector3>;
	// the surface amplitude (m): a regular wave's of the same energy, the significant height over
	// twice the square root of two
	amplitude: THREE.UniformNode<'float', number>;
	time: THREE.UniformNode<'float', number>;
	previousTime: THREE.UniformNode<'float', number>;
	// the view's angle per pixel (rad)
	pixelAngle: THREE.UniformNode<'float', number>;
}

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
const MIN_PIXELS = 2;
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
// The massive Porites' lumps (`poritesPaint`): the relief is a billowed noise, the sum of | n | over
// three octaves of a 3D gradient noise n (MaterialX's Perlin noise; `octaves`: each one's cells a
// metre over `size`, and its weight). The zero set of each octave is a web of meandering lines over
// the surface, so each makes rounded lumps run together into ridges between narrow furrows, and the
// three together lumps of many sizes, broad hummocks under them and small knobs on them, as on a
// massive Porites; their valleys fill one another's, so no web of grooves shows whole. The lumps keep
// their size in metres on any colony, as a large colony's are about a small one's. `soft`: each
// furrow's floor is rounded over | n | < soft; `height`: the relief's height (m) per unit of the sum.
// `cavity`: the sum over which a point is open (from none at the first to all at the second; the
// third, the open share's mean): the valleys are darker and let in less of the ambient. Each octave
// fades out where its cells are under a few pixels (`fade`: a cell's footprint on the screen, in
// cells per pixel, at full and at none), toward its mean over the surface (`mean`, of the rounded
// | n |; it and the open share's mean measured over a million points of an improved Perlin noise), so
// the relief does not shimmer when a colony is small on screen. The colour's patches and grain are
// the same noise at `patches` and `grain` times the lumps' frequency.
const LUMPS = { size: 7, octaves: [ [ 0.5, 0.8 ], [ 1, 1 ], [ 2.6, 0.35 ] ], soft: 0.06, height: 0.04, cavity: [ 0.25, 0.55, 0.64 ], fade: [ 0.1, 0.3 ], mean: 0.228, patches: 0.12, grain: 5 } as const;
// the band round a massive coral's foot where its tissue has died back (m over the floor: all of it
// below the first, none above the second), as a colony's lower margin does where the sand scours it
const PORITES_FOOT = [ 0.02, 0.1 ] as const;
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

// the brush's means over a cell (`coralPaint`): the share of a tip's pale, and the shade
const BRUSH_MEAN = [ 0.063, 0.882 ] as const;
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

/** The material of a kind drawn from instances (FloorLife.ts). */
export function makeFloorMaterial( o: { name: string; palette: FloorPalette; paint: FloorPainter; thin?: number; doubleSided?: boolean; canopy?: { height: number; leaf: number }; lod?: { extent: number; pixels: number }; baked?: boolean; warp?: number; tall?: number; lift?: number; reach?: number; shared: Shared; waveMaps: WaveMaps; swell: FloorSwell } ): THREE.MeshStandardNodeMaterial {

	const mat = new THREE.MeshStandardNodeMaterial();
	mat.name = o.name;
	if ( o.doubleSided ) mat.side = THREE.DoubleSide;
	const aData = attribute( 'aData', 'vec4' ), aSide = attribute( 'aSide', 'vec3' );
	const place = attribute( 'iPlace', 'vec4' ), turn = attribute( 'iTurn', 'vec4' ), vary = attribute( 'iVary', 'vec4' );
	const part = floor( aData.y.add( 0.01 ) );
	const S = o.swell;

	// the swell's terms at this vertex that do not change with the time: the wavenumber and the
	// reach of the water's excursion at the point's arc length
	const reachOf = ( share: F ) => {

		const omega = S.wave.z;
		const h = max( o.shared.waterLevel.sub( place.y ), 0.3 );
		// the wavenumber at this depth: Guo's explicit form of omega^2 = g k tanh( k h ) (2002, within
		// 0.75 per cent)
		const x = omega.mul( h.div( 9.81 ).sqrt() );
		const kh = x.mul( x ).mul( pow( float( 1 ).sub( exp( pow( x, 2.5 ).negate() ) ), - 0.4 ) ).toVar();
		const excursion = min( S.amplitude.mul( share ).mul( 2 ).div( exp( kh ).sub( exp( kh.negate() ) ) ), MAX_EXCURSION );
		const s = aData.x.mul( place.w );
		const l = vary.w;
		const reach = min( excursion.mul( s.mul( s ) ).div( s.mul( s ).add( l.mul( l ) ) ), s.mul( 0.7 ) );
		return { k: kh.div( h ).toVar(), reach: reach.toVar(), s: max( s, 0.05 ).toVar() };

	};
	// placed in the world at scene time t, swayed by the swell
	const placed = ( at: V3, t: F, w: { k: F; reach: F; s: F } ): V3 => {

		const dir = S.wave.xy, omega = S.wave.z;
		const phase = omega.mul( t ).sub( w.k.mul( dot( place.xz, dir ) ) ).add( vary.x.mul( 0.8 ) );
		const along = w.reach.mul( sin( phase ) );
		const across = w.reach.mul( 0.18 ).mul( sin( omega.mul( t ).mul( 1.73 ).add( vary.x.mul( 13 ) ).add( w.s.mul( 4 ) ) ) );
		const shift = vec3( dir.x.mul( along ).sub( dir.y.mul( across ) ), along.mul( along ).add( across.mul( across ) ).div( w.s.mul( 2 ) ).negate(), dir.y.mul( along ).add( dir.x.mul( across ) ) );
		return at.add( shift );

	};

	mat.positionNode = Fn( () => {

		normalLocal.assign( rotateQ( turn, normalGeometry ) );
		// the model's point, widened with the distance (a thin kind); a shoot past its share is not
		// drawn: its vertices collapse to one point, without the swell's work
		const p = positionGeometry.toVar();
		const keep = float( 1 ).toVar();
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

			// its normal by the stretch's inverse transpose, as the stretch tilts its sides
			const tall = fract( vary.x.mul( TALL_PHASE ) ).mul( 2 ).sub( 1 ).mul( o.tall ).add( 1 );
			p.assign( vec3( p.x, p.y.mul( tall ), p.z ) );
			normalLocal.assign( rotateQ( turn, normalize( vec3( normalGeometry.x, normalGeometry.y.div( tall ), normalGeometry.z ) ) ) );

		}
		if ( o.lift ) {

			const lift = vary.z;
			p.assign( vec3( p.x, select( isPart( part, FLOOR_PART.STALK ), p.y.mul( lift.div( o.lift ).add( 1 ) ), p.y.add( lift ) ), p.z ) );

		}
		if ( o.thin ) {

			const footprint = distance( cameraPosition, place.xyz ).mul( S.pixelAngle );
			const widen = max( footprint.mul( MIN_PIXELS ).div( place.w.mul( o.thin ) ), 1 ).toVar();
			keep.assign( step( vary.x, float( 1 ).div( widen ) ) );
			p.addAssign( aSide.mul( widen.sub( 1 ) ) );

		}
		if ( o.lod ) {

			// a kind with two levels (FloorLife.ts): each mesh draws the instances of its own level,
			// the near one while the colony spans more than its kind's pixels on screen (LOD_PIXELS
			// unless the kind sets its own)
			const size = place.w.mul( o.lod.extent ).div( distance( cameraPosition, place.xyz ).mul( S.pixelAngle ) );
			const far = step( size, o.lod.pixels );
			keep.mulAssign( select( attribute( 'aLod', 'float' ).greaterThan( 0.5 ), far, float( 1 ).sub( far ) ) );

		}
		// the small life (`reach`, m): drawn only within its reach of the camera
		if ( o.reach ) keep.mulAssign( step( distance( cameraPosition, place.xyz ), float( o.reach ) ) );
		const now = vec3( 0 ).toVar(), before = vec3( 0 ).toVar();
		If( keep.greaterThan( 0.5 ), () => {

			// built here, with the shader: the sea's waves are attached after the world is made
			const w = reachOf( o.waveMaps.swellShare( place.xz ) );
			const at = rotateQ( turn, p.mul( place.w ) ).add( place.xyz ).toVar();
			now.assign( placed( at, S.time, w ) );
			if ( TEMPORAL ) before.assign( placed( at, S.previousTime, w ) );

		} );
		if ( TEMPORAL ) positionPrevious.assign( before );
		return now;

	} )();
	if ( TEMPORAL ) mat.userData.previousPosition = true;

	// a canopy: how far its leaves are resolved, and its plane's height (world y), per instance
	const resolved = o.canopy ? varying( smoothstep( CANOPY_PIXELS[ 0 ], CANOPY_PIXELS[ 1 ], place.w.mul( o.canopy.leaf ).div( distance( cameraPosition, place.xyz ).mul( S.pixelAngle ) ) ) ) : undefined;
	const canopyHeight = o.canopy ? varying( place.y.add( rotateQ( turn, vec3( 0, o.canopy.height, 0 ) ).y.mul( place.w ) ) ) : undefined;
	const seed = vary.x, morph = vary.y;
	const surface = o.paint( aData, part, positionGeometry, pick( o.palette.main, morph ), pick( o.palette.tip, morph ), seed, place.w, resolved );
	mat.colorNode = surface.color;
	mat.roughnessNode = surface.rough;
	mat.metalnessNode = float( 0 );
	if ( surface.height ) mat.normalNode = reliefNormal( surface.height );

	// (the swimmers' shadows fall on the floor under the plants; on the plants themselves they cost
	// a test per pixel of the reef for a shade little seen among their own shading)
	const light = underwaterLight( o.shared, o.waveMaps, { specular: TISSUE_UNDER_WATER, swimmerShadows: false, causticsHeight: canopyHeight && resolved ? mix( canopyHeight, positionWorld.y, resolved ) : undefined } );
	// the model's own shade, baked: the sky's share for the ambient, the sun's for the key
	const baked = o.baked ? attribute( 'aLight', 'vec2' ) : null;
	const ao = baked && surface.ao ? baked.x.mul( surface.ao ) : baked?.x ?? surface.ao;
	if ( ao ) mat.aoNode = ao;
	( mat as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new UnderwaterLightingModel( light, { terminator: false, keyShade: baked ? baked.y : undefined } );
	mat.userData.refractedSolarReceiver = true;
	receiveScreenAO( mat );
	writeMeter( mat );
	return mat;

}

// ------------------------------------------------------------------ painters

/** A seagrass: the morph's green, paler at the sheath, browner toward the old leaves' tips, where
 * epiphytes settle. */
export const seagrassPaint = ( rough: number ): FloorPainter => ( aData, _part, _p, main, tip, seed ) => {

	const t = aData.w, leaf = aData.z;
	const old = smoothstep( 0.35, 0.9, fract( leaf.add( seed ) ) );
	let col: V3 = mix( main, main.mul( 1.15 ), leaf );
	col = mix( col, tip, smoothstep( 0.55, 1, t ).mul( old ) );
	col = mix( c( 0xa4a277 ), col, smoothstep( 0.0, 0.08, t ) );
	return { color: col, rough: float( rough ) };

};

/** A stony coral: the morph's colour over fine corallites, paler toward the rims or tips, each
 * branch a little lighter or darker than the next; a plate's top a brush of branchlets (`brush`: their
 * count per metre). */
export const coralPaint = ( rough: number, cells: number, tipFrom: number, brush = 0 ): FloorPainter => ( aData, part, p, main, tip ) => {

	const q = vec2( p.x.add( p.y.mul( 0.7 ) ), p.z.sub( p.y.mul( 0.5 ) ) ).mul( cells );
	// the corallites fade to their mean where a cell is smaller than about a pixel, so that a colony
	// seen from far does not shimmer with noise the screen cannot hold
	const fine = smoothstep( 1.2, 0.4, length( fwidth( q ) ) );
	const cell = mix( float( 0.5 ), vnoise( q ), fine ), pit = mix( float( 0.15 ), smoothstep( 0.55, 0.8, vnoise( q.mul( 2.3 ).add( 7.1 ) ) ), fine );
	let col: V3 = main.mul( cell.mul( 0.45 ).add( 0.75 ) ).mul( float( 1 ).sub( pit.mul( 0.3 ) ) );
	// a branch's shade by its own random number (aData.z), as neighbouring branches of one colony
	// differ a little in their growth and their cover
	col = select( isPart( part, FLOOR_PART.BRANCH ), col.mul( aData.z.mul( 0.24 ).add( 0.88 ) ), col );
	col = mix( col, tip, smoothstep( tipFrom, 1, aData.w ) );
	if ( brush ) {

		// a table's top is a brush of short upright branchlets: in each cell of a grid one, at a
		// jittered place, its tip paler, the gaps between them in their shade; faded to their mean
		// where a cell is under a pixel, as the corallites are
		const b = p.xz.mul( brush ), i = floor( b );
		const at = vec2( hash21( i ), hash21( i.add( 17.3 ) ) ).mul( 0.4 ).add( 0.3 );
		const d = length( fract( b ).sub( at ) );
		const near = smoothstep( 1.2, 0.4, length( fwidth( b ) ) );
		const pale = mix( float( BRUSH_MEAN[ 0 ] ), smoothstep( 0.18, 0.1, d ), near );
		const shade = mix( float( BRUSH_MEAN[ 1 ] ), mix( float( 1 ), float( 0.82 ), smoothstep( 0.15, 0.5, d ) ), near );
		const top = isPart( part, FLOOR_PART.PLATE ).and( aData.z.greaterThan( 0.5 ) );
		col = select( top, mix( col, tip, pale.mul( 0.3 ) ).mul( shade ), col );

	}
	// a plate's underside lies in its own shade and grows less
	col = select( isPart( part, FLOOR_PART.PLATE ).and( aData.z.lessThan( 0.5 ) ), col.mul( 0.72 ), col );
	col = select( isPart( part, FLOOR_PART.STALK ), main.mul( 0.8 ), col );
	return { color: col, rough: float( rough ) };

};

/** A massive Porites: its morph's colour in broad patches over a fine grain, under a relief of lumps
 * run together into ridges between narrow furrows (LUMPS), the valleys darker and shut from the
 * ambient, the dome's top a little paler; round its foot a band where the tissue has died back, grown
 * over with a dead colony's turf (`base`: its colour, the palette's dead morph; PORITES_FOOT). */
export const poritesPaint = ( rough: number, base: number ): FloorPainter => ( aData, _part, p, main, tip, seed, scale ) => {

	const L = LUMPS;
	// the lumps' cells, at their size in metres, shifted by the colony's random number so that no
	// two colonies share their pattern
	const cellsAt = ( at: V3 ) => at.mul( scale.mul( L.size ) ).add( vec3( seed.mul( 61.7 ), seed.mul( 37.3 ), seed.mul( 83.9 ) ) );
	const q = cellsAt( p ).toVar();
	const cells = length( fwidth( q ) ).toVar();
	const shown = ( k: number ) => smoothstep( L.fade[ 1 ], L.fade[ 0 ], cells.mul( k ) );
	// the relief and the colour's grain (zero on the mean), each octave evaluated only where it shows:
	// a far colony's few pixels take its mean without the noise
	const detail = Fn( () => {

		const relief = float( 0 ).toVar(), grain = float( 0 ).toVar();
		L.octaves.forEach( ( [ f, w ], i ) => {

			const s = shown( f ).toVar();
			relief.addAssign( L.mean * w );
			If( s.greaterThan( 0 ), () => {

				const n = mx_noise_float( q.mul( f ).add( i * 7.3 ) );
				relief.addAssign( sqrt( n.mul( n ).add( L.soft * L.soft ) ).sub( L.mean ).mul( s.mul( w ) ) );

			} );

		} );
		const s = shown( L.grain ).toVar();
		If( s.greaterThan( 0 ), () => {

			grain.assign( mx_noise_float( q.mul( L.grain ).add( 11.9 ) ).mul( s ) );

		} );
		return vec2( relief, grain );

	} )().toVar();
	const relief = detail.x;
	const open = mix( float( L.cavity[ 2 ] ), smoothstep( L.cavity[ 0 ], L.cavity[ 1 ], relief ), shown( 1 ) );
	// the colour's broad patches (a colony's tissue is not one shade), from the vertices: they are
	// far broader than the triangles
	const patches = varying( mx_noise_float( cellsAt( positionGeometry ).mul( L.patches ).add( 3.1 ) ) );
	const grain = detail.y;
	let col: V3 = main.mul( patches.mul( 0.25 ).add( 1 ) ).mul( grain.mul( 0.2 ).add( 1 ) );
	col = mix( col, tip, smoothstep( 0.8, 1, aData.w ).mul( 0.3 ) ).mul( open.mul( 0.15 ).add( 0.85 ) );
	col = mix( col, c( base ), smoothstep( PORITES_FOOT[ 1 ], PORITES_FOOT[ 0 ], p.y.mul( scale ) ).mul( 0.85 ) );
	return { color: col, rough: float( rough ), height: relief.mul( L.height ), ao: open.mul( 0.3 ).add( 0.7 ) };

};

// A microatoll's top (`microatollPaint`): dead from its centre out to `dead` of the way to the rim (all
// of it within the first, none past the second), grown over with the dead colony's turf, in faint
// concentric bands (`rings` across the radius, their shade between `shade`) where the rim died back
// at the low water year by year, faded to their mean where a band is under a pixel.
const MICROATOLL_TOP = { dead: [ 0.84, 0.97 ], rings: 9, shade: [ 0.8, 1.08 ] } as const;

/** A microatoll (FloorGeometry.ts `microatollGeometry`): its living rim and sides a massive Porites's
 * (`poritesPaint`), its flat top dead and grown over with turf (`dead`: its colour) in concentric
 * bands (MICROATOLL_TOP). */
export const microatollPaint = ( rough: number, dead: number ): FloorPainter => {

	const living = poritesPaint( rough, dead );
	return ( aData, part, p, main, tip, seed, scale, resolved ) => {

		const S = living( aData, part, p, main, tip, seed, scale, resolved ), T = MICROATOLL_TOP;
		const share = select( isPart( part, FLOOR_PART.PLATE ), smoothstep( T.dead[ 1 ], T.dead[ 0 ], aData.w ), float( 0 ) );
		const g = aData.w.mul( T.rings ).add( seed.mul( 3.7 ) );
		const band = mix( float( 0.5 ), smoothstep( 0.2, 0.8, abs( fract( g ).sub( 0.5 ) ).mul( 2 ) ), smoothstep( 0.6, 0.3, fwidth( g ) ) );
		const turf = c( dead ).mul( mix( float( T.shade[ 0 ] ), float( T.shade[ 1 ] ), band ) );
		return { color: mix( S.color, turf, share ), rough: S.rough, height: S.height!.mul( float( 1 ).sub( share.mul( 0.6 ) ) ), ao: S.ao };

	};

};

/** Dendronephthya: the pale stalk with its red spicules showing through, tinged with the polyps'
 * colour toward the crown; the polyps' bundles in the morph's colour, each a little lighter or darker
 * (aData.z). */
export const softCoralPaint = ( rough: number ): FloorPainter => ( aData, part, p, main, tip ) => {

	const spicules = smoothstep( 0.6, 0.85, vnoise( vec2( p.x.add( p.z ).mul( 140 ), p.y.mul( 90 ) ) ) );
	const stalk = mix( main, tip, spicules.mul( 0.45 ).add( aData.w.mul( 0.2 ) ) );
	const col = select( isPart( part, FLOOR_PART.POLYP ), tip.mul( aData.z.mul( 0.35 ).add( 0.8 ) ), stalk );
	return { color: col, rough: float( rough ) };

};

/** A gorgonian: the morph's colour, each branch a little lighter or darker (aData.z), its tips
 * paler. */
export const seaFanPaint = ( rough: number ): FloorPainter => ( aData, _part, _p, main, tip ) => ( { color: mix( main, tip, aData.w ).mul( aData.z.mul( 0.25 ).add( 0.875 ) ), rough: float( rough ) } );

/** Diadema: black, the spines faintly banded, an orange ring round the top of the test. */
export const urchinPaint = ( rough: number ): FloorPainter => ( aData, part, p, main, tip ) => {

	const band = smoothstep( 0.4, 0.6, sin( aData.w.mul( 26 ) ) ).mul( 0.25 );
	const spine = main.mul( float( 1 ).add( band ) );
	const ring = smoothstep( 0.006, 0.003, abs( length( p.xz ).sub( 0.009 ) ) ).mul( step( 0.045, p.y ) );
	const test = mix( main, tip, ring );
	return { color: select( isPart( part, FLOOR_PART.SPINE ), spine, test ), rough: float( rough ) };

};

/** A rock block of an outcrop: turf and silt over its top, the crusts of coralline algae over its
 * sides, patches of encrusting sponge low on the sides, a fine grain over all. `sponges`: their
 * colours, one picked per patch. */
export const rockPaint = ( rough: number, sponges: readonly number[] ): FloorPainter => ( aData, _part, p, main, tip, seed ) => {

	const q = vec2( p.x.add( p.y.mul( 0.6 ) ), p.z.sub( p.y.mul( 0.4 ) ) );
	const crust = smoothstep( 0.42, 0.7, vnoise( q.mul( 6 ) ) ).mul( float( 1 ).sub( aData.w.mul( 0.7 ) ) );
	const grain = vnoise( q.mul( 38 ).add( 3.3 ) );
	let col: V3 = mix( main, tip, crust ).mul( grain.mul( 0.3 ).add( 0.85 ) );
	col = mix( col, c( 0x8a8270 ), smoothstep( 0.7, 1, aData.w ).mul( 0.3 ) );
	// sponges keep to the sides and the shade under the top, where the turf does not smother them
	// (a sponge spreads as an irregular lobed sheet a hand or two across: a second octave frays it)
	const patch = q.mul( 4.5 ).add( seed.mul( 17 ) );
	const lobes = vnoise( patch ).mul( 0.65 ).add( vnoise( patch.mul( 3.1 ).add( 7.7 ) ).mul( 0.35 ) );
	const sponge = smoothstep( 0.64, 0.68, lobes ).mul( float( 1 ).sub( smoothstep( 0.2, 0.45, aData.w ) ) );
	const which = floor( hash21( floor( patch.mul( 0.5 ) ) ).mul( sponges.length ) );
	col = mix( col, pick( sponges, which ).mul( grain.mul( 0.2 ).add( 0.9 ) ), sponge );
	return { color: col, rough: float( rough ) };

};

/** Sargassum: the morph's golden brown, its young upper laterals paler, the axes darker, each leaf
 * its own shade, faded to about its mean (the leaf's random number at its mean of 1/2) where the
 * leaves are not resolved (`canopy`). */
export const sargassumPaint = ( rough: number ): FloorPainter => ( aData, part, _p, main, tip, _seed, _scale, resolved ) => {

	const own = resolved ? mix( float( 0.5 ), aData.z, resolved ) : aData.z;
	let col: V3 = mix( main, tip, aData.w.mul( 0.7 ).add( own.mul( 0.3 ) ) );
	col = col.mul( own.mul( 0.25 ).add( 0.88 ) );
	col = select( isPart( part, FLOOR_PART.STIPE ), main.mul( 0.7 ), col );
	return { color: col, rough: float( rough ) };

};

/** A sea cucumber: black, speckled with its papillae, browner on its sole. */
export const seaCucumberPaint = ( rough: number ): FloorPainter => ( _aData, _part, p, main, tip ) => {

	const papillae = smoothstep( 0.62, 0.8, vnoise( vec2( p.x.mul( 120 ), p.z.add( p.y ).mul( 120 ) ) ) );
	let col: V3 = main.mul( papillae.mul( 0.6 ).add( 1 ) );
	col = mix( col, tip, smoothstep( 0.03, 0.012, p.y ) );
	return { color: col, rough: float( rough ) };

};

/** A small giant clam: the mantle the morph's colour, spotted with its second colour and banded with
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
	const isShell = isPart( part, FLOOR_PART.SHELL );
	return { color: select( isShell, shellColour, select( isPart( part, FLOOR_PART.SIPHON ), siphon, mantle ) ), rough: select( isShell, float( shell.rough ), float( rough ) ) };

};
