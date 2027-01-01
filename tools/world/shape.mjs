#!/usr/bin/env node
// Shapes a world while one looks at it: node tools/world/shape.mjs <recipe> [--into=folder] [cook.mjs's other options]
//
// Watches packages/terrain/, and each time something is saved there it has cook.mjs cook what that changes, into the world that
// is in the folder. A page with `watch` in its address, world.html?world=<folder>&watch, then begins again where the eye is.
// What is shown of the woods and of the light from the sky is worked out anew each time as well; the ground's own colour from
// above ( soil.mjs ) and the way of the swell ( tides.mjs ) are not. --once does it one time and ends. Needs no graphics card.
import '../kit/qos.mjs';
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';

const [ name, ...rest ] = process.argv.slice( 2 );
if ( ! name || name === '--help' ) {

	console.log( 'node tools/world/shape.mjs <recipe> [--into=folder] [--once] [cook.mjs\'s other options]' );
	process.exit( name ? 0 : 1 );

}
const root = new URL( '../../', import.meta.url ).pathname, watched = `${ root }packages/terrain`, once = rest.includes( '--once' ), more = rest.filter( ( a ) => a !== '--once' ), into = more.find( ( a ) => a.startsWith( '--into=' ) )?.slice( 7 ) ?? name;
const saved = () => Math.max( ...readdirSync( watched, { recursive: true } ).map( ( f ) => statSync( `${ watched }/${ f }` ).mtimeMs ) );
const shape = () => {

	const t0 = Date.now(), run = ( tool, ...args ) => spawnSync( process.execPath, [ `${ root }tools/world/${ tool }.mjs`, ...args ], { stdio: 'inherit' } ).status === 0;
	const done = run( 'cook', name, '--changed', ...more ) && run( 'plant', into, '--only=' );
	console.log( done ? `there after ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 0 ) } s` : 'not changed: see above' );
	return done;

};
if ( once ) process.exit( shape() ? 0 : 1 );
for ( let was = 0; ; ) {

	const now = saved();
	if ( now > was ) { was = now; shape(); console.log( 'waiting for the next change' ); }
	await new Promise( ( r ) => setTimeout( r, 500 ) );

}
