import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, clamp, cos, float, instanceIndex, length, mix, normalGeometry, normalLocal, positionGeometry, select, sin, sqrt, step, uint, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { hash3i } from '../util/noise.ts';
import { stippleThreshold } from './Coverage.ts';
import { LEVEL_SWITCH, THIN, levelFade, thinShareNode, viewSwitchScale } from './Lod.ts';
import { VegetationCull, type CullBatchInput, type CullPayload } from './VegetationCull.ts';
import { cullDrawsOf, type DrawTest } from '../three/DrawingPipeline.ts';
import { debugFlags } from '../debug/DebugFlags.ts';

// Plants drawn as instances of a few prototypes, at two levels of detail, culled on the GPU.
//
// Plants drawn as instances of a few prototypes, at two levels of detail, culled on the GPU: the
// path any authored plant (a mesh of stem, branches and leaf cards, made once) takes. Today the
// bamboo (Bamboo.ts), the yunpeng (Yunpeng.ts), the plant bed's broadleaf trees, ferns and
// bananas (Broadleaf.ts, Fern.ts, Banana.ts), and the sea floor's seagrass and Sargassum
// (island/life/FloorLife.ts); the meadow keeps its own blades generated per view (Grass.ts).
//
// - Prototypes: a kind builds a few meshes of one upright plant at the origin (the bamboo: four
//   heights by two girths), each at a near level (the full mesh) and a far one (fewer sides, rings
//   and leaf cards). Every plant is an instance of one: its foot, its turn about the vertical, its
//   height scale (the stem's tube taking a girth scale of its own across, everything off the tube
//   a limb scale), its lean and bow, its wind's load and four values of the kind's own (`look`).
//   The vertex stage places a prototype's point (`PlantVertex.place`): scaled, turned, and moved
//   with the stem's axis at the share of its height it hangs from (the `plantPart` attribute: that
//   share, and 1 on the stem's tube), so a branch and its leaves ride their node rigidly while the
//   tube follows the axis ring by ring. The axis leans and bows over by `stemAxis`'s curve, so a
//   few prototypes give plants that each stand their own way. The rings move without turning, so
//   the tube's normals take that shear (`plantNormal`): the side a stem leans away from faces up,
//   lit from above as a leaning stem is; with the upright normals a culm bowed over the meadow
//   faced the sun with its side and read dark. A limb and its leaves keep their built normals.
// - The draws: one per prototype, level and part (the bamboo's culms and its leaves are two
//   vegetation kinds, two roots here), each a mesh over its prototype's geometry (its own geometry
//   object sharing the prototype's buffers) drawn indirectly from the cull (VegetationCull.ts): one
//   pass per view counts, scans and scatters the visible instances of every draw into its list, in
//   the plants' order, so a paused frame is bit-identical. Each draw holds every plant of its
//   prototype; the cull keeps those inside the view and inside the draw's band of distance (its
//   `fold`), so the indirect arguments count only what draws.
// - The switch (Lod.ts LEVEL_SWITCH): at `start`, where the plant's stem is a few render pixels wide
//   (its `width` times the camera's `switchScale`), the near level gives way to the far one over
//   the band beyond it. Inside the band both draw, split pixel by pixel by the stipple (Coverage.ts
//   `stippleThreshold`) at the far level's share v = saturate( a d^2 + b ) (Lod.ts `levelFade`): the
//   near level keeps a pixel whose threshold is at or above v, the far level one below it (`fade`'s
//   sign tells them apart), so each pixel shows one level, never both and never neither. A part
//   whose material is opaque splits its draws into a whole one outside the band and a fading one
//   inside it (`levelDraws` with `split`), so most of its draws keep an opaque program; leaves fade
//   in their own cut-out. The stipple goes through the material's alpha test (`useStipple`): a
//   dropped pixel's threshold lies above any alpha, a kept pixel keeps its own test, so a
//   kept leaf pixel keeps its edge's coverage band. The depth prepass copies the alpha test (VegetationPrepass.ts), so the leaves' shaded
//   draw stays an equal-depth draw.
// - Thinning: a kind may thin (`thin`, by Lod.ts THIN), a small plant set close (a fern) with one
//   level at every distance, or a plant of many fine parts (the seagrass's blades) beside its two:
//   from a reference distance on (the switch's start, or a share of it: `thin.reference`, where the
//   kind's finest parts grow too thin on screen), the cull keeps a share of its plants, each by a
//   fixed rank (`thinRank`), and the vertex stage shrinks the ones about to go and widens the rest.
//   The cameras that draw every plant whole take every plant at its size.
// - A share kept (`share`, a uniform): a kind whose number a setting sets on a running page (the
//   Sargassum's, by the tier's `seaFloor`) keeps the plants whose rank lies under it, in the cull
//   and in the cameras that draw it whole, so a change of the setting draws what a fresh load with
//   it draws without laying the plants out again. Under thinning, the share kept is both shares'
//   product.
// - Sizes (`resize`): each plant stands at a size of its own, 1 (the default) as given, a share of
//   it (a plant growing back: its height, scales, bow, width and reach times the size; its
//   prototype, foot, turn, lean, wind's load and `look` as they were) or 0, hidden. One function
//   writes a plant's slots (`writeSlot`), at load and on a running page, so the buffers are a
//   function of the plants and their sizes alone: a size of 1 writes the slots a kind without sizes
//   writes, to the bit, and a page resized on the run holds what a load at those sizes holds. A
//   hidden plant keeps its slots, in its place (the draws, their order and the pool are a load's):
//   its sphere's radius is -1, which no view's cull keeps, and every vertex of it lies at one point
//   (its scales and height a tiny HIDDEN.scale, which keeps the vertex stage's divisions finite)
//   HIDDEN.depth under its foot, under every orthographic camera's depth range, so the cameras that
//   draw every plant whole (the sun's map, the rain's bake) draw nothing of it, not even a leaf's
//   flutter at its foot. A resize writes the changed slots and uploads their ranges in place (three
//   writes a storage buffer's update ranges to the GPU buffer it made: no new buffer, bind group or
//   pipeline), culls every view again and keeps the stem widths the draws are listed by (`holds`) to
//   what stands; the draws' boxes stay the plants' as given, which hold every size, so the sun's
//   caster box is a load's whatever stands. What a plant's change makes stale beyond its own draws
//   (the sun's map, the haze's shadow history, the rain's collision map: weather/RainCollision.ts
//   `rebake`) is the caller's to redraw.
// - A kind that casts into no map of the sun (`casts` false: the sea floor's plants, under the
//   water) takes no part in the sun's map or the rain's bake; a map of its own draws it from a rest
//   caster (`restCaster`: one level's every plant at rest, placed as the vertex stage places them,
//   from arguments of its own).
// - Cameras: the view's perspective cameras draw through the cull, each through a view of its own
//   (CULL_VIEWS: the scene camera's 0, the sea's mirror camera's 1, `userData.cullView`), with its
//   own visible list, indirect arguments and switch distance (`userData.switchScale`, Lod.ts
//   `viewSwitchScale`), so neither undoes the other's cull. Any other (the sun's map, the
//   rain's collision bake: orthographic) draws every plant at its near level, whole, from arguments
//   of its own the CPU writes once (`whole`): the draws whose band starts at 0 take all their
//   instances, the rest cast no shadow and leave the bake. So the shadows and the rain's map stay
//   functions of the plants alone, not of the view (the stepped shadow redraws repeat a fresh
//   load's). Every draw is indirect with an instance count of 1 on the mesh, so the mesh keeps one
//   render object and program whatever the camera.
// - Chosen plants (`list`): a caller may draw plants it chooses, at their near level, whole and as
//   they stand in the wind (the highlight's copies, post/Highlight.ts). The kind keeps PLANT_LISTS
//   lists after the views' in the cull's visible list (VegetationCull.ts `writeList`), and a mesh
//   with `userData.plantList` reads its instances' slots from its list: one instanced draw a
//   prototype and part, whether the list holds one culm or a grove, with the programs the kind's
//   other draws have.
// - A per-object uniform reads the drawn object's draw (`userData.plantDraw`) and camera, so a depth
//   copy or a bake proxy over the mesh's geometry draws as its mesh does once it runs the mesh's
//   `onBeforeRender` and carries the field (`followPlantDraw`).
// - The draws' boxes (the sun's caster box reads them through `Box3.setFromObject`) hold the
//   plants.
// - The kinds a render draws are culled in one compute pass a view (`cullListed`): the draws' tests
//   below note each kind the render lists, and its first plant draw dispatches every listed kind's
//   cull at once: a pass a kind took about 4 % more of a moving frame's GPU time over the island
//   seen from the sea. Each kind's kernels write its own buffers alone, so the order and grouping
//   leave the results unchanged.
// - A draw is not listed for a perspective camera its band can hold none of its plants for
//   (`holds`, three/DrawingPipeline.ts): their feet's box lies wholly nearer than the band's start
//   for the narrowest stem or wholly beyond its end for the widest, a test the GPU's fold (the same
//   distance from the camera to a foot) never contradicts, so the image is unchanged; most of a
//   kind's levels hold nothing in a given view, and each would still cost three its listing and an
//   empty indirect draw in every pass that draws the plants: left out, the island's views drew
//   less than half as many plant draws and spent about a fifth less script time a frame.

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** One plant: an instance of a prototype. */
export interface PlantInstance {
	prototype: number;
	/** its foot (m, world) */
	x: number; y: number; z: number;
	/** its turn about the vertical (rad): the prototype's +x to the way it leans */
	yaw: number;
	/** its stem's height (m), the prototype's times `scale` */
	height: number;
	/** the prototype's height scale, the tube's scale across (`girth`) and everything else's (`limb`) */
	scale: number; girth: number; limb: number;
	/** its lean (rad) and the bow at its top (m): `stemAxis` */
	lean: number; bow: number;
	/** its wind's load: its main bend's load in fair's mean wind (Deform.ts mainBend's lambda_0) */
	load: number;
	/** its stem's width (m), which sets where it changes level */
	width: number;
	/** how far its parts reach out from its stem's axis (m), for its bounding sphere */
	reach: number;
	/** four values of the kind's own */
	look: readonly [ number, number, number, number ];
}

/** One draw: a prototype's part at one level, over the distances of its band. */
export interface PlantDraw {
	/** the root it draws in (`PlantInstances.roots`) */
	part: number;
	prototype: number;
	level: 0 | 1;
	geometry: THREE.BufferGeometry;
	/** the shares of the switch's start distance it draws from and to */
	band: readonly [ number, number ];
	/** 1 the near level fading out over the switch's band, -1 the far one fading in, 0 whole */
	fade: - 1 | 0 | 1;
}

/** The draws of one part of a prototype: its near and far geometry over the switch (see the
 * header). With `split` (an opaque part) whole draws outside the band and fading ones inside it;
 * without, one draw a level, fading across the band. */
export function levelDraws( part: number, prototype: number, near: THREE.BufferGeometry, far: THREE.BufferGeometry, split: boolean ): PlantDraw[] {

	const end = 1 + LEVEL_SWITCH.band;
	const draw = ( level: 0 | 1, geometry: THREE.BufferGeometry, band: readonly [ number, number ], fade: - 1 | 0 | 1 ): PlantDraw => ( { part, prototype, level, geometry, band, fade } );
	return split ? [
		draw( 0, near, [ 0, 1 ], 0 ), draw( 0, near, [ 1, end ], 1 ),
		draw( 1, far, [ 1, end ], - 1 ), draw( 1, far, [ end, Infinity ], 0 ),
	] : [ draw( 0, near, [ 0, end ], 1 ), draw( 1, far, [ 1, Infinity ], - 1 ) ];

}

/** A stem's axis at s (0 foot, 1 top, of its height h), upright at the origin, leaning out along +x
 * by `lean` (rad) and bowing over by `bow` (m) at the top: ( out, up ) offsets from the foot. The
 * vertex stage bends the prototypes' upright axes by the same curve (`plantPlace`). */
export function stemAxis( s: number, h: number, lean: number, bow: number ): { out: number; up: number } {

	return { out: s * h * Math.sin( lean ) + bow * Math.pow( s, 2.5 ), up: s * h * Math.cos( lean ) - bow * 0.35 * Math.pow( s, 4 ) };

}

/** A prototype's point ( x, y, z ) hanging from share `s` of the stem (on its tube with `tube`)
 * placed at rest for `plant`, in the world: the vertex stage's `plantPlace` on the CPU. */
export function plantPoint( plant: PlantInstance, x: number, y: number, z: number, s: number, tube: boolean, out = new THREE.Vector3() ): THREE.Vector3 {

	const hang = s * plant.height;
	// on the tube: across by the girth, along by the height; off it, about the point it hangs from
	const qx = tube ? x * plant.girth : x * plant.limb;
	const qy = tube ? y * plant.scale : hang + ( y - hang / plant.scale ) * plant.limb;
	const qz = tube ? z * plant.girth : z * plant.limb;
	const c = Math.cos( plant.yaw ), n = Math.sin( plant.yaw );
	const axis = stemAxis( s, plant.height, plant.lean, plant.bow );
	// the axis's lean and bow at s, less the upright axis's height there
	return out.set( plant.x + qx * c - qz * n + c * axis.out, plant.y + qy + axis.up - hang, plant.z + qx * n + qz * c + n * axis.out );

}

/** The per-vertex nodes a plant material builds on (`PlantInstances.vertex`): every node of the
 * vertex stage unless named a varying. */
export interface PlantVertex {
	/** a prototype point placed at rest in the world: by the vertex's own `plantPart` */
	place( point: V3 ): V3;
	/** a prototype direction turned with the plant */
	turn( direction: V3 ): V3;
	/** a prototype vertex's normal for the plant: on the stem's tube, sheared with the axis's lean
	 * and bow at the vertex's share of the height (`plantNormal`), then turned */
	normal( normal: V3 ): V3;
	/** the plant's foot, in the vertex stage and as a varying */
	foot: V3; footVarying: V3;
	/** its wind's load (Deform.ts mainBend's lambda_0) */
	load: F;
	/** the kind's own values, in the vertex stage and as a varying */
	look: V4; lookVarying: V4;
	/** the plant's scale (`PlantInstance.scale`) */
	scale: F;
}

/** A prototype's vertex placed for a plant material's vertex stage (`placeVertex`). */
export interface PlacedVertex {
	/** its rest position (world) */
	position: V3;
	/** its normal, turned with the plant */
	normal: V3;
	/** a limb attribute (TreeMesh.ts BRANCH_ATTRIBUTES: a point and its yield) placed as its vertex */
	limb( name: string ): V4;
	/** the wind's `leafSway` (TreeSurfaces.ts CrownWind): x the prototype's
	 * ( 1 - stiffness ) eta^2 */
	sway: V4;
	/** the plant's wind load (Deform.ts mainBend's `load`) */
	load: F;
	/** the plant's foot, the wind's root; and as a varying, for the fragment's per-plant values */
	root: V3; rootVarying: V3;
	/** assigns the turned normal: the material's `VegetationMotion.beforePosition` */
	before(): void;
}

/** The vertex of a prototype mesh, its `leafSway` (x the prototype's eta^2) and the plant's wind
 * load, placed by `v`. */
export function placeVertex( v: PlantVertex ): PlacedVertex {

	const sway = attribute<'vec4'>( 'leafSway', 'vec4' );
	const normal = v.normal( normalGeometry );
	return {
		position: v.place( positionGeometry ),
		normal,
		limb: ( name ) => {

			const limb = attribute<'vec4'>( name, 'vec4' );
			return vec4( v.place( limb.xyz ), limb.w );

		},
		sway,
		load: v.load,
		root: v.foot, rootVarying: v.footVarying,
		before: () => {

			normalLocal.assign( normal );

		},
	};

}

/** The share of the stem's height each vertex hangs from and whether it lies on the stem's tube
 * (1) or off it (0): every prototype carries it. */
export const PLANT_PART = 'plantPart';

// Places a prototype's point p hanging from share s of the stem (on the tube when `tube` is 1) by
// the plant's place ( x, y, z, yaw ), form ( scale, girth, limb, height ) and bend ( lean, bow, ... ).
const plantPlace = /*@__PURE__*/ Fn( ( [ p, s, tube, place, form, bend ]: [ V3, F, F, V4, V4, V4 ] ) => {

	const h = form.w;
	const hang = s.mul( h );
	// on the tube: across by the girth, along by the height; off it, about the point it hangs from
	const onTube = vec3( p.x.mul( form.y ), p.y.mul( form.x ), p.z.mul( form.y ) );
	const offTube = vec3( 0, hang, 0 ).add( p.sub( vec3( 0, hang.div( form.x ), 0 ) ).mul( form.z ) );
	const q = mix( offTube, onTube, tube ).toVar();
	const c = cos( place.w ), n = sin( place.w );
	const turned = vec3( q.x.mul( c ).sub( q.z.mul( n ) ), q.y, q.x.mul( n ).add( q.z.mul( c ) ) );
	// the axis's lean and bow at s (`stemAxis`), less the upright axis's height there
	const s2 = s.mul( s );
	const out = hang.mul( sin( bend.x ) ).add( bend.y.mul( s2 ).mul( sqrt( s ) ) );
	const up = hang.mul( cos( bend.x ).sub( 1 ) ).sub( bend.y.mul( 0.35 ).mul( s2 ).mul( s2 ) );
	return place.xyz.add( turned ).add( vec3( c.mul( out ), up, n.mul( out ) ) );

} ).setLayout( { name: 'plantPlace', type: 'vec3', inputs: [
	{ name: 'p', type: 'vec3' }, { name: 's', type: 'float' }, { name: 'tube', type: 'float' },
	{ name: 'place', type: 'vec4' }, { name: 'form', type: 'vec4' }, { name: 'bend', type: 'vec4' },
] } );

// A prototype's normal n at share s of the stem (on the tube when `tube` is 1), in the prototype's
// frame (+x the way the plant leans), for the plant's form and bend: the tube's rings move with the
// axis without turning (`plantPlace`), a shear ( x + o( y ), y + u( y ), z ), so its normal takes
// the shear's inverse transpose, ( b n.x, n.y - a n.x, b n.z ) for the axis's slope ( a, b ) =
// d( out, up ) / d( s h ) (`stemAxis`): the side the plant leans away from faces up as it leans.
// Off the tube a limb rides its node unturned, its normal as built.
const plantNormal = /*@__PURE__*/ Fn( ( [ n, s, tube, form, bend ]: [ V3, F, F, V4, V4 ] ) => {

	const h = form.w;
	const s2 = s.mul( s );
	const a = sin( bend.x ).add( bend.y.mul( 2.5 ).mul( s ).mul( sqrt( s ) ).div( h ) );
	const b = cos( bend.x ).sub( bend.y.mul( 1.4 ).mul( s2 ).mul( s ).div( h ) );
	const sheared = vec3( n.x.mul( b ), n.y.sub( n.x.mul( a ) ), n.z.mul( b ) ).normalize();
	return mix( n, sheared, tube );

} ).setLayout( { name: 'plantNormal', type: 'vec3', inputs: [
	{ name: 'n', type: 'vec3' }, { name: 's', type: 'float' }, { name: 'tube', type: 'float' },
	{ name: 'form', type: 'vec4' }, { name: 'bend', type: 'vec4' },
] } );

// a slot's record: the plant's place in the kind's list, and the draw
type PlantRecord = { plant: number; draw: PlantDraw };

/** A hidden plant (see the header): its scales and height, a power of two whose quotients the
 * vertex stage takes stay finite and whose products round away on its foot, and how far under its
 * foot its one point lies (m), past every orthographic camera's depth range. */
export const HIDDEN = { scale: 2 ** - 100, depth: 1e4 } as const;

/** `plant` at `size` of itself (0 < size <= 1; see the header): itself at 1. */
export function sizedPlant( plant: PlantInstance, size: number ): PlantInstance {

	if ( size === 1 ) return plant;
	return { ...plant, height: plant.height * size, scale: plant.scale * size, girth: plant.girth * size, limb: plant.limb * size, bow: plant.bow * size, width: plant.width * size, reach: plant.reach * size };

}

/** A plant's rank for thinning (0..1): a hash of its foot (cm), so the plants kept are a fair subset
 * whatever their order. */
const thinRank = ( plant: PlantInstance ) => hash3i( Math.round( plant.x * 100 ), Math.round( plant.z * 100 ), 7741 );

// The cull's views: the scene camera's (0) and the sea's mirror camera's (ocean/SeaMirror.ts).
const CULL_VIEWS = 2;
/** The lists of chosen plants a kind keeps (`PlantInstances.list`): one a slot of the highlight. */
export const PLANT_LISTS = 2;

/** The cull view a perspective camera draws the plants through: its `userData.cullView` (the sea's
 * mirror camera's 1), else the scene camera's 0. */
export function cullView( camera: THREE.Camera ): number {

	return ( camera.userData.cullView as number | undefined ) ?? 0;

}

// The kinds a render lists for each cull view (`holds`), culled together in one compute pass at the
// render's first plant draw (`cullListed`). Lists with a count, not sets nor arrays emptied: an
// emptied set takes a new table and an emptied array drops its storage, and filling them again each
// pass made garbage that outlived young collections and brought on the old generation's.
type Listed = { kinds: PlantInstances[]; count: number };
const listed: Listed[] = Array.from( { length: CULL_VIEWS }, () => ( { kinds: [], count: 0 } ) );
function list( to: Listed, kind: PlantInstances ): void {

	for ( let i = 0; i < to.count; i ++ ) if ( to.kinds[ i ] === kind ) return;
	to.kinds[ to.count ++ ] = kind;

}

/** Culls the kinds listed for view `view` with `kind` (each unless its view is unchanged) for
 * `camera`, in one compute pass (see the header); `debugFlags.plantCullPass = false`: `kind` alone,
 * a pass a kind. */
function cullListed( renderer: THREE.Renderer, camera: THREE.Camera, view: number, kind: PlantInstances ): void {

	const kinds = listed[ view ];
	if ( debugFlags.plantCullPass === false ) kinds.count = 0;
	list( kinds, kind );
	const kernels: THREE.ComputeNode[] = [];
	const far = viewSwitchScale( camera );
	for ( let i = 0; i < kinds.count; i ++ ) {

		const k = kinds.kinds[ i ];
		k.cull.far( view ).value = far;
		const pending = k.cull.pending( renderer, camera, view );
		if ( pending !== null ) kernels.push( ...pending );

	}
	kinds.count = 0;
	if ( kernels.length > 0 ) renderer.compute( kernels );

}

// sway room round a plant's sphere and box (m), past what the wind bends it within the sphere
const SWAY = 0.6;

// the kind's buffers, a vec4 a slot each (`writeSlot`)
const PAYLOAD = [ 'place', 'form', 'bend', 'look', 'level' ];
// a resize uploads its slots' runs up to this many, past them the one run spanning them (each run is
// a queue write a buffer: a world's amounts set at once would make thousands)
const SPAN_RUNS = 256;

// a size as a plant takes it: 0 to 1
function checkedSize( size: number ): number {

	if ( ! ( size >= 0 && size <= 1 ) ) throw new RangeError( `PlantInstances: a size of ${ size } (0 to 1)` );
	return size;

}

function badSizes( given: number, plants: number ): never {

	throw new RangeError( `PlantInstances: ${ given } sizes for ${ plants } plants` );

}

/** A kind's plants (see the header): its draws' meshes under `roots` (one root a part), drawn from
 * one cull. `material` makes each draw's material once the instances' nodes exist (`vertex`). */
export class PlantInstances {

	readonly roots: THREE.Group[];
	readonly meshes: THREE.Mesh[] = [];
	readonly cull: VegetationCull<PlantRecord>;
	private readonly draws: PlantDraw[];
	/** the plants, in the order given */
	readonly plants: readonly PlantInstance[];
	private nodes: PlantVertex | null = null;
	// whether the kind thins, and from what share of the switch's start (see the header)
	private readonly thin: boolean;
	private readonly thinFrom: number;
	// the share of the plants kept (see the header), and whether the plants carry their rank
	private readonly share: THREE.UniformNode<'float', number> | null;
	private readonly ranked: boolean;
	// each plant's size (see the header), and its place among its prototype's plants: its slot in
	// each of its prototype's draws past the draw's first
	private readonly sizes: Float64Array;
	private readonly placeOf: Int32Array;
	// each prototype's standing plants' narrowest and widest stem as drawn (`holds`), kept by a resize
	private readonly stems = new Map<number, { narrowest: number; widest: number }>();
	// the far level's share in the switch's band and the draw's sign, a varying (`vertex`)
	private fade: THREE.Node<'vec2'> | null = null;
	// every draw's arguments for the cameras that draw every plant at its near level (see the
	// header): written from the pool on the CPU, so the draws keep one instance count and one
	// render object whatever the camera (a count above 1 would key a mesh's program by the object)
	private readonly whole: THREE.IndirectStorageBufferAttribute;

	constructor( options: { name: string; parts: string[]; draws: PlantDraw[]; plants: PlantInstance[]; material: ( draw: PlantDraw, plants: PlantInstances ) => THREE.Material; thin?: boolean | { reference: number }; share?: THREE.UniformNode<'float', number>; casts?: boolean; sizes?: ArrayLike<number> } ) {

		this.draws = options.draws;
		this.plants = options.plants;
		const thin = this.thin = options.thin !== undefined && options.thin !== false;
		this.thinFrom = typeof options.thin === 'object' ? options.thin.reference : 1;
		const share = this.share = options.share ?? null;
		this.ranked = thin || share !== null;
		this.sizes = new Float64Array( options.plants.length ).fill( 1 );
		if ( options.sizes ) options.sizes.length === this.sizes.length ? this.sizes.set( Array.from( options.sizes, checkedSize ) ) : badSizes( options.sizes.length, this.sizes.length );
		// each plant's place among its prototype's plants: its slot in each of its prototype's draws
		const seen = new Map<number, number>();
		this.placeOf = Int32Array.from( options.plants, ( p ) => {

			const n = seen.get( p.prototype ) ?? 0;
			seen.set( p.prototype, n + 1 );
			return n;

		} );
		this.roots = options.parts.map( ( name ) => Object.assign( new THREE.Group(), { name } ) );
		const thinFrom = this.thinFrom, ranked = this.ranked;
		const payload: CullPayload<PlantRecord> = {
			buffers: PAYLOAD.map( ( name ) => ( { name, floats: 4, itemSize: 4 } ) ),
			origin: 'place',
			write: ( r, i, arrays ) => this.writeSlot( r, i, arrays ),
			sphere: ( r, _geometry, spheres, i ) => this.writeSphere( r, spheres, i ),
			// a draw keeps its plants inside its band of the switch's start distance
			// (`far`: the view's metres of distance per metre of stem width at the switch); a thinning
			// kind's, those its share keeps past the reference (Lod.ts THIN); a kind with a share kept,
			// those under it
			fold: { folded: ( slot, origin, camera, far, node ) => {

				const level = node( 'level' ).element( slot ).toVar();
				const d = length( origin.sub( camera ) );
				const start = level.w.mul( far );
				const out = d.lessThan( level.x.mul( start ) ).or( d.greaterThanEqual( level.y.mul( start ) ) );
				if ( ! ranked ) return out;
				const rank = node( 'bend' ).element( slot ).w;
				const kept: F = thin ? thinShareNode( d, start.mul( thinFrom ) ).mul( 1 + THIN.fade ).mul( share ?? 1 ) : share!;
				return out.or( rank.greaterThanEqual( kept ) );

			} },
		};
		this.cull = new VegetationCull( { name: options.name, payload, lod: { count: () => float( 1 ), on: uniform( 1 ), bands: uniform( 1, 'uint' ) }, views: CULL_VIEWS, lists: PLANT_LISTS }, this.batches( options.plants ) );
		this.whole = new THREE.IndirectStorageBufferAttribute( new Uint32Array( this.draws.length * 5 ), 1 );
		this.draws.forEach( ( draw, k ) => {

			const range = this.cull.ranges[ k ];
			range.indexCount.value = draw.geometry.index!.count;
			const geometry = new THREE.BufferGeometry();
			geometry.name = draw.geometry.name;
			geometry.setIndex( draw.geometry.index );
			for ( const [ name, attribute ] of Object.entries( draw.geometry.attributes ) ) geometry.setAttribute( name, attribute );
			geometry.boundingBox = new THREE.Box3();
			geometry.boundingSphere = new THREE.Sphere();
			const mesh = new THREE.Mesh( geometry, options.material( draw, this ) );
			mesh.name = `${ geometry.name } ${ [ 'near', 'far' ][ draw.level ] }${ draw.fade !== 0 ? ' fading' : '' }`;
			// (the cull decides what draws: three's test would read the prototype's box at the origin)
			mesh.frustumCulled = false;
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			mesh.userData.plantDraw = k;
			cullDrawsOf( geometry, this.holds( draw, options.plants ) );
			// the rain's bake and the sun's map draw the near level, whole (see the header), but a kind
			// that casts into neither
			if ( draw.band[ 0 ] !== 0 || options.casts === false ) {

				mesh.castShadow = false;
				mesh.userData.rainBake = false;

			}
			mesh.onBeforeRender = ( renderer, _scene, camera ) => {

				if ( ( camera as THREE.PerspectiveCamera ).isPerspectiveCamera ) {

					const view = cullView( camera );
					cullListed( renderer as unknown as THREE.Renderer, camera, view, this );
					geometry.setIndirect( this.cull.indirectOf( view ), range.indirectOffsets[ 0 ] );

				} else geometry.setIndirect( this.whole, k * 20 );

			};
			// (the arguments belong to this draw alone)
			mesh.onAfterRender = () => {

				( geometry as unknown as { indirect: unknown } ).indirect = null;

			};
			this.meshes.push( mesh );
			this.roots[ draw.part ].add( mesh );

		} );
		this.follow( this.box( options.plants ) );

	}

	/** The nodes every material of the kind places its vertices by (built once, shared). */
	vertex(): PlantVertex {

		if ( this.nodes ) return this.nodes;
		const cull = this.cull;
		// the drawn object's draw: its first slot in the pool, whether it draws the pool's slots
		// directly, and whether every plant of it is drawn whole (so drawn, or from a list: `list`)
		const listOf = ( object: THREE.Object3D | null ) => object?.userData.plantList as number | undefined;
		const start = uniform( 0, 'uint' ).onObjectUpdate( ( { object } ) => object ? cull.ranges[ object.userData.plantDraw as number ]?.start ?? 0 : undefined );
		const direct = uniform( 0 ).onObjectUpdate( ( { camera } ) => camera ? ( ( camera as THREE.PerspectiveCamera ).isPerspectiveCamera ? 0 : 1 ) : undefined );
		const whole = uniform( 0 ).onObjectUpdate( ( { camera, object } ) => camera ? ( ( camera as THREE.PerspectiveCamera ).isPerspectiveCamera && listOf( object ) === undefined ? 0 : 1 ) : undefined );
		const scale = uniform( 0 ).onObjectUpdate( ( { camera } ) => camera ? viewSwitchScale( camera ) : undefined );
		// the first slot in the visible list of the object's list, else of the camera's view (the sea's
		// mirror culls a view of its own)
		const base = uniform( 0, 'uint' ).onObjectUpdate( ( { camera, object } ) => {

			const list = listOf( object );
			return list !== undefined ? cull.listBase( list ) : camera ? cull.viewBase( cullView( camera ) ) : undefined;

		} );
		const at = start.add( instanceIndex );
		const slot = select( direct.greaterThan( 0.5 ), at, cull.node( 'visible', 'uint', true ).element( base.add( at ) ) ).toVar( 'plantSlot' );
		const read = ( name: string ) => cull.node( name, 'vec4', true ).element( slot ).toVar( `plant_${ name }` ) as unknown as V4;
		const place = read( 'place' ), form = read( 'form' ), bend = read( 'bend' ), look = read( 'look' ), level = read( 'level' );
		const part = attribute<'vec2'>( PLANT_PART, 'vec2' );
		const foot = place.xyz;
		// the far level's share in the switch's band, none drawn whole; the draw's sign
		const v = levelFade( length( foot.sub( cameraPosition ) ), level.w.mul( scale ) ).mul( float( 1 ).sub( whole ) );
		this.fade = varying( vec2( v, level.z ), 'vPlantFade' );
		// a thinning kind's plant, past the reference: shrunk as its rank nears the share kept,
		// widened by its distance's share (Lod.ts THIN); at its size where drawn whole, but for a share
		// kept (`share`), whose plants past it the cameras that draw every plant whole leave out:
		// every vertex placed as the prototype's foot (its point and its share of the stem times 0), so
		// a kept plant's vertices (times 1) are the ones without a share, to the bit
		let size: V3 | null = null;
		if ( this.thin ) {

			const thinned = mix( thinShareNode( length( foot.sub( cameraPosition ) ), level.w.mul( scale ).mul( this.thinFrom ) ), float( 1 ), whole ).toVar( 'plantShare' );
			const kept = this.share ? thinned.mul( this.share ) : thinned;
			const shrink = clamp( kept.mul( 1 + THIN.fade ).sub( bend.w ).div( kept.mul( THIN.fade ) ), 0, 1 );
			const widen = float( 1 ).div( sqrt( thinned ) );
			size = vec3( widen.mul( shrink ), shrink, widen.mul( shrink ) ).toVar( 'plantThin' );

		}
		const share = this.thin ? null : this.share;
		const turn = ( d: V3 ): V3 => {

			const c = cos( place.w ), n = sin( place.w );
			return vec3( d.x.mul( c ).sub( d.z.mul( n ) ), d.y, d.x.mul( n ).add( d.z.mul( c ) ) );

		};
		this.nodes = {
			place: ( point ) => {

				if ( share ) {

					const kept = step( bend.w, share );
					return plantPlace( point.mul( kept ), part.x.mul( kept ), part.y.mul( kept ), place, form, bend );

				}
				const placed = plantPlace( point, part.x, part.y, place, form, bend );
				return size ? foot.add( placed.sub( foot ).mul( size ) ) : placed;

			},
			turn,
			normal: ( n ) => turn( plantNormal( n, part.x, part.y, form, bend ) ),
			foot, footVarying: varying( foot, 'vPlantFoot' ),
			load: bend.z,
			look, lookVarying: varying( look, 'vPlantLook' ),
			scale: form.x,
		};
		return this.nodes;

	}

	/** Plant `i`'s size (see the header): 1 as given, 0 hidden. */
	size( i: number ): number {

		return this.sizes[ i ];

	}

	/** Plant `i` as it stands, at its size; null where it is hidden. */
	standing( i: number ): PlantInstance | null {

		const size = this.sizes[ i ];
		return size === 0 ? null : sizedPlant( this.plants[ i ], size );

	}

	/** Sets the sizes of the plants listed, each [ its place in the kind's list, its size from 0
	 * (hidden) to 1 (as given) ], on a running page too (see the header): writes the slots of each
	 * plant whose size changed and uploads them, and culls every view again. True when any size
	 * changed: the caller then redraws what the plants cast into (the sun's map, the haze's shadow
	 * history). */
	resize( sizes: Iterable<readonly [ number, number ]> ): boolean {

		const changed: number[] = [];
		for ( const [ i, size ] of sizes ) {

			if ( ! ( i >= 0 && i < this.sizes.length && Number.isInteger( i ) ) ) throw new RangeError( `PlantInstances: no plant ${ i } of ${ this.sizes.length }` );
			const value = checkedSize( size );
			if ( this.sizes[ i ] === value ) continue;
			this.sizes[ i ] = value;
			changed.push( i );

		}
		if ( changed.length === 0 ) return false;
		// each changed plant's slot in each draw of its prototype, written as a load writes it
		const arrays: Record<string, Float32Array> = {};
		for ( const name of PAYLOAD ) arrays[ name ] = this.cull.buffer( name ).array as Float32Array;
		const spheres = this.cull.buffer( 'spheres' ).array as Float32Array;
		const slots: number[] = [], prototypes = new Set<number>();
		for ( const i of changed ) {

			const prototype = this.plants[ i ].prototype;
			prototypes.add( prototype );
			this.draws.forEach( ( draw, k ) => {

				if ( draw.prototype !== prototype ) return;
				const slot = this.cull.ranges[ k ].start + this.placeOf[ i ];
				const record = { plant: i, draw };
				this.writeSlot( record, slot, arrays );
				this.writeSphere( record, spheres, slot );
				slots.push( slot );

			} );

		}
		// the slots' runs uploaded in place (three uploads a buffer's ranges at its next use and clears
		// them), or past a few hundred runs the one run that spans them all
		slots.sort( ( a, b ) => a - b );
		let runs: [ number, number ][] = [];
		for ( const slot of slots ) {

			const last = runs[ runs.length - 1 ];
			if ( last && slot <= last[ 0 ] + last[ 1 ] ) last[ 1 ] = Math.max( last[ 1 ], slot - last[ 0 ] + 1 );
			else runs.push( [ slot, 1 ] );

		}
		if ( runs.length > SPAN_RUNS ) runs = [ [ slots[ 0 ], slots[ slots.length - 1 ] - slots[ 0 ] + 1 ] ];
		for ( const name of [ ...PAYLOAD, 'spheres' ] ) {

			const buffer = this.cull.buffer( name );
			for ( const [ start, count ] of runs ) buffer.addUpdateRange( start * 4, count * 4 );
			buffer.needsUpdate = true;

		}
		for ( const prototype of prototypes ) this.measureStems( prototype );
		this.cull.invalidate();
		return true;

	}

	/** Sets list `list` (0 to PLANT_LISTS - 1; see the header) to the plants at these places of the
	 * kind's list, and returns what draws them: for each near draw that holds any, its geometry with
	 * their count as its instances, its material and the draw, which a mesh takes as its
	 * `plantDraw`, with `plantList` the list. A plant sized or hidden later follows. */
	list( list: number, which: readonly number[] ): { geometry: THREE.BufferGeometry; material: THREE.Material; draw: number }[] {

		const byPrototype = new Map<number, number[]>();
		for ( const i of which ) {

			const { prototype } = this.plants[ i ];
			let places = byPrototype.get( prototype );
			if ( ! places ) byPrototype.set( prototype, places = [] );
			places.push( this.placeOf[ i ] );

		}
		return this.draws.flatMap( ( d, draw ) => {

			const places = byPrototype.get( d.prototype );
			if ( ! places || d.level !== 0 || d.band[ 0 ] !== 0 ) return [];
			this.cull.writeList( list, draw, places );
			const key = draw * PLANT_LISTS + list;
			let geometry = this.listed.get( key );
			if ( ! geometry ) {

				this.listed.set( key, geometry = new THREE.InstancedBufferGeometry() );
				geometry.name = `${ d.geometry.name } listed`;
				geometry.setIndex( d.geometry.index );
				for ( const [ name, attribute ] of Object.entries( d.geometry.attributes ) ) geometry.setAttribute( name, attribute );

			}
			geometry.instanceCount = places.length;
			return [ { geometry, material: this.meshes[ draw ].material as THREE.Material, draw } ];

		} );

	}

	private readonly listed = new Map<number, THREE.InstancedBufferGeometry>();

	/** The plants of `level` at rest, for a map of the kind's own (see the header): a geometry that
	 * draws every one of them from arguments of its own, the world position of its vertex at rest
	 * (the plants past the share kept, `share`, collapsed). The level's one draw
	 * that runs on without end. `shape`: what the kind's material does to a prototype point by the
	 * plant's `look` before placing it, done here too so a plant's shadow falls where it stands. */
	restCaster( level: 0 | 1, shape?: ( point: V3, look: V4 ) => V3 ): { geometry: THREE.BufferGeometry; position: V3 } {

		const k = this.draws.findIndex( ( d ) => d.level === level && d.band[ 1 ] === Infinity );
		if ( k < 0 ) throw new Error( `PlantInstances: no draw of level ${ level } runs on without end` );
		const draw = this.draws[ k ], range = this.cull.ranges[ k ];
		const geometry = new THREE.BufferGeometry();
		geometry.name = `${ draw.geometry.name } at rest`;
		geometry.setIndex( draw.geometry.index );
		for ( const [ name, attribute ] of Object.entries( draw.geometry.attributes ) ) geometry.setAttribute( name, attribute );
		geometry.setIndirect( new THREE.IndirectStorageBufferAttribute( new Uint32Array( [ draw.geometry.index!.count, range.count, 0, 0, 0 ] ), 1 ) );
		const slot = uint( range.start ).add( instanceIndex );
		const read = ( name: string ) => this.cull.node( name, 'vec4', true ).element( slot ) as unknown as V4;
		const place = read( 'place' ), form = read( 'form' ), bend = read( 'bend' );
		const part = attribute<'vec2'>( PLANT_PART, 'vec2' );
		const point = shape ? shape( positionGeometry, read( 'look' ) ) : positionGeometry;
		const placed = plantPlace( point, part.x, part.y, place, form, bend );
		const position = this.share ? place.xyz.add( placed.sub( place.xyz ).mul( step( bend.w, this.share ) ) ) : placed;
		return { geometry, position };

	}

	/** Cuts `material` (a fading draw's: `PlantDraw.fade` not 0) by the level stipple (see the
	 * header): call once its alpha test and coverage are set. */
	useStipple( material: THREE.NodeMaterial ): void {

		this.vertex();
		const fade = this.fade!;
		const d = stippleThreshold().sub( fade.x );
		// near (+1) keeps t >= v, far (-1) keeps t < v; weighted, not selected: a select by a scalar is a
		// branch that would build the threshold again in each (docs/reference/three-behaviour.md, select())
		const above = step( 0, d );
		const keep = mix( float( 1 ).sub( above ), above, fade.y.mul( 0.5 ).add( 0.5 ) );
		// A dropped pixel's threshold lies above any alpha: three discards it, while a kept pixel
		// keeps its own test (its edge's coverage band). Added, not selected: the band's threshold
		// takes a derivative (Coverage.ts).
		const base = material.alphaTestNode ? material.alphaTestNode as F : float( material.alphaTest > 0 ? material.alphaTest : 0.5 );
		material.alphaTestNode = base.add( float( 1 ).sub( keep ).mul( 2 ) );

	}

	// each draw's records: every plant of its prototype, in the plants' order
	private batches( plants: PlantInstance[] ): CullBatchInput<PlantRecord>[] {

		return this.draws.map( ( draw ) => ( {
			records: plants.flatMap( ( p, plant ) => p.prototype === draw.prototype ? [ { plant, draw } ] : [] ),
			geometry: draw.geometry, blades: 1, floor: 1, caps: [ 1 ], bladeIndices: draw.geometry.index!.count,
		} ) );

	}

	// whether `draw`'s band can hold any of its plants for a camera (see the header): the bounds of
	// its plants' feet and of its standing plants' stem widths as drawn (`stems`, which a resize keeps)
	// against the band's distances, with a slack over the float rounding of the GPU's test
	private holds( draw: PlantDraw, plants: PlantInstance[] ): DrawTest {

		const feet = new THREE.Box3(), eye = new THREE.Vector3();
		for ( const p of plants ) if ( p.prototype === draw.prototype ) feet.expandByPoint( eye.set( p.x, p.y, p.z ) );
		if ( feet.isEmpty() ) return () => false;
		if ( ! this.stems.has( draw.prototype ) ) this.measureStems( draw.prototype );
		const stems = this.stems.get( draw.prototype )!;
		const [ from, to ] = draw.band, slack = 1e-3;
		return ( camera ) => {

			if ( ! ( camera as THREE.PerspectiveCamera ).isPerspectiveCamera ) return true;
			// (every plant of the prototype hidden: none to hold)
			if ( stems.widest === 0 ) return false;
			eye.setFromMatrixPosition( camera.matrixWorld );
			const far = viewSwitchScale( camera );
			const x = Math.max( Math.abs( eye.x - feet.min.x ), Math.abs( eye.x - feet.max.x ) );
			const y = Math.max( Math.abs( eye.y - feet.min.y ), Math.abs( eye.y - feet.max.y ) );
			const z = Math.max( Math.abs( eye.z - feet.min.z ), Math.abs( eye.z - feet.max.z ) );
			const holds = Math.hypot( x, y, z ) >= from * stems.narrowest * far * ( 1 - slack ) && feet.distanceToPoint( eye ) < to * stems.widest * far * ( 1 + slack );
			// (the render will draw the kind: its cull joins the view's one pass, `cullListed`)
			if ( holds ) list( listed[ cullView( camera ) ], this );
			return holds;

		};

	}

	// the narrowest and widest stem of `prototype`'s standing plants as drawn (both 0 when none
	// stands), into the object its draws' tests hold
	private measureStems( prototype: number ): void {

		let narrowest = Infinity, widest = 0;
		this.plants.forEach( ( p, i ) => {

			if ( p.prototype !== prototype || this.sizes[ i ] === 0 ) return;
			const width = sizedPlant( p, this.sizes[ i ] ).width;
			narrowest = Math.min( narrowest, width );
			widest = Math.max( widest, width );

		} );
		const stems = this.stems.get( prototype );
		const now = { narrowest: widest > 0 ? narrowest : 0, widest };
		if ( stems ) Object.assign( stems, now );
		else this.stems.set( prototype, now );

	}

	// slot `i`'s record (see the header): the plant at its size, or hidden
	private writeSlot( r: PlantRecord, i: number, arrays: Record<string, Float32Array> ): void {

		const size = this.sizes[ r.plant ], d = r.draw;
		const p = size === 0 ? this.plants[ r.plant ] : sizedPlant( this.plants[ r.plant ], size );
		if ( size === 0 ) {

			const t = HIDDEN.scale;
			arrays.place.set( [ p.x, p.y - HIDDEN.depth, p.z, p.yaw ], i * 4 );
			arrays.form.set( [ t, 0, 0, t ], i * 4 );
			arrays.bend.set( [ p.lean, 0, p.load, this.ranked ? thinRank( p ) : 0 ], i * 4 );

		} else {

			arrays.place.set( [ p.x, p.y, p.z, p.yaw ], i * 4 );
			arrays.form.set( [ p.scale, p.girth, p.limb, p.height ], i * 4 );
			arrays.bend.set( [ p.lean, p.bow, p.load, this.ranked ? thinRank( p ) : 0 ], i * 4 );

		}
		arrays.look.set( p.look, i * 4 );
		arrays.level.set( [ d.band[ 0 ], Math.min( d.band[ 1 ], 1e9 ), d.fade, p.width ], i * 4 );

	}

	// slot `i`'s bounding sphere: every pose of the plant at its size; a radius of -1, which no
	// view's cull keeps, for a hidden one
	private writeSphere( r: PlantRecord, spheres: Float32Array, i: number ): void {

		const size = this.sizes[ r.plant ];
		if ( size === 0 ) {

			spheres.set( [ 0, 0, 0, - 1 ], i * 4 );
			return;

		}
		const p = sizedPlant( this.plants[ r.plant ], size ), top = stemAxis( 1, p.height, p.lean, p.bow );
		// (the main bend turns a point about the foot, keeping its distance: past the chord's half as
		// the plant bows to the wind, so a share of its height besides)
		spheres.set( [ p.x + Math.cos( p.yaw ) * top.out / 2, p.y + top.up / 2, p.z + Math.sin( p.yaw ) * top.out / 2, Math.hypot( top.out, top.up ) / 2 + 0.3 * p.height + this.reach( p ) + SWAY ], i * 4 );

	}

	// the plants' box: the bounds of every plant's sphere (the cull's, `sphere` above)
	private box( plants: PlantInstance[] ): THREE.Box3 {

		const box = new THREE.Box3(), sphere = new THREE.Sphere();
		for ( const p of plants ) {

			const top = stemAxis( 1, p.height, p.lean, p.bow );
			sphere.center.set( p.x + Math.cos( p.yaw ) * top.out / 2, p.y + top.up / 2, p.z + Math.sin( p.yaw ) * top.out / 2 );
			sphere.radius = Math.hypot( top.out, top.up ) / 2 + 0.3 * p.height + this.reach( p ) + SWAY;
			box.union( sphere.getBoundingBox( new THREE.Box3() ) );

		}
		return box;

	}

	// how far a plant's parts reach out from its stem's axis, a thinning kind's at its widest (Lod.ts
	// THIN `least`)
	private reach( p: PlantInstance ): number {

		return this.thin ? p.reach / Math.sqrt( THIN.least ) : p.reach;

	}

	// the draws' counts and boxes from the pool
	private follow( box: THREE.Box3 ): void {

		const args = this.whole.array as Uint32Array;
		this.meshes.forEach( ( mesh, k ) => {

			const draw = this.draws[ k ], range = this.cull.ranges[ k ];
			// (first instance 0: an indirect draw honours another only with a feature; the vertex stage
			// adds the draw's start)
			args.set( [ draw.geometry.index!.count, draw.band[ 0 ] === 0 ? range.count : 0, 0, 0, 0 ], k * 5 );
			mesh.geometry.boundingBox!.copy( box );
			box.getBoundingSphere( mesh.geometry.boundingSphere! );

		} );
		this.whole.needsUpdate = true;

	}

}

/** A copy of a plant draw (a depth copy, a bake proxy) over its mesh's geometry draws as the mesh
 * does: call it from the copy's `onBeforeRender`, which runs the mesh's first. */
export function followPlantDraw( copy: THREE.Object3D, mesh: THREE.Object3D ): void {

	if ( mesh.userData.plantDraw !== undefined ) copy.userData.plantDraw = mesh.userData.plantDraw;

}
