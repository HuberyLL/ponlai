// Buildings that turn their backs to the street, as skeletons: an inn for caravans, a covered market, a house
// round a court with a tower that catches the wind, a palace court with columns like reeds.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Skeleton, arcade, bones, box, carried, moved, oblongArea, roofed, spandrels, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { type Arched, arched, basin, bayed, domed, field, fronted, opens, paved, portal, ringed } from './Planning.ts';

/** An inn on the road: a blind wall with round towers and one gate, within a court with a deep niche in the middle of each side and rooms behind arches between them. `near`: only the side one does not look over is left out. */
export function caravanInn( { bays = 4, bay = 3.9, high = 6.2, half = 2.5, tower = 3, open = false }: { bays?: number; bay?: number; high?: number; half?: number; tower?: number; open?: boolean } = {} ): Skeleton {

	const mid = 2 * half + 1.8, court = 2 * bays * bay + mid, deep = 6.4, out = court + 2 * deep, wing = fronted( { n: bays, bay, deep, thick: 1.8, leans: true, storeys: [ { high, wide: 3.1, spring: 2.9, rise: 1.95, as: 'cell', foot: 0.6 } ], dressed: false } ), iwan = portal( { wide: mid, high: high + 1.9, thick: 0.9, half, spring: 4, rise: 2.7, deep: 5, comb: null, inner: 0.6, opens: [ arched( 'door', half, 1.6, 0, 2, 1 ) ], square: 1 } );
	const side = ( turn: number ): Skeleton => moved( together( moved( wing, [ mid / 2, 0, - court / 2 ] ), moved( wing, [ - mid / 2 - bays * bay, 0, - court / 2 ] ), moved( iwan, [ 0, 0, - court / 2 + 0.25 ] ), bones( { vaults: [ { of: 'bay', as: 'barrel', corners: [ [ half, - court / 2 - 0.6 ], [ half, - court / 2 - 5 ], [ - half, - court / 2 - 5 ], [ - half, - court / 2 - 0.6 ] ], spring: 4, rise: 2.7, thick: 0.25, arch: 'tudor' } ] } ) ), [ 0, 0, 0 ], turn );
	const face = [ arched( 'bare', out / 2, 5.2, 0, 4.8, 2.7 ), arched( 'niche', bayed( 5, out / 2 - 5.4, 3 ), 2.7, 0.7, 2.4, 1.7 ), arched( 'niche', bayed( 5, out / 2 - 5.4, out / 2 + 2.4 ), 2.7, 0.7, 2.4, 1.7 ) ], blind = [ arched( 'niche', bayed( 11, out - 6, 3 ), 2.7, 0.7, 2.4, 1.7 ) ];
	const bastion = ( x: number, z: number ) => together( carried( { on: { round: tower, at: [ x, z ] }, of: 'tower', thick: 0.8, storeys: [ { high: high + 0.7 } ], head: { of: 'parapet', thick: 0.4, high: 0.7 } } ), bones( { floors: [ { as: 'roof', of: 'roof', corners: ringed( 16, tower - 0.4, [ x, z ] ), holes: [], top: high + 0.68, thick: 0.25, way: [ 1, 0, 0 ] } ] } ) );
	return together(
		...( open ? [ 0, Math.PI / 2, - Math.PI / 2 ] : [ 0, Math.PI / 2, Math.PI, - Math.PI / 2 ] ).map( side ),
		carried( { on: box( out, out ), of: open ? [ null, 'wall', 'wall', 'wall' ] : 'wall', thick: 1, storeys: [ { high: high + 0.05, opens: [ open ? [] : face, blind, blind, blind ] } ], head: { of: 'parapet', thick: 0.4, high: 0.7, sides: open ? [ 1, 2, 3 ] : undefined } } ),
		...( open ? [ [ 1, - 1 ], [ - 1, - 1 ] ] : [ [ 1, 1 ], [ - 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ] ).map( ( [ a, b ] ) => bastion( a * out / 2, b * out / 2 ) ),
		...open ? [] : [ moved( portal( { wide: 9, high: high + 3.4, thick: 1.1, half: 2.4, spring: 4.6, rise: 2.6, deep: 3.6, comb: { cells: 6, tiers: 4 }, inner: 0.7, opens: [ arched( 'gate', 2.4, 2.8, 0, 3, 1.5 ) ], beside: [ arched( 'niche', [ 1.05, 7.95 ], 1.1, 0.7, 2.2, 0.7 ), arched( 'niche', [ 1.05, 7.95 ], 1.1, 4.3, 2.2, 0.7 ) ] } ), [ 0, 0, out / 2 + 2.6 ] ) ],
		paved( out + 30, out + 34, [ 0, 6 ], 0, 'earth' ), paved( court, court, [ 0, 0 ], 0.03 ), basin( 6, 6, [ 0, 0 ], 8 ),
	);

}

/** A street of shops under domes, each with a round hole for the light: `n` bays of it, away from who looks along it. */
export function marketStreet( { n = 6, bay = 5, wide = 4.8, spring = 3.4, rise = 2.75, shop = 3.2 }: { n?: number; bay?: number; wide?: number; spring?: number; rise?: number; shop?: number } = {} ): Skeleton {

	const long = n * bay, top = spring + rise + 0.5, R = Math.min( bay, wide ) / 2, side = ( e: number ) => moved( together( carried( { on: box( long, 0.8, [ 0, - 0.4 ] ), of: [ 'market', null, null, null ], thick: 0.8, storeys: [ { high: top, opens: [ [ arched( 'shop', bayed( n, long ), shop, 0.45, spring - 0.95, 1.9 ), arched( 'bare', bayed( n, long ), 1.3, spring + 1.55, 0.4, 0.55 ) ] ] } ] } ), bones( { panels: bayed( n, long ).map( ( x ) => field( 'dado', [ x - long / 2, 0, 0.001 ], { ...oblongArea( - bay / 2 + 0.02, - shop / 2 - 0.05, 0, 1.5 ) } ) ) } ) ), [ e * wide / 2, 0, - long / 2 ], - e * Math.PI / 2 );
	const cells = Array.from( { length: n }, ( _, k ) => { const z = - ( k + 0.5 ) * bay; return together(
		bones( { vaults: [ { of: 'bay', as: 'dome', corners: box( 2 * R + 0.5, 2 * R + 0.5, [ 0, z ] ), spring: top - 0.35, rise: 2.1, thick: 0.3, line: [ [ R + 0.25, 0 ], [ 0.9 * R, 0.75 ], [ 0.68 * R, 1.45 ], [ 0.4 * R, 1.9 ], [ 0.17 * R, 2.06 ] ], seen: 'both' } ], combs: [ { of: 'hood', as: 'belt', at: [ 0, top - 0.95, z ], out: [ 0, 0, 1 ], radius: R + 0.62, reach: - 0.5, high: 0.62, cells: 16, tiers: 2 } ] } ),
	); } );
	const across = Array.from( { length: n + 1 }, ( _, k ) => carried( { on: box( wide + 0.6, 0.7, [ 0, - k * bay ] ), of: [ 'market', null, 'market', null ], thick: 0.349, storeys: [ { high: top - spring + 0.02, opens: [ [ arched( 'bare', wide / 2 + 0.3, wide - 0.3, 0, 0.01, rise ) ], undefined, [ arched( 'bare', wide / 2 + 0.3, wide - 0.3, 0, 0.01, rise ) ] ] } ] }, spring ) ), plate = bones( { floors: [ { as: 'roof', of: 'roof', corners: box( wide + 9, long + 1, [ 0, - long / 2 ] ), holes: Array.from( { length: n }, ( _, k ) => ringed( 16, R + 0.18, [ 0, - ( k + 0.5 ) * bay ] ) ), top: top + 0.2, thick: 0.25, way: [ 1, 0, 0 ] } ] } );
	// (behind every arch a room with a vault of its own, dark but for what comes from the street)
	const rooms = [ - 1, 1 ].flatMap( ( e ) => Array.from( { length: n }, ( _, k ) => together( carried( { on: box( 3.4, shop + 0.6, [ e * ( wide / 2 + 2.4 ), - ( k + 0.5 ) * bay ] ), of: e > 0 ? [ 'shop', 'shop', 'shop', null ] : [ 'shop', null, 'shop', 'shop' ], thick: 0.3, storeys: [ { high: spring + 1.2 } ] } ), paved( 3.6, shop + 0.4, [ e * ( wide / 2 + 1.75 ), - ( k + 0.5 ) * bay ], 0.45, 'counter' ), bones( { vaults: [ { of: 'bay', as: 'barrel', corners: [ [ e * ( wide / 2 + 0.7 ), - ( k + 0.5 ) * bay + shop / 2 ], [ e * ( wide / 2 + 4 ), - ( k + 0.5 ) * bay + shop / 2 ], [ e * ( wide / 2 + 4 ), - ( k + 0.5 ) * bay - shop / 2 ], [ e * ( wide / 2 + 0.7 ), - ( k + 0.5 ) * bay - shop / 2 ] ], spring: spring - 0.5, rise: 1.6, thick: 0.2, arch: 'tudor' } ] } ) ) ) );
	return together( side( - 1 ), side( 1 ), ...cells, ...across, plate, ...rooms, paved( wide, long + 6, [ 0, - long / 2 + 2 ] ), carried( { on: box( wide + 8, 0.6, [ 0, - long - 0.4 ] ), of: 'market', thick: 0.6, storeys: [ { high: top, opens: [ [ arched( 'bare', wide / 2 + 4, 2.6, 0, 2.4, 1.5 ) ] ] } ] } ) );

}

/** A tower that catches the wind: a closed shaft, over it slots on every side with a blade between two, that go right through. */
export function windTower( { wide = 3.6, deep = 2.6, foot = 0, high = 9, vents = 4.2, blade = 0.62, sides }: { wide?: number; deep?: number; foot?: number; high?: number; vents?: number; blade?: number; sides?: number } = {} ): Skeleton {

	const on = sides ? ringed( sides, wide / 2 ) : box( wide, deep ), long = ( i: number ) => { const a = on[ i ], b = on[ ( i + 1 ) % on.length ]; return Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); }, slots = on.map( ( _, i ) => { const l = long( i ), n = Math.max( 2, Math.round( l / blade ) ); return [ { ...opens( 'slot', bayed( n, l - 0.3, 0.15 ), ( l - 0.3 ) / n - 0.17, 0.35, vents - 0.75 ), ring: 0.1 } ]; } );
	// (closed on top, and under what stands out there)
	const lid = foot + high + vents + 0.03;
	return together( bones( { floors: [ { as: 'floor', of: 'lid', corners: sides ? ringed( sides, wide / 2 + 0.09 ) : box( wide + 0.18, deep + 0.18 ), holes: [], top: lid, thick: 0.05, way: [ 1, 0, 0 ] } ] } ), carried( { on, of: 'shaft', thick: 0.42, storeys: [ { high, bands: [ { of: 'string', at: high - 0.5 } ] }, { high: vents, of: 'vents', thick: 0.3, opens: slots, bands: [ { of: 'string', at: vents - 0.12 } ] }, { high: 0.45, of: 'crown', out: 0.1, thick: 0.42 } ], head: undefined }, foot ) );

}
/** A house round a court: a great open room with an arch at one end and the wind tower behind it, rooms with tall doors along the sides, a pool, a wall to the street. */
export function courtHouse( { wide = 13, deep = 19, bays = 6, wing = 5.4, high = 5.4, tower = {}, sides }: { wide?: number; deep?: number; bays?: number; wing?: number; high?: number; tower?: Parameters<typeof windTower>[ 0 ]; sides?: number } = {} ): Skeleton {

	// (beside the great arch as many narrow ones as there is room for, in two rows: rooms below, blind ones above)
	const half = 2.6, free = wide / 2 - half - 0.35, n = Math.max( 1, Math.round( free / 1.75 ) ), own = bayed( n, free ), beside = [ ...own, ...own.map( ( v ) => wide - v ) ], w = Math.min( 1.25, 0.68 * free / n ), back = portal( { wide, high: high + 2, thick: 1, half, spring: 3.9, rise: 2.6, deep: 5.4, comb: { cells: 6, tiers: 4 }, inner: 0.6, square: 0.8, opens: [ arched( 'screen', half, 1.8, 2.3, 1.2, 1 ), opens( 'housedoor', [ 0.8, 2 * half - 0.8 ], 0.85, 0, 1.95 ) ], beside: [ arched( 'glazed', beside, w, 0.45, 2.1, 0.62 * w ), arched( 'niche', beside, w, 4.05, 1.5, 0.62 * w ) ] } );
	const room = fronted( { n: bays, bay: deep / bays, deep: wing, thick: 1.1, dressed: false, leans: true, storeys: [ { high, wide: 2.1, spring: 2.8, rise: 1.35, as: 'glazed', foot: 0.35 } ], ends: [ arched( 'niche', bayed( 2, wing ), 1.5, 0.4, 2.3, 0.95 ) ] } ), top = { of: 'parapet', thick: 0.35, high: 0.75 };
	const outside = box( wide + 2 * wing, deep + 11.5, [ 0, - 1.2 ] );
	return together(
		moved( back, [ 0, 0, - deep / 2 ] ), moved( room, [ wide / 2, 0, - deep / 2 ], - Math.PI / 2 ), moved( room, [ - wide / 2, 0, deep / 2 ], Math.PI / 2 ),
		moved( windTower( { wide: 4.2, deep: 3, foot: high + 0.8, high: 5.6, vents: 4.4, sides, ...tower } ), [ 0, 0, - deep / 2 - 7.8 ] ), carried( { on: box( 5, 3.4, [ 0, - deep / 2 - 7.8 ] ), of: 'shaft', thick: 0.5, storeys: [ { high: 0.95 } ] }, high ),
		carried( { on: outside, of: [ null, 'wall', 'wall', 'wall' ], thick: 0.7, storeys: [ { high } ], head: { ...top, sides: [ 1, 2, 3 ] } } ), bones( { floors: [ { as: 'roof', of: 'earth', corners: box( wide + 2 * wing - 0.6, 5.6, [ 0, - deep / 2 - 5.2 + 0.4 ] ), holes: [], top: high - 0.02, thick: 0.3, way: [ 1, 0, 0 ] } ] } ),
		...[ - 1, 1 ].map( ( e ) => domed( { at: [ e * ( wide / 2 + wing / 2 ), - deep / 2 - 4.6 ], foot: high - 0.05, radius: 2, drum: 0.3, high: 1.5, curve: 'loaf', of: 'cupola', tip: 0, thick: 0.4 } ) ),
		paved( wide, deep, [ 0, 0 ], 0.03 ), paved( 2 * half + 1.4, 6.4, [ 0, - deep / 2 - 3.1 ], 0.025 ), basin( 3.6, 8, [ 0, - 0.6 ] ), paved( wide + 26, 14, [ 0, deep / 2 + 6 ], 0, 'earth' ),
	);

}

/** A court whose arches stand on columns as thin as reeds, one, two or three together, with a house of columns standing out at either end; over them a wall that is all carved plaster, a broad eave of wood, hollow tiles. A fountain in the middle. */
export function columnCourt( { long = 28.7, wide = 15.7, column = 2.55, bay = 1.55, high = 5.6, deep = 2.6 }: { long?: number; wide?: number; column?: number; bay?: number; high?: number; deep?: number } = {} ): Skeleton {

	const arch: Arched = 'arc', spring = column + 0.12, twos = ( k: number, n: number ) => k === 0 || k === n ? 1 : k % 3 === 0 ? 2 : 1;
	/** a row of arches from the left end of one side; every third post is a pair */
	const row = ( n: number, each: number, turn: number, at: Vec ): Skeleton => { const l = n * each, one = arcade( [ 0, 0, 0 ], [ l, 0, 0 ], { n, spring, head: high, thick: 0.34, between: 0.3, post: 0.085, arch, rise: 0.62, ring: 0.16, of: 'lace', ends: [ true, false ] } ), posts = one.posts.flatMap( ( p, k ) => twos( k, n ) === 2 ? [ - 1, 1 ].map( ( e ) => ( { ...p, foot: [ p.foot[ 0 ] + e * 0.13, 0, 0 ] as Vec, head: [ p.head[ 0 ] + e * 0.13, p.head[ 1 ], 0 ] as Vec } ) ) : [ p ] ), panels = Array.from( { length: n }, ( _, k ) => field( 'lace', [ 0, 0, 0.17 ], spandrels( { arch, wide: each - 0.3, spring, rise: 0.62 * ( each - 0.3 ) }, ( k + 0.5 ) * each, 0.1, [ k * each + 0.045, ( k + 1 ) * each - 0.045, spring + 0.12, high - 0.62 ] ) ) ); return moved( together( { ...one, posts }, bones( { panels: [ ...panels, ...panels.map( ( p ) => ( { ...p, at: [ l, 0, - 0.17 ] as Vec, along: [ - 1, 0, 0 ] as Vec, out: [ 0, 0, - 1 ] as Vec } ) ), field( 'frieze', [ 0, 0, 0.17 ], oblongArea( 0, l, high - 0.55, high - 0.1 ) ) ] } ) ), at, turn ); };
	const nx = Math.round( long / bay ), nz = Math.round( wide / bay ), X = long / 2, Z = wide / 2, eaves = ( corners: Array<[ number, number ]>, y: number, pitch: number ) => roofed( corners, y, { closing: { as: 'hips' }, pitch, eave: 0.75, rafter: 0.1, cover: 0.08, of: 'eaves' } );
	const pavilion = ( e: number ) => { const p = 1.42, n = 3, w = n * p, x = e * ( X - w / 2 + 0.1 ); return together( row( n, p, 0, [ x - w / 2, 0, w / 2 ] ), row( n, p, Math.PI, [ x + w / 2, 0, - w / 2 ] ), row( n, p, e > 0 ? - Math.PI / 2 : Math.PI / 2, e > 0 ? [ x - w / 2, 0, - w / 2 ] : [ x + w / 2, 0, w / 2 ] ), eaves( box( w + 0.3, w + 0.3, [ x, 0 ] ) as Array<[ number, number ]>, high + 0.55, 27 ), carried( { on: box( w + 0.3, w + 0.3, [ x, 0 ] ), of: 'wall', thick: 0.3, storeys: [ { high: 0.56 } ] }, high ) ); };
	const range = ( w: number, at: Vec, turn: number, open: Parameters<typeof carried>[ 0 ][ 'storeys' ][ number ][ 'opens' ] ) => moved( together( carried( { on: box( w, 5, [ 0, - deep - 2.5 ] ), of: [ 'inner', 'wall', 'wall', 'wall' ], thick: 0.7, storeys: [ { high: high + 0.6, opens: open } ] } ), bones( { panels: [ field( 'dado', [ 0, 0, - deep ], { ...oblongArea( - w / 2, w / 2, 0, 1.4 ), holes: [ [ [ - 1.9, 0 ], [ 1.9, 0 ], [ 1.9, 1.5 ], [ - 1.9, 1.5 ] ] ] } ) ] } ) ), at, turn );
	const door = ( w: number ) => [ [ arched( 'bare', w / 2, 2.9, 0, 2.9, 1.7, 'arc' ), arched( 'screen', [ w / 2 - 1.1, w / 2, w / 2 + 1.1 ], 0.5, 4.95, 0.35, 0.25, 'arc', { ring: 0.1 } ) ] ];
	return together(
		row( nx, long / nx, 0, [ - X, 0, - Z ] ), row( nx, long / nx, Math.PI, [ X, 0, Z ] ), row( nz, wide / nz, - Math.PI / 2, [ X, 0, - Z ] ), row( nz, wide / nz, Math.PI / 2, [ - X, 0, Z ] ), pavilion( 1 ), pavilion( - 1 ),
		range( long + 2 * deep, [ 0, 0, - Z ], 0, door( long + 2 * deep ) ), range( long + 2 * deep, [ 0, 0, Z ], Math.PI, door( long + 2 * deep ) ), range( wide, [ X, 0, 0 ], - Math.PI / 2, door( wide ) ), range( wide, [ - X, 0, 0 ], Math.PI / 2, door( wide ) ),
		...[ - 1, 1 ].map( ( e ) => bones( { roofs: roofed( box( long + 2 * deep, deep + 5, [ 0, e * ( Z + ( deep + 5 ) / 2 - 0.1 ) ] ), high + 0.1, { closing: { as: 'hips' }, pitch: 24, eave: 0.7, rafter: 0.1, cover: 0.08, of: 'eaves' } ).roofs } ) ), ...[ - 1, 1 ].map( ( e ) => bones( { roofs: roofed( box( deep + 5, wide, [ e * ( X + ( deep + 5 ) / 2 - 0.1 ), 0 ] ), high + 0.1, { closing: { as: 'hips' }, pitch: 24, eave: 0.7, rafter: 0.1, cover: 0.08, of: 'eaves' } ).roofs } ) ),
		// (over one side a room higher than all roofs, with a roof of its own)
		carried( { on: box( 8.2, 5, [ 0, - Z - deep - 2.6 ] ), of: 'wall', thick: 0.5, storeys: [ { high: 5.6, opens: [ [ arched( 'screen', [ 2.7, 4.1, 5.5 ], 0.95, 3, 1, 0.55, 'arc' ) ], [ arched( 'screen', 2.5, 0.95, 3, 1, 0.55, 'arc' ) ], undefined, [ arched( 'screen', 2.5, 0.95, 3, 1, 0.55, 'arc' ) ] ] } ] }, high + 0.5 ), eaves( box( 8.2, 5, [ 0, - Z - deep - 2.6 ] ) as Array<[ number, number ]>, high + 6.1, 25 ),
		bones( { floors: [ - 1, 1 ].flatMap( ( e ) => [ { as: 'floor' as const, of: 'ceiling', corners: box( long + 2 * deep, deep, [ 0, e * ( Z + deep / 2 ) ] ), holes: [], top: high, thick: 0.2, way: [ 0, 0, 1 ] as Vec }, { as: 'floor' as const, of: 'ceiling', corners: box( deep, wide, [ e * ( X + deep / 2 ), 0 ] ), holes: [], top: high, thick: 0.2, way: [ 1, 0, 0 ] as Vec } ] ) } ),
		paved( long + 2 * deep, wide + 2 * deep ), basin( 3, 3, [ 0, 0 ], 12 ), carried( { on: { round: 0.28, at: [ 0, 0 ] }, of: 'basin', thick: 0.2, storeys: [ { high: 1.05 } ] } ), carried( { on: { round: 0.85, at: [ 0, 0 ] }, of: 'basin', thick: 0.4, storeys: [ { high: 0.24 } ] }, 1.02 ),
	);

}
