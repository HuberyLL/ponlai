// Where the rafters of a roof's side lie: side by side from one purlin to the next, and near a corner that
// sweeps out like the ribs of a fan, their upper ends along the rafter of the hip.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { type Side, onSide, reachAt, tipOf, upTo } from './Roof.ts';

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
	for ( const which of [ 0, 1 ] as const ) {

		const sign = which ? 1 : - 1, end = side.ends[ which ], fans = 'hip' in end && side.sweep.reach > 0 && side.sweep.out > 0, still = fans ? reachAt( side, which, first ) - beam : Infinity;
		let last = 0;
		// (beside one another, the two halves of a side from its middle)
		for ( let a = apart / 2; a < Math.min( still, reachAt( side, which, foot ) - ( 'hip' in end ? beam : 0 ) ) + 1e-6; a += apart ) {

			const to = Math.min( first, upTo( side, sign * ( a + ( 'hip' in end ? beam : 0 ) ) ) );
			last = a;
			if ( to - foot > 0.12 ) out.push( { foot: at( sign * a, foot ), head: at( sign * a, to ), tip: at( sign * a, tip ), step: 0 } );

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
			if ( to - lines[ k ] > 0.12 ) out.push( { foot: at( sign * a, lines[ k ] - 0.1 ), head: at( sign * a, to ), step: k } );

		}

	}
	return out;

}
