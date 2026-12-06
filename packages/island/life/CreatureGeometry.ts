/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/fish/CreatureGeometry.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { MeshData, PART, type Built } from './FishGeometry.ts';
import { grow, rootLine, surfaceNormal, type Part, type Range, type Station, type Surface, type Vec } from './Appendage.ts';

// The shapes of the eagle ray, the green turtle and the moon jelly.
//
// The eagle ray, the green turtle and the moon jelly, in the fish's frame, so one material poses
// and paints them.
//
// Tidewater's CreatureGeometry (4811ba4), in the fish's frame (the snout at z = +0.5, the back at
// +y, the total length 1), so they share the swimmers' material and its data:
//  - the eagle ray: a flat disc (PART.DISC) whose wings flap in the vertex stage, its back and its
//    belly closed by a band round the margin, eyes on top (PART.EYE), a whip tail (PART.WHIP)
//    rooted inside the disc. aData: x the position along the body, z the distance from the midline
//    (0 .. 1 at the wing's tip), w 1 on the back, -1 on the belly.
//  - the turtle: a domed carapace (PART.CARAPACE, its pattern's coordinates in z and w) closed by a
//    narrow band at its rim to the plastron (PART.SKIN, w 2), the head and neck and the short tail
//    (PART.SKIN, w 1), each rooted inside the shell, and the flippers (PART.FLIPPER the front pair,
//    PART.HIND_FLIPPER the hind), grown on the plastron's surface (`turtlePlastron`) from under the
//    carapace's rim as parts of their own (Appendage.ts: limbs, a muscled arm out of the shell and a
//    flat paddle beyond, a hydrofoil's section, bending past where they leave the shell).
//  - a moon jelly: the bell (PART.BELL), a flat dome its diameter 1 across, its axis on y, an outer
//    and an inner surface joined at the margin, and four frilled oral arms (PART.ORAL_ARM) grown on
//    the bell's inner surface round its centre, hanging under it. aData: x the distance out from the
//    bell's apex (0 .. 1 at the margin) or down the arm (0 .. 1 at its tip), z the angle round the
//    bell (0 .. 1) or the arm's number, w 1 outside, -1 inside (or the arm's station across).
// Each comes at two levels (`detail` 0 near, 1 far: fewer rings and stations, no eyes); the jelly
// at one. A tube that grows from a body (a tail, a head) is closed at both ends, its first ring
// inside the body, and recorded as a part that never moves (`rootedTube`), for the check that holds
// it there (tools/island/verify-appendages.mjs).

const TAU = Math.PI * 2;

/** Half the width of the eagle ray's body between its wings' roots (the disc's width 1): a wing
 * flaps about the line this far from the midline (SwimmerMaterial.ts). */
export const RAY_ROOT = 0.07;
// the eagle ray's disc's least thickness, at its wings' tips
const MARGIN = 0.003;

type Pt = [ number, number, number, number, number? ];

// a tapered tube along points ( x, y, z, radius, the vertical squash ), closed at both ends;
// aData's z and w per point from `data`. Returns its first ring's vertices.
function tube( M: MeshData, pts: readonly Pt[], sides: number, part: number, data: ( i: number, t: number ) => [ number, number ] ): number[] {

	const rows: number[][] = [];
	const d = new THREE.Vector3(), s1 = new THREE.Vector3(), s2 = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 );
	for ( let i = 0; i < pts.length; i ++ ) {

		const p = pts[ i ], q = pts[ Math.min( i + 1, pts.length - 1 ) ], o = pts[ Math.max( i - 1, 0 ) ];
		d.set( q[ 0 ] - o[ 0 ], q[ 1 ] - o[ 1 ], q[ 2 ] - o[ 2 ] ).normalize();
		s1.crossVectors( up, d );
		if ( s1.lengthSq() < 1e-6 ) s1.set( 1, 0, 0 );
		s1.normalize();
		s2.crossVectors( d, s1 );
		const [ dz, dw ] = data( i, i / ( pts.length - 1 ) );
		const row: number[] = [];
		for ( let j = 0; j < sides; j ++ ) {

			const a = j / sides * TAU, r = p[ 3 ], sq = p[ 4 ] ?? 1;
			row.push( M.v(
				p[ 0 ] + ( s1.x * Math.cos( a ) + s2.x * Math.sin( a ) ) * r,
				p[ 1 ] + ( s1.y * Math.cos( a ) + s2.y * Math.sin( a ) ) * r * sq,
				p[ 2 ] + ( s1.z * Math.cos( a ) + s2.z * Math.sin( a ) ) * r,
				0.5 - p[ 2 ], part, dz, dw,
			) );

		}
		rows.push( row );

	}
	for ( let i = 0; i < rows.length - 1; i ++ ) for ( let j = 0; j < sides; j ++ ) {

		const j1 = ( j + 1 ) % sides;
		M.tri( rows[ i ][ j ], rows[ i + 1 ][ j ], rows[ i ][ j1 ] );
		M.tri( rows[ i ][ j1 ], rows[ i + 1 ][ j ], rows[ i + 1 ][ j1 ] );

	}
	const last = rows[ rows.length - 1 ], p = pts[ pts.length - 1 ];
	const c = M.v( p[ 0 ], p[ 1 ], p[ 2 ], 0.5 - p[ 2 ], part, ...data( pts.length - 1, 1 ) );
	for ( let j = 0; j < sides; j ++ ) M.tri( last[ j ], c, last[ ( j + 1 ) % sides ] );
	const first = rows[ 0 ], q = pts[ 0 ];
	const c0 = M.v( q[ 0 ], q[ 1 ], q[ 2 ], 0.5 - q[ 2 ], part, ...data( 0, 0 ) );
	for ( let j = 0; j < sides; j ++ ) M.tri( first[ ( j + 1 ) % sides ], c0, first[ j ] );
	return first;

}

// a tube rooted in a body (its first ring inside the body's triangles `body`), recorded as a part
// that never moves (Appendage.ts `Part`: the check holds its root inside the body)
function rootedTube( M: MeshData, body: Range, name: string, pts: readonly Pt[], sides: number, part: number, data: ( i: number, t: number ) => [ number, number ] ): Part {

	const v0 = M.pos.length / 3, i0 = M.idx.length;
	const root = tube( M, pts, sides, part, data );
	return { part, name, vertices: { first: v0, count: M.pos.length / 3 - v0 }, triangles: { first: i0, count: M.idx.length - i0 }, root, body, exit: 0 };

}

/** An eagle ray's mesh as built, its disc and its tail recorded: its pointed, swept wings that
 * flap, its head standing out and its whip tail some two and a half times its disc's length. */
export function rayMesh( detail: 0 | 1 = 0 ): Built {

	const M = new MeshData();
	const nA = detail ? 20 : 64, nR = detail ? 4 : 9;
	const first = M.idx.length;
	const rims: number[][] = [];
	// the disc's outline (the right half, from the snout round to the tail); its radius at an angle
	// (0 ahead, PI / 2 the right wing's tip) is where the ray from the centre leaves the polygon
	const half = [ [ 0, 0.27 ], [ 0.05, 0.25 ], [ 0.07, 0.19 ], [ 0.2, 0.12 ], [ 0.36, 0.04 ], [ 0.5, - 0.07 ], [ 0.42, - 0.09 ], [ 0.26, - 0.11 ], [ 0.13, - 0.17 ], [ 0.04, - 0.2 ], [ 0, - 0.2 ] ];
	const poly = [ ...half, ...half.slice( 1, - 1 ).reverse().map( ( p ) => [ - p[ 0 ], p[ 1 ] ] ) ];
	const outline = ( a: number ) => {

		const dx = Math.sin( a ), dz = Math.cos( a );
		let best = 0;
		for ( let i = 0; i < poly.length; i ++ ) {

			const p = poly[ i ], q = poly[ ( i + 1 ) % poly.length ];
			const ex = q[ 0 ] - p[ 0 ], ez = q[ 1 ] - p[ 1 ];
			const den = dx * ez - dz * ex;
			if ( Math.abs( den ) < 1e-9 ) continue;
			const t = ( p[ 0 ] * ez - p[ 1 ] * ex ) / den, u = ( p[ 0 ] * dz - p[ 1 ] * dx ) / den;
			if ( t > 0 && u >= 0 && u <= 1 ) best = Math.max( best, t );

		}
		return best;

	};
	// the disc's centre (the disc sits at the front of the total length) and its thickness
	const cz = 0.23, thick = 0.07;
	for ( const side of [ 1, - 1 ] ) {

		const rows: number[][] = [];
		const centre = M.v( 0, side * thick * ( side > 0 ? 1 : 0.4 ), cz, 0.5 - cz, PART.DISC, 0, side );
		for ( let k = 1; k <= nR; k ++ ) {

			const s = k / nR, row: number[] = [];
			for ( let j = 0; j < nA; j ++ ) {

				const a = j / nA * TAU, r = outline( a ) * s;
				const x = Math.sin( a ) * r, z = cz + Math.cos( a ) * r;
				// the body's dome over the middle, thin margins (never quite none: the two faces meet
				// in a band round the margin, MARGIN apart at the wings' tips)
				const body = Math.exp( - ( x * x ) / 0.012 - Math.pow( ( z - cz ) / 0.28, 2 ) );
				const y = side * ( thick * body * ( side > 0 ? 1 : 0.45 ) + 0.004 * ( 1 - s ) + MARGIN / 2 );
				row.push( M.v( x, y, z, 0.5 - z, PART.DISC, Math.abs( x ) / 0.5, side ) );

			}
			rows.push( row );

		}
		for ( let j = 0; j < nA; j ++ ) {

			const j1 = ( j + 1 ) % nA;
			if ( side > 0 ) M.tri( centre, rows[ 0 ][ j ], rows[ 0 ][ j1 ] );
			else M.tri( centre, rows[ 0 ][ j1 ], rows[ 0 ][ j ] );
			for ( let k = 0; k < nR - 1; k ++ ) {

				const a = rows[ k ][ j ], b = rows[ k ][ j1 ], c = rows[ k + 1 ][ j1 ], d = rows[ k + 1 ][ j ];
				if ( side > 0 ) { M.tri( a, d, b ); M.tri( b, d, c ); } else { M.tri( a, b, d ); M.tri( b, c, d ); }

			}

		}
		rims.push( rows[ nR - 1 ] );

	}
	// the band round the margin from the back down to the belly, closing the disc (the head's front
	// some 0.04 tall, the wings' tips MARGIN)
	for ( let j = 0; j < nA; j ++ ) {

		const j1 = ( j + 1 ) % nA, [ T, B ] = rims;
		M.tri( T[ j ], B[ j ], T[ j1 ] );
		M.tri( T[ j1 ], B[ j ], B[ j1 ] );

	}
	const body = { first, count: M.idx.length - first };
	if ( detail === 0 ) for ( const s of [ 1, - 1 ] ) {

		const ex = s * 0.09, ez = cz + 0.13;
		tube( M, [ [ ex, thick * 0.7, ez + 0.012, 0.004 ], [ ex, thick * 0.85, ez, 0.013 ], [ ex, thick * 0.9, ez - 0.012, 0.004 ] ], 6, PART.EYE, () => [ 0, 0 ] );

	}
	// the whip tail, some two and a half times the disc's length
	const tl = 1.15, tz0 = cz - 0.19, nT = detail ? 4 : 10;
	const tp: Pt[] = [];
	for ( let i = 0; i <= nT; i ++ ) {

		const t = i / nT;
		tp.push( [ 0, 0.01 - t * 0.01, tz0 - t * tl, 0.014 * ( 1 - t ) + 0.002, 0.8 ] );

	}
	const parts = [ rootedTube( M, body, 'tail', tp, detail ? 3 : 5, PART.WHIP, () => [ 0, 1 ] ) ];
	return { mesh: M, body, parts };

}

/** The eagle ray's mesh (`rayMesh`'s, built). */
export function rayGeometry( detail: 0 | 1 = 0 ): THREE.BufferGeometry {

	return rayMesh( detail ).mesh.build();

}

// the turtle's shell: the carapace's length and width, its dome's height and centre along the body
const SHELL = { L: 0.72, W: 0.56, H: 0.2, zc: - 0.02 };
// the carapace's heart-shaped rim: its distance from the shell's centre at the angle a (0 ahead,
// PI / 2 the right side)
function shellRim( a: number ): number {

	const s = Math.sin( a ), c = Math.cos( a ), { L, W } = SHELL;
	const r = 1 / Math.sqrt( ( s * s ) / ( W * W / 4 ) + ( c * c ) / ( L * L / 4 ) );
	return r * ( 1 - 0.12 * Math.pow( Math.max( 0, - c ), 3 ) ) * ( 1 + 0.04 * Math.max( 0, c ) );

}
// the plastron's height at the share s of the way from the shell's centre to its rim (it meets
// the carapace's rim a little below it, the band between them the shell's edge)
const plastronY = ( s: number ) => - 0.07 * ( 1 - s * s * s ) - 0.024;

/** The turtle's plastron as a surface: the point and the outward (downward) normal over ( x, z ). */
export function turtlePlastron(): Surface {

	const at = ( x: number, z: number ): Vec => {

		const a = Math.atan2( x, z - SHELL.zc ), s = Math.min( 1, Math.hypot( x, z - SHELL.zc ) / shellRim( a ) );
		return [ x, plastronY( s ), z ];

	};
	return ( x, z ) => {

		const p = at( x, z );
		return { p, n: surfaceNormal( at, x, z, [ x, p[ 1 ] + 0.05, z ] ) };

	};

}

/** The green turtle's mesh as built, its shell and its flippers recorded: its carapace some 0.72 of
 * the total length 1, the head forward. */
export function turtleMesh( detail: 0 | 1 = 0 ): Built {

	const M = new MeshData();
	const { L, W, H: Hc, zc } = SHELL, rim = shellRim;
	const nA = detail ? 14 : 30, nR = detail ? 3 : 7;
	const first = M.idx.length;
	const rims: number[][] = [];
	// the carapace's heart-shaped dome above, the plastron flat below
	for ( const top of [ true, false ] ) {

		const rows: number[][] = [];
		const centre = M.v( 0, top ? Hc : - 0.07, zc, 0.5 - zc, top ? PART.CARAPACE : PART.SKIN, 0, top ? 0 : 2 );
		for ( let k = 1; k <= nR; k ++ ) {

			const s = k / nR, row: number[] = [];
			for ( let j = 0; j < nA; j ++ ) {

				const a = j / nA * TAU, r = rim( a ) * s;
				const x = Math.sin( a ) * r, z = zc + Math.cos( a ) * r;
				const y = top ? Hc * Math.pow( 1 - s * s, 0.6 ) * ( 1 - 0.1 * Math.cos( a ) ) - 0.02 * s * s : plastronY( s );
				row.push( M.v( x, y, z, 0.5 - z, top ? PART.CARAPACE : PART.SKIN, top ? x / ( W / 2 ) : 0, top ? ( z - zc ) / ( L / 2 ) : 2 ) );

			}
			rows.push( row );

		}
		for ( let j = 0; j < nA; j ++ ) {

			const j1 = ( j + 1 ) % nA;
			if ( top ) M.tri( centre, rows[ 0 ][ j ], rows[ 0 ][ j1 ] );
			else M.tri( centre, rows[ 0 ][ j1 ], rows[ 0 ][ j ] );
			for ( let k = 0; k < nR - 1; k ++ ) {

				const a = rows[ k ][ j ], b = rows[ k ][ j1 ], c = rows[ k + 1 ][ j1 ], d = rows[ k + 1 ][ j ];
				if ( top ) { M.tri( a, d, b ); M.tri( b, d, c ); } else { M.tri( a, b, d ); M.tri( b, c, d ); }

			}

		}
		rims.push( rows[ nR - 1 ] );

	}
	// the band at the rim from the carapace down to the plastron, closing the shell
	for ( let j = 0; j < nA; j ++ ) {

		const j1 = ( j + 1 ) % nA, [ T, B ] = rims;
		M.tri( T[ j ], B[ j ], T[ j1 ] );
		M.tri( T[ j1 ], B[ j ], B[ j1 ] );

	}
	const body = { first, count: M.idx.length - first };
	const parts: Part[] = [];
	// the head and neck, from inside the shell's front
	const sides = detail ? 5 : 9;
	parts.push( rootedTube( M, body, 'head', [
		[ 0, 0.0, zc + L / 2 - 0.08, 0.075, 0.75 ], [ 0, 0.01, zc + L / 2 + 0.02, 0.065, 0.8 ], [ 0, 0.02, zc + L / 2 + 0.1, 0.07, 0.85 ],
		[ 0, 0.02, zc + L / 2 + 0.16, 0.06, 0.8 ], [ 0, 0.0, zc + L / 2 + 0.2, 0.03, 0.7 ],
	], sides, PART.SKIN, () => [ 0, 1 ] ) );
	if ( detail === 0 ) for ( const s of [ 1, - 1 ] ) {

		const ex = s * 0.052, ez = zc + L / 2 + 0.13;
		tube( M, [ [ ex, 0.035, ez + 0.012, 0.004 ], [ ex * 1.08, 0.037, ez, 0.013 ], [ ex, 0.035, ez - 0.012, 0.004 ] ], 6, PART.EYE, () => [ 0, 0 ] );

	}
	// the short tail, from inside the shell's back, out from under the carapace's rim
	const back = zc - rim( Math.PI );
	parts.push( rootedTube( M, body, 'tail', [
		[ 0, - 0.025, back + 0.05, 0.032, 0.6 ], [ 0, - 0.027, back - 0.01, 0.03, 0.6 ], [ 0, - 0.035, back - 0.1, 0.004, 0.6 ],
	], detail ? 3 : 5, PART.SKIN, () => [ 0, 1 ] ) );
	// the flippers, grown on the plastron under the carapace's rim (`shoulder`, its root's middle)
	// and running out flat at the rim's height: long and narrow, widest a third of the way out,
	// curving back toward the tip; each its root chord across its root, square to its direction
	const plastron = turtlePlastron();
	for ( const [ part, shoulder, dir, len, width ] of [
		[ PART.FLIPPER, [ 0.15, 0.18 ], [ 0.849, 0.141 ], 0.53, 0.07 ],
		[ PART.HIND_FLIPPER, [ 0.13, - 0.24 ], [ 0.8, - 0.6 ], 0.24, 0.06 ],
	] as const ) for ( const side of [ 1, - 1 ] ) {

		const chordAt = ( t: number ) => 2 * width * ( 0.55 + 0.9 * Math.sin( Math.PI * Math.min( 1, 0.15 + t * 0.95 ) ) ) * ( 1 - 0.7 * t * t );
		const dx = side * dir[ 0 ], dz = dir[ 1 ];
		// the chord's direction: square to the flipper's in the horizontal, pointing ahead
		const flipAhead = dx < 0 ? - 1 : 1, al = Math.hypot( dx, dz );
		const cx = - dz * flipAhead / al, cz = dx * flipAhead / al;
		const n = detail ? 3 : 5, c0 = chordAt( 0 );
		const x0 = side * shoulder[ 0 ], z0 = shoulder[ 1 ];
		const line = rootLine( plastron, [ x0 + cx * c0 / 2, z0 + cz * c0 / 2 ], [ - cx, - cz ], c0, n );
		const stations: Station[] = line.map( ( { p, n: normal }, k ) => {

			const xi = n > 1 ? k / ( n - 1 ) : 0.5;
			return {
				// out along the flipper, curving back, the chord growing and shrinking about its middle;
				// rising from the root to run at the rim's height, drooping a little toward the tip
				at: ( e ) => {

					const wider = ( chordAt( e ) - c0 ) * ( 0.5 - xi ), m = Math.min( 1, e / 0.25 );
					const y = p[ 1 ] + ( - 0.036 - p[ 1 ] ) * m * ( 2 - m ) - 0.02 * e;
					return [ p[ 0 ] + dx * len * e + cx * wider, y, p[ 2 ] + dz * len * e - len * 0.25 * e * e + cz * wider ];

				},
				normal, id: k,
			};

		} );
		parts.push( grow( M, body, { part, name: `${ part === PART.FLIPPER ? 'front' : 'hind' } flipper ${ side > 0 ? 'right' : 'left' }`, stations, rows: detail ? 4 : 8, notch: 0, tissue: 'limb', section: 'foil', bend: 0.45 } ) );

	}
	return { mesh: M, body, parts };

}

/** The green turtle's mesh (`turtleMesh`'s, built). */
export function turtleGeometry( detail: 0 | 1 = 0 ): THREE.BufferGeometry {

	return turtleMesh( detail ).mesh.build();

}

/** Aurelia aurita, the moon jelly: a flat bell whose height is about an eighth of its diameter
 * (1), its margin turned a little down, and four oral arms some a third of the diameter long. */
export function jellyMesh(): Built {

	const M = new MeshData();
	const nR = 7, nA = 18, H = 0.13;
	const first = M.idx.length;
	// the bell: rows out from the apex, the outer surface over the inner one
	const surface = ( outer: boolean ) => {

		const rows: number[][] = [];
		const lift = outer ? 1 : 0.5, shrink = outer ? 1 : 0.97, w = outer ? 1 : - 1;
		const centre = M.v( 0, outer ? H : H * lift - 0.012, 0, 0, PART.BELL, 0, w );
		for ( let k = 1; k <= nR; k ++ ) {

			const s = k / nR, row: number[] = [];
			const r = 0.5 * s * shrink, y = H * lift * Math.pow( 1 - s * s, 0.8 ) - 0.035 * Math.pow( s, 6 ) - ( outer ? 0 : 0.012 * ( 1 - s ) );
			for ( let j = 0; j < nA; j ++ ) {

				const a = j / nA * TAU;
				row.push( M.v( Math.sin( a ) * r, y, Math.cos( a ) * r, s, PART.BELL, j / nA, w ) );

			}
			rows.push( row );

		}
		for ( let j = 0; j < nA; j ++ ) {

			const j1 = ( j + 1 ) % nA;
			if ( outer ) M.tri( centre, rows[ 0 ][ j ], rows[ 0 ][ j1 ] );
			else M.tri( centre, rows[ 0 ][ j1 ], rows[ 0 ][ j ] );
			for ( let k = 0; k < nR - 1; k ++ ) {

				const a = rows[ k ][ j ], b = rows[ k ][ j1 ], c = rows[ k + 1 ][ j1 ], d = rows[ k + 1 ][ j ];
				if ( outer ) { M.tri( a, d, b ); M.tri( b, d, c ); } else { M.tri( a, b, d ); M.tri( b, c, d ); }

			}

		}
		return rows[ nR - 1 ];

	};
	const out = surface( true ), inner = surface( false );
	// the margin's rim, facing out and down
	for ( let j = 0; j < nA; j ++ ) {

		const j1 = ( j + 1 ) % nA;
		M.tri( out[ j ], inner[ j ], out[ j1 ] );
		M.tri( out[ j1 ], inner[ j ], inner[ j1 ] );

	}
	const body = { first, count: M.idx.length - first };
	// the oral arms, perradial, hanging from the manubrium: frilled ribbons a third of the
	// diameter long, grown on the bell's inner surface round its centre, each across its radial
	// direction; they sway and lift with the pulse by their bending weight (SwimmerMaterial.ts)
	const innerAt = ( x: number, z: number ): Vec => {

		const s = Math.min( 1, Math.hypot( x, z ) / ( 0.5 * 0.97 ) );
		return [ x, H * 0.5 * Math.pow( 1 - s * s, 0.8 ) - 0.035 * Math.pow( s, 6 ) - 0.012 * ( 1 - s ), z ];

	};
	const subumbrella: Surface = ( x, z ) => {

		const p = innerAt( x, z );
		return { p, n: surfaceNormal( innerAt, x, z, [ x, p[ 1 ] + 0.02, z ] ) };

	};
	const parts = [];
	for ( let i = 0; i < 4; i ++ ) {

		const a = i / 4 * TAU, ux = Math.sin( a ), uz = Math.cos( a );
		const half = ( t: number ) => 0.05 * ( 1 - 0.5 * t ) + 0.015 * Math.sin( t * 9 + i );
		const r0 = 0.03, h0 = half( 0 );
		const line = rootLine( subumbrella, [ ux * r0 - uz * h0, uz * r0 + ux * h0 ], [ uz, - ux ], 2 * h0, 3 );
		const stations: Station[] = line.map( ( { p, n }, k ) => {

			const across = ( k - 1 ); // -1, 0, 1 across the ribbon
			return {
				at: ( t ) => {

					const r = 0.06 * t, w = ( half( t ) - h0 ) * across;
					return [ p[ 0 ] + ux * r + uz * w, p[ 1 ] - 0.36 * t, p[ 2 ] + uz * r - ux * w ];

				},
				normal: n, id: k,
			};

		} );
		parts.push( grow( M, body, { part: PART.ORAL_ARM, name: `oral arm ${ i + 1 }`, stations, rows: 6, notch: 0, tissue: 'flesh', section: 'lens', bend: 1, data: ( t, s ) => [ t, i, s.id ] } ) );

	}
	return { mesh: M, body, parts };

}

/** The moon jelly's mesh (`jellyMesh`'s, built). */
export function jellyGeometry(): THREE.BufferGeometry {

	return jellyMesh().mesh.build();

}
