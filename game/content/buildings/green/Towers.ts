// The large ones that stand in a city: a tower with a wood on its balconies, a hotel over a landscape of layers, an
// office that ends in a hillside, a hill of columns with a tree on each, a house whose tenants are trees, a wall that is
// a meadow. Each is a skeleton with its numbers, the beds it was built with, and what is planted in them.
//
// The front looks to z, x goes to the right, the ground is at 0.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type SoilBed, type Corner, type Opening, type Skeleton, after, balconyOn, blockOf, bones, box, curtained, insetBy, lotAt, oblongFace, sideOf, skeletonsTogether as together, walledIn } from '../../../../packages/render/building.ts';
import { type GreenPart, type GreenPlace, bed, curved, strand } from './Place.ts';

/** Openings all along a side, one in each bay, each as broad as `share` of it. */
const rowOf = ( long: number, bay: number, share: number, foot: number, head: number, as: string, but: ( k: number ) => boolean = () => false, of?: string ): Opening[] => { const n = Math.max( 1, Math.round( long / bay ) ), w = long / n; return Array.from( { length: n }, ( _, k ) => k ).filter( ( k ) => ! but( k ) ).map( ( k ) => ( { at: ( k + 0.5 ) * w, wide: w * share, foot, head, across: w * share > 1.6 ? [ 1, 1 ] : [ 1 ], up: [ 1 ], as, of } ) ); };
const lot = ( a: number, b = 0, c = 0 ) => lotAt( [ a, b, c ], 5 );
/** An oblong bed set on a side: from so far along it to so far, from so far out to so far. */
const sided = ( side: ReturnType<typeof sideOf>, a0: number, a1: number, o0: number, o1: number, foot: number, high: number, more: Partial<SoilBed> = {} ): SoilBed => ( { of: 'trough concrete', ring: [ side.flat( a0, o1 ), side.flat( a1, o1 ), side.flat( a1, o0 ), side.flat( a0, o0 ) ], foot, high, soil: high - 0.08, rim: 0.09, ...more } );

// ---- a tower with a wood on its balconies ( Milan, 2014 )

/** `plan`: its front and its depth; `storeys`, `high`; `deep`: how far a balcony stands out; `trough`: how deep and how high the troughs along its edge are. */
export interface ForestTower { plan: readonly [ number, number ]; storeys: number; high: number; deep: number; trough: readonly [ number, number ]; much: number; wild: number }
export function forestTower( { plan: [ w, d ], storeys, high, deep, trough: [ td, th ], much, wild }: ForestTower = { plan: [ 25, 19 ], storeys: 18, high: 4.1, deep: 3.35, trough: [ 1.1, 1.1 ], much: 0.85, wild: 0.12 } ): GreenPlace {

	const corners = box( w, d ), beds: SoilBed[] = [], out: Skeleton[] = [], hall = 5;
	out.push( blockOf( { corners, thick: 0.4, slab: 0.35, storeys: Array.from( { length: storeys }, ( _, k ) => ( { high: k ? high : hall, open: corners.map( ( _1, i ) => { const s = sideOf( corners, i ); return rowOf( s.long, k ? 3.1 : 4.2, k ? 0.66 : 0.86, 0.05, k ? 2.75 : 4.2, k ? 'slide' : 'shop', ( n ) => k > 0 && lot( n, k, i ) < 0.16 ); } ) } ) ), roof: { parapet: 1.1, thick: 0.3 } } ) );
	for ( let k = 1; k < storeys; k ++ ) corners.forEach( ( _, i ) => {

		// ( no two storeys have them in the same place, so that a tree has the height of two or three over it )
		const s = sideOf( corners, i ), top = hall + ( k - 1 ) * high, turn = ( k + i ) % 3, half = s.long / 2, runs = turn === 0 ? [ [ - deep, half * 0.8 ], [ half * 1.3, s.long ] ] : turn === 1 ? [ [ half * 0.35, half * 1.5 ] ] : [ [ 0, half * 0.62 ], [ half * 1.05, s.long + deep ] ];
		for ( const [ a, b ] of runs ) {

			// ( where two of them share a corner of the house one lies a hair lower: they would fight for the same place )
			const a0 = a + 0.6 * lot( k, i, 1 ), a1 = b - 0.6 * lot( k, i, 2 );
			out.push( balconyOn( s, { at: ( a0 + a1 ) / 2, wide: a1 - a0, deep, top: top - 0.008 * ( i % 2 ), thick: 0.28, of: 'white balcony' } ) );
			// ( along the front troughs as deep as a tree needs, low ones for shrubs at the ends, a railing between )
			const n = Math.max( 2, Math.round( ( a1 - a0 ) / 3.2 ) ), each = ( a1 - a0 ) / n;
			for ( let j = 0; j < n; j ++ ) if ( lot( j, k, i + 7 ) < 0.84 ) beds.push( sided( s, a0 + j * each, a0 + ( j + 1 ) * each, deep - td, deep, top, th, { kinds: j % 2 ? 'tree shrub hangs' : 'shrub herb hangs cover slim', rim: 0.1 } ) ); else out.push( bones( { rails: [ { as: 'rail', line: [ s.put( a0 + j * each, deep - 0.08, top ), s.put( a0 + ( j + 1 ) * each, deep - 0.08, top ) ], high: 1.1, of: 'glass' } ] } ) );
			for ( const e of [ a0, a1 - 0.7 ] ) if ( e > 0 && e + 0.7 < s.long ) beds.push( sided( s, e, e + 0.7, 0.3, deep - td, top, 0.6, { kinds: 'shrub herb hangs' } ) );

		}

	} );
	const roof = hall + ( storeys - 1 ) * high;
	beds.push( bed( 'roof bed concrete', - w / 2 + 1.4, w / 2 - 1.4, d / 2 - 3.6, d / 2 - 1.2, roof, 0.9, { kinds: 'tree shrub herb' } ), bed( 'roof bed concrete', - w / 2 + 1.4, w / 2 - 1.4, - d / 2 + 1.2, - d / 2 + 3.6, roof, 0.9, { kinds: 'tree shrub herb' } ) );
	return { climate: 'mild', parts: [ { by: 'dark tower', house: together( ...out ) } ], green: [ { much, wild, beds, adds: [], bare: true, step: 0.55, close: 1.1 } ] };

}

// ---- a hotel over a landscape of layers ( Singapore, 2013 )

/** `under`: how high the columns stand under the lowest bank; `banks`: where each bank of layers begins over that, how many layers it has, how far it stands out; `layer`: how thick one is. */
export interface LayeredHotel { long: number; deep: number; under: number; layer: number; banks: ReadonlyArray<readonly [ from: number, count: number, out: number ]>; storeys: number; wings: readonly [ count: number, wide: number, deep: number ]; much: number; wild: number }
/** The edge of a bank: a line that swings, its bays never those of the next. */
const swung = ( long: number, deep: number, k: number, by: number ): Corner[] => { const n = 30, front = Array.from( { length: n + 1 }, ( _, i ): Corner => { const x = - long / 2 + long * i / n, t = x / long * 6.2832; return [ x, deep / 2 + by * ( 0.62 * Math.sin( 1.6 * t + 1.9 * k ) + 0.42 * Math.sin( 3.1 * t - 1.3 * k + 1 ) + 0.2 * Math.sin( 5.3 * t + k ) ) ]; } ); return [ ...front, [ long / 2, - deep / 2 ], [ - long / 2, - deep / 2 ] ]; };
export function layeredHotel( { long, deep, under, layer, banks, storeys, wings: [ count, ww, wd ], much, wild }: LayeredHotel = { long: 62, deep: 26, under: 9.2, layer: 0.42, banks: [ [ 0, 6, 0.6 ], [ 9, 6, - 0.9 ], [ 17, 7, 0.2 ] ], storeys: 12, wings: [ 3, 13.5, 26 ], much: 0.95, wild: 0.2 } ): GreenPlace {

	const base = bones(), beds: SoilBed[] = [], tall = bones(), legs = bones(), level = 4, high = under + ( banks[ banks.length - 1 ][ 0 ] + banks[ banks.length - 1 ][ 1 ] ) * layer, side = - long / 2, n = 30;
	const layered = ( corners: Corner[], top: number, as: 'floor' | 'roof' = 'floor' ) => base.floors.push( { as, corners, holes: [], top, thick: layer * 0.9, way: [ 1, 0, 0 ], of: 'layered' } );
	// ( behind the columns the same layers go on in the dark, further in and less far out from one to the next )
	for ( let k = 0; k < 9; k ++ ) if ( k % 5 !== 3 ) layered( swung( long - 3, deep - 11 + 0.9 * ( k % 5 ), 7 + 0.18 * k, 1.5 ), under - ( k + 1 ) * layer * 1.02 );
	banks.forEach( ( [ from, many, out ], b ) => {

		const last = b === banks.length - 1, y = under + ( from + many ) * layer, edge = ( k: number ) => swung( long, deep + 2 * out, 1.3 * b + 0.05 * k, 1.9 );
		for ( let k = 0; k < many; k ++ ) layered( edge( k ), under + ( from + k + 1 ) * layer, last && k === many - 1 ? 'roof' : 'floor' );
		// ( between two banks the front stands back in the shade: the cars are behind it )
		if ( ! last ) base.walls.push( ...walledIn( box( long - 3, deep - 5, [ 0, - 1 ] ), y, ( banks[ b + 1 ][ 0 ] - from - many ) * layer, 0.3, { of: 'dark' } ).walls );
		// ( on its top a garden along the edge, its creeper hanging over it in one long curtain; the deepest over all of them, under the wings )
		const front = edge( many - 1 ), in_ = last ? 5.4 : 2.3;
		for ( let i = 0; i < n; i ++ ) { const [ p, q ] = [ front[ i ], front[ i + 1 ] ]; beds.push( { of: 'layered bed', ring: [ [ p[ 0 ], p[ 1 ] - 0.12 ], [ q[ 0 ], q[ 1 ] - 0.12 ], [ q[ 0 ], q[ 1 ] - in_ ], [ p[ 0 ], p[ 1 ] - in_ ] ], foot: y, high: 0.42, soil: last ? 1 : 0.75, rim: 0, over: [ 0 ], fringe: 0.24, kinds: last ? i % 3 ? 'palm lush cover fern trailing-vine' : 'tree lush cover trailing-vine' : i % 3 ? 'shrub fern lush cover trailing-vine' : 'palm lush strap cover trailing-vine' } ); }

	} );
	base.walls.push( ...walledIn( box( long - 9, deep - 11, [ 0, - 3 ] ), 0, under - 2.2, 0.3, { open: [ rowOf( long - 9, 4.6, 0.9, 0.1, 5.4, 'shop' ) ] } ).walls );
	for ( let i = 0; i < 10; i ++ ) { const x = side + 3 + i * ( long - 6 ) / 9; legs.posts.push( { foot: [ x, 0, deep / 2 - 2.6 ], head: [ x, under + 0.1, deep / 2 - 2.6 ], radius: 0.55, corner: false } ); }
	// ---- the wings stand across it on legs, glass on every side; between them gardens hang one over the other
	const foot = high + 6, gap = ( long - 4 - count * ww ) / ( count - 1 ), hh = 3.15;
	for ( let i = 0; i < count; i ++ ) {

		const x = side + 2 + ww / 2 + i * ( ww + gap ), ring = box( ww, wd, [ x, - 1 ] );
		for ( const e of [ - 1, 1 ] ) for ( const f of [ - 0.8, - 0.27, 0.27, 0.8 ] ) legs.posts.push( { foot: [ x + e * ww * 0.36, high, - 1 + f * wd / 2 ], head: [ x + e * ww * 0.36, foot, - 1 + f * wd / 2 ], radius: 0.5, corner: false } );
		for ( let k = 0; k <= storeys; k ++ ) tall.floors.push( { as: k === storeys ? 'roof' : 'floor', corners: ring, holes: [], top: foot + k * hh + 0.15, thick: 0.3, way: [ 1, 0, 0 ] } );
		tall.fronts.push( ...curtained( insetBy( ring, 0.12 ), foot + 0.15, after( ...Array.from( { length: storeys }, () => hh ) ), 1.35, ( _c, r ) => lot( _c, r, i ) < 0.12 ? 'shut' : 'glass', { of: 'curtain' } ).fronts );
		beds.push( bed( 'roof bed', x - ww / 2 + 1, x + ww / 2 - 1, - wd / 2 + 1, wd / 2 - 3, foot + storeys * hh + 0.15, 0.6, { kinds: 'shrub herb slim cover palm', soil: 0.6 } ) );
		if ( i ) for ( let k = level; k <= storeys; k += level ) {

			const y = foot + ( k - level ) * hh + 0.1, x0 = x - ww / 2 - gap, x1 = x - ww / 2, bay = ( t: number ) => wd / 2 - 1 + 2.6 * Math.sin( Math.PI * t ) + 0.9 * Math.sin( 7 * t + k ), front = Array.from( { length: 13 }, ( _, j ): Corner => [ x0 + ( x1 - x0 ) * j / 12, bay( j / 12 ) ] ), ring2: Corner[] = [ ...front, [ x1, - 3 ], [ x0, - 3 ] ];
			for ( const e of [ 0, 1, 2 ] ) tall.floors.push( { as: 'floor', corners: ring2.map( ( [ a, b ], j ): Corner => j < 13 ? [ a, b - 0.7 * e ] : [ a, b ] ), holes: [], top: y - layer * e, thick: layer * 0.9, way: [ 1, 0, 0 ], of: 'layered' } );
			for ( let j = 0; j < 12; j ++ ) { const [ a, b ] = [ front[ j ], front[ j + 1 ] ]; beds.push( { of: 'layered bed', ring: [ [ a[ 0 ], a[ 1 ] - 0.12 ], [ b[ 0 ], b[ 1 ] - 0.12 ], [ b[ 0 ], b[ 1 ] - 3.4 ], [ a[ 0 ], a[ 1 ] - 3.4 ] ], foot: y, high: 0.45, soil: 0.8, rim: 0, over: [ 0 ], fringe: 0.24, kinds: 'lush palm shrub tree cover fern trailing-vine' } ); }

		}

	}
	// ---- along the street a bank of shrubs between the columns and the kerb
	const walk = bones( { floors: [ { as: 'floor', corners: box( long + 24, 40, [ 0, 6 ] ), holes: [], top: 0, thick: 0.2, way: [ 1, 0, 0 ], of: 'pale' } ] } );
	for ( let i = 0; i < 12; i ++ ) if ( i !== 7 ) beds.push( bed( 'kerb bed', side + 1 + i * ( long - 2 ) / 12, side + 1 + ( i + 1 ) * ( long - 2 ) / 12, deep / 2 - 0.6, deep / 2 + 2.4, 0, 0.3, { soil: 1, over: [], kinds: 'lush fern strap cover umbrella-leaf shimmer-leaf' } ) );
	return { climate: 'warm', parts: [ { by: 'layered', house: together( base, legs ) }, { by: 'glass wings', house: tall }, { by: 'pale street', house: walk } ], green: [ { on: [ 'layered', 'glass wings' ], much, wild, beds, adds: [], bare: true, step: 0.6, likes: { 'feather-palm': 3, 'umbrella-leaf': 2 } } ], waters: [] };

}

// ---- an office that ends in a hillside ( Fukuoka, 1995 )

export interface StepGarden { long: number; steps: number; high: number; go: number; top: number; path: number; much: number; wild: number }
export function stepGarden( { long, steps, high, go, top, path, much, wild }: StepGarden = { long: 64, steps: 14, high: 4.1, go: 4.6, top: 16, path: 0.8, much: 1, wild: 0.5 } ): GreenPlace {

	const out: Skeleton[] = [], beds: SoilBed[] = [], deep = steps * go + top, back = - deep / 2;
	for ( let k = 0; k < steps; k ++ ) {

		// ( every storey stands back from the one below; what is left of that is soil, and a way along the glass )
		const front = deep / 2 - k * go, y = k * high, narrow = 1.4 * Math.max( 0, k - 9 ), ring: Corner[] = [ [ - long / 2 + narrow, front ], [ long / 2 - narrow, front ], [ long / 2 - narrow, back ], [ - long / 2 + narrow, back ] ];
		out.push( walledIn( ring, y, high, 0.4, { of: [ 'white step', undefined, undefined, undefined ], open: [ rowOf( long - 2 * narrow, 5.2, 0.86, 0.4, high - 0.9, 'glass' ), rowOf( front - back, 4.2, 0.9, 0.2, high - 0.5, 'glass' ), rowOf( long - 2 * narrow, 4.2, 0.9, 0.2, high - 0.5, 'glass' ), rowOf( front - back, 4.2, 0.9, 0.2, high - 0.5, 'glass' ) ] } ), bones( { floors: [ { as: k === steps - 1 ? 'roof' : 'floor', corners: insetBy( ring, 0.05 ), holes: [], top: y + high, thick: 0.4, way: [ 1, 0, 0 ] } ] } ) );
		if ( k < steps - 1 ) {

			const next = front - go;
			// ( beds that swing in and out before the way, parted by the stairs that climb at both ends )
			for ( let j = 0; j < 16; j ++ ) { const x0 = - long / 2 + narrow + 0.3 + ( long - 2 * narrow - 0.6 ) * j / 16, x1 = x0 + ( long - 2 * narrow - 0.6 ) / 16; if ( ( j === 1 || j === 14 ) && k % 2 === 0 ) continue; beds.push( bed( 'terrace bed white', x0, x1, next + path + 0.6 * lot( j, k ), front - 0.12, y + high, 0.85, { soil: 0.9, rim: j % 16 ? 0.02 : 0.1, kinds: lot( j, k, 9 ) < 0.3 ? 'slim shrub herb hangs cover' : 'broad shrub wild herb hangs cover', over: [ 0 ], ...lot( j, k, 12 ) < 0.45 ? { fringe: 0.5 } : {} } ) ); }

		}

	}
	for ( let k = 0; k < steps - 1; k ++ ) { const front = deep / 2 - k * go, y = k * high, e = k % 2 ? 1 : - 1, x = e * ( long / 2 - 5.4 - 1.4 * Math.max( 0, k - 9 ) ); out.push( bones( { flights: [ { from: [ x, y, front + 0.9 ], to: [ x + e * 0.01, y + high, front - 0.6 - high * 0.5 ], wide: 1.5, count: 24, open: false, of: 'white stair' } ] } ) ); }
	const y = steps * high, crown = blockOf( { corners: [ [ - long / 2 + 9, - deep / 2 + top - 1 ], [ long / 2 - 9, - deep / 2 + top - 1 ], [ long / 2 - 9, back + 1 ], [ - long / 2 + 9, back + 1 ] ], foot: y, thick: 0.3, ground: false, storeys: [ { high: 4, open: [ rowOf( long - 18, 4.2, 0.9, 0.1, 3.4, 'glass' ) ] } ], roof: { parapet: 0.8 } } );
	return { climate: 'mild', parts: [ { by: 'white steps', house: together( ...out, crown ) } ], green: [ { much, wild, beds, adds: [], bare: true, step: 0.6, drift: 5, close: 1.45, likes: { 'slender-tree': 0.7 } } ] };

}

// ---- a hill of columns with a tree on each ( Shanghai, 2021 )

export interface ColumnHill { bay: number; across: number; deep: number; high: number; heights: readonly number[][]; bowl: readonly [ number, number ]; much: number; wild: number }
export function columnHill( { bay, across, deep, high, heights, bowl: [ br, bh ], much, wild }: ColumnHill = { bay: 7.6, across: 8, deep: 4, high: 4.6, heights: [ [ 1, 2, 3, 3, 4, 3, 2, 1 ], [ 2, 3, 4, 5, 6, 5, 3, 2 ], [ 3, 5, 6, 7, 8, 7, 5, 3 ], [ 4, 6, 7, 9, 9, 8, 6, 4 ] ], bowl: [ 1.75, 2.1 ], much: 1, wild: 0.2 } ): GreenPlace {

	const frame = bones(), glass = bones(), beds: SoilBed[] = [], strands = [], x0 = - across * bay / 2, z0 = deep * bay / 2, levels = ( i: number, j: number ) => i < 0 || j < 0 || i >= across || j >= deep ? 0 : heights[ j ][ i ];
	for ( let j = 0; j < deep; j ++ ) for ( let i = 0; i < across; i ++ ) {

		const n = levels( i, j ), [ a, b, c, d ] = [ x0 + i * bay, x0 + ( i + 1 ) * bay, z0 - j * bay, z0 - ( j + 1 ) * bay ];
		for ( let k = 1; k <= n; k ++ ) frame.floors.push( { as: k === n ? 'roof' : 'floor', corners: [ [ a, c ], [ b, c ], [ b, d ], [ a, d ] ], holes: [], top: k * high, thick: 0.45, way: [ 1, 0, 0 ], of: 'pale slab' } );
		// ( glass a little in from the edge wherever the next bay is lower, a railing on its roof )
		for ( const [ di, dj, p, q, out ] of [ [ 0, - 1, [ a, c ], [ b, c ], [ 0, 0, 1 ] ], [ 1, 0, [ b, c ], [ b, d ], [ 1, 0, 0 ] ], [ - 1, 0, [ a, d ], [ a, c ], [ - 1, 0, 0 ] ] ] as const ) for ( let k = levels( i + di, j + dj ); k < n; k ++ ) { const o = - 1.3, u: Vec = [ p[ 0 ] + out[ 0 ] * o, k * high + 0.02, p[ 1 ] + out[ 2 ] * o ], v: Vec = [ q[ 0 ] + out[ 0 ] * o, k * high + 0.02, q[ 1 ] + out[ 2 ] * o ]; glass.fronts.push( { from: u, to: v, out: [ ...out ], across: after( ...Array.from( { length: 5 }, () => bay / 5 ) ), up: [ 0, 2.9, high - 0.47 ], cells: Array.from( { length: 10 }, ( _, t ) => ( { as: t < 5 && lot( t, i, j + k ) < 0.1 ? 'boards' : 'glass', col: [ t % 5, t % 5 + 1 ] as const, row: [ Math.floor( t / 5 ), Math.floor( t / 5 ) + 1 ] as const } ) ), of: 'curtain' } ); frame.rails.push( { as: 'rail', line: [ [ p[ 0 ], k * high, p[ 1 ] ], [ q[ 0 ], k * high, q[ 1 ] ] ], high: 1.1, of: 'glass' } ); }

	}
	for ( let j = 0; j <= deep; j ++ ) for ( let i = 0; i <= across; i ++ ) {

		// ( a column goes on through the roof it stands under and opens into a bowl for a tree )
		const n = Math.max( levels( i, j ), levels( i - 1, j ), levels( i, j - 1 ), levels( i - 1, j - 1 ) ), x = x0 + i * bay, z = z0 - j * bay, low = Math.min( ...[ levels( i, j ), levels( i - 1, j ), levels( i, j - 1 ), levels( i - 1, j - 1 ) ] ), top = n * high + 1.6 + 2.2 * lot( i, j ), r = br * ( 0.8 + 0.4 * lot( i, j, 2 ) );
		if ( ! n ) continue;
		frame.posts.push( { foot: [ x, 0, z ], head: [ x, top, z ], radius: 0.42, corner: false, of: 'concrete' } );
		if ( j === deep && low ) continue;
		const line = Array.from( { length: 9 }, ( _, k ): Vec => [ x, top - bh + bh * k / 8, z ] ), rib = strand( 'bowl', line, 0.42 );
		rib.radius = line.map( ( _, k ) => 0.42 + ( r - 0.42 ) * ( k / 8 ) ** 1.9 );
		strands.push( rib );
		beds.push( { of: 'bowl bed', ring: Array.from( { length: 14 }, ( _, k ): Corner => [ x + ( r - 0.05 ) * Math.cos( - k / 14 * 6.2832 ), z + ( r - 0.05 ) * Math.sin( - k / 14 * 6.2832 ) ] ), foot: top - 0.5, high: 0.52, soil: 1.4, rim: 0.05, kinds: ( i + j ) % 3 ? 'tree shrub hangs' : 'tree shrub herb hangs' } );

	}
	return { climate: 'mild', parts: [ { by: 'pale frame', house: frame }, { by: 'curtain', house: glass } ], strands, green: [ { on: [ 'pale frame' ], much, wild, beds, adds: [], bare: true, step: 0.55 } ] };

}

// ---- a house whose tenants are trees ( Vienna, 1985 )

export interface TreeTenants { storey: number; blocks: ReadonlyArray<{ wide: number; deep: number; storeys: number; at: number }>; much: number; wild: number }
export function treeTenants( { storey, blocks, much, wild }: TreeTenants = { storey: 3.05, blocks: [ { wide: 9, deep: 12, storeys: 6, at: - 16 }, { wide: 10.5, deep: 12, storeys: 9, at: - 6.2 }, { wide: 11, deep: 12, storeys: 7, at: 4.6 }, { wide: 8.5, deep: 12, storeys: 4, at: 14.4 } ], much: 1, wild: 0.3 } ): GreenPlace {

	const parts: GreenPart[] = [], beds: SoilBed[] = [], strands = [], sets = [], tones = [ 'white', 'blue', 'white', 'yellow', 'coloured', 'white', 'grey', 'blue', 'white', 'yellow' ];
	blocks.forEach( ( { wide, deep, storeys, at }, b ) => {

		const corners = box( wide, deep, [ at, 0 ] ), all: Skeleton[] = [];
		let y = 0;
		for ( let k = 0; k < storeys; k ++ ) {

			// ( no window like the next, none quite in line: every tenant had a brush as long as his arm )
			const high = storey + ( k ? 0 : 0.6 ), n = Math.max( 2, Math.round( wide / 2.7 ) ), row: Opening[] = Array.from( { length: n }, ( _, i ) => { const w = [ 0.8, 1.1, 1.5, 1.3 ][ Math.floor( 4 * lot( i, k, b ) ) ], h = [ 1.2, 1.6, 1.9, 2.1 ][ Math.floor( 4 * lot( i, k, b + 9 ) ) ], foot = k ? 0.75 + 0.35 * lot( i, k, b + 3 ) - ( h > 1.7 ? 0.35 : 0 ) : 0.1; return { at: ( i + 0.5 ) * wide / n + 0.5 * ( lot( i, k, b + 5 ) - 0.5 ), wide: w, foot, head: Math.min( high - 0.3, foot + ( k ? h : 2.6 ) ), across: w > 1.2 ? [ 1, 1 ] : [ 1 ], up: h > 1.7 ? [ 2, 1 ] : [ 1 ], as: k ? 'casement' : i % 2 ? 'door' : 'glass' }; } );
			// ( each flat has its own colour, and more than half of all is white: a field ends between two windows, never over the end of the one below )
			const fields = [ 0 ]; for ( let i = 1; i < n; i ++ ) if ( lot( i, k, b + 40 ) < 0.5 ) fields.push( ( row[ i - 1 ].at + row[ i - 1 ].wide / 2 + row[ i ].at - row[ i ].wide / 2 ) / 2 ); fields.push( wide );
			const split: Corner[] = [ ...fields.slice( 0, - 1 ).map( ( u ): Corner => [ at - wide / 2 + u, deep / 2 ] ), ...corners.slice( 1 ) ], m = fields.length - 1, hue = ( i: number ) => tones[ Math.floor( tones.length * lot( i, k, b + 50 ) ) ], sides = row.filter( ( o ) => o.at < deep - 1 );
			all.push( walledIn( split, y, high, 0.45, { open: [ ...Array.from( { length: m }, ( _, i ) => row.filter( ( o ) => o.at > fields[ i ] && o.at < fields[ i + 1 ] ).map( ( o ) => ( { ...o, at: o.at - fields[ i ] } ) ) ), sides, undefined, sides ], of: split.map( ( _, i ) => hue( i ) ) } ), bones( { floors: [ { as: k === storeys - 1 ? 'roof' : 'floor', corners: insetBy( corners, k === storeys - 1 ? 0.05 : 0.45 ), holes: [], top: y + high, thick: 0.3, way: [ 1, 0, 0 ] } ] } ) );
			// ( a line of tiles that wanders between the flats, up and down as well as along )
			const wave = ( u: number ) => 0.17 * ( lot( Math.round( u ), k, b + 20 ) - 0.5 ) * 2;
			strands.push( strand( 'band', curved( Array.from( { length: 7 }, ( _, i ): Vec => [ at - wide / 2 + wide * i / 6, y + high + wave( i ), deep / 2 + 0.02 ] ), 5 ), 0.055 ) );
			for ( let i = 1; i < m; i ++ ) if ( fields[ i ] > 0 ) { const x = at - wide / 2 + fields[ i ]; strands.push( strand( 'band', curved( [ 0, 0.35, 0.7, 1 ].map( ( t, q ): Vec => [ x + ( q % 3 ? 0.12 * ( lot( i, k, b + 60 + q ) - 0.5 ) : 0 ), y + 0.05 + ( high - 0.1 ) * t, deep / 2 + 0.02 ] ), 4 ), 0.055 ) ); }
			// ( a tree that rents a window )
			const guest = row.findIndex( ( o ) => o.head - o.foot > 1.2 ); if ( k > 0 && k < storeys - 1 && lot( k, b, 31 ) < 0.42 && guest >= 0 ) { const o = row[ guest ], s = sideOf( corners, 0 ); beds.push( sided( s, o.at - o.wide / 2, o.at + o.wide / 2, - 0.3, 0.25, y + o.foot - 0.35, 0.33, { of: 'trough tiled', kinds: 'slim hangs', soil: 0.6, rim: 0.04 } ) ); }
			y += high;

		}
		all.push( walledIn( corners, y, 1.1, 0.25, { of: 'white parapet' } ) );
		beds.push( bed( 'roof garden', at - wide / 2 + 0.3, at + wide / 2 - 0.3, - deep / 2 + 1.6, deep / 2 - 0.3, y, 0.85, { soil: 0.9, rim: 0.02, kinds: 'tree shrub herb hangs wild cover' } ) );
		parts.push( { by: 'coloured flats', house: together( ...all ) } );

	} );
	// ---- two towers for the stairs, each with a gilded bulb
	for ( const [ x, top ] of [ [ - 11.2, 31 ], [ 10, 24.5 ] ] ) {

		const ring = Array.from( { length: 10 }, ( _, k ): Corner => [ x + 1.9 * Math.cos( - k * 0.6283 ), 5.6 + 1.9 * Math.sin( - k * 0.6283 ) ] );
		parts.push( { by: 'white tower', house: walledIn( ring, 0, top, 0.25, { open: ring.map( ( _, i ) => i > 5 && i < 9 ? Array.from( { length: Math.floor( top / 3.1 ) - 1 }, ( _1, k ) => k ).filter( ( k ) => ( k + i ) % 2 ).map( ( k ) => ( { at: 0.58, wide: 0.6, foot: 2 + 3.1 * k, head: 3.1 + 3.1 * k, across: [ 1 ], up: [ 1 ], as: 'glass' } ) ).slice( 0, 1 ) : undefined ) } ) } );
		const line = [ 0, 0.3, 0.8, 1.4, 2, 2.5, 3, 3.5, 4.2, 5 ].map( ( h ): Vec => [ x, top + h, 5.6 ] ), dome = strand( 'gilt', line, 1 );
		dome.radius = [ 1.7, 1.95, 2.25, 2.2, 1.75, 1.15, 0.6, 0.28, 0.1, 0.04 ];
		strands.push( dome );

	}
	for ( let i = 0; i < 6; i ++ ) { const x = - 19 + i * 7.3, dome = strand( i % 2 ? 'glazed blue' : 'glazed red', [ 0, 0.4, 0.7, 1.1, 1.7, 2.2, 2.6, 3 ].map( ( h ): Vec => [ x, h, 7.4 ] ), 0.3 ); dome.radius = [ 0.34, 0.3, 0.44, 0.44, 0.3, 0.26, 0.4, 0.42 ]; strands.push( dome ); }
	sets.push( bones( { floors: [ { as: 'floor', corners: box( 60, 16, [ 0, 14 ] ), holes: [], top: 0, thick: 0.2, way: [ 1, 0, 0 ], of: 'paved' } ] } ) );
	beds.push( bed( 'kerb bed', - 17, - 12, 8.6, 10.4, 0, 0.35, { soil: 1, kinds: 'tree shrub cover' } ), bed( 'kerb bed', - 1, 4.4, 8.8, 10.8, 0, 0.35, { soil: 1, kinds: 'tree herb cover' } ) );
	return { climate: 'mild', parts: [ ...parts, { by: 'pale street', house: together( ...sets ) } ], strands, green: [ { on: [ 'coloured flats' ], much, wild, beds, adds: [], bare: true, step: 0.5 } ] };

}

// ---- a wall that is a meadow ( Madrid, 2007 )

export interface MeadowWall { wide: number; high: number; deep: number; much: number; wild: number }
export function meadowWall( { wide, high, deep, much, wild }: MeadowWall = { wide: 19, high: 24, deep: 9, much: 1, wild: 0.1 } ): GreenPlace {

	const house = blockOf( { corners: box( wide, deep, [ 14, - deep / 2 ] ), thick: 0.4, storeys: Array.from( { length: 7 }, () => ( { high: high / 7 } ) ), roof: { parapet: 0.5 } } );
	// ---- beside it an old power station lifted off its feet, brick below and rusty iron over it
	const bw = 24, x = - 9.6, brick = bones( walledIn( box( bw, 18, [ x, - 8 ] ), 3.6, 9.4, 0.5, { of: 'brick', open: [ Array.from( { length: 5 }, ( _, i ): Opening => ( { at: 2.6 + i * 4.7, wide: 1.8, foot: 2, head: 6.6, across: [ 1 ], up: [ 1 ], as: 'panel', of: 'brick blind' } ) ) ] } ) ), iron = together( walledIn( box( bw, 18, [ x, - 8 ] ), 13, 4.6, 0.3, { of: 'rust' } ), walledIn( box( bw * 0.62, 18, [ x + bw * 0.19, - 8 ] ), 17.6, 3.6, 0.3, { of: 'rust' } ), walledIn( box( bw * 0.28, 18, [ x - bw * 0.36, - 8 ] ), 17.6, 1.5, 0.3, { of: 'rust' } ), bones( { floors: [ { as: 'floor', corners: box( bw - 0.4, 17.6, [ x, - 8 ] ), holes: [], top: 3.9, thick: 0.3, way: [ 1, 0, 0 ], of: 'steel' }, { as: 'roof', corners: box( bw - 0.4, 17.6, [ x, - 8 ] ), holes: [], top: 17.6, thick: 0.3, way: [ 1, 0, 0 ], of: 'rust' } ] } ) ), core = walledIn( box( 7, 9, [ x - 1, - 10 ] ), 0, 3.6, 0.3, { of: 'dark' } );
	const plaza = bones( { floors: [ { as: 'floor', corners: box( 64, 26, [ 0, 13 ] ), holes: [], top: 0.02, thick: 0.2, way: [ 1, 0, 0 ], of: 'plaza' } ] } );
	const felt = oblongFace( [ 14 - wide / 2, 0.25, 0.14 ], [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0.05, wide - 0.05, 0, high - 0.2 ], { on: 'felt', of: 'felt', soil: 0.03, wet: 0.75, meant: true, step: 0.32 } );
	// ( a wet cloth on a south wall in a warm town: more lives there than in the street below )
	return { climate: 'mild warm', parts: [ { by: 'white blind', house }, { by: 'brick', house: brick }, { by: 'rust', house: iron }, { by: 'dark', house: core }, { by: 'plaza', house: plaza } ], nets: [ { face: felt, of: 'felt' } ], waters: [ { ring: box( wide, 1.1, [ 14, 0.75 ] ), top: 0.12, deep: 0.3 } ], green: [ { on: [ 'white blind' ], much, wild, more: [ felt ], adds: [], bare: true, drift: 2.4, close: 1.45, noon: [ - 0.5, 0.75, - 0.35 ], layers: { shrub: 0.55 }, likes: { 'magenta-flower': 0.6, 'great-leaf': 0, 'whip-head': 0.6, 'young-turf': 0.7, 'violet-rosette': 0.5, 'violet-grass': 0.6, zhuyu: 0.6, 'beach-strap': 0.7, weeds: 0.3, litter: 0, 'soft-grass': 1.5, 'plume-grass': 0.6, 'sword-fern': 2 } } ] };

}
