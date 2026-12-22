// The app: the one place that assembles it, from the render pipeline's assembly and the island's stages.
//
// It hands `startScene` (render/index.ts) the island's content, each part in the slot between the
// render pipeline's stages where its statements stand, and does itself only what joins two layers.
// - The slots run in the assembly's order and no other. The order in which materials are first
//   built affects the rendered image (docs/reference/three-behaviour.md, Build order).
// - Every wait is in a slot: a slot that ends in one returns its promise.
// - It imports each package through its entry points, never a package's module by its path. An
//   entry point loads its whole package, and no module does anything at load that depends on the
//   order the modules load in.
import { QUALITY_CHOICE, PAGE_LOOK } from './PageSettings.ts';
import { TEST_MODE, highlight, startScene, type ExtraPass, type RenderParts } from '../packages/render/index.ts';
import { browserHost } from '../packages/render/browser.ts';
import { settings as params } from './AppSettings.ts';
import { FallingLeaves, leavesPass, setSoilStrength, Villagers, loadVillager, PROPORTIONS, createIslandCamera, createTrample, createIslandShadows, type IslandParts, bakeIslandGround, awaitWorld, createLand, createWorld, createWorldViews, createVegetation, holdOpaque, surfaceHeights, surfCoast, createBirdSplash, resourcePointing } from '../packages/island/index.ts';
import { islandRecordOf, topFromTiles } from '../packages/game/sim/index.ts';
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
// (filled as the assembly builds the parts: every slot below runs once they exist)
let render = {} as RenderParts;

const ground = { soil: params.get( 'soil' ) !== '0' };
page.ground = ground;
setSoilStrength( ground.soil );
// The entry chose the tier with the settings (PageSettings.ts), since the anti-aliasing mode and
// other load-time settings are read as the modules load, before this code runs.
page.qualityChoice = QUALITY_CHOICE;
page.detector = null;
// `?review` makes the page the art-review scene instead of the game, with one islander walking a
// loop (the capture, parity and verify tools' page).
const GAME = ! params.has( 'review' );
page.GAME = GAME;
island.characters = null;
page.game = null;
page.front = null;
page.titleTurn = false;
// Made once the world exists (the test mode leaves them out); their step is a pass the pipeline
// declares from this list.
island.fallingLeaves = null as FallingLeaves | null;

// The record of the island the game stands on and its saves keep: a saved game's own, else made
// from the world as generated, its walkable ground the chunks' walk tiles.
const islandOf = ( loaded: IslandParts[ 'worldCache' ] ) => savedIsland?.record ?? islandRecordOf( { ...loaded.land, land: island.land }, topFromTiles( loaded.tiles ) );

const host = browserHost( { canvasHost: document.getElementById( 'app' )!, loading: LOADING.element, onProgress: LOADING.progress } );
// A parked weather loads on a debug page only.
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
		return { fields: island.fields, shoreData: island.data.shore, coast: surfCoast( island ), swellHeading: island.data.grids.terrain.draw.swellHeading };

	},
	afterGround: () => createWorld( render, island ),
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
			render.content.add( 'placement ring', () => [ render.scene.getObjectByName( 'chestPreview' ) ].filter( ( o ) => o !== undefined ) );
			page.game = await Game.start( {
				params, version, world, scene: render.scene, camera: render.camera, canvas: render.renderer.domElement, island: islandOf( island.worldCache ), islandVersion: savedIsland?.version, saves: island.worldCache.options.plants || savedIsland !== null, land: island.land, grids: island.worldCache.land.grids, height: surfaceHeights( island.data ),
				dayCycle: render.dayCycle, weather: render.weather, invalidateSunShadow: render.invalidateSunShadow, refreshEnvironment: render.refreshEnvironment,
				// A prop can rise above all the island grows: the sun's map fits its casters and the sea's reflection traces through its box, so both grow to hold it.
				holdOpaque: ( box ) => holdOpaque( render, island, box ),
				fires: render.campfires,
				pointing: resourcePointing( island ),
				// what the rules took hidden, what grew back shown at its size
				showResources: ( left, size ) => island.resources.show( left, size ),
				compileDraws: island.compileDraws,
				// A figure is handed over once its pipelines are built, off the frame (GameView
				// "First draws"): each load brings its own material, so the frame that first drew
				// it, or first highlighted it, would build its pipelines.
				loadLook: async ( look, body ) => {

					const dress = island.GAME_LOOKS[ look % island.GAME_LOOKS.length ];
					const figure = await loadVillager( dress.base, dress.parts, PROPORTIONS[ island.islanderBuild.proportions ], dress.ages ? body : undefined );
					await render.latents.latent( 'opaque', [ figure.group ] );
					await Promise.all( [ render.movingShadows!.compile( render.renderer, render.scene, figure.group ), highlight.compile( highlight.copies( figure.group ) ) ] );
					return figure;

				},
				lookColours: ( look ) => island.GAME_LOOKS[ look % island.GAME_LOOKS.length ].colours,
				names: NEW_GAME_NAMES,
				// the islanders' minds, asked by the server the page came from (tools/repo/vite-minds.mjs)
				minds: { base: `${ import.meta.env.BASE_URL }__minds/`, fetch: ( input, init ) => fetch( input, init ) },
				// an automated browser's and the test mode's play with the stand-in, a development
				// build may choose a paid tier's model (packages/game/LiveMinds.ts)
				page: { automated: host.automated, testMode: TEST_MODE, development: import.meta.env.DEV },
			} );

		} else {

			island.characters = new Villagers( await island.buildIslander( island.islanderBuild.proportions ), island.walk, surfaceHeights( island.data ) );
			render.scene.add( island.characters.group );
			render.content.add( 'islanders', [ island.characters.group ] );

		}
		render.mark( 'villagers' );

	},
	water: () => ( { fields: island.fields, landBox: island.landBox } ),
	async afterWater( { sizing } ) {

		page.resize = sizing.resize;
		createGui( render, island, page );
		if ( page.game ) await page.game.addDebugFolder( page.gui );
		addLookFolders( render, page );
		addTuneFolder( page );

	},
	afterHaze: () => addHazeFolders( render, page ),
	frame: () => islandFrame( render, island, page ),
	async afterWarmUp() {

		if ( ! render.profiler ) return;
		const { labelPasses } = await import( '../packages/render/debug/FrameProfiler.ts' );
		labelPasses( render.profiler, { scene: render.scene, waterScene: render.waterScene, rainScene: render.rainScene, pipeline: render.pipeline, sky: render.sky, rain: render.rain, sunShadow: render.sunShadow, refractedSun: render.refractedSun, fft: render.fft, stormSea: render.stormSea } );

	},
	async afterShared() {

		if ( page.game ) await startFront( render, island, page );
		// (each builds its draws as it is called, in this order; their pipelines are awaited together,
		// so the browser compiles them side by side)
		const compiles: Promise<void>[] = [];
		// The falling leaves, which the warm-up ran before they existed, and their kernels are precompiled
		// as latents of the opaque pass, so the view that first finds them builds no pipeline.
		if ( island.fallingLeaves ) compiles.push( render.latents.latent( 'opaque', [ island.fallingLeaves.mesh ], [ island.fallingLeaves.kernel, island.fallingLeaves.prewarm ] ) );
		// the same for the seabirds and their splashes; their draws and the crabs' go into the
		// shadow map of what moves too
		if ( island.birds ) {

			compiles.push( render.latents.latent( 'opaque', [ island.birds.mesh ] ), createBirdSplash( render, island ) );

		}
		if ( island.crabs ) compiles.push( render.latents.latent( 'opaque', [ island.crabs.group, island.crabs.sea ] ) );
		// (the lobsters cast into the swimmers' shadow map, which compiled its casters before them)
		if ( island.crabs?.lobsters ) compiles.push( page.shared.swimmerShadows.prepare( render.renderer, render.waveMaps ) );
		if ( island.birds || island.crabs ) compiles.push( render.movingShadows!.compileCasters( render.renderer ) );
		await Promise.all( compiles );

	},
	...islandLoop( () => render, page ),
	jump: () => islandJump( render, island, page ),
	handles: () => islandHandles( render, island, page ),
} );
addKeys( render, page );
