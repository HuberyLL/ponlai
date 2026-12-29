// Bedded rock: one kind of rock whose beds differ a little, harder and softer in turn.
import type { Rock } from '../kernel/types.ts';
import { clamp, hash, layered, mix, noise } from '../kernel/maths.ts';
import { cracksFrom, type CrackNumbers } from './cracks.ts';

export interface BeddedNumbers {
	/** how readily water cuts it: 1 for common rock */
	wear: number;
	/** the free wall it holds, metres */
	stands: number;
	/** the slope it rests at, rise over run */
	rests: number;
	/** the share of its rubble that is carried off, 0 to 1 */
	clears: number;
	/** beds lying level or tilted: thickness in metres, how much they differ ( 0 to 1 ), rise per metre along x and z */
	beds: { thick: number; differ: number; tilt: [ number, number ]; /** how hard they all look, 0 to 1, where they are of one stone: then they hardly show in a wall */ alike?: number };
	cracks?: CrackNumbers;
}

export function bedded( n: BeddedNumbers, seed: number ): Rock {

	const { beds } = n;
	const lean = ( x: number, z: number ): number => x * beds.tilt[ 0 ] + z * beds.tilt[ 1 ];
	const line = ( k: number ): number => ( k + 0.7 * ( hash( k, 7, 1, seed ) - 0.5 ) ) * beds.thick;
	const at = ( l: number ): number => {

		let k = Math.floor( l / beds.thick );
		while ( line( k ) > l ) k --;
		while ( line( k + 1 ) <= l ) k ++;
		return k;

	};
	const own = ( k: number ): number => hash( k, 3, 2, seed );
	// thick groups of beds differ as well as single ones, which gives walls their large steps
	const hardness = ( x: number, y: number, z: number, width: number ): number => {

		const l = y - lean( x, z ), broad = 0.5 + 0.7 * noise( l / ( beds.thick * 9 ), 0.5, seed + 21 );
		return width > beds.thick * 2 ? broad : 0.5 * broad + 0.5 * own( at( l ) );

	};
	const cracks = n.cracks ? cracksFrom( n.cracks, seed ) : null;

	return {
		wear( x, y, z, width ) {

			const wear = n.wear * ( 1 + beds.differ * ( 1 - 2 * hardness( x, y, z, width ) ) ) * ( 1 + 0.6 * layered( x, z, 700, 4, seed + 31, width ) );
			return cracks ? wear * cracks.eased( x, z, width ) : wear;

		},
		stands: ( x, y, z, width ) => n.stands * mix( 0.6, 1.4, clamp( hardness( x, y, z, width ), 0, 1 ) ),
		rests: ( x, y, z, width ) => n.rests * ( 1 + 0.5 * beds.differ * ( 2 * clamp( hardness( x, y, z, width ), 0, 1 ) - 1 ) ) * ( 1 + 0.3 * layered( x, z, 260, 4, seed + 41, width ) ),
		clears: n.clears,
		cracks,
		bed: ( x, y, z ) => at( y - lean( x, z ) ),
		floor: ( x, y, z ) => line( at( y - lean( x, z ) ) ) + lean( x, z ),
		hardness: beds.alike === undefined ? own : ( k ) => clamp( beds.alike! + 0.14 * ( own( k ) - 0.5 ), 0, 1 ),
	};

}
