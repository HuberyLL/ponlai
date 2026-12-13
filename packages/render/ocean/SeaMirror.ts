import * as THREE from 'three/webgpu';
import { Fn, atan, float, floor, fract, length, max, mix, mrt, normalize, output, positionView, screenCoordinate, screenUV, sqrt, texture, uniform, vec2, vec3, vec4, cos, sin } from 'three/tsl';
import type { FrameGraph } from '../post/graph/FrameGraph.ts';
import type { PassBuilder, ResourceHandle, SizeClass } from '../post/graph/GraphCompiler.ts';
import { preExposed, sceneUnits } from '../post/PreExposure.ts';
import { followPlantDraw } from '../vegetation/PlantInstances.ts';
import { depthMaterial, invariantPosition } from '../vegetation/VegetationPrepass.ts';
import type { CullTest } from '../vegetation/VegetationCull.ts';
import { switchScale } from '../vegetation/Lod.ts';
import { mirrorHazeReach, mirrorSkyColour } from '../sky/SkyDome.ts';
import type { Sky, SkyHaze } from '../sky/Sky.ts';
import { shared } from '../shared.ts';
import { debugFlags } from '../debug/DebugFlags.ts';
import { tune } from '../debug/Tune.ts';

// The sea's mirror: the sky and everything above the sea, seen from the camera mirrored in the sea.
//
// A planar reflection, drawn on the frame graph ahead of the scene (post/PipelinePasses.ts) into
// images of their own, which the water reads as its one source of reflected light (Water.ts, its
// reflection). Three passes, each stateless (no history: a paused frame draws the same images as a
// fresh load's, and the test mode needs nothing of them):
// - the haze's table (`seaMirrorHaze`): the haze between the sea and the sky toward the upper
//   hemisphere's directions, from the sea's level, as the seen panorama lays it (SkyDome.ts
//   `mirrorHazeReach`, VolumetricHaze.ts `openSky` with the displayed deck's light), HAZE_TABLE.width
//   x height directions (the elevation's sine as the square of the row's coordinate, so the rows
//   crowd toward the horizon, where the haze changes fastest), each holding the haze over the clear
//   sky and over the clouds, light and transmittance (HAZE_GROUPS texels side by side). The
//   haze marches HAZE_SLICES along each direction, too much for every pixel of the mirror, and
//   changes slowly with the direction. The slices are a quarter of the haze's grid's: the pass costs
//   by the slices of its march (halving its texels saved nothing measurable), and the mean of the
//   light over them hardly changes with a quarter of them.
// - the sky (`seaMirrorSky`): the sky the mirror camera sees toward each pixel (SkyDome.ts
//   `mirrorSkyColour`: the clear sky; the clouds from the view's image, which the frame updates
//   before its graph, where the scene camera's frustum holds the direction, and from their panorama
//   outside it; the stars, the lightning's
//   light in the clouds; no sun's or moon's disc, whose reflection is the water's glint), through
//   the table's haze, a full-screen quad: the sky dome, centred on the camera, would cross the
//   sea's plane and be cut by the near plane below.
// - the scene above the sea (`seaMirror`): copies of the scene's meshes in a scene of their own
//   (`install`), drawn with their own materials, premultiplied by their coverage (alpha 1 where a
//   surface drew, 0 where the sky shows), and each pixel's distance from the mirror camera
//   (`seaMirrorDistance`, 0 where none drew). The water needs that distance; read from the depth,
//   it would go through the oblique projection's inverse, whose tilted far plane spends the
//   depth's precision unevenly over the frame.
// The images keep their mip levels, which the water reads by the width of the reflection's lobe. The
// distance's levels average the same texels as the colour's alpha, 0 where none drew: over the
// alpha, they are the mean distance of what drew (Water.ts, its reflection). They are drawn at MIRROR_SCALE of the render's pixels per radian by default
// (the water quality's `mirrorScale`, Quality.ts), over a frustum MIRROR_GUARD wider and taller than
// the scene camera's.
//
// The camera (`update`): the scene camera mirrored in the sea's level (shared.ts `waterLevel`), its
// axes and position reflected and its right axis negated, so the draws keep their winding. The
// matrix is written from this frame's scene camera alone, never through `lookAt`, which reads the
// position out of the camera's world matrix, a frame old here (docs/reference/three-behaviour.md,
// lookAt and manual matrices). Its projection is the scene camera's before the temporal
// modes' jitter (the passes lie outside the jittered span), with the near plane replaced by the plane
// NEAR_MARGIN under the sea (Lengyel, "Oblique View Frustum Depth Projection and Clipping", Journal
// of Game Development 1:2, 2005). Nothing under the sea enters the mirror, without a clipping plane
// in any material; the margin keeps the foot of the rocks the waves uncover. The image is the frame
// mirrored left to right: the water reads it through the mirror camera's view and projection from
// world points, never at its own pixel (`read`). A scene camera under the sea draws no mirror
// (`due`): the water then reads the panorama alone.
//
// What it draws by tier (`setContent`, the water quality's `mirrorContent`, Quality.ts, applied on a
// running page too): `all`, the whole scene above the sea; `land`, all but the plants (the kinds
// `install` is given: the land, the stones and what moves stay); `sky`, no mirror, the water
// reflecting the sky's panorama alone, as `flags.seaMirror = false` does. Under `land` the plants'
// copies stay made and only hide. So that a running page switched to a tier that draws more builds
// no pipeline then, the first frame that may draw the mirror draws it whole whatever the content
// (`primed`), the water reading the panorama alone in that frame unless the content is `all`: the
// copies' pipelines are built there, in a fresh `all` load's order, as its first frame builds them.
// The order matters: compiled ahead in another order (as latent draws of the pass), the plants'
// mirror materials came out a few levels apart in the water once switched up (three r187 emits
// shaders from shared node state; docs/reference/three-behaviour.md). What appears later on a page
// that does not draw it (a game's prop) builds when first drawn, as on any tier.
//
// What it draws (`install`): every mesh of the scene that draws opaque into the scene's colour and
// depth, on the view's layer, whose box reaches above the plane, except under the roots left out
// (the sky's dome, the lightning, the grass: Registry.ts `mirrored`; `leaveOut`: what never rises
// above the sea and whose instanced draws the box cannot tell, the island's deeper swimmers and its
// sea floor's life, and the falling leaves, which read as nothing there). A
// plant's draw (vegetation/PlantInstances.ts) runs its mesh's `onBeforeRender` for the mirror
// camera, which culls
// a view of its own (`userData.cullView`) at a coarser level of detail (`userData.switchScale`: its
// stems switch where they are PLANT_SWITCH times LEVEL_SWITCH.pixels of the mirror's own pixels wide),
// and leaves out the plants the land hides (`userData.cullTest`, `setLand`: below). A vegetation
// material (the depth prepass's equal test: VegetationPrepass.ts) takes a clone in the mirror,
// without the dither. A kind whose crowns' cards lie deep over each other in the reflection
// (Registry.ts `mirrorPrepass`: the bamboo's leaves, the pines' needles) draws behind a depth
// prepass of the mirror's own (`prepassOn`), as the scene draws its vegetation: on the horizon's
// view the two kinds' clones cost the mirror more than every other plant kind's together, the others'
// cards hardly overlap there, and each depth copy costs the main thread a draw. A depth-only copy of each
// such vegetation copy draws first (`-mirror-depth`, two steps earlier,
// VegetationPrepass.ts `depthMaterial`) and tests its alpha, and the clone, without an alpha test
// in its shader, tests depth for equality, so the leaves hidden behind the front ones are rejected
// before they are shaded. The image is that of the clone testing its alpha and writing its depth
// itself, the leaves' overdraw shaded once (`flags.mirrorPrepass = false` draws it that way, on a
// running page too). An islander's skinned mesh is copied bound to its skeleton. The copies are
// made as their meshes appear, follow their transforms, geometry and visibility, and are disposed a
// few renders after their meshes leave, as the opaque prepass's are (post/OpaquePrepass.ts).
//
// The land's cull (`setLand`, `reflectionTest`): the mirror camera sees a point above the sea along
// the line that crosses the sea's level at P. Where P lies on the land, the land stands between, and
// the sea's reflection never shows the point; from the island's views most plants stand where only
// the land shows their reflection, yet the mirror would draw them all. A reflection view is culled
// against its occluders as the main view is; here the occluder is the land's sea-level outline, the
// shore field (its distance, negative over the land), tested per plant in the cull
// (vegetation/VegetationCull.ts `CullTest`). A plant's bounding sphere is left out when, for
// REFLECTION.points heights from its lowest point above the sea to its top, every P lies further
// inland than the sphere's radius (the spread of P over the sphere) and the field's texel
// (REFLECTION.margin). The water reads the mirror along its waves' reflected directions (Water.ts),
// and where such a direction's line crosses the level on the land the mirror sees through the land
// (its inner faces are not drawn) to what stands behind it: the cull leaves those plants out, so
// that water by the shore no longer shows a plant the land hides, the only change it makes to the
// image (specks in the water along the coast, mostly in the farthest view).
//
// Lighting: the sun's light in the mirror's scene is a copy of the scene's (its direction, colour
// and intensity each frame) that shares the scene's shadow map (`shadow`), which the sun's map
// draws once a frame for the scene (lighting/SunShadow.ts): the mirror never draws it. The
// environment is the scene's. The screen-space results (the ambient occlusion, the meadow's and the
// whole scene's screen-space shadows) belong to the scene camera's frame: the mirror camera marks
// itself `offScreen` (post/ScreenView.ts) and its draws read them as open and lit. The local lights'
// clusters are the scene camera's; a mirrored fragment looks them up from its world position, so a
// fragment outside the scene's view can miss a source near it but never takes a wrong one.
//
// No fog: the composite hazes the water by its distance from the camera, the reflection with it, as
// it did the reflected screen; the sky's haze is the sky's own, between the sea and the sky.

/** The mirror's images' linear size against the render's, by default. */
export const MIRROR_SCALE = 0.5;

// The guard band: the mirror's frustum, and its images with it, this much wider and taller than the
// scene camera's, at the same pixels per radian, so that the flat sea's reflection of the frame's
// edge lies inside the images and clear of the water's fade at their borders (Water.ts
// `MIRROR_EDGE`), and the waves' offsets near the edge find the image too.
export const MIRROR_GUARD = 1.1;
// The near plane's depth under the sea's level (m).
const NEAR_MARGIN = 0.05;
// How many times as wide as the scene's switch the mirror's plants' stems are where they change to
// their far level (`userData.switchScale`): a planar reflection draws a coarser level of detail, as
// engines' reflection captures do, since the waves break up what the near level adds and the
// mirror redraws every plant it sees. At 8 a bamboo culm switches some 6 m from the camera at the
// island view, so the mirror draws the far level of all but the closest plants.
const PLANT_SWITCH = 8;
const plantSwitch = tune( 'sea.mirror.plantSwitch', PLANT_SWITCH, { min: 1, max: 32, scale: 'log' } );
// The land's cull (see the header): the heights tested along a plant's sphere and the margin for
// the shore field's texels (m).
const REFLECTION = { points: 5, margin: 2 } as const;

/** The plants' cull test in the mirror over the land's `shore` field (see the header): whether a
 * bounding sphere seen from the mirror camera at `eye` (under the sea) may show on the water. */
function reflectionTest( shore: THREE.TextureNode ): CullTest {

	return ( sphere, eye ) => {

		const level = shared.waterLevel;
		// a sphere wholly under the sea is kept (the mirror's near plane clips it)
		let shows = sphere.y.add( sphere.w ).lessThanEqual( level );
		const lo = max( sphere.y.sub( sphere.w ), level.add( 0.01 ) ).toVar();
		const hi = max( sphere.y.add( sphere.w ), lo ).toVar();
		const drop = max( level.sub( eye.y ), 1e-3 ).toVar();
		const reach = sphere.w.add( REFLECTION.margin ).toVar();
		for ( let k = 0; k < REFLECTION.points; k ++ ) {

			// P for a height y on the sphere's axis, and how far inland it lies
			const y = mix( lo, hi, k / ( REFLECTION.points - 1 ) );
			const p = eye.xz.add( sphere.xz.sub( eye.xz ).mul( drop.div( y.sub( eye.y ) ) ) );
			const inland = texture( shore, p.sub( shared.shoreXform.xy ).mul( shared.shoreXform.zw ) ).level( float( 0 ) ).r.negate();
			shows = shows.or( inland.lessThan( reach ) );

		}
		return shows;

	};

}
// How far under the plane (m) a mesh's box may reach and still be left out of the mirror.
const BOX_MARGIN = 0.1;
// The haze's table: its directions round (columns) and up (rows) per group of numbers.
const HAZE_TABLE = { width: 128, height: 32 } as const;
// Its groups side by side: the light and the transmittance over the clear sky in two texels, then
// over the clouds in two (rgb and r, then gb).
const HAZE_GROUPS = 4;
/** The slices its march takes (VolumetricHaze.ts `openSky`). */
export const HAZE_SLICES = 16;
// A reach past the haze's own end (m): the march over the clear sky goes the whole way.
const OPEN_REACH = 1e9;
// Renders after which a copy whose mesh left is disposed.
const RETIRE_AFTER = 3;

type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** What the water reads of the mirror (`read`). */
export interface MirrorRead {
	/** the scene above the sea, premultiplied by its coverage, pre-exposed, with mip levels */
	colour: THREE.Texture;
	/** the sky, pre-exposed, with mip levels */
	sky: THREE.Texture;
	/** the distance (m) from the mirror camera to the surface drawn (0: none drew), with mip levels
	 * that average it by the coverage, the colour's alpha */
	distance: THREE.Texture;
	/** the images' size (px) */
	size: THREE.Node<'vec2'>;
	/** the mirror camera's view and projection, its view's inverse and its position */
	viewProjection: THREE.UniformNode<'mat4', THREE.Matrix4>;
	world: THREE.UniformNode<'mat4', THREE.Matrix4>;
	position: THREE.UniformNode<'vec3', THREE.Vector3>;
	/** pixels per unit of the tangent at the images' centre, vertically */
	focal: THREE.Node<'float'>;
	/** 1 while this frame drew the mirror */
	on: THREE.UniformNode<'float', number>;
}

const _plane = new THREE.Plane();
const _normal = new THREE.Vector3( 0, 1, 0 );
const _point = new THREE.Vector3();
const _clip = new THREE.Vector4();
const _q = new THREE.Vector4();

// whether a mesh draws opaque into the scene's colour and depth on the view's layer (a vegetation
// material writes its depth in its own prepass and tests it equal here: its clone writes it)
function drawsOpaque( object: THREE.Object3D ): object is THREE.Mesh {

	const mesh = object as THREE.Mesh;
	if ( ! mesh.isMesh || mesh.userData.prepassCopy || Array.isArray( mesh.material ) || ! mesh.layers.isEnabled( 0 ) ) return false;
	const m = mesh.material as THREE.NodeMaterial;
	return m.isNodeMaterial === true && ( m.depthWrite !== false || m.userData.vegetation === true ) && ! m.transparent && m.colorWrite;

}

// The highest world y of a box under a matrix.
function topOf( box: THREE.Box3, matrix: THREE.Matrix4 ): number {

	const e = matrix.elements;
	return e[ 13 ] + Math.max( e[ 1 ] * box.min.x, e[ 1 ] * box.max.x ) + Math.max( e[ 5 ] * box.min.y, e[ 5 ] * box.max.y ) + Math.max( e[ 9 ] * box.min.z, e[ 9 ] * box.max.z );

}

// A vegetation material as the mirror draws it: a clone (its nodes shared, its overrides of three's
// methods copied, its node-holding user data left out of the copy, which three makes through JSON)
// that tests its alpha and writes its depth, single-sampled, without the dither of the temporal
// modes (`alphaTestNode`) and without the depth prepass's equal test.
function mirrorMaterial( source: THREE.NodeMaterial ): THREE.NodeMaterial {

	const data = source.userData;
	const plain: Record<string, unknown> = {};
	for ( const [ key, value ] of Object.entries( data ) ) if ( value === null || [ 'number', 'string', 'boolean' ].includes( typeof value ) ) plain[ key ] = value;
	source.userData = plain;
	let m: THREE.NodeMaterial;
	try {

		m = source.clone() as THREE.NodeMaterial;

	} finally {

		source.userData = data;

	}
	const own = source as unknown as Record<string, unknown>, copy = m as unknown as Record<string, unknown>;
	for ( const key of Object.getOwnPropertyNames( source ) ) if ( typeof own[ key ] === 'function' ) copy[ key ] = own[ key ];
	m.userData.prepassOpaque = false;
	m.userData.prepassOn = false;
	m.alphaTestNode = null;
	if ( ! ( m.alphaTest > 0 ) ) m.alphaTest = 0.5;
	m.depthWrite = true;
	m.depthFunc = THREE.LessEqualDepth;
	m.name = ( source.name || 'vegetation' ) + '-mirror';
	// Behind the mirror's own prepass (see the header) the clone draws without its alpha test,
	// testing depth for equality: the shader leaves the test out (`setupDiffuseColor`), and the
	// shader with it and the one without need keys of their own (three's key leaves out userData).
	// Both programs place every vertex alike (`invariantPosition`).
	invariantPosition( m );
	const setup = m.setupDiffuseColor;
	( m as unknown as { setupDiffuseColor: ( b: THREE.NodeBuilder ) => void } ).setupDiffuseColor = function ( this: THREE.NodeMaterial, builder: THREE.NodeBuilder ) {

		const test = this.alphaTest;
		if ( this.userData.mirrorOpaque ) this.alphaTest = 0;
		setup.call( this, builder );
		this.alphaTest = test;

	};
	const key = m.customProgramCacheKey;
	m.customProgramCacheKey = function ( this: THREE.NodeMaterial ) {

		return key.call( this ) + ( this.userData.mirrorOpaque ? '|mirrorOpaque' : '' );

	};
	return m;

}

// `depth`: a vegetation copy's depth copy, drawn first (see the header). `met`: the render the
// mesh was last met above the sea in, `hidden`: whether the content hides it then (a stamp on the
// copy rather than a map emptied and filled each render, which takes a new table and grows it
// again, garbage that outlived young collections and brought on the old generation's)
type Copy = { mesh: THREE.Mesh; copy: THREE.Mesh; depth: THREE.Mesh | null; met: number; hidden: boolean };

/** What the sea's mirror draws (see the header): the whole scene above the sea, all but the plants,
 * or nothing (the water reflects the sky's panorama alone). */
export type MirrorContent = 'all' | 'land' | 'sky';

export class SeaMirror {

	/** The mirror camera (`update`). */
	readonly camera = new THREE.PerspectiveCamera();
	/** The copies' scene and the sky's quad. */
	readonly scene = new THREE.Scene();
	/** The sun's light in the mirror's scene, sharing the scene's shadow map. */
	readonly sun = new THREE.DirectionalLight();
	/** The images' size class. */
	readonly size: Extract<SizeClass, { of: 'render' }>;
	/** The images' linear size against the render's, the guard band left out (`setScale`). */
	scale: number;
	private readonly colour: ResourceHandle;
	private readonly skyImage: ResourceHandle;
	private readonly distance: ResourceHandle;
	private readonly depth: ResourceHandle;
	private readonly hazeTable: ResourceHandle;
	private readonly graph: FrameGraph<unknown>;
	private readonly hazeQuad: THREE.QuadMesh;
	private readonly skyQuad: THREE.QuadMesh;
	private readonly lens = uniform( new THREE.Vector4( 1, 1, 0, 0 ) );
	private readonly uniforms = {
		viewProjection: uniform( new THREE.Matrix4() ),
		world: uniform( new THREE.Matrix4() ), position: uniform( new THREE.Vector3() ), on: uniform( 0 ),
	};
	/** What the mirror draws (`setContent`). */
	content: MirrorContent = 'all';
	// what the copies follow: the scene, the roots left out, the plants' roots, the copies and the clones
	private source: THREE.Scene | null = null;
	private readonly leftOut = new Set<THREE.Object3D>();
	private readonly plants = new Set<THREE.Object3D>();
	// the roots whose vegetation draws behind the mirror's prepass (Registry.ts `mirrorPrepass`)
	private readonly prepassed = new Set<THREE.Object3D>();
	// whether a frame has drawn the mirror whole (see the header), and whether this frame does so
	private primed = false;
	private priming = false;
	private readonly copies = new Map<THREE.Mesh, Copy>();
	private readonly clones = new Map<THREE.Material, THREE.NodeMaterial>();
	// the clones drawn behind the prepass, and their depth copies
	private readonly prepassClones = new Map<THREE.Material, THREE.NodeMaterial>();
	private readonly depthClones = new Map<THREE.Material, THREE.NodeMaterial>();
	// whether the clones draw behind the depth copies, as last applied (null: apply again)
	private prepassOn: boolean | null = null;
	private readonly retired: { copy: THREE.Mesh; at: number }[] = [];
	private renders = 0;
	// the frame `due` last decided for, and its answer
	private decided: unknown = null;
	private drawn = false;

	constructor( graph: FrameGraph<unknown>, sky: Sky, haze: SkyHaze, scale = MIRROR_SCALE ) {

		this.graph = graph;
		this.scale = scale;
		const g = graph;
		this.size = { of: 'render', scale: scale * MIRROR_GUARD, min: 1 };
		this.colour = g.color( 'seaMirror', { size: this.size, format: THREE.RGBAFormat, type: THREE.HalfFloatType, mips: true } );
		this.skyImage = g.color( 'seaMirrorSky', { size: this.size, format: THREE.RGBAFormat, type: THREE.HalfFloatType, mips: true } );
		this.distance = g.color( 'seaMirrorDistance', { size: this.size, format: THREE.RedFormat, type: THREE.HalfFloatType, mips: true } );
		this.depth = g.depth( 'seaMirrorDepth', { size: this.size, type: THREE.FloatType } );
		this.hazeTable = g.color( 'seaMirrorHaze', { size: { of: 'fixed', width: HAZE_TABLE.width * HAZE_GROUPS, height: HAZE_TABLE.height }, format: THREE.RGBAFormat, type: THREE.HalfFloatType } );
		g.renderTarget( [ this.colour, this.distance ], this.depth );
		g.renderTarget( [ this.skyImage ] );
		g.renderTarget( [ this.hazeTable ] );

		const c = this.camera;
		c.matrixAutoUpdate = false;
		c.userData.cullView = 1;
		c.userData.offScreen = true;
		this.scene.name = 'sea mirror';
		this.sun.name = 'sea mirror sun';
		this.sun.castShadow = true;
		this.scene.add( this.sun, this.sun.target );
		this.scene.matrixWorldAutoUpdate = false;

		// ---- the haze's table: the group of numbers by the quarter of the row, the direction by the
		// texel's place in it
		const W = HAZE_TABLE.width, H = HAZE_TABLE.height;
		const hazeMaterial = new THREE.NodeMaterial();
		hazeMaterial.name = 'SeaMirror.haze';
		hazeMaterial.fragmentNode = Fn( () => {

			const p = floor( screenCoordinate.xy ).toVar();
			const group = floor( p.x.div( W ) ).toVar();
			const u = p.x.sub( group.mul( W ) ).add( 0.5 ).div( W ), v = p.y.add( 0.5 ).div( H );
			const y = v.mul( v ).toVar(), round = sqrt( max( float( 1 ).sub( y.mul( y ) ), 0 ) );
			const azimuth = u.mul( 2 * Math.PI );
			const d = vec3( cos( azimuth ).mul( round ), y, sin( azimuth ).mul( round ) ).toVar();
			// (one march a texel: out to the clouds' reach in the last two groups, the haze's own end
			// in the first two, SkyDome.ts `mirrorHazeReach`)
			const h = haze( d, group.greaterThan( 1.5 ).select( mirrorHazeReach( sky, d ), float( OPEN_REACH ) ) );
			const light = preExposed( h.light ).toVar(), t = h.transmittance.toVar();
			return fract( group.mul( 0.5 ) ).lessThan( 0.25 ).select( vec4( light, t.x ), vec4( t.y, t.z, 0, 0 ) );

		} )();
		this.hazeQuad = new THREE.QuadMesh( hazeMaterial );
		this.hazeQuad.name = 'SeaMirror.haze';

		// ---- the sky: the direction of each pixel from the mirror camera's lens (the projection's
		// rows that the oblique near plane leaves as they are) and its world matrix
		const table = texture( g.texture( this.hazeTable ) );
		const tableAt = ( d: V3 ) => {

			const u = fract( atan( d.z, d.x ).mul( 0.5 / Math.PI ).add( 1 ) );
			const across = u.clamp( 0.5 / W, 1 - 0.5 / W ).toVar(), v = sqrt( max( d.y, 0 ) ).clamp( 0.5 / H, 1 - 0.5 / H ).toVar();
			const at = ( k: number ) => table.sample( vec2( across.add( k ).div( HAZE_GROUPS ), v ) ).level( float( 0 ) ) as unknown as V4;
			const a = at( 0 ).toVar(), b = at( 1 ).toVar(), c = at( 2 ).toVar(), e = at( 3 ).toVar();
			return {
				open: { light: sceneUnits( a.xyz ), transmittance: vec3( a.w, b.x, b.y ) },
				clouds: { light: sceneUnits( c.xyz ), transmittance: vec3( c.w, e.x, e.y ) },
			};

		};
		const skyMaterial = new THREE.NodeMaterial();
		skyMaterial.name = 'SeaMirror.sky';
		const U = this.uniforms;
		skyMaterial.fragmentNode = Fn( () => {

			const ndc = vec2( screenUV.x.mul( 2 ).sub( 1 ), float( 1 ).sub( screenUV.y.mul( 2 ) ) );
			const ray = vec3( ndc.x.add( this.lens.z ).div( this.lens.x ), ndc.y.add( this.lens.w ).div( this.lens.y ), - 1 );
			const d = normalize( U.world.mul( vec4( ray, 0 ) ).xyz ).toVar();
			// (the table holds the haze's light pre-exposed, read back in scene units: the sky's colour
			// is composed as the panorama's is)
			return vec4( preExposed( mirrorSkyColour( sky, d, tableAt( d ) ) ), 1 );

		} )();
		this.skyQuad = new THREE.QuadMesh( skyMaterial );
		this.skyQuad.name = 'SeaMirror.sky';

	}

	/** Sets the images' linear size against the render's (the quality's `water.mirrorScale`, applied
	 * on a running page): the graph resizes them as at a resize of the render, so the next frame
	 * draws what a load at that scale draws. */
	/** The land's shore field (its sea-level distance, negative over the land), which the plants'
	 * cull in the mirror tests their reflections against (see the header): set before the mirror's
	 * first draw of the plants. */
	setLand( shore: THREE.TextureNode ): void {

		this.camera.userData.cullTest = reflectionTest( shore );

	}

	/** Sets what the mirror draws (the quality's `water.mirrorContent`, applied on a running page): the
	 * next frame draws what a load with it draws. */
	setContent( content: MirrorContent ): void {

		this.content = content;

	}

	setScale( scale: number ): void {

		this.scale = scale;
		this.graph.rescale( this.size, scale * MIRROR_GUARD );

	}

	/** What the water reads (its textures are the graph's, the same objects for the page's life). */
	read(): MirrorRead {

		const g = this.graph;
		const size = g.extent( this.size );
		return {
			colour: g.texture( this.colour ), sky: g.texture( this.skyImage ), distance: g.texture( this.distance ), size,
			...this.uniforms, focal: size.y.mul( 0.5 ).mul( this.lens.y ),
		};

	}

	/** Mirrors the meshes of `scene` (`drawsOpaque`), now and as they change, except under `leaveOut`;
	 * those under `plants` only while the content is `all`. */
	install( scene: THREE.Scene, leaveOut: THREE.Object3D[], plants: THREE.Object3D[] = [], prepassed: THREE.Object3D[] = [] ): void {

		this.source = scene;
		for ( const o of leaveOut ) this.leftOut.add( o );
		for ( const o of plants ) this.plants.add( o );
		for ( const o of prepassed ) this.prepassed.add( o );
		this.scene.environment = scene.environment;
		this.scene.onBeforeRender = () => this.follow();
		// (the copies made now, for the pipelines' warm-up)
		this.follow();

	}

	/** Leaves `roots` out of the mirror, as `install`'s: what never rises above the sea, or reads as
	 * nothing in its reflection. */
	leaveOut( ...roots: THREE.Object3D[] ): void {

		for ( const o of roots ) this.leftOut.add( o );

	}

	/** Whether the frame draws the mirror: water, a scene camera above the sea, a content other than
	 * `sky` and the switch on (`flags=seaMirror:false` turns it off), or the first frame that may
	 * draw it (see the header). Decided once per frame (`frame`, any object the frame keeps), which
	 * sets what the water reads and places the mirror camera (`update`). */
	due( frame: unknown, camera: THREE.Camera, water: boolean ): boolean {

		if ( frame === this.decided ) return this.drawn;
		this.decided = frame;
		camera.updateMatrixWorld();
		const may = water && this.source !== null && debugFlags.seaMirror !== false && camera.matrixWorld.elements[ 13 ] > shared.waterLevel.value + NEAR_MARGIN;
		const shown = may && this.content !== 'sky';
		this.priming = may && ! this.primed && this.content !== 'all';
		this.primed ||= may;
		this.drawn = shown || this.priming;
		// (the water reads the mirror only where it holds the content: not in a priming frame)
		this.uniforms.on.value = shown && ! this.priming ? 1 : 0;
		// (the frame's `when` runs before any pass, outside the jittered span: the camera unjittered)
		if ( this.drawn ) this.update( camera as THREE.PerspectiveCamera );
		return this.drawn;

	}

	/** Declares the passes, ahead of the scene's, outside the jittered span, and returns the images
	 * the water reads (optionally: a frame without the mirror skips them). `reads` declares what the
	 * scene's materials read beside (the haze's volumes, the displacement field). */
	passes<Frame extends { camera: THREE.Camera; water: unknown }>( graph: FrameGraph<Frame>, reads: ( b: PassBuilder ) => void ): { colour: ResourceHandle; sky: ResourceHandle; distance: ResourceHandle } {

		const g = graph;
		const when = ( f: Frame ) => this.due( f, f.camera, f.water !== null );
		let hazeTable = this.hazeTable, sky = this.skyImage, colour = this.colour, distance = this.distance, depth = this.depth;
		g.addPass( 'seaMirrorHaze', 'quad', ( b ) => {

			reads( b );
			hazeTable = b.write( hazeTable );
			return { label: 'sea mirror haze', when, whenLabel: 'sea mirror', quad: this.hazeQuad };

		} );
		g.addPass( 'seaMirrorSky', 'quad', ( b ) => {

			// (skipped with it: the same `when`)
			b.readOptional( hazeTable );
			sky = b.write( sky );
			return { label: 'sea mirror sky', when, whenLabel: 'sea mirror', quad: this.skyQuad };

		} );
		g.addPass( 'seaMirror', 'scene', ( b ) => {

			reads( b );
			colour = b.write( colour, { clear: true } );
			distance = b.write( distance, { clear: true } );
			depth = b.depth( depth, { write: true, clear: true } );
			return {
				label: 'sea mirror', when, whenLabel: 'sea mirror',
				mrt: mrt( { seaMirror: vec4( preExposed( output.rgb ), 1 ), seaMirrorDistance: vec4( length( positionView ), 0, 0, 1 ) } )
					.setClearColor( 'seaMirror', new THREE.Color( 0, 0, 0 ), 0 ).setClearColor( 'seaMirrorDistance', new THREE.Color( 0, 0, 0 ), 0 ),
				scene: () => this.scene, camera: () => this.camera,
			};

		} );
		return { colour, sky, distance };

	}

	/** The mirror camera for this frame: `camera` mirrored in the sea's level, its near plane on the
	 * plane under the sea (see the header). */
	update( camera: THREE.PerspectiveCamera ): void {

		const c = this.camera, level = shared.waterLevel.value;
		camera.updateMatrixWorld();
		const m = camera.matrixWorld.elements;
		// (the camera's axes and position reflected in the level; its right axis negated besides, which
		// makes the reflection a rotation)
		c.matrix.set(
			- m[ 0 ], m[ 4 ], m[ 8 ], m[ 12 ],
			m[ 1 ], - m[ 5 ], - m[ 9 ], 2 * level - m[ 13 ],
			- m[ 2 ], m[ 6 ], m[ 10 ], m[ 14 ],
			0, 0, 0, 1,
		);
		c.matrix.decompose( c.position, c.quaternion, c.scale );
		c.matrixWorld.copy( c.matrix );
		c.matrixWorldInverse.copy( c.matrixWorld ).invert();
		c.near = camera.near;
		c.far = camera.far;
		c.fov = camera.fov;
		c.aspect = camera.aspect;
		c.coordinateSystem = camera.coordinateSystem;
		const p = c.projectionMatrix;
		p.copy( camera.projectionMatrix );
		const e = p.elements;
		// the plants switch where their stems are PLANT_SWITCH times as many of the mirror's pixels
		// wide as of the scene's at the scene camera's switch (vegetation/Lod.ts): the images' pixels
		// per radian are the render's times the scale, the guard band left out
		c.userData.switchScale = switchScale( e[ 5 ] ) * this.scale / plantSwitch();
		// the guard band: the clip x and y rows narrowed, the frustum widened
		for ( const i of [ 0, 4, 8, 12, 1, 5, 9, 13 ] ) e[ i ] /= MIRROR_GUARD;
		this.lens.value.set( e[ 0 ], e[ 5 ], e[ 8 ], e[ 9 ] );
		// the near plane moved onto the plane NEAR_MARGIN under the sea, in the mirror camera's view
		// space (Lengyel's oblique frustum, for WebGPU's depth range as three's ReflectorNode writes it)
		_plane.setFromNormalAndCoplanarPoint( _normal, _point.set( 0, level - NEAR_MARGIN, 0 ) ).applyMatrix4( c.matrixWorldInverse );
		_clip.set( _plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant );
		_q.set( ( Math.sign( _clip.x ) + e[ 8 ] ) / e[ 0 ], ( Math.sign( _clip.y ) + e[ 9 ] ) / e[ 5 ], - 1, ( 1 + e[ 10 ] ) / e[ 14 ] );
		_clip.multiplyScalar( 1 / _clip.dot( _q ) );
		e[ 2 ] = _clip.x;
		e[ 6 ] = _clip.y;
		e[ 10 ] = c.coordinateSystem === THREE.WebGPUCoordinateSystem ? _clip.z : _clip.z + 1;
		e[ 14 ] = _clip.w;
		c.projectionMatrixInverse.copy( p ).invert();
		const U = this.uniforms;
		U.viewProjection.value.multiplyMatrices( p, c.matrixWorldInverse );
		U.world.value.copy( c.matrixWorld );
		U.position.value.copy( c.position );

	}

	// Before each render of the copies: the copies made and dropped as the scene's meshes come and
	// go, each following its mesh; the sun's light and the environment following the scene's.
	private follow(): void {

		const source = this.source;
		if ( ! source ) return;
		this.renders ++;
		// (three keeps a render object, and its uniform buffers, per object until the object's dispose
		// event; an instanced copy's own `dispose` would also free the instance attributes it shares
		// with its mesh, so the copy only fires the event)
		while ( this.retired.length > 0 && this.retired[ 0 ].at <= this.renders ) this.retired.shift()!.copy.dispatchEvent( { type: 'dispose' } );
		// (the scene's transforms for this frame, the skeletons' bones included: three updates a
		// skeleton once per frame, at its first draw, which is the mirror's)
		source.updateMatrixWorld();
		const level = shared.waterLevel.value;
		// the meshes above the sea, each with whether the content hides it (a plant's, under `land`)
		const plants = this.content === 'all' || this.priming ? null : this.plants;
		const renders = this.renders;
		const visit = ( o: THREE.Object3D, hidden: boolean ) => {

			if ( this.leftOut.has( o ) ) return;
			const hides = hidden || plants?.has( o ) === true;
			if ( drawsOpaque( o ) && this.above( o, level ) ) {

				const entry = this.copies.get( o ) ?? this.make( o );
				entry.met = renders;
				entry.hidden = hides;

			}
			for ( const child of o.children ) visit( child, hides );

		};
		visit( source, false );
		// the vegetation's prepass (`flags.mirrorPrepass`, on unless false, switched on a running page)
		const prepass = debugFlags.mirrorPrepass !== false;
		if ( prepass !== this.prepassOn ) {

			this.prepassOn = prepass;
			for ( const m of this.prepassClones.values() ) {

				m.depthWrite = ! prepass;
				m.depthFunc = prepass ? THREE.EqualDepth : THREE.LessEqualDepth;
				m.userData.mirrorOpaque = prepass;
				m.needsUpdate = true;

			}

		}
		for ( const [ mesh, entry ] of this.copies ) if ( entry.met !== renders ) {

			this.scene.remove( entry.copy );
			if ( entry.depth ) {

				this.scene.remove( entry.depth );
				this.retired.push( { copy: entry.depth, at: renders + RETIRE_AFTER } );

			}
			this.copies.delete( mesh );
			this.retired.push( { copy: entry.copy, at: renders + RETIRE_AFTER } );

		}
		for ( const { mesh, copy, depth, hidden } of this.copies.values() ) {

			copy.matrixWorld.copy( mesh.matrixWorld );
			copy.geometry = mesh.geometry;
			copy.renderOrder = mesh.renderOrder;
			copy.frustumCulled = mesh.frustumCulled;
			copy.receiveShadow = mesh.receiveShadow;
			let shown = ! hidden;
			for ( let o: THREE.Object3D | null = mesh; o && shown; o = o.parent ) shown = o.visible;
			copy.visible = shown;
			if ( depth ) {

				depth.matrixWorld.copy( mesh.matrixWorld );
				depth.geometry = mesh.geometry;
				depth.renderOrder = mesh.renderOrder - 2;
				depth.frustumCulled = mesh.frustumCulled;
				depth.visible = shown && prepass;

			}
			if ( ( mesh as THREE.InstancedMesh ).isInstancedMesh ) {

				const from = mesh as THREE.InstancedMesh;
				for ( const to of depth ? [ copy, depth ] as THREE.InstancedMesh[] : [ copy as THREE.InstancedMesh ] ) {

					to.instanceMatrix = from.instanceMatrix;
					to.instanceColor = from.instanceColor;
					to.count = from.count;
					to.boundingSphere = from.boundingSphere;
					to.boundingBox = from.boundingBox;

				}

			}
			if ( ( mesh as THREE.SkinnedMesh ).isSkinnedMesh ) {

				const from = mesh as THREE.SkinnedMesh, to = copy as THREE.SkinnedMesh;
				if ( to.skeleton !== from.skeleton ) to.bind( from.skeleton, from.bindMatrix );
				to.bindMatrix.copy( from.bindMatrix );
				to.bindMatrixInverse.copy( from.bindMatrixInverse );

			}

		}
		// the sun's light as the scene's (its shadow map is the scene's own: see the header)
		const sun = this.sun, key = this.key;
		if ( key ) {

			sun.shadow = key.shadow;
			sun.color.copy( key.color );
			sun.intensity = key.intensity;
			sun.visible = key.visible;
			key.updateMatrixWorld();
			key.target.updateMatrixWorld();
			sun.matrixWorld.copy( key.matrixWorld );
			sun.target.matrixWorld.copy( key.target.matrixWorld );

		}
		const s = this.scene as unknown as { environmentNode?: unknown }, from = source as unknown as { environmentNode?: unknown };
		this.scene.environment = source.environment;
		s.environmentNode = from.environmentNode ?? null;
		this.scene.environmentIntensity = source.environmentIntensity;
		this.scene.environmentRotation.copy( source.environmentRotation );

	}

	/** The scene's sun, whose light and shadow map the mirror's takes. */
	key: THREE.DirectionalLight | null = null;

	// whether a mesh's box reaches above the plane (a plant's draw, an instanced or a skinned mesh
	// draws wherever its instances or its bones put it: always)
	private above( mesh: THREE.Mesh, level: number ): boolean {

		if ( mesh.userData.plantDraw !== undefined || ( mesh as THREE.InstancedMesh ).isInstancedMesh || ( mesh as THREE.SkinnedMesh ).isSkinnedMesh ) return true;
		const geometry = mesh.geometry;
		if ( ! geometry.boundingBox ) geometry.computeBoundingBox();
		return topOf( geometry.boundingBox!, mesh.matrixWorld ) > level - BOX_MARGIN;

	}

	// a mesh's copy in the mirror's scene
	private make( mesh: THREE.Mesh ): Copy {

		let material = mesh.material as THREE.NodeMaterial;
		let depthCopy: THREE.NodeMaterial | null = null;
		if ( material.userData.vegetation === true ) {

			let prepassed = false;
			for ( let o: THREE.Object3D | null = mesh; o && ! prepassed; o = o.parent ) prepassed = this.prepassed.has( o );
			const clones = prepassed ? this.prepassClones : this.clones;
			let clone = clones.get( material );
			if ( ! clone ) {

				clones.set( material, clone = mirrorMaterial( material ) );
				if ( prepassed ) {

					this.depthClones.set( material, depthMaterial( clone as THREE.MeshStandardNodeMaterial, true ) );
					// (the new clone takes the prepass's state)
					this.prepassOn = null;

				}

			}
			if ( prepassed ) depthCopy = this.depthClones.get( material )!;
			material = clone;

		}
		let copy: THREE.Mesh;
		if ( ( mesh as THREE.SkinnedMesh ).isSkinnedMesh ) {

			const from = mesh as THREE.SkinnedMesh;
			const skinned = new THREE.SkinnedMesh( from.geometry, material );
			skinned.bindMode = from.bindMode;
			skinned.bind( from.skeleton, from.bindMatrix );
			copy = skinned;

		} else if ( ( mesh as THREE.InstancedMesh ).isInstancedMesh ) {

			const from = mesh as THREE.InstancedMesh;
			copy = new THREE.InstancedMesh( from.geometry, material, from.instanceMatrix.count );

		} else copy = new THREE.Mesh( mesh.geometry, material );
		copy.name = mesh.name + '-mirror';
		copy.userData.prepassCopy = true;
		copy.matrixAutoUpdate = false;
		copy.matrixWorldAutoUpdate = false;
		copy.castShadow = false;
		// a plant's draw culls a view of its own for the mirror camera (vegetation/PlantInstances.ts)
		if ( mesh.userData.plantDraw !== undefined ) copy.onBeforeRender = ( renderer, scene, camera, geometry, m, group ) => {

			mesh.onBeforeRender( renderer, scene, camera, geometry, m, group );
			followPlantDraw( copy, mesh );

		};
		// a vegetation copy's depth copy (see the header): the same draw, its plant draw's cull
		// made for the same camera, so its instances are the shaded copy's
		let depth: THREE.Mesh | null = null;
		if ( depthCopy ) {

			const skinned = ( mesh as THREE.SkinnedMesh ).isSkinnedMesh;
			if ( skinned ) throw new Error( `SeaMirror: a skinned vegetation mesh (${ mesh.name }) has no depth copy` );
			const d = ( mesh as THREE.InstancedMesh ).isInstancedMesh ? new THREE.InstancedMesh( mesh.geometry, depthCopy, ( mesh as THREE.InstancedMesh ).instanceMatrix.count ) : new THREE.Mesh( mesh.geometry, depthCopy );
			d.name = mesh.name + '-mirror-depth';
			d.userData.prepassCopy = true;
			d.matrixAutoUpdate = false;
			d.matrixWorldAutoUpdate = false;
			d.castShadow = false;
			d.receiveShadow = false;
			if ( mesh.userData.plantDraw !== undefined ) d.onBeforeRender = ( renderer, scene, camera, geometry, m, group ) => {

				mesh.onBeforeRender( renderer, scene, camera, geometry, m, group );
				followPlantDraw( d, mesh );

			};
			depth = d;
			this.scene.add( d );

		}
		const entry: Copy = { mesh, copy, depth, met: this.renders, hidden: false };
		this.copies.set( mesh, entry );
		this.scene.add( copy );
		return entry;

	}

	/** The quads' materials and the vegetation's clones and their depth copies, for the pipelines'
	 * warm-up. */
	get materials(): THREE.Material[] {

		return [ this.hazeQuad.material as THREE.Material, this.skyQuad.material as THREE.Material, ...this.clones.values(), ...this.prepassClones.values(), ...this.depthClones.values() ];

	}

}
