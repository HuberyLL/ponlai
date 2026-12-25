// Foundering: a roof too wide for its thickness comes down into the hollow under it.
//
// A roof carries itself as a beam does, so the width it holds goes with the root of its thickness and
// of the rock's strength. What comes down takes more room than it did as sound rock, less what the
// water in the hollow carries off. If that does not fill the hollow there is a hole in the ground with
// upright walls, and the roof left between two such holes is a bridge. If it does, the ground above
// sinks by what is missing.
import type { Chart, Process } from '../kernel/types.ts';
import { cellAt, cellX, cellZ } from '../kernel/chart.ts';
import { cutOpen, POINT } from '../kernel/hollow.ts';

/** what a rock holds in bending, as a part of the free wall it holds */
const BENDS = 0.1;

/** the room that fallen rock takes, for each m³ that fell */
const LOOSE = 1.3;

export function founder(): Process {

	return {
		name: 'founder',
		step( chart, set ) {

			if ( ! set.laws.fall ) return;
			let open = false;
			for ( const { line } of chart.hollows ) for ( let o = 0; o < line.length; o += POINT ) {

				const [ x, floor, z, half, tall, fallen ] = line.subarray( o, o + POINT ), k = cellAt( chart, x, z );
				if ( fallen >= 0 || half <= 0 || chart.sinks[ k ] ) continue;
				const roof = floor + tall, thick = Math.max( 0, chart.rock[ k ] - roof );
				if ( 4 * half * half <= 2 * thick * BENDS * set.rock.stands( x, roof, z, 2 * half ) ) continue;
				const lies = thick * LOOSE * ( 1 - set.rock.clears );
				if ( lies < tall ) {

					// it comes down as far along the hollow as it is wide
					for ( let q = 0; q < line.length; q += POINT ) if ( ( line[ q ] - x ) * ( line[ q ] - x ) + ( line[ q + 2 ] - z ) * ( line[ q + 2 ] - z ) <= half * half ) line[ q + 5 ] = lies;
					open = true;

				} else {

					sink( chart, x, z, half, Math.max( 0, tall + thick - lies ) );
					line[ o + 3 ] = line[ o + 4 ] = 0;

				}

			}
			if ( open ) cutOpen( chart, set );

		},
	};

}

/** Lets a round piece of the ground down. */
function sink( chart: Chart, x: number, z: number, half: number, by: number ): void {

	const a = cellAt( chart, x - half, z - half ), b = cellAt( chart, x + half, z + half );
	for ( let j = Math.floor( a / chart.w ); j <= Math.floor( b / chart.w ); j ++ ) for ( let i = a % chart.w; i <= b % chart.w; i ++ ) {

		const k = j * chart.w + i, dx = cellX( chart, k ) - x, dz = cellZ( chart, k ) - z;
		if ( dx * dx + dz * dz < half * half ) chart.rock[ k ] -= by;

	}

}
