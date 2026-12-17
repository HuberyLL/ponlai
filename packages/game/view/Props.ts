import * as THREE from 'three/webgpu';
import { attribute, float, mix, mx_noise_float, positionGeometry, vertexColor } from 'three/tsl';
import { GroundBounceLightingModel, receiveScreenAO, writeMeter } from '../../render/index.ts';

// What the game's stand-in props are built from: faceted pieces merged into one geometry.
//
// What the game's stand-in props (the chest and its construction site) are built from: faceted
// pieces in linear albedo, baked into vertex colours and merged into one geometry per prop, under
// one rough material in the island's own light. Pieces are copied out of templates, so the
// templates never reach the GPU; each copy is unindexed, so its normals are flat facet normals:
// the chunky, chiselled forms the art direction asks of things people make. Each vertex keeps its
// sky visibility among the prop's pieces and the ground (`ao`), and the material takes the screen's
// occlusion over it, as the island's own surfaces take both, so a prop's stone takes the share of
// the sky a stone of the island beside it takes (with neither, the whole sky: blue in the sun).
//
// Rules: colours are linear albedo near the island's own (turf and stone sit near a tenth, a
// pale plank or dry bark a little above).

export type RGB = readonly [ number, number, number ];

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** A placement matrix: position, Euler rotation (radians, XYZ) and scale. */
export function at( x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 ): THREE.Matrix4 {

	return _m.compose( _p.set( x, y, z ), _q.setFromEuler( _e.set( rx, ry, rz ) ), _s.set( sx, sy, sz ) );

}

// templates, unit sized
export const BOX = new THREE.BoxGeometry( 1, 1, 1 );
/** a unit cylinder along y, from 0 to 1 */
export const LOG = new THREE.CylinderGeometry( 1, 1, 1, 7, 1 ).translate( 0, 0.5, 0 );

// A piece as its occluders see it: an oriented box (centre, unit axes, half extents).
interface Occluder { c: THREE.Vector3; ax: THREE.Vector3[]; h: THREE.Vector3 }

// The sky visibility each vertex keeps, marched along its normal through the field of the prop's
// other pieces and the ground (the plane y = 0 of the prop's frame, where it stands): the island's
// own solids' vertex occlusion (island/world/SurfaceNets.ts), its steps, falloff and gain, so a
// stone of a heap is shaded among its neighbours as a loose stone of an outcrop among its own.
const STEPS = [ 0.12, 0.3, 0.6, 1.1, 1.8 ], FALLOFF = 0.62, GAIN = 0.42;
const _c = new THREE.Vector3(), _d = new THREE.Vector3();

function boxDistance( o: Occluder, x: number, y: number, z: number ): number {

	_d.set( x, y, z ).sub( o.c );
	const qx = Math.abs( _d.dot( o.ax[ 0 ] ) ) - o.h.x, qy = Math.abs( _d.dot( o.ax[ 1 ] ) ) - o.h.y, qz = Math.abs( _d.dot( o.ax[ 2 ] ) ) - o.h.z;
	return Math.hypot( Math.max( qx, 0 ), Math.max( qy, 0 ), Math.max( qz, 0 ) ) + Math.min( Math.max( qx, qy, qz ), 0 );

}

export class PropBuilder {

	private readonly parts: THREE.BufferGeometry[] = [];
	// every piece laid, drawn or not (a share of a heap drawn by another mesh still shades this one),
	// and which of them each drawn part is
	private readonly occluders: Occluder[] = [];
	private readonly owners: number[] = [];

	/** A coloured, faceted copy of a template; `smooth`, shaded by the template's own normals (a
	 * solid's, such as a stone's) instead; `shades` false, a detail too small to shade the others (a
	 * culm's node ring), which keeps the shading's cost to the pieces. */
	add( source: THREE.BufferGeometry, colour: RGB, matrix: THREE.Matrix4, smooth = false, shades = true ): void {

		const g = source.index ? source.toNonIndexed() : source.clone();
		for ( const name of Object.keys( g.attributes ) ) if ( name !== 'position' && ! ( smooth && name === 'normal' ) ) g.deleteAttribute( name );
		g.applyMatrix4( matrix );
		if ( ! smooth ) g.computeVertexNormals();
		const n = g.getAttribute( 'position' ).count;
		const col = new Float32Array( n * 3 );
		for ( let k = 0; k < n; k ++ ) col.set( colour, k * 3 );
		g.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) );
		this.parts.push( g );
		this.owners.push( shades ? this.occluders.length : - 1 );
		if ( shades ) this.occlude( source, matrix );

	}

	/** The parts added from here on, up to the next call, are one piece (a log and its cut ends): a
	 * builder that draws a share of a heap (PileView) keeps or leaves them together. */
	piece(): void {}

	/** A piece that shades the prop's parts but is not drawn with them. */
	occlude( source: THREE.BufferGeometry, matrix: THREE.Matrix4 ): void {

		const box = source.boundingBox ?? ( source.computeBoundingBox(), source.boundingBox! );
		const c = box.getCenter( new THREE.Vector3() ), h = box.getSize( new THREE.Vector3() ).multiplyScalar( 0.5 );
		const t = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
		matrix.decompose( t, q, s );
		const ax = [ new THREE.Vector3( 1, 0, 0 ), new THREE.Vector3( 0, 1, 0 ), new THREE.Vector3( 0, 0, 1 ) ].map( ( a ) => a.applyQuaternion( q ) );
		h.multiply( s );
		this.occluders.push( { c: c.applyMatrix4( matrix ), ax, h: h.set( Math.abs( h.x ), Math.abs( h.y ), Math.abs( h.z ) ) } );

	}

	/** One merged geometry, its vertices' sky visibility in `ao`. */
	geometry( name: string ): THREE.BufferGeometry {

		const g = new THREE.BufferGeometry();
		let count = 0;
		for ( const part of this.parts ) count += part.getAttribute( 'position' ).count;
		const merged: Record<string, Float32Array> = {};
		const widths: Record<string, number> = { position: 3, normal: 3, color: 3 };
		for ( const key in widths ) merged[ key ] = new Float32Array( count * widths[ key ] );
		const ao = new Float32Array( count );
		let offset = 0;
		this.parts.forEach( ( part, i ) => {

			const n = part.getAttribute( 'position' ).count;
			for ( const key in widths ) merged[ key ].set( part.getAttribute( key ).array as Float32Array, offset * widths[ key ] );
			const own = this.owners[ i ];
			const field = ( x: number, y: number, z: number ) => {

				let d = y;
				for ( let k = 0; k < this.occluders.length; k ++ ) if ( k !== own ) d = Math.min( d, boxDistance( this.occluders[ k ], x, y, z ) );
				return d;

			};
			const pos = merged.position, nor = merged.normal;
			for ( let v = offset; v < offset + n; v ++ ) {

				_c.fromArray( pos, v * 3 );
				const nx = nor[ v * 3 ], ny = nor[ v * 3 + 1 ], nz = nor[ v * 3 + 2 ];
				let occ = 0, w = 1;
				for ( const h of STEPS ) {

					occ += w * Math.max( h - field( _c.x + nx * h, _c.y + ny * h, _c.z + nz * h ), 0 ) / h;
					w *= FALLOFF;

				}
				ao[ v ] = Math.min( Math.max( 1 - occ * GAIN, 0 ), 1 );

			}
			offset += n;
			part.dispose();

		} );
		this.parts.length = 0;
		this.occluders.length = 0;
		this.owners.length = 0;
		for ( const key in widths ) g.setAttribute( key, new THREE.BufferAttribute( merged[ key ], widths[ key ] ) );
		g.setAttribute( 'ao', new THREE.BufferAttribute( ao, 1 ) );
		g.computeBoundingSphere();
		g.computeBoundingBox();
		g.name = name;
		return g;

	}

}

/** The props' surface: vertex colours, a little broken up by low-frequency noise (grain and
 * weathering at the scale of a plank), rough and matte. */
export function propMaterial( name: string ): THREE.MeshStandardNodeMaterial {

	const material = new THREE.MeshStandardNodeMaterial( { roughness: 0.9, metalness: 0 } );
	const grain = mx_noise_float( positionGeometry.mul( 7 ) ).mul( 0.5 ).add( 0.5 );
	material.colorNode = vertexColor().rgb.mul( mix( float( 0.84 ), float( 1.12 ), grain ) );
	material.name = name;
	// the ambient's occlusion: the vertices' sky visibility among the prop's pieces (PropBuilder),
	// times the screen's (post/GTAO.ts), as the island's own solids take both
	material.aoNode = attribute<'float'>( 'ao', 'float' );
	( material as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new GroundBounceLightingModel();
	receiveScreenAO( material );
	writeMeter( material );
	return material;

}

// One material for every building and its construction site (ChestView, SiteView), so whatever
// first shows mid-game finds its shaders and pipelines built by the samples the game compiles at
// start (GameView "First draws"). It is never disposed.
let building: THREE.MeshStandardNodeMaterial | null = null;

/** The surface the game's buildings and their sites share (propMaterial, front faces). */
export function buildingMaterial(): THREE.MeshStandardNodeMaterial {

	return building ??= propMaterial( 'building' );

}

/** A hash of a point (world metres, rounded to the centimetre) and a seed to 0..1: props take
 * their variation from where they stand, so a loaded game draws them the same. */
export function hashAt( x: number, z: number, seed: number ): number {

	let h = Math.imul( Math.round( x * 100 ) | 0, 0x27d4eb2d ) ^ Math.imul( Math.round( z * 100 ) | 0, 0x165667b1 ) ^ Math.imul( seed, 0x9e3779b1 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85ebca6b );
	h = Math.imul( h ^ ( h >>> 13 ), 0xc2b2ae35 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;

}
