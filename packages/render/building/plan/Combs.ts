// The honeycomb vault: tiers of small niches, each tier standing on the heads of the one below and reaching
// further out, which close a half dome, carry a balcony, or turn a square into a round.
//
// It is one rule. Seen from above every niche is a rhomb, and all rhombs of a tier are alike. Its two sides at
// the back lie on the heads of two niches of the tier below; its two sides in front are the arches the next tier
// stands on. A tier's corners lie on a ring, each ring half a niche on from the last. Of a rhomb with sides of
// one length the rings follow by themselves: the one that is `i` tiers from the outermost of `n` has the
// cosine of that share of a right angle as its radius. Growing outward, or along a straight wall, the rings are
// spaced evenly instead, and everything else is the same.
//
// How high a tier stands is not chosen either where the vault closes an arch: at the front of the niche its rim
// is that arch, so a ring lies as high as the arch is at that breadth.
//
// Told are the niches' corners; what they look like within is the maker's ( Honeycomb.ts ).
import type { Point } from '../../making/Drawing.ts';
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { type ArchShape, halfAt } from './Arches.ts';

/** `at`: the middle of the arch a niche opens with, where it springs; the middle of what a belt goes round, at its foot; the left end of a row's foot. `out`: which way it looks. */
export type Comb = { of?: string; at: Vec; out: Vec } & (
	/** closes the head of a niche behind an arch `half` as wide: so many niches side by side round its back, so many tiers of them, and a small shell over the last. `deep`: how far it goes into the wall, `half` if not said; `square`: its plan is an oblong and no half circle, 0 to 1 */
	| { as: 'hood'; half: number; rise: number; arch?: ArchShape; cells: number; tiers: number; deep?: number; square?: number }
	/** goes round something and grows out from it, or inward ( `out` less than 0 ) */
	| { as: 'belt'; radius: number; reach: number; high: number; cells: number; tiers: number; /** so many corners has what it goes round, round if not said */ sides?: number }
	/** goes along a straight wall */
	| { as: 'row'; long: number; reach: number; high: number; cells: number; tiers: number }
);
/** One niche: its corners as places to the right, up and out from the comb's own, the back first and then against the clock as one looks up at them: back, one side, front, the other. `edge`: it begins at a wall, and its back is the line from the first to the last. `half`: only the part on that side of the line from its back to its front. `shell`: a piece of what closes the vault: from the line between the second and the third to the first. */
export interface CombCell { as: 'cell' | 'edge' | 'shell'; tier: number; corners: Point[]; foot: number; high: number; half?: 1 | - 1 }

/** How high over its springing an arch is, so far from its middle. */
function heightIn( as: ArchShape, half: number, rise: number ): ( x: number ) => number {

	const arch = { as, wide: 2 * half, rise };
	return ( x ) => { let low = 0, high = rise; if ( x >= half ) return 0; for ( let i = 0; i < 40; i ++ ) { const m = ( low + high ) / 2; if ( halfAt( arch, 0, m ) > x ) low = m; else high = m; } return ( low + high ) / 2; };

}

/** The niches of a comb. */
export function cellsOf( comb: Comb ): CombCell[] {

	const { tiers, cells: n } = comb, out: CombCell[] = [];
	if ( comb.as === 'hood' ) {

		const { half: R, rise, arch = 'tudor', deep = R, square = 0 } = comb, step = Math.PI / n, last = Math.min( tiers, n - 1 ), high = heightIn( arch, R, rise ), radius = ( i: number ) => R * Math.cos( Math.min( 1, i / n ) * Math.PI / 2 );
		/** ( the half circle drawn out to the plan the niche has, most where it touches the wall ) */
		const at = ( i: number, j: number ): Point => { const a = Math.PI + ( j + i / 2 ) * step, r = radius( i ), c = Math.cos( a ), s = Math.sin( a ), box = Math.min( R / Math.max( 1e-6, Math.abs( c ) ), R / Math.max( 1e-6, Math.abs( s ) ) ), k = 1 + square * ( box / R - 1 ) * ( r / R ) ** 3; return [ r * c * k, r * s * k * deep / R ]; }, level = ( i: number ) => high( radius( i ) );
		for ( let j = 0; j < n; j ++ ) out.push( { as: 'edge', tier: 0, corners: [ at( 0, j ), at( 1, j ), at( 0, j + 1 ) ], foot: 0, high: level( 1 ) } );
		for ( let i = 1; i <= last; i ++ ) for ( let j = - i; j <= n; j ++ ) {

			// (its back is the ring before's j-th corner, and at both ends the front of the niche cuts it in two)
			const a = ( j + ( i - 1 ) / 2 ) * step;
			if ( a < - 1e-6 || a > Math.PI + 1e-6 ) continue;
			const half = a < 1e-6 ? 1 : a > Math.PI - 1e-6 ? - 1 : undefined;
			out.push( { as: 'cell', tier: i, corners: [ at( i - 1, j ), at( i, j ), at( i + 1, j - 1 ), at( i, j - 1 ) ], foot: level( i ), high: level( i + 1 ) - level( i ), half } );

		}
		// (what the last ring leaves open: from every one of its arches a facet goes up to the crown)
		if ( last < n - 1 ) for ( let j = - last - 1; j <= n; j ++ ) {

			const a = ( j + ( last - 1 ) / 2 ) * step, front = at( last + 1, j - 1 );
			for ( const [ side, k ] of [ [ 1, j ], [ - 1, j - 1 ] ] as const ) { const b = ( k + last / 2 ) * step; if ( a < - 1e-6 || a > Math.PI + 1e-6 || b < - 1e-6 || b > Math.PI + 1e-6 ) continue; const p = at( last, k ); out.push( { as: 'shell', tier: last + 1, corners: side > 0 ? [ [ 0, 0 ], front, p ] : [ [ 0, 0 ], p, front ], foot: level( last + 1 ), high: rise - level( last + 1 ) } ); }

		}
		return out;

	}
	const each = comb.high / tiers, foot = ( i: number ) => i * each;
	if ( comb.as === 'belt' ) {

		const { radius, reach, sides } = comb, step = 2 * Math.PI / n;
		/** ( round what has corners the first ring lies on its faces, the last is round ) */
		const at = ( i: number, j: number ): Point => { const a = ( j + i / 2 ) * step, w = sides ? 2 * Math.PI / sides : 0, flat = sides ? Math.cos( w / 2 ) / Math.cos( ( ( a % w ) + w ) % w - w / 2 ) : 1, r = ( radius + reach * i / tiers ) * ( 1 + ( flat - 1 ) * Math.max( 0, 1 - i / tiers ) ); return [ r * Math.cos( a ), r * Math.sin( a ) ]; };
		for ( let j = 0; j < n; j ++ ) out.push( { as: 'edge', tier: 0, corners: [ at( 0, j ), at( 1, j ), at( 0, j + 1 ) ], foot: 0, high: each } );
		for ( let i = 1; i < tiers; i ++ ) for ( let j = 0; j < n; j ++ ) out.push( { as: 'cell', tier: i, corners: [ at( i - 1, j ), at( i, j ), at( i + 1, j - 1 ), at( i, j - 1 ) ], foot: foot( i ), high: each } );
		return out;

	}
	const { long, reach } = comb, wide = long / n, at = ( i: number, j: number ): Point => [ ( j + i / 2 ) * wide, reach * i / tiers ];
	for ( let j = 0; j < n; j ++ ) out.push( { as: 'edge', tier: 0, corners: [ at( 0, j ), at( 1, j ), at( 0, j + 1 ) ], foot: 0, high: each } );
	for ( let i = 1; i < tiers; i ++ ) for ( let j = - i; ; j ++ ) {

		const x = ( j + ( i - 1 ) / 2 ) * wide;
		if ( x < - 1e-6 ) continue;
		if ( x > long + 1e-6 ) break;
		out.push( { as: 'cell', tier: i, corners: [ at( i - 1, j ), at( i, j ), at( i + 1, j - 1 ), at( i, j - 1 ) ], foot: foot( i ), high: each, half: x < 1e-6 ? 1 : x > long - 1e-6 ? - 1 : undefined } );

	}
	return out;

}
