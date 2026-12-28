// The camera page's entry: installs the settings, then loads the page with the render pipeline's neutral look.
//
// The page loads by a dynamic import, so every module that reads a setting as it loads does so
// after the install.
import { installSettings, parseSettings, settingProblems } from '../packages/render/setup.ts';
import { NEUTRAL_LOOK } from '../packages/render/frame.ts';
import { GRAPHICS, tierOf } from './Graphics.ts';
import { PAGE_SETTINGS } from './AppSettings.ts';

// (its shots tell what is sharp and how long the shutter is open, so the lens's depth of field and the
// motion blur are on unless the address says otherwise)
const address = new URLSearchParams( location.search );
for ( const effect of [ 'depthOfField', 'motionBlur' ] ) if ( ! address.has( `tier.effects.${ effect }` ) ) address.set( `tier.effects.${ effect }`, '2' );
const query = parseSettings( `?${ address }` );
for ( const problem of settingProblems( query, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
for ( const key of GRAPHICS.unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query, tierOf( query ) );

const { startCameraPage } = await import( './cameras/CameraPage.ts' );
await startCameraPage( NEUTRAL_LOOK );
