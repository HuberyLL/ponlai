// Grows a stretch of sea floor and writes it for Blender: scene.mjs <out> <place>:<seed> [--gives <metres>]
//
// The rock and the sand go to <out>/<place>-rock-<seed>/ and <place>-bed-<seed>/ in the shape export.mjs
// gives a coral; <out>/<place>-<seed>.json lists the corals that stand on them, by name and seed. Where
// something passes through the water, what lights up in it at that moment goes to <place>-sparks-<seed>/.
// With --gives, the rock's folder says too how much light each patch of it gives off by night ( write.mjs ).
import '../../../tools/kit/qos.mjs';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeColony } from './write.mjs';
import { PLACES, WATER } from './places.mjs';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { reef } = await import( `${ root }../game/content/reef/Reef.ts` );
const { BED_SURFACES, ROCK_SURFACES } = await import( `${ root }../game/content/reef/Rock.ts` );
const { growReef } = await import( `${ root }render/reef/Reef.ts` );
const { growSparks } = await import( `${ root }render/reef/Sparks.ts` );
const { SPARK_SURFACES, sparks } = await import( `${ root }../game/content/reef/Glow.ts` );

const [ out, want, , gives = 0 ] = process.argv.slice( 2 ), [ name, seed = '1' ] = want.split( ':' ), place = PLACES[ name ];
if ( ! place ) throw new Error( `no place '${ name }' (${ Object.keys( PLACES ).join( ', ' ) })` );
const t0 = performance.now(), floor = growReef( { ...reef, rock: place.rock ?? reef.rock, bed: place.bed ?? reef.bed, standing: place.bare ? [] : ( place.standing ?? reef.standing ).filter( ( s ) => place.weeds !== false || ! s.plant ) }, place.form, place.ground, place.water ?? WATER, Number( seed ), place.clear ), stamp = createHash( 'sha1' ).update( String( Date.now() ) ).digest( 'hex' ).slice( 0, 12 );
mkdirSync( out, { recursive: true } );
console.log( `grown in ${ Math.round( performance.now() - t0 ) } ms` );
writeColony( floor.rock, { name: `${ name }-rock`, seed, dir: join( out, `${ name }-rock-${ seed }` ), stamp, surfaces: ROCK_SURFACES, lit: place.bare ? () => 1 : floor.lit, gives: Number( gives ) } );
writeColony( floor.bed, { name: `${ name }-bed`, seed, dir: join( out, `${ name }-bed-${ seed }` ), stamp, surfaces: BED_SURFACES } );
if ( place.sparks ) {

	const { low, high, stirs, now } = place.sparks;
	writeColony( growSparks( sparks, low, high, stirs, now, Number( seed ) ), { name: `${ name }-sparks`, seed, dir: join( out, `${ name }-sparks-${ seed }` ), stamp, surfaces: SPARK_SURFACES } );

}
/** ( what the place itself sets there, among them ) */
const stands = [ ...floor.stands, ...( place.set ?? [] ) ], by = {};
writeFileSync( join( out, `${ name }-${ seed }.json` ), JSON.stringify( { place: name, seed: Number( seed ), water: place.water ?? WATER, stands } ) );
for ( const s of stands ) by[ s.coral ] = ( by[ s.coral ] ?? 0 ) + 1;
console.log( `${ stands.length } corals: ${ JSON.stringify( by ) }` );
