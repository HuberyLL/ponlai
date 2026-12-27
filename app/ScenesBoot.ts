// The scene page's entry: installs the settings and the look, then loads the scene page.
//
// The scene page loads by a dynamic import, so every module that reads a setting as it loads does
// so after the install. The look is the render pipeline's neutral one, or on a debug page with
// `renderLook=ponlai` the island's, for a scene read beside the island's own numbers; only this
// entry imports it, since the scenes themselves never import the island
// (tools/repo/verify-layers.mjs).
import { installSettings, parseSettings, settingProblems, NEUTRAL_LOOK, RENDER_GRAPHICS, createGraphics } from '../packages/render/setup.ts';
import { chooseQuality } from './QualityDetect.ts';
import { ISLAND_LOOK } from '../packages/island/land.ts';
import { PAGE_SETTINGS } from './AppSettings.ts';

const query = parseSettings( location.search );
for ( const problem of settingProblems( query, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
// (the scenes build the render pipeline alone: a `tier.*` option names one of its quality settings)
for ( const key of createGraphics( [ RENDER_GRAPHICS ] ).unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query, chooseQuality( query ).tier );
const debugPage = import.meta.env.DEV || query.has( 'debug' ) || query.has( 'profile' );
const look = debugPage && query.get( 'renderLook' ) === 'ponlai' ? ISLAND_LOOK : NEUTRAL_LOOK;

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
	await startScenePage( query.get( 'scene' ) ?? '', look, ( query.get( 'who' ) ?? '' ).split( ',' ).filter( Boolean ) );

}
