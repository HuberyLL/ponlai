// The entry of the page where a person is made: installs the settings, then loads the page with the render pipeline's neutral look.
//
// The page loads by a dynamic import, so every module that reads a setting as it loads does so
// after the install.
import { installSettings, parseSettings, settingProblems, NEUTRAL_LOOK } from '../packages/render/setup.ts';
import { GRAPHICS, tierOf } from './Graphics.ts';
import { PAGE_SETTINGS } from './AppSettings.ts';

const query = parseSettings( location.search );
for ( const problem of settingProblems( query, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
for ( const key of GRAPHICS.unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query, tierOf( query ) );

const { startCreatePage } = await import( './create/CreatePage.ts' );
await startCreatePage( NEUTRAL_LOOK );
