// A line that grows longer than its room and so winds until it fills it: how a ribbon of coral lies
// over its mound.
//
// It starts as a small ring. New points come into it all along, neighbours hold on to one another,
// everything else keeps its distance, and what cannot grow outward folds.
import { type Rng, noise3 } from '../util/noise.ts';
import { gauss } from '../vegetation/grown/Axis.ts';

/** A closed line on a disc `round` metres across its half, its turns `apart` metres from one another; its points lie `step` metres apart. */
export function meander( round: number, apart: number, step: number, rng: Rng ): [ number, number ][] {

	const gap = 0.4 * apart, n = rng() * 50, rim = ( a: number ) => round * ( 1 + 0.16 * noise3( Math.cos( a ) * 1.4 + n, Math.sin( a ) * 1.4, 0 ) ), want = Math.PI * round * round / apart * 0.93;
	let line: [ number, number ][] = [];
	const first = Math.max( 0.9 * apart, 0.3 * round ), many = Math.ceil( 6.283 * first / gap );
	for ( let i = 0; i < many; i ++ ) line.push( [ first * Math.cos( i / many * 6.283 ) + 0.1 * gap * gauss( rng ), first * Math.sin( i / many * 6.283 ) + 0.1 * gap * gauss( rng ) ] );
	const key = ( i: number, j: number ) => ( i + 512 ) * 1024 + j + 512;
	for ( let round_ = 0, rest = 90; rest > 0 && round_ < 1400; round_ ++ ) {

		const grid = new Map<number, number[]>(), m = line.length;
		line.forEach( ( p, i ) => {

			const k = key( Math.floor( p[ 0 ] / apart ), Math.floor( p[ 1 ] / apart ) ), list = grid.get( k );
			if ( list ) list.push( i );
			else grid.set( k, [ i ] );

		} );
		line = line.map( ( p, i ): [ number, number ] => {

			const a = line[ ( i + m - 1 ) % m ], b = line[ ( i + 1 ) % m ];
			// (it straightens a little, and keeps its neighbours at their distance)
			let x = 0.22 * ( ( a[ 0 ] + b[ 0 ] ) / 2 - p[ 0 ] ), y = 0.22 * ( ( a[ 1 ] + b[ 1 ] ) / 2 - p[ 1 ] );
			for ( const q of [ a, b ] ) {

				const dx = q[ 0 ] - p[ 0 ], dy = q[ 1 ] - p[ 1 ], d = Math.hypot( dx, dy ) || 1e-9, w = 0.28 * ( d - gap ) / d;
				x += dx * w;
				y += dy * w;

			}
			const ci = Math.floor( p[ 0 ] / apart ), cj = Math.floor( p[ 1 ] / apart );
			for ( let di = - 1; di <= 1; di ++ ) for ( let dj = - 1; dj <= 1; dj ++ ) for ( const o of grid.get( key( ci + di, cj + dj ) ) ?? [] ) {

				const near = Math.min( ( o - i + m ) % m, ( i - o + m ) % m );
				if ( near < 3 ) continue;
				const q = line[ o ], dx = p[ 0 ] - q[ 0 ], dy = p[ 1 ] - q[ 1 ], d = Math.hypot( dx, dy ) || 1e-9;
				if ( d > apart ) continue;
				const w = 0.2 * ( apart - d ) / d;
				x += dx * w;
				y += dy * w;

			}
			const r = Math.hypot( p[ 0 ], p[ 1 ] ) || 1e-9, over = r - rim( Math.atan2( p[ 1 ], p[ 0 ] ) );
			if ( over > 0 ) {

				x -= 0.5 * over * p[ 0 ] / r;
				y -= 0.5 * over * p[ 1 ] / r;

			}
			const far = Math.hypot( x, y ), most = 0.25 * gap, k = far > most ? most / far : 1;
			return [ p[ 0 ] + x * k, p[ 1 ] + y * k ];

		} );
		let long = 0;
		for ( let i = 0; i < line.length; i ++ ) long += Math.hypot( line[ i ][ 0 ] - line[ ( i + 1 ) % line.length ][ 0 ], line[ i ][ 1 ] - line[ ( i + 1 ) % line.length ][ 1 ] );
		if ( long > want ) {

			rest --;
			continue;

		}
		const next: typeof line = [];
		line.forEach( ( p, i ) => {

			next.push( p );
			const q = line[ ( i + 1 ) % line.length ];
			if ( rng() < 0.022 || Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) > 1.7 * gap ) next.push( [ ( p[ 0 ] + q[ 0 ] ) / 2 + 0.05 * gap * gauss( rng ), ( p[ 1 ] + q[ 1 ] ) / 2 + 0.05 * gap * gauss( rng ) ] );

		} );
		line = next;

	}
	// its corners rounded, its points set evenly
	for ( let k = 0; k < 3; k ++ ) line = line.flatMap( ( p, i ): [ number, number ][] => {

		const q = line[ ( i + 1 ) % line.length ];
		return [ [ 0.75 * p[ 0 ] + 0.25 * q[ 0 ], 0.75 * p[ 1 ] + 0.25 * q[ 1 ] ], [ 0.25 * p[ 0 ] + 0.75 * q[ 0 ], 0.25 * p[ 1 ] + 0.75 * q[ 1 ] ] ];

	} );
	const out: typeof line = [];
	let owed = 0;
	line.forEach( ( p, i ) => {

		const q = line[ ( i + 1 ) % line.length ], d = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] );
		while ( owed < d ) {

			out.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * owed / d, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * owed / d ] );
			owed += step;

		}
		owed -= d;

	} );
	return out;

}
