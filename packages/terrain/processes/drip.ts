// Dripping: water that has seeped through a roof leaves a little of the rock it carried, where it hangs and where it falls.
//
// So a pointed stone grows down from the roof and at some places another, shorter, stouter and blunt, up
// from the floor under it, and where it has dripped long enough the two have met. Drops that fall far come
// down spread over a patch, and what they build is flat on top ( Szymczak and others 2025, "Shapes of ideal
// stalagmites" ). Water that runs down the roof to where it drips leaves rock on its way too: so a stone
// spreads out where it hangs, along the roof. Each goes on into the rock behind it, so that it holds on
// whatever has dropped off the roof round it.
import type { Ground, Hollow, Process } from '../kernel/types.ts';
import { solidAt } from '../kernel/ground.ts';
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

/** What stands on or hangs from `y`: up to `tip`, `wide` metres thick at its foot and going on `into` metres behind it. The rock it is on rises by `rx` and `rz` for each metre of x and z, and at that rock its foot is wider by `foot` times as much. */
interface Stone { x: number; z: number; y: number; tip: number; wide: number; into: number; rx: number; rz: number; foot: number }

export function drip( { apart, wet, grown }: DripNumbers ): Process {

	let of: Hollow[] | null = null;
	const known = new Map<number, Stone[]>();
	/** the stones of one square of `apart` by `apart` metres */
	const stones = ( g: Ground, i: number, j: number ): Stone[] => {

		const { hollows, set: { seed, rock } } = g, lot = ( k: number ): number => hash( i, j, 130 + k, seed ), x = ( i + 0.15 + 0.7 * lot( 0 ) ) * apart, z = ( j + 0.15 + 0.7 * lot( 1 ) ) * apart;
		// it comes through in patches, and not where a roof is down: the blocks beside that are gone as well
		const long = ramp( 1 - wet - 0.25, 1 - wet + 0.35, lot( 2 ) + 0.35 * noise( x / ( 5 * apart ), z / ( 5 * apart ), seed + 131 ) ), room = long > 0.1 ? roomAt( hollows, x, z, 3 + 1.4 * ( rock.cracks?.spacing ?? 0 ) ) : null;
		if ( ! room ) return [];
		const down = grown * long * ( room.roof - room.floor ), wide = 0.3 + ( 0.035 + 0.03 * lot( 3 ) ) * down;
		// where the roof is that it hangs from, and how steep it is there: straight up from the middle of the room
		const bare = { ...g, close: g.close.filter( ( p ) => ! p.fills ) }, roofAt = ( px: number, pz: number ): number => {

			let y = 0.5 * ( room.floor + room.roof );
			for ( let n = 0; n < 80 && y < room.roof + HIGHER; n ++ ) {

				const d = solidAt( bare, px, y, pz, SEEN );
				if ( d < 0.05 ) break;
				y += Math.max( 0.1, 0.7 * d );

			}
			return Math.min( y, room.roof + HIGHER );

		};
		const y = roofAt( x, z ), rise = ( dx: number, dz: number ): number => clamp( ( roofAt( x + dx, z + dz ) - roofAt( x - dx, z - dz ) ) / ( 2 * AROUND ), - 1.2, 1.2 );
		const hangs = { x, z, y, tip: room.roof - down, wide, into: 6, rx: rise( AROUND, 0 ), rz: rise( 0, AROUND ), foot: 1.5 };
		// what falls into the stream is carried off, and where little falls it splashes away
		if ( room.bed || long * lot( 4 ) < 0.3 ) return [ hangs ];
		return [ hangs, { x, z, y: room.floor, tip: room.floor + 0.45 * down, wide: 1.6 * wide, into: 3, rx: 0, rz: 0, foot: 0.3 } ];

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
			// (those further off than the squares round it are not looked at: nothing is told about what lies beyond)
			let best = KNOWN * apart;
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

/** how near a stone may be, in squares, whose own square lies two over from a place's */
const KNOWN = 0.5;

/** a roof is looked for up to so high over where its hollow has it, as if no less than `SEEN` could be made out, and its slope from places so far to each side, metres */
const HIGHER = 4, SEEN = 1.7, AROUND = 1.2;

/** a foot spreads over so many times the thickness of its stone, from the rock on */
const SPREADS = 3;

/** signed distance to a stone, never more than the true one */
function away( { x, z, y, tip, wide, into, rx, rz, foot }: Stone, px: number, py: number, pz: number, width: number, seed: number ): number {

	const dx = px - x, dz = pz - z, out = Math.sqrt( dx * dx + dz * dz ), long = Math.abs( tip - y ), side = tip > y ? 1 : - 1, h = ( py - y ) * side, left = clamp( 1 - h / long, 0, 1 );
	// slender and pointed downwards, upwards a column with a round end
	const thick = wide * ( side > 0 ? 0.55 * left + 0.45 * Math.sqrt( Math.sqrt( left ) ) : Math.sqrt( left * Math.sqrt( left ) ) );
	// how near it is to the rock it is on, along which its foot spreads
	const near = clamp( 1 - ( h - side * ( rx * dx + rz * dz ) ) / ( SPREADS * wide ), 0, 1 ), steep = foot * near * near * 3 / SPREADS * ( 1 + Math.abs( rx ) + Math.abs( rz ) );
	// rings where it has dripped more for a while, as far as one can make them out: a ring seen where the stone
	// between is too thin to be seen would hang by itself
	const rings = 0.25 * clamp( thick / width - 0.75, 0, 1 ) * noise3( px / wide, py / ( 0.7 * wide ), pz / wide, seed + 132 );
	const beyond = Math.max( h - long, - into - h ), d = 0.8 / Math.sqrt( 1 + steep * steep ) * ( out - Math.max( FINE * width, thick * ( 1 + rings ) + foot * wide * near * near * near ) );
	return beyond > 0 ? Math.sqrt( beyond * beyond + Math.max( 0, d ) * Math.max( 0, d ) ) : Math.max( d, beyond );

}
