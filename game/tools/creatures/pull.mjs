// Pulls a sculpted bare animal into one of the island's creatures, and writes its skin:
// pull.mjs <kind> --from <folder> --out <folder>
//
// `measures/<kind>.mjs` is the animal's table: which base it is made of ( `bases/` ), on which scans and
// pictures each part was measured and where its joints lie there, and its bones. `--from` holds the scans
// and the pictures; none of them is in git. A new animal is a new table and, for a new class of animals, a
// new base; nothing here changes for it.
//
// A table with `parts` pulls the base onto another animal's measured body first. One without them takes the base's
// own shape, which is good as it is: its bones come from the joints that the base names ( joints.mjs ), and all
// that makes it another animal is its `build`, how long and how thick each bone is.
//
// A kind that has a card ( game/content/creatures/cards/, figures/ ) needs no table. With a `host` it is a beast on four legs made of the library's animals on their own skins: one pulled towards another, or
// with another's head ( body.mjs ). Otherwise the card says of which animals its body is, part by part ( `parts` ): one scanned animal and nothing else keeps its own skin ( whole.mjs ); anything else, a snake, a bird,
// a tiger with an elephant's head, is joined by its bones ( spliced.mjs ), any animal of the library with any other. `build` is a last touch on any of them.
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
import '../../../tools/kit/qos.mjs';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { skeletonOf } from '../../../packages/render/creature/Bones.ts';
import { normalsOf, writeBody } from '../../../packages/render/creature/Skin.ts';
import { add, size, sub } from '../../../packages/render/creature/Vec.ts';
import { CARDS } from '../../content/creatures/cards/index.ts';
import { FIGURES } from '../../content/creatures/figures/index.ts';
import { readBase } from './base.mjs';
import { bodyOf } from './body.mjs';
import { buildOf, rebuilt, rounded } from './build.mjs';
import { feetOf, legsOf, lumps } from './claws.mjs';
import { cutsOf } from './cuts.mjs';
import { finish, hornBuilt } from './finish.mjs';
import { allHorn, grownHorns, hornOn } from './horn.mjs';
import { pinsOn } from './joints.mjs';
import { fleshOf } from './moulded.mjs';
import { recut } from './lids.ts';
import { mouthOn } from './mouth.mjs';
import { offSkin, pull } from './pins.mjs';
import { sproutedWing } from './plucked.mjs';
import { shut } from './shut.mjs';
import { rootOf } from './sprout.mjs';
import { refine } from './refine.mjs';
import { framesOf } from './volume.ts';
import { splicedOf } from './spliced.mjs';
import { wholeOf } from './whole.mjs';
import { alongNeck, evenAlong, weightsOn } from './weights.mjs';
import { planted } from './yardstick.mjs';

const args = process.argv.slice( 2 ), option = ( name ) => { const i = args.indexOf( name ); if ( i < 0 ) throw new Error( `${ name } <folder> is missing; the manual is this file's header` ); return args.splice( i, 2 )[ 1 ]; };
const folder = option( '--from' ), out = option( '--out' ), [ name ] = args, table = new URL( `./measures/${ name }.mjs`, import.meta.url ), card = CARDS.find( ( c ) => c.name === name ), figure = FIGURES.find( ( f ) => f.name === name );
if ( ! card && ! figure && ( ! name || ! existsSync( table ) ) ) throw new Error( `no card and no table for '${ name }'` );
const told = ( card ?? figure )?.body, hosted = told?.host, { body: whole } = told?.parts ?? {};
/** What grows out of a beast's skin: a card's limbs, and the arm of its wings, on which their feathers stand. */
const grownOn = ( wings, limbs ) => { const w = wings ? sproutedWing( wings ) : { limbs: [] }; return { ...w, limbs: [ ...limbs, ...w.limbs ] }; };
let plan = hosted ? ( ( { host, pull, head, grow, neck, nose, flews, teeth, eyes, wings, limbs = [], ...own } ) => ( { name, cut: eyes, ...own, ...grownOn( wings, limbs ), own: { host, pull, head, grow, neck, nose, flews, teeth } } ) )( told ) : told ? { name, ...told } : ( await import( table ) ).default;
let last = performance.now();
const say = ( what ) => { const now = performance.now(); console.log( `${ ( ( now - last ) / 1000 ).toFixed( 1 ) } s  ${ what }` ); last = now; };

// ( one scan that nothing is mixed into keeps its own skin )
const joined = told && ! hosted ? await ( typeof whole === 'string' && Object.keys( told.parts ).length === 1 ? wholeOf( folder, { whole, eyes: told.eyes } ) : splicedOf( folder, told ) ) : null, mixed = joined ?? ( plan.own && await bodyOf( folder, plan.own ) );
if ( joined ) { plan = { ...joined.plan, name, build: plan.build, ...joined.stands }; say( `put together: ${ joined.say }` ); } else if ( mixed ) { plan = { ...mixed.plan, ...planted( plan, mixed ), eye: recut( mixed.plan.eye, plan.cut ?? {} ), bones: mixed.bones, bare: { ...mixed.plan.bare, ...plan.bare }, soft: { ...mixed.plan.soft, ...plan.soft }, fine: [ ...mixed.plan.fine, ...plan.fine ?? [] ] }; say( `made of ${ mixed.credit.length } animals: ${ mixed.base.n } points` ); }
const from = mixed ? {} : plan.scans[ plan.base ], file = from.file && join( folder, from.file ), base = mixed?.base ?? readBase( file, from ), frames = framesOf( plan.frames ?? ( mixed && { head: { at: [ 0, 0, 0 ], pitch: 0 } } ) ?? {} ), { pins, chains, ...pulled } = mixed ? { places: mixed.places, chains: mixed.chains } : plan.parts ? pull( base, from, plan, cutsOf( plan, folder ), frames, say ) : { places: base.P.slice(), ...( from.volumes ? fleshOf( from.volumes, base, from.chains ) : pinsOn( base, plan.bones ) ) };
let { places } = pulled;
if ( plan.parts ) for ( const [ part, o ] of Object.entries( offSkin( places, base.I, pins ) ) ) console.log( `${ o.most > 0.03 ? '*' : ' ' } ${ part.padEnd( 11 ) } half ${ ( o.half * 100 ).toFixed( 1 ).padStart( 4 ) }  nine tenths ${ ( o.most * 100 ).toFixed( 1 ).padStart( 4 ) }  worst ${ ( o.worst * 100 ).toFixed( 1 ).padStart( 4 ) } ( ${ o.far.toFixed( 1 ) } at ${ o.at.map( ( v ) => v.toFixed( 0 ) ).join( ', ' ) } )` );
// limbs that the base has not: each begins on the pulled skin
const limbs = ( plan.limbs ?? [] ).map( ( l ) => { const root = rootOf( { P: places, I: base.I }, l ); return { ...l, path: l.joints ? [ root, ...l.joints.map( ( j ) => add( root, j ) ) ] : Array.from( { length: l.links + 1 }, ( _, k ) => add( root, l.rest, l.long * k / l.links ) ) }; } );
// ( the long feathers of a wing that is one of them stand on it, wherever it left the skin )
const quills = () => ( plan.quills ?? [] ).map( ( q ) => { const l = limbs.find( ( w ) => q.parent.startsWith( w.name ) ), by = sub( l.path[ 0 ], l.from ); return { ...q, from: add( q.from, by ), to: add( q.to, by ) }; } );
let bones = [ ...plan.bones, ...limbs.flatMap( ( { name, parent, path } ) => path.slice( 1 ).map( ( to, k ) => ( { name: `${ name }${ k + 1 }`, parent: k ? `${ name }${ k }` : parent, from: path[ k ], to } ) ) ), ...quills() ];
const names = skeletonOf( bones ).names, wide = names.length, each = mixed ? names.map( ( b ) => mixed.each.get( b ) ?? new Float64Array( base.n ) ) : weightsOn( { P: places, I: base.I, middle: base.middle }, pins, names ), tail = plan.bones.filter( ( b ) => b.name.startsWith( 'tail' ) );
for ( const c of chains ?? [ { bones: tail.map( ( b ) => b.name ), path: [ tail[ 0 ].from, ...tail.map( ( b ) => b.to ) ] } ] ) evenAlong( places, each, c.bones.map( ( b ) => names.indexOf( b ) ), c.path );
if ( plan.neck ) alongNeck( places, each, [ 'chest', ...plan.bones.map( ( b ) => b.name ).filter( ( b ) => b.startsWith( 'neck' ) ), 'head' ].map( ( b ) => names.indexOf( b ) ), plan.neck );
const weights = Float64Array.from( { length: base.n * wide }, ( _, i ) => each[ i % wide ][ Math.floor( i / wide ) ] );
say( `follows ${ each.filter( ( w ) => w.some( ( v ) => v > 0 ) ).length } bones` );
if ( ! plan.parts && base.ridges?.lower ) {

	const s = shut( base, bones.find( ( b ) => b.name === 'jaw' ), each[ names.indexOf( 'jaw' ) ] );
	places = s.places;
	bones = bones.map( ( b ) => b.name === 'jaw' ? s.jaw : b );
	say( `the mouth is shut by ${ ( s.by * 180 / Math.PI ).toFixed( 1 ) }°` );

}
// ( what is drawn out far goes first: the skin is made fine only then )
const mouth = mixed?.mouth( names ) ?? ( from.mouth ? mouthOn( file, from, names ) : { linings: [], teeth: [] } );
if ( plan.first ) { const b = buildOf( bones, plan.first ); places = rebuilt( places, weights, names, b ); for ( const l of mouth.linings ) l.P = rebuilt( l.P, l.weights, names, b ); mouth.teeth = mouth.teeth.map( ( t ) => hornBuilt( t, names, b ) ); ( { bones } = b ); }
if ( plan.round ) places = rounded( places, weights, names, bones, plan.round );
if ( ! plan.marks.tail ) plan = { ...plan, marks: { ...plan.marks, tail: [ '', ...bones.findLast( ( b ) => b.name.startsWith( 'tail' ) ).to ] } };

// ( claws and hooves are read off the skin as it stands now )
let shape = { I: base.I, middle: base.middle, inside: base.inside, rest: base.P, weights };
const coarse = card ? lumps( legsOf( told ), bones ) : [];
if ( coarse.length ) { const s = refine( { P: places, I: base.I, middle: base.middle, fields: { weights: { wide, data: weights }, inside: { wide: 1, data: Float64Array.from( base.inside ) }, rest: { wide: 3, data: base.P } } }, ( x, y, z ) => coarse.reduce( ( least, { at, reach, cell } ) => Math.hypot( x - at[ 0 ], y - at[ 1 ], z - at[ 2 ] ) < reach ? Math.min( least, cell ) : least, 1e3 ) ); places = s.P; shape = { I: s.I, middle: s.middle, inside: s.fields.inside.data, rest: s.fields.rest.data, weights: s.fields.weights.data }; }
const feet = card && feetOf( { P: places, I: shape.I, N: normalsOf( places, shape.I ) }, shape.weights, names, bones, legsOf( told ), told.claws );
if ( feet ) { ( { places } = feet ); plan = { ...plan, bare: { ...plan.bare, ...feet.bare }, soft: { claw: 0.4, ...plan.soft, ...feet.bare.hoof && { hoof: 0.7 } }, fine: [ ...plan.fine ?? [], ...feet.fine ] }; if ( feet.say ) say( `feet: ${ feet.say }` ); }

const grown = limbs.map( ( l ) => ( { ...l, bones: l.path.slice( 1 ).map( ( _, k ) => names.indexOf( `${ l.name }${ k + 1 }.L` ) ) } ) );
if ( limbs.length ) console.log( `  limbs begin ${ limbs.slice( 1 ).map( ( l, i ) => size( sub( l.path[ 0 ], limbs[ i ].path[ 0 ] ) ).toFixed( 1 ) ).join( ', ' ) } apart` );
const horn = [ ...mixed?.claws?.( names ) ?? [], ...from.horn ? [ hornOn( file, from, base, places, weights, wide ) ] : [], ...mouth.teeth, ...grownHorns( [ ...plan.horns ?? [], ...feet?.horns ?? [] ], names ) ];
if ( plan.horns ) say( `horn: ${ horn.map( ( h ) => `${ h.stuff } of ${ h.bone.length } points` ).join( ', ' ) }` );
const half = finish( { P: places, ...shape }, names, { ...plan, bones, credit: mixed?.credit ?? [ from.credit ] }, grown, frames, horn.length ? allHorn( horn ) : null, mouth.linings );
// ( how far down its wall each place of a hoof is: its colour goes by that )
if ( feet?.bare.hoof ) { const { position: Q, part, inner } = half.skin, hoof = half.parts.indexOf( 'hoof' ); part.forEach( ( p, i ) => { if ( p === hoof ) inner[ i ] = feet.down( [ Q[ i * 3 ], Q[ i * 3 + 1 ], Q[ i * 3 + 2 ] ] ); } ); }
say( `${ half.skin.position.length / 3 } points in the left half, of the base's ${ base.n }` );
mkdirSync( out, { recursive: true } );
const body = writeBody( half );
writeFileSync( join( out, `${ name }.skin` ), body );
say( `${ ( body.length / 1e6 ).toFixed( 1 ) } MB in ${ join( out, `${ name }.skin` ) }` );
