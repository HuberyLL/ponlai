// A sponge that swells into lobes, each with a hole at its top that the water leaves it by.
import { type Rng, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, along, gauss, mix, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { LIKE_SKIN } from './Colony.ts';
import { Field } from './Field.ts';

export interface Lobes {
	surface: string;
	cell: number;
	count: Span;
	/** metres: how far round they stand, how high they rise, how thick they are, and the radius of their holes */
	round: number;
	high: Span;
	thick: Span;
	hole: number;
	/** how far they lean apart, radians */
	lean: number;
	/** its unevenness: over how many metres and how high */
	lumps: { over: number; high: number };
}

export function addLobes( mesh: GrownMesh, t: Lobes, rng: Rng ): void {

	const field = new Field( t.cell, t.cell * 2.2 ), count = Math.round( mix( t.count[ 0 ], t.count[ 1 ], rng() ) ), holes: { p: Vec; d: Vec }[] = [], n = rng() * 50, spin = rng() * 6.283;
	for ( let i = 0; i < count; i ++ ) {

		const q = Math.sqrt( ( i + 0.4 ) / count ), a = spin + i * 2.39996 + 0.4 * gauss( rng ), lean = t.lean * q * vary( rng, 0.3 ), d = unit( [ Math.cos( lean ), Math.cos( a ) * Math.sin( lean ), Math.sin( a ) * Math.sin( lean ) ] ), foot: Vec = [ - 0.25 * t.thick[ 1 ], q * t.round * Math.cos( a ), q * t.round * Math.sin( a ) ];
		const long = mix( t.high[ 0 ], t.high[ 1 ], rng() ) * ( 1.1 - 0.4 * q ), r = mix( t.thick[ 0 ], t.thick[ 1 ], rng() ), points = [ foot, along( foot, d, long * 0.5 ), along( foot, d, long ) ];
		field.limb( { points, radii: [ r * 1.15, r * 1.02, r * 0.86 ], ages: [ 0.7, 0.5, 0.35 ], lightness: vary( rng, 0.05 ) } );
		holes.push( { p: along( foot, d, long + r * 0.86 ), d } );

	}
	for ( const { p, d } of holes ) for ( let k = 0; k < 3; k ++ ) field.hole( along( p, d, ( 0.5 - k * 1.3 ) * t.hole ), t.hole * ( 1 - 0.12 * k ) );
	const hull = field.hull().smooth( 1 ), at = hull.position;
	for ( let i = 0; i < hull.count; i ++ ) {

		let near = 9;
		for ( const { p } of holes ) near = Math.min( near, Math.hypot( at[ i * 3 ] - p[ 0 ], at[ i * 3 + 1 ] - p[ 1 ], at[ i * 3 + 2 ] - p[ 2 ] ) );
		// (pale at the rims of the holes, dark inside)
		const rim = Math.exp( - ( ( ( near - 1.25 * t.hole ) / ( 0.5 * t.hole ) ) ** 2 ) );
		hull.age[ i ] = Math.max( 0, LIKE_SKIN + 0.35 * ( hull.age[ i ] - 0.5 ) - 0.25 * rim + 0.12 * noise3( at[ i * 3 ] / t.lumps.over, at[ i * 3 + 1 ] / t.lumps.over + n, at[ i * 3 + 2 ] / t.lumps.over ) );
		hull.light[ i ] *= mix( 0.35, 1, smoothstep( 0.6 * t.hole, 1.05 * t.hole, near ) );

	}
	hull.lift( ( _, x, y, z ) => t.lumps.high * noise3( x / t.lumps.over + n, y / t.lumps.over, z / t.lumps.over ) );
	hull.write( mesh.surface( t.surface ), { own: rng() } );

}
