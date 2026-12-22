import { hash3i } from '../../../render/data.ts';
import { inlandDepth } from '../../world/Terrain.ts';
import type { ArrangedGround, PlacedThing } from '../Placed.ts';
import { clearOfGroves, range, stream } from '../Planting.ts';
import { shrub } from '../shrub/Place.ts';
import { strelitzia } from '../strelitzia/Place.ts';

// The meadow's islands: a few shrubs, or shrubs and strelitzias, now and then on the open meadow.
//
// Well clear of the woods, a shrub or a few with a group of strelitzias on one side, or a clump of
// shrubs of mixed sizes; each kept only whole, so a strelitzia never stands alone on the grass. A land
// with fewer than `assured` shrubs after them (a narrow one, with few woods to skirt) takes more
// islands from a lattice of its own (`wide`: nearer the coast, the groves and the trees, where people
// walk), in its cells' hash order, until it holds them.

/** A cell's chance of an island, in its first open place (`tries`): `inland` m in, `clear` m clear of
 * every grove and `trees` m from every trunk of the woods; a shrub or a few with strelitzias fanned on
 * one side, or (`clump`'s share) a clump of shrubs of mixed sizes, one in the middle and the others
 * round it `ring` m out; each kept only whole (`least` of each placed). */
export const MEADOW = {
	cell: 14, chance: 0.75, tries: 8, inland: 9, clear: 6, trees: 9, shrubs: [ 1, 3 ] as const, strelitzias: [ 2, 5 ] as const, ring: [ 1.6, 3.6 ] as const, fan: 1.2,
	clump: { share: 0.45, shrubs: [ 3, 5 ] as const, ring: [ 2.4, 3 ] as const },
	least: { shrubs: 1, strelitzias: 2, clump: 3 },
	// the shrubs every world holds at least (their dead branches the first islanders gather), and
	// where more islands go while it holds fewer
	assured: 8, wide: { salt: 7767, inland: 7, clear: 3, trees: 5 },
};

export function meadowIslands( { terrain, lattice, canopies, sites, onTop, plant, group, walk }: ArrangedGround ): void {

	const I = MEADOW;
	const open = ( x: number, z: number, { inland, clear, trees }: { inland: number; clear: number; trees: number } ) =>
		inlandDepth( terrain, x, z ) >= inland && onTop( x, z, 1 ) && clearOfGroves( x, z, clear ) && canopies.every( ( c ) => Math.hypot( c.x - x, c.z - z ) >= trees );
	// an island from the cell ( i, j )'s stream: at the first of its `tries` points that `fits`, whole
	// or not at all
	const island = ( i: number, j: number, rng: () => number, fits: ( x: number, z: number ) => boolean ) => {

		// (drawn whether it stands or not, so what follows it in the stream stays the same)
		const stand = ( thing: PlacedThing & Required<Pick<PlacedThing, 'grow'>>, x: number, z: number, size?: number ) => {

			const own = thing.grow( rng, size );
			return onTop( x, z, 0.8 ) && plant( thing, x, z, own );

		};
		for ( let t = 0; t < I.tries; t ++ ) {

			const x = ( i + rng() ) * I.cell, z = ( j + rng() ) * I.cell;
			if ( ! fits( x, z ) ) continue;
			const C = I.clump;
			const whole = rng() < C.share ? group( () => {

				// the largest in the middle, the others round it, turned evenly with a jitter
				const n = Math.round( range( C.shrubs, rng() ) ), turn = rng() * Math.PI * 2;
				let placed = stand( shrub, x, z, 0.7 + 0.3 * rng() ) ? 1 : 0;
				for ( let k = 1; k < n; k ++ ) {

					const a = turn + ( k + 0.4 * ( rng() - 0.5 ) ) / ( n - 1 ) * Math.PI * 2, r = range( C.ring, rng() );
					if ( stand( shrub, x + Math.cos( a ) * r, z + Math.sin( a ) * r, 0.7 * rng() ) ) placed ++;

				}
				return placed >= I.least.clump;

			} ) : group( () => {

				const shrubs = Math.round( range( I.shrubs, rng() ) ), flowers = Math.round( range( I.strelitzias, rng() ) );
				let placedShrubs = 0, placedFlowers = 0;
				for ( let k = 0; k < shrubs; k ++ ) {

					const a = rng() * Math.PI * 2, r = k === 0 ? 0 : 1.2 + rng();
					if ( stand( shrub, x + Math.cos( a ) * r, z + Math.sin( a ) * r ) ) placedShrubs ++;

				}
				// the strelitzias fanned on one side of the shrubs
				const side = rng() * Math.PI * 2;
				for ( let k = 0; k < flowers; k ++ ) {

					const a = side + ( rng() - 0.5 ) * I.fan * 2, r = range( I.ring, rng() );
					if ( stand( strelitzia, x + Math.cos( a ) * r, z + Math.sin( a ) * r ) ) placedFlowers ++;

				}
				return placedShrubs >= I.least.shrubs && placedFlowers >= I.least.strelitzias;

			} );
			if ( whole ) return;

		}

	};
	lattice( I.cell, ( i, j ) => {

		const rng = stream( i, j, 7759 );
		if ( rng() < I.chance ) island( i, j, rng, ( x, z ) => open( x, z, I ) );

	} );
	// too few shrubs: more islands, nearer the coast and the woods, where people walk (`wide`)
	const few = () => sites[ shrub.name ]!.length < I.assured;
	if ( ! few() ) return;
	const W = I.wide, cells: { i: number; j: number; rank: number }[] = [];
	lattice( I.cell, ( i, j ) => void cells.push( { i, j, rank: hash3i( i, j, W.salt ) } ) );
	cells.sort( ( a, b ) => a.rank - b.rank );
	for ( const { i, j } of cells ) {

		if ( ! few() ) break;
		island( i, j, stream( i, j, W.salt ), ( x, z ) => open( x, z, W ) && walk( x, z ) );

	}

}
