// Dripping: water that has seeped through a roof leaves a little of the rock it carried, where it hangs and where it falls.
//
// So a pointed stone grows down from the roof and at some places another, shorter, stouter and blunt, up
// from the floor under it, and where it has dripped long enough the two have met. Each goes on into the
// rock behind it, so that it holds on whatever has dropped off the roof round it.
import type { Ground, Hollow, Process } from '../kernel/types.ts';
import { roomAt } from '../kernel/hollow.ts';
import { clamp, hash, noise, noise3, ramp } from '../kernel/maths.ts';

export interface DripNumbers {
	/** metres between two places where water comes through */
	apart: number;
	/** the share of those that are wet */
	wet: number;
	/** how much of the height between floor and roof the two stones fill where it is wettest */
	grown: number;
}

/** What stands on or hangs from `y`: up to `tip`, `wide` metres thick at its foot and going on `into` metres behind it. */
interface Stone { x: number; z: number; y: number; tip: number; wide: number; into: number }

export function drip( { apart, wet, grown }: DripNumbers ): Process {

	let of: Hollow[] | null = null;
	const known = new Map<number, Stone[]>();
	/** the stones of one square of `apart` by `apart` metres */
	const stones = ( { hollows, set: { seed, rock } }: Ground, i: number, j: number ): Stone[] => {

		const lot = ( k: number ): number => hash( i, j, 130 + k, seed ), x = ( i + 0.15 + 0.7 * lot( 0 ) ) * apart, z = ( j + 0.15 + 0.7 * lot( 1 ) ) * apart;
		// it comes through in patches, and not where a roof is down: the blocks beside that are gone as well
		const long = ramp( 1 - wet - 0.25, 1 - wet + 0.35, lot( 2 ) + 0.35 * noise( x / ( 5 * apart ), z / ( 5 * apart ), seed + 131 ) ), room = long > 0.1 ? roomAt( hollows, x, z, 3 + 1.4 * ( rock.cracks?.spacing ?? 0 ) ) : null;
		if ( ! room ) return [];
		const down = grown * long * ( room.roof - room.floor ), wide = 0.3 + ( 0.035 + 0.03 * lot( 3 ) ) * down, hangs = { x, z, y: room.roof, tip: room.roof - down, wide, into: 6 };
		// what falls into the stream is carried off, and where little falls it splashes away
		if ( room.bed || long * lot( 4 ) < 0.3 ) return [ hangs ];
		return [ hangs, { x, z, y: room.floor, tip: room.floor + 0.45 * down, wide: 1.6 * wide, into: 3 } ];

	};
	return {
		name: 'drip',
		fills( g, x, y, z, width ) {

			if ( ! g.hollows.length ) return Infinity;
			// each square is worked out once for the hollows that are asked about
			if ( g.hollows !== of ) {

				of = g.hollows;
				known.clear();

			}
			let best = Infinity;
			const a = Math.floor( x / apart ), b = Math.floor( z / apart );
			for ( let j = b - 1; j <= b + 1; j ++ ) for ( let i = a - 1; i <= a + 1; i ++ ) {

				const key = j * 1048576 + i;
				let all = known.get( key );
				if ( ! all ) known.set( key, all = stones( g, i, j ) );
				for ( const s of all ) if ( s.wide > 0.6 * width ) best = Math.min( best, away( s, x, y, z, width, g.set.seed ) );

			}
			return best;

		},
	};

}

/** no stone is thinner than this share of what one can make out */
const FINE = 0.45;

/** signed distance to a stone, never more than the true one */
function away( { x, z, y: foot, tip, wide, into }: Stone, px: number, py: number, pz: number, width: number, seed: number ): number {

	const dx = px - x, dz = pz - z, out = Math.sqrt( dx * dx + dz * dz ), long = Math.abs( tip - foot ), side = tip > foot ? 1 : - 1, h = ( py - foot ) * side;
	const left = clamp( 1 - h / long, 0, 1 ), thick = wide * ( side > 0 ? Math.sqrt( left * Math.sqrt( left ) ) : left );
	// rings where it has dripped more for a while, as far as one can make them out: a ring seen where the stone
	// between is too thin to be seen would hang by itself
	const rings = 0.25 * clamp( thick / width - 0.75, 0, 1 ) * noise3( px / wide, py / ( 0.7 * wide ), pz / wide, seed + 132 );
	const beyond = Math.max( h - long, - into - h ), d = 0.8 * ( out - Math.max( FINE * width, thick * ( 1 + rings ) ) );
	return beyond > 0 ? Math.sqrt( beyond * beyond + Math.max( 0, d ) * Math.max( 0, d ) ) : Math.max( d, beyond );

}
