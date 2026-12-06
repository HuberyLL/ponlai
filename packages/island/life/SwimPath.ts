import type { Rng } from '../../render/data.ts';

// A closed route through the water that a group of creatures follows, as a function of arc length.
//
// A route is a loop through control points chosen round a home (`around`), along the shore from
// it (`along`: out along one line of equal distance from the coast and back along another, for a
// habitat that is a band) or round the island
// (`ring`), each kept where the kind's habitat test passes, joined by a centripetal Catmull-Rom
// spline (no cusps or loops between unevenly spaced points) and sampled every SAMPLE metres. Every
// sample of the route and its sides out to `margin` metres must pass the habitat test; a control
// point whose stretch fails is drawn back toward the home (a ring's, out from the island), and a
// route that still fails after
// several rounds is left out (null). Each control point also carries a height, interpolated along
// the route like the points.
//
// `at( s )` returns the point, the unit heading and the height at arc length `s`, taken modulo the
// route's length, so a creature or a school's target placed at `s = v t` swims on for any scene
// time: its place is a function of the scene clock, with nothing integrated (a school's fish then
// steer after their target in steps, SeaLife.ts, Schools.ts).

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

	/** The loop through `pts` (use `around` or `ring` to choose them inside a habitat). */
	constructor( pts: readonly { x: number; z: number; y: number }[] ) {

		const n = pts.length;
		const xs: number[] = [], zs: number[] = [], ys: number[] = [];
		for ( let i = 0; i < n; i ++ ) {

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
		this.ss = new Float64Array( m + 1 );
		for ( let i = 0; i < m; i ++ ) this.ss[ i + 1 ] = this.ss[ i ] + Math.hypot( xs[ ( i + 1 ) % m ] - xs[ i ], zs[ ( i + 1 ) % m ] - zs[ i ] );
		this.length = this.ss[ m ];
		this.ux = new Float64Array( m ); this.uz = new Float64Array( m ); this.lens = new Float64Array( m );
		for ( let i = 0; i < m; i ++ ) {

			const dx = xs[ ( i + 1 ) % m ] - xs[ i ], dz = zs[ ( i + 1 ) % m ] - zs[ i ], l = Math.hypot( dx, dz ) || 1;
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

	/** The point at arc length `s` (any real; the route repeats), into `out`. */
	at( s: number, out: PathPoint ): PathPoint {

		const L = this.length, m = this.xs.length;
		const t = ( ( s % L ) + L ) % L;
		// the sample before t: from the index's, forward (samples are at most SAMPLE apart, so a step
		// or two)
		let lo = this.index[ Math.floor( t / INDEX_STEP ) ];
		while ( lo + 1 < m && this.ss[ lo + 1 ] <= t ) lo ++;
		const i = lo, j = ( lo + 1 ) % m;
		const f = ( t - this.ss[ i ] ) / Math.max( this.ss[ i + 1 ] - this.ss[ i ], 1e-9 );
		out.x = this.xs[ i ] + ( this.xs[ j ] - this.xs[ i ] ) * f;
		out.z = this.zs[ i ] + ( this.zs[ j ] - this.zs[ i ] ) * f;
		out.y = this.ys[ i ] + ( this.ys[ j ] - this.ys[ i ] ) * f;
		// the heading blends the two segments' directions about the sample, so it turns smoothly
		const pi = ( lo - 1 + m ) % m;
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

	/** A route along a field's lines of equal value (the coast's distance: along the shore): from
	 * the home up to `reach` metres each way along the line of `levels[ 0 ]`, and back along that of
	 * `levels[ 1 ]`, a control point every `step` metres. Each way stops where a point leaves `fits`,
	 * and an end is cut back while a sample of its stretch or its sides out to `margin` does; a route
	 * left shorter than `least` metres is none (null). */
	static along( home: { x: number; z: number }, rng: Rng, o: { reach: readonly [ number, number ]; least: number; step: number; levels: readonly [ number, number ]; margin: number; height: ( x: number, z: number, rng: Rng ) => number }, field: ( x: number, z: number ) => number, fits: Fits ): SwimPath | null {

		// the field's gradient (per metre) by central differences
		const E = 0.5, g = { x: 0, z: 0, l: 0 };
		const slope = ( x: number, z: number ) => {

			g.x = ( field( x + E, z ) - field( x - E, z ) ) / ( 2 * E ); g.z = ( field( x, z + E ) - field( x, z - E ) ) / ( 2 * E );
			g.l = Math.hypot( g.x, g.z );
			return g.l > 1e-3;

		};
		// ( x, z ) moved along the gradient onto the line of `v` (two Newton steps)
		const onto = ( p: { x: number; z: number }, v: number ) => {

			for ( let i = 0; i < 2; i ++ ) {

				if ( ! slope( p.x, p.z ) ) return false;
				const d = ( v - field( p.x, p.z ) ) / ( g.l * g.l );
				p.x += d * g.x; p.z += d * g.z;

			}
			return true;

		};
		// the points of the line of `v` from the home, `n` steps the way `dir`, while they fit
		const walk = ( v: number, dir: number, n: number ) => {

			const out: { x: number; z: number }[] = [], p = { x: home.x, z: home.z };
			if ( ! onto( p, v ) || ! fits( p.x, p.z ) ) return out;
			out.push( { x: p.x, z: p.z } );
			for ( let k = 0; k < n; k ++ ) {

				if ( ! slope( p.x, p.z ) ) break;
				p.x -= dir * g.z / g.l * o.step; p.z += dir * g.x / g.l * o.step;
				if ( ! onto( p, v ) || ! fits( p.x, p.z ) ) break;
				out.push( { x: p.x, z: p.z } );

			}
			return out;

		};
		const turn = rng() < 0.5 ? 1 : - 1;
		const steps = () => Math.round( ( o.reach[ 0 ] + ( o.reach[ 1 ] - o.reach[ 0 ] ) * rng() ) / o.step );
		const nf = steps(), nb = steps();
		const af = walk( o.levels[ 0 ], turn, nf ), ab = walk( o.levels[ 0 ], - turn, nb );
		const bf = walk( o.levels[ 1 ], turn, nf ), bb = walk( o.levels[ 1 ], - turn, nb );
		// (each line's first point is the home's own on it; the two lines end abreast)
		let f = Math.min( af.length, bf.length ) - 1, b = Math.min( ab.length, bb.length ) - 1;
		const q: PathPoint = { x: 0, z: 0, y: 0, hx: 0, hz: 0, curve: 0 };
		const sides = ( x: number, z: number, hx: number, hz: number ) => fits( x, z ) && ( o.margin <= 0 || ( fits( x - hz * o.margin, z + hx * o.margin ) && fits( x + hz * o.margin, z - hx * o.margin ) ) );
		for ( let round = 0; round < 12; round ++ ) {

			if ( f < 0 || b < 0 || ( f + b ) * o.step < o.least ) return null;
			// out along the first line from its back end to its fore end, home along the second
			const pts: { x: number; z: number; y: number }[] = [];
			for ( let k = b; k >= 1; k -- ) pts.push( { ...ab[ k ], y: 0 } );
			for ( let k = 0; k <= f; k ++ ) pts.push( { ...af[ k ], y: 0 } );
			for ( let k = f; k >= 1; k -- ) pts.push( { ...bf[ k ], y: 0 } );
			for ( let k = 0; k <= b; k ++ ) pts.push( { ...bb[ k ], y: 0 } );
			for ( const p of pts ) p.y = o.height( p.x, p.z, rng );
			const path = new SwimPath( pts );
			// the end whose half of the route a failing sample lies in is cut back a step
			const fore = af[ f ], back = ab[ b ];
			let cutFore = false, cutBack = false;
			for ( let s = 0; s < path.length; s += 1 ) {

				path.at( s, q );
				if ( sides( q.x, q.z, q.hx, q.hz ) ) continue;
				if ( Math.hypot( q.x - fore.x, q.z - fore.z ) < Math.hypot( q.x - back.x, q.z - back.z ) ) cutFore = true; else cutBack = true;

			}
			if ( ! cutFore && ! cutBack ) return path;
			if ( cutFore ) f --;
			if ( cutBack ) b --;

		}
		return null;

	}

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
