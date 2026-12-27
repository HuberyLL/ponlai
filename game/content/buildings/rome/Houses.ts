// Where people of the Roman towns lived: the house that looks inward, to a hall with a pool under a hole in its
// roof and to a garden among columns, and the block of flats that looks outward, shops below and three storeys
// of windows over them. And the street between such houses.
//
// A house of the first kind has hardly a window; light and rain come in at the middle, so its roofs fall inward
// ( inward ). The second kind is all windows, laid out on the bays of its shops.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Hole, type Opens, type Order, type Side, type Skeleton, type Wall, bones, box, carried, colonnade, evenly, moveOut, moved, ringWall, roofed, sizesOf, stepsUp, skeletonsTogether as together, walledAs } from '../../../../packages/render/building.ts';
import type { Corner } from '../../../../packages/render/building.ts';

/** A roof whose sides fall to an opening in the middle: from `outer`, a ring of four, down to the edge of `inner`, whose height is `eave`. */
export function inward( [ wide, deep ]: readonly [ number, number ], [ w, d ]: readonly [ number, number ], eave: number, slope: number, { at = [ 0, 0 ], rafter = 0.14, cover = 0.09 }: { at?: Corner; rafter?: number; cover?: number } = {} ): Skeleton {

	const [ fx, fz ] = [ ( wide - w ) / 2, ( deep - d ) / 2 ], most = Math.max( fx, fz );
	const side = ( mid: Vec, way: Vec, half: number, far: number, other: number, whole: number ): Side => { const end = far > other + 1e-6 ? { hip: - 1, upto: other, then: whole } : { hip: - 1 }; return { at: mid, along: way, half, rise: [ [ 0, 0 ], [ most, slope * most ] ], top: far, ends: [ end, end ], sweep: { out: 0, up: 0, reach: 0 }, lifted: { corner: 0, over: 1 }, single: true }; };
	// ( a side's way × up looks to the middle: it is walked the other way about )
	const [ x, z ] = at, sides = [ side( [ x, eave, z + d / 2 ], [ - 1, 0, 0 ], w / 2, fz, fx, wide / 2 ), side( [ x + w / 2, eave, z ], [ 0, 0, 1 ], d / 2, fx, fz, deep / 2 ), side( [ x, eave, z - d / 2 ], [ 1, 0, 0 ], w / 2, fz, fx, wide / 2 ), side( [ x - w / 2, eave, z ], [ 0, 0, - 1 ], d / 2, fx, fz, deep / 2 ) ];
	return bones( { roofs: [ { sides, closing: 'hips', purlins: [], rafter, thick: rafter + cover } ] } );

}

export interface CourtHouse { wide: number; front: number; hall: { deep: number; pool: readonly [ number, number ] }; garden: { deep: number; walk: number; columns: readonly [ number, number ]; order: Order; d: number }; wing: number; high: number; slope: number; shops: boolean }
/** A house about two courts: a passage from the street between two shops, the hall with its pool, an open room, a garden among columns, rooms round that. The street is in front. */
export function courtHouse( { wide, front, hall, garden, wing, high, slope, shops }: CourtHouse ): Skeleton {

	const long = front + hall.deep + garden.deep, z0 = long / 2, zh = z0 - front, zg = zh - hall.deep, zb = - z0, t = 0.42, W = wide / 2, all: Skeleton[] = [], lower = 0.62 * high;
	const block = ( x0: number, x1: number, za: number, z1: number ): Corner[] => [ [ x0, za ], [ x1, za ], [ x1, z1 ], [ x0, z1 ] ];
	// ---- the row to the street
	const doorway: Opens = { as: 'bronze door', at: W, wide: 1.7, high: 3.3, ring: 0.3, rests: 0.25 }, small: Opens = { as: 'grille', at: [ 1.4, wide - 1.4 ], wide: 0.7, foot: 2.6, high: 0.6, ring: 0.2, rests: 0.15 }, shop: Opens = { as: 'shop', at: [ W - 4.6, W + 4.6 ], wide: 2.9, high: 2.7, ring: 0.3, rests: 0.25 };
	all.push( carried( { on: block( - W, W, z0, zh ), of: 'painted', thick: t, storeys: [ { high, opens: [ [ doorway, small, ...shops ? [ shop ] : [] ], undefined, [ { as: 'bare', at: W, wide: 2, high: 3.4, ring: 0.3 } ], undefined ], bands: [] } ], roof: { closing: { as: 'gables', over: 0.12 }, pitch: Math.atan( slope ) * 180 / Math.PI, eave: 0.4, rafter: 0.14, cover: 0.09, toward: false }, gable: { of: 'painted' } } ) );
	all.push( bones( { floors: [ { as: 'floor', of: 'walk', corners: block( - W, W, z0 + 1.7, z0 ), holes: [], top: 0.3, thick: 0.3, way: [ 1, 0, 0 ] } ], posts: [ - 1, 1 ].map( ( e ) => ( { of: 'doric flat', foot: [ e * 1.35, 0, z0 + 0.06 ] as Vec, head: [ e * 1.35, 4.1, z0 + 0.06 ] as Vec, radius: 0.24, corner: false, way: [ 1, 0, 0 ] as Vec, wide: [ 0.24, 0.12 ] as const } ) ) } ) );
	// ---- the hall: small rooms along both sides, all under one roof that falls to the pool
	const eave = high - slope * ( hall.deep - hall.pool[ 1 ] ) / 2 + 0.6, zm = ( zh + zg ) / 2, rise = eave + slope * ( wide - hall.pool[ 0 ] ) / 2, side = 3.3, doors = evenly( 4, hall.deep, 1.5 );
	all.push( bones( { walls: [ walledAs( { from: [ W - t / 2, 0, zh ], to: [ W - t / 2, 0, zg ], thick: t, head: [ [ 0, rise - 0.1 ], [ 99, rise - 0.1 ] ] }, 'painted' ), walledAs( { from: [ - W + t / 2, 0, zg ], to: [ - W + t / 2, 0, zh ], thick: t, head: [ [ 0, rise - 0.1 ], [ 99, rise - 0.1 ] ] }, 'painted' ), ...[ - 1, 1 ].map( ( e ) => walledAs( e > 0 ? { from: [ W - side, 0, zg ], to: [ W - side, 0, zh ], thick: 0.35, head: [ [ 0, eave + 0.9 ], [ 99, eave + 0.9 ] ], holes: doors.map( ( at ) => ( { at, wide: 1.2, foot: 0, head: 2.5, ring: 0.2, rests: 0.15 } ) ) } : { from: [ - W + side, 0, zh ], to: [ - W + side, 0, zg ], thick: 0.35, head: [ [ 0, eave + 0.9 ], [ 99, eave + 0.9 ] ], holes: doors.map( ( at ) => ( { at, wide: 1.2, foot: 0, head: 2.5, ring: 0.2, rests: 0.15 } ) ) }, 'hall wall' ) ), walledAs( { from: [ W, 0, zg - 0.2 ], to: [ - W, 0, zg - 0.2 ], thick: 0.4, head: [ [ 0, high + 0.4 ], [ 99, high + 0.4 ] ], holes: [ { at: W, wide: 5, foot: 0, head: 3.6, ring: 0.4, rests: 0.3 } ] }, 'hall wall' ) ], floors: [ { as: 'floor', of: 'mosaic', corners: block( - W + t, W - t, zh, zg ), holes: [ box( ...hall.pool, [ 0, zm ] ) ], top: 0.02, thick: 0.15, way: [ 1, 0, 0 ] }, { as: 'floor', of: 'marble floor', corners: box( hall.pool[ 0 ] + 0.1, hall.pool[ 1 ] + 0.1, [ 0, zm ] ), holes: [], top: - 0.3, thick: 0.1, way: [ 1, 0, 0 ] } ] } ), inward( [ wide, hall.deep ], hall.pool, eave, slope, { at: [ 0, zm ] } ) );
	all.push( bones( { walls: ringWall( [ ...box( hall.pool[ 0 ] + 0.44, hall.pool[ 1 ] + 0.44, [ 0, zm ] ) ], { foot: - 0.3, high: 0.42, thick: 0.22, of: 'kerb' } ), bars: [ ...[ - 1, 1 ].map( ( e ) => ( { as: 'beam' as const, from: [ - W + 0.3, eave - 0.17, zm + e * ( hall.pool[ 1 ] / 2 + 0.12 ) ] as Vec, to: [ W - 0.3, eave - 0.17, zm + e * ( hall.pool[ 1 ] / 2 + 0.12 ) ] as Vec, high: 0.34, wide: 0.28 } ) ), ...[ - 1, 1 ].map( ( e ) => ( { as: 'beam' as const, from: [ e * ( hall.pool[ 0 ] / 2 + 0.12 ), eave - 0.17, zm - hall.pool[ 1 ] / 2 ] as Vec, to: [ e * ( hall.pool[ 0 ] / 2 + 0.12 ), eave - 0.17, zm + hall.pool[ 1 ] / 2 ] as Vec, high: 0.3, wide: 0.24 } ) ) ] } ) );
	// ---- the garden: columns round it, a walk behind them, rooms on the far side and on the right
	const { order, d, columns: [ nx, nz ], walk } = garden, gx = - W + wing * 0 + 0.2, xr = W - wing, zr = zb + wing, cx = ( gx + xr ) / 2, cz = ( zg - 0.4 + zr ) / 2, gw = xr - gx, gd = zg - 0.4 - zr, pw = gw - 2 * walk, pd = gd - 2 * walk, tall = sizesOf( order, d );
	const ring = box( pw, pd, [ cx, cz ] ), beam = [ 'architrave' ] as const;
	all.push( colonnade( order, { d, line: ring, closed: true, bays: [ Array.from( { length: nx - 1 }, () => pw / ( nx - 1 ) ), Array.from( { length: nz - 1 }, () => pd / ( nz - 1 ) ) ], foot: 0.15, parts: beam } ), inward( [ gw, gd ], [ pw + 2 * d - 0.9, pd + 2 * d - 0.9 ], tall.column + tall.architrave + 0.15 - 0.12, slope, { at: [ cx, cz ] } ) );
	const outer = ( x0: number, x1: number, za: number, z1: number, falls: 'back' | 'right', holes: ReadonlyArray<readonly Opens[] | undefined> ) => { const on = block( x0, x1, za, z1 ), order2 = falls === 'right' ? [ on[ 1 ], on[ 2 ], on[ 3 ], on[ 0 ] ] : [ on[ 2 ], on[ 3 ], on[ 0 ], on[ 1 ] ]; return carried( { on: order2, of: 'painted', thick: 0.4, storeys: [ { high: lower + 0.6, opens: holes } ], roof: { closing: { as: 'lean', over: 0.1 }, pitch: Math.atan( slope ) * 180 / Math.PI, eave: 0.35, rafter: 0.14, cover: 0.09 } } ); };
	all.push( outer( xr, W, zg - 0.4, zb, 'right', [ [ { as: 'grille', at: evenly( 3, zg - 0.4 - zb, 2.4 ), wide: 0.6, foot: 2.1, high: 0.5, ring: 0.2 } ], undefined, [ { as: 'bare', at: evenly( 3, zg - 0.4 - zb, 3.6 ), wide: 1.8, high: 2.5, ring: 0.25 } ] ] ), outer( - W, xr, zr, zb, 'back', [ [ { as: 'grille', at: [ 2.4, 6.4 ], wide: 0.6, foot: 2.1, high: 0.5, ring: 0.2 } ], undefined, [ { as: 'bare', at: evenly( 3, xr + W, 2.4 ), wide: 2.2, high: 2.6, ring: 0.25 } ] ] ) );
	all.push( bones( { walls: [ walledAs( { from: [ - W + 0.2, 0, zr ], to: [ - W + 0.2, 0, zg ], thick: 0.4, head: [ [ 0, lower + 1.3 ], [ 99, lower + 1.3 ] ] }, 'painted' ), ...ringWall( moveOut( ring, () => 0.45 ), { foot: - 0.05, high: 0.2, thick: 0.9, of: 'kerb' } ) ], floors: [ { as: 'floor', of: 'mosaic', corners: block( - W, xr, zg - 0.4, zr ), holes: [ ring ], top: 0.03, thick: 0.15, way: [ 1, 0, 0 ] } ] } ) );
	return together( ...all );

}

export interface Flats { wide: number; deep: number; storeys: readonly [ ground: number, ...rest: number[] ]; bays: number; sides: number; court?: readonly [ number, number ]; /** a ledge on small arches along the first storey: how far it stands out, from where to where on the front ( shares of it ), how far round the side */ balcony?: { out: number; from?: number; to?: number; side?: number }; pitch: number; of?: string; thick?: number; shallow?: boolean }
/** A block of flats: shops with a small window over each door for the loft inside, a stair up from the street between every few of them, a ledge along part of the first storey, windows two and two under flat arches with broad piers between. */
export function flats( { wide, deep, storeys: [ ground, ...rest ], bays, sides, court, balcony, pitch, of = 'brick', thick = 0.9, shallow }: Flats ): Skeleton {

	const each = wide / bays, other = deep / sides, count = ( n: number ) => Array.from( { length: n }, ( _, k ) => k ), stair = ( k: number ) => k % 4 === 2, places = ( n: number, l: number, which: ( k: number ) => boolean ) => count( n ).filter( which ).map( ( k ) => ( k + 0.5 ) * l ), H = ground + rest.reduce( ( a, b ) => a + b, 0 );
	const loft = ground - ( balcony ? 1.85 : 1.45 );
	const shops = ( n: number, l: number ): Opens[] => [ { as: 'shop', at: places( n, l, ( k ) => ! stair( k ) ), wide: Math.min( 2.9, 0.72 * l ), high: 2.75, arch: 'arc', rise: 0.12, ring: 0.5 }, ...loft > 3.24 ? [ { as: 'window', at: places( n, l, ( k ) => ! stair( k ) ), wide: 0.75, foot: loft, high: 0.65, arch: 'arc' as const, rise: 0.09, ring: 0.3 } ] : [], { as: 'bare', at: places( n, l, stair ), wide: 1.35, high: 2.9, arch: 'arc', rise: 0.2, ring: 0.45 } ];
	// ( every third bay has one broad window in place of two )
	const windows = ( n: number, l: number, h: number ): Opens[] => { const high = Math.min( 1.65, h - 1.8 ), one = l < 3.2 ? () => true : ( k: number ) => k % 3 === 1, w = Math.min( 1.1, 0.27 * l ); return [ { as: 'window', at: count( n ).filter( ( k ) => ! one( k ) ).flatMap( ( k ) => [ - 1, 1 ].map( ( e ) => ( k + 0.5 ) * l + e * ( w / 2 + 0.17 ) ) ), wide: w, foot: 0.95, high, arch: 'arc', rise: 0.12, ring: 0.4 }, { as: 'window', at: places( n, l, one ), wide: Math.min( 1.5, 0.4 * l ), foot: 0.95, high, arch: 'arc', rise: 0.15, ring: 0.4 } ]; };
	const body = carried( { on: box( wide, deep ), of, thick, storeys: [ { high: ground, opens: [ shops( bays, each ), shops( sides, other ), undefined, shops( sides, other ) ] }, ...rest.map( ( high, k ) => ( { high, thick: thick - 0.15 * ( k > 0 ? 1 : 0 ), floor: 0.4, opens: [ windows( bays, each, high ), windows( sides, other, high ), windows( bays, each, high ), windows( sides, other, high ) ], bands: k ? [ { of: 'string', at: 0.02 } ] : [] } ) ) ] } ), all: Skeleton[] = [ body ], slope = Math.tan( pitch * Math.PI / 180 );
	// ---- behind the doors: each shop a room of its own, the stair straight up between two of them
	const cell = Math.min( 5.2, 0.42 * deep ), X = wide / 2 - thick, Z = deep / 2 - thick, room = ( from: Vec, to: Vec ): Wall => walledAs( { from, to, thick: 0.4, head: [ [ 0, ground - 0.4 ], [ 99999, ground - 0.4 ] ] }, 'room' ), rooms: Wall[] = [ room( [ - X, 0, Z - cell ], [ X, 0, Z - cell ] ) ], steps = Math.round( ( cell - 0.6 ) / 0.28 );
	for ( let k = 1; k < bays; k ++ ) rooms.push( room( [ - wide / 2 + k * each, 0, Z - cell ], [ - wide / 2 + k * each, 0, Z ] ) );
	for ( const x of places( bays, each, stair ) ) all.push( stepsUp( [ x - wide / 2, steps * 0.19, Z + 0.4 - ( steps - 1 ) * 0.28 ], [ 0, 0, 1 ], { wide: each - 0.5, high: steps * 0.19, count: steps, tread: 0.28 } ) );
	if ( ! shallow ) for ( const e of [ - 1, 1 ] ) {

		rooms.push( room( [ e * ( X - cell ), 0, Z - cell ], [ e * ( X - cell ), 0, - Z ] ) );
		for ( let k = 1; k < sides; k ++ ) if ( ( k - 0.3 ) * other > cell + thick ) rooms.push( room( [ e * ( X - cell ), 0, deep / 2 - k * other ], [ e * X, 0, deep / 2 - k * other ] ) );
		for ( const s of places( sides, other, stair ) ) if ( ( e > 0 ? s : deep - s ) > cell + thick ) all.push( stepsUp( [ e * ( X + 0.4 - ( steps - 1 ) * 0.28 ), steps * 0.19, e > 0 ? deep / 2 - s : - deep / 2 + s ], [ e, 0, 0 ], { wide: other - 0.5, high: steps * 0.19, count: steps, tread: 0.28 } ) );

	}
	all.push( bones( { walls: rooms } ) );
	if ( balcony ) {

		// ( a strip of small arches from block to block, a shelf on it )
		const { out, from = 0, to = 1, side = 0 } = balcony, y = ground - 0.05, high = 1.15, x0 = ( from - 0.5 ) * wide, x1 = to < 1 || ! side ? ( to - 0.5 ) * wide : wide / 2 + out, z1 = deep / 2 - side * deep, places: Skeleton[ 'corbels' ][ number ][ 'places' ][ number ][] = [];
		const strip = ( a: Corner, b: Corner, outward: Vec, on: number, bay: number ): Wall => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), n = Math.max( 1, Math.round( on / bay ) ), p = on / n, way: Vec = [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 1 ] - a[ 1 ] ) / l ], off = outward[ 2 ] > 0 ? 0 : l - on; for ( let k = 0; k <= n; k ++ ) { const s = off + Math.min( on - 0.16, Math.max( 0.16, k * p ) ); places.push( { at: [ a[ 0 ] + way[ 0 ] * s - outward[ 0 ] * out / 2, y - high - 0.15, a[ 1 ] + way[ 2 ] * s - outward[ 2 ] * out / 2 ], along: way, out: outward, further: 1 } ); } return walledAs( { from: [ a[ 0 ], y - high, a[ 1 ] ], to: [ b[ 0 ], y - high, b[ 1 ] ], thick: out, head: [ [ 0, high ], [ l, high ] ], holes: count( n ).map( ( k ): Hole => ( { at: off + ( k + 0.5 ) * p, wide: p - 0.4, foot: 0, head: 0, rise: 0.85, ring: 0.26, arch: 'arc' } ) ) }, of ); };
		const walls = [ strip( [ x0, deep / 2 + out / 2 ], [ x1, deep / 2 + out / 2 ], [ 0, 0, 1 ], Math.min( x1, wide / 2 ) - x0, each ) ], shelf: Corner[][] = [ [ [ x0, deep / 2 ], [ x0, deep / 2 + out + 0.06 ], [ x1 + 0.06, deep / 2 + out + 0.06 ], [ x1 + 0.06, deep / 2 ] ] ];
		if ( side ) { walls.push( strip( [ wide / 2 + out / 2, deep / 2 ], [ wide / 2 + out / 2, z1 ], [ 1, 0, 0 ], deep / 2 - z1, other ) ); shelf.push( [ [ wide / 2, deep / 2 ], [ wide / 2 + out + 0.06, deep / 2 ], [ wide / 2 + out + 0.06, z1 ], [ wide / 2, z1 ] ] ); }
		all.push( bones( { walls, floors: shelf.map( ( corners ) => ( { as: 'floor' as const, of: 'balcony', corners, holes: [], top: y + 0.12, thick: 0.12, way: [ 1, 0, 0 ] as Vec } ) ), corbels: [ { of: 'ledge block', size: 1, places } ] } ) );

	}
	if ( court && ! shallow ) {

		const [ w, d ] = court, ring = box( w, d ).reverse() as Corner[], eave = H + 0.02;
		all.push( carried( { on: ring, of, thick: 0.6, storeys: [ { high: ground, opens: [ [ { as: 'bare', at: evenly( 3, w, 1.5 ), wide: 1.5, high: 2.7, arch: 'arc', rise: 0.75, ring: 0.4 } ], [ { as: 'bare', at: evenly( 4, d, 1.5 ), wide: 1.5, high: 2.7, arch: 'arc', rise: 0.75, ring: 0.4 } ], [ { as: 'bare', at: evenly( 3, w, 1.5 ), wide: 1.5, high: 2.7, arch: 'arc', rise: 0.75, ring: 0.4 } ], [ { as: 'bare', at: evenly( 4, d, 1.5 ), wide: 1.5, high: 2.7, arch: 'arc', rise: 0.75, ring: 0.4 } ] ] }, ...rest.map( ( high ) => ( { high, opens: [ windows( 3, w / 3, high ), windows( 4, d / 4, high ), windows( 3, w / 3, high ), windows( 4, d / 4, high ) ] } ) ) ] } ) );
		// ( the roof goes up from both edges to a ridge over the middle of the wings )
		const half = Math.min( wide - w, deep - d ) / 4;
		all.push( roofed( box( wide, deep ), eave, { closing: { as: 'skirt', upto: half }, pitch, eave: 0.55, rafter: 0.16, cover: 0.1 } ), inward( [ wide - 2 * half, deep - 2 * half ], [ wide - 4 * half, deep - 4 * half ], eave, slope, {} ) );

	} else all.push( roofed( box( wide, deep ), H, { closing: { as: 'hips' }, pitch, eave: 0.55, rafter: 0.16, cover: 0.1 } ) );
	return together( ...all );

}

export interface TownStreet { long: number; road: number; walks: readonly [ number, number ]; kerb: number; crossings: readonly number[]; left: readonly Flats[]; right: readonly Flats[]; portico?: { order: Order; d: number; bay: number } }
/** A street that goes away from who looks at it: a road of fitted stones between raised walks, high stones to cross it on, houses on both sides, one row of them with its upper storey on columns over the walk. */
export function townStreet( { long, road, walks: [ wl, wr ], kerb, crossings, left, right, portico }: TownStreet ): Skeleton {

	const all: Skeleton[] = [], xl = - road / 2 - wl, xr = road / 2 + wr, strip = ( a: number, b: number ): Corner[] => [ [ a, 0 ], [ b, 0 ], [ b, - long ], [ a, - long ] ];
	all.push( bones( { floors: [ { as: 'floor', of: 'road', corners: strip( - road / 2, road / 2 ), holes: [], top: 0, thick: 0.3, way: [ 0, 0, 1 ] }, { as: 'floor', of: 'walk', corners: strip( - road / 2 - wl, - road / 2 - 0.3 ), holes: [], top: kerb, thick: kerb, way: [ 0, 0, 1 ] }, { as: 'floor', of: 'walk', corners: strip( road / 2 + 0.3, xr ), holes: [], top: kerb, thick: kerb, way: [ 0, 0, 1 ] } ], walls: [ walledAs( { from: [ - road / 2 - 0.15, 0, 0 ], to: [ - road / 2 - 0.15, 0, - long ], thick: 0.3, head: [ [ 0, kerb + 0.02 ], [ 99999, kerb + 0.02 ] ] }, 'kerb' ), walledAs( { from: [ road / 2 + 0.15, 0, - long ], to: [ road / 2 + 0.15, 0, 0 ], thick: 0.3, head: [ [ 0, kerb + 0.02 ], [ 99999, kerb + 0.02 ] ] }, 'kerb' ) ] } ) );
	// ---- the stones one crosses on: as many as leave room for a pair of wheels between two
	const n = Math.max( 1, Math.round( road / 0.95 ) - 1 );
	all.push( bones( { corbels: [ { of: 'stepping stone', places: crossings.flatMap( ( z ) => Array.from( { length: n }, ( _, k ) => ( { at: [ ( ( k + 1 ) / ( n + 1 ) - 0.5 ) * road, 0, - z ] as Vec, along: [ 0, 0, 1 ] as Vec, out: [ - 1, 0, 0 ] as Vec, further: 1 } ) ) ) } ] } ) );
	for ( const [ row, x, e ] of [ [ left, xl, - 1 ], [ right, xr, 1 ] ] as const ) {

		let z = 0;
		// ( each house is turned so that its front looks across the street )
		for ( const one of row ) { const s = turned( flats( { ...one, shallow: true } ), [ x + e * one.deep / 2, kerb, - z - one.wide / 2 ], e ); all.push( s ); z += one.wide + 0.02; }

	}
	if ( portico ) { const { order, d, bay } = portico, m = Math.round( long / bay ), x = road / 2 + 0.3 + 0.8 * d; all.push( colonnade( order, { d, line: [ [ x, - long ], [ x, 0 ] ], bays: [ Array.from( { length: m }, () => long / m ) ], foot: kerb, parts: [ 'architrave' ] } ), roofed( [ [ x, - long ], [ x, 0 ], [ xr, 0 ], [ xr, - long ] ], kerb + sizesOf( order, d ).column + sizesOf( order, d ).architrave - 0.05, { closing: { as: 'lean', over: 0.1 }, pitch: 17, eave: 0.4, rafter: 0.12, cover: 0.1 } ) ); }
	return together( ...all );

}
/** A house whose front looks to z, turned to look along x: to the left ( 1 ) or to the right ( - 1 ). */
const turned = ( s: Skeleton, by: Vec, e: 1 | - 1 ): Skeleton => moved( s, by, e > 0 ? - Math.PI / 2 : Math.PI / 2 );
