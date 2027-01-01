// Stones by themselves: a crystal that grew loose, many on one root, a pearl, pills, a lump of ore that shows what is
// in it, a stone cut and polished.
import { type Carved, type DrawnStroke as Stroke, type HeldItem as Item, type Placed, crystalOf } from '../../../../packages/render/making.ts';
import { clusterOf } from '../../../../packages/render/making.ts';
import { type Ornament, type Pieces, type Stuff, STAND, TAU, filling, put } from './Kit.ts';

type Look = Omit<Carved, 'form' | 'carved'>;
export type Stoned =
	/** half as long and as thick as said, closed at both ends */
	| { as: 'crystal'; stuff: Stuff; long: number; thick: number; uneven?: number; steep?: number; sides?: number }
	| { as: 'cluster'; stuff: Stuff; count: number; long: readonly [ number, number ]; spread: number; root: Look; size: readonly [ number, number, number ] }
	/** balls in a heap; `of`: what goes round each, and `ground`: cut in and not raised */
	| { as: 'balls'; stuff: Stuff; r: number; count?: number; of?: readonly Ornament[] }
	| { as: 'ore'; stuff: Stuff; root: Look; size: readonly [ number, number, number ]; count: number };

export function stoneOf( n: Stoned, seed: number ): Item {

	const pieces: Pieces = {}, held = ( w: number ): Item[ 'grips' ] => ( { fingers: { from: [ - 0.5 * w, 0, 0 ], to: [ 0.5 * w, 0, 0 ], palm: [ 0, 1, 0 ], worn: 0.1 } } );
	switch ( n.as ) {

		case 'crystal': pieces.stone = { by: 'forming', of: { ...n.stuff.look, form: crystalOf( { long: n.long, thick: n.thick, both: true, uneven: n.uneven ?? 0.75, steep: n.steep ?? 1.15, sides: n.sides }, seed ) } }; return { pieces, grips: held( n.long ), down: [ 0, - 1, 0 ] };
		case 'cluster': {

			const [ w, h, d ] = n.size;
			pieces.root = { by: 'forming', of: { ...n.root, form: { kind: 'ball', size: [ w, h, d ] } } };
			pieces.stones = { by: 'forming', at: [ 0, 0.22 * h, 0 ], of: { ...n.stuff.look, form: { kind: 'joined', of: clusterOf( { count: n.count, long: n.long, thick: [ 0.24, 0.4 ], spread: n.spread, lean: 0.75, uneven: 0.6 }, seed ) } } };
			return { pieces, grips: held( w ), down: [ 0, - 1, 0 ] };

		}
		case 'balls': {

			const { stuff, r, count = 1, of = [] } = n, places = heap( count, r ), bands: Stroke[] = filling( stuff, of, [ TAU * r / 3, 0.8 * r ] );
			pieces.balls = { by: 'forming', times: places.map( ( at, k ) => ( { at, turn: [ 0.35 * Math.sin( 2 * k ) + 0.2, 1.3 * k, 0.3 * Math.sin( 3 * k + 1 ) ] } ) ), of: { ...stuff.look, form: { kind: 'joined', of: [ { form: { kind: 'ball', size: [ 2 * r, 2 * r, 2 * r ] }, turn: STAND, carved: put( bands, 'carved', 'round', { times: 3 } ) } ] } } };
			return { pieces, grips: held( r ), down: [ 0, - 1, 0 ] };

		}
		case 'ore': {

			const [ w, h, d ] = n.size, vein = Array.from( { length: n.count }, ( _, k ): Placed => { const a = 1.1 + 2.4 * ( k * 0.618 % 1 ), b = 2.5 * k + seed, out = 0.45, p = [ Math.cos( a ) * Math.cos( b ), Math.sin( a ), Math.cos( a ) * Math.sin( b ) ]; return { form: crystalOf( { long: 0.3 * h, thick: 0.24 * h, uneven: 0.7 }, seed + k ), at: [ p[ 0 ] * out * w, p[ 1 ] * out * h, p[ 2 ] * out * d ], turn: [ 0, - Math.atan2( p[ 2 ], p[ 0 ] ), 0 ] }; } );
			pieces.rock = { by: 'forming', of: { ...n.root, form: { kind: 'ball', size: [ w, h, d ] } } };
			pieces.vein = { by: 'forming', of: { ...n.stuff.look, form: { kind: 'joined', of: vein } } };
			return { pieces, grips: held( w ), down: [ 0, - 1, 0 ] };

		}

	}

}

/** Where so many balls lie that were put down in a heap: three, one on them, and round these. */
function heap( count: number, r: number ): Array<readonly [ number, number, number ]> {

	const q = 1.02 * r, out: Array<readonly [ number, number, number ]> = [], rows = [ [ 0, 0 ], [ 2, 0 ], [ 1, 1.732 ], [ - 1, 1.732 ], [ - 2, 0 ], [ - 1, - 1.732 ], [ 1, - 1.732 ] ] as const, upper = [ [ 1, 0.577 ], [ - 1, 0.577 ], [ 0, - 1.155 ] ] as const, low = Math.min( rows.length, count <= 1 ? 1 : count <= 4 ? 3 : 7 );
	for ( let k = 0; k < Math.min( count, low ); k ++ ) out.push( [ rows[ k ][ 0 ] * q, 0, rows[ k ][ 1 ] * q ] );
	for ( let k = 0; k < Math.min( 3, count - low ); k ++ ) out.push( [ upper[ k ][ 0 ] * q, 1.633 * q, upper[ k ][ 1 ] * q ] );
	return out;

}
