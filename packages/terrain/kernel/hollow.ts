// Hollows: air in the rock, along a line.
//
// They are found on the first level and taken as given on the finer ones, as streams are, so every part
// of the ground knows the whole of one, and its walls are exact however closely one looks. Where the
// roof over one has come down it is open: from there on it belongs to the heights of a chart.
import type { Chart, Hollow, Setting } from './types.ts';
import { cellAt, cellX, cellZ } from './chart.ts';
import { clamp, mix } from './maths.ts';

/** the numbers of a point: x, floor, z, half the width, the height from floor to roof, and how high the fallen roof lies there, or - 1 where it stands */
export const POINT = 6;

/** Adds a line of points to the air in a chart's rock. */
export function addHollow( chart: Chart, line: Float64Array ): Hollow {

	const one = { id: chart.hollows.length, line };
	chart.hollows.push( one );
	return one;

}

/** Those stretches of some hollows that come within `pad` metres of a square and are not choked. */
export function hollowsIn( all: Hollow[], x0: number, z0: number, x1: number, z1: number, pad = 8 ): Hollow[] {

	const found: Hollow[] = [];
	for ( const { id, line } of all ) {

		let from = - 1;
		for ( let p = 0; p < line.length - POINT; p += POINT ) {

			const o = p + POINT, r = Math.max( line[ p + 3 ], line[ o + 3 ] ) + pad;
			const near = line[ p + 3 ] > 0 && line[ o + 3 ] > 0 && Math.max( line[ p ], line[ o ] ) + r > x0 && Math.min( line[ p ], line[ o ] ) - r < x1 && Math.max( line[ p + 2 ], line[ o + 2 ] ) + r > z0 && Math.min( line[ p + 2 ], line[ o + 2 ] ) - r < z1;
			if ( near && from < 0 ) from = p;
			if ( ! near && from >= 0 ) {

				found.push( { id, line: line.subarray( from, o ) } );
				from = - 1;

			}

		}
		if ( from >= 0 ) found.push( { id, line: line.subarray( from ) } );

	}
	return found;

}

/** how far up its middle is wide, and how high its round part is above that, as shares of its height: the floor cuts the round off below */
const MIDDLE = 0.38, ROUND = 0.62;

/** how a floor rises to the walls, and the share of its width that is the bed of a stream */
const BANKS = 0.07, BED = 0.25;

/**
 * About the place asked last: where it meets the wall, going straight out from the middle, what a metre
 * of wall there counts for, how far it is under the floor, and how much further it is to the next hollow.
 */
export const wall = { x: 0, y: 0, z: 0, per: 0, under: 0, next: 0 };

/** Signed distance to the walls of the hollows whose roof stands, below 0 between them, and never more than the true one. */
export function airAt( all: Hollow[], x: number, y: number, z: number ): number {

	let best = Infinity, walls = Infinity, own = Infinity, others = Infinity, next = Infinity, of = - 1;
	for ( const { id, line } of all ) for ( let p = 0; p < line.length - POINT; p += POINT ) {

		// the stretches of one come one after the other
		if ( id !== of ) {

			of = id;
			next = Math.min( next, Math.max( own, others ) );
			others = best;
			own = Infinity;

		}
		const o = p + POINT;
		// open to the sky, or choked by what fell into it
		if ( ( line[ p + 5 ] >= 0 && line[ o + 5 ] >= 0 ) || ! line[ p + 3 ] || ! line[ o + 3 ] ) continue;
		const ax = line[ p ], ay = line[ p + 1 ] + MIDDLE * line[ p + 4 ], az = line[ p + 2 ], dx = line[ o ] - ax, dy = line[ o + 1 ] + MIDDLE * line[ o + 4 ] - ay, dz = line[ o + 2 ] - az;
		const long = dx * dx + dy * dy + dz * dz, t = long > 0 ? clamp( ( ( x - ax ) * dx + ( y - ay ) * dy + ( z - az ) * dz ) / long, 0, 1 ) : 0;
		const w = mix( line[ p + 3 ], line[ o + 3 ], t ), h = ROUND * mix( line[ p + 4 ], line[ o + 4 ], t );
		const ex = x - ax - t * dx, ey = y - ay - t * dy, ez = z - az - t * dz, out = Math.sqrt( ex * ex + ez * ez );
		const r = Math.sqrt( out * out / ( w * w ) + ey * ey / ( h * h ) ), small = Math.min( w, h ), d = small * ( r - 1 );
		const under = mix( line[ p + 1 ], line[ o + 1 ], t ) + BANKS * Math.max( 0, out - BED * w ) - y;
		own = Math.min( own, Math.max( d, under ) );
		if ( own >= best ) continue;
		best = own;
		walls = d;
		const f = r > 0 ? 1 / r - 1 : 0;
		wall.x = x + ex * f;
		wall.y = y + ey * f;
		wall.z = z + ez * f;
		wall.per = small * r / Math.max( 0.01, Math.sqrt( out * out + ey * ey ) );
		wall.under = under;

	}
	wall.next = best < Infinity ? Math.min( next, Math.max( own, others ) ) - best : Infinity;
	return walls;

}

/** The lowest floor of some hollows within `reach` metres of a place, or Infinity where there is none. */
export function lowestOf( all: Hollow[], x: number, z: number, reach: number ): number {

	let low = Infinity;
	for ( const { line } of all ) for ( let p = 0; p < line.length - POINT; p += POINT ) {

		const o = p + POINT, wide = Math.max( line[ p + 3 ], line[ o + 3 ] ) + reach;
		if ( Math.max( line[ p ], line[ o ] ) + wide > x && Math.min( line[ p ], line[ o ] ) - wide < x && Math.max( line[ p + 2 ], line[ o + 2 ] ) + wide > z && Math.min( line[ p + 2 ], line[ o + 2 ] ) - wide < z ) low = Math.min( low, line[ p + 1 ], line[ o + 1 ] );

	}
	return low;

}

/** The same as `lowestOf`, for asking many places with the same reach: they are sorted by squares a few times as wide as that. */
export function lowestBy( all: Hollow[] ): ( x: number, z: number, reach: number ) => number {

	const squares = new Map<number, Hollow[]>();
	let of = NaN;
	return ( x, z, reach ) => {

		if ( reach !== of ) { squares.clear(); of = reach; }
		const side = Math.max( 64, 4 * reach ), a = Math.floor( x / side ), c = Math.floor( z / side ), key = ( a + 32768 ) * 65536 + c + 32768;
		let near = squares.get( key );
		if ( ! near ) squares.set( key, near = hollowsIn( all, a * side, c * side, ( a + 1 ) * side, ( c + 1 ) * side, reach ) );
		return lowestOf( near, x, z, reach );

	};

}

/** the side of the cubes that a place is looked up in, metres, and how many times as wide those are that they are sorted from, up to the widest */
const CUBE = 48, WIDER = 4, WIDEST = 768;
/** so many stretches of hollows are remembered, over all cubes of a size: a tile as wide as a mountain range that is dug through asks for millions */
const REMEMBERED = 2e5;

/**
 * Those stretches of some hollows that a place can be less than `far` metres from by `airAt`, for asking many places: up to there `airAt` says the
 * same of them as of all. Where hundreds of halls are dug into one mountain few are near any one place.
 */
export function hollowsBy( all: Hollow[], far: number, side = CUBE ): ( x: number, y: number, z: number ) => Hollow[] {

	const cubes = new Map<number, Hollow[]>(), wider = side < WIDEST ? hollowsBy( all, far, side * WIDER ) : () => all;
	let last = NaN, found: Hollow[] = [], many = 0;
	return ( x, y, z ) => {

		const a = Math.floor( x / side ), b = Math.floor( y / side ), c = Math.floor( z / side ), key = ( ( a + 32768 ) * 65536 + c + 32768 ) * 4096 + b + 2048;
		if ( key === last ) return found;
		last = key;
		const known = cubes.get( key );
		if ( known ) return found = known;
		found = [];
		const mx = ( a + 0.5 ) * side, my = ( b + 0.5 ) * side, mz = ( c + 0.5 ) * side;
		for ( const { id, line } of wider( x, y, z ) ) {

			let from = - 1;
			for ( let p = 0; p < line.length - POINT; p += POINT ) {

				const o = p + POINT, w = Math.max( line[ p + 3 ], line[ o + 3 ] ), h = ROUND * Math.max( line[ p + 4 ], line[ o + 4 ] ), small = Math.min( line[ p + 3 ], line[ o + 3 ], ROUND * line[ p + 4 ], ROUND * line[ o + 4 ] );
				const y0 = line[ p + 1 ] + MIDDLE * line[ p + 4 ], y1 = line[ o + 1 ] + MIDDLE * line[ o + 4 ];
				const out = Math.max( 0, across( line, p, mx, mz ).d - side * Math.SQRT1_2 ) / w, over = Math.max( 0, Math.min( y0, y1 ) - my - side / 2, my - side / 2 - Math.max( y0, y1 ) ) / h;
				const near = ! ( small * ( Math.sqrt( out * out + over * over ) - 1 ) > far );
				if ( near && from < 0 ) from = p;
				if ( ! near && from >= 0 ) { found.push( { id, line: line.subarray( from, o ) } ); from = - 1; }

			}
			if ( from >= 0 ) found.push( { id, line: line.subarray( from ) } );

		}
		// ( whoever asks goes from place to place: what was far back is seldom asked again, and comes out the same )
		many += found.length + 1;
		if ( many > REMEMBERED ) { cubes.clear(); many = found.length + 1; }
		cubes.set( key, found );
		return found;

	};

}

/**
 * The ground where a roof is down, or Infinity where none is: what has come down lies at its slope on
 * both sides of the bed. Only what lies `inside` metres within the walls counts.
 */
function openAt( all: Hollow[], x: number, z: number, slope: number, inside: number ): number {

	let y = Infinity;
	for ( const { line } of all ) for ( let p = 0; p < line.length - POINT; p += POINT ) {

		const o = p + POINT;
		if ( line[ p + 5 ] < 0 || line[ o + 5 ] < 0 ) continue;
		const { t, d } = across( line, p, x, z ), half = mix( line[ p + 3 ], line[ o + 3 ], t );
		if ( d < half - inside ) y = Math.min( y, mix( line[ p + 1 ], line[ o + 1 ], t ) + Math.min( mix( line[ p + 5 ], line[ o + 5 ], t ), slope * Math.max( 0, d - BED * half ) ) );

	}
	return y;

}

/** Cuts what is open into a chart: the ground there is what has come down, and water that comes there is gone. */
export function cutOpen( chart: Chart, set: Setting ): void {

	const { cell, w, rock, sinks, hollows } = chart;
	for ( const { id, line } of hollows ) for ( let p = 0; p < line.length - POINT; p += POINT ) {

		const o = p + POINT, r = Math.max( line[ p + 3 ], line[ o + 3 ] );
		if ( line[ p + 5 ] < 0 || line[ o + 5 ] < 0 ) continue;
		const one = [ { id, line: line.subarray( p, o + POINT ) } ], a = cellAt( chart, Math.min( line[ p ], line[ o ] ) - r, Math.min( line[ p + 2 ], line[ o + 2 ] ) - r ), b = cellAt( chart, Math.max( line[ p ], line[ o ] ) + r, Math.max( line[ p + 2 ], line[ o + 2 ] ) + r );
		for ( let j = Math.floor( a / w ); j <= Math.floor( b / w ); j ++ ) for ( let i = a % w; i <= b % w; i ++ ) {

			// a cell that the wall runs through stays as it is: a finer level cuts it where the wall is
			const k = j * w + i, x = cellX( chart, k ), z = cellZ( chart, k ), y = openAt( one, x, z, set.rock.rests( x, line[ p + 1 ], z, cell ), 0.7 * cell );
			if ( y === Infinity ) continue;
			sinks[ k ] = 1;
			rock[ k ] = Math.min( rock[ k ], y );

		}

	}

}

/** Whether a roof stands over a hollow at a place of the map, or no further from there than `wide` times half its width. */
export function roofed( all: Hollow[], x: number, z: number, wide: number ): boolean {

	return all.some( ( { line } ) => {

		for ( let p = 0; p < line.length - POINT; p += POINT ) {

			const o = p + POINT;
			if ( line[ p + 5 ] >= 0 && line[ o + 5 ] >= 0 ) continue;
			const { t, d } = across( line, p, x, z );
			if ( d < wide * mix( line[ p + 3 ], line[ o + 3 ], t ) ) return true;

		}
		return false;

	} );

}

/** the height of the stream on the floor of a hollow at a place of the map, or NaN where none is */
export function runsAt( all: Hollow[], x: number, z: number ): number {

	for ( const { line } of all ) for ( let p = 0; p < line.length - POINT; p += POINT ) {

		const { t, d } = across( line, p, x, z );
		if ( d < BED * mix( line[ p + 3 ], line[ p + POINT + 3 ], t ) ) return mix( line[ p + 1 ], line[ p + POINT + 1 ], t );

	}
	return NaN;

}

/**
 * The floor and the roof over a place of the map, and whether the stream runs there, or null where no roof
 * stands, or one that is down less than `edge` metres away, or the walls are near.
 */
export function roomAt( all: Hollow[], x: number, z: number, edge: number ): { floor: number; roof: number; bed: boolean } | null {

	let near = 0.85, floor = 0, roof = 0, bed = false;
	for ( const { line } of all ) for ( let p = 0; p < line.length - POINT; p += POINT ) {

		const o = p + POINT, { t, d } = across( line, p, x, z ), w = mix( line[ p + 3 ], line[ o + 3 ], t );
		if ( line[ p + 5 ] >= 0 && line[ o + 5 ] >= 0 && d < w + edge ) return null;
		if ( d >= w ) continue;
		if ( d < BED * w ) bed = true;
		if ( d >= near * w ) continue;
		near = d / w;
		const low = mix( line[ p + 1 ], line[ o + 1 ], t );
		floor = low + BANKS * Math.max( 0, d - BED * w );
		roof = low + mix( line[ p + 4 ], line[ o + 4 ], t ) * ( MIDDLE + ROUND * Math.sqrt( 1 - near * near ) );

	}
	return near < 0.85 ? { floor, roof, bed } : null;

}

/** how far along a stretch of a line a place of the map is, 0 to 1, and how far from it */
function across( line: Float64Array, p: number, x: number, z: number ): { t: number; d: number } {

	const o = p + POINT, dx = line[ o ] - line[ p ], dz = line[ o + 2 ] - line[ p + 2 ], l = dx * dx + dz * dz;
	const t = l > 0 ? clamp( ( ( x - line[ p ] ) * dx + ( z - line[ p + 2 ] ) * dz ) / l, 0, 1 ) : 0;
	const ex = x - line[ p ] - t * dx, ez = z - line[ p + 2 ] - t * dz;
	return { t, d: Math.sqrt( ex * ex + ez * ez ) };

}
