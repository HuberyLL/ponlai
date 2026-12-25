// A woven cloth, hung up or thrown over something: an awning, a curtain, a sheet on a line.
//
// The cloth is let fall as a net of points that hold their distances (position-based dynamics, Müller and
// others 2007), first a coarse one and then one twice as fine that starts from where the coarse one came to
// rest. It hangs from the points that are held and comes to lie on what is under it, and its folds are the
// ones its weight makes. What is drawn is a finer sheet through that net, with the small creases of use in
// it; the threads themselves are painted (Paint.ts, `weave`).
//
// It is made x across and z down as it lay on the loom, face up; where it hangs then is the caller's own.
import { mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, gauss } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';

export interface Cloth {
	surface: string;
	/** across and along, metres */
	size: readonly [ number, number ];
	/** how hard it is to fold, 0 to 1: a sheet next to nothing, sailcloth much */
	stiff: number;
	/** a hem turned over all round: how wide, and how much thicker the cloth is there, metres */
	hem: { wide: number; thick: number };
	/** the creases of use: how far apart and how high, metres */
	creases: { size: number; high: number };
	/** the folds it lay in before it was hung, pressed sharp: into how many it was folded across and along, and how high one stands, metres */
	pressed?: { across: number; along: number; high: number };
	/** what one tile of its painted threads covers, metres */
	tile: number;
	/** metres between two points of its mesh */
	fine: number;
}

export interface Hanging {
	/** where a place of the cloth is before it falls: `u` across and `v` along, 0 to 1 */
	from: ( u: number, v: number ) => Vec;
	/** is this place held where it is? */
	held: ( u: number, v: number ) => boolean;
	/** Pushes a point out of what the cloth lies on; true if it lay on it. */
	solid?: ( p: Float64Array, at: number ) => boolean;
}

/** Lets the net of `nx` by `ny` cells come to rest. */
function settle( p: Float64Array, nx: number, ny: number, size: readonly [ number, number ], stiff: number, { held, solid }: Hanging, passes: number ): void {

	const m = nx + 1, count = m * ( ny + 1 ), before = p.slice(), free = Float64Array.from( { length: count }, ( _, k ) => held( ( k % m ) / nx, Math.floor( k / m ) / ny ) ? 0 : 1 ), dx = size[ 0 ] / nx, dy = size[ 1 ] / ny, diagonal = Math.hypot( dx, dy );
	const pull = ( a: number, b: number, rest: number, hard: number, only: boolean ) => {

		const w = free[ a ] + free[ b ];
		if ( w === 0 ) return;
		const i = a * 3, j = b * 3, x = p[ i ] - p[ j ], y = p[ i + 1 ] - p[ j + 1 ], z = p[ i + 2 ] - p[ j + 2 ], d = Math.sqrt( x * x + y * y + z * z ) || 1e-9;
		// (`only`: it holds two points apart and lets them go further)
		if ( only && d > rest ) return;
		const k = hard * ( d - rest ) / d / w, f = free[ a ] * k, g = free[ b ] * k;
		p[ i ] -= f * x;
		p[ i + 1 ] -= f * y;
		p[ i + 2 ] -= f * z;
		p[ j ] += g * x;
		p[ j + 1 ] += g * y;
		p[ j + 2 ] += g * z;

	};
	const step = 1 / 90, fall = 9.8 * step * step;
	for ( let pass = 0; pass < passes; pass ++ ) {

		const slow = pass < passes * 0.7 ? 0.985 : 0.93;
		for ( let k = 0; k < count; k ++ ) if ( free[ k ] ) for ( let c = 0; c < 3; c ++ ) {

			const i = k * 3 + c, v = ( p[ i ] - before[ i ] ) * slow;
			before[ i ] = p[ i ];
			p[ i ] += v - ( c === 1 ? fall : 0 );

		}
		for ( let turn = 0; turn < 9; turn ++ ) {

			// (by turns from either end, or it would creep toward one)
			for ( let q = 0; q < count; q ++ ) {

				const k = turn & 1 ? count - 1 - q : q, i = k % m, j = ( k - i ) / m;
				if ( i < nx ) pull( k, k + 1, dx, 1, false );
				if ( j < ny ) pull( k, k + m, dy, 1, false );
				if ( i < nx && j < ny ) {

					pull( k, k + m + 1, diagonal, 0.35, false );
					pull( k + 1, k + m, diagonal, 0.35, false );

				}
				if ( i < nx - 1 ) pull( k, k + 2, 2 * dx, stiff, true );
				if ( j < ny - 1 ) pull( k, k + 2 * m, 2 * dy, stiff, true );

			}
			if ( solid ) for ( let k = 0; k < count; k ++ ) if ( free[ k ] && solid( p, k * 3 ) && turn === 8 ) for ( let c = 0; c < 3; c ++ ) before[ k * 3 + c ] += 0.6 * ( p[ k * 3 + c ] - before[ k * 3 + c ] );

		}

	}

}

/** A smooth way through four points in a row. */
const through = ( a: number, b: number, c: number, d: number, t: number ) => 0.5 * ( 2 * b + ( c - a ) * t + ( 2 * a - 5 * b + 4 * c - d ) * t * t + ( 3 * b - a - 3 * c + d ) * t * t * t );

/** The net read between its points. */
function read( p: Float64Array, nx: number, ny: number, u: number, v: number ): Vec {

	const x = Math.min( nx - 1e-6, u * nx ), y = Math.min( ny - 1e-6, v * ny ), i = Math.floor( x ), j = Math.floor( y ), at = ( a: number, b: number, c: number ) => {

		// (beyond the border it goes on as straight as it came there)
		const A = Math.max( 0, Math.min( nx, a ) ), B = Math.max( 0, Math.min( ny, b ) ), o = p[ ( A + B * ( nx + 1 ) ) * 3 + c ];
		return a === A && b === B ? o : 2 * o - p[ ( Math.max( 0, Math.min( nx, 2 * A - a ) ) + Math.max( 0, Math.min( ny, 2 * B - b ) ) * ( nx + 1 ) ) * 3 + c ];

	};
	return [ 0, 1, 2 ].map( ( c ) => {

		const r = [ - 1, 0, 1, 2 ].map( ( b ) => through( at( i - 1, j + b, c ), at( i, j + b, c ), at( i + 1, j + b, c ), at( i + 2, j + b, c ), x - i ) );
		return through( r[ 0 ], r[ 1 ], r[ 2 ], r[ 3 ], y - j );

	} ) as Vec;

}

export function hangCloth( mesh: GrownMesh, n: Cloth, hanging: Hanging, seed: number ): void {

	const rng = mulberry32( seed ), own = rng() * 200, [ wide, long ] = n.size, tone = [ 0.12 * rng(), 0.95 + 0.1 * rng(), 0.3 * gauss( rng ), rng() ] as const;
	let nx = Math.round( wide / 0.034 ), ny = Math.round( long / 0.034 ), p = new Float64Array( ( nx + 1 ) * ( ny + 1 ) * 3 );
	for ( let j = 0; j <= ny; j ++ ) for ( let i = 0; i <= nx; i ++ ) p.set( hanging.from( i / nx, j / ny ).map( ( c, k ) => c + 0.004 * noise3( i * 0.31 + own, j * 0.27, k * 9.1 ) ), ( i + j * ( nx + 1 ) ) * 3 );
	settle( p, nx, ny, n.size, n.stiff, hanging, 320 );
	const finer = new Float64Array( ( 2 * nx + 1 ) * ( 2 * ny + 1 ) * 3 );
	for ( let j = 0; j <= 2 * ny; j ++ ) for ( let i = 0; i <= 2 * nx; i ++ ) finer.set( read( p, nx, ny, i / nx / 2, j / ny / 2 ), ( i + j * ( 2 * nx + 1 ) ) * 3 );
	[ p, nx, ny ] = [ finer, 2 * nx, 2 * ny ];
	settle( p, nx, ny, n.size, n.stiff, hanging, 110 );

	const columns = Math.round( wide / n.fine ), rows = Math.round( long / n.fine ), grid: Vec[] = [];
	for ( let j = 0; j <= rows; j ++ ) for ( let i = 0; i <= columns; i ++ ) grid.push( read( p, nx, ny, i / columns, j / rows ) );
	// (between the net's points it may have cut a corner of what it lies on)
	const place = new Float64Array( 3 );
	if ( hanging.solid ) for ( const q of grid ) {

		place.set( q );
		if ( hanging.solid( place, 0 ) ) for ( let c = 0; c < 3; c ++ ) q[ c ] = place[ c ];

	}
	/** A pressed fold near a place: it was folded over and over, so every other one points the other way. */
	const pressed = ( at: number, size: number, folds: number, other: number ) => {

		const step = size / folds, i = Math.round( at / step );
		if ( i < 1 || i >= folds ) return 0;
		const off = Math.abs( at - i * step + 0.0022 * noise3( other / 0.06, i * 5.1, own ) );
		return ( i & 1 ? 1 : - 1 ) * Math.exp( - off / 0.012 ) * ( 0.75 + 0.6 * noise3( other / 0.2, i * 3.3, own + 4 ) );

	};
	const smooth = gridNormals( grid, rows, columns ), m = columns + 1, sheet = ( k: number ) => {

		const x = ( k % m ) / columns * wide, y = Math.floor( k / m ) / rows * long, rim = Math.min( x, wide - x, y, long - y ), s = n.creases.size, bend = 0.6 * noise3( x / s / 2 + own, y / s / 2, 3.3 );
		// (creases are sharp and run a little way: a ridge where the noise changes sign)
		const crease = ( o: number, f: number ) => 1 - Math.min( 1, 3.4 * Math.abs( noise3( x / s * f + bend + o, y / s * f - bend, own + o ) ) );
		return n.creases.high * ( 0.8 * noise3( x / s + own, y / s, 7.7 ) + 0.55 * crease( 0, 0.8 ) - 0.45 * crease( 31, 1.5 ) ) + ( n.pressed ? n.pressed.high * ( pressed( x, wide, n.pressed.across, y ) + pressed( y, long, n.pressed.along, x ) ) : 0 ) + ( rim < n.hem.wide ? 0.5 * n.hem.thick : 0 ) - 0.35 * n.hem.thick * Math.exp( - ( ( ( rim - n.hem.wide ) / 0.0016 ) ** 2 ) );

	};
	const points = grid.map( ( q, k ): Vec => { const h = sheet( k ), u = smooth[ k ]; return [ q[ 0 ] + h * u[ 0 ], q[ 1 ] + h * u[ 1 ], q[ 2 ] + h * u[ 2 ] ]; } ), normals = gridNormals( points, rows, columns ), out = mesh.surface( n.surface ), first = out.count;
	for ( let k = 0; k < points.length; k ++ ) {

		const x = ( k % m ) / columns * wide, y = Math.floor( k / m ) / rows * long, rim = Math.min( x, wide - x, y, long - y );
		// (a hem is twice as thick, and holds the dirt)
		out.vertex( points[ k ], normals[ k ], x / n.tile + own, y / n.tile, [ Math.max( 0, Math.min( 1, tone[ 0 ] + ( rim < n.hem.wide ? 0.09 : 0 ) + 0.07 * noise3( x / 0.2 + own, y / 0.2, 5.5 ) ) ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ], y, 0, tone[ 3 ] );

	}
	out.grid( first, rows, columns );

}
