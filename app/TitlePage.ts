// The title alone, before any world: the game's front end over the title's backdrop, no world generated.
//
// The page a player's plain visit opens on (Opening.ts `sea`): the game's front end
// (game/front/Front.ts) without a game, over the title's backdrop (TitleBackdrop.ts: the live open
// sea now). It generates no world and loads no island: the world is generated once, after the player
// picks it, on the world's page (main.ts) behind the loading screen's map.
// - 继续, where the save slot holds a game this page can resume (game/save.ts `resumesSave`): a
//   reload into play, the loading screen's face for the saved world over the page at once; the
//   world's page resumes the save's world (WorldBoot.ts).
// - 新游戏: the create page; its world is a reload into play with the world named and a new game
//   asked for (`seed`, `size`, `new`) for that load alone (Opening.ts), as from the world's page
//   (FrontStart.ts).
// - 设置: the same settings as on the world's page. The player's other settings are kept in the same
//   record (PlayerControl.ts) and their brightness applies to the backdrop; a graphics option that
//   applies live applies to the backdrop, and one that reloads reloads back to this title
//   (GraphicsControl.ts); the language, as everywhere, from the next load.
// The game's code loads beside the backdrop's start, so the title is ready when the backdrop is.
import { settings as params } from './AppSettings.ts';
import { GRAPHICS_STORE, STORED_LANGUAGE, pageStore } from './PageSettings.ts';
import { inspectSave, readSlot, resumesSave } from '../packages/game/sim/index.ts';
import { keepPlayerSettings } from './PlayerControl.ts';
import { createLanguageControl } from './LanguageSettings.ts';
import { reloadInto, reloadIntoNewWorld } from './Opening.ts';
import { LOADING } from './LoadingScreen.ts';
import { startTitleBackdrop } from './TitleBackdrop.ts';

const gameCode = import( '../packages/game/index.ts' );
await startTitleBackdrop( async ( backdrop ) => {

	const { Front, PlayerSettings } = await gameCode;
	const player = new PlayerSettings();
	keepPlayerSettings( player, GRAPHICS_STORE ? pageStore : null, () => backdrop.brightness( player ) );
	const front = new Front( {
		game: null,
		player,
		graphics: backdrop.graphics,
		language: createLanguageControl( GRAPHICS_STORE ? pageStore : null, STORED_LANGUAGE ),
		opening: 'title',
		holdsPause: false,
		titleView: () => undefined,
		newWorld( world ) {

			LOADING.cover( world );
			reloadIntoNewWorld( world );

		},
		resume: resumesSave( params ) ? () => {

			const held = inspectSave( readSlot() );
			if ( held.kind === 'readable' ) LOADING.cover( { seed: held.save.world.seed, size: held.save.world.size } );
			reloadInto( 'play' );

		} : null,
	} );
	backdrop.onFrame = () => front.update();

} );
