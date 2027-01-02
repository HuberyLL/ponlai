// Spirit energy: how much there is at every place of a land, and of what it is.
//
// It is taken from what is said of the breath of the earth: it comes of mountains, and most of it of the one in their middle; it runs
// along their ridges, and where many ridges come together runs a vein of it; "on the wind it is scattered, and at water it
// halts", so hollows among hills and ground near water hold it, and what stands out into the wind loses it. Plains have little.
// Everywhere there is something of all five: metal, wood, water, fire and earth. Which of them leads goes by the quarter
// of the world, and by what the land is there.
//
// Everything follows from the maps of the land and the seed. Beside it here is what is asked of such maps.
import { LORDS, PLACES, SPRINGS, whereIs, type PlaceName } from './book.ts';

/** What the land is, `side` by `side` places row by row from the north: how high, how much ground drains through a place ( m² ), how loose it is, and how warm and dry, 0 snow to 1 burnt. `size`: how wide all of it is, metres, its middle at 0, 0. */
export interface Maps { side: number; size: number; sea: number; height: Float32Array; flow: Float32Array; loose: Float32Array; climate: Float32Array; /** the pieces of its rivers and lakes, if they are known ( packages/world/land/rivers.ts ): a lake dammed by a wall narrower than a cell of the maps is found only by them */ water?: Float32Array }

export const clamp = ( v: number, low = 0, high = 1 ): number => v < low ? low : v > high ? high : v;
/** A lot between 0 and 1 for whoever asks with the same numbers. */
export const lot = ( ...of: number[] ): number => {

	let h = 0x811c9dc5;
	for ( const v of of ) { h = Math.imul( h ^ ( v | 0 ), 0x01000193 ); h = Math.imul( h ^ h >>> 15, 0x2c1b3c6d ); h = Math.imul( h ^ h >>> 12, 0x297a2d39 ); h ^= h >>> 15; }
	return ( h >>> 0 ) / 4294967296;

};

/** A square of numbers over the whole land. */
export class Field {

	readonly n: number;
	readonly size: number;
	readonly cell: number;
	readonly v: Float32Array;

	constructor( n: number, size: number, v: Float32Array | ( ( k: number ) => number ) = new Float32Array( n * n ) ) {

		this.n = n;
		this.size = size;
		this.cell = size / n;
		if ( v instanceof Float32Array ) this.v = v;
		else { this.v = new Float32Array( n * n ); for ( let k = 0; k < n * n; k ++ ) this.v[ k ] = v( k ); }

	}

	/** where the middle of a cell lies */
	x( k: number ): number { return ( k % this.n + 0.5 ) * this.cell - this.size / 2; }
	z( k: number ): number { return ( Math.floor( k / this.n ) + 0.5 ) * this.cell - this.size / 2; }
	/** which cell a place is in */
	in( x: number, z: number ): number { const on = ( v: number ): number => clamp( Math.floor( ( v + this.size / 2 ) / this.cell ), 0, this.n - 1 ); return on( z ) * this.n + on( x ); }
	/** between the cells */
	at( x: number, z: number ): number {

		const { n, v } = this, u = clamp( ( x + this.size / 2 ) / this.cell - 0.5, 0, n - 1 ), w = clamp( ( z + this.size / 2 ) / this.cell - 0.5, 0, n - 1 ), i = Math.min( n - 2, Math.floor( u ) ), j = Math.min( n - 2, Math.floor( w ) ), a = u - i, b = w - j, k = j * n + i;
		return ( v[ k ] * ( 1 - a ) + v[ k + 1 ] * a ) * ( 1 - b ) + ( v[ k + n ] * ( 1 - a ) + v[ k + n + 1 ] * a ) * b;

	}

	/** `k` cells to one: their mean, or the least or the most of them */
	coarser( k: number, how: 'mean' | 'least' | 'most' = 'mean' ): Field {

		const n = this.n / k, out = new Field( n, this.size );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			let sum = 0, low = Infinity, high = - Infinity;
			for ( let b = 0; b < k; b ++ ) for ( let a = 0; a < k; a ++ ) { const v = this.v[ ( j * k + b ) * this.n + i * k + a ]; sum += v; if ( v < low ) low = v; if ( v > high ) high = v; }
			out.v[ j * n + i ] = how === 'mean' ? sum / k / k : how === 'least' ? low : high;

		}
		return out;

	}

	/** Every place as the mean round it, near ones for more: three boxes one after the other come to a bell of that width ( metres ). */
	blurred( wide: number ): Field {

		const { n } = this, half = Math.max( 1, Math.round( ( Math.sqrt( 4 * ( wide / this.cell ) ** 2 + 1 ) - 1 ) / 2 ) ), along = ( from: Float32Array, to: Float32Array, step: number, row: number ): void => {

			for ( let r = 0; r < n; r ++ ) {

				const o = r * row, last = o + ( n - 1 ) * step;
				let sum = from[ o ] * ( half + 1 );
				for ( let k = 1; k <= half; k ++ ) sum += from[ Math.min( last, o + k * step ) ];
				for ( let k = 0, p = o; k < n; k ++, p += step ) { to[ p ] = sum / ( 2 * half + 1 ); sum += ( k + half + 1 < n ? from[ p + ( half + 1 ) * step ] : from[ last ] ) - ( k >= half ? from[ p - half * step ] : from[ o ] ); }

			}

		};
		let a: Float32Array = this.v, b: Float32Array = new Float32Array( n * n );
		for ( let turn = 0; turn < 3; turn ++ ) for ( const [ step, row ] of [ [ 1, n ], [ n, 1 ] ] ) { const to = b; along( a, to, step, row ); b = a === this.v ? new Float32Array( n * n ) : a; a = to; }
		return new Field( n, this.size, a );

	}

	/** The mean over a whole round of ground, of radius `r` metres, as if beyond the land's edge were nothing; asked at the cells of a field `k` times as coarse. */
	round( r: number, k = 1 ): Field {

		const { n, v, cell } = this, rows = new Float64Array( n * ( n + 1 ) ), m = n / k, out = new Field( m, this.size ), reach = Math.floor( r / cell ), half = Array.from( { length: reach + 1 }, ( _, d ) => Math.floor( Math.sqrt( ( r / cell ) ** 2 - d * d ) ) );
		const many = half.reduce( ( s, h, d ) => s + ( 2 * h + 1 ) * ( d ? 2 : 1 ), 0 );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0, o = j * ( n + 1 ), s = 0; i < n; i ++ ) { s += v[ j * n + i ]; rows[ o + i + 1 ] = s; }
		for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < m; i ++ ) {

			const cj = j * k + ( k >> 1 ), ci = i * k + ( k >> 1 );
			let sum = 0;
			for ( let d = - reach; d <= reach; d ++ ) { const q = cj + d; if ( q < 0 || q >= n ) continue; const h = half[ Math.abs( d ) ], o = q * ( n + 1 ); sum += rows[ o + Math.min( n, ci + h + 1 ) ] - rows[ o + Math.max( 0, ci - h ) ]; }
			out.v[ j * m + i ] = sum / many;

		}
		return out;

	}

}

/** How far every cell is from the nearest one that is asked for, metres ( Felzenszwalb and Huttenlocher 2012 ). */
export function farFrom( n: number, size: number, is: ( k: number ) => boolean ): Field {

	const FAR = 1e9, out = new Field( n, size ), g = new Float64Array( n * n ), v = new Int32Array( n ), z = new Float64Array( n + 1 ), f = new Float64Array( n );
	for ( let k = 0; k < n * n; k ++ ) g[ k ] = is( k ) ? 0 : FAR;
	const along = ( first: number, step: number ): void => {

		for ( let q = 0; q < n; q ++ ) f[ q ] = g[ first + q * step ];
		let k = 0;
		v[ 0 ] = 0; z[ 0 ] = - Infinity; z[ 1 ] = Infinity;
		for ( let q = 1; q < n; q ++ ) {

			let s = ( f[ q ] + q * q - f[ v[ k ] ] - v[ k ] * v[ k ] ) / ( 2 * q - 2 * v[ k ] );
			while ( s <= z[ k ] ) { k --; s = ( f[ q ] + q * q - f[ v[ k ] ] - v[ k ] * v[ k ] ) / ( 2 * q - 2 * v[ k ] ); }
			k ++; v[ k ] = q; z[ k ] = s; z[ k + 1 ] = Infinity;

		}
		for ( let q = 0, p = 0; q < n; q ++ ) { while ( z[ p + 1 ] < q ) p ++; g[ first + q * step ] = ( q - v[ p ] ) ** 2 + f[ v[ p ] ]; }

	};
	for ( let i = 0; i < n; i ++ ) along( i, n );
	for ( let j = 0; j < n; j ++ ) along( j * n, 1 );
	for ( let k = 0; k < n * n; k ++ ) out.v[ k ] = Math.sqrt( g[ k ] ) * out.cell;
	return out;

}

const STEPS: readonly ( readonly [ number, number, number ] )[] = [ [ 1, 0, 1 ], [ - 1, 0, 1 ], [ 0, 1, 1 ], [ 0, - 1, 1 ], [ 1, 1, Math.SQRT2 ], [ 1, - 1, Math.SQRT2 ], [ - 1, 1, Math.SQRT2 ], [ - 1, - 1, Math.SQRT2 ] ];
/** The cheapest way to every cell from those where `far` is not without end, which is what it costs to start there; `cost`: what a metre of a cell costs. Back come what it comes to, and the cell before each on that way, - 1 for where it starts ( Dijkstra 1959 ). */
export function travelled( n: number, cell: number, from: Float64Array, cost: ( k: number ) => number ): { far: Float64Array; before: Int32Array } {

	const far = from.slice(), before = new Int32Array( n * n ).fill( - 1 ), heap = new Int32Array( n * n ), seat = new Int32Array( n * n ).fill( - 1 ), each = new Float32Array( n * n );
	let many = 0;
	for ( let k = 0; k < n * n; k ++ ) each[ k ] = cost( k ) * cell / 2;
	const up = ( s: number, k: number ): void => { while ( s > 0 ) { const p = s - 1 >> 1, a = heap[ p ]; if ( far[ a ] <= far[ k ] ) break; heap[ s ] = a; seat[ a ] = s; s = p; } heap[ s ] = k; seat[ k ] = s; };
	const first = (): number => {

		const top = heap[ 0 ], k = heap[ -- many ];
		seat[ top ] = - 2;
		if ( many ) {

			let s = 0;
			for ( ; ; ) { let c = 2 * s + 1; if ( c >= many ) break; if ( c + 1 < many && far[ heap[ c + 1 ] ] < far[ heap[ c ] ] ) c ++; if ( far[ heap[ c ] ] >= far[ k ] ) break; heap[ s ] = heap[ c ]; seat[ heap[ s ] ] = s; s = c; }
			heap[ s ] = k; seat[ k ] = s;

		}
		return top;

	};
	for ( let k = 0; k < n * n; k ++ ) if ( far[ k ] < Infinity ) up( many ++, k );
	while ( many ) {

		const k = first(), i = k % n, j = ( k - i ) / n;
		for ( const [ a, b, w ] of STEPS ) {

			if ( i + a < 0 || i + a >= n || j + b < 0 || j + b >= n ) continue;
			const q = k + b * n + a, d = far[ k ] + w * ( each[ k ] + each[ q ] );
			if ( seat[ q ] === - 2 || d >= far[ q ] ) continue;
			far[ q ] = d; before[ q ] = k;
			up( seat[ q ] >= 0 ? seat[ q ] : many ++, q );

		}

	}
	return { far, before };

}

export type Five = [ number, number, number, number, number ];
/** how wide a cell of the map of energy is against one of the land's: what goes into spirit.bin is half as fine again */
const FINE = 1024, COARSE = 512, WRITTEN = 512;
/** the mountain that all veins come from, and how far its country goes */
const MIDDLE: readonly [ number, number ] = [ - 11500, - 11500 ], ITS = 8600;
/** how far the ring of water round it goes */
const MOAT = 9800;
export const aroundKunlun = ( x: number, z: number ): boolean => Math.hypot( x - MIDDLE[ 0 ], z - MIDDLE[ 1 ] ) < MOAT;

export class Energy {

	/** how much there is */
	readonly much: Field;
	/** the veins, 0 to 1: where the most ridges come together */
	readonly veins: Field;
	/** how far a hollow lies under what is round it, 0 to 1 */
	readonly held: Field;
	/** metres to fresh water that runs all year */
	readonly water: Field;
	private readonly shares: readonly Field[];

	constructor( maps: Maps, seed: number ) {

		const { size, sea } = maps, height = new Field( maps.side, size, maps.height ), climate = new Field( maps.side, size, maps.climate ), land = ( h: number ): boolean => h > sea + 1, n = COARSE;
		const above = new Field( maps.side, size, ( k ) => Math.max( 0, maps.height[ k ] - sea ) ), low = above.coarser( maps.side / n ), dry = new Field( maps.side, size, ( k ) => land( maps.height[ k ] ) ? 1 : 0 ).coarser( maps.side / n ), far5 = low.blurred( 5000 ), far1 = low.blurred( 900 );
		// it comes of mountains: how far each stands over its country
		const over = new Field( n, size, ( k ) => Math.max( 0, low.v[ k ] - far5.v[ k ] ) ), ridge = ( k: number ): number => clamp( ( low.v[ k ] - far1.v[ k ] ) / 120 ), high = ( k: number ): number => clamp( ( low.v[ k ] - 150 ) / 600 );
		const source = new Field( n, size, ( k ) => dry.v[ k ] > 0.5 ? Math.min( 1.15, ( over.v[ k ] / 3500 ) ** 0.8 ) * ( Math.hypot( low.x( k ) - MIDDLE[ 0 ], low.z( k ) - MIDDLE[ 1 ] ) < ITS ? 1.45 : 1 ) : 0 );
		// its veins are the cheapest ways from that one mountain to every other great one: ridges are easy to go by, plains are not, and the floor of the sea is worse
		const start = new Float64Array( n * n ).fill( Infinity );
		start[ low.in( ...whereIs( PLACES.kunlun ) ) ] = 0;
		const { before } = travelled( n, low.cell, start, ( k ) => dry.v[ k ] > 0.5 ? 1 + 2.6 * ( 1 - Math.max( ridge( k ), 0.7 * high( k ) ) ) : 7 ), load = new Float32Array( n * n );
		for ( const k of best( over, { least: 420, apart: 6500, allowed: ( k ) => dry.v[ k ] > 0.5 && ! aroundKunlun( over.x( k ), over.z( k ) ) } ) ) for ( let p = k; p >= 0; p = before[ p ] ) load[ p ] += over.v[ k ] / 2000;
		const most = Math.log1p( load.reduce( ( a, b ) => Math.max( a, b ), 0 ) );
		this.veins = new Field( n, size, ( k ) => Math.log1p( load[ k ] ) / most );
		/** what is somewhere goes from there and grows less, to a third over `over` metres */
		const spread = ( what: Field, halt: ( k: number ) => number ): Field => { const { far } = travelled( n, low.cell, Float64Array.from( what.v, ( v ) => v > 1e-3 ? - Math.log( v ) : Infinity ), ( k ) => 1 / halt( k ) ); return new Field( n, size, ( k ) => Math.exp( - far[ k ] ) ); };
		const runs = spread( source, ( k ) => dry.v[ k ] > 0.5 ? 1900 + 7000 * Math.max( ridge( k ), 0.6 * high( k ) ) : 350 ), glows = spread( this.veins, () => 420 );
		// hollows and water hold it, and the wind carries it off
		const half = above.coarser( maps.side / FINE ), far15 = half.blurred( 1500 ), far10 = half.blurred( 1000 ), flow = new Field( maps.side, size, maps.flow ).coarser( maps.side / FINE, 'most' ), ground = new Field( maps.side, size, maps.height ).coarser( maps.side / FINE );
		this.water = farFrom( FINE, size, ( k ) => flow.v[ k ] > 4e6 && land( ground.v[ k ] ) );
		this.held = new Field( FINE, size, ( k ) => clamp( ( far15.v[ k ] - half.v[ k ] ) / 260 ) );
		const raw = new Field( FINE, size, ( k ) => { if ( ! land( ground.v[ k ] ) ) return 0; const x = half.x( k ), z = half.z( k ); return ( runs.at( x, z ) + 0.55 * glows.at( x, z ) ) * ( 0.42 + 0.38 * this.held.v[ k ] + 0.28 * Math.exp( - this.water.v[ k ] / 700 ) ) * ( 1 - 0.5 * clamp( ( half.v[ k ] - far10.v[ k ] ) / 350 ) ); } );
		const all = raw.v.filter( ( v ) => v > 0 ).sort(), whole = all[ Math.floor( 0.993 * ( all.length - 1 ) ) ];
		this.much = new Field( FINE, size, ( k ) => clamp( raw.v[ k ] / whole ) );

		// which of the five leads
		const slope = new Field( n, size, ( k ) => { const i = clamp( k % n, 1, n - 2 ), j = clamp( Math.floor( k / n ), 1, n - 2 ), at = j * n + i, h = low.v; return Math.hypot( h[ at + 1 ] - h[ at - 1 ], h[ at + n ] - h[ at - n ] ) / 2 / low.cell; } ), warm = climate.coarser( maps.side / n ), [ dx, dz ] = whereIs( PLACES.youdu );
		const shares = Array.from( { length: 5 }, () => new Field( n, size ) );
		for ( let k = 0; k < n * n; k ++ ) {

			const x = low.x( k ), z = low.z( k ), out = clamp( ( Math.hypot( x, z ) - 9000 ) / 22000 ), way = Math.atan2( z, x ), side = ( a: number ): number => clamp( Math.cos( way - a ) ) ** 2 * out, c = warm.v[ k ], steep = slope.v[ k ], up = low.v[ k ];
			// ( the black waste in the north is burnt too by its map, and belongs to the water )
			const dark = clamp( 1.6 - Math.hypot( x - dx, z - dz ) / 8000 ), burnt = clamp( ( c - 0.8 ) / 0.15 ) * ( 1 - dark ), arid = clamp( ( c - 0.55 ) / 0.2 ) * ( 1 - burnt ), cold = clamp( ( 0.4 - c ) / 0.3 ), wet = steep < 0.3 ? Math.exp( - this.water.at( x, z ) / 700 ) : 0;
			const five = [
				side( Math.PI ) + 0.9 * arid + 0.7 * clamp( ( steep - 0.5 ) / 0.6 ),
				side( 0 ) + ( c > 0.4 && c < 0.6 ? 0.55 * clamp( ( up - 60 ) / 300 ) * clamp( ( 1 - steep ) / 0.5 ) : 0 ),
				side( - Math.PI / 2 ) + 2.2 * dark + 1.1 * cold + 0.8 * wet,
				side( Math.PI / 2 ) + 3.2 * burnt,
				0.9 * ( 1 - out ) + ( steep < 0.1 && c > 0.4 && c < 0.7 ? 0.6 : 0 ),
			].map( ( v ) => v + 0.2 ), sum = five.reduce( ( a, b ) => a + b ), even = Math.sqrt( clamp( 1 - Math.hypot( x - MIDDLE[ 0 ], z - MIDDLE[ 1 ] ) / 9500 ) );
			five.forEach( ( v, f ) => { shares[ f ].v[ k ] = v / sum * ( 1 - even ) + 0.2 * even; } );

		}
		// ( by far blurred: what leads goes over from one land into the next )
		this.shares = shares.map( ( f ) => f.blurred( 300 ) );

		for ( const { place, spring, seeks } of LORDS ) if ( ! seeks ) this.spring( ...whereIs( PLACES[ place ] ), spring );
		for ( const [ place, spring ] of SPRINGS ) this.spring( ...whereIs( PLACES[ place as PlaceName ] ), spring );
		// here and there a small one comes up where ordinary people live
		const EACH = 5200;
		for ( let b = 0; b < size / EACH; b ++ ) for ( let a = 0; a < size / EACH; a ++ ) {

			const x = ( a + 0.15 + 0.7 * lot( seed, a, b, 1 ) ) * EACH - size / 2, z = ( b + 0.15 + 0.7 * lot( seed, a, b, 2 ) ) * EACH - size / 2;
			if ( lot( seed, a, b, 3 ) < 0.42 && land( height.v[ height.in( x, z ) ] ) && slope.v[ slope.in( x, z ) ] < 0.5 && this.much.at( x, z ) < 0.3 ) { const strong = 0.35 + 0.2 * lot( seed, a, b, 4 ); this.spring( x, z, strong, 260 ); this.eyes.push( [ x, z ] ); }

		}

	}

	/** the small springs, strewn by the seed */
	readonly eyes: [ number, number ][] = [];

	/** Lets a spring of it come up: how strong it is in its middle, and how far it goes until a third of that is left. */
	spring( x: number, z: number, strong: number, wide = 1300 ): void {

		const { much } = this, { n, cell } = much, r = Math.ceil( 5 * wide / cell ), c = much.in( x, z ), ci = c % n, cj = Math.floor( c / n );
		for ( let j = Math.max( 0, cj - r ); j <= Math.min( n - 1, cj + r ); j ++ ) for ( let i = Math.max( 0, ci - r ); i <= Math.min( n - 1, ci + r ); i ++ ) { const k = j * n + i; much.v[ k ] = Math.max( much.v[ k ], strong * Math.exp( - Math.hypot( much.x( k ) - x, much.z( k ) - z ) / wide ) ); }

	}

	/** how much there is at a place, 0 to 1 */
	at( x: number, z: number ): number { return this.much.at( x, z ); }

	/** how much of it is metal, wood, water, fire and earth, together 1 */
	five( x: number, z: number ): Five { const v = this.shares.map( ( f ) => f.at( x, z ) ), sum = v.reduce( ( a, b ) => a + b ); return v.map( ( a ) => a / sum ) as Five; }

	/** As spirit.bin holds it: 512 by 512 cells, rows from the north, six bytes a cell: how much there is, then the five shares. */
	written(): Uint8Array {

		const much = this.much.coarser( FINE / WRITTEN ), out = new Uint8Array( 6 * WRITTEN * WRITTEN );
		for ( let k = 0; k < WRITTEN * WRITTEN; k ++ ) { out[ 6 * k ] = Math.round( 255 * much.v[ k ] ); this.five( much.x( k ), much.z( k ) ).forEach( ( v, f ) => { out[ 6 * k + 1 + f ] = Math.round( 255 * v ); } ); }
		return out;

	}

}

/** The cells that score best, one after the other, each as far from those before it as it must. `taken`: has the last word, and hears of the cell only when it is its turn. */
export function best( score: Field, { least, apart, most = Infinity, allowed = () => true, taken = () => true }: { least: number; apart: number; most?: number; allowed?( k: number ): boolean; taken?( k: number ): boolean } ): number[] {

	const { v, n, cell } = score, order: number[] = [], out: number[] = [], shut = new Uint8Array( n * n ), r = Math.floor( apart / cell );
	for ( let k = 0; k < v.length; k ++ ) if ( v[ k ] >= least && allowed( k ) ) order.push( k );
	order.sort( ( a, b ) => v[ b ] - v[ a ] || a - b );
	for ( const k of order ) {

		if ( out.length >= most ) break;
		if ( shut[ k ] || ! taken( k ) ) continue;
		out.push( k );
		const i = k % n, j = ( k - i ) / n;
		for ( let b = Math.max( - j, - r ); b <= Math.min( n - 1 - j, r ); b ++ ) for ( let a = Math.max( - i, - r ); a <= Math.min( n - 1 - i, r ); a ++ ) if ( a * a + b * b <= r * r ) shut[ k + b * n + a ] = 1;

	}
	return out;

}
