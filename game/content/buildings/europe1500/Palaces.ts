// What was built of stone and stucco between 1500 and 1800, for those who could pay for a front: a merchant's palace
// in a town, a villa with a porch on each of its four sides, a country house of pavilions under steep roofs, a row
// of town houses alike.
//
// All of them are blocks in bays and storeys ( render/building/plan/Ranged.ts ) that an order measures even where no
// column stands: a foot, storeys that lessen upward, a cornice. Fronts look to z. What they are of is said in lists.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, ORDERS, type Order, type Roofing, type Skeleton, type Wall, bayPlaces, bones, box, carried, colonnade, dormers, drum, entablature, gabled, gridded, loadHigh, moveOut, moved, pieces, pilastered, raked, ranged, ringWall, roofed, sideOf, sizesOf, stack, stepsUp, skeletonsTogether as together, walkRound, walledAs } from '../../../../packages/render/building.ts';

const { corinthian, ionic } = ORDERS;
export const level = ( long: number, high: number ): Wall[ 'head' ] => [ [ 0, high ], [ long, high ] ];
/** The stretches of a ring of faces at a height, for mouldings along it. */
export const runsOn = ( on: readonly Corner[], y: number, thick = 0.02 ): Wall[] => on.map( ( a, i ) => { const b = on[ ( i + 1 ) % on.length ]; return walledAs( { from: [ a[ 0 ], y, a[ 1 ] ], to: [ b[ 0 ], y, b[ 1 ] ], thick, head: level( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), 9 ) }, 'run' ); } );
/** A cornice round a ring from a height up, so high in all. */
export const crowned = ( on: readonly Corner[], order: Order, y: number, high: number ): Skeleton => bones( entablature( order, runsOn( on, y ), high / loadHigh( order, 1 ) ) );
/** How far such a cornice stands out. */
export const reach = ( order: Order, high: number ): number => sizesOf( order, high / loadHigh( order, 1 ) ).out;

/** A front whose cells are named row by row from below. */
export const tabled = ( { from, to, out, across, up, cells, of }: { from: Vec; to: Vec; out: Vec; across: number[]; up: number[]; cells: ReadonlyArray<readonly string[]>; of: string } ) => gridded( from, to, out, across, up, ( c, r ) => cells[ r ][ c ], of );

/** Two small arches on a slender column in every opening of a name, under its own arch, so far behind the face. */
export function twinned( s: Skeleton, name: string, { back = 0.3, thick = 0.2, d = 0.17 }: { back?: number; thick?: number; d?: number } = {} ): Skeleton {

	const out = bones();
	for ( const { as, at, along, out: o, hole } of s.openings ) if ( as === name ) {

		const w = hole.wide, up = hole.head - hole.foot, r = hole.rise ?? w / 2, put = ( a: number, y: number ): Vec => [ at[ 0 ] + along[ 0 ] * a - o[ 0 ] * ( back + thick / 2 ), at[ 1 ] + y, at[ 2 ] + along[ 2 ] * a - o[ 2 ] * ( back + thick / 2 ) ], n = 12, small = w / 2 - 0.75 * d;
		out.walls.push( { as: 'wall', of: 'tracery', from: put( - w / 2, up ), to: put( w / 2, up ), thick, out: o, head: Array.from( { length: n + 1 }, ( _, k ) => { const x = - Math.cos( Math.PI * k / n ); return [ ( x + 1 ) * w / 2, 0.03 + r * Math.sin( Math.PI * k / n ) ] as const; } ), holes: [ - 1, 1 ].map( ( e ) => ( { at: w / 2 + e * w / 4, wide: small, foot: 0, head: 0.025, arch: 'arc' as const, rise: small / 2, ring: 0.1 } ) ) } );
		for ( const x of [ - w / 2 + 0.02, 0, w / 2 - 0.02 ] ) out.posts.push( { of: 'twin column', foot: put( x, 0.02 ), head: put( x, up ), radius: d / 2, corner: false, way: along } );

	}
	return together( s, out );

}

export interface Palace { front: number; side: number; bays: readonly [ number, number ]; storeys: readonly [ number, number, number ]; cornice: number }
/** A merchant's palace: a cube round a court, each storey lower and smoother than the one under it, a cornice for all of it. */
export function merchantPalace( { front, side, bays: [ nf, ns ], storeys: [ a, b, c ], cornice }: Palace ): Skeleton {

	const on = box( front, side ), high = a + b + c, gate = ( k: number, n: number ) => k % 3 === 1 && k < n - 1, small = ( k: number, n: number ) => ! gate( k, n ), out = 0.92 * cornice, twin = { as: 'twin window', wide: 2.3, high: 2.75, arch: 'arc' as const, rise: 1.15, ring: 0.8, sunk: 0.05 }, great = { wide: 4, high: 3.9, arch: 'arc' as const, rise: 2, ring: 1.3, bays: gate };
	const block = ranged( { on, of: 'rough', thick: 1.1, bays: [ nf, ns, 0, ns ], ends: 0.8, tiers: [
		{ high: a, rows: [ { ...great, as: 'bare', sides: [ 0 ] }, { ...great, as: 'gate', sides: [ 1, 3 ] }, { as: 'small window', wide: 1, high: 1.3, foot: 5.6, ring: 0, rests: 0.3, bays: small } ] },
		{ high: b, of: 'channelled', thick: 0.95, out: - 0.08, bands: [ { of: 'string', at: - 0.2, size: 2.6 } ], rows: [ { ...twin, foot: 1.1 } ] }, { high: c, of: 'smooth', thick: 0.85, out: - 0.05, bands: [ { of: 'string', at: - 0.2, size: 2.2 } ], rows: [ { ...twin, foot: 0.95, high: 2.3 } ] } ],
	} );
	// ( the great arches of the front were closed later: a wall in each, a window with a gable in that )
	const top = moveOut( on, () => - 0.13 ), closing = together( ...bayPlaces( nf, front, 0.8 ).filter( ( _, k ) => gate( k, nf ) ).map( ( at ) => {

		const x = at - front / 2, w = great.wide, n = 14, hole = { at: w / 2, wide: 1.5, foot: 1.7, head: 4.2, rests: 0.2, ring: 0 };
		return bones( { walls: [ { as: 'wall', of: 'smooth', from: [ x - w / 2, 0, side / 2 - 0.45 ], to: [ x + w / 2, 0, side / 2 - 0.45 ], thick: 0.4, out: [ 0, 0, 1 ], holes: [ hole ], head: Array.from( { length: n + 1 }, ( _, k ) => { const u = - Math.cos( Math.PI * k / n ); return [ ( u + 1 ) * w / 2, great.high + great.rise * Math.sin( Math.PI * k / n ) ] as const; } ) } ], openings: [ { as: 'kneeling window', at: [ x, hole.foot, side / 2 - 0.25 ], along: [ 1, 0, 0 ], out: [ 0, 0, 1 ], thick: 0.4, hole, of: 'smooth' } ] } );

	} ) );
	return together( twinned( block, 'twin window' ), closing, bones( { bands: [ { of: 'great cornice', on: runsOn( top, high ), at: 0, size: cornice / 2.3 } ] } ), ...top.map( ( _, i ) => { const s = sideOf( top, i ), n = Math.round( s.long / 1.2 ); return i === 2 ? bones() : pieces( 'cornice block', Array.from( { length: n + 1 }, ( _v, k ) => [ s.put( s.long * k / n, 0.6, high + 0.71 * cornice ), s.out ] as const ), cornice / 2.3 ); } ), roofed( top, high + cornice - 0.05, { closing: { as: 'hips' }, pitch: 17, eave: out + 0.25, rafter: 0.18, cover: 0.12 } ), bones( { walls: ringWall( moveOut( on, () => 0.62 ), { high: 0.5, thick: 0.62, of: 'bench' } ) } ) );

}

export interface Villa { half: number; base: number; main: number; attic: number; d: number; columns: number; bay: number; deep: number; dome: number }
/** A villa that is the same from four sides: a square block, a round hall in its middle under a low dome, a temple's porch with its stairs before each face. */
export function fourPorches( { half, base, main, attic, d, columns: n, bay, deep, dome }: Villa ): Skeleton {

	const on = box( 2 * half, 2 * half ), order = ionic, column = main - loadHigh( order, d ), wide = ( n - 1 ) * bay, beside = ( e: number ) => half + e * ( wide / 2 + ( half - wide / 2 ) / 2 ), sides = [ 0, 1, 2, 3 ], inner = half - 3.4;
	const holes = ( as: string, w: number, h: number, foot: number, more: object = {} ) => sides.map( () => [ { as, at: [ beside( - 1 ), beside( 1 ) ], wide: w, high: h, foot, ring: 0, rests: 0.2, ...more } ] );
	const all: Skeleton[] = [ carried( { on, of: 'stucco', thick: 0.7, storeys: [ { high: base, opens: holes( 'cellar window', 1, 0.95, 1.7 ), bands: [ { of: 'string', at: base - 0.35, size: 2.4 } ] }, { high: main, opens: holes( 'gabled window', 1.35, 2.75, 1.25 ).map( ( o ) => [ ...o, { as: 'tall door', at: half, wide: 2, high: 4.1, foot: 0, ring: 0 } ] ) }, { high: attic, opens: holes( 'attic window', 1.05, 1, 0.95 ) } ] } ), bones( entablature( order, runsOn( on, base + column ), d, { parts: [ 'architrave', 'frieze', 'cornice' ] } ) ), crowned( on, ionic, base + main + attic - 0.05, 0.95 ) ];
	const eaves = base + main + attic + 0.9, slope = 17, over = eaves + ( half - inner * 0.66 ) * Math.tan( slope * Math.PI / 180 );
	all.push( roofed( on, eaves - 0.12, { closing: { as: 'hips' }, pitch: slope, eave: 0.62, rafter: 0.15, cover: 0.1 } ) );
	// ---- the round of the hall over the roof: steps of tile, then a low cone, a knob of its own
	const many = ( r: number ): Corner[] => Array.from( { length: 20 }, ( _, k ): Corner => { const t = ( k + 0.5 ) / 20 * 2 * Math.PI; return [ - r * Math.sin( t ), - r * Math.cos( t ) ]; } );
	all.push( carried( { on: { round: dome }, of: 'dome step', thick: 0.8, storeys: [ { high: 2.5 } ] }, over - 1.7 ), roofed( many( dome - 0.1 ), over + 0.75, { closing: { as: 'hips' }, pitch: 40, broken: [ 2.6, 19 ], eave: 0.3, rafter: 0.12, cover: 0.1, of: 'dome' } ) );
	all.push( carried( { on: { round: 1.25 }, of: 'dome step', thick: 0.3, storeys: [ { high: 1 } ] }, over + 3.6 ), drum( { at: [ 0, over + 4.6, 0 ], radius: 1.55, long: 0.1, head: [ 'cone', 0.42 ], course: 0.6, plate: 0.8, of: 'dome cap' } ), pieces( 'finial', [ [ [ 0, over + 5.2, 0 ], [ 0, 0, 1 ] ] ], 0.8 ), stack( [ - 7.2, 8.2 ], { wide: 1.1, deep: 1.1, foot: eaves + 0.6, high: 1.9, pots: 0, of: 'dome step' } ), stack( [ 7.6, 6.6 ], { wide: 1.1, deep: 1.1, foot: eaves + 0.6, high: 2.1, pots: 0, of: 'dome step' } ) );
	// ---- a porch, turned to each side
	const z = half + deep, foot = base, corners: Corner[] = [ [ - wide / 2, z ], [ wide / 2, z ], [ wide / 2, half ], [ - wide / 2, half ] ], stair = 6.1, count = 19, cheek = 1.05, edge = wide / 2 + 0.55, arch = ( x: number ) => walledAs( { from: [ x, foot, x < 0 ? half : z - 0.55 ], to: [ x, foot, x < 0 ? z - 0.55 : half ], thick: 0.62, head: level( deep - 0.55, column ), holes: [ { at: ( deep - 0.55 ) / 2 + ( x < 0 ? - 0.05 : 0.05 ), wide: 1.75, foot: 0, head: 3.1, arch: 'arc', rise: 0.875, ring: 0.3 } ] }, 'stucco' );
	const porch = together(
		colonnade( order, { d, line: [ corners[ 3 ], corners[ 0 ], corners[ 1 ], corners[ 2 ] ], bays: [ [ deep ], Array.from( { length: n - 1 }, () => bay ), [ deep ] ], foot, high: column, without: [ 0, n + 1 ] } ), gabled( order, corners, foot + column, d, 0.42, { back: false } ),
		bones( { walls: [ arch( - wide / 2 ), arch( wide / 2 ), ...[ - 1, 1 ].map( ( e ) => ringWall( [ [ e * edge - cheek / 2, z + 0.5 + stair ], [ e * edge + cheek / 2, z + 0.5 + stair ], [ e * edge + cheek / 2, half ], [ e * edge - cheek / 2, half ] ], { high: base, thick: cheek / 2 - 0.02, of: 'stucco' } ) ).flat() ], floors: [ { as: 'floor', of: 'pavement', corners: [ [ - edge - cheek / 2, z + 0.5 ], [ edge + cheek / 2, z + 0.5 ], [ edge + cheek / 2, half ], [ - edge - cheek / 2, half ] ], holes: [], top: base, thick: 0.3, way: [ 1, 0, 0 ] }, ...[ - 1, 1 ].map( ( e ) => ( { as: 'floor' as const, of: 'coping', corners: box( cheek + 0.2, stair + 0.2, [ e * edge, z + 0.5 + stair / 2 ] ), holes: [], top: base + 0.12, thick: 0.14, way: [ 1, 0, 0 ] as Vec } ) ), { as: 'floor', of: 'ceiling', corners, holes: [], top: foot + column + 0.6, thick: 0.2, way: [ 1, 0, 0 ] } ] } ),
		stepsUp( [ 0, base, z + 0.5 ], [ 0, 0, 1 ], { wide: 2 * edge - cheek, high: base, count, tread: stair / count } ),
		pieces( 'figure', [ - 1, 1 ].map( ( e ) => [ [ e * edge, base + 0.12, z + 0.5 + stair - 0.6 ], [ 0, 0, 1 ] ] as const ) ), pieces( 'figure', ( [ [ - wide / 2 - 0.2, 0 ], [ 0, 0.42 * wide / 2 ], [ wide / 2 + 0.2, 0 ] ] as const ).map( ( [ x, y ] ) => [ [ x, foot + main + y + 0.42, z + 0.15 ], [ 0, 0, 1 ] ] as const ) ), pieces( 'shield', [ [ [ 0, foot + main + 1.15, z + 0.36 * d ], [ 0, 0, 1 ] ] ] ),
	);
	return together( ...all, ...sides.map( ( k ) => moved( porch, [ 0, 0, 0 ], k * Math.PI / 2 ) ) );

}

const STEEP: Omit<Roofing, 'closing'> = { pitch: 58, eave: 0.35, rafter: 0.2, cover: 0.06, of: 'steep' };
/** A country house of pavilions: a low middle, two great pavilions at its ends under steep hipped roofs with chimneys as tall as they are, in its middle a round hall standing out under a dome with a lantern. */
export function countryHouse( { middle, pavilion, deep, storeys: [ foot, a, b ], roof }: { middle: number; pavilion: number; deep: number; storeys: readonly [ number, number, number ]; roof: number } ): Skeleton {

	const all: Skeleton[] = [], cornice = 1.15, wall = 'stone', window = ( as: string, w: number, h: number, sill: number, more: object = {} ) => ( { as, wide: w, high: h, foot: sill, ring: 0, rests: 0.2, ...more } ), high = foot + a + b, top = high + cornice, half = middle / 2;
	const block = ( on: readonly Corner[], bays: readonly number[], pitch: number, orders: ReadonlyArray<readonly number[] | null>, eave = 0.45, upTo?: number ) => {

		all.push( ranged( { on, of: wall, thick: 0.8, bays, ends: 0.7, tiers: [ { high: foot, of: 'base' }, { high: a, of: wall, bands: [ { of: 'podium cap', at: - 0.3, size: 1.1 } ], rows: [ window( 'long window', 1.45, 3.7, 0.25 ) ] }, { high: b, bands: [ { of: 'string', at: - 0.1, size: 2.4 } ], rows: [ window( 'upper window', 1.35, 2.5, 0.7 ) ] } ] } ), crowned( on, corinthian, high, cornice ) );
		if ( orders.some( Boolean ) ) all.push( pilastered( on, orders, ionic, { foot, high: ( a + b ) - 0.02, d: 0.95, flat: 0.2, parts: [], round: false } ) );
		all.push( roofed( on, top - 0.1, { ...STEEP, pitch, eave, closing: { as: 'hips' }, ...upTo ? { broken: [ upTo, 8 ] as const } : {} } ) );

	};
	const body = box( middle + 1, deep, [ 0, 0 ] ), small = { wide: 1.25, high: 1.5, window: 'eye window', opening: [ 0.8, 0.62, 0.22 ] as const, arch: 'arc' as const, rise: 0.4, roof: null, of: 'lead dormer' };
	block( body, [ 7, 0, 7, 0 ], 58, [], 0.45, 3 );
	all.push( dormers( body, 0, [ 0.125, 0.25, 0.75, 0.875 ].map( ( t ) => t * ( middle + 1 ) ), small, { back: 0.3, foot: top, deep: 1.5 } ) );
	for ( const e of [ - 1, 1 ] ) {

		const x = e * ( half + pavilion / 2 ), on = box( pavilion, deep + 5, [ x, 0 ] ), inset = 1.1, places = ( w: number, m: number ) => Array.from( { length: m + 1 }, ( _, k ) => inset / 2 + ( w - inset ) * k / m );
		block( on, [ 3, 4, 3, 4 ], 62, [ places( pavilion, 3 ), null, places( pavilion, 3 ), null ], 0.45, roof / Math.tan( 62 * Math.PI / 180 ) );
		all.push( dormers( on, 0, bayPlaces( 3, pavilion, 0.7 ), small, { back: 0.3, foot: top, deep: 1.4 } ), pieces( 'roof urn', places( pavilion, 3 ).map( ( v ) => [ sideOf( on, 0 ).put( v, 0.05, top ), [ 0, 0, 1 ] ] as const ), 1.1 ), dormers( on, e < 0 ? 3 : 1, bayPlaces( 3, deep + 5 ), { wide: 1.9, high: 2.3, window: 'dormer window', opening: [ 1, 1.5, 0.3 ], roof: { pitch: 30, eave: 0.1, rafter: 0.08, cover: 0.04, of: 'dormer roof' } }, { back: 0.35, foot: top, deep: 2 } ) );
		for ( const [ sx, sz ] of [ [ e, 0.32 ], [ e, - 0.32 ], [ - e, 0.05 ] ] ) all.push( stack( [ x + sx * ( pavilion / 2 - 1.5 ), sz * ( deep + 5 ) ], { wide: 1.15, deep: 2.6, foot: top - 0.2, high: roof + 1.6, pots: 0, cap: 0.7 } ) );
		all.push( pieces( 'roof urn', [ [ [ x - 1.2, top + roof - 0.05, 0 ], [ 0, 0, 1 ] ], [ [ x + 1.2, top + roof - 0.05, 0 ], [ 0, 0, 1 ] ] ] ) );

	}
	// ---- the round hall in the middle of the garden front
	const n = 12, R = 9.4, zc = deep / 2 - 4.2, ring = Array.from( { length: n }, ( _, k ): Corner => { const t = ( k + 0.5 ) / n * 2 * Math.PI; return [ - R * Math.sin( t ) * 1.06, zc - R * 0.82 * Math.cos( t ) ]; } ), front = ring.map( ( _, i ) => { const s = sideOf( ring, i ); return s.out[ 2 ] > 0.3 && s.put( s.long / 2, 0, 0 )[ 2 ] > deep / 2; } );
	all.push( ranged( { on: ring, of: ring.map( ( _, i ) => front[ i ] ? wall : null ), thick: 0.8, bays: front.map( ( f ) => f ? 1 : 0 ), tiers: [ { high: foot }, { high: a, rows: [ window( 'round door', 2.1, 3.1, 0.2, { arch: 'arc', rise: 1.05, ring: 0.3 } ) ] }, { high: b + 0.5, bands: [ { of: 'string', at: - 0.1, size: 2.4 } ], rows: [ window( 'upper window', 1.5, 2.5, 0.7 ) ] } ] } ), crowned( ring, corinthian, high + 0.5, cornice ), carried( { on: ring, of: 'drum', thick: 0.6, storeys: [ { high: 1.6 } ] }, high + cornice ) );
	const line = Array.from( { length: 15 }, ( _, k ): [ number, number ] => { const t = k / 14; return [ 9.2 * t, 1.75 + ( R - 2.1 ) * Math.sqrt( Math.max( 0, 1 - Math.pow( t, 2.3 ) ) ) ]; } ), dome = top + 2;
	all.push( bones( { vessels: [ { as: 'shell', of: 'slate dome', at: [ 0, dome, zc ], axis: [ 0, 1, 0 ], line, course: 0.62, plate: 0.8, soft: 9 } ] } ), carried( { on: Array.from( { length: 8 }, ( _, k ): Corner => { const t = ( k + 0.5 ) / 8 * 2 * Math.PI; return [ - 1.6 * Math.sin( t ), zc - 1.6 * Math.cos( t ) ]; } ), of: 'lantern', thick: 0.2, storeys: [ { high: 3, opens: Array.from( { length: 8 }, () => [ { as: 'lantern light', at: 0.61, wide: 0.72, high: 1.7, foot: 0.3, arch: 'arc' as const, rise: 0.36, ring: 0 } ] ), bands: [ { of: 'string', at: 2.8, size: 1.8 } ] } ] }, dome + 9.1 ), drum( { at: [ 0, dome + 12.1, zc ], radius: 1.85, long: 0.15, head: [ 'dished', 0.75 ], course: 0.5, plate: 1, of: 'slate dome' } ), pieces( 'roof urn', [ [ [ 0, dome + 13.5, zc ], [ 0, 0, 1 ] ] ] ) );
	// ---- before it a front of its own: three arches between half columns, three windows over them, a gable
	const zf = zc + 0.86 * R + 1.1, wf = 11.6, face = box( wf, 2.6, [ 0, zf - 1.3 ] ), set = [ 0.62, wf / 3 + 0.1, 2 * wf / 3 - 0.1, wf - 0.62 ], low = a - loadHigh( ionic, 0.62 ), gable = 0.42;
	all.push( ranged( { on: face, of: wall, thick: 0.7, bays: [ 3, 0, 0, 0 ], ends: 0.62, tiers: [ { high: foot, of: 'base' }, { high: a, rows: [ window( 'round door', 1.9, 3, 0.1, { arch: 'arc', rise: 0.95, ring: 0.3 } ) ] }, { high: b, rows: [ window( 'upper window', 1.4, 2.5, 0.75 ) ] } ] } ), pilastered( face, [ set, null, null, null ], ionic, { foot, high: low, d: 0.74, flat: 0.45, load: 0.62 / 0.74 } ), pilastered( face, [ set, null, null, null ], corinthian, { foot: foot + a, high: b - 0.02, d: 0.6, flat: 0.25, parts: [] } ), crowned( face, corinthian, high, cornice ) );
	all.push( bones( { walls: [ { as: 'gable', of: wall, from: [ - wf / 2, high + cornice - 0.02, zf - 0.3 ], to: [ wf / 2, high + cornice - 0.02, zf - 0.3 ], thick: 0.5, out: [ 0, 0, 1 ], head: [ [ 0, 0.05 ], [ 0.6, 0.05 + 0.6 * gable + 0.2 ], [ wf / 2, gable * wf / 2 + 0.22 ], [ wf - 0.6, 0.05 + 0.6 * gable + 0.2 ], [ wf, 0.05 ] ] } ] } ), bones( raked( corinthian, [ - wf / 2, high + cornice, zf - 0.1 ], [ wf / 2, high + cornice, zf - 0.1 ], 0.52, gable ) ), pieces( 'shield', [ [ [ 0, high + cornice + 0.95, zf ], [ 0, 0, 1 ] ] ], 0.85 ), roofed( box( wf - 0.6, 5, [ 0, zf - 2.9 ] ), high + cornice, { closing: { as: 'gables', over: 0 }, pitch: Math.atan( gable ) * 180 / Math.PI, eave: 0.2, rafter: 0.1, cover: 0.05, toward: true, of: 'steep' } ), pieces( 'figure', set.map( ( v ) => [ [ v - wf / 2, foot + a + 0.02, zf + 0.3 ], [ 0, 0, 1 ] ] as const ), 0.8 ) );
	// ---- the stair to the garden
	all.push( stepsUp( [ 0, foot, zf + 1.9 ], [ 0, 0, 1 ], { wide: 13, high: foot, count: Math.round( foot / 0.165 ), tread: 0.36 } ), bones( { floors: [ { as: 'floor', of: 'pavement', corners: box( 15, 3, [ 0, zf + 0.4 ] ), holes: [], top: foot, thick: foot, way: [ 1, 0, 0 ] } ] } ) );
	return together( ...all );

}

/** A row of town houses alike, each three windows wide: brick, no ornament but a door with pillars and a fan of glass over it, a railing before the area. */
export function townRow( { n, wide, deep, storeys, doors = 'columns' }: { n: number; wide: number; deep: number; storeys: readonly number[]; /** what stands to both sides of a door: slender columns, or only the blocks of its dressing */ doors?: 'columns' | 'blocks' } ): Skeleton {

	const all: Skeleton[] = [], W = n * wide, on = box( W, deep ), high = storeys.reduce( ( a, b ) => a + b, 0 ), z = deep / 2, bays = [ 3 * n, 0, 3 * n, 0 ], sash = { wide: 1.12, ring: 0.32, arch: 'flat' as const, rise: 0 }, [ a, b, c, d ] = storeys, isDoor = ( k: number ) => k % 3 === 2;
	all.push( ranged( { on, of: 'brick', thick: 0.45, bays, tiers: [
		{ high: a, of: 'ground', rows: [ { ...sash, as: 'sash', high: 2.1, foot: 0.95, bays: ( k ) => ! isDoor( k ) }, { as: 'fan door', wide: 1.3, high: 2.45, foot: 0.12, arch: 'arc', rise: 0.65, ring: 0.3, bays: isDoor, sides: [ 0 ] } ] },
		{ high: b, of: 'brick', bands: [ { of: 'plain string', at: 0 } ], rows: [ { ...sash, as: 'tall sash', high: 2.75, foot: 0.3 } ] }, { high: c, rows: [ { ...sash, as: 'sash', high: 1.85, foot: 0.75 } ] }, { high: d, rows: [ { ...sash, as: 'low sash', high: 1.35, foot: 0.6 } ] },
	], head: { of: 'brick', thick: 0.35, high: 1.05 } } ), bones( { bands: [ { of: 'string', on: runsOn( on, high - 0.05 ), at: 0, size: 2.6 } ] } ), roofed( moveOut( on, () => - 0.5 ), high + 0.1, { closing: { as: 'gables', over: 0 }, pitch: 62, broken: [ 1.5, 16 ], eave: 0, rafter: 0.15, cover: 0.04, of: 'slate' } ) );
	for ( let k = 0; k < n; k ++ ) {

		const x0 = - W / 2 + k * wide, door = x0 + wide * 5 / 6;
		all.push( dormers( on, 0, [ wide * ( k + 0.3 ), wide * ( k + 0.72 ) ], { wide: 1.35, high: 1.5, window: 'low sash', opening: [ 0.95, 1.2, 0.15 ], roof: null, of: 'lead dormer' }, { back: 0.75, foot: high + 0.75, deep: 1.7 } ) );
		// ( a door in a frame of two slender columns, two steps, the slab over the area )
		if ( doors === 'columns' ) for ( const e of [ - 1, 1 ] ) all.push( bones( { posts: [ { of: 'door column', foot: [ door + e * 0.98, 0.36, z + 0.14 ], head: [ door + e * 0.98, 2.9, z + 0.14 ], radius: 0.13, corner: false, way: [ 1, 0, 0 ] } ] } ) );
		all.push( bones( { bands: ( doors === 'columns' ? [ - 1, 1 ] : [] ).map( ( e ) => ( { of: 'door cornice', at: 0, on: [ walledAs( { from: [ door + e * 0.98 - 0.22, 2.9, z + 0.14 ], to: [ door + e * 0.98 + 0.22, 2.9, z + 0.14 ], thick: 0.24, head: level( 1, 1 ) }, 'run' ) ], size: 1.2, past: 0 } ) ) } ), stepsUp( [ door, 0.24, z + 1.1 ], [ 0, 0, 1 ], { wide: 2, high: 0.24, count: 2, tread: 0.32 } ), bones( { floors: [ { as: 'floor', of: 'pavement', corners: box( 2.1, 1.3, [ door, z + 0.62 ] ), holes: [], top: 0.24, thick: 0.24, way: [ 0, 0, 1 ] } ] } ) );
		const zr = z + 2, x1 = door - 1.05, line: Vec[] = [ [ x1, 0.16, z + 0.1 ], [ x1, 0.16, zr ], [ x0 + 0.35, 0.16, zr ] ];
		all.push( bones( { rails: [ { as: 'rail', of: 'area rail', line: line.reverse(), high: 1.1 }, { as: 'rail', of: 'area rail', line: [ [ door + 1.05, 0.16, z + 0.1 ], [ door + 1.05, 0.16, zr ], [ x0 + wide + ( k < n - 1 ? 0.35 : 0 ), 0.16, zr ] ], high: 1.1 } ], walls: [ walledAs( { from: [ x0 + 0.35, 0, zr ], to: [ x1 + 0.12, 0, zr ], thick: 0.24, head: level( 1, 0.16 ) }, 'kerb' ), ...k < n - 1 ? [] : [ walledAs( { from: [ door + 0.93, 0, zr ], to: [ x0 + wide, 0, zr ], thick: 0.24, head: level( 1, 0.16 ) }, 'kerb' ) ] ] } ), pieces( 'gas lamp', k % 2 ? [] : [ [ [ x1, 1.26, zr ], [ 0, 0, 1 ] ] ] ) );
		for ( const q of [ 0, 1, 2 ] ) all.push( walkRound( box( 1.5, 0.02, [ x0 + wide * ( q + 0.5 ) / 3, z - 0.01 ] ), [ 0 ], { top: a + 0.14, deep: 0.38, thick: 0.06, rail: 0.85, of: 'window balcony' } ) );
		if ( k ) all.push( bones( { posts: [ { of: 'rain pipe', foot: [ x0, 0.2, z + 0.09 ], head: [ x0, high, z + 0.09 ], radius: 0.05, corner: false } ] } ) );

	}
	for ( let k = 0; k <= n; k ++ ) all.push( stack( [ - W / 2 + k * wide + ( ! k ? 0.5 : k === n ? - 0.5 : 0 ), 0.9 ], { wide: 0.8, deep: 4.2, foot: high - 0.3, high: 5.4, pots: 1, rows: 7, of: 'brick' } ) );
	return together( ...all );

}
