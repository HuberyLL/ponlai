// The game's front end on the page: the title screen, the menus and the graphics control, started once the scene is built.
//
// Starts the game's front end (game/front/Front.ts) once the scene is built and before the loop
// starts, so the loading screen lifts onto the title screen (or, after a reload for a setting made
// in play, straight onto play). It gives the front end the graphics control (GraphicsControl.ts),
// the player's other settings (PlayerControl.ts), the language control (LanguageSettings.ts: the
// choice stored, which the menu shows at once), the title's view (the island camera turning slowly
// round the island, the hand's input off, and back to the island view for play: the turn itself is
// in the frame, Frame.ts).
//
// Where the load opens: the title or play, as the page chose (Opening.ts). A paused page (the test
// mode) stays paused in play: the front end leaves the simulation's pause to it. This is the world's
// page; the title alone, before any world, starts the same front end without a game (TitlePage.ts).
//
// A new world (the create page's, game/front/CreatePage.ts) is a reload with the world's name and a
// new game asked for (`seed`, `size`, `new`) for that load alone, opening into play, the loading
// screen's world face over the page at once; the world is generated as that page loads
// (WorldBoot.ts) and its new game saved at once (Game.ts). That page forgets the three in its
// address as it opens (Opening.ts), so a reload of it is a fresh visit: the title alone, 继续
// resuming the save. A new game an address asks for itself (`new`, a person's or a tool's) is
// forgotten here, and the world it names once the save holds it.
import type { RenderParts } from '../packages/render/index.ts';
import type { IslandParts } from '../packages/island/index.ts';
import type { PageParts } from './Page.ts';
import { settings as params } from './AppSettings.ts';
import { GRAPHICS_STORE, QUALITY_CHOICE, STORED_GRAPHICS, STORED_LANGUAGE, pageStore } from './PageSettings.ts';
import { currentGraphics } from './GraphicsSettings.ts';
import { applyPlayerSettings } from './PlayerControl.ts';
import { createGraphicsControl } from './GraphicsControl.ts';
import { createLanguageControl } from './LanguageSettings.ts';
import { OPENING, reloadIntoNewWorld } from './Opening.ts';
import { LOADING } from './LoadingScreen.ts';

export async function startFront( render: RenderParts, island: IslandParts, page: PageParts ): Promise<void> {

	const game = page.game!;
	const { Front, scale } = await import( '../packages/game/index.ts' );
	applyPlayerSettings( render, island, game, scale, GRAPHICS_STORE ? pageStore : null );
	if ( game.ui ) {

		game.ui.resetView = () => page.setCameraView( 'island' );
		game.ui.flight.controls = island.controls;

	}
	const graphics = createGraphicsControl( render, page.frame, game, currentGraphics( STORED_GRAPHICS, QUALITY_CHOICE.tier ), GRAPHICS_STORE );
	// a new game the address asked for: the address forgets it, so a refresh resumes that game, and
	// the world it named once the save holds it (the front end's own was forgotten as the page opened)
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
	page.front = new Front( {
		game,
		player: game.settings,
		graphics,
		language: createLanguageControl( GRAPHICS_STORE ? pageStore : null, STORED_LANGUAGE ),
		opening: OPENING === 'play' ? 'play' : 'title',
		holdsPause: params.has( 'paused' ),
		resume: null,
		newWorld( world, names ) {

			LOADING.cover( world );
			reloadIntoNewWorld( world, names );

		},
		titleView( on ) {

			page.titleTurn = on;
			island.controls.handInput = on ? false : hand;
			if ( ! on ) page.setCameraView( 'island' );

		},
	} );

}
