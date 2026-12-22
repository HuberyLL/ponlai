// The title alone, before any world: the game's front end over the title's backdrop, no world generated.
//
// The world is generated once, after the player picks it, on the world's page (main.ts), which 继续
// and 新游戏 reload into. The game's code loads beside the backdrop's start, so the title is ready
// when the backdrop is.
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
	keepPlayerSettings( player, GRAPHICS_STORE ? pageStore : null, () => backdrop.picture( player ) );
	const front = new Front( {
		game: null,
		player,
		graphics: backdrop.graphics,
		language: createLanguageControl( GRAPHICS_STORE ? pageStore : null, STORED_LANGUAGE ),
		opening: 'title',
		holdsPause: false,
		titleView: () => undefined,
		newWorld( world, names ) {

			LOADING.cover( world );
			reloadIntoNewWorld( world, names );

		},
		resume: resumesSave( params ) ? () => {

			const held = inspectSave( readSlot() );
			if ( held.kind === 'readable' ) LOADING.cover( { seed: held.save.world.seed, size: held.save.world.size } );
			reloadInto( 'play' );

		} : null,
	} );
	backdrop.onFrame = () => front.update();

} );
