// The app: the one place that assembles it, from the render pipeline's assembly and the island's stages.
//
// The app: the one place that assembles it, on the world's page (the title alone, before any world,
// is TitlePage.ts's, Opening.ts). It hands the render pipeline's assembly
// (render/index.ts `startScene`) the island's content: the island's stages (IslandStages.ts) and
// the app's own parts (app/: the camera views, the GUI, its part of the frame, of the scene jump
// and of the diagnostics), each in the slot between the render pipeline's stages where its
// statements stand. Between them it does only what joins two layers: it hands one layer's parts to
// another's stage, and it starts the game, whose start takes what it needs from the render
// pipeline's and the island's parts.
// - The slots run in the assembly's order and no other: the render pipeline's stages and the
//   island's alternate. The order in which materials are first built affects the rendered image
//   (docs/reference/three-behaviour.md, Build order).
// - Every wait is in a slot: a slot that ends in one returns its promise.
// - It imports each package through its entry points (render/index.ts, render/setup.ts,
//   render/browser.ts, island/index.ts, island/land.ts, game/sim/index.ts, and the game's own,
//   game/index.ts, by a dynamic import as the game starts; game/front.ts, the loading screen, through
//   LoadingScreen.ts), never a package's module by its
//   path. An entry point loads its whole package, and no module does anything at load that depends
//   on the order the modules load in.
// On the dev server and with ?debug (or ?profile) the assembly hands the scene to the capture and
// profiling tools as `window.__PONLAI__` with the island's handles (app/Diagnostics.ts):
// `establishScene( query )` jumps to a whole scene as a fresh load of `?<query>` draws it (the
// island's part: app/Scene.ts), and `loop` and `step` hold, resume and step the frame loop.
// the app's settings, which its entry (Boot.ts) installed before this module's imports load
import { QUALITY_CHOICE, PAGE_LOOK } from './PageSettings.ts';
import { TEST_MODE, highlight, startScene, type ExtraPass, type RenderParts } from '../packages/render/index.ts';
import { browserHost } from '../packages/render/browser.ts';
import { settings as params } from './AppSettings.ts';
import { FallingLeaves, leavesPass, setSoilStrength, islandBounceGround, Villagers, loadVillager, PROPORTIONS, createIslandCamera, createTrample, createIslandShadows, type IslandParts, bakeIslandGround, awaitWorld, createLand, createWorld, createWorldViews, createVegetation, holdOpaque, surfaceHeights, surfCoast, createBirdSplash, resourcePointing } from '../packages/island/index.ts';
import { islandRecordOf, topFromTiles } from '../packages/game/sim/index.ts';
// the game's version, which its saves record
import { version } from '../package.json';
import { worldJob, landOptions, world, savedIsland } from './WorldBoot.ts';
import { ISLAND_PEAK } from '../packages/island/land.ts';
import type { PageParts } from './Page.ts';
import { createCameraViews } from './CameraViews.ts';
import { islandFrame, islandLoop, addKeys, sceneDefaults } from './Frame.ts';
import { createGui, addLookFolders, addHazeFolders, addTuneFolder } from './Gui.ts';
import { islandHandles } from './Diagnostics.ts';
import { islandJump } from './Scene.ts';
import { LOADING } from './LoadingScreen.ts';
import { startFront } from './FrontStart.ts';
import { NEW_GAME_NAMES } from './Opening.ts';

const island = {} as IslandParts;
const page = {} as PageParts;
// (the render pipeline's parts, as the assembly builds them: every slot below runs once they exist)
let render = {} as RenderParts;

const ground = { soil: params.get( 'soil' ) !== '0' };
page.ground = ground;
setSoilStrength( ground.soil );
// The quality tier (Quality.ts): without ?quality it is high (QualityDetect.ts). The entry chose it
// with the settings (PageSettings.ts), since the anti-aliasing mode and other load-time settings are
// read as the modules load, before this code runs. The settings menu changes the tier on the running
// page (GraphicsControl.ts); the GUI's tier control and a first visit's measurement reload.
page.qualityChoice = QUALITY_CHOICE;
page.detector = null;
// The page is the game: its own islanders, a clock that drives the sky, the player's interface
// (packages/game/ui/GameUi.ts) and its front end (the title screen, the pause menu, the settings:
// packages/game/front/Front.ts); the GUI's Game folder and window.__PONLAI__.game drive the rest.
// `?review` makes it the art-review scene instead, with one islander walking a loop (the capture,
// parity and verify tools' page).
const GAME = ! params.has( 'review' );
page.GAME = GAME;
island.characters = null;
page.game = null;
page.front = null;
page.titleTurn = false;
// The bamboo leaves the wind takes off the island (world/FallingLeaves.ts), made once the world
// exists (the test mode leaves them out): their step is a pass the pipeline declares from this list.
island.fallingLeaves = null as FallingLeaves | null;

// The record of the island the game stands on and its saves keep (game/sim/grid.ts): a saved
// game's own, which the world was built from (WorldBoot.ts), else made from the world as generated,
// its walkable ground the chunks' walk tiles.
const islandOf = ( loaded: IslandParts[ 'worldCache' ] ) => savedIsland?.record ?? islandRecordOf( { ...loaded.land, land: island.land }, topFromTiles( loaded.tiles ) );

const host = browserHost( { canvasHost: document.getElementById( 'app' )!, loading: LOADING.element, onProgress: LOADING.progress } );
// The scene the query names (render/RenderStages.ts `sceneOptions`), the load's and a scene jump's alike,
// from the app's defaults (Frame.ts `sceneDefaults`); a parked weather loads on a debug page only.
await startScene( host, { look: PAGE_LOOK, defaults: sceneDefaults( GAME ) }, {
	afterScenes( scene ) {

		render = scene.render;
		page.shared = scene.shared;
		createIslandCamera( render, island );

	},
	afterSky() {

		createTrample( render, island );
		createCameraViews( render, island, page );

	},
	afterLight: () => createIslandShadows( render ),
	async afterEnvironment() {

		island.textures = await bakeIslandGround( render );

	},
	// The figures reach two metres above the ground; the rain's ceiling keeps a margin over them and
	// the plants on the land's highest top, so no drop falls through their tops.
	passes: () => ( { rainCeiling: ISLAND_PEAK + 4, extraPasses: [ leavesPass( () => island.fallingLeaves ) ] as ExtraPass[] } ),
	async ground() {

		island.worldCache = await awaitWorld( render, island, { worldJob } );
		createLand( render, island, { landOptions } );
		return { fields: island.fields, bounceGround: islandBounceGround( island.fields.beds, island.textures.soil ), shoreData: island.data.shore, coast: surfCoast( island ), swellHeading: island.data.grids.terrain.draw.swellHeading };

	},
	afterBounce: () => createWorld( render, island ),
	ambient() {

		createWorldViews( render, island );
		return { ambientData: island.data.ambient, world: { group: island.world.group, subsets: island.world.subsets, placed: island.floorLife.casters } };

	},
	async afterAmbient() {

		createVegetation( render, island, { framing: page.framing } );
		if ( GAME ) {

			// loaded only here, so the art-review page does not carry the game's code
			const { Game } = await import( '../packages/game/index.ts' );
			// the game's islanders and buildings for the profiler's content list
			// (packages/render/ContentList.ts): its view groups them, and a loaded game makes its view
			// again, so they are found when read
			const gameGroup = ( name: string ) => () => [ render.scene.getObjectByName( 'game' )?.getObjectByName( name ) ].filter( ( o ) => o !== undefined );
			render.content.add( 'islanders', gameGroup( 'islanders' ) );
			render.content.add( 'buildings', gameGroup( 'buildings' ) );
			// the ring under the pointer while a building is placed (PlacementPreview.ts), at the scene's top
			render.content.add( 'placement ring', () => [ render.scene.getObjectByName( 'chestPreview' ) ].filter( ( o ) => o !== undefined ) );
			page.game = await Game.start( {
				params, version, world, scene: render.scene, camera: render.camera, canvas: render.renderer.domElement, island: islandOf( island.worldCache ), islandVersion: savedIsland?.version, saves: island.worldCache.options.plants || savedIsland !== null, land: island.land, grids: island.worldCache.land.grids, height: surfaceHeights( island.data ),
				dayCycle: render.dayCycle, weather: render.weather, invalidateSunShadow: render.invalidateSunShadow, refreshEnvironment: render.refreshEnvironment,
				// A prop can rise above all the island grows: the sun's map fits its casters and the sea's reflection traces through its box, so both grow to hold it.
				holdOpaque: ( box ) => holdOpaque( render, island, box ),
				// the campfires' fire (packages/render/fire/Campfires.ts), lit by the game's hearths
				fires: render.campfires,
				// what the pointer meets of the trees and stones, and the highlight draws (world/ResourceHighlight.ts)
				pointing: resourcePointing( island ),
				// what the rules took hidden, what grew back shown at its size (world/ResourceView.ts)
				showResources: ( left, size ) => island.resources.show( left, size ),
				// the game's props, for the scene's pass and the sun's map (see compileDraws)
				compileDraws: island.compileDraws,
				// every islander in the scene islander's proportions (the `islander` URL option). A figure
				// is handed over once its pipelines are built, off the frame (GameView "First draws"): it
				// arrives after the game's first frame, and each load brings its own material, so the frame
				// that first drew it built its skinned pipelines (the scene's pass, then the shadow map of what
				// moves), and the first to point at it the highlight's.
				loadLook: async ( look, body ) => {

					const dress = island.GAME_LOOKS[ look % island.GAME_LOOKS.length ];
					const figure = await loadVillager( dress.base, dress.parts, PROPORTIONS[ island.islanderBuild.proportions ], dress.ages ? body : undefined );
					await render.latents.latent( 'opaque', [ figure.group ] );
					await render.movingShadows!.compile( render.renderer, render.scene, figure.group );
					await highlight.compile( highlight.copies( figure.group ) );
					return figure;

				},
				lookColours: ( look ) => island.GAME_LOOKS[ look % island.GAME_LOOKS.length ].colours,
				// the names the player gave a new world's game before the page reloaded into it (Opening.ts)
				names: NEW_GAME_NAMES,
				// the islanders' minds, asked by the server the page came from (tools/repo/vite-minds.mjs)
				minds: { base: `${ import.meta.env.BASE_URL }__minds/`, fetch: ( input, init ) => fetch( input, init ) },
				// what the page is: an automated browser's and the test mode's play with the stand-in, a
				// development build may choose a paid tier's model (packages/game/LiveMinds.ts)
				page: { automated: host.automated, testMode: TEST_MODE, development: import.meta.env.DEV },
			} );

		} else {

			island.characters = new Villagers( await island.buildIslander( island.islanderBuild.proportions ), island.walk, surfaceHeights( island.data ) );
			render.scene.add( island.characters.group );
			// the islanders for the profiler's content list (packages/render/ContentList.ts)
			render.content.add( 'islanders', [ island.characters.group ] );

		}
		render.mark( 'villagers' );

	},
	water: () => ( { fields: island.fields, landBox: island.landBox } ),
	async afterWater( { sizing } ) {

		page.resize = sizing.resize;
		createGui( render, island, page );
		// the game's developer controls (GameDebug.ts)
		if ( page.game ) await page.game.addDebugFolder( page.gui );
		addLookFolders( render, page );
		addTuneFolder( page );

	},
	afterHaze: () => addHazeFolders( render, page ),
	frame: () => islandFrame( render, island, page ),
	async afterWarmUp() {

		if ( ! render.profiler ) return;
		const { labelPasses } = await import( '../packages/render/debug/FrameProfiler.ts' );
		labelPasses( render.profiler, { scene: render.scene, waterScene: render.waterScene, rainScene: render.rainScene, pipeline: render.pipeline, sky: render.sky, rain: render.rain, sunShadow: render.sunShadow, refractedSun: render.refractedSun, fft: render.fft, stormSea: render.stormSea, groundBounce: render.groundBounce } );

	},
	async afterShared() {

		if ( page.game ) await startFront( render, island, page );
		// The falling leaves, which the warm-up ran before they existed, and their kernels are precompiled
		// as latents of the opaque pass, so the view that first finds them builds no pipeline.
		if ( island.fallingLeaves ) await render.latents.latent( 'opaque', [ island.fallingLeaves.mesh ], [ island.fallingLeaves.kernel, island.fallingLeaves.prewarm ] );
		// the seabirds (unless `birds=off`), the same way, and their splashes; their draws and the
		// crabs' into the shadow map of what moves
		if ( island.birds ) {

			await render.latents.latent( 'opaque', [ island.birds.mesh ] );
			await createBirdSplash( render, island );

		}
		// the shore's crustaceans (unless `crabs=off`), the same way
		if ( island.crabs ) await render.latents.latent( 'opaque', [ island.crabs.group, island.crabs.sea ] );
		// (the lobsters cast into the swimmers' shadow map, which compiled its casters before them)
		if ( island.crabs?.lobsters ) await page.shared.swimmerShadows.prepare( render.renderer, render.waveMaps );
		if ( island.birds || island.crabs ) await render.movingShadows!.compileCasters( render.renderer );

	},
	...islandLoop( () => render, page ),
	jump: () => islandJump( render, island, page ),
	handles: () => islandHandles( render, island, page ),
} );
addKeys( render, page );
