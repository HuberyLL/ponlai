// Grows a creature's coat on its skin and writes both as raw arrays for Blender:
// export.mjs <out folder> <kind> [--least <width>] [--within <mark>:<reach>|<x>:<y>:<z>:<reach>] [--coat <file>] [--seed <n>] [--as <name>]
//
// The skin is read from <out>/bodies/<kind>.skin, which pull.mjs writes. <kind>.bin holds every array one
// after another, <kind>.json where each lies in it, the bones, the coat's tones and what else the kind has.
// Lengths are metres, x to the creature's left, y up, z ahead. `--least`: no hair thinner than this, in the
// kind's own unit, and fewer instead. `--within`: hair only near a place ( the body's own, by name: `head`,
// `nose` ), for a picture that shows no more. `--coat`: a module whose default export takes the kind's coat
// and gives the one to grow instead, for a trial of other numbers. `--as`: the files' name.
import '../../kit/qos.mjs';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { growCoat } from '../../../packages/render/creature/Coat.ts';
import { bodyOf, coatOn, groundOf } from '../../../packages/render/creature/Creature.ts';
import { whiskersOn } from '../../../packages/render/creature/Whiskers.ts';
import { KINDS } from '../../../packages/island/creature/index.ts';

const args = process.argv.slice( 2 ), option = ( name ) => args.includes( name ) ? args.splice( args.indexOf( name ), 2 )[ 1 ] : null;
const least = Number( option( '--least' ) ?? 0 ), within = option( '--within' ), seed = Number( option( '--seed' ) ?? 1 ), as = option( '--as' ), other = option( '--coat' );
const [ out, name ] = args, kind = KINDS[ name ];
if ( ! kind ) throw new Error( `no kind '${ name }'; there are ${ Object.keys( KINDS ).join( ', ' ) }` );
const begun = performance.now(), say = ( what ) => console.log( `${ ( ( performance.now() - begun ) / 1000 ).toFixed( 1 ) } s  ${ what }` );
const from = join( out, 'bodies', `${ name }.skin` );
if ( ! existsSync( from ) ) throw new Error( `there is no ${ from }: pull it first ( tools/island/creature/pull.mjs )` );
const pulled = readFileSync( from ), body = bodyOf( kind, pulled.buffer.slice( pulled.byteOffset, pulled.byteOffset + pulled.byteLength ) ), { skin, horn, bones, marks, parts } = body, u = kind.unit, n = skin.position.length / 3;
const ground = groundOf( body );
say( `${ n } points of skin` );
const arrays = {}, add = ( key, a ) => { arrays[ key ] = a; }, scaled = ( a ) => a.map( ( v ) => v * u );
add( 'skin', scaled( skin.position ) ); add( 'normal', skin.normal ); add( 'index', skin.index ); add( 'bone', skin.bone ); add( 'held', skin.held );
if ( horn ) { add( 'horn', scaled( horn.position ) ); add( 'hornIndex', horn.index ); add( 'hornBone', horn.bone ); }
const head = { name, unit: u, bones: { names: bones.names, parent: bones.parent, from: bones.from.map( ( v ) => v.map( ( q ) => q * u ) ), to: bones.to.map( ( v ) => v.map( ( q ) => q * u ) ) } };

// the bare skin: its colour, how rough and how wet it is and how high its grain stands, by its parts
if ( kind.hide ) {

	const of = parts.map( ( p ) => kind.hide[ p ] ?? kind.hide.skin ), base = kind.hide.skin, on = ( f ) => Float32Array.from( { length: n }, ( _, i ) => { const a = f( base ), b = f( of[ skin.part[ i ] ] ); return a + ( b - a ) * skin.bare[ i ]; } );
	add( 'hide', Float32Array.from( { length: n * 3 }, ( _, k ) => { const i = Math.floor( k / 3 ), c = k % 3, a = base.colour[ c ]; return a + ( of[ skin.part[ i ] ].colour[ c ] - a ) * skin.bare[ i ]; } ) );
	add( 'bare', skin.bare ); add( 'rough', on( ( h ) => h.rough ) ); add( 'wet', on( ( h ) => h.wet ?? 0 ) ); add( 'grain', on( ( h ) => h.grain?.[ 0 ] ?? 0 ) );
	head.hide = { grain: ( kind.hide.nose?.grain?.[ 1 ] ?? 0.5 ) * u };

}
const coat = other ? ( await import( pathToFileURL( resolve( other ) ).href ) ).default( structuredClone( kind.coat ) ) : kind.coat;
if ( coat ) {

	const lie = coatOn( ground, coat ), { sort } = coat.fur;
	add( 'thick', lie.thick ); add( 'tones', lie.tones );
	say( 'the coat laid' );
	const w = within?.split( ':' ), at = w && ( w.length === 2 ? marks[ w[ 0 ] ] : w.slice( 0, 3 ).map( Number ) );
	const hair = growCoat( skin, sort, lie, { seed, least, within: at && { at, reach: Number( w.at( - 1 ) ) } } );
	add( 'hair', scaled( hair.point ) ); add( 'triangle', hair.triangle ); add( 'corner', hair.corner ); add( 'tone', hair.tone ); add( 'outer', hair.outer ); add( 'width', scaled( hair.width ) ); add( 'shade', hair.shade ); add( 'length', scaled( hair.length ) );
	head.coat = { steps: hair.steps, count: hair.count, ...( sort.fibre && { fibre: sort.fibre } ), tones: lie.toneNames.map( ( t ) => ( { name: t, ...coat.tones[ t ] } ) ) };
	say( `${ hair.count } hairs` );

}
if ( kind.eyes ) head.eyes = body.eyes.map( ( e ) => ( { ...kind.eyes, bone: kind.build.eyes, radius: e.radius * u, at: e.at.map( ( q ) => q * u ), look: e.at.map( ( q, i ) => ( q + e.look[ i ] ) * u ) } ) );
head.whiskers = whiskersOn( ground, bones, kind.whiskers ?? [] ).map( ( w ) => ( { ...w, points: w.points.map( ( p ) => p.map( ( q ) => q * u ) ), r: w.r * u } ) );
mkdirSync( out, { recursive: true } );
const to = join( out, as ?? name ), file = openSync( `${ to }.bin.part`, 'w' );
let offset = 0;
head.arrays = {};
for ( const [ key, a ] of Object.entries( arrays ) ) {

	head.arrays[ key ] = { type: a.constructor.name.replace( 'Array', '' ).toLowerCase(), offset, count: a.length };
	const bytes = Buffer.from( a.buffer, a.byteOffset, a.byteLength );
	for ( let k = 0; k < bytes.length; k += 1 << 28 ) writeSync( file, bytes, k, Math.min( 1 << 28, bytes.length - k ) );
	offset += a.byteLength;
	if ( offset % 4 ) { writeSync( file, Buffer.alloc( 4 - offset % 4 ) ); offset += 4 - offset % 4; }

}
closeSync( file );
renameSync( `${ to }.bin.part`, `${ to }.bin` );
writeFileSync( `${ to }.json`, JSON.stringify( head ) );
say( `${ ( offset / 1e6 ).toFixed( 0 ) } MB in ${ to }.bin` );
