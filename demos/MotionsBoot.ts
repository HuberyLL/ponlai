// The motion preview's entry: installs the settings, then loads the motion preview with the render pipeline's
// neutral look.
//
// The preview loads by a dynamic import, so every module that reads a setting as it loads does so
// after the install.
import { installSettings, parseSettings, settingProblems } from '../packages/render/setup.ts';
import { NEUTRAL_LOOK } from '../packages/render/frame.ts';
import { GRAPHICS, tierOf } from './Graphics.ts';
import { PAGE_SETTINGS } from './AppSettings.ts';

const query = parseSettings( location.search );
for ( const problem of settingProblems( query, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
for ( const key of GRAPHICS.unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query, tierOf( query ) );

const { startMotionPage } = await import( './motions/MotionPage.ts' );
await startMotionPage( NEUTRAL_LOOK );
