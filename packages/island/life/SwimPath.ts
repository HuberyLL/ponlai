import type { Rng } from '../../render/data.ts';

// A closed route through the water that a group of creatures follows, as a function of arc length.
//
// A course (SeaLifeMotion.ts `courseRoute`) is made in its kind's water shrunk by a clearance (`Room`: the
// distance from the water's edge, by an exact distance transform): a patrol along the shore from
// its home (`patrol`: out along one line of equal distance from the coast and back along another,
// for a habitat that is a band) or a loop round it (`loop`), its corners where the room keeps the
// clearance, each corner rounded by a circle's arc no narrower than the least radius (`rounded`),
// so its bends keep that radius by construction; a route any of whose samples leaves the room is
// cut back or drawn again, and one that still does not fit is none (null).
//
// The other routes are loops through control points chosen round a home (`around`) or round the
// island (`ring`), each kept where the kind's habitat test passes, joined by a centripetal
// Catmull-Rom spline (no cusps or loops between unevenly spaced points) and sampled every SAMPLE
// metres. Every sample of the route and its sides out to `margin` metres must pass the habitat
// test; a control point whose stretch fails is drawn back toward the home (a ring's, out from the
// island), and a route that still fails after several rounds is left out (null). Each control point
// also carries a height, interpolated along the route like the points.
//
// A way (`trip`) is an open path instead: a group's trip from where it is to a place, through the
// corners its way-finder gave (SeaNav.ts), rounded the same way; it holds at its ends.
//
// `at( s )` returns the point, the unit heading and the height at arc length `s`, taken modulo the
// route's length (a way's held at its ends), so a creature or a school's target placed at `s = v t`
// swims on for any scene time: its place is a function of the scene clock, with nothing integrated
// (a school's fish then steer after their target in steps, SeaLife.ts, Schools.ts; a large swimmer
// steers along its route in steps itself, Pack.ts). `nearest( x, z )` is the arc length of the
// sample nearest a point, where a group that changes its path joins the new one.

const SAMPLE = 0.5;
// the arc length (m) between the entries of a route's index into its samples
const INDEX_STEP = 0.5;
const TAU = Math.PI * 2;

export type Fits = ( x: number, z: number ) => boolean;

export interface PathPoint { x: number; z: number; y: number; hx: number; hz: number; curve: number }

export class SwimPath {

	readonly length: number;
	/** A sphere round every sample (its centre and radius, m). */
	readonly bound: { x: number; y: number; z: number; r: number };
	// the samples: x, z, y, cumulative length
	private readonly xs: Float64Array;
	private readonly zs: Float64Array;
	private readonly ys: Float64Array;
	private readonly ss: Float64Array;
	// the sample at or before each INDEX_STEP of arc length, where `at`'s search starts
	private readonly index: Int32Array;
	// each segment's unit direction ( to the next sample ) and length (1 where it has none)
	private readonly ux: Float64Array;
	private readonly uz: Float64Array;
	private readonly lens: Float64Array;

	/** Whether the route is a loop (`at` repeats it) or a way from its first sample to its last (`at`
	 * holds at its ends: `trip`). */
	readonly closed: boolean;

	/** The loop through `pts` (use `around` or `ring` to choose them inside a habitat); with `dense`,
	 * `pts` are the samples themselves, at most SAMPLE apart (`rounded`); with `closed` false, the
	 * way through the samples from the first to the last. */
	constructor( pts: readonly { x: number; z: number; y: number }[], dense = false, closed = true ) {

		this.closed = closed;

		const n = pts.length;
		const xs: number[] = [], zs: number[] = [], ys: number[] = [];
		if ( dense ) for ( const p of pts ) {

			xs.push( p.x ); zs.push( p.z ); ys.push( p.y );

		} else for ( let i = 0; i < n; i ++ ) {

			const p0 = pts[ ( i - 1 + n ) % n ], p1 = pts[ i ], p2 = pts[ ( i + 1 ) % n ], p3 = pts[ ( i + 2 ) % n ];
			const seg = Math.hypot( p2.x - p1.x, p2.z - p1.z );
			const steps = Math.max( 2, Math.ceil( seg / SAMPLE ) );
			for ( let k = 0; k < steps; k ++ ) {

				const q = centripetal( p0, p1, p2, p3, k / steps );
				xs.push( q.x ); zs.push( q.z ); ys.push( q.y );

			}

		}
		const m = xs.length;
		this.xs = Float64Array.from( xs );
		this.zs = Float64Array.from( zs );
		this.ys = Float64Array.from( ys );
		// (a way has no segment from its last sample back to its first: that one repeats the one before)
		const last = closed ? m : m - 1;
		this.ss = new Float64Array( m + 1 );
		for ( let i = 0; i < m; i ++ ) this.ss[ i + 1 ] = this.ss[ i ] + ( i < last ? Math.hypot( xs[ ( i + 1 ) % m ] - xs[ i ], zs[ ( i + 1 ) % m ] - zs[ i ] ) : 0 );
		this.length = this.ss[ m ];
		this.ux = new Float64Array( m ); this.uz = new Float64Array( m ); this.lens = new Float64Array( m );
		for ( let i = 0; i < m; i ++ ) {

			const k = i < last ? i : Math.max( 0, i - 1 );
			const dx = xs[ ( k + 1 ) % m ] - xs[ k ], dz = zs[ ( k + 1 ) % m ] - zs[ k ], l = Math.hypot( dx, dz ) || 1;
			this.ux[ i ] = dx / l; this.uz[ i ] = dz / l; this.lens[ i ] = l;

		}
		this.index = new Int32Array( Math.floor( this.length / INDEX_STEP ) + 2 );
		for ( let k = 0, i = 0; k < this.index.length; k ++ ) {

			while ( i + 1 < m && this.ss[ i + 1 ] <= k * INDEX_STEP ) i ++;
			this.index[ k ] = i;

		}
		let x0 = Infinity, x1 = - Infinity, y0 = Infinity, y1 = - Infinity, z0 = Infinity, z1 = - Infinity;
		for ( let i = 0; i < m; i ++ ) {

			x0 = Math.min( x0, xs[ i ] ); x1 = Math.max( x1, xs[ i ] );
			y0 = Math.min( y0, ys[ i ] ); y1 = Math.max( y1, ys[ i ] );
			z0 = Math.min( z0, zs[ i ] ); z1 = Math.max( z1, zs[ i ] );

		}
		this.bound = { x: ( x0 + x1 ) / 2, y: ( y0 + y1 ) / 2, z: ( z0 + z1 ) / 2, r: Math.hypot( x1 - x0, y1 - y0, z1 - z0 ) / 2 };

	}

	/** The point at arc length `s` (any real; a loop repeats, a way holds at its ends), into `out`. */
	at( s: number, out: PathPoint ): PathPoint {

		const L = this.length, m = this.xs.length, closed = this.closed;
		const t = closed ? ( ( s % L ) + L ) % L : Math.min( L, Math.max( 0, s ) );
		// the sample before t: from the index's, forward (samples are at most SAMPLE apart, so a step
		// or two)
		let lo = this.index[ Math.floor( t / INDEX_STEP ) ];
		while ( lo + 1 < m && this.ss[ lo + 1 ] <= t ) lo ++;
		// (a way's last sample: the segment before it)
		if ( ! closed && lo >= m - 1 ) lo = Math.max( 0, m - 2 );
		const i = lo, j = closed ? ( lo + 1 ) % m : Math.min( lo + 1, m - 1 );
		const f = Math.min( 1, ( t - this.ss[ i ] ) / Math.max( this.ss[ i + 1 ] - this.ss[ i ], 1e-9 ) );
		out.x = this.xs[ i ] + ( this.xs[ j ] - this.xs[ i ] ) * f;
		out.z = this.zs[ i ] + ( this.zs[ j ] - this.zs[ i ] ) * f;
		out.y = this.ys[ i ] + ( this.ys[ j ] - this.ys[ i ] ) * f;
		// the heading blends the two segments' directions about the sample, so it turns smoothly
		const pi = closed ? ( lo - 1 + m ) % m : Math.max( 0, lo - 1 );
		const w = Math.max( 0, f - 0.5 ), v = Math.max( 0, 0.5 - f );
		const ux = this.ux, uz = this.uz;
		let hx = ux[ i ] * ( 1 - w - v ) + ux[ j ] * w + ux[ pi ] * v, hz = uz[ i ] * ( 1 - w - v ) + uz[ j ] * w + uz[ pi ] * v;
		const hl = Math.sqrt( hx * hx + hz * hz ) || 1;
		hx /= hl; hz /= hl;
		out.hx = hx; out.hz = hz;
		// the signed curvature (1/m, > 0 turning left seen from above, toward +x from +z), from the
		// turn between the segments
		out.curve = ( ux[ i ] * uz[ j ] - uz[ i ] * ux[ j ] ) / Math.max( ( this.lens[ i ] + this.lens[ j ] ) / 2, 1e-6 );
		return out;

	}

	/** A route round a home ( x, z ): `points` control points at angles evenly spread (jittered),
	 * each between `radius[ 0 ]` and `radius[ 1 ]` out, its height from `height`, every sample and
	 * its sides out to `margin` inside `fits`. */
	static around( home: { x: number; z: number }, rng: Rng, o: { points: number; radius: readonly [ number, number ]; margin: number; height: ( x: number, z: number, rng: Rng ) => number }, fits: Fits ): SwimPath | null {

		const turn = rng() < 0.5 ? 1 : - 1, a0 = rng() * TAU;
		const pts = [];
		for ( let k = 0; k < o.points; k ++ ) {

			const a = a0 + turn * ( k + ( rng() - 0.5 ) * 0.5 ) / o.points * TAU;
			const r = o.radius[ 0 ] + ( o.radius[ 1 ] - o.radius[ 0 ] ) * rng();
			pts.push( { a, r, x: 0, z: 0, y: 0 } );

		}
		return settle( pts, home, rng, o, fits );

	}

	/** A route round the island at `off` metres beyond its outline (each control point found along
	 * its ray from the centre: the last land the ray crosses, then `off` more), `points` points. */
	static ring( centre: { x: number; z: number; radius: number }, isLand: Fits, rng: Rng, o: { points: number; off: readonly [ number, number ]; margin: number; height: ( x: number, z: number, rng: Rng ) => number }, fits: Fits ): SwimPath | null {

		const turn = rng() < 0.5 ? 1 : - 1, a0 = rng() * TAU;
		const pts = [];
		for ( let k = 0; k < o.points; k ++ ) {

			const a = a0 + turn * ( k + ( rng() - 0.5 ) * 0.4 ) / o.points * TAU;
			const dx = Math.cos( a ), dz = Math.sin( a );
			// the outline along the ray: the farthest land within three radii
			let edge = 0;
			for ( let r = 0; r < centre.radius * 3 + 40; r += 1 ) if ( isLand( centre.x + dx * r, centre.z + dz * r ) ) edge = r;
			const r = edge + o.off[ 0 ] + ( o.off[ 1 ] - o.off[ 0 ] ) * rng();
			pts.push( { a, r, x: 0, z: 0, y: 0 } );

		}
		return settle( pts, centre, rng, o, fits, true );

	}

	/** The loop through the corners `pts` with each corner rounded by a circle's arc as wide as its
	 * sides allow (each arc takes at most half of either side), none narrower than `bend.least`
	 * metres (null if a corner cannot take it): every bend of the route is at least that wide by its
	 * construction. Its heights: each corner's at its arc's middle, interpolated along the route
	 * between them, then kept over `bend.low` and under `bend.high` and averaged over `bend.window`
	 * metres of the route (a gentle rise and fall), still over `low`. */
	static rounded( pts: readonly { x: number; z: number; y: number }[], bend: Bend ): SwimPath | null {

		const n = pts.length;
		if ( n < 3 ) return null;
		const ex: number[] = [], ez: number[] = [], el: number[] = [];
		for ( let i = 0; i < n; i ++ ) {

			const a = pts[ i ], b = pts[ ( i + 1 ) % n ], l = Math.hypot( b.x - a.x, b.z - a.z );
			if ( l < 1e-6 ) return null;
			ex.push( ( b.x - a.x ) / l ); ez.push( ( b.z - a.z ) / l ); el.push( l );

		}
		// each corner's arc: from A along the side in to B along the side out, about its centre
		const out: { x: number; z: number; y: number }[] = [], marks: number[] = [];
		const push = ( x: number, z: number ) => out.push( { x, z, y: 0 } );
		const arcs = pts.map( ( p, i ) => {

			const j = ( i - 1 + n ) % n, ix = ex[ j ], iz = ez[ j ], ox = ex[ i ], oz = ez[ i ];
			const cross = ix * oz - iz * ox, turn = Math.atan2( Math.abs( cross ), ix * ox + iz * oz );
			const t = 0.5 * Math.min( el[ j ], el[ i ] );
			if ( turn < 1e-4 ) return { p, ix, iz, ox, oz, t: 0, r: Infinity, turn: 0, sign: 1 };
			const r = t / Math.tan( turn / 2 );
			return { p, ix, iz, ox, oz, t, r, turn, sign: cross < 0 ? - 1 : 1 };

		} );
		if ( arcs.some( ( c ) => c.r < bend.least ) ) return null;
		// The route's pieces in turn, from the first corner's A: each corner's arc (about its centre,
		// from A) and the straight on from its B to the next corner's A; and each corner's middle.
		const pieces: { len: number; x: number; z: number; dx: number; dz: number; turn: number }[] = [], middles: number[] = [];
		let total = 0, tightest = Infinity;
		for ( let i = 0; i < n; i ++ ) {

			const c = arcs[ i ], ax = c.p.x - c.ix * c.t, az = c.p.z - c.iz * c.t;
			if ( c.turn > 0 ) {

				const nx = c.sign < 0 ? c.iz : - c.iz, nz = c.sign < 0 ? - c.ix : c.ix;
				const cx = ax + nx * c.r, cz = az + nz * c.r;
				pieces.push( { len: c.r * c.turn, x: cx, z: cz, dx: ax - cx, dz: az - cz, turn: c.sign * c.turn } );
				middles.push( total + c.r * c.turn / 2 );
				total += c.r * c.turn;
				tightest = Math.min( tightest, c.r );

			} else middles.push( total );
			const d = arcs[ ( i + 1 ) % n ], bx = c.p.x + c.ox * c.t, bz = c.p.z + c.oz * c.t;
			const dx = d.p.x - d.ix * d.t - bx, dz = d.p.z - d.iz * d.t - bz, l = Math.hypot( dx, dz );
			if ( l > 0 ) pieces.push( { len: l, x: bx, z: bz, dx, dz, turn: 0 } );
			total += l;

		}
		// Samples evenly spaced along the whole route, at most SAMPLE and a quarter of the tightest
		// radius apart (so a tight arc reads round), each on its piece: the heading, blended across
		// each sample, then turns at each point as the route does (a short piece between samples
		// spaced otherwise, a straight of a few centimetres where two arcs nearly meet, turned it as
		// if the bend there were tighter).
		const count = Math.max( 3 * n, Math.ceil( total / Math.min( SAMPLE, tightest / 4 ) ) ), h = total / count;
		for ( let k = 0, p = 0, s0 = 0; k < count; k ++ ) {

			const s = k * h;
			while ( p < pieces.length - 1 && s >= s0 + pieces[ p ].len ) s0 += pieces[ p ++ ].len;
			const q = pieces[ p ], f = Math.min( 1, ( s - s0 ) / q.len );
			if ( q.turn === 0 ) push( q.x + q.dx * f, q.z + q.dz * f );
			else {

				const a = q.turn * f, cs = Math.cos( a ), sn = Math.sin( a );
				push( q.x + q.dx * cs - q.dz * sn, q.z + q.dx * sn + q.dz * cs );

			}

		}
		for ( const s of middles ) marks.push( Math.round( s / h ) % count );
		// the heights: the corners' at their marks, by arc length between them
		const m = out.length, s = new Float64Array( m + 1 );
		for ( let i = 0; i < m; i ++ ) s[ i + 1 ] = s[ i ] + Math.hypot( out[ ( i + 1 ) % m ].x - out[ i ].x, out[ ( i + 1 ) % m ].z - out[ i ].z );
		const L = s[ m ];
		for ( let c = 0; c < n; c ++ ) {

			const i0 = marks[ c ], i1 = marks[ ( c + 1 ) % n ], y0 = pts[ c ].y, y1 = pts[ ( c + 1 ) % n ].y;
			const span = ( ( s[ i1 ] - s[ i0 ] ) % L + L ) % L || L;
			for ( let i = i0, k = 0; k < m; i = ( i + 1 ) % m, k ++ ) {

				if ( k > 0 && i === i1 ) break;
				const f = ( ( s[ i ] - s[ i0 ] ) % L + L ) % L / span;
				out[ i ].y = y0 + ( y1 - y0 ) * f;

			}

		}
		const low = out.map( ( p ) => bend.low( p.x, p.z ) );
		const ys = out.map( ( p, i ) => Math.min( bend.high, Math.max( low[ i ], p.y ) ) );
		// the average over the window, by samples (they lie about SAMPLE apart)
		const w = Math.max( 1, Math.round( bend.window / ( 2 * L / m ) ) );
		let sum = 0;
		for ( let k = - w; k <= w; k ++ ) sum += ys[ ( k % m + m ) % m ];
		for ( let i = 0; i < m; i ++ ) {

			out[ i ].y = Math.min( bend.high, Math.max( low[ i ], sum / ( 2 * w + 1 ) ) );
			sum += ys[ ( i + w + 1 ) % m ] - ys[ ( ( i - w ) % m + m ) % m ];

		}
		return new SwimPath( out, true );

	}

	/** The way through the corners `pts` from the first to the last (a trip: SeaMind.ts), each inner
	 * corner rounded by a circle's arc of `bend.least` metres or as wide as its sides allow if they
	 * allow less (each arc takes at most half of a side, all of the first and the last): a way found
	 * on a lattice turns where it must, and a turn tighter than the body's is slowed for (Pack.ts).
	 * Its heights `height` gives at each sample, kept over `bend.low` and under `bend.high` and
	 * averaged over `bend.window` metres of it, still over `low`. */
	static trip( pts: readonly { x: number; z: number }[], bend: Bend, height: ( x: number, z: number ) => number ): SwimPath {

		const n = pts.length, out: { x: number; z: number; y: number }[] = [];
		const push = ( x: number, z: number ) => out.push( { x, z, y: 0 } );
		const side = ( i: number ) => Math.hypot( pts[ i + 1 ].x - pts[ i ].x, pts[ i + 1 ].z - pts[ i ].z );
		let bx = pts[ 0 ].x, bz = pts[ 0 ].z;
		for ( let i = 1; i < n - 1; i ++ ) {

			const a = pts[ i - 1 ], p = pts[ i ], c = pts[ i + 1 ];
			const l0 = side( i - 1 ), l1 = side( i );
			if ( l0 < 1e-6 || l1 < 1e-6 ) continue;
			const ix = ( p.x - a.x ) / l0, iz = ( p.z - a.z ) / l0, ox = ( c.x - p.x ) / l1, oz = ( c.z - p.z ) / l1;
			const cross = ix * oz - iz * ox, turn = Math.atan2( Math.abs( cross ), ix * ox + iz * oz );
			// the straight up to the arc's start, then the arc
			const most = Math.min( i === 1 ? l0 : 0.5 * l0, i === n - 2 ? l1 : 0.5 * l1 );
			const t = turn < 1e-4 ? 0 : Math.min( most, bend.least * Math.tan( turn / 2 ) );
			const ax = p.x - ix * t, az = p.z - iz * t;
			const dx = ax - bx, dz = az - bz, l = Math.hypot( dx, dz ), steps = Math.ceil( l / SAMPLE );
			for ( let k = 0; k < steps; k ++ ) push( bx + dx * k / steps, bz + dz * k / steps );
			if ( t > 0 ) {

				const r = t / Math.tan( turn / 2 ), sign = cross < 0 ? - 1 : 1;
				const nx = sign < 0 ? iz : - iz, nz = sign < 0 ? - ix : ix;
				const cx = ax + nx * r, cz = az + nz * r, vx = ax - cx, vz = az - cz;
				const arc = Math.max( 2, Math.ceil( r * turn / Math.min( SAMPLE, r / 4 ) ) );
				for ( let k = 0; k < arc; k ++ ) {

					const f = sign * turn * k / arc, cs = Math.cos( f ), sn = Math.sin( f );
					push( cx + vx * cs - vz * sn, cz + vx * sn + vz * cs );

				}

			}
			bx = p.x + ox * t; bz = p.z + oz * t;

		}
		const e = pts[ n - 1 ], dx = e.x - bx, dz = e.z - bz, steps = Math.max( 1, Math.ceil( Math.hypot( dx, dz ) / SAMPLE ) );
		for ( let k = 0; k <= steps; k ++ ) push( bx + dx * k / steps, bz + dz * k / steps );
		// the heights, kept between the floor's gap and the ceiling, averaged over the window
		const m = out.length, ys = out.map( ( p ) => Math.min( bend.high, Math.max( bend.low( p.x, p.z ), height( p.x, p.z ) ) ) );
		let L = 0;
		for ( let i = 1; i < m; i ++ ) L += Math.hypot( out[ i ].x - out[ i - 1 ].x, out[ i ].z - out[ i - 1 ].z );
		const w = Math.max( 1, Math.round( bend.window / ( 2 * Math.max( L, 1e-6 ) / Math.max( 1, m - 1 ) ) ) );
		for ( let i = 0; i < m; i ++ ) {

			let sum = 0, k = 0;
			for ( let j = Math.max( 0, i - w ); j <= Math.min( m - 1, i + w ); j ++, k ++ ) sum += ys[ j ];
			out[ i ].y = Math.min( bend.high, Math.max( bend.low( out[ i ].x, out[ i ].z ), sum / k ) );

		}
		return new SwimPath( out, true, false );

	}

	/** A loop round a home ( x, z ) inside `room` (its water `need` metres in from the edge): `points`
	 * corners at angles evenly spread (jittered), each between `radius[ 0 ]` and `radius[ 1 ]` out
	 * (and LOOP_REACH least radii or more, so its corners can round) where the room has `need` (a
	 * corner that finds none is left out), rounded (`rounded`), every sample in the room; a few
	 * draws round the home, then round the room's widest point within that reach of it. Where water
	 * is too narrow for those, a round: the regular loop whose rounding is a circle just wider than
	 * the least bend (ROUND), round the home and then round the widest point. Else none (null). */
	static loop( home: { x: number; z: number }, rng: Rng, o: { points: number; radius: readonly [ number, number ]; height: ( x: number, z: number, rng: Rng ) => number }, room: Room, need: number, bend: Bend ): SwimPath | null {

		const r0 = Math.max( o.radius[ 0 ], LOOP_REACH * bend.least ), r1 = Math.max( o.radius[ 1 ], r0 );
		const wide = room.widest( home, r1 );
		const centres = Math.hypot( wide.x - home.x, wide.z - home.z ) > 1 ? [ home, wide ] : [ home ];
		for ( const c of centres ) for ( let draw = 0; draw < DRAWS; draw ++ ) {

			const turn = rng() < 0.5 ? 1 : - 1, a0 = rng() * TAU;
			const pts: { x: number; z: number; y: number }[] = [];
			for ( let k = 0; k < o.points; k ++ ) {

				const a = a0 + turn * ( k + ( rng() - 0.5 ) * 0.5 ) / o.points * TAU;
				for ( let tries = 0; tries < 6; tries ++ ) {

					const r = r0 + ( r1 - r0 ) * rng();
					const x = c.x + Math.cos( a ) * r, z = c.z + Math.sin( a ) * r;
					if ( room.at( x, z ) < need ) continue;
					pts.push( { x, z, y: o.height( x, z, rng ) } );
					break;

				}

			}
			const path = SwimPath.rounded( pts, bend );
			if ( path && path.inside( room, need ) ) return path;

		}
		// (a regular polygon whose corners are rounded with half a side each rounds to its inscribed
		// circle, of its corners' distance times cos( pi / n ))
		const n = o.points, R = ROUND * bend.least / Math.cos( Math.PI / n );
		for ( const c of centres ) {

			const turn = rng() < 0.5 ? 1 : - 1, a0 = rng() * TAU;
			const pts: { x: number; z: number; y: number }[] = [];
			for ( let k = 0; k < n; k ++ ) {

				const a = a0 + turn * k / n * TAU, x = c.x + Math.cos( a ) * R, z = c.z + Math.sin( a ) * R;
				pts.push( { x, z, y: o.height( x, z, rng ) } );

			}
			const path = SwimPath.rounded( pts, bend );
			if ( path && path.inside( room, need ) ) return path;

		}
		return null;

	}

	/** How far from its home a loop of `radius` reaches at most (m), its wider centre's offset and its
	 * corners' reach together, for a room's extent. */
	static loopReach( radius: readonly [ number, number ], least: number ): number {

		return 2 * Math.max( radius[ 1 ], LOOP_REACH * least );

	}

	/** A patrol along a field's lines of equal value (the coast's distance: along the shore): out
	 * along one line and back along another, the two lines END_SLACK times `2 bend.least` apart so each
	 * end's turn takes more than the least bend, the second line's corners straight across from the
	 * first's; from the home up to `reach` metres each way, a corner every `step` metres (at least
	 * the lines' gap, so an end's corners can be rounded), each way stopping
	 * where the room lacks `need`, and an end cut back while the route does not round or leaves the
	 * room. The lines lie either side of the home's own value, else the inner one on it, else the
	 * outer one, else both beyond it (a home at the shore's foot has its room farther out); none left
	 * `least` metres long is none (null). */
	static patrol( home: { x: number; z: number }, rng: Rng, o: { reach: readonly [ number, number ]; least: number; step: number; height: ( x: number, z: number, rng: Rng ) => number }, field: ( x: number, z: number ) => number, room: Room, need: number, bend: Bend ): SwimPath | null {

		const gap = 2 * bend.least * END_SLACK, step = Math.max( o.step, gap ), v0 = field( home.x, home.z );
		const fits = ( x: number, z: number ) => room.at( x, z ) >= need;
		const { walk, across } = lineWalker( field );
		const turn = rng() < 0.5 ? 1 : - 1;
		const steps = () => Math.round( ( o.reach[ 0 ] + ( o.reach[ 1 ] - o.reach[ 0 ] ) * rng() ) / step );
		const nf = steps(), nb = steps();
		for ( const la of [ v0 - gap / 2, v0, v0 - gap, v0 + gap / 2, v0 + gap ] ) {

			// the other line's points straight across from the first's, so each end's two corners
			// turn a right angle (a curving coast would part points walked on each line apart)
			const lb = la + gap;
			const af = walk( home, la, turn, nf, step, fits ), ab = walk( home, la, - turn, nb, step, fits );
			const bf = across( af, lb, fits ), bb = across( ab, lb, fits );
			let f = Math.min( af.length, bf.length ) - 1, b = Math.min( ab.length, bb.length ) - 1;
			const q: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 0, curve: 0 };
			for ( let round = 0; round < 16; round ++ ) {

				if ( f < 0 || b < 0 || ( f + b ) * step < o.least ) break;
				const pts: { x: number; z: number; y: number }[] = [];
				for ( let k = b; k >= 1; k -- ) pts.push( { ...ab[ k ], y: 0 } );
				for ( let k = 0; k <= f; k ++ ) pts.push( { ...af[ k ], y: 0 } );
				for ( let k = f; k >= 1; k -- ) pts.push( { ...bf[ k ], y: 0 } );
				for ( let k = 0; k <= b; k ++ ) pts.push( { ...bb[ k ], y: 0 } );
				for ( const p of pts ) p.y = o.height( p.x, p.z, rng );
				const path = SwimPath.rounded( pts, bend );
				const fore = af[ f ], back = ab[ b ];
				let cutFore = false, cutBack = false;
				if ( ! path ) {

					cutFore = f >= b; cutBack = b >= f;

				} else for ( let s = 0; s < path.length; s += SAMPLE ) {

					path.at( s, q );
					if ( fits( q.x, q.z ) ) continue;
					if ( Math.hypot( q.x - fore.x, q.z - fore.z ) < Math.hypot( q.x - back.x, q.z - back.z ) ) cutFore = true; else cutBack = true;

				}
				if ( path && ! cutFore && ! cutBack ) return path;
				if ( cutFore ) f --;
				if ( cutBack ) b --;

			}

		}
		return null;

	}

	/** The same path the other way round. */
	reversed(): SwimPath {

		const pts: { x: number; z: number; y: number }[] = [];
		for ( let i = this.xs.length - 1; i >= 0; i -- ) pts.push( { x: this.xs[ i ], z: this.zs[ i ], y: this.ys[ i ] } );
		return new SwimPath( pts, true, this.closed );

	}

	/** Whether every sample passes `fits`. */
	within( fits: Fits ): boolean {

		for ( let i = 0; i < this.xs.length; i ++ ) if ( ! fits( this.xs[ i ], this.zs[ i ] ) ) return false;
		return true;

	}

	/** The arc length of the sample nearest ( x, z ) (the first among equals). */
	nearest( x: number, z: number ): number {

		let best = 0, bd = Infinity;
		for ( let i = 0; i < this.xs.length; i ++ ) {

			const d = ( this.xs[ i ] - x ) ** 2 + ( this.zs[ i ] - z ) ** 2;
			if ( d < bd ) { bd = d; best = i; }

		}
		return this.ss[ best ];

	}

	/** Whether some sample lies within `d` metres of ( x, z ). */
	near( x: number, z: number, d: number ): boolean {

		for ( let i = 0; i < this.xs.length; i ++ ) if ( ( this.xs[ i ] - x ) ** 2 + ( this.zs[ i ] - z ) ** 2 <= d * d ) return true;
		return false;

	}

	/** Whether some sample of this route lies within `d` metres of one of `other`'s (in plan). */
	meets( other: SwimPath, d: number ): boolean {

		const a = this.bound, b = other.bound;
		if ( Math.hypot( a.x - b.x, a.z - b.z ) > a.r + b.r + d ) return false;
		for ( let i = 0; i < this.xs.length; i ++ ) if ( other.near( this.xs[ i ], this.zs[ i ], d ) ) return true;
		return false;

	}

	/** Whether every sample lies `need` metres or more inside `room`. */
	inside( room: Room, need: number ): boolean {

		for ( let i = 0; i < this.xs.length; i ++ ) if ( room.at( this.xs[ i ], this.zs[ i ] ) < need ) return false;
		return true;

	}

	/** The least radius of the route's bends (m): the arc length over the heading's turn, over
	 * stretches of a metre (the samples' own turns are too short to read). */
	leastRadius(): number {

		const q: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 0, curve: 0 }, r: PathPoint = { ...q };
		let most = 0;
		for ( let s = 0; s < this.length; s += 0.25 ) {

			this.at( s - 0.5, q );
			this.at( s + 0.5, r );
			most = Math.max( most, Math.abs( Math.atan2( q.hx * r.hz - q.hz * r.hx, q.hx * r.hx + q.hz * r.hz ) ) );

		}
		return most > 0 ? 1 / most : Infinity;

	}

}

/** How a route's bends and heights are made (`SwimPath.rounded`): the least bend's radius (m), the
 * least and the most height at a point (m) and the window its heights are averaged over (m). */
export interface Bend { least: number; low: ( x: number, z: number ) => number; high: number; window: number }

// the draws a loop takes before its home is given up
const DRAWS = 8;
// the least a loop's corners lie out (least radii): a regular loop of n corners rounds to cos( pi / n )
// of that (0.81 for five), and its corners' jitter shortens a side by up to a quarter
const LOOP_REACH = 1.6;
// a round's circle (least radii): a little wider than the least, so its arcs' sampling keeps to it
const ROUND = 1.05;
// a patrol's lines lie this many times two least radii apart: an end's corners, a right angle each,
// round to 1.25 least radii, and still to the least where the line's own bend turns them to 103
// degrees
const END_SLACK = 1.25;

/** A kind's water round a point, shrunk by a clearance: each node of a lattice holds its distance (m)
 * from the nearest node outside the water (or the lattice's edge); `at` reads it between them. A
 * route that keeps `need` metres or more in it keeps a body `need` metres clear of the water's edge
 * (to within the lattice's cell: a speck outside the water narrower than the cell, between the nodes,
 * goes unseen). */
export class Room {

	/** The lattice: its first node, its cell (m), its nodes a side, each node's distance (m) from the
	 * water's edge (row by row, from the first). */
	readonly x0: number;
	readonly z0: number;
	readonly cell: number;
	readonly n: number;
	readonly dist: Float32Array;

	/** The water `fits` over the square of `half` metres about `centre`, on a lattice of `cell` metres. */
	constructor( fits: Fits, centre: { x: number; z: number }, half: number, cell: number ) {

		const n = 2 * Math.ceil( half / cell ) + 1;
		this.n = n; this.cell = cell;
		this.x0 = centre.x - ( n - 1 ) / 2 * cell; this.z0 = centre.z - ( n - 1 ) / 2 * cell;
		// the squared distance in cells to the nearest node outside: 0 there and on the edge
		const FAR = 1e20, f = new Float64Array( n * n );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const edge = i === 0 || j === 0 || i === n - 1 || j === n - 1;
			f[ j * n + i ] = ! edge && fits( this.x0 + i * cell, this.z0 + j * cell ) ? FAR : 0;

		}
		// the exact Euclidean distance transform, a row and then a column at a time (Felzenszwalb and
		// Huttenlocher 2012, "Distance Transforms of Sampled Functions", Theory of Computing 8)
		const line = new Float64Array( n ), d = new Float64Array( n ), v = new Int32Array( n ), z = new Float64Array( n + 1 );
		for ( let j = 0; j < n; j ++ ) {

			for ( let i = 0; i < n; i ++ ) line[ i ] = f[ j * n + i ];
			lowerEnvelope( line, n, d, v, z );
			for ( let i = 0; i < n; i ++ ) f[ j * n + i ] = d[ i ];

		}
		for ( let i = 0; i < n; i ++ ) {

			for ( let j = 0; j < n; j ++ ) line[ j ] = f[ j * n + i ];
			lowerEnvelope( line, n, d, v, z );
			for ( let j = 0; j < n; j ++ ) f[ j * n + i ] = d[ j ];

		}
		this.dist = new Float32Array( n * n );
		for ( let k = 0; k < n * n; k ++ ) this.dist[ k ] = Math.sqrt( f[ k ] ) * cell;

	}

	/** The distance (m) from the water's edge at ( x, z ), bilinear between the nodes; 0 off the
	 * lattice. */
	at( x: number, z: number ): number {

		const u = ( x - this.x0 ) / this.cell, w = ( z - this.z0 ) / this.cell, n = this.n;
		if ( ! ( u >= 0 && w >= 0 && u <= n - 1 && w <= n - 1 ) ) return 0;
		const i = Math.min( n - 2, Math.floor( u ) ), j = Math.min( n - 2, Math.floor( w ) ), fu = u - i, fw = w - j, D = this.dist;
		const a = D[ j * n + i ], b = D[ j * n + i + 1 ], c = D[ ( j + 1 ) * n + i ], e = D[ ( j + 1 ) * n + i + 1 ];
		return ( a * ( 1 - fu ) + b * fu ) * ( 1 - fw ) + ( c * ( 1 - fu ) + e * fu ) * fw;

	}

	/** The node within `within` metres of `centre` farthest from the water's edge, with its distance
	 * (m) as `d` (the first in the lattice's order among equals). */
	widest( centre: { x: number; z: number }, within: number ): { x: number; z: number; d: number } {

		const n = this.n, cell = this.cell, D = this.dist, best = { x: centre.x, z: centre.z, d: - 1 };
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const x = this.x0 + i * cell, z = this.z0 + j * cell;
			if ( D[ j * n + i ] > best.d && Math.hypot( x - centre.x, z - centre.z ) <= within ) {

				best.x = x; best.z = z; best.d = D[ j * n + i ];

			}

		}
		return best;

	}

}

// One line of the distance transform: d[ q ] = min over p of ( q - p )^2 + f[ p ] (the lower
// envelope of the parabolas rooted at each p)
function lowerEnvelope( f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array ): void {

	let k = 0;
	v[ 0 ] = 0; z[ 0 ] = - Infinity; z[ 1 ] = Infinity;
	for ( let q = 1; q < n; q ++ ) {

		let s = ( ( f[ q ] + q * q ) - ( f[ v[ k ] ] + v[ k ] * v[ k ] ) ) / ( 2 * q - 2 * v[ k ] );
		while ( s <= z[ k ] ) {

			k --;
			s = ( ( f[ q ] + q * q ) - ( f[ v[ k ] ] + v[ k ] * v[ k ] ) ) / ( 2 * q - 2 * v[ k ] );

		}
		k ++;
		v[ k ] = q; z[ k ] = s; z[ k + 1 ] = Infinity;

	}
	k = 0;
	for ( let q = 0; q < n; q ++ ) {

		while ( z[ k + 1 ] < q ) k ++;
		d[ q ] = ( q - v[ k ] ) * ( q - v[ k ] ) + f[ v[ k ] ];

	}

}

// The walker along a field's lines of equal value: from a point, onto the line of `v` (along the
// field's gradient), then `n` steps of `step` metres the way `dir` along it, while each point fits.
function lineWalker( field: ( x: number, z: number ) => number ) {

	const E = 0.5, g = { x: 0, z: 0, l: 0 };
	const slope = ( x: number, z: number ) => {

		g.x = ( field( x + E, z ) - field( x - E, z ) ) / ( 2 * E ); g.z = ( field( x, z + E ) - field( x, z - E ) ) / ( 2 * E );
		g.l = Math.hypot( g.x, g.z );
		return g.l > 1e-3;

	};
	const onto = ( p: { x: number; z: number }, v: number ) => {

		for ( let i = 0; i < 2; i ++ ) {

			if ( ! slope( p.x, p.z ) ) return false;
			const d = ( v - field( p.x, p.z ) ) / ( g.l * g.l );
			p.x += d * g.x; p.z += d * g.z;

		}
		return true;

	};
	const walk = ( from: { x: number; z: number }, v: number, dir: number, n: number, step: number, fits: Fits ) => {

		const out: { x: number; z: number }[] = [], p = { x: from.x, z: from.z };
		if ( ! onto( p, v ) || ! fits( p.x, p.z ) ) return out;
		out.push( { x: p.x, z: p.z } );
		for ( let k = 0; k < n; k ++ ) {

			if ( ! slope( p.x, p.z ) ) break;
			p.x -= dir * g.z / g.l * step; p.z += dir * g.x / g.l * step;
			if ( ! onto( p, v ) || ! fits( p.x, p.z ) ) break;
			out.push( { x: p.x, z: p.z } );

		}
		return out;

	};
	// the points of a walk moved across onto the line of `v`, while each fits
	const across = ( pts: readonly { x: number; z: number }[], v: number, fits: Fits ) => {

		const out: { x: number; z: number }[] = [];
		for ( const q of pts ) {

			const p = { x: q.x, z: q.z };
			if ( ! onto( p, v ) || ! fits( p.x, p.z ) ) break;
			out.push( p );

		}
		return out;

	};
	return { walk, across };

}

// Places the control points, then draws back toward the home those whose stretch leaves the
// habitat (a ring's: out from the island), a few rounds at most.
function settle( pts: { a: number; r: number; x: number; z: number; y: number }[], home: { x: number; z: number }, rng: Rng, o: { margin: number; height: ( x: number, z: number, rng: Rng ) => number }, fits: Fits, outward = false ): SwimPath | null {

	const place = () => {

		for ( const p of pts ) {

			p.x = home.x + Math.cos( p.a ) * p.r;
			p.z = home.z + Math.sin( p.a ) * p.r;

		}

	};
	place();
	for ( const p of pts ) p.y = o.height( p.x, p.z, rng );
	const sides = ( x: number, z: number, hx: number, hz: number ) => fits( x, z ) && ( o.margin <= 0 || ( fits( x - hz * o.margin, z + hx * o.margin ) && fits( x + hz * o.margin, z - hx * o.margin ) ) );
	const q: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 0, curve: 0 };
	for ( let round = 0; round < 8; round ++ ) {

		const path = new SwimPath( pts );
		const bad = new Set<number>();
		// which control point's stretch each failing sample falls in (the nearest point by angle)
		for ( let s = 0; s < path.length; s += 1 ) {

			path.at( s, q );
			if ( sides( q.x, q.z, q.hx, q.hz ) ) continue;
			let best = 0, bd = Infinity;
			for ( let k = 0; k < pts.length; k ++ ) {

				const d = Math.hypot( pts[ k ].x - q.x, pts[ k ].z - q.z );
				if ( d < bd ) { bd = d; best = k; }

			}
			bad.add( best );

		}
		if ( bad.size === 0 ) return path;
		for ( const k of bad ) pts[ k ].r *= outward ? 1.1 + rng() * 0.1 : 0.7 + rng() * 0.1;
		place();
		for ( const k of bad ) pts[ k ].y = o.height( pts[ k ].x, pts[ k ].z, rng );

	}
	return null;

}

// a point of the centripetal Catmull-Rom spline through p0 .. p3 (alpha 0.5), between p1 and p2
function centripetal( p0: { x: number; z: number; y: number }, p1: { x: number; z: number; y: number }, p2: { x: number; z: number; y: number }, p3: { x: number; z: number; y: number }, t: number ) {

	const d = ( a: typeof p0, b: typeof p0 ) => Math.max( Math.sqrt( Math.hypot( b.x - a.x, b.z - a.z ) ), 1e-4 );
	const t0 = 0, t1 = t0 + d( p0, p1 ), t2 = t1 + d( p1, p2 ), t3 = t2 + d( p2, p3 );
	const u = t1 + ( t2 - t1 ) * t;
	const lerp = ( a: number, b: number, ta: number, tb: number ) => ( tb - u ) / ( tb - ta ) * a + ( u - ta ) / ( tb - ta ) * b;
	const out = { x: 0, z: 0, y: 0 };
	for ( const c of [ 'x', 'z', 'y' ] as const ) {

		const a1 = lerp( p0[ c ], p1[ c ], t0, t1 ), a2 = lerp( p1[ c ], p2[ c ], t1, t2 ), a3 = lerp( p2[ c ], p3[ c ], t2, t3 );
		const b1 = lerp( a1, a2, t0, t2 ), b2 = lerp( a2, a3, t1, t3 );
		out[ c ] = lerp( b1, b2, t1, t2 );

	}
	return out;

}
