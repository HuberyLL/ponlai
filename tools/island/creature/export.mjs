// Writes a grown creature as raw arrays for Blender:
// export.mjs <out folder> <kind> [--least <width>] [--within <frame|body>:<x>:<y>:<z>:<reach>] [--seed <n>] [--as <name>]
//
// <kind>.bin holds every array one after another, <kind>.json where each lies in it, the bones, the
// coat's tones and what else the kind has. Lengths are metres, x to the creature's left, y up, z
// ahead. `--least`: no hair thinner than this, in the kind's own unit, and fewer instead. `--within`: hair
// only near a place, for a picture that shows no more. `--as`: the files' name. The bare body is kept in
// <out>/bodies for the same numbers and code, so that a change of coat does not grow it again.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
import { join } from 'node:path';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { growBody, inBody } = await import( `${ root }render/creature/Creature.ts` );
const { lieOf, growCoat } = await import( `${ root }render/creature/Coat.ts` );
const { strongest } = await import( `${ root }render/creature/Skin.ts` );
const { KINDS } = await import( `${ root }island/creature/index.ts` );

const args = process.argv.slice( 2 ), option = ( name ) => args.includes( name ) ? args.splice( args.indexOf( name ), 2 )[ 1 ] : null;
const least = Number( option( '--least' ) ?? 0 ), within = option( '--within' ), seed = Number( option( '--seed' ) ?? 1 ), as = option( '--as' );
const [ out, name ] = args, kind = KINDS[ name ];
if ( ! kind ) throw new Error( `no kind '${ name }'; there are ${ Object.keys( KINDS ).join( ', ' ) }` );
const begun = performance.now(), say = ( what ) => console.log( `${ ( ( performance.now() - begun ) / 1000 ).toFixed( 1 ) } s  ${ what }` );
const bodies = join( out, 'bodies' ), code = [ 'Vec', 'Flesh', 'Bones', 'Skin' ].map( ( f ) => readFileSync( `${ root }render/creature/${ f }.ts`, 'utf8' ) );
const { bones: b, frames: f, flesh, cell, fine, box, supple } = kind, key = createHash( 'sha1' ).update( JSON.stringify( [ b, f, flesh, cell, fine, box, supple, code ] ) ).digest( 'hex' ).slice( 0, 12 ), kept = join( bodies, `${ name }-${ key }` );
const known = existsSync( kept ), body = growBody( kind, known ? deserialize( readFileSync( kept ) ) : undefined ), { skin, bones } = body, u = kind.unit;
if ( ! known ) {

	mkdirSync( bodies, { recursive: true } );
	for ( const old of readdirSync( bodies ).filter( ( q ) => q.startsWith( `${ name }-` ) ) ) rmSync( join( bodies, old ) );
	writeFileSync( kept, serialize( { skin, weights: body.weights } ) );

}
say( `${ skin.position.length / 3 } points of skin${ known ? ', kept' : '' }` );
const arrays = {}, add = ( key, a ) => { arrays[ key ] = a; }, scaled = ( a ) => a.map( ( v ) => v * u );
const { bone, share: held } = strongest( body.weights, bones.names.length, 6 );
add( 'skin', scaled( skin.position ) ); add( 'normal', skin.normal ); add( 'index', skin.index ); add( 'bone', bone ); add( 'held', held );
const head = { name, unit: u, bones: { names: bones.names, parent: bones.parent, from: bones.from.map( ( v ) => v.map( ( q ) => q * u ) ), to: bones.to.map( ( v ) => v.map( ( q ) => q * u ) ) } };
if ( kind.coat ) {

	const lie = lieOf( body, kind.coat );
	add( 'thick', lie.thick ); add( 'tones', lie.tones );
	say( 'the coat laid' );
	const w = within?.split( ':' ), at = w && inBody( body.frames, w[ 0 ] === 'body' ? undefined : w[ 0 ], w.slice( 1, 4 ).map( Number ) );
	const hair = growCoat( body, kind.coat, lie, { seed, least, within: at && { at, reach: Number( w[ 4 ] ) } } );
	add( 'hair', scaled( hair.point ) ); add( 'triangle', hair.triangle ); add( 'corner', hair.corner ); add( 'tone', hair.tone ); add( 'outer', hair.outer ); add( 'width', scaled( hair.width ) ); add( 'shade', hair.shade );
	head.coat = { steps: hair.steps, count: hair.count, tones: Object.entries( kind.coat.tones ).map( ( [ n, t ] ) => ( { name: n, ...t } ) ) };
	say( `${ hair.count } hairs` );

}
if ( kind.eyes ) head.eyes = kind.eyes.map( ( e ) => ( { ...e, at: inBody( body.frames, e.in, e.at ).map( ( q ) => q * u ), look: inBody( body.frames, e.in, e.at.map( ( q, i ) => q + e.look[ i ] ) ).map( ( q ) => q * u ), radius: e.radius * u } ) );
if ( kind.whiskers ) head.whiskers = kind.whiskers.map( ( w ) => ( { ...w, points: w.points.map( ( p ) => inBody( body.frames, w.in, p ).map( ( q ) => q * u ) ), r: w.r * u } ) );
if ( kind.claws ) head.claws = kind.claws.map( ( c ) => ( { ...c, points: c.points.map( ( p ) => inBody( body.frames, c.in, p ).map( ( q ) => q * u ) ), r: c.r.map( ( q ) => q * u ) } ) );
if ( kind.hide ) head.hide = kind.hide;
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
