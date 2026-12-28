// The scene page's entry: installs the settings, then loads the scene page.
//
// The scene page loads by a dynamic import, so every module that reads a setting as it loads does
// so after the install. The look is the render pipeline's neutral one.
import { installSettings, parseSettings, settingProblems } from '../packages/render/setup.ts';
import { NEUTRAL_LOOK } from '../packages/render/frame.ts';
import { GRAPHICS, tierOf } from './Graphics.ts';
import { PAGE_SETTINGS } from './AppSettings.ts';

const query = parseSettings( location.search );
for ( const problem of settingProblems( query, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
for ( const key of GRAPHICS.unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query, tierOf( query ) );

// (the detail system draws alone, without the render pipeline's lighting)
if ( query.get( 'scene' ) === 'detail' ) {

	const { startDetail } = await import( './scenes/detail/DetailPage.ts' );
	await startDetail( query.get( 'place' ) ?? '' );

} else if ( query.get( 'scene' ) === 'wood' ) {

	// (the wood is drawn by the new light alone)
	const { startWood } = await import( './scenes/wood/WoodPage.ts' );
	await startWood( query.get( 'place' ) ?? '' );

} else if ( query.get( 'scene' ) === 'sky' ) {

	// (the new sky draws a frame of its own)
	const { startSky } = await import( './scenes/sky/SkyPage.ts' );
	await startSky( query.get( 'place' ) ?? '', query.has( 'live' ) ? new URLSearchParams( location.search ) : null );

} else if ( query.get( 'scene' ) === 'cove' ) {

	// (the new water draws alone too: the sea and its shores here, a wood's pool, brook and falls in the glade)
	const { startCove } = await import( './scenes/cove/CovePage.ts' );
	await startCove( query.get( 'place' ) ?? '' );

} else if ( query.get( 'scene' ) === 'glade' ) {

	const { startGlade } = await import( './scenes/glade/GladePage.ts' );
	await startGlade( query.get( 'place' ) ?? '' );

} else if ( query.get( 'scene' ) === 'ui' ) {

	// (the interface system is drawn over pictures, by no renderer at all)
	const { startUi } = await import( './ui/UiPage.ts' );
	await startUi( query.get( 'place' ) ?? '' );

} else {

	const { startScenePage } = await import( './scenes/ScenePage.ts' );
	await startScenePage( query.get( 'scene' ) ?? '', NEUTRAL_LOOK, ( query.get( 'who' ) ?? '' ).split( ',' ).filter( Boolean ) );

}
