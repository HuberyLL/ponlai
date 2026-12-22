import { AIR_DENSITY, CROWN_DRAG, REFERENCE_SPEED, logLaw, type CanopyBuilder } from '../../render/index.ts';

// What the forms of the leaved trees and shrubs share: their wind load and their far level's cards.
//
// The broadleaf tree, the shrub and the pine are built from cards on limbs
// (render/vegetation/CanopyMesh.ts); their forms are their folders' own.

// The trunk's wood: a round modulus for a green hardwood (Pa), our starting value.
const TRUNK_MODULUS = 9e9;

/** A tree's wind load (Deform.ts mainBend's lambda_0) from its height, its trunk's radius and its
 * crown's centre and radii (m), for the tree scaled by `scale`: broadleaf/Draw.ts `treeLoad`. */
export function crownLoad( tree: { height: number; trunk: number; crown: { centre: readonly number[]; radii: readonly number[] } }, scale: number ): number {

	const H = tree.height * scale, D = 2 * tree.trunk * scale;
	const stiffness = TRUNK_MODULUS * Math.PI / 64 * D ** 4;
	const [ rx, ry ] = tree.crown.radii;
	const area = Math.PI * rx * ry * scale * scale;
	const u = REFERENCE_SPEED * logLaw( tree.crown.centre[ 1 ] * scale );
	const drag = 0.5 * AIR_DENSITY * CROWN_DRAG.c * Math.pow( u, 2 + CROWN_DRAG.v ) * area;
	return drag * H * H / stiffness;

}

/** The far level's cards (those of `part`): of each three in the record's order the third left
 * out (`drop`), the others enlarged about their centres to keep the crown's cover, in `positions`. */
export function thinCards( b: CanopyBuilder, positions: Float32Array, keep: number, part = 1 ): ( vertex: number ) => boolean {

	if ( keep >= 1 ) return () => false;
	const dropped = new Uint8Array( b.count );
	const step = Math.round( 1 / ( 1 - keep ) ), grow = Math.sqrt( 1 / keep );
	let card = 0;
	for ( let i = 0; i < b.count; i ++ ) {

		if ( b.mat[ i * 4 ] !== part ) continue;
		// a card's four corners in turn
		if ( card % step === step - 1 ) dropped.fill( 1, i, i + 4 );
		else for ( let c = 0; c < 3; c ++ ) {

			const centre = ( positions[ i * 3 + c ] + positions[ i * 3 + 3 + c ] + positions[ i * 3 + 6 + c ] + positions[ i * 3 + 9 + c ] ) / 4;
			for ( let k = 0; k < 4; k ++ ) positions[ ( i + k ) * 3 + c ] = centre + ( positions[ ( i + k ) * 3 + c ] - centre ) * grow;

		}
		card ++;
		i += 3;

	}
	return ( vertex ) => dropped[ vertex ] === 1;

}
