// Pulls a sculpted bare animal into one of the island's creatures, and writes its skin:
// pull.mjs <kind> --from <folder> --out <folder>
//
// `measures/<kind>.mjs` is the animal's table: which base it is made of ( `bases/` ), on which scans and
// pictures each part was measured and where its joints lie there, and its bones. `--from` holds the scans
// and the pictures; none of them is in git. A new animal is a new table and, for a new class of animals, a
// new base; nothing here changes for it.
//
// The base's one skin is moved as a whole: cut nowhere, and nothing is put on. Out comes <kind>.skin, the
// left half of the body with its bones, its bare parts and its own coordinates
// ( packages/render/creature/Skin.ts reads it ).
//
// Printed: how far the measured places lie off the skin, in hundredths of the body's height there. A part
// with more than a tenth of them further off than 3 is marked with a *; look at the place it names first: two parts may
// measure it differently.
//
// GPU lock and browser: neither. Cost: about 15 s.
import '../../kit/qos.mjs';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { skeletonOf } from '../../../packages/render/creature/Bones.ts';
import { writeBody } from '../../../packages/render/creature/Skin.ts';
import { add, size, sub } from '../../../packages/render/creature/Vec.ts';
import { readBase } from './base.mjs';
import { cutsOf } from './cuts.mjs';
import { finish } from './finish.mjs';
import { hornOn } from './horn.mjs';
import { offSkin, pull } from './pins.mjs';
import { rootOf } from './sprout.mjs';
import { framesOf } from './volume.ts';
import { weightsOn } from './weights.mjs';

const args = process.argv.slice( 2 ), option = ( name ) => { const i = args.indexOf( name ); if ( i < 0 ) throw new Error( `${ name } <folder> is missing; the manual is this file's header` ); return args.splice( i, 2 )[ 1 ]; };
const folder = option( '--from' ), out = option( '--out' ), [ name ] = args, table = new URL( `./measures/${ name }.mjs`, import.meta.url );
if ( ! name || ! existsSync( table ) ) throw new Error( `no table for '${ name }' in measures/` );
const { default: plan } = await import( table ), from = plan.scans[ plan.base ], file = join( folder, from.file );
let last = performance.now();
const say = ( what ) => { const now = performance.now(); console.log( `${ ( ( now - last ) / 1000 ).toFixed( 1 ) } s  ${ what }` ); last = now; };

const base = readBase( file, from ), frames = framesOf( plan.frames ), { places, pins } = pull( base, from, plan, cutsOf( plan, folder ), frames, say );
for ( const [ part, o ] of Object.entries( offSkin( places, base.I, pins ) ) ) console.log( `${ o.most > 0.03 ? '*' : ' ' } ${ part.padEnd( 11 ) } half ${ ( o.half * 100 ).toFixed( 1 ).padStart( 4 ) }  nine tenths ${ ( o.most * 100 ).toFixed( 1 ).padStart( 4 ) }  worst ${ ( o.worst * 100 ).toFixed( 1 ).padStart( 4 ) } ( ${ o.far.toFixed( 1 ) } at ${ o.at.map( ( v ) => v.toFixed( 0 ) ).join( ', ' ) } )` );
// limbs that the base has not: each begins on the pulled skin
const limbs = ( plan.limbs ?? [] ).map( ( l ) => { const root = rootOf( { P: places, I: base.I }, l ); return { ...l, path: Array.from( { length: l.links + 1 }, ( _, k ) => add( root, l.rest, l.long * k / l.links ) ) }; } );
const bones = [ ...plan.bones, ...limbs.flatMap( ( { name, parent, path } ) => path.slice( 1 ).map( ( to, k ) => ( { name: `${ name }${ k + 1 }`, parent: k ? `${ name }${ k }` : parent, from: path[ k ], to } ) ) ) ];
const names = skeletonOf( bones ).names, wide = names.length, each = weightsOn( { P: places, I: base.I, middle: base.middle }, pins, names ), weights = Float64Array.from( { length: base.n * wide }, ( _, i ) => each[ i % wide ][ Math.floor( i / wide ) ] );
say( `follows ${ each.filter( ( w ) => w.some( ( v ) => v > 0 ) ).length } bones` );

const grown = limbs.map( ( l ) => ( { ...l, bones: l.path.slice( 1 ).map( ( _, k ) => names.indexOf( `${ l.name }${ k + 1 }.L` ) ) } ) );
if ( limbs.length ) console.log( `  limbs begin ${ limbs.slice( 1 ).map( ( l, i ) => size( sub( l.path[ 0 ], limbs[ i ].path[ 0 ] ) ).toFixed( 1 ) ).join( ', ' ) } apart` );
const half = finish( { P: places, I: base.I, middle: base.middle, inside: base.inside, rest: base.P, weights }, names, { ...plan, bones }, grown, frames, from.horn && hornOn( file, from, base, places, weights, wide ) );
say( `${ half.skin.position.length / 3 } points in the left half, of the base's ${ base.n }` );
mkdirSync( out, { recursive: true } );
const body = writeBody( half );
writeFileSync( join( out, `${ name }.skin` ), body );
say( `${ ( body.length / 1e6 ).toFixed( 1 ) } MB in ${ join( out, `${ name }.skin` ) }` );
