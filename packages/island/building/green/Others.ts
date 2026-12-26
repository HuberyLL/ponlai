// The same way of planting on buildings of other ages, each twice: with a gardener, and long after the last one went. The
// skeletons are those of their own ages, asked for as they are; only the two numbers and the state they are in differ.
import { type Decay, type Skeleton, bones, box } from '../../../render/building.ts';
import { ANCIENT_WHOLES } from '../ancient/Wholes.ts';
import { tallHouse } from '../china/Yards.ts';
import { flats } from '../city/Houses.ts';
import { abbeyChurch } from '../europe/Churches.ts';
import type { GreenPlace } from './Place.ts';

/** Whether somebody still tends it. */
export type Kept = 'tended' | 'left';
const lawn = ( w: number, d: number, at: readonly [ number, number ] = [ 0, 0 ], of = 'garden' ): Skeleton => bones( { floors: [ { as: 'floor', corners: box( w, d, at ), holes: [], top: - 0.01, thick: 0.3, way: [ 1, 0, 0 ], of } ] } );
/** The ground about a building: short grass where it is mown, everything where it is not. */
const about = ( kept: Kept, reach: ( x: number, z: number ) => boolean, much = 1 ) => ( { on: [ 'garden' ], much, wild: kept === 'left' ? 1 : 0.15, adds: [], around: 0, step: 0.5, climbs: [], stranglers: [], likes: { 'violet-grass': 0.25, 'soft-grass': 2 }, kinds: kept === 'left' ? 'soft-grass weeds sword-fern violet-grass litter' : 'young-turf', only: ( p: readonly number[] ) => reach( p[ 0 ], p[ 2 ] ) } );

/** A block of flats, five storeys of concrete panels. */
export function oldFlats( kept: Kept ): GreenPlace {

	const house = flats( 'wllswwllsW', 'WwwWww', { storeys: 5, high: 2.8, foot: 0.6, deep: 12 } );
	return { seed: 2, parts: [ { by: 'panels', house }, { by: 'garden', house: lawn( 80, 60 ) } ], green: [ kept === 'left' ? { on: [ 'panels' ], much: 0.75, wild: 1, step: 0.35 } : { on: [ 'panels' ], much: 0.8, wild: 0.08, step: 0.35 }, about( kept, ( x, z ) => z > 6.8 && z < 22 && Math.abs( x ) < 26 && ( kept === 'left' || Math.abs( z - 9.2 ) > 1 ) ) ] };

}

/** A small abbey church of cut stone; left to itself its roof has come down, and what stands is a hill of its own. */
export function abbey( kept: Kept ): GreenPlace {

	const decay: Decay | undefined = kept === 'left' ? { crooked: 0.2, lean: [ 0.01, 0 ], worn: 0.75, fallen: 0.62, mended: 0 } : undefined;
	return { seed: 5, parts: [ { by: 'abbey', house: abbeyChurch(), decay }, { by: 'garden', house: lawn( 80, 70 ) } ], green: [ kept === 'left' ? { on: [ 'abbey' ], much: 0.8, wild: 1, step: 0.4 } : { on: [ 'abbey' ], much: 0.7, wild: 0.08, step: 0.4, adds: [ 'foot', 'wires' ] }, about( kept, ( x, z ) => Math.hypot( x * 0.8, z ) < 24 ) ] };

}

/** A tall white house of Huizhou with stepped gables. */
export function whiteHouse( kept: Kept ): GreenPlace {

	const house = tallHouse( [ 3.2, 3.9, 3.2 ] );
	return { seed: 3, parts: [ { by: 'white tall', house }, { by: 'garden', house: lawn( 60, 50 ) } ], green: [ kept === 'left' ? { on: [ 'white tall' ], much: 0.72, wild: 1, step: 0.32 } : { on: [ 'white tall' ], much: 0.75, wild: 0.1, step: 0.32 }, about( kept, ( x, z ) => z > 4 && z < 17 && Math.abs( x ) < 15 && ( kept === 'left' || Math.abs( x ) > 1.3 ) ) ] };

}

/** The steep temple of the Maya, a smaller one than the great: it was red and bare, and the wood took it. */
export function steepHill( kept: Kept ): GreenPlace {

	const house = ANCIENT_WHOLES.steeptemple.plan(), decay: Decay | undefined = kept === 'left' ? { crooked: 0.2, lean: [ 0, 0 ], worn: 0.8, fallen: 0.22, mended: 0 } : undefined;
	return { seed: 6, parts: [ { by: 'forest', house, decay }, { by: 'garden', house: lawn( 110, 110 ) } ], green: [ kept === 'left' ? { on: [ 'forest' ], much: 0.9, wild: 1, step: 0.8 } : { on: [ 'forest' ], much: 0.8, wild: 0.1, step: 0.8 }, { ...about( kept, ( x, z ) => z > 14 && z < 46 && Math.abs( x ) < 30 ), step: 0.8 } ] };

}
