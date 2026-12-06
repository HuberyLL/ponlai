/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/fish/FishGeometry.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { grow, rootLine, surfaceNormal, type Part, type Range, type Station, type Surface, type Vec } from './Appendage.ts';

// A swimmer's mesh from its anatomy table: a lofted body and the fins grown on it.
//
// A fish's mesh from its anatomy table (tidewater's FishGeometry, 4811ba4: the body lofted from
// superellipse rings, the fins' planforms from their rays), cut to what a swimming fish seen from
// the island needs: no mouth cavity, eye domes, cut faces or poses. The same loft makes the sea's
// other long bodies: the sharks (a fish with a heterocercal tail, its lower lobe the shorter).
//
// Local frame, the total length 1: the snout at z = +0.5, the tip of the tail fin at z = -0.5,
// the back at +y, the body's axis on y = 0.
//
// The fins are parts grown on the body (Appendage.ts): each a closed, thick solid whose root runs
// along the body's surface (`fishSurface`) and lies inside the body's mesh. The dorsal and anal fins
// stand on the midline from `from` to `to`; the tail fin rises from the tail's stalk; the paired
// fins (`Wing`) spread from a root along the flank `root` times their leading ray long, their rays
// fanning out sideways in one plane, and bend back along the flank by the instance's `fold`
// (SwimmerMaterial.ts). Each fin is fleshy (`flesh`: a shark's fins and tail, a jack's tail) or a
// rayed membrane over a fleshy base, as the species' own are. A fin of no rays is left out.
//
// The eagle ray, the turtle and the moon jelly (CreatureGeometry.ts) share the frame, the parts and
// aData's x (the position along the body), so one material poses and paints them all.
//
// aData per vertex:
//   x  the position along the fish (0 snout .. 1 tail tip): the swimming wave
//   y  the part (PART)
//   z, w  body: arc length round the girth from the back's midline, and the height fraction (-1
//         belly .. 1 back); fins: the position along the span (0 root .. 1 edge) and the ray
//         coordinate (an integer on the rays, 0 the leading ray)
// aRoot per vertex: a grown part's root point at the vertex's station and its bending weight
// (Appendage.ts); 0 on the body.

export const PART = { BODY: 0, DORSAL: 1, ANAL: 2, CAUDAL: 3, PECTORAL: 4, PELVIC: 5, DISC: 6, WHIP: 7, CARAPACE: 8, SKIN: 9, FLIPPER: 10, EYE: 11, BELL: 12, ORAL_ARM: 13, HIND_FLIPPER: 14 } as const;

type Profile = readonly ( readonly [ number, number ] )[];

/** A midline fin: rays from `from` to `to` along the body (u), each `h` high over its segment;
 * `flesh`: fleshy, else rayed. */
export interface MidlineFin { from: number; to: number; rays: number; h: Profile; rake: readonly [ number, number ]; notch: number; flesh?: boolean }

/** A paired fin spread as a wing: `rays` from a root along the flank at `u` and height `y`
 * (fractions of the total length), `root` times the leading ray's length long, the leading ray at
 * `lead` and the last at `last` (rad, from the body's axis toward the tail, in the wing's plane),
 * `len` the leading ray's length, falling to `len * tail` at the last; `dihedral` tilts the plane
 * up from the horizontal (rad); `flesh`: fleshy, else rayed. */
export interface Wing { u: number; y: number; rays: number; root: number; lead: number; last: number; len: number; tail: number; dihedral: number; flesh?: boolean }

/** The anatomy, the total length 1 (tidewater's FishSpecies fields, those kept here). */
export interface Anatomy {
	// fraction of the total length up to the tail fin's base
	body: number;
	// the dorsal height, ventral depth and half width over u (0 snout .. 1 the tail fin's base)
	top: Profile; bot: Profile; wid: Profile;
	// the cross-section's exponent (2 an ellipse, > 2 boxier)
	sec: number;
	dorsal: readonly MidlineFin[]; anal: readonly MidlineFin[];
	pectoral: Wing; pelvic: Wing;
	// forked tail: the lobes' length and span, the middle rays' length relative to the lobes, and
	// the lower lobe's length relative to the upper; fleshy or rayed
	caudal: { len: number; span: number; fork: number; lower: number; rays: number; flesh?: boolean };
}

const TAU = Math.PI * 2;

/** A smooth piecewise profile through [ u, value ] pairs of increasing u. */
export function prof( pts: Profile, u: number ): number {

	if ( u <= pts[ 0 ][ 0 ] ) return pts[ 0 ][ 1 ];
	for ( let i = 1; i < pts.length; i ++ ) {

		if ( u <= pts[ i ][ 0 ] ) {

			const a = pts[ i - 1 ], b = pts[ i ];
			const t = ( u - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] );
			const s = t * t * ( 3 - 2 * t );
			return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( 0.5 * t + 0.5 * s );

		}

	}
	return pts[ pts.length - 1 ][ 1 ];

}

const lerp = ( a: number, b: number, t: number ) => a + ( b - a ) * t;
const lerp3 = ( a: Vec, b: Vec, t: number ): Vec => [ lerp( a[ 0 ], b[ 0 ], t ), lerp( a[ 1 ], b[ 1 ], t ), lerp( a[ 2 ], b[ 2 ], t ) ];

/** A mesh's positions, aData, aRoot and triangles as they are built (CreatureGeometry.ts and
 * Appendage.ts build with it too). */
export class MeshData {

	pos: number[] = [];
	dat: number[] = [];
	root: number[] = [];
	idx: number[] = [];

	v( x: number, y: number, z: number, d0: number, d1: number, d2: number, d3: number, rx = 0, ry = 0, rz = 0, rw = 0 ): number {

		this.pos.push( x, y, z );
		this.dat.push( d0, d1, d2, d3 );
		this.root.push( rx, ry, rz, rw );
		return this.pos.length / 3 - 1;

	}

	tri( a: number, b: number, c: number ): void {

		this.idx.push( a, b, c );

	}

	// a b / d c, counter-clockwise seen from the front
	quad( a: number, b: number, c: number, d: number ): void {

		this.idx.push( a, b, d, b, c, d );

	}

	build(): THREE.BufferGeometry {

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( this.pos, 3 ) );
		g.setAttribute( 'aData', new THREE.Float32BufferAttribute( this.dat, 4 ) );
		g.setAttribute( 'aRoot', new THREE.Float32BufferAttribute( this.root, 4 ) );
		g.setIndex( this.idx );
		g.computeVertexNormals();
		g.computeBoundingSphere();
		return g;

	}

}

/** A creature's mesh as built: the mesh, its body's triangles and the parts grown on it. */
export interface Built { mesh: MeshData; body: Range; parts: Part[] }

// ------------------------------------------------------------------ body

interface Section { T: number; B: number; W: number; e: number }

// the cross-section at u (0 snout .. 1 the tail fin's base)
function section( S: Anatomy, u: number ): Section {

	return { T: prof( S.top, u ), B: prof( S.bot, u ), W: prof( S.wid, u ), e: 2 / S.sec };

}

// the point on the outline at angle phi (0 the back, PI / 2 the right flank (+x), PI the belly)
function outline( c: Section, phi: number ): [ number, number ] {

	const s = Math.sin( phi ), k = Math.cos( phi );
	return [ c.W * Math.sign( s ) * Math.pow( Math.abs( s ), c.e ), ( k >= 0 ? c.T : c.B ) * Math.sign( k ) * Math.pow( Math.abs( k ), c.e ) ];

}

// the arc length along the outline from the back's midline to angle phi (0 .. PI)
function arcTo( c: Section, phi: number ): number {

	const n = 16;
	let [ px, py ] = outline( c, 0 ), s = 0;
	for ( let i = 1; i <= n; i ++ ) {

		const [ qx, qy ] = outline( c, phi * i / n );
		s += Math.hypot( qx - px, qy - py );
		px = qx; py = qy;

	}
	return s;

}

/** The fish's surface: the point and the outward normal at u (0 snout .. 1 the tail fin's base) and
 * the angle phi round the body (0 the back, PI / 2 the right flank). */
export function fishSurface( S: Anatomy ): Surface {

	const at = ( u: number, phi: number ): Vec => {

		const [ x, y ] = outline( section( S, u ), phi );
		return [ x, y, 0.5 - u * S.body ];

	};
	return ( u, phi ) => ( { p: at( u, phi ), n: surfaceNormal( at, u, phi, [ 0, 0, 0.5 - u * S.body ] ) } );

}

// the angle round the right flank at which the outline at u stands at height y
function angleAt( S: Anatomy, u: number, y: number ): number {

	const c = section( S, u ), H = y >= 0 ? c.T : c.B;
	const k = Math.pow( Math.min( 1, Math.abs( y ) / Math.max( H, 1e-4 ) ), 1 / c.e );
	return Math.acos( y >= 0 ? k : - k );

}

function buildBody( M: MeshData, S: Anatomy, rings: number, around: number ): Range {

	const first = M.idx.length;
	const L = S.body;
	const us: number[] = [];
	for ( let i = 0; i <= rings; i ++ ) {

		const t = i / rings;
		us.push( 0.6 * Math.pow( t, 1.55 ) + 0.4 * t ); // denser at the head

	}
	us[ 0 ] = 0.02;
	const ids: number[][] = [];
	for ( const u of us ) {

		const c = section( S, u ), z = 0.5 - u * L;
		const ring: number[] = [];
		for ( let j = 0; j < around; j ++ ) {

			const phi = TAU * j / around;
			const [ x, y ] = outline( c, phi );
			const h = y >= 0 ? y / Math.max( c.T, 1e-4 ) : y / Math.max( c.B, 1e-4 );
			ring.push( M.v( x, y, z, u * L, PART.BODY, arcTo( c, phi > Math.PI ? TAU - phi : phi ), h ) );

		}
		ids.push( ring );

	}
	for ( let i = 0; i < ids.length - 1; i ++ ) for ( let j = 0; j < around; j ++ ) {

		const j1 = ( j + 1 ) % around;
		M.quad( ids[ i ][ j ], ids[ i ][ j1 ], ids[ i + 1 ][ j1 ], ids[ i + 1 ][ j ] );

	}
	// the snout's tip and the end under the tail fin
	const head = ids[ 0 ], last = ids[ ids.length - 1 ];
	const tip = M.v( 0, 0, 0.5, 0, PART.BODY, 0, 0 );
	const end = M.v( 0, 0, 0.5 - L - 0.004, L, PART.BODY, 0, 0 );
	for ( let j = 0; j < around; j ++ ) {

		const j1 = ( j + 1 ) % around;
		M.tri( tip, head[ j1 ], head[ j ] );
		M.tri( end, last[ j ], last[ j1 ] );

	}
	return { first, count: M.idx.length - first };

}

// ------------------------------------------------------------------ fins

// a subset of a fin's rays (always the first and the last)
function pickRays( n: number, max: number ): number[] {

	if ( n <= max ) return [ ...Array( n ).keys() ];
	const out: number[] = [];
	for ( let i = 0; i < max; i ++ ) out.push( Math.round( i * ( n - 1 ) / ( max - 1 ) ) );
	return out;

}

const straight = ( a: Vec, b: Vec ) => ( e: number ) => lerp3( a, b, e );
const tissue = ( flesh?: boolean ) => flesh ? 'flesh' : 'rays';

// the dorsal (sign 1) and anal (sign -1) fins on the midline, each ray rising from the midline's
// surface over its place along the body
function midlineFins( M: MeshData, body: Range, S: Anatomy, fins: readonly MidlineFin[], sign: number, maxRays: number, rows: number ): Part[] {

	const surface = fishSurface( S );
	return fins.map( ( fin, f ) => {

		const ids = pickRays( fin.rays, maxRays );
		const stations: Station[] = ids.map( ( k ) => {

			const t = fin.rays > 1 ? k / ( fin.rays - 1 ) : 0;
			const u = lerp( fin.from, fin.to, t );
			const { p, n } = surface( u, sign > 0 ? 0 : Math.PI );
			const h = prof( fin.h, t ), rake = lerp( fin.rake[ 0 ], fin.rake[ 1 ], t );
			return { at: straight( p, [ 0, p[ 1 ] + sign * h * Math.cos( rake ), p[ 2 ] - h * Math.sin( rake ) ] ), normal: n, id: k };

		} );
		return grow( M, body, { part: sign > 0 ? PART.DORSAL : PART.ANAL, name: `${ sign > 0 ? 'dorsal' : 'anal' } ${ f + 1 }`, stations, rows, notch: fin.notch, tissue: tissue( fin.flesh ), section: 'foil', bend: 0 } );

	} );

}

// the forked tail fin, its lower lobe `lower` times the upper's length (a shark's), its rays rising
// from a line across the tail's stalk, from the stalk's lower surface to its upper
function caudalFin( M: MeshData, body: Range, S: Anatomy, maxRays: number, rows: number ): Part {

	const C = S.caudal, L = S.body;
	const ub = 1 - 0.014 / L, zb = 0.5 - L + 0.014;
	const end = section( S, ub );
	const ids = pickRays( C.rays, maxRays );
	const stations: Station[] = ids.map( ( k ) => {

		const s = - 1 + 2 * k / ( C.rays - 1 ); // -1 the lower lobe .. 1 the upper
		const a = Math.abs( s );
		const len = C.len * ( C.fork + ( 1 - C.fork ) * Math.pow( a, 1.3 ) ) * ( s < 0 ? lerp( 1, C.lower, a ) : 1 );
		const across = C.span * s * ( s < 0 ? lerp( 1, C.lower, a * 0.6 ) : 1 );
		const base: Vec = [ 0, 0.9 * s * ( s > 0 ? end.T : end.B ), zb ];
		// (sunk forward, into the stalk)
		return { at: straight( base, [ 0, across, zb - 0.014 - len ] ), normal: [ 0, 0, - 1 ], id: k };

	} );
	return grow( M, body, { part: PART.CAUDAL, name: 'caudal', stations, rows, notch: C.flesh ? 0 : 0.05, tissue: tissue( C.flesh ), section: 'lens', bend: 0 } );

}

// A paired fin spread as a wing: rays fanning out from a root along the flank in a plane tilted up
// by the dihedral, the leading ray nearly square to the body and the last along it; it bends back
// along the flank over BEND of its span.
const BEND = 0.6;
function wing( M: MeshData, body: Range, S: Anatomy, F: Wing, part: number, name: string, maxRays: number, rows: number ): Part[] {

	const ids = pickRays( F.rays, maxRays );
	const line = rootLine( fishSurface( S ), [ F.u, angleAt( S, F.u, F.y ) ], [ 1, 0 ], F.root * F.len, 33 );
	return [ 1, - 1 ].map( ( side ) => {

		const stations: Station[] = ids.map( ( k ) => {

			const t = F.rays > 1 ? k / ( F.rays - 1 ) : 0;
			const { p, n } = line[ Math.round( t * 32 ) ];
			const angle = lerp( F.lead, F.last, t );
			const len = F.len * lerp( 1, F.tail, Math.pow( t, 0.8 ) );
			// out to the side and back, lifted by the dihedral
			const out = Math.sin( angle ) * len, back = Math.cos( angle ) * len;
			const base: Vec = [ side * p[ 0 ], p[ 1 ], p[ 2 ] ];
			return { at: straight( base, [ base[ 0 ] + side * out * Math.cos( F.dihedral ), base[ 1 ] + out * Math.sin( F.dihedral ), base[ 2 ] - back ] ), normal: [ side * n[ 0 ], n[ 1 ], n[ 2 ] ], id: k };

		} );
		return grow( M, body, { part, name: `${ name } ${ side > 0 ? 'right' : 'left' }`, stations, rows, notch: F.flesh ? 0 : 0.03, tissue: tissue( F.flesh ), section: 'foil', bend: BEND } );

	} );

}

// ------------------------------------------------------------------ the fish

/** The fish's mesh as built, its body and its fins recorded. `detail` 0 is the near level (more
 * rings and rays), 1 the middle one, 2 the far one, for a fish a few pixels long. */
export function fishMesh( S: Anatomy, detail: 0 | 1 | 2 = 0 ): Built {

	const M = new MeshData();
	const rings = [ 18, 9, 6 ][ detail ], around = [ 14, 8, 6 ][ detail ], rays = [ 9, 4, 3 ][ detail ];
	const body = buildBody( M, S, rings, around );
	const parts = [
		...midlineFins( M, body, S, S.dorsal, 1, rays, 1 ),
		...midlineFins( M, body, S, S.anal, - 1, rays, 1 ),
		caudalFin( M, body, S, [ 9, 5, 3 ][ detail ], 2 ),
	];
	if ( S.pectoral.rays > 0 ) parts.push( ...wing( M, body, S, S.pectoral, PART.PECTORAL, 'pectoral', [ 9, 5, 3 ][ detail ], 2 ) );
	if ( S.pelvic.rays > 0 && detail < 2 ) parts.push( ...wing( M, body, S, S.pelvic, PART.PELVIC, 'pelvic', [ 5, 3, 2 ][ detail ], 2 ) );
	return { mesh: M, body, parts };

}

/** The fish's mesh (`fishMesh`'s, built). */
export function fishGeometry( S: Anatomy, detail: 0 | 1 | 2 = 0 ): THREE.BufferGeometry {

	return fishMesh( S, detail ).mesh.build();

}
