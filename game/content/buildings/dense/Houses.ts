// Places of a crowded city of tomorrow, where nothing was taken down and everything was added to, as skeletons after
// real ones. A place is several houses, each plain at first, and what was built on to them since ( Added.ts ).
//
// The plain houses are those of the city's line wherever it has them; what stands here is only what it has not:
// narrow houses grown into one block, a yard so high that one sees no sky, an alley of rooms one table wide, arches
// under a railway with a shop in each, walks on several levels, a road over the roofs, the foot of a tower.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type LeadPlan, Leads, type LedTo, type Opening, type Skeleton, type Storey, after, arcade, balconyOn, blockOf, bones, gridOf, gridded, inEach, like, moved, parted, rectangle, roundedAt, sideOf, stairs, street, skeletonsTogether as together, walledIn } from '../../../../packages/render/building.ts';
import { boxes, brickWalkUp, cornerShops, crate, flats, roundCorner, walkUp } from '../city/Houses.ts';
import { type AddedPlan, type Grown, type Solid, addedTo, allGrown, movedGrown, nothing, solidsOf } from './Added.ts';

/** One house of a place; `by`: under which coat the list has it, if not under the list's own. */
export interface Part { by?: string; house: Skeleton }
export interface Place { parts: Part[]; grown: Grown }

const hole = ( wide: number, foot: number, head: number, as: Opening[ 'as' ], more: Partial<Opening> = {} ): Omit<Opening, 'at'> => ( { wide, foot, head, as, ...more } );
const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
/** Numbers from 0 to 1 that follow from one another. */
const lots = ( seed: number ) => { let h = Math.imul( seed + 77, 0x9E3779B1 ) | 0; return () => { h = Math.imul( h ^ h >>> 15, 0x85EBCA6B ) + 0x6D2B79F5 | 0; return ( ( h ^ h >>> 14 ) >>> 0 ) / 4294967296; }; };
/** Several houses with what is on them, as one place. */
export const placed = ( ...all: ReadonlyArray<Partial<Place>> ): Place => ( { parts: all.flatMap( ( p ) => p.parts ?? [] ), grown: allGrown( ...all.map( ( p ) => p.grown ?? nothing() ) ) } );
const shifted = ( { parts, grown }: Place, by: Vec, turn = 0 ): Place => ( { parts: parts.map( ( p ) => ( { ...p, house: moved( p.house, by, turn ) } ) ), grown: movedGrown( grown, by, turn ) } );
/** A house with what was built on, before it is put where it stands. */
export const grownHouse = ( house: Skeleton, plan: AddedPlan, by?: string ): Place => ( { parts: [ { by, house } ], grown: addedTo( house, plan ) } );
/** A solid where nothing may be built: the house next door. */
const box = ( x0: number, x1: number, z0: number, z1: number, low: number, top: number ): Solid => ( { ring: [ [ x0, z1 ], [ x1, z1 ], [ x1, z0 ], [ x0, z0 ] ], low, top } );
const COATS = [ undefined, 'mint', 'ochre', 'grey', 'tiled', 'rose', 'bare' ] as const;

// ---- a house one or two rooms wide

export interface NarrowPlan { wide: number; deep: number; storeys: number; high?: number; foot?: number; seed?: number; /** what the lowest storey opens to */ shop?: boolean; /** sides that lean on a neighbour */ none?: readonly number[]; back?: boolean; sides?: boolean; /** every storey was built by somebody else, with other windows, some with a balcony */ odd?: boolean; /** it stands on something: from how high, without a floor of its own */ from?: number; roof?: boolean }
/** A narrow house of so many low storeys, no window quite like the next house's: the city is made of these. */
export function narrowHouse( { wide, deep, storeys, high = 2.75, foot = 3.4, seed = 1, shop = true, none = [], back = true, sides = false, odd = false, from = 0, roof = true }: NarrowPlan ): Skeleton {

	const lot = lots( seed ), n = Math.max( 1, Math.round( wide / ( 1.9 + 0.7 * lot() ) ) ), first = Math.floor( 4 * lot() ), w = wide / n, sill = 0.85 + 0.15 * lot(), wins = ( bays: number, each: number, sort = first ): Opening[] => inEach( like( bays, each ), ( i ) => sort === 0 ? hole( Math.min( each - 0.35, 1.9 ), sill, 2.2, [ [ 'slide', 'fixed' ] ], { across: [ 1, 1 ] } ) : sort === 1 ? hole( Math.min( each - 0.5, 1.5 ), sill, 2.25, [ [ 'casement', 'casementright' ], [ 'fixed', 'fixed' ] ], { across: [ 1, 1 ], up: [ 1, 0.4 ] } ) : sort === 2 ? hole( i % 2 && bays > 1 ? 0.7 : Math.min( each - 0.4, 1.7 ), i % 2 && bays > 1 ? 1.25 : sill, 2.2, i % 2 && bays > 1 ? 'awning' : [ [ 'slide', 'slide' ] ], i % 2 && bays > 1 ? {} : { across: [ 1, 1 ] } ) : hole( each - 0.3, sill, 2.3, [ [ 'fixed', 'slide', 'fixed' ] ], { across: [ 1, 1.2, 1 ] } ) );
	const shops: Opening[] = wide < 3.4 ? [ { at: wide / 2, ...hole( wide - 0.6, 0.02, 2.75, lot() < 0.5 ? 'half' : [ [ 'glassdoor', 'window' ] ], lot() < 2 ? { across: [ 1, 1.4 ] } : {} ) } ] : [ { at: 0.75, ...hole( 0.95, 0.02, 2.15, 'door' ) }, { at: ( wide + 1.35 ) / 2, ...hole( wide - 1.85, 0.02, 2.85, lot() < 0.35 ? 'shutter' : lot() < 0.6 ? 'half' : [ [ 'glassdoor', 'window', 'window' ], [ '^', 'window', 'window' ] ], { across: [ 1, 1, 1 ], up: [ 2.1, 0.7 ] } ) } ];
	const far = Math.max( 1, Math.round( deep / 3 ) );
	const corners = rectangle( wide, deep ), front = sideOf( corners, 0 ), each = like( storeys - 1, high ).map( () => { const m = odd ? Math.max( 1, Math.round( wide / ( 1.7 + 1.1 * lot() ) ) ) : n; return { m, sort: odd ? Math.floor( 4 * lot() ) : first, out: odd && lot() < 0.4 ? 0.75 + 0.45 * lot() : 0, wide: ( 0.55 + 0.4 * lot() ) * wide, side: lot(), low: lot() < 0.5 }; } );
	const house = blockOf( { corners, thick: 0.2, slab: 0.16, foot: from, ground: ! from, storeys: [ ...from ? [] : [ { high: foot, of: shop ? 'shops' : undefined, none, open: [ shop ? shops : wins( n, w ) ] } ], ...each.map( ( e ): Storey => ( { high, none, open: [ wins( e.m, wide / e.m, e.sort ), sides ? wins( far, deep / far ) : [], back ? wins( n, w ) : [], sides ? wins( far, deep / far ) : [] ] } ) ) ], roof: roof && { parapet: 0.9, thick: 0.15 } } );
	return together( house, ...each.flatMap( ( e, k ) => e.out ? [ balconyOn( front, { at: e.wide / 2 + 0.05 + e.side * ( wide - e.wide - 0.1 ), wide: e.wide, deep: e.out, top: ( from || foot ) + k * high + 0.02, thick: 0.13, rail: 1, as: e.low ? 'parapet' : 'rail' } ) ] : [] ) );

}
/** Such houses side by side, wall to wall, the first at the left: how wide each is and how many storeys it has. */
function rowOf( houses: ReadonlyArray<readonly [ wide: number, storeys: number ]>, deep: number, seed: number, plan: AddedPlan, more: Partial<NarrowPlan> = {}, jog = 0.35 ): Place {

	const long = sum( houses.map( ( h ) => h[ 0 ] ) ), at = after( ...houses.map( ( h ) => h[ 0 ] ) ).map( ( a ) => a - long / 2 ), lot = lots( seed );
	const each = houses.map( ( [ wide, storeys ], i ) => { const high = 2.6 + 0.35 * lot(), foot = 3 + 0.8 * lot(), z = ( lot() - 0.5 ) * jog, coat = COATS[ Math.floor( COATS.length * lot() ) ], own = seed * 31 + i; return { wide, storeys, high, foot, z, coat, own, top: foot + ( storeys - 1 ) * high }; } );
	return placed( ...each.map( ( h, i ) => {

		// ( a side is seen where the neighbour is lower: it gets walls everywhere, for the little they cost )
		const x = ( at[ i ] + at[ i + 1 ] ) / 2, near = [ each[ i - 1 ], each[ i + 1 ] ], keep = near.flatMap( ( n, k ): Solid[] => n ? [ box( k ? h.wide / 2 + 0.02 : - h.wide / 2 - n.wide, k ? h.wide / 2 + n.wide : - h.wide / 2 - 0.02, - deep / 2 + n.z - h.z, deep / 2 + n.z - h.z, 0, n.top + 0.9 ) ] : [] );
		return shifted( grownHouse( narrowHouse( { wide: h.wide - 0.02, deep, storeys: h.storeys, high: h.high, foot: h.foot, seed: h.own, ...more } ), { ...plan, seed: h.own, keep: [ ...keep, ...plan.keep ?? [] ], across: plan.across?.map( ( p ): Vec => [ p[ 0 ] - x, p[ 1 ], p[ 2 ] - h.z ] ) }, h.coat ), [ x, 0, h.z ] );

	} ) );

}
/** Ground of asphalt or of old slabs. */
const ground = ( wide: number, deep: number, of = 'road', [ x, z ]: Corner = [ 0, 0 ], top = 0 ): Skeleton => bones( { floors: [ { as: 'floor', corners: rectangle( wide, deep ).map( ( [ a, b ] ): Corner => [ a + x, b + z ] ), holes: [], top, thick: 0.2, way: [ 1, 0, 0 ], of } ] } );

// ---- the places

/** Hundreds of narrow houses grown into one block, each by itself: as broad and as high as its owner could pay for, its floors at no neighbour's level, another house set on it later and a little over the street; between some a gap of an arm's length, where all the pipes run ( Kowloon, as it stood until 1993 ). */
export function walledBlock( { much = 0.95, seed = 5, n = 15, deep = 11 }: { much?: number; seed?: number; n?: number; deep?: number } = {} ): Place {

	const row = ( many: number, own: number, plan: Partial<AddedPlan>, rise = 0 ): { place: Place; long: number } => {

		const lot = lots( own * 53 ), all = Array.from( { length: many }, ( _, i ) => { const wide = 2.5 + 3.6 * lot() ** 1.3, high = 2.45 + 0.5 * lot(), foot = 2.8 + 1.1 * lot(), low = 4 + Math.floor( 6 * lot() ), up = 1 + Math.floor( 6 * lot() ), high2 = 2.4 + 0.4 * lot(); return { wide, high, foot, low, up: Math.min( up, 13 - low ) + rise, high2, z: ( lot() - 0.5 ) * 1.5, out: 0.1 + 0.75 * lot(), gap: lot() < 0.32 ? 0.65 + 0.25 * lot() : 0.02, coat: COATS[ Math.floor( COATS.length * lot() ) ], later: COATS[ Math.floor( COATS.length * lot() ) ], own: own * 97 + i }; } );
		const long = sum( all.map( ( h ) => h.wide + h.gap ) ), at = after( ...all.map( ( h ) => h.wide + h.gap ) ).map( ( a ) => a - long / 2 ), top = ( h: typeof all[ 0 ] ) => h.foot + ( h.low - 1 ) * h.high + h.up * h.high2;
		return { long, place: placed( ...all.map( ( h, i ) => {

			const x = at[ i ] + h.wide / 2, crown = h.foot + ( h.low - 1 ) * h.high, near = [ all[ i - 1 ], all[ i + 1 ] ], keep = near.flatMap( ( q, k ): Solid[] => q ? [ box( k ? h.wide / 2 + h.gap : - h.wide / 2 - q.gap - q.wide, k ? h.wide / 2 + h.gap + q.wide : - h.wide / 2 - q.gap, - deep / 2 + q.z - h.z, deep / 2 + q.z - h.z, 0, top( q ) ), box( k ? h.wide / 2 + h.gap : - h.wide / 2 - q.gap - q.wide, k ? h.wide / 2 + h.gap + q.wide : - h.wide / 2 - q.gap, - deep / 2 + q.z - h.z, deep / 2 + q.z - h.z + q.out, q.foot + ( q.low - 1 ) * q.high, top( q ) + 0.9 ) ] : [] );
			const below = narrowHouse( { wide: h.wide, deep, storeys: h.low, high: h.high, foot: h.foot, seed: h.own, odd: true, roof: h.up < 1 } ), above = h.up < 1 ? bones() : moved( narrowHouse( { wide: h.wide, deep: deep + h.out, storeys: h.up + 1, high: h.high2, from: crown, seed: h.own + 7, odd: true } ), [ 0, 0, h.out / 2 ] );
			return shifted( { parts: [ { by: h.coat, house: below }, { by: h.later, house: above } ], grown: addedTo( together( below, above ), { much, seed: h.own, keep, ...plan } ) }, [ x, 0, h.z ] );

		} ) ) };

	}, front = row( n, seed, { rooms: 1.35, cages: 1.2, signs: 0.4, reach: 1.7, raise: 0.6, air: 0.4, texts: 32, shine: 0.05 } ), side = row( Math.round( n * 0.6 ), seed + 40, { rooms: 1.2, signs: 0.2, reach: 1.4, raise: 0.6, texts: 32, shine: 0.05 } ), behind = row( Math.round( n * 0.9 ), seed + 80, { rooms: 0.4, signs: 0, raise: 0.9, air: 0.6 }, 2 );
	return placed(
		front.place, shifted( behind.place, [ - 2, 0, - deep - 0.9 ] ), shifted( side.place, [ front.long / 2 - deep / 2, 0, - deep / 2 - 1.1 - side.long / 2 ], Math.PI / 2 ),
		{ parts: [ { by: 'street', house: ground( front.long + 50, 70, 'road', [ 0, 14 ] ) } ] },
	);

}

/** A house of flats over shops at a crossing, its upper storeys over the pavement, and the signs of everybody in it hung out over the street ( Hong Kong, 1950s on ). */
export function signCorner( { much = 0.7, seed = 3, storeys = 7 }: { much?: number; seed?: number; storeys?: number } = {} ): Place {

	const road = 9.5, walk = 3, long = 15, deep = 12, z = - deep / 2, plan: AddedPlan = { much, seed, signs: 2.4, reach: 6.2, rooms: 0.7, texts: 32, lit: 1.3, air: 0.6, shine: 0.15 }, front = road / 2 + walk, wires = ( zed: number ): Vec[] => Array.from( { length: 14 }, ( _, k ) => [ - 30 + 4.4 * k, 6 + ( k * 7 % 11 ), zed ] );
	return placed(
		// ( the corner stands with its slanting side toward the crossing at the right )
		shifted( grownHouse( cornerShops( storeys, long, deep ), { ...plan, shine: 9, across: wires( 2 * front + deep / 2 ) } ), [ - long / 2 - front, 0, z - front + road / 2 + walk - front + 0.001 ], 0 ),
		shifted( rowOf( [ [ 5.2, 8 ], [ 4.4, 6 ], [ 6, 9 ], [ 4.8, 7 ] ], deep, seed + 9, plan ), [ - long - front - 10.2, 0, z - front + 0.001 ] ),
		shifted( rowOf( [ [ 5, 7 ], [ 5.6, 10 ], [ 4.4, 8 ], [ 6, 7 ], [ 5, 9 ], [ 5.4, 8 ] ], deep, seed + 21, plan ), [ - 15.7 - front + 0.001, 0, front - z ], Math.PI ),
		shifted( grownHouse( roundCorner( 5, 12, 11, 3.2 ), { ...plan, signs: 0.5, shine: 9 }, 'grey' ), [ front + 6, 0, - front - 5.5 ] ),
		shifted( rowOf( [ [ 5, 9 ], [ 5.6, 8 ], [ 4.4, 9 ], [ 6, 7 ] ], deep, seed + 33, { ...plan, signs: 1 } ), [ front + 10.5, 0, front - z ], Math.PI ),
		{ parts: [ { by: 'street', house: together( street( { line: [ [ - 46, 0 ], [ 40, 0 ] ], road, walk, crossings: [ 46 - front - 3 ], drains: 14, dashes: [ 2, 4 ] } ), ground( 2 * front - 0.3, 60, 'road', [ 0, - front - 30 ], - 0.002 ) ) } ] },
	);

}

/** A yard with a tower of small flats on three sides, so high that one stands in it as in a shaft ( Hong Kong, 1960s: ten thousand people live round such a one ). */
export function towerYard( { much = 0.5, seed = 8, storeys = 18, wide = 17, deep = 30 }: { much?: number; seed?: number; storeys?: number; wide?: number; deep?: number } = {} ): Place {

	const h = 2.72, foot = 4.2, thick = 9, side = ( long: number, n: number, own: number, by?: string ): Place => {

		// ( bays that stand out by turns, a window to the front and small ones in their sides: what gives such a wall its teeth )
		const bays = Math.round( long / 5.4 ), each = long / bays, corners = rectangle( long, thick ), s = sideOf( corners, 0 ), base = blockOf( { corners, thick: 0.22, slab: 0.16, storeys: [ { high: foot, of: 'shops', open: [ inEach( like( bays, each ), ( i, w ) => hole( w - 0.7, 0.02, 3, i % 3 ? 'half' : 'shutter' ) ) ] }, ...like( n - 1, h ).map( ( high ): Storey => ( { high, open: [ inEach( like( bays * 2, each / 2 ), ( i ) => i % 2 ? hole( 0.75, 1.2, 2.2, 'awning' ) : null ) ] } ) ) ], roof: { parapet: 1.1, thick: 0.16 } } );
		// ( whoever lives behind a bay paints it, often two or three floors alike )
		const lot = lots( own ), out = Array.from( { length: bays }, ( _, i ) => { let coat = 0; const a = i * each + each * 0.31, w = each * 0.6, far = i % 2 ? 1.45 : 0.95, ring: Corner[] = [ s.flat( a - w / 2, far ), s.flat( a + w / 2, far ), s.flat( a + w / 2, 0 ), s.flat( a - w / 2, 0 ) ]; return together( ...like( n - 1, h ).map( ( high, k ) => { if ( ! k || lot() < 0.45 ) coat = Math.floor( 7 * lot() ); return together( walledIn( ring, foot + k * h, high, 0.12, { none: [ 2 ], of: `bay${ coat }`, open: [ [ { at: w / 2, ...hole( w - 0.4, 0.95, 2.3, [ [ 'slide', 'fixed', 'slide', 'fixed' ] ], { across: [ 1, 1, 1, 1 ], back: 0.05 } ) } ], [ { at: far / 2, ...hole( 0.6, 0.95, 2.3, 'fixed', { back: 0.05 } ) } ], undefined, [ { at: far / 2, ...hole( 0.6, 0.95, 2.3, 'fixed', { back: 0.05 } ) } ] ] } ), bones( { floors: [ { as: 'floor', corners: ring, holes: [], top: foot + k * h, thick: 0.12, way: [ 0, 0, 1 ], of: 'bay' } ] } ) ); } ) ); } );
		return grownHouse( together( base, ...out, balconyOn( s, { at: long / 2, wide: long - 0.4, deep: 2.6, top: foot - 0.5, thick: 0.14, of: 'canopy' } ) ), { much, seed: own, signs: 0.12, rooms: 0.8, cages: 1.5, reach: 1.4, texts: 32, air: 0.8, walls: ( o ) => o[ 2 ] > 0.5 }, by );

	};
	return placed(
		shifted( side( wide, storeys, seed ), [ 0, 0, - deep / 2 - thick / 2 ] ), shifted( side( deep, storeys, seed + 1, 'rose' ), [ - wide / 2 - thick / 2, 0, 0 ], Math.PI / 2 ), shifted( side( deep, storeys - 1, seed + 2, 'mint' ), [ wide / 2 + thick / 2, 0, 0 ], - Math.PI / 2 ),
		{ parts: [ { by: 'street', house: ground( wide + 1, deep + 12, 'yard', [ 0, 6 ] ) } ] },
	);

}

/** The roof of a house of flats, lived on: huts against the parapet and the stair house, tanks on stands, washing, beans in boxes, a wood of aerials ( Hong Kong, Taipei ). */
export function roofTown( { much = 0.92, seed = 4, wide = 26, deep = 15 }: { much?: number; seed?: number; wide?: number; deep?: number } = {} ): Place {

	// ( only the uppermost two storeys of each are put up: one stands on the roof )
	const top = ( w: number, d: number, rise: number, own: number, by?: string, more: Partial<AddedPlan> = {} ): Place => { const c = rectangle( w, d ), foot = rise - 5.6; return grownHouse( together( blockOf( { corners: c, thick: 0.2, slab: 0.18, foot, storeys: like( 2, 2.8 ).map( ( high ): Storey => ( { high, open: [ 0, 1, 2, 3 ].map( ( i ) => { const l = i % 2 ? d : w, n = Math.round( l / 2.8 ); return inEach( like( n, l / n ), () => hole( 1.5, 0.9, 2.2, [ [ 'slide', 'fixed' ] ], { across: [ 1, 1 ] } ) ); } ) } ) ), roof: { parapet: 1.05, thick: 0.18 } } ), moved( blockOf( { corners: rectangle( 3.4, 5 ), foot: rise, ground: false, thick: 0.16, slab: 0.14, storeys: [ { high: 2.6, of: 'roofhouse', open: [ [ { at: 1.2, ...hole( 0.9, 0.05, 2.05, 'door' ) } ], [ { at: 2.5, ...hole( 0.9, 1.2, 2, 'louvre' ) } ] ] }, { high: 2, of: 'roofhouse' } ], roof: { parapet: 0.2, thick: 0.1 } } ), [ w * 0.16, 0, - d * 0.12 ] ) ), { much, seed: own, street: foot - 20, roof: 1.15, signs: 0, raise: 0.3, air: 1, ...more }, by ); };
	return placed( top( wide, deep, 0, seed ), shifted( top( 18, 14, 3.4, seed + 1, 'mint' ), [ - 3, 0, - deep - 1 ] ), shifted( top( 14, 16, - 2.8, seed + 2, 'ochre' ), [ - wide / 2 - 8.6, 0, - 5 ] ), shifted( top( 15, 15, 5.6, seed + 3, 'grey' ), [ wide / 2 + 9, 0, - 8 ] ), shifted( top( 16, 13, 8.4, seed + 4 ), [ 14, 0, - deep - 17 ] ), shifted( top( 18, 13, - 0.5, seed + 5, 'rose' ), [ - 16, 0, - deep - 18 ] ) );

}

/** An alley of bars, two storeys low, so narrow that two people pass with care: every three metres another front with a door, a window, a lamp and plants of its own, a counter behind it and a ladder up to the next room ( Tokyo, since 1950 ). */
export function barAlley( { much = 0.75, seed = 6, n = 8, gap = 1.75 }: { much?: number; seed?: number; n?: number; gap?: number } = {} ): Place {

	const deep = 5.2, out = nothing(), tall = 4.9, row = ( own: number, own2: number ): Place => {

		const lot = lots( own ), sizes = Array.from( { length: n }, () => 2.75 + 0.6 * lot() ), long = sum( sizes ), at = after( ...sizes ).map( ( a ) => a - long / 2 );
		return placed( ...sizes.map( ( w, i ) => {

			const low = 2.4 + 0.2 * lot(), high = 2.05 + 0.4 * lot(), wide = w - 0.02, left = lot() < 0.5, kind = ( i + own2 ) % 4, e = left ? 1 : - 1, a = wide / 2 - e * ( wide / 2 - 0.62 ), b = wide / 2 + e * 0.5, s = sideOf( rectangle( wide, deep ), 0 ), over = lot() < 0.45 ? 0.28 : 0, corners: Corner[] = [ [ - wide / 2, deep / 2 + over ], [ wide / 2, deep / 2 + over ], [ wide / 2, - deep / 2 ], [ - wide / 2, - deep / 2 ] ];
			const house = together( blockOf( { corners: rectangle( wide, deep ), thick: 0.14, slab: 0.12, roof: false, storeys: [ { high: low, of: `bar${ kind }`, open: [ [ { at: a, ...hole( 0.76, 0.03, 1.94, kind % 2 ? 'door' : 'glassdoor', { back: 0.05 } ) }, { at: b, ...hole( kind === 3 ? 0.55 : 1.15, kind === 3 ? 1.25 : 0.95, 1.95, kind === 1 ? 'shoji' : 'fixed', { back: 0.05 } ) } ] ] } ] } ), blockOf( { corners, foot: low, ground: false, thick: 0.14, slab: 0.12, storeys: [ { high, of: kind === 2 ? 'boards' : undefined, open: [ [ { at: wide / 2, ...hole( wide - 1.2, 0.62, 1.72, [ [ 'slide', 'fixed' ] ], { across: [ 1, 1 ], back: 0.05 } ) } ] ] } ], roof: { parapet: 0.3, thick: 0.1 } } ), ! over && lot() < 0.4 ? balconyOn( s, { at: wide / 2, wide: wide - 0.7, deep: 0.32, top: low + 0.4, thick: 0.05, rail: 0.7, of: 'iron' } ) : bones() );
			const near = ( k: number, g: number ): Solid[] => k >= 0 && k < n ? [ box( g > 0 ? wide / 2 + 0.01 : - wide / 2 - 4, g > 0 ? wide / 2 + 4 : - wide / 2 - 0.01, - deep / 2, deep / 2 + 0.3, 0, tall ) ] : [], front = nothing(), older = 0.3 + 0.5 * lot();
			// ( over the door a small roof and the bar's name, beside it a lamp, before the window what grows in pots )
			const thing = ( of: string, x: number, y: number, z: number, size: readonly [ number, number, number ] ) => front.puts.push( { of, at: [ x - wide / 2, y, deep / 2 + z ], along: [ 1, 0, 0 ], up: [ 0, 1, 0 ], wide: size[ 0 ], high: size[ 1 ], deep: size[ 2 ], seed: Math.floor( 1e6 * lot() ), older } );
			if ( ! over ) front.puts.push( { of: lot() < 0.5 ? 'waved' : 'sheet', at: [ 0, low - 0.24, deep / 2 + 0.42 ], along: [ 1, 0, 0 ], up: [ 0, 0.36, - 0.933 ], wide: wide - 0.06, high: 0.46, deep: 0.02, seed: i, older } );
			thing( 'doorlamp', a + e * 0.56, 1.72, 0.01, [ 0.16, 0.24, 0.16 ] );
			front.signs.push( { at: [ b - wide / 2, 2, deep / 2 + 0.055 ], along: [ 1, 0, 0 ], up: [ 0, 1, 0 ], wide: 0.8 + 0.5 * lot(), high: 0.26, deep: 0.09, as: lot() < 0.7 ? 'box' : 'board', faces: 1, text: Math.floor( 32 * lot() ), seed: Math.floor( 1e6 * lot() ), older, down: false } );
			for ( let k = 0, x = b - 0.62; x < b + 0.7; k ++ ) { const size = 0.2 + 0.14 * lot(); if ( lot() < 0.8 ) thing( 'pot', x, 0, 0.17, [ size, 0.45 + 0.6 * lot(), size ] ); x += size + 0.06; }
			const house2 = grownHouse( house, { much, seed: own * 17 + i, reach: 0.66, low: 2.15, big: 0.24, signs: 1.3, rooms: 0, cages: 0.4, lit: 0.6, texts: 32, raise: 0, air: 0.5, keep: [ ...near( i - 1, - 1 ), ...near( i + 1, 1 ) ], walls: ( o ) => o[ 2 ] > 0.5, across: Array.from( { length: 3 }, ( _, k ): Vec => [ ( lot() - 0.5 ) * 2 * wide, 3 + 0.5 * k + 0.6 * lot(), deep / 2 + gap - 0.05 ] ), roof: 0.5 }, [ undefined, 'ochre', 'grey', 'tiled', 'bare', 'mint', 'rose' ][ Math.floor( 7 * lot() ) ] );
			return shifted( placed( house2, { grown: front } ), [ ( at[ i ] + at[ i + 1 ] ) / 2, 0, 0 ] );

		} ) );

	};
	// ( what no longer goes in stands by the wall, and a lamp hangs over the middle every few houses )
	const lot = lots( seed + 7 ), run = 3.05 * n;
	for ( const e of [ - 1, 1 ] ) for ( let z = - run / 2; z < run / 2; z += 1.4 + 1.8 * lot() ) { const kind = [ 'crates', 'cooler', 'bin', 'stool', 'gas', 'board' ][ Math.floor( 6 * lot() ) ], size = { crates: [ 0.42, 0.7 ], cooler: [ 0.7, 0.55 ], bin: [ 0.36, 0.66 ], stool: [ 0.28, 0.44 ], gas: [ 0.3, 0.7 ], board: [ 0.36, 0.8 ] }[ kind ] ?? [ 0.3, 0.3 ]; out.puts.push( { of: kind, at: [ e * ( gap / 2 - ( kind === 'cooler' ? 0.02 : 0.2 ) ), 0, z ], along: [ 0, 0, e ], up: [ 0, 1, 0 ], wide: size[ 0 ], high: size[ 1 ], deep: Math.min( 0.32, size[ 0 ] ), seed: Math.floor( 1e5 * lot() ), older: 0.3 + 0.6 * lot() } ); }
	for ( let k = 0; k < n / 2; k ++ ) { const at: Vec = [ 0.08, 3.1, ( n / 2 - 1.6 - 2 * k ) * 2.9 ]; out.puts.push( { of: 'streetlamp', at, along: [ 1, 0, 0 ], up: [ 0, 1, 0 ], wide: 0.3, high: 0.42, deep: 0.3, seed: k, older: 0.4 } ); out.slung.push( { of: 'stay', from: [ - gap / 2, 3.9, at[ 2 ] ], to: [ gap / 2, 3.9, at[ 2 ] ], sag: 0.08, radius: 0.005 }, { of: 'cable', from: [ at[ 0 ], 3.83, at[ 2 ] ], to: [ at[ 0 ], 3.5, at[ 2 ] ], sag: 0, radius: 0.005 } ); }
	// ( the alley runs away from the eye )
	return placed( shifted( row( seed, 0 ), [ - gap / 2 - deep / 2, 0, 0 ], Math.PI / 2 ), shifted( row( seed + 1, 2 ), [ gap / 2 + deep / 2, 0, 0 ], - Math.PI / 2 ), { parts: [ { by: 'street', house: together( ground( gap + 0.3, 3.4 * n, 'slabs' ), bones( { floors: Array.from( { length: n }, ( _, k ) => ( { as: 'floor' as const, corners: rectangle( 0.4, 0.5 ).map( ( [ x, z ] ): Corner => [ x + 0.3, z + ( k - n / 2 ) * 3.1 + 1 ] ), holes: [], top: 0.004, thick: 0.03, way: [ 1, 0, 0 ] as Vec, of: 'drain' } ) ) } ) ) } ], grown: out } );

}

/** A small table with so many stools round it. */
function seated( out: Grown, [ x, y, z ]: Vec, n: number, seed: number ): void {

	const put = ( of: string, at: Vec, size: readonly [ number, number, number ], turn: number ) => out.puts.push( { of, at, along: [ Math.cos( turn ), 0, Math.sin( turn ) ], up: [ 0, 1, 0 ], wide: size[ 0 ], high: size[ 1 ], deep: size[ 2 ], seed: 31 * out.puts.length + seed, older: 0.4 } );
	put( 'table', [ x, y, z ], [ 0.85, 0.72, 0.85 ], seed );
	put( 'bowls', [ x + 0.12, y + 0.72, z ], [ 0.3, 0.16, 0.2 ], seed );
	for ( let k = 0; k < n; k ++ ) { const a = 6.283 * k / n + 0.7 * seed; put( 'stool', [ x + 0.74 * Math.cos( a ), y, z + 0.74 * Math.sin( a ) ], [ 0.3, 0.44, 0.3 ], a ); }

}

/** Arches of brick that carry a railway, and in each a kitchen with its tables on the pavement ( Tokyo and Berlin, 1880 to 1910 ). */
export function railArches( { much = 0.65, seed = 7, n = 5, each = 9.6, high = 6.4 }: { much?: number; seed?: number; n?: number; each?: number; high?: number } = {} ): Place {

	const deep = 11, long = n * each, between = 1.7, wide = each - between, spring = 2.3, rise = wide / 2 * 0.86, x = long / 2, front = arcade( [ - x, 0, deep / 2 - 0.35 ], [ x, 0, deep / 2 - 0.35 ], { n, spring, head: high, thick: 0.7, between, post: 0.01, rise: rise / wide, ring: 0.5, ends: [ false, false ], of: 'viaduct' } ), piers = Array.from( { length: n + 1 }, ( _, k ) => { const w = k && k < n ? between : between / 2 + 0.6, a = k * each - x + ( k === 0 ? w / 2 - 0.6 : k === n ? 0.6 - w / 2 : 0 ); return moved( walledIn( rectangle( w, deep ), 0, spring, 0.35, { of: 'viaduct' } ), [ a, 0, 0 ] ); } );
	const vaults = Array.from( { length: n }, ( _, k ) => { const a = ( k + 0.5 ) * each - x; return bones( { vaults: [ { as: 'barrel', corners: [ [ a - wide / 2, deep / 2 - 0.7 ], [ a - wide / 2, - deep / 2 ], [ a + wide / 2, - deep / 2 ], [ a + wide / 2, deep / 2 - 0.7 ] ], spring, rise, thick: 0.3, seen: 'inside', of: 'viaduct' } ] } ); } );
	// ( in each arch a wall of its own, a step within, whatever its tenant put up )
	const lot = lots( seed ), shops = Array.from( { length: n }, ( _, k ): Skeleton => { const a = ( k + 0.5 ) * each - x, z = deep / 2 - 1.5 - 0.9 * lot(), sort = k % 3, w = wide - 0.04, h = spring + rise * 0.62, s: Opening[] = sort === 0 ? [ { at: w * 0.3, ...hole( w * 0.5, 0.02, 2.4, [ [ 'glassdoor', 'window', 'glassdoor' ] ], { across: [ 1, 1, 1 ] } ) }, { at: w * 0.78, ...hole( w * 0.34, 1, 2.3, 'open' ) } ] : sort === 1 ? [ { at: w * 0.5, ...hole( w * 0.86, 0.02, 2.5, [ [ 'shoji', 'shoji', 'glassdoor', 'shoji' ] ], { across: [ 1, 1, 1, 1 ] } ) } ] : [ { at: w * 0.2, ...hole( 1.1, 0.02, 2.1, 'door' ) }, { at: w * 0.62, ...hole( w * 0.55, 0.9, 2.35, [ [ 'fixed', 'slide', 'fixed' ] ], { across: [ 1, 1, 1 ] } ) } ]; return moved( walledIn( [ [ - w / 2, 0.1 ], [ w / 2, 0.1 ], [ w / 2, - 0.1 ], [ - w / 2, - 0.1 ] ], 0, h, 0.12, { none: [ 1, 2, 3 ], of: [ 'boards', 'bar1', 'bar0' ][ sort ], open: [ s ] } ), [ a, 0, z ] ); } );
	const track = bones( { floors: [ { as: 'floor', corners: rectangle( long, deep + 1 ), holes: [], top: high + 0.12, thick: 0.35, way: [ 0, 0, 1 ], of: 'deck' } ], rails: [ { as: 'rail', line: [ [ - x, high + 0.12, deep / 2 + 0.4 ], [ x, high + 0.12, deep / 2 + 0.4 ] ], high: 1.2, of: 'track' } ], posts: Array.from( { length: Math.ceil( n / 2 ) + 1 }, ( _, k ) => ( { foot: [ - x + k * 2 * each + each / 2, high + 0.1, deep / 2 - 0.2 ] as Vec, head: [ - x + k * 2 * each + each / 2, high + 6.4, deep / 2 - 0.2 ] as Vec, radius: 0.12, corner: true, of: 'mast' } ) ), bars: Array.from( { length: Math.ceil( n / 2 ) + 1 }, ( _, k ) => ( { as: 'beam' as const, from: [ - x + k * 2 * each + each / 2, high + 6, deep / 2 ] as Vec, to: [ - x + k * 2 * each + each / 2, high + 6, - deep / 2 ] as Vec, high: 0.3, wide: 0.15, of: 'mast' } ) ) } );
	// ( it can be grown over like any wall: its piers and what is over its arches )
	const wall = walledIn( rectangle( long, 0.7 ), 0, high, 0.35, { of: 'viaduct', none: [ 1, 2, 3 ], open: [ inEach( like( n, each ), () => hole( wide, 0.02, spring + rise * 0.8, 'open' ) ) ] } ), grown = movedGrown( addedTo( wall, { much, seed, signs: 1.4, reach: 1.9, low: 2.5, big: 0.6, rooms: 0, roof: 0, texts: 32, lit: 0.6 } ), [ 0, 0, deep / 2 - 0.35 ] ), out = nothing();
	for ( let k = 0; k < n; k ++ ) for ( const e of [ - 1, 1 ] ) if ( lot() < 0.8 ) { const at: Vec = [ ( k + 0.5 ) * each - x + e * 1.9, 0, deep / 2 + 2 + 0.6 * lot() ]; seated( out, at, 3 + Math.floor( 2 * lot() ), seed * 9 + 2 * k + e ); }
	for ( let k = 0; k < n; k ++ ) for ( let j = 0; j < 5; j ++ ) out.puts.push( { of: 'lantern', at: [ ( k + 0.5 ) * each - x + ( j - 2 ) * 0.62, 2.95, deep / 2 - 0.25 ], along: [ 1, 0, 0 ], up: [ 0, 1, 0 ], wide: 0.32, high: 0.46, deep: 0.32, seed: 5 * k + j, older: 0.4 } );
	return placed( { parts: [ { by: 'arches', house: together( front, ...piers, ...vaults, track ) }, { by: 'shops', house: together( ...shops ) }, { by: 'street', house: ground( long + 20, 16, 'slabs', [ 0, deep / 2 + 6 ] ) } ], grown: allGrown( grown, out ) } );

}

/** Two cores and the small rooms that were hung on them one by one, each a box of its own with a joint round it, its end or its long side to the street, further out or less far ( Tokyo, 1972 ); fifty years on, other rooms between the first ones, and what they need down their outsides. */
export function capsuleTower( { much = 0.95, seed = 9, heights = [ 10, 12 ] as const }: { much?: number; seed?: number; heights?: readonly [ number, number ] } = {} ): Place {

	const w = 2.44, d = 3.9, step = 2.86, foot = 7, core = 5, lot = lots( seed ), taken = new Set<string>(), one = ( wide: number, deep: number, at: number ): Skeleton => together( walledIn( rectangle( wide, deep ), 0, w - 0.1, 0.12, { of: 'capsule', open: [ [ { at, ...hole( 1.3, 0.5, 1.8, 'porthole' ) } ] ] } ), bones( { floors: [ 0.08, w - 0.08 ].map( ( top ) => ( { as: 'floor' as const, corners: rectangle( wide - 0.02, deep - 0.02 ), holes: [], top: top + 0.02, thick: 0.1, way: [ 1, 0, 0 ] as Vec, of: 'capsule' } ) ) } ) );
	const towers = heights.map( ( n, t ): Skeleton => {

		const all: Skeleton[] = [ blockOf( { corners: rectangle( core, core ), storeys: [ { high: foot + n * step + 2.4 + 1.6 * t, of: 'core' } ], thick: 0.3, roof: { parapet: 0.6 } } ) ];
		for ( const side of [ 0, 1, 2, 3 ] ) for ( const half of [ - 1, 1 ] ) for ( let k = 0, long = false; k < n; k ++ ) {

			// ( where the two towers face one another there is no room for any )
			if ( side === ( t ? 3 : 1 ) && k < n - ( t ? 1 : 3 ) || side === 2 || lot() < ( k > n - 3 ? 0.3 : 0.04 ) ) { long = false; continue; }
			// ( one that lies with its long side out takes both places of its storey )
			long = half < 0 && lot() < 0.3;
			const lies = all.length && half > 0 && taken.has( `${ t } ${ side } ${ k }` ), out = 0.12 + 0.95 * lot(), up = foot + k * step + ( side % 2 ? 1.1 : 0 ) + ( half > 0 ? 0.45 : 0 );
			if ( lies ) continue;
			if ( long ) taken.add( `${ t } ${ side } ${ k }` );
			const [ wide, deep ] = long ? [ d, w ] : [ w, d ], turn = [ 0, Math.PI / 2, Math.PI, - Math.PI / 2 ][ side ], a = long ? ( lot() - 0.5 ) * 0.8 : half * ( w / 2 + 0.14 ), far = core / 2 + out + deep / 2;
			all.push( moved( together( one( wide, deep, long ? wide * ( lot() < 0.5 ? 0.3 : 0.7 ) : wide / 2 ), bones( { bars: [ - 0.8, 0.8 ].flatMap( ( u ) => [ 0.15, w - 0.35 ].map( ( v ) => ( { as: 'beam' as const, from: [ u, v, - deep / 2 - out - 0.05 ] as Vec, to: [ u, v, - deep / 2 + 0.02 ] as Vec, high: 0.2, wide: 0.12, of: 'steel' } ) ) ) } ) ), [ a * Math.cos( turn ) + far * Math.sin( turn ), up, far * Math.cos( turn ) - a * Math.sin( turn ) ], turn ) );

		}
		return moved( together( ...all ), [ t * 10.4 - 5.2, 0, - 3.6 * t ] );

	} ), base = blockOf( { corners: rectangle( 21, 12 ), thick: 0.3, slab: 0.25, storeys: [ { high: 3.8, of: 'shops', open: [ inEach( like( 6, 3.5 ), ( i ) => i % 3 === 1 ? hole( 2.8, 0.02, 2.9, 'half' ) : hole( 2.9, 0.02, 3, [ [ 'glassdoor', 'window' ] ], { across: [ 1, 2 ] } ) ) ] }, { high: 2.9, open: [ 21, 12, 21, 12 ].map( ( l ) => inEach( like( Math.round( l / 3.5 ), l / Math.round( l / 3.5 ) ), () => hole( 2.6, 0.9, 2.2, [ [ 'slide', 'fixed', 'slide' ] ], { across: [ 1, 1, 1 ] } ) ) ) } ], roof: { parapet: 0.35, thick: 0.2 } } ), house = together( ...towers, moved( base, [ 0, 0, - 1.6 ] ) );
	return placed( grownHouse( house, { much, seed, signs: 0.7, reach: 1.9, roof: 1.2, rooms: 0.9, cages: 1.2, raise: 0, air: 0.8, texts: 32 } ), { parts: [ { by: 'street', house: ground( 60, 40, 'road', [ 0, 6 ] ) } ] } );

}

/** What a house has inside others wear outside: a frame of steel, floors of glass behind it, and before them its ducts, its pipes, its stairs and its lifts, each where one can get at it ( Paris 1977, London 1986 ). */
export interface WornPlace extends Place { lifts: Vec[] }
export function wornHouse( { much = 0.35, seed = 2, storeys = 9, bays = 5, bay = 7.2, deep = 16, high = 3.5 }: { much?: number; seed?: number; storeys?: number; bays?: number; bay?: number; deep?: number; high?: number } = {} ): Place {

	const long = bays * bay, frame = gridOf( { across: like( bays, bay ), deep: [ deep ], storeys: like( storeys, high ), post: { radius: 0.32 }, beam: { high: 0.5, wide: 0.3 }, slab: 0.25, out: [ - 0.4, 0, 0, 0 ] } ), z = deep / 2, x = long / 2, glass = bones( { fronts: like( storeys, high ).map( ( h, k ) => gridded( [ - x, k * high, z - 0.7 ], [ x, k * high, z - 0.7 ], [ 0, 0, 1 ], parted( long, 1.8 ), [ 0, 0.9, h - 0.8 ], ( _i, j ) => j ? 'window' : 'panel', 'curtain' ) ) } );
	// ( a stack of small rooms made in a works: each is one storey's wash room )
	const pods = ( a: number ): Skeleton => together( ...like( storeys, high ).map( ( _, k ) => moved( walledIn( [ [ - 1.7, 1.5 ], [ 1.7, 1.5 ], [ 1.7, - 1.5 ], [ - 1.7, - 1.5 ] ], k * high + 0.25, high - 0.5, 0.08, { of: 'pod', none: [ 2 ], open: [ [ { at: 1.7, ...hole( 1, 0.9, 1.9, 'porthole' ) } ] ] } ), [ a, 0, z + 1.6 ] ) ), bones( { floors: like( storeys, high ).flatMap( ( _, k ) => [ k * high + 0.25, ( k + 1 ) * high - 0.2 ].map( ( top ) => ( { as: 'floor' as const, corners: rectangle( 3.36, 3 ).map( ( [ u, v ] ): Corner => [ u + a, v + z + 1.6 ] ), holes: [], top, thick: 0.1, way: [ 1, 0, 0 ] as Vec, of: 'pod' } ) ) ), posts: [ - 1.9, 1.9 ].map( ( u ) => ( { foot: [ a + u, 0, z + 3.2 ] as Vec, head: [ a + u, storeys * high + 2.4, z + 3.2 ] as Vec, radius: 0.2, corner: true, of: 'frame' } ) ) } ) );
	// ( the stairs stand outside in a drum of steel each: a bright band for every flight, a gap one looks out of between two )
	const drumRing = ( a: number, by: number ): Corner[] => { const w = 2.3 - by, front = z + 4.6 - by, ring: Corner[] = [ [ a - w, front ], [ a + w, front ], [ a + w, z - 0.3 ], [ a - w, z - 0.3 ] ]; return roundedAt( roundedAt( ring, 1, w - 0.05 ), 0, w - 0.05 ); };
	const drum = ( a: number ): Skeleton => { const ring = drumRing( a, 0 ), within2 = drumRing( a, 0.3 ), top = storeys * high; return together( ...like( storeys, high ).map( ( h, k ) => walledIn( ring, k * high + 0.95, h - 0.95, 0.06, { of: 'drum', none: [ ring.length - 2 ] } ) ), walledIn( ring, top, 1.3, 0.06, { of: 'drum' } ), walledIn( within2, 0, top, 0.04, { of: 'drumglass', none: [ within2.length - 2 ] } ), bones( { floors: Array.from( { length: storeys + 1 }, ( _, k ) => ( { as: 'floor' as const, corners: drumRing( a, 0.08 ), holes: [], top: k ? k * high + 0.98 : 0.1, thick: 0.12, way: [ 1, 0, 0 ] as Vec, of: 'pod' } ) ) } ) ); };
	const lift = ( a: number ): Skeleton => together( bones( { posts: [ - 1.15, 1.15 ].map( ( u ) => ( { foot: [ a + u, 0, z + 0.35 ] as Vec, head: [ a + u, storeys * high + 2.6, z + 0.35 ] as Vec, radius: 0.09, corner: true, of: 'steel' } ) ), bars: like( storeys + 1, high ).map( ( _, k ) => ( { as: 'beam' as const, from: [ a - 1.15, k * high + 0.2, z + 0.35 ] as Vec, to: [ a + 1.15, k * high + 0.2, z + 0.35 ] as Vec, high: 0.16, wide: 0.12, of: 'steel' } ) ) } ), moved( walledIn( rectangle( 2, 1.5 ), ( 2 + Math.round( a ) % 5 ) * high, 2.5, 0.05, { of: 'pod', open: [ [ { at: 1, ...hole( 1.8, 0.15, 2.3, 'window' ) } ], [ { at: 0.75, ...hole( 1.3, 0.15, 2.3, 'window' ) } ], undefined, [ { at: 0.75, ...hole( 1.3, 0.15, 2.3, 'window' ) } ] ] } ), [ a, 0, z + 1.2 ] ) );
	const roof = bones( { floors: [ { as: 'roof', corners: rectangle( long + 0.6, deep ), holes: [], top: storeys * high + 0.02, thick: 0.1, way: [ 1, 0, 0 ] } ] } ), house = together( { ...frame, floors: frame.floors.map( ( f ) => ( { ...f, as: 'floor' as const } ) ) }, glass, roof, pods( - x + bay * 0.5 ), drum( - x + bay * 1.6 ), drum( x - bay * 0.45 ), lift( - 0.1 * bay ), lift( 0.35 * bay ) );
	// ( the ducts are led as every pipe is: a rack before the floors is their wall, the pods and lifts are in their way )
	const wall = walledIn( [ [ - x, z + 0.02 ], [ x, z + 0.02 ], [ x, z - 0.02 ], [ - x, z - 0.02 ] ], 0, storeys * high, 0.04, { none: [ 1, 2, 3 ] } ), keep = [ - x + bay * 0.5, - x + bay * 1.6, x - bay * 0.45 ].map( ( a, k ) => box( a - ( k ? 2.4 : 2 ), a + ( k ? 2.4 : 2 ), z - 0.1, z + 4.7, 0, storeys * high + 3 ) ).concat( [ - 0.1 * bay, 0.35 * bay ].map( ( a ) => box( a - 1.3, a + 1.3, z - 0.1, z + 2.2, 0, storeys * high + 3 ) ) );
	const grown = wornBy( wall, keep, storeys, high, long, seed ), late = nothing();
	// ( what came last: a sheet that shines round one of the drums, and shelves for freight before two of the floors )
	if ( much ) {

		const a = x - bay * 0.45, ring = drumRing( a, - 0.12 ), y = 2 * high + 0.6;
		late.shown.push( { line: ring.slice( 0, ring.length - 2 ).map( ( [ u, v ] ): Vec => [ u, y, v ] ), high: 2.6 * high, picture: 3, seed, older: 0 } );
		late.said.push( { what: 'sheet that shines', need: 0, at: [ a, y, z + 4.6 ], held: 9, fed: 'the wires beside it' } );
		for ( const [ k, u ] of [ [ 3, 0.125 ], [ 5, 0.125 ], [ 4, - 0.2 ] ] ) shelf( late, [ u * bay, k * high + 0.25, z + 0.3 ], 2.5, 2.5, k === 4 );

	}
	return placed( { parts: [ { by: 'worn', house }, { by: 'street', house: ground( long + 40, deep + 40, 'slabs', [ 0, 10 ] ) } ], grown: allGrown( grown, late, much ? addedTo( roof, { much, seed, signs: 0, roof: 0.5, raise: 0, air: 1 } ) : nothing() ) } );

}
/** A deck of grating before a wall, on two arms with a brace under each, a hatch behind it, and if so what was just set down on it: small freight comes by air. `at`: the middle of its edge at the wall. */
function shelf( out: Grown, at: Vec, wide: number, deep: number, busy: boolean ): void {

	const p = ( u: number, v: number, w: number ): Vec => [ at[ 0 ] + u, at[ 1 ] + v, at[ 2 ] + w ], put = ( of: string, q: Vec, size: readonly [ number, number, number ] ) => out.puts.push( { of, at: q, along: [ 1, 0, 0 ], up: [ 0, 1, 0 ], wide: size[ 0 ], high: size[ 1 ], deep: size[ 2 ], seed: Math.round( 100 * ( at[ 0 ] + at[ 1 ] + 60 ) ), older: 0.2 } );
	put( 'deck', p( 0, - 0.12, deep / 2 ), [ wide, 0.12, deep ] );
	for ( const e of [ - 1, 1 ] ) { const u = e * ( wide / 2 - 0.12 ); out.bones.bars.push( { as: 'strut', from: p( u, - 0.2, 0 ), to: p( u, - 0.2, deep - 0.1 ), high: 0.14, wide: 0.08, of: 'freight' }, { as: 'strut', from: p( u, - 0.2 - 0.6 * deep, 0 ), to: p( u, - 0.24, deep * 0.8 ), high: 0.08, wide: 0.08, of: 'freight' } ); }
	out.bones.fronts.push( gridded( p( - wide * 0.3, 0.02, - 0.02 ), p( wide * 0.3, 0.02, - 0.02 ), [ 0, 0, 1 ], [ 0, wide * 0.6 ], [ 0, 1.7 ], () => 'shutter', 'hatch' ) );
	if ( busy ) put( 'carrier', p( 0.05, 0, deep * 0.52 ), [ 1.5, 0.95, 1.5 ] ); else put( 'crates', p( - wide * 0.25, 0, deep * 0.4 ), [ 0.6, 0.55, 0.42 ] );
	out.said.push( { what: 'deck for what comes by air', need: 0, at, held: 4, fed: 'the floor behind it' } );

}
/** The ducts and pipes of a house that wears them: pairs that run up from the ground past every floor to the roof, with an arm to each floor. They are led as those on any wall are, only that they are as thick as a man. */
function wornBy( wall: Skeleton, keep: readonly Solid[], storeys: number, high: number, long: number, seed: number ): Grown {

	const { from, out, thick } = wall.walls[ 0 ], at: Vec = [ from[ 0 ], from[ 1 ], from[ 2 ] + out[ 2 ] * thick / 2 ], leads = new Leads( [ { at, along: [ 1, 0, 0 ], up: [ 0, 1, 0 ], long, high: storeys * high, but: keep.map( ( { ring } ) => [ Math.min( ...ring.map( ( c ) => c[ 0 ] ) ) - at[ 0 ], Math.max( ...ring.map( ( c ) => c[ 0 ] ) ) - at[ 0 ], 0, storeys * high ] as const ), of: 'rack' } ], 0.2 ), lot = lots( seed ), said: Grown[ 'said' ] = [], on = ( a: number, y: number ): Vec => [ at[ 0 ] + a, y, at[ 2 ] ];
	const run = ( what: string, plan: LeadPlan, a: number, y: number, to: LedTo ) => { const l = leads.lead( plan, on( a, y ), to ); if ( l ) said.push( { what, need: 0, at: on( a, y ), held: l.holds.length, fed: 'the plant below' } ); };
	const up: LedTo = { as: 'edge', edge: 'up' }, pair: LeadPlan = { of: 'duct', strands: [ { of: 'air', radius: 0.44 }, { of: 'air', radius: 0.44 } ], gap: 0.18, off: 0.25, bend: 0.5, every: high }, water: LeadPlan = { of: 'duct', strands: [ { of: 'cold', radius: 0.11 }, { of: 'cold', radius: 0.11 }, { of: 'cold', radius: 0.07 } ], gap: 0.12, off: 0.2, bend: 0.2, every: high / 2 }, current: LeadPlan = { of: 'duct', strands: [ 0.05, 0.05, 0.04, 0.05, 0.03 ].map( ( radius ) => ( { of: 'wires', radius } ) ), gap: 0.06, off: 0.16, bend: 0.2, every: high / 2 };
	const bay = long / 5;
	for ( const a of [ 0.94, 3.24, 4.02 ] ) run( 'air, up and down', pair, a * bay, 0.2, up );
	for ( const a of [ 1.12, 3.45 ] ) run( 'cold water', water, a * bay, 0.2, up );
	for ( const a of [ 1.2, 3.55, 3.82 ] ) run( 'current', current, a * bay, 0.2, up );
	// ( and across from floor to floor, over all that runs up )
	for ( let k = 1; k <= storeys; k ++ ) for ( const [ from, to ] of [ [ 0.8, 1.25 ], [ 4.18, 3.06 ] ] as const ) if ( lot() < 0.85 ) run( 'across to a floor', { of: 'arm', strands: k % 3 ? [ { of: 'air', radius: 0.21 } ] : [ { of: 'warm', radius: 0.12 }, { of: 'warm', radius: 0.12 } ], gap: 0.1, off: 0.12, bend: 0.3, every: 2.4 }, from * bay, k * high - 0.42 - 0.3 * lot(), { as: 'place', at: on( to * bay, k * high - 0.42 ) } );
	return { ...nothing(), leads: leads.led, said };

}

/** A roof of glass bent over moving stairs, from their foot up to where they end, on slim legs. */
function hooded( x: number, z0: number, z1: number, y0: number, y1: number, wide: number ): Skeleton {

	const long = Math.hypot( z0 - z1, y1 - y0 ), n = Math.round( long / 1.5 ), k = 5, rib = Array.from( { length: k + 1 }, ( _, i ) => { const t = Math.PI * i / k; return [ - Math.cos( t ) * wide / 2, Math.sin( t ) * wide * 0.3 ] as const; } ), at = ( i: number, t: number ): Vec => [ x + rib[ i ][ 0 ], y0 + ( y1 - y0 ) * t + rib[ i ][ 1 ], z0 + ( z1 - z0 ) * t ];
	return bones( {
		fronts: Array.from( { length: k }, ( _, i ) => { const w = Math.hypot( rib[ i + 1 ][ 0 ] - rib[ i ][ 0 ], rib[ i + 1 ][ 1 ] - rib[ i ][ 1 ] ), a = at( i, 0 ), b = at( i, 1 ), u: Vec = [ ( rib[ i + 1 ][ 0 ] - rib[ i ][ 0 ] ) / w, ( rib[ i + 1 ][ 1 ] - rib[ i ][ 1 ] ) / w, 0 ], l: Vec = [ 0, ( b[ 1 ] - a[ 1 ] ) / long, ( b[ 2 ] - a[ 2 ] ) / long ]; return gridded( a, b, [ l[ 1 ] * u[ 2 ] - l[ 2 ] * u[ 1 ], l[ 2 ] * u[ 0 ] - l[ 0 ] * u[ 2 ], l[ 0 ] * u[ 1 ] - l[ 1 ] * u[ 0 ] ], parted( long, 1.5 ), [ 0, w ], () => 'window', 'hood' ); } ),
		posts: Array.from( { length: Math.ceil( n / 2 ) + 1 }, ( _, j ) => j / Math.ceil( n / 2 ) ).flatMap( ( t ) => [ 0, k ].map( ( i ) => { const p = at( i, t ); return { foot: [ p[ 0 ], Math.max( 0, p[ 1 ] - 2.9 ), p[ 2 ] ] as Vec, head: p, radius: 0.05, corner: false, of: 'walk' }; } ) ),
	} );

}

/** A street between two rows of houses with a walk over it, an escalator beside the steps, and more walks higher up, each from house to house ( Hong Kong, 1993 on ). */
export function walkStreet( { much = 0.6, seed = 11, gap = 9.6 }: { much?: number; seed?: number; gap?: number } = {} ): Place {

	const deep = 11, plan: AddedPlan = { much, seed, signs: 0.8, reach: 2, rooms: 0.9, texts: 32, air: 0.5, raise: 0.6 }, z0 = 24, half = gap / 2, level = 5.4, wide = 4.2, x = - 0.7, run = 13;
	const deck = ( top: number, from: number, to: number, mid: number, w: number, roof: boolean ): Skeleton => { const long = from - to, m = ( from + to ) / 2, n = Math.max( 1, Math.round( long / 6 ) ), e = w / 2; return bones( { floors: [ { as: 'floor', corners: rectangle( w, long ).map( ( [ a, b ] ): Corner => [ a + mid, b + m ] ), holes: [], top, thick: 0.25, way: [ 1, 0, 0 ], of: 'walk' }, ...roof ? [ { as: 'roof' as const, corners: rectangle( w + 0.7, long ).map( ( [ a, b ] ): Corner => [ a + mid, b + m ] ), holes: [], top: top + 2.95, thick: 0.09, way: [ 1, 0, 0 ] as Vec, of: 'walk' } ] : [] ], rails: [ - 1, 1 ].map( ( k ) => ( { as: 'rail' as const, line: ( k > 0 ? [ [ mid + e - 0.06, top, from ], [ mid + e - 0.06, top, to ] ] : [ [ mid - e + 0.06, top, to ], [ mid - e + 0.06, top, from ] ] ) as Vec[], high: 1.15, of: 'walk' } ) ), posts: Array.from( { length: n + 1 }, ( _, k ) => from - 0.3 - ( long - 0.6 ) * k / n ).flatMap( ( b ) => [ { foot: [ mid, 0, b ] as Vec, head: [ mid, top - 0.75, b ] as Vec, radius: 0.34, corner: false, of: 'walkleg' }, ...roof ? [ - 1, 1 ].map( ( k ) => ( { foot: [ mid + k * ( e - 0.06 ), top, b ] as Vec, head: [ mid + k * ( e - 0.06 ), top + 2.86, b ] as Vec, radius: 0.07, corner: false, of: 'walk' } ) ) : [] ] ), bars: [ - 1, 1 ].map( ( k ) => ( { as: 'beam' as const, from: [ mid + k * ( e - 0.4 ), top - 0.5, from ] as Vec, to: [ mid + k * ( e - 0.4 ), top - 0.5, to ] as Vec, high: 0.5, wide: 0.25, of: 'walk' } ) ).concat( Array.from( { length: n + 1 }, ( _, k ) => { const b = from - 0.3 - ( long - 0.6 ) * k / n; return { as: 'beam' as const, from: [ mid - e + 0.2, top - 0.72, b ] as Vec, to: [ mid + e - 0.2, top - 0.72, b ] as Vec, high: 0.25, wide: 0.6, of: 'walk' }; } ) ) } ); };
	const moving = ( at: number, from: number, to: number, y0: number, y1: number ): Skeleton => bones( { flights: [ { from: [ at, y0, from ], to: [ at, y1, to ], wide: 0.95, count: Math.round( ( y1 - y0 ) / 0.2 ), open: true, of: 'moving' } ], rails: [ - 1, 1 ].map( ( k ) => ( { as: 'rail' as const, line: ( k > 0 ? [ [ at + 0.55, y0, from + 0.6 ], [ at + 0.55, y0, from ], [ at + 0.55, y1, to ], [ at + 0.55, y1, to - 0.6 ] ] : [ [ at - 0.55, y1, to - 0.6 ], [ at - 0.55, y1, to ], [ at - 0.55, y0, from ], [ at - 0.55, y0, from + 0.6 ] ] ) as Vec[], high: 0.95, of: 'moving' } ) ), bars: [ - 1, 1 ].map( ( k ) => ( { as: 'beam' as const, from: [ at + k * 0.62, y0 - 0.35, from ] as Vec, to: [ at + k * 0.62, y1 - 0.35, to ] as Vec, high: 0.8, wide: 0.1, of: 'moving' } ) ) } );
	// ( a walk from house to house over the street )
	const cross = ( top: number, z: number, w: number ): Skeleton => moved( bones( { floors: [ { as: 'floor', corners: rectangle( gap + 0.4, w ), holes: [], top, thick: 0.2, way: [ 0, 0, 1 ], of: 'walk' }, { as: 'roof', corners: rectangle( gap + 0.4, w + 0.5 ), holes: [], top: top + 2.7, thick: 0.08, way: [ 0, 0, 1 ], of: 'walk' } ], rails: [ - 1, 1 ].map( ( k ) => ( { as: 'rail' as const, line: ( k > 0 ? [ [ - half, top, w / 2 - 0.06 ], [ half, top, w / 2 - 0.06 ] ] : [ [ half, top, 0.06 - w / 2 ], [ - half, top, 0.06 - w / 2 ] ] ) as Vec[], high: 1.15, of: 'walk' } ) ), bars: [ - 1, 1 ].flatMap( ( k ) => [ { as: 'beam' as const, from: [ - half, top - 0.42, k * ( w / 2 - 0.15 ) ] as Vec, to: [ half, top - 0.42, k * ( w / 2 - 0.15 ) ] as Vec, high: 0.5, wide: 0.2, of: 'walk' }, ...parted( gap, 2.4 ).map( ( a ) => ( { as: 'strut' as const, from: [ a - half, top, k * ( w / 2 - 0.06 ) ] as Vec, to: [ a - half, top + 2.62, k * ( w / 2 - 0.06 ) ] as Vec, high: 0.09, wide: 0.09, of: 'walk' } ) ) ] ) } ), [ 0, 0, z ] );
	const walks = together( deck( level, 4, - 34, x, wide, true ), moving( x - 1.2, 4 + run, 4, 0.02, level ), moved( stairs( { high: level, wide: 1.7, room: [ run, 1.7 ], turn: 'straight', most: 14, landing: 1.2, rise: 0.16, tread: 0.3, rail: { high: 1.05, outer: true }, thick: 0.2, of: 'walk' } ), [ x + 1.1 + 0.85, 0, 4 + run - 0.6 ], Math.PI / 2 ), cross( 10.6, - 9, 3 ), cross( 15.6, - 22, 2.6 ), cross( 13.2, 9, 2.2 ) );
	const hood = hooded( x - 0.4, 4 + run + 0.8, 3.6, 2.75, level + 2.75, wide - 0.7 );
	const stand = solidsOf( walks ), side = ( e: 1 | - 1, own: number, sizes: ReadonlyArray<readonly [ number, number ]> ): Place => {

		// ( what may not be built into: the walks, as they lie from this row's side )
		const by: Vec = [ - e * ( half + deep / 2 ), 0, 0 ], turn = e * Math.PI / 2, long = sum( sizes.map( ( q ) => q[ 0 ] ) ), z = z0 - long / 2, c = Math.cos( - turn ), d = Math.sin( - turn ), keep = stand.map( ( q ) => ( { ...q, ring: q.ring.map( ( [ u, v ] ): Corner => { const [ p, r ] = [ u - by[ 0 ], v - z ]; return [ p * c + r * d, r * c - p * d ]; } ) } ) );
		return shifted( rowOf( sizes, deep, own, { ...plan, keep: keep.filter( ( q ) => q.top > 0.5 ), across: Array.from( { length: 9 }, ( _, k ): Vec => [ - long / 2 + ( k + 0.5 ) * long / 9, 6.8 + ( 5 * k % 9 ), deep / 2 + gap - 0.05 ] ) }, {}, 0 ), [ by[ 0 ], 0, z ], turn );

	};
	return placed( side( 1, seed, [ [ 5.4, 9 ], [ 4.6, 8 ], [ 6, 11 ], [ 5, 9 ], [ 4.4, 10 ], [ 5.8, 12 ], [ 5.2, 9 ], [ 6, 11 ], [ 5.4, 13 ] ] ), side( - 1, seed + 5, [ [ 5.6, 10 ], [ 5, 8 ], [ 4.8, 10 ], [ 6, 9 ], [ 5.2, 12 ], [ 4.6, 9 ], [ 5.6, 11 ], [ 5.4, 12 ], [ 5, 10 ] ] ), { grown: { ...nothing(), shown: much ? [ { line: [ [ x - wide / 2 - 0.05, level - 0.62, - 33 ], [ x - wide / 2 - 0.05, level - 0.62, 4.06 ], [ x + wide / 2 + 0.05, level - 0.62, 4.06 ], [ x + wide / 2 + 0.05, level - 0.62, - 33 ] ], high: 0.6, picture: 5, seed, older: 0 }, { line: [ [ - half + 0.3, 12.65, 10.18 ], [ half - 0.3, 12.65, 10.18 ] ], high: 1.6, picture: 1, seed: seed + 1, older: 0 } ] : [], said: much ? [ { what: 'sheet that shines', need: 0, at: [ x, level, 4 ], held: 24, fed: 'the lamps of the walk' }, { what: 'sheet that shines', need: 0, at: [ 0, 12.65, 10.18 ], held: 6, fed: 'the lamps of the walk' } ] : [] } }, { parts: [ { by: 'walks', house: together( walks, hood ) }, { by: 'street', house: ground( gap + 0.4, 64, 'road', [ 0, z0 - 32 ] ) } ] } );

}

/** Houses up a cliff, one row on the shoulders of another, and a railway that had to get through: on legs over the roofs of the first row and then in at the sixth floor of a house of flats ( Chongqing, 2004 ). */
export function hillRail( { much = 0.65, seed = 13, storeys = 16 }: { much?: number; seed?: number; storeys?: number } = {} ): Place {

	const deep = 9, h = 3, sill = 4 + 5 * h, hall = 8.4, wide = 24, z = - 7.2, rows: ReadonlyArray<ReadonlyArray<readonly [ number, number ]>> = [ [ [ 5.6, 4 ], [ 6.4, 5 ], [ 5, 4 ], [ 7, 5 ], [ 5.4, 4 ], [ 6, 5 ], [ 5.2, 4 ] ], [ [ 6, 5 ], [ 5, 6 ], [ 7, 4 ], [ 5.6, 5 ], [ 6.4, 6 ], [ 5.2, 5 ], [ 6.4, 5 ] ] ], step = 9.5, back = - 20.5;
	// ( the house it goes through: three of its storeys are one hall, open at both ends )
	const c = rectangle( wide, 15 ), bays = ( w: number, up = 0.95, head = 2.4 ) => inEach( like( Math.round( w / 3 ), w / Math.round( w / 3 ) ), ( i ) => hole( i % 3 === 2 ? 0.9 : 2.1, i % 3 === 2 ? 1.3 : up, head, i % 3 === 2 ? 'awning' : [ [ 'slide', 'fixed', 'slide' ] ], i % 3 === 2 ? {} : { across: [ 1, 1, 1 ] } ) ), through = [ { at: 7.8, ...hole( 9.4, 0.1, 7.4, 'open' ) } ], flat = ( high: number ): Storey => ( { high, open: [ bays( wide ), bays( 15 ), bays( wide ), bays( 15 ) ] } );
	const house = blockOf( { corners: c, thick: 0.3, slab: 0.25, storeys: [ { high: 4, of: 'shops', open: [ inEach( like( 5, wide / 5 ), () => hole( 3.8, 0.02, 3, [ [ 'glassdoor', 'window' ], [ '^', 'window' ] ], { across: [ 1, 1.8 ], up: [ 2.2, 0.8 ] } ) ) ] }, ...like( 5, h ).map( flat ), { high: hall, of: 'hall', open: [ inEach( like( 6, wide / 6 ), () => hole( 3, 1, 6.8, [ [ 'window', 'window' ], [ 'window', 'window' ], [ 'window', 'window' ] ], { across: [ 1, 1 ], up: [ 1, 1, 1 ] } ) ), through, undefined, through.map( ( o ) => ( { ...o, at: 15 - o.at } ) ) ] }, ...like( storeys - 9, h ).map( flat ) ], roof: { parapet: 1.1, thick: 0.2 } } );
	const long = 64, end = 10 - long, rail = bones( {
		bars: [ ...[ - 1.9, 1.9 ].map( ( e ) => ( { as: 'beam' as const, from: [ end, sill + 1.1, z + e ] as Vec, to: [ 34, sill + 1.1, z + e ] as Vec, high: 1.5, wide: 0.85, of: 'leg' } ) ), ...[ - 6, - 24, - 42 ].map( ( a ) => ( { as: 'beam' as const, from: [ a, sill - 0.3, z + 3 ] as Vec, to: [ a, sill - 0.3, z - 3 ] as Vec, high: 1.3, wide: 1.6, of: 'leg' } ) ) ],
		posts: [ - 6, - 24, - 42 ].map( ( a ) => ( { foot: [ a, 0, z ] as Vec, head: [ a, sill - 0.9, z ] as Vec, radius: 0.9, corner: false, wide: [ 0.8, 1.1 ] as const, of: 'leg' } ) ),
	} );
	const car = ( a: number, last: boolean ): Skeleton => { const b = rectangle( 14.6, 2.9 ), win = inEach( like( 6, 14.6 / 6 ), ( i ) => i % 3 === 1 ? hole( 1.3, 0.35, 2.5, [ [ 'fixed', 'fixed' ] ], { across: [ 1, 1 ] } ) : hole( 1.9, 1.15, 2.35, 'fixed' ) ); return moved( together( walledIn( b, 0, 3.5, 0.08, { of: 'train', open: [ win, [ { at: 1.45, ...hole( 2.3, 1.1, 2.7, 'fixed' ) } ], win, last ? [ { at: 1.45, ...hole( 2.3, 1.1, 2.7, 'fixed' ) } ] : undefined ] } ), bones( { floors: [ { as: 'floor', corners: b, holes: [], top: 3.5, thick: 0.1, way: [ 1, 0, 0 ], of: 'train' }, { as: 'floor', corners: b, holes: [], top: 0.1, thick: 0.1, way: [ 1, 0, 0 ], of: 'train' } ] } ) ), [ a, sill + 1.7, z + 1.9 ] ); };
	const cliff = bones( { walls: [ [ 0, z - 4.6, step ], [ step, back - 6, 16 ] ].map( ( [ y, b, high ] ) => ( { as: 'wall' as const, from: [ - 52, y, b ] as Vec, to: [ 40, y, b ] as Vec, thick: 0.8, out: [ 0, 0, 1 ] as Vec, head: [ [ 0, high ], [ 92, high ] ] as Array<[ number, number ]>, of: 'cliff' } ) ), floors: [ { as: 'floor', corners: [ [ - 52, z - 4.6 ], [ 40, z - 4.6 ], [ 40, back - 6 ], [ - 52, back - 6 ] ], holes: [], top: step, thick: 0.4, way: [ 1, 0, 0 ], of: 'slabs' } ] } ), climb = moved( stairs( { high: step, wide: 1.8, room: [ 9.4, 3.8 ], turn: 'back', rise: 0.17, tread: 0.28, most: 14, rail: { high: 1, outer: true }, thick: 0.2, of: 'stone' } ), [ - 1.4, 0, z - 0.6 ] );
	const sum2 = ( r: ReadonlyArray<readonly [ number, number ]> ) => sum( r.map( ( q ) => q[ 0 ] ) );
	return placed(
		shifted( rowOf( rows[ 0 ], deep, seed, { much, signs: 1, reach: 2.2, texts: 32, rooms: 1.3, air: 0.7 } ), [ - 3.4 - sum2( rows[ 0 ] ) / 2, 0, 1 ] ), shifted( rowOf( rows[ 1 ], deep, seed + 7, { much, signs: 0.5, reach: 1.7, texts: 32, walls: ( o ) => o[ 2 ] > - 0.5, rooms: 1.1 } ), [ - 2 - sum2( rows[ 1 ] ) / 2, step, back ] ),
		shifted( grownHouse( house, { much: 0.8 * much, seed: seed + 3, signs: 0.7, reach: 2.6, texts: 32, rooms: 0.6, raise: 1, walls: ( o ) => o[ 2 ] > 0.5 || o[ 0 ] < - 0.5, keep: [ box( - 40, - 12, - 4, 5, sill - 1, sill + 7 ) ] }, 'grey' ), [ 10 + wide / 2, 0, - 7.5 ] ),
		{ parts: [ { by: 'cliff', house: together( cliff, climb ) }, { by: 'road', house: rail }, { by: 'train', house: together( car( - 0.4, false ), car( - 15.4, true ) ) }, { by: 'street', house: ground( 110, 40, 'road', [ - 8, 14 ] ) } ] },
	);

}

/** Homes in boxes that came over the sea, stacked in a frame of galleries and stairs ( Amsterdam, 2006 ), and a second lot set on top askew. */
export function crateHomes( { much = 0.65, seed = 14, n = 8, storeys = 4 }: { much?: number; seed?: number; n?: number; storeys?: number } = {} ): Place {

	const w = 2.62, h = 2.72, long = 9, all = Array.from( { length: storeys }, ( _, k ) => Array.from( { length: n }, ( _1, i ) => { const lot = lots( seed * 97 + 13 * k + i ), askew = k === storeys - 1 ? 1.4 * ( lot() - 0.5 ) : 0; return lot() < ( k === storeys - 1 ? 0.35 : 0.02 ) ? null : { by: `crate${ Math.floor( 4 * lot() ) }`, house: moved( crate( long, { front: [ [ 'glassdoor', 'window' ] ], back: lot() < 0.5 ? [ [ 'fixed', 'slide' ] ] : undefined } ), [ ( i - ( n - 1 ) / 2 ) * w, k * h, askew ] ) }; } ) ).flat().flatMap( ( c ) => c ? [ c ] : [] ), x = n * w / 2, z = long / 2, gallery = bones( {
		floors: Array.from( { length: storeys - 1 }, ( _, k ) => ( { as: 'landing' as const, corners: [ [ - x, z + 1.35 ], [ x + 1.6, z + 1.35 ], [ x + 1.6, z + 0.03 ], [ - x, z + 0.03 ] ] as Corner[], holes: [], top: ( k + 1 ) * h + 0.1, thick: 0.08, way: [ 1, 0, 0 ] as Vec, of: 'steel' } ) ), rails: Array.from( { length: storeys - 1 }, ( _, k ) => ( { as: 'rail' as const, line: [ [ - x + 0.05, ( k + 1 ) * h + 0.1, z + 0.1 ], [ - x + 0.05, ( k + 1 ) * h + 0.1, z + 1.3 ], [ x + 1.55, ( k + 1 ) * h + 0.1, z + 1.3 ] ] as Vec[], high: 1.05, of: 'steel' } ) ),
		posts: Array.from( { length: Math.floor( n / 2 ) + 2 }, ( _, k ) => { const a = Math.min( x + 1.5, - x + 0.05 + 2 * w * k ); return { foot: [ a, 0, z + 1.3 ] as Vec, head: [ a, ( storeys - 1 ) * h + 1.1, z + 1.3 ] as Vec, radius: 0.05, corner: false, wide: [ 0.05, 0.05 ] as const, of: 'steel' }; } ),
	} ), climb = together( ...Array.from( { length: storeys - 1 }, ( _, k ) => moved( stairs( { high: h, wide: 0.9, room: [ 4.4, 1.9 ], turn: 'back', open: true, rail: { high: 1, outer: true }, rise: 0.19, tread: 0.24, thick: 0.08, of: 'steel' } ), [ x + 1.7, k * h + ( k ? 0.1 : 0 ), z + 0.4 ] ) ) );
	const whole = together( ...all.map( ( p ) => p.house ) );
	// ( one house, for what is built on: its boxes lean on one another, so that only its front, its back and its ends count )
	const ends = walledIn( rectangle( 2 * x, long ), 0, ( storeys - 1 ) * h, 0.1, {} ), roofed = bones( { floors: [ { as: 'roof', corners: rectangle( 2 * x, long ), holes: [], top: ( storeys - 1 ) * h + 0.02, thick: 0.1, way: [ 1, 0, 0 ] } ] } ), up = addedTo( together( ends, roofed ), { much, seed: seed + 1, signs: 0.5, reach: 1.6, roof: 1, air: 1, raise: 0, texts: 32, walls: ( o ) => o[ 2 ] < 0.5, keep: solidsOf( together( climb, ...all.filter( ( _, i ) => i >= 0 ).map( ( p ) => p.house ).filter( ( q ) => q.floors.every( ( f ) => f.top > ( storeys - 1 ) * h - 0.3 ) ) ) ) } );
	return placed( { grown: up }, { parts: [ ...all, { by: 'steel', house: together( gallery, climb ) }, { by: 'street', house: ground( 2 * x + 34, 40, 'yard', [ 0, 6 ] ) } ], grown: addedTo( whole, { much, seed, signs: 0, roof: 0, rooms: 1.2, cages: 0.5, air: 0.6, keep: solidsOf( together( gallery, climb ) ), walls: ( o, at ) => o[ 2 ] > 0.5 || Math.abs( at[ 0 ] ) > x - 0.4 && o[ 0 ] * at[ 0 ] > 0 } ) } );

}

/** The foot of a tower whose top is not seen: legs as thick as a room, slanting braces over twenty storeys, decks where freight comes in by air, and the old houses that were never taken away, crowding round it ( after Chicago, 1969 ). */
export function towerFoot( { much = 0.7, seed = 15, bays = 4, bay = 12.2, storeys = 22, high = 3.6 }: { much?: number; seed?: number; bays?: number; bay?: number; storeys?: number; high?: number } = {} ): Place {

	const wide = bays * bay, deep = 26, top = storeys * high, lean = 0.028, x = wide / 2, z = deep / 2, at = ( a: number, y: number ): Vec => [ a * ( 1 - lean * y / x ), y, z - lean * y ], line = Array.from( { length: bays + 1 }, ( _, k ) => ( k - bays / 2 ) * bay ), zed = - 14;
	const face = bones( { fronts: Array.from( { length: storeys / 2 }, ( _, k ) => { const y = ( 2 * k + 1 ) * high, w = wide * ( 1 - lean * ( y + high ) / x ) - 1.6; return gridded( [ - w / 2, y, z - lean * y - 0.55 ], [ w / 2, y, z - lean * y - 0.55 ], [ 0, 0, 1 ], parted( w, 1.55 ), [ 0, 1.1, high, high + 1.1, 2 * high ], ( _i, j ) => j % 2 ? 'window' : 'spandrel', 'tower' ); } ), floors: Array.from( { length: storeys }, ( _, k ): Skeleton[ 'floors' ][ number ] => ( { as: 'floor', corners: rectangle( wide * ( 1 - lean * ( k + 1 ) * high / x ) - 1.4, deep - 1.6 - lean * 2 * ( k + 1 ) * high ), holes: [], top: ( k + 1 ) * high, thick: 0.4, way: [ 1, 0, 0 ], of: 'tower' } ) ) } );
	const steel = bones( { posts: line.map( ( a, k ) => ( { foot: at( a, 0 ), head: at( a, top ), radius: 0.5, corner: k === 0 || k === bays, wide: [ 0.48, 0.48 ] as const, of: 'tower' } ) ), bars: [
		...[ [ - x, 0, x, 20 * high ], [ x, 0, - x, 20 * high ] ].map( ( [ a, y0, b, y1 ] ) => ( { as: 'strut' as const, from: at( a, y0 ), to: at( b, y1 ), high: 0.95, wide: 0.6, of: 'tower' } ) ), ...[ 1, 6, 11, 16, 21 ].map( ( k ) => ( { as: 'beam' as const, from: at( - x, k * high ), to: at( x, k * high ), high: 1.1, wide: 0.6, of: 'tower' } ) ) ] } );
	// ( decks of steel that stand out, each before a hatch in the wall, a brace under each )
	const deck = ( a: number, k: number, w: number, out: number ): Skeleton => { const y = k * high, p = ( u: number, off: number, v: number ): Vec => { const q = at( a + u, y ); return [ q[ 0 ], y + v, q[ 2 ] + off ]; }; return bones( { floors: [ { as: 'landing', corners: [ p( - w / 2, out, 0 ), p( w / 2, out, 0 ), p( w / 2, - 0.6, 0 ), p( - w / 2, - 0.6, 0 ) ].map( ( v ): Corner => [ v[ 0 ], v[ 2 ] ] ), holes: [], top: y, thick: 0.18, way: [ 0, 0, 1 ], of: 'freight' } ], rails: [ { as: 'rail', line: [ p( - w / 2 + 0.05, 0, 0 ), p( - w / 2 + 0.05, out * 0.62, 0 ) ], high: 1.05, of: 'freight' }, { as: 'rail', line: [ p( w / 2 - 0.05, out * 0.62, 0 ), p( w / 2 - 0.05, 0, 0 ) ], high: 1.05, of: 'freight' } ], bars: [ - w / 2 + 0.3, 0, w / 2 - 0.3 ].flatMap( ( u ) => [ { as: 'strut' as const, from: p( u, - 0.4, - 0.3 ), to: p( u, out - 0.2, - 0.3 ), high: 0.24, wide: 0.12, of: 'freight' }, { as: 'strut' as const, from: p( u, - 0.4, - 0.62 * out - 0.3 ), to: p( u, out * 0.8, - 0.35 ), high: 0.16, wide: 0.12, of: 'freight' } ] ), fronts: [ gridded( p( - w * 0.36, - 0.4, 0.05 ), p( w * 0.36, - 0.4, 0.05 ), [ 0, 0, 1 ], [ 0, w * 0.72 ], [ 0, 2.9 ], () => 'shutter', 'hatch' ) ] } ); };
	const decks = [ deck( - 1.5 * bay, 5, 5, 3.6 ), deck( - 0.5 * bay, 8, 6.4, 4.4 ), deck( 1.45 * bay, 6, 5, 3.6 ), deck( 0.5 * bay, 11, 6.4, 4.4 ), deck( - 1.4 * bay, 12, 5, 3.6 ), deck( 1.4 * bay, 14, 5, 3.6 ) ], hall = walledIn( rectangle( wide - 3, deep - 4 ), 0, high - 0.2, 0.3, { of: 'hall', none: [ 1, 2, 3 ], open: [ inEach( like( bays * 2, ( wide - 3 ) / bays / 2 ), ( i, w ) => i % 2 ? hole( w - 1, 0.02, 3, 'shutter' ) : hole( w - 0.8, 0.02, 3, [ [ 'glassdoor', 'window', 'glassdoor' ] ], { across: [ 1, 1.6, 1 ] } ) ) ] } );
	const tower = moved( together( face, steel, ...decks, hall ), [ 0, 0, zed - z ] ), keep = solidsOf( tower ).filter( ( s ) => s.top - s.low < 6 );
	// ( bundles up the street sides of two legs, an arm to each deck; the sheet hangs before the lowest storeys and goes round the corner )
	const fedTower = nothing(), here = ( a: number, y: number, off = 0 ): Vec => { const p = at( a, y ); return [ p[ 0 ], y, p[ 2 ] + zed - z + off ]; }, power: LeadPlan = { of: 'riser', strands: [ { of: 'water', radius: 0.05 }, { of: 'water', radius: 0.05 }, ...[ 0.03, 0.02, 0.03, 0.025 ].map( ( radius ) => ( { of: 'cable', radius } ) ) ], gap: 0.05, off: 0.08, bend: 0.2, every: 2 };
	for ( const k of [ 1, 2, 3 ] ) { const foot2 = here( line[ k ], 0.1, 0.49 ), head = here( line[ k ], 15 * high, 0.49 ), long = Math.hypot( ...[ 0, 1, 2 ].map( ( e ) => head[ e ] - foot2[ e ] ) ), up = [ 0, 1, 2 ].map( ( e ) => ( head[ e ] - foot2[ e ] ) / long ) as Vec, along: Vec = [ up[ 1 ], - up[ 0 ], 0 ], l2 = Math.hypot( ...along ), leads = new Leads( [ { at: [ foot2[ 0 ] - 0.46, foot2[ 1 ], foot2[ 2 ] ], along: along.map( ( v ) => v / l2 ) as Vec, up, long: 0.92, high: long, of: 'leg' } ] ); leads.lead( power, [ foot2[ 0 ] - 0.02, foot2[ 1 ] + 0.1, foot2[ 2 ] ], { as: 'edge', edge: 'up' } ); fedTower.leads.push( ...leads.led ); }
	if ( much ) {

		const y0 = 2 * high + 0.4, tall2 = 3.1 * high, out2 = 0.75;
		fedTower.shown.push( { line: [ here( 0.12 * bay, y0, out2 ), [ here( x, y0 )[ 0 ] + out2, y0, here( x, y0 )[ 2 ] + out2 ], [ here( x, y0 )[ 0 ] + out2, y0, zed - 4 ] ], high: tall2, picture: 2, seed, older: 0 } );
		for ( const v of [ y0 + 0.2, y0 + tall2 - 0.2 ] ) fedTower.bones.bars.push( { as: 'strut', from: here( 0.12 * bay, v, 0.64 ), to: here( x, v, 0.64 ), high: 0.12, wide: 0.08, of: 'freight' }, ...[ 1, 2 ].map( ( k ) => ( { as: 'strut' as const, from: here( k * bay - ( k === 2 ? 0.4 : 0 ), v, 0.2 ), to: here( k * bay - ( k === 2 ? 0.4 : 0 ), v, 0.7 ), high: 0.14, wide: 0.1, of: 'freight' } ) ) );
		fedTower.said.push( { what: 'sheet that shines', need: 0, at: here( bay, y0 ), held: 8, fed: 'the riser at the leg' } );

	}
	return placed(
		{ parts: [ { by: 'tower', house: tower }, { by: 'street', house: ground( wide + 60, 60, 'road', [ 0, 4 ] ) } ], grown: { ...fedTower, puts: carriersAt( [ [ - 1.5 * bay, 5 * high, 2 ], [ 0.5 * bay, 11 * high, 2.6 ], [ - 0.5 * bay - 1.4, 8 * high, 2.4 ] ].map( ( [ a, y, off ] ) => { const p = at( a, y ); return [ p[ 0 ], y, p[ 2 ] + off + zed - z ] as Vec; } ), [ [ 1.2 * bay, 9.4 * high, zed + 9 ], [ - 0.9 * bay, 10.2 * high, zed + 12 ] ] ) } },
		shifted( rowOf( [ [ 5.4, 4 ], [ 4.6, 5 ], [ 6, 3 ], [ 5, 4 ] ], 8, seed, { much, signs: 1, reach: 2.4, texts: 32, rooms: 1.2, air: 0.6, keep, walls: ( o ) => o[ 2 ] > - 0.5 } ), [ - x + 5, 0, zed + 5.2 ] ), shifted( rowOf( [ [ 5, 4 ], [ 5.8, 3 ], [ 4.6, 5 ] ], 8, seed + 3, { much, signs: 1, reach: 2.4, texts: 32, rooms: 1.2, air: 0.6, walls: ( o ) => o[ 2 ] > - 0.5 } ), [ x - 3, 0, zed + 5.2 ] ),
	);

}
/** Small carriers with their crates: those that stand on a deck, those on their way. */
const carriersAt = ( standing: readonly Vec[], flying: readonly Vec[] ): Grown[ 'puts' ] => [ ...standing.map( ( at, k ) => ( { of: 'carrier', at, along: [ 1, 0, 0 ] as Vec, up: [ 0, 1, 0 ] as Vec, wide: 1.9, high: 1.15, deep: 1.9, seed: 7 * k + 1, older: 0.3 } ) ), ...flying.map( ( at, k ) => ( { of: 'carrier', at, along: [ Math.cos( 0.5 + k ), 0, Math.sin( 0.5 + k ) ] as Vec, up: [ 0.08, 0.997, 0 ] as Vec, wide: 1.9, high: 1.15, deep: 1.9, seed: 7 * k + 40, older: 0.3 } ) ), ...standing.map( ( [ x, y, z ], k ) => ( { of: 'crates', at: [ x + ( k % 2 ? 1.5 : - 1.6 ), y, z - 1.2 ] as Vec, along: [ 1, 0, 0 ] as Vec, up: [ 0, 1, 0 ] as Vec, wide: 0.9, high: 0.9, deep: 0.7, seed: 90 + k, older: 0.4 } ) ) ];

/** A kitchen on wheels in the gap between two houses: a stove, a sheet for a roof, four stools, a table on the street ( Hong Kong's and Fukuoka's ). */
export function foodStall( { much = 0.7, seed = 16, gap = 3.6 }: { much?: number; seed?: number; gap?: number } = {} ): Place {

	const deep = 10, plan: AddedPlan = { much, seed, signs: 1.3, reach: 1.9, texts: 32, rooms: 0.9, air: 0.6 }, x = gap / 2, w = 2.3, d = 1.15, z = deep / 2 - 0.9;
	// ( the box of sheet it packs into: its flaps stand open, one a counter and one a roof )
	const stall = together( moved( walledIn( rectangle( w, d ), 0.32, 0.62, 0.04, { of: 'stall' } ), [ 0, 0, z ] ), bones( {
		floors: [ { as: 'floor', corners: rectangle( w + 0.1, d + 0.7 ).map( ( [ a, b ] ): Corner => [ a, b + z + 0.32 ] ), holes: [], top: 0.99, thick: 0.05, way: [ 1, 0, 0 ], of: 'counter' }, { as: 'floor', corners: rectangle( w, d ).map( ( [ a, b ] ): Corner => [ a, b + z ] ), holes: [], top: 0.36, thick: 0.05, way: [ 1, 0, 0 ], of: 'stall' } ],
		posts: ( [ [ - w / 2, d / 2 ], [ w / 2, d / 2 ], [ w / 2, - d / 2 ], [ - w / 2, - d / 2 ] ] as Corner[] ).map( ( [ a, b ] ) => ( { foot: [ a * 0.98, 0, b * 0.98 + z ] as Vec, head: [ a * 0.98, 2.2, b * 0.98 + z ] as Vec, radius: 0.022, corner: true, wide: [ 0.02, 0.02 ] as const, of: 'stall' } ) ), bars: [ [ - w / 2, 1.75, w / 2 ], [ - w / 2, 2.18, w / 2 ] ].map( ( [ a, y, b ] ) => ( { as: 'beam' as const, from: [ a, y, z + d / 2 ] as Vec, to: [ b, y, z + d / 2 ] as Vec, high: 0.03, wide: 0.03, of: 'stall' } ) ),
	} ) );
	const own = nothing(), stand = ( of: string, at: Vec, size: readonly [ number, number, number ], turn = 0 ) => own.puts.push( { of, at, along: [ Math.cos( turn ), 0, Math.sin( turn ) ], up: [ 0, 1, 0 ], wide: size[ 0 ], high: size[ 1 ], deep: size[ 2 ], seed: 31 * own.puts.length + seed, older: 0.5 } );
	own.puts.push( { of: 'canvas', at: [ 0, 2.12, z + 2.05 ], along: [ 1, 0, 0 ], up: [ 0, 0.16, - 0.987 ], wide: gap - 0.3, high: 2.9, deep: 0.02, seed: 5, older: 0.5 } );
	stand( 'wok', [ - 0.6, 0.99, z - 0.1 ], [ 0.5, 0.3, 0.5 ] ), stand( 'steamer', [ 0.05, 0.99, z - 0.12 ], [ 0.42, 0.55, 0.42 ] ), stand( 'stockpot', [ 0.65, 0.99, z - 0.1 ], [ 0.4, 0.42, 0.4 ] ), stand( 'bowls', [ 0.95, 0.99, z + 0.4 ], [ 0.34, 0.2, 0.2 ] ), stand( 'bottles', [ - 0.95, 0.99, z + 0.42 ], [ 0.3, 0.26, 0.1 ] ), stand( 'gas', [ - 1.45, 0, z - 0.3 ], [ 0.32, 0.7, 0.32 ] );
	for ( let k = 0; k < 4; k ++ ) stand( 'stool', [ - 0.9 + 0.6 * k, 0, z + 1.35 + 0.08 * ( k % 2 ) ], [ 0.3, 0.44, 0.3 ], k );
	seated( own, [ 0.9, 0, z + 3.3 ], 3, seed );
	for ( const a of [ - 0.75, 0, 0.75 ] ) stand( 'lantern', [ a, 1.62, z + 0.66 ], [ 0.3, 0.42, 0.3 ] );
	stand( 'lamp', [ 0.1, 1.98, z + 0.1 ], [ 0.12, 0.16, 0.12 ] );
	own.shown.push( { line: [ [ - w / 2 - 0.12, 2.34, z - 0.5 ], [ - w / 2 - 0.12, 2.34, z + 0.72 ], [ w / 2 + 0.12, 2.34, z + 0.72 ], [ w / 2 + 0.12, 2.34, z - 0.5 ] ], high: 0.44, picture: 4, seed, older: 0 } );
	own.slung.push( { of: 'cable', from: [ w / 2 + 0.1, 2.3, z - 0.5 ], to: [ x + 0.02, 3.1, z - 0.9 ], sag: 0.12, radius: 0.008 } );
	own.said.push( { what: 'sheet that shines', need: 0, at: [ 0, 2.2, z ], held: 4, fed: 'a wire from the house beside it' } );
	const row = ( e: 1 | - 1, sizes: ReadonlyArray<readonly [ number, number ]>, seed2: number ) => shifted( rowOf( sizes, deep, seed2, plan, { sides: false }, 0 ), [ e * ( x + sum( sizes.map( ( s ) => s[ 0 ] ) ) / 2 ), 0, 0 ] );
	return placed( row( - 1, [ [ 4.8, 6 ], [ 5.6, 5 ] ], seed ), row( 1, [ [ 5.6, 7 ], [ 4.6, 5 ] ], seed + 4 ), shifted( grownHouse( narrowHouse( { wide: gap + 1, deep: 4, storeys: 8, seed: 3 } ), { ...plan, signs: 0 }, 'grey' ), [ 0, 0, - deep / 2 - 2.1 ] ), { parts: [ { by: 'stall', house: stall }, { by: 'street', house: ground( 34, 24, 'slabs', [ 0, 6 ] ) } ], grown: own } );

}

/** A plain house of the city's line with so much added: what the way of building on does, seen by itself. */
export const grownOver = ( much: number, seed = 1, plain = 'walkup' ): Place => placed( grownHouse( plain === 'walkup' ? walkUp( 2, 6, true ) : plain === 'brick' ? brickWalkUp( 6, 6 ) : plain === 'boxes' ? boxes() : flats( 'wllswW', 'WwwWww', { storeys: 6 } ), { much, seed, signs: 0.8, reach: 2.4, texts: 32, rooms: 1.35, raise: 1 } ), { parts: [ { by: 'street', house: ground( 40, 26, 'slabs', [ 0, 6 ] ) } ] } );

