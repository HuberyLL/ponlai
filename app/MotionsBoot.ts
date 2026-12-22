// The motion preview's entry: installs the settings, then loads the motion preview with the island's look.
//
// The preview loads by a dynamic import, so every module that reads a setting as it loads does so
// after the install.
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
