import * as THREE from 'three/webgpu';
import { texture, uniform, vec2 } from 'three/tsl';
import { smoothstep } from '../../render/data.ts';
import { SEA_HALF } from '../world/Seabed.ts';
import type { SeaHabitat } from './SeaHabitat.ts';

// The floor round the reef, as a map the floor reads.
//
// The floor round the reef: the reef's own sand and the bare ring a meadow keeps round it.
// A reef body changes the sand round it in two ways that read from above:
//   - its own sand: the coral and shell fragments the reef sheds (broken colonies, the grazers'
//     and borers' leavings) gather at its foot as a band of pale carbonate sand and rubble, the
//     clean sand where the open floor round it is silted (GroundLook.ts)
//   - the grazing halo: the fish and urchins that shelter in a reef graze the seagrass and algae
//     round it bare, out to where the risk of leaving shelter outweighs the food, so a reef in a
//     meadow stands in a ring of bare sand (DiFiore et al. 2019, Mar. Ecol. Prog. Ser. 627:71, who
//     measured them round patch reefs from satellite images). Round a reef on bare sand there is
//     nothing to graze, and no halo shows.
// Both are a function of how far outside a body's outline a point lies (SeaHabitat.ts
// `reefInside`); the widths are ours: the sand whole to SAND[ 0 ] metres from the outline and gone
// by SAND[ 1 ], the halo likewise by HALO. Under a body both are whole.
//
// The map covers the square the life is laid out in (Seabed.ts SEA_HALF) at CELL metres a
// texel, two shares a texel (r the sand, g the halo; 0 past the reef's box), as bytes. The floor's
// material reads it (TerrainMaterial.ts `reef`: the sand's colour, the meadow's cover times one
// minus the halo), and so does the seagrass's layout on the CPU (`haloAt`). It is a function of
// the reef alone, made once at load with the floor's layout (`set`).

/** The map's texel (m) and its side in texels. */
export const REEF_MAP_CELL = 0.5;
export const REEF_MAP_SIDE = Math.round( 2 * SEA_HALF / REEF_MAP_CELL );
// how far outside a body's outline (m) its sand and its halo are whole, and where they end
const SAND = [ 1, 3 ] as const, HALO = [ 1.5, 3 ] as const;

/** The map's bytes from the reef's bodies (SeaHabitat.ts), some rows a step, all
 * run at once (render/data.ts `runSteps`). */
export function* reefMapSteps( H: SeaHabitat ): Generator<void, Uint8Array> {

	const n = REEF_MAP_SIDE, out = new Uint8Array( n * n * 2 ), B = H.reefBox;
	const at = ( v: number ) => Math.floor( ( v + SEA_HALF ) / REEF_MAP_CELL );
	const i0 = Math.max( 0, at( B.x0 ) ), i1 = Math.min( n - 1, at( B.x1 ) ), j0 = Math.max( 0, at( B.z0 ) ), j1 = Math.min( n - 1, at( B.z1 ) );
	for ( let j = j0; j <= j1; j ++ ) {

		const z = - SEA_HALF + ( j + 0.5 ) * REEF_MAP_CELL;
		for ( let i = i0; i <= i1; i ++ ) {

			const outside = - H.reefInside( - SEA_HALF + ( i + 0.5 ) * REEF_MAP_CELL, z );
			if ( outside >= SAND[ 1 ] && outside >= HALO[ 1 ] ) continue;
			const t = ( j * n + i ) * 2;
			out[ t ] = Math.round( 255 * ( 1 - smoothstep( SAND[ 0 ], SAND[ 1 ], outside ) ) );
			out[ t + 1 ] = Math.round( 255 * ( 1 - smoothstep( HALO[ 0 ], HALO[ 1 ], outside ) ) );

		}
		if ( ( j & 63 ) === 63 ) yield;

	}
	return out;

}

/** The halo's share at ( x, z ) on the map's bytes (0 .. 1), bilinear as the material reads it. */
export function haloAt( map: Uint8Array, x: number, z: number ): number {

	const n = REEF_MAP_SIDE;
	const fx = ( x + SEA_HALF ) / REEF_MAP_CELL - 0.5, fz = ( z + SEA_HALF ) / REEF_MAP_CELL - 0.5;
	const i = Math.floor( fx ), j = Math.floor( fz );
	if ( i < 0 || j < 0 || i + 1 >= n || j + 1 >= n ) return 0;
	const u = fx - i, v = fz - j, k = ( j * n + i ) * 2 + 1;
	return ( ( map[ k ] * ( 1 - u ) + map[ k + 2 ] * u ) * ( 1 - v ) + ( map[ k + n * 2 ] * ( 1 - u ) + map[ k + n * 2 + 2 ] * u ) * v ) / 255;

}

function mapTexture( bytes: Uint8Array ): THREE.DataTexture {

	const tex = new THREE.DataTexture( bytes, REEF_MAP_SIDE, REEF_MAP_SIDE, THREE.RGFormat, THREE.UnsignedByteType );
	tex.minFilter = tex.magFilter = THREE.LinearFilter;
	tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
	tex.generateMipmaps = false;
	tex.name = 'reef map';
	tex.needsUpdate = true;
	return tex;

}

/** The map on the GPU: the node the floor's material samples it through (a new map is a new texture
 * on it, a bind group and never a pipeline) and its ( x0, z0, 1 / width, 1 / depth ). */
export class ReefMap {

	readonly node: THREE.TextureNode;
	readonly xform = uniform( new THREE.Vector4( - SEA_HALF, - SEA_HALF, 1 / ( 2 * SEA_HALF ), 1 / ( 2 * SEA_HALF ) ) );

	constructor() {

		// (made with a uv of its own, which the material's sampling replaces: WorldFields.ts)
		this.node = texture( mapTexture( new Uint8Array( REEF_MAP_SIDE * REEF_MAP_SIDE * 2 ) ), vec2( 0 ) );

	}

	/** Sets the map's bytes (the floor's layout, once at load). */
	set( bytes: Uint8Array ): void {

		const tex = this.node.value as THREE.DataTexture;
		tex.image.data = bytes;
		tex.needsUpdate = true;

	}

}
