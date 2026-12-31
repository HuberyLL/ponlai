// Shelving: part of a mountain's side has slid off along a bed, and where it lay there is a shelf, all but level, with a wall behind.
//
// In each square one place is looked for where the side lies least steep already, high over the ground at its foot. What stands
// higher than the shelf is gone, and what of it was left has filled the hollows in it. Such shelves are where a mountain can be
// lived on: a hall with its back to the wall and nothing before it.
import type { Chart, Process } from '../kernel/types.ts';
import { cellX, cellZ, linearAt } from '../kernel/chart.ts';
import { holds } from '../kernel/lands.ts';
import { clamp, hash, layered, mix } from '../kernel/maths.ts';
import { weigh, type Sketch } from '../kernel/sketch.ts';

export interface ShelveNumbers {
	/** everywhere, if it is not told */
	where?: Sketch;
	/** none reaches in here */
	off?: Sketch;
	/** one is looked for in every square so wide, metres, in so great a share of them */
	apart: number;
	share: number;
	/** half its width: from, to; and how high over the ground round it it has to be, metres */
	wide: [ number, number ];
	least: number;
}

/** how far apart places are looked at, metres; how many heights are taken on each of the rings within one, and where the ground at its foot is looked for, in half widths */
const GRID = 80, RINGS = [ 0.3, 0.6, 0.9 ], WAYS = 10, FOOT = 2.4;
/** which of the heights in it is that of the floor, as a share of them all; how deep a hollow is filled, metres; and how a floor falls outwards, metres a metre */
const LEVEL = 0.42, FILLED = 45, FALL = 0.03;

export function shelve( p: ShelveNumbers ): Process {

	return {
		name: 'shelve',
		within( land ) {

			const where = p.where && land.trim( p.where ), off = p.off && land.trim( p.off );
			return where === null ? null : { ...p, where, off: off ?? undefined };

		},
		begin( chart, set, above ) {

			// (the finer levels have it from the first)
			if ( above ) return;
			const n = Math.ceil( set.size / 2 / p.apart ), sea = set.laws.sea ?? 0, open = ( x: number, z: number ): boolean => holds( chart, x, z ) && ! ( p.off && weigh( p.off, x, z, set.seed ) > 0 );
			for ( let j = - n; j < n; j ++ ) for ( let i = - n; i < n; i ++ ) {

				const lot = ( k: number ): number => hash( i, j, 190 + k, set.seed );
				if ( lot( 0 ) >= p.share ) continue;
				const wide = mix( p.wide[ 0 ], p.wide[ 1 ], lot( 1 ) );
				let best: { x: number; z: number; floor: number; uneven: number } | null = null;
				for ( let z = j * p.apart; z < ( j + 1 ) * p.apart; z += GRID ) for ( let x = i * p.apart; x < ( i + 1 ) * p.apart; x += GRID ) {

					if ( ! open( x, z ) || ( p.where && weigh( p.where, x, z, set.seed ) < 0.5 ) || linearAt( chart, chart.rock, x, z ) < sea + p.least ) continue;
					const found = levelAt( chart, open, x, z, wide );
					if ( found && found.floor > sea + 20 && found.floor - found.foot > p.least && ( ! best || found.uneven < best.uneven ) ) best = { x, z, ...found };

				}
				if ( best ) cut( chart, best.x, best.z, best.floor, wide, set.seed );

			}

		},
	};

}

/** How high a shelf would lie at a place, how high the lowest ground round it, and how uneven the ground is that it would take the place of. */
function levelAt( chart: Chart, open: ( x: number, z: number ) => boolean, x: number, z: number, wide: number ): { floor: number; foot: number; uneven: number } | null {

	const all: number[] = [];
	let foot = Infinity;
	for ( let q = 0; q < WAYS; q ++ ) {

		const a = 2 * Math.PI * q / WAYS, dx = Math.cos( a ), dz = Math.sin( a ), far = FOOT * wide;
		if ( ! open( x + 1.2 * wide * dx, z + 1.2 * wide * dz ) ) return null;
		for ( const r of RINGS ) all.push( linearAt( chart, chart.rock, x + r * wide * dx, z + r * wide * dz ) );
		if ( holds( chart, x + far * dx, z + far * dz ) ) foot = Math.min( foot, linearAt( chart, chart.rock, x + far * dx, z + far * dz ) );

	}
	all.sort( ( a, b ) => a - b );
	const floor = all[ Math.floor( LEVEL * all.length ) ];
	return { floor, foot, uneven: all.reduce( ( sum, y ) => sum + Math.abs( y - floor ), 0 ) / all.length };

}

function cut( chart: Chart, x: number, z: number, floor: number, wide: number, seed: number ): void {

	const { w, h, rock, cell, i0, j0 } = chart, n = Math.ceil( 1.6 * wide / cell ), ci = Math.round( x / cell ) - i0, cj = Math.round( z / cell ) - j0;
	for ( let j = Math.max( 0, cj - n ); j <= Math.min( h - 1, cj + n ); j ++ ) for ( let i = Math.max( 0, ci - n ); i <= Math.min( w - 1, ci + n ); i ++ ) {

		const k = j * w + i, a = cellX( chart, k ), b = cellZ( chart, k ), far = Math.hypot( a - x, b - z ) + 0.5 * wide * layered( a, b, 0.9 * wide, 3, seed + 197 );
		if ( far >= wide ) continue;
		// ( at the back it goes over into the wall within a cell or two )
		const y = floor - FALL * far + 5 * layered( a, b, 160, 3, seed + 198 ), t = clamp( ( wide - far ) / ( 1.5 * cell ), 0, 1 );
		if ( rock[ k ] > y || rock[ k ] > y - FILLED ) rock[ k ] = mix( rock[ k ], y, t );

	}

}
