// Temples: a room for the god, columns before it or all round it, a low roof with a gable at either end.
//
// Whatever its size, one is told by its order, by how thick a column is at its foot and by how many stand in
// front and along the side; the rest follows ( render/building/plan/Orders.ts ). The Greeks set theirs on
// steps all round, the Romans on a high base with one stair in front, and there the columns behind the porch
// are often only half ones on the room's wall.
//
// A temple's front looks to z. Nothing here says what it is of ( Lists.ts ).
import { type Order, type Skeleton, type Wall, ORDERS, and, bones, box, carried, colonnade, contracted, entablature, moveOut, raked, ringOf, ringWall, roofed, rotunda, sizesOf, steppedUnder, stepsUp, together, walledAs } from '../../../render/building.ts';
import type { Corner } from '../../../render/building.ts';

export interface Temple {
	order: Order;
	/** how thick a column is at its foot; how high it is, if not as its order says; how much heavier than its order says what lies on it is */
	d: number;
	high?: number;
	load?: number;
	/** how many columns in front and along the side, those of the corners counted in both, and how far from axis to axis */
	columns: readonly [ front: number, side: number ];
	bays: readonly [ front: number, side: number ];
	/** there are none along the sides and behind, only the first so many of a side, the porch */
	porch?: number;
	base: { as: 'steps'; count: number; high: number; tread: number } | { as: 'podium'; high: number; count: number; tread: number; cheek: number };
	/** how far the floor goes out over the columns' axes */
	edge?: number;
	/** the room: how wide, from which axis of the side to which its walls go, how thick they are; how deep the porches before and behind it are within them; columns between their ends */
	room: { wide: number; from: number; to: number; thick: number; porches: readonly [ number, number ]; within?: { n: number; d: number } };
	door: { wide: number; high: number };
	/** how much the roof rises for each metre */
	slope: number;
}
const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
/** The gable's roof over a ring of axes on which columns so high carry an entablature: its covering, what climbs its edges, the wall that closes it. */
export function gabled( order: Order, corners: readonly Corner[], level: number, d: number, slope: number, { front = true, back = true, rafter = 0.16, cover = 0.1 }: { front?: boolean; back?: boolean; rafter?: number; cover?: number } = {} ): Skeleton {

	const { out, face } = sizesOf( order, d ), top = level + sizesOf( order, d ).entablature, [ a, b, c, e ] = corners, long = b[ 0 ] - a[ 0 ], up = slope * out, all: Skeleton[] = [ roofed( corners, top + up - rafter, { closing: { as: 'gables', over: out - 0.18 * d }, pitch: Math.atan( slope ) * 180 / Math.PI, eave: out + 0.02, rafter, cover, toward: true } ) ];
	for ( const [ on, p, q ] of [ [ front, a, b ], [ back, c, e ] ] as const ) {

		if ( ! on ) continue;
		const s = Math.sign( q[ 0 ] - p[ 0 ] ), z = p[ 1 ] + s * ( face - 0.17 * d ), wall: Wall = walledAs( { from: [ p[ 0 ], top, z ], to: [ q[ 0 ], top, z ], thick: 0.34 * d, head: [ [ 0, up - 0.06 * d ], [ long / 2, up - 0.06 * d + slope * long / 2 ], [ long, up - 0.06 * d ] ] }, 'tympanum', 'pediment' );
		all.push( and( bones( { walls: [ wall ] } ), raked( order, [ p[ 0 ], top, p[ 1 ] ], [ q[ 0 ], top, q[ 1 ] ], d, slope ) ) );

	}
	return together( ...all );

}
/** What stands on a base with one stair in front between two cheeks. */
function onPodium( edge: readonly Corner[], { high, count, tread, cheek }: Extract<Temple[ 'base' ], { as: 'podium' }>, size: number ): Skeleton {

	const [ a, b, c, d ] = edge, deep = ( count - 1 ) * tread, ring: Corner[] = [ [ a[ 0 ], a[ 1 ] + deep ], [ a[ 0 ] + cheek, a[ 1 ] + deep ], [ a[ 0 ] + cheek, a[ 1 ] ], [ b[ 0 ] - cheek, b[ 1 ] ], [ b[ 0 ] - cheek, b[ 1 ] + deep ], [ b[ 0 ], b[ 1 ] + deep ], c, d ];
	const walls = ringWall( ring, { high, thick: 0.9, of: 'podium' } );
	return together( bones( { walls, bands: [ { of: 'podium base', on: walls, at: 0, size }, { of: 'podium cap', on: walls, at: high - 0.42 * size, size } ], floors: [ { as: 'floor', of: 'pavement', corners: ring, holes: [], top: high, thick: 0.3, way: [ 0, 0, 1 ] } ] } ), stepsUp( [ ( a[ 0 ] + b[ 0 ] ) / 2, high, a[ 1 ] ], [ 0, 0, 1 ], { wide: b[ 0 ] - a[ 0 ] - 2 * cheek, high, count, tread } ) );

}
/** A long temple. */
export function temple( { order, d, high, load = 1, columns: [ nf, ns ], bays: [ bf, bs ], porch, base, edge = 0.52 * d, room, door, slope }: Temple ): Skeleton {

	const front = contracted( order, d, nf - 1, bf, load ), side = contracted( order, d, ns - 1, bs, load ), W = sum( front ), L = sum( side ), sizes = sizesOf( order, d, { high, load } ), foot = base.high, top = foot + sizes.column, corners = box( W, L ), across = ( k: number ) => L / 2 - sum( side.slice( 0, Math.floor( k ) ) ) - ( k % 1 ) * bs;
	const under = moveOut( corners, () => edge ), floor = base.as === 'steps' ? together( steppedUnder( under, base ), bones( { floors: [ { as: 'floor', of: 'pavement', corners: under, holes: [], top: foot, thick: 0.25, way: [ 0, 0, 1 ] } ] } ) ) : onPodium( under, base, d );
	// ---- the columns, and what lies on them all round, even where there are none
	const total = 2 * ( nf - 1 ) + 2 * ( ns - 1 ), gone = porch === undefined ? [] : Array.from( { length: total }, ( _, k ) => k ).filter( ( k ) => ! ( k < nf || k < nf - 1 + porch || k > total - porch ) );
	const all: Skeleton[] = [ floor, colonnade( order, { d, line: corners, closed: true, bays: [ front, side, [ ...front ].reverse(), [ ...side ].reverse() ], foot, high: sizes.column, load, without: gone } ), gabled( order, corners, top, d * load, slope ) ];

	// ---- the room: its walls go on before and behind it as far as its porches are deep
	const z0 = across( room.from ), z1 = across( room.to ), [ deep, rear ] = room.porches, walls: Skeleton = carried( { on: box( room.wide, z0 - deep - z1 - rear, [ 0, ( z0 - deep + z1 + rear ) / 2 ] ), of: 'cella', thick: room.thick, storeys: [ { high: sizes.column, opens: [ [ { as: 'door', at: room.wide / 2, wide: door.wide, high: door.high, ring: 0.5 * d, rests: 0.35 } ] ] } ] }, foot );
	const antae = [ [ z0 - deep, z0, 1 ], [ z1 + rear, z1, - 1 ] ].flatMap( ( [ a, b, e ] ) => Math.abs( b - a ) < 0.05 ? [] : [ - 1, 1 ].map( ( x ): Wall => { const u = x * ( room.wide - room.thick ) / 2, [ p, q ] = x * e > 0 ? [ b, a ] : [ a, b ]; return walledAs( { from: [ u, foot, p ], to: [ u, foot, q ], thick: room.thick, head: [ [ 0, sizes.column ], [ 99, sizes.column ] ] }, 'cella' ); } ) );
	all.push( walls, bones( { walls: antae, floors: [ { as: 'floor', of: 'ceiling', corners: moveOut( corners, () => 0.3 * d ), holes: [], top: top + sizes.architrave + sizes.frieze, thick: 0.3 * d, way: [ 1, 0, 0 ] } ] } ) );
	if ( room.within ) for ( const [ z, e ] of [ [ z0, 1 ], [ z1, - 1 ] ] ) {

		const { n, d: own } = room.within, half = ( room.wide - own ) / 2, bay = 2 * half / ( n - 1 );
		all.push( colonnade( order, { d: own, line: [ [ - e * half, z + e * 0.8 * own ], [ e * half, z + e * 0.8 * own ] ], bays: [ Array.from( { length: n - 1 }, () => bay ) ], foot: foot + 0.3, high: sizes.column - 0.3, parts: [ 'architrave', 'frieze' ] } ) );

	}
	return together( ...all );

}

/** A round room with columns about it, on a base or on steps, under a round roof. */
export function roundTemple( { order = ORDERS.corinthian, d = 0.76, high = 7.1, n = 18, radius = 6.15, room = 3.65, podium = 2.4, door = { wide: 2.2, high: 5.2 }, stair = { wide: 3.6, count: 11, tread: 0.34 }, slope = 0.36 }: { order?: Order; d?: number; high?: number; n?: number; radius?: number; room?: number; podium?: number; door?: { wide: number; high: number }; stair?: { wide: number; count: number; tread: number }; slope?: number } = {} ): Skeleton {

	const sizes = sizesOf( order, d, { high } ), edge = radius + 0.78 * d, top = podium + high + sizes.entablature, walls = ringWall( { round: edge }, { high: podium, thick: 0.8, of: 'podium' } ), about = ( r: number ): Corner[] => ringOf( 24, 2 * r * Math.sin( Math.PI / 24 ) );
	return together(
		bones( { walls, bands: [ { of: 'podium base', on: walls, at: 0, size: d }, { of: 'podium cap', on: walls, at: podium - 0.42 * d, size: d } ], floors: [ { as: 'floor', of: 'round floor', corners: about( edge - 0.1 ), holes: [], top: podium, thick: 0.25, way: [ 0, 0, 1 ] }, { as: 'floor', of: 'ceiling', corners: about( radius + 0.2 ), holes: [ about( room - 0.1 ) ], top: podium + high + sizes.architrave + sizes.frieze, thick: 0.25, way: [ 0, 0, 1 ] } ] } ),
		stepsUp( [ 0, podium, Math.sqrt( edge ** 2 - ( stair.wide / 2 ) ** 2 ) ], [ 0, 0, 1 ], { ...stair, high: podium } ),
		rotunda( order, { d, radius, n, foot: podium, high } ),
		carried( { on: { round: room }, of: 'cella', thick: 0.62, storeys: [ { high: high + sizes.entablature, opens: [ [ { as: 'door', at: 0, ...door, ring: 0.45, rests: 0.3 }, { as: 'bare', at: [ - 55, 55 ], wide: 0.95, foot: 1.7, high: 2.3, ring: 0.35, rests: 0.25 } ] ] } ] }, podium ),
		roofed( ringOf( n, 2 * radius * Math.sin( Math.PI / n ) ), top + slope * sizes.out - 0.1, { closing: { as: 'hips' }, pitch: Math.atan( slope ) * 180 / Math.PI, eave: sizes.out + 0.02, rafter: 0.1, cover: 0.08 } ),
	);

}

/** A round hall under a dome with an open eye, a porch of columns under a gable before it, and between the two a block as high as the drum. */
export function greatRotunda( { order = ORDERS.corinthian, d = 1.5, high = 14.15, inside = 21.65, thick = 6.2, drum = 30.4, eye = 4.55, bay = 4.5, slope = 0.46 }: { order?: Order; d?: number; high?: number; inside?: number; thick?: number; drum?: number; eye?: number; bay?: number; slope?: number } = {} ): Skeleton {

	const R = inside + thick, foot = 0.8, top = foot + high, W = 7 * bay, porch = 3.4 * bay, neck = 6.5, zb = Math.sqrt( R * R - ( W / 2 ) ** 2 ) - 0.5, zp = zb + neck + porch, block = ( z0: number, z1: number, wide: number ): Corner[] => box( wide, z1 - z0, [ 0, ( z0 + z1 ) / 2 ] ), corners = block( zb + neck, zp, W ), under = moveOut( corners, () => 0.78 * d );
	const row = ( z: number, at: readonly number[] ) => at.map( ( k ) => { const x = - W / 2 + k * bay; return colonnade( order, { d, line: [ [ x - 0.01, z ], [ x + 0.01, z ] ], bays: [ [ 0.02 ] ], foot, high, parts: [], without: [ 1 ] } ); } );
	const about = ( r: number, n = 32 ): Corner[] => ringOf( n, 2 * r * Math.sin( Math.PI / n ) ), low = 0.8 * 2 * inside * 0.5, rings = Array.from( { length: 6 }, ( _, k ) => bones( { walls: ringWall( { round: R - 1.6 - 1.25 * k }, { foot: drum + 0.85 * k, high: 0.95, thick: 1.6, of: 'drum step' } ) } ) );
	const storeys = [ 12.4, 9.6, drum - 22 ];
	return together(
		steppedUnder( under, { count: 4, high: foot, tread: 0.38 } ), bones( { floors: [ { as: 'floor', of: 'pavement', corners: [ under[ 0 ], under[ 1 ], [ under[ 1 ][ 0 ], zb ], [ under[ 0 ][ 0 ], zb ] ], holes: [], top: foot, thick: 0.3, way: [ 0, 0, 1 ] }, { as: 'floor', of: 'pavement', corners: about( inside + 0.6 ), holes: [], top: foot, thick: 0.3, way: [ 0, 0, 1 ] } ] } ),
		// ---- the porch: eight in front, two rows of four behind them that part it in three ways
		colonnade( order, { d, line: [ corners[ 3 ], corners[ 0 ], corners[ 1 ], corners[ 2 ] ], bays: [ [ porch / 2, porch / 2 ], Array.from( { length: 7 }, () => bay ), [ porch / 2, porch / 2 ] ], foot, high, without: [ 0, 11 ] } ),
		...row( zp - porch / 2, [ 2, 5 ] ), ...row( zb + neck + 0.6, [ 0, 2, 5, 7 ] ), gabled( order, corners, top, d, slope, { back: false, rafter: 0.3, cover: 0.12 } ),
		// ---- the block between
		carried( { on: block( zb - 6, zb + neck, W + 1.6 ), of: 'drum', thick: 1.6, storeys: [ { high: drum - 1.2, opens: [ [ { as: 'bronze door', at: ( W + 1.6 ) / 2, wide: 4.45, high: 7.53, foot, ring: 0.7, rests: 0.5 }, { as: 'niche', at: [ ( W + 1.6 ) / 2 - 2.6 * bay, ( W + 1.6 ) / 2 + 2.6 * bay ], wide: 4.1, foot, high: 7.2, arch: 'arc', ring: 0.7 } ] ], bands: [ { of: 'corinthian cornice', at: drum - 1.2 - 1.1, size: 1.1 } ] } ] } ),
		// ---- the drum: an outer and an inner face, three storeys told by a cornice each
		carried( { on: { round: R }, of: 'drum', thick: 1.5, storeys: storeys.map( ( h ) => ( { high: h, bands: [ { of: 'corinthian cornice', at: h - 0.9, size: 0.9 } ] } ) ) } ),
		carried( { on: { round: inside + 1.3 }, of: 'inner drum', thick: 1.3, storeys: [ { high: low - 4.6, opens: [ [ { as: 'bare', at: [ 0 ], wide: 6.5, high: 8.6, foot, arch: 'arc', ring: 0.7 }, { as: 'niche', at: [ 45, 90, 135, 180, 225, 270, 315 ].map( ( a ) => a > 180 ? a - 360 : a ), wide: 8.4, foot, high: 10.2, ring: 0.01, rests: 0 } ] ] }, { high: inside + foot - low + 4.6 } ] } ),
		// ( two columns before every niche, and their beam all the way round )
		...[ 45, 90, 135, 180, 225, 270, 315 ].flatMap( ( a ) => [ - 1, 1 ].map( ( e ) => { const w = a * Math.PI / 180 + e * 1.7 / inside; return bones( { posts: [ { of: order.name, foot: [ inside * Math.sin( w ), foot, inside * Math.cos( w ) ], head: [ inside * Math.sin( w ), foot + 10.7, inside * Math.cos( w ) ], radius: 0.55, corner: false, way: [ Math.cos( w ), 0, - Math.sin( w ) ] } ] } ); } ) ),
		bones( { vaults: [ { as: 'dome', of: 'coffered', corners: about( inside, 48 ), spring: inside + foot, rise: inside, thick: 1.4, open: Math.acos( eye / inside ) / ( Math.PI / 2 ) } ] } ),
		...rings, bones( { vaults: [ { as: 'dome', of: 'dome cover', corners: about( inside - 3.1, 48 ), spring: drum + 4.6, rise: 2 * inside + foot + 1.3 - drum - 4.6, thick: 0.3, open: 1 - ( eye / ( inside - 3.1 ) ) ** 1 * 0.62, seen: 'outside' } ] } ),
	);

}

/** A temple without a front of its own kind: a high house with a porch of six before its one short side, a deep porch lower down on its long one, and a small one whose roof stands on figures; the figures' places are plain blocks. Its long side to the left of who looks at it looks to z. */
export function porchedTemple( { order = ORDERS.greekIonic, d = 0.692, high = 6.59, wide = 11.63, long = 20.6, lower = 3.05 }: { order?: Order; d?: number; high?: number; wide?: number; long?: number; lower?: number } = {} ): Skeleton {

	// ( the short side with the six looks to x )
	const foot = 1.0, sizes = sizesOf( order, d, { high } ), top = foot + high, x0 = - long / 2, x1 = long / 2, half = wide / 2 - 0.6, bay = 2 * half / 5, slope = 0.27, xe = x1 + 2.1, W = 2 * half, corners: Corner[] = [ [ x0, half ], [ xe, half ], [ xe, - half ], [ x0, - half ] ], turned: Corner[] = [ corners[ 1 ], corners[ 2 ], corners[ 3 ], corners[ 0 ] ];
	const body = carried( { on: [ [ x0 - 0.3, wide / 2 - 0.35 ], [ x1, wide / 2 - 0.35 ], [ x1, - wide / 2 + 0.35 ], [ x0 - 0.3, - wide / 2 + 0.35 ] ], of: 'cella', thick: 0.65, storeys: [ { high, opens: [ undefined, [ { as: 'door', at: wide / 2 - 0.35, wide: 2.4, high: 4.7, ring: 0.4, rests: 0.3 } ], undefined, [ { as: 'window', at: [ 2.6, wide / 2 - 0.35, wide - 0.7 - 2.6 ], wide: 1.1, foot: 2.6, high: 2.2, ring: 0.35, rests: 0.2 } ] ] } ] }, foot );
	const line = ( a: Corner, b: Corner, n: number, more: Partial<Parameters<typeof colonnade>[ 1 ]> = {} ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return colonnade( order, { d, line: [ a, b ], bays: [ Array.from( { length: n }, () => l / n ) ], foot, high, parts: [], ...more } ); };
	const runs = corners.map( ( [ x, z ], i ) => { const [ u, w ] = corners[ ( i + 1 ) % 4 ]; return { from: [ x, top, z ] as [ number, number, number ], to: [ u, top, w ] as [ number, number, number ], thick: 1, head: [ [ 0, 1 ], [ 99, 1 ] ] as Array<[ number, number ]> }; } );
	// ---- the deep porch on the far side, on lower ground, with thicker columns
	const dn = 0.817, hn = 7.63, bn = 3.09, xn = x0 + 2.6, zn = - wide / 2 - 5.4, footN = foot - lower, north: Corner[] = [ [ xn + 3 * bn, zn + 2 * 2.9 ], [ xn + 3 * bn, zn ], [ xn, zn ], [ xn, zn + 2 * 2.9 ] ];
	const porchN = together( colonnade( order, { d: dn, line: north, bays: [ [ 2.9, 2.9 ], [ bn, bn, bn ], [ 2.9, 2.9 ] ], foot: footN, high: hn, without: [ 0, 7 ] } ), steppedUnder( [ [ north[ 3 ][ 0 ] - 0.7, north[ 3 ][ 1 ] ], [ north[ 0 ][ 0 ] + 0.7, north[ 0 ][ 1 ] ], [ north[ 0 ][ 0 ] + 0.7, zn - 0.7 ], [ north[ 3 ][ 0 ] - 0.7, zn - 0.7 ] ], { count: 3, high: 0.7, tread: 0.32, foot: footN - 0.7 } ), gabled( order, [ north[ 2 ], north[ 1 ], [ north[ 1 ][ 0 ], north[ 0 ][ 1 ] ], [ north[ 2 ][ 0 ], north[ 0 ][ 1 ] ] ].map( ( [ x, z ] ): Corner => [ x, z ] ), footN + hn, dn, slope, { front: false, back: false } ) );
	// ---- the porch with figures: a wall breast-high, six blocks on it, a flat roof
	const xs = x0 + 2.3, zs = wide / 2 - 0.35, px = 5.55, pz = 3.1, wall = 1.77 + foot, tall = 2.31, posts = [ [ 0.45, pz - 0.45 ], [ 0.45 + ( px - 0.9 ) / 3, pz - 0.45 ], [ px - 0.45 - ( px - 0.9 ) / 3, pz - 0.45 ], [ px - 0.45, pz - 0.45 ], [ 0.45, pz - 1.85 ], [ px - 0.45, pz - 1.85 ] ].map( ( [ x, z ], k ) => ( { of: 'figure', foot: [ xs - 0.6 + x, wall, zs + z ] as [ number, number, number ], head: [ xs - 0.6 + x, wall + tall, zs + z ] as [ number, number, number ], radius: 0.28, corner: k === 0 || k === 3, way: [ 1, 0, 0 ] as [ number, number, number ], wide: [ 0.27, 0.27 ] as const } ) ), square = [ [ xs - 0.6, zs + pz ], [ xs - 0.6 + px, zs + pz ], [ xs - 0.6 + px, zs ], [ xs - 0.6, zs ] ] as Corner[], lean = ringWall( square, { high: wall, thick: 0.55, of: 'cella' } ).slice( 0, 4 ).filter( ( _, i ) => i !== 2 );
	const lid = moveOut( square, () => 0 ).map( ( [ x, z ] ): Corner => [ x, z ] ), beam = [ [ lid[ 3 ], lid[ 0 ] ], [ lid[ 0 ], lid[ 1 ] ], [ lid[ 1 ], lid[ 2 ] ] ].map( ( [ a, b ] ) => ( { from: [ a[ 0 ], wall + tall, a[ 1 ] ] as [ number, number, number ], to: [ b[ 0 ], wall + tall, b[ 1 ] ] as [ number, number, number ], thick: 0.5, head: [ [ 0, 1 ], [ 99, 1 ] ] as Array<[ number, number ]> } ) );
	const porchS = together( bones( { walls: lean, posts, floors: [ { as: 'floor', of: 'pavement', corners: square, holes: [], top: wall - 0.02, thick: 0.2, way: [ 1, 0, 0 ] }, { as: 'floor', of: 'ceiling', corners: moveOut( square, ( i ) => i === 2 ? 0 : 0.2 ), holes: [], top: wall + tall + 0.8, thick: 0.3, way: [ 1, 0, 0 ] } ], bands: [ { of: 'podium cap', on: lean, at: wall - 0.42 * 0.6, size: 0.6 } ] } ), bones( entablature( order, beam, 0.5, { parts: [ 'architrave' ], inside: true } ) ), bones( entablature( order, beam, 0.5, { parts: [ 'cornice' ], at: - 0.5 * order.frieze.high } ) ) );
	return together(
		steppedUnder( moveOut( [ [ x0 - 0.3, wide / 2 - 0.35 ], [ xe, wide / 2 - 0.35 ], [ xe, - wide / 2 + 0.35 ], [ x0 - 0.3, - wide / 2 + 0.35 ] ], ( i ) => i === 1 ? 0.5 * d : 0.35 ), { count: 3, high: foot, tread: 0.3 } ), bones( { floors: [ { as: 'floor', of: 'pavement', corners: [ [ x0, W / 2 ], [ xe + 0.3, W / 2 ], [ xe + 0.3, - W / 2 ], [ x0, - W / 2 ] ], holes: [], top: foot, thick: 0.25, way: [ 1, 0, 0 ] }, { as: 'floor', of: 'ceiling', corners, holes: [], top: top + sizes.architrave + sizes.frieze, thick: 0.25, way: [ 0, 0, 1 ] } ] } ),
		body, line( [ xe, half ], [ xe, - half ], 5 ), bones( entablature( order, runs, d ) ), gabledAside( order, turned, top, d, slope ), porchN, porchS,
		// ( half columns on the end that looks down the hill )
		line( [ x0 - 0.3, - half + bay ], [ x0 - 0.3, half - bay ], 3 ),
	);

}
/** The same roof with its gables to the two sides. The ring begins at the corner to the right in front. */
function gabledAside( order: Order, corners: readonly Corner[], level: number, d: number, slope: number ): Skeleton {

	const { out, face, entablature: over } = sizesOf( order, d ), top = level + over, up = slope * out, [ a, b, c, e ] = corners, long = Math.abs( b[ 1 ] - a[ 1 ] );
	const ends = ( [ [ a, b, 1 ], [ c, e, - 1 ] ] as const ).map( ( [ p, q, s ] ) => { const x = p[ 0 ] + s * ( face - 0.17 * d ); return and( bones( { walls: [ walledAs( { from: [ x, top, p[ 1 ] ], to: [ x, top, q[ 1 ] ], thick: 0.34 * d, head: [ [ 0, up - 0.06 * d ], [ long / 2, up - 0.06 * d + slope * long / 2 ], [ long, up - 0.06 * d ] ] }, 'tympanum', 'pediment' ) ] } ), raked( order, [ p[ 0 ], top, p[ 1 ] ], [ q[ 0 ], top, q[ 1 ] ], d, slope ) ); } );
	return together( roofed( [ e, a, b, c ], top + up - 0.14, { closing: { as: 'gables', over: out - 0.18 * d }, pitch: Math.atan( slope ) * 180 / Math.PI, eave: out + 0.02, rafter: 0.14, cover: 0.09 } ), ...ends );

}
