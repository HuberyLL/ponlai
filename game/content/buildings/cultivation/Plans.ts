// Buildings put together out of the general makings on old China's houses: a gate between carved pillars, a tower that
// hoops turn about, courts high on trunks of masonry with bridges of chain between them, a house whose walls are books, a
// gatehouse shut with bronze, a gate between giants, a hall on columns with dragons about them. Each has one or two of the things only such people build and is a house of old China for
// the rest, but drawn as a painter dreams it and not as a carpenter builds it: high on terraces, slender, the corners of its
// eaves swept far up. These are examples and no catalogue: any other mixture is as short to write down.
import { type Skeleton, bones, frameOf, moved, rectangle, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { put } from '../Put.ts';
import { memorial } from '../china/Gates.ts';
import { lifted, pavilion } from '../china/Houses.ts';
import { roundHall, tower, twoEaves } from '../china/Storeys.ts';
import { cityGate } from '../china/Works.ts';
import { CARVINGS } from './Carvings.ts';
import { SOARING, chainBridge, highOf, leaning, onTerrace, ringed, things, tiered } from './Planning.ts';
import { WORKS } from './Works.ts';

/** how steep a pointed roof is, from its eave up */
const STEEP = [ 0.55, 0.75, 1, 1.4 ];
const PI = Math.PI, heightOf = ( name: string ): number => { const work = WORKS[ name ]; return work?.as === 'round' ? work.high : 1; };
const GREAT_FLOOR = heightOf( 'greatFloor' ), GREAT_TRUNK = heightOf( 'greatTrunk' ), FLOOR = heightOf( 'floor' ), TRUNK = heightOf( 'trunk' );

/** The crest of a gate's roofs. */
const CREST = { steep: 0.86, ...SOARING };

/** A gate of three ways on a terrace, square pillars taller than its roofs on both sides of it. */
export function pillaredGate(): Skeleton {

	const tiers = tiered( 3, 1.5, 2.2 ), up = highOf( tiers ), gate = memorial( [ 5.4, 7.8, 5.4 ], { high: 14.4, falls: 3.3, mouth: 0.105, tiers: 7, roof: CREST } );
	return together( onTerrace( rectangle( 33, 9 ), tiers, [ { side: 0, at: 16.5, wide: 11 } ], gate ), things( put( 'greatPillar', [ - 13.4, up, 1.4 ], 13 ), put( 'greatPillar', [ 13.4, up, 1.4 ], 13 ) ) );

}

/** A tower of old China's kind on a floor in rings, and three hoops about it that lean each another way. */
export function hoopTower( storeys = 5 ): Skeleton {

	const up = GREAT_FLOOR;
	return together( things( put( 'greatFloor', [ 0, 0, 0 ], up ) ), lifted( tower( 8, 4.2, storeys, { narrower: 0.9, lower: 0.95, high: 4.2, decks: true, spire: 5.5, swept: SOARING } ), up ), things( leaning( 'greatHoop', up + 8.6, 0.16, 0.5 ), leaning( 'broadHoop', up + 14.6, 0.24, - 1.2 ), leaning( 'greatHoop', up + 20.8, 0.12, 2.6 ) ), ringed( 'post', 8, 11.6, 3.4, { y: up - 0.51, shift: 0.5 } ) );

}

/** Three round floors high in the air, each on a trunk of masonry with carved pillars round it: a hall on the greatest, a pavilion on one, a ring of stone on its edge on the last; bridges of chain between them. */
export function highCourts(): Skeleton {

	const top = GREAT_TRUNK + GREAT_FLOOR, side = TRUNK + FLOOR, court = ( x: number, z: number, y: number, of: Skeleton ) => moved( together( things( put( 'trunk', [ 0, y - TRUNK, 0 ], TRUNK ), put( 'floor', [ 0, y, 0 ], FLOOR ) ), ringed( 'greatPillar', 4, 3, 13, { y: y - TRUNK + 2, shift: 0.5 } ), lifted( of, y + FLOOR ) ), [ x, 0, z ] );
	return together(
		things( put( 'greatTrunk', [ 0, 0, 0 ], GREAT_TRUNK ), put( 'greatFloor', [ 0, GREAT_TRUNK, 0 ], GREAT_FLOOR ) ), ringed( 'greatPillar', 8, 5.6, 14, { y: 2.6, shift: 0.5 } ), lifted( roundHall( 8, 5.4, 2, { mouth: 0.07, ground: 0.6, slopes: STEEP, swept: SOARING } ), top ),
		court( 28, 5, TRUNK, frameOf( pavilion( 6, 2.3, { high: 0.45, slopes: [ 0.6, 1.05 ], swept: SOARING } ) ) ),
		court( - 28, - 5, TRUNK, things( { ...put( 'stoneRing', [ 0, 3.35, 0 ], 1 ), head: [ 0.42, 3.35, 0.908 ], way: [ 0, 1, 0 ] } ) ),
		chainBridge( [ 9.6, top, 1.7 ], [ 23.4, side, 4.2 ], { wide: 1.9 } ), chainBridge( [ - 9.6, top, - 1.7 ], [ - 23.4, side, - 4.2 ], { wide: 1.9 } ),
	);

}

/** A house for books: round, its walls nothing but shelves inside, walks round it at every storey, in the middle an altar under hoops. From outside a drum of white stone with a door of bronze and a round hall for its roof. */
export function bookHouse( { radius = 7.8, storey = 3.7, storeys = 3, sides = 24, of = 'shelves' }: { radius?: number; storey?: number; storeys?: number; sides?: number; of?: string } = {} ): Skeleton {

	const ring = ( r: number ) => Array.from( { length: sides }, ( _, k ) => { const a = ( k + 0.5 ) / sides * 2 * PI; return [ r * Math.sin( a ), r * Math.cos( a ) ] as const; } ), wall = ring( radius ), edge = ring( radius - 1.3 ), high = 12;
	return together( things( put( 'altar', [ 0, 0, 0 ], 0.94 ), leaning( 'hoopGreat', 4.1, 0.3, 0.4 ), leaning( 'hoopMiddle', 4.1, 1.35, - 0.5 ), leaning( 'hoopSmall', 4.1, 1.5, 0.9 ), put( 'roundWall', [ 0, 0, 0 ], heightOf( 'roundWall' ) ), put( 'leaves', [ 0, 0, 9.7 ], 6 ), put( 'pillar', [ - 2.24, 0, 9.9 ], 7.2 ), put( 'pillar', [ 2.24, 0, 9.9 ], 7.2 ), put( 'lintel', [ 0, 6.02, 9.9 ], 0.9 ) ), ...Array.from( { length: storeys }, ( _, j ) => {

		const y = j * storey;
		return bones( {
			// ( whoever stands in the middle has the front before him; where the door is there are no cells )
			walls: wall.flatMap( ( [ x, z ], k ) => { const [ u, v ] = wall[ ( k + 1 ) % sides ]; return j * storey < 6 && Math.abs( x + u ) / 2 < 1.6 && z > 0 ? [] : [ { as: 'free' as const, of, from: [ u, y, v ], to: [ x, y, z ], thick: 0.3, head: [ [ 0, storey - 0.34 ] ], out: [ - x / radius, 0, - z / radius ] } ]; } ),
			...j ? { floors: [ { as: 'landing', corners: ring( radius + 0.5 ), holes: [ edge ], top: y, thick: 0.34, way: [ 1, 0, 0 ] } ], rails: [ { as: 'rail', line: [ ...edge, edge[ 0 ] ].map( ( [ x, z ] ) => [ x * 1.012, y, z * 1.012 ] ), high: 1 } ] } : {},
		} );

	} ), bones( { floors: [ { as: 'landing', corners: ring( 9 ), holes: [], top: high + 0.02, thick: 0.4, way: [ 1, 0, 0 ] } ] } ), lifted( roundHall( 8, 7.6, 2, { mouth: 0.08, ground: 0.5, slopes: STEEP, swept: SOARING } ), high + 0.45 ) );

}

/** A gatehouse shut with two leaves of bronze between square pillars, a hall with two eaves on it, a floor in rings before it. */
export function bronzeGate(): Skeleton {

	const face = 5.5, high = 13;
	return together( cityGate( 30, 2 * face, high, { passages: [ { at: 0, wide: 6, high: 9.4 } ], edge: 'plain', hall: twoEaves( [ 4, 5, 6, 5, 4 ], [ 4, 4 ], { as: 'both', upto: 0.6, over: 0.12 }, { mouth: 0.07, swept: SOARING } ) } ),
		things( put( 'greatLeaves', [ 0, 0.1, face + 0.35 ], 9.6 ), put( 'greatPillar', [ - 4.4, 0, face + 0.9 ], 11.6 ), put( 'greatPillar', [ 4.4, 0, face + 0.9 ], 11.6 ), put( 'greatLintel', [ 0, 9.8, face + 0.5 ], 1.7 ), put( 'floor', [ 0, 0, face + 10 ], FLOOR ), ...[ - 1, 1 ].flatMap( ( e ) => [ put( 'post', [ e * 6.2, 0, face + 7.4 ], 3.4 ), put( 'post', [ e * 6.2, 0, face + 12.6 ], 3.4 ) ] ) ) );

}

/** A gate of three ways on a terrace between two giants of stone who look at whoever comes, and at the foot of its stair two beasts in chains. */
export function giantsGate(): Skeleton {

	const { elder, scholar, couching } = CARVINGS;
	return together( onTerrace( rectangle( 24, 8 ), tiered( 3, 1.4, 1.9 ), [ { side: 0, at: 12, wide: 9 } ], memorial( [ 4.9, 7.2, 4.9 ], { high: 13.4, falls: 3, mouth: 0.095, tiers: 7, roof: CREST } ) ),
		things( put( 'elder', [ - 21, 0, - 1 ], elder.high, 0.14 ), put( 'scholar', [ 21, 0, - 1 ], scholar.high, - 0.14 ), put( 'couching', [ - 10.5, 0, 14 ], couching.high, 0.3 ), put( 'couching', [ 10.5, 0, 14 ], couching.high, - 0.3 ) ) );

}

/** A hall with two eaves whose front stands on columns of stone with dragons about them, on a terrace; behind it, higher than its roof by half, a giant with an arm raised. */
export function ancestorHall(): Skeleton {

	const hall = twoEaves( [ 4, 5, 6, 5, 4 ], [ 4, 4 ], { as: 'both', upto: 0.6, over: 0.12 }, { mouth: 0.08, swept: SOARING } ), front = Math.max( ...hall.posts.map( ( p ) => p.foot[ 2 ] ) );
	const wide = 2 * Math.max( ...hall.posts.map( ( p ) => p.foot[ 0 ] ) ) + 9, deep = 2 * front + 9;
	return together( onTerrace( rectangle( wide, deep ), tiered( 3, 1.5, 2.2 ), [ { side: 0, at: wide / 2, wide: 10 } ], { ...hall, posts: hall.posts.map( ( p ) => p.foot[ 2 ] > front - 0.1 ? { ...p, of: 'roomColumn' } : p ) } ),
		things( put( 'bearer', [ 0, 0, - deep / 2 - 12 ], 36 ) ) );

}
