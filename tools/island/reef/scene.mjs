// Grows a stretch of sea floor and writes it for Blender: scene.mjs <out> <place>:<seed>
//
// The rock and the sand go to <out>/<place>-rock-<seed>/ and <place>-bed-<seed>/ in the shape export.mjs
// gives a coral; <out>/<place>-<seed>.json lists the corals that stand on them, by name and seed.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeColony } from './write.mjs';
import { PLACES, WATER } from './places.mjs';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { reef } = await import( `${ root }island/reef/Reef.ts` );
const { BED_SURFACES, ROCK_SURFACES } = await import( `${ root }island/reef/Rock.ts` );
const { growReef } = await import( `${ root }render/reef/Reef.ts` );

const [ out, want ] = process.argv.slice( 2 ), [ name, seed = '1' ] = want.split( ':' ), place = PLACES[ name ];
if ( ! place ) throw new Error( `no place '${ name }' (${ Object.keys( PLACES ).join( ', ' ) })` );
const t0 = performance.now(), floor = growReef( place.bare ? { ...reef, standing: [] } : reef, place.form, place.ground, place.water ?? WATER, Number( seed ), place.clear ), stamp = createHash( 'sha1' ).update( String( Date.now() ) ).digest( 'hex' ).slice( 0, 12 );
mkdirSync( out, { recursive: true } );
console.log( `grown in ${ Math.round( performance.now() - t0 ) } ms` );
writeColony( floor.rock, { name: `${ name }-rock`, seed, dir: join( out, `${ name }-rock-${ seed }` ), stamp, surfaces: ROCK_SURFACES, lit: place.bare ? () => 1 : floor.lit } );
writeColony( floor.bed, { name: `${ name }-bed`, seed, dir: join( out, `${ name }-bed-${ seed }` ), stamp, surfaces: BED_SURFACES } );
writeFileSync( join( out, `${ name }-${ seed }.json` ), JSON.stringify( { place: name, seed: Number( seed ), stands: floor.stands } ) );
const by = {};
for ( const s of floor.stands ) by[ s.coral ] = ( by[ s.coral ] ?? 0 ) + 1;
console.log( `${ floor.stands.length } corals: ${ JSON.stringify( by ) }` );
