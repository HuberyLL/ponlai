// The graphics menu's control: the player's choice stored and applied on the running page.
//
// The app's side of the game's graphics menu (game/front/Front.ts `GraphicsControl`): it holds the
// player's choice (GraphicsSettings.ts: the stored record, or this load's tier's preset), stores
// every change and applies it at once: the runtime settings the change moves between the profiles
// the two records build (Graphics.ts, the merged model's `graphicsProfile` and `changedSettings`),
// over every layer's profile as this load built it, through the render pipeline's own setters (the
// render's pixel counts, the upscaling and the dynamic resolution through the frame's sizing,
// `setResolution`; the frame rate through the pacer, `setDivisor` or `setRate`; the rest through the parts each
// layer registered, `applyQuality`, with the profile's other runtime settings as they stand; a
// layer the page does not build, the island's under the title, is skipped there). A
// preset of another tier than this load's applies the same way, its tier's own settings with it:
// the tiers differ in runtime settings only. Detecting the settings again forgets the stored record
// and the remembered measurement and reloads, and the next load measures the GPU as a first visit
// does (QualityDetect.ts): the reload saves the game first and says where the next load opens
// (Opening.ts `reloadInto`: where the menu was opened, or the title alone on a page without a
// world). The display mode is the
// Fullscreen API's; in full screen Esc stays the game's where the browser can hold it (the Keyboard
// Lock API), and held down it leaves. HDR is a load setting of the player's display settings
// (PlayerControl.ts, PageSettings.ts): a change of it reloads as the detection does. The brightness
// calibration's pattern is the render pipeline's (post/Pipeline.ts `setCalibration`).
//
// Under a page that does not keep the player's settings (an automated browser, `graphicsStore=off`)
// the choices still apply on the page but are not stored.
import { DEFAULT_QUALITY, profileAt, type GraphicsRecord, type QualityTier } from '../packages/render/setup.ts';
import { GRAPHICS } from './Graphics.ts';
import type { RenderParts, SceneFrame } from '../packages/render/index.ts';
import type { Game, GraphicsControl } from '../packages/game/index.ts';
import { STORAGE_KEY, saveGraphics } from './GraphicsSettings.ts';
import { forgetQuality } from './QualityDetect.ts';
import { reloadInto } from './Opening.ts';
import { HDR_DISPLAY, pageStore } from './PageSettings.ts';
import { HDR, renderEvent } from '../packages/render/index.ts';

function setPath( target: Record<string, unknown>, path: string, value: unknown ): void {

	const names = path.split( '.' );
	let node = target;
	for ( const name of names.slice( 0, - 1 ) ) node = node[ name ] as Record<string, unknown>;
	node[ names[ names.length - 1 ] ] = structuredClone( value );

}

export function createGraphicsControl( render: RenderParts, frame: SceneFrame, game: Game | null, start: GraphicsRecord, stores: boolean ): GraphicsControl {

	let record = start;
	// the live part of every layer's profile, as this load built it and as the player changes it
	const runtime = GRAPHICS.profile( render.qualityTier );

	const change = ( next: GraphicsRecord ) => {

		const after = GRAPHICS.graphicsProfile( next ), changed = GRAPHICS.changedSettings( GRAPHICS.graphicsProfile( record ), after );
		record = next;
		if ( stores ) saveGraphics( pageStore, record );
		for ( const path of changed ) setPath( runtime as unknown as Record<string, unknown>, path, profileAt( after, path ) );
		const sizing = changed.filter( ( path ) => path.startsWith( 'render.dynamic.' ) );
		if ( sizing.length && 'dynamic' in runtime.render ) frame.sizing.setResolution( runtime.render.dynamic, record.base );
		// the player's share of the refresh, else the tier's rate: the one this load built is the pacer's
		// own (its fallback on a fast display stays), another tier's a fixed cap
		const pacing = [ 'frameRate', 'frameDivisor' ];
		if ( changed.some( ( path ) => pacing.includes( path ) ) ) {

			if ( runtime.frameDivisor > 0 ) frame.pacer.setDivisor( runtime.frameDivisor );
			else frame.pacer.setRate( runtime.frameRate === render.quality.frameRate ? 'auto' : runtime.frameRate );

		}
		if ( changed.some( ( path ) => ! sizing.includes( path ) && ! pacing.includes( path ) ) ) render.applyQuality( runtime );

	};

	return {
		options: GRAPHICS.options,
		get record() { return record; },
		set( id, choice ) { change( GRAPHICS.withChoice( record, id, choice ) ); },
		setPreset( tier: QualityTier ) { change( GRAPHICS.withPreset( record, tier ) ); },
		reset( page ) {

			if ( page === 'graphics' ) return change( GRAPHICS.withPreset( record, DEFAULT_QUALITY ) );
			const { options } = GRAPHICS.presetRecord( DEFAULT_QUALITY );
			for ( const o of GRAPHICS.options ) if ( o.group === 'display' ) change( GRAPHICS.withChoice( record, o.id, options[ o.id ] ) );

		},
		detect( into ) {

			if ( stores ) {

				forgetQuality();
				try { pageStore?.removeItem( STORAGE_KEY ); } catch { /* storage refused: nothing is stored */ }

			}
			if ( game?.keeps ) game.autosave();
			// the stored choices are what the next load builds: an address that names the tier (the GUI's
			// control writes `quality`) would keep the measurement from running (PageSettings.ts), and
			// one that names the language would keep the menu's language unread (LanguageSettings.ts);
			// without a game the page is the title alone, and comes back to it
			reloadInto( game ? into : 'sea', { quality: null, lang: null } );

		},
		frameRates: () => frame.pacer.choices(),
		// (an HDR load whose browser dropped the extended tone mapping offers none: post/Pipeline.ts `hdr`)
		hdr: { display: HDR_DISPLAY && ( ! HDR || render.pipeline.hdr ), on: render.pipeline.hdr },
		// (the address's own `hdr` dropped, so that the next load reads the stored choice; a page that
		// stores nothing names the choice there instead)
		reload( into, hdr ) {

			if ( game?.keeps ) game.autosave();
			reloadInto( game ? into : 'sea', { hdr: stores ? null : hdr ? 'on' : 'off' } );

		},
		calibrate( mode, level ) {

			render.pipeline.setCalibration( mode, level );
			renderEvent( 'apply quality' );

		},
		output: () => ( { width: frame.sizing.canvasSize.x, height: frame.sizing.canvasSize.y } ),
		fullscreen: () => document.fullscreenElement !== null,
		setFullscreen( on ) {

			const keyboard = ( navigator as unknown as { keyboard?: { lock?( codes: string[] ): Promise<void> } } ).keyboard;
			if ( on && ! document.fullscreenElement ) void document.documentElement.requestFullscreen?.().then( () => keyboard?.lock?.( [ 'Escape' ] ) ).catch( () => {} );
			else if ( ! on && document.fullscreenElement ) void document.exitFullscreen().catch( () => {} );

		},
		// the frames the loop rendered (the pacer's skipped refreshes are not frames), from the frame's
		// own intervals over the last two seconds or so; the GPU's time where the dynamic resolution
		// reads it
		stats() {

			const times = [ ...frame.frameTimes ].sort( ( a, b ) => a - b );
			const mean = times.reduce( ( a, b ) => a + b, 0 ) / Math.max( times.length, 1 );
			const slow = times[ Math.ceil( times.length * 0.99 ) - 1 ] ?? 0;
			const gpu = [ ...frame.dynamicResolution?.observed ?? [] ].sort( ( a, b ) => a - b );
			const { canvasSize, renderScale } = frame.sizing, native = renderScale === render.renderer.getPixelRatio();
			return {
				fps: mean > 0 ? 1000 / mean : 0,
				low: slow > 0 ? 1000 / slow : 0,
				ms: mean,
				gpuMs: gpu.length ? gpu[ gpu.length >> 1 ] : null,
				width: native ? canvasSize.x : Math.floor( innerWidth * renderScale ),
				height: native ? canvasSize.y : Math.floor( innerHeight * renderScale ),
			};

		},
	};

}
