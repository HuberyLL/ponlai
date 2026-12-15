// Checks how a world is named: the seed's text, its generator's seed, and the generator's pinned version.
//
// It loads packages/island/world/WorldSeed.ts and asserts what its header promises: the seed's
// text read as the player sees it (white space at both ends trimmed, full-width forms the same as
// ASCII, case and inner spaces kept, a long seed cut to SEED_LENGTH units and never inside a
// surrogate pair), a whole number of up to nine digits being itself (`007` is 7) and any other
// text its FNV-1a hash (two of FNV's published test vectors, and pinned values, so a change to the
// mapping, which would give every saved seed another world, fails), a random seed being a text
// that reads back as itself, `worldName` refusing what is not a name and `sameWorld` comparing
// generator's seeds, and the default world being the URL options' defaults.
//
// Then the pin: it hashes the chunk worker's sources as the chunk cache does
// (tools/repo/vite-world-generator.mjs `worldGeneratorDigest`) and compares the hash with
// `WORLD_GENERATOR.sources`. A change to any of them fails here, so that whoever changed the
// generator decides whether it still makes the same world of every name: if it does (a comment, a
// refactor that the world chunk checks show byte-identical), record the new hash; if not, raise
// `WORLD_GENERATOR.version` too, which a save records, so that a save that holds only its world's
// name (from before saves kept their island) is told apart rather than loaded on another island,
// and run tools/island/verify-island-record.mjs, which holds the saved islands to the change. The failure prints the hash to record. WorldSeed.ts
// itself must not be among the sources (the pin would hash itself), nor the weather's chain
// (packages/render/sky/WeatherChain.ts: the game's rules take it from its own entry point, so a
// change to the weather leaves every saved world and cached chunk alone).
//
// Usage:
//   node tools/island/verify-world-seed.mjs
//
// Options: none.
//
// Output: one line on stdout with the count of assertions and of the generator's source files; a
// failed assertion's message on stderr.
//
// GPU lock and browser: neither; node strips the imported TypeScript itself.
//
// Cost: well under a second, CPU only. It is part of `npm run check`.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import path from 'node:path';
import { ROOT } from '../kit/root.mjs';
import { worldGeneratorDigest, worldGeneratorSources } from '../repo/vite-world-generator.mjs';
import { DEFAULT_WORLD, SEED_LENGTH, WORLD_GENERATOR, randomSeed, sameWorld, seedOf, seedText, worldName } from '../../packages/island/world/WorldSeed.ts';
import { ISLAND_SETTINGS } from '../../packages/island/IslandSettings.ts';

// ------------------------------------------------------------------ the seed's text
const same = ( a, b, why ) => assert.equal( seedOf( a ), seedOf( b ), `${ why }: ${ JSON.stringify( a ) } and ${ JSON.stringify( b ) }` );
const differ = ( a, b, why ) => assert.notEqual( seedOf( a ), seedOf( b ), `${ why }: ${ JSON.stringify( a ) } and ${ JSON.stringify( b ) }` );

assert.equal( seedText( '  Ponlai \t\n' ), 'Ponlai', 'white space at both ends is trimmed' );
assert.equal( seedText( '　蓬莱　' ), '蓬莱', 'the ideographic space too' );
same( ' 42 ', '42', 'trimmed' );
same( '１２３', '123', 'full-width digits are digits' );
same( 'Ｐｏｎｌａｉ', 'Ponlai', 'full-width letters are letters' );
differ( 'ponlai', 'Ponlai', 'case counts' );
differ( 'a b', 'ab', 'inner spaces count' );
differ( '蓬莱', '蓬萊', 'another character is another seed' );
assert.equal( seedText( '   ' ), '', 'a blank seed is empty (the create page draws a random one)' );

const long = 'x'.repeat( 200 );
assert.equal( seedText( long ).length, SEED_LENGTH, 'a long seed is cut' );
same( long, 'x'.repeat( SEED_LENGTH ), 'to SEED_LENGTH units' );
same( long, 'x'.repeat( SEED_LENGTH ) + 'y', 'what is past them is not read' );
const pair = 'a'.repeat( SEED_LENGTH - 1 ) + '😀';
assert.equal( seedText( pair ), 'a'.repeat( SEED_LENGTH - 1 ), 'never inside a surrogate pair' );
assert.equal( seedText( 'a'.repeat( SEED_LENGTH - 2 ) + '😀' ).length, SEED_LENGTH, 'a whole pair at the end is kept' );
assert.equal( seedText( 'a'.repeat( SEED_LENGTH - 1 ) + ' b' ), 'a'.repeat( SEED_LENGTH - 1 ), 'and a cut that ends in a space is trimmed again' );
for ( const s of [ long, pair, ' 1 ', '１', 'a'.repeat( SEED_LENGTH - 1 ) + ' b' ] ) assert.equal( seedText( seedText( s ) ), seedText( s ), `reading a read text changes nothing: ${ JSON.stringify( s ).slice( 0, 20 ) }` );

// ------------------------------------------------------------------ the generator's seed
assert.equal( seedOf( '7' ), 7 );
same( '007', '7', 'a whole number is itself' );
assert.equal( seedOf( '-5' ), - 5 );
assert.equal( seedOf( '999999999' ), 999999999 );
assert.equal( seedOf( '0' ), 0 );
differ( '+5', '5', 'a plus is text' );
differ( '5.0', '5', 'a decimal is text' );
// FNV-1a 32 over the UTF-16 code units, which are the bytes for ASCII: FNV's published test vectors
assert.equal( seedOf( 'a' ), 0xe40c292c | 0, 'FNV-1a of "a"' );
assert.equal( seedOf( 'foobar' ), 0xbf9cf968 | 0, 'FNV-1a of "foobar"' );
// pinned: a change here gives every saved seed of these kinds another world
for ( const [ text, seed ] of [ [ 'Ponlai', 1450952928 ], [ '蓬莱', 1325867854 ], [ 'a b', 279181810 ], [ '1234567890', 1627973700 ] ] ) assert.equal( seedOf( text ), seed, `pinned: ${ text }` );

// a random seed: nine digits at most, which reads back as itself and is its own number
assert.equal( randomSeed( () => 0 ), '1' );
assert.equal( randomSeed( () => 1 - Number.EPSILON ), '999999999' );
for ( let i = 0; i < 64; i ++ ) {

	const text = randomSeed( Math.random );
	assert.equal( seedText( text ), text );
	assert.equal( seedOf( text ), Number( text ) );

}

// ------------------------------------------------------------------ names
assert.deepEqual( worldName( { seed: 'Ponlai', size: 'large' } ), { seed: 'Ponlai', size: 'large' } );
assert.deepEqual( worldName( { seed: '1', size: 'small', land: 1 } ), { seed: '1', size: 'small' }, 'a name is taken out of a save\'s world' );
for ( const bad of [ null, 7, 'Ponlai', {}, { seed: 1, size: 'medium' }, { seed: '', size: 'medium' }, { seed: ' 1', size: 'medium' }, { seed: '１', size: 'medium' }, { seed: long, size: 'medium' }, { seed: '1', size: 'huge' }, { seed: '1' } ] ) {

	assert.equal( worldName( bad ), null, `not a name: ${ JSON.stringify( bad )?.slice( 0, 40 ) }` );

}
assert.ok( sameWorld( { seed: '007', size: 'small' }, { seed: '7', size: 'small' } ), 'two texts of one seed name one world' );
assert.ok( ! sameWorld( { seed: '7', size: 'small' }, { seed: '7', size: 'medium' } ), 'another size is another world' );
assert.deepEqual( DEFAULT_WORLD, { seed: ISLAND_SETTINGS.seed.default, size: ISLAND_SETTINGS.size.default }, 'the default world is the URL options\' defaults' );

// ------------------------------------------------------------------ the generator's version
const files = worldGeneratorSources( ROOT );
assert.ok( ! files.includes( path.join( ROOT, 'packages/island/world/WorldSeed.ts' ) ), 'the chunk worker must not import WorldSeed.ts: the pin would hash itself' );
assert.ok( ! files.includes( path.join( ROOT, 'packages/render/sky/WeatherChain.ts' ) ), 'the chunk worker must not import the weather\'s chain (render/sky/WeatherChain.ts): the game\'s rules take it from render/weather.ts, so a change to it leaves the worlds alone' );
const digest = worldGeneratorDigest( ROOT, files );
assert.ok( Number.isInteger( WORLD_GENERATOR.version ) && WORLD_GENERATOR.version >= 1 );
assert.equal( WORLD_GENERATOR.sources, digest, [
	'the world generator\'s sources changed (the files the chunk worker imports).',
	'If every world keeps its shape (the world chunk checks show it byte-identical), record the new hash;',
	'if a world of some name changes, raise WORLD_GENERATOR.version too, so a save without its island is refused, not misread; then run tools/island/verify-island-record.mjs.',
	`In packages/island/world/WorldSeed.ts: sources: '${ digest }'`,
].join( '\n' ) );

console.log( `verify-world-seed: seed texts, generator's seeds, names and the generator's pin over ${ files.length } source files passed (${ assertions() } assertions)` );
