// Light of its own, by night.
//
// What glows on a reef is what has just grown: a rim, the ring round a mouth, the points of arms. A
// surface says how much of its light each age gives. Where on a reef anything glows at all is one
// slow pattern over the whole place, so that lit patches lie between dark ones.
//
// What is lit by it needs no polyps, only how much light each small patch of the reef gives off:
// `givesOff` sums that up, for whoever carries light from place to place.
import { noise3, smoothstep } from '../util/noise.ts';
import { type Vec, cross, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { type Colony, LIKE_SKIN, PLACED } from './Colony.ts';
import { edgeOf } from './Shade.ts';
import type { ReefSurface } from './Surface.ts';

export interface ReefGlow {
	/** linear; and how bright, against a white thing on the same sea floor in the light of the full moon */
	colour: readonly [ number, number, number ];
	strength: number;
	/** how much of it comes from each of a surface's six ages, 0 to 1 */
	ages: readonly [ number, number, number, number, number, number ];
	/** of the small parts that stand on a skin: the age asked is that of the place one stands on, not its own. A table's lawn is pale at every tip, and yet only its rim is lit */
	place?: boolean;
}

/** Where a reef glows: over how many metres it goes from lit to dark, and what share of it is lit. */
export interface Lit { over: number; share: number }

/** the ages that the six numbers of a ramp belong to */
export const STOPS = [ 0, 0.25, 0.5, 0.75, 0.88, 1 ];

/** How much of its light a surface gives at an age. */
export function glowAt( glow: ReefGlow, age: number ): number {

	let i = 0;
	while ( i < 4 && age > STOPS[ i + 1 ] ) i ++;
	const t = Math.max( 0, Math.min( 1, ( age - STOPS[ i ] ) / ( STOPS[ i + 1 ] - STOPS[ i ] ) ) );
	return glow.strength * ( glow.ages[ i ] + ( glow.ages[ i + 1 ] - glow.ages[ i ] ) * t );

}

/** How far a place of the reef is lit, 0 to 1. */
export function litAt( { over, share }: Lit, seed: number, x: number, y: number, z: number ): number {

	const n = seed * 7.31 % 97, edge = edgeOf( share ), v = noise3( x / over + n, y / over, z / over ) + 0.3 * noise3( x / over * 3.1, y / over * 3.1 + n, z / over * 3.1 );
	return smoothstep( edge - 0.12, edge + 0.3, v );

}

/** A small patch of what glows: its middle, the way it faces, its area in square metres, and the light it gives off, linear, a square metre of it on the average. */
export interface Patch { at: Vec; faces: Vec; area: number; light: Vec }

/** What each patch of a colony gives off, `size` metres across; `lit`: how far each place of it is lit. */
export function givesOff( colony: Colony, surfaces: Readonly<Record<string, ReefSurface>>, size: number, lit: ( x: number, y: number, z: number ) => number = () => 1 ): Patch[] {

	const cells = new Map<string, { at: Vec; faces: Vec; area: number; light: Vec }>();
	const add = ( p: Readonly<Vec>, n: Readonly<Vec>, area: number, light: Readonly<Vec> ) => {

		const key = p.map( ( v ) => Math.floor( v / size ) ).join(), c = cells.get( key ) ?? { at: [ 0, 0, 0 ], faces: [ 0, 0, 0 ], area: 0, light: [ 0, 0, 0 ] };
		for ( let k = 0; k < 3; k ++ ) {

			c.at[ k ] += p[ k ] * area;
			c.faces[ k ] += n[ k ] * area;
			c.light[ k ] += light[ k ] * area;

		}
		c.area += area;
		cells.set( key, c );

	};
	/** hands each triangle of a mesh on: its middle, its normal, its area and what it gives off, all of it `older` */
	const each = ( mesh: GrownMesh, older: number, set: boolean, on: ( p: Vec, n: Vec, area: number, light: Vec ) => void ) => {

		for ( const [ name, s ] of mesh.surfaces ) {

			const { glow } = surfaces[ name ], at = ( i: number ): Vec => [ s.position.get( i * 3 ), s.position.get( i * 3 + 1 ), s.position.get( i * 3 + 2 ) ];
			for ( let i = 0; i < s.index.length; i += 3 ) {

				const [ a, b, c ] = [ 0, 1, 2 ].map( ( k ) => s.index.get( i + k ) ), p = at( a ), q = at( b ), r = at( c ), n = cross( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], [ r[ 0 ] - p[ 0 ], r[ 1 ] - p[ 1 ], r[ 2 ] - p[ 2 ] ] );
				const w = glow ? [ a, b, c ].reduce( ( sum, k ) => sum + glowAt( glow, ( glow.place && set ? LIKE_SKIN : s.tone.get( k * 4 ) ) + older ) * s.tone.get( k * 4 + 1 ), 0 ) / 3 : 0;
				on( [ 0, 1, 2 ].map( ( k ) => ( p[ k ] + q[ k ] + r[ k ] ) / 3 ) as Vec, unit( n ), Math.hypot( ...n ) / 2, glow ? glow.colour.map( ( v ) => v * w ) as Vec : [ 0, 0, 0 ] );

			}

		}

	};
	each( colony.mesh, 0, false, ( p, n, area, light ) => {

		const k = lit( ...p );
		add( p, n, area, [ light[ 0 ] * k, light[ 1 ] * k, light[ 2 ] * k ] );

	} );
	// (what stands on it in thousands counts as a whole, by its kind and its age to a tenth, and adds light but no ground)
	const known = new Map<string, Vec>(), { placed: a } = colony;
	for ( let i = 0; i < a.length; i += PLACED ) {

		const kind = a.get( i + 9 ), older = Math.round( ( a.get( i + 10 ) - LIKE_SKIN ) * 10 ) / 10, key = `${ kind } ${ older }`;
		let sum = known.get( key );
		if ( ! sum ) {

			const all: Vec = [ 0, 0, 0 ];
			each( colony.kinds[ kind ], older, true, ( _, __, area, light ) => light.forEach( ( v, k ) => {

				all[ k ] += v * area;

			} ) );
			known.set( key, sum = all );

		}
		if ( sum[ 0 ] + sum[ 1 ] + sum[ 2 ] === 0 ) continue;
		const p: Vec = [ a.get( i ), a.get( i + 1 ), a.get( i + 2 ) ], size2 = a.get( i + 3 ) ** 2 + a.get( i + 4 ) ** 2 + a.get( i + 5 ) ** 2, c = cells.get( p.map( ( v ) => Math.floor( v / size ) ).join() ), k = lit( ...p ) * size2 * a.get( i + 11 );
		// (a part whose foot lies in no patch of the skin stands alone: a bush's polyps)
		if ( c ) for ( let j = 0; j < 3; j ++ ) c.light[ j ] += sum[ j ] * k;
		else add( p, [ 0, 1, 0 ], 1e-6, [ sum[ 0 ] * k * 1e6, sum[ 1 ] * k * 1e6, sum[ 2 ] * k * 1e6 ] );

	}
	return [ ...cells.values() ].map( ( c ) => ( { at: c.at.map( ( v ) => v / c.area ) as Vec, faces: unit( c.faces ), area: c.area, light: c.light.map( ( v ) => v / c.area ) as Vec } ) );

}
