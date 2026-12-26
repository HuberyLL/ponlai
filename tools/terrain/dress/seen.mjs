// What of a land its cameras see, as boxes that are the smaller the nearer they are: only those are grown.
//
// A box is a cube ( or a square of ground ) of a tree over the world: level 0 has the smallest, each next
// level's are twice as wide. A camera's rays walk through the shape, and the boxes that they pass its face
// in are the seen ones. The face as it is grown lies up to `deep` metres behind the shape's, where blocks
// have come off, so a ray walks on that far.

/** The tree: `per` cells to a box, the finest cell `least` metres, and a cell no wider than `k` metres for each metre from the nearest eye. */
export class Tree {

	constructor( eyes, { per, least, levels, k } ) {

		this.eyes = eyes;
		this.per = per;
		this.least = least;
		this.levels = levels;
		this.k = k;

	}

	cell( l ) {

		return this.least * 2 ** l;

	}

	/** how far a ball is from the nearest eye */
	away( x, y, z, r ) {

		let d = Infinity;
		for ( const [ a, b, c ] of this.eyes ) d = Math.min( d, Math.hypot( x - a, y - b, z - c ) );
		return Math.max( 0, d - r );

	}

	/** The box that holds a place: its level and its number along x, y and z. */
	cube( x, y, z ) {

		for ( let l = this.levels - 1; ; l -- ) {

			const side = this.per * this.cell( l ), i = Math.floor( x / side ), j = Math.floor( y / side ), q = Math.floor( z / side );
			if ( l === 0 || this.away( ( i + 0.5 ) * side, ( j + 0.5 ) * side, ( q + 0.5 ) * side, side * 0.87 ) >= this.cell( l - 1 ) / this.k ) return [ l, i, j, q ];

		}

	}

	/** The same for a square of ground, whose height `at` gives. */
	square( x, z, at ) {

		for ( let l = this.levels - 1; ; l -- ) {

			const side = this.per * this.cell( l ), i = Math.floor( x / side ), q = Math.floor( z / side ), u = ( i + 0.5 ) * side, v = ( q + 0.5 ) * side;
			if ( l === 0 || this.away( u, at( u, v ), v, side * 0.75 ) >= this.cell( l - 1 ) / this.k ) return [ l, i, q ];

		}

	}

}

/** The way of the ray through a point of a view, `u` and `v` from -1 to 1 across and up its picture. */
export function rayOf( { eye, target, fov }, aspect = 16 / 9 ) {

	const unit = ( v ) => { const l = Math.hypot( ...v ); return v.map( ( a ) => a / l ); }, f = unit( target.map( ( t, a ) => t - eye[ a ] ) ), r = unit( [ - f[ 2 ], 0, f[ 0 ] ] ), up = [ r[ 1 ] * f[ 2 ] - r[ 2 ] * f[ 1 ], r[ 2 ] * f[ 0 ] - r[ 0 ] * f[ 2 ], r[ 0 ] * f[ 1 ] - r[ 1 ] * f[ 0 ] ], t = Math.tan( fov * Math.PI / 360 );
	return ( u, v ) => unit( f.map( ( a, c ) => a + r[ c ] * u * t * aspect + up[ c ] * v * t ) );

}

/** how far a ray goes on at least from one place to the next, metres, where it is `t` metres long */
export const stride = ( t ) => 0.12 + 0.002 * t;

/** Walks rows `from` to `to` of a view's `w` x `h` rays and tells `met` each place near the face: x, y, z, how far outside it lies and which ray it is. A ray ends where the land does that is known. */
export function look( body, view, { w, h, from, to, area, deep }, met ) {

	const ray = rayOf( view ), [ X, Y, Z ] = view.eye;
	for ( let b = from; b < to; b ++ ) for ( let a = 0; a < w; a ++ ) {

		// (a little past the picture's edges, whose boxes else would lack a corner)
		const [ dx, dy, dz ] = ray( ( ( a + 0.5 ) / w * 2 - 1 ) * 1.03, ( 1 - ( b + 0.5 ) / h * 2 ) * 1.03 );
		for ( let t = 0.3; ; ) {

			const x = X + dx * t, y = Y + dy * t, z = Z + dz * t;
			if ( x < area.x0 || z < area.z0 || x > area.x1 || z > area.z1 || ( y > area.top && dy >= 0 ) ) break;
			// (from high over the land straight down to where it may begin)
			if ( y > area.top ) { t += ( y - area.top ) / - dy + 0.1; continue; }
			const d = body( x, y, z );
			if ( d < 0.6 ) met( x, y, z, d, b * w + a );
			if ( d < - deep ) break;
			t += Math.max( stride( t ), d > 0 ? 0.7 * d : 0.3 );

		}

	}

}
