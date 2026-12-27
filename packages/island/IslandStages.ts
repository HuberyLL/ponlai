// The island's stages: the island built a stage at a time on the render pipeline's stages.
//
// The app (app/main.ts) calls them from the slots of the render pipeline's assembly (render/index.ts
// `startScene`), and each puts what it builds on the one IslandParts object. The rules of
// RenderStages.ts hold here too: the statements' order affects the rendered image, and a stage that
// ends in a wait returns its promise to the assembly.
// - The island's part of a frame is a set of stages too (`createIslandFrame`), which the app's tick
//   calls between the render pipeline's (FrameStages.ts); their order affects the rendered image.
// - The vegetation's stage registers every plant kind, then hands the registry to the render pipeline's
//   `placeVegetation`, which closes it: a kind is registered before that call or not at all.
// - The app's camera views (app/CameraViews.ts) need the document, so the app builds the island view's
//   framing (`IslandFraming`) and hands it to the stages that frame the land.
import { TEMPORAL, WIND_LEVELS, WIND_VIEW, shared, testSources, debugFlags, TEST_MODE, createDisplacementField, displacementField, Vegetation, defaultPlant, placeVegetation, vegetationCasters, bakeRainCollision, createMovingShadows, duskForce, nightGlowShare, sunElevationAt, type LayerParts, type RenderParts, type SurfCoast } from '../render/index.ts';
import type { SettingsQuery } from '../render/setup.ts';
import { settings as params } from './IslandSettings.ts';
import * as THREE from 'three/webgpu';
import { FreeCameraControls } from './camera/FreeCameraControls.ts';
import { IslandCameraControls } from './camera/IslandCameraControls.ts';
import { IslandTurn, landOutline, shallowsOutline } from './camera/IslandFraming.ts';
import { FallingLeaves } from './world/FallingLeaves.ts';
import { SeaLife, seaLifeLights } from './life/SeaLife.ts';
import { Birds } from './life/birds/Birds.ts';
import { FLIGHT_TOP, plantStands } from './life/birds/BirdsMotion.ts';
import { Crabs } from './life/crabs/Crabs.ts';
import { shoreLandOf } from './life/crabs/ShoreHomes.ts';
import { FloorLife } from './life/FloorLife.ts';
import { ISLAND_GRAPHICS, islandQuality, type ISLAND_RUNTIME_PARTS, type IslandQualityProfile } from './IslandQuality.ts';
import { SeaHabitat } from './life/SeaHabitat.ts';
import { ReefMap } from './life/ReefMap.ts';
import { bakeGroundTextures } from './materials/GroundTextures.ts';
import { setSoilGroves, setSoilLevels, setSoilShore } from './materials/Soil.ts';
import type { LandOptions } from './world/WorldStart.ts';
import type { WorldSize } from './world/IslandShape.ts';
import { buildWorldMeshes } from './world/World.ts';
import { plantView, readAmounts, resourceView, type ResourceView } from './world/ResourceView.ts';
import type { WorldData } from './world/types.ts';
import { WorldFields } from './world/WorldFields.ts';
import { worldProgress, landFraming, plantsOn } from './world/WorldStart.ts';
import { buildChunkBorders } from './debug/ChunkBorders.ts';
import { buildWindArrows } from './debug/WindArrows.ts';
import { buildGrass, plantGrass, grassKind, setMeadowDensity } from './world/Grass.ts';
import { buildYunpeng, yunpengKind, yunpengLights, setYunpengNight } from './world/Yunpeng.ts';
import { landBounds, LAND_REACH, ISLAND_PEAK } from './world/WorldShapes.ts';
import { SEA_LEVEL } from './world/ChunkDerived.ts';
import { bankShares, sampleField, surfaceHeights } from './world/ChunkMerge.ts';
import { beachShare, BEACH_FACE } from './world/Terrain.ts';
import { LAND, LandLattice } from './world/LandLattice.ts';
import { walkPoints } from './world/WalkPath.ts';
import { plantIsland } from './world/IslandPlants.ts';
import { bedSite, CLEARED, pickBed, STAND_KINDS, type PlantBed } from './world/PlantBed.ts';
import { layHamlet, type HamletPlan } from './world/HamletPlan.ts';
import { hamletFireLight, hamletLamp, hamletMesh } from './world/Hamlet.ts';
import { BuiltProbes } from './world/BuiltProbes.ts';
import { atFullUnderstory, setUnderstoryDensity } from './world/Understory.ts';
import { DRAWN, type BuiltThing, type DrawnThing } from './things/Drawn.ts';
import type { ThingFoot, ThingSites } from './things/Placed.ts';
import { loadBambooLook, setGroveLand } from './things/bamboo/Groves.ts';
import { looseLeaf } from './things/bamboo/Materials.ts';
import { outcropClearing } from './things/outcrop/Clearing.ts';
import { outcropDrawn, type OutcropView } from './things/outcrop/Draw.ts';
import { setPlants } from './world/PlantSwitch.ts';
import { loadVillager, type Villagers } from './characters/Villagers.ts';
import { Trample } from './world/Trample.ts';
import { PROPORTION_NAMES, type ProportionName, PROPORTIONS } from './characters/Proportions.ts';
import { type Body, parseBodies } from './characters/Ages.ts';
import { registerIslandClasses } from './world/IslandClasses.ts';
import { BARE_LOOKS, DRESSES, HANMING, bareLook } from './characters/looks.ts';
import type { GroundTextures } from './materials/GroundTextures.ts';
import type { LoadedWorld } from './world/WorldChunks.ts';
import type { Bounds } from '../render/data.ts';
import type { WorldMeshes } from './world/World.ts';
import type { Yunpeng } from './world/Yunpeng.ts';
import type { Look } from './characters/looks.ts';
import type { Villager } from './characters/Villagers.ts';
import { updateSwardTint } from './materials/SwardTint.ts';
import type { TrampleWalker } from './world/Trample.ts';

export interface IslandParts {
	target: THREE.Vector3;
	controls: IslandCameraControls;
	initialCameraPosition: THREE.Vector3;
	initialCameraQuaternion: THREE.Quaternion;
	initialCameraTarget: THREE.Vector3;
	islandTurn: IslandTurn;
	islandTurned: number;
	islandZoom: number;
	initialCameraFov: number;
	orbitMaxPolar: number;
	orbitMinDistance: number;
	freeControls: FreeCameraControls;
	trample: Trample;
	/** the island's layer of the runtime quality, which its stages register their parts on (render's
	 * QualityParts.ts) */
	quality: LayerParts<IslandQualityProfile, typeof ISLAND_RUNTIME_PARTS>;
	textures: GroundTextures;
	fallingLeaves: FallingLeaves | null;
	worldCache: LoadedWorld;
	data: WorldData;
	land: LandLattice;
	landBox: Bounds;
	landScale: number;
	onLand: ReturnType<typeof landFraming>[ 'onLand' ];
	outline: number[];
	landInfo: { seed: number; size: WorldSize; candidate: number; bounds: Bounds; centroid: { x: number; z: number }; scale: number; target: number[] };
	fields: WorldFields;
	walk: [ number, number ][];
	world: WorldMeshes;
	chunkView: { borders: boolean; lines: THREE.LineSegments | null };
	showChunkBorders: ( on: boolean ) => void;
	grass: THREE.Group;
	yunpeng: Yunpeng;
	seaLife: SeaLife;
	/** null with `birds=off` */
	birds: Birds | null;
	/** null with `crabs=off` */
	crabs: Crabs | null;
	floorLife: FloorLife;
	/** by the things' names */
	things: Partial<Record<string, BuiltThing>>;
	/** Builds a thing again from its module as edited, in the place of the one that stands
	 * (tools/kit/look.mjs). For an edit of its materials: what was read from its shape as it was placed
	 * (the sun's caster box, the rain's bake) stays, and so do the old one's buffers, until the page is
	 * loaded again. */
	rebuildThing: ( thing: DrawnThing<ThingFoot> | typeof outcropDrawn ) => void;
	/** null without `plantBed` */
	plantBed: PlantBed | null;
	/** null without `hamlet` */
	hamlet: HamletPlan | null;
	/** the ambient probes round what people built, baked again after the load */
	builtProbes: BuiltProbes;
	plants: ThingSites;
	resources: ResourceView;
	heldOpaque: THREE.Box3[];
	SCENE_LOOK: Look;
	GAME_LOOKS: readonly Look[];
	islanderBuild: { proportions: ProportionName };
	sceneBody: Body;
	buildIslander: ( name: ProportionName ) => Promise<Villager>;
	compileDraws: ( objects: THREE.Object3D[] ) => Promise<void>;
	characters: Villagers | null;
	/** the detailed people the address sets down (`people`), among the opaque prepass's roots from the start */
	people: THREE.Group;
	worldInfo: { worldTriangles: number };
}

/** What the island's stages hand one another: on the same object, off the IslandParts the app sees. */
interface StageParts {
	t0: number;
	/** the box of everything that casts into the sun's map (`setSunCasters`, `holdOpaque`) */
	sunCasters: THREE.Box3;
	outcrops: OutcropView;
}

function staged( island: IslandParts ): IslandParts & StageParts {

	return island as IslandParts & StageParts;

}

/** The app builds it (app/CameraViews.ts). */
export interface IslandFraming {
	frameLand(): void;
	/** the options (dist / polar / az) the island view was last posed at */
	readonly viewOptions: SettingsQuery<string>;
	/** poses the island view at `options`, the heading turned by `turn` (rad), at `zoom`, the camera
	 * left where it is */
	poseIslandView( options: SettingsQuery<string>, turn?: number, zoom?: number ): void;
	holdsFraming(): boolean;
	/** takes the camera to the island view's pose, at once */
	followFraming(): void;
}

export function createIslandCamera( render: RenderParts, island: IslandParts ) {

	const { renderer, camera } = render;
	island.quality = render.qualityParts.layer( ISLAND_GRAPHICS, islandQuality() );
	// the island's kinds for the kinds' view, registered before any of its materials builds
	registerIslandClasses();
	// The views are framed on the land once the world has loaded (frameLand): the island view just
	// holds the land and its ring of shallows (IslandFraming.ts); the others take the first island's
	// framing, moved to the land's centroid and scaled by its size. An explicit `dist` is in metres.
	island.target = new THREE.Vector3();
	// the hand moves it (IslandCameraControls.ts), the drags followed on the frame that draws them;
	// `cameraInput=off` (or the GUI's 'move by hand') holds the view at its framing
	const controls = new IslandCameraControls( camera, renderer.domElement );
	island.controls = controls;
	// the depth of field focuses on what the orbit looks at, on the screen centre in free flight
	// (post/LensEffects.ts)
	render.focusTarget = () => controls.enabled ? controls.target : undefined;
	controls.handInput = params.get( 'cameraInput' ) !== 'off';
	controls.minDistance = 22;
	controls.maxPolarAngle = THREE.MathUtils.degToRad( 82 );
	// the island view's pose (the R key, `setCameraView( 'island' )`); a scene jump and a resize set
	// it anew
	island.initialCameraPosition = new THREE.Vector3();
	island.initialCameraQuaternion = new THREE.Quaternion();
	island.initialCameraTarget = new THREE.Vector3();
	// the island view's turn about its pivot (rad from the query's heading) and its zoom (0 the farthest,
	// 1 the nearest: IslandFraming.ts)
	const islandTurn = new IslandTurn( renderer.domElement );
	island.islandTurn = islandTurn;
	// the held island view keeps its framing's distance; by hand the controls zoom it
	islandTurn.wheelZoom = 0;
	island.islandTurned = 0; island.islandZoom = 0;
	island.initialCameraFov = camera.fov;
	island.orbitMaxPolar = controls.maxPolarAngle;
	const orbitMinDistance = controls.minDistance;
	island.orbitMinDistance = orbitMinDistance;
	// The island view starts at the distance the game is played at, over the land's centre, looking 45
	// degrees down (`polar` 45, kept at every zoom): the ground read as a plan to lay a town on while
	// walls, the cliff's depth and the islanders still show (IslandFraming.ts `startDistance`).
	island.freeControls = new FreeCameraControls( camera, renderer.domElement );

}

export function createTrample( render: RenderParts, island: IslandParts ) {


	// Drawn after the islanders move each frame into the displacement field (vegetation/Displacement.ts);
	// across a cut its previous-frame data is not read.
	island.trample = new Trample( createDisplacementField( 2 * LAND.half ) );
	render.history.onCut( 'displacement field', () => displacementField?.cut() );

}

// the top of the depth of the shadow map of what moves (m over the sea): the highest a bird's body
// flies and a margin for its wings and its pitch (a caster over it is clipped and casts nothing)
const AIR = FLIGHT_TOP + 5;

/** The shadow map of what moves (the islanders, the birds, the crabs: lighting/MovingShadows.ts). Every
 * receiver multiplies it in, so it is made before any receiving material is built. */
export function createIslandShadows( render: RenderParts ) {

	createMovingShadows( render, { low: SEA_LEVEL, high: ISLAND_PEAK, top: SEA_LEVEL + AIR } );

}

/** Returns the ground's scans, which the entry awaits. */
export function bakeIslandGround( render: RenderParts ) {

	const { renderer } = render;

	// `bamboo=cover,height` loads another look of the groves, `plants=off` none: set before the ground's
	// textures, which follow them
	loadBambooLook( params.get( 'bamboo' ) );
	setPlants( plantsOn );
	return bakeGroundTextures( renderer );

}

export function awaitWorld( render: RenderParts, island: IslandParts, { worldJob }: { worldJob: Promise<LoadedWorld> } ) {

	const { setStatus } = render;

	worldProgress.show = ( text ) => setStatus( `${ worldProgress.cached ? 'Loading' : 'Generating' } the island…${ text }` );
	worldProgress.show( worldProgress.text );
	// eslint-disable-next-line ponlai/scene-clock -- the world's load time, logged
	staged( island ).t0 = performance.now();
	// a failed world must not leave the loading screen saying it is still generating
	return worldJob.catch( ( error: unknown ) => {

		setStatus( 'The island failed to generate (see the console).' );
		throw error;

	} );

}

export function createLand( render: RenderParts, island: IslandParts, { landOptions }: { landOptions: LandOptions } ) {

	const { mark } = render;
	const { target, worldCache } = island;
	worldProgress.show = null;
	const data = worldCache.data;
	island.data = data;
	mark( 'world' );
	island.land = LandLattice.fromBytes( data.land );
	island.landBox = landBounds( island.land );
	const { centroid, scale, onLand } = landFraming( island.land );
	island.landScale = scale;
	island.onLand = onLand;
	island.outline = landOutline( island.land );
	target.copy( onLand( 1.5, 0.5, 1 ) );
	// for the tools; `candidate` is the one the playability check kept (Playability.ts)
	island.landInfo = { seed: landOptions.worldSeed, size: landOptions.worldSize, candidate: island.worldCache.land.candidate, bounds: island.landBox, centroid, scale, target: target.toArray() };
	// The floor's height is the bed under the water (`waterBed`), which the sea reads for its depth: on
	// the floor's own field the beaches' shallows sank under the island's solid, and the sea took the sand
	// behind the waterline for water.
	island.fields = new WorldFields( { ...data, seabedField: waterBed( data ) }, shared.shoreXform.value );
	setSoilLevels( island.textures.soil, surfaceHeights( data ) );
	setSoilShore( island.textures.soil, data.shore, data.grids.terrain );
	// the groves follow the land, and the ground's floor lies under them
	setGroveLand( data.grids.terrain );
	setSoilGroves( island.textures.soil );

}

/**
 * The sea bed under the water (m), over the floor's field (`seabedField`'s cells): the ground's
 * height, and the height map where that is higher: under a cliff's wall the ground runs on lowered
 * inside the rock (WorldShapes.ts `groundUnderWall`), while the bed that is seen is the wall's foot
 * on the height map. The sea reads this (the world fields' floor) and so does the surf
 * (`surfCoast`): on the lowered ground its waves would break at the wall's foot and re-form over a
 * false trough inside the rock. The height map is used only inside a chunk (where the shore's
 * distance is under LAND_REACH: it is LAND_REACH where no chunk is, and the height map 0) and where
 * it is the higher.
 */
function waterBed( data: Pick<WorldData, 'surface' | 'seabedField' | 'shore'> ): WorldData[ 'seabedField' ] {

	const floor = data.seabedField, surface = data.surface.data, bed = floor.data.slice();
	for ( let j = 0; j < floor.nz; j ++ ) for ( let i = 0; i < floor.nx; i ++ ) {

		// the two fields share the bounds and the cell (FLOOR_CELL, SURFACE_CELL)
		const k = j * floor.nx + i;
		if ( surface[ k ] <= bed[ k ] ) continue;
		const x = floor.x0 + ( i + 0.5 ) * floor.cell, z = floor.z0 + ( j + 0.5 ) * floor.cell;
		if ( sampleField( data.shore, x, z ) < LAND_REACH ) bed[ k ] = surface[ k ];

	}
	return { ...floor, data: bed };

}

// the cell (m) of the fields the surf reads over the land lattice
const SURF_CELL = 2;

/** What the shore's surf reads of the island (render's ocean/ShoreWaves.ts). */
export function surfCoast( island: IslandParts ): SurfCoast {

	const n = 2 * LAND.half / SURF_CELL, terrain = island.data.grids.terrain;
	const data = new Float32Array( n * n );
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) data[ j * n + i ] = beachShare( terrain, - LAND.half + ( i + 0.5 ) * SURF_CELL, - LAND.half + ( j + 0.5 ) * SURF_CELL );
	const grid = { nx: n, nz: n, x0: - LAND.half, z0: - LAND.half, cell: SURF_CELL };
	return { beach: { data, ...grid }, floor: waterBed( island.data ), berm: BEACH_FACE.berm };

}

export function createWorld( render: RenderParts, island: IslandParts ) {

	const { scene, wind, waveMaps } = render;
	const { textures, data, fields } = island;
	island.walk = walkPoints( data.walk );
	// the floor's material reads it, the floor's life stamps it
	const reefMap = new ReefMap();
	const world = buildWorldMeshes( data, textures, shared, waveMaps, fields, reefMap );
	island.world = world;
	scene.add( world.group );
	// out of the world's group and its one-time bakes
	const outcrops = staged( island ).outcrops = outcropDrawn.build( data.placed.outcrops, data.outcrops, { textures, shared, waveMaps, fields } );
	scene.add( outcrops.mesh );
	const habitat = new SeaHabitat( data, island.landInfo.size );
	island.seaLife = new SeaLife( habitat, shared, waveMaps, render.simTime, render.sky.exposure.nightMeterLift );
	scene.add( island.seaLife.group );
	// The sea mirrors the birds (their mesh's box is the whole air: BirdBatch.ts). The sanderlings find
	// their beaches by the terrain's beach share.
	const terrain = data.grids.terrain;
	island.birds = params.get( 'birds' ) === 'off' ? null : new Birds( surfaceHeights( data ), habitat, waveMaps, ( x, z ) => beachShare( terrain, x, z ) );
	if ( island.birds ) {

		scene.add( island.birds.mesh );
		render.movingShadows!.addCaster( island.birds.batch.shadowMesh );

	}
	// The floor's life lies in the world's group: the refracted sun's map and the opaque prepass take it
	// with the floor; its seagrass and Sargassum are plants, registered with the vegetation
	// (`createVegetation`). A new share of the reef's colonies (the tier's `seaFloor`) lays the reef out
	// again, and the refracted sun's map is fitted and drawn again from scratch, as a load fits and draws
	// it.
	const floorLife = new FloorLife( habitat, shared, waveMaps, reefMap );
	island.floorLife = floorLife;
	island.quality.add( 'reef', ( q ) => {

		if ( floorLife.setDensity( q.seaFloor ) ) render.refractedSun.reset();

	} );
	world.group.add( island.floorLife.group );
	// out of the sea's mirror: the swimmers that never reach the surface, and the floor's life, every kind
	// of which stays deeper under the sea's level than the mirror's near plane (its tallest the Sargassum,
	// BEDS.clear under it in FloorLife.ts); its instanced draws would otherwise run their vertices in the
	// mirror for no pixel
	render.pipeline.seaMirror.leaveOut( ...island.seaLife.underSea(), island.floorLife.group );
	island.fallingLeaves = TEST_MODE ? null : new FallingLeaves( { shared, fields, soil: textures.soil, wind, atlas: looseLeaf.atlas() } );
	if ( island.fallingLeaves ) island.fallingLeaves.enabled = island.quality.loaded.fallingLeaves;
	island.quality.add( 'fallingLeaves', ( q ) => {

		if ( island.fallingLeaves ) island.fallingLeaves.enabled = q.fallingLeaves;

	} );
	island.worldInfo = { worldTriangles: world.triangles };
	const { worldCache, t0 } = staged( island );
	// eslint-disable-next-line ponlai/scene-clock -- the world's load time, logged
	console.info( `world: ${ worldCache.hits } of ${ worldCache.chunks + 1 } records from the cache (${ worldCache.cache })`, data.timings, 'triangles', world.triangles, 'in', Math.round( performance.now() - t0 ), 'ms' );

}

export function createWorldViews( render: RenderParts, island: IslandParts ) {

	const { scene } = render;
	const { data } = island;
	if ( island.fallingLeaves ) {

		// (out of the sea's mirror: world/FallingLeaves.ts)
		render.pipeline.seaMirror.leaveOut( island.fallingLeaves.mesh );
		scene.add( island.fallingLeaves.mesh );

	}
	// GUI Ground folder, ?chunkBorders
	const chunkView = { borders: params.has( 'chunkBorders' ), lines: null as THREE.LineSegments | null };
	island.chunkView = chunkView;
	const showChunkBorders = ( on: boolean ) => {

		if ( on && ! chunkView.lines ) scene.add( chunkView.lines = buildChunkBorders( data ) );
		if ( chunkView.lines ) chunkView.lines.visible = on;

	};
	island.showChunkBorders = showChunkBorders;
	showChunkBorders( chunkView.borders );
	// built only on a page that shows them (`windView`)
	if ( WIND_VIEW.arrows ) scene.add( buildWindArrows( data, shared.wind ) );

}

export function createVegetation( render: RenderParts, island: IslandParts, { framing }: { framing: IslandFraming } ) {

	const { mark, setStatus, renderer, sunShadow } = render;
	const { controls, data, world, textures, fields } = island;
	const { outcrops } = staged( island );
	const { frameLand } = framing;
	island.compileDraws = compileDraws;
	const grass = buildGrass( plantGrass( data.vegetation, data.rimGround, surfaceHeights( data ), bankShares( data ), outcropClearing( data.placed.outcrops ) ), shared );
	island.grass = grass;
	// the load's density the grass reads as it is built
	island.quality.add( 'meadow', ( q ) => setMeadowDensity( grass, q.grassDensity ) );
	// In the order the scene draws them; every list of vegetation below reads it.
	const vegetation = new Vegetation( ( sites, name ) => defaultPlant( shared, sites, name ) );
	vegetation.add( grassKind( grass ) );
	// parked: none stand (YunpengSites.ts); their glow is scaled by the exposure's night lift
	// (look/ExposureLook.ts)
	const yunpeng = buildYunpeng( data, shared, render.sky.exposure.nightMeterLift );
	island.yunpeng = yunpeng;
	vegetation.add( yunpengKind( yunpeng ) );
	// `flags=lightTest:N`: N white test sources over the meadow, for the local lights' cost tests, with
	// the light of stand-in clumps (the island may hold none)
	const testLights = typeof debugFlags.lightTest === 'number' ? testSources( debugFlags.lightTest, island.landBox, ( x, z ) => island.land.inside( x, z ), surfaceHeights( data ), yunpeng.sampleLights() ) : [];
	render.localLights.add( yunpengLights( yunpeng ) );
	// the moon jellies' light by night
	render.localLights.add( seaLifeLights( island.seaLife, () => render.simTime ) );
	render.localLights.add( { name: 'light test', cost: 'none', testMode: 'stateless', sources: () => testLights } );
	// (`plantBed`: the kinds' testbed on the land's most open stretch, the bamboo cleared from it and its
	// own planted there; `plantStand`: the bed, and one of its kinds or all of them over the island's
	// groves in place of their bamboo)
	const plants = plantIsland( data );
	island.plants = plants;
	const standKind = params.has( 'plantStand' ) ? params.get( 'plantStand' ) ?? '' : null;
	const stand = standKind === null ? null : { places: plants.bamboo ?? [], kinds: STAND_KINDS.filter( ( k ) => standKind === '' || k === standKind ) };
	const bed = params.has( 'plantBed' ) || stand ? pickBed( data, island.landInfo.centroid, stand ) : null;
	island.plantBed = bed;
	// (`hamlet`: the test hamlet's houses on the bed's stretch, the bamboo cleared round them, and its
	// fire's stand-in light)
	if ( bed && params.has( 'hamlet' ) ) throw new Error( 'the plant bed and the test hamlet stand on one stretch: take one of them' );
	const hamlet = params.has( 'hamlet' ) ? layHamlet( bedSite( data, island.landInfo.centroid ), surfaceHeights( data ) ) : null;
	island.hamlet = hamlet;
	// no worker until something is built
	island.builtProbes = new BuiltProbes( island.worldCache, render.ambient.lattice, ( change ) => {

		render.ambient.setLamps( change.lampRecords );
		render.ambient.probesChanged( change.ranges, change.before );

	} );
	if ( hamlet ) {

		const mesh = hamletMesh( hamlet );
		island.world.group.add( mesh );
		const lamp = hamletLamp( hamlet, render.sky.exposure.nightMeterLift );
		render.localLights.add( hamletFireLight( lamp ) );
		// (`flags=builtProbes:false`: the probes as the load baked them, to compare;
		// `flags=lampBounce:false`: without the light's bounce)
		if ( debugFlags.builtProbes !== false ) island.builtProbes.set( hamlet.pieces, debugFlags.lampBounce === false ? [] : [ lamp ] );

	}
	const r2 = hamlet ? hamlet.clear ** 2 : 0;
	const clearing = bed ?? ( hamlet && { holds: ( x: number, z: number ) => ( x - hamlet.centre.x ) ** 2 + ( z - hamlet.centre.z ) ** 2 <= r2 } );
	// a kind without art of its own (vegetation/DefaultPlant.ts)
	if ( bed ) vegetation.add( { name: 'bed default plant', sites: bed.defaults, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, cost: 'none', testMode: 'stateless' } );
	const things: IslandParts[ 'things' ] = {}, thingSites: ThingSites = {};
	for ( const thing of DRAWN ) {

		// (the island's own, then the bed's)
		const { name } = thing.placed, own = plants[ name ] ?? [];
		const kept = clearing && CLEARED.includes( name ) ? own.filter( ( p ) => ! clearing.holds( p.x, p.z ) ) : own;
		const sites = thingSites[ name ] = [ ...kept, ...bed?.things[ name ] ?? [] ];
		const built = things[ name ] = thing.build( sites, { shared, renderer } );
		for ( const kind of built.kinds ) vegetation.add( kind );

	}
	island.things = things;
	// the sun's map is drawn again without the plants left out
	const understory = Object.values( things ).flatMap( ( thing ) => thing!.kinds.some( ( { cost } ) => cost === 'understoryDensity' ) ? [ thing!.plants ] : [] );
	setUnderstoryDensity( understory, island.quality.loaded.understoryDensity );
	island.quality.add( 'understory', ( q ) => {

		// (the haze's shadow history holds the map's reads: dropped with it, as a load starts it)
		if ( setUnderstoryDensity( understory, q.understoryDensity ) ) { render.invalidateSunShadow(); render.pipeline.air.invalidate(); }

	} );
	// (the prepasses follow what is under a kind's root, so the roots stay and what they hold is changed)
	island.rebuildThing = ( thing ) => {

		if ( 'placed' in thing ) {

			const { name } = thing.placed, { kinds } = thing.build( thingSites[ name ]!, { shared, renderer } );
			things[ name ]!.kinds.forEach( ( { root }, k ) => root.clear().add( ...kinds[ k ].root.children ) );

		} else {

			outcrops.mesh.material = thing.material( { textures, shared, waveMaps: render.waveMaps, fields } );
			sunShadow.castFrontFaces( outcrops.mesh );

		}
		render.invalidateSunShadow();

	};
	// the lower kinds stand under a flight's clearance
	island.birds?.standOver( plantStands( thingSites ) );
	// After a change the sun's map, the haze's shadow history and the rain's collision map (which the
	// haze's cover reads) are drawn again (the map once the load has baked it, below); the load's amounts
	// are the `amounts` option's (a debug load: the game shows its own once it has begun)
	island.resources = resourceView( outcrops, plantView(
		DRAWN.filter( ( { placed } ) => placed.resource ).map( ( { placed } ) => ( { thing: placed, plants: things[ placed.name ]!.plants } ) ),
	), () => {

		render.invalidateSunShadow();
		render.pipeline.air.invalidate();
		atFullUnderstory( () => render.rain!.rebakeCollision( renderer ) );

	} );
	const amounts = params.get( 'amounts' );
	if ( amounts !== null ) island.resources.show( ...readAmounts( amounts ) );
	for ( const kind of island.floorLife.plantKinds ) vegetation.add( kind );
	// The crabs stand out of the world's group (its one-time bakes and the sun's casters), but in the
	// opaque prepass's roots, so the whole scene's screen-space shadows and ambient occlusion see them;
	// they cast into the shadow map of what moves, and the sea mirrors them (their draws' box is the whole
	// shore: CritterBatch.ts). The lobsters at the reef's foot are lit under the water: their group goes
	// in the scene alone, and their material takes the refracted sun's shadows as the sea floor's plants
	// do (`bindTerrain`).
	island.crabs = params.get( 'crabs' ) === 'off' ? null : new Crabs( shoreLandOf( data, plants ), { reef: island.seaLife.habitat, shared, waveMaps: render.waveMaps } );
	if ( island.crabs ) {

		render.scene.add( island.crabs.group, island.crabs.sea );
		render.refractedSun?.bindTerrain( island.crabs.sea, render.waveMaps );
		for ( const mesh of island.crabs.casters ) render.movingShadows!.addCaster( mesh );

	}
	// every kind is registered: the registry takes no more
	island.people = new THREE.Group();
	render.scene.add( island.people );
	placeVegetation( render, vegetation, { ground: [ world.group, outcrops.mesh, island.people, ...island.crabs ? [ island.crabs.group ] : [] ] } );
	// The figures cast through their own map, and the sea floor's stones only into the refracted one. The
	// game's props grow the box (`holdOpaque`).
	const sunCasters = new THREE.Box3();
	staged( island ).sunCasters = sunCasters;
	const heldOpaque: THREE.Box3[] = [];
	island.heldOpaque = heldOpaque;
	// the bamboo's crowns, with room to sway, and the yunpeng's stalks rise above the island too
	const bambooBox = new THREE.Box3();
	for ( const { root } of things.bamboo!.kinds ) bambooBox.expandByObject( root );
	heldOpaque.push( bambooBox.expandByScalar( 0.6 ), new THREE.Box3().setFromObject( yunpeng.root ) );
	vegetationCasters( vegetation, { ground: [ world.group, outcrops.mesh ], box: sunCasters } );
	for ( const box of heldOpaque ) sunCasters.union( box );
	// (the island parts' caster columns come with the chunks, World.ts)
	sunShadow.setCasters( sunCasters, world.columns );
	// the island's terrain and the outcrops' stones are closed solids: they cast their front faces
	// (SunShadow)
	sunShadow.castFrontFaces( world.group );
	sunShadow.castFrontFaces( outcrops.mesh );
	// the camera grabs the island's ground and keeps its pivot over the land and the shallows round it
	controls.setIsland( world.grounds, shallowsOutline( island.data.seabedField, island.outline ) );
	frameLand();
	// Drops stop on the first surface they meet: rock, turf, leaves (the meadow's blades are generated as
	// they draw, Grass.ts, and stay out of the bake). Every plant of the understory is in it, whatever its
	// density (Understory.ts).
	atFullUnderstory( () => bakeRainCollision( render, vegetation, { ground: [ world.group ], area: island.landBox } ) );
	mark( 'meshes' );
	setStatus( 'Waking the villagers…' );
	// The game's islanders take the looks in turn; the scene's walker the `look` URL option's, in the
	// `dress` option's dress, its proportions the `islander` option's (Proportions.ts; by default the
	// look's build). A Hanming islander has a sex and an age (characters/Ages.ts, FigureAge.ts): the
	// scene's walker the `body` URL option's (`F6`: a girl of six; a man of 30 by default), the game's
	// from the game (Game.ts).
	const sceneDress = params.get( 'dress' ) ?? '';
	const SCENE_LOOK = sceneDress === 'feather' ? HANMING : bareLook( Number( params.get( 'look' ) ) || 0, DRESSES[ sceneDress ] );
	island.SCENE_LOOK = SCENE_LOOK;
	island.GAME_LOOKS = BARE_LOOKS;
	island.islanderBuild = { proportions: ( PROPORTION_NAMES as string[] ).includes( params.get( 'islander' ) ?? '' ) ? params.get( 'islander' ) as ProportionName : SCENE_LOOK.build ?? 'medium' };
	const sceneBody: Body = { ...parseBodies( params.get( 'body' ) )[ 0 ] ?? { sex: 'male', age: 30 } };
	island.sceneBody = sceneBody;
	island.buildIslander = ( name: ProportionName ) => loadVillager( SCENE_LOOK.base, SCENE_LOOK.parts, PROPORTIONS[ name ], SCENE_LOOK.ages ? sceneBody : undefined );
	// Compiles what `objects` draw in the frame's passes ahead, off the frame, and uploads their buffers:
	// the scene's pass (a latent of the frame graph's opaque pass, under its target and MRT: the temporal
	// modes' velocity output is part of its pipelines' keys) and then the sun's map, one draw at a time
	// and in the order a frame first draws them: a pass into the map shares its material's nodes, and
	// compiled the other way round or side by side, the game's chest came out shaded differently from the
	// chest drawn without them.
	async function compileDraws( objects: THREE.Object3D[] ): Promise<void> {

		for ( const object of objects ) await render.latents.latent( 'opaque', [ object ] );
		const compiled = sunShadow.compileCasters( renderer, objects );
		if ( compiled ) await compiled;
		else console.warn( 'The sun\'s shadow map is not built yet: these draws compile their shadow pass when first drawn' );

	}

}

/** The seabirds' splashes, after the water: drawn where the storm's spray is (in the overlay's scene
 * under the temporal modes, else after the sea), and compiled with that pass (they are drawn from the
 * first frame, but the graph's warm-up ran before they existed). */
export function createBirdSplash( render: RenderParts, island: IslandParts ): Promise<void> {

	const splash = island.birds?.attachSplash( render.sprayLight );
	if ( ! splash ) return Promise.resolve();
	( TEMPORAL ? render.rainScene : render.waterScene ).add( splash.mesh );
	return render.latents.latent( TEMPORAL ? 'overlay' : 'water', [ splash.mesh ] );

}

/** Holds a box that may rise above all the island grows (a game's prop): the sun's map grows to hold it. */
export function holdOpaque( render: RenderParts, island: IslandParts, box: THREE.Box3 ): void {

	const { sunCasters } = staged( island );
	island.heldOpaque.push( box.clone() );
	if ( ! sunCasters.containsBox( box ) ) render.sunShadow.setCasters( sunCasters.union( box ) );

}

/** The island's part of a frame, in the order a page calls it between the render pipeline's
 * (FrameStages.ts): `moveCamera` after the weather and before the sky, `night` after the sky and before
 * the local lights, `tintSward` after them, `advanceLife` after the sea and before the relight,
 * `advanceIslanders` and `trample` after it and before the draw, whose first pass draws the shadow map
 * of what moves (render's lighting/MovingShadows.ts). */
export interface IslandFrame {
	/** `time` is the frame's timestamp (ms), `dt` the scene clock's step (s) before the pause, `rawDt` the
	 * wall clock's. */
	moveCamera( time: number, dt: number, rawDt: number ): void;
	/** The night's share of the island's own glow; returns the share its lights take (the render pipeline's
	 * `lightNight`). */
	night(): number;
	/** What a closed sky's light turns into in the sward (materials/SwardTint.ts). */
	tintSward( nightAmbient: number ): void;
	/** `walkers` are the islanders the birds keep from (none: null). */
	advanceLife( dt: number, walkers: readonly TrampleWalker[] | null ): void;
	/** The scene's own islander, where there is one. */
	advanceIslanders( dt: number ): void;
	/** The trail through the meadow of `walkers`, or of the scene's own islander when null. */
	trample( walkers: readonly TrampleWalker[] | null ): void;
}

const _view = new THREE.Matrix4();
// The weather's mean wind for the birds: a velocity in x, z, blowing from its heading toward the
// heading plus 180 degrees (sky/Weather.ts `windDirection`).
const _breeze = { x: 0, z: 0 };
function meanWind( { level, heading }: { level: keyof typeof WIND_LEVELS; heading: number } ): { x: number; z: number } {

	const speed = WIND_LEVELS[ level ].windSpeed, toward = ( heading + 180 ) * Math.PI / 180;
	_breeze.x = speed * Math.cos( toward );
	_breeze.z = speed * Math.sin( toward );
	return _breeze;

}

/** `view` is the app's camera view, read as each frame comes: the island view alone turns and zooms. */
export function createIslandFrame( render: RenderParts, island: IslandParts, { framing, view }: { framing: IslandFraming; view: { readonly camera: string } } ): IslandFrame {

	const { renderer, camera, sky } = render;
	const { controls, islandTurn, freeControls, trample } = island;
	const { poseIslandView, followFraming } = framing;
	// a debug page may force it (DayCycle.ts `duskForce`)
	const nightGlow = () => duskForce( 'nightGlow', nightGlowShare( sky.dayWindows, sky.elevation, sky.rising, shared.clouded.value ) );
	return {

		moveCamera( time, dt, rawDt ) {

			if ( freeControls.enabled ) freeControls.update( rawDt );
			else {

				islandTurn.enabled = controls.enabled && ! controls.handInput && view.camera === 'island';
				const turn = islandTurn.advance( dt ), zoom = THREE.MathUtils.clamp( island.islandZoom + islandTurn.zoom( dt ), 0, 1 );
				if ( zoom === 0 || zoom === 1 ) islandTurn.stopZoom();
				if ( turn !== 0 || zoom !== island.islandZoom ) {

					poseIslandView( framing.viewOptions, island.islandTurned + turn, zoom );
					followFraming();

				}
				controls.advance( dt, time );

			}

		},

		night: () => setYunpengNight( nightGlow() ),

		tintSward( nightAmbient ) {

			updateSwardTint( shared.swardTint.value, shared.clouded.value, duskForce( 'nightAmbient', nightAmbient ) );

		},

		advanceLife( dt, walkers ) {

			// the swimmers are posed only where they can lie in the camera's view; by night the reef's fish lie
			// in the reef, by the sun's elevation (SeaMotion.ts)
			island.seaLife.update( render.simTime, render.paused ? 0 : dt, _view.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse ), sky.elevation, nightGlow() );
			island.birds?.update( render.simTime, render.paused ? 0 : dt, meanWind( render.weather.windTarget ), sky.elevation, walkers ?? [] );
			// the sun's elevation at each of the crabs' steps, from the day's hour now and its length
			island.crabs?.update( render.simTime, render.paused ? 0 : dt, ( t ) => sunElevationAt( render.dayCycle.hour + ( t - render.simTime ) * 24 / render.dayCycle.dayLength ), walkers ?? [] );
			island.floorLife.update( render.simTime, render.paused ? 0 : dt, camera, renderer.domElement.height );
			island.fallingLeaves?.update( render.simTime, freeControls.enabled ? camera.position : controls.target, camera.position );

		},

		advanceIslanders( dt ) {

			island.characters?.update( render.simTime, render.paused ? 0 : dt );

		},

		trample( walkers ) {

			trample.update( walkers ?? ( island.characters ? [ island.characters ] : [] ), controls.target );

		},

	};

}

/** What a scene jump clears of the island's (post/SceneHistory.ts), each read when the jump comes: the
 * islander and the leaves are made late, or not at all. */
export function registerIslandHistories( render: RenderParts, island: IslandParts ) {

	render.history.onJump( 'islanders', () => island.characters?.reset() );
	render.history.onJump( 'falling leaves', () => island.fallingLeaves?.reset() );
	render.history.onJump( 'fish schools', () => island.seaLife.reset() );
	render.history.onJump( 'seabirds', () => island.birds?.reset() );
	render.history.onJump( 'crabs', () => island.crabs?.reset() );

}
