// Checks the model of the graphics menu's options, with no browser and no GPU.
//
// It loads what the menu offers of the picture (packages/render/Picture.ts) and, for what needs two
// layers, a small one of its own beside it. Run it after a change to the options or the tiers' rows; it
// is part of `npm run check`. It checks:
// - The layers: merging two that declare the same field throws naming them; every tier's row has the
//   same fields.
// - The options: every choice sets exactly the option's fields, all of them the table's.
// - The tiers: every row is one choice of every option, and of an option a preset sets each tier
//   takes a choice of its own.
// - The presets: a named preset draws with its tier's row; a changed option changes its fields and no
//   other; a preset keeps the options outside the presets (`preset: false`), and changing one of them
//   leaves the preset's name, while a preset option's choice that is no tier's makes it custom.
// - The stored record: one of another version, with an unknown option or choice, or with an option
//   missing, is refused whole.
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
import { GRAPHICS_VERSION, choices, createGraphics, option } from '../../packages/render/GraphicsOptions.ts';
import { PICTURE_GRAPHICS } from '../../packages/render/Picture.ts';
import { QUALITY_TIERS } from '../../packages/render/QualityTiers.ts';

// a second layer, as a frame that says what its own quality costs would declare it
const EXTRA = {
	name: 'extra',
	table: Object.fromEntries( QUALITY_TIERS.map( ( tier, i ) => [ tier, { reach: i, dense: true } ] ) ),
	options: [ option( 'reach', 'image', [ 'reach' ], choices( 'reach', QUALITY_TIERS.map( ( tier, i ) => [ tier, i ] ) ), { preset: true } ) ],
};
assert.throws( () => createGraphics( [ PICTURE_GRAPHICS, { ...PICTURE_GRAPHICS, name: 'twin', options: [] } ] ), /picture and twin layers/ );
assert.throws( () => createGraphics( [ EXTRA, { ...EXTRA, name: 'twin', table: Object.fromEntries( QUALITY_TIERS.map( ( tier ) => [ tier, {} ] ) ) } ] ), /extra and twin layers/ );

for ( const model of [ createGraphics( [ PICTURE_GRAPHICS ] ), createGraphics( [ PICTURE_GRAPHICS, EXTRA ] ) ] ) {

	const { table, options } = model, fields = Object.keys( table.high ).sort();
	for ( const tier of QUALITY_TIERS ) assert.deepEqual( Object.keys( table[ tier ] ).sort(), fields, `${ tier }'s row has other fields than high's` );
	for ( const o of options ) {

		assert.ok( o.choices.length >= 2, `${ o.id }: fewer than two choices` );
		assert.equal( new Set( o.choices.map( ( c ) => c.id ) ).size, o.choices.length, `${ o.id }: a choice id twice` );
		assert.ok( o.fields.length > 0 && o.fields.every( ( f ) => fields.includes( f ) ), `${ o.id }: no fields, or one that is not the table's` );
		for ( const c of o.choices ) assert.deepEqual( Object.keys( c.values ).sort(), [ ...o.fields ].sort(), `${ o.id }.${ c.id }: sets other fields than the option's` );
		for ( const tier of QUALITY_TIERS ) {

			const held = o.choices.find( ( c ) => c.id === model.tierChoice( o, tier ) );
			for ( const f of o.fields ) assert.equal( held.values[ f ], table[ tier ][ f ], `${ tier }'s row is no choice of ${ o.id }` );

		}
		if ( o.preset ) assert.equal( new Set( QUALITY_TIERS.map( ( tier ) => model.tierChoice( o, tier ) ) ).size, QUALITY_TIERS.length, `${ o.id }: two tiers take one choice` );

	}

	for ( const tier of QUALITY_TIERS ) {

		const r = model.presetRecord( tier );
		assert.deepEqual( model.readGraphicsRecord( JSON.parse( JSON.stringify( r ) ) ), r, `${ tier }'s record does not read back` );
		assert.deepEqual( model.graphicsProfile( r ), table[ tier ], `the ${ tier } preset does not draw with its row` );
		for ( const o of options ) for ( const c of o.choices ) {

			const changed = model.withChoice( r, o.id, c.id );
			assert.deepEqual( model.graphicsProfile( changed ), { ...table[ tier ], ...c.values }, `${ tier } with ${ o.id }=${ c.id } draws with something else` );
			assert.equal( model.withChoice( changed, o.id, model.tierChoice( o, tier ) ).preset, tier, `${ o.id } set back does not give ${ tier } its name back` );
			if ( ! o.preset ) {

				assert.equal( changed.preset, tier, `${ o.id } is outside the presets, yet it changed the preset's name` );
				for ( const other of QUALITY_TIERS ) assert.equal( model.withPreset( changed, other ).options[ o.id ], c.id, `the ${ other } preset changed ${ o.id }, an option outside the presets` );

			} else {

				assert.deepEqual( model.withPreset( changed, tier ), r, `the ${ tier } preset does not restore ${ o.id }` );
				if ( ! QUALITY_TIERS.some( ( t ) => model.tierChoice( o, t ) === c.id ) ) assert.equal( changed.preset, 'custom', `${ o.id }=${ c.id } is no tier's choice, yet the record is named ${ changed.preset }` );

			}

		}

	}

	const good = model.presetRecord( 'high' ), [ first ] = options, { [ first.id ]: _, ...lacking } = good.options;
	assert.ok( model.readGraphicsRecord( good ) );
	for ( const [ why, bad ] of [
		[ 'another version', { ...good, v: GRAPHICS_VERSION + 1 } ],
		[ 'an unknown preset', { ...good, preset: 'epic' } ],
		[ 'a named preset that is not its base', { ...good, preset: 'medium' } ],
		[ 'an unknown option', { ...good, options: { ...good.options, nope: 'on' } } ],
		[ 'an unknown choice', { ...good, options: { ...good.options, [ first.id ]: 'maybe' } } ],
		[ 'an option missing', { ...good, options: lacking } ],
		[ 'nothing', null ],
		[ 'a word', 'high' ],
	] ) assert.equal( model.readGraphicsRecord( bad ), null, `a record with ${ why } was read` );

}

// Code that writes two of the tiers' names in a row lists them. This file's own pattern spells them
// otherwise.
const TIER_LIST = /['"`](low['"`]\s*,\s*['"`]medium|medium['"`]\s*,\s*['"`]high|high['"`]\s*,\s*['"`]ultra)['"`]/;
const code = execFileSync( 'git', [ 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'packages', 'game', 'demos', 'tools' ], { cwd: ROOT, encoding: 'utf8' } ).split( '\0' ).filter( ( f ) => /\.(ts|mts|mjs|js)$/.test( f ) );
for ( const f of code ) {

	if ( f === 'packages/render/QualityTiers.ts' || f === 'tools/render/verify-graphics-options.mjs' ) continue;
	const line = readFileSync( join( ROOT, f ), 'utf8' ).split( '\n' ).findIndex( ( l ) => TIER_LIST.test( l ) );
	assert.equal( line, - 1, `${ f }:${ line + 1 } lists the quality tiers' names: take them from packages/render/QualityTiers.ts (QUALITY_TIERS)` );

}
console.log( `verify-graphics-options: ${ PICTURE_GRAPHICS.options.length } options over ${ QUALITY_TIERS.length } tiers, presets and records ok (${ assertions() } assertions)` );
