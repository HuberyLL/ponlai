// Lightning, by the seed and the scene's clock alone: when it strikes while there is a storm, where, the crooked way that it takes,
// and how it flickers. What the clouds make of its light is worked out beside that of the sun and the sky (Clouds.ts, `strike`); the
// line itself is drawn by bolt.wgsl.
//
// One stroke burns at a time. It flares up two to four times along the same way, a tenth to a quarter of a second apart.
import type { Flash, V3 } from '../clouds/Clouds.ts';
import { hash } from '../clouds/Roster.ts';
import { step } from './Hours.ts';

export interface Stroke extends Flash {
	/** which of all, so that what was worked out for it is found again */
	id: number;
	/** s of the scene's clock: when it begins, and when nothing of it is left */
	from: number;
	to: number;
	/** its line and its forks for the eye: places, m, each with how bright the piece after it is; 0 where another line begins */
	line: Float32Array<ArrayBuffer>;
	/** the length of its way, m; how much of its light goes straight to the eye */
	long: number;
	shows: number;
	/** when it flares up, s after `from`, and how strongly */
	beats: [ number, number ][];
}

/** A storm that stands somewhere else than round the origin: its middle, m, how far it goes, and a number of its own. Its strokes are all as bright as if they were `off` so many m, for the eye may be anywhere. */
export interface Field { at: readonly [ number, number ]; wide: number; seed: number; off: number }

/** s that have one stroke at most, how likely one is in a full storm, and how late in them it may begin: between two there is a second or nearly, in which the light of the next one is found. */
const SLOT = 3, OFTEN = 0.9, LATE = 0.9;
/** s: how fast a flare comes, and goes. */
const RISES = 0.025, FALLS = 0.075;
/** The share that strikes down to the sea; the others stay in the clouds. */
const DOWN = 0.35;
const TINT: V3 = [ 0.7, 0.88, 1 ];
/** Its light by how far off it is, so that one far out over the sea still tells; m. */
const LIGHT = { within: 0.02, down: 0.011, nearest: 2400 };
/** m: a storm round the origin has its strokes so far out, about; and one of a field that is nearer to the eye than so is no brighter for it. */
const OUT = 9000, CLOSE = 3500;
const PIECES = 24;

type Random = () => number;
/** mulberry32 */
function random( state: number ): Random {

	return () => {

		state = state + 0x6d2b79f5 | 0;
		let t = Math.imul( state ^ state >>> 15, 1 | state );
		t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t;
		return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296;

	};

}
const normal = ( next: Random ) => Math.sqrt( - 2 * Math.log( 1 - next() ) ) * Math.cos( 2 * Math.PI * next() );
/** those that were worked out last: the one that burns, and the one to come, are asked for again with every picture */
const lately = new Map<string, Stroke>(), LATELY = 8;
const far = ( a: V3, b: V3 ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );

/** A line halved again and again, its middles put aside by `bends` of the length of each piece. */
function crooked( line: V3[], bends: number, times: number, next: Random ): V3[] {

	for ( let n = 0; n < times; n ++ ) line = line.flatMap( ( a, k ) => {

		if ( k === line.length - 1 ) return [ a ];
		const b = line[ k + 1 ], l = far( a, b ) * bends;
		return [ a, [ 0, 1, 2 ].map( ( c ) => ( a[ c ] + b[ c ] ) / 2 + normal( next ) * l ) as unknown as V3 ];

	} );
	return line;

}

function struck( seed: number, slot: number, share: number, field?: Field, up = 0 ): Stroke | null {

	const [ often, when, one ] = hash( slot, seed + 7919 * ( field?.seed ?? 0 ), 9300 ), [ mx, my ] = field?.at ?? [ 0, 0 ];
	if ( often >= OFTEN * share ) return null;
	const name = [ seed, slot, up, mx, my, field?.seed, field?.wide, field?.off ].join( ' ' ), known = lately.get( name );
	if ( known ) return known;
	const next = random( Math.floor( one * 2 ** 32 ) ), down = next() < DOWN, way = 2 * Math.PI * next(), off = ( down ? 1800 + 4200 * next() : 3200 + 5600 * next() ) * ( field ? field.wide / OUT : 1 ), at = ( along: number, aside: number, high: number ): V3 => [ mx + off * Math.cos( way ) + along * Math.cos( way ) - aside * Math.sin( way ), my + off * Math.sin( way ) + along * Math.sin( way ) + aside * Math.cos( way ), high ];
	const side = next() < 0.5 ? - 1 : 1, wide = 0.6 + 0.6 * next();
	const ends = down ? [ at( 100 * ( next() - 0.5 ), 0, up + 900 + 300 * next() ), at( - 100, side * 600 * wide, 0 ) ] : [ at( 0, - side * 650 * wide, up + 420 + 250 * next() ), at( 300 * ( next() - 0.5 ), side * 650 * wide, up + 850 + 450 * next() ) ];
	const own = crooked( ends, down ? 0.17 : 0.3, 5, next ), long = far( ends[ 0 ], ends[ 1 ] );
	// what lights the clouds: places along it, each with the share of the piece after it
	const uneven = Array.from( { length: PIECES }, () => Math.exp( normal( next ) * ( down ? 0.15 : 0.5 ) ) ), mean = uneven.slice( 0, - 1 ).reduce( ( s, v ) => s + v, 0 ) / ( PIECES - 1 );
	const bolt = uneven.map( ( v, k ) => [ ...own[ Math.round( k * ( own.length - 1 ) / ( PIECES - 1 ) ) ], v / mean ] ), light = ( down ? LIGHT.down : LIGHT.within * ( 0.8 + 0.5 * next() ) ) * ( field ? field.off : Math.max( off, LIGHT.nearest ) ) ** 2;
	// for the eye: the same line with finer bends, and a few forks
	const lines: { line: V3[]; much: number }[] = [ { line: crooked( own, 0.12, 3, next ), much: 1 } ];
	for ( let k = 0; k < 4; k ++ ) {

		const i = Math.floor( ( 0.1 + 0.65 * next() ) * own.length ), a = own[ i ], b = own[ Math.min( i + 6, own.length - 1 ) ], l = Math.max( far( a, b ), 1e-6 ), d = [ 0, 1, 2 ].map( ( c ) => ( b[ c ] - a[ c ] ) / l + normal( next ) * 0.45 ), n = long * ( 0.12 + 0.18 * next() ) / Math.hypot( ...d );
		lines.push( { line: crooked( [ a, [ a[ 0 ] + d[ 0 ] * n, a[ 1 ] + d[ 1 ] * n, a[ 2 ] + d[ 2 ] * n ] ], 0.14, 6, next ), much: 0.1 + 0.2 * next() } );

	}
	const beats: [ number, number ][] = [ [ 0, 0.4 + 0.6 * next() ] ];
	for ( let k = 1 + Math.floor( 2.4 * next() ); k > 0; k -- ) beats.push( [ beats[ beats.length - 1 ][ 0 ] + 0.09 + 0.17 * next(), 0.45 + 0.65 * next() ] );
	const from = ( slot + when * LATE / SLOT ) * SLOT, stroke: Stroke = {
		id: 1000 * slot + ( field?.seed ?? 0 ) % 1000, from, to: from + beats[ beats.length - 1 ][ 0 ] + 7 * FALLS, bolt, light: [ TINT[ 0 ] * light, TINT[ 1 ] * light, TINT[ 2 ] * light ], long, shows: down ? 0.03 : 0, beats,
		line: Float32Array.from( lines.flatMap( ( { line, much } ) => line.flatMap( ( p, k ) => [ ...p, k < line.length - 1 ? much : 0 ] ) ) ),
	};
	if ( lately.size >= LATELY ) lately.clear();
	lately.set( name, stroke );
	return stroke;

}

/** The stroke that burns at a time, or null; `t`: s of the scene's clock; `share`: how far there is a storm, from 0 to 1. */
export function strokeAt( seed: number, t: number, share: number ): Stroke | null {

	const one = share > 0 ? struck( seed, Math.floor( t / SLOT ), share ) : null;
	return one && t >= one.from && t < one.to ? one : null;

}

/** The stroke that burns at a time, or that begins within `ahead` s from then: its light in the clouds takes a while to find. `up`: m by which those hang higher than over the sea. */
export function strokeNext( seed: number, t: number, share: number, ahead: number, field?: Field, up = 0 ): Stroke | null {

	if ( share <= 0 ) return null;
	for ( let slot = Math.floor( t / SLOT ); slot <= Math.floor( ( t + ahead ) / SLOT ); slot ++ ) {

		const one = struck( seed, slot, share, field, up );
		if ( one && t < one.to && t + ahead >= one.from ) return one;

	}
	return null;

}

/** By how much one of a field is dimmed for an eye that is close to it: right under it the whole sky would be white. */
export function nearBy( { bolt }: Stroke, eye: readonly number[] ): number {

	const [ x, y, z ] = bolt[ PIECES / 2 ];
	return Math.min( Math.hypot( x - eye[ 0 ], y - eye[ 1 ], z - eye[ 2 ] ) / CLOSE, 1 ) ** 2;

}

/** How bright it burns. */
export function flares( { from, beats }: Stroke, t: number ): number {

	return beats.reduce( ( s, [ at, much ] ) => { const age = t - from - at; return age <= 0 ? s : s + much * step( 0, RISES, age ) * Math.exp( - Math.max( age - RISES, 0 ) / FALLS ); }, 0 );

}
