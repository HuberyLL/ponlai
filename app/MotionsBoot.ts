// The motion preview's entry: installs the settings, then loads the motion preview with the island's look.
//
// The motion preview's entry, the module motions.html loads: what Boot.ts and PageSettings.ts are
// to the island's page and ScenesBoot.ts to the test scenes. It parses the address, warns of its
// problems, refuses a `tier.*` option that names no layer's quality setting, chooses the quality
// tier and installs the settings, and only then loads the preview (app/motions/MotionPage.ts) by a
// dynamic import, so every module that reads a setting as it loads does so after the install. The
// islanders are the island's, so the preview draws with the island's look (look/IslandLook.ts).
import { installSettings, parseSettings, settingProblems } from '../packages/render/setup.ts';
import { ISLAND_LOOK } from '../packages/island/land.ts';
import { chooseQuality } from './QualityDetect.ts';
import { GRAPHICS } from './Graphics.ts';
import { PAGE_SETTINGS } from './AppSettings.ts';

const query = parseSettings( location.search );
for ( const problem of settingProblems( query, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
for ( const key of GRAPHICS.unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query, chooseQuality( query ).tier );

const { startMotionPage } = await import( './motions/MotionPage.ts' );
await startMotionPage( ISLAND_LOOK );
