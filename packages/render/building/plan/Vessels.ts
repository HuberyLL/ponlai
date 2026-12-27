// What holds water, steam, oil or gas: tanks, drums, boilers, hoppers, spheres, chimneys of plate, and the great
// pipes between them.
//
// All of them but the pipes are one thing, a line turned about an axis: how far along it, how wide there. A tank
// with a flat roof, a boiler with bulging ends and a sphere on legs differ in that line and in which way the axis
// goes. A plate is no larger than what was rolled and lifted, so a vessel says how high its courses are and how
// long its plates; how one plate is joined to the next is for a list to say, rivets, a weld or a seam
// ( game/content/buildings/Riveted.ts ).
//
// A main is a line of places with its bends struck to a radius and a flange wherever two lengths meet. What one
// climbs and walks on beside them is here too.
import type { Point } from '../../making/Drawing.ts';
import { type Vec, unit } from '../../vegetation/grown/Axis.ts';
import type { Corner } from './Roof.ts';
import { type Bar, type Named, type Skeleton, bones } from './Skeleton.ts';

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

/** A ladder of iron up the side of something, from a place at the side's foot; it stands `off` before it, held every so many metres. */
export function ironLadder( [ x, y, z ]: Vec, [ ox, , oz ]: Vec, high: number, { wide = 0.45, apart = 0.3, off = 0.24, every = 2.2, of = 'ladder' }: { wide?: number; apart?: number; off?: number; every?: number; of?: string } = {} ): Skeleton {

	const put = ( a: number, o: number, h: number ): Vec => [ x + oz * a + ox * o, y + h, z - ox * a + oz * o ], bars: Bar[] = [], n = Math.floor( ( high - 0.2 ) / apart ), m = Math.max( 1, Math.round( high / every ) );
	for ( const e of [ - wide / 2, wide / 2 ] ) {

		bars.push( { as: 'strut', of: `${ of } side`, from: put( e, off, 0 ), to: put( e, off, high ), high: 0.06, wide: 0.014, off: [ ox, 0, oz ] } );
		for ( let k = 0; k < m; k ++ ) { const h = high * ( k + 0.5 ) / m; bars.push( { as: 'strut', of: `${ of } side`, from: put( e, - 0.02, h ), to: put( e, off, h ), high: 0.05, wide: 0.014 } ); }

	}
	for ( let k = 0; k <= n; k ++ ) bars.push( { as: 'strut', of: `${ of } rung`, from: put( - wide / 2, off, 0.2 + k * apart ), to: put( wide / 2, off, 0.2 + k * apart ), high: 0.022, wide: 0.022, round: true } );
	return bones( { bars } );

}
/** A walk of iron round a tank or a chimney: its floor in so many flat pieces on brackets, a railing at its edge; `open`: the piece without one, where a ladder comes up. Piece 0 begins at the front and they go on to the right. */
export function ringWalk( [ x, z ]: Corner, y: number, radius: number, { wide = 0.8, n = 12, open, of = 'walk' }: { wide?: number; n?: number; open?: number; of?: string } = {} ): Skeleton {

	const at = ( k: number, r: number, h: number ): Vec => { const a = 2 * Math.PI * k / n; return [ x + r * Math.sin( a ), h, z + r * Math.cos( a ) ]; }, flat = ( k: number, r: number ): Corner => { const p = at( k, r, 0 ); return [ p[ 0 ], p[ 2 ] ]; }, out = bones(), outer = radius + wide, first = open === undefined ? 0 : open + 1;
	for ( let k = 0; k < n; k ++ ) {

		out.floors.push( { as: 'floor', of, corners: [ flat( k, outer ), flat( k + 1, outer ), flat( k + 1, radius ), flat( k, radius ) ], holes: [], top: y, thick: 0.03, way: [ 1, 0, 0 ] } );
		out.bars.push( { as: 'strut', of: `${ of } bracket`, from: at( k, radius - 0.02, y - 0.09 ), to: at( k, outer - 0.03, y - 0.09 ), high: 0.1, wide: 0.06 }, { as: 'strut', of: `${ of } bracket`, from: at( k, radius - 0.02, y - 0.8 * wide ), to: at( k, outer - 0.12, y - 0.12 ), high: 0.06, wide: 0.06 } );

	}
	out.rails.push( { as: 'rail', of: `${ of } rail`, line: Array.from( { length: n + ( open === undefined ? 1 : 0 ) }, ( _, k ) => at( first + k, outer - 0.05, y ) ), high: 1 } );
	return out;

}
