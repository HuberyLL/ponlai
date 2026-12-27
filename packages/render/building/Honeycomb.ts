// One niche of a honeycomb vault ( plan/Combs.ts ): two hollow facets that rise from its back and meet in a fold
// down its middle, the arches of its front, and over each of them the flat piece that fills it up to the level
// of the next tier, so that between two niches a leg hangs down.
//
// It is smooth plaster, or tile: then a line runs along every edge and a flower stands in each facet, and what
// is seen of it is colour alone. All of it is one sheet, seen from below and from in front.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, cross, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Point } from '../making/Drawing.ts';
import type { CombCell } from './plan/Combs.ts';

/** A colour and how rough it is; `gone`: how much of its glaze is not there, 1 for plaster. */
export interface Tinge { colour: readonly [ number, number, number ]; rough: number; gone: number }
export interface Honeycomb {
	surface: string;
	/** metres between two points of its mesh */
	fine: number;
	/** the facets, by tiers in turn; the flat pieces over the arches; the lines along the edges, so broad; what grows in the facets */
	facet: readonly Tinge[];
	flat: Tinge;
	line?: { of: Tinge; wide: number };
	flower?: Tinge;
	/** how uneven a hand has left it, metres */
	uneven: number;
}

/** How high a facet is, so far of its way from the back to the front: steep first, not yet level at its end. */
const rises = ( u: number ) => { const k = 0.8; return Math.sqrt( Math.max( 0, 1 - ( 1 - k * u ) ** 2 ) ) / Math.sqrt( 1 - ( 1 - k ) ** 2 ); };

/** Grows a niche. Its corners lie in x and z, y is up; `from`: the place, on the same level as its foot, that its faces look at: the middle of the room for a vault, far out for what grows out of a wall. */
export function growCell( mesh: GrownMesh, n: Honeycomb, { as, corners, high, half, tier }: Pick<CombCell, 'as' | 'corners' | 'high' | 'half' | 'tier'>, from: readonly [ number, number, number ], seed: number ): void {

	const out = mesh.surface( n.surface ), rng = mulberry32( seed ), own = rng() * 200, facet = n.facet[ tier % n.facet.length ], tone = 0.94 + 0.12 * rng(), V = ( [ x, z ]: Point, y: number ): Vec => [ x, y, z ], mix = ( a: Point, b: Point, t: number ): Point => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ];
	/** a patch over two shares, each from 0 to 1, with what is seen at a place of it: how far, in metres, from its edges and where in it */
	const patch = ( at: ( s: number, t: number ) => Vec, long: number, wide: number, ground: Tinge, edges: ( s: number, t: number ) => number, flower = 0 ) => {

		const nu = Math.max( 2, Math.round( long / n.fine ) ), nv = Math.max( 2, Math.round( wide / n.fine ) ), first = out.count, e = 1e-3;
		let flip = false;
		for ( let j = 0; j <= nv; j ++ ) for ( let i = 0; i <= nu; i ++ ) {

			const s = i / nu, t = j / nv, p = at( s, t ), s0 = Math.min( 1 - e, s ), t0 = Math.min( 1 - e, t ), a = at( s0, t0 ), b = at( s0 + e, t0 ), c = at( s0, t0 + e );
			let m = cross( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], [ c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ], c[ 2 ] - a[ 2 ] ] );
			// (at the end of a facet it has no breadth: it looks as it does just before)
			if ( Math.hypot( ...m ) < 1e-12 ) { const s1 = Math.min( 0.96, Math.max( 0.04, s ) ), t1 = Math.min( 0.96, Math.max( 0.04, t ) ), q = at( s1, t1 ), u = at( s1 + e, t1 ), v = at( s1, t1 + e ); m = cross( [ u[ 0 ] - q[ 0 ], u[ 1 ] - q[ 1 ], u[ 2 ] - q[ 2 ] ], [ v[ 0 ] - q[ 0 ], v[ 1 ] - q[ 1 ], v[ 2 ] - q[ 2 ] ] ); }
			m = unit( m );
			if ( ! i && ! j ) { const q = at( 0.5, 0.5 ), k = at( 0.51, 0.5 ), l = at( 0.5, 0.51 ), w = cross( [ k[ 0 ] - q[ 0 ], k[ 1 ] - q[ 1 ], k[ 2 ] - q[ 2 ] ], [ l[ 0 ] - q[ 0 ], l[ 1 ] - q[ 1 ], l[ 2 ] - q[ 2 ] ] ); flip = w[ 0 ] * ( from[ 0 ] - q[ 0 ] ) + w[ 1 ] * ( from[ 1 ] - q[ 1 ] ) + w[ 2 ] * ( from[ 2 ] - q[ 2 ] ) < 0; }
			if ( flip ) m = [ - m[ 0 ], - m[ 1 ], - m[ 2 ] ];
			const h = n.uneven * noise3( p[ 0 ] / 0.17 + own, p[ 1 ] / 0.17, p[ 2 ] / 0.17 ), rim = edges( s, t ), w = n.line ? 1 - smoothstep( n.line.wide - 0.25 * n.fine, n.line.wide + 0.6 * n.fine, rim ) : 0;
			// (a flower of five leaves on a stem with two leaves, drawn by distances)
			let f = 0;
			if ( n.flower && flower ) { const x = ( s - 0.5 ) * long, y = ( t - 0.5 ) * wide, r = Math.hypot( x, y ), a = Math.atan2( y, x ), size = flower * Math.min( long, wide ); f = smoothstep( 0.12 * size, 0, r - size * ( 0.42 + 0.26 * Math.cos( 5 * a + own ) ) ) * ( r > 0.16 * size ? 1 : 0.2 ); }
			const pick = ( k: 'rough' | 'gone' ) => { const v = ground[ k ] + ( n.flower ? ( n.flower[ k ] - ground[ k ] ) * f : 0 ); return n.line ? v + ( n.line.of[ k ] - v ) * w : v; }, dim = tone * ( 0.96 + 0.08 * noise3( p[ 0 ] / 0.05 + own, p[ 1 ] / 0.05, p[ 2 ] / 0.05 ) ), rgb = [ 0, 1, 2 ].map( ( k ) => { const v = ground.colour[ k ] + ( n.flower ? ( n.flower.colour[ k ] - ground.colour[ k ] ) * f : 0 ); return dim * ( n.line ? v + ( n.line.of.colour[ k ] - v ) * w : v ); } );
			out.vertex( [ p[ 0 ] + m[ 0 ] * h, p[ 1 ] + m[ 1 ] * h, p[ 2 ] + m[ 2 ] * h ], m, 0.5 + 0.3 * Math.max( 0, 1 - rim / 0.02 ), pick( 'gone' ), [ rgb[ 0 ], rgb[ 1 ], rgb[ 2 ], pick( 'rough' ) ], 0, 0, 0 );

		}
		for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) { const a = first + j * ( nu + 1 ) + i, b = a + 1, c = a + nu + 1, d = c + 1; if ( flip ) out.index.push( a, d, b, a, c, d ); else out.index.push( a, b, d, a, d, c ); }

	};
	const size = ( a: Point, b: Point ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] );
	/** the piece over an arch that rises from `a` to `b` */
	const over = ( a: Point, b: Point ) => { const l = size( a, b ); patch( ( s, t ) => V( mix( a, b, s ), high * ( rises( s ) + ( 1 - rises( s ) ) * t ) ), l, Math.max( 0.6 * high, n.fine * 2 ), n.flat, ( s, t ) => Math.min( ( 1 - t ) * high * ( 1 - rises( s ) ) + 0.3 * n.fine, t * ( 1 - rises( s ) ) * high, s * l + 0.3 * n.fine ) ); };
	if ( as === 'edge' ) {

		// (from a line on the wall to one place in front)
		const [ a, f, b ] = corners, l = size( a, b ), d = size( mix( a, b, 0.5 ), f );
		patch( ( s, t ) => V( mix( mix( a, b, s ), f, t ), high * rises( t ) ), l, Math.hypot( d, high ), facet, ( s, t ) => Math.min( s * ( 1 - t ) * l + 0.1 * n.fine, ( 1 - s ) * ( 1 - t ) * l + 0.1 * n.fine, t * high + 0.3 * n.fine ), 0.5 );
		over( a, f );
		over( b, f );
		return;

	}
	if ( as === 'shell' ) {

		const [ crown, a, b ] = corners, l = size( a, b ), d = size( mix( a, b, 0.5 ), crown );
		patch( ( s, t ) => V( mix( mix( a, b, s ), crown, t ), high * Math.sin( t * Math.PI / 2 ) ), l, Math.hypot( d, high ), facet, ( s, t ) => Math.min( s * ( 1 - t ) * l, ( 1 - s ) * ( 1 - t ) * l, t * d + 0.3 * n.fine ) + 0.1 * n.fine );
		return;

	}
	const [ back, one, front, two ] = corners;
	for ( const [ side, p ] of [ [ 1, one ], [ - 1, two ] ] as const ) {

		if ( half && half !== side ) continue;
		// (from the edge at the back, `t` along the way to the fold: the facet is as wide as what is left of the edge)
		const l = size( back, p ), m = size( p, front );
		patch( ( s, t ) => { const q = mix( back, p, s ), end = mix( back, front, s ), r = mix( q, end, t ); return V( r, high * rises( s * t ) ); }, l, Math.hypot( 0.7 * m, high ), facet, ( s, t ) => Math.min( ( 1 - s ) * l + 0.2 * n.fine, t * high + 0.3 * n.fine, ( 1 - t ) * s * l + 0.2 * n.fine ), 0.42 );
		over( p, front );

	}

}
