// What is lighter than a tower: trunks of steel, a hall of bamboo, roots led over a ravine, trees grown into the walls
// of a cube, a farm under turf, a house in the crown of a tree, a gallery that a tree sits on, a railway made a garden;
// and two of our own, a street a hundred years on and a dwelling that was grown.
//
// The front looks to z, x goes to the right, the ground is at 0.
import type { PlantPut, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type SoilBed, type Corner, type Ground, type Opening, type Skeleton, type CreptStrand, blockOf, bones, box, lotAt, moved, oblongFace, pitchedOver, sideOf, stepsTo, skeletonsTogether as together, walledIn } from '../../../../packages/render/building.ts';
import { type GreenPart, type GreenPlace, type Netted, type Spread, bed, bow, curved, hoop, plant, strand } from './Place.ts';

const lot = ( a: number, b = 0, c = 0 ) => lotAt( [ a, b, c ], 6 ), TURN = 2 * Math.PI;
const mixed = ( a: Readonly<Vec>, b: Readonly<Vec>, t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
const ground = ( corners: readonly Corner[], of: string, top = 0, thick = 0.2 ): Skeleton => bones( { floors: [ { as: 'floor', corners: [ ...corners ], holes: [], top, thick, way: [ 1, 0, 0 ], of } ] } );
const thick = ( s: CreptStrand, r: ( t: number ) => number ): CreptStrand => ( { ...s, radius: s.line.map( ( _, i ) => r( i / ( s.line.length - 1 ) ) ) } );

// ---- trees of steel and a walk among them ( Singapore, 2012 )

export interface SteelTrees { trees: ReadonlyArray<{ at: Corner; high: number; crown: number }>; walk: { high: number; wide: number }; much: number; wild: number }
export function steelTrees( { trees, walk, much, wild }: SteelTrees = { trees: [ { at: [ - 16, - 4 ], high: 42, crown: 14 }, { at: [ 15, - 9 ], high: 42, crown: 14 }, { at: [ - 1, - 26 ], high: 50, crown: 17 }, { at: [ - 6, 11 ], high: 25, crown: 9.5 }, { at: [ 24, 9 ], high: 30, crown: 11 } ], walk: { high: 22, wide: 1.2 }, much: 1, wild: 0.35 } ): GreenPlace {

	const strands: CreptStrand[] = [], nets: Netted[] = [], core = bones(), deck = bones();
	trees.forEach( ( { at: [ x, z ], high, crown }, t ) => {

		// ( ribs go up round a core of concrete, close in the middle, and open into a dish; each forks twice on the way out )
		const foot = 0.092 * high, waist = 0.055 * high, neck = 0.66, n = Math.round( 14 + high / 4 ), reach = ( u: number ): number => u < neck ? waist + ( foot - waist ) * ( 1 - u / neck ) ** 2.2 : waist + ( crown - waist ) * ( ( u - neck ) / ( 1 - neck ) ) ** 1.75, height = ( u: number ): number => u < neck ? u / neck * high * 0.72 : high * ( 0.72 + 0.28 * Math.sin( ( u - neck ) / ( 1 - neck ) * Math.PI / 2 ) ), at = ( u: number, a: number ): Vec => [ x + reach( u ) * Math.cos( a ), height( u ), z + reach( u ) * Math.sin( a ) ];
		core.posts.push( { foot: [ x, 0, z ], head: [ x, high * 0.76, z ], radius: waist * 0.62, corner: false, of: 'concrete' } );
		for ( let k = 0; k < n; k ++ ) {

			const a = TURN * k / n, part = TURN / n;
			strands.push( strand( 'rib', Array.from( { length: 27 }, ( _, i ) => at( i / 26, a ) ), [ 0.1, 0.05 ] ) );
			for ( const [ from, e ] of [ [ 0.74, 0.5 ], [ 0.84, 0.25 ], [ 0.84, 0.75 ] ] ) strands.push( strand( 'rib', Array.from( { length: 12 }, ( _, i ) => { const v = i / 11, u = from + ( 1 - from ) * v; return at( u, a + part * ( e < 0.5 ? 0 : e > 0.5 ? 0.5 : 0 ) + part * ( e === 0.5 ? 0.5 : 0.25 ) * Math.min( 1, 1.9 * v ) ); } ), [ 0.05, 0.035 ] ) );

		}
		for ( const u of [ 0.02, 0.12, 0.24, 0.36, 0.48, 0.58, 0.68, 0.76, 0.84, 0.92, 1 ] ) strands.push( strand( 'ring', hoop( [ x, height( u ), z ], reach( u ), 2 * n ), u > 0.7 ? 0.045 : 0.06 ) );
		// ( panels full of plants between the ribs, up to where they part )
		for ( let k = 0; k < n; k ++ ) for ( let j = 0; j < 9; j ++ ) {

			if ( j > 6 && lot( k, j, t ) < 0.3 * ( j - 6 ) ) continue;
			const u0 = 0.015 + j * 0.075, u1 = u0 + 0.071, p = at( u0, TURN * ( k + 0.96 ) / n ), q = at( u0, TURN * ( k + 0.04 ) / n ), r = at( u1, TURN * ( k + 0.96 ) / n ), m: Vec = [ q[ 0 ] - p[ 0 ], 0, q[ 2 ] - p[ 2 ] ], l = Math.hypot( ...m ), up: Vec = [ r[ 0 ] - p[ 0 ], r[ 1 ] - p[ 1 ], r[ 2 ] - p[ 2 ] ], h = Math.hypot( ...up );
			nets.push( { of: 'felt', face: oblongFace( [ p[ 0 ], p[ 1 ], p[ 2 ] ], m.map( ( v ) => v / l ) as Vec, up.map( ( v ) => v / h ) as Vec, [ 0, l, 0, h ], { on: 'felt', of: 'felt', soil: 0.06, wet: 0.7, meant: true, step: 0.5 } ) } );

		}

	} );
	// ---- the walk hangs in a bow between two of them
	const [ a, b, c ] = [ trees[ 0 ], trees[ 1 ], trees[ 2 ] ], ends = [ [ a.at[ 0 ] + 0.055 * a.high + 1, a.at[ 1 ] + 1.6 ], [ b.at[ 0 ] - 0.055 * b.high - 1, b.at[ 1 ] + 1.4 ] ], way = curved( [ [ ends[ 0 ][ 0 ] - 5, walk.high, ends[ 0 ][ 1 ] + 3 ], [ ends[ 0 ][ 0 ], walk.high, ends[ 0 ][ 1 ] + 3 ], [ - 1, walk.high, 6 ], [ ends[ 1 ][ 0 ], walk.high, ends[ 1 ][ 1 ] + 3 ], [ ends[ 1 ][ 0 ] + 5, walk.high, ends[ 1 ][ 1 ] + 2 ] ], 7 );
	for ( let i = 1; i < way.length; i ++ ) {

		const [ p, q ] = [ way[ i - 1 ], way[ i ] ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ), s: Corner = [ - ( q[ 2 ] - p[ 2 ] ) / l * walk.wide / 2, ( q[ 0 ] - p[ 0 ] ) / l * walk.wide / 2 ], ring: Corner[] = [ [ p[ 0 ] + s[ 0 ], p[ 2 ] + s[ 1 ] ], [ q[ 0 ] + s[ 0 ], q[ 2 ] + s[ 1 ] ], [ q[ 0 ] - s[ 0 ], q[ 2 ] - s[ 1 ] ], [ p[ 0 ] - s[ 0 ], p[ 2 ] - s[ 1 ] ] ];
		deck.floors.push( { as: 'floor', corners: ring, holes: [], top: walk.high, thick: 0.16, way: [ 1, 0, 0 ], of: 'yellow walk' } );
		deck.rails.push( { as: 'rail', line: [ [ ring[ 0 ][ 0 ], walk.high, ring[ 0 ][ 1 ] ], [ ring[ 1 ][ 0 ], walk.high, ring[ 1 ][ 1 ] ] ], high: 1.25, of: 'yellow' }, { as: 'rail', line: [ [ ring[ 3 ][ 0 ], walk.high, ring[ 3 ][ 1 ] ], [ ring[ 2 ][ 0 ], walk.high, ring[ 2 ][ 1 ] ] ], high: 1.25, of: 'yellow' } );
		if ( i % 3 === 0 ) { const near = Math.hypot( p[ 0 ] - a.at[ 0 ], p[ 2 ] - a.at[ 1 ] ) < Math.hypot( p[ 0 ] - b.at[ 0 ], p[ 2 ] - b.at[ 1 ] ) ? a : b, to: Vec = [ near.at[ 0 ], near.high * 0.7, near.at[ 1 ] ]; for ( const e of [ 0, 3 ] ) strands.push( strand( 'cable', [ [ ring[ e ][ 0 ], walk.high, ring[ e ][ 1 ] ], mixed( [ ring[ e ][ 0 ], walk.high, ring[ e ][ 1 ] ], to, 0.96 ) ], 0.018 ) ); }

	}
	void c;
	const beds: SoilBed[] = trees.map( ( { at: [ x, z ], high } ) => ( { of: 'kerb bed', ring: Array.from( { length: 22 }, ( _, k ): Corner => [ x + 0.17 * high * Math.cos( - TURN * k / 22 ), z + 0.17 * high * Math.sin( - TURN * k / 22 ) ] ), holes: [ Array.from( { length: 16 }, ( _, k ): Corner => [ x + 0.1 * high * Math.cos( - TURN * k / 16 ), z + 0.1 * high * Math.sin( - TURN * k / 16 ) ] ) ], foot: 0, high: 0.35, soil: 1.2, rim: 0.12, kinds: 'lush palm shrub fern cover tree' } ) );
	return { climate: 'warm', parts: [ { by: 'concrete core', house: core }, { by: 'yellow walk', house: deck }, { by: 'plaza', house: ground( box( 90, 80, [ 0, - 4 ] ), 'plaza' ) } ], strands, nets, green: [ { on: [ 'concrete core' ], much, wild, beds, more: nets.map( ( n ) => n.face ), adds: [], bare: true, drift: 2.6, step: 0.5, close: 1.25, likes: { 'cliff-shrub': 0.45, 'sword-fern': 1.8, 'violet-rosette': 1.8, 'beach-strap': 1.5 } } ] };

}

// ---- a hall of bamboo ( Bali, 2021 )

export interface BambooHall { span: number; high: number; long: number; arches: number; much: number; wild: number }
export function bambooHall( { span, high, long, arches, much, wild }: BambooHall = { span: 19, high: 14, long: 30, arches: 5, much: 0.8, wild: 0.5 } ): GreenPlace {

	const strands: CreptStrand[] = [], skins: Spread[] = [], feet = bones(), bay = long / ( arches - 1 ), n = 24;
	/** The arch at a place along the hall: those at the ends lean out. */
	const arch = ( z: number, lift = 0 ): Vec[] => { const e = z / ( long / 2 ); return bow( [ - span / 2, 0.5, - z ], [ span / 2, 0.5, - z ], high * ( 1 - 0.16 * e * e ) + lift, n, 2.15 ).map( ( [ x, y, w ] ): Vec => [ x, y, w - 3.4 * e * Math.abs( e ) * ( y / high ) ** 1.4 ] ); };
	for ( let k = 0; k < arches; k ++ ) {

		// ( a bundle of culms, bent cold and pinned; under its feet concrete that the roots of the ground cannot rot )
		const z = - long / 2 + k * bay, line = arch( z ), off: Corner[] = [ [ 0, 0 ], [ 0.13, 0.06 ], [ - 0.13, 0.06 ], [ 0.07, - 0.12 ], [ - 0.07, - 0.12 ] ];
		for ( const [ a, b ] of off ) strands.push( strand( 'culm', line.map( ( [ x, y, w ], i ): Vec => { const t = i / n, s = Math.sin( Math.PI * t ); return [ x + b * ( t < 0.5 ? - 1 : 1 ) * ( 1 - s ), y + b * s, w + a ]; } ), 0.06 ) );
		for ( const e of [ - 1, 1 ] ) feet.grounds.push( { corners: box( 1.1, 1.1, [ e * span / 2, - z ] ), foot: 0, high: 0.62, in: 0.16, of: 'concrete' } );

	}
	// ---- between two arches a skin that sags along the hall and arches across it: what makes it stiff
	for ( let k = 0; k < arches - 1; k ++ ) {

		const z0 = - long / 2 + k * bay, m = 10, rows = Array.from( { length: m + 1 }, ( _, i ) => arch( z0 + bay * i / m ).map( ( [ x, y, w ] ): Vec => { const s = Math.sin( Math.PI * i / m ), u = y / high; return [ x * ( 1 - 0.13 * s * ( 1 - u * 0.6 ) ), y - 1.9 * s * u ** 1.5, w ]; } ) );
		skins.push( { of: 'shingle', net: rows.map( ( r ) => r.map( ( [ x, y, w ] ): Vec => [ x * 1.012, y + 0.14, w ] ) ), but: ( _i, j ) => j < 3 || j >= n - 3 } );
		for ( let j = 1; j < n; j ++ ) strands.push( strand( 'culm', curved( rows.filter( ( _, i ) => i % 2 === 0 ).map( ( r ) => r[ j ] ), 2 ), 0.03 ) );
		for ( let i = 1; i < m; i ++ ) strands.push( strand( 'culm', rows[ i ], 0.034 ) );

	}
	const court = ground( box( span - 4.5, long - 2, [ 0, 0 ] ), 'wood floor', 0.12, 0.12 ), yard = ground( box( 70, 80 ), 'garden lawn', 0, 0.3 );
	return { climate: 'warm', parts: [ { by: 'concrete feet', house: feet }, { by: 'wood court', house: court }, { by: 'turf', house: yard } ], strands, skins, green: [ { on: [ 'turf' ], much, wild, adds: [], around: 0, kinds: 'young-turf soft-grass sword-fern', likes: { 'young-turf': 3, 'sword-fern': 0.15 }, step: 0.5, only: ( p ) => ( Math.abs( p[ 0 ] ) > span / 2 - 0.6 || Math.abs( p[ 2 ] ) > long / 2 + 3 ) && Math.hypot( p[ 0 ], p[ 2 ] ) < 27 && ( Math.abs( p[ 0 ] - 0.18 * ( p[ 2 ] - long / 2 ) ) > 1.1 || p[ 2 ] < 0 ) } ], set: [ [ - 21, - 13, 1.5 ], [ - 18, 9, 1.2 ], [ 19, - 15, 1.7 ], [ 21, 4, 1.25 ], [ - 6, - 25, 1.6 ], [ 9, - 27, 1.8 ] ].map( ( [ x, z, s ], i ) => plant( i % 2 ? 'little-fig' : 'feather-palm', [ x, 0, z ], s * ( i % 2 ? 1.2 : 1.9 ), i, 1 + i % 3 ) ) };

}

// ---- roots led over a ravine, two bridges one above the other ( Meghalaya )

export interface RootBridges { spans: readonly [ number, number ]; highs: readonly [ number, number ]; wide: number; much: number; wild: number }
export function rootBridges( { spans: [ lower, upper ], highs: [ h0, h1 ], wide, much, wild }: RootBridges = { spans: [ 18, 24 ], highs: [ 2.6, 6.6 ], wide: 1.5, much: 1, wild: 1 } ): GreenPlace {

	const settled: PlantPut[] = [], strands: CreptStrand[] = [], skins: Spread[] = [], rocks: Ground[] = [], banks = bones(), stones = bones();
	// ---- the ravine: two banks in steps of earth between boulders, more of them in the stream
	for ( const e of [ - 1, 1 ] ) {

		const net: Vec[][] = [];
		for ( let k = 0; k < 5; k ++ ) { const x0 = e * ( lower / 2 - 1.2 + k * 1.25 ), n = 9, line = Array.from( { length: n }, ( _, i ): Corner => [ x0 + e * 1.1 * ( lot( i, k, e + 3 ) - 0.5 ), 12 - 34 * i / ( n - 1 ) ] ), far: Corner[] = [ [ e * 26, - 22 ], [ e * 26, 12 ] ]; rocks.push( { corners: e > 0 ? [ ...line, ...far ].reverse() : [ ...line, ...far ], foot: k * 1.5 - 0.6, high: 1.5, in: 0.35, of: 'garden' } ); net.push( ...[ [ 0, - 0.6 ], [ 0.35, 0.9 ] ].map( ( [ o, y ] ) => line.map( ( [ x, z ] ): Vec => [ x + e * o, k * 1.5 + y, z ] ) ) ); }
		// ( one skin of earth over all of them, which rounds the steps the plants stand on )
		skins.push( { of: 'bank', net: [ ...net, ...[ 14, 22 ].map( ( x, i ) => net[ 9 ].map( ( [ , y, z ] ): Vec => [ e * ( lower / 2 + x ), y + 1.2 * i, z ] ) ) ] } );

	}
	for ( let i = 0; i < 70; i ++ ) { const x = ( lot( i, 1 ) - 0.5 ) * ( lower + 1.6 ), z = 11 - 30 * lot( i, 2 ), r = 0.25 + 1.3 * lot( i, 3 ) ** 2; strands.push( { of: 'boulder', line: [ [ x, - 0.45 + 0.42 * r, z ], [ x + Math.cos( 6 * lot( i, 4 ) ), - 0.45 + 0.42 * r + 0.25 * ( lot( i, 5 ) - 0.5 ), z + Math.sin( 6 * lot( i, 4 ) ) ] ], out: [], radius: [ r ] } ); }
	// ( and along every step of the banks, where the water has laid them bare )
	for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < 4; k ++ ) for ( let i = 0; i < 17; i ++ ) { if ( lot( i, k, e + 5 ) > 0.95 - 0.13 * k ) continue; const x = e * ( lower / 2 - 1.2 + k * 1.25 - 0.1 + 0.5 * lot( i, k, e + 6 ) ), z = 11.5 - 1.9 * ( i + 0.7 * lot( i, k, e + 7 ) ), r = 0.45 + 0.75 * lot( i, k, e + 8 ), a = 6 * lot( i, k, e + 9 ); strands.push( { of: 'boulder', line: [ [ x, k * 1.5 - 0.35 + 0.8 * lot( i, k, e + 10 ), z ], [ x + Math.cos( a ), k * 1.5 - 0.35 + 0.8 * lot( i, k, e + 10 ), z + Math.sin( a ) ] ], out: [], radius: [ r ] } ); }
	banks.grounds.push( ...rocks );
	// ---- a deck, two rails and what ties them, each of many roots that hold to one another
	const deck = ( span: number, y: number, z: number, sag: number, seed: number ): void => {

		const base = ( t: number ): Vec => [ - span / 2 - 1.6 + ( span + 3.2 ) * t, y - sag * 4 * t * ( 1 - t ) + 0.9 * ( 2 * t - 1 ) ** 4, z + 0.45 * Math.sin( 2.4 * t + seed ) ], run = ( side: number, up: number, r: number, k: number, swing = 0.12 ): void => { const line = Array.from( { length: 15 }, ( _, i ): Vec => { const t = i / 14, p = base( t ), l = ( j: number ) => lot( i, k, j + seed ) - 0.5; return [ p[ 0 ], p[ 1 ] + up + swing * l( 1 ), p[ 2 ] + side + 1.6 * swing * l( 2 ) ]; } ); strands.push( thick( strand( 'mossy root', curved( line, 4 ), r ), ( t ) => r * ( 0.8 + 0.5 * Math.abs( 2 * t - 1 ) + 0.25 * Math.sin( 9 * t + k ) ) ) ); };
		for ( let k = 0; k < 15; k ++ ) run( ( k / 14 - 0.5 ) * wide, - 0.05 - 0.16 * lot( k, 7 ), 0.045 + 0.05 * lot( k, 8 ), k );
		for ( const e of [ - 1, 1 ] ) { for ( let k = 0; k < 4; k ++ ) run( e * ( wide / 2 + 0.16 ), 0.85 + 0.09 * k, 0.03 + 0.045 * lot( k, 9, e + 2 ), 20 + k + 5 * e ); run( e * ( wide / 2 + 0.12 ), 0.42, 0.035, 40 + e ); }
		for ( let k = 0; k < span * 3; k ++ ) for ( const e of [ - 1, 1 ] ) { const t = ( k + lot( k, 3, e + 4 ) ) / ( span * 3 ), p = base( t ), q = base( Math.min( 1, Math.max( 0, t + 0.06 * ( lot( k, 5, e + 4 ) - 0.5 ) ) ) ); strands.push( strand( 'mossy root', curved( [ [ p[ 0 ], p[ 1 ] - 0.12, p[ 2 ] + e * wide / 2 * 0.7 ], [ p[ 0 ], p[ 1 ] + 0.25, p[ 2 ] + e * ( wide / 2 + 0.2 ) ], [ q[ 0 ], q[ 1 ] + 0.98, q[ 2 ] + e * ( wide / 2 + 0.17 ) ] ], 4 ), 0.011 + 0.018 * lot( k, 6 ) ) ); }
		for ( let k = 0; k < span * 2; k ++ ) { const t = ( k + 0.5 ) / ( span * 2 ), p = base( t ); strands.push( strand( 'mossy root', curved( [ [ p[ 0 ] - 0.2, p[ 1 ] - 0.1, p[ 2 ] - wide / 2 ], [ p[ 0 ] + 0.2 * lot( k, 1 ), p[ 1 ] + 0.02, p[ 2 ] ], [ p[ 0 ] + 0.2, p[ 1 ] - 0.08, p[ 2 ] + wide / 2 ] ], 4 ), 0.02 + 0.02 * lot( k, 2 ) ) ); if ( k % 2 ) stones.floors.push( { as: 'floor', corners: box( 0.52, wide * 0.62, [ p[ 0 ], p[ 2 ] + 0.1 * ( lot( k, 11 ) - 0.5 ) ] ), holes: [], top: p[ 1 ] + 0.07, thick: 0.08, way: [ 1, 0, 0 ], of: 'rock flag' } ); }
		// ( rootlets that hang from it into the damp air, and what has settled on it in two hundred years )
		for ( let k = 0; k < span * 7; k ++ ) { const p = base( lot( k, 21, seed ) ), o = ( lot( k, 22, seed ) - 0.5 ) * wide, l = 0.2 + 1.2 * lot( k, 23, seed ) ** 2.5, sway = ( j: number ) => 0.16 * ( lot( k, j, seed ) - 0.5 ); strands.push( strand( 'mossy root', curved( [ [ p[ 0 ], p[ 1 ] - 0.08, p[ 2 ] + o ], [ p[ 0 ] + sway( 24 ), p[ 1 ] - 0.1 - 0.5 * l, p[ 2 ] + o + sway( 25 ) ], [ p[ 0 ] + 2 * sway( 24 ), p[ 1 ] - 0.1 - l, p[ 2 ] + o + 2 * sway( 25 ) ] ], 3 ), [ 0.011, 0.003 ] ) ); }
		for ( let k = 0; k < span * 9; k ++ ) {

			const t = lot( k, 31, seed ), p = base( t ), e = lot( k, 32, seed ) < 0.5 ? - 1 : 1, q = lot( k, 33, seed ), high = lot( k, 34, seed ) < 0.4, y = p[ 1 ] + ( high ? 1.08 : 0 ), z = p[ 2 ] + e * ( wide / 2 + ( high ? 0.18 : 0.1 ) ), size = 0.6 + 0.5 * lot( k, 35, seed );
			settled.push( q < 0.5 ? plant( 'creeping-leaf', [ p[ 0 ], y + 0.03, z ], 1.5 * size, 6 * q, k ) : q < 0.72 && ! high ? plant( 'sword-fern', [ p[ 0 ], y, z ], 0.6 * size, 60 * q, k, [ 0, 0.7 * e ] ) : q < 0.86 ? plant( 'trailing-vine', [ p[ 0 ], y - 0.02, z ], size, e * Math.PI / 2, k ) : plant( 'leafy-moss', [ p[ 0 ], y + 0.03, z ], 4 * size, 6 * q, k ) );

		}

	};
	deck( lower, h0, 2.2, 0.7, 1 );
	deck( upper, h1, - 3.4, 1, 2 );
	// ---- the two figs they come from, on their banks; their roots go down over the rock as well
	const figs: Array<readonly [ number, number, number, number ]> = [ [ - lower / 2 - 3.4, 5.3, - 0.6, 3.2 ], [ lower / 2 + 4.6, 6.7, - 2.4, 2.9 ] ];
	figs.forEach( ( [ x, y, z ], k ) => { for ( let i = 0; i < 26; i ++ ) { const a = TURN * i / 26 + lot( i, k ), r = 1.2 + 2.8 * lot( i, k, 1 ), e = x < 0 ? 1 : - 1, down = Math.cos( a ) * e > 0.1 ? 2.2 + 4 * lot( i, k, 2 ) : 0.5, h = 1 + 2 * lot( i, k, 3 ); strands.push( thick( strand( 'root', curved( [ [ x + 0.25 * Math.cos( a ), y + h, z + 0.25 * Math.sin( a ) ], [ x + 0.6 * Math.cos( a ), y + 0.35 * h, z + 0.6 * Math.sin( a ) ], [ x + 0.6 * r * Math.cos( a ), y - 0.15 * down, z + 0.6 * r * Math.sin( a ) ], [ x + r * Math.cos( a + 0.3 ), y - down, z + r * Math.sin( a + 0.3 ) ] ], 5 ), 0.1 ), ( t ) => 0.17 * ( 1 - 0.7 * t ) ) ); } for ( let i = 0; i < 9; i ++ ) { const a = TURN * i / 9, to: Vec = [ x + 0.2 * Math.cos( a ), y + 5.5, z + 0.2 * Math.sin( a ) ]; strands.push( thick( strand( 'root', curved( [ [ x + 0.7 * Math.cos( a ), y - 0.3, z + 0.7 * Math.sin( a ) ], [ x + 0.42 * Math.cos( a + 0.5 ), y + 1.6, z + 0.42 * Math.sin( a + 0.5 ) ], [ x + 0.3 * Math.cos( a + 1 ), y + 3.6, z + 0.3 * Math.sin( a + 1 ) ], to ], 5 ), 0.2 ), ( t ) => 0.28 - 0.12 * t ) ); } } );
	return { climate: 'warm', parts: [ { by: 'garden', house: banks }, { by: 'rock flags', house: stones } ], strands, skins, waters: [ { ring: box( lower + 2, 34, [ 0, - 5 ] ), top: - 0.12, deep: 0.5 } ], set: [ ...settled, ...figs.map( ( [ x, y, z, s ], k ) => plant( 'little-fig', [ x, y + 0.5, z ], s, k, 1 + k, [ x < 0 ? 0.16 : - 0.16, 0.05 ] ) ), plant( 'canopy-tree', [ - 19, 7, - 14 ], 0.9, 1 ), plant( 'canopy-tree', [ 17, 7, - 19 ], 1, 2 ), plant( 'laurel-tree', [ 21, 7, 0 ], 0.8, 3 ) ], green: [ { on: [ 'garden' ], much, wild, adds: [], around: 0, base: - 0.4, step: 0.5, climbs: [ [ - lower / 2 - 2, 3, 6 ], [ lower / 2 + 2, 3, 5 ] ], stranglers: [], only: ( p ) => p[ 1 ] > 0.4 && Math.abs( p[ 0 ] ) < 17 } ] };

}

// ---- trees grown into the walls of a cube ( Nagold, 2012 )

export interface TreeCube { side: number; levels: number; much: number; wild: number }
export function treeCube( { side, levels, much, wild }: TreeCube = { side: 10, levels: 3, much: 1, wild: 0.45 } ): GreenPlace {

	const frame = bones(), strands: CreptStrand[] = [], beds: SoilBed[] = [], high = side / levels, posts = 5, half = side / 2, corners = box( side - 1.2, side - 1.2 ), court = box( side - 5.2, side - 5.2 );
	for ( let i = 0; i < posts; i ++ ) for ( let j = 0; j < posts; j ++ ) if ( i % ( posts - 1 ) === 0 || j % ( posts - 1 ) === 0 ) { const x = - half + 0.6 + ( side - 1.2 ) * i / ( posts - 1 ), z = - half + 0.6 + ( side - 1.2 ) * j / ( posts - 1 ); frame.posts.push( { foot: [ x, 0, z ], head: [ x, side + 0.6, z ], radius: 0.045, corner: false, of: 'steel' } ); }
	for ( let k = 1; k < levels; k ++ ) { const y = k * high; frame.floors.push( { as: 'floor', corners, holes: [ court ], top: y, thick: 0.1, way: [ 1, 0, 0 ], of: 'steel grille' } ); for ( const ring of [ corners, court ] ) frame.rails.push( { as: 'rail', line: [ ...ring, ring[ 0 ] ].map( ( [ x, z ] ): Vec => [ x, y, z ] ), high: 1.05, of: 'steel' } ); }
	for ( let k = 0; k <= levels; k ++ ) corners.forEach( ( [ x, z ], i ) => { const [ u, v ] = corners[ ( i + 1 ) % 4 ]; frame.bars.push( { as: 'beam', from: [ x, k * high + ( k ? - 0.12 : 0.1 ), z ], to: [ u, k * high + ( k ? - 0.12 : 0.1 ), v ], high: 0.16, wide: 0.08, of: 'steel' } ); } );
	for ( let k = 0; k < levels - 1; k ++ ) { const e = k % 2 ? 1 : - 1; frame.flights.push( { from: [ e * 1.9, k * high, - 1.6 * e ], to: [ - e * 2.2, ( k + 1 ) * high, - 1.6 * e ], wide: 1.1, count: 19, open: true, of: 'steel' } ); }
	// ---- the trees: six rows of them, one over another, each stem led across the next; where they cross they are bolted and grow into one
	for ( let side4 = 0; side4 < 4; side4 ++ ) for ( let row = 0; row < 6; row ++ ) {

		const s = sideOf( box( side - 0.5, side - 0.5 ), side4 ), y = row * side / 6, n = Math.round( side / 0.46 );
if ( row ) for ( let q = 0; q < 8; q ++ ) { const m = ( q + ( row % 2 ? 0.28 : 0.72 ) ) * s.long / 8, c = Math.max( 0.4, Math.min( s.long - 0.4, m ) ); beds.push( { of: 'trough concrete', ring: [ s.flat( c - 0.37, 0.3 ), s.flat( c + 0.37, 0.3 ), s.flat( c + 0.37, - 0.12 ), s.flat( c - 0.37, - 0.12 ) ], foot: y - 0.06, high: 0.4, soil: 0.36, rim: 0.02, kinds: 'round-leaf' } ); } else beds.push( { of: 'trough concrete', ring: [ s.flat( 0, 0.2 ), s.flat( s.long, 0.2 ), s.flat( s.long, - 0.24 ), s.flat( 0, - 0.24 ) ], foot: 0, high: 0.46, soil: 0.4, rim: 0.05, kinds: 'fern cover' } );
		for ( let k = 0; k < n; k ++ ) { if ( row === 0 && side4 === 0 && Math.abs( k - n / 2 ) < 2.2 ) continue; const a = ( k + 0.5 ) * s.long / n, e = ( k + row ) % 2 ? 1 : - 1, off = 0.06 * e, tall = side / 6 * ( row === 5 ? 1.5 : 2.05 ), swing = s.long / n * 0.95; strands.push( thick( strand( 'trunk', curved( [ s.put( a, off, y + 0.2 ), s.put( Math.max( 0.05, Math.min( s.long - 0.05, a + e * swing * 0.5 ) ), 0, y + tall * 0.34 ), s.put( Math.max( 0.05, Math.min( s.long - 0.05, a + e * swing ) ), - off, y + tall * 0.67 ), s.put( Math.max( 0.05, Math.min( s.long - 0.05, a + e * swing * 1.2 ) ), 0, y + tall ) ], 4 ), 0.03 ), ( t ) => ( 0.034 - 0.02 * t ) * ( 0.8 + 0.5 * lot( k, row, side4 ) ) ) ); }

	}
	// ( their leaves: shoots at every height, close against the wall; the highest stand up over it )
	const set = Array.from( { length: 4 * 190 }, ( _, i ) => { const s = sideOf( box( side - 0.3, side - 0.3 ), i % 4 ), a = s.long * lot( i, 1 ), up = side * ( 0.06 + 0.92 * lot( i, 2 ) ), p = s.put( a, 0.04 + 0.16 * lot( i, 6 ), up - 0.3 ), lean = 0.1 + 0.4 * lot( i, 7 ); return plant( i % 5 < 2 ? 'elder' : 'slender-tree', p, i % 5 < 2 ? 0.26 + 0.2 * lot( i, 3 ) : 0.15 + 0.14 * lot( i, 3 ), 6 * lot( i, 4 ), 1 + i % 3, [ s.out[ 0 ] * lean, s.out[ 2 ] * lean ] ); } ).filter( ( p ) => ! ( p.at[ 2 ] > half - 0.3 && Math.abs( p.at[ 0 ] ) < 1.2 && p.at[ 1 ] < 2.3 ) );
	return { climate: 'mild', parts: [ { by: 'steel cube', house: frame }, { by: 'pale yard', house: ground( box( 40, 40 ), 'pale' ) } ], strands, set, green: [ { on: [ 'steel cube' ], much, wild, beds, adds: [], bare: true } ] };

}

// ---- a farm under turf ( Iceland )

export interface TurfFarm { gables: ReadonlyArray<{ wide: number; deep: number; eave: number; door?: boolean }>; wall: number; pitch: number; much: number; wild: number }
export function turfFarm( { gables, wall, pitch, much, wild }: TurfFarm = { gables: [ { wide: 3.7, deep: 7, eave: 1.75 }, { wide: 4.1, deep: 9, eave: 1.9 }, { wide: 3.4, deep: 10, eave: 1.8, door: true }, { wide: 4.1, deep: 9, eave: 1.9 }, { wide: 3.6, deep: 7, eave: 1.7 }, { wide: 3, deep: 6, eave: 1.45 } ], wall: 1.5, pitch: 1.18, much: 1, wild: 0.6 } ): GreenPlace {

	const houses: Skeleton[] = [], walls = bones();
	let x = - ( gables.reduce( ( t, g ) => t + g.wide, 0 ) + wall * ( gables.length + 1 ) ) / 2;
	gables.forEach( ( { wide, deep, eave, door }, i ) => {

		// ( between two rooms a wall as thick as a man is long, of turf laid in herringbone, a little stone at its foot )
		const lay = ( x0: number, to: number, y: number ): void => { walls.grounds.push( { corners: [ [ x0, - 0.35 ], [ x0 + wall, - 0.35 ], [ x0 + wall, - to ], [ x0, - to ] ], foot: 0, high: y, in: 0.14, of: 'turf wall' } ); };
		lay( x, deep, eave + 0.15 );
		const a = x + wall, mid = a + wide / 2, corners: Corner[] = [ [ a + wide, 0 ], [ a + wide, - deep ], [ a, - deep ], [ a, 0 ] ], roof = pitchedOver( { corners, foot: eave, pitch, eave: wall * 0.42, over: 0.05, thick: 0.42, rafter: 0.1 } ), peak = wide / 2 * pitch, front: Opening[] = door ? [ { at: wide / 2, wide: 0.95, foot: 0.12, head: 1.95, across: [ 1 ], up: [ 1 ], as: 'door' }, ] : [ { at: wide / 2 - 0.62, wide: 0.62, foot: 0.85, head: 1.65, across: [ 1, 1 ], up: [ 1, 1 ], as: 'casement' }, { at: wide / 2 + 0.62, wide: 0.62, foot: 0.85, head: 1.65, across: [ 1, 1 ], up: [ 1, 1 ], as: 'casement' } ];
		for ( const r of roof.roofs ) r.of = 'turf';
		const gable = walledIn( [ [ a, 0 ], [ a + wide, 0 ], [ a + wide, - 0.1 ], [ a, - 0.1 ] ], 0, eave, 0.1, { none: [ 1, 2, 3 ], of: 'white board', open: [ front ] } );
		gable.walls[ 0 ].head = [ [ 0, eave ], [ wide / 2, eave + peak - 0.05 ], [ wide, eave ] ];
		gable.walls[ 0 ].holes = [ ...gable.walls[ 0 ].holes ?? [], { at: wide / 2, wide: 0.5, foot: eave + 0.35, head: eave + 0.95 } ];
		houses.push( roof, gable, bones( { bars: [ - 1, 1 ].map( ( e ): Bar => ( { as: 'strut', from: [ mid + e * ( wide / 2 + 0.3 ), eave - 0.3 * pitch + 0.1, 0.08 ], to: [ mid, eave + peak + 0.1, 0.08 ], high: 0.24, wide: 0.05, of: 'ochre verge' } ) ) } ) );
		if ( i % 2 ) houses.push( bones( { posts: [ { foot: [ mid, eave + peak * 0.8, - deep * 0.6 ], head: [ mid, eave + peak + 0.95, - deep * 0.6 ], radius: 0.16, corner: false, of: 'dark' } ] } ) );
		x = a + wide;
		if ( i === gables.length - 1 ) lay( x, deep, eave + 0.1 );

	} );
	const field = ground( box( 90, 90 ), 'garden', - 0.02, 0.3 );
	return { climate: 'cold', parts: [ { by: 'wood', house: together( ...houses ) }, { by: 'turf', house: walls }, { by: 'garden', house: field } ], green: [ { on: [ 'wood', 'turf' ], much, wild: 0.6 * wild, adds: [], around: 0, kinds: 'young-turf meadow-grass cushion-moss feather-moss weeds', likes: { 'meadow-grass': 6 }, climbs: [], stranglers: [], step: 0.22, close: 2, only: ( p, out, of ) => of === 'turf' || of === 'turf wall' && ( out[ 1 ] > 0.8 || lot( ...p ) < 0.12 ) }, { on: [ 'garden' ], much, wild: 0.2, adds: [], around: 0, step: 0.5, kinds: 'turf', only: ( p ) => p[ 2 ] > 0.5 && Math.abs( p[ 0 ] ) < 22 && p[ 2 ] < 17 && Math.abs( p[ 0 ] - 0.2 - 0.6 * Math.sin( p[ 2 ] * 0.3 ) ) > 0.7 } ] };

}

// ---- a house in the crown of a tree ( Papua )

export interface CrownHouse { high: number; plan: readonly [ number, number ]; much: number; wild: number }
export function crownHouse( { high, plan: [ w, d ], much, wild }: CrownHouse = { high: 7.4, plan: [ 11.4, 6.4 ], much: 0.9, wild: 1 } ): GreenPlace {

	const s = bones(), strands: CreptStrand[] = [], y = high, j = ( i: number, k: number, by: number ) => by * ( lot( i, k ) - 0.5 );
	// ( a few trees with their heads cut off carry it, poles of all lengths help; nobody measured them )
	for ( const [ i, [ x, z, r ] ] of ( [ [ - 0.14, 0.1, 0.24 ], [ - 0.02, - 0.24, 0.2 ], [ 0.3, 0.06, 0.17 ] ] as const ).entries() ) {

		strands.push( thick( strand( 'trunk', curved( [ [ x * w + j( i, 1, 1.2 ), - 0.3, z * d + j( i, 2, 1.2 ) ], [ x * w + j( i, 3, 0.5 ), 0.35 * y, z * d ], [ x * w, 0.7 * y, z * d + j( i, 4, 0.4 ) ], [ x * w, y + 0.2, z * d ] ], 6 ), r ), ( t ) => r * ( 1.25 - 0.5 * t + 0.7 * Math.max( 0, 0.12 - t ) / 0.12 ) ) );
		for ( let k = 0; k < 4; k ++ ) { const a = TURN * k / 4 + i; strands.push( strand( 'trunk', curved( [ [ x * w, 0.68 * y, z * d ], [ x * w + 0.6 * Math.cos( a ), 0.84 * y, z * d + 0.6 * Math.sin( a ) ], [ x * w + 1.6 * Math.cos( a ), y - 0.2, z * d + 1.5 * Math.sin( a ) ] ], 5 ), [ 0.45 * r, 0.25 * r ] ) ); }

	}
	for ( let i = 0; i < 26; i ++ ) { const x = w * ( - 0.46 + 0.92 * ( i % 9 ) / 8 ) + j( i, 5, 0.6 ), z = d * [ 0.46, - 0.46, 0.12 ][ Math.floor( i / 9 ) ] + j( i, 6, 0.4 ); strands.push( strand( 'pole', curved( [ [ x + j( i, 7, 1.9 ), - 0.2, z + j( i, 8, 1.7 ) ], [ x + j( i, 9, 0.7 ), y * 0.5, z + j( i, 10, 0.7 ) ], [ x, y - 0.06, z ] ], 6 ), [ 0.05 + 0.03 * lot( i, 11 ), 0.045 ] ) ); }
	// ( and some lashed across from pole to pole )
	for ( let i = 0; i < 6; i ++ ) { const e = i % 2 ? 1 : - 1, h = y * ( 0.32 + 0.09 * i ), z = d * ( i < 3 ? 0.44 : - 0.4 ); strands.push( strand( 'pole', [ [ - w * ( 0.42 - 0.07 * i ), h + 0.12 * e, z ], [ j( i, 12, 2 ), h, z ], [ w * ( 0.2 + 0.04 * i ), h - 0.12 * e, z ] ], 0.032 ) ); }
	// ( the floor lies on poles that nobody sawed off )
	for ( let k = 0; k < 7; k ++ ) { const z = - d * 0.47 + k * d * 0.157; strands.push( strand( 'pole', [ [ - w / 2 - 0.3 - 0.8 * lot( k, 13 ), y - 0.15 + j( k, 14, 0.08 ), z ], [ 0, y - 0.17, z + j( k, 15, 0.2 ) ], [ w / 2 + 0.2 + 0.9 * lot( k, 16 ), y - 0.15 + j( k, 17, 0.08 ), z + j( k, 18, 0.2 ) ] ], 0.055 ) ); }
	for ( let k = 0; k < 24; k ++ ) { const x = - w / 2 + ( k + 0.5 ) * w / 24; strands.push( strand( 'pole', [ [ x + j( k, 19, 0.2 ), y - 0.09, - d / 2 - 0.15 - 0.5 * lot( k, 20 ) ], [ x + j( k, 21, 0.2 ), y - 0.09, d / 2 + 0.15 + 0.55 * lot( k, 22 ) ] ], 0.03 ) ); }
	s.floors.push( { as: 'floor', corners: box( w, d ), holes: [], top: y, thick: 0.05, way: [ 0, 0, 1 ], of: 'bark floor' } );
	// ( two rooms under a roof each, the smaller one lower, and between them the place where one comes up; walls a child can look over, and a thatch that nobody cut hangs far over them )
	const gap = 0.115 * w, g0 = 0.1 * w, rooms = [ { a: - w / 2 + 0.1, b: g0, c: d / 2 - 0.12, low: 1.35, pitch: 0.62 }, { a: g0 + gap, b: w / 2 - 0.1, c: d / 2 - 0.55, low: 1.15, pitch: 0.5 } ], roofs: Skeleton[] = [], walls: Skeleton[] = [], pole = ( line: Vec[], r = 0.024 ) => strands.push( strand( 'pole', line, r ) );
	rooms.forEach( ( { a, b, c, low, pitch }, n ) => {

		const ring: Corner[] = [ [ a, c ], [ b, c ], [ b, - c ], [ a, - c ] ], wall = walledIn( ring, y, low, 0.04, { of: 'bark wall', open: n ? [ undefined, [ { at: c, wide: 1.5, foot: 0.75, head: 1.1, across: [ 1 ], up: [ 1 ], as: 'open' } ], undefined, [ { at: c, wide: 0.8, foot: 0.03, head: 1.1, across: [ 1 ], up: [ 1 ], as: 'open' } ] ] : [ [ { at: 0.19 * ( b - a ), wide: 0.3 * ( b - a ), foot: 0.62, head: 1.3, across: [ 1, 1, 1 ], up: [ 1 ], as: 'open' } ], [ { at: c - 0.4, wide: 0.9, foot: 0.03, head: 1.32, across: [ 1 ], up: [ 1 ], as: 'open' } ] ] } );
		// ( the main ridge runs along the house, the other across it )
		if ( n === 0 ) for ( const k of [ 1, 3 ] ) wall.walls[ k ].head = [ [ 0, low ], [ c, low + c * pitch - 0.06 ], [ 2 * c, low ] ];
		walls.push( wall );
		roofs.push( pitchedOver( { corners: [ [ a - ( n ? 0 : 0.2 ), c ], [ b, c ], [ b, - c ], [ a - ( n ? 0 : 0.2 ), - c ] ], foot: y + low, pitch, eave: n ? 0.55 : 0.95, over: n ? 0.4 : 0.6, thick: 0.3, rafter: 0.07 } ) );
		// ( round wood lashed on from outside holds the bark )
		for ( let k = 0; k < 4; k ++ ) { const [ p, q ] = [ ring[ k ], ring[ ( k + 1 ) % 4 ] ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), u: Corner = [ ( q[ 0 ] - p[ 0 ] ) / l, ( q[ 1 ] - p[ 1 ] ) / l ], at = ( t: number, h: number, off = 0.05 ): Vec => [ p[ 0 ] + t * u[ 0 ] - off * u[ 1 ], h, p[ 1 ] + t * u[ 1 ] + off * u[ 0 ] ];
			for ( let h = 0; h < 3; h ++ ) pole( [ at( - 0.25 - 0.3 * lot( k, h, n ), y + 0.12 + 0.5 * h ), at( l / 2, y + 0.12 + 0.5 * h + j( h, k, 0.06 ) ), at( l + 0.2 + 0.4 * lot( h, k, n ), y + 0.12 + 0.5 * h ) ], 0.022 );
			for ( let t = 0.1; t < l; t += 0.62 + 0.2 * lot( k, Math.round( 9 * t ), n ) ) pole( [ at( t, y - 0.3 - 0.3 * lot( k, Math.round( 7 * t ) ), 0.08 ), at( t + 0.03, y + low, 0.075 ) ], 0.018 );

		}

	} );
	// ( along the ridge a pole that stands out at both ends, and the rafters' own ends over it )
	const { a, b, c, low, pitch } = rooms[ 0 ], top = y + low + c * pitch;
	pole( [ [ a - 1, top + 0.02, 0 ], [ 0.5 * ( a + b ), top - 0.04, 0.04 ], [ b + 1.1, top + 0.08, 0 ] ], 0.055 );
	for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < 3; k ++ ) pole( [ [ a - 0.7 - 0.4 * lot( k, 30, e + 1 ), top + 0.3 - 0.32 * k, e * ( 0.12 + 0.52 * k ) ], [ b + 0.6 + 0.7 * lot( k, 31, e + 1 ), top + 0.34 - 0.32 * k, e * ( 0.12 + 0.52 * k ) ] ], 0.024 );
	for ( const [ x, z ] of [ [ b, c ], [ b, - c ], [ a, c ], [ a, - c ] ] ) pole( [ [ x, y - 0.4, z ], [ x + 0.03, y + low + 0.1, z ] ], 0.045 );
	for ( const x of [ a + 0.1, b ] ) pole( [ [ x, y - 0.1, 0 ], [ x - 0.03, top, 0 ] ], 0.05 );
	// ( the way up: a stem with a rung across it at every step, one more beside it to hold on to )
	const px = g0 + gap / 2, z1 = d / 2 + 0.05;
	for ( const e of [ - 0.12, 0.14 ] ) strands.push( strand( 'pole', curved( [ [ px + 0.1 + e, 0, z1 + 1.1 ], [ px + e, y * 0.5, z1 + 0.6 ], [ px + e, y + 1.15, z1 ] ], 8 ), [ 0.06, 0.045 ] ) );
	for ( let k = 1; k < 20; k ++ ) { const t = k / 20; s.bars.push( { as: 'tie', from: [ px - 0.17 + 0.1 * ( 1 - t ), ( y + 0.3 ) * t, z1 + 1.12 - 1.06 * t ], to: [ px + 0.2 + 0.1 * ( 1 - t ), ( y + 0.3 ) * t + j( k, 33, 0.05 ), z1 + 1.12 - 1.06 * t ], high: 0.036, wide: 0.036, round: true, of: 'wood' } ); }
	const earth = ground( box( 60, 60 ), 'garden', 0, 0.3 );
	return { climate: 'warm', parts: [ { by: 'bark', house: together( s, ...walls ) }, { by: 'ragged thatch', house: together( ...roofs ) }, { by: 'garden', house: earth } ], strands, set: [ [ - 12, - 9, 1 ], [ 11, - 12, 1.05 ], [ - 4, - 17, 1.1 ], [ 17, - 3, 0.9 ], [ - 18, 2, 0.9 ] ].map( ( [ x, z, k ], i ) => plant( i % 2 ? 'laurel-tree' : 'canopy-tree', [ x, 0, z ], k, i, 1 + i % 2 ) ), green: [ { on: [ 'garden' ], much, wild, adds: [], around: 0, step: 0.55, kinds: 'lush wild fern palm cover', climbs: [], stranglers: [], only: ( p ) => Math.hypot( p[ 0 ], p[ 2 ] - 4 ) < 22 && Math.hypot( p[ 0 ] - px, p[ 2 ] - d / 2 - 2.6 ) > 2.2 } ] };

}

// ---- a gallery that a tree sits on ( Angkor, 1186 )

export interface TakenGallery { long: number; wide: number; high: number; tree: number; roots: number; much: number; wild: number }
export function takenGallery( { long, wide, high, tree, roots, much, wild }: TakenGallery = { long: 17, wide: 3.4, high: 3.1, tree: 3.4, roots: 9, much: 0.45, wild: 1 } ): GreenPlace {

	const corners: Corner[] = [ [ - long / 2, 0 ], [ long / 2, 0 ], [ long / 2, - wide ], [ - long / 2, - wide ] ], foot = 0.75, plinth: Ground[] = [ { corners: box( long + 1.6, wide + 1.8, [ 0, - wide / 2 ] ), foot: 0, high: 0.42, of: 'sandstone' }, { corners: box( long + 0.8, wide + 1, [ 0, - wide / 2 ] ), foot: 0.42, high: foot - 0.42, of: 'sandstone' } ];
	// ( false windows with their rows of turned stone bars, one door in the middle with a pediment before it )
	const win = ( at: number ): Opening => ( { at, wide: 1.15, foot: 0.95, head: 2.15, across: [ 1, 1, 1, 1, 1 ], up: [ 1 ], as: 'panel', of: 'baluster' } ), open: Opening[] = [ win( 2 ), win( 4.6 ), { at: long / 2, wide: 1.05, foot: 0.1, head: 2.3, across: [ 1 ], up: [ 1 ], as: 'open' }, win( long - 4.6 ), win( long - 2 ) ];
	const body = walledIn( corners, foot, high, 0.6, { of: 'sandstone', open: [ open, undefined, undefined, undefined ] } ), roof = pitchedOver( { corners, foot: foot + high, pitch: 0.82, bow: 5, eave: 0.1, over: 0.1, thick: 0.34, rafter: 0.1, gable: 0.5, of: 'sandstone' } );
	for ( const r of roof.roofs ) r.of = 'sandstone';
	for ( const w of roof.walls ) w.of = 'sandstone';
	const porch = walledIn( [ [ - 1.25, 1.05 ], [ 1.25, 1.05 ], [ 1.25, 0 ], [ - 1.25, 0 ] ], foot, 2.7, 0.42, { none: [ 2 ], of: 'sandstone', open: [ [ { at: 1.25, wide: 1.2, foot: 0, head: 2.25, across: [ 1 ], up: [ 1 ], as: 'open' } ] ] } );
	porch.walls[ 0 ].head = [ [ 0, 2.7 ], [ 0.35, 3.35 ], [ 1.25, 4.1 ], [ 2.15, 3.35 ], [ 2.5, 2.7 ] ];
	const steps = stepsTo( sideOf( box( 2.4, 1, [ 0, 0.55 ] ), 0 ), { at: 1.2, wide: 1.5, high: foot, off: 0.3, rise: 0.19, tread: 0.26, of: 'sandstone' } );
	// ---- blocks that fell long ago
	const rubble = bones( { grounds: Array.from( { length: 30 }, ( _, i ): Ground => { const x = ( lot( i, 1 ) - 0.5 ) * long * 1.25, z = 1.7 + 4.2 * lot( i, 2 ) ** 1.6, a = 3 * lot( i, 3 ), u = 0.3 + 0.35 * lot( i, 4 ), v = 0.22 + 0.2 * lot( i, 5 ), c = Math.cos( a ), d = Math.sin( a ); return { corners: ( [ [ - u, v ], [ u, v ], [ u, - v ], [ - u, - v ] ] as const ).map( ( [ p, q ] ): Corner => [ x + p * c - q * d, z + p * d + q * c ] ), foot: - 0.14, high: 0.3 + 0.3 * lot( i, 6 ), of: 'sandstone block' }; } ) } );
	// ---- the tree stands on the roof, and what holds it is one body: a trunk that opens into a few roots as thick as a man, which flow over the eave and down the wall like wax and spread out over the ground
	const X0 = - 2.9, y1 = foot + high, C = y1 - 0.34, R = 2.07, strands: CreptStrand[] = [], over = ( x: number, a: number, off: number ): Vec => [ x, C + ( R + off ) * Math.cos( a ), - wide / 2 + ( R + off ) * Math.sin( a ) ], swell = ( line: Vec[], r: readonly number[] ): CreptStrand => { const at = strand( 'great root', line, 1 ), n = line.length - 1, m = r.length - 1; at.radius = line.map( ( _, i ) => { const t = i / n * m, k = Math.min( m - 1, Math.floor( t ) ); return r[ k ] + ( r[ k + 1 ] - r[ k ] ) * ( t - k ); } ); return at; };
	strands.push( swell( curved( [ [ X0 + 0.08, C + R + 4.1, - wide / 2 ], [ X0 - 0.05, C + R + 3, - wide / 2 ], [ X0, C + R + 1.5, - wide / 2 ], [ X0, C + R + 0.3, - wide / 2 + 0.1 ], [ X0, C + R - 0.6, - wide / 2 + 0.2 ] ], 5 ), [ 0.4, 0.56, 0.7, 0.9, 0.92 ] ) );
	// ( it parts above into the boughs of its crown )
	const crown: PlantPut[] = [];
	for ( const [ k, [ a, l ] ] of ( [ [ 0.5, 3.6 ], [ 2.5, 3.2 ], [ 4.4, 3.4 ] ] as const ).entries() ) {

		const c = Math.cos( a ), d = Math.sin( a ), y = C + R + 3.9, x = X0 + 0.08, z = - wide / 2, line = curved( [ [ x, y - 0.9, z ], [ x + 0.12 * c, y - 0.1, z + 0.12 * d ], [ x + 0.7 * c, y + 0.9, z + 0.7 * d ], [ x + 1.25 * c, y + 0.55 * l, z + 1.2 * d ], [ x + 1.8 * c, y + l, z + 1.8 * d ] ], 5 ), end = line[ line.length - 1 ], foot = line[ line.length - 4 ], slope: readonly [ number, number ] = [ ( end[ 0 ] - foot[ 0 ] ) / ( end[ 1 ] - foot[ 1 ] ), ( end[ 2 ] - foot[ 2 ] ) / ( end[ 1 ] - foot[ 1 ] ) ];
		strands.push( swell( line.slice( 0, - 3 ), [ 0.46, 0.43, 0.35, 0.29, 0.22 ] ) );
		// ( the crown goes on from the bough as the bough goes, and ferns and creepers sit where they meet )
		crown.push( plant( 'little-fig', foot, 0.52 * tree, 2 * a, 2, slope ) );
		for ( let i = 0; i < 6; i ++ ) { const q = TURN * i / 6 + k, u = Math.cos( q ), v = Math.sin( q ); crown.push( plant( i % 2 ? 'sword-fern' : 'creeping-leaf', [ foot[ 0 ] + 0.26 * u, foot[ 1 ] - 0.05 - 0.2 * ( i % 3 ), foot[ 2 ] + 0.26 * v ], i % 2 ? 0.55 : 2, q, i, [ 0.9 * u, 0.9 * v ] ) ); }

	}
	// ( where each comes down and how thick it is there; between them the windows and the door are left )
	for ( const [ k, [ x, r, out ] ] of ( [ [ - 5.7, 0.2, 1.5 ], [ - 5, 0.33, 1.9 ], [ - 3.05, 0.36, 1.1 ], [ - 2, 0.3, 1.6 ], [ 2.35, 0.17, 1.2 ] ] as const ).entries() ) {

		const dx = x - X0, to = Math.sign( dx ) * Math.min( 1, Math.abs( dx ) / 2 ), sway = ( j: number, by = 0.3 ) => by * ( lot( k, j ) - 0.5 ), hip = Math.abs( dx ) > 3 ? 0.75 : 0.5;
		const main: Vec[] = [ [ X0 + 0.22 * to, C + R + 1.3, - wide / 2 + 0.25 ], [ X0 + 0.5 * to + 0.05 * dx, C + R + 0.45, - wide / 2 + 0.55 ], over( X0 + hip * 0.75 * dx, 0.48, 0.55 * r ), over( X0 + ( 0.4 + 0.6 * hip ) * dx, 0.92, 0.45 * r ), over( x + sway( 1 ), 1.32, 0.5 * r ), [ x + sway( 2 ), y1 - 0.35, 0.32 + 0.45 * r ], [ x + sway( 3 ), foot + 0.55 * high, 0.1 + 0.55 * r ], [ x + sway( 4 ), foot + 0.24 * high, 0.08 + 0.6 * r ], [ x + sway( 5 ) + 0.1 * to, foot - 0.02, 0.34 + 0.5 * r ], [ x + 0.35 * to + sway( 6 ), 0.32, 0.98 ], [ x + 0.8 * to + sway( 7, 0.8 ), 0.1, 1.25 + 0.5 * out ], [ x + 1.5 * to + sway( 8, 1.4 ), - 0.02, 1.3 + out ] ];
		strands.push( swell( curved( main, 4 ), [ 1.35 * r, 1.4 * r, 1.25 * r, 1.12 * r, 1.05 * r, r, 0.92 * r, 0.95 * r, 1.1 * r, 1.05 * r, 0.65 * r, 0.32 * r ] ) );
		// ( each lets go of one or two lesser ones on its way down, and they come back to it or go their own way at the foot )
		for ( const e of r > 0.25 ? [ - 1, 1 ] : [ lot( k, 20 ) < 0.5 ? - 1 : 1 ] ) {

			const y = foot + high * ( 0.55 + 0.35 * lot( k, 21 + e ) ), q = r * ( 0.42 + 0.2 * lot( k, 23 + e ) ), away = e * ( 0.3 + r + 0.35 * lot( k, 25 + e ) );
			strands.push( swell( curved( [ [ x + sway( 3 ) * 0.5, y + 0.55, 0.2 + 0.5 * r ], [ x + 0.45 * away, y, 0.16 + 0.6 * q ], [ x + 0.85 * away, foot + 0.3 * high, 0.1 + 0.6 * q ], [ x + away, foot + 0.05, 0.3 + 0.5 * q ], [ x + 1.4 * away, 0.3, 0.95 ], [ x + 2.1 * away, 0.05, 1.5 + 0.8 * lot( k, 27 + e ) ], [ x + 2.9 * away, - 0.05, 2 + lot( k, 29 + e ) ] ], 4 ), [ 1.1 * q, q, 0.9 * q, q, 0.9 * q, 0.6 * q, 0.3 * q ] ) );

		}

	}
	// ( one goes along the ridge and down over the end of the gallery, one down behind )
	strands.push( swell( curved( [ [ X0 - 0.2, C + R + 0.9, - wide / 2 ], [ X0 - 1.3, C + R + 0.2, - wide / 2 + 0.15 ], over( X0 - 2.9, 0.12, 0.12 ), over( X0 - 4.4, - 0.05, 0.1 ), [ - long / 2 - 0.05, C + R - 0.05, - 1.6 ], [ - long / 2 - 0.4, y1 + 0.4, - 1.3 ], [ - long / 2 - 0.3, foot + 1.2, - 1.1 ], [ - long / 2 - 0.6, 0.3, - 0.9 ], [ - long / 2 - 1.8, 0, - 0.2 ] ], 4 ), [ 0.46, 0.36, 0.27, 0.23, 0.22, 0.2, 0.18, 0.19, 0.07 ] ), swell( curved( [ [ X0 + 0.1, C + R + 1, - wide / 2 - 0.2 ], over( X0 + 0.4, - 0.5, 0.2 ), over( X0 + 0.7, - 1.2, 0.2 ), [ X0 + 0.8, foot + 1, - wide - 0.3 ], [ X0 + 1, 0, - wide - 1.2 ] ], 4 ), [ 0.5, 0.42, 0.34, 0.3, 0.2 ] ) );
	// ( thin ones only between them, some still in the air )
	for ( let k = 0; k < 9; k ++ ) { const x = - 6.2 + 4.6 * ( k + lot( k, 41 ) ) / 9, r = 0.022 + 0.03 * lot( k, 42 ), sway = ( j: number ) => 0.4 * ( lot( k, j ) - 0.5 ); strands.push( strand( 'root', curved( [ over( X0 + 0.55 * ( x - X0 ), 0.6, 0.02 ), over( x + sway( 43 ), 1.25, 0.02 ), [ x + sway( 44 ), y1 - 0.5, 0.2 ], [ x + sway( 45 ), foot + 0.5 * high, 0.08 ], [ x + sway( 46 ), foot + 0.1, 0.16 ], [ x + sway( 47 ), 0.35, 0.95 ], [ x + 2 * sway( 48 ), 0, 1.4 + lot( k, 49 ) ] ], 5 ), [ r, 0.7 * r ] ) ); }
	return { climate: 'warm', parts: [ { by: 'sandstone', house: together( bones( { grounds: plinth } ), body, roof, porch, steps ) }, { by: 'sandstone blocks', house: rubble }, { by: 'garden', house: bones( { floors: [ { as: 'floor', corners: box( 30, 24, [ 0, 6 ] ), holes: [], top: 0, thick: 0.3, way: [ 1, 0, 0 ], of: 'garden' } ] } ) } ], green: [ { on: [ 'sandstone' ], much, wild, adds: [], step: 0.28, around: 3.2, climbs: [], stranglers: [ { at: [ X0 + 0.05, C + R + 3.1, - wide / 2 ], size: tree, roots, most: 0.05, rootsOnly: true } ], kinds: 'fern moss wild cover dead', likes: { 'cliff-shrub': 0.1, 'sword-fern': 2.4, 'creeping-leaf': 2, litter: 2 } },
		{ on: [ 'sandstone blocks' ], much: 0.9, wild, adds: [], step: 0.16, around: 0, climbs: [], stranglers: [], kinds: 'moss cover fern', likes: { 'leafy-moss': 4, litter: 1.5 } },
		// ( the floor of the wood that has come up to it )
		{ on: [ 'garden' ], much: 0.9, wild, adds: [], step: 0.4, around: 0, climbs: [], stranglers: [], kinds: 'dead fern moss wild cover', likes: { litter: 7, 'cliff-shrub': 0.05, 'sword-fern': 0.9, 'creeping-leaf': 1.4, 'soft-grass': 0.4 }, layers: { shrub: 0.05, herb: 0.3 }, only: ( [ x, , z ] ) => z > 0.4 && z < 11 && Math.abs( x ) < 12 } ], strands, set: crown, seed: 3 };

}

// ---- a railway made a garden ( New York, 2009 )

export interface GardenWalk { long: number; wide: number; high: number; bay: number; much: number; wild: number }
export function gardenWalk( { long, wide, high, bay, much, wild }: GardenWalk = { long: 58, wide: 11, high: 8.6, bay: 14, much: 1, wild: 0.55 } ): GreenPlace {

	const s = bones(), beds: SoilBed[] = [], n = Math.round( long / bay ), top = high;
	for ( let i = 0; i <= n; i ++ ) { const x = - long / 2 + i * long / n; for ( const e of [ - 1, 1 ] ) s.posts.push( { foot: [ x, 0, e * wide * 0.4 ], head: [ x, high - 1.5, e * wide * 0.4 ], radius: 0.3, corner: false, wide: [ 0.27, 0.27 ], of: 'dark rust' } ); s.bars.push( { as: 'beam', from: [ x, high - 1, - wide / 2 ], to: [ x, high - 1, wide / 2 ], high: 1, wide: 0.4, of: 'dark rust' } ); }
	for ( const e of [ - 1, 1 ] ) { s.bars.push( { as: 'beam', from: [ - long / 2, high - 0.85, e * wide * 0.4 ], to: [ long / 2, high - 0.85, e * wide * 0.4 ], high: 1.35, wide: 0.42, of: 'dark rust' } ); s.walls.push( { as: 'free', of: 'dark rust', from: [ - long / 2, high - 0.7, e * wide / 2 ], to: [ long / 2, high - 0.7, e * wide / 2 ], thick: 0.1, head: [ [ 0, 1.15 ], [ long, 1.15 ] ], out: [ 0, 0, e ] } ); s.rails.push( { as: 'rail', line: [ [ - long / 2, top + 0.45, e * wide / 2 ], [ long / 2, top + 0.45, e * wide / 2 ] ], high: 0.75, of: 'dark' } ); }
	s.floors.push( { as: 'floor', corners: box( long, wide ), holes: [], top: top - 0.25, thick: 0.3, way: [ 1, 0, 0 ], of: 'concrete' } );
	// ---- the walk: planks of concrete side by side that end one by one among the plants
	const mid = ( x: number ) => 1.5 * Math.sin( x * 0.09 ), planks = 6, pw = 0.42;
	for ( let k = 0; k < planks; k ++ ) for ( let i = 0; i < long / 3.6; i ++ ) { const x0 = - long / 2 + i * 3.6, z = mid( x0 + 1.8 ) + ( k - ( planks - 1 ) / 2 ) * pw; s.floors.push( { as: 'floor', corners: box( 3.58, pw - 0.02, [ x0 + 1.8, z ] ), holes: [], top: top + 0.02, thick: 0.1, way: [ 1, 0, 0 ], of: 'pale plank' } ); for ( const e of [ - 1, 1 ] ) if ( k === ( e < 0 ? 0 : planks - 1 ) ) for ( let q = 1; q < 4; q ++ ) if ( lot( i, q, e + 2 ) < 0.75 - 0.18 * q ) s.floors.push( { as: 'floor', corners: box( 3.58 * ( 0.9 - 0.2 * q ), 0.24, [ x0 + 1.8 + 0.5 * ( lot( i, q, 5 ) - 0.5 ), z + e * ( q * 0.34 + 0.1 ) ] ), holes: [], top: top + 0.02, thick: 0.1, way: [ 1, 0, 0 ], of: 'pale plank' } ); }
	// ---- the old rails lie where they lay, and trees stand between them
	for ( const [ z, on ] of [ [ - 3.9, 1 ], [ - 2.46, 1 ], [ 3.2, 1 ], [ 4.64, 1 ] ] ) if ( on ) s.bars.push( { as: 'tie', from: [ - long / 2, top + 0.09, z ], to: [ long / 2, top + 0.09, z ], high: 0.15, wide: 0.07, of: 'rust' } );
	for ( let i = 0; i < 12; i ++ ) { const x = - long / 2 + long * i / 12, w = long / 12, a = mid( x + w / 2 ); beds.push( bed( 'lay', x, x + w, a + planks * pw / 2 + 0.05, wide / 2 - 0.12, top - 0.22, 0.24, { soil: 0.45, rim: 0, kinds: i % 4 === 1 ? 'grass meadow slim shrub' : 'grass meadow wild cover flower' } ), bed( 'lay', x, x + w, - wide / 2 + 0.12, a - planks * pw / 2 - 0.05, top - 0.22, 0.24, { soil: 0.45, rim: 0, kinds: i % 4 === 3 ? 'grass meadow slim shrub' : 'grass meadow wild cover flower' } ) ); }
	// ( benches that rise out of the planks )
	for ( const x of [ - 15, - 3.5, 9, 20 ] ) { const z = mid( x ) - planks * pw / 2 - 0.35; s.floors.push( { as: 'floor', corners: box( 2.5, 0.5, [ x, z ] ), holes: [], top: top + 0.45, thick: 0.09, way: [ 1, 0, 0 ], of: 'wood bench' } ); s.walls.push( { as: 'free', of: 'pale', from: [ x + 0.95, top, z ], to: [ x + 1.2, top, z ], thick: 0.5, head: [ [ 0, 0.36 ], [ 0.25, 0.36 ] ], out: [ 0, 0, 1 ] } ); }
	const brick = ( x: number, w: number, storeys: number, z: number, of: string ): GreenPart => ( { by: of, house: moved( blockOf( { corners: box( w, 14 ), thick: 0.4, storeys: Array.from( { length: storeys }, ( _, k ) => ( { high: k ? 3.6 : 4.4, open: [ Array.from( { length: Math.round( w / 3 ) }, ( _1, i ): Opening => ( { at: ( i + 0.5 ) * w / Math.round( w / 3 ), wide: 1.5, foot: k ? 0.8 : 0.4, head: k ? 2.9 : 3.4, across: [ 1, 1 ], up: [ 1, 1 ], as: 'casement' } ) ) ] } ) ), roof: { parapet: 0.8 } } ), [ x, 0, z ] ) } );
	return { climate: 'mild', parts: [ { by: 'dark deck', house: s }, brick( - 17, 20, 7, - 17, 'brick a' ), brick( 5.5, 23, 5, - 17, 'pale block' ), brick( 29, 22, 9, - 17, 'brick b' ), { by: 'road', house: ground( box( 90, 60, [ 0, 6 ] ), 'road' ) } ], green: [ { on: [ 'dark deck' ], much, wild, beds, adds: [], bare: true, step: 0.32, drift: 2.6 } ] };

}
