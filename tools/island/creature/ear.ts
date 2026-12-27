// An ear: a sheet rolled into a cone, open on one side. The body's ear is pulled onto it, and what lies
// on the ear ( its hair, its edges ) is placed on it by height and by how far round.
import { add, cross, size, squareTo, sub, throughout, times, type Vec, unit } from '../../../packages/render/creature/Vec.ts';

export interface EarSheet {
	/** the middle of its foot and its tip */
	at: Vec;
	tip: Vec;
	/** where its opening looks */
	face: Vec;
	/** at each share of its height: the roll's radius, how far the sheet goes round to the front and to the back edge ( degrees from the ridge ), how far the ridge stands behind the axis */
	rows: { at: number; round: number; front: number; back: number; ridge: number; thick: number }[];
}

/**
 * A place on an ear's sheet: at a share of its height, and round it from - 1, its back edge, over 0, the
 * ridge, to 1, its front edge ( the one nearer the head's middle ). `out` is the way its back looks there,
 * `up` and `front` lead along the sheet to its tip and to its front edge.
 */
export function onEar( ear: EarSheet, height: number, round: number ): { at: Vec; out: Vec; up: Vec; front: Vec } {

	const A = unit( sub( ear.tip, ear.at ) ), C = squareTo( times( ear.face, - 1 ), A ), side = cross( A, C ), B = side[ 0 ] > 0 ? times( side, - 1 ) : side, row = ( f: ( r: EarSheet['rows'][ number ] ) => number ) => throughout( ear.rows.map( ( r ) => r.at ), ear.rows.map( f ) )( height );
	const r = row( ( q ) => q.round ), a = round * row( ( q ) => round > 0 ? q.front : q.back ) * Math.PI / 180, s = Math.sin( a ), c = Math.cos( a );
	return { at: add( add( add( ear.at, A, height * size( sub( ear.tip, ear.at ) ) ), B, r * s ), C, row( ( q ) => q.ridge ) - r + r * c ), out: add( times( B, s ), C, c ), up: A, front: add( times( B, c ), C, - s ) };

}
