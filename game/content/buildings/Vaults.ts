// A vault, a dome or a spire of masonry: its faces laid in courses, its ribs under them, the stone in the
// middle where they meet. ( where each stone lies: plan/Vaults.ts )
//
// Which it is and how large is the vault's; what it is laid of is the list's: small squared stones, bricks,
// rubble under a coat.
import type { MasonryBlock as Block, Carved, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type FaceStone, type Vault, stonesOn, vaultOf } from '../../../packages/render/building.ts';
import { type Moulding, mouldedArch } from './Arches.ts';
import { Y, block, carved, cutBlock, from, jog } from './Laying.ts';

export interface VaultKit {
	/** what the faces are laid of, its length along a course, its height up the face, its thickness; the joint, and how far behind the faces the mortar lies */
	stone: Block;
	bed: Block;
	joint: number;
	back: number;
	/** how long its stones are, shares of the usual, by chance */
	long?: readonly number[];
	loose: readonly [ along: number, out: number, askew: number ];
	/** the ribs over the diagonals and over the sides, and how high one is: the faces lie on its back */
	rib?: { diagonal: Moulding; side: Moulding; high: number };
	/** the stone where the ribs meet: it hangs so far under the crown, and the ribs end so far from its middle */
	boss?: { stone: Carved; under: number; half: number };
}

const tidy = ( v: number, by = 0.001 ) => Math.round( Math.round( v / by ) * by * 1000 ) / 1000;

/** Lays a vault. `outside`: seen from above, a dome with nothing over it or a spire; `both`: from both sides. */
export function vaulted( s: Structure, vault: Vault, { stone, bed, joint, back, long, loose, rib, boss }: VaultKit, seen: 'inside' | 'outside' | 'both' = 'inside' ): void {

	const [ usual, tall, deep ] = stone.size, thick = seen === 'both' ? Math.min( deep, vault.thick / 2 - 0.004 ) : deep, ribbed = vault.as === 'ribs' && rib, next = long && ( () => long[ Math.floor( s.rng() * long.length ) ] );
	/** a stone's or a piece of mortar's place: its face where it is seen, the rest behind it */
	const lay = ( { at, along, out, long: l, high, face }: FaceStone, name: string, n: Block, into: number, sink: number, by: number, variants: number, rough: number ) => {

		const z = crossedOf( out, along ), place = from( at, out, - into / 2 - sink + jog( s, rough * loose[ 1 ] ) ), older = jog( s, 0.18 * rough );
		if ( face ) { s.place( cutBlock( s, `${ name } cut`, n, face.map( ( [ x, y ] ) => [ Math.round( x / 0.01 ) * 0.01, Math.round( y / 0.01 ) * 0.01 ] as const ), into, 1 ), place, along, z, { older } ); return; }
		const t = jog( s, rough * loose[ 2 ] ), sign = s.rng() < 0.5 ? 1 : - 1, x: Vec = [ sign * ( along[ 0 ] + t * out[ 0 ] ), sign * ( along[ 1 ] + t * out[ 1 ] ), sign * ( along[ 2 ] + t * out[ 2 ] ) ];
		s.place( block( s, name, { ...n, size: [ tidy( l, by ), tidy( high, by ), into ] }, variants ), place, x, z, { older } );

	};
	// (the pieces of mortar go under one another, or where a face is twisted light would come through; behind a dome they are in pieces that are all but flat, and lies where these touch it)
	const broad = vault.as === 'dome' ? Math.min( 0.5, Math.sqrt( 0.04 * Math.max( ...vault.corners.map( ( p ) => Math.hypot( p[ 0 ] - vault.corners[ 0 ][ 0 ], p[ 1 ] - vault.corners[ 0 ][ 1 ] ) ) ) ) ) : 0.5;
	for ( const outside of seen === 'both' ? [ false, true ] : [ seen === 'outside' ] ) {

		const { shells, ribs, top } = vaultOf( vault, { lift: ribbed ? ribbed.high : 0, outside } );
		for ( const shell of shells ) {

			for ( const one of stonesOn( shell, { long: usual, tall, joint, next } ) ) lay( one, 'vault stone', stone, thick, 0, 0.01, 4, 1 );
			for ( const one of stonesOn( shell, { long: broad, tall: Math.min( 0.3, 1.6 * tall ), joint: - 0.024 } ) ) lay( one, 'vault mortar', bed, 0.04, back - Math.min( 0, one.bows ), 0.02, 1, 0 );

		}
		if ( outside || ! ribbed ) continue;
		for ( const { as, at, way, arcs, both } of ribs ) { const n = ribbed[ as ]; mouldedArch( s, `${ as } rib`, n, { at, way, out: crossedOf( way, Y ) }, arcs, { halves: both ? [ 1, - 1 ] : [ 1 ], free: [ 0, as === 'diagonal' && boss ? boss.half : 0 ] } ); }
		if ( boss ) s.place( carved( s, 'boss', boss.stone, 1 ), from( top, Y, - boss.under ), [ ribs[ 1 ].way[ 0 ], 0, ribs[ 1 ].way[ 2 ] ], Y );

	}

}
/** The way across a part whose length and whose face are known. */
function crossedOf( a: Vec, b: Vec ): Vec { return [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ]; }
