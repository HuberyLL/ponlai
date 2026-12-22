/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/PlantGeometry.js and GeoBuilder.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { mulberry32 } from '../util/noise.ts';
import { MeshBuilder } from './TreeMesh.ts';

// A broadleaf crown's mesh: tubes for the trunk and limbs, and leaf-cluster cards filling lobes.
//
// What a broadleaf tree's mesh is built from (the island's trees: packages/island/things/broadleaf/Draw.ts):
// tapered tubes for the trunk, the limbs and the twigs, and leaf-cluster cards filling a few lobes of
// the crown, after tidewater's trees (its code, adapted). The kind composes them: where its lobes
// stand, how its limbs run to them.
//
// - The cards: each lobe holds clumps at its limbs' tips, each clump a few crossing cards biased
//   outward and up, mostly toward the lobe's shell, so a lobe reads as a lumpy volume with gaps. A
//   card's vertex normals bend out from its clump and from the crown (0.5, 0.4, and 0.2 of its own),
//   and its exposure (outer and upper cards lit, the inside of each clump and of the crown dark) is
//   kept per vertex, so the crown shades as one volume with no texture or pass of its own.
// - The variants (`lobeTable`, `lobeVariant`): a table of lobe scales per variant (0 drops a lobe,
//   at most `drops` of them, never the first two), drawn once from a fixed seed; a variant moves each
//   card toward its lobe's centre by 1 - its scale, so one mesh gives crowns of several shapes. A
//   dropped lobe's cards meet at its centre, and the kind leaves them out of its draws.
// - The record (`CanopyBuilder`): tidewater's vertex layout as it builds it (position, normal, uv,
//   `veg` ( height share, branch flex, flutter weight, phase ), `mat` ( part, exposure, colour random,
//   card random ), `lobe` ( offset to the lobe's centre, lobe id, or -1 )), so the shape can be
//   compared with tidewater's own, value for value (tools/island/verify-plant-shapes.mjs); a tube's
//   tangents around it, for a bark normal map (tidewater's tubes carry none); and the
//   kind's own attributes beside it, which `values` gives for each vertex (where it hangs on the
//   plant, its wind, its limb), the composer setting what a part carries before it builds the part.
// - Determinism: the form draws from one stream in tidewater's order; nothing else draws from it.

const _up = new THREE.Vector3( 0, 1, 0 );
const CARD_TANGENT = [ 1, 0, 0, 1 ];

/** A tube's tangent at ring angle `a` of the frame ( x, z ): around it, toward growing u. Its
 * bitangent (three's normal x tangent x w) runs along the tube, toward growing v: x cross z points
 * back along the tube, so w is -1. */
const ringTangent = ( x: THREE.Vector3, z: THREE.Vector3, a: number ) => {

	const t = new THREE.Vector3().copy( x ).multiplyScalar( - Math.sin( a ) ).addScaledVector( z, Math.cos( a ) );
	return [ t.x, t.y, t.z, - 1 ];

};

/** The vertex record tidewater builds, and the kind's attributes beside it. */
export class CanopyBuilder {

	readonly pos: number[] = [];
	readonly nor: number[] = [];
	readonly uv: number[] = [];
	readonly veg: number[] = [];
	readonly mat: number[] = [];
	readonly lobe: number[] = [];
	/** a tube's tangent around it (the uv's u), w the bitangent's sign; ( 1, 0, 0, 1 ) on a card */
	readonly tan: number[] = [];
	readonly idx: number[] = [];
	/** the kind's own attributes per vertex, by name */
	readonly extra = new Map<string, number[]>();
	/** what the next vertices carry: the kind's attributes at a point with its record */
	values: ( p: THREE.Vector3, veg: readonly number[], mat: readonly number[] ) => Record<string, readonly number[]> = () => ( {} );

	get count(): number {

		return this.pos.length / 3;

	}

	get triangles(): number {

		return this.idx.length / 3;

	}

	vertex( p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, veg: readonly number[], mat: readonly number[], lobe: readonly number[] | null = null, tangent: readonly number[] = CARD_TANGENT ): number {

		if ( lobe ) this.lobe.push( lobe[ 0 ], lobe[ 1 ], lobe[ 2 ], lobe[ 3 ] );
		else this.lobe.push( 0, 0, 0, - 1 );
		this.tan.push( tangent[ 0 ], tangent[ 1 ], tangent[ 2 ], tangent[ 3 ] );
		this.pos.push( p.x, p.y, p.z );
		this.nor.push( n.x, n.y, n.z );
		this.uv.push( u, v );
		this.veg.push( veg[ 0 ], veg[ 1 ], veg[ 2 ], veg[ 3 ] );
		this.mat.push( mat[ 0 ], mat[ 1 ], mat[ 2 ], mat[ 3 ] );
		for ( const [ name, value ] of Object.entries( this.values( p, veg, mat ) ) ) {

			let list = this.extra.get( name );
			if ( ! list ) this.extra.set( name, list = [] );
			list.push( ...value );

		}
		return this.count - 1;

	}

	tri( a: number, b: number, c: number ): void {

		this.idx.push( a, b, c );

	}

	quad( a: number, b: number, c: number, d: number ): void {

		// a-b bottom edge, d-c top edge (counter-clockwise when seen from the front)
		this.idx.push( a, b, c, a, c, d );

	}

	/** The triangles of the parts `keep` takes (by `mat` x) and whose corners `drop` leaves (a
	 * dropped lobe's), as a mesh with the record's position, normal and uv and the attributes
	 * `layout` names (`interleave`: MeshBuilder's): the record's `tangent`, else the kind's own; its
	 * positions from `positions` (a variant's). */
	geometry( name: string, keep: ( part: number ) => boolean, layout: Record<string, number>, interleave: readonly string[] = [], positions: ArrayLike<number> = this.pos, drop: ( vertex: number ) => boolean = () => false ): THREE.BufferGeometry {

		const mesh = new MeshBuilder( { normal: 3, uv: 2, ...layout }, interleave );
		const map = new Map<number, number>();
		const p = new THREE.Vector3();
		const take = ( i: number ) => {

			let j = map.get( i );
			if ( j !== undefined ) return j;
			const values: Record<string, ArrayLike<number>> = { normal: this.nor.slice( i * 3, i * 3 + 3 ), uv: this.uv.slice( i * 2, i * 2 + 2 ) };
			for ( const key in layout ) values[ key ] = ( key === 'tangent' ? this.tan : this.extra.get( key )! ).slice( i * layout[ key ], ( i + 1 ) * layout[ key ] );
			j = mesh.vertex( p.set( positions[ i * 3 ], positions[ i * 3 + 1 ], positions[ i * 3 + 2 ] ), values );
			map.set( i, j );
			return j;

		};
		for ( let t = 0; t < this.idx.length; t += 3 ) {

			const a = this.idx[ t ], b = this.idx[ t + 1 ], c = this.idx[ t + 2 ];
			if ( ! keep( this.mat[ a * 4 ] ) || drop( a ) ) continue;
			mesh.indices.push( take( a ), take( b ), take( c ) );

		}
		return mesh.geometry( name );

	}

}

/** A straight tapered tube from p0 to p1 (radii r0, r1, or `radiusFn` of the share along it, the
 * ring angle and the ring's centre), `radial` sides and `rows` rows; its veg ( height share over
 * hScale, flexFn ), its mat. */
export function addBranch( b: CanopyBuilder, p0: THREE.Vector3, p1: THREE.Vector3, r0: number, r1: number, radial: number, rows: number, mat: readonly number[], hScale: number, flexFn: ( p: THREE.Vector3 ) => number, radiusFn: ( ( f: number, a: number, c: THREE.Vector3 ) => number ) | null = null ): void {

	const dir = new THREE.Vector3().subVectors( p1, p0 );
	const len = dir.length();
	dir.normalize();
	const tmp = Math.abs( dir.y ) < 0.9 ? _up : new THREE.Vector3( 1, 0, 0 );
	const X = new THREE.Vector3().crossVectors( dir, tmp ).normalize();
	const Z = new THREE.Vector3().crossVectors( X, dir ).normalize();
	const start = b.count;
	for ( let j = 0; j <= rows; j ++ ) {

		const f = j / rows;
		const c = new THREE.Vector3().copy( p0 ).addScaledVector( dir, len * f );
		for ( let i = 0; i <= radial; i ++ ) {

			const a = ( i / radial ) * Math.PI * 2;
			const r = radiusFn ? radiusFn( f, a, c ) : r0 + ( r1 - r0 ) * f;
			const n = new THREE.Vector3().copy( X ).multiplyScalar( Math.cos( a ) ).addScaledVector( Z, Math.sin( a ) );
			const p = c.clone().addScaledVector( n, r );
			b.vertex( p, n, i / radial, f * len, [ Math.max( 0, p.y / hScale ), flexFn( p ), 0, 0 ], mat, null, ringTangent( X, Z, a ) );

		}

	}
	for ( let j = 0; j < rows; j ++ ) {

		for ( let i = 0; i < radial; i ++ ) {

			const a = start + j * ( radial + 1 ) + i;
			const c = a + radial + 1;
			b.quad( a, c, c + 1, a + 1 );

		}

	}

}

/** A curved limb: a tapered tube along the quadratic Bezier p0, ctrl, p1, its rings' frames turned
 * the least from ring to ring. */
export function addLimb( b: CanopyBuilder, p0: THREE.Vector3, ctrl: THREE.Vector3, p1: THREE.Vector3, r0: number, r1: number, radial: number, rows: number, mat: readonly number[], hScale: number, flexFn: ( p: THREE.Vector3 ) => number ): void {

	const start = b.count;
	const pt = ( t: number ) => new THREE.Vector3()
		.copy( p0 ).multiplyScalar( ( 1 - t ) * ( 1 - t ) )
		.addScaledVector( ctrl, 2 * ( 1 - t ) * t )
		.addScaledVector( p1, t * t );
	const tan = ( t: number ) => new THREE.Vector3().subVectors( ctrl, p0 ).multiplyScalar( 2 * ( 1 - t ) ).addScaledVector( new THREE.Vector3().subVectors( p1, ctrl ), 2 * t ).normalize();
	let T = tan( 0 );
	const X = new THREE.Vector3().crossVectors( T, Math.abs( T.y ) < 0.9 ? _up : new THREE.Vector3( 1, 0, 0 ) ).normalize();
	let len = 0;
	let prev = pt( 0 );
	for ( let j = 0; j <= rows; j ++ ) {

		const f = j / rows;
		const c = pt( f );
		len += c.distanceTo( prev );
		prev = c;
		const Tn = tan( f );
		// rotation-minimising frame: the previous X projected onto the new normal plane
		X.addScaledVector( Tn, - X.dot( Tn ) ).normalize();
		T = Tn;
		const Z = new THREE.Vector3().crossVectors( X, T ).normalize();
		const r = r0 + ( r1 - r0 ) * Math.pow( f, 0.8 );
		for ( let i = 0; i <= radial; i ++ ) {

			const a = ( i / radial ) * Math.PI * 2;
			const n = new THREE.Vector3().copy( X ).multiplyScalar( Math.cos( a ) ).addScaledVector( Z, Math.sin( a ) );
			const p = c.clone().addScaledVector( n, r );
			b.vertex( p, n, i / radial, len, [ Math.max( 0, p.y / hScale ), flexFn( p ), 0, 0 ], mat, null, ringTangent( X, Z, a ) );

		}

	}
	for ( let j = 0; j < rows; j ++ ) {

		for ( let i = 0; i < radial; i ++ ) {

			const a = start + j * ( radial + 1 ) + i;
			const c = a + radial + 1;
			b.quad( a, c, c + 1, a + 1 );

		}

	}

}

/** A lobe of the crown: its centre ( x, y, z ) and radius. */
export type Lobe = readonly [ number, number, number, number ];

/** A leaf-cluster card, as `addCard` builds it. */
export interface Card {
	center: THREE.Vector3; size: number; normal: THREE.Vector3; yaw: number;
	lobeC: THREE.Vector3; lobeR: number; lobeId: number; crownC: THREE.Vector3; crownR: THREE.Vector3;
	rand: () => number; flexFn: ( p: THREE.Vector3 ) => number; hScale: number; part: number;
	clumpC?: THREE.Vector3 | null; clumpR?: number;
}

/** A leaf-cluster card: a quad facing `normal`, turned by `yaw` about it. Its vertex normals blend
 * the clump's (or lobe's) sphere and the whole crown's; mat y its exposure (0.2 inner to 1 outer). */
export function addCard( b: CanopyBuilder, { center, size, normal, yaw, lobeC, lobeR, lobeId, crownC, crownR, rand, flexFn, hScale, part, clumpC = null, clumpR = 1 }: Card ): void {

	const n = normal.clone().normalize();
	const tmp = Math.abs( n.y ) < 0.95 ? _up : new THREE.Vector3( 1, 0, 0 );
	const X = new THREE.Vector3().crossVectors( tmp, n ).normalize();
	const Y = new THREE.Vector3().crossVectors( n, X ).normalize();
	const cy = Math.cos( yaw ), sy = Math.sin( yaw );
	const Xr = X.clone().multiplyScalar( cy ).addScaledVector( Y, sy );
	const Yr = Y.clone().multiplyScalar( cy ).addScaledVector( X, - sy );
	const cr = rand();
	const card = rand();
	const ph = rand();
	const ids: number[] = [];
	const corners = [ [ - 0.5, - 0.5, 0, 0 ], [ 0.5, - 0.5, 1, 0 ], [ 0.5, 0.5, 1, 1 ], [ - 0.5, 0.5, 0, 1 ] ];
	for ( const [ x, y, u, v ] of corners ) {

		const p = center.clone().addScaledVector( Xr, x * size ).addScaledVector( Yr, y * size );
		const dl = clumpC ? p.clone().sub( clumpC ).divideScalar( clumpR ) : p.clone().sub( lobeC ).divideScalar( lobeR );
		const dc = p.clone().sub( crownC ).divide( crownR );
		// normals bent outward from the clump (or lobe) centre and from the crown centre: soft,
		// volumetric shading of every clump
		const nn = dl.clone().normalize().multiplyScalar( 0.5 ).addScaledVector( dc.clone().normalize(), 0.4 ).addScaledVector( n, 0.2 ).normalize();
		// exposure: outer and upper leaves lit, the inside of each clump and of the crown dark
		const ext = Math.min( 1, 0.5 * Math.min( 1, dl.length() ) + 0.4 * Math.min( 1, dc.length() ) + 0.25 * Math.max( 0, dc.y ) );
		const hf = Math.max( 0, p.y / hScale );
		ids.push( b.vertex( p, nn, u, v, [ hf, flexFn( p ), 1, ph ], [ part, 0.2 + 0.8 * ext * ext, cr, card ], [ lobeC.x - p.x, lobeC.y - p.y, lobeC.z - p.z, lobeId ] ) );

	}
	b.quad( ids[ 0 ], ids[ 1 ], ids[ 2 ], ids[ 3 ] );

}

/** Clumps of leaf cards at the limb tips of a lobe: each clump a few crossing cards about its
 * centre (facing out of the clump, tilted at random), clumps of several sizes and depths with gaps
 * between them. The cards and the clumps' centres and radii. */
export function clumpCards( lobe: Lobe, id: number, { clumps, clumpR, cardsPer, size, crownC, crownR, rand, flexFn, hScale, part, flatten = 0.7 }: {
	clumps: number; clumpR: number; cardsPer: number; size: number; crownC: THREE.Vector3; crownR: THREE.Vector3;
	rand: () => number; flexFn: ( p: THREE.Vector3 ) => number; hScale: number; part: number; flatten?: number;
} ): { cards: Card[]; tips: { c: THREE.Vector3; rc: number }[] } {

	const lobeC = new THREE.Vector3( lobe[ 0 ], lobe[ 1 ], lobe[ 2 ] );
	const R = lobe[ 3 ];
	const cards: Card[] = [], tips: { c: THREE.Vector3; rc: number }[] = [];
	for ( let k = 0; k < clumps; k ++ ) {

		let x: number, y: number, z: number;
		do {

			x = rand() * 2 - 1; y = rand() * 2 - 1; z = rand() * 2 - 1;

		} while ( x * x + y * y + z * z > 1 || y < - 0.55 );
		const l = Math.hypot( x, y, z ) || 1;
		const reach = 0.3 + 0.7 * Math.sqrt( rand() ); // mostly toward the lobe's surface, some deeper
		const c = new THREE.Vector3( x / l, y / l * flatten, z / l ).multiplyScalar( reach * R * 0.85 ).add( lobeC );
		const rc = clumpR * ( 0.65 + rand() * 0.7 );
		tips.push( { c, rc } );
		const out = c.clone().sub( lobeC ).normalize();
		for ( let j = 0; j < cardsPer; j ++ ) {

			// crossing cards: each faces a random direction round the clump, biased outward and up
			const dir = new THREE.Vector3( rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1 ).normalize()
				.addScaledVector( out, 0.9 ).addScaledVector( _up, 0.55 ).normalize();
			const center = c.clone().addScaledVector( dir, rc * ( 0.1 + 0.3 * rand() ) )
				.add( new THREE.Vector3( rand() - 0.5, ( rand() - 0.5 ) * 0.6, rand() - 0.5 ).multiplyScalar( rc * 0.5 ) );
			cards.push( {
				center, size: size * rc / clumpR * ( 0.8 + rand() * 0.4 ), normal: dir, yaw: rand() * 6.283,
				lobeC, lobeR: R, lobeId: id, crownC, crownR, rand, flexFn, hScale, part, clumpC: c, clumpR: rc,
			} );

		}

	}
	return { cards, tips };

}

/** Leaf cards spread through a lobe (tidewater's lobeCards, a shrub's): `count` cards at points
 * drawn in the unit ball (none in its lowest quarter), pushed toward a shell from 0.45 to 1 of 0.85
 * of the lobe's radius, flattened by `flatten`, each facing out of the lobe tilted up by 0.35 to
 * 0.7, of `size` times 0.8 to 1.25. */
export function lobeCards( lobe: Lobe, id: number, { count, size, crownC, crownR, rand, flexFn, hScale, part, flatten = 0.6 }: {
	count: number; size: number; crownC: THREE.Vector3; crownR: THREE.Vector3;
	rand: () => number; flexFn: ( p: THREE.Vector3 ) => number; hScale: number; part: number; flatten?: number;
} ): Card[] {

	const lobeC = new THREE.Vector3( lobe[ 0 ], lobe[ 1 ], lobe[ 2 ] );
	const R = lobe[ 3 ];
	const cards: Card[] = [];
	for ( let k = 0; k < count; k ++ ) {

		let x: number, y: number, z: number;
		do {

			x = rand() * 2 - 1; y = rand() * 2 - 1; z = rand() * 2 - 1;

		} while ( x * x + y * y + z * z > 1 || y < - 0.75 );
		const l = Math.hypot( x, y, z ) || 1;
		const shell = 0.45 + 0.55 * Math.sqrt( l );
		const c = new THREE.Vector3( x / l * shell * R * 0.85, y / l * shell * R * 0.85 * flatten, z / l * shell * R * 0.85 ).add( lobeC );
		const out = c.clone().sub( lobeC ).normalize();
		const normal = out.lerp( _up, 0.35 + rand() * 0.35 ).normalize();
		cards.push( {
			center: c, size: size * ( 0.8 + rand() * 0.45 ), normal, yaw: rand() * 6.283,
			lobeC, lobeR: R, lobeId: id, crownC, crownR, rand, flexFn, hScale, part,
		} );

	}
	return cards;

}

/** The cards, outermost first (near cards draw first: the early depth test). Each card draws its
 * three randoms as it is built, in this order. `before` runs before each card (the composer sets
 * what its vertices carry). */
export function emitCards( b: CanopyBuilder, cards: Card[], crownC: THREE.Vector3, before: ( card: Card ) => void = () => {} ): void {

	cards.sort( ( a, c ) => c.center.distanceToSquared( crownC ) - a.center.distanceToSquared( crownC ) );
	for ( const card of cards ) {

		before( card );
		addCard( b, card );

	}

}

/** The lobe scales of `variants` crowns of `lobes` lobes each (0 drops a lobe: never the first two,
 * at most `drops` a crown), from the stream `seed`, `width` lobes a row. Rows of several kinds share
 * one stream in tidewater's order: `rows` lists each kind's variants, lobes and drops. */
export function lobeTable( seed: number, width: number, rows: readonly { variants: number; lobes: number; drops: number }[] ): Float32Array {

	const rand = mulberry32( seed );
	const t = new Float32Array( rows.reduce( ( n, r ) => n + r.variants, 0 ) * width );
	let v = 0;
	for ( const row of rows ) for ( let r = 0; r < row.variants; r ++, v ++ ) {

		let dropped = 0;
		for ( let k = 0; k < width; k ++ ) {

			if ( k >= row.lobes ) continue;
			const drop = k >= 2 && rand() < 0.3 && dropped < row.drops;
			if ( drop ) dropped ++;
			t[ v * width + k ] = drop ? 0 : 0.74 + 0.44 * rand();

		}

	}
	return t;

}

/** The record's positions with one variant's lobe scales (`table` from `offset`): each card's
 * vertex moved toward its lobe's centre by 1 - its lobe's scale, in single precision as tidewater
 * stores them. */
export function lobeVariant( b: CanopyBuilder, table: Float32Array, offset: number ): Float32Array {

	const out = new Float32Array( b.pos );
	for ( let i = 0; i < b.count; i ++ ) {

		const id = Math.fround( b.lobe[ i * 4 + 3 ] );
		if ( id < 0 ) continue;
		const k = 1 - table[ offset + id ];
		for ( let c = 0; c < 3; c ++ ) out[ i * 3 + c ] += Math.fround( b.lobe[ i * 4 + c ] ) * k;

	}
	return out;

}
