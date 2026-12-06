// The graphics menu's control: the player's choice stored, the live options applied, a reload for the rest.
//
// The app's side of the game's graphics menu (game/front/Front.ts `GraphicsControl`): it holds the
// player's choice (GraphicsSettings.ts: the stored record, or this load's tier's preset), stores
// every change, applies a live option at once through the render pipeline's own setters (the
// resolution, the upscaling and the dynamic resolution through the frame's sizing, `setResolution`; the frame-rate cap
// through the pacer, `setRate`; the clouds and the sharpening through `applySkyQuality`, with the
// profile's other runtime settings as this load built them) and tells the menu which reload
// options differ from what this load built. A reload saves the game first, says where the next load
// opens (Opening.ts `reloadInto`: where the menu was opened, or the title alone on a page without a
// world) and reloads the same address: the stored record
// is read again as the page loads (PageSettings.ts); discarding them puts back what this load
// built. Detecting the settings again forgets the stored record and the remembered measurement, and
// the next load measures the GPU as a first visit does (QualityDetect.ts). The display mode is the
// Fullscreen API's; in full screen Esc stays the game's where the browser can hold it (the Keyboard
// Lock API), and held down it leaves.
//
// Under a page that does not keep the player's settings (an automated browser, `graphicsStore=off`)
// the choices still apply on the page but are not stored.
import { DEFAULT_QUALITY, GRAPHICS_OPTIONS, choiceValues, presetRecord, withChoice, withPreset, type GraphicsRecord, type QualityProfile, type QualityTier } from '../packages/render/setup.ts';
import type { RenderParts, SceneFrame } from '../packages/render/index.ts';
import type { Game, GraphicsControl } from '../packages/game/index.ts';
import { STORAGE_KEY, saveGraphics } from './GraphicsSettings.ts';
import { forgetQuality } from './QualityDetect.ts';
import { pageStore } from './PageSettings.ts';
import { reloadInto } from './Opening.ts';

function setPath( target: Record<string, unknown>, path: string, value: unknown ): void {

	const names = path.split( '.' );
	let node = target;
	for ( const name of names.slice( 0, - 1 ) ) node = node[ name ] as Record<string, unknown>;
	node[ names[ names.length - 1 ] ] = structuredClone( value );

}

export function createGraphicsControl( render: RenderParts, frame: SceneFrame, game: Game | null, start: GraphicsRecord, stores: boolean ): GraphicsControl {

	// what this load built: a reload option differs from it until the reload
	const loaded = start;
	let record = start;
	// the live part of the profile, as this load built it and as the player changes it
	const runtime = structuredClone( render.runtimeQuality ) as QualityProfile;

	const applyLive = ( id: string, choice: string ) => {

		const values = choiceValues( id, choice );
		if ( id === 'resolution' || id === 'upscale' || id === 'dynamic' ) {

			const rows = Number( choiceValues( 'resolution', record.options.resolution )[ 'render.dynamic.rows' ] ?? 0 );
			const upscale = Number( choiceValues( 'upscale', record.options.upscale )[ 'render.dynamic.upscale' ] ?? 0 );
			const pinned = Boolean( choiceValues( 'dynamic', record.options.dynamic )[ 'render.dynamic.pinned' ] ?? false );
			frame.sizing.setResolution( { rows, upscale, pinned } );

		} else if ( id === 'frameRate' ) {

			const rate = Number( values.frameRate );
			// the rate this load built is the pacer's own (its fallback on a fast display stays), any other a fixed cap
			frame.pacer.setRate( rate === render.quality.frameRate ? 'auto' : rate );

		} else if ( Object.keys( values ).length ) {

			for ( const [ path, value ] of Object.entries( values ) ) setPath( runtime as unknown as Record<string, unknown>, path, value );
			render.applySkyQuality( runtime );

		}

	};
	const change = ( next: GraphicsRecord ) => {

		const before = record;
		record = next;
		if ( stores ) saveGraphics( pageStore, record );
		for ( const option of GRAPHICS_OPTIONS ) if ( option.applies === 'live' && before.options[ option.id ] !== record.options[ option.id ] ) applyLive( option.id, record.options[ option.id ] );

	};

	return {
		options: GRAPHICS_OPTIONS,
		get record() { return record; },
		set( id, choice ) { change( withChoice( record, id, choice ) ); },
		setPreset( tier: QualityTier ) { change( withPreset( record, tier ) ); },
		reset( page ) {

			if ( page === 'graphics' ) return change( withPreset( record, DEFAULT_QUALITY ) );
			const { options } = presetRecord( DEFAULT_QUALITY );
			for ( const o of GRAPHICS_OPTIONS ) if ( o.group === 'display' ) change( withChoice( record, o.id, options[ o.id ] ) );

		},
		discard() {

			// (another preset changes reload settings no option names: it goes back as a whole)
			const whole = record.base !== loaded.base;
			const kept = GRAPHICS_OPTIONS.filter( ( o ) => o.group === 'display' || ( ! whole && o.applies === 'live' ) ).map( ( o ) => [ o.id, record.options[ o.id ] ] );
			// (a choice made again names the preset the merged options amount to)
			const options = { ...loaded.options, ...Object.fromEntries( kept ) }, id = GRAPHICS_OPTIONS[ 0 ].id;
			change( withChoice( { ...loaded, options }, id, options[ id ] ) );

		},
		detect( into ) {

			if ( stores ) {

				forgetQuality();
				try { pageStore?.removeItem( STORAGE_KEY ); } catch { /* storage refused: nothing is stored */ }

			}
			this.reload( into );

		},
		pending() {

			// a preset of another tier than the one built changes reload settings no option names (the
			// haze's grid, the environment's source, the render's baseline): it reloads as a whole
			const preset = record.base !== loaded.base ? [ 'preset' ] : [];
			return preset.concat( GRAPHICS_OPTIONS.filter( ( o ) => o.applies === 'reload' && o.fields.some( ( f ) => JSON.stringify( choiceValues( o.id, record.options[ o.id ] )[ f ] ) !== JSON.stringify( choiceValues( o.id, loaded.options[ o.id ] )[ f ] ) ) ).map( ( o ) => o.id ) );

		},
		reload( into ) {

			if ( game?.keeps ) game.autosave();
			// the menu's choice is what the next load builds: an address that names the tier (the GUI's
			// control writes `quality`) would keep the stored choice unread (PageSettings.ts)
			// (and one that names the language would keep the menu's language unread: LanguageSettings.ts);
			// without a game the page is the title alone, and comes back to it
			reloadInto( game ? into : 'sea', { quality: null, lang: null } );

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
