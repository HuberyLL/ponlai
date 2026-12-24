// A round part along a line: a stem, a midrib, a petiole, a vine, a root or a trunk.
//
// `u` runs round it (as many whole turns of the surface's tile as its girth holds) and `v` along it
// in the same measure, so a bark keeps its size from the trunk to a limb. A `shape` changes the
// radius round and along it: a groove, ring scars, the flutes of a foot.
import { type Axis, type Vec, along, axisAt, cross } from './Axis.ts';
import { type SurfaceMesh, type Tone, gridNormals } from './GrownMesh.ts';

export interface StemLook {
	/** by the place along it, 0 to 1 */
	tone: ( u: number ) => Readonly<Tone>;
	/** the radius's factor at an angle (0 on its face) and a place along it */
	shape?: ( angle: number, u: number ) => number;
	/** the side of the surface's square tile, metres (0.1) */
	tile?: number;
	/** rows along it (its line's steps) */
	rows?: number;
	/** metres from the plant's root to its foot */
	reach: number;
	phase: number;
}

export function addStem( out: SurfaceMesh, axis: Axis, radius: ( u: number ) => number, sides: number, look: StemLook ): void {

	const rows = look.rows ?? axis.steps, first = out.count, points: Vec[] = [];
	const tile = look.tile ?? 0.1, turns = Math.max( 1, Math.round( 2 * Math.PI * radius( 0.1 ) / tile ) );
	for ( let i = 0; i <= rows; i ++ ) {

		const u = i / rows, at = axisAt( axis, u ), side = cross( at.t, at.n ), r = radius( u );
		for ( let j = 0; j <= sides; j ++ ) {

			const a = ( j % sides ) / sides * 2 * Math.PI, k = r * ( look.shape ? look.shape( a, u ) : 1 );
			points.push( along( along( at.p, at.n, k * Math.cos( a ) ), side, k * Math.sin( a ) ) );

		}

	}
	const normals = gridNormals( points, rows, sides, true );
	for ( let i = 0; i <= rows; i ++ ) {

		const u = i / rows, tone = look.tone( u );
		for ( let j = 0; j <= sides; j ++ ) {

			const k = i * ( sides + 1 ) + j;
			out.vertex( points[ k ], normals[ k ], j / sides * turns, u * axis.length / tile, tone, look.reach + u * axis.length, 0, look.phase );

		}

	}
	out.grid( first, rows, sides );

}
