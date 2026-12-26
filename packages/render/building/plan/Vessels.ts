// What holds water, steam, oil or gas: tanks, drums, boilers, hoppers, spheres, chimneys of plate, and the great
// pipes between them.
//
// All of them but the pipes are one thing, a line turned about an axis: how far along it, how wide there. A tank
// with a flat roof, a boiler with bulging ends and a sphere on legs differ in that line and in which way the axis
// goes. A plate is no larger than what was rolled and lifted, so a vessel says how high its courses are and how
// long its plates; how one plate is joined to the next is for a list to say, rivets, a weld or a seam
// ( packages/island/building/Riveted.ts ).
//
// A main is a line of places with its bends struck to a radius and a flange wherever two lengths meet.
import type { Point } from '../Drawing.ts';
import { type Vec, unit } from '../../vegetation/grown/Axis.ts';
import { type Named, type Skeleton, bones } from './Skeleton.ts';

export interface Shell extends Named { as: 'shell'; /** where its line begins, and which way it goes from there */ at: Vec; axis: Vec; /** how far along the axis, how far from it */ line: readonly Point[]; /** how high a course and how long a plate is, metres */ course: number; plate: number; /** a line that bends less than this at a place goes on over it in one, radians */ soft?: number }
export interface Main extends Named { as: 'main'; line: readonly Vec[]; radius: number; /** how wide its bends are struck, to its middle */ bend: number; /** a flange every so many metres, and at both ends */ every: number }
export type Vessel = Shell | Main;

/** How the end of a drum is closed: open, a flat plate, a shallow bulge, a cone, half a ball. The number is how far it goes out, a share of the radius. */
export type VesselEnd = 'open' | 'flat' | readonly [ 'dished' | 'cone', number ];
/** The line of a drum from its foot to its head. */
export function drumLine( radius: number, long: number, foot: VesselEnd = 'flat', head: VesselEnd = 'flat' ): Point[] {

	const end = ( e: VesselEnd ): Point[] => { if ( e === 'open' ) return []; if ( e === 'flat' ) return [ [ 0, 0.001 ] ]; const [ as, k ] = e, far = k * radius, n = 8; return as === 'cone' ? [ [ - far, 0.001 ] ] : Array.from( { length: n }, ( _, i ): Point => { const a = Math.PI / 2 * i / n; return [ - far * Math.cos( a ), Math.max( 0.001, radius * Math.sin( a ) ) ]; } ); };
	return [ ...end( foot ), [ 0, radius ], [ long, radius ], ...end( head ).reverse().map( ( [ a, r ] ): Point => [ long - a, r ] ) ];

}
/** A ball on its axis: its foot is at the place it stands. */
export const ballLine = ( radius: number, n = 24 ): Point[] => Array.from( { length: n + 1 }, ( _, i ): Point => { const a = Math.PI * i / n; return [ radius * ( 1 - Math.cos( a ) ), Math.max( 0.001, radius * Math.sin( a ) ) ]; } );

export interface DrumPlan { at: Vec; radius: number; long: number; /** upright if not said */ axis?: Vec; foot?: VesselEnd; head?: VesselEnd; course?: number; plate?: number; of?: string }
export const drum = ( { at, radius, long, axis = [ 0, 1, 0 ], foot = 'flat', head = 'flat', course = 1.2, plate = 2.4, of = 'drum' }: DrumPlan ): Skeleton => bones( { vessels: [ { as: 'shell', of, at, axis: unit( axis ), line: drumLine( radius, long, foot, head ), course, plate, soft: 0.35 } ] } );

/** A main on stands: so far apart at most where it lies level, from the ground up to its under side. */
export function mainOn( line: readonly Vec[], { radius, bend = 2.2 * radius, every = 3.6, of = 'main', stands, ground = 0 }: { radius: number; bend?: number; every?: number; of?: string; stands?: { every: number; size: readonly [ number, number ]; of?: string }; ground?: number } ): Skeleton {

	const out = bones( { vessels: [ { as: 'main', of, line, radius, bend, every } ] } );
	if ( stands ) for ( let i = 1; i < line.length; i ++ ) {

		const p = line[ i - 1 ], q = line[ i ], flat = Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] );
		if ( flat < 2 * bend || Math.abs( q[ 1 ] - p[ 1 ] ) > 0.2 * flat ) continue;
		const n = Math.max( 1, Math.round( ( flat - 2 * bend ) / stands.every ) );
		for ( let k = 0; k <= n; k ++ ) { const t = ( bend + ( flat - 2 * bend ) * k / n ) / flat, at = [ 0, 1, 2 ].map( ( e ) => p[ e ] + ( q[ e ] - p[ e ] ) * t ) as Vec, under = at[ 1 ] - radius; if ( under - ground < 0.1 ) continue; out.posts.push( { of: stands.of ?? 'pipe stand', foot: [ at[ 0 ], ground, at[ 2 ] ], head: [ at[ 0 ], under + 0.1 * radius, at[ 2 ] ], radius: Math.max( ...stands.size ) / 2, corner: false, wide: [ stands.size[ 0 ] / 2, stands.size[ 1 ] / 2 ], way: [ ( q[ 2 ] - p[ 2 ] ) / flat, 0, - ( q[ 0 ] - p[ 0 ] ) / flat ] } ); }

	}
	return out;

}
