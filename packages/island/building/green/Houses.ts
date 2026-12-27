// What is lighter than a tower: trunks of steel, a hall of bamboo, roots led over a ravine, trees grown into the walls
// of a cube, a farm under turf, a house in the crown of a tree, a gallery that a tree sits on, a railway made a garden;
// and two of our own, a street a hundred years on and a dwelling that was grown.
//
// The front looks to z, x goes to the right, the ground is at 0.
import { type Bar, type Bed, type Corner, type Ground, type Opening, type Skeleton, type Strand, type Vec, blockOf, bones, box, lotAt, moved, oblongFace, pitchedOver, sideOf, stepsTo, together, walledIn } from '../../../render/building.ts';
import { type GreenPart, type GreenPlace, type Netted, type Spread, bed, bow, curved, hoop, plant, strand } from './Place.ts';

const lot = ( a: number, b = 0, c = 0 ) => lotAt( [ a, b, c ], 6 ), TURN = 2 * Math.PI;
const mixed = ( a: Readonly<Vec>, b: Readonly<Vec>, t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
const ground = ( corners: readonly Corner[], of: string, top = 0, thick = 0.2 ): Skeleton => bones( { floors: [ { as: 'floor', corners: [ ...corners ], holes: [], top, thick, way: [ 1, 0, 0 ], of } ] } );
const thick = ( s: Strand, r: ( t: number ) => number ): Strand => ( { ...s, radius: s.line.map( ( _, i ) => r( i / ( s.line.length - 1 ) ) ) } );

// ---- trees of steel and a walk among them ( Singapore, 2012 )

export interface SteelTrees { trees: ReadonlyArray<{ at: Corner; high: number; crown: number }>; walk: { high: number; wide: number }; much: number; wild: number }
export function steelTrees( { trees, walk, much, wild }: SteelTrees = { trees: [ { at: [ - 16, - 4 ], high: 42, crown: 14 }, { at: [ 15, - 9 ], high: 42, crown: 14 }, { at: [ - 1, - 26 ], high: 50, crown: 17 }, { at: [ - 6, 11 ], high: 25, crown: 9.5 }, { at: [ 24, 9 ], high: 30, crown: 11 } ], walk: { high: 22, wide: 1.2 }, much: 1, wild: 0.35 } ): GreenPlace {

	const strands: Strand[] = [], nets: Netted[] = [], core = bones(), deck = bones();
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
	const beds: Bed[] = trees.map( ( { at: [ x, z ], high } ) => ( { of: 'kerb bed', ring: Array.from( { length: 22 }, ( _, k ): Corner => [ x + 0.17 * high * Math.cos( - TURN * k / 22 ), z + 0.17 * high * Math.sin( - TURN * k / 22 ) ] ), holes: [ Array.from( { length: 16 }, ( _, k ): Corner => [ x + 0.1 * high * Math.cos( - TURN * k / 16 ), z + 0.1 * high * Math.sin( - TURN * k / 16 ) ] ) ], foot: 0, high: 0.35, soil: 1.2, rim: 0.12, kinds: 'lush palm shrub fern cover tree' } ) );
	return { parts: [ { by: 'concrete core', house: core }, { by: 'yellow walk', house: deck }, { by: 'plaza', house: ground( box( 90, 80, [ 0, - 4 ] ), 'plaza' ) } ], strands, nets, green: [ { on: [ 'concrete core' ], much, wild, beds, more: nets.map( ( n ) => n.face ), adds: [], bare: true, drift: 3.4, step: 0.6, close: 1.05 } ] };

}

// ---- a hall of bamboo ( Bali, 2021 )

export interface BambooHall { span: number; high: number; long: number; arches: number; much: number; wild: number }
export function bambooHall( { span, high, long, arches, much, wild }: BambooHall = { span: 19, high: 14, long: 30, arches: 5, much: 0.8, wild: 0.5 } ): GreenPlace {

	const strands: Strand[] = [], skins: Spread[] = [], feet = bones(), bay = long / ( arches - 1 ), n = 24;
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
	return { parts: [ { by: 'concrete feet', house: feet }, { by: 'wood court', house: court }, { by: 'turf', house: yard } ], strands, skins, green: [ { on: [ 'turf' ], much, wild, adds: [], around: 0, kinds: 'young-turf soft-grass sword-fern', likes: { 'young-turf': 3, 'sword-fern': 0.15 }, step: 0.5, only: ( p ) => ( Math.abs( p[ 0 ] ) > span / 2 - 0.6 || Math.abs( p[ 2 ] ) > long / 2 + 3 ) && Math.hypot( p[ 0 ], p[ 2 ] ) < 27 && ( Math.abs( p[ 0 ] - 0.18 * ( p[ 2 ] - long / 2 ) ) > 1.1 || p[ 2 ] < 0 ) } ], set: [ [ - 21, - 13, 1.5 ], [ - 18, 9, 1.2 ], [ 19, - 15, 1.7 ], [ 21, 4, 1.25 ], [ - 6, - 25, 1.6 ], [ 9, - 27, 1.8 ] ].map( ( [ x, z, s ], i ) => plant( i % 2 ? 'little-fig' : 'feather-palm', [ x, 0, z ], s * ( i % 2 ? 1.2 : 1.9 ), i, 1 + i % 3 ) ) };

}

// ---- roots led over a ravine, two bridges one above the other ( Meghalaya )

export interface RootBridges { spans: readonly [ number, number ]; highs: readonly [ number, number ]; wide: number; much: number; wild: number }
export function rootBridges( { spans: [ lower, upper ], highs: [ h0, h1 ], wide, much, wild }: RootBridges = { spans: [ 18, 24 ], highs: [ 2.6, 6.6 ], wide: 1.5, much: 1, wild: 1 } ): GreenPlace {

	const strands: Strand[] = [], rocks: Ground[] = [], banks = bones(), stones = bones();
	// ---- the ravine: two banks in steps of rock, boulders in the stream
	for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < 5; k ++ ) { const x0 = e * ( lower / 2 - 1.2 + k * 1.25 ), n = 9, line = Array.from( { length: n }, ( _, i ): Corner => [ x0 + e * 1.1 * ( lot( i, k, e + 3 ) - 0.5 ), 12 - 34 * i / ( n - 1 ) ] ), far: Corner[] = [ [ e * 26, - 22 ], [ e * 26, 12 ] ]; rocks.push( { corners: e > 0 ? [ ...line, ...far ].reverse() : [ ...line, ...far ], foot: k * 1.5 - 0.6, high: 1.5, in: 0.35, of: 'rock' } ); }
	for ( let i = 0; i < 46; i ++ ) { const x = ( lot( i, 1 ) - 0.5 ) * ( lower + 1 ), z = 11 - 30 * lot( i, 2 ), r = 0.35 + 1.5 * lot( i, 3 ) ** 2.2, n = 7, a = 6 * lot( i, 4 ); rocks.push( { corners: Array.from( { length: n }, ( _, k ): Corner => { const q = r * ( 0.75 + 0.4 * lot( i, k, 5 ) ); return [ x + q * Math.cos( a - TURN * k / n ), z + 0.8 * q * Math.sin( a - TURN * k / n ) ]; } ), foot: - 0.6, high: 0.5 + r * 0.75, in: r * 0.34, of: 'rock' } ); }
	banks.grounds.push( ...rocks );
	// ---- a deck, two rails and what ties them, each of many roots that hold to one another
	const deck = ( span: number, y: number, z: number, sag: number, seed: number ): void => {

		const base = ( t: number ): Vec => [ - span / 2 - 1.6 + ( span + 3.2 ) * t, y - sag * 4 * t * ( 1 - t ) + 0.9 * ( 2 * t - 1 ) ** 4, z + 0.45 * Math.sin( 2.4 * t + seed ) ], run = ( side: number, up: number, r: number, k: number, swing = 0.12 ): void => { const line = Array.from( { length: 15 }, ( _, i ): Vec => { const t = i / 14, p = base( t ), l = ( j: number ) => lot( i, k, j + seed ) - 0.5; return [ p[ 0 ], p[ 1 ] + up + swing * l( 1 ), p[ 2 ] + side + 1.6 * swing * l( 2 ) ]; } ); strands.push( thick( strand( 'root', curved( line, 4 ), r ), ( t ) => r * ( 0.8 + 0.5 * Math.abs( 2 * t - 1 ) + 0.25 * Math.sin( 9 * t + k ) ) ) ); };
		for ( let k = 0; k < 15; k ++ ) run( ( k / 14 - 0.5 ) * wide, - 0.05 - 0.16 * lot( k, 7 ), 0.045 + 0.05 * lot( k, 8 ), k );
		for ( const e of [ - 1, 1 ] ) { for ( let k = 0; k < 4; k ++ ) run( e * ( wide / 2 + 0.16 ), 0.85 + 0.09 * k, 0.03 + 0.045 * lot( k, 9, e + 2 ), 20 + k + 5 * e ); run( e * ( wide / 2 + 0.12 ), 0.42, 0.035, 40 + e ); }
		for ( let k = 0; k < span * 3; k ++ ) for ( const e of [ - 1, 1 ] ) { const t = ( k + lot( k, 3, e + 4 ) ) / ( span * 3 ), p = base( t ), q = base( Math.min( 1, Math.max( 0, t + 0.06 * ( lot( k, 5, e + 4 ) - 0.5 ) ) ) ); strands.push( strand( 'root', curved( [ [ p[ 0 ], p[ 1 ] - 0.12, p[ 2 ] + e * wide / 2 * 0.7 ], [ p[ 0 ], p[ 1 ] + 0.25, p[ 2 ] + e * ( wide / 2 + 0.2 ) ], [ q[ 0 ], q[ 1 ] + 0.98, q[ 2 ] + e * ( wide / 2 + 0.17 ) ] ], 4 ), 0.011 + 0.018 * lot( k, 6 ) ) ); }
		for ( let k = 0; k < span * 2; k ++ ) { const t = ( k + 0.5 ) / ( span * 2 ), p = base( t ); strands.push( strand( 'root', curved( [ [ p[ 0 ] - 0.2, p[ 1 ] - 0.1, p[ 2 ] - wide / 2 ], [ p[ 0 ] + 0.2 * lot( k, 1 ), p[ 1 ] + 0.02, p[ 2 ] ], [ p[ 0 ] + 0.2, p[ 1 ] - 0.08, p[ 2 ] + wide / 2 ] ], 4 ), 0.02 + 0.02 * lot( k, 2 ) ) ); if ( k % 2 ) stones.floors.push( { as: 'floor', corners: box( 0.52, wide * 0.62, [ p[ 0 ], p[ 2 ] + 0.1 * ( lot( k, 11 ) - 0.5 ) ] ), holes: [], top: p[ 1 ] + 0.07, thick: 0.08, way: [ 1, 0, 0 ], of: 'rock flag' } ); }

	};
	deck( lower, h0, 2.2, 0.7, 1 );
	deck( upper, h1, - 3.4, 1, 2 );
	// ---- the two figs they come from, on their banks; their roots go down over the rock as well
	const figs: Array<readonly [ number, number, number, number ]> = [ [ - lower / 2 - 3.4, 5.3, - 0.6, 3.2 ], [ lower / 2 + 4.6, 6.7, - 2.4, 2.9 ] ];
	figs.forEach( ( [ x, y, z ], k ) => { for ( let i = 0; i < 26; i ++ ) { const a = TURN * i / 26 + lot( i, k ), r = 1.2 + 2.8 * lot( i, k, 1 ), e = x < 0 ? 1 : - 1, down = Math.cos( a ) * e > 0.1 ? 2.2 + 4 * lot( i, k, 2 ) : 0.5, h = 1 + 2 * lot( i, k, 3 ); strands.push( thick( strand( 'root', curved( [ [ x + 0.25 * Math.cos( a ), y + h, z + 0.25 * Math.sin( a ) ], [ x + 0.6 * Math.cos( a ), y + 0.35 * h, z + 0.6 * Math.sin( a ) ], [ x + 0.6 * r * Math.cos( a ), y - 0.15 * down, z + 0.6 * r * Math.sin( a ) ], [ x + r * Math.cos( a + 0.3 ), y - down, z + r * Math.sin( a + 0.3 ) ] ], 5 ), 0.1 ), ( t ) => 0.17 * ( 1 - 0.7 * t ) ) ); } for ( let i = 0; i < 9; i ++ ) { const a = TURN * i / 9, to: Vec = [ x + 0.2 * Math.cos( a ), y + 5.5, z + 0.2 * Math.sin( a ) ]; strands.push( thick( strand( 'root', curved( [ [ x + 0.7 * Math.cos( a ), y - 0.3, z + 0.7 * Math.sin( a ) ], [ x + 0.42 * Math.cos( a + 0.5 ), y + 1.6, z + 0.42 * Math.sin( a + 0.5 ) ], [ x + 0.3 * Math.cos( a + 1 ), y + 3.6, z + 0.3 * Math.sin( a + 1 ) ], to ], 5 ), 0.2 ), ( t ) => 0.28 - 0.12 * t ) ); } } );
	return { parts: [ { by: 'rock', house: banks }, { by: 'rock flags', house: stones } ], strands, waters: [ { ring: box( lower + 2, 34, [ 0, - 5 ] ), top: - 0.12, deep: 0.5 } ], set: [ ...figs.map( ( [ x, y, z, s ], k ) => plant( 'little-fig', [ x, y + 0.5, z ], s, k, 1 + k, [ x < 0 ? 0.16 : - 0.16, 0.05 ] ) ), plant( 'canopy-tree', [ - 19, 7, - 14 ], 0.9, 1 ), plant( 'canopy-tree', [ 17, 7, - 19 ], 1, 2 ), plant( 'laurel-tree', [ 21, 7, 0 ], 0.8, 3 ) ], green: [ { on: [ 'rock' ], much, wild, adds: [], around: 0, base: - 0.4, step: 0.5, climbs: [ [ - lower / 2 - 2, 3, 6 ], [ lower / 2 + 2, 3, 5 ] ], stranglers: [], only: ( p ) => p[ 1 ] > 0.4 && Math.abs( p[ 0 ] ) < 17 } ] };

}

// ---- trees grown into the walls of a cube ( Nagold, 2012 )

export interface TreeCube { side: number; levels: number; much: number; wild: number }
export function treeCube( { side, levels, much, wild }: TreeCube = { side: 10, levels: 3, much: 1, wild: 0.45 } ): GreenPlace {

	const frame = bones(), strands: Strand[] = [], beds: Bed[] = [], high = side / levels, posts = 5, half = side / 2, corners = box( side - 1.2, side - 1.2 ), court = box( side - 5.2, side - 5.2 );
	for ( let i = 0; i < posts; i ++ ) for ( let j = 0; j < posts; j ++ ) if ( i % ( posts - 1 ) === 0 || j % ( posts - 1 ) === 0 ) { const x = - half + 0.6 + ( side - 1.2 ) * i / ( posts - 1 ), z = - half + 0.6 + ( side - 1.2 ) * j / ( posts - 1 ); frame.posts.push( { foot: [ x, 0, z ], head: [ x, side + 0.6, z ], radius: 0.045, corner: false, of: 'steel' } ); }
	for ( let k = 1; k < levels; k ++ ) { const y = k * high; frame.floors.push( { as: 'floor', corners, holes: [ court ], top: y, thick: 0.1, way: [ 1, 0, 0 ], of: 'steel grille' } ); for ( const ring of [ corners, court ] ) frame.rails.push( { as: 'rail', line: [ ...ring, ring[ 0 ] ].map( ( [ x, z ] ): Vec => [ x, y, z ] ), high: 1.05, of: 'steel' } ); }
	for ( let k = 0; k <= levels; k ++ ) corners.forEach( ( [ x, z ], i ) => { const [ u, v ] = corners[ ( i + 1 ) % 4 ]; frame.bars.push( { as: 'beam', from: [ x, k * high + ( k ? - 0.12 : 0.1 ), z ], to: [ u, k * high + ( k ? - 0.12 : 0.1 ), v ], high: 0.16, wide: 0.08, of: 'steel' } ); } );
	for ( let k = 0; k < levels - 1; k ++ ) { const e = k % 2 ? 1 : - 1; frame.flights.push( { from: [ e * 1.9, k * high, - 1.6 * e ], to: [ - e * 2.2, ( k + 1 ) * high, - 1.6 * e ], wide: 1.1, count: 19, open: true, of: 'steel' } ); }
	// ---- the trees: six rows of them, one over another, each stem led across the next; where they cross they are bolted and grow into one
	for ( let side4 = 0; side4 < 4; side4 ++ ) for ( let row = 0; row < 6; row ++ ) {

		const s = sideOf( box( side - 0.5, side - 0.5 ), side4 ), y = row * side / 6, n = Math.round( side / 0.46 );
		if ( row % 2 === 0 ) beds.push( ...[ 0, 1, 2, 3 ].map( ( q ): Bed => ( { of: 'trough steel', ring: [ s.flat( ( q + 0.03 ) * s.long / 4, 0.16 ), s.flat( ( q + 0.97 ) * s.long / 4, 0.16 ), s.flat( ( q + 0.97 ) * s.long / 4, - 0.2 ), s.flat( ( q + 0.03 ) * s.long / 4, - 0.2 ) ], foot: y + ( row ? - 0.1 : 0 ), high: 0.34, soil: 0.3, rim: 0.02, kinds: 'fern cover hangs' } ) ) );
		for ( let k = 0; k < n; k ++ ) { if ( row === 0 && side4 === 0 && Math.abs( k - n / 2 ) < 2.2 ) continue; const a = ( k + 0.5 ) * s.long / n, e = ( k + row ) % 2 ? 1 : - 1, off = 0.06 * e, tall = side / 6 * ( row === 5 ? 1.5 : 2.05 ), swing = s.long / n * 0.95; strands.push( thick( strand( 'trunk', curved( [ s.put( a, off, y + 0.2 ), s.put( Math.max( 0.05, Math.min( s.long - 0.05, a + e * swing * 0.5 ) ), 0, y + tall * 0.34 ), s.put( Math.max( 0.05, Math.min( s.long - 0.05, a + e * swing ) ), - off, y + tall * 0.67 ), s.put( Math.max( 0.05, Math.min( s.long - 0.05, a + e * swing * 1.2 ) ), 0, y + tall ) ], 4 ), 0.03 ), ( t ) => ( 0.034 - 0.02 * t ) * ( 0.8 + 0.5 * lot( k, row, side4 ) ) ) ); }

	}
	// ( their leaves: small crowns against the walls, most of them high up )
	const set = Array.from( { length: 4 * 46 }, ( _, i ) => { const s = sideOf( box( side - 0.3, side - 0.3 ), i % 4 ), a = s.long * lot( i, 1 ), up = side * ( 0.02 + 0.98 * lot( i, 2 ) ** 0.62 ), p = s.put( a, 0.05, up - 0.35 ); return plant( 'slender-tree', p, 0.24 + 0.2 * lot( i, 3 ), 6 * lot( i, 4 ), 1 + i % 3, [ s.out[ 0 ] * 0.55, s.out[ 2 ] * 0.55 ] ); } ).filter( ( p ) => ! ( p.at[ 2 ] > half - 0.3 && Math.abs( p.at[ 0 ] ) < 1.2 && p.at[ 1 ] < 2.3 ) );
	return { parts: [ { by: 'steel cube', house: frame }, { by: 'pale yard', house: ground( box( 40, 40 ), 'pale' ) } ], strands, set, green: [ { on: [ 'steel cube' ], much, wild, beds, adds: [], bare: true } ] };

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
	return { parts: [ { by: 'wood', house: together( ...houses ) }, { by: 'turf', house: walls }, { by: 'garden', house: field } ], green: [ { on: [ 'wood', 'turf' ], much, wild: 0.6 * wild, adds: [], around: 0, kinds: 'young-turf soft-grass leafy-moss wall-flower', climbs: [], stranglers: [], step: 0.3, close: 1.5, only: ( p, out, of ) => of === 'turf' || of === 'turf wall' && ( out[ 1 ] > 0.8 || lot( ...p ) < 0.12 ) }, { on: [ 'garden' ], much, wild: 0.2, adds: [], around: 0, step: 0.5, kinds: 'turf', only: ( p ) => p[ 2 ] > 0.5 && Math.abs( p[ 0 ] ) < 22 && p[ 2 ] < 17 && Math.abs( p[ 0 ] - 0.2 - 0.6 * Math.sin( p[ 2 ] * 0.3 ) ) > 0.7 } ] };

}

// ---- a house in the crown of a tree ( Papua )

export interface CrownHouse { high: number; plan: readonly [ number, number ]; much: number; wild: number }
export function crownHouse( { high, plan: [ w, d ], much, wild }: CrownHouse = { high: 11, plan: [ 6.4, 8.4 ], much: 0.9, wild: 1 } ): GreenPlace {

	const s = bones(), strands: Strand[] = [], corners = box( w, d ), y = high;
	// ( one tree with its head cut off carries it, poles of all lengths help; nobody measured them )
	strands.push( thick( strand( 'trunk', curved( [ [ 0.2, - 0.3, 0 ], [ - 0.1, 3.4, 0.2 ], [ 0.15, 7, 0 ], [ 0, y + 0.3, 0.1 ] ], 6 ), 0.4 ), ( t ) => 0.52 - 0.24 * t + 0.35 * Math.max( 0, 0.12 - t ) / 0.12 ) );
	for ( let i = 0; i < 7; i ++ ) { const a = TURN * i / 7 + 0.3; strands.push( thick( strand( 'trunk', curved( [ [ 0.1, y * 0.66, 0.05 ], [ 0.9 * Math.cos( a ), y * 0.8, 0.9 * Math.sin( a ) ], [ 2.3 * Math.cos( a ), y - 0.25, 2.9 * Math.sin( a ) ] ], 5 ), 0.13 ), ( t ) => 0.15 - 0.07 * t ) ); }
	for ( let i = 0; i < 12; i ++ ) { const [ u, v ] = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ], [ 0, - 1 ], [ 0, 1 ], [ - 1, 0 ], [ 1, 0 ], [ 0.5, 1 ], [ - 0.5, 1 ], [ - 1, 0.5 ], [ 1, - 0.5 ] ][ i ], x = u * w * 0.46, z = v * d * 0.46, j = ( k: number ) => 0.7 * ( lot( i, k ) - 0.5 ); strands.push( strand( 'pole', curved( [ [ x + 1.5 * j( 1 ), - 0.2, z + 1.5 * j( 2 ) ], [ x + j( 3 ), y * 0.5, z + j( 4 ) ], [ x, y - 0.1, z ] ], 6 ), [ 0.075, 0.05 ] ) ); }
	for ( let k = 0; k < 5; k ++ ) s.bars.push( { as: 'beam', from: [ - w / 2 - 0.4, y - 0.16, - d * 0.44 + k * d * 0.22 ], to: [ w / 2 + 0.4, y - 0.16 + 0.05 * ( lot( k ) - 0.5 ), - d * 0.44 + k * d * 0.22 ], high: 0.13, wide: 0.13, round: true, of: 'wood' } );
	s.floors.push( { as: 'floor', corners: [ [ - w / 2, d / 2 + 1.5 ], [ w / 2, d / 2 + 1.5 ], [ w / 2, - d / 2 ], [ - w / 2, - d / 2 ] ], holes: [], top: y, thick: 0.08, way: [ 0, 0, 1 ], of: 'bark floor' } );
	const roof = pitchedOver( { corners: [ corners[ 1 ], corners[ 2 ], corners[ 3 ], corners[ 0 ] ], foot: y + 1.35, pitch: 0.82, eave: 0.75, over: 1.1, thick: 0.22, rafter: 0.08 } );
	for ( const r of roof.roofs ) r.of = 'palm thatch';
	const wall = walledIn( corners, y, 1.35, 0.06, { of: 'bark wall', open: [ [ { at: w * 0.38, wide: 0.8, foot: 0.05, head: 1.3, across: [ 1 ], up: [ 1 ], as: 'open' } ] ] } );
	wall.walls[ 0 ].head = [ [ 0, 1.35 ], [ w / 2, 1.35 + w / 2 * 0.82 - 0.1 ], [ w, 1.35 ] ];
	wall.walls[ 2 ].head = wall.walls[ 0 ].head;
	// ( the way up: a pole with notches, and one that shakes when somebody comes )
	strands.push( strand( 'pole', curved( [ [ 1.1, 0, d / 2 + 2.9 ], [ 0.95, y * 0.5, d / 2 + 2.25 ], [ 0.9, y + 1.2, d / 2 + 1.45 ] ], 8 ), [ 0.07, 0.05 ] ) );
	for ( let k = 1; k < 30; k ++ ) { const t = k / 30, p: Vec = [ 1.1 - 0.2 * t, ( y + 1 ) * t, d / 2 + 2.9 - 1.45 * t ]; s.bars.push( { as: 'tie', from: [ p[ 0 ] - 0.17, p[ 1 ], p[ 2 ] ], to: [ p[ 0 ] + 0.17, p[ 1 ], p[ 2 ] ], high: 0.032, wide: 0.032, round: true, of: 'wood' } ); }
	const earth = ground( box( 60, 60 ), 'garden', 0, 0.3 );
	return { parts: [ { by: 'bark', house: together( s, roof, wall ) }, { by: 'garden', house: earth } ], strands, set: [ [ - 12, - 9, 1 ], [ 11, - 12, 1.05 ], [ - 4, - 17, 1.1 ], [ 17, 1, 0.9 ], [ - 18, 4, 0.9 ] ].map( ( [ x, z, k ], i ) => plant( i % 2 ? 'laurel-tree' : 'canopy-tree', [ x, 0, z ], k, i, 1 + i % 2 ) ), green: [ { on: [ 'garden' ], much, wild, adds: [], around: 0, step: 0.55, kinds: 'lush wild fern palm cover', climbs: [], stranglers: [], only: ( p ) => Math.hypot( p[ 0 ], p[ 2 ] - 4 ) < 20 && Math.hypot( p[ 0 ] - 1, p[ 2 ] - d / 2 - 4 ) > 2.4 } ] };

}

// ---- a gallery that a tree sits on ( Angkor, 1186 )

export interface TakenGallery { long: number; wide: number; high: number; tree: number; roots: number; much: number; wild: number }
export function takenGallery( { long, wide, high, tree, roots, much, wild }: TakenGallery = { long: 17, wide: 3.4, high: 3.1, tree: 3.4, roots: 34, much: 0.45, wild: 1 } ): GreenPlace {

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
	const rubble = bones( { grounds: Array.from( { length: 30 }, ( _, i ): Ground => { const x = ( lot( i, 1 ) - 0.5 ) * long * 1.25, z = 1.7 + 4.2 * lot( i, 2 ) ** 1.6, a = 3 * lot( i, 3 ), u = 0.3 + 0.35 * lot( i, 4 ), v = 0.22 + 0.2 * lot( i, 5 ), c = Math.cos( a ), d = Math.sin( a ); return { corners: ( [ [ - u, v ], [ u, v ], [ u, - v ], [ - u, - v ] ] as const ).map( ( [ p, q ] ): Corner => [ x + p * c - q * d, z + p * d + q * c ] ), foot: 0, high: 0.25 + 0.25 * lot( i, 6 ), of: 'sandstone block' }; } ) } );
	// ---- the tree's great roots, which run together like wax: over the roof, down the wall, down the steps of the plinth and out along the ground
	const X0 = - 2.9, top = foot + high + 1.5, strands: Strand[] = [ strand( 'trunk', curved( [ [ X0, top + 1.7, - wide / 2 ], [ X0, top + 1, - wide / 2 ], [ X0, top + 0.3, - wide / 2 + 0.05 ], [ X0, top - 0.6, - wide / 2 + 0.15 ] ], 6 ), [ 0.2, 0.9 ] ) ];
	for ( let k = 0; k < 13; k ++ ) {

		// ( the porch parts them, and no two are as thick or as straight as each other )
		const t = ( k + 0.5 ) / 13 * 2 - 1, wall = X0 - 0.7 + t * 3.3 + 0.5 * ( lot( k, 11 ) - 0.5 ), x = wall > - 1.55 && wall < 1.6 ? - 1.6 - 0.2 * lot( k, 12 ) : wall, sway = ( j: number ) => 0.42 * ( lot( k, j ) - 0.5 ), r = 0.115 + 0.12 * lot( k, 13 ) ** 1.5, far = 0.5 + 1.8 * lot( k, 14 ), y1 = foot + high;
		strands.push( strand( 'root', curved( [ [ X0 + 0.35 * t, top + 0.7, - wide / 2 + 0.45 ], [ X0 + 1.1 * t, top - 0.05, - wide / 2 + 0.85 ], [ X0 + ( x - X0 ) * 0.75, y1 + 0.5, - 0.35 ], [ x + sway( 1 ) * 0.5, y1 - 0.12, 0.3 ], [ x + sway( 2 ), foot + 0.66 * high, 0.12 + 0.6 * r ], [ x + sway( 3 ), foot + 0.33 * high, 0.1 + 0.6 * r ], [ x + sway( 4 ) + 0.1 * t, foot + 0.16, 0.2 + 0.6 * r ], [ x + sway( 5 ) + 0.3 * t, 0.5, 0.72 ], [ x + 0.5 * t, 0.06, 1.15 ], [ x + ( 0.8 + far ) * t, 0.02, 1.3 + far ] ], 5 ), [ 1.25 * r, 0.55 * r ] ) );
		if ( k % 2 ) continue;
		// ( thinner ones cross from one to the next and grow into them )
		const y = foot + high * ( 0.3 + 0.5 * lot( k, 15 ) ), to = x + 0.55 + 0.4 * lot( k, 16 );
		if ( to < - 1.5 ) strands.push( strand( 'root', curved( [ [ x, y + 0.4, 0.16 ], [ ( x + to ) / 2, y + 0.05, 0.2 ], [ to, y - 0.5, 0.16 ] ], 6 ), [ 0.05, 0.035 ] ) );

	}
	return { parts: [ { by: 'sandstone', house: together( bones( { grounds: plinth } ), body, roof, porch, steps ) }, { by: 'sandstone blocks', house: rubble } ], green: [ { on: [ 'sandstone' ], much, wild, adds: [], step: 0.28, around: 3.2, climbs: [], stranglers: [ { at: [ X0, foot + high + 1.6, - wide / 2 ], size: tree, roots } ], kinds: 'fern moss wild cover dead' } ], strands, seed: 3 };

}

// ---- a railway made a garden ( New York, 2009 )

export interface GardenWalk { long: number; wide: number; high: number; bay: number; much: number; wild: number }
export function gardenWalk( { long, wide, high, bay, much, wild }: GardenWalk = { long: 58, wide: 11, high: 8.6, bay: 14, much: 1, wild: 0.55 } ): GreenPlace {

	const s = bones(), beds: Bed[] = [], n = Math.round( long / bay ), top = high;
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
	return { parts: [ { by: 'dark deck', house: s }, brick( - 17, 20, 7, - 17, 'brick a' ), brick( 5.5, 23, 5, - 17, 'pale block' ), brick( 29, 22, 9, - 17, 'brick b' ), { by: 'road', house: ground( box( 90, 60, [ 0, 6 ] ), 'road' ) } ], green: [ { on: [ 'dark deck' ], much, wild, beds, adds: [], bare: true, step: 0.32, drift: 2.6 } ] };

}
