// Noises that repeat: for a sheet that is laid again and again, and for what runs round a stem.

/** The distances to the nearest and the second nearest of points strewn one a cell, and the nearest's number. */
export function cells( x: number, y: number, seed: number, out: [ number, number, number ] ): void {

	const xi = Math.floor( x ), yi = Math.floor( y );
	let a = 9, b = 9, id = 0;
	for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) {

		let h = Math.imul( xi + i, 0x27d4eb2d ) ^ Math.imul( yi + j, 0x165667b1 ) ^ Math.imul( seed, 0x9E3779B1 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
		h ^= h >>> 13;
		const px = ( h & 0xffff ) / 65536, py = ( ( h >>> 16 ) & 0xffff ) / 65536, d = Math.hypot( xi + i + px - x, yi + j + py - y );
		if ( d < a ) {

			b = a;
			a = d;
			id = ( ( Math.imul( h, 0x2545F491 ) >>> 8 ) & 0xffff ) / 65536;

		} else if ( d < b ) b = d;

	}
	out[ 0 ] = a;
	out[ 1 ] = b;
	out[ 2 ] = id;

}

/** The same for a tile of `nx` by `ny` cells that repeats. */
export function tiledCells( x: number, y: number, nx: number, ny: number, seed: number, out: number[] ): void {

	const xi = Math.floor( x ), yi = Math.floor( y );
	let a = 9, b = 9, id = 0, dx = 0, dy = 0;
	for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) {

		const cx = ( ( xi + i ) % nx + nx ) % nx, cy = ( ( yi + j ) % ny + ny ) % ny;
		let h = Math.imul( cx + 1, 0x27d4eb2d ) ^ Math.imul( cy + 1, 0x165667b1 ) ^ Math.imul( seed + 1, 0x9E3779B1 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
		h ^= h >>> 13;
		const px = ( h & 0xffff ) / 65536, py = ( ( h >>> 16 ) & 0xffff ) / 65536, d = Math.hypot( xi + i + px - x, yi + j + py - y );
		if ( d < a ) {

			b = a;
			a = d;
			id = ( ( Math.imul( h, 0x2545F491 ) >>> 8 ) & 0xffff ) / 65536;
			dx = x - xi - i - px;
			dy = y - yi - j - py;

		} else if ( d < b ) b = d;

	}
	out[ 0 ] = a;
	out[ 1 ] = b;
	out[ 2 ] = id;
	out[ 3 ] = dx;
	out[ 4 ] = dy;

}

// The ways a corner's gradient can point. ( Looked up: to work out eight sines and cosines a point was most of
// what painting a sheet took. )
const COS = new Float64Array( 65536 ), SIN = new Float64Array( 65536 );
for ( let k = 0; k < 65536; k ++ ) {

	const a = k / 65536 * 6.283185;
	COS[ k ] = Math.cos( a );
	SIN[ k ] = Math.sin( a );

}

/** Gradient noise that repeats after `period` cells both ways. */
export function tiled( x: number, y: number, period: number, seed: number ): number {

	const xi = Math.floor( x ), yi = Math.floor( y ), fx = x - xi, fy = y - yi;
	const at = ( i: number, j: number ) => {

		const cx = ( ( xi + i ) % period + period ) % period, cy = ( ( yi + j ) % period + period ) % period;
		let h = Math.imul( cx + 1, 0x27d4eb2d ) ^ Math.imul( cy + 1, 0x165667b1 ) ^ Math.imul( seed + 1, 0x9E3779B1 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
		h ^= h >>> 13;
		const k = h & 0xffff;
		return COS[ k ] * ( fx - i ) + SIN[ k ] * ( fy - j );

	};
	const u = fx * fx * fx * ( fx * ( fx * 6 - 15 ) + 10 ), v = fy * fy * fy * ( fy * ( fy * 6 - 15 ) + 10 );
	const a = at( 0, 0 ), b = at( 1, 0 ), c = at( 0, 1 ), d = at( 1, 1 );
	return 1.4 * ( ( a + ( b - a ) * u ) * ( 1 - v ) + ( c + ( d - c ) * u ) * v );

}

export function tiledFbm( x: number, y: number, period: number, octaves: number, seed: number ): number {

	let sum = 0, amp = 0.5;
	for ( let o = 0; o < octaves; o ++ ) {

		sum += amp * tiled( x * 2 ** o, y * 2 ** o, period * 2 ** o, seed + o * 13 );
		amp *= 0.5;

	}
	return sum;

}

/** Noise of `nx` by `ny` cells over the unit tile, repeating. */
export function stretched( x: number, y: number, nx: number, ny: number, seed: number ): number {

	const X = x * nx, Y = y * ny, xi = Math.floor( X ), yi = Math.floor( Y ), fx = X - xi, fy = Y - yi;
	const at = ( i: number, j: number ) => {

		const cx = ( ( xi + i ) % nx + nx ) % nx, cy = ( ( yi + j ) % ny + ny ) % ny;
		let h = Math.imul( cx + 1, 0x27d4eb2d ) ^ Math.imul( cy + 1, 0x165667b1 ) ^ Math.imul( seed + 1, 0x9E3779B1 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
		h ^= h >>> 13;
		const k = h & 0xffff;
		return COS[ k ] * ( fx - i ) + SIN[ k ] * ( fy - j );

	};
	const u = fx * fx * ( 3 - 2 * fx ), v = fy * fy * ( 3 - 2 * fy ), a = at( 0, 0 ), b = at( 1, 0 ), c = at( 0, 1 ), d = at( 1, 1 );
	return 1.4 * ( ( a + ( b - a ) * u ) * ( 1 - v ) + ( c + ( d - c ) * u ) * v );

}
