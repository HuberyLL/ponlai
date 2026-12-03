// The app's entry: installs the app's settings, then loads the page's app by a dynamic import.
//
// The app's entry, the module index.html loads: it installs the app's settings (PageSettings.ts),
// shows the loading screen (LoadingScreen.ts, the game's front end) and only then loads the page's
// app, chosen by where the page opens (Opening.ts): the title alone before any world (TitlePage.ts,
// which generates no world), or the world's page (main.ts). The app's modules read their settings as
// they load, and a bundle evaluates the shared chunks a chunk imports before that chunk's own code,
// so a module of the app that sits in a shared chunk would read them before an install made among the
// app's own imports. Loading the app by a dynamic import puts the whole of it after the install; it
// also keeps the world's modules out of the title's load.
import './PageSettings.ts';

// (by a dynamic import too: the loading screen loads the game's words, which read the settings)
const { LOADING } = await import( './LoadingScreen.ts' );
const { OPENING } = await import( './Opening.ts' );
try {

	if ( OPENING === 'sea' ) await import( './TitlePage.ts' );
	else await import( './main.ts' );

} catch ( error ) {

	// a load that failed says so on the loading screen, and the console has the error
	console.error( 'The page failed to load', error );
	LOADING.fail( error instanceof Error ? error.message : String( error ) );

}
