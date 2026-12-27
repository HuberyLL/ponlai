// What stands out from a machine to catch the sun or to give its heat away: a wing of cells on a mast that unfolds, a
// row of white plates on a pair of scissors, a field of cells on frames over the ground, a dish on its arm.
//
// All of them lie along x from their root, across y, and look toward z: whoever fixes one says where its root is and
// where the sun or home lies ( Outfit.ts, `outfitAt` ).
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { latticeBars } from './Lattices.ts';
import { type Outfit, outfit, thingAt } from './Outfit.ts';
import type { Bar } from './Skeleton.ts';

export interface Wing {
	/** how long and how broad it is, metres, from the end of its boom */
	long: number;
	wide: number;
	/** how far its root stands off what it is fixed to */
	boom?: number;
	/** how many sheets of cells lie side by side, and how wide the gap for the mast between them is */
	sheets?: number;
	gap?: number;
	/** how long one stiff plate is along the wing */
	plate: number;
	/** `lattice`: a thin mast of many bays; `beam`: one tube; `scissors`: arms that unfolded it */
	mast?: 'lattice' | 'beam' | 'scissors' | 'none';
	/** a box at its root and one at its tip, that it was folded into */
	boxes?: boolean;
	of?: string;
}
const strut = ( of: string, from: Vec, to: Vec, thick: number, round = true ): Bar => ( { as: 'strut', of, from, to, high: thick, wide: thick, ...round ? { round } : {}, off: [ 0, 0, 1 ] } );

/** Cells on a mast. */
export function cellWing( { long, wide, boom = 1, sheets = 2, gap = 0.7, plate, mast = 'lattice', boxes = true, of = 'cells' }: Wing ): Outfit {

	const out = outfit(), n = Math.max( 1, Math.round( long / plate ) ), p = long / n, broad = ( wide - gap * ( sheets - 1 ) ) / sheets;
	for ( let j = 0; j < sheets; j ++ ) {

		const y = ( j - ( sheets - 1 ) / 2 ) * ( broad + gap );
		// ( a sheet that was folded never lies quite flat again )
		for ( let i = 0; i < n; i ++ ) out.things.push( thingAt( of, [ boom + ( i + 0.5 ) * p, y, 0.02 * ( i % 2 ) ], [ p - 0.012, broad, 0.02 ], [ 0.012 * ( i % 2 ? 1 : - 1 ), 0, 1 ], [ 1, 0, 0 ], i % 3 ) );
		if ( boxes ) for ( const [ x, deep ] of [ [ boom - 0.16, 0.3 ], [ boom + long + 0.1, 0.18 ] ] ) out.things.push( thingAt( 'wing box', [ x, y, - 0.12 ], [ deep, broad + 0.1, 0.26 ], [ 0, 0, 1 ] ) );

	}
	if ( mast === 'lattice' ) out.bars.push( ...latticeBars( [ boom - 0.2, 0, - 0.24 ], [ boom + long + 0.1, 0, - 0.24 ], { of: 'mast', sides: 4, foot: 0.42, bay: 0.62, web: 'crossed', chord: 0.035, brace: 0.012 } ) );
	else if ( mast === 'beam' ) out.bars.push( strut( 'wing beam', [ 0, 0, - 0.08 ], [ boom + long, 0, - 0.08 ], 0.11 ) );
	else if ( mast === 'scissors' ) for ( let i = 0; i < n; i ++ ) for ( const e of [ - 1, 1 ] ) out.bars.push( strut( 'wing arm', [ boom + i * p, - e * 0.3 * broad, - 0.1 - 0.05 * e ], [ boom + ( i + 1 ) * p, e * 0.3 * broad, - 0.1 - 0.05 * e ], 0.06, false ) );
	// ---- the joint it turns on, and arms from it to the boxes
	if ( boom > 0.4 ) { out.things.push( thingAt( 'joint', [ 0, 0, 0 ], [ 0.7, 0.7, Math.min( 0.8, boom - 0.2 ) ], [ 1, 0, 0 ], [ 0, 1, 0 ] ) ); out.bars.push( strut( 'wing beam', [ 0.2, 0, - 0.1 ], [ boom - 0.1, 0, - 0.14 ], 0.22 ) ); if ( boxes ) for ( const e of [ - 1, 1 ] ) out.bars.push( strut( 'wing beam', [ 0.3 * boom, 0, - 0.12 ], [ boom - 0.2, e * 0.36 * wide, - 0.12 ], 0.07 ) ); }
	return out;

}

/** White plates that give heat away, hinged to one another; warm pipes run along both their edges. */
export function radiatorWing( { long, wide, boom = 0.8, plate, of = 'radiator' }: Pick<Wing, 'long' | 'wide' | 'boom' | 'plate' | 'of'> ): Outfit {

	const out = outfit(), n = Math.max( 1, Math.round( long / plate ) ), p = long / n;
	for ( let i = 0; i < n; i ++ ) {

		const e = i % 2 ? 1 : - 1;
		out.things.push( thingAt( of, [ boom + ( i + 0.5 ) * p, 0, 0 ], [ p - 0.09, wide, 0.05 ], [ 0.05 * e, 0, 1 ], [ 1, 0, 0 ], i % 3 ) );
		for ( const y of [ - 0.42, 0, 0.42 ] ) out.things.push( thingAt( 'hinge', [ boom + i * p, y * wide, 0 ], [ 0.14, 0.1, 0.08 ], [ 0, 0, 1 ] ) );
		for ( const s of [ - 1, 1 ] ) out.bars.push( strut( 'wing arm', [ boom + i * p, - s * 0.34 * wide, - 0.12 - 0.04 * s ], [ boom + ( i + 1 ) * p, s * 0.34 * wide, - 0.12 - 0.04 * s ], 0.045, false ) );

	}
	for ( const y of [ - 0.47, 0.47 ] ) out.bars.push( strut( 'warm pipe', [ 0.1, y * 0.4 * wide, - 0.05 ], [ boom, y * wide, - 0.03 ], 0.05 ) );
	out.things.push( thingAt( 'joint', [ 0, 0, 0 ], [ 0.55, 0.55, 0.45 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ) );
	out.bars.push( strut( 'wing beam', [ 0.3, 0, - 0.06 ], [ boom, 0, - 0.06 ], 0.16 ) );
	return out;

}

/** Cells on frames that stand on the ground, in rows that do not shade one another: `rows` of them, each `long`, their plates `high` and leaned back by so many radians toward the sun's height. The first row's middle is at 0, the next ones lie behind. */
export function cellField( { rows, long, high, apart, lean, plate = 1.2, foot = 0.6 }: { rows: number; long: number; high: number; apart: number; lean: number; plate?: number; foot?: number } ): Outfit {

	const out = outfit(), n = Math.max( 1, Math.round( long / plate ) ), p = long / n, c = Math.cos( lean ), s = Math.sin( lean );
	for ( let r = 0; r < rows; r ++ ) {

		const z = - r * apart, y = foot + high / 2 * s;
		for ( let i = 0; i < n; i ++ ) out.things.push( thingAt( 'cells', [ ( i + 0.5 ) * p - long / 2, y, z ], [ p - 0.04, high, 0.02 ], [ 0, c, s ], [ 1, 0, 0 ], ( i + r ) % 3 ) );
		for ( const e of [ - 1, 1 ] ) out.bars.push( strut( 'frame', [ - long / 2, y + e * 0.3 * high * s - 0.05, z - e * 0.3 * high * c ], [ long / 2, y + e * 0.3 * high * s - 0.05, z - e * 0.3 * high * c ], 0.05, false ) );
		for ( let i = 0; i <= n; i += 2 ) { const x = i * p - long / 2; for ( const e of [ - 1, 1 ] ) { const top: Vec = [ x, y + e * 0.3 * high * s - 0.06, z - e * 0.3 * high * c ]; out.bars.push( strut( 'frame', [ x, 0, top[ 2 ] ], top, 0.045, false ) ); out.things.push( thingAt( 'pad', [ x, 0, top[ 2 ] ], [ 0.28, 0.28, 0.03 ], [ 0, 1, 0 ] ) ); } }

	}
	return out;

}

/** A dish on an arm: it looks toward z, its back `boom` before its root. */
export function dishOnArm( radius: number, boom = 1, of = 'dish' ): Outfit {

	return outfit( { things: [ thingAt( of, [ 0, 0, boom ], [ 2 * radius, 2 * radius, 0.36 * radius ], [ 0, 0, 1 ] ), thingAt( 'joint', [ 0, 0, 0 ], [ 0.34, 0.34, 0.3 ], [ 0, 0, 1 ] ) ], bars: [ strut( 'wing beam', [ 0, 0, 0.1 ], [ 0, 0, boom ], 0.1 ) ] } );

}
