import * as THREE from 'three/webgpu';

// The builder of the sea floor's models.
//
// The builder of the sea floor's models (FloorGeometry.ts): a mesh of the attributes the floor's
// material reads (FloorGeometry.ts's header lists them), its primitives (ribbons, blades, tubes,
// lumpy spheres) and the bake of a model's own shade into aLight.

const TAU = Math.PI * 2;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

export class FloorMesh {

	pos: number[] = [];
	nrm: number[] = [];
	dat: number[] = [];
	side: number[] = [];
	// the baked shade, two per vertex (a model with its own shade: `bakeShade`), else none
	light: number[] = [];
	idx: number[] = [];

	v( p: THREE.Vector3, n: THREE.Vector3, d: readonly [ number, number, number, number ], s?: THREE.Vector3 ): number {

		this.pos.push( p.x, p.y, p.z );
		this.nrm.push( n.x, n.y, n.z );
		this.dat.push( d[ 0 ], d[ 1 ], d[ 2 ], d[ 3 ] );
		this.side.push( s ? s.x : 0, s ? s.y : 0, s ? s.z : 0 );
		return this.pos.length / 3 - 1;

	}

	quad( a: number, b: number, c: number, d: number ): void {

		this.idx.push( a, b, d, b, c, d );

	}

	tri( a: number, b: number, c: number ): void {

		this.idx.push( a, b, c );

	}

	build(): THREE.BufferGeometry {

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( this.pos, 3 ) );
		g.setAttribute( 'normal', new THREE.Float32BufferAttribute( this.nrm, 3 ) );
		g.setAttribute( 'aData', new THREE.Float32BufferAttribute( this.dat, 4 ) );
		g.setAttribute( 'aSide', new THREE.Float32BufferAttribute( this.side, 3 ) );
		if ( this.light.length > 0 ) g.setAttribute( 'aLight', new THREE.Float32BufferAttribute( this.light, 2 ) );
		g.setIndex( this.idx );
		g.computeBoundingSphere();
		return g;

	}

}

// A ribbon along `pts`, its half-width `half( t )` across the unit vectors `across` (one per point);
// the normal faces `across` x tangent. aData from `data( t )`.
export function ribbon( M: FloorMesh, pts: THREE.Vector3[], across: THREE.Vector3[], half: ( t: number ) => number, data: ( t: number ) => [ number, number, number, number ] ): void {

	const n = pts.length;
	let prev = - 1;
	for ( let i = 0; i < n; i ++ ) {

		const t = i / ( n - 1 );
		const tan = _a.subVectors( pts[ Math.min( i + 1, n - 1 ) ], pts[ Math.max( i - 1, 0 ) ] ).normalize();
		const nrm = _b.crossVectors( across[ i ], tan ).normalize();
		const w = half( t ), d = data( t );
		const s = across[ i ].clone().multiplyScalar( w );
		const l = M.v( _c.copy( pts[ i ] ).sub( s ), nrm, d, s.clone().negate() );
		M.v( _c.copy( pts[ i ] ).add( s ), nrm, d, s );
		if ( prev >= 0 ) M.quad( prev, prev + 1, l + 1, l );
		prev = l;

	}

}

// A tapered tube along `pts` with radii `radius( t )`, `sides` round, its far end closed if `tip`
// by a cone `tipLength` end radii long (a spine's point; a short one reads as a rounded end). aData
// from `data( t )`.
export function tube( M: FloorMesh, pts: THREE.Vector3[], radius: ( t: number ) => number, sides: number, data: ( t: number ) => [ number, number, number, number ], tip = false, tipLength = 1.5 ): void {

	const n = pts.length, rows: number[] = [];
	const ref = new THREE.Vector3( 1, 0, 0 ), u = new THREE.Vector3(), w = new THREE.Vector3(), nrm = new THREE.Vector3(), p = new THREE.Vector3();
	for ( let i = 0; i < n; i ++ ) {

		const t = i / ( n - 1 );
		const tan = _a.subVectors( pts[ Math.min( i + 1, n - 1 ) ], pts[ Math.max( i - 1, 0 ) ] ).normalize();
		if ( Math.abs( tan.dot( ref ) ) > 0.9 ) ref.set( 0, 0, 1 );
		u.crossVectors( tan, ref ).normalize();
		w.crossVectors( tan, u );
		ref.copy( u );
		rows.push( M.pos.length / 3 );
		const r = radius( t ), d = data( t );
		for ( let k = 0; k < sides; k ++ ) {

			const a = k / sides * TAU;
			nrm.copy( u ).multiplyScalar( Math.cos( a ) ).addScaledVector( w, Math.sin( a ) );
			M.v( p.copy( pts[ i ] ).addScaledVector( nrm, r ), nrm, d );

		}

	}
	for ( let i = 0; i + 1 < n; i ++ ) for ( let k = 0; k < sides; k ++ ) {

		const k1 = ( k + 1 ) % sides;
		M.quad( rows[ i ] + k, rows[ i ] + k1, rows[ i + 1 ] + k1, rows[ i + 1 ] + k );

	}
	if ( tip ) {

		const end = pts[ n - 1 ], dir = _a.subVectors( end, pts[ n - 2 ] ).normalize();
		const c = M.v( _c.copy( end ).addScaledVector( dir, radius( 1 ) * tipLength ), dir, data( 1 ) );
		for ( let k = 0; k < sides; k ++ ) M.tri( rows[ n - 1 ] + k, rows[ n - 1 ] + ( k + 1 ) % sides, c );

	}

}

// A sphere of `rows` by `cols`, its radius at a unit direction `radius( dir )`.
export function blob( M: FloorMesh, centre: THREE.Vector3, radius: ( dir: THREE.Vector3 ) => number, rows: number, cols: number, data: ( dir: THREE.Vector3 ) => [ number, number, number, number ], from = 0 ): void {

	const first = M.pos.length / 3, dir = new THREE.Vector3(), p = new THREE.Vector3();
	for ( let i = 0; i <= rows; i ++ ) {

		const th = from + ( Math.PI - from ) * i / rows;
		for ( let k = 0; k <= cols; k ++ ) {

			const ph = k / cols * TAU;
			dir.set( Math.sin( th ) * Math.cos( ph ), Math.cos( th ), Math.sin( th ) * Math.sin( ph ) );
			M.v( p.copy( centre ).addScaledVector( dir, radius( dir ) ), dir, data( dir ) );

		}

	}
	for ( let i = 0; i < rows; i ++ ) for ( let k = 0; k < cols; k ++ ) {

		const a = first + i * ( cols + 1 ) + k, b = a + cols + 1;
		M.quad( a, a + 1, b + 1, b );

	}

}

// the normals of the vertices from `first` on, from their triangles (the blobs' lobes)
export function smoothNormals( M: FloorMesh, first: number, firstIndex: number ): void {

	const n = new Float64Array( M.nrm.length );
	const P = M.pos, I = M.idx;
	for ( let t = firstIndex; t < I.length; t += 3 ) {

		const a = I[ t ], b = I[ t + 1 ], c = I[ t + 2 ];
		if ( a < first ) continue;
		_a.set( P[ b * 3 ] - P[ a * 3 ], P[ b * 3 + 1 ] - P[ a * 3 + 1 ], P[ b * 3 + 2 ] - P[ a * 3 + 2 ] );
		_b.set( P[ c * 3 ] - P[ a * 3 ], P[ c * 3 + 1 ] - P[ a * 3 + 1 ], P[ c * 3 + 2 ] - P[ a * 3 + 2 ] );
		_c.crossVectors( _a, _b );
		for ( const v of [ a, b, c ] ) {

			n[ v * 3 ] += _c.x; n[ v * 3 + 1 ] += _c.y; n[ v * 3 + 2 ] += _c.z;

		}

	}
	for ( let v = first; v < M.pos.length / 3; v ++ ) {

		_a.set( n[ v * 3 ], n[ v * 3 + 1 ], n[ v * 3 + 2 ] ).normalize();
		M.nrm[ v * 3 ] = _a.x; M.nrm[ v * 3 + 1 ] = _a.y; M.nrm[ v * 3 + 2 ] = _a.z;

	}

}

// a direction at polar angle `th` from +y, azimuth `ph`
export const dirAt = ( th: number, ph: number ) => new THREE.Vector3( Math.sin( th ) * Math.cos( ph ), Math.cos( th ), Math.sin( th ) * Math.sin( ph ) );

// A model's own shade, baked per vertex into aLight: x the share of the downwelling light's
// directions open above the point (weighted by the point's facing and by the light's rise: under
// the water the ambient comes from above), y the share open toward the refracted sun, whose rays
// under the water lie within Snell's window, less than 49 degrees from the vertical (SUN_TILT). The
// model is a medium of random parts splatted into a grid of extinction (projected area per volume,
// 1/m: `ShadeMedium`), and the rays from each vertex march through it, the share open along each
// exp( -tau ). A part's mean projected area over all directions is a quarter of its surface (a
// convex body's): pi r l / 2 for a branch, half its one-sided area for a flat leaf. The rays start
// `start` out, past the vertex's own part (`ShadeMarch`). A two-sided leaf takes the light from
// either face: its sky directions are weighted by | n.d | rather than n.d. Both levels of a model
// take the near level's medium, so the interior's shade does not change at the switch.
const SUN_TILT = 0.5;
const SKY_DIRS = ( () => {

	const out: THREE.Vector3[] = [], n = 16;
	for ( let i = 0; i < n; i ++ ) {

		const y = 1 - ( i + 0.5 ) / n, a = i * 2.39996;
		const s = Math.sqrt( 1 - y * y );
		out.push( new THREE.Vector3( s * Math.cos( a ), y, s * Math.sin( a ) ) );

	}
	return out;

} )();
const SUN_DIRS = [ new THREE.Vector3( 0, 1, 0 ), ...[ 0, 1, 2, 3 ].map( ( k ) => dirAt( SUN_TILT, k * Math.PI / 2 + 0.4 ) ) ];

/** How the rays march (m): from `start` out to `reach` in steps of `step`; `twoSided` for leaves. */
export interface ShadeMarch { start: number; step: number; reach: number; twoSided: boolean }

/** A grid of extinction (projected area per volume, 1/m) over a box, cells `cell` m across. */
export class ShadeMedium {

	lo: THREE.Vector3; nx: number; ny: number; nz: number; cell: number; volume: number; sigma: Float32Array;
	private q = new THREE.Vector3();

	constructor( lo: THREE.Vector3, hi: THREE.Vector3, cell: number ) {

		this.lo = lo.clone(), this.cell = cell, this.volume = cell ** 3;
		this.nx = Math.ceil( ( hi.x - lo.x ) / cell ), this.ny = Math.ceil( ( hi.y - lo.y ) / cell ), this.nz = Math.ceil( ( hi.z - lo.z ) / cell );
		this.sigma = new Float32Array( this.nx * this.ny * this.nz );

	}

	cellOf( q: THREE.Vector3 ): number {

		const c = this.cell, i = Math.floor( ( q.x - this.lo.x ) / c ), j = Math.floor( ( q.y - this.lo.y ) / c ), k = Math.floor( ( q.z - this.lo.z ) / c );
		return i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz ? - 1 : ( k * this.ny + j ) * this.nx + i;

	}

	/** Adds a projected area (m^2) at a point. */
	add( q: THREE.Vector3, area: number ): void {

		const cell = this.cellOf( q );
		if ( cell >= 0 ) this.sigma[ cell ] += area / this.volume;

	}

	/** Adds a branch from a to b of radius r, in pieces of at most 5 mm. */
	addBranch( a: THREE.Vector3, b: THREE.Vector3, r: number ): void {

		const len = a.distanceTo( b ), n = Math.max( 1, Math.ceil( len / 0.005 ) );
		for ( let s = 0; s < n; s ++ ) this.add( this.q.lerpVectors( a, b, ( s + 0.5 ) / n ), Math.PI * r * ( len / n ) / 2 );

	}

	/** The share of the light open from a point along a direction. */
	open( from: THREE.Vector3, dir: THREE.Vector3, m: ShadeMarch ): number {

		let tau = 0;
		for ( let t = m.start; t < m.reach; t += m.step ) {

			const cell = this.cellOf( this.q.copy( from ).addScaledVector( dir, t ) );
			if ( cell < 0 ) break;
			tau += this.sigma[ cell ] * m.step;

		}
		return Math.exp( - tau );

	}

}

export function bakeShade( M: FloorMesh, medium: ShadeMedium, m: ShadeMarch ): void {

	const at = new THREE.Vector3(), n = new THREE.Vector3();
	for ( let v = 0; v < M.pos.length / 3; v ++ ) {

		at.fromArray( M.pos, v * 3 );
		n.fromArray( M.nrm, v * 3 );
		at.addScaledVector( n, 0.003 );
		let sky = 0, weight = 0, sun = 0;
		for ( const d of SKY_DIRS ) {

			const w = Math.max( ( m.twoSided ? Math.abs( n.dot( d ) ) : n.dot( d ) ) + 0.3, 0 ) * ( 0.25 + d.y );
			if ( w <= 0 ) continue;
			sky += w * medium.open( at, d, m );
			weight += w;

		}
		for ( const d of SUN_DIRS ) sun += medium.open( at, d, m ) / SUN_DIRS.length;
		M.light[ v * 2 ] = weight > 0 ? sky / weight : 1;
		M.light[ v * 2 + 1 ] = sun;

	}

}
