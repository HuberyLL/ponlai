// The camera page's entry: installs the settings, then loads the page.
//
// The page loads by a dynamic import, so every module that reads a setting as it loads does so
// after the install.
import { installSettings, parseSettings, settingProblems } from '../packages/render/setup.ts';
import { PAGE_SETTINGS } from './AppSettings.ts';

const query = parseSettings( location.search );
for ( const problem of settingProblems( query, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
installSettings( query );

const { startCameraPage } = await import( './cameras/CameraPage.ts' );
await startCameraPage();
