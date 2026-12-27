// Writes a creature's motion for Blender, and measures it: move.mjs <out folder> <kind> <motion> [--fps <n>] [--seconds <s>] [--as <name>] [--bodies <folder>]
//
// The bones are those of <kind>.skin in the folder `--bodies` names, <out folder>/bodies if none is. <name>.bin holds, for every frame, each bone's 3 × 4 matrix from the resting body ( metres );
// <name>.json the frames' rate and count, the bones' names, how far the lids are shut and the way of its middle over the ground.
// Printed: how far each leg is drawn out ( over 1 it cannot reach its foot ), how far a foot slides
// while it is down, how much the shoulders and the head rise and fall, and for a motion that goes round
// how far its end is from its beginning.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bodyOf } from '../../packages/render/creature/Creature.ts';
import { motionOf, play } from '../../packages/render/creature/Motion.ts';
import { KINDS } from '../../game/content/creatures/index.ts';

const args = process.argv.slice( 2 ), option = ( name ) => args.includes( name ) ? args.splice( args.indexOf( name ), 2 )[ 1 ] : null;
const near = Number( option( '--fps' ) ?? 30 ), asked = option( '--seconds' ), as = option( '--as' ), bodies = option( '--bodies' );
const [ out, name, what ] = args;
if ( ! KINDS[ name ] ) throw new Error( `no kind '${ name }'; there are ${ Object.keys( KINDS ).join( ', ' ) }` );
const pulled = readFileSync( join( bodies ?? join( out, 'bodies' ), `${ name }.skin` ) ), { kind, bones: s } = bodyOf( KINDS[ name ], pulled.buffer.slice( pulled.byteOffset, pulled.byteOffset + pulled.byteLength ) ), u = kind.unit, motion = motionOf( kind, s, what ), seconds = Number( asked ?? motion.seconds ), frames = Math.max( 1, Math.round( seconds * near ) );
// (a motion that goes round is cut into even frames: the last one passes into the first)
const fps = motion.loop && ! asked ? frames / seconds : near;
// (what it trails has come to its own swing before the first frame: a heavy tail takes a while)
const each = Math.ceil( 240 / fps ), dt = 1 / ( fps * each ), before = Math.round( ( motion.loop ? 6 : 2 ) * fps ), next = play( kind, s, motion, dt, - before / fps );
const B = s.names.length, all = new Float32Array( frames * B * 12 ), head = s.find( kind.build.head ), chest = s.find( kind.build.trunk.at( - 1 ) );
const drawn = [], heights = [], down = [], lids = [];
let turned = 0, last = null;
for ( let f = - before; f <= frames; f ++ ) for ( let k = 0; k < each; k ++ ) {

	const now = next();
	if ( f < 0 || k ) continue;
	const m = now.matrices;
	for ( let b = 0; b < B; b ++ ) for ( const c of [ 3, 7, 11 ] ) m[ b * 12 + c ] *= u;
	if ( f === frames ) { const way = motion.middle( now.t ), was = motion.middle( now.t - frames / fps ); for ( let q = 0; q < m.length; q ++ ) last = Math.max( last ?? 0, Math.abs( m[ q ] - all[ q ] - ( q % 12 === 3 ? ( way[ 0 ] - was[ 0 ] ) * u : q % 12 === 11 ? ( way[ 2 ] - was[ 2 ] ) * u : 0 ) ) ); continue; }
	if ( f ) for ( let q = 0; q < m.length; q ++ ) if ( q % 4 !== 3 ) turned = Math.max( turned, Math.abs( m[ q ] - all[ ( f - 1 ) * B * 12 + q ] ) );
	all.set( m, f * B * 12 );
	drawn.push( now.stood.drawn );
	heights.push( [ now.stood.at.from[ chest ][ 1 ], now.stood.at.from[ head ][ 1 ] ] );
	down.push( motion.down( now.t ) );
	lids.push( motion.stance( now.t ).lids );

}
const most = ( k ) => drawn[ 0 ].map( ( _, i ) => Math[ k ]( ...drawn.map( ( d ) => d[ i ] ) ).toFixed( 3 ) ).join( ' ' ), span = ( i ) => ( Math.max( ...heights.map( ( h ) => h[ i ] ) ) - Math.min( ...heights.map( ( h ) => h[ i ] ) ) ).toFixed( 1 );
let slid = 0;
for ( let f = 1; f < frames; f ++ ) down[ f ].forEach( ( p, i ) => { const q = down[ f - 1 ][ i ]; if ( p && q ) slid = Math.max( slid, Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) ); } );
mkdirSync( out, { recursive: true } );
const to = join( out, as ?? `${ name }-${ what }` );
writeFileSync( `${ to }.bin`, all );
writeFileSync( `${ to }.json`, JSON.stringify( { kind: name, motion: what, fps, frames, bones: s.names, lids, path: Array.from( { length: frames }, ( _, f ) => motion.middle( f / fps ).map( ( v ) => v * u ) ) } ) );
console.log( `${ what }: ${ frames } frames at ${ fps.toFixed( 2 ) }; legs drawn out most ${ most( 'max' ) }, least ${ most( 'min' ) }; slides ${ slid.toFixed( 3 ) }; shoulders rise ${ span( 0 ) }, head ${ span( 1 ) }; quickest turn ${ ( turned * 180 / Math.PI ).toFixed( 0 ) }° a frame${ motion.loop ? `; end to beginning ${ last.toFixed( 4 ) }` : '' }` );
