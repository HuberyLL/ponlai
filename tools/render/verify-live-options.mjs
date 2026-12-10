// Checks that each graphics option changed on a running page draws a fresh load's frame.
//
// A page switched on the run must draw what a fresh load with the choice draws, byte for byte, in
// the test mode.
//
// It answers "does the menu's option apply live without leaving the old choice behind": for each
// option of the graphics page (every layer's, merged in app/Graphics.ts; the display page's are the
// screen's and are left out), three pairs of paused captures, each a page switched on the run
// (`__PONLAI__.applyQuality`, which applies the settings as the menu does: app/GraphicsControl.ts)
// against a fresh load with the choice (`tier.<setting>=`):
//   <option>-down   the reference tier loaded (DEFAULT_QUALITY, a page without `quality`), the
//                   option's least choice applied live; fresh: that choice
//   <option>-up     the least choice loaded, the reference's applied live; fresh: the reference
//   <option>-back   the reference loaded, the least choice applied live and then the reference's;
//                   fresh: the reference
// and the presets as wholes (`preset`, a tier's row applied live, as the menu's preset applies
// every runtime setting the tiers differ in), in two views (the fair noon and the close bamboo
// view, `-close`):
//   preset-down     the reference loaded, low's row (every layer's) applied; fresh: `quality=low`
//   preset-up       low loaded, the reference's row applied; fresh: the reference
//   preset-back     the reference loaded, low's row and then the reference's; fresh: the reference
//   preset-medium   low loaded, medium's row applied; fresh: `quality=medium`
//   preset-to-<t>   the reference loaded, the other top tier's row applied (high's on ultra, ultra's
//                   on high); fresh: `quality=<t>`
//   preset-from-<t> that tier loaded, the reference's row applied; fresh: the reference
// Not covered: the choices between the least and the reference's, and a scene jump after a switch.
// The test mode's frames are bit-identical between loads, so a pair passes only when identical: a
// difference is state built at load from the old choice that the switch did not build again (a
// one-time bake, a sampler, a kernel's constant, a history the switch did not restart). Run it after
// a change to an option, to what an option's setting reaches, or to a one-time bake.
//
// Each option is captured in a view where it shows (VIEWS below: the close bamboo view for the
// surfaces and their materials, the sun's filter, the screen-space shades and the falling leaves,
// the meadow for its density and the detail distance, the sea from its surface for the reef, the
// water and the mirror, a fair noon otherwise).
//
// Usage:
//   node tools/render/verify-live-options.mjs <baseUrl> <outDir> [--options a,b] [--size WxH@dpr]
//
// Options:
//   <baseUrl>      the server (a production preview: `node tools/kit/serve.mjs preview`)
//   <outDir>       where the captures, the pairs and the differences go
//   --options a,b  only these options (their ids, `preset` for the presets; default every option
//                  of the graphics page and the presets)
//   --size s       the viewport, as capture-set.mjs's (its default)
//
// Output: capture-set.mjs's log, then diff-set.py's table, one row per pair (`<option>-down`,
// `<option>-up`, `<option>-back`, `preset-<pair>[-close]`); the captures in <outDir>, the pairs as <outDir>/pairs/{fresh,live}/<pair>.png and
// each differing pair's difference image and crops in <outDir>/pairs/live/diff.
//
// GPU lock and browser: capture-set.mjs takes a shared slot of the lock and runs the browser.
//
// Cost: five captures per option and eighteen for the presets, in a few warm pages: some eight
// minutes for all of them.
//
// Exit codes: 0 every pair identical; 1 a pair differs or a capture failed; 2 bad arguments.
import '../kit/help.mjs';
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { GRAPHICS } from '../../app/Graphics.ts';
import { DEFAULT_QUALITY as REF } from '../../packages/render/QualityTiers.ts';

const args = process.argv.slice( 2 );
const flag = ( name ) => {

	const i = args.indexOf( name );
	if ( i < 0 ) return null;
	const value = args[ i + 1 ];
	args.splice( i, 2 );
	return value;

};
const only = flag( '--options' )?.split( ',' );
const size = flag( '--size' );
const [ baseUrl, outDir ] = args;
if ( ! baseUrl || ! outDir || args.length !== 2 ) {

	console.error( 'usage: node tools/render/verify-live-options.mjs <baseUrl> <outDir> [--options a,b] [--size WxH@dpr]' );
	process.exit( 2 );

}

// the views: a query and the eval that places the camera (run before the switch)
const NOON = { q: 'weather=fair&preset=noon', eval: '' };
const CLOSE = { q: 'weather=fair&preset=noon', eval: 'const b = isl(); const d = { x: Math.cos( 0.7 ), z: Math.sin( 0.7 ) }; const p = [ b.cx + d.x * b.rx * 0.45, b.top + 1.6, b.cz + d.z * b.rz * 0.45 ]; free( p, [ p[ 0 ] + d.x * 10, p[ 1 ] - 2.2, p[ 2 ] + d.z * 10 ], 55 );' };
const VIEWS = {
	filtering: CLOSE, materials: CLOSE, shadowMap: CLOSE, meadowShadows: CLOSE, contactShadows: CLOSE, shadowFilter: CLOSE, ao: CLOSE, particles: CLOSE,
	vegetation: { q: 'like=meadow-24', eval: '' }, detail: { q: 'like=meadow-24', eval: '' },
	seaFloor: { q: 'like=water-skim-cliffs', eval: '' }, water: { q: 'like=water-skim-cliffs', eval: '' },
	reflections: { q: 'like=island-from-sea', eval: '' },
};

const options = GRAPHICS.options.filter( ( o ) => o.group !== 'display' && ( ! only || only.includes( o.id ) ) );
const presets = ! only || only.includes( 'preset' );
if ( only ) for ( const id of only ) if ( id !== 'preset' && ! options.some( ( o ) => o.id === id ) ) {

	console.error( `verify-live-options: no option ${ id } on the graphics page` );
	process.exit( 2 );

}

// the switch, run in the page: the profile's top-level settings the choice changes, each the loaded
// profile's with the choice's values in it (`applyQuality` merges top-level settings over the loaded
// profile)
const apply = ( values ) => `{ const o = {}; for ( const [ path, value ] of Object.entries( ${ JSON.stringify( values ) } ) ) { const [ top, ...rest ] = path.split( '.' ); if ( ! rest.length ) { o[ top ] = value; continue; } o[ top ] ??= structuredClone( s.quality[ top ] ); let node = o[ top ]; for ( const name of rest.slice( 0, - 1 ) ) node = node[ name ]; node[ rest.at( - 1 ) ] = value; } s.applyQuality( o ); }`;
const query = ( values ) => Object.entries( values ).map( ( [ path, value ] ) => `tier.${ path }=${ encodeURIComponent( typeof value === 'object' ? JSON.stringify( value ) : String( value ) ) }` ).join( '&' );
const valuesOf = ( option, id ) => option.choices.find( ( c ) => c.id === id ).values;

const views = [], pairs = [];
for ( const option of options ) {

	const view = VIEWS[ option.id ] ?? NOON;
	const ref = GRAPHICS.tierChoice( option, REF );
	const least = option.choices.find( ( c ) => c.id !== ref ).id;
	const refValues = valuesOf( option, ref ), leastValues = valuesOf( option, least );
	// a pair: the page loaded with `loaded` (null: the reference) and switched through `applied` in turn, and
	// its fresh load (a view of its own, or `fresh`, another pair's)
	const pair = ( name, loaded, applied, fresh = null ) => {

		const load = loaded ? `${ query( loaded ) }&` : '';
		views.push( { name: `${ name }-live`, q: load + view.q, eval: `${ view.eval } ${ applied.map( apply ).join( ' ' ) }` } );
		if ( ! fresh ) views.push( { name: `${ name }-fresh`, q: ( applied.at( - 1 ) === refValues ? '' : `${ query( applied.at( - 1 ) ) }&` ) + view.q, ...( view.eval ? { eval: view.eval } : {} ) } );
		pairs.push( { name, fresh: fresh ?? name } );

	};
	pair( `${ option.id }-down`, null, [ leastValues ] );
	pair( `${ option.id }-up`, leastValues, [ refValues ] );
	pair( `${ option.id }-back`, null, [ leastValues, refValues ], `${ option.id }-up` );

}
// the presets: a tier's whole row applied (`applyQuality` takes it over the loaded profile), against
// a fresh load of the tier
if ( presets ) for ( const [ suffix, view ] of [ [ '', NOON ], [ '-close', CLOSE ] ] ) {

	const tier = ( name ) => `s.applyQuality( ${ JSON.stringify( GRAPHICS.table[ name ] ) } );`;
	const pair = ( name, loaded, applied, fresh ) => {

		const at = ( t ) => t === REF ? '' : `quality=${ t }&`;
		views.push( { name: `${ name }${ suffix }-live`, q: at( loaded ) + view.q, eval: `${ view.eval } ${ applied.map( tier ).join( ' ' ) }` } );
		if ( fresh === null ) views.push( { name: `${ name }${ suffix }-fresh`, q: at( applied.at( - 1 ) ) + view.q, ...( view.eval ? { eval: view.eval } : {} ) } );
		pairs.push( { name: `${ name }${ suffix }`, fresh: `${ fresh ?? name }${ suffix }` } );

	};
	const other = REF === 'ultra' ? 'high' : 'ultra';
	pair( 'preset-down', REF, [ 'low' ], null );
	pair( 'preset-up', 'low', [ REF ], null );
	pair( 'preset-back', REF, [ 'low', REF ], 'preset-up' );
	pair( 'preset-medium', 'low', [ 'medium' ], null );
	pair( `preset-to-${ other }`, REF, [ other ], null );
	pair( `preset-from-${ other }`, other, [ REF ], 'preset-up' );

}

const out = resolve( outDir );
mkdirSync( out, { recursive: true } );
const viewsFile = join( out, 'views.json' );
writeFileSync( viewsFile, JSON.stringify( views, null, '\t' ) );
console.log( `verify-live-options: ${ options.length } options${ presets ? ' and the presets' : '' }, ${ pairs.length } pairs: ${ pairs.map( ( p ) => p.name ).join( ' ' ) }` );

const capture = spawnSync( process.execPath, [ 'tools/kit/parity/capture-set.mjs', baseUrl, out, '--views-file', viewsFile, ...( size ? [ '--size', size ] : [] ) ], { stdio: 'inherit' } );
if ( capture.status !== 0 ) {

	console.error( `verify-live-options: capture-set.mjs failed (exit ${ capture.status })` );
	process.exit( 1 );

}
// each pair's two frames side by side, as diff-set.py compares two sets
const root = join( out, 'pairs' );
rmSync( root, { recursive: true, force: true } );
for ( const side of [ 'fresh', 'live' ] ) {

	mkdirSync( join( root, side ), { recursive: true } );
	for ( const { name, fresh } of pairs ) symlinkSync( join( out, side === 'fresh' ? `${ fresh }-fresh.png` : `${ name }-live.png` ), join( root, side, `${ name }.png` ) );

}
const diff = spawnSync( 'uv', [ 'run', '--with', 'numpy', '--with', 'pillow', 'tools/kit/diff-set.py', join( root, 'fresh' ), join( root, 'live' ), '--max-px1', '0' ], { stdio: 'inherit' } );
process.exit( diff.status === 0 ? 0 : 1 );
