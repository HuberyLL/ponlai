// Splitting: the walls of a hard rock have come away along its joints, block by block.
//
// Joints go through a rock in a few directions over a whole country, upright ones close together and others across them
// farther apart. So a wall is made of upright slabs, some of which have fallen and some not: each stands back by a lot of
// its own, large ones and on their faces smaller ones, and where two meet the joint has opened into a cleft. It is
// worked out only where somebody looks, and takes nothing from the ground but what stands steep.
import type { Process, Setting } from '../kernel/types.ts';
import { hash, layered, ramp } from '../kernel/maths.ts';

export interface Joints {
	/** the slabs, the large ones first: how wide and how tall one is about, and how far it can stand back, metres */
	slabs: { wide: number; tall: number; deep: number }[];
	/** the direction of the joints, as an angle on the ground, radians */
	along: number;
}

export interface SplitNumbers extends Joints {
	/** the free wall a rock has to hold to come away in slabs at all, and one that does so altogether, metres */
	holds: [ number, number ];
}

/** how far a joint lies off its even place and how much wider a slab is one way than the other, as shares of its width; and how much of what it stands back a cleft goes deeper still, over how much of the width */
const OFF = 0.55, LONGER = 1.3, CLEFT = 0.35, OPEN = 0.07;

/** the line of a family that a place comes after, and how far it is to the nearest line, both in spaces between them */
const after = { k: 0, near: 0 };
function find( s: number, family: number, seed: number ): void {

	const line = ( k: number ): number => k + OFF * ( hash( k, family, 911, seed ) - 0.5 );
	let k = Math.floor( s );
	if ( line( k ) > s ) k --; else if ( line( k + 1 ) <= s ) k ++;
	after.k = k;
	after.near = Math.min( s - line( k ), line( k + 1 ) - s );

}

/** how far the slabs of a wall can stand back all together, metres */
export const mostOf = ( { slabs }: Joints ): number => slabs.reduce( ( sum, s ) => sum + s.deep * ( 1 + CLEFT ), 0 );

/** how far the slab that a place lies in stands back, metres */
export function slabAt( { slabs, along }: Joints, seed: number, x: number, y: number, z: number, width: number ): number {

	const cos = Math.cos( along ), sin = Math.sin( along );
	let sum = 0;
	for ( let q = 0; q < slabs.length; q ++ ) {

		const { wide, tall, deep } = slabs[ q ];
		if ( wide < 1.5 * width ) break;
		// ( no joint is ruled, and none stands quite upright )
		const bend = 0.55 * wide * layered( x + 0.3 * y, z - 0.2 * y, 3.1 * wide, 2, seed + 921 + q ), a = ( x * cos + z * sin + 0.07 * y + bend ) / wide, b = ( z * cos - x * sin - 0.05 * y - bend ) / ( LONGER * wide );
		find( a, 2 * q, seed );
		const i = after.k, across = after.near;
		find( b, 2 * q + 1, seed );
		const j = after.k, near = Math.min( across, LONGER * after.near ), k = Math.floor( y / tall + 0.12 * a + 5 * hash( i, j, 912 + q, seed ) ), lot = hash( i + 7919 * k, j - 104729 * k, 916 + q, seed );
		sum += deep * ( lot * lot + CLEFT * ( 1 - ramp( 0, OPEN, near ) ) );

	}
	return sum;

}

export function split( n: SplitNumbers ): Process {

	return {
		name: 'split',
		back: { most: mostOf( n ), at( { rock, seed }: Setting, x, y, z, width ) {

			const held = ramp( n.holds[ 0 ], n.holds[ 1 ], rock.stands( x, y, z, 40 ) );
			return held === 0 ? 0 : held * slabAt( n, seed, x, y, z, width );

		} },
	};

}
