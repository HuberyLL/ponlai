// The buildings of India as plans: a temple of the north whose tower is made of itself, a tower of the south and its
// gate, a mound with its rail, a tomb, a front of windows, a well, a hall of pillars. Each is a function of its numbers;
// what it is made of stands in a list ( Lists.ts ).
//
// A temple stands along x, its entrance toward + x, and is seen from the south ( + z ). Everything else has its
// front toward + z.
import { type Corner, type Pile, type Skeleton, type SteppedPlan, type StoreyPiece, bones, fourfold, pileHigh, piled, tapered, together } from '../../../render/building.ts';
import { about, mass } from '../ancient/Shapes.ts';
import { SPIRE_CURVE } from './Copies.ts';
import { coursed, put, spread } from './Shapes.ts';

// ---- the north
/** The foot of a temple and its wall: a stack of mouldings with rows of beasts between them, then three rows of figures. */
const NORTH_PLINTH = coursed( [ [ 'mass', 'plinth', 3.9, { beside: true } ], [ 'band', 'slab', 0.5, { set: - 0.45 } ], [ 'band', 'lotus', 0.42, { set: - 0.3 } ], [ 'band', 'roll', 0.42, { set: - 0.16 } ], [ 'band', 'groove', 0.16 ], [ 'band', 'elephants', 0.46, { set: 0.02 } ], [ 'band', 'slab', 0.3, { set: - 0.12 } ], [ 'band', 'roll', 0.4, { set: - 0.04 } ], [ 'band', 'procession', 0.42, { set: 0.02 } ], [ 'band', 'slab', 0.26, { set: - 0.06 } ], [ 'band', 'lotus', 0.34 ], [ 'band', 'ledge', 0.22 ] ] );
const NORTH_WALL = coursed( [ [ 'mass', 'wall', 6.6, { beside: true } ], [ 'band', 'ledge', 0.34 ], [ 'band', 'figures', 1.36, { set: 0.02 } ], [ 'band', 'slab', 0.24 ], [ 'band', 'ledge', 0.26 ], [ 'band', 'figures', 1.2, { set: 0.02 } ], [ 'band', 'slab', 0.24 ], [ 'band', 'ledge', 0.26 ], [ 'band', 'figures', 0.98, { set: 0.02 } ], [ 'band', 'slab', 0.24 ], [ 'band', 'lotus', 0.3 ], [ 'band', 'eave', 0.62, { set: - 0.1 } ], [ 'band', 'groove', 0.16 ], [ 'band', 'slab', 0.4 ] ] );
export interface NorthTemple { platform: { wide: number; deep: number; high: number }; /** the shrine under the tower: where, its half breadth, how high its tower is over its wall */ shrine: { x: number; half: number; tower: number }; /** the halls toward the entrance, each lower than the last */ halls: ReadonlyArray<{ x: number; half: readonly [ number, number ]; roof: number; balcony?: number }>; porch: { x: number; half: number; roof: number } }
/** A temple of the north on its platform. */
export function northTemple( { platform, shrine, halls, porch }: NorthTemple ): Skeleton {

	const ground = platform.high, wallFoot = ground + NORTH_PLINTH.high, head = wallFoot + NORTH_WALL.high, out: Skeleton[] = [], body = ( plan: SteppedPlan, x: number, wall: boolean ) => { out.push( piled( { plan, at: [ x, 0 ], foot: ground, widths: [ 1 ], ...NORTH_PLINTH } ) ); if ( wall ) out.push( piled( { plan, at: [ x, 0 ], foot: wallFoot, widths: [ 1 ], ...NORTH_WALL } ) ); };
	const x0 = platform.wide / 2, base = mass( 'platform', about( platform.wide, platform.deep ), 0, ground );
	out.push( bones( { grounds: [ base ] } ), piled( { plan: { half: [ platform.wide / 2, platform.deep / 2 ] }, foot: ground - 0.5, widths: [ 1 ], ...coursed( [ [ 'band', 'slab', 0.5 ] ] ) } ), piled( { plan: { half: [ platform.wide / 2, platform.deep / 2 ] }, foot: 0, widths: [ 1 ], ...coursed( [ [ 'band', 'slab', 0.5, { set: - 0.2 } ], [ 'band', 'lotus', 0.35 ] ] ) } ) );
	// the shrine: every step of its plan goes on up the tower
	const { x, half, tower } = shrine, plan: SteppedPlan = { half: [ half, half ], steps: [ [ 0.74, 0.5 ], [ 0.46, 1.1 ] ] };
	body( plan, x, true );
	const h = 0.68 * half, y = head;
	out.push( ...spireOf( [ x, 0 ], y, h, tower ) );
	// smaller ones against it, one behind and over the other, and the smallest at the corners
	const clad = ( across: number, by: number, up: number, size: number, turned = false ) => out.push( bones( { corbels: [ fourfold( size > 1.45 ? 'half spire' : 'spirelet', [ across, by ], y + up, size, { at: [ x, 0 ], turned } ) ] } ) );
	for ( const [ by, up, size ] of [ [ 1.04, - 0.2, 0.42 ], [ 0.88, 0.6, 0.5 ], [ 0.68, 1.6, 0.58 ], [ 0.48, 3, 0.66 ] ] ) clad( 0, by * half, up, size * h );
	for ( const [ across, by, up, size ] of [ [ 0.44, 0.92, 0, 0.22 ], [ 0.62, 0.98, - 0.1, 0.16 ], [ 0.4, 0.78, 2.4, 0.24 ], [ 0.56, 0.74, 2.2, 0.2 ], [ 0.36, 0.64, 5, 0.22 ] ] ) clad( across * half, by * half, up, size * h );
	for ( const [ by, up, size ] of [ [ 0.92, 0, 0.3 ], [ 0.79, 2, 0.34 ], [ 0.67, 4.3, 0.34 ], [ 0.57, 7, 0.3 ] ] ) clad( by * half, by * half, up, size * h, true );
	// what stands before the tower's front: a gable of its own with a horseshoe on it
	out.push( bones( { corbels: [ put( 'tower gable', [ [ x + 0.86 * half, y + 2.6, 0 ] ], 1, 1 ) ] } ) );
	const balconies: Array<readonly [ x: number, z: number, side: number, wide: number ]> = [ [ x, half + 1.1, 0, 0.8 * half ], [ x, - half - 1.1, 2, 0.8 * half ], [ x - half - 1.1, 0, 3, 0.8 * half ] ];
	for ( const { x: at, half: [ hx, hz ], roof, balcony } of halls ) {

		const step: SteppedPlan = { half: [ hx, hz ], steps: [ [ 0.72, 0.5 ], ...balcony ? [ [ 0.5, balcony ] as const ] : [] ] };
		body( step, at, true );
		out.push( pyramidRoof( [ at, 0 ], head, Math.min( hx, hz ), roof, [ hx / Math.min( hx, hz ), hz / Math.min( hx, hz ) ] ) );
		if ( balcony ) balconies.push( [ at, hz + balcony, 0, 0.94 * hx ], [ at, - hz - balcony, 2, 0.94 * hx ] );

	}
	// the porch is open: a floor, four pillars, a roof
	const { x: px, half: ph, roof } = porch;
	out.push( piled( { plan: { half: [ ph, ph ] }, at: [ px, 0 ], foot: ground, widths: [ 1 ], ...NORTH_PLINTH } ), openBay( [ px, 0 ], wallFoot, ph, 4.4 ), pyramidRoof( [ px, 0 ], wallFoot + 5, ph, roof, [ 1, 1 ] ) );
	const run = 7.6, steps = Math.round( NORTH_PLINTH.high / 0.26 );
	out.push( bones( { flights: [ { of: 'stair', from: [ px + ph + run, ground, 0 ], to: [ px + ph - 0.2, wallFoot, 0 ], wide: 3.1, count: steps, open: false }, { of: 'stair', from: [ x0 + 6.6, 0, 0 ], to: [ x0 - 0.1, ground, 0 ], wide: 4, count: Math.round( ground / 0.25 ), open: false } ] } ) );
	for ( const [ bx, bz, side, wide ] of balconies ) out.push( balconied( [ bx, bz ], side, wide, wallFoot ) );
	return together( ...out );

}
/** The great spire over a shrine: its courses, the net of small horseshoes up the middle of its faces, the ribbed cushion and the vase. */
function spireOf( at: Corner, foot: number, half: number, high: number ): Skeleton[] {

	const B = 0.83 * high, count = 26, plan: SteppedPlan = { half: [ half, half ], steps: [ [ 0.72, 0.13 * half ], [ 0.42, 0.25 * half ] ] }, { widths, high: each } = tapered( count, B, SPIRE_CURVE ), pile: Pile = { plan, at, foot, widths, high: each, layers: coursed( [ [ 'mass', 'spire', 0.62 ], [ 'mass', 'spire groove', 0.38, { set: 0.09 } ] ] ).layers, pieces: [ { of: 'small arch', step: 2, at: 0.1, set: 0.03, wide: 0.9, size: 0.9 }, { of: 'small arch', step: 1, at: 0.1, set: 0.03, wide: 0.62, size: 0.6 }, { of: 'edge cushion', step: 0, at: 0.05, set: 0.16, size: 1, storeys: [ 3, 3 ] } ] };
	return [ piled( { ...pile, pieces: pile.pieces!.slice( 0, 2 ) } ), bones( { corbels: [ put( 'tower head', [ [ at[ 0 ], foot + pileHigh( pile ), at[ 1 ] ] ], 0, ( high - B ) / 3.4 ) ] } ) ];

}
/** A roof in slabs that shrinks to a bell: every slab with its small arches, small roofs of the same kind on its corners. */
function pyramidRoof( at: Corner, foot: number, half: number, high: number, [ kx, kz ]: readonly [ number, number ] ): Skeleton {

	const { widths, high: each } = tapered( Math.max( 5, Math.round( high / 0.62 ) ), 0.8 * high, [ [ 0, 1 ], [ 0.5, 0.66 ], [ 1, 0.24 ] ] ), pile: Pile = { plan: { half: [ half * kx, half * kz ], steps: [ [ 0.6, 0.07 * half ], [ 0.3, 0.15 * half ] ] }, at, foot, widths, high: each, layers: coursed( [ [ 'mass', 'roof slab', 0.55 ], [ 'mass', 'spire groove', 0.45, { set: 0.24 } ] ] ).layers, pieces: [ { of: 'small arch', step: 2, at: 0.1, set: 0.05, wide: 0.8, size: 0.8 }, { of: 'small roof', step: 0, at: 0.5, set: 0.42, wide: 1.2, size: 0.52 } ] };
	return together( piled( pile ), bones( { corbels: [ put( 'roof bell', [ [ at[ 0 ], foot + pileHigh( pile ), at[ 1 ] ] ], 0, 0.2 * high / 1.7 ), fourfold( 'tower gable', [ 0, 0.86 * half * Math.min( kx, kz ) ], foot + 0.14 * high, 0.55, { at } ) ] } ) );

}
/** An open bay: pillars at its corners on a seat with a sloping back, a deep eave. */
function openBay( [ x, z ]: Corner, y: number, half: number, high: number ): Skeleton {

	const e = half - 0.35, corners = [ [ x - e, y, z + e ], [ x + e, y, z + e ], [ x - e, y, z - e ], [ x + e, y, z - e ] ] as const;
	return together( bones( { corbels: [ put( 'pillar', corners, 0, high / 3 ) ] } ), piled( { plan: { half: [ half, half ] }, at: [ x, z ], foot: y + high, widths: [ 1 ], ...coursed( [ [ 'mass', 'beam', 0.6, { beside: true } ], [ 'band', 'eave', 0.6, { set: - 0.25 } ] ] ) } ), piled( { plan: { half: [ half, half ] }, at: [ x, z ], foot: y, widths: [ 1 ], ...coursed( [ [ 'band', 'seat', 0.9, { set: 0.2 } ] ] ) } ) );

}
/** Where air and light come in: a seat between short pillars, the dark behind them, a deep eave, a small roof in slabs. */
function balconied( [ x, z ]: Corner, side: number, wide: number, y: number ): Skeleton {

	const [ dx, dz ] = side % 2 ? [ side === 1 ? 1 : - 1, 0 ] : [ 0, side ? - 1 : 1 ], half: [ number, number ] = side % 2 ? [ 0.8, wide / 2 ] : [ wide / 2, 0.8 ], at: Corner = [ x + dx * 0.5, z + dz * 0.5 ], ends = spread( 3, - wide / 2 + 0.3, wide / 2 - 0.3 ), lay = ( u: number, out: number ): readonly [ number, number, number ] => side % 2 ? [ at[ 0 ] + dx * out, y + 1.1, at[ 1 ] + u ] : [ at[ 0 ] + u, y + 1.1, at[ 1 ] + dz * out ];
	return together(
		piled( { plan: { half }, at, foot: y - NORTH_PLINTH.high, widths: [ 1 ], ...NORTH_PLINTH } ), piled( { plan: { half }, at, foot: y, widths: [ 1 ], ...coursed( [ [ 'mass', 'plain wall', 1.1, { beside: true } ], [ 'band', 'ledge', 0.3 ], [ 'band', 'procession', 0.5, { set: 0.02 } ], [ 'band', 'slab', 0.3 ], [ 'band', 'seat', 0.75, { set: 0.05 } ], [ 'mass', 'shade', 1.65, { set: 0.62 } ], [ 'mass', 'beam', 0.34, { beside: true } ], [ 'band', 'eave', 0.62, { set: - 0.15 } ], [ 'mass', 'roof slab', 0.3, { set: 0.1 } ], [ 'mass', 'roof slab', 0.28, { set: 0.35 } ], [ 'mass', 'roof slab', 0.26, { set: 0.55 } ] ] ) } ),
		bones( { corbels: [ put( 'short pillar', ends.map( ( u ) => lay( u, 0.52 ) ), side, 1 ) ] } ),
	);

}
export type { StoreyPiece };
