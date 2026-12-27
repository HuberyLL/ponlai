// Something thin drawn over ribs: a lantern's paper, a drum's skin, an umbrella.
//
// It was put on wet and has shrunk, so between two ribs it is pulled straight along them and goes in between them: how
// far follows from how far apart they stand and how round the whole is. Where it is glued to a rib it is a little
// puckered. It stands on any wall that goes round ( Wall.ts ).
import { noise3, smoothstep } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { type Band, growBand } from './Band.ts';
import { type Sheet, growSheet } from './Sheet.ts';
import { type Wall, wallOf } from './Wall.ts';

export interface Stretched {
	of: Sheet;
	wall: Wall;
	/** how thick the sheet is, metres. It is grown with one side only, so that light comes through it */
	real: number;
	/** its ribs: hoops one over another, or staves from the foot to the head, how many, and what one is */
	ribs: { as: 'hoops' | 'staves'; count: number; of: Band };
	/** how far it goes in between two of them, a share of how far apart they are, and how high its puckers stand beside one, metres */
	sinks: number;
	puckers: number;
	/** where its border was laid over the other one and glued: how broad that is, metres */
	overlap: number;
}

export function growStretched( mesh: GrownMesh, n: Stretched, seed: number ): void {

	const wall = wallOf( n.wall ), { long } = wall, { as, count, of: rib } = n.ribs, own = seed % 977, wide = Math.max( ...Array.from( { length: 21 }, ( _, i ) => wall.round( long * i / 20 ) ) );
	const apart = as === 'hoops' ? long / ( count - 1 ) : wide / count, more = 2 * Math.PI * n.overlap / wide;
	growSheet( mesh, { ...n.of, unshut: true }, [ wide + n.overlap, long ], ( u, v ) => {

		const f = u / ( wide + n.overlap ) + 0.5, a = - f * ( 2 * Math.PI + more ), s = long * ( 0.5 - v / long ), at = as === 'hoops' ? s / apart : a / ( 2 * Math.PI ) * count, off = at - Math.floor( at ), near = Math.min( off, 1 - off ), q = wall.at( s, a );
		// (from rib to rib it hangs in a curve; close to each it is held)
		const held = Math.exp( - near * apart / 0.004 ), free = Math.max( 0, near * apart - 0.5 * rib.wide - n.of.fine ) / ( 0.5 * apart ), sunk = n.sinks * apart * free * ( 2 - free ), pucker = n.puckers * held * Math.abs( noise3( ( as === 'hoops' ? a * wide / 6.283 : s ) / 0.0045 + own, Math.round( at ) * 3.7, near * apart / 0.02 ) );
		// (where it lies double the upper one stands off by its own thickness and what the glue adds)
		const over = 0.00025 * smoothstep( 1 - 1.02 * n.overlap / wide, 1 - 0.98 * n.overlap / wide, f ), r = 0.5 * rib.thick + 0.0002 + [ ...n.of.waves, ...rib.waves ].reduce( ( h, w ) => h + 0.7 * w.high, 0 ) - sunk + pucker + over;
		return [ 0, 1, 2 ].map( ( c ) => q.p[ c ] + q.out[ c ] * r ) as Vec;

	}, seed );
	for ( let k = 0; k < count; k ++ ) {

		const points: Vec[] = [], out: Vec[] = [];
		if ( as === 'hoops' ) {

			// (a hand's breadth of it lies double where the hoop was tied)
			const s = Math.max( 0.0005, Math.min( long - 0.0005, long * k / ( count - 1 ) ) ), from = 2.4 * k + own;
			for ( let i = 0; i <= 96; i ++ ) { const q = wall.at( s, from + i / 96 * 2 * Math.PI ); points.push( q.p ); out.push( q.out ); }

		} else for ( let i = 0; i <= 60; i ++ ) { const q = wall.at( long * i / 60, k / count * 2 * Math.PI ); points.push( q.p ); out.push( q.out ); }
		growBand( mesh, rib, points, out, seed + 37 * k, { closed: as === 'hoops' } );

	}

}
