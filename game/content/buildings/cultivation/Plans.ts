// Buildings put together out of the general makings on old China's houses: a gate shut with light, a tower that hoops
// turn about, a court adrift between peaks, a hall of lamps, a door in a mountain, a hall under a shell. Each has one
// or two of the things only such people build and is a house of old China for the rest. These are examples and no
// catalogue: any other mixture is as short to write down.
import { type Skeleton, bones, frameOf, moved, rectangle, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { put } from '../Put.ts';
import { memorial } from '../china/Gates.ts';
import { lifted, pavilion } from '../china/Houses.ts';
import { roundHall, tower } from '../china/Storeys.ts';
import { chainBridge, leaning, onTerrace, ringed, things } from './Planning.ts';
import { WORKS } from './Works.ts';

const PI = Math.PI, heightOf = ( name: string ): number => { const work = WORKS[ name ]; return work?.as === 'round' ? work.high : 1; };
/** The great floor, its upper side so high over the ground. */
const FLOOR_HIGH = heightOf( 'greatFloor' ), greatFloor = ( y = 0 ) => put( 'greatFloor', [ 0, y, 0 ], FLOOR_HIGH );

/** A gate of three ways, in each a sheet of light instead of leaves; square pillars taller than its roofs on both sides of it. */
export function lightGate(): Skeleton {

	const tiers = [ { high: 1.2, out: 2.6 }, { high: 1.2, out: 0 } ], up = 2.4;
	return together( onTerrace( rectangle( 33, 9 ), tiers, [ { side: 0, at: 16.5, wide: 11 } ], memorial( [ 5.6, 8, 5.6 ], { high: 12.5, falls: 2.2, mouth: 0.095, tiers: 7 } ) ),
		things( put( 'gateLight', [ 0, up, 0 ], 10.1 ), put( 'sideLight', [ - 6.8, up, 0 ], 7.9 ), put( 'sideLight', [ 6.8, up, 0 ], 7.9 ), put( 'greatPillar', [ - 13.4, up, 1.4 ], 13 ), put( 'greatPillar', [ 13.4, up, 1.4 ], 13 ) ) );

}

/** A tower of old China's kind on a floor in rings, and three hoops about it that lean each another way. */
export function hoopTower( storeys = 5 ): Skeleton {

	const up = FLOOR_HIGH;
	return together( things( greatFloor() ), lifted( tower( 8, 4.2, storeys, { narrower: 0.9, lower: 0.95, high: 4.2, decks: true, spire: 5.5 } ), up ), things( leaning( 'greatHoop', up + 8.6, 0.16, 0.5 ), leaning( 'broadHoop', up + 14.6, 0.24, - 1.2 ), leaning( 'greatHoop', up + 20.8, 0.12, 2.6 ), put( 'hoopRays', [ 0, up, 0 ], 8.4 ) ), ringed( 'post', 8, 11.6, 3.4, { y: up - 0.51, shift: 0.5 } ) );

}

/** A peak with its head cut level, the great floor and a round hall on it; two pieces of rock adrift beside it, one with a pavilion, one with a ring of stone that leads elsewhere; bridges of chain between them. Everything below y = 0 stands in the clouds. */
export function driftingCourt(): Skeleton {

	const at = ( x: number, y: number, z: number, of: Skeleton, turn = 0 ) => moved( of, [ x, y, z ], turn ), high = FLOOR_HIGH;
	return together(
		things( put( 'peak', [ 0, 0, 0 ], 1 ), greatFloor() ), lifted( roundHall( 12, 5.4, 2, { mouth: 0.07, ground: 0.6 } ), high ),
		at( 27, 3.4, 5, together( things( put( 'islet', [ 0, 0, 0 ], 1, 1.1 ) ), frameOf( pavilion( 6, 2.5, { high: 0.6 } ) ) ) ),
		at( - 26, 6.2, - 5, things( put( 'islet', [ 0, 0, 0 ], 1, - 0.8 ), { ...put( 'stoneRing', [ 0, 3.35, 0 ], 1 ), head: [ 0.42, 3.35, 0.908 ], way: [ 0, 1, 0 ] }, put( 'ringLight', [ 0, 0.9, 0 ], 4.98, 0.434 ) ) ),
		at( 16.4, 1.7, 3, chainBridge( 11.4, { wide: 1.9 } ), - 0.17 ), at( - 16.3, 3.2, - 3.1, chainBridge( 11.4, { wide: 1.9 } ), - 0.2 ),
	);

}

/** A round room as high as a tower, its walls nothing but lamps, one for each who belongs to the house; walks round it at every storey; in the middle an altar under hoops. */
export function lampHall( { radius = 7.8, storeys = 3, storey = 3.5, sides = 24 }: { radius?: number; storeys?: number; storey?: number; sides?: number } = {} ): Skeleton {

	const ring = ( r: number ) => Array.from( { length: sides }, ( _, k ) => { const a = ( k + 0.5 ) / sides * 2 * PI; return [ r * Math.sin( a ), r * Math.cos( a ) ] as const; } ), wall = ring( radius ), edge = ring( radius - 1.3 ), parts: Skeleton[] = [ things( put( 'altar', [ 0, 0, 0 ], 0.94 ), leaning( 'hoopGreat', 4.1, 0.3, 0.4 ), leaning( 'hoopMiddle', 4.1, 1.35, - 0.5 ), leaning( 'hoopSmall', 4.1, 1.5, 0.9 ), put( 'lampRays', [ 0, 0.94, 0 ], storeys * storey ) ) ];
	for ( let j = 0; j < storeys; j ++ ) {

		const y = j * storey;
		parts.push( bones( {
			// ( whoever stands in the middle has the front before him )
			walls: wall.map( ( [ x, z ], k ) => { const [ u, v ] = wall[ ( k + 1 ) % sides ]; return { as: 'free' as const, of: 'lamps', from: [ x, y, z ], to: [ u, y, v ], thick: 0.3, head: [ [ 0, storey - 0.34 ] ], out: [ - x / radius, 0, - z / radius ] }; } ),
			...j ? { floors: [ { as: 'landing', corners: ring( radius + 0.1 ), holes: [ edge.map( ( [ x, z ] ) => [ x, z ] as const ) ], top: y, thick: 0.34, way: [ 1, 0, 0 ] } ], rails: [ { as: 'rail', line: [ ...edge, edge[ 0 ] ].map( ( [ x, z ] ) => [ x * 1.012, y, z * 1.012 ] ), high: 1 } ] } : {},
		} ) );

	}
	return together( ...parts );

}

/** A door of bronze in the foot of a mountain, between pillars, under a beam of stone; a floor in rings before it. */
export function mountainDoor(): Skeleton {

	return things( put( 'cliff', [ 0, 0, - 24.5 ], 1, 0.6 ), put( 'greatLeaves', [ 0, 0.3, - 0.5 ], 9.6 ), put( 'greatPillar', [ - 4.4, 0, 0.2 ], 11.6 ), put( 'greatPillar', [ 4.4, 0, 0.2 ], 11.6 ), put( 'greatLintel', [ 0, 9.9, - 0.6 ], 1.7 ), put( 'capstone', [ 0, 11.6, - 0.5 ], 0.7 ), put( 'floor', [ 0, 0, 9.6 ], 0.69 ), ...[ - 1, 1 ].flatMap( ( e ) => [ put( 'post', [ e * 5.6, 0, 7 ], 3.4 ), put( 'post', [ e * 5.6, 0, 13 ], 3.4 ) ] ) );

}

/** A hall with two eaves on a terrace, and over all of it a shell of light that rests on eight posts. */
export function wardedHall(): Skeleton {

	return together( onTerrace( rectangle( 17, 17 ), [ { high: 1.3, out: 0 } ], [ 0, 1, 2, 3 ].map( ( side ) => ( { side, at: 8.5, wide: 3.4 } ) ), roundHall( 8, 5.6, 2, { mouth: 0.07, ground: 0.8 } ) ), things( put( 'wardShell', [ 0, 0, 0 ], 15.5 ) ), ringed( 'post', 8, 17.4, 3.4, { shift: 0.5 } ) );

}
