// The villages of medieval Europe as skeletons: the house of somebody poor and what stands round it, the long
// houses of the north, what is built at the water's edge. None of them needs a mason.
//
// A list says what they are of ( logs, hazel and clay, boards ), these say only where a wall or a trunk stands.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Opens, type Post, type Roofing, type Skeleton, type Swelled, bones, box, carried, evenly, married, moved, roofed, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { across, opens, pitched } from './Houses.ts';

const DEG = Math.PI / 180;
/** A trunk that stands, one that lies. */
export const upright = ( x: number, z: number, foot: number, head: number, radius = 0.1, more: Partial<Post> = {} ): Post => ( { of: 'trunk', foot: [ x, foot, z ], head: [ x, head, z ], radius, corner: false, ...more } );
export const laid = ( from: Vec, to: Vec, thick = 0.18, more: Partial<Bar> = {} ): Bar => ( { as: 'beam', of: 'trunk', from, to, high: thick, wide: thick, ...more } );
/** A wall that stands by itself, or a fence woven like one, from place to place: walked with its outside to the right. */
export function free( line: readonly Corner[], high: number, thick: number, of: string, { closed = false, holes = [], from = 0 }: { closed?: boolean; holes?: ReadonlyArray<ReadonlyArray<{ at: number; wide: number; foot: number; head: number }> | undefined>; from?: number } = {} ): Skeleton {

	return bones( { walls: ( closed ? [ ...line, line[ 0 ] ] : line ).slice( 1 ).map( ( [ x1, z1 ], k ) => { const [ x0, z0 ] = line[ k ], l = Math.hypot( x1 - x0, z1 - z0 ); return { as: 'free' as const, of, from: [ x0, from, z0 ] as Vec, to: [ x1, from, z1 ] as Vec, thick, head: [ [ 0, high ], [ l, high ] ] as const, out: [ - ( z1 - z0 ) / l, 0, ( x1 - x0 ) / l ] as Vec, holes: [ ...holes[ k ] ?? [] ] }; } ) } );

}
/** A fence of poles. */
export const fence = ( line: readonly Corner[], high = 1.1, of = 'fence' ): Skeleton => bones( { rails: [ { as: 'rail', of, line: line.map( ( [ x, z ] ): Vec => [ x, 0, z ] ), high } ] } );

/** The house of somebody poor: one room, or two with a byre; a door one stoops through, windows a hand's breadth or two wide, and a roof that comes down to where one can touch it. `lean`: how deep the shed against its right end is. */
export function cottage( { long = 7.2, deep = 4.6, high = 1.85, pitch = 50, eave = 0.6, thick = 0.2, half = false, lean = 0, door = 0.42, smoke = false }: { long?: number; deep?: number; high?: number; pitch?: number; eave?: number; thick?: number; half?: boolean; lean?: number; door?: number; smoke?: boolean } = {} ): Skeleton {

	const at = door * long, lights = [ 0.18, 0.72, 0.9 ].map( ( t ) => t * long ).filter( ( x ) => Math.abs( x - at ) > 1.1 && x < long - 0.7 ), row = ( some: readonly number[], foot = 0.8 ): Opens[] => ( some.length ? [ opens( 'bars', some, 0.55, foot, Math.min( 0.5, high - foot - 0.3 ) ) ] : [] );
	const closing: Roofing[ 'closing' ] = half ? { as: 'half', upto: 0.42 * deep, over: 0.3 } : { as: 'gables', over: 0.35 };
	const main = carried( { on: box( long, deep ), of: 'wall', thick, storeys: [ { high, opens: [ [ ...row( lights ), opens( 'housedoor', at, 0.95, 0, high - 0.18 ) ], lean ? [ opens( 'bare', 0.3 * deep, 0.85, 0, high - 0.2 ) ] : row( [ deep / 2 ] ), row( [ 0.3 * long ] ) ] } ], roof: pitched( closing, pitch, eave, { cover: 0.42, purlins: [ 0.27 * deep ], purlin: 0.16 } ), gable: { of: 'gable', opens: smoke && ! half ? [ opens( 'bare', deep / 2, 0.45, 0.42 * deep * Math.tan( pitch * DEG ) - 0.7, 0.4 ) ] : [] } } );
	if ( ! lean ) return main;
	const w = deep - 0.7, side = carried( { on: box( w, lean, [ 0, lean / 2 ] ), of: [ 'wall', 'wall', null, 'wall' ], thick, storeys: [ { high: 1.35, opens: [ [ opens( 'bare', 0.7 * w, 1, 0, 1.1 ) ] ] } ], roof: pitched( { as: 'lean', over: 0.3 }, 26, 0.4, { cover: 0.42 } ), gable: { of: 'gable' } } );
	return together( main, moved( side, [ long / 2 - 0.02, 0, 0 ], Math.PI / 2 ) );

}

/** A roof on posts that slopes one way, with walls as high as a man on some of its sides: for wood, a cart, two goats. */
export function shed( { long = 3.6, deep = 2.4, high = 1.7, bays = 2, walls = [ false, true, true, true ], of = 'hurdle', pitch = 22 }: { long?: number; deep?: number; high?: number; bays?: number; walls?: readonly boolean[]; of?: string; pitch?: number } = {} ): Skeleton {

	const t = 0.08, back = high - 0.05, front = high + deep * Math.tan( pitch * DEG ) - 0.05, xs = evenly( bays + 1, long, 0.09 ).map( ( x ) => x - long / 2 ), z = deep / 2 - 0.09, ring = box( long - 0.2, deep - 0.2 ), kept = walls.map( ( on, k ) => on ? free( [ ring[ k ], ring[ ( k + 1 ) % 4 ] ], k === 0 ? 1.1 : back - 0.25, t, of ) : bones() );
	return together( ...kept, bones( {
		posts: xs.flatMap( ( x ) => [ upright( x, z, - 0.3, front - 0.1, 0.075, { of: 'crooked' } ), upright( x, - z, - 0.3, back - 0.1, 0.075, { of: 'crooked' } ) ] ),
		bars: [ laid( [ - long / 2 - 0.2, front - 0.09, z ], [ long / 2 + 0.2, front - 0.09, z ], 0.14 ), laid( [ - long / 2 - 0.2, back - 0.09, - z ], [ long / 2 + 0.2, back - 0.09, - z ], 0.14 ) ],
	} ), moved( roofed( box( long, deep ), high, pitched( { as: 'lean', over: 0.25 }, pitch, 0.3, { cover: 0.42, rafter: 0.1 } ) ), [ 0, 0, 0 ], Math.PI ) );

}

/** A store for hay or corn that stands on short posts, out of the reach of mice and water: its room is a little larger than what it stands on. `raised`: how high its floor is. */
export function store( { long = 4.2, deep = 3.8, raised = 0.9, high = 2.1, pitch = 40, thick = 0.2, stones = true }: { long?: number; deep?: number; raised?: number; high?: number; pitch?: number; thick?: number; stones?: boolean } = {} ): Skeleton {

	const x = long / 2 - 0.35, z = deep / 2 - 0.35, spots = [ [ - x, z ], [ 0, z ], [ x, z ], [ - x, - z ], [ 0, - z ], [ x, - z ] ] as const;
	return together( bones( {
		posts: spots.map( ( [ a, b ] ) => upright( a, b, - 0.2, raised - 0.36, 0.13 ) ),
		bars: [ ...[ z, - z ].map( ( b ) => laid( [ - long / 2 - 0.25, raised - 0.24, b ], [ long / 2 + 0.25, raised - 0.24, b ], 0.24 ) ) ],
		walls: stones ? spots.map( ( [ a, b ] ) => ( { as: 'free' as const, of: 'cap', from: [ a - 0.3, raised - 0.42, b ] as Vec, to: [ a + 0.3, raised - 0.42, b ] as Vec, thick: 0.55, head: [ [ 0, 0.06 ], [ 0.6, 0.06 ] ] as const, out: [ 0, 0, 1 ] as Vec, holes: [] } ) ) : [],
	} ), carried( { on: box( long, deep ), of: 'wall', thick, storeys: [ { high, floor: 0.14, opens: [ [ opens( 'housedoor', 0.5 * long, 0.95, 0.1, 1.6 ) ] ] } ], roof: pitched( { as: 'gables', over: 0.5 }, pitch, 0.55, { cover: 0.3, purlins: [ 0.27 * deep ], purlin: 0.16 } ), gable: { of: 'gable' } }, raised ), bones( { flights: [ { from: [ 0, 0, deep / 2 + 0.95 ], to: [ 0, raised + 0.1, deep / 2 + 0.05 ], wide: 0.85, count: 4, open: true } ] } ) );

}

/** A hay barn: four tall posts under a roof that is let down as the hay is eaten, and rails round what lies in it. */
export function barrack( { side = 4, high = 4.2, pitch = 42, rails = 3 }: { side?: number; high?: number; pitch?: number; rails?: number } = {} ): Skeleton {

	const h = side / 2, spots = box( side, side );
	return together( bones( { posts: spots.map( ( [ x, z ] ) => upright( x, z, - 0.4, high + 0.9, 0.11 ) ), bars: [ ...Array.from( { length: rails }, ( _, k ) => 0.5 + k * 0.62 ), high - 0.12 ].flatMap( ( y, k ) => spots.map( ( [ x, z ], i ) => { const [ u, v ] = spots[ ( i + 1 ) % 4 ], e = 0.16 / h; return laid( [ x * ( 1 + e ) + ( x - u ) * 0.06, y + ( i % 2 ? 0.1 : 0 ), z * ( 1 + e ) + ( z - v ) * 0.06 ], [ u * ( 1 + e ) + ( u - x ) * 0.06, y + ( i % 2 ? 0.1 : 0 ), v * ( 1 + e ) + ( v - z ) * 0.06 ], k === rails ? 0.15 : 0.09, k === rails ? {} : { of: 'pole' } ); } ) ) } ), roofed( box( side + 0.5, side + 0.5 ), high, pitched( { as: 'hips' }, pitch, 0.35, { cover: 0.42, purlins: [], purlin: 0.14 } ) ) );

}

// ---- the north

/** A long house whose walls swell like the sides of a ship, props leaning against them, a door toward one end in either side, a hole for the smoke. `wide`: at its ends; `swells`: how much wider it is in the middle, a share. `porch`: how far a small gable stands out before the door, where the roof comes down too low to walk in under it. */
export function longhouse( { long = 19, wide = 5, swells = 0.3, high = 1.75, pitch = 47, every = 2.1, doors = [ 0.2 ], thick = 0.24, eave = 0.45, porch = 0, props = true }: { long?: number; wide?: number; swells?: number; high?: number; pitch?: number; every?: number; doors?: readonly number[]; thick?: number; eave?: number; porch?: number; props?: boolean } = {} ): Swelled {

	const half = long / 2, at = doors.map( ( t ) => t * long ), n = Math.round( long / every ), xs = evenly( n + 1, long, 0.5 ).filter( ( x ) => at.every( ( d ) => Math.abs( x - d ) > 0.85 ) ), rows = evenly( Math.round( long / 3.2 ), long, 1.9 );
	const main = carried( { on: box( long, wide ), of: 'wall', thick, storeys: [ { high, opens: [ [ opens( porch ? 'bare' : 'housedoor', at, 1.05, 0, high - 0.12 ) ], undefined, porch ? undefined : [ opens( 'housedoor', long - at[ 0 ], 1.05, 0, high - 0.12 ) ] ] } ], roof: pitched( { as: 'gables', over: 0.4 }, pitch, eave, { cover: 0.16, rafter: 0.12, purlins: [ 0.5 * wide / 2 ], purlin: 0.17 } ), gable: { of: 'gable', opens: [ opens( 'bare', wide / 2, 0.5, 0.5 * wide * Math.tan( pitch * DEG ) - 1.35, 0.5 ) ] } } );
	const inner = 0.24 * wide, up = high + ( wide / 2 - inner ) * Math.tan( pitch * DEG ) - 0.2;
	// (in the middle the roof is carried by two rows of posts, and the thrust on the walls by props without)
	// (its ridge runs back until the great roof has swallowed it)
	const small = porch ? doors.map( ( t ) => across( [ t * long - half, wide / 2 + porch ], 0, 1.7, porch + Math.min( 0.48 * wide, ( 3.35 - high ) / Math.tan( pitch * DEG ) ), 1.95, { pitch: 52, eave: 0.2, rafter: 0.1, cover: 0.12 }, { front: [], storeys: [ { high: 1.95, opens: [ [ opens( 'housedoor', 0.85, 1, 0, 1.8 ) ] ] } ] } ) ) : [];
	return { ...together( porch ? married( main, ...small ) : main, bones( {
		posts: rows.flatMap( ( x ) => [ - 1, 1 ].map( ( e ) => upright( x - half, e * inner, 0, up - 0.02, 0.12 ) ) ),
		bars: [ ...rows.map( ( x ): Bar => ( { ...laid( [ x - half, up - 0.4, - inner - 0.2 ], [ x - half, up - 0.4, inner + 0.2 ], 0.16 ) } ) ), ...( props ? xs : [] ).flatMap( ( x ) => [ - 1, 1 ].filter( ( e ) => e > 0 || at.every( ( d ) => Math.abs( long - x - d ) > 0.85 ) ).map( ( e ): Bar => ( { ...laid( [ x - half, - 0.15, e * ( wide / 2 + 0.75 ) ], [ x - half, high - 0.25, e * ( wide / 2 + 0.07 ) ], 0.15 ), as: 'strut' } ) ) ) ],
	} ) ), swells: { half, by: swells, from: high } };

}

/** A house for a boat: walls to the roof's foot on both sides and behind, open toward the water, logs across its floor to draw the keel over. */
export function boathouse( { long = 9, wide = 4.4, high = 1.7, pitch = 48, thick = 0.2 }: { long?: number; wide?: number; high?: number; pitch?: number; thick?: number } = {} ): Skeleton {

	const peak = high + wide / 2 * Math.tan( pitch * DEG ), rows = evenly( Math.round( long / 2.2 ) + 1, long, 0.25 ).map( ( z ) => z - long / 2 );
	const main = carried( { on: box( wide, long ), of: [ null, 'wall', 'wall', 'wall' ], thick, storeys: [ { high } ], roof: pitched( { as: 'gables', over: 0.5 }, pitch, 0.45, { toward: true, cover: 0.16, rafter: 0.12, purlins: [ 0.27 * wide ], purlin: 0.16 } ), gable: { of: 'gable' } } );
	return together( { ...main, walls: main.walls.filter( ( w ) => w.as !== 'gable' || w.from[ 2 ] < 0 ) }, bones( {
		posts: [ - 1, 1 ].map( ( e ) => upright( e * ( wide / 2 - 0.13 ), long / 2 - 0.13, - 0.4, high - 0.02, 0.13 ) ),
		bars: [ ...rows.map( ( z ) => laid( [ - wide / 2 + 0.1, high + 0.09, z ], [ wide / 2 - 0.1, high + 0.09, z ], 0.17 ) ), ...rows.map( ( z ): Bar => ( { ...laid( [ 0, high + 0.14, z ], [ 0, peak - 0.2, z ], 0.15 ), as: 'strut' } ) ), ...Array.from( { length: Math.round( long / 1.1 ) + 3 }, ( _, k ) => laid( [ - 0.32 * wide, 0.03, - long / 2 + 0.7 + k * 1.1 ], [ 0.32 * wide, 0.03, - long / 2 + 0.7 + k * 1.1 ], 0.15 ) ) ],
	} ) );

}

/** A landing stage on piles: from the bank out along x, a broader head at its end. `deep`: how far down the piles are seen. */
export function jetty( { long = 14, wide = 2.2, high = 1.1, deep = 1.8, every = 2.4, head = [ 3, 5 ] }: { long?: number; wide?: number; high?: number; deep?: number; every?: number; head?: readonly [ long: number, wide: number ] } = {} ): Skeleton {

	const thick = 0.24, posts: Post[] = [], bars: Bar[] = [];
	const stage = ( x0: number, x1: number, w: number ): Skeleton => {

		const n = Math.max( 1, Math.round( ( x1 - x0 ) / every ) ), rows = w > 3.4 ? [ - w / 2 + 0.2, 0, w / 2 - 0.2 ] : [ - w / 2 + 0.2, w / 2 - 0.2 ];
		for ( let k = 0; k <= n; k ++ ) {

			const x = x0 + 0.2 + ( x1 - x0 - 0.4 ) * k / n;
			// (every other one goes on over the planks, to moor a boat by and to hold on to)
			for ( const z of rows ) posts.push( upright( x, z + Math.sign( z ) * 0.14, - deep, z && k % 2 ? high + 0.75 : high - thick - 0.03, 0.115 ) );
			bars.push( laid( [ x + 0.17, high - thick - 0.11, - w / 2 - 0.2 ], [ x + 0.17, high - thick - 0.11, w / 2 + 0.2 ], 0.19 ) );
			if ( k % 2 === 0 ) bars.push( { ...laid( [ x - 0.13, - 0.35 * deep, rows[ 0 ] ], [ x - 0.13, high - thick - 0.3, rows[ rows.length - 1 ] ], 0.1 ), as: 'strut' } );

		}
		return bones( { floors: [ { as: 'landing', of: 'deck', corners: box( x1 - x0, w, [ ( x0 + x1 ) / 2, 0 ] ), holes: [], top: high, thick, way: [ 1, 0, 0 ] } ] } );

	};
	return together( stage( 0, long, wide ), stage( long + 0.02, long + head[ 0 ], head[ 1 ] ), bones( { posts, bars } ) );

}

/** A quay: a wall of logs behind driven piles, held by others that go back into the ground, planks on its top. */
export function quay( { long = 12, high = 2.2, deep = 3, every = 2, stairs = true }: { long?: number; high?: number; deep?: number; every?: number; stairs?: boolean } = {} ): Skeleton {

	const n = Math.round( long / every ), xs = evenly( n + 1, long, 0.25 ).map( ( x ) => x - long / 2 ), h = long / 2, top = high - 0.24;
	return together( free( [ [ - h, - deep ], [ - h, 0 ], [ h, 0 ], [ h, - deep ] ], top, 0.24, 'crib' ), bones( {
		posts: xs.map( ( x, k ) => upright( x, 0.27, - 0.5, high + ( k % 2 ? 0.7 : - 0.1 ), 0.13 ) ),
		bars: [ 0.75, top - 0.5 ].flatMap( ( y ) => xs.slice( 1, - 1 ).map( ( x ) => laid( [ x + 0.35, y, - 1.6 ], [ x + 0.35, y, 0.32 ], 0.2 ) ) ),
		floors: [ { as: 'landing', of: 'deck', corners: box( long + 0.3, deep + 0.25, [ 0, - deep / 2 + 0.03 ] ), holes: [], top: high, thick: 0.24, way: [ 1, 0, 0 ] } ],
		flights: stairs ? [ { from: [ h - 1.4, 0, 1.75 ], to: [ h - 1.4, high, 0.42 ], wide: 0.7, count: 8, open: true } ] : [],
	} ) );

}
