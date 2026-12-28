// Checks the graphics menu's options against the layers' quality tables, with no browser and no GPU.
//
// It loads the app's merged model (demos/Graphics.ts: the render pipeline's part of the quality,
// packages/render/assemble/PipelineGraphics.ts `RENDER_GRAPHICS`, the one layer today) and, for what needs two,
// a small layer of its own beside it. Run it after a change to the options or the tiers' rows; it is
// part of `npm run check`. It checks:
// - The layers: no two declare the same field, option or runtime part, and merging two that do
//   throws; every runtime setting belongs to one part or one read of one layer.
// - The options: every option's field is a setting of the merged profile and every choice sets
//   exactly the option's fields, runtime settings all.
// - The tiers: every row is one choice of every option, and of an option a preset sets each tier
//   takes a choice of its own (the one the tier names, where the choices are the levels); the rows
//   differ in runtime settings only, so a preset applies on a running page.
// - The presets: a named preset resolves to its tier with no overrides, and a changed option to
//   overrides that, applied through the merged profile, give the profile its choices name; a preset
//   keeps the options outside the presets (`preset: false`, the display's and the tastes), and
//   changing one of them leaves the preset's name, while a preset option's choice that is no tier's
//   (the ultra performance upscale) makes it custom.
// - The render scale: the output over a tier's upscale per axis (high renders 1440p at 4K output,
//   960p at 2K output).
// - The stored record: one of another version, with an unknown option or choice, or with an option
//   missing, is refused whole; a URL override given after the stored ones wins.
// - The overrides: a layer's profile skips another layer's and refuses a wrong path under its own
//   field, and the merged model names those no layer declares.
// - The runtime parts' registry (packages/render/QualityParts.ts): it calls a layer's parts in
//   their declared order with its own fields over those it last applied, skips a layer no page
//   registered, refuses a part registered twice or not declared, and its `seal` names a declared
//   part nothing registered (the page throws as it loads when one is missing).
// - The tiers' names: no code under packages/, game/, demos/ or tools/ but packages/render/QualityTiers.ts
//   lists them.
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
import { GRAPHICS_VERSION, createGraphics, profileAt } from '../../packages/render/GraphicsOptions.ts';
import { RENDER_GRAPHICS } from '../../packages/render/assemble/PipelineGraphics.ts';
import { qualityProfile } from '../../packages/render/Quality.ts';
import { QUALITY_TIERS } from '../../packages/render/QualityTiers.ts';
import { QualityParts } from '../../packages/render/QualityParts.ts';
import { OUTPUT_PIXEL_RATIO_CAP, dynamicRange } from '../../packages/render/post/RenderScale.ts';
import { GRAPHICS } from '../../demos/Graphics.ts';

// as an app loads a stored choice: its overrides first, so the URL's own win
const withStoredOverrides = ( search, record ) => [ new URLSearchParams( GRAPHICS.resolveGraphics( record ).overrides ).toString(), search.replace( /^\?/, '' ) ].join( '&' );

const same = ( a, b ) => JSON.stringify( a ) === JSON.stringify( b );
const { table, options, runtimeSettings } = GRAPHICS;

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
	for ( const tier of QUALITY_TIERS ) {

		const id = GRAPHICS.tierChoice( o, tier );
		assert.ok( o.fields.every( ( f ) => same( GRAPHICS.choiceValues( o.id, id )[ f ], profileAt( table[ tier ], f ) ) ), `${ tier }'s row is no choice of ${ o.id }` );

	}
	if ( o.preset ) {

		const picked = QUALITY_TIERS.map( ( tier ) => GRAPHICS.tierChoice( o, tier ) );
		assert.equal( new Set( picked ).size, QUALITY_TIERS.length, `${ o.id }: the tiers take the choices ${ picked.join( ', ' ) }, not one each` );
		for ( const tier of QUALITY_TIERS ) if ( o.choices.some( ( c ) => c.id === tier ) ) assert.equal( GRAPHICS.tierChoice( o, tier ), tier, `${ o.id }: ${ tier }'s row is not its choice ${ tier }` );

	}
	for ( const f of o.fields ) assert.ok( runtimeSettings.some( ( r ) => f === r || f.startsWith( `${ r }.` ) ), `${ o.id }: ${ f } is a load setting (no layer's runtime parts or reads list it); every option changes on a running page` );

}

const leaves = ( node, path = '' ) => node !== null && typeof node === 'object' && ! Array.isArray( node ) ? Object.entries( node ).flatMap( ( [ k, v ] ) => leaves( v, path ? `${ path }.${ k }` : k ) ) : [ path ];
for ( const path of leaves( table.high ) ) {

	const differs = QUALITY_TIERS.some( ( tier ) => ! same( profileAt( table[ tier ], path ), profileAt( table.high, path ) ) );
	if ( differs ) assert.ok( runtimeSettings.some( ( r ) => path === r || path.startsWith( `${ r }.` ) ), `the tiers differ in ${ path }, a load setting (no layer's runtime parts or reads list it): a preset could not apply on a running page` );

}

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
		assert.equal( GRAPHICS.withChoice( changed, o.id, GRAPHICS.tierChoice( o, tier ) ).preset, tier );
		if ( ! o.preset ) {

			assert.equal( changed.preset, tier, `${ o.id } is outside the presets, yet it changed the preset's name` );
			for ( const other of QUALITY_TIERS ) assert.equal( GRAPHICS.withPreset( changed, other ).options[ o.id ], c.id, `the ${ other } preset changed ${ o.id }, an option outside the presets` );

		} else {

			assert.ok( same( GRAPHICS.withPreset( changed, tier ), r ), `the ${ tier } preset does not restore ${ o.id }` );
			if ( ! QUALITY_TIERS.some( ( t ) => GRAPHICS.tierChoice( o, t ) === c.id ) ) assert.equal( changed.preset, 'custom', `${ o.id }=${ c.id } is no tier's choice, yet the record is named ${ changed.preset }` );

		}

	}

}
const good = GRAPHICS.presetRecord( 'high' );
assert.ok( GRAPHICS.readGraphicsRecord( good ) );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, v: GRAPHICS_VERSION + 1 } ), null );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, preset: 'epic' } ), null );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, preset: 'medium' } ), null, 'a named preset must be its base' );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, options: { ...good.options, shadows: 'on' } } ), null );
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, options: { ...good.options, ao: 'maybe' } } ), null );
const missing = { ...good.options };
delete missing.ao;
assert.equal( GRAPHICS.readGraphicsRecord( { ...good, options: missing } ), null );
assert.equal( GRAPHICS.readGraphicsRecord( null ), null );
assert.equal( GRAPHICS.readGraphicsRecord( 'high' ), null );
const custom = GRAPHICS.withChoice( good, 'ao', 'low' );
const search = withStoredOverrides( '?tier.ao=true&weather=fair', custom );
const entries = [ ...new URLSearchParams( search ) ].filter( ( [ k ] ) => k.startsWith( 'tier.' ) );
assert.equal( GRAPHICS.profile( 'high', entries ).ao, true );
assert.equal( GRAPHICS.profile( 'high', entries.slice( 0, 1 ) ).ao, false );
const refused = ( run ) => {

	try {

		run();
		return false;

	} catch ( error ) {

		return error instanceof RangeError;

	}

};
// a second layer, as a scene with settings of its own would declare it
const EXTRA = { name: 'extra', table: Object.fromEntries( QUALITY_TIERS.map( ( tier ) => [ tier, { extraDensity: 1, extraReach: 2 } ] ) ), options: [], parts: { density: [ 'extraDensity' ], reach: [ 'extraReach' ] }, read: {} };
const BOTH = createGraphics( [ RENDER_GRAPHICS, EXTRA ] );
assert.equal( qualityProfile( 'high', [ [ 'tier.extraDensity', '0.6' ] ] ).ao, true );
assert.equal( BOTH.profile( 'high', [ [ 'tier.extraDensity', '0.6' ] ] ).extraDensity, 0.6 );
assert.ok( refused( () => qualityProfile( 'high', [ [ 'tier.water.nope', '1' ] ] ) ), 'a wrong path under a field was not refused' );
assert.ok( refused( () => GRAPHICS.profile( 'high', [ [ 'tier.nope', '1' ] ] ) ), 'an override of no layer was not refused' );
assert.ok( same( BOTH.unknownOverrides( [ [ 'tier.nope', '1' ], [ 'tier.extraDensity', '1' ], [ 'tier.water.mirrorScale', '1' ] ] ), [ 'tier.nope' ] ) );
assert.ok( same( createGraphics( [ RENDER_GRAPHICS ] ).unknownOverrides( [ [ 'tier.extraDensity', '1' ] ] ), [ 'tier.extraDensity' ] ) );

// Code that writes two of the tiers' names in a row lists them. This file's own pattern spells them
// otherwise.
const TIER_LIST = /['"`](low['"`]\s*,\s*['"`]medium|medium['"`]\s*,\s*['"`]high|high['"`]\s*,\s*['"`]ultra)['"`]/;
const code = execFileSync( 'git', [ 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'packages', 'game', 'demos', 'tools' ], { cwd: ROOT, encoding: 'utf8' } ).split( '\0' ).filter( ( f ) => /\.(ts|mts|mjs|js)$/.test( f ) );
for ( const f of code ) {

	if ( f === 'packages/render/QualityTiers.ts' || f === 'tools/render/verify-graphics-options.mjs' ) continue;
	const line = readFileSync( join( ROOT, f ), 'utf8' ).split( '\n' ).findIndex( ( l ) => TIER_LIST.test( l ) );
	assert.equal( line, - 1, `${ f }:${ line + 1 } lists the quality tiers' names: take them from packages/render/QualityTiers.ts (QUALITY_TIERS)` );

}
// The baseline is also the most a tier renders; the floor is `floorShare` of it. The standard's 4K
// output is 1920x1080 CSS at 2x.
{

	const range = ( tier, w, h, ratio ) => dynamicRange( h, ratio, table[ tier ].render, OUTPUT_PIXEL_RATIO_CAP );
	const high4k = range( 'high', 1920, 1080, 2 );
	assert.equal( high4k.baseline, Math.sqrt( 2560 * 1440 / ( 1920 * 1080 ) ), 'high at 4K output no longer renders at the scale it did' );
	assert.equal( Math.floor( 1920 * high4k.baseline ), 2560 );
	assert.equal( Math.floor( 1080 * high4k.baseline ), 1440 );
	assert.equal( high4k.max, high4k.baseline, 'the baseline is the most a tier renders' );
	assert.equal( high4k.floor, 0.75 * high4k.baseline );
	assert.equal( range( 'ultra', 1920, 1080, 2 ).baseline, 2, 'ultra renders natively' );
	const high2k = range( 'high', 2560, 1440, 1 );
	assert.equal( Math.round( 1440 * high2k.baseline ), 960, 'high at 2K output renders 960p' );
	const high900 = range( 'high', 1600, 900, 2 );
	assert.ok( Math.abs( 1600 * high900.baseline - 2133.33 ) < 0.01 && Math.round( 900 * high900.baseline ) === 1200, 'high at 1600x900 CSS at 2x renders 2133x1200' );
	assert.equal( dynamicRange( 1080, 2, { dynamic: { ...table.high.render.dynamic, rows: 1080 } }, OUTPUT_PIXEL_RATIO_CAP ).baseline, 1 / 1.5 );

}

{

	const [ renderLayer, extraLayer ] = BOTH.layers;
	const calls = [];
	const parts = new QualityParts();
	const render = parts.layer( renderLayer, renderLayer.table.high );
	assert.throws( () => parts.layer( renderLayer, renderLayer.table.high ), /registered twice/ );
	const declared = Object.keys( renderLayer.parts );
	for ( const part of [ ...declared ].reverse() ) render.add( part, ( q ) => calls.push( [ part, q ] ) );
	assert.throws( () => render.add( declared[ 0 ], () => {} ), /registered twice/ );
	assert.throws( () => render.add( 'noSuchPart', () => {} ), /declares no part/ );
	// the second layer is not registered, as on a page without it
	parts.apply( { ...BOTH.table.low } );
	assert.deepEqual( calls.map( ( [ part ] ) => part ), declared, 'the parts apply in their declared order' );
	assert.equal( render.current.ao, GRAPHICS.table.low.ao );
	assert.ok( ! ( 'extraDensity' in render.current ), 'a layer takes only its own fields' );
	calls.length = 0;
	parts.apply( { ao: ! GRAPHICS.table.low.ao } );
	assert.equal( calls.length, declared.length, 'every part is called on every apply' );
	assert.equal( render.current.ao, ! GRAPHICS.table.low.ao );
	assert.equal( render.current.cloudMarch, GRAPHICS.table.low.cloudMarch, 'an apply keeps what was last applied' );
	parts.applyOver( { ao: false } );
	assert.equal( render.current.cloudMarch, GRAPHICS.table.high.cloudMarch, 'applyOver starts from the loaded profile' );
	const extra = parts.layer( extraLayer, BOTH.profile( 'high' ) );
	const missing = Object.keys( extraLayer.parts ).slice( 1 );
	extra.add( Object.keys( extraLayer.parts )[ 0 ], () => {} );
	assert.throws( () => parts.seal(), new RegExp( `extra layer declares the runtime parts? ${ missing.join( ', ' ) }` ) );
	for ( const part of missing ) extra.add( part, () => {} );
	parts.seal();
	assert.throws( () => extra.add( missing[ 0 ], () => {} ), /sealed/ );

}
console.log( `verify-graphics-options: ${ GRAPHICS.layers.length } layers, ${ options.length } options over ${ QUALITY_TIERS.length } tiers, records and precedence ok (${ assertions() } assertions)` );
