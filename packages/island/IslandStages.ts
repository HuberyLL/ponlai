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
import { WIND_VIEW, shared, testSources, debugFlags, Vegetation, placeVegetation, vegetationCasters, bakeRainCollision, createMovingShadows, type RenderParts, type SurfCoast } from '../render/index.ts';
import type { SettingsQuery } from '../render/setup.ts';
import { settings as params } from './IslandSettings.ts';
import * as THREE from 'three/webgpu';
import { FreeCameraControls } from './camera/FreeCameraControls.ts';
import { IslandCameraControls } from './camera/IslandCameraControls.ts';
import { IslandTurn, landOutline, shallowsOutline } from './camera/IslandFraming.ts';
import type { LandOptions } from './world/WorldStart.ts';
import type { WorldSize } from './world/IslandShape.ts';
import { buildWorldMeshes } from './world/World.ts';
import { plantView, readAmounts, resourceView, type ResourceView } from './world/ResourceView.ts';
import type { WorldData } from './world/types.ts';
import { WorldFields } from './world/WorldFields.ts';
import { worldProgress, landFraming, plantsOn } from './world/WorldStart.ts';
import { buildChunkBorders } from './debug/ChunkBorders.ts';
import { buildWindArrows } from './debug/WindArrows.ts';
import { landBounds, LAND_REACH, ISLAND_PEAK } from './world/WorldShapes.ts';
import { SEA_LEVEL } from './world/ChunkDerived.ts';
import { sampleField, surfaceHeights } from './world/ChunkMerge.ts';
import { beachShare, BEACH_FACE } from './world/Terrain.ts';
import { LAND, LandLattice } from './world/LandLattice.ts';
import { walkPoints } from './world/WalkPath.ts';
import { plantIsland } from './world/IslandPlants.ts';
import { buildThings, type BuiltThing } from './things/Drawn.ts';
import { PLACED, type ThingSites } from './things/Placed.ts';
import { loadBambooLook, setGroveLand } from './things/bamboo/Groves.ts';
import { buildOutcrops, type OutcropView } from './things/outcrop/Draw.ts';
import { setPlants } from './world/PlantSwitch.ts';
import { loadVillager, type Villagers } from './characters/Villagers.ts';
import { PROPORTION_NAMES, type ProportionName, PROPORTIONS } from './characters/Proportions.ts';
import { type Body, parseBodies } from './characters/Ages.ts';
import { registerIslandClasses } from './world/IslandClasses.ts';
import { BARE_LOOKS, DRESSES, HANMING, bareLook } from './characters/looks.ts';
import type { LoadedWorld } from './world/WorldChunks.ts';
import type { Bounds } from '../render/data.ts';
import type { WorldMeshes } from './world/World.ts';
import type { Look } from './characters/looks.ts';
import type { Villager } from './characters/Villagers.ts';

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
	/** by the things' names */
	things: Partial<Record<string, BuiltThing>>;
	plants: ThingSites;
	resources: ResourceView;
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

// the top of the depth of the shadow map of what moves (m over the sea: a caster over it is clipped and
// casts nothing)
const AIR = ISLAND_PEAK + 10;

/** The shadow map of what moves (the islanders: lighting/MovingShadows.ts). Every
 * receiver multiplies it in, so it is made before any receiving material is built. */
export function createIslandShadows( render: RenderParts ) {

	createMovingShadows( render, { low: SEA_LEVEL, high: ISLAND_PEAK, top: SEA_LEVEL + AIR } );

}

/** What the page places on the land follows these two options: set before the world is taken in. */
export function readPlanting() {

	// `bamboo=cover,height` loads another look of the groves, `plants=off` none
	loadBambooLook( params.get( 'bamboo' ) );
	setPlants( plantsOn );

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
	// the groves follow the land
	setGroveLand( data.grids.terrain );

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

	const { scene } = render;
	const { data } = island;
	island.walk = walkPoints( data.walk );
	const world = buildWorldMeshes( data );
	island.world = world;
	scene.add( world.group );
	// out of the world's group and its one-time bakes
	const outcrops = staged( island ).outcrops = buildOutcrops( data.placed.outcrops, data.outcrops );
	scene.add( outcrops.mesh );
	island.worldInfo = { worldTriangles: world.triangles };
	const { worldCache, t0 } = staged( island );
	// eslint-disable-next-line ponlai/scene-clock -- the world's load time, logged
	console.info( `world: ${ worldCache.hits } of ${ worldCache.chunks + 1 } records from the cache (${ worldCache.cache })`, data.timings, 'triangles', world.triangles, 'in', Math.round( performance.now() - t0 ), 'ms' );

}

export function createWorldViews( render: RenderParts, island: IslandParts ) {

	const { scene } = render;
	const { data } = island;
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
	const { controls, data, world } = island;
	const { outcrops } = staged( island );
	const { frameLand } = framing;
	island.compileDraws = compileDraws;
	const vegetation = new Vegetation();
	// `flags=lightTest:N`: N white test sources over the land, for the local lights' cost tests
	const testLights = typeof debugFlags.lightTest === 'number' ? testSources( debugFlags.lightTest, island.landBox, ( x, z ) => island.land.inside( x, z ), surfaceHeights( data ), [] ) : [];
	render.localLights.add( { name: 'light test', cost: 'none', testMode: 'stateless', sources: () => testLights } );
	const plants = plantIsland( data );
	island.plants = plants;
	const things = buildThings( plants );
	for ( const { kinds } of Object.values( things ) ) for ( const kind of kinds ) vegetation.add( kind );
	island.things = things;
	// After a change the sun's map, the haze's shadow history and the rain's collision map (which the
	// haze's cover reads) are drawn again (the map once the load has baked it, below); the load's amounts
	// are the `amounts` option's (a debug load: the game shows its own once it has begun)
	island.resources = resourceView( outcrops, plantView(
		PLACED.filter( ( { resource } ) => resource ).map( ( thing ) => ( { thing, plants: things[ thing.name ].plants } ) ),
	), () => {

		render.invalidateSunShadow();
		render.pipeline.air.invalidate();
		render.rain!.rebakeCollision( renderer );

	} );
	const amounts = params.get( 'amounts' );
	if ( amounts !== null ) island.resources.show( ...readAmounts( amounts ) );
	// every kind is registered: the registry takes no more
	island.people = new THREE.Group();
	render.scene.add( island.people );
	placeVegetation( render, vegetation, { ground: [ world.group, outcrops.mesh, island.people ] } );
	// The figures cast through their own map, and the sea floor's stones only into the refracted one. The
	// game's props grow the box (`holdOpaque`).
	const sunCasters = new THREE.Box3();
	staged( island ).sunCasters = sunCasters;
	vegetationCasters( vegetation, { ground: [ world.group, outcrops.mesh ], box: sunCasters } );
	// (the island parts' caster columns come with the chunks, World.ts)
	sunShadow.setCasters( sunCasters, world.columns );
	// the island's terrain and the outcrops' stones are closed solids: they cast their front faces
	// (SunShadow)
	sunShadow.castFrontFaces( world.group );
	sunShadow.castFrontFaces( outcrops.mesh );
	// the camera grabs the island's ground and keeps its pivot over the land and the shallows round it
	controls.setIsland( world.grounds, shallowsOutline( island.data.seabedField, island.outline ) );
	frameLand();
	// Drops stop on the first surface they meet.
	bakeRainCollision( render, vegetation, { ground: [ world.group ], area: island.landBox } );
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

/** Holds a box that may rise above all the island grows (a game's prop): the sun's map grows to hold it. */
export function holdOpaque( render: RenderParts, island: IslandParts, box: THREE.Box3 ): void {

	const { sunCasters } = staged( island );
	if ( ! sunCasters.containsBox( box ) ) render.sunShadow.setCasters( sunCasters.union( box ) );

}

/** The island's part of a frame, in the order a page calls it between the render pipeline's
 * (FrameStages.ts): `moveCamera` after the weather and before the sky, `advanceIslanders` after the
 * relight and before the draw, whose first pass draws the shadow map of what moves (render's
 * lighting/MovingShadows.ts). */
export interface IslandFrame {
	/** `time` is the frame's timestamp (ms), `dt` the scene clock's step (s) before the pause, `rawDt` the
	 * wall clock's. */
	moveCamera( time: number, dt: number, rawDt: number ): void;
	/** The scene's own islander, where there is one. */
	advanceIslanders( dt: number ): void;
}

/** `view` is the app's camera view, read as each frame comes: the island view alone turns and zooms. */
export function createIslandFrame( render: RenderParts, island: IslandParts, { framing, view }: { framing: IslandFraming; view: { readonly camera: string } } ): IslandFrame {

	const { controls, islandTurn, freeControls } = island;
	const { poseIslandView, followFraming } = framing;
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

		advanceIslanders( dt ) {

			island.characters?.update( render.simTime, render.paused ? 0 : dt );

		},

	};

}

/** What a scene jump clears of the island's (post/SceneHistory.ts), read when the jump comes: the
 * islander is made late, or not at all. */
export function registerIslandHistories( render: RenderParts, island: IslandParts ) {

	render.history.onJump( 'islanders', () => island.characters?.reset() );

}
