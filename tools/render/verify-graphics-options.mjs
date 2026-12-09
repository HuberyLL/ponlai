// Checks the graphics menu's options against the layers' quality tables, with no browser and no GPU.
//
// It loads the app's merged model (app/Graphics.ts: the render pipeline's part of the quality,
// packages/render/GraphicsOptions.ts `RENDER_GRAPHICS`, and the island's,
// packages/island/IslandQuality.ts) and checks: no two layers declare the same field, option or
// runtime part, and merging two that do throws; every runtime setting belongs to one part or one
// read of one layer; every option's field is a setting of the merged profile and every choice sets
// exactly the option's fields; every tier's row is one choice of every option, so a preset reads
// as a set of choices; every option sets only runtime settings; the tiers' rows differ in runtime
// settings only, so a preset applies on a running page; a named preset resolves to its tier with no
// overrides, and a changed option to overrides that, applied through the merged profile, give the
// profile its choices name; a preset keeps the options outside the presets (`preset: false`, the
// display's), and changing one of them leaves the preset's name; a stored record of another
// version, with an unknown option or choice, or with an option missing, is refused whole; a URL
// override given after the stored ones wins (app/GraphicsSettings.ts `withStoredOverrides`); a
// layer's profile skips another layer's overrides and refuses a wrong path under its own field,
// and the merged model names the overrides no layer declares; the runtime parts' registry
// (packages/render/QualityParts.ts) calls a layer's parts in their declared order with its own fields
// over those it last applied, skips a layer no page registered, refuses a part registered twice or
// not declared, and its `seal` names a declared part nothing registered (a page's stages register
// the parts; the page throws as it loads when one is missing); and no code under packages/, app/ or
// tools/ but packages/render/QualityTiers.ts lists the tiers' names. Run it after a change to the
// options or the tiers' rows; it is part of `npm run check`.
//
// Usage:
//   node tools/render/verify-graphics-options.mjs
//
// Options: none.
//
// Output: one line on stdout naming what passed and the count of assertions made; a failed
// assertion's message and stack on stderr.
//
// GPU lock and browser: neither; node strips the imported TypeScript itself.
//
// Cost: under a second, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../kit/root.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { GRAPHICS_VERSION, RENDER_GRAPHICS, createGraphics, profileAt } from '../../packages/render/GraphicsOptions.ts';
import { qualityProfile } from '../../packages/render/Quality.ts';
import { QUALITY_TIERS } from '../../packages/render/QualityTiers.ts';
import { QualityParts } from '../../packages/render/QualityParts.ts';
import { GRAPHICS } from '../../app/Graphics.ts';
import { withStoredOverrides } from '../../app/GraphicsSettings.ts';

const same = ( a, b ) => JSON.stringify( a ) === JSON.stringify( b );
const { table, options, runtimeSettings } = GRAPHICS;

// the layers: no name declared twice, and a merge of two that share one throws, naming it
const declared = new Map();
for ( const layer of GRAPHICS.layers ) {

	const names = [ ...Object.keys( layer.table.high ).map( ( f ) => `field ${ f }` ), ...layer.options.map( ( o ) => `option ${ o.id }` ), ...Object.keys( layer.parts ).map( ( p ) => `part ${ p }` ) ];
	for ( const name of names ) {

		assert.ok( ! declared.has( name ), `the ${ declared.get( name ) } and ${ layer.name } layers both declare the ${ name }` );
		declared.set( name, layer.name );

	}
	for ( const tier of QUALITY_TIERS ) assert.ok( same( Object.keys( layer.table[ tier ] ), Object.keys( layer.table.high ) ), `the ${ layer.name } layer's ${ tier } row has other fields than its high row` );

}
const clash = ( () => {

	try {

		createGraphics( [ RENDER_GRAPHICS, { ...RENDER_GRAPHICS, name: 'twin', options: [], parts: {} } ] );
		return null;

	} catch ( error ) {

		return error.message;

	}

} )();
assert.ok( clash?.includes( 'render and twin layers' ), `a merge of two layers that share a field did not throw naming them (${ clash })` );
// each runtime setting belongs to one part or one read, of one layer
const owners = new Map();
for ( const layer of GRAPHICS.layers ) {

	const listed = [ ...Object.entries( layer.parts ).flatMap( ( [ part, paths ] ) => paths.map( ( p ) => [ p, `${ layer.name } part ${ part }` ] ) ), ...Object.keys( layer.read ).map( ( p ) => [ p, `${ layer.name } read` ] ) ];
	for ( const [ path, owner ] of listed ) {

		assert.ok( ! owners.has( path ), `runtime setting ${ path } is in ${ owners.get( path ) } and in ${ owner }` );
		owners.set( path, owner );
		assert.notEqual( profileAt( layer.table.high, path ), undefined, `${ owner } names ${ path }, no setting of the ${ layer.name } layer` );

	}

}

const ids = new Set();
for ( const o of options ) {

	assert.ok( ! ids.has( o.id ), `option ${ o.id } declared twice` );
	ids.add( o.id );
	assert.ok( o.choices.length >= 2, `${ o.id }: fewer than two choices` );
	assert.ok( new Set( o.choices.map( ( c ) => c.id ) ).size === o.choices.length, `${ o.id }: a choice id twice` );
	assert.ok( o.fields.length > 0, `${ o.id }: no fields` );
	assert.equal( typeof o.preset, 'boolean', `${ o.id }: no preset flag` );
	for ( const f of o.fields ) for ( const tier of QUALITY_TIERS ) assert.notEqual( profileAt( table[ tier ], f ), undefined, `${ o.id }: ${ f } is not a setting of ${ tier }'s row` );
	for ( const c of o.choices ) assert.ok( same( Object.keys( c.values ).sort(), [ ...o.fields ].sort() ), `${ o.id }.${ c.id }: sets other fields than the option's` );
	// every tier's row is exactly one of the choices
	for ( const tier of QUALITY_TIERS ) {

		const id = GRAPHICS.tierChoice( o, tier );
		assert.ok( o.fields.every( ( f ) => same( GRAPHICS.choiceValues( o.id, id )[ f ], profileAt( table[ tier ], f ) ) ), `${ tier }'s row is no choice of ${ o.id }` );

	}
	for ( const f of o.fields ) assert.ok( runtimeSettings.some( ( r ) => f === r || f.startsWith( `${ r }.` ) ), `${ o.id }: ${ f } is a load setting (no layer's runtime parts or reads list it); every option changes on a running page` );

}

// the tiers differ in runtime settings only, so a preset applies on a running page as a whole
const leaves = ( node, path = '' ) => node !== null && typeof node === 'object' && ! Array.isArray( node ) ? Object.entries( node ).flatMap( ( [ k, v ] ) => leaves( v, path ? `${ path }.${ k }` : k ) ) : [ path ];
for ( const path of leaves( table.high ) ) {

	const differs = QUALITY_TIERS.some( ( tier ) => ! same( profileAt( table[ tier ], path ), profileAt( table.high, path ) ) );
	if ( differs ) assert.ok( runtimeSettings.some( ( r ) => path === r || path.startsWith( `${ r }.` ) ), `the tiers differ in ${ path }, a load setting (no layer's runtime parts or reads list it): a preset could not apply on a running page` );

}

// presets: their own tier, no overrides; a custom record's overrides give its choices
for ( const tier of QUALITY_TIERS ) {

	const r = GRAPHICS.presetRecord( tier );
	assert.ok( same( GRAPHICS.readGraphicsRecord( JSON.parse( JSON.stringify( r ) ) ), r ), `${ tier }'s record does not read back` );
	assert.ok( same( GRAPHICS.resolveGraphics( r ), { tier, overrides: [] } ), `${ tier } resolves with overrides` );
	for ( const o of options ) for ( const c of o.choices ) {

		const changed = GRAPHICS.withChoice( r, o.id, c.id );
		const { tier: built, overrides } = GRAPHICS.resolveGraphics( changed );
		assert.equal( built, changed.base );
		const profile = GRAPHICS.profile( built, overrides );
		for ( const opt of options ) for ( const f of opt.fields ) assert.ok( same( profileAt( profile, f ), GRAPHICS.choiceValues( opt.id, changed.options[ opt.id ] )[ f ] ), `${ tier } with ${ o.id }=${ c.id }: ${ f } is not the chosen value` );
		// back to the tier's own choice names the preset again
		assert.equal( GRAPHICS.withChoice( changed, o.id, GRAPHICS.tierChoice( o, tier ) ).preset, tier );
		if ( ! o.preset ) {

			assert.equal( changed.preset, tier, `${ o.id } is outside the presets, yet it changed the preset's name` );
			for ( const other of QUALITY_TIERS ) assert.equal( GRAPHICS.withPreset( changed, other ).options[ o.id ], c.id, `the ${ other } preset changed ${ o.id }, an option outside the presets` );

		} else assert.ok( same( GRAPHICS.withPreset( changed, tier ), r ), `the ${ tier } preset does not restore ${ o.id }` );

	}

}
// stored records that are not this version's shape are refused whole
const good = GRAPHICS.presetRecord( 'high' );
assert.ok( GRAPHICS.readGraphicsRecord( good ) );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, v: GRAPHICS_VERSION + 1 } ), null );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, preset: 'ultra' } ), null );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, preset: 'medium' } ), null, 'a named preset must be its base' );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, options: { ...good.options, shadows: 'on' } } ), null );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, options: { ...good.options, ao: 'maybe' } } ), null );
const missing = { ...good.options };
delete missing.ao;
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, options: missing } ), null );
assert.equal( GRAPHICS.readGraphicsRecord( null ), null );
assert.equal( GRAPHICS.readGraphicsRecord( 'high' ), null );
// a URL override given after the stored ones wins
const custom = GRAPHICS.withChoice( good, 'ao', 'off' );
const search = withStoredOverrides( '?tier.ao=true&weather=fair', custom );
const entries = [ ...new URLSearchParams( search ) ].filter( ( [ k ] ) => k.startsWith( 'tier.' ) );
assert.equal( GRAPHICS.profile( 'high', entries ).ao, true );
assert.equal( GRAPHICS.profile( 'high', entries.slice( 0, 1 ) ).ao, false );
// a layer's profile skips another layer's overrides and refuses a wrong path under its own; the
// merged model names the overrides of no layer's field (the entries refuse them)
const refused = ( run ) => {

	try {

		run();
		return false;

	} catch ( error ) {

		return error instanceof RangeError;

	}

};
assert.equal( qualityProfile( 'high', [ [ 'tier.grassDensity', '0.6' ] ] ).ao, true );
assert.equal( GRAPHICS.profile( 'high', [ [ 'tier.grassDensity', '0.6' ] ] ).grassDensity, 0.6 );
assert.ok( refused( () => qualityProfile( 'high', [ [ 'tier.water.nope', '1' ] ] ) ), 'a wrong path under a field was not refused' );
assert.ok( refused( () => GRAPHICS.profile( 'high', [ [ 'tier.nope', '1' ] ] ) ), 'an override of no layer was not refused' );
assert.ok( same( GRAPHICS.unknownOverrides( [ [ 'tier.nope', '1' ], [ 'tier.grassDensity', '1' ], [ 'tier.water.mirrorScale', '1' ] ] ), [ 'tier.nope' ] ) );
assert.ok( same( createGraphics( [ RENDER_GRAPHICS ] ).unknownOverrides( [ [ 'tier.grassDensity', '1' ] ] ), [ 'tier.grassDensity' ] ) );

// the tiers' names are listed in QualityTiers.ts alone: no other code writes the three side by side
// (this file's own pattern spells them otherwise)
const TIER_LIST = /['"`]low['"`]\s*,\s*['"`]medium['"`]\s*,\s*['"`]high['"`]/;
const code = execFileSync( 'git', [ 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'packages', 'app', 'tools' ], { cwd: ROOT, encoding: 'utf8' } ).split( '\0' ).filter( ( f ) => /\.(ts|mts|mjs|js)$/.test( f ) );
for ( const f of code ) {

	if ( f === 'packages/render/QualityTiers.ts' || f === 'tools/render/verify-graphics-options.mjs' ) continue;
	const line = readFileSync( join( ROOT, f ), 'utf8' ).split( '\n' ).findIndex( ( l ) => TIER_LIST.test( l ) );
	assert.equal( line, - 1, `${ f }:${ line + 1 } lists the quality tiers' names: take them from packages/render/QualityTiers.ts (QUALITY_TIERS)` );

}
// The runtime parts' registry, on the merged model's layers with stand-in parts.
{

	const [ renderLayer, islandLayer ] = GRAPHICS.layers;
	const calls = [];
	const parts = new QualityParts();
	const render = parts.layer( renderLayer, renderLayer.table.high );
	assert.throws( () => parts.layer( renderLayer, renderLayer.table.high ), /registered twice/ );
	const declared = Object.keys( renderLayer.parts );
	for ( const part of [ ...declared ].reverse() ) render.add( part, ( q ) => calls.push( [ part, q ] ) );
	assert.throws( () => render.add( declared[ 0 ], () => {} ), /registered twice/ );
	assert.throws( () => render.add( 'noSuchPart', () => {} ), /declares no part/ );
	// the island's layer is not registered (the title's page): its fields are skipped
	parts.apply( { ...GRAPHICS.table.low } );
	assert.deepEqual( calls.map( ( [ part ] ) => part ), declared, 'the parts apply in their declared order' );
	assert.equal( render.current.ao, GRAPHICS.table.low.ao );
	assert.ok( ! ( 'grassDensity' in render.current ), 'a layer takes only its own fields' );
	calls.length = 0;
	parts.apply( { ao: ! GRAPHICS.table.low.ao } );
	assert.equal( calls.length, declared.length, 'every part is called on every apply' );
	assert.equal( render.current.ao, ! GRAPHICS.table.low.ao );
	assert.equal( render.current.cloudMarch, GRAPHICS.table.low.cloudMarch, 'an apply keeps what was last applied' );
	parts.applyOver( { ao: false } );
	assert.equal( render.current.cloudMarch, GRAPHICS.table.high.cloudMarch, 'applyOver starts from the loaded profile' );
	const island = parts.layer( islandLayer, GRAPHICS.profile( 'high' ) );
	const missing = Object.keys( islandLayer.parts ).slice( 1 );
	island.add( Object.keys( islandLayer.parts )[ 0 ], () => {} );
	assert.throws( () => parts.seal(), new RegExp( `island layer declares the runtime parts? ${ missing.join( ', ' ) }` ) );
	for ( const part of missing ) island.add( part, () => {} );
	parts.seal();
	assert.throws( () => island.add( missing[ 0 ], () => {} ), /sealed/ );

}
console.log( `verify-graphics-options: ${ GRAPHICS.layers.length } layers, ${ options.length } options over ${ QUALITY_TIERS.length } tiers, records and precedence ok (${ assertions() } assertions)` );
