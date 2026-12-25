// Branches drawn as round tubes, for what is too fine or too long for the grid that the stout corals'
// skins are drawn on: a sea fan's twigs, a lacy bush, a whip. Polyps stand along them.
import { type Rng, noise3 } from '../util/noise.ts';
import { type Axis, type Vec, along, axisThrough, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Colony, LIKE_SKIN } from './Colony.ts';
import { type Small, addSmall } from './Small.ts';

/** A branch as a line of points, each with its radius, its age and how far it is from the root, metres. */
export interface Strand { points: Vec[]; radii: number[]; ages: number[]; reach: number[]; light: number }

/** What stands along branches. */
export interface Along {
	small: Small;
	kinds: number;
	/** how close, metres, on branches no thicker than `upTo`, and not nearer their ends than `from` nor further than `near`, metres */
	room: number;
	upTo: number;
	near?: number;
	from?: number;
	size: Span;
	/** how far they lean to the branch's tip, radians */
	lean: number;
	/** all in one plane, to either hand: a fan's */
	flat?: boolean;
	/** how much older than the branch they are */
	older?: number;
}

/** Draws one, its end round; `rough`: its unevenness, over how many metres and by what share of its radius. Returns the line it was drawn along. */
export function addStrand( colony: Colony, surface: string, { points, radii, ages, reach, light }: Strand, high: number, rough: { over: number; share: number }, own: number, n: number ): Axis {

	const out = colony.mesh.surface( surface ), axis = axisThrough( points, [ 0, 0, 1 ] ), sides = Math.max( 6, Math.min( 32, Math.round( 6.283 * Math.max( ...radii ) / 0.0022 ) ) ), first = out.count, { steps } = axis, caps = 3;
	for ( let i = 0; i <= steps + caps; i ++ ) {

		const k = Math.min( i, steps ), end = Math.max( 0, i - steps ) / caps * 1.5708, m = cross( axis.t[ k ], axis.n[ k ] ), [ x, y, z ] = axis.p[ k ], r0 = radii[ k ], centre = along( axis.p[ k ], axis.t[ k ], r0 * Math.sin( end ) );
		for ( let j = 0; j <= sides; j ++ ) {

			const a = ( j % sides ) / sides * 6.283185, c = Math.cos( a ), s = Math.sin( a ), way: Vec = [ axis.n[ k ][ 0 ] * c + m[ 0 ] * s, axis.n[ k ][ 1 ] * c + m[ 1 ] * s, axis.n[ k ][ 2 ] * c + m[ 2 ] * s ];
			const lump = noise3( ( x + way[ 0 ] * r0 ) / rough.over + n, ( y + way[ 1 ] * r0 ) / rough.over, ( z + way[ 2 ] * r0 ) / rough.over ), r = r0 * ( 1 + rough.share * lump ) * Math.cos( end );
			out.vertex( along( centre, way, r ), unit( along( [ way[ 0 ] * Math.cos( end ), way[ 1 ] * Math.cos( end ), way[ 2 ] * Math.cos( end ) ], axis.t[ k ], Math.sin( end ) ) ), j / sides, k / steps, [ Math.max( 0, ages[ k ] + 0.07 * lump ), light * ( 1 + 0.12 * lump ), 0, own ], reach[ k ], Math.min( 1, reach[ k ] / high ), 0 );

		}

	}
	out.grid( first, steps + caps, sides );
	return axis;

}

/** Sets out what stands along a branch. */
export function setAlong( colony: Colony, t: Along, { radii, ages, reach, light }: Strand, axis: Axis, own: number, rng: Rng ): void {

	const kinds = colony.kindsOf( t.small, t.kinds, ( mesh ) => addSmall( mesh, t.small, rng ) ), { steps } = axis, left = new Array<number>( steps + 1 ).fill( 0 );
	for ( let i = steps - 1; i >= 0; i -- ) left[ i ] = left[ i + 1 ] + Math.hypot( axis.p[ i + 1 ][ 0 ] - axis.p[ i ][ 0 ], axis.p[ i + 1 ][ 1 ] - axis.p[ i ][ 1 ], axis.p[ i + 1 ][ 2 ] - axis.p[ i ][ 2 ] );
	let owed = rng(), spin = rng() * 6.283;
	for ( let i = 0; i < steps; i ++ ) {

		const long = left[ i ] - left[ i + 1 ], r = ( radii[ i ] + radii[ i + 1 ] ) / 2, many = Math.max( 1, 6.283 * r / t.room ) / t.room * long, m = cross( axis.t[ i ], axis.n[ i ] );
		for ( owed += many; owed >= 1; owed -- ) {

			const f = rng(), tip = left[ i ] - f * long;
			spin += 2.39996 + 0.4 * gauss( rng );
			if ( r > t.upTo * ( 0.75 + 0.5 * rng() ) || tip > ( t.near ?? 1e9 ) * ( 0.8 + 0.4 * rng() ) || tip < ( t.from ?? 0 ) ) continue;
			const a = t.flat ? ( rng() < 0.5 ? 1.5708 : - 1.5708 ) + 0.75 * gauss( rng ) : spin, c = Math.cos( a ), s = Math.sin( a ), off: Vec = [ axis.n[ i ][ 0 ] * c + m[ 0 ] * s, axis.n[ i ][ 1 ] * c + m[ 1 ] * s, axis.n[ i ][ 2 ] * c + m[ 2 ] * s ];
			const lean = t.lean + 0.18 * gauss( rng ), x = unit( along( [ off[ 0 ] * Math.cos( lean ), off[ 1 ] * Math.cos( lean ), off[ 2 ] * Math.cos( lean ) ], axis.t[ i ], Math.sin( lean ) ) );
			colony.place( along( along( axis.p[ i ], axis.t[ i ], f * long ), off, 0.85 * r ), x, squareTo( axis.t[ i ], x ), mix( t.size[ 0 ], t.size[ 1 ], rng() ), kinds[ Math.floor( rng() * kinds.length ) ], [ Math.max( 0, Math.min( 0.72, mix( LIKE_SKIN, ages[ i ], 0.6 ) + ( t.older ?? 0 ) + 0.05 * gauss( rng ) ) ), light * vary( rng, 0.08 ), 0.15 * gauss( rng ), own ], mix( reach[ i ], reach[ i + 1 ], f ), 0 );

		}

	}

}
