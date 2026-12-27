// Window glass from before it was floated on tin: blown, cut open and laid flat while it was hot, or spun
// out into a disc.
//
// Such a pane is clear, and never quite even. It has slow waves, drawn out one way, and small bubbles drawn
// out with them. One sees neither in the glass itself but in what it mirrors, whose straight lines run in
// bows, and in what stands behind it.
//
// It lies like a slab, along x and z, its back at 0 and its face toward y.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, gauss, mix } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';

export interface Pane {
	surface: string;
	thick: number;
	/** its waves, the broad ones and the fine: how far it is from one to the next, how many times as far they run, how high they are, metres */
	waves: ReadonlyArray<{ apart: number; long: number; high: number }>;
	/** its bubbles: how many a square metre, how long, metres, and how many times as long as thick */
	bubbles: { per: number; long: Span; slim: number };
	/** how far in from its rim a cloth does not reach, metres */
	rim: number;
	/** metres between two points of its mesh */
	fine: number;
}

/** `wide` along x and `high` along z, metres. */
export function growPane( mesh: GrownMesh, n: Pane, wide: number, high: number, seed: number ): void {

	const rng = mulberry32( seed ), own = rng() * 200, way = 0.12 * gauss( rng ) + ( rng() < 0.5 ? 0 : Math.PI / 2 ), c = Math.cos( way ), s = Math.sin( way ), id = rng(), out = mesh.surface( n.surface );
	const swell = ( x: number, z: number, side: number ) => n.waves.reduce( ( sum, w, i ) => sum + w.high * noise3( ( x * c + z * s ) / w.apart + own, ( z * c - x * s ) / ( w.apart * w.long ), 3.7 * i + side ), 0 );
	const columns = Math.max( 2, Math.round( wide / n.fine ) ), rows = Math.max( 2, Math.round( high / n.fine ) ), e = n.fine / 2, firsts: number[] = [];
	for ( const up of [ 1, - 1 ] ) {

		const side = up > 0 ? 0 : 19, first = out.count;
		firsts.push( first );
		for ( let j = 0; j <= rows; j ++ ) for ( let i = 0; i <= columns; i ++ ) {

			// (the back is written from the other side, so that it faces away)
			const x = up * ( i / columns - 0.5 ) * wide, z = ( 0.5 - j / rows ) * high, l = Math.hypot( 1, ( swell( x + e, z, side ) - swell( x - e, z, side ) ) / n.fine, ( swell( x, z + e, side ) - swell( x, z - e, side ) ) / n.fine );
			const near = Math.min( wide / 2 - Math.abs( x ), high / 2 - Math.abs( z ) );
			out.vertex( [ x, ( up > 0 ? n.thick : 0 ) + swell( x, z, side ), z ], [ ( swell( x - e, z, side ) - swell( x + e, z, side ) ) / n.fine / l, up / l, ( swell( x, z - e, side ) - swell( x, z + e, side ) ) / n.fine / l ], x, z, [ 1 - smoothstep( 0, n.rim, near + 0.3 * n.rim * noise3( x / n.rim + own, z / n.rim, 4.4 ) ), 1, 0, id ], 0, 0, id );

		}
		out.grid( first, rows, columns );

	}
	// the cut edges
	const m = columns + 1, corner = ( up: number, i: number, j: number ) => firsts[ up ] + ( up ? columns - i : i ) + j * m, edge = ( count: number, at: ( k: number ) => readonly [ number, number ], look: Vec ) => {

		const first = out.count;
		for ( const up of [ 0, 1 ] ) for ( let k = 0; k <= count; k ++ ) {

			const p = corner( up, ...at( k ) ) * 3, [ x, y, z ] = [ 0, 1, 2 ].map( ( e ) => out.position.get( p + e ) );
			out.vertex( [ x, y, z ], look, x, z, [ 1, 1, 0, id ], 0, 0, id );

		}
		out.grid( first, 1, count );

	};
	edge( columns, ( k ) => [ columns - k, 0 ], [ 0, 0, 1 ] );
	edge( columns, ( k ) => [ k, rows ], [ 0, 0, - 1 ] );
	edge( rows, ( k ) => [ columns, rows - k ], [ 1, 0, 0 ] );
	edge( rows, ( k ) => [ 0, k ], [ - 1, 0, 0 ] );
	// the bubbles: hollows in it, so they face inward
	const R = 8, A = 10;
	for ( let k = Math.round( n.bubbles.per * wide * high * ( 0.6 + 0.8 * rng() ) ); k > 0; k -- ) {

		const long = mix( ...n.bubbles.long, rng() ** 3 ) / 2, thick = Math.min( 0.36 * n.thick, long / n.bubbles.slim ), x = ( rng() - 0.5 ) * wide, z = ( rng() - 0.5 ) * high, first = out.count;
		for ( let j = 0; j <= R; j ++ ) for ( let i = 0; i <= A; i ++ ) {

			const a = i / A * 2 * Math.PI, b = j / R * Math.PI, p = Math.cos( b ), q = Math.sin( b ) * Math.cos( a ), r = Math.sin( b ) * Math.sin( a ), u: Vec = [ q / thick, r / thick, p / long ], l = Math.hypot( ...u ), look = ( f: number, g: number, h: number ): Vec => [ c * f - s * h, g, s * f + c * h ], at = look( thick * q, thick * r, long * p );
			out.vertex( [ x + at[ 0 ], n.thick / 2 + at[ 1 ], z + at[ 2 ] ], look( - u[ 0 ] / l, - u[ 1 ] / l, - u[ 2 ] / l ), x, z, [ 0, 1, 0, id ], 0, 0, id );

		}
		out.grid( first, R, A );

	}

}
