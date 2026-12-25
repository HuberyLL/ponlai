// A soft thing with arms: a disc on a short column, set with rings of tentacles. Sea anemones, the
// blue daisies on a reef's wall, coral polyps open at night.
//
// Every arm is a line of growth (vegetation/grown/Axis.ts) with a round section: how it leaves the
// disc, how it curls and how its end is shaped tells one kind from another.
import { type Rng, noise3, smoothstep } from '../util/noise.ts';
import { type Bend, type Vec, along, cross, gauss, growAxis, mix, unit, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, type SurfaceMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { LIKE_SKIN } from './Colony.ts';
import { type Vase, addVase } from './Vase.ts';

/** One arm's shape. */
export interface Arm {
	/** metres: its length, and its radius at the foot and near the tip */
	length: Span;
	thick: readonly [ number, number ];
	bend: Bend;
	/** how much older than its body its foot is, and how much younger its tip */
	foot: number;
	tip: number;
	/** its end swells to a bead: that one's radius against the arm's */
	bead?: number;
	/** bands along it: how many, how much older ( or, below 0, younger ) they are, and what share of the arm they take */
	bands?: { count: number; age: number; share: number };
}

/** Arms side by side in a ring. */
export interface ArmRing extends Arm {
	/** how far out on the disc they stand, 0 to 1, and how many */
	at: number;
	count: number;
	/** how far they lean out from the disc's axis, radians */
	out: Span;
}

export interface Arms {
	/** the surfaces of the disc and its column, and of the arms */
	body: string;
	arms: string;
	/** metres: the disc's radius and how high it stands; how far its middle bulges ( or, below 0, sinks ), as a share of its radius */
	radius: Span;
	column: number;
	dome: number;
	/** its rim's waves: how many, and how high, as a share of its radius; ridges that run out over it, and rings round it */
	wave?: { count: number; high: number };
	ridges?: { count: number; high: number };
	rings: ArmRing[];
	/** the soft tube it stands in and can draw back into */
	sheath?: Vase;
	/** the disc's grid, the arms' steps and sides */
	rows: number;
	sides: number;
	steps: number;
	round: number;
	vary: number;
}

/** One, standing along x. */
export function addArms( mesh: GrownMesh, a: Arms, rng: Rng, size = 1 ): void {

	const R = mix( a.radius[ 0 ], a.radius[ 1 ], rng() ) * size, high = a.column * size, n = rng() * 50, own = rng(), light = vary( rng, 0.08 ), body = mesh.surface( a.body ), first = body.count, wave = rng() * 6.283;
	/** the disc's height over its foot, at a share of its radius and an angle */
	const top = ( q: number, w: number ) => high + R * ( a.dome * ( 1 - q * q ) + ( a.wave ? a.wave.high * q * q * ( Math.sin( a.wave.count * w + wave ) + 0.6 * Math.sin( 2.6 * a.wave.count * w + 2 * wave ) ) : 0 ) );
	const edge = ( w: number ) => 1 + 0.07 * noise3( 2 * Math.cos( w ) + n, 2 * Math.sin( w ), 0 ), points: Vec[] = [], tones: [ number, number ][] = [], side = 5, rows = side + a.rows;
	for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= a.sides; j ++ ) {

		const w = ( j % a.sides ) / a.sides * 6.283, e = edge( w ) * R;
		if ( i < side ) {

			// up the column and out under the rim
			const u = i / side, r = e * ( 0.62 - 0.12 * Math.sin( u * 3.1 ) + 0.3 * u ** 3 );
			points.push( [ mix( - 0.12 * R, top( 1, w ) - 0.1 * R, u ), r * Math.cos( w ), r * Math.sin( w ) ] );
			tones.push( [ LIKE_SKIN + 0.2 * ( 1 - u ), light * mix( 0.7, 0.95, u ) ] );

		} else {

			const q = 1 - ( i - side ) / a.rows, ridge = a.ridges ? a.ridges.high * R * ( Math.cos( w * a.ridges.count ) + 0.45 * Math.cos( w * a.ridges.count / 2 + 0.4 ) * smoothstep( 0.1, 0.4, q ) ) * Math.min( 1, q * 3 ) * ( 1 - 0.4 * q ) : 0;
			points.push( [ top( q, w ) - 0.05 * R * q ** 8 + ridge - 0.12 * R * Math.exp( - ( ( q / 0.12 ) ** 2 ) ), e * q * Math.cos( w ), e * q * Math.sin( w ) ] );
			tones.push( [ LIKE_SKIN + 0.1 * ( 1 - q ) - 0.1 * q ** 6 + ( a.ridges ? - 0.06 * Math.cos( w * a.ridges.count ) : 0 ) + 0.25 * Math.exp( - ( ( q / 0.1 ) ** 2 ) ), light ] );

		}

	}
	const normals = gridNormals( points, rows, a.sides, true );
	points.forEach( ( p, k ) => body.vertex( p, normals[ k ], ( k % ( a.sides + 1 ) ) / a.sides, Math.floor( k / ( a.sides + 1 ) ) / rows, [ tones[ k ][ 0 ], tones[ k ][ 1 ], 0, own ], p[ 0 ], 0.1, 0 ) );
	body.grid( first, rows, a.sides );
	if ( a.sheath ) addVase( mesh, a.sheath, rng, size );
	const arms = mesh.surface( a.arms );
	for ( const ring of a.rings ) for ( let k = 0; k < ring.count; k ++ ) {

		const w = ( k + 0.32 * gauss( rng ) ) / ring.count * 6.283, q = Math.min( 0.99, Math.max( 0, ring.at + 0.045 * gauss( rng ) ) ), out: Vec = [ 0, Math.cos( w ), Math.sin( w ) ], lean = mix( ring.out[ 0 ], ring.out[ 1 ], rng() ) + a.vary * gauss( rng );
		const foot: Vec = [ top( q, w ) - 0.02 * R, out[ 1 ] * q * R * edge( w ), out[ 2 ] * q * R * edge( w ) ], toward: Vec = [ Math.cos( lean ), out[ 1 ] * Math.sin( lean ) + 0.3 * a.vary * gauss( rng ), out[ 2 ] * Math.sin( lean ) + 0.3 * a.vary * gauss( rng ) ];
		addArm( arms, ring, foot, toward, [ Math.sin( lean ), - out[ 1 ] * Math.cos( lean ), - out[ 2 ] * Math.cos( lean ) ], size * vary( rng, a.vary * 0.5 ), a.steps, a.round, light * vary( rng, 0.06 ), own, high, rng );

	}

}

/** One arm: from its foot the way `toward`, its face the way `face`; `reach`: how far its foot is from the root, metres. */
export function addArm( arms: SurfaceMesh, a: Arm, foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, size: number, steps: number, round: number, light: number, own: number, reach: number, rng: Rng ): void {

	const long = mix( a.length[ 0 ], a.length[ 1 ], rng() ) * size, axis = growAxis( foot, toward, face, long, steps, a.bend, rng ), [ r0, r1 ] = a.thick.map( ( t ) => t * size * vary( rng, 0.08 ) ), start = arms.count, phase = rng(), rows = steps + 2;
	for ( let i = 0; i <= rows; i ++ ) {

		const s = Math.min( i, steps ), u = s / steps, m = cross( axis.t[ s ], axis.n[ s ] ), bead = a.bead ? 1 + ( a.bead - 1 ) * Math.exp( - ( ( ( 1 - u ) * long / ( r1 * a.bead * 1.3 ) - 0.8 ) ** 2 ) ) : 1;
		const cap = i - steps, r = mix( r0, r1, u ** 0.8 ) * bead * ( cap <= 0 ? 1 : cap === 1 ? 0.66 : 0 ), p = along( axis.p[ s ], axis.t[ s ], cap <= 0 ? 0 : r1 * bead * ( cap === 1 ? 0.7 : 0.95 ) );
		const band = a.bands ? a.bands.age * Math.max( 0, Math.min( 1, 0.5 + 3 * ( Math.sin( 6.283 * ( a.bands.count * u + phase ) ) - Math.cos( Math.PI * a.bands.share ) ) ) ) : 0;
		for ( let j = 0; j <= round; j ++ ) {

			const g = ( j % round ) / round * 6.283, c = Math.cos( g ), z = Math.sin( g ), way: Vec = [ axis.n[ s ][ 0 ] * c + m[ 0 ] * z, axis.n[ s ][ 1 ] * c + m[ 1 ] * z, axis.n[ s ][ 2 ] * c + m[ 2 ] * z ], tilt = cap <= 0 ? 0 : cap === 1 ? 0.75 : 1;
			arms.vertex( along( p, way, r ), unit( along( [ way[ 0 ] * ( 1 - tilt ), way[ 1 ] * ( 1 - tilt ), way[ 2 ] * ( 1 - tilt ) ], axis.t[ s ], tilt ) ), j / round, u, [ Math.max( 0, LIKE_SKIN + mix( a.foot, - a.tip, u ** 1.3 ) + band ), light * mix( 0.78, 1.06, u ), 0, own ], reach + u * long, u, phase );

		}

	}
	arms.grid( start, rows, round );

}
