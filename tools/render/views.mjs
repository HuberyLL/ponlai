// The views the capture-and-compare tools take: the test scenes, as a module and as a command that prints them.
//
// Each view is a paused frame at a fixed t: `q` is added to the common query
// (tools/kit/parity/capture-set.mjs), `eval` runs in the page once its handle exists. A view is one of a
// test scene's own (demos/scenes/), named `<scene>-<view>`. Every scene here draws the same frame at every
// run; `sea` differs by a level or so between loads, within the comparison's tolerance.
//
// Usage:
//   node tools/render/views.mjs list
//
// Options: none.
//
// What the module exports: tools/kit/parity/tables.mjs.
//
// GPU lock and browser: neither.
// Exit codes: 0 printed; 2 an unknown command.
import '../kit/help.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PROJECT from '../project.mjs';

const SCENES = {
	ball: [ 'front', 'high' ],
	empty: [ 'west', 'east' ],
	sea: [ 'high', 'level' ],
	plants: [ 'front', 'high' ],
	instances: [ 'front' ],
	campfire: [ 'near' ],
};
const SKIES = {
	'plants-golden': [ 'plants', 'front', 'weather=clear&preset=golden-hour' ],
	'plants-night': [ 'plants', 'front', 'weather=clear&preset=midnight' ],
	'plants-rain': [ 'plants', 'front', 'weather=rain' ],
	'sea-golden': [ 'sea', 'level', 'weather=clear&preset=golden-hour' ],
};

const view = ( scene, name, q = '' ) => ( { q: [ `scene=${ scene }`, q ].filter( Boolean ).join( '&' ), eval: `window.${ PROJECT.page.handle }.scenePage.setView( '${ name }' )` } );

export const VIEWS = {
	...Object.fromEntries( Object.entries( SCENES ).flatMap( ( [ scene, names ] ) => names.map( ( name ) => [ `${ scene }-${ name }`, view( scene, name ) ] ) ) ),
	...Object.fromEntries( Object.entries( SKIES ).map( ( [ name, of ] ) => [ name, view( ...of ) ] ) ),
};
export const CAMERA_EVAL = { places: [], reads: [ 'setView' ] };
export const ANCHOR_NAMES = [];

const NAMES = Object.keys( VIEWS );

/** Every view, whichever group is asked for; an unknown group throws. */
export function viewNames( group = 'all' ) {

	if ( group === 'special' ) return [];
	if ( ! [ 'all', 'normal' ].includes( group ) ) throw new Error( `unknown group ${ group } (all, normal, special)` );
	return NAMES;

}

export function expandViews( spec ) {

	const names = spec.split( ',' ).map( ( n ) => n.trim() ).filter( Boolean ).flatMap( ( n ) => Object.hasOwn( VIEWS, n ) ? n : viewNames( n ) );
	return [ ...new Set( names ) ];

}

export function viewEval( name ) {

	if ( ! Object.hasOwn( VIEWS, name ) ) throw new Error( `unknown view ${ name } (${ Object.keys( VIEWS ).join( ', ' ) })` );
	return VIEWS[ name ].eval ?? '';

}

if ( path.resolve( process.argv[ 1 ] ?? '' ) === fileURLToPath( import.meta.url ) ) {

	if ( process.argv[ 2 ] !== 'list' ) {

		console.error( 'usage: node tools/render/views.mjs list' );
		process.exit( 2 );

	}
	console.log( viewNames( process.argv[ 3 ] ).join( '\n' ) );

}
