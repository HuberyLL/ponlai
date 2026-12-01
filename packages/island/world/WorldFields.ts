import * as THREE from 'three/webgpu';
import { texture, vec2 } from 'three/tsl';
import type { WorldData } from './types.ts';

// The world fields on the GPU: shore distance, floor height, the floor's beds and the rim ground.
//
// The world fields on the GPU (ChunkMerge.ts assembles them on the CPU): the shore's sea-level
// distance and the floor's height (32-bit floats), the floor's beds and the rim ground (half
// floats: filterable everywhere, and half the memory of floats; the rim's distance is clamped to
// 1.5 m and the beds are shares, so they keep them to a millimetre).
//
// Every material samples a field through one base node per field (`texture( node, uv )` follows
// the base node's `value`).

type FieldKey = 'shore' | 'floor' | 'beds' | 'rim';

interface Texel { format: THREE.PixelFormat; type: THREE.TextureDataType }
const TEXEL: Record<FieldKey, Texel> = {
	shore: { format: THREE.RedFormat, type: THREE.FloatType },
	floor: { format: THREE.RedFormat, type: THREE.FloatType },
	beds: { format: THREE.RGFormat, type: THREE.HalfFloatType },
	rim: { format: THREE.RGBAFormat, type: THREE.HalfFloatType },
};
const NAMES: Record<FieldKey, string> = { shore: 'shore-distance', floor: 'seabed-height', beds: 'seabed-beds', rim: 'rim-root-bed' };

function half( from: Float32Array ): Uint16Array {

	const to = new Uint16Array( from.length );
	for ( let k = 0; k < from.length; k ++ ) to[ k ] = THREE.DataUtils.toHalfFloat( from[ k ] );
	return to;

}

function fieldTexture( key: FieldKey, texels: Float32Array | Uint16Array, nx: number, nz: number ): THREE.DataTexture {

	const t = TEXEL[ key ];
	const tex = new THREE.DataTexture( texels, nx, nz, t.format, t.type );
	tex.minFilter = tex.magFilter = THREE.LinearFilter;
	tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
	tex.generateMipmaps = false;
	tex.needsUpdate = true;
	tex.name = NAMES[ key ];
	return tex;

}

export class WorldFields {

	/** The base nodes the materials sample the fields through. */
	readonly shore: THREE.TextureNode;
	readonly floor: THREE.TextureNode;
	readonly beds: THREE.TextureNode;
	readonly rim: THREE.TextureNode;
	/** The shore's ( x0, z0, 1 / width, 1 / depth ) (shared.shoreXform's value: the floor and beds
	 * share its bounds) and the rim ground's. */
	readonly shoreXform: THREE.Vector4;
	readonly rimXform = new THREE.Vector4();

	constructor( data: WorldData, shoreXform: THREE.Vector4 ) {

		this.shoreXform = shoreXform;
		// (each made with a uv of its own, which every sampling node replaces: a node made without one
		// passes its copies three's uv matrix, an extra uniform and multiply in every shader)
		const base = ( tex: THREE.DataTexture ) => texture( tex, vec2( 0 ) );
		this.shore = base( fieldTexture( 'shore', data.shore.data, data.shore.nx, data.shore.nz ) );
		this.floor = base( fieldTexture( 'floor', data.seabedField.data, data.seabedField.nx, data.seabedField.nz ) );
		this.beds = base( fieldTexture( 'beds', half( data.seabedBeds.data ), data.seabedBeds.nx, data.seabedBeds.nz ) );
		this.rim = base( fieldTexture( 'rim', half( data.rimGround.data ), data.rimGround.nx, data.rimGround.nz ) );
		const s = data.shore, r = data.rimGround;
		this.shoreXform.set( s.x0, s.z0, 1 / ( s.nx * s.cell ), 1 / ( s.nz * s.cell ) );
		this.rimXform.set( r.x0, r.z0, 1 / ( r.nx * r.cell ), 1 / ( r.nz * r.cell ) );

	}

}
