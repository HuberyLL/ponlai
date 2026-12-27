// The same way of planting on buildings of other ages, each twice: with a gardener, and long after the last one went. The
// skeletons are those of their own ages, asked for as they are; only the two numbers and the state they are in differ.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type SoilBed, type Decay, type Skeleton, bones, box, lotAt } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { ANCIENT_WHOLES } from '../ancient/Wholes.ts';
import { wellHouse } from '../china/Yards.ts';
import { flats } from '../city/Houses.ts';
import { abbeyChurch } from '../europe/Churches.ts';
import { type GreenPlace, bed, plant } from './Place.ts';
import type { Green } from './Planting.ts';
import type { Climate } from './Plants.ts';

/** Whether somebody still tends it. */
export type Kept = 'tended' | 'left';
const lawn = ( w: number, d: number, at: readonly [ number, number ] = [ 0, 0 ], of = 'garden' ): Skeleton => bones( { floors: [ { as: 'floor', corners: box( w, d, at ), holes: [], top: - 0.01, thick: 0.3, way: [ 1, 0, 0 ], of } ] } );
/** The ground about a building: short grass where it is mown; where it is not one mixed meadow, worn through to the earth here and there, with a path that somebody still takes to the door. */
export const about = ( kept: Kept, climate: Climate, reach: ( x: number, z: number ) => boolean, door = 0 ) => ( {
	on: [ 'garden' ], much: 1, wild: kept === 'left' ? 1 : 0.15, adds: [], around: 0, step: 0.5, climbs: [], stranglers: [], ...kept === 'left' ? MEADOWS[ climate ] : { kinds: 'young-turf' },
	only: ( [ x, , z ]: Readonly<Vec> ) => reach( x, z ) && ( kept === 'tended' || Math.abs( x - door - 1.1 * noise3( 0.5, 3.1, z / 5 ) - 0.12 * Math.max( 0, z - 8 ) ) > 0.38 + 0.25 * noise3( x / 0.7, 1, z / 0.7 ) && noise3( x / 3.3, 7.7, z / 2.1 ) + 0.5 * noise3( x / 0.9, 2.2, z / 0.9 ) < 0.36 ),
} );
const MEADOWS: Readonly<Record<string, Pick<Green, 'kinds' | 'likes' | 'layers'>>> = {
	mild: { kinds: 'meadow-grass weeds shield-fern elder litter round-leaf violet-grass plume-grass wall-flower', likes: { 'meadow-grass': 5, weeds: 1.6, litter: 0.6, 'round-leaf': 0.8, 'violet-grass': 0.12, 'plume-grass': 0.08, 'shield-fern': 1.6 }, layers: { shrub: 0.2, herb: 0.36 } },
	warm: { kinds: 'soft-grass weeds sword-fern fan-palm shimmer-leaf litter round-leaf violet-grass umbrella-leaf creeping-leaf', likes: { 'soft-grass': 2.4, 'violet-grass': 0.12, 'sword-fern': 0.45 }, layers: { shrub: 0.4, herb: 0.45 } },
};

/** A block of flats, five storeys of concrete panels. */
export function oldFlats( kept: Kept ): GreenPlace {

	const house = flats( 'wllswwllsW', 'WwwWww', { storeys: 5, high: 2.8, foot: 0.6, deep: 12 } );
	return { climate: 'mild', seed: 2, parts: [ { by: 'panels', house }, { by: 'garden', house: lawn( 80, 60 ) } ], green: [ kept === 'left' ? { on: [ 'panels' ], much: 0.75, wild: 1, step: 0.35 } : { on: [ 'panels' ], much: 0.8, wild: 0.08, step: 0.35 }, about( kept, 'mild', ( x, z ) => z > 6.8 && z < 22 && Math.abs( x ) < 26 && ( kept === 'left' || Math.abs( z - 9.2 ) > 1 ), 3 ) ] };

}

/** A small abbey church of cut stone; left to itself its roof has come down, and what stands is a hill of its own. */
export function abbey( kept: Kept ): GreenPlace {

	const decay: Decay | undefined = kept === 'left' ? { crooked: 0.2, lean: [ 0.01, 0 ], worn: 0.75, fallen: 0.62, mended: 0 } : undefined;
	return { climate: 'mild', seed: 5, set: kept === 'tended' ? [ plant( 'tiered-pine', [ 15.5, 0, 9 ], 0.9, 1, 1 ), ...[ - 21, - 13, - 4, 6, 17, 25 ].map( ( x, i ) => plant( 'slender-tree', [ x, 0, - 19 - 3 * ( i % 2 ) ], 1.5 + 0.12 * ( i % 3 ), i, 1 + i % 3 ) ) ] : [], parts: [ { by: 'abbey', house: abbeyChurch(), decay }, { by: 'garden', house: lawn( 80, 70 ) } ], green: [ kept === 'left' ? { on: [ 'abbey' ], much: 0.8, wild: 1, step: 0.4 } : { on: [ 'abbey' ], much: 0.55, wild: 0.1, step: 0.4, adds: [ 'foot' ], climbs: [ [ - 9.6, 0, 3.4 ] ] }, about( kept, 'mild', ( x, z ) => Math.hypot( x * 0.8, z ) < 24, 2 ) ] };

}

/**
 * A merchant's house of Huizhou: a tall hall and its court behind white walls without a window one could look in at, a
 * lane of flagstones before it. Somebody who tends it leaves the white empty: one old pine at the corner reaches over the
 * wall's head, and a low bed lies at its foot.
 */
export function whiteHouse( kept: Kept ): GreenPlace {

	const house = wellHouse(), side = Math.max( ...house.walls.map( ( w ) => Math.max( w.from[ 0 ], w.to[ 0 ] ) ) ), front = Math.max( ...house.walls.map( ( w ) => Math.max( w.from[ 2 ], w.to[ 2 ] ) ) ), wall = front + 0.2;
	const by = kept === 'tended' ? 'white tall, limed' : 'white tall', lane = 3.6;
	const low: SoilBed[] = [ [ - 4.7, - 1.75 ], [ 3.2, 4.7 ] ].map( ( [ a, b ] ) => bed( 'kerb bed', a, b, wall + 0.04, wall + 0.62, 0, 0.2, { rim: 0.1, kinds: 'box violet-grass shield-fern round-leaf' } ) );
	// ( three rows of long stones, no two joints in a line )
	const flags = bones( { floors: [ 0, 1, 2 ].flatMap( ( r ) => Array.from( { length: 17 }, ( _, k ) => { const x0 = - 13 + 1.7 * k + 0.6 * r + 0.3 * lotAt( [ k, r, 1 ], 9 ), x1 = - 13 + 1.7 * ( k + 1 ) + 0.6 * r + 0.3 * lotAt( [ k + 1, r, 1 ], 9 ) - 0.02, z = wall + 0.7 + r * 0.92; return { as: 'floor' as const, corners: box( x1 - x0, 0.9, [ ( x0 + x1 ) / 2, z + 0.45 ] ), holes: [], top: 0.03 + 0.015 * lotAt( [ k, r, 2 ], 9 ), thick: 0.14, way: [ 1, 0, 0 ] as Vec, of: 'rock flag' }; } ) ) } );
	return { climate: 'mild', seed: 3, parts: [ { by, house }, { by: 'rock flags', house: flags }, { by: 'garden', house: lawn( 60, 50, [ 0, 4 ] ) } ],
		set: [ plant( 'tiered-pine', [ side + 2.7, - 0.1, front - 2.6 ], kept === 'tended' ? 0.94 : 1.02, 2.2, 2, [ - 0.13, 0.05 ] ) ],
		green: [ kept === 'left' ? { on: [ by ], much: 0.72, wild: 1, step: 0.32 } : { on: [ by ], much: 1, wild: 0.05, step: 0.3, adds: [], beds: low, bare: true, close: 1.2 }, about( kept, 'mild', ( x, z ) => z > wall + ( kept === 'left' ? 0.6 : lane ) && z < wall + 16 && Math.abs( x ) < 16 ) ] };

}

/** The steep temple of the Maya: it was red and bare, and the wood took it. As it is kept today its stone is bare again, with short grass on its steps, and the wood stands back. */
export function steepHill( kept: Kept ): GreenPlace {

	const house = ANCIENT_WHOLES.steeptemple.plan(), decay: Decay | undefined = kept === 'left' ? { crooked: 0.2, lean: [ 0, 0 ], worn: 0.8, fallen: 0.22, mended: 0 } : undefined;
	const wood = Array.from( { length: 16 }, ( _, i ) => { const a = Math.PI * ( - 0.12 + 1.24 * ( i + 0.7 * lotAt( [ i, 1, 2 ], 5 ) ) / 16 ), r = 40 + 14 * lotAt( [ i, 3, 1 ], 6 ); return plant( i % 3 ? 'canopy-tree' : 'laurel-tree', [ r * Math.cos( a ), 0, - r * Math.sin( a ) ], 0.85 + 0.4 * lotAt( [ i, 2, 2 ], 7 ), 6 * lotAt( [ i, 5, 2 ], 8 ), 1 + i % 2 ); } );
	return { climate: 'warm', seed: 6, set: wood, parts: [ { by: 'forest', house, decay }, { by: 'garden', house: lawn( 110, 110 ) } ], green: [ kept === 'left' ? { on: [ 'forest' ], much: 0.9, wild: 1, step: 0.8 } : { on: [ 'forest' ], much: 0.9, wild: 0.1, step: 0.8, adds: [ 'turf' ] }, { ...about( kept, 'warm', ( x, z ) => z > 14 && z < 46 && Math.abs( x ) < 30 ), step: 0.8 } ] };

}
