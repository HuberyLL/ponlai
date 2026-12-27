// What stands along an edge in old China so that nobody falls: a balustrade of marble round a terrace and down
// its stairs, a rail of wood round the deck of a pavilion.
//
// Either follows a line that turns and climbs as it likes. Posts stand at its turns, and between two of these as
// many more as the slabs or the lattices between them want; on a stair what stands stays upright and what lies
// climbs with it.
import type { Carved, Structure, Timber, MadeVec as Vec } from '../../../../packages/render/making.ts';
import type { Rail } from '../../../../packages/render/building.ts';
import { type CoatedTimber, Y, from, framed, jog, leaned, timber } from '../Laying.ts';
import { LATTICES, type Lattice } from './Joinery.ts';
import { STONES, panelOf } from './Stones.ts';

/** `post`: standing along x, so high and so wide; `long`: how long the slab between two of them likes to be; `sill`: what all of it stands on. */
export interface StoneRail { as: 'stone'; post: Carved; high: number; wide: number; long: number; sill: Carved; under: number }
export interface WoodRail { as: 'wood'; post: CoatedTimber; hand: CoatedTimber; stile: Timber; stick: Timber; lattice: Lattice; long: number }
export type RailingKit = StoneRail | WoodRail;

const tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
export function railedOff( s: Structure, { line: said, high }: Pick<Rail, 'line' | 'high'>, kit: RailingKit ): void {

	const line = said.filter( ( p, k ) => ! k || Math.hypot( p[ 0 ] - said[ k - 1 ][ 0 ], p[ 2 ] - said[ k - 1 ][ 2 ] ) > 0.02 ), n = line.length - 1, ring = n > 2 && Math.hypot( line[ n ][ 0 ] - line[ 0 ][ 0 ], line[ n ][ 1 ] - line[ 0 ][ 1 ], line[ n ][ 2 ] - line[ 0 ][ 2 ] ) < 0.03;
	for ( let i = 0; i < n; i ++ ) {

		const [ a, b ] = [ line[ i ], line[ i + 1 ] ], flat = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), climb = Math.round( ( b[ 1 ] - a[ 1 ] ) / flat * 1000 ) / 1000, d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / flat, 0, ( b[ 2 ] - a[ 2 ] ) / flat ], out: Vec = [ - d[ 2 ], 0, d[ 0 ] ], last = i === n - 1 && ! ring;
		const at = ( u: number, up = 0 ): Vec => [ a[ 0 ] + d[ 0 ] * u, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * u / flat + up, a[ 2 ] + d[ 2 ] * u ];
		if ( kit.as === 'stone' ) {

			const { post, wide, long, sill, under } = kit, size = high / ( kit.high + under ), w = wide * size, bays = Math.max( 1, Math.round( flat / ( ( long + wide ) * size ) ) ), each = flat / bays;
			for ( let k = 0; k < bays + ( last ? 1 : 0 ); k ++ ) s.place( leaned( s, 'post', post, 0, 2 ), at( k * each, under * size ), [ jog( s, 0.003 ), 1, jog( s, 0.003 ) ], out, { size, older: jog( s, 0.1 ) } );
			for ( let k = 0; k < bays; k ++ ) {

				const mid = ( k + 0.5 ) * each, room = ( each - w ) / size + 0.01, whole = sill.form.kind === 'box' ? { ...sill, form: { ...sill.form, size: [ tidy( Math.round( each / size * 100 ) / 100 + 0.004 ), sill.form.size[ 1 ], sill.form.size[ 2 ] ] as Vec } } : sill;
				s.place( leaned( s, 'sill', whole, climb, 2 ), at( mid, under * size / 2 ), d, Y, { size, older: jog( s, 0.1 ) } );
				if ( room > 0.25 ) s.place( leaned( s, 'panel', panelOf( room ), climb, 2 ), at( mid, under * size ), d, Y, { size, older: jog( s, 0.1 ) } );

			}

		} else {

			const { post, hand, stile, stick, lattice, long } = kit, w = post.size[ 1 ], bays = Math.max( 1, Math.ceil( flat / long - 0.15 ) ), each = flat / bays, slope = Math.hypot( 1, climb );
			for ( let k = 0; k < bays + ( last ? 1 : 0 ); k ++ ) s.place( timber( s, 'rail post', post, 4, tidy( high + 0.1 ) ), at( k * each, ( high + 0.1 ) / 2 ), Y, out, { older: jog( s, 0.1 ) } );
			for ( let k = 0; k < bays; k ++ ) {

				const mid = ( k + 0.5 ) * each, room = each - w, along: Vec = [ d[ 0 ] / slope, climb / slope, d[ 2 ] / slope ], b0 = stile.size[ 1 ], half = tidy( room / 2 - b0 ), W = 0.5 * high - 0.05;
				s.place( timber( s, 'hand rail', hand, 3, tidy( room * slope ) ), at( mid, high - hand.size[ 1 ] / 2 ), along, Y, { older: jog( s, 0.1 ) } );
				// (a lattice in a frame under it, a small post on that carries the rail)
				if ( Math.abs( climb ) < 0.05 && half > 0.15 ) framed( s, { at: from( at( mid, 0.06 + W / 2 + b0 ), out, stile.size[ 2 ] / 2 ), along: d, up: Y, out }, half, tidy( W / 2 ), LATTICES[ lattice ]( half, tidy( W / 2 ), s.rng ), { stile, stick } );
				else for ( const h of [ 0.12, 0.45 ] ) s.place( timber( s, 'low rail', stile, 3, tidy( room * slope ) ), at( mid, h * high ), along, Y );
				for ( const u of [ - 0.25, 0.25 ] ) s.place( timber( s, 'small post', stile, 3, tidy( high - hand.size[ 1 ] - W - 2 * b0 - 0.05 ) ), at( mid + u * room, ( high - hand.size[ 1 ] + W + 2 * b0 + 0.06 ) / 2 ), Y, out, { older: jog( s, 0.1 ) } );

			}

		}

	}

}
/** The balustrade of a palace's terrace: its slab is that of Stones.ts, as long as the room between two posts. */
export const MARBLE_RAIL: StoneRail = { as: 'stone', post: STONES.post, high: 1.25, wide: 0.2, long: 1.1, sill: STONES.sill, under: 0.12 };
