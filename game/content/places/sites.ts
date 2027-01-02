// Where everybody lives: from the maps of a land come the places that are settled on it, and who keeps the rest.
//
// Spirit energy decides ( energy.ts ). Where it is strong the great beasts keep their countries and the schools of those who cultivate
// have their mountains; where it is thin, ordinary people plough. Whoever needs the rarest ground chooses first: the beasts that the
// book gives a home, then the schools, the five cities, the capitals, the countries of the book, towns, villages. What is left empty
// then goes to those who want to be alone, the emptiest first: hidden valleys, ruins, hermits, old trees.
// So nobody is put anywhere by hand: each takes the best ground there is for it near where the book has it ( book.ts ).
import { RIVER_PIECE, widthOf, type LivedSite, type SiteKind } from '../../../packages/world/data.ts';
import { HOLY, LORDS, NATIONS, PLACES, whereIs, type PlaceName } from './book.ts';
import { aroundKunlun, best, clamp, Energy, farFrom, Field, lot, type Maps } from './energy.ts';
import { guardAt, hauntsOf, type Guard, type Lair, type Wilds } from './haunts.ts';

export type { Maps } from './energy.ts';
export type { Lair } from './haunts.ts';

/** Ground less steep than this takes a house without more ado; a river wider than that is not one to have running through a town, metres. */
const LEVEL = 0.13, WIDE = 20;
/** how much room is left between two places beyond what both take up, metres */
const ROOM = 300;
/** nowhere over land should it be further than this to something, metres */
const EMPTY = 3000;
/** How everybody builds who cultivates: up a mountain along one line, round a well of energy, or on both walls of a gorge. */
type School = 'axis' | 'ring' | 'walls';
/** The schools that have a mountain the book names; the others take the best that is left, so many on each side. */
const SCHOOLS: readonly { place: PlaceName; style: School; reach: number }[] = [ { place: 'taishan', style: 'axis', reach: 4200 }, { place: 'jiujing', style: 'ring', reach: 700 }, { place: 'wushan', style: 'walls', reach: 3000 } ];
const ON_EACH_SIDE: Readonly<Record<Side, number>> = { inner: 3, east: 2, west: 2, north: 2, south: 1 };
/** Small schools that keep watch over a place where hardly anybody else would live. */
const WATCHES: readonly PlaceName[] = [ 'buzhou', 'youdu', 'sanwei', 'zhangwei', 'dahuang', 'tianshan' ];
/** One city to each of the five, for a whole country round it: which way it lies, how near and how far it may be from the middle of the world, and the place that it would like to be at. */
const CITIES: readonly { five: string; way: readonly [ number, number ] | null; near: number; far: number; at?: PlaceName; /** whoever comes, comes over the sea */ harbour?: true }[] = [
	{ five: 'earth', way: null, near: 0, far: 19000 }, { five: 'wood', way: [ 1, 0 ], near: 30000, far: 50000, at: 'penglai' }, { five: 'metal', way: [ - 1, 0 ], near: 28000, far: 50000, at: 'yushan' },
	{ five: 'fire', way: [ 0, 1 ], near: 33000, far: 50000 }, { five: 'water', way: [ 0, - 1 ], near: 27000, far: 39000, harbour: true },
];
type Side = 'inner' | 'east' | 'west' | 'north' | 'south';
const sideOf = ( x: number, z: number ): Side => Math.hypot( x, z ) < 29500 ? 'inner' : Math.abs( x ) > Math.abs( z ) ? x > 0 ? 'east' : 'west' : z > 0 ? 'south' : 'north';

/** Where water stands over the sea: how deep each hollow is that has no way out, metres. Water rises from the sea and from the edge of the land, always over the lowest brim ( Barnes, Lehman and Mulla 2014 ), here in steps of half a metre. */
function hollows( low: Field, sea: number ): Field {

	const { n, v } = low, STEP = 0.5, least = low.v.reduce( ( a, b ) => Math.min( a, b ), 0 ), most = low.v.reduce( ( a, b ) => Math.max( a, b ), 0 ), on = ( h: number ): number => Math.floor( ( h - least ) / STEP );
	const heads = new Int32Array( on( most ) + 2 ).fill( - 1 ), next = new Int32Array( n * n ), full = new Float32Array( n * n ).fill( Infinity ), out = new Field( n, low.size );
	const put = ( k: number, h: number ): void => { full[ k ] = h; const s = on( h ); next[ k ] = heads[ s ]; heads[ s ] = k; };
	for ( let k = 0; k < n * n; k ++ ) { const i = k % n; if ( v[ k ] <= sea || i === 0 || i === n - 1 || k < n || k >= n * n - n ) put( k, v[ k ] ); }
	for ( let s = 0; s < heads.length; s ++ ) while ( heads[ s ] >= 0 ) {

		const k = heads[ s ], i = k % n;
		heads[ s ] = next[ k ];
		for ( const q of [ i ? k - 1 : - 1, i < n - 1 ? k + 1 : - 1, k - n, k + n ] ) if ( q >= 0 && q < n * n && full[ q ] === Infinity ) put( q, Math.max( v[ q ], full[ k ] ) );

	}
	for ( let k = 0; k < n * n; k ++ ) out.v[ k ] = full[ k ] - v[ k ];
	return out;

}

/** Adds to the lakes the water that is known to stand, wherever the ground round it lies lower than it does. */
function flooded( lake: Field, low: Field, sea: number, pieces: Float32Array ): void {

	const { n, size } = low, cell = size / n, on = ( v: number ): number => Math.min( n - 1, Math.max( 0, Math.floor( ( v + size / 2 ) / cell ) ) );
	for ( let o = 0; o < pieces.length; o += RIVER_PIECE ) {

		const ax = pieces[ o ], y = pieces[ o + 1 ], az = pieces[ o + 2 ], half = pieces[ o + 3 ], bx = pieces[ o + 4 ], bz = pieces[ o + 6 ], ux = bx - ax, uz = bz - az, r = half + cell / 2;
		if ( Math.abs( y - pieces[ o + 5 ] ) > 1e-3 || y <= sea + 0.01 || half < cell / 6 ) continue;
		for ( let j = on( Math.min( az, bz ) - r ); j <= on( Math.max( az, bz ) + r ); j ++ ) for ( let i = on( Math.min( ax, bx ) - r ); i <= on( Math.max( ax, bx ) + r ); i ++ ) {

			const k = j * n + i, x = ( i + 0.5 ) * cell - size / 2 - ax, z = ( j + 0.5 ) * cell - size / 2 - az, t = clamp( ( x * ux + z * uz ) / ( ux * ux + uz * uz || 1 ) );
			if ( ( x - ux * t ) ** 2 + ( z - uz * t ) ** 2 < r * r ) lake.v[ k ] = Math.max( lake.v[ k ], y - low.v[ k ] );

		}

	}

}

/** What a builder asks of the land, seen in cells of 96 m. */
function surveyed( maps: Maps ) {

	const { side, size, sea, height: h } = maps, N = 1024, by = side / N, cell = size / side, whole = new Field( side, size, h ), high = whole.coarser( by ), least = whole.coarser( by, 'least' ), lake = hollows( least, sea );
	if ( maps.water ) flooded( lake, least, sea, maps.water );
	const flow = new Field( side, size, maps.flow ).coarser( by, 'most' ), warm = new Field( side, size, maps.climate ).coarser( by );
	const slope = new Field( side, size, ( k ) => { const i = k % side, j = ( k - i ) / side, a = Math.min( side - 1, i + 1 ), b = Math.max( 0, i - 1 ), c = Math.min( side - 1, j + 1 ), d = Math.max( 0, j - 1 ); return Math.hypot( ( h[ j * side + a ] - h[ j * side + b ] ) / ( a - b ), ( h[ c * side + i ] - h[ d * side + i ] ) / ( c - d ) ) / cell; } );
	const lakeAt = ( k: number ): number => lake.v[ Math.floor( Math.floor( k / side ) / by ) * N + Math.floor( k % side / by ) ], river = ( f: number ): boolean => widthOf( f ) > WIDE;
	const level = new Field( side, size, ( k ) => slope.v[ k ] < LEVEL && h[ k ] > sea + 3 && lakeAt( k ) < 2 && ! river( maps.flow[ k ] ) ? 1 : 0 );
	const rounds = new Map( [ 100, 180, 250, 400, 500, 700, 900, 1100, 1300 ].map( ( r ) => [ r, level.round( r, by ) ] ) );
	const broad = new Field( side, size, ( k ) => river( maps.flow[ k ] ) || lakeAt( k ) > 2 || h[ k ] < sea ? 1 : 0 );
	const land = ( k: number ): boolean => high.v[ k ] > sea + 1, wet = ( k: number ): boolean => lake.v[ k ] > 2;
	return {
		N, sea, high, least, lake, flow, warm, land, wet, /** ground that one can live on */ firm: ( k: number ): boolean => least.v[ k ] > sea + 1.5 && ! wet( k ), steep: slope.coarser( by ),
		/** how much of the ground round a cell is level, 0 to 1 */
		level: ( r: number ): Field => rounds.get( r )!,
		/** how steep all the ground is round a cell in the mean */
		mean: slope.round( 900, by ), about: slope.round( 400, by ),
		/** how much of the ground round a cell is the sea, a lake or a river that one needs a boat for */
		drowned: broad.round( 900, by ),
		/** metres to water that one drinks, to a river too wide to have in a town, and to the sea ( below 0 in it ) */
		brook: farFrom( N, size, ( k ) => land( k ) && ( flow.v[ k ] > 1.5e6 || wet( k ) ) ), wideRiver: farFrom( N, size, ( k ) => land( k ) && ( river( flow.v[ k ] ) || wet( k ) ) ),
		sea_: farFrom( N, size, ( k ) => ! land( k ) ), ashore: farFrom( N, size, land ),
		/** how far a place stands over the country round it, metres */
		over: ( ( f ) => new Field( N, size, ( k ) => high.v[ k ] - Math.max( sea, f.v[ k ] ) ) )( high.blurred( 1800 ) ),
		near: high.blurred( 200 ),
	};

}

/** The five cities, the schools and all the others, how much spirit energy there is, and where the animals live: the same for the same land and seed. */
export function sitesOf( maps: Maps, seed: number ): { sites: LivedSite[]; spirit: Uint8Array; haunts: Lair[] } {

	const energy = new Energy( maps, seed ), S = surveyed( maps ), { N, high, steep, warm, over, brook } = S, { size } = maps, cell = size / N;
	const X = ( k: number ): number => high.x( k ), Z = ( k: number ): number => high.z( k ), field = ( f: ( k: number ) => number ): Field => new Field( N, size, ( k ) => S.firm( k ) ? f( k ) : 0 );
	const Q = energy.much.v;

	// --- what stands already
	interface Put { kind: SiteKind; x: number; z: number; size: number; name?: string; style?: string }
	const placed: Put[] = [], room = new Float32Array( N * N ).fill( 1e6 );
	/** metres from a place to the nearest of some kinds */
	const to = ( x: number, z: number, ...kinds: SiteKind[] ): number => { let d = Infinity; for ( const p of placed ) if ( kinds.includes( p.kind ) ) d = Math.min( d, Math.hypot( p.x - x, p.z - z ) ); return d; };
	const free = ( x: number, z: number, wide: number ): boolean => placed.every( ( p ) => Math.hypot( p.x - x, p.z - z ) > p.size + wide + ROOM );
	const put = ( kind: SiteKind, k: number, wide: number, more: { name?: string; style?: string } = {} ): Put => {

		const one = { kind, x: Math.round( X( k ) ), z: Math.round( Z( k ) ), size: Math.round( wide ), ...more }, r = Math.ceil( 9000 / cell ), i = k % N, j = ( k - i ) / N;
		placed.push( one );
		for ( let b = Math.max( 0, j - r ); b <= Math.min( N - 1, j + r ); b ++ ) for ( let a = Math.max( 0, i - r ); a <= Math.min( N - 1, i + r ); a ++ ) room[ b * N + a ] = Math.min( room[ b * N + a ], Math.hypot( a - i, b - j ) * cell );
		return one;

	};
	/** the cells within some metres of a place, by how well each would do; the best that is still free */
	const nearBest = ( [ x, z ]: readonly number[], reach: number, score: ( k: number, d: number ) => number, wide: number | ( ( k: number ) => number ), least = 0 ): number => {

		const c = high.in( x, z ), ci = c % N, cj = ( c - ci ) / N, r = Math.ceil( reach / cell ), all: [ number, number ][] = [];
		for ( let j = Math.max( 0, cj - r ); j <= Math.min( N - 1, cj + r ); j ++ ) for ( let i = Math.max( 0, ci - r ); i <= Math.min( N - 1, ci + r ); i ++ ) {

			const k = j * N + i, d = Math.hypot( X( k ) - x, Z( k ) - z );
			if ( d > reach || ! S.firm( k ) ) continue;
			const s = score( k, d );
			if ( s > least ) all.push( [ s, k ] );

		}
		return all.sort( ( a, b ) => b[ 0 ] - a[ 0 ] || a[ 1 ] - b[ 1 ] ).find( ( [ , k ] ) => free( X( k ), Z( k ), typeof wide === 'number' ? wide : wide( k ) ) )?.[ 1 ] ?? - 1;

	};
	/** the widest round that is level enough, of some */
	const widest = ( k: number, radii: readonly number[], least: number ): number => radii.find( ( r ) => S.level( r ).v[ k ] >= least ) ?? radii.at( - 1 )!;
	// ( a name is given once to each kind of place )
	const called = ( kind: SiteKind, x: number, z: number, reach: number ): string | undefined => {

		const given = new Set( placed.filter( ( p ) => p.kind === kind ).map( ( p ) => p.name ) );
		return Object.values( PLACES ).map( ( p ): [ number, string ] => { const [ a, b ] = whereIs( p ); return [ Math.hypot( a - x, b - z ), p.name ]; } ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] ).find( ( [ d, name ] ) => d < reach && ! given.has( name ) )?.[ 1 ];

	};

	/** how much of the day's sun a place has: none where a mountain in the south stands higher than the sun at noon */
	const sunny = ( k: number ): number => { const x = X( k ), z = Z( k ), from = high.v[ k ] + 15; let up = 0; for ( let d = cell; d < 9000; d *= 1.15 ) up = Math.max( up, ( high.at( x, z + d ) - from ) / d ); return clamp( ( 1.6 - up ) / 0.9 ); };

	// --- the great beasts: in the hollows of their countries, on ground that one can stand on, and where the sun comes
	const taken: [ number, number ][] = LORDS.filter( ( l ) => ! l.seeks ).map( ( l ) => whereIs( PLACES[ l.place ] ) ), guards: Guard[] = [];
	for ( const { place, beast, spring, seeks, reach = 1300 } of LORDS ) {

		const target = whereIs( PLACES[ place ] ), stand = ( k: number ): number => 0.2 + S.level( 180 ).v[ k ] + 0.5 * clamp( 1 - steep.v[ k ] / 0.6 ), hollow = ( k: number ): number => 0.4 + energy.held.v[ k ];
		const like = seeks === 'tall' ? ( k: number ): number => clamp( ( over.v[ k ] + 400 ) / 900 ) * clamp( high.v[ k ] / 700 ) : seeks === 'waste' ? ( k: number ): number => warm.v[ k ] > 0.6 ? 1 : 0.05 : ( k: number ): number => steep.v[ k ] < 0.4 ? 1 : 0.1;
		const k = nearBest( target, reach, ( k, d ) => stand( k ) * hollow( k ) * ( 0.1 + 0.9 * sunny( k ) ) * ( seeks ? like( k ) * clamp( ( Math.min( ...taken.map( ( [ a, b ] ) => Math.hypot( a - X( k ), b - Z( k ) ) ) ) - 2500 ) / 1500 ) : Math.exp( - ( ( d / 700 ) ** 2 ) ) ), 300 );
		if ( k < 0 ) throw new Error( `sites: no ground for ${ beast } near ${ PLACES[ place ].name }` );
		const p = put( 'hidden', k, 300, { name: PLACES[ place ].name, style: beast } );
		if ( seeks ) { taken.push( [ p.x, p.z ] ); energy.spring( p.x, p.z, spring ); }
		guards.push( { kind: beast, x: p.x, z: p.z, reach: 900 } );

	}
	const lords = placed.slice(), fromLords = farFrom( N, size, ( ( is ) => ( k: number ) => is.has( k ) )( new Set( lords.map( ( p ) => high.in( p.x, p.z ) ) ) ) ).v;

	// --- the schools: strong energy, a mountain that looks far, and some level ground on it
	const shaped = Object.values( PLACES ).filter( ( p ) => 'shaped' in p && p.shaped ).map( ( p ) => high.in( ...whereIs( p ) ) ), fromShaped = farFrom( N, size, ( ( is ) => ( k: number ) => is.has( k ) )( new Set( shaped ) ) ).v;
	const guard = ( k: number ): number => clamp( ( fromLords[ k ] - 2200 ) / 800 ), view = ( k: number ): number => 0.45 + 0.55 * clamp( over.v[ k ] / 260 );
	// ( it has its gate at the foot and its hall high over it, with a stair between that one can climb: so level ground lies not far off, some hundred metres lower )
	const valley = new Field( N, size, ( k ) => S.land( k ) && ! S.wet( k ) && S.level( 100 ).v[ k ] > 0.6 ? high.v[ k ] : 1e6 ).coarser( 4, 'least' );
	const climb = new Field( valley.n, size, ( k ) => { const i = k % valley.n, j = ( k - i ) / valley.n; let low = 1e6; for ( let b = Math.max( 0, j - 4 ); b <= Math.min( valley.n - 1, j + 4 ); b ++ ) for ( let a = Math.max( 0, i - 4 ); a <= Math.min( valley.n - 1, i + 4 ); a ++ ) if ( ( a - i ) ** 2 + ( b - j ) ** 2 < 17 ) low = Math.min( low, valley.v[ b * valley.n + a ] ); return low; } );
	const stands = ( k: number ): number => { const rise = high.v[ k ] - climb.v[ climb.in( X( k ), Z( k ) ) ]; return clamp( rise / 380, 0.03 ) * clamp( ( 1500 - rise ) / 700, 0.03 ); };
	const mount = field( ( k ) => aroundKunlun( X( k ), Z( k ) ) ? 0 : Q[ k ] * clamp( S.level( 250 ).v[ k ] / 0.45 ) * clamp( S.level( 100 ).v[ k ] / 0.6 ) * guard( k ) * clamp( ( fromShaped[ k ] - 1300 ) / 500, 0.05 ) * view( k ) * clamp( ( high.v[ k ] - 120 ) / 250 ) * clamp( 1.8 - S.mean.v[ k ] / 1.2, 0.05 ) * clamp( 1.3 - S.drowned.v[ k ] / 0.03, 0.02 ) * stands( k ) );
	for ( const { place, style, reach } of SCHOOLS ) {

		const k = nearBest( whereIs( PLACES[ place ] ), reach, ( k, d ) => ( place === 'jiujing' ? S.level( 250 ).v[ k ] + 0.05 : mount.v[ k ] + 0.02 * S.level( 250 ).v[ k ] ) * Math.exp( - ( ( d / reach ) ** 2 ) ), 900 );
		if ( k < 0 ) throw new Error( `sites: no mountain for the school at ${ place }` );
		put( 'sect', k, 900, { name: PLACES[ place ].name, style } );

	}
	const eastern = whereIs( PLACES.penglai ), left = { ...ON_EACH_SIDE };
	best( mount, { least: 0.035, apart: 9000, taken: ( k ) => {

		const x = X( k ), z = Z( k ), side = sideOf( x, z );
		// ( the city of the east has the island that stands in the sea )
		if ( ! left[ side ] || ! free( x, z, 700 ) || to( x, z, 'sect' ) < 9500 || Math.hypot( x - eastern[ 0 ], z - eastern[ 1 ] ) < 6500 ) return false;
		left[ side ] --;
		put( 'sect', k, 700, { name: called( 'sect', x, z, 9000 ), style: over.v[ k ] < - 60 && energy.held.v[ k ] > 0.5 ? 'walls' : 'axis' } );
		return true;

	} } );
	for ( const place of WATCHES ) {

		if ( placed.some( ( p ) => p.kind === 'sect' && p.name === PLACES[ place ].name ) ) continue;
		const k = nearBest( whereIs( PLACES[ place ] ), 4500, ( k, d ) => ( 0.15 + Q[ k ] ) * clamp( S.level( 180 ).v[ k ] / 0.5, 0.05 ) * ( 0.4 + view( k ) ) * clamp( ( fromLords[ k ] - 1500 ) / 800 ) * Math.exp( - ( ( d / 3500 ) ** 2 ) ) * clamp( 1.8 - S.about.v[ k ], 0.05 ) * ( 0.1 + stands( k ) ), 450 );
		if ( k >= 0 && to( X( k ), Z( k ), 'sect' ) > 5000 ) { const p = put( 'sect', k, 450, { name: PLACES[ place ].name, style: 'axis' } ); energy.spring( p.x, p.z, 0.45, 800 ); }

	}

	// ( where a school stands a vein comes up, or it would not be there )
	for ( const p of placed ) if ( p.kind === 'sect' && p.size > 500 ) energy.spring( p.x, p.z, p.size > 800 ? 0.65 : 0.5, 1000 );

	// --- the cities: a whole round of level ground, energy that is neither thin nor a beast's, and schools within reach
	for ( const { five, way, near, far, at, harbour } of CITIES ) {

		const schools = placed.filter( ( p ) => p.kind === 'sect' ), goal = at && whereIs( PLACES[ at ] ), wide = ( k: number ): number => widest( k, [ 1300, 1100, 900 ], 0.62 );
		const fit = field( ( k ) => {

			const x = X( k ), z = Z( k ), r = Math.hypot( x, z );
			if ( r < near || r > far || S.level( 900 ).v[ k ] < 0.2 || aroundKunlun( x, z ) ) return 0;
			const towards = way ? clamp( ( ( x * way[ 0 ] + z * way[ 1 ] ) / ( r + 1 ) - 0.6 ) / 0.3 ) : 1, d = Math.min( ...schools.map( ( p ) => Math.hypot( p.x - x, p.z - z ) ) ), home = goal ? 0.001 + Math.exp( - ( ( Math.hypot( goal[ 0 ] - x, goal[ 1 ] - z ) / 5000 ) ** 2 ) ) : 1;
			return ( S.level( 900 ).v[ k ] ** 2 + 0.5 * S.level( 1300 ).v[ k ] ) * clamp( 1.3 - S.mean.v[ k ] / 0.4, 0.01 ) ** 2 * clamp( 1.3 - S.drowned.v[ k ] / 0.15, 0.05 ) * towards * home * ( 0.35 + clamp( ( Q[ k ] - 0.1 ) / 0.12 ) ) * clamp( ( fromLords[ k ] - 2600 ) / 800 ) * clamp( ( d - 2600 ) / 800 ) * Math.exp( - ( ( d / 16000 ) ** 2 ) ) * ( S.brook.v[ k ] < 1500 ? 1 : 0.5 ) * ( harbour ? Math.exp( - ( ( S.sea_.v[ k ] / 4000 ) ** 2 ) ) : 1 );

		} );
		const [ k ] = best( fit, { least: 1e-4, apart: 1000, most: 1, taken: ( k ) => free( X( k ), Z( k ), wide( k ) ) } );
		if ( k === undefined ) throw new Error( `sites: no ground for the city of ${ five }` );
		const p = put( 'city', k, wide( k ), { name: at ? PLACES[ at ].name : called( 'city', X( k ), Z( k ), 2e4 ), style: five } );
		energy.spring( p.x, p.z, 0.4, 1100 );

	}

	// --- ordinary people: level ground by fresh water, mild, where energy is thin and no beast eats them
	const mild = ( k: number ): number => clamp( 1 - Math.abs( warm.v[ k ] - 0.5 ) / 0.13 ), dry = ( k: number ): number => clamp( ( S.brook.v[ k ] - 40 ) / 60 ) * clamp( ( high.v[ k ] - S.sea - 3 ) / 3 );
	const live = field( ( k ) => aroundKunlun( X( k ), Z( k ) ) ? 0 : mild( k ) * ( high.v[ k ] < 620 ? 1 : 0 ) * clamp( ( 0.4 - Q[ k ] ) / 0.1 ) * clamp( ( fromLords[ k ] - 2600 ) / 900 ) * clamp( ( fromShaped[ k ] - ( sideOf( X( k ), Z( k ) ) === 'inner' ? 900 : 3600 ) ) / 500 ) );
	const hamlet = field( ( k ) => live.v[ k ] * clamp( ( S.level( 180 ).v[ k ] - 0.45 ) / 0.45 ) * dry( k ) * clamp( ( S.sea_.v[ k ] - 220 ) / 60 ) * clamp( ( 1100 - brook.v[ k ] ) / 700 ) );
	/** how many villages there could be round a place */
	const could = best( hamlet, { least: 0.5, apart: 2300 } ), around = ( x: number, z: number, r: number ): number => could.reduce( ( n, k ) => n + ( Math.hypot( X( k ) - x, Z( k ) - z ) < r ? 1 : 0 ), 0 );
	// ( a capital's ground is level over all of it, with its river beside it )
	const seat = field( ( k ) => {

		if ( live.v[ k ] < 0.2 || S.level( 900 ).v[ k ] < 0.42 ) return 0;
		const beside = S.wideRiver.v[ k ];
		return live.v[ k ] * S.level( 900 ).v[ k ] ** 4 * ( 0.4 + S.level( 1300 ).v[ k ] ) * clamp( 1.6 - S.mean.v[ k ] / 0.1, 0.02 ) * clamp( 1.3 - S.drowned.v[ k ] / 0.02, 0.01 ) * ( beside < 3000 ? 1 : 0.75 ) * clamp( around( X( k ), Z( k ), 11000 ) / 14, 0.1, 1.2 );

	} );
	best( seat, { least: 0.0005, apart: 11500, most: 4, taken: ( k ) => {

		const x = X( k ), z = Z( k ), wide = widest( k, [ 1300, 1100, 900 ], 0.62 );
		if ( ! free( x, z, wide ) || to( x, z, 'city' ) < 12000 || to( x, z, 'sect' ) < 3500 ) return false;
		put( 'capital', k, wide, { name: called( 'capital', x, z, 2e4 ) } );
		return true;

	} } );

	// --- the countries of the book, each near where the book has it. They are not as other people, for they have lived on springs of energy from their fathers' fathers on
	for ( const [ key, told ] of Object.entries( NATIONS ) ) {

		const wide = ( k: number ): number => Math.min( told.wide, widest( k, [ 500, 400, 250, 180 ], 0.6 ) + ( told.wide > 400 ? 20 : 0 ) );
		const k = nearBest( whereIs( told ), 6500, ( k, d ) => clamp( S.level( told.wide > 300 ? 400 : 250 ).v[ k ] / 0.8, 0.03 ) * clamp( S.level( 180 ).v[ k ] / 0.8, 0.05 ) * ( 0.35 + 0.65 * clamp( ( 1800 - brook.v[ k ] ) / 1200 ) ) * ( 0.3 + 0.7 * dry( k ) ) * clamp( 0.5 - steep.v[ k ], 0, 0.3 ) * clamp( 1.4 - S.about.v[ k ] / 0.4, 0.1 ) * clamp( ( S.sea_.v[ k ] - 180 ) / 80, 0.05 ) * clamp( ( fromLords[ k ] - 900 ) / 500 ) * clamp( ( to( X( k ), Z( k ), 'city', 'capital' ) - 2500 ) / 1000 ) * clamp( ( to( X( k ), Z( k ), 'nation' ) - 2300 ) / 600, 0.01 ) * Math.exp( - ( ( d / 2600 ) ** 2 ) ), wide );
		if ( k < 0 ) throw new Error( `sites: no ground for the country ${ told.name }` );
		const p = put( 'nation', k, wide( k ), { name: told.name, style: key } );
		if ( sideOf( p.x, p.z ) !== 'inner' && energy.at( p.x, p.z ) < 0.4 || energy.at( p.x, p.z ) < 0.25 ) energy.spring( p.x, p.z, 0.45, 700 );

	}

	const inhabited = ( x: number, z: number ): number => to( x, z, 'capital', 'city', 'town', 'nation' );
	// the village one is born in: at the foot of the first school, a walk from it and not at its door
	const first = placed.find( ( p ) => p.kind === 'sect' )!, born = nearBest( [ first.x, first.z ], 5000, ( k, d ) => clamp( S.level( 180 ).v[ k ] / 0.9, 0.05 ) * clamp( ( 1600 - brook.v[ k ] ) / 900, 0.1 ) * dry( k ) * mild( k ) * clamp( ( d - 1500 ) / 600 ) * clamp( ( 5000 - d ) / 2500 ) * clamp( ( fromLords[ k ] - 1800 ) / 600 ), 200 );
	if ( born >= 0 ) put( 'village', born, widest( born, [ 250, 180 ], 0.8 ), { name: first.name, style: countryAt( X( born ), Z( born ) ) } );
	const borough = field( ( k ) => live.v[ k ] < 0.2 ? 0 : live.v[ k ] * clamp( ( S.level( 400 ).v[ k ] - 0.5 ) / 0.35 ) * clamp( ( 1600 - brook.v[ k ] ) / 900, 0.1 ) * dry( k ) * clamp( 1.6 - S.about.v[ k ] / 0.15, 0.02 ) * clamp( ( S.sea_.v[ k ] - 420 ) / 80 ) * clamp( around( X( k ), Z( k ), 5000 ) / 4, 0.3, 1.2 ) * ( S.wideRiver.v[ k ] < 450 ? 0.05 : S.wideRiver.v[ k ] < 1600 ? 1 : 0.8 ) );
	best( borough, { least: 0.14, apart: 6000, most: 22, taken: ( k ) => {

		const x = X( k ), z = Z( k ), wide = widest( k, [ 500, 400 ], 0.75 );
		if ( ! free( x, z, wide ) || to( x, z, 'capital' ) < 5000 || to( x, z, 'city' ) < 4500 || to( x, z, 'nation' ) < 2200 || to( x, z, 'sect' ) < 2600 ) return false;
		put( 'town', k, wide, { name: called( 'town', x, z, 6000 ), style: countryAt( x, z ) } );
		return true;

	} } );

	// --- at the foot of every school its market, on level ground below it where one comes up
	for ( const school of placed.filter( ( p ) => p.kind === 'sect' ) ) {

		const up = high.v[ high.in( school.x, school.z ) ], k = nearBest( [ school.x, school.z ], 4800, ( k, d ) => clamp( S.level( 180 ).v[ k ] / 0.8, 0.04 ) * clamp( ( d - school.size - 400 ) / 500 ) * clamp( ( up - high.v[ k ] + 60 ) / 200, 0.05 ) * Math.exp( - ( ( ( d - 1700 ) / 1500 ) ** 2 ) ) * ( 0.5 + 0.5 * clamp( ( 1500 - brook.v[ k ] ) / 900 ) ) * clamp( ( fromLords[ k ] - 1200 ) / 500 ) * dry( k ), 250 );
		if ( k >= 0 ) put( 'market', k, school.size > 500 ? widest( k, [ 250, 180 ], 0.7 ) : 150, { name: school.name } );

	}

	best( hamlet, { least: 0.34, apart: 2250, most: 92, taken: ( k ) => {

		const x = X( k ), z = Z( k ), wide = S.level( 250 ).v[ k ] > 0.85 ? 180 + 70 * lot( seed, k, 9 ) : 150 + 30 * lot( seed, k, 9 );
		if ( ! free( x, z, wide ) || inhabited( x, z ) < 1700 || to( x, z, 'sect', 'market' ) < 1700 || to( x, z, 'village' ) < 2250 ) return false;
		put( 'village', k, wide, { style: countryAt( X( k ), Z( k ) ) } );
		return true;

	} } );

	// --- the trees that have one home
	for ( const { plant, reach, by, ...told } of HOLY ) {

		const k = nearBest( whereIs( told ), reach, ( k, d ) => ( by === 'river' ? clamp( 1.3 - S.wideRiver.v[ k ] / 700, 0.05 ) * dry( k ) : by === 'sea' ? clamp( 1.3 - S.sea_.v[ k ] / 400, 0.05 ) : by === 'slope' ? clamp( steep.v[ k ] / 0.2, 0.1 ) : by === 'high' ? clamp( ( over.v[ k ] + 100 ) / 500, 0.05 ) : 1 ) * clamp( ( 0.75 - steep.v[ k ] ) / 0.3, 0.02 ) * ( 0.1 + S.level( 100 ).v[ k ] + ( by === 'slope' ? 0.5 : 0 ) ) * ( 0.5 + Q[ k ] ) * Math.exp( - ( ( d / reach ) ** 2 ) ), 60 );
		if ( k >= 0 ) put( 'landmark', k, 60, { style: plant } );

	}

	// --- shrines, where whoever goes by stops: on passes, at springs, in the bends of great rivers
	const shrine = ( style: string, most: number, apart: number, least: number, score: Field ): void => { best( score, { least, apart, most, taken: ( k ) => { const x = X( k ), z = Z( k ); if ( ! free( x, z, 40 ) || to( x, z, 'shrine' ) < apart || placed.some( ( p ) => Math.hypot( p.x - x, p.z - z ) < 900 ) ) return false; put( 'shrine', k, 40, { name: called( 'shrine', x, z, 2500 ), style } ); return true; } } ); };
	const b = Math.round( 380 / cell ), { v: f } = S.near, inside = ( k: number ): boolean => { const i = k % N, j = ( k - i ) / N; return i >= 2 * b && j >= 2 * b && i < N - 2 * b && j < N - 2 * b; };
	const pass = field( ( k ) => {

		if ( ! inside( k ) || high.v[ k ] < 120 || steep.v[ k ] > 0.55 ) return 0;
		// ( ground that falls two ways and rises the two between )
		const rise = [ 1, N + 1, N, N - 1 ].map( ( s ) => ( f[ k + b * s ] + f[ k - b * s ] - 2 * f[ k ] ) / ( s === 1 || s === N ? 1 : 2 ) ), up = Math.max( ...rise ), down = - Math.min( ...rise );
		return clamp( Math.min( up, down ) / 110 ) * clamp( ( 0.5 - steep.v[ k ] ) / 0.25 ) * clamp( room[ k ] / 2500, 0.3 );

	} );
	shrine( 'pass', 26, 4200, 0.3, pass );
	const stream = ( least: number, most: number ) => ( k: number ): boolean => S.land( k ) && S.flow.v[ k ] > least && S.flow.v[ k ] < most, great = new Field( N, size, ( k ) => stream( 2.5e7, 1e12 )( k ) ? 1 : 0 ), many = great.round( 900 ), [ mx, mz ] = [ new Field( N, size, ( k ) => great.v[ k ] * X( k ) ).round( 900 ), new Field( N, size, ( k ) => great.v[ k ] * Z( k ) ).round( 900 ) ];
	// ( where a river bends, the middle of it within a round lies to one side of the round's; on the outer bank one sees it come and go )
	shrine( 'bend', 18, 5000, 0.25, field( ( k ) => { const d = S.wideRiver.v[ k ]; return d < 90 || d > 330 || many.v[ k ] < 0.02 ? 0 : clamp( Math.hypot( mx.v[ k ] / many.v[ k ] - X( k ), mz.v[ k ] / many.v[ k ] - Z( k ) ) / 450 ) * clamp( ( 0.3 - steep.v[ k ] ) / 0.15 ) * dry( k ) * clamp( room[ k ] / 2500, 0.3 ); } ) );
	shrine( 'spring', 18, 4500, 0.2, field( ( k ) => ! stream( 2.5e5, 1.2e6 )( k ) ? 0 : clamp( ( steep.v[ k ] - 0.08 ) / 0.15 ) * clamp( ( 0.6 - steep.v[ k ] ) / 0.2 ) * ( 0.3 + energy.held.v[ k ] ) * ( 0.3 + Q[ k ] ) * clamp( room[ k ] / 2500, 0.3 ) ) );

	// --- and the rest, the emptiest land first
	const wilds: Wilds = {
		high, steep, warm, fresh: new Field( N, size, ( k ) => ( S.land( k ) && ( S.wet( k ) || widthOf( S.flow.v[ k ] ) > 25 ) ? - 1 : brook.v[ k ] ) ), sea: new Field( N, size, ( k ) => S.land( k ) ? S.sea_.v[ k ] : - S.ashore.v[ k ] ),
		people: new Field( N, size ), school: new Field( N, size ),
	};
	const had = new Map( guards.map( ( g ): [ string, number ] => [ g.kind, 1 ] ) ), alone = ( k: number ): number => clamp( ( room[ k ] - 1100 ) / 2200 ), onLand = new Field( N, size, ( k ) => S.land( k ) ? 1 : 0 ).round( 500 );
	const hide = ( k: number ): void => { const style = guardAt( X( k ), Z( k ), wilds, had, seed ), p = put( 'hidden', k, 120 + 60 * lot( seed, k, 5 ), { name: called( 'hidden', X( k ), Z( k ), 2500 ), style } ); energy.spring( p.x, p.z, 0.45 + 0.15 * lot( seed, k, 6 ), 500 ); guards.push( { kind: style, x: p.x, z: p.z, reach: 500 } ); };
	const ruined = ( k: number ): void => { put( 'ruin', k, 110 + 80 * lot( seed, k, 7 ), { name: called( 'ruin', X( k ), Z( k ), 2500 ) } ); }, hermit = ( k: number ): void => { put( 'hermitage', k, 50 + 30 * lot( seed, k, 8 ) ); };
	// ( which single tree stands somewhere goes by how warm it is and how high )
	const oldTree = ( k: number ): string => { const w = warm.v[ k ], c = lot( seed, k, 12 ); return w > 0.64 ? 'dead-tree' : w < 0.3 || high.v[ k ] > 1900 ? c < 0.5 ? 'spruce' : 'old-plum' : steep.v[ k ] > 0.35 ? 'greeting-pine' : Z( k ) > 14000 ? c < 0.6 ? 'giant-tree' : 'umbrella-tree' : c < 0.35 ? 'gold-ginkgo' : c < 0.6 ? 'flame-maple' : c < 0.8 ? 'wrung-cypress' : 'paulownia'; };
	const tree = ( k: number ): void => { put( 'landmark', k, 40, { style: oldTree( k ) } ); };
	const fill = ( most: number, apart: number, least: number, kind: SiteKind, wide: number, score: ( k: number ) => number, lay: ( k: number ) => void ): void => { best( field( ( k ) => room[ k ] < 1100 ? 0 : score( k ) ), { least, apart, most, taken: ( k ) => { const x = X( k ), z = Z( k ); if ( ! free( x, z, wide ) || room[ k ] < 1100 || to( x, z, kind ) < apart ) return false; lay( k ); return true; } } ); };
	// ( where there was energy once: at the veins, away from what is left of it )
	fill( 17, 8000, 0.12, 'ruin', 190, ( k ) => alone( k ) ** 2 * clamp( S.level( 180 ).v[ k ] / 0.6 ) * clamp( ( 0.5 - Q[ k ] ) / 0.15 ) * ( 0.35 + 0.65 * clamp( 3 * energy.veins.at( X( k ), Z( k ) ) ) ), ruined );
	fill( 62, 4400, 0.12, 'hidden', 180, ( k ) => alone( k ) * energy.held.v[ k ] * clamp( ( 0.75 - steep.v[ k ] ) / 0.35 ) * ( 0.4 + S.level( 100 ).v[ k ] ) * onLand.v[ k ], hide );
	fill( 54, 3800, 0.1, 'hermitage', 80, ( k ) => alone( k ) * clamp( ( Q[ k ] - 0.1 ) / 0.12 ) * clamp( S.level( 100 ).v[ k ] / 0.5 ) * clamp( ( over.v[ k ] + 60 ) / 200 ) * clamp( ( 1800 - brook.v[ k ] ) / 1200, 0.3 ), hermit );
	fill( 14, 6000, 0.2, 'landmark', 40, ( k ) => alone( k ) * clamp( ( 0.5 - steep.v[ k ] ) / 0.2 ) * clamp( ( over.v[ k ] + 20 ) / 60 ), tree );
	// what is still further from everything than it should be: whatever the ground there is good for
	for ( let turn = 0; turn < 120; turn ++ ) {

		let k = - 1;
		for ( let q = 0; q < N * N; q ++ ) if ( room[ q ] > EMPTY && S.land( q ) && ! S.wet( q ) && onLand.v[ q ] > 0.45 && ( k < 0 || room[ q ] > room[ k ] ) ) k = q;
		if ( k < 0 ) break;
		const at = nearBest( [ X( k ), Z( k ) ], 1300, ( q, d ) => ( 0.1 + S.level( 100 ).v[ q ] ) * clamp( ( 0.9 - steep.v[ q ] ) / 0.4, 0.02 ) * ( 1 - d / 2600 ), 120 ), q = at < 0 ? k : at, few = ( kind: SiteKind, apart: number ): boolean => to( X( q ), Z( q ), kind ) > apart;
		if ( S.level( 180 ).v[ q ] > 0.5 && few( 'ruin', 5500 ) ) ruined( q );
		else if ( energy.held.v[ q ] > 0.25 && few( 'hidden', 4400 ) ) hide( q );
		else if ( few( 'hermitage', 4400 ) && steep.v[ q ] < 0.6 ) hermit( q );
		else if ( few( 'landmark', 4000 ) ) tree( q );
		else if ( few( 'hidden', 4000 ) ) hide( q );
		else ruined( q );

	}

	// --- and who lives there that is no man
	const near = ( ...kinds: SiteKind[] ): Field => farFrom( N, size, ( ( is ) => ( k: number ) => is.has( k ) )( new Set( placed.filter( ( p ) => kinds.includes( p.kind ) ).map( ( p ) => high.in( p.x, p.z ) ) ) ) );
	wilds.people = near( 'village', 'town', 'capital', 'nation', 'city', 'market' ); wilds.school = near( 'sect' );
	const coarse = Object.fromEntries( Object.entries( wilds ).map( ( [ key, f ] ) => [ key, ( f as Field ).coarser( 2 ) ] ) ) as unknown as Wilds;
	return {
		sites: placed.map( ( p ): LivedSite => ( { ...p, qi: Math.round( 1e3 * energy.at( p.x, p.z ) ) / 1e3, five: energy.five( p.x, p.z ), seed: Math.floor( lot( seed, p.x, p.z ) * 2 ** 31 ) } ) ),
		spirit: energy.written(), haunts: hauntsOf( coarse, energy, guards, seed ),
	};

	/** Whose country that is: the nearest capital's. */
	function countryAt( x: number, z: number ): string | undefined {

		const near = placed.filter( ( p ) => p.kind === 'capital' ).sort( ( a, b ) => Math.hypot( a.x - x, a.z - z ) - Math.hypot( b.x - x, b.z - z ) )[ 0 ];
		return near?.name?.toLowerCase();

	}


}
