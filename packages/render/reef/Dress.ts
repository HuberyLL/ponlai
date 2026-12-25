// What covers a colony's skin: cups packed over it, branchlets, septa, anything small that stands on
// it in thousands.
//
// Each stands on the way the skin faces, leaned toward the way the colony grows there, which is read
// from the skin itself: the numbers in a hull's `age` fall toward a branch's tip, so they fall the
// way it grows.
import type { Rng } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { type Colony, LIKE_SKIN } from './Colony.ts';
import { type Cup, addCup } from './Cups.ts';
import type { Hull, Spot } from './Hull.ts';
import { type Small, addSmall } from './Small.ts';

export interface Dress {
	/** what it is of: cups, or anything small, as the tufts of the down that grows on what is dead */
	cup?: Cup;
	small?: Small;
	/** how many different ones, and how close they stand, metres */
	kinds: number;
	room: number;
	/** how far they lean toward the way the skin grows, radians */
	lean: number;
	/** only where the skin's age lies between these, and faces up by more than this ( -1 all round ) */
	ages?: readonly [ number, number ];
	up?: number;
	/** their size on the youngest of the skin and on the oldest */
	size?: readonly [ number, number ];
	vary?: number;
}

/** A fine ridge that lies along the skin: how long, how wide, how high, and the radius of the wall it runs over, metres. */
export interface Fin { surface: string; long: number; wide: number; high: number; round: number }

/** One, lying along y on what faces x: half a grain of rice. */
export function addFin( mesh: GrownMesh, { surface, long, wide, high, round }: Fin, rng: Rng ): void {

	const out = mesh.surface( surface ), first = out.count, rows = 6, sides = 4, l = long / 2 * vary( rng, 0.25 ), w = wide / 2 * vary( rng, 0.15 ), h = high * vary( rng, 0.2 ), bow = 0.12 * l * gauss( rng );
	for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= sides; j ++ ) {

		const a = - 0.96 + 1.92 * i / rows, k = Math.sqrt( 1 - a * a ), b = 1.35 - 2.7 * j / sides, x = Math.cos( b ), z = Math.sin( b );
		out.vertex( [ h * k * x - 0.1 * high - ( a * l ) ** 2 / ( 2 * round ), a * l, w * k * z + bow * ( 1 - a * a ) ], unit( [ x / h * k, a / l + a * l / round * x / h * k, z / w * k ] ), 0, 0, [ LIKE_SKIN - 0.05 * x, 0.94 + 0.12 * x, 0, 0 ], 0, 0, 0 );

	}
	out.grid( first, rows, sides );

}

/** The way a number falls over the skin, at each of its points: a unit vector along the skin, or nothing where it is level. */
export function fallOf( hull: Hull, of: Float32Array ): Float32Array {

	const { first, next } = hull.neighbours, { position: p, normals: n } = hull, out = new Float32Array( p.length );
	for ( let i = 0; i < hull.count; i ++ ) {

		let x = 0, y = 0, z = 0;
		for ( let k = first[ i ]; k < first[ i + 1 ]; k ++ ) {

			const j = next[ k ], dx = p[ j * 3 ] - p[ i * 3 ], dy = p[ j * 3 + 1 ] - p[ i * 3 + 1 ], dz = p[ j * 3 + 2 ] - p[ i * 3 + 2 ], w = ( of[ i ] - of[ j ] ) / ( dx * dx + dy * dy + dz * dz + 1e-12 );
			x += dx * w;
			y += dy * w;
			z += dz * w;

		}
		const up = x * n[ i * 3 ] + y * n[ i * 3 + 1 ] + z * n[ i * 3 + 2 ];
		x -= up * n[ i * 3 ];
		y -= up * n[ i * 3 + 1 ];
		z -= up * n[ i * 3 + 2 ];
		const l = Math.hypot( x, y, z );
		if ( l < 1e-9 ) continue;
		out[ i * 3 ] = x / l;
		out[ i * 3 + 1 ] = y / l;
		out[ i * 3 + 2 ] = z / l;

	}
	return out;

}

/** How a part stands on a spot: along x off the skin, its upper side the way `toward` runs. */
export function stand( spot: Spot, toward: Readonly<Vec>, lean: number ): { x: Vec; y: Vec } {

	const has = Math.hypot( ...toward ) > 0.5, way = squareTo( has ? toward : [ 0.3, 1, 0.2 ], spot.n ), tilt = has ? lean : 0;
	const x = unit( [ spot.n[ 0 ] * Math.cos( tilt ) + way[ 0 ] * Math.sin( tilt ), spot.n[ 1 ] * Math.cos( tilt ) + way[ 1 ] * Math.sin( tilt ), spot.n[ 2 ] * Math.cos( tilt ) + way[ 2 ] * Math.sin( tilt ) ] );
	return { x, y: squareTo( along( way, spot.n, - 0.3 ), x ) };

}

/** Puts `kinds` on places of the skin, by what `on` says of each: its size, or 0 for none. */
export function putOn( colony: Colony, kinds: readonly number[], spots: readonly Spot[], fall: Float32Array | null, lean: number | ( ( spot: Spot ) => number ), on: ( spot: Spot ) => number, own: number, rng: Rng, turned = false, warmth = 0, age?: number ): void {

	for ( const s of spots ) {

		const size = on( s );
		if ( ! ( size > 0 ) ) continue;
		const toward: Vec = fall ? [ fall[ s.at * 3 ], fall[ s.at * 3 + 1 ], fall[ s.at * 3 + 2 ] ] : [ 0, 0, 0 ];
		let { x, y } = stand( s, toward, ( typeof lean === 'number' ? lean : lean( s ) ) + 0.12 * gauss( rng ) );
		if ( turned ) {

			const a = rng() * 6.283, z = cross( x, y );
			y = unit( along( [ y[ 0 ] * Math.cos( a ), y[ 1 ] * Math.cos( a ), y[ 2 ] * Math.cos( a ) ], z, Math.sin( a ) ) );

		}
		x = unit( [ x[ 0 ] + 0.07 * gauss( rng ), x[ 1 ] + 0.07 * gauss( rng ), x[ 2 ] + 0.07 * gauss( rng ) ] );
		colony.place( s.p, x, squareTo( y, x ), size, kinds[ Math.floor( rng() * kinds.length ) ], [ age ?? s.age, s.light * vary( rng, 0.06 ), warmth + 0.1 * gauss( rng ), own ] );

	}

}

export function dress( colony: Colony, hull: Hull, way: Float32Array | null, { cup, small, kinds, room, lean, ages = [ 0, 1 ], up = - 1.1, size = [ 1, 1 ], vary: v = 0.14 }: Dress, own: number, rng: Rng ): void {

	const part = cup ?? small;
	if ( ! part ) return;
	const n = hull.normals, numbers = colony.kindsOf( part, kinds, ( mesh: GrownMesh ) => cup ? addCup( mesh, cup, rng ) : small && addSmall( mesh, small, rng ) );
	const spots = hull.strew( rng, room, ( i ) => hull.age[ i ] >= ages[ 0 ] && hull.age[ i ] <= ages[ 1 ] && n[ i * 3 + 1 ] > up ? room : 0 );
	putOn( colony, numbers, spots, way, lean, ( s ) => mix( size[ 0 ], size[ 1 ], Math.min( 1, s.age / 0.6 ) ) * vary( rng, v ), own, rng, ! cup, 0, cup ? undefined : 0.5 );

}
