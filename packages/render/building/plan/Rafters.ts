// Where the rafters of a roof's side lie: side by side from one purlin to the next, and near a corner that
// sweeps out like the ribs of a fan, their upper ends along the rafter of the hip.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { type Side, onSide, reachAt, spansOf, tipOf, upTo } from './Roof.ts';

export interface Rafter {
	/** its two ends, on the bed the purlins make, and where the short one on its end goes out to */
	foot: Vec;
	head: Vec;
	tip?: Vec;
	/** between which two purlins it lies, 0 at the eave */
	step: number;
}

/** `lines`: how far in the lowest rafters' feet lie, then each purlin that carries an end; `apart`: from one to the next; `beam`: half of the hip rafter's thickness. */
export function raftersOf( side: Side, { lines, apart, beam }: { lines: readonly number[]; apart: number; beam: number } ): Rafter[] {

	const out: Rafter[] = [], tip = tipOf( side ), [ foot, first ] = lines, at = ( a: number, d: number ) => onSide( side, a, d );
	// (of one that runs under another roof what is seen is left, and a little more to end on)
	const lay = ( a: number, from: number, to: number, step: number ): void => {

		if ( ! side.meets ) { out.push( { foot: at( a, from ), head: at( a, to ), ...step ? {} : { tip: at( a, tip ) }, step } ); return; }
		for ( const [ low, high ] of spansOf( side, a ) ) { const f = Math.max( from, low > tip + 0.01 ? low - 0.05 : from ), t = Math.min( to, high < side.top - 0.01 ? high + 0.05 : to ); if ( t - f > 0.12 ) out.push( { foot: at( a, f ), head: at( a, t ), ...! step && low < tip + 0.01 ? { tip: at( a, tip ) } : {}, step } ); }

	};
	if ( side.round ) {

		// (they all make for the middle: every other one ends at each purlin where they come too close)
		let n = 2 * Math.round( side.half / apart );
		for ( let k = 0; k + 1 < lines.length; k ++ ) { while ( k && 2 * Math.PI * ( side.round - lines[ k ] ) / n < 0.6 * apart && n > 8 ) n /= 2; n = Math.max( 4, Math.round( n ) ); for ( let i = 0; i < n; i ++ ) lay( ( ( i + 0.5 ) / n * 2 - 1 ) * side.half, lines[ k ] - ( k ? 0.1 : 0 ), lines[ k + 1 ], k ); }
		return out;

	}
	for ( const which of [ 0, 1 ] as const ) {

		const sign = which ? 1 : - 1, end = side.ends[ which ], fans = 'hip' in end && end.hip > 0 && side.sweep.reach > 0 && side.sweep.out > 0, still = fans ? reachAt( side, which, first ) - beam : Infinity;
		let last = 0;
		// (beside one another, the two halves of a side from its middle)
		for ( let a = apart / 2; a < Math.min( still, reachAt( side, which, foot ) - ( 'hip' in end ? beam : 0 ) ) + 1e-6; a += apart ) {

			const to = Math.min( first, upTo( side, sign * ( a + ( 'hip' in end ? beam : 0 ) ) ) );
			last = a;
			if ( to - foot > 0.12 ) lay( sign * a, foot, to, 0 );

		}
		if ( fans ) {

			const [ edge, far ] = [ foot, tip ].map( ( d ) => reachAt( side, which, d ) - 1.45 * beam - last ), n = Math.max( 1, Math.round( edge / apart ) ), deep = Math.min( 0.72 * ( first - foot ), n * 0.42 * apart );
			for ( let i = 1; i <= n; i ++ ) {

				const d = first - deep * i / n;
				out.push( { foot: at( sign * ( last + edge * i / n ), foot ), head: at( sign * Math.min( last + ( reachAt( side, which, d ) - beam - last ) * Math.min( 1, i / 2 ), reachAt( side, which, d ) - 0.8 * beam ), d ), tip: at( sign * ( last + far * i / n ), tip ), step: 0 } );

			}

		}
		for ( let k = 1; k + 1 < lines.length; k ++ ) for ( let a = apart / 2 + ( k % 2 ? 0.3 * apart : 0 ); a < reachAt( side, which, lines[ k ] ); a += apart ) {

			const to = Math.min( lines[ k + 1 ], upTo( side, sign * ( a + ( 'hip' in end ? beam : 0 ) ) ) );
			if ( to - lines[ k ] > 0.12 ) lay( sign * a, lines[ k ] - 0.1, to, k );

		}

	}
	return out;

}
