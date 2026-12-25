// What lies on the sand: pieces of dead branches, worn round, and crumbs of shell and coral.
import { type Rng, noise3 } from '../util/noise.ts';
import { type Vec, along, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Field } from './Field.ts';

/** A broken piece of a branch. */
export interface Piece {
	surface: string;
	/** metres: how long, and its branch's radius */
	long: Span;
	radius: Span;
	/** how often it still has a stump of a side branch */
	stumps: number;
	/** how much it is flattened: 1 a branch, 0.3 a piece of a plate */
	flat: number;
	/** what is left of its cups: how far apart and how high, metres */
	worn: { over: number; high: number };
}

/** One, lying along x, y up. */
export function addPiece( mesh: GrownMesh, t: Piece, rng: Rng ): void {

	const long = mix( t.long[ 0 ], t.long[ 1 ], rng() ), r = mix( t.radius[ 0 ], t.radius[ 1 ], rng() ), field = new Field( r / 4.2, r * 0.3 ), points: Vec[] = [ [ - long / 2, 0, 0 ] ], steps = 6, n = rng() * 70;
	let d: Vec = unit( [ 1, 0, 0.2 * gauss( rng ) ] );
	for ( let i = 0; i < steps; i ++ ) {

		points.push( along( points[ i ], d, long / steps ) );
		d = unit( [ d[ 0 ], d[ 1 ] + 0.07 * gauss( rng ), d[ 2 ] + 0.13 * gauss( rng ) ] );

	}
	field.limb( { points, radii: points.map( ( _, i ) => r * vary( rng, 0.06 ) * ( 1 - 0.18 * i / steps ) ), ages: points.map( () => 0.5 ) } );
	for ( let k = 0; k < 2; k ++ ) if ( rng() < t.stumps ) {

		const i = 1 + Math.floor( rng() * ( steps - 1 ) ), out = squareTo( [ 0, 0.4 * gauss( rng ), gauss( rng ) ], [ 1, 0, 0 ] ), way = unit( [ 0.6, out[ 1 ], out[ 2 ] ] ), far = r * ( 1.4 + 1.8 * rng() );
		field.limb( { points: [ points[ i ], along( points[ i ], way, far ) ], radii: [ r * 0.8, r * 0.62 ], ages: [ 0.5, 0.5 ] } );

	}
	// (its ends are breaks, not tips)
	for ( const [ at, side ] of [ [ points[ 0 ], - 1 ], [ points[ steps ], 1 ] ] as const ) field.hole( [ at[ 0 ] + side * r * 1.9, at[ 1 ] + 0.8 * r * gauss( rng ), at[ 2 ] + 0.8 * r * gauss( rng ) ], r * 1.7 );
	const hull = field.hull(), p = hull.position;
	hull.lift( ( _, x, y, z ) => t.worn.high * noise3( x / t.worn.over + n, y / t.worn.over, z / t.worn.over ) + 0.1 * r * noise3( x / r * 0.7, y / r * 0.7 + n, z / r * 0.7 ) );
	for ( let i = 0; i < hull.count; i ++ ) {

		if ( t.flat < 1 ) hull.position[ i * 3 + 1 ] *= t.flat;
		hull.age[ i ] = Math.max( 0, Math.min( 1, 0.42 + 0.5 * noise3( p[ i * 3 ] / r * 0.6 + n, p[ i * 3 + 1 ] / r * 0.6, p[ i * 3 + 2 ] / r * 0.6 ) + 0.25 * noise3( p[ i * 3 ] / r * 3, p[ i * 3 + 1 ] / r * 3, p[ i * 3 + 2 ] / r * 3 + n ) ) );

	}
	if ( t.flat < 1 ) hull.lift( () => 0 );
	hull.write( mesh.surface( t.surface ), { own: rng() } );

}

/** A crumb: a chip a few millimetres across, 1 metre here and sized where it is set. */
export function addCrumb( mesh: GrownMesh, surface: string, rng: Rng ): void {

	const out = mesh.surface( surface ), first = out.count, rows = 5, sides = 7, n = rng() * 40, wide: Vec = [ 1, 0.35 + 0.4 * rng(), 0.45 + 0.5 * rng() ], own = rng(), age = 0.1 + 0.8 * rng(), curl = rng() < 0.35 ? 0.5 : 0;
	for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= sides; j ++ ) {

		const a = i / rows * Math.PI, b = ( j % sides ) / sides * 6.283, d: Vec = [ - Math.cos( a ), Math.sin( a ) * Math.cos( b ), Math.sin( a ) * Math.sin( b ) ], r = 0.5 * ( 1 + 0.45 * noise3( d[ 0 ] * 1.4 + n, d[ 1 ] * 1.4, d[ 2 ] * 1.4 ) );
		// (some are chips of a shell, bent like it)
		out.vertex( [ d[ 0 ] * r * wide[ 0 ], d[ 1 ] * r * wide[ 1 ] * ( curl ? 0.35 : 1 ) - curl * ( d[ 0 ] * d[ 0 ] + d[ 2 ] * d[ 2 ] ) * 0.25, d[ 2 ] * r * wide[ 2 ] ], unit( [ d[ 0 ] / wide[ 0 ], d[ 1 ] / wide[ 1 ], d[ 2 ] / wide[ 2 ] ] ), 0, 0, [ age, 1, 0, own ], 0, 0, 0 );

	}
	out.grid( first, rows, sides );

}
