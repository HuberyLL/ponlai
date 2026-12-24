// The small shells that sit fast on the shore's rock, limpets and barnacles: a cone, ribbed, whole or open
// at its top.
import { chance } from './Mass.ts';
import type { Growth, Place, PlaceNumbers } from './Places.ts';

type Vec = readonly [ number, number, number ];

export interface ShellNumbers {
	places: PlaceNumbers;
	/** its radius, metres, small ones many and large ones few; its height against that, and the open top */
	size: readonly [ number, number ];
	tall: number;
	mouth: number;
	/** ribs round it, and how far they stand out against its radius */
	ribs: number;
	rib: number;
	/** colours at the rim, at the top and inside the open top */
	colour: readonly [ Vec, Vec, Vec ];
	/** points round it */
	round: number;
}

export function growShell( place: Place, n: ShellNumbers, out: Growth ): void {

	const { key, nx, ny, nz } = place, r = n.size[ 0 ] + ( n.size[ 1 ] - n.size[ 0 ] ) * chance( key, 31 ) ** 2, tall = r * n.tall * ( 0.8 + 0.4 * chance( key, 32 ) );
	const turn = chance( key, 33 ) * 6.2832, long = 1 + 0.3 * chance( key, 34 ), shade = 0.75 + 0.5 * chance( key, 35 ), off = 0.2 * r * chance( key, 36 );
	const ax = Math.abs( ny ) < 0.9 ? [ nz, 0, - nx ] : [ 0, - nz, ny ], l = Math.hypot( ax[ 0 ], ax[ 1 ], ax[ 2 ] ), t = [ ax[ 0 ] / l, ax[ 1 ] / l, ax[ 2 ] / l ];
	const b = [ ny * t[ 2 ] - nz * t[ 1 ], nz * t[ 0 ] - nx * t[ 2 ], nx * t[ 1 ] - ny * t[ 0 ] ];
	// (its outline from the rock up: distance from the middle, height, colour; the last rings go down into an open top)
	const rings: [ number, number, number ][] = [ [ 1.05, - 0.7, 0 ], [ 1, 0, 0 ], [ 0.8, 0.36, 0.3 ], [ 0.55, 0.7, 0.7 ] ];
	if ( n.mouth > 0 ) rings.push( [ n.mouth * 1.15, 1, 1 ], [ n.mouth * 0.8, 0.95, 2 ], [ n.mouth * 0.3, 0.6, 2 ], [ 0.01, 0.66, 2 ] );
	else rings.push( [ 0.25, 0.94, 0.9 ], [ 0.02, 1.02, 1 ] );
	const first = out.position.length / 3;
	for ( const [ far, high, tone ] of rings ) for ( let i = 0; i < n.round; i ++ ) {

		const a = i / n.round * 6.2832, w = r * far * ( 1 + n.rib * Math.cos( a * n.ribs + turn * 3 ) * Math.min( 1, far * 1.4 ) );
		const u = Math.cos( a + turn ) * w * long + off * high, v = Math.sin( a + turn ) * w, h = high * tall;
		out.position.push( place.x + t[ 0 ] * u + b[ 0 ] * v + nx * h, place.y + t[ 1 ] * u + b[ 1 ] * v + ny * h, place.z + t[ 2 ] * u + b[ 2 ] * v + nz * h );
		const c = Math.cos( a + turn ) * ( tone > 1 ? - 0.35 : 0.75 ), s = Math.sin( a + turn ) * ( tone > 1 ? - 0.35 : 0.75 );
		out.normal.push( t[ 0 ] * c + b[ 0 ] * s + nx * 0.66, t[ 1 ] * c + b[ 1 ] * s + ny * 0.66, t[ 2 ] * c + b[ 2 ] * s + nz * 0.66 );
		const from = n.colour[ 0 ], to = n.colour[ 1 ], ridge = 1 + 0.22 * Math.cos( a * n.ribs + turn * 3 ) + 0.2 * ( chance( key, 40 + ( i >> 1 ) ) - 0.5 );
		for ( let k = 0; k < 3; k ++ ) out.tint.push( tone > 1 ? n.colour[ 2 ][ k ] : ( from[ k ] + ( to[ k ] - from[ k ] ) * tone ) * shade * ridge );

	}
	for ( let j = 0; j + 1 < rings.length; j ++ ) for ( let i = 0; i < n.round; i ++ ) {

		const a = first + j * n.round + i, c = first + j * n.round + ( i + 1 ) % n.round;
		out.index.push( a, c + n.round, a + n.round, a, c, c + n.round );

	}

}
