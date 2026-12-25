// Sea pens: a fleshy quill that stands in the sand, its leaves in two rows up its sides, each leaf a
// ruffled half fan with polyps along its rim.
import type { Rng } from '../util/noise.ts';
import { type Bend, type Vec, along, axisAt, cross, gauss, growAxis, mix, unit, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Arm, addArm } from './Arms.ts';
import { LIKE_SKIN } from './Colony.ts';

export interface Pen {
	/** the surfaces of its stalk, its leaves and their polyps */
	stalk: string;
	leaf: string;
	fringe: string;
	/** metres: how high it stands, and how thick its stalk is where it leaves the sand and at its tip */
	high: Span;
	thick: readonly [ number, number ];
	bend: Bend;
	/** how many leaves stand to either hand, and from how far up the stalk, 0 to 1 */
	leaves: number;
	from: number;
	/** how far out the longest reaches, metres; how far they lean to the tip, radians; how far their rims curl up, as a share of their reach */
	reach: number;
	lean: number;
	cupped: number;
	ruffles: { count: number; high: number };
	polyps: Arm & { count: number };
	/** the fine ribs in a leaf ( its surface's `lines` draws them ) */
	ribs: number;
}

/** One, standing along x. */
export function addPen( mesh: GrownMesh, t: Pen, rng: Rng ): void {

	const high = mix( t.high[ 0 ], t.high[ 1 ], rng() ), steps = 40, axis = growAxis( [ - 0.14 * high, 0, 0 ], [ 1, 0.06 * gauss( rng ), 0.06 * gauss( rng ) ], [ 0, 1, 0 ], 1.14 * high, steps, t.bend, rng ), own = rng(), light = vary( rng, 0.06 );
	const stalk = mesh.surface( t.stalk ), leaf = mesh.surface( t.leaf ), fringe = mesh.surface( t.fringe ), round = 22, points: Vec[] = [];
	const thick = ( u: number ) => mix( t.thick[ 0 ], t.thick[ 1 ], u ** 0.8 ) * ( 1 + 0.3 * Math.exp( - ( ( ( u - 0.2 ) / 0.07 ) ** 2 ) ) );
	for ( let i = 0; i <= steps + 2; i ++ ) {

		const k = Math.min( i, steps ), over = i - steps, r = thick( k / steps ) * ( over <= 0 ? 1 : over === 1 ? 0.7 : 0 ), m = cross( axis.t[ k ], axis.n[ k ] ), p = along( axis.p[ k ], axis.t[ k ], over <= 0 ? 0 : t.thick[ 1 ] * over * 0.6 );
		for ( let j = 0; j <= round; j ++ ) {

			// (wrinkled along, as flesh that can fill and empty)
			const a = ( j % round ) / round * 6.283185, w = r * ( 1 + 0.05 * Math.sin( 11 * a + 9 * k / steps ) );
			points.push( [ 0, 1, 2 ].map( ( c ) => p[ c ] + w * ( axis.n[ k ][ c ] * Math.cos( a ) + m[ c ] * Math.sin( a ) ) ) as Vec );

		}

	}
	const first = stalk.count, normals = gridNormals( points, steps + 2, round, true );
	points.forEach( ( p, k ) => {

		const u = Math.min( 1, Math.floor( k / ( round + 1 ) ) / steps );
		stalk.vertex( p, normals[ k ], ( k % ( round + 1 ) ) / round, u, [ LIKE_SKIN + 0.15 - 0.3 * u, light, 0, own ], Math.max( 0, u - 0.12 ) * high, 0.5 * u, 0 );

	} );
	stalk.grid( first, steps + 2, round );
	const rows = 10, columns = 22;
	for ( let i = 0; i < t.leaves * 2; i ++ ) {

		const hand = i % 2 ? 1 : - 1, v = ( Math.floor( i / 2 ) + 0.5 + 0.25 * hand ) / t.leaves, u = mix( t.from, 0.985, v ), { p, t: up, n: face } = axisAt( axis, u ), side = cross( up, face ).map( ( c ) => c * hand ) as Vec, r = thick( u );
		const far = t.reach * Math.sin( Math.PI * ( 0.09 + 0.85 * v ) ) ** 0.75 * vary( rng, 0.06 ), lean = t.lean + 0.1 * gauss( rng ), phase = rng() * 6.283, tone = light * vary( rng, 0.05 ), at: Vec[] = [], ways: Vec[] = [];
		for ( let b = 0; b <= rows; b ++ ) for ( let a = 0; a <= columns; a ++ ) {

			// (from a little behind the stalk round to its face)
			const k = b / rows, q = a / columns, w = mix( - 0.4, 1.2, q ), way = [ 0, 1, 2 ].map( ( c ) => side[ c ] * Math.cos( w ) + face[ c ] * Math.sin( w ) ) as Vec, R = far * ( 0.6 + 0.4 * Math.sin( Math.PI * ( 0.12 + 0.8 * q ) ) );
			const h = R * ( k * Math.sin( lean ) + t.cupped * k * k ) + t.ruffles.high * far * k ** 1.8 * ( Math.sin( 6.283 * t.ruffles.count * q + phase ) + 0.4 * Math.sin( 14.1 * t.ruffles.count * q + 2 * phase ) ) + mix( - 0.7, 0.7, q ) * r;
			at.push( along( along( p, way, 0.75 * r + R * k * Math.cos( lean ) ), up, h ) );
			if ( b === rows ) ways.push( unit( along( way, up, Math.tan( lean ) + 2 * t.cupped ) ) );

		}
		const start = leaf.count, facing = gridNormals( at, rows, columns );
		at.forEach( ( q, k ) => {

			const b = Math.floor( k / ( columns + 1 ) ) / rows, a = ( k % ( columns + 1 ) ) / columns;
			leaf.vertex( q, facing[ k ], a * t.ribs, 0, [ LIKE_SKIN + 0.12 - 0.3 * b ** 2, tone * mix( 0.82, 1.04, b ), 0, own ], u * high + b * far, 0.5 * u + 0.4 * b, phase / 6.283 );

		} );
		leaf.grid( start, rows, columns );
		const many = Math.max( 4, Math.round( t.polyps.count * ( 0.35 + 0.65 * far / t.reach ) ) );
		for ( let k = 0; k < many; k ++ ) {

			const q = Math.min( 0.999, ( k + 0.5 + 0.2 * gauss( rng ) ) / many ) * columns, j = Math.max( 0, Math.floor( q ) ), foot = [ 0, 1, 2 ].map( ( c ) => mix( at[ rows * ( columns + 1 ) + j ][ c ], at[ rows * ( columns + 1 ) + j + 1 ][ c ], q - j ) ) as Vec, way = ways[ j ];
			addArm( fringe, t.polyps, along( foot, way, - 0.0005 ), unit( [ way[ 0 ] + 0.35 * gauss( rng ), way[ 1 ] + 0.35 * gauss( rng ), way[ 2 ] + 0.35 * gauss( rng ) ] ), up, vary( rng, 0.12 ), 3, 5, tone, own, u * high + far, rng );

		}

	}

}
