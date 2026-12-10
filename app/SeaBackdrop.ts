// The title's live backdrop: the open sea and the sky alone, the camera drifting low over the water.
//
// The live title backdrop (TitleBackdrop.ts): the render pipeline's open sea and sky, with no island
// and no world, assembled through the render pipeline's assembly (render/index.ts `startScene`) on
// its neutral open-sea inputs (NeutralInputs.ts), as the sea test scene stands (app/scenes/
// ScenePage.ts), and drawn with the island's look (PageSettings.ts `PAGE_LOOK`), so the title's sea
// is the game's sea.
// - The scene: a clear afternoon (TITLE_HOUR) on the island's 48-minute day, the weather held clear
//   (the address's `hour`, `weather` and the other scene options still apply, as on any page); the
//   sun, the clouds and the waves move as they do in the game.
// - The camera floats low over the water (EYE), drifting slowly round a wide circle, and looks out
//   past the title toward the sun's side of the sky: the sun stands to the right of the middle
//   (SUN_ASIDE), so the glitter lies away from the title on the left, and the heading sways a little.
//   The drift follows the scene clock's step, so a paused page holds still.
// - The open sea's floor lies DEPTH under the sea, deep enough that the water's own colour shows; it
//   is the only thing in the scene, and nothing casts into the sun's map.
// - No GPU timing chooses the tier here: the page builds the stored choice, or the tier's default,
//   and a first visit's measurement waits for the first world's load (QualityDetect.ts).
// - Its load reports no stages: the loading screen before it is plain dark, and lifts in a short fade
//   once the first frame is drawn, the front end already standing under it, so the whole title
//   comes in together (LoadingScreen.ts).
import * as THREE from 'three/webgpu';
import { startScene, bakeRainCollision, defaultPlant, placeVegetation, neutralBounceGround, neutralFields, neutralSeaLattice, OPEN_SEA_SHORE, Vegetation, underwaterLight, UnderwaterLightingModel, writeMeter, type RenderParts, type Shared } from '../packages/render/index.ts';
import { browserHost } from '../packages/render/browser.ts';
import type { PlayerSettings } from '../packages/game/index.ts';
import { GRAPHICS_STORE, PAGE_LOOK, QUALITY_CHOICE, STORED_GRAPHICS } from './PageSettings.ts';
import { currentGraphics } from './GraphicsSettings.ts';
import { createGraphicsControl } from './GraphicsControl.ts';
import { STANDARD_PICTURE, applyPicture } from './PlayerControl.ts';
import { LOADING } from './LoadingScreen.ts';
import type { TitleBackdrop } from './TitleBackdrop.ts';

// the scene: the hour it opens at, the island page's day length (s)
const TITLE_HOUR = 16.5, DAY_LENGTH = 2880;
// the open sea: the fields' half-width and the floor's depth under the sea (m), its albedo
const FIELD_HALF = 64, DEPTH = 40, FLOOR = 0.18, FLOOR_RADIUS = 1200;
// the camera: the eye over the sea (m), its drift's radius (m) and period (s), the heading's sway
// (degrees, and its period, s), the sun's place right of the middle (degrees), the view's tilt up
// (degrees) and its vertical fov (degrees)
const EYE = 2.4, DRIFT_RADIUS = 30, DRIFT_PERIOD = 600, SWAY = 4, SWAY_PERIOD = 97, SUN_ASIDE = 18, TILT = 2.5, FOV = 40;

const UP = new THREE.Vector3( 0, 1, 0 );

/** The open sea's floor, lit as everything that reaches under the water is (lighting/Underwater.ts). */
function seaFloor( render: RenderParts, shared: Shared, height: number ): THREE.Mesh {

	const material = new THREE.MeshStandardNodeMaterial( { roughness: 0.9, metalness: 0 } );
	material.color.setRGB( FLOOR, FLOOR, FLOOR, THREE.LinearSRGBColorSpace );
	material.name = 'title floor';
	const light = underwaterLight( shared, render.waveMaps );
	( material as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new UnderwaterLightingModel( light );
	writeMeter( material );
	const floor = new THREE.Mesh( new THREE.CircleGeometry( FLOOR_RADIUS, 64 ).rotateX( - Math.PI / 2 ), material );
	floor.name = 'title floor';
	floor.position.y = height;
	floor.receiveShadow = true;
	floor.updateMatrixWorld( true );
	return floor;

}

/** Starts the live sea behind the title; `ready` runs once its parts exist, before it first shows. */
export async function startSeaBackdrop( ready: ( backdrop: TitleBackdrop ) => Promise<void> | void ): Promise<TitleBackdrop> {

	const host = browserHost( { canvasHost: document.getElementById( 'app' )!, loading: LOADING.element } );
	let neutral!: ReturnType<typeof neutralFields>;
	let floor!: THREE.Mesh;
	const world = new THREE.Group();
	world.name = 'title sea';
	let backdrop: TitleBackdrop | null = null;
	let picture = STANDARD_PICTURE;
	// the sea's mean level (m), and the drift's own clock (s), stepped by the scene clock's step
	let sea = 0;
	let drift = 0;

	const pose = ( render: RenderParts ) => {

		const { camera, sky } = render;
		const a = drift / DRIFT_PERIOD * 2 * Math.PI;
		camera.position.set( DRIFT_RADIUS * Math.cos( a ), sea + EYE, DRIFT_RADIUS * Math.sin( a ) );
		// the heading: the sun's, turned so the sun stands SUN_ASIDE right of the middle, swaying
		const key = sky.keyDir;
		const sunHeading = Math.atan2( key.x, key.z );
		const heading = sunHeading + THREE.MathUtils.degToRad( SUN_ASIDE + SWAY * Math.sin( drift / SWAY_PERIOD * 2 * Math.PI ) );
		const tilt = THREE.MathUtils.degToRad( TILT );
		const look = new THREE.Vector3( Math.sin( heading ) * Math.cos( tilt ), Math.sin( tilt ), Math.cos( heading ) * Math.cos( tilt ) );
		camera.up.copy( UP );
		camera.lookAt( look.add( camera.position ) );
		camera.updateMatrixWorld();

	};

	await startScene( host, { look: PAGE_LOOK, defaults: { hour: TITLE_HOUR, dayLength: DAY_LENGTH, weather: 'clear' } }, {
		afterSky( { render, shared } ) {

			sea = shared.waterLevel.value;
			render.camera.fov = FOV;
			render.camera.updateProjectionMatrix();
			pose( render );

		},
		// (the rain's ceiling over the sea: clear weather has no rain, but the pass is built)
		passes: () => ( { rainCeiling: sea + 8, extraPasses: [] } ),
		ground( { shared } ) {

			neutral = neutralFields( { half: FIELD_HALF, shore: OPEN_SEA_SHORE, floor: sea - DEPTH, xform: shared.shoreXform.value } );
			return { fields: neutral.fields, bounceGround: neutralBounceGround( { ground: sea - DEPTH, albedo: [ FLOOR, FLOOR, FLOOR ] } ), shoreData: neutral.shoreData };

		},
		afterBounce( { render, shared } ) {

			floor = seaFloor( render, shared, sea - DEPTH );
			world.add( floor );
			render.scene.add( world );
			world.updateMatrixWorld( true );

		},
		ambient: () => ( { ambientData: neutralSeaLattice( { sea } ), world: { group: world } } ),
		afterAmbient( { render, shared } ) {

			// no plants: the registry is placed empty and closes
			const vegetation = new Vegetation( ( sites, kindName ) => defaultPlant( shared, sites, kindName ) );
			placeVegetation( render, vegetation, { ground: [ floor ] } );
			// nothing casts: the sun's map is given a box at the surface to fit
			render.sunShadow.setCasters( new THREE.Box3( new THREE.Vector3( - 1, sea, - 1 ), new THREE.Vector3( 1, sea + 1, 1 ) ) );
			bakeRainCollision( render, vegetation, { ground: [ floor ], area: neutral.bounds } );

		},
		water: () => ( { fields: neutral.fields, landBox: { x0: - 1, z0: - 1, x1: 1, z1: 1 } } ),
		frame: ( { render } ) => ( {
			content: () => ( {
				afterDay( _time, _dt, rawDt ) {

					// the drift at the menu's pace, held by a paused page
					if ( ! render.paused ) drift += rawDt;
					pose( render );
					backdrop?.onFrame();

				},
			} ),
			setup( frame ) {

				const graphics = createGraphicsControl( render, frame, null, currentGraphics( STORED_GRAPHICS, QUALITY_CHOICE.tier ), GRAPHICS_STORE );
				backdrop = {
					graphics,
					picture: ( settings: PlayerSettings ) => { picture = applyPicture( render, settings, picture ); },
					onFrame: () => undefined,
				};

			},
		} ),
		async afterShared() {

			await ready( backdrop! );

		},
		// the loading screen lifts once the ambient light's first relight is in (nothing casts)
		revealWait: ( { render }, until ) => ! render.ambientRelight.ready &&
			// eslint-disable-next-line ponlai/scene-clock -- the loading screen's longest wait: when it lifts, not what is drawn
			performance.now() < until,
	} );
	return backdrop!;

}
