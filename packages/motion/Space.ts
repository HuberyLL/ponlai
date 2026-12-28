import type { BodyPlace } from './Performer.ts';
import { from, mul, normalize, seenFrom, turn, type Floats } from './quat.ts';

// A body's own space in the world: up from the ground under it, ahead (+z) the way it faces, its left +x, and leaning as
// the ground does under a body that is down on it. Lengths in it are in legs, and the world's in m.

export class Space {

	readonly place: BodyPlace = { x: 0, z: 0, turn: 0 };
	/** the ground under the body (m) */
	height = 0;
	/** how the ground rises ahead of the body and to its left (m a metre), as far as the body is down
	 * on it: a body on its feet stands upright, one that sits or lies leans as the ground does, about
	 * the place's point on it, its pose and all */
	readonly tilt = new Float64Array( 2 );
	/** the turn that is, from upright and facing as it does */
	readonly leans = Float64Array.of( 0, 0, 0, 1 );
	/** its turn in the world, and the way up in the world as seen from it */
	readonly turned = Float64Array.of( 0, 0, 0, 1 );
	readonly up = Float64Array.of( 0, 1, 0 );
	/** the length of its leg (m) */
	leg = 1;

	set( { x, z, turn: way }: Readonly<BodyPlace>, height: number, ahead: number, left: number, leg: number ): void {

		const { place, tilt, leans, turned } = this, a = - Math.atan( ahead ) / 2, b = Math.atan( left ) / 2;
		place.x = x;
		place.z = z;
		place.turn = way;
		this.height = height;
		tilt[ 0 ] = ahead;
		tilt[ 1 ] = left;
		this.leg = leg;
		_v[ 0 ] = _v[ 2 ] = 0;
		_v[ 1 ] = 1;
		turned[ 0 ] = turned[ 2 ] = 0;
		turned[ 1 ] = Math.sin( way / 2 );
		turned[ 3 ] = Math.cos( way / 2 );
		leans[ 0 ] = Math.sin( a ), leans[ 1 ] = leans[ 2 ] = 0, leans[ 3 ] = Math.cos( a );
		_q[ 0 ] = _q[ 1 ] = 0, _q[ 2 ] = Math.sin( b ), _q[ 3 ] = Math.cos( b );
		mul( leans, 0, leans, 0, _q, 0 );
		mul( turned, 0, turned, 0, leans, 0 );
		seenFrom( this.up, 0, turned, 0, _v, 0 );

	}

	/** A point of it in the world. */
	outOf( out: Floats, o: number, p: ArrayLike<number>, i: number ): void {

		const { place, height, turned, leg } = this;
		turn( _v, 0, turned, 0, p, i );
		out[ o ] = place.x + _v[ 0 ] * leg;
		out[ o + 1 ] = height + _v[ 1 ] * leg;
		out[ o + 2 ] = place.z + _v[ 2 ] * leg;

	}

	/** A point of the world as seen from it. */
	into( out: Floats, o: number, p: ArrayLike<number>, i: number ): void {

		const { place, height, turned, leg } = this;
		_v[ 0 ] = ( p[ i ] - place.x ) / leg;
		_v[ 1 ] = ( p[ i + 1 ] - height ) / leg;
		_v[ 2 ] = ( p[ i + 2 ] - place.z ) / leg;
		seenFrom( out, o, turned, 0, _v, 0 );

	}

	/** The same of a turn. */
	turnOut( out: Floats, o: number, q: ArrayLike<number>, i: number ): void {

		mul( out, o, this.turned, 0, q, i );
		normalize( out, o );

	}

	turnInto( out: Floats, o: number, q: ArrayLike<number>, i: number ): void {

		from( out, o, this.turned, 0, q, i );
		normalize( out, o );

	}

}

const _v = new Float64Array( 3 ), _q = new Float64Array( 4 );
