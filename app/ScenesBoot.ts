// The scene page's entry: installs the settings and the look, then loads the scene page.
//
// The scene page's entry, the module scenes.html loads: what Boot.ts and PageSettings.ts are to the
// island's page. It parses the address, warns of its problems, refuses a `tier.*` option that names
// none of the render pipeline's quality settings, chooses the quality tier and installs the
// settings, and only then loads the scene page (app/scenes/ScenePage.ts), by a dynamic import, so
// every module that reads a setting as it loads does so after the install. It picks the
// look the render pipeline draws with and hands it to the scene page: the test scenes are the
// render pipeline's own, so the look is the render pipeline's neutral one (look/NeutralLook.ts).
// `renderLook=ponlai` on a debug page picks the island's instead, for a scene read beside the
// island's own numbers: this entry takes them from the island's headless entry point, and the scenes
// themselves never import the island (tools/repo/verify-layers.mjs).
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

const { startScenePage } = await import( './scenes/ScenePage.ts' );
await startScenePage( query.get( 'scene' ) ?? '', look );
