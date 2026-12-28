// Checks what a player's own person can be made of (game/content/people/create.json, Create.ts) and the pages that offer it.
//
// Usage:
//   node game/tools/people/verify-create.mjs [--plant <fault>]
//
// Options:
//   --plant fault   checks with a fault in place, which has to be found: word, code, child
//
// It needs no GPU, no browser and none of the files the people are drawn from. Run it after a change to
// what there is to choose from, to the pages or to the code a person is handed on by; it is part of `npm run check`.
//
// Guarantees, each a failure (exit 1) when broken:
// - words: everything the pages name, for either sex, has its word in game/interface/words.json.
// - codes: a person's code brings back the same person, and one that is broken, or asks for what there is
//   not, brings nobody or somebody who can be drawn.
// - grown: whoever is thrown with dice or comes of a code is 18 or older and has clothes on.
// - dice: the same seed throws the same person.
import '../../../tools/kit/help.mjs';
import { isDeepStrictEqual } from 'node:util';
import * as create from '../../content/people/Create.ts';
import { MAKING, MakingInterface, SLIDERS } from '../../interface/create.ts';

const args = process.argv.slice( 2 ), plant = args[ 0 ] === '--plant' ? args[ 1 ] : null, PLANTS = [ 'word', 'code', 'child' ];
if ( args.length && ! PLANTS.includes( plant ) || args.length > 2 ) {

	console.error( `verify-create: --plant takes one of ${ PLANTS.join( ', ' ) }` );
	process.exit( 1 );

}

const { FACES, HAIRS, BEARDS, WEARS, INKS, LIPS, EYES, HUES, DYES, AGES, firstLook, dealtLook, codeOf, lookOfCode } = create, SEXES = [ 'woman', 'man' ];
const lists = { faces: FACES, hairs: HAIRS, beards: BEARDS, wears: WEARS, inks: plant === 'word' ? [ ...INKS, 'unnamed' ] : INKS, lips: LIPS, eyes: EYES, hues: HUES, dyes: DYES, ages: AGES };
const failures = [], fail = ( what ) => { if ( ! failures.includes( what ) ) failures.push( what ); };

/** Everything in what the pages say, called where it is only said when asked. */
function said( of, seen = new Set() ) {

	if ( typeof of === 'function' && of.length === 0 ) { said( of(), seen ); return; }
	if ( of === null || typeof of !== 'object' || seen.has( of ) ) return;
	seen.add( of );
	for ( const part of Object.values( of ) ) said( part, seen );

}

for ( const sex of SEXES ) for ( const page of MAKING ) {

	const making = { look: firstLook( sex ), page, lists, open() {}, change() {}, become() {}, act() {} };
	try { new MakingInterface( { show: ( sayings ) => said( sayings ) }, making ); } catch ( e ) { fail( `words: ${ e.message }` ); }

}

const drawable = ( look ) => look.age >= AGES[ 0 ] && look.age >= 18 && look.age <= AGES[ 1 ] && WEARS[ look.sex ].includes( look.wear );
let thrown = 0;
for ( const sex of SEXES ) for ( let seed = 0; seed < 300; seed ++ ) {

	const look = dealtLook( sex, seed, SLIDERS ), code = codeOf( look ), back = lookOfCode( plant === 'code' ? code.slice( 0, - 8 ) : code );
	if ( plant === 'child' ) look.age = 9;
	thrown ++;
	if ( ! isDeepStrictEqual( dealtLook( sex, seed, SLIDERS ), plant === 'child' ? { ...look, age: dealtLook( sex, seed, SLIDERS ).age } : look ) ) fail( `dice: seed ${ seed } throws two people` );
	if ( ! drawable( look ) ) fail( `grown: seed ${ seed } throws a ${ sex } of ${ look.age } in ${ look.wear }` );
	if ( plant !== 'child' && ! isDeepStrictEqual( back, look ) ) fail( `codes: the ${ sex } of seed ${ seed } comes back from their code as another` );

}

const code = ( told ) => btoa( JSON.stringify( told ) );
for ( const broken of [ '', 'x', '!!', code( null ), code( 7 ), code( {} ), code( { sex: 'other' } ) ] ) if ( lookOfCode( broken ) !== null ) fail( `codes: '${ broken }' is taken for somebody` );
for ( const sex of SEXES ) for ( const asked of [ { age: 7 }, { age: 400 }, { wear: null }, { wear: 'none' }, { hair: 'none' }, { face: 'x' }, { much: 9 }, { slides: { tall: 40 } }, { skin: { mel: 'a' } }, { paint: null }, { dyes: [ 'x', 'y' ] }, { ink: [ 'x' ] }, { beard: 'x' }, { parts: { nose: 'x' } } ] )
	if ( ! isDeepStrictEqual( lookOfCode( code( { sex, ...asked } ) ), firstLook( sex ) ) ) fail( `codes: ${ JSON.stringify( asked ) } changes somebody` );

for ( const what of failures.slice( 0, 12 ) ) console.error( `FAIL ${ what }` );
if ( failures.length ) process.exit( 1 );
console.log( `verify-create: ${ thrown } thrown people and their codes, ${ MAKING.length } pages for either sex: all pass` );
