// The buildings of India as plans: a temple of the north whose tower is made of itself, a tower of the south and its
// gate, a mound with its rail, a tomb, a front of windows, a well, a hall of pillars. Each is a function of its numbers;
// what it is made of stands in a list ( Lists.ts ).
//
// A temple stands along x, its entrance toward + x, and is seen from the south ( + z ). Everything else has its
// front toward + z.
import { type Corner, type Opens, type Pile, type Point, type Skeleton, type SteppedPlan, type StoreyLayer, type StoreyPiece, bones, carried, fourfold, moved, pileHigh, piled, steppedRing, tapered, together } from '../../../render/building.ts';
import { about, crowned, flight, mass, oblong } from '../ancient/Shapes.ts';
import { arched, basin, domed, paved, portal, slender } from '../desert/Planning.ts';
import { SPIRE_CURVE } from './Copies.ts';
import { along, coursed, domeRings, ngon, put, round, spread } from './Shapes.ts';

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
	// ( each stands half and more inside the next: only its face and its shoulders come out, and all of them lean to one top )
	for ( const [ by, up, size ] of [ [ 0.9, - 0.1, 0.37 ], [ 0.74, 0.02, 0.51 ], [ 0.56, 0.06, 0.63 ], [ 0.37, 0.12, 0.74 ] ] ) clad( 0, by * half, up * tower, size * h );
	for ( const [ across, by, up, size ] of [ [ 0.4, 0.84, 0, 0.22 ], [ 0.6, 0.86, - 0.004, 0.17 ], [ 0.36, 0.7, 0.1, 0.24 ], [ 0.53, 0.68, 0.085, 0.2 ], [ 0.32, 0.56, 0.21, 0.23 ], [ 0.27, 0.45, 0.34, 0.2 ] ] ) clad( across * half, by * half, up * tower, size * h );
	for ( const [ by, up, size ] of [ [ 0.79, 0, 0.31 ], [ 0.69, 0.09, 0.35 ], [ 0.6, 0.2, 0.36 ], [ 0.5, 0.33, 0.33 ] ] ) clad( by * half, by * half, up * tower, size * h, true );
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
	// ( the stair ends on the platform )
	const run = Math.min( 7.6, x0 - 0.5 - px - ph ), steps = Math.round( NORTH_PLINTH.high / 0.26 );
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

// ---- the south
/** The foot and the two storeys of a wall under a southern tower: a high plinth, pillars that stand half out of the wall, a figure in a niche between them, a cornice like a wave. */
const southWall = ( plinth: number, storeys: readonly number[] ): { high: number; layers: StoreyLayer[] } => coursed( [ [ 'mass', 'plinth', plinth, { beside: true, set: - 0.35 } ], [ 'band', 'slab', 0.2 * plinth, { set: - 0.75 } ], [ 'band', 'lotus', 0.16 * plinth, { set: - 0.6 } ], [ 'band', 'roll', 0.22 * plinth, { set: - 0.5 } ], [ 'band', 'groove', 0.08 * plinth, { set: - 0.35 } ], [ 'band', 'lion row', 0.2 * plinth, { set: - 0.32 } ], [ 'band', 'slab', 0.14 * plinth, { set: - 0.45 } ], ...storeys.flatMap( ( h ) => [ [ 'mass', 'wall', h, { beside: true } ], [ 'band', 'pilasters', 0.74 * h, { set: - 0.02 } ], [ 'band', 'wave', 0.26 * h ] ] as const ) ] );
export interface SouthTower { half: number; plinth: number; storeys: readonly number[]; tower: { count: number; high: number; curve: readonly Point[] }; head: number; /** the halls before it: how far from the middle, half as long and half as wide, how high */ halls: ReadonlyArray<{ x: number; half: Corner; plinth: number; storeys: readonly number[] }> }
/** What stands on each storey of a southern tower: a small dome at the corners, long roofs in the middle of the sides, niches between. */
const shrines = ( { size, mid, last, wide = 1.55 }: { size: number; mid: number; last: number; wide?: number } ): StoreyPiece[] => [ { of: 'corner shrine', step: 0, at: 0.6, set: 0.62 * size, wide: 40, size: 1.12 * size }, { of: 'niche shrine', step: 1, at: 0.6, set: 0.24 * size, wide: wide * size, size: 1.12 * size, storeys: [ 0, last ] }, { of: 'long shrine', step: mid, at: 0.6, set: 0.36 * size, size } ];
/** A tower of the south over a shrine, the entrance toward + x. */
export function southTower( { half, plinth, storeys, tower: { count, high, curve }, head, halls }: SouthTower ): Skeleton {

	const plan: SteppedPlan = { half: [ half, half ], steps: [ [ 0.74, 0.5 ], [ 0.3, 1.1 ] ] }, foot = southWall( plinth, storeys ), upper: SteppedPlan = { half: [ 0.95 * half, 0.95 * half ], steps: [ [ 0.76, 0.35 ], [ 0.26, 0.85 ] ] }, { widths, high: each } = tapered( count, high, curve ), S = 0.44 * each, pile: Pile = { plan: upper, foot: foot.high, widths, high: each, layers: coursed( [ [ 'mass', 'storey', 0.42 * each, { set: 0.75, beside: true } ], [ 'band', 'pilasters', 0.42 * each, { set: 0.72 } ], [ 'mass', 'storey', 0.18 * each, { set: 0.2, beside: true } ], [ 'band', 'wave', 0.18 * each, { set: 0.25 } ], [ 'mass', 'storey', 0.4 * each, { set: 1 } ] ] ).layers, pieces: shrines( { size: S, mid: 2, last: count - 1 } ) };
	// ( every corner has one shrine: the edges at a corner are two, one of each side )
	const body = piled( pile ), corners = body.corbels.filter( ( c ) => c.of === 'corner shrine' );
	corners.forEach( ( c, k ) => { const w = widths[ k ], d = ( 0.95 * half - 0.62 * S ) * w; c.places = ( [ [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ] as const ).map( ( [ x, z ] ) => ( { ...c.places[ 0 ], at: [ x * d, c.places[ 0 ].at[ 1 ], z * d ] } ) ); } );
	const top = foot.high + pileHigh( pile ), last = widths[ count - 1 ] * 0.95 * half;
	return together(
		piled( { plan, foot: 0, widths: [ 1 ], ...foot, pieces: niches( plinth, storeys, foot.high ) } ), body, bones( { corbels: [ put( 'south head', [ [ 0, top - 0.3, 0 ] ], 0, head ), fourfold( 'resting bull', [ 0.86 * last, 0.86 * last ], top - 0.2, 0.42 * head, { turned: true } ) ] } ),
		...halls.map( ( { x, half: h, plinth: p, storeys: all } ) => { const wall = southWall( p, all ); return together( piled( { plan: { half: h, steps: [ [ 0.7, 0.4 ] ] }, at: [ x, 0 ], foot: 0, widths: [ 1 ], ...wall, pieces: niches( p, all, wall.high ) } ), piled( { plan: { half: [ h[ 0 ] - 0.4, h[ 1 ] - 0.4 ], steps: [ [ 0.7, 0.4 ] ] }, at: [ x, 0 ], foot: wall.high, widths: [ 1 ], high: 1.3, layers: [ { as: 'mass', of: 'storey', high: 1, set: 0.6 } ], pieces: [ { of: 'long shrine', step: 0, at: 0, set: 0.2, wide: 2.6, size: 0.8 }, { of: 'long shrine', step: 1, at: 0, set: 0.2, wide: 2.6, size: 0.8 } ] } ) ); } ),
	);

}
/** Niches with a figure in each, on every storey of such a wall. */
const niches = ( plinth: number, storeys: readonly number[], all: number ): StoreyPiece[] => { let y = plinth; return storeys.flatMap( ( h ): StoreyPiece[] => { const at = y / all; y += h; return [ { of: 'niche', step: 1, at, set: 0.02, wide: 3.2, size: 0.72 * h / 2.6 }, { of: 'niche', step: 2, at, set: 0.02, size: 0.78 * h / 2.6 }, { of: 'niche', step: 0, at, set: 0.02, wide: 3.4, size: 0.66 * h / 2.6 } ]; } ); };

export interface GateTower { half: Corner; plinth: number; storeys: readonly number[]; tower: { count: number; high: number; curve: readonly Point[] }; door: readonly [ wide: number, high: number ]; head: number }
/** A gate of the south: a base of stone with a passage, and over it storey on storey crowded with painted figures under a long round roof. */
export function gateTower( { half: [ hx, hz ], plinth, storeys, tower: { count, high, curve }, door: [ dw, dh ], head }: GateTower ): Skeleton {

	const deep = 6, plan: SteppedPlan = { half: [ hx, hz ], steps: [ [ 0.66, 0.6 ], [ 0.32, 1.2 ], [ dw / 2 / hx, - deep, [ 0, 2 ] ] ] }, foot = southWall( plinth, storeys ), front = hz + 1.2, upper: SteppedPlan = { half: [ 0.95 * hx, 0.92 * hz ], steps: [ [ 0.74, 0.45 ], [ 0.2, 1 ] ] }, { widths, high: each } = tapered( count, high, curve ), S = 0.4 * each;
	const pile: Pile = { plan: upper, foot: foot.high, widths, high: each, layers: coursed( [ [ 'mass', 'painted wall', 0.52 * each, { set: 0.9, beside: true } ], [ 'band', 'crowd', 0.44 * each, { set: 0.86 } ], [ 'band', 'painted line', 0.08 * each, { set: 0.6 } ], [ 'mass', 'painted wall', 0.14 * each, { set: 0.35, beside: true } ], [ 'band', 'painted wave', 0.14 * each, { set: 0.35 } ], [ 'mass', 'painted wall', 0.34 * each, { set: 1.1, beside: true } ], [ 'band', 'low crowd', 0.3 * each, { set: 0.5 } ] ] ).layers, pieces: [ { of: 'painted niche', step: 2, at: 0, set: 0.75, size: 0.62 * each / 1.2 }, { of: 'painted guard', step: 1, at: 0, set: 0.5, wide: 3.6, size: 0.62 * each }, { of: 'painted shrine', step: 1, at: 0.66, set: 0.7, wide: 3.1, size: S }, { of: 'painted roof', step: 2, at: 0.66, set: 0.85, size: 0.92 * S }, { of: 'painted shrine', step: 0, at: 0.66, set: 0.7, wide: 2.8, size: S } ] };
	const top = foot.high + pileHigh( pile ), over = ( e: number, y: number, high: number, out: number, wide = dw / 2 + 0.05 ) => mass( 'jamb', oblong( - wide, wide, Math.min( e * ( hz - deep ), e * ( front + out ) ), Math.max( e * ( hz - deep ), e * ( front + out ) ) ), y, high );
	return together( piled( { plan, foot: 0, widths: [ 1 ], ...foot, pieces: niches( plinth, storeys, foot.high ).map( ( p ) => p.step === 2 ? { ...p, sides: [ 1, 3 ] } : p ) } ), piled( pile ), bones( { grounds: [ mass( 'dark', oblong( - dw / 2, dw / 2, deep - hz - 0.1, hz - deep + 0.1 ), 0, dh ), ...[ 1, - 1 ].flatMap( ( e ) => [ over( e, dh, foot.high - dh, 0.02 ), over( e, dh, 0.8, 0.5, dw / 2 + 0.9 ), ...[ - 1, 1 ].map( ( d ) => mass( 'jamb', about( 0.7, 0.9, d * ( dw / 2 + 0.35 ), e * ( front + 0.2 ) ), 0, dh ) ) ] ) ], corbels: [ put( 'gate head', [ [ 0, top - 0.2, 0 ] ], 0, head ) ] } ) );

}

// ---- the mound
export interface Mound { dome: { radius: number; high: number }; terrace: { radius: number; high: number }; rail: { radius: number; high: number }; gate: { out: number; high: number } }
/** A mound of cut stone with a walk round it, a rail of posts and lens-shaped bars, four gates. */
export function mound( { dome, terrace, rail, gate }: Mound ): Skeleton {

	const R = dome.radius, H = dome.high, y = terrace.high, line: Point[] = [ [ y - 0.4, R ], ...Array.from( { length: 13 }, ( _, k ): Point => { const t = ( k + 1 ) / 13; return [ y + t * H, R * Math.sqrt( 1 - ( 0.965 * t ) ** 2 ) ]; } ) ], bay = 1.16 * rail.high / 3.2, top = y + H - 0.15, gap = 2.15 * gate.high / 10;
	const railed = ( radius: number, foot: number, size: number, open = 0 ) => { const n = Math.round( 2 * Math.PI * radius / ( bay * size ) ), away = ( a: number ) => { const q = ( ( a + Math.PI / 4 ) % ( Math.PI / 2 ) ) - Math.PI / 4; return Math.abs( q ) * radius < open; }, ring = ngon( 96, radius ), coping = ring.map( ( p, i ) => [ p, ring[ ( i + 1 ) % 96 ] ] as const ).filter( ( [ a, b ] ) => ! away( ( Math.atan2( a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ] ) + 2 * Math.PI ) % ( 2 * Math.PI ) ) ); return bones( { corbels: [ round( 'rail bay', n, radius, foot, size * rail.high / 3.2, { skip: open ? away : undefined } ) ], bands: [ { of: 'coping', at: 0, size: 0.55 * size * rail.high / 3.2, on: coping.map( ( [ a, b ] ) => ( { from: [ a[ 0 ], foot + 2.72 * size * rail.high / 3.2, a[ 1 ] ], to: [ b[ 0 ], foot + 2.72 * size * rail.high / 3.2, b[ 1 ] ], thick: 0, head: [ [ 0, 1 ] ] } ) ) } ] } ); };
	const stairs = [ - 1, 1 ].map( ( e ) => ( { of: 'stair', from: [ e * 10.5, 0, terrace.radius + 1.05 ] as const, to: [ e * 1.6, y, terrace.radius + 1.05 ] as const, wide: 2, count: Math.round( y / 0.22 ), open: false } ) );
	return together(
		bones( { grounds: [ mass( 'terrace', ngon( 48, terrace.radius ), 0, y, 0.7 ), mass( 'terrace', oblong( - 1.8, 1.8, terrace.radius - 1.4, terrace.radius + 2.1 ), 0, y ), mass( 'box', about( 5.4, 5.4 ), top - 0.5, 1.6 ) ], flights: stairs.map( ( f ) => ( { ...f, from: [ ...f.from ], to: [ ...f.to ] } ) ), corbels: [ put( 'umbrellas', [ [ 0, top + 1, 0 ] ], 0, 1.3 ) ] } ),
		domeRings( 'dome', line, 64, 0.72 ), railed( rail.radius, 0, 1, gap ), railed( terrace.radius - 0.5, y, 0.36, 2 ),
		...[ 0, 1, 2, 3 ].map( ( k ): Skeleton => { const half = 3.3, foot = top - 0.1, side = [ [ - half, half ], [ half, half ], [ half, - half ], [ - half, - half ] ] as const, [ a, b ] = [ side[ k ], side[ ( k + 1 ) % 4 ] ]; return bones( { bands: [ along( 'coping', [ a, b ], foot + 1.35, 0.28 ) ], corbels: [ put( 'rail bay', spread( 11, 0.05, 0.95 ).map( ( t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, foot, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ] as const ), k, 0.5 ) ] } ); } ),
		...[ 0, 1, 2, 3 ].map( ( k ) => moved( railGate( gate.high, gap ), [ [ 0, 0, 1 ], [ 1, 0, 0 ], [ 0, 0, - 1 ], [ - 1, 0, 0 ] ][ k ].map( ( v ) => v * ( rail.radius + gate.out ) ) as [ number, number, number ], k * Math.PI / 2 ) ),
		...[ 0, 1, 2, 3 ].map( ( k ) => moved( bones( { corbels: [ ...[ - 1, 1 ].map( ( e ) => put( 'rail bay', spread( 3, 0.2, gate.out - 0.6 ).map( ( z ) => [ e * ( gap + 0.4 ), 0, - z ] as const ), 1, rail.high / 3.2 ) ) ], bands: [ - 1, 1 ].map( ( e ) => along( 'coping', [ [ e * ( gap + 0.4 ), 0 ], [ e * ( gap + 0.4 ), - gate.out ] ], 2.72 * rail.high / 3.2, 0.55 * rail.high / 3.2 ) ) } ), [ [ 0, 0, 1 ], [ 1, 0, 0 ], [ 0, 0, - 1 ], [ - 1, 0, 0 ] ][ k ].map( ( v ) => v * ( rail.radius + gate.out ) ) as [ number, number, number ], k * Math.PI / 2 ) ),
	);

}
/** A gate before such a rail: two square pillars with elephants on them, three beams that bow and end in coils, people on every face. */
function railGate( high: number, half: number ): Skeleton {

	const u = high / 10, p = 0.42 * u, foot = 4.3 * u, beams = [ 5.75, 7.05, 8.3 ].map( ( y ) => y * u ), wide = half + 1.05 * u, faces = ( z: number ) => ( z > 0 ? 0 : 2 );
	return bones( {
		grounds: [ - 1, 1 ].map( ( e ) => mass( 'gate pillar', about( 2 * p, 2 * p, e * half ), 0, foot ) ),
		corbels: [ put( 'gate elephants', [ - 1, 1 ].map( ( e ) => [ e * half, foot, 0 ] as const ), 0, u ), put( 'gate beam', beams.map( ( y ) => [ 0, y, 0 ] as const ), 0, wide / 3.2 ), ...beams.slice( 0, 2 ).map( ( y ) => put( 'gate post', spread( 5, - half, half ).map( ( x ) => [ x, y + 0.66 * u, 0 ] as const ), 0, 0.64 * u ) ), put( 'gate woman', [ [ half + p + 0.12 * u, foot + 0.05 * u, 0.12 ] ], 0, 1.4 * u ), put( 'gate woman', [ [ - half - p - 0.12 * u, foot + 0.05 * u, - 0.12 ] ], 2, 1.4 * u ), put( 'gate wheel', [ [ 0, beams[ 2 ] + 0.68 * u, 0 ] ], 0, u ), put( 'gate shield', [ - 1, 1 ].map( ( e ) => [ e * half, beams[ 2 ] + 0.68 * u, 0 ] as const ), 0, u ), ...[ - 1, 1 ].flatMap( ( s ) => beams.slice( 0, 2 ).map( ( y ) => put( 'gate rider', [ - 0.5, 0.5 ].map( ( x ) => [ x * half, y + 0.68 * u, s * 0.02 ] as const ), faces( s ), 0.6 * u ) ) ) ],
		bands: [ 1, - 1 ].flatMap( ( s ) => [ ...[ - 1, 1 ].flatMap( ( e ) => [ 0.7, 1.55, 2.4, 3.25 ].flatMap( ( y ) => [ along( 'gate folk', s > 0 ? [ [ e * half - p, p ], [ e * half + p, p ] ] : [ [ e * half + p, - p ], [ e * half - p, - p ] ], y * u, 0.72 * u ), along( 'gate line', s > 0 ? [ [ e * half - p, p ], [ e * half + p, p ] ] : [ [ e * half + p, - p ], [ e * half - p, - p ] ], ( y - 0.1 ) * u, 0.09 * u ) ] ) ), ...beams.map( ( y ) => along( 'gate folk', s > 0 ? [ [ - wide * 0.7, 0.24 * u ], [ wide * 0.7, 0.24 * u ] ] : [ [ wide * 0.7, - 0.24 * u ], [ - wide * 0.7, - 0.24 * u ] ], y + 0.1 * u, 0.46 * u ) ) ] ),
	} );

}

// ---- the tomb
export interface Tomb { plinth: readonly [ side: number, high: number ]; body: { side: number; cut: number; high: number }; portal: { wide: number; high: number; half: number; spring: number; rise: number; deep: number }; dome: { radius: number; drum: number; high: number; tip: number }; small: { out: number; radius: number }; tower: { high: number; radius: number }; pool?: readonly [ wide: number, long: number, away: number ] }
/** A tomb of white marble: a square with its corners cut off, a great niche in each side and two storeys of small ones beside them, a dome that swells, four small ones, four slender towers at the corners of its plinth. */
export function tomb( { plinth: [ P, ph ], body: { side, cut, high }, portal: gate, dome, small, tower, pool }: Tomb ): Skeleton {

	const h = side / 2, c = h - cut, on: Corner[] = [ [ - c, h ], [ c, h ], [ h, c ], [ h, - c ], [ c, - h ], [ - c, - h ], [ - h, - c ], [ - h, c ] ], long = 2 * c, wing = ( long - gate.wide ) / 2, slant = cut * Math.SQRT2, w = 0.56 * wing, storey = high / 2 - 0.5, niche = ( at: readonly number[], y: number, wide: number ) => arched( 'alcove', at, wide, y, storey - 1.2 - 0.62 * wide, 0.62 * wide, 'tudor', { ring: 0.3 } ), row = ( at: readonly number[], wide: number ) => [ niche( at, 0.5, wide ), niche( at, storey + 1, wide ) ], front = row( [ wing / 2, long - wing / 2 ], w ), corner = row( [ slant / 2 ], Math.min( w, 0.56 * slant ) );
	const face = portal( { wide: gate.wide, high: gate.high, thick: 1.2, half: gate.half, spring: gate.spring, rise: gate.rise, deep: gate.deep, comb: { cells: 6, tiers: 3 }, square: 0.5, bands: [ [ 'plain band', 0.6 ], [ 'script band', 1.5 ], [ 'plain band', 0.4 ] ], dado: 1.7, opens: [ arched( 'bare', gate.half, 4.6, 0.1, 5.2, 2.6 ), arched( 'screen', gate.half, 4, 10.6, 3.4, 2.4 ) ], sides: [ arched( 'alcove', gate.deep / 2 - 0.4, 2.8, 0.1, 5.2, 1.6 ), arched( 'alcove', gate.deep / 2 - 0.4, 2.8, 9.8, 3.6, 1.6 ) ], inner: 0.8, crown: null } ), top = ph + high, p = P / 2 - 0.6, mouth: Opens = { as: 'bare', at: long / 2, wide: 2 * gate.half + 0.6, foot: 0, high: high - 0.4 }, d = h + 0.9, throat = ( k: number ) => ( [ [ - 1, d - gate.deep - 0.9 ], [ 1, d - gate.deep - 0.9 ], [ 1, 0.98 * h - 0.3 ], [ - 1, 0.98 * h - 0.3 ] ] as const ).map( ( [ e, z ] ): Corner => { const u = e * ( gate.half + 0.3 ), c_ = Math.round( Math.cos( k * Math.PI / 2 ) ), s_ = Math.round( Math.sin( k * Math.PI / 2 ) ); return [ u * c_ + z * s_, z * c_ - u * s_ ]; } );
	// the ledges round the body end at the raised fronts, or they would run through the arches; a screen closes the back of every niche
	const round = ( [ x, z ]: Corner, k: number ): Corner => { const c_ = Math.round( Math.cos( k * Math.PI / 2 ) ), s_ = Math.round( Math.sin( k * Math.PI / 2 ) ); return [ x * c_ + z * s_, z * c_ - x * s_ ]; }, g = gate.wide / 2, ledges = [ 0, 1, 2, 3 ].flatMap( ( k ) => { const run = ( [ [ g, h ], [ c, h ], [ h, c ], [ h, g ] ] as const ).map( ( q ) => round( q, k ) ); return [ along( 'slab', run, top - 0.1, 0.5 ), along( 'slab', run, ph + high / 2 + 0.1, 0.35 ) ]; } );
	const deep = 3.08, m = ( c + h ) / 2 - deep * Math.SQRT1_2, backs = [ 0.5, storey + 1 ].flatMap( ( y ) => [ 0, 1, 2, 3 ].flatMap( ( k ) => { const set = ( q: Corner, side: number, wide: number ): Skeleton[ 'corbels' ][ number ] => { const [ x, z ] = round( q, k ); const a = ( k + side ) * Math.PI / 2; return { of: 'niche screen', size: 0.62 * wide, places: [ { at: [ x, ph + y, z ], along: [ Math.cos( a ), 0, - Math.sin( a ) ], out: [ Math.sin( a ), 0, Math.cos( a ) ], further: 0 } ] }; }; return [ ...[ - 1, 1 ].map( ( e ) => set( [ e * ( g + wing / 2 ), h - deep ], 0, w ) ), set( [ m, m ], 0.5, Math.min( w, 0.56 * slant ) ) ]; } ) );
	const chattri = ( x: number, z: number, y: number, r: number ) => together( bones( { corbels: [ put( 'kiosk', [ [ x, y, z ] ], 0, r ) ] } ), domed( { at: [ x, z ], foot: y + 1.86 * r, radius: 0.94 * r, drum: 0.16 * r, high: 1.2 * r, of: 'small dome', tip: 0.75 * r, thick: 0.3 } ) );
	return together(
		bones( { grounds: [ mass( 'plinth', about( P, P ), 0, ph ) ], bands: [ crowned( mass( 'plinth', about( P, P ), 0, ph ), 'slab', 0.5, ph - 0.5 ) ] } ), moved( carried( { on, of: 'marble wall', thick: 3.4, storeys: [ { high, opens: [ 0, 1, 2, 3 ].flatMap( () => [ [ ...front, mouth ], corner ] ) } ] } ), [ 0, ph, 0 ] ), bones( { corbels: backs, bands: ledges, floors: [ { as: 'roof', of: 'roof', corners: on.map( ( q ) => [ 0.98 * q[ 0 ], 0.98 * q[ 1 ] ] as const ), holes: [ 0, 1, 2, 3 ].map( throat ), top: top - 0.1, thick: 0.3, way: [ 1, 0, 0 ] } ] } ),
		...[ 0, 1, 2, 3 ].map( ( k ) => { const a = k * Math.PI / 2, x = Math.sin( a ), z = Math.cos( a ); return together( moved( face, [ x * d, ph, z * d ], a ), moved( bones( { grounds: [ mass( 'plinth', oblong( - gate.wide / 2, gate.wide / 2, - gate.deep - 1.8, - gate.deep - 0.8 ), high - 0.2, gate.high - high + 0.2 ), mass( 'shade', oblong( - 4, 4, - gate.deep - 4, - gate.deep - 2.4 ), 0, 16 ) ] } ), [ x * d, ph, z * d ], a ), moved( bones( { corbels: [ put( 'pinnacle', [ - 1, 1 ].map( ( e ) => [ e * ( gate.wide / 2 + 0.05 ), 0, 0 ] as const ), 0, ( gate.high + 2.6 ) / 10 ), put( 'small pinnacle', [ - 1, 1 ].map( ( e ) => [ e * c, 0, - 0.9 ] as const ), 0, ( high + 2.2 ) / 10 ) ] } ), [ x * d, ph, z * d ], a ) ); } ),
		domed( { at: [ 0, 0 ], foot: top - 0.1, radius: dome.radius, drum: dome.drum, high: dome.high, of: 'great dome', tip: dome.tip, belts: [ [ 'flower band', 0.76, 0.98 ] ], thick: 1 } ), ...[ [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ], [ - 1, 1 ] ].map( ( [ x, z ] ) => chattri( x * small.out, z * small.out, top, small.radius ) ),
		...[ [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ], [ - 1, 1 ] ].map( ( [ x, z ] ) => { const at: Corner = [ x * p, z * p ], r = tower.radius, H = tower.high - ph - 5.5; return together( bones( { grounds: [ mass( 'plinth', ngon( 8, 1.55 * r, at ), 0, ph + 0.9 ) ] } ), slender( { at, foot: ph + 0.9, tip: 0, stages: [ [ r, 0.37 ], [ 0.9 * r, 0.33 ], [ 0.8 * r, 0.3 ] ].map( ( [ q, t ] ) => ( { radius: q, high: t * H, of: 'marble shaft', balcony: { out: 0.85, high: 1.1, rail: 0.9, cells: 14, tiers: 2 } } ) ), cap: { as: 'none', high: 0 } } ), chattri( at[ 0 ], at[ 1 ], ph + 1 + H, 0.88 * r ) ); } ),
		...pool ? [ basin( pool[ 0 ], pool[ 1 ], [ 0, P / 2 + pool[ 2 ] + pool[ 1 ] / 2 ] ), paved( P + 10, pool[ 2 ] + pool[ 1 ] + 10, [ 0, P / 2 + ( pool[ 2 ] + pool[ 1 ] ) / 2 ], 0.02 ) ] : [],
	);

}

// ---- the front of windows
export interface WindowFront { /** how broad each bay is, how many beside one another */ bay: number; bays: number; /** how high each storey is, from below; the head of the front is round, and this many storeys stay as broad as it is */ rows: readonly number[]; full: number; deep: number; wing: readonly [ long: number, high: number ] }
/** A front that is nothing but windows: storeys of bays that stand out, each with three pierced screens and a small round roof. Its head is one round line: where that passes through a storey the bays are lower, and each has a roof of its own. */
export function windowFront( { bay, bays, rows, full, deep, wing: [ wl, wh ] }: WindowFront ): Skeleton {

	const grounds: Skeleton[ 'grounds' ] = [], corbels: Skeleton[ 'corbels' ] = [], bands: Skeleton[ 'bands' ] = [], base = rows.slice( 0, full ).reduce( ( t, r ) => t + r, 0 ), all = rows.reduce( ( t, r ) => t + r, 0 ), half = ( bays / 2 + 0.3 ) * bay;
	const line = ( x: number ) => base + ( all - base ) * Math.sqrt( 1 - ( x / half ) ** 2 ), at = Array.from( { length: bays }, ( _, i ) => ( i - ( bays - 1 ) / 2 ) * bay );
	let y = 0;
	rows.forEach( ( high, k ) => {

		const foot = y, back = - 0.28 * k, share = ( x: number ) => k < full ? 1 : Math.min( 1, ( line( x ) - foot ) / high ), here = at.map( ( x, i ) => ( { x, i, s: share( x ) } ) ).filter( ( b ) => b.s > 0.52 ), whole = here.filter( ( b ) => b.s === 1 );
		if ( whole.length ) { const e = whole[ whole.length - 1 ].x + bay / 2; grounds.push( mass( 'rose wall', oblong( - e, e, - deep, back ), foot, high ) ); bands.push( along( 'white line', [ [ - e, back ], [ e, back ] ], foot + high - 0.2, 0.2 ) ); }
		for ( const { x, s } of here ) if ( s < 1 ) { grounds.push( mass( 'rose wall', oblong( x - bay / 2, x + bay / 2, - deep, back ), foot, s * high ) ); bands.push( along( 'white line', [ [ x - bay / 2, back ], [ x + bay / 2, back ] ], foot + s * high - 0.18, 0.18 ) ); }
		const lay = ( parts: readonly string[], of: typeof here, high1: number ) => { for ( const { x, s } of of ) for ( const part of parts ) corbels.push( put( part, [ [ x, foot, back ] ], 0, s * high / high1 ) ); }, odd = here.filter( ( b ) => b.i % 2 === 1 ), even = here.filter( ( b ) => b.i % 2 === 0 );
		if ( ! k ) { lay( [ 'rose arch', 'rose arch lines' ], odd, 3.4 ); lay( [ 'bay foot', 'bay foot lines' ], even, 3.4 ); } else { lay( [ 'bay', 'bay lines', 'bay screens' ], even, 3 ); lay( [ 'small bay', 'small bay lines', 'small bay screens' ], odd, 3 ); }
		// ( whatever has nothing over it has a round roof )
		const next = rows[ k + 1 ], open = here.filter( ( { x, s } ) => next === undefined || s < 1 || k + 1 >= full && ( line( x ) - foot - high ) / next <= 0.52 );
		if ( open.length ) corbels.push( ...open.flatMap( ( { x, s } ) => [ put( 'gold tip', [ [ x, foot + s * high + 0.29 * bay, back - 0.3 ] ], 0, 0.8 ), put( 'round crest', [ [ x, foot + s * high, back - 0.3 ] ], 0, 0.96 * bay ) ] ) );
		y += high;

	} );
	const low = bays * bay / 2;
	for ( const e of [ - 1, 1 ] ) { const [ a, b ] = e < 0 ? [ - low - wl, - low ] : [ low, low + wl ]; grounds.push( mass( 'rose wall', oblong( a, b, - deep, - 0.9 ), 0, wh ) ); bands.push( along( 'white line', [ [ a, - 0.9 ], [ b, - 0.9 ] ], wh - 0.2, 0.3 ), along( 'white line', [ [ a, - 0.9 ], [ b, - 0.9 ] ], 0.5 * wh, 0.25 ) ); corbels.push( ...[ 0.1, 0.56 ].flatMap( ( t ) => [ 'rose window', 'rose window lines', 'rose window screens' ].map( ( of ) => put( of, spread( Math.round( wl / 2.4 ), a + 1.4, b - 1.4 ).map( ( x ) => [ x, t * wh, - 0.9 ] as const ), 0, 1 ) ) ) ); }
	return bones( { grounds, corbels, bands } );

}

// ---- the well
export interface StepWell { /** half the well's breadth at its rim, at its floor, how many terraces, how high each */ rim: number; floor: number; terraces: number; high: number; /** how far apart the flights stand */ flight: number; gallery: number }
/** A well as wide as a square: on three sides terrace under terrace, hundreds of small stairs in pairs down each; on the fourth rooms with balconies over one another. Its floor is at 0. */
export function stepWell( { rim, floor, terraces: n, high: h, flight: w, gallery }: StepWell ): Skeleton {

	const grounds: Skeleton[ 'grounds' ] = [], corbels: Skeleton[ 'corbels' ] = [], bands: Skeleton[ 'bands' ] = [], far = rim + 6, at = ( k: number ) => floor + ( rim - floor ) * k / n, top = n * h;
	for ( let k = 0; k < n; k ++ ) {

		const r = at( k ), y = k * h, count = Math.floor( 2 * r / w );
		// ( each terrace goes back under the next ones; only the side toward the well is seen )
		grounds.push( { ...mass( 'well wall', oblong( - far, - r, - far, far ), y, h ), seen: [ 1 ] }, { ...mass( 'well wall', oblong( r, far, - far, far ), y, h ), seen: [ 3 ] }, { ...mass( 'well wall', oblong( - r, r, - far, - r ), y, h ), seen: [ 0 ] } );
		const row = ( side: number ) => put( 'well stairs', Array.from( { length: count }, ( _, i ) => { const u = ( i - ( count - 1 ) / 2 ) * w; return side === 0 ? [ u, y, - r ] as const : side === 1 ? [ - r, y, - u ] as const : [ r, y, u ] as const; } ), side, h / 1.5 );
		corbels.push( row( 0 ), row( 1 ), row( 3 ) );

	}
	// the walk round the rim with its roof on pillars, on the three sides
	const arcade = ( line: readonly Corner[], side: number ) => { const [ a, b ] = line, l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), m = Math.round( l / 2.3 ); corbels.push( put( 'well pillar', spread( m + 1, 0, 1 ).map( ( t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, top, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ] as const ), side, gallery / 3 ) ); bands.push( along( 'well eave', line, top + gallery, 0.7 ) ); }, g = rim + 1.2, G = far - 0.4, roof = ( c: Corner[] ) => grounds.push( mass( 'well roof', c, top + gallery, 1.15 ) );
	arcade( [ [ - g, - g ], [ g, - g ] ], 0 ); arcade( [ [ - g, g ], [ - g, - g ] ], 1 ); arcade( [ [ g, - g ], [ g, g ] ], 3 );
	roof( oblong( - G, G, - G, - g + 0.3 ) ); roof( oblong( - G, - g + 0.3, - g + 0.3, G ) ); roof( oblong( g - 0.3, G, - g + 0.3, G ) );
	grounds.push( mass( 'well back', oblong( - G, G, - G - 0.5, - G ), top, gallery ), mass( 'well back', oblong( - G - 0.5, - G, - G, G ), top, gallery ), mass( 'well back', oblong( G, G + 0.5, - G, G ), top, gallery ) );
	// the fourth side: storeys of rooms behind pillars, two towers with balconies, the water before them
	const x = 0.6 * rim, tiers = [ [ 0, 0.3, floor + 0.2 ], [ 0.3, 0.52, floor + 3 ], [ 0.52, 0.76, floor + 5.5 ], [ 0.76, 1.12, floor + 7.5 ] ];
	for ( const [ a, b, z ] of tiers ) { const y0 = a * top, H = ( b - a ) * top; grounds.push( mass( 'well room', oblong( - x, x, z, far ), y0, 0.3 * H ), mass( 'shade', oblong( - x + 0.6, x - 0.6, z + 1.6, far ), y0 + 0.3 * H, 0.52 * H ), mass( 'well room', oblong( - x, x, z, far ), y0 + 0.82 * H, 0.18 * H ), ...[ - 1, 1 ].map( ( e ) => mass( 'well room', about( 3.4, 3, e * ( x - 1.5 ), z + 0.4 ), y0, H ) ) ); corbels.push( put( 'well arch', spread( Math.round( 1.4 * x / 2 ), - x + 4, x - 4 ).map( ( u ) => [ u, y0 + 0.3 * H, z + 0.3 ] as const ), 2, 0.52 * H / 2.6 ), put( 'well oriel', [ - 1, 1 ].map( ( e ) => [ e * ( x - 1.5 ), y0 + 0.28 * H, z - 1.1 ] as const ), 2, 0.6 * H / 3 ) ); bands.push( along( 'well eave', [ [ x, z ], [ - x, z ] ], y0 + 0.82 * H, 0.6 ) ); }
	for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < n; k ++ ) grounds.push( { ...mass( 'well wall', e < 0 ? oblong( - far, - x, at( k ), far ) : oblong( x, far, at( k ), far ), k * h, h ), seen: [ 2 ] } );
	return together( bones( { grounds, corbels, bands } ), paved( 2 * floor, 2 * floor, [ 0, 0 ], 0.3, 'green water' ) );

}

// ---- the hall of pillars
export interface PillarHall { /** how many pillars each way, how far apart */ columns: number; apart: number; pillar: number; plinth: number; /** the bays taken out of each corner, one step after another */ steps: number }
/** An open hall on a carved plinth: pillars of which each is a bundle, or a beast that rears before one; an eave that bends like a wave; a parapet of brick with small shrines. */
export function pillarHall( { columns: n, apart: a, pillar, plinth, steps }: PillarHall ): Skeleton {

	const h = n * a / 2, own = h - steps * a, plan: SteppedPlan = { half: [ own, own ], steps: Array.from( { length: steps }, ( _, k ) => [ ( own - ( k + 1 ) * a ) / own, ( k + 1 ) * a ] as const ) }, floor = plinth, ring = steppedRing( plan ), inside = ( x: number, z: number ) => { let is = false; ring.forEach( ( [ p, q ], i ) => { const [ u, v ] = ring[ ( i + 1 ) % ring.length ]; if ( q > z !== v > z && x < ( u - p ) * ( z - q ) / ( v - q ) + p ) is = ! is; } ); return is; };
	const spots = Array.from( { length: n * n }, ( _, i ): Corner => [ ( i % n - ( n - 1 ) / 2 ) * a, ( Math.floor( i / n ) - ( n - 1 ) / 2 ) * a ] ).filter( ( [ x, z ] ) => inside( x, z ) ), edge = spots.map( ( [ x, z ] ): number | null => ! inside( x, z + a ) ? 0 : ! inside( x + a, z ) ? 1 : ! inside( x, z - a ) ? 2 : ! inside( x - a, z ) ? 3 : null ), head = floor + pillar;
	return together(
		piled( { plan, foot: 0, widths: [ 1 ], ...coursed( [ [ 'mass', 'plinth', plinth, { beside: true, set: - 0.3 } ], [ 'band', 'slab', 0.2 * plinth, { set: - 0.7 } ], [ 'band', 'horse row', 0.3 * plinth, { set: - 0.32 } ], [ 'band', 'roll', 0.16 * plinth, { set: - 0.35 } ], [ 'band', 'elephant row', 0.22 * plinth, { set: - 0.3 } ], [ 'band', 'slab', 0.12 * plinth, { set: - 0.4 } ] ] ) } ),
		bones( { corbels: [ ...[ 0, 1, 2, 3 ].flatMap( ( side ) => { const mine = spots.filter( ( _, i ) => edge[ i ] === side ).map( ( [ x, z ] ) => [ x, floor, z ] as const ); return [ put( 'beast pillar', mine.filter( ( _, i ) => i % 2 === 0 ), side, pillar / 3.6 ), put( 'bundle pillar', mine.filter( ( _, i ) => i % 2 === 1 ), side, pillar / 3.6 ) ]; } ), put( 'plain pillar', spots.filter( ( _, i ) => edge[ i ] === null ).map( ( [ x, z ] ) => [ x, floor, z ] as const ), 0, pillar / 3.6 ) ].filter( ( c ) => c.places.length ), flights: [ flight( 'stair', [ 0, floor, h + 0.3 ], [ 0, 1 ], 1.4 * plinth, 0, 0.9 * a, 0.2 ) ], grounds: [ mass( 'cheek', about( 0.8, 2.6, - 0.5 * a - 0.45, h + 1.6 ), 0, 0.9 * plinth ), mass( 'cheek', about( 0.8, 2.6, 0.5 * a + 0.45, h + 1.6 ), 0, 0.9 * plinth ) ] } ),
		piled( { plan, foot: head, widths: [ 1 ], ...coursed( [ [ 'mass', 'beam', 0.6, { set: 0.35 } ], [ 'mass', 'beam', 0.9, { beside: true, set: 0.35 } ], [ 'band', 'wave eave', 1.05, { set: 0.3 } ], [ 'mass', 'brick', 0.95, { set: 0.7, beside: true } ], [ 'band', 'brick shrines', 1.5, { set: 0.85 } ] ] ) } ),
	);

}
