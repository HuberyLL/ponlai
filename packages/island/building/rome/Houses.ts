// Where people of the Roman towns lived: the house that looks inward, to a hall with a pool under a hole in its
// roof and to a garden among columns, and the block of flats that looks outward, shops below and three storeys
// of windows over them. And the street between such houses.
//
// A house of the first kind has hardly a window; light and rain come in at the middle, so its roofs fall inward
// ( inward ). The second kind is all windows, laid out on the bays of its shops.
import { type Opens, type Order, type Side, type Skeleton, type Vec, bones, box, carried, colonnade, evenly, moveOut, moved, ringWall, roofed, sizesOf, together, walledAs } from '../../../render/building.ts';
import type { Corner } from '../../../render/building.ts';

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

export interface Flats { wide: number; deep: number; storeys: readonly [ ground: number, ...rest: number[] ]; bays: number; sides: number; court?: readonly [ number, number ]; balcony?: number; pitch: number; of?: string; thick?: number; shallow?: boolean }
/** A block of flats: shops with a small window over each door for the loft inside, a stair between every few of them, a balcony along the first storey, windows under flat arches. */
export function flats( { wide, deep, storeys: [ ground, ...rest ], bays, sides, court, balcony = 0, pitch, of = 'brick', thick = 0.9, shallow }: Flats ): Skeleton {

	const each = wide / bays, other = deep / sides, at = ( n: number, l: number, skip: ( k: number ) => boolean = () => false ) => Array.from( { length: n }, ( _, k ) => k ).filter( ( k ) => ! skip( k ) ).map( ( k ) => ( k + 0.5 ) * l ), stair = ( k: number ) => k % 4 === 2, H = ground + rest.reduce( ( a, b ) => a + b, 0 );
	const shop = ( n: number, l: number ): Opens[] => [ { as: 'shop', at: at( n, l, stair ), wide: Math.min( 2.9, 0.72 * l ), high: 2.75, arch: 'arc', rise: 0.28, ring: 0.45 }, { as: 'window', at: at( n, l, stair ), wide: 0.75, foot: ground - 1.45, high: 0.75, arch: 'arc', rise: 0.09, ring: 0.3 }, { as: 'door', at: at( n, l, ( k ) => ! stair( k ) ), wide: 1.3, high: 2.7, arch: 'arc', rise: 0.16, ring: 0.45 } ], windows = ( n: number, l: number, h: number ): Opens[] => [ { as: 'window', at: at( n, l ).flatMap( ( v ) => l > 3.4 ? [ v - 0.23 * l, v + 0.23 * l ] : [ v ] ), wide: Math.min( 1.3, 0.3 * l ), foot: 0.95, high: Math.min( 1.65, h - 1.8 ), arch: 'arc', rise: 0.14, ring: 0.42 } ];
	const body = carried( { on: box( wide, deep ), of, thick, storeys: [ { high: ground, opens: [ shop( bays, each ), shop( sides, other ), undefined, shop( sides, other ) ] }, ...rest.map( ( high, k ) => ( { high, thick: thick - 0.15 * ( k > 0 ? 1 : 0 ), floor: 0.4, opens: [ windows( bays, each, high ), windows( sides, other, high ), windows( bays, each, high ), windows( sides, other, high ) ], bands: k ? [ { of: 'string', at: 0.02 } ] : [] } ) ) ] } ), all: Skeleton[] = [ body ], slope = Math.tan( pitch * Math.PI / 180 );
	if ( balcony ) {

		// ( a shelf of vaulted brick on blocks of stone, a breast wall on it, along the front and round the corner )
		const y = ground - 0.05, ends = moveOut( box( wide, deep ), ( i ) => i < 2 ? balcony : 0 ), shelf: Corner[] = [ [ - wide / 2, deep / 2 ], [ - wide / 2, ends[ 0 ][ 1 ] ], ends[ 1 ], [ ends[ 1 ][ 0 ], - deep / 2 ], [ wide / 2, - deep / 2 ], [ wide / 2, deep / 2 ] ];
		all.push( bones( { floors: [ { as: 'floor', of: 'balcony', corners: shelf, holes: [], top: y, thick: 0.42, way: [ 1, 0, 0 ] } ], corbels: [ { of: 'console', size: 1, places: [ ...evenly( bays * 2 + 1, wide, 0.3 ).map( ( s ) => ( { at: [ s - wide / 2, y - 1.02, deep / 2 ] as Vec, along: [ 1, 0, 0 ] as Vec, out: [ 0, 0, 1 ] as Vec, further: 1 } ) ), ...evenly( sides * 2 + 1, deep, 0.3 ).map( ( s ) => ( { at: [ wide / 2, y - 1.02, deep / 2 - s ] as Vec, along: [ 0, 0, - 1 ] as Vec, out: [ 1, 0, 0 ] as Vec, further: 1 } ) ) ] } ] } ) );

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
