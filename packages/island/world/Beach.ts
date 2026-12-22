// The island's one beach: which stretch of the coast is sand, from the island's shape as a whole.
//
// An island's outer coast has one beach, a single stretch of its waterline, and the rest of its
// coast is rock. Sand stays where the waves let it: in a bay, or in the island's lee.
// - The waterline is traced as one closed line (marching squares over the land's distance) and
//   walked by its length, so a stretch of it is continuous by construction.
// - The island's shape is read from that line smoothed to the island's own scale (a fifth of its
//   radius), never from the coast's small turns: its outward normal and its curvature there.
// - An island with a bay (the mean of its concave coast's normals is long) has its beach in the
//   bay; an island without one has its beach in its lee, the side that faces away from the swell,
//   and a shorter one (`lee` of the drawn length). Both are one rule: the beach is the stretch of
//   its length whose coast best faces the beach's direction, which is the bay's mouth where the
//   island has a bay and the lee where it has none.
// - Any island may have a beach all the way round (`around`), drawn per world whatever the island's
//   shape and size (Terrain.ts BEACH): its whole coast is sand. No island is drawn without a beach;
//   `bare` (the whole outer coast rock) builds the islands whose record holds it (IslandRecord.ts).
// - An island with a sand tail (IslandShape.ts, the teardrop) has its beach round the tail's end,
//   whatever the scores say: a tail's end is a headland by its curvature, and it is the sand
//   (unless the island has no beach: then the tail is rock too).
// - The beach's share rises from nothing at the stretch's ends to a whole beach over `taper` of its
//   length, so the sand narrows to a point at each end (Terrain.ts). The rest of the coast is sea
//   cliff: the land meets the sea as sand or as the cliff's stone, never as turf sloping into the
//   water.
//
// The shares are known on the waterline alone; Terrain.ts spreads them over the land and the sea.
// Exact arithmetic only (+ - * /, square roots, floor), so every engine places the same beach.

import { smoothstep } from '../../render/data.ts';

/** The coast along the waterline: a point every metre of its length (`x`, `z`), the beach's share
 * and the sea cliff's there (0 .. 1 each), and what placed the beach: its
 * direction (a unit vector), how much of a bay the island has (0 .. 1), where along the line the
 * beach starts and how long it is (points; none on an island without a beach). */
export interface BeachCoast {
	x: Float32Array; z: Float32Array; beach: Float32Array; cliff: Float32Array;
	dx: number; dz: number; bay: number; start: number; length: number; around: boolean;
}

type Distance = ( x: number, z: number ) => number;
export interface CoastBox { x0: number; z0: number; x1: number; z1: number }

// The island's own scale, as a share of its radius: the smoothing of the waterline its shape is
// read from. The curvatures (times the radius) over which a coast is a bay and a headland. The mean
// concavity (a vector's length) over which an island has a bay. The score's terms: a bay's coast
// counts toward the beach, a headland against it. The taper's share of the beach's length and its
// least (m). The share of the drawn length a beach in the lee takes.
const SHAPE = { smooth: 0.2, concave: [ 0.2, 1.2 ], convex: [ 1.6, 2.6 ], bay: [ 0.04, 0.12 ], bayScore: 0.5, headScore: 0.6, taper: 0.22, taperLeast: 6, sand: 0.15, lee: 0.6, shoreLeast: 20 } as const;
/** The beach's share from which its sand reaches the waterline (Terrain.ts lowers the sand under
 * the sea below it). */
export const SAND_SHARE = SHAPE.sand;

// The closed lines of the distance's zero contour over the box, the longest first, each as points
// ( x, z, x, z, .. ): marching squares on a 1 m grid, each edge's crossing interpolated, a saddle
// split by its mean. The sea's life cuts the coast into stretches along them (life/SeaLayout.ts).
export function waterlines( dist: Distance, box: CoastBox ): number[][] {

	const x0 = Math.floor( box.x0 ), z0 = Math.floor( box.z0 ), nx = Math.ceil( box.x1 ) - x0 + 1, nz = Math.ceil( box.z1 ) - z0 + 1;
	const v = new Float32Array( nx * nz );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) v[ j * nx + i ] = dist( x0 + i, z0 + j );
	// an edge: twice its lower node's index, plus one when it runs along z
	const links = new Map<number, number[]>();
	const link = ( a: number, b: number ) => {

		( links.get( a ) ?? links.set( a, [] ).get( a ) as number[] ).push( b );
		( links.get( b ) ?? links.set( b, [] ).get( b ) as number[] ).push( a );

	};
	for ( let j = 0; j < nz - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

		const k = j * nx + i, c = [ v[ k ], v[ k + 1 ], v[ k + nx + 1 ], v[ k + nx ] ];
		const edges = [ 2 * k, 2 * ( k + 1 ) + 1, 2 * ( k + nx ), 2 * k + 1 ];
		const cut: number[] = [];
		for ( let e = 0; e < 4; e ++ ) if ( ( c[ e ] > 0 ) !== ( c[ ( e + 1 ) % 4 ] > 0 ) ) cut.push( e );
		if ( cut.length === 2 ) link( edges[ cut[ 0 ] ], edges[ cut[ 1 ] ] );
		else if ( cut.length === 4 ) {

			if ( ( c[ 0 ] + c[ 1 ] + c[ 2 ] + c[ 3 ] > 0 ) === ( c[ 0 ] > 0 ) ) { link( edges[ 0 ], edges[ 1 ] ); link( edges[ 2 ], edges[ 3 ] ); } else { link( edges[ 3 ], edges[ 0 ] ); link( edges[ 1 ], edges[ 2 ] ); }

		}

	}
	const point = ( edge: number, out: number[] ) => {

		const k = edge >> 1, i = k % nx, j = ( k - i ) / nx, k2 = edge & 1 ? k + nx : k + 1;
		const t = v[ k ] / ( v[ k ] - v[ k2 ] );
		out.push( x0 + i + ( edge & 1 ? 0 : t ), z0 + j + ( edge & 1 ? t : 0 ) );

	};
	const seen = new Set<number>();
	const lines: number[][] = [];
	for ( const first of [ ...links.keys() ].sort( ( a, b ) => a - b ) ) {

		if ( seen.has( first ) ) continue;
		const line: number[] = [];
		let previous = - 1, current = first;
		while ( current >= 0 && ! seen.has( current ) ) {

			seen.add( current );
			point( current, line );
			const next = ( links.get( current ) as number[] ).find( ( n ) => n !== previous && ! seen.has( n ) );
			previous = current;
			current = next ?? - 1;

		}
		lines.push( line );

	}
	// (a stable sort: lines of one length keep the order they were found in)
	return lines.sort( ( a, b ) => b.length - a.length );

}

// A closed line resampled at the even step nearest 1 m.
function resample( line: number[] ): { x: Float32Array; z: Float32Array } {

	const n = line.length / 2;
	let length = 0;
	for ( let k = 0; k < n; k ++ ) {

		const q = ( k + 1 ) % n, ex = line[ 2 * q ] - line[ 2 * k ], ez = line[ 2 * q + 1 ] - line[ 2 * k + 1 ];
		length += Math.sqrt( ex * ex + ez * ez );

	}
	const count = Math.max( 8, Math.round( length ) ), step = length / count;
	const x = new Float32Array( count ), z = new Float32Array( count );
	let at = 0, m = 0;
	for ( let k = 0; k < n && m < count; k ++ ) {

		const q = ( k + 1 ) % n, ax = line[ 2 * k ], az = line[ 2 * k + 1 ], ex = line[ 2 * q ] - ax, ez = line[ 2 * q + 1 ] - az;
		const l = Math.sqrt( ex * ex + ez * ez );
		while ( m < count && m * step <= at + l ) { const t = l > 0 ? ( m * step - at ) / l : 0; x[ m ] = ax + ex * t; z[ m ] = az + ez * t; m ++; }
		at += l;

	}
	for ( ; m < count; m ++ ) { x[ m ] = line[ 0 ]; z[ m ] = line[ 1 ]; }
	return { x, z };

}

/** The coast along the waterline of the land's distance `dist` within `box`: `R` the island's
 * equivalent radius (m), `swell` the unit vector toward where the swell comes from, `fraction` the
 * waterline's share that the beach's stretch takes in a bay, `around` a beach all the way round,
 * `bare` no beach at all, `tail` the end of the island's sand tail where it
 * has one. */
export function beachCoast( dist: Distance, box: CoastBox, R: number, swell: readonly [ number, number ], fraction: number, around: boolean, bare: boolean, tail?: readonly [ number, number ] ): BeachCoast {

	const [ outer, ...inner ] = waterlines( dist, box );
	const coast = outerCoast( outer, R, swell, fraction, around, bare, tail );
	// a lagoon's shore (a closed waterline inside the outer one) is sand all round: no swell reaches
	// it. Its points follow the outer line's, which keeps its own `start` and `length`
	const shores = inner.filter( ( line ) => line.length >= 2 * SHAPE.shoreLeast ).map( resample );
	if ( shores.length === 0 ) return coast;
	const cat = ( a: Float32Array, parts: Float32Array[] ) => { const out = new Float32Array( a.length + parts.reduce( ( s, p ) => s + p.length, 0 ) ); let at = a.length; out.set( a ); for ( const p of parts ) { out.set( p, at ); at += p.length; } return out; };
	return {
		...coast,
		x: cat( coast.x, shores.map( ( s ) => s.x ) ), z: cat( coast.z, shores.map( ( s ) => s.z ) ),
		beach: cat( coast.beach, shores.map( ( s ) => new Float32Array( s.x.length ).fill( 1 ) ) ),
		cliff: cat( coast.cliff, shores.map( ( s ) => new Float32Array( s.x.length ) ) ),
	};

}

// The outer waterline's coast (see `beachCoast`).
function outerCoast( line: number[], R: number, swell: readonly [ number, number ], fraction: number, around: boolean, bare: boolean, tail?: readonly [ number, number ] ): BeachCoast {

	const S = SHAPE, { x, z } = resample( line ), n = x.length;
	const coast: BeachCoast = { x, z, beach: new Float32Array( n ), cliff: new Float32Array( n ), dx: - swell[ 0 ], dz: - swell[ 1 ], bay: 0, start: 0, length: n, around };
	if ( around ) { coast.beach.fill( 1 ); return coast; }

	// the line at the island's scale: passes of [ 1, 2, 1 ] / 4 (each adds half a square metre of
	// variance at the line's 1 m step)
	let sx = Float64Array.from( x ), sz = Float64Array.from( z ), tx = new Float64Array( n ), tz = new Float64Array( n );
	const sigma = S.smooth * R;
	for ( let pass = Math.round( 2 * sigma * sigma ); pass > 0; pass -- ) {

		for ( let k = 0; k < n; k ++ ) {

			const a = ( k + n - 1 ) % n, b = ( k + 1 ) % n;
			tx[ k ] = ( sx[ a ] + 2 * sx[ k ] + sx[ b ] ) / 4; tz[ k ] = ( sz[ a ] + 2 * sz[ k ] + sz[ b ] ) / 4;

		}
		[ sx, tx ] = [ tx, sx ]; [ sz, tz ] = [ tz, sz ];

	}
	// its outward normals and its curvature times R (a headland's positive, a bay's negative)
	let area = 0;
	for ( let k = 0; k < n; k ++ ) { const b = ( k + 1 ) % n; area += sx[ k ] * sz[ b ] - sx[ b ] * sz[ k ]; }
	const side = area > 0 ? 1 : - 1;
	const nx = new Float64Array( n ), nz = new Float64Array( n ), concave = new Float64Array( n ), convex = new Float64Array( n );
	let bx = 0, bz = 0;
	for ( let k = 0; k < n; k ++ ) {

		const a = ( k + n - 1 ) % n, b = ( k + 1 ) % n;
		const ax = sx[ k ] - sx[ a ], az = sz[ k ] - sz[ a ], cx = sx[ b ] - sx[ k ], cz = sz[ b ] - sz[ k ];
		const ex = sx[ b ] - sx[ a ], ez = sz[ b ] - sz[ a ], el = Math.sqrt( ex * ex + ez * ez ) || 1;
		nx[ k ] = side * ez / el; nz[ k ] = - side * ex / el;
		const la = Math.sqrt( ax * ax + az * az ), lc = Math.sqrt( cx * cx + cz * cz );
		const kR = la * lc * el > 1e-12 ? side * 2 * ( ax * cz - az * cx ) / ( la * lc * el ) * R : 0;
		concave[ k ] = smoothstep( S.concave[ 0 ], S.concave[ 1 ], - kR );
		convex[ k ] = smoothstep( S.convex[ 0 ], S.convex[ 1 ], kR );
		bx += concave[ k ] * nx[ k ]; bz += concave[ k ] * nz[ k ];

	}
	// the beach's direction: the bay's mouth (the mean of the concave coast's normals) or the lee
	// (where the two cancel, the bay's mouth)
	const bl = Math.sqrt( bx * bx + bz * bz );
	coast.bay = smoothstep( S.bay[ 0 ], S.bay[ 1 ], bl / n );
	if ( bl > 1e-9 ) {

		const mx = - swell[ 0 ] * ( 1 - coast.bay ) + bx / bl * coast.bay * 1.5, mz = - swell[ 1 ] * ( 1 - coast.bay ) + bz / bl * coast.bay * 1.5;
		const ml = Math.sqrt( mx * mx + mz * mz );
		if ( ml > 1e-6 ) { coast.dx = mx / ml; coast.dz = mz / ml; } else { coast.dx = bx / bl; coast.dz = bz / bl; }

	}
	// no beach: the whole coast is sea cliff
	if ( bare ) {

		coast.cliff.fill( 1 );
		coast.length = 0;
		return coast;

	}
	// the stretch of the beach's length that best faces it
	const score = new Float64Array( n );
	for ( let k = 0; k < n; k ++ ) score[ k ] = nx[ k ] * coast.dx + nz[ k ] * coast.dz + S.bayScore * coast.bay * concave[ k ] - S.headScore * convex[ k ];
	const share = fraction * ( S.lee + ( 1 - S.lee ) * coast.bay );
	const length = Math.min( n - 2, Math.max( 4, Math.round( share * n ) ) );
	let sum = 0;
	for ( let k = 0; k < length; k ++ ) sum += score[ k ];
	let most = sum, start = 0;
	for ( let k = 1; k < n; k ++ ) {

		sum += score[ ( k + length - 1 ) % n ] - score[ k - 1 ];
		if ( sum > most ) { most = sum; start = k; }

	}
	// a tail's sand lies round its end: the stretch's middle is the waterline's point nearest it
	if ( tail ) {

		let near = 0, least = Infinity;
		for ( let k = 0; k < n; k ++ ) {

			const ex = x[ k ] - tail[ 0 ], ez = z[ k ] - tail[ 1 ], e = ex * ex + ez * ez;
			if ( e < least ) { least = e; near = k; }

		}
		start = ( near - Math.floor( length / 2 ) + n ) % n;

	}
	coast.start = start; coast.length = length;
	// the shares: the beach tapers in from its ends, and the rest of the coast is sea cliff
	const taper = Math.max( S.taperLeast, S.taper * length );
	for ( let k = 0; k < n; k ++ ) {

		const along = ( k - start + n ) % n;
		if ( along < length ) {

			coast.beach[ k ] = smoothstep( 0, taper, Math.min( along, length - 1 - along ) );
			// (the cliff ends where the sand reaches the waterline: its wall stands on the
			// waterline, where the sand would lie behind it)
			coast.cliff[ k ] = 1 - smoothstep( 0, S.sand, coast.beach[ k ] );

		} else coast.cliff[ k ] = 1;

	}
	return coast;

}
