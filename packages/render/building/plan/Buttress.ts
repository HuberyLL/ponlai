// What stands against a wall and what springs over to it: buttresses that step back as they rise, with a
// slope on every step, and the half arches that carry the thrust of a vault from a high wall to a low one.
//
// Neither is a new kind of masonry. A buttress is a short wall that runs away from the one it holds, whose
// head comes down in steps; a flying one is a wall with half an arch under it and a slope on its back. So
// both are given as walls, to be laid like any other, and what covers their slopes is given beside them.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { type ArchShape, outlineOf } from './Arches.ts';
import type { Hole, Stretch } from './Courses.ts';

/** A slope of masonry that needs a cover: from the middle of its upper edge to that of its lower one, how wide it is. */
export interface Weathering { from: Vec; to: Vec; wide: number }
export interface Braced { walls: Stretch[]; slopes: Weathering[] }

/** A buttress. `at`: where its middle meets the wall's face, at its foot; `out`: the way it goes; its stages from below: how far each stands out and how high over the foot it ends; `slope`: how steep the set-offs are, metres up for one in. The last one slopes up to the wall. `sinks`: how far it goes into the wall. */
export function buttress( at: Readonly<Vec>, out: Readonly<Vec>, wide: number, stages: ReadonlyArray<{ out: number; high: number }>, { slope = 1.2, sinks = 0.05, holes }: { slope?: number; sinks?: number; holes?: readonly Hole[] } = {} ): Braced {

	const l = Math.hypot( out[ 0 ], out[ 2 ] ), d: Vec = [ out[ 0 ] / l, 0, out[ 2 ] / l ], put = ( far: number, high: number ): Vec => [ at[ 0 ] + d[ 0 ] * far, at[ 1 ] + high, at[ 2 ] + d[ 2 ] * far ], slopes: Weathering[] = [], walls: Stretch[] = [];
	// (each stage is a wall of its own on the one below, and the slope before the next is part of it)
	stages.forEach( ( { out: far, high }, i ) => {

		const next = stages[ i + 1 ]?.out ?? 0, up = high + ( far - next ) * slope, foot = stages[ i - 1 ]?.high ?? 0, steps = far - next > 0.02;
		walls.push( { from: put( - sinks, foot ), to: put( far, foot ), thick: wide, head: [ [ 0, high - foot ], ...steps ? [ [ sinks + next, high - foot ], [ sinks + next, up - foot ], [ sinks + far, high - foot ] ] as const : [] ], holes: i ? undefined : holes } );
		if ( steps ) slopes.push( { from: put( next, up ), to: put( far, high ), wide } );

	} );
	return { walls, slopes };

}

/** A half arch from the pier at `from` to the wall at `to`, both at the height where it springs from the pier; it meets the wall `rise` higher. `deep`: how thick it is over its crown, up to its back, which falls `falls` metres toward the pier, or less if the arch asks for that; `ring`: the stones of the arch. */
export function flying( from: Readonly<Vec>, to: Readonly<Vec>, wide: number, { rise, ring, deep, falls, arch = 'arc' }: { rise: number; ring: number; deep: number; falls: number; arch?: ArchShape } ): Braced {

	const l = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), top = rise + ring + deep;
	// (its back is straight and nowhere cuts into the stones of the arch)
	const line = outlineOf( { as: arch, wide: 2 * l, rise }, ring ), low = Math.max( top - falls, ...line.map( ( [ x, y ] ) => { const t = 1 - x / l; return t > 0.97 || t < 0 ? 0 : ( y + 0.04 - top * t ) / ( 1 - t ); } ) );
	return { walls: [ { from: [ ...from ], to: [ to[ 0 ], from[ 1 ], to[ 2 ] ], thick: wide, head: [ [ 0, low ], [ l, top ] ], holes: [ { at: l, wide: 2 * l - 0.02, foot: 0, head: 0, rise, ring, arch } ] } ], slopes: [ { from: [ to[ 0 ], from[ 1 ] + top, to[ 2 ] ], to: [ from[ 0 ], from[ 1 ] + low, from[ 2 ] ], wide } ] };

}
