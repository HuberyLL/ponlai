// The island page's frame: its part of each frame, the quality detector and the keys.
//
// The order of the calls in the frame's slots affects the rendered image: a stage reads what the
// ones before it wrote in the same frame, so a new call goes in the slot its statements belong to.
//
// The game's page takes the keys only as a debug page (the dev server, `debug`, `profile`): a
// player's keys are the player's own (game/settings/PlayerSettings.ts).
import * as THREE from 'three/webgpu';
import { DAY_PRESETS, renderEvent, type RenderParts, type SceneContent, type SceneFrameSpec } from '../packages/render/index.ts';
import { isCameraInputTarget, createIslandFrame, type IslandParts } from '../packages/island/index.ts';
import { QualityDetector, qualityLines, rememberQuality } from './QualityDetect.ts';
import { DEBUG_PAGE } from './PageSettings.ts';
import { showLoadingView } from './LoadingScreen.ts';
import type { PageParts } from './Page.ts';

// the title's turn round the island (rad/s)
const TITLE_TURN = THREE.MathUtils.degToRad( 1.5 );
const UP = new THREE.Vector3( 0, 1, 0 );

function turnRound( camera: THREE.PerspectiveCamera, target: THREE.Vector3, angle: number ): void {

	camera.position.sub( target ).applyAxisAngle( UP, angle ).add( target );
	camera.lookAt( target );

}

export function islandFrame( render: RenderParts, island: IslandParts, page: PageParts ): SceneFrameSpec {

	const { profiler, renderer, DPR_CAP, weather } = render;
	const { poseIslandView, holdsFraming, followFraming } = page.framing;
	const { qualityChoice, weatherEffects, environmentLook, weatherView, windView, frameStats } = page;
	return {
		weatherEffects,
		environmentLook,
		setup( frame ) {

			page.frame = frame;
			if ( qualityChoice.source !== 'detect' ) return;
			const view = () => ( { paused: render.paused, hidden: document.hidden, scale: frame.sizing.renderScale, interval: frame.pacer.rate > 0 ? frame.pacer.interval : 1000 / 60, width: innerWidth, height: innerHeight, cap: DPR_CAP } );
			const detector = new QualityDetector( qualityChoice, view, frame.gpuTimer !== null || profiler?.timestamps === true, () => frame.gpuQueue.onSubmittedWorkDone(), () => renderer.info.frame );
			page.detector = detector;
			if ( frame.dynamicResolution ) frame.dynamicResolution.enabled = false;
			// it measures at the nominal scale, not at the one the dynamic scale remembered
			return { gpuSample: ( id, ms ) => detector.gpu( id, ms ), restore: false };

		},
		resize( apply ) {

			const follow = holdsFraming();
			apply();
			poseIslandView( page.framing.viewOptions, island.islandTurned, island.islandZoom );
			if ( follow ) followFraming();

		},
		content( frame ) {

			const stages = createIslandFrame( render, island, { framing: page.framing, view: page.reviewView } );
			const { game } = page;
			return {
				start: ( time ) => frameStats.record( time, frame.pacer.interval, frame.pacer.period ),
				// a paused game page (`paused`) starts the game paused; once the game runs, so does the scene
				beforeClock() {

					if ( render.paused && game && ! game.sim.paused ) render.paused = false;

				},
				dayStep: game ? ( rawDt ) => game.update( rawDt ) : undefined,
				// the sky shows the simulation's hour, whatever else moved the day clock
				hour: game ? () => game.hour() : undefined,
				afterDay( time, dt, rawDt ) {

					weatherView.preset = weather.target;
					const windTarget = weather.windTarget;
					if ( `${ windTarget.level },${ windTarget.heading }` !== page.shownWind ) {

						Object.assign( windView, windTarget );
						page.shownWind = `${ windTarget.level },${ windTarget.heading }`;

					}
					// the title's turn runs at the player's pace: it is the menu's, not the scene's
					if ( page.titleTurn && ! render.paused ) turnRound( render.camera, island.controls.target, rawDt * TITLE_TURN );
					stages.moveCamera( time, dt, rawDt );
					page.front?.update();

				},
				pending: ( reasons ) => { if ( island.builtProbes.pending ) reasons.push( 'built probes' ); },
				localLights: () => stages.night(),
				afterNight: ( nightAmbient ) => stages.tintSward( nightAmbient ),
				// (the birds keep from the islanders as they were last shown)
				afterWeather: ( dt ) => stages.advanceLife( dt, game ? game.walkers() : null ),
				afterRelight( dt, rawDt ) {

					stages.advanceIslanders( dt );
					game?.render( render.paused ? 0 : rawDt );
					stages.trample( game ? game.walkers() : null );

				},
			};

		},
	};

}

export function islandLoop( parts: () => RenderParts, page: PageParts ): Pick<SceneContent, 'wrapLoop' | 'revealWait' | 'onRevealed'> {

	return {
		wrapLoop( body ) {

			const { qualityTier } = parts();
			const measuring = page.detector;
			if ( ! measuring ) return body;
			const dynamicResolution = page.frame.dynamicResolution;
			measuring.onDone = ( record ) => {

				Object.assign( page.autoQuality, qualityLines( record?.tier ?? qualityTier, record ? 'measured on this load' : measuring.why, record ) );
				// its frames were drawn at the nominal scale, so the dynamic scale's first decision follows at once
				if ( dynamicResolution ) dynamicResolution.enabled = true;
				// a lower tier reloads into it (from storage, or by ?quality where nothing can be stored)
				const stored = record !== null && rememberQuality( record );
				if ( record && record.tier !== qualityTier ) page.reloadWithQuality( stored ? null : record.tier );

			};
			return ( time ) => measuring.frame( body, time );

		},
		// What the loading screen waits for, at most until `until`. High's first frames find its
		// render scale: from the nominal it jumps to the scale the GPU's times call for within a
		// second. The game's islanders arrive after the first frames once their pipelines are
		// compiled (GameView "First draws"), which on a cold shader cache takes seconds. The sun's
		// shadow map draws for the first time once its casters' pipelines exist, a few frames in.
		// The ambient light's volume holds zeros until its first relight, once the sky has been
		// projected.
		revealWait( { render }, until ) {

			const { profiler, qualityTier, resolution, sunShadow, ambientRelight } = render;
			const { detector, game, frame } = page;
			const { dynamicResolution, gpuTimer } = frame;
			return sunShadow.draws === 0 || ! ambientRelight.ready || ( detector !== null && ( detector.pending || ( detector.result !== null && detector.result.tier !== qualityTier ) ) ) || ( game !== null && ! game.ready() ) || dynamicResolution !== null && dynamicResolution.settling && ( gpuTimer !== null || profiler?.timestamps === true ) &&
				// eslint-disable-next-line ponlai/scene-clock -- the loading screen's longest wait: when it lifts, not what is drawn
				! render.paused && ! resolution.full && ! frame.sizing.pinned && performance.now() < until;

		},
		onRevealed() {

			page.frameStats.reset();
			showLoadingView();

		},
	};

}

export function addKeys( render: RenderParts, page: PageParts ): void {

	const { dayCycle } = render;
	addEventListener( 'keydown', ( e ) => {

		if ( e.repeat || e.ctrlKey || e.metaKey || e.altKey || isCameraInputTarget( e.target ) ) return;
		// (the game's pause and its view's reset are the interface's: GameUi.ts)
		if ( page.game && ! DEBUG_PAGE ) return;
		if ( ! page.game && e.code === 'Space' ) {

			e.preventDefault();
			render.paused = ! render.paused;
			dayCycle.paused = render.paused;
			renderEvent( 'key toggle' );

		}
		if ( e.code === 'KeyH' ) { page.gui.show( page.gui._hidden ); renderEvent( 'key toggle' ); }
		if ( ! page.game && ( e.code === 'KeyR' || e.code === 'Digit1' ) ) page.setCameraView( 'island' );
		if ( e.code === 'Digit2' ) page.setCameraView( 'horizon' );
		if ( e.code === 'Digit3' ) page.setCameraView( 'sky' );

	} );

}

/** The scene a query names where it names no hour or day length: a 48-minute day from the golden
 * hour, as in many open-world games, slow enough to watch the light change; the game's day is 24
 * minutes at 1x, so a day's work and its evening fit one sitting, and it starts at 8 (Game.ts), so
 * the sky is lit once for that hour. */
export const sceneDefaults = ( game: boolean ) => game ? { hour: 8, dayLength: 1440 } : { hour: DAY_PRESETS[ 'golden-hour' ], dayLength: 2880 };
