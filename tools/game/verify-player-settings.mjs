// Checks the settings menu's data: the player's settings, their record, and every row's words, with no browser.
//
// The settings menu lists what is data (packages/game/front/SettingsPage.ts): the graphics options
// (app/Graphics.ts, every layer's) and the player's settings and keys
// (packages/game/settings/PlayerSettings.ts). Their words are in the catalogues by id, so no type
// catches a missing one. It checks that every page, section, setting, choice and action has its
// words in every catalogue; that the standard values are valid and the standard keys bindable and
// each one action's; that the colour-blind mode's choices are the palette's modes; that a setting takes only its own values; that a key belongs to one action;
// that a record holds only what is not standard; and that a stored record is read value by value, the
// invalid ones left at the standard. Run it
// after a change to the settings' data or their words; it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-player-settings.mjs
//
// Options: none.
//
// Output: one line on stdout naming what passed and the count of assertions made; a failed
// assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: under a second, CPU only. The camera's standard keys are read
// from packages/island/camera/IslandCameraControls.ts, whose own modules node cannot load.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { assert, assertions } from '../kit/assert-count.mjs';
import { ROOT } from '../kit/root.mjs';
import { GRAPHICS } from '../../app/Graphics.ts';
import { QUALITY_TIERS } from '../../packages/render/QualityTiers.ts';
import { COLOUR_VISION } from '../../packages/game/ui/Palette.ts';

const camera = readFileSync( join( ROOT, 'packages/island/camera/IslandCameraControls.ts' ), 'utf8' );
const cameraKeys = camera.match( /export const CAMERA_KEYS[^=]*= (\{[^}]*\});/ )?.[ 1 ];
assert.ok( cameraKeys, 'CAMERA_KEYS found in IslandCameraControls.ts' );
registerHooks( { resolve( specifier, context, next ) {

	if ( ! specifier.endsWith( '/island/index.ts' ) ) return next( specifier, context );
	return { url: `data:text/javascript,${ encodeURIComponent( `export const CAMERA_KEYS = ${ cameraKeys };` ) }`, shortCircuit: true };

} } );
const { PLAYER_SETTINGS, KEY_ROWS, PlayerSettings, bindable, scale } = await import( '../../packages/game/settings/PlayerSettings.ts' );

// ------------------------------------------------------------------ the words

const PAGES = [ 'display', 'graphics', 'controls', 'keys', 'game' ];
// the menu's own rows and the sections that hold no data
const OWN = { display: [ 'full', 'window' ], preset: [ ...QUALITY_TIERS, 'custom' ], detect: [ 'run' ], calibrate: [ 'run' ], lang: [] };
const at = ( tree, path ) => path.split( '.' ).reduce( ( node, name ) => node?.[ name ], tree );
const catalogues = join( ROOT, 'packages/game/ui/i18n' );
for ( const file of readdirSync( catalogues ).filter( ( f ) => f.endsWith( '.json' ) ) ) {

	const words = JSON.parse( readFileSync( join( catalogues, file ), 'utf8' ) );
	const has = ( path ) => assert.ok( typeof at( words, path ) === 'string' && at( words, path ) !== '', `${ file } has ${ path }` );
	const choice = ( id, c ) => assert.ok( typeof ( at( words, `front.option.${ id }.${ c }` ) ?? at( words, `front.choice.${ c }` ) ) === 'string', `${ file } names the choice ${ c } of ${ id }` );
	for ( const page of PAGES ) has( `front.settings.page.${ page }` );
	for ( const section of [ 'screen', 'overall', ...new Set( [ ...PLAYER_SETTINGS.map( ( s ) => s.section ), ...KEY_ROWS.map( ( r ) => r.section ), ...GRAPHICS.options.map( ( o ) => o.group ).filter( ( g ) => g !== 'display' ) ] ) ] ) has( `front.settings.section.${ section }` );
	for ( const [ id, choices ] of Object.entries( OWN ) ) {

		has( `front.option.${ id }.name` );
		for ( const c of choices ) choice( id, c );

	}
	for ( const o of GRAPHICS.options ) {

		has( `front.option.${ o.id }.name` );
		// (a resolution is named by its size, a frame rate's share of the refresh by its rate)
		if ( o.id === 'resolution' ) has( 'front.option.resolution.size' );
		else if ( o.id === 'frameRate' ) { has( 'front.option.frameRate.rate' ); choice( o.id, 'auto' ); }
		else for ( const c of o.choices ) choice( o.id, c.id );

	}
	for ( const s of PLAYER_SETTINGS ) {

		has( `front.option.${ s.id }.name` );
		if ( s.kind === 'choice' ) for ( const c of s.choices ) choice( s.id, c );

	}
	for ( const r of KEY_ROWS ) has( `front.key.action.${ r.action }` );

}

// ------------------------------------------------------------------ the settings' values

const ids = PLAYER_SETTINGS.map( ( s ) => s.id ).concat( GRAPHICS.options.map( ( o ) => o.id ), Object.keys( OWN ) );
assert.equal( new Set( ids ).size, ids.length, 'every row has its own id' );
const settings = new PlayerSettings();
for ( const s of PLAYER_SETTINGS ) {

	const standard = s.kind === 'choice' ? settings.choice( s.id ) : settings.number( s.id );
	assert.equal( standard, s.standard, `${ s.id } starts at its standard value` );
	// a value that is not the setting's own is not taken
	for ( const bad of s.kind === 'choice' ? [ 'none of these', 1 ] : [ s.min - s.step, s.max + s.step, s.min + s.step / 2, '50', NaN ] ) {

		settings.set( s.id, bad );
		assert.equal( s.kind === 'choice' ? settings.choice( s.id ) : settings.number( s.id ), s.standard, `${ s.id } refuses ${ bad }` );

	}
	for ( const good of s.kind === 'choice' ? s.choices : [ s.min, s.max, s.standard ] ) {

		settings.set( s.id, good );
		assert.equal( s.kind === 'choice' ? settings.choice( s.id ) : settings.number( s.id ), good, `${ s.id } takes ${ good }` );

	}

}
assert.deepEqual( PLAYER_SETTINGS.find( ( s ) => s.id === 'colourVision' )?.choices, COLOUR_VISION, 'the colour-blind mode offers each colour-vision palette' );
assert.deepEqual( [ 25, 50, 75 ].map( scale ), [ 0.5, 1, 2 ] );
for ( const page of [ 'display', 'controls', 'game' ] ) settings.reset( page );
assert.deepEqual( settings.save(), new PlayerSettings().save(), 'resetting every page gives the standard values' );

// ------------------------------------------------------------------ the keys

const held = KEY_ROWS.flatMap( ( r ) => r.standard ).filter( Boolean );
assert.equal( new Set( held ).size, held.length, 'a standard key belongs to one action' );
for ( const code of held ) assert.ok( bindable( code ), `${ code } can be bound` );
for ( const code of [ '', 'Escape', 'Tab', 'F5', 'ControlLeft', 'AltRight', 'MetaLeft' ] ) assert.ok( ! bindable( code ), `${ code || 'no key' } cannot be bound` );
let told = [];
settings.onChange = ( id ) => told.push( id );
settings.bind( 'forward', 0, 'KeyQ' );
assert.deepEqual( [ settings.bound( 'forward' ), settings.bound( 'turnLeft' ), settings.isKey( 'turnLeft', '' ) ], [ [ 'KeyQ', 'ArrowUp' ], [ '', '' ], false ], 'binding a key takes it from the other action' );
settings.bind( 'forward', 1, 'KeyQ' );
assert.deepEqual( settings.bound( 'forward' ), [ '', 'KeyQ' ], 'a key is in one of an action\'s cells' );
settings.bind( 'forward', 0, 'Escape' );
assert.deepEqual( settings.bound( 'forward' ), [ '', 'KeyQ' ], 'a key that cannot be bound changes nothing' );
assert.deepEqual( told, [ 'keys', 'keys' ], 'each change of a key is told, a refused one not' );

// ------------------------------------------------------------------ the record

const copy = new PlayerSettings();
copy.load( JSON.parse( JSON.stringify( settings.save() ) ) );
assert.deepEqual( copy.save(), settings.save(), 'a stored record is read back as it was' );
const chosen = new PlayerSettings(), other = PLAYER_SETTINGS.find( ( s ) => s.id === 'model' ).choices.at( - 1 );
chosen.set( 'uiScale', 110 );
assert.deepEqual( chosen.save().values, { uiScale: 110 }, 'a record holds what is not standard alone, so a new standard reaches whoever chose nothing else' );
chosen.set( 'model', other );
copy.load( JSON.parse( JSON.stringify( chosen.save() ) ) );
assert.deepEqual( [ copy.number( 'uiScale' ), copy.choice( 'model' ) ], [ 110, other ], 'what was chosen is kept' );
for ( const bad of [ null, 3, 'x', [], {}, { values: null, keys: null }, { values: { uiScale: 'x' }, keys: { forward: 'KeyW' } } ] ) {

	copy.load( bad );
	assert.deepEqual( copy.save(), new PlayerSettings().save(), `${ JSON.stringify( bad ) } gives the standard values` );

}
// another build's record: what it lacks or holds wrongly is standard, the rest kept
copy.load( { values: { turnSpeed: 75, zoomSpeed: 500, gone: 1 }, keys: { forward: [ 'KeyE', 'KeyE' ], back: [ 'Escape', 'KeyX' ], gone: [ 'KeyW', '' ] } } );
assert.deepEqual( [ copy.number( 'turnSpeed' ), copy.number( 'zoomSpeed' ) ], [ 75, 50 ] );
assert.deepEqual( [ copy.bound( 'forward' ), copy.bound( 'back' ), copy.bound( 'turnRight' ), copy.bound( 'left' ) ], [ [ 'KeyE', '' ], [ '', 'KeyX' ], [ '', '' ], [ 'KeyA', 'ArrowLeft' ] ], 'a stored key is not given to a second action' );

console.log( `The settings menu's data: every row's words, the values, the keys and the record passed (${ assertions() } assertions).` );
