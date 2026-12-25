// Pulls a sculpted bare animal into one of the island's creatures, and writes its skin:
// pull.mjs <kind> --from <folder> --out <folder>
//
// `measures/<kind>.mjs` is the animal's table: which base it is made of ( `bases/` ), on which scans and
// pictures each part was measured and where its joints lie there; the bones are the kind's own, in
// packages/island/creature. `--from` holds the scans and the pictures; none of them is in git. A new
// animal is a new table and, for a new class of animals, a new base; nothing here changes for it.
//
// The base's one skin is moved as a whole: cut nowhere, and nothing is put on. Out comes <kind>.skin, the
// left half of the body with the bones it follows ( packages/render/creature/Skin.ts reads it ).
//
// Printed: how far the measured places lie off the skin, in hundredths of the body's height there. A part
// with more than a tenth of them further off than 3 is marked with a *; look at the place it names first: two parts may
// measure it differently.
//
// GPU lock and browser: neither. Cost: about 15 s.
import '../../kit/qos.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { skeletonOf } from '../../../packages/render/creature/Bones.ts';
import { framesOf, inBody } from '../../../packages/render/creature/Creature.ts';
import { lidLines } from '../../../packages/render/creature/Lids.ts';
import { HELD, writeBody } from '../../../packages/render/creature/Skin.ts';
import { KINDS } from '../../../packages/island/creature/index.ts';
import { readBase } from './base.mjs';
import { cutsOf, lineOf } from './cuts.mjs';
import { hornOn } from './horn.mjs';
import { offSkin, pull } from './pins.mjs';
import { lidsOn, refine } from './refine.mjs';
import { strongest, weightsOn } from './weights.mjs';

const args = process.argv.slice( 2 ), option = ( name ) => { const i = args.indexOf( name ); if ( i < 0 ) throw new Error( `${ name } <folder> is missing; the manual is this file's header` ); return args.splice( i, 2 )[ 1 ]; };
const folder = option( '--from' ), out = option( '--out' ), [ name ] = args, kind = KINDS[ name ];
if ( ! kind ) throw new Error( `no kind '${ name }'; there are ${ Object.keys( KINDS ).join( ', ' ) }` );
const { default: plan } = await import( `./measures/${ name }.mjs` ), from = plan.scans[ plan.base ], file = join( folder, from.file );
let last = performance.now();
const say = ( what ) => { const now = performance.now(); console.log( `${ ( ( now - last ) / 1000 ).toFixed( 1 ) } s  ${ what }` ); last = now; };

const base = readBase( file, from ), frames = framesOf( kind ), { places, pins } = pull( base, from, plan, cutsOf( plan, folder ), frames, say );
for ( const [ part, o ] of Object.entries( offSkin( places, base.I, pins ) ) ) console.log( `${ o.most > 0.03 ? '*' : ' ' } ${ part.padEnd( 11 ) } half ${ ( o.half * 100 ).toFixed( 1 ).padStart( 4 ) }  nine tenths ${ ( o.most * 100 ).toFixed( 1 ).padStart( 4 ) }  worst ${ ( o.worst * 100 ).toFixed( 1 ).padStart( 4 ) } ( ${ o.far.toFixed( 1 ) } at ${ o.at.map( ( v ) => v.toFixed( 0 ) ).join( ', ' ) } )` );
// ( an eye moves in its socket, and carries no skin )
const names = skeletonOf( kind.bones ).names.filter( ( b ) => b.replace( /\.[LR]$/, '' ) !== kind.build?.eyes ), wide = names.length, each = weightsOn( { P: places, I: base.I, middle: base.middle }, pins, names ), weights = Float64Array.from( { length: base.n * wide }, ( _, i ) => each[ i % wide ][ Math.floor( i / wide ) ] );
say( `follows ${ each.filter( ( w ) => w.some( ( v ) => v > 0 ) ).length } bones` );

const fine = plan.fine.map( ( f ) => ( { ...f, at: inBody( frames, f.in, f.at ) } ) ), wanted = ( x, y, z ) => fine.reduce( ( least, { at, reach, cell } ) => Math.min( least, cell + 0.25 * Math.max( 0, Math.hypot( x - at[ 0 ], y - at[ 1 ], z - at[ 2 ] ) - reach ) ), plan.cell );
const finer = refine( { P: places, I: base.I, middle: base.middle, fields: { weights: { wide, data: weights }, inside: { wide: 1, data: Float64Array.from( base.inside ) }, rest: { wide: 3, data: base.P } } }, wanted );
const lids = lidLines( plan.eye ), drawn = ( line ) => { const l = lineOf( line ); return Array.from( { length: 201 }, ( _, i ) => inBody( frames, 'head', l.at( l.of( i / 200 ) ) ) ); };
const skin = lidsOn( finer, { at: inBody( frames, 'head', plan.eye.at ), ball: plan.eye.ball, lid: plan.eye.lid, above: drawn( lids.above ), below: drawn( lids.below ) } ), many = skin.P.length / 3;
say( `${ many } points in the left half, of the base's ${ base.n }` );

const horn = from.horn && hornOn( file, from, base, places, weights, wide );
mkdirSync( out, { recursive: true } );
const body = writeBody( { bones: names, credit: [ from.credit ], skin: { position: Float32Array.from( skin.P ), index: skin.I, ...strongest( skin.fields.weights.data, wide, HELD ), bare: Uint8Array.from( { length: many }, ( _, i ) => Number( i >= many - skin.added || skin.fields.inside.data[ i ] > 0.5 ) ) }, horn } );
writeFileSync( join( out, `${ name }.skin` ), body );
say( `${ ( body.length / 1e6 ).toFixed( 1 ) } MB in ${ join( out, `${ name }.skin` ) }` );
