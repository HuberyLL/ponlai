// Grows a creature's coat and its scales on its skin and writes them all as raw arrays for Blender:
// export.mjs <out folder> <kind> [--least <width>] [--most <hairs>] [--near <place>:<reach>:<width>] [--within <place>:<reach>] [--coat <file>] [--seed <n>] [--as <name>] [--bodies <folder>]
//
// The skin is <kind>.skin in the folder `--bodies` names, <out>/bodies if none is; it is an asset, not in the repository ( packages/render/creature/Skin.ts tells its form ). <kind>.bin holds every array one
// after another, <kind>.json where each lies in it, the bones, the coat's tones and what else the kind has.
// Lengths are metres, x to the creature's left, y up, z ahead. `--least`: no hair thinner than this, in the
// kind's own unit, and fewer instead ( a feather's barbs may be half as thin ); `--most`: no more hairs than about so many, all of them thicker if need be; `--near`: but down to that width within a reach of a place ( the body's
// own, by name: `head`, `nose`; or its <x>:<y>:<z> ), for a picture from near by. `--within`: hair only near a
// place, for a picture that shows no more. `--coat`: a module whose default export takes the kind's coat
// and gives the one to grow instead, for a trial of other numbers. `--as`: the files' name.
import '../kit/qos.mjs';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { growCoat } from '../../packages/render/creature/Coat.ts';
import { bodyOf, coatOn, groundOf } from '../../packages/render/creature/Creature.ts';
import { painted } from '../../packages/render/creature/Paint.ts';
import { plumesOn } from '../../packages/render/creature/Feathers.ts';
import { shellOn } from '../../packages/render/creature/Shell.ts';
import { platesOn } from '../../packages/render/creature/Plates.ts';
import { whiskersOn } from '../../packages/render/creature/Whiskers.ts';
import { KINDS } from '../../game/content/creatures/index.ts';

const args = process.argv.slice( 2 ), option = ( name ) => args.includes( name ) ? args.splice( args.indexOf( name ), 2 )[ 1 ] : null;
const least = Number( option( '--least' ) ?? 0 ), most = Number( option( '--most' ) ?? Infinity ), within = option( '--within' ), near = option( '--near' ), seed = Number( option( '--seed' ) ?? 1 ), as = option( '--as' ), other = option( '--coat' ), bodies = option( '--bodies' );
const [ out, name ] = args, kind = KINDS[ name ];
if ( ! kind ) throw new Error( `no kind '${ name }'; there are ${ Object.keys( KINDS ).join( ', ' ) }` );
const begun = performance.now(), say = ( what ) => console.log( `${ ( ( performance.now() - begun ) / 1000 ).toFixed( 1 ) } s  ${ what }` );
const from = join( bodies ?? join( out, 'bodies' ), `${ name }.skin` );
if ( ! existsSync( from ) ) throw new Error( `there is no ${ from }` );
const pulled = readFileSync( from ), body = bodyOf( kind, pulled.buffer.slice( pulled.byteOffset, pulled.byteOffset + pulled.byteLength ) ), { skin, horn, bones, marks, parts } = body, u = kind.unit, n = skin.position.length / 3;
const ground = groundOf( body );
say( `${ n } points of skin` );
const arrays = {}, add = ( key, a ) => { arrays[ key ] = a; }, scaled = ( a ) => a.map( ( v ) => v * u );
add( 'skin', scaled( skin.position ) ); add( 'normal', skin.normal ); add( 'index', skin.index ); add( 'bone', skin.bone ); add( 'held', skin.held ); if ( skin.lid.some( Boolean ) ) add( 'lid', skin.lid );
if ( horn ) {

	const of = body.stuffs.map( ( name ) => { const s = kind.horn?.[ name ]; if ( ! s ) throw new Error( `the ${ kind.name } does not say what its ${ name } is like` ); return s; } ), tint = new Float32Array( horn.bone.length * 3 ), rough = new Float32Array( horn.bone.length );
	for ( let i = 0; i < rough.length; i ++ ) {

		const { tones, furrow = 1, rough: [ root, tip ] } = of[ horn.stuff[ i ] ], at = horn.along[ i ] * ( tones.length - 1 ), k = Math.min( tones.length - 2, Math.floor( at ) ), deep = 1 + ( furrow - 1 ) * horn.deep[ i ];
		for ( let c = 0; c < 3; c ++ ) tint[ i * 3 + c ] = deep * ( tones[ k ][ c ] + ( tones[ k + 1 ][ c ] - tones[ k ][ c ] ) * ( at - k ) );
		rough[ i ] = root + ( tip - root ) * horn.along[ i ];

	}
	add( 'horn', scaled( horn.position ) ); add( 'hornIndex', horn.index ); add( 'hornBone', horn.bone ); add( 'hornTint', tint ); add( 'hornRough', rough );

}
const head = { name, unit: u, bones: { names: bones.names, parent: bones.parent, from: bones.from.map( ( v ) => v.map( ( q ) => q * u ) ), to: bones.to.map( ( v ) => v.map( ( q ) => q * u ) ) } };

// the bare skin: its colour, how rough and how wet it is and how high its grain stands, by its parts; under a fur it shows only where that parts
const furred = kind.coat && ! kind.coat.fur.only;
if ( kind.hide ) {

	const of = parts.map( ( p ) => kind.hide[ p ] ?? kind.hide.skin ), base = kind.hide.skin, own = kind.flesh && painted( ground, kind.flesh.tones, kind.flesh.paint ), tones = own?.names.map( ( t ) => kind.flesh.tones[ t ] ), on = ( f ) => Float32Array.from( { length: n }, ( _, i ) => { const a = f( base ), b = f( of[ skin.part[ i ] ] ); return a + ( b - a ) * skin.bare[ i ]; } );
	add( 'hide', Float32Array.from( { length: n * 3 }, ( _, k ) => { const i = Math.floor( k / 3 ), c = k % 3, a = own ? tones.reduce( ( s, t, q ) => s + own.shares[ i * tones.length + q ] * t[ c ], 0 ) : base.colour[ c ]; return a + ( of[ skin.part[ i ] ].colour[ c ] - a ) * skin.bare[ i ]; } ) );
	add( 'bare', furred ? skin.bare : new Float32Array( n ).fill( 1 ) ); add( 'rough', on( ( h ) => h.rough ) ); add( 'wet', on( ( h ) => h.wet ?? 0 ) ); add( 'grain', on( ( h ) => h.grain?.[ 0 ] ?? 0 ) );
	// ( a fin's colour goes from its root to its edge, darker or paler at its rays, and between them light comes through )
	const fin = of.findIndex( ( h ) => h.thin !== undefined ), sheer = new Float32Array( n );
	if ( fin >= 0 ) { const { colour, edge = colour, ray = 1, thin } = of[ fin ]; for ( let i = 0; i < n; i ++ ) if ( skin.part[ i ] === fin ) { const s = skin.inner[ i ], r = skin.high[ i ]; for ( let c = 0; c < 3; c ++ ) arrays.hide[ i * 3 + c ] = ( colour[ c ] + ( edge[ c ] - colour[ c ] ) * s ) * ( 1 + ( ray - 1 ) * r ); sheer[ i ] = thin * ( 1 - 0.75 * r * ( 1 - 0.5 * s ) ) * Math.min( 1, s / 0.15 ); } add( 'sheer', sheer ); }
	// ( a beak's and a leg's goes from its root to its end )
	of.forEach( ( { colour, edge, thin, turns: [ a, b ] = [ 0.3, 0.9 ] }, q ) => { if ( edge && thin === undefined ) for ( let i = 0; i < n; i ++ ) if ( skin.part[ i ] === q ) { const s = Math.max( 0, Math.min( 1, ( skin.inner[ i ] - a ) / ( b - a ) ) ), t = s * s * ( 3 - 2 * s ); for ( let c = 0; c < 3; c ++ ) arrays.hide[ i * 3 + c ] = colour[ c ] + ( edge[ c ] - colour[ c ] ) * t; } } );
	const creased = of.find( ( h ) => h.creases )?.creases ?? base.creases;
	if ( creased ) add( 'creased', on( ( h ) => h.creases?.[ 0 ] ?? 0 ) );
	head.hide = { ...creased && { creases: creased[ 1 ] * u }, grain: ( ( kind.hide.nose ?? kind.hide.skin )?.grain?.[ 1 ] ?? 0.5 ) * u };

}
const coat = other ? ( await import( pathToFileURL( resolve( other ) ).href ) ).default( structuredClone( kind.coat ) ) : kind.coat;
if ( coat ) {

	const lie = coatOn( ground, coat ), { sort } = coat.fur;
	if ( furred ) { add( 'thick', lie.thick ); add( 'tones', lie.tones ); }
	if ( lie.hang.some( ( h ) => h > 0.01 ) ) add( 'hang', lie.hang );
	say( 'the coat laid' );
	const placeOf = ( w ) => w.length === 1 ? marks[ w[ 0 ] ] : w.map( Number ), w = within?.split( ':' ), q = near?.split( ':' );
	const hair = growCoat( skin, sort, lie, { seed, least, most, within: w && { at: placeOf( w.slice( 0, - 1 ) ), reach: Number( w.at( - 1 ) ) }, near: q && { at: placeOf( q.slice( 0, - 2 ) ), reach: Number( q.at( - 2 ) ), fine: Number( q.at( - 1 ) ) } } );
	add( 'hair', scaled( hair.point ) ); add( 'triangle', hair.triangle ); add( 'corner', hair.corner ); add( 'tone', hair.tone ); add( 'outer', hair.outer ); add( 'width', scaled( hair.width ) ); add( 'shade', hair.shade ); add( 'length', scaled( hair.length ) );
	head.coat = { steps: hair.steps, count: hair.count, ...( sort.fibre && { fibre: sort.fibre } ), tones: lie.toneNames.map( ( t ) => ( { name: t, ...coat.tones[ t ] } ) ) };
	say( `${ hair.count } hairs` );

}
if ( kind.scales ) {

	const p = platesOn( ground, kind.scales, seed ), { metal = 0, sheen = [ 1, 1, 1 ], rough = 0.4, rings = 1, film = [ 392, 436 ], tones } = kind.scales;
	add( 'plate', scaled( p.position ) ); add( 'plateIndex', p.index ); add( 'plateOf', p.plate ); add( 'plateAlong', p.along ); add( 'plateRim', p.rim ); add( 'plateTriangle', p.triangle ); add( 'plateCorner', p.corner ); add( 'plateUnder', p.under ); add( 'plateTone', p.tone ); add( 'plateShade', p.shade ); if ( p.shares ) add( 'plateShares', p.shares );
	head.scales = { count: p.count, metal, sheen, rough, rings, film, size: Math.max( ...Object.values( kind.scales.long ?? { all: 17 } ) ) * u, tones: p.toneNames.map( ( t ) => ( { name: t, ...tones[ t ] } ) ) };
	say( `${ p.count } scales` );

}
if ( kind.shell ) {

	const { seam, out: far, ray, under, plate } = shellOn( ground, kind.build.shell ), { broad = 1.6, under: floor = kind.shell, ...look } = kind.shell;
	add( 'shellOn', ground.regions.share.shell ); add( 'shellSeam', scaled( seam ) ); add( 'shellOut', far ); add( 'shellRay', ray ); add( 'shellUnder', under ); add( 'shellPlate', plate );
	head.shell = { ...look, under: floor, broad: broad * u, unit: u };
	say( 'the shell drawn' );

}
if ( kind.plumage ) {

	const p = plumesOn( ground, kind.plumage, { seed, least: ( least || 0.6 ) / 2 } ), { rough = 0.42, through = 0.25, film = [ 380, 430 ] } = kind.plumage;
	add( 'barb', scaled( p.point ) ); add( 'barbTint', p.tint ); add( 'barbLustre', p.lustre ); add( 'barbFace', p.face ); add( 'barbWidth', scaled( p.width ) ); add( 'barbOf', p.of );
	add( 'holderAt', scaled( p.at ) ); add( 'holderTriangle', p.triangle ); add( 'holderCorner', p.corner ); add( 'holderUnder', p.under ); add( 'holderBone', p.bone ); add( 'holderSecond', p.second );
	head.plumes = { count: p.count, steps: p.steps, holders: p.holders, rough, through, film };
	say( `${ p.count } barbs of feathers, held in ${ p.holders } places` );

}
if ( kind.eyes ) head.eyes = body.eyes.map( ( e ) => ( { ...kind.eyes, bone: kind.build.eyes, radius: e.radius * u, at: e.at.map( ( q ) => q * u ), look: e.at.map( ( q, i ) => ( q + e.look[ i ] ) * u ), lids: e.lids } ) );
head.whiskers = whiskersOn( ground, bones, kind.whiskers ?? [] ).map( ( w ) => ( { ...w, points: w.points.map( ( p ) => p.map( ( q ) => q * u ) ), r: w.r * u } ) );
if ( kind.hide?.whisker ) head.whisker = kind.hide.whisker.colour;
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
