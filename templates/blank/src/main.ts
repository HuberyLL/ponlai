import { createGraphics, installSettings, parseSettings, settingProblems, RENDER_SETTINGS } from './render/setup.ts';
import { RENDER_GRAPHICS } from './render/frame.ts';

const query = parseSettings( location.search );
for ( const problem of settingProblems( query, RENDER_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
// (a `tier.*` option must name one of the render pipeline's quality settings)
for ( const key of createGraphics( [ RENDER_GRAPHICS ] ).unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query );

const { startProject } = await import( './scene.ts' );
await startProject();
