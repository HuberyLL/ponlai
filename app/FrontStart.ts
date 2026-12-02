// The game's front end on the page: the title screen, the menus and the graphics control, started once the scene is built.
//
// Starts the game's front end (game/front/Front.ts) once the scene is built and before the loop
// starts, so the loading screen lifts onto the title screen (or, after a reload for a setting made
// in play, straight onto play). It gives the front end the graphics control (GraphicsControl.ts),
// the player's other settings (PlayerControl.ts), the language control (LanguageSettings.ts: the
// choice stored, shown from the next load), the title's view (the island camera turning slowly
// round the island, the hand's input off, and back to the island view for play: the turn itself is
// in the frame, Frame.ts).
//
// Where the load opens: `?opening`, else what a reload for a setting or into a new world left in
// session storage (GraphicsControl.ts `OPENING_KEY`, read once), else the title. A paused page (the
// test mode) stays paused in play: the front end leaves the simulation's pause to it.
//
// A new world (the create page's, game/front/CreatePage.ts) is a reload with the world's name and a
// new game asked for (`seed`, `size`, `new`), opening into play; the world is generated as that
// page loads (WorldBoot.ts) and its new game saved at once (Game.ts). The address then forgets
// the three, once the save holds that world, so a refresh resumes the game from the save.
import type { RenderParts } from '../packages/render/index.ts';
import type { IslandParts } from '../packages/island/index.ts';
import type { PageParts } from './Page.ts';
import { settings as params } from './AppSettings.ts';
import { GRAPHICS_STORE, QUALITY_CHOICE, STORED_GRAPHICS, STORED_LANGUAGE, pageStore, reloadWith } from './PageSettings.ts';
import { LANGUAGE_CHOICES, browserLanguages, resolveLanguage, saveLanguage, type LanguageChoice } from './LanguageSettings.ts';
import type { LanguageControl } from '../packages/game/index.ts';
import { currentGraphics } from './GraphicsSettings.ts';
import { applyPlayerSettings } from './PlayerControl.ts';
import { createGraphicsControl, OPENING_KEY } from './GraphicsControl.ts';

function opening(): 'title' | 'play' {

	const asked = params.get( 'opening' );
	let stored: string | null = null;
	try {

		stored = sessionStorage.getItem( OPENING_KEY );
		sessionStorage.removeItem( OPENING_KEY );

	} catch { /* storage refused: the title */ }
	if ( asked === 'title' || asked === 'play' ) return asked;
	return stored === 'play' ? 'play' : 'title';

}

export async function startFront( render: RenderParts, island: IslandParts, page: PageParts ): Promise<void> {

	const game = page.game!;
	const { Front, scale } = await import( '../packages/game/index.ts' );
	applyPlayerSettings( render, island, game, scale, GRAPHICS_STORE ? pageStore : null );
	if ( game.ui ) game.ui.resetView = () => page.setCameraView( 'island' );
	const graphics = createGraphicsControl( render, page.frame, game, currentGraphics( STORED_GRAPHICS, QUALITY_CHOICE.tier ), GRAPHICS_STORE );
	// a new game asked for on the last load: the address forgets it, so a refresh resumes that game,
	// and the world it named once the save holds it
	if ( params.has( 'new' ) ) {

		const url = new URL( location.href );
		url.searchParams.delete( 'new' );
		if ( game.savedAt !== null ) {

			url.searchParams.delete( 'seed' );
			url.searchParams.delete( 'size' );

		}
		history.replaceState( history.state, '', url );

	}
	const hand = island.controls.handInput;
	let language: LanguageChoice = STORED_LANGUAGE;
	const isChoice = ( c: string ): c is LanguageChoice => ( LANGUAGE_CHOICES as readonly string[] ).includes( c );
	const languageControl: LanguageControl = {
		choices: LANGUAGE_CHOICES,
		get choice() { return language; },
		set( choice ) {

			if ( ! isChoice( choice ) ) return;
			language = choice;
			if ( GRAPHICS_STORE ) saveLanguage( pageStore, language );

		},
		resolve: ( choice ) => isChoice( choice ) ? resolveLanguage( choice, browserLanguages() ) : choice,
	};
	page.front = new Front( {
		game,
		graphics,
		language: languageControl,
		opening: opening(),
		holdsPause: params.has( 'paused' ),
		newWorld( world ) {

			try { sessionStorage.setItem( OPENING_KEY, 'play' ); } catch { /* storage refused: the load opens on the title */ }
			reloadWith( { seed: world.seed, size: world.size, new: '', load: null } );

		},
		titleView( on ) {

			page.titleTurn = on;
			island.controls.handInput = on ? false : hand;
			if ( ! on ) page.setCameraView( 'island' );

		},
	} );

}
