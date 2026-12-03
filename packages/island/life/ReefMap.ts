import * as THREE from 'three/webgpu';
import { texture, uniform, vec2 } from 'three/tsl';
import { smoothstep } from '../../render/data.ts';
import { ECOLOGY_HALF } from './SeaEcology.ts';

// The floor round the reefs: the reef's own sand and the grazing halo, as a map the floor reads.
//
// A reef changes the floor round it in two ways that read from above, where its own colonies do
// not through some ten metres of water:
//   - its own sand: the coral and shell fragments the reef sheds (broken colonies, the grazers'
//     and borers' leavings) gather at its foot as a skirt of pale carbonate sand and rubble, a
//     metre or so past its edge, the clean sand where the open floor round it is silted
//     (SeabedLook.ts)
//   - the grazing halo: the fish and urchins that shelter in a reef graze the seagrass and algae
//     round it bare, out to where the risk of leaving shelter outweighs the food, so a reef in a
//     meadow stands in a ring of bare sand; the ring widens with the reef's area (DiFiore et al.
//     2019, Mar. Ecol. Prog. Ser. 627:71, who measured them round patch reefs from satellite
//     images). Round a reef on bare sand there is nothing to graze, and no halo shows.
// The widths are ours, from the reef's radius: the skirt SKIRT[ 0 ] + SKIRT[ 1 ] r metres past its
// edge, the halo HALO[ 0 ] + HALO[ 1 ] r.
//
// The map covers the square the life is laid out in (SeaEcology.ts ECOLOGY_HALF) at CELL metres a
// texel, two shares a texel (r the skirt, g the halo; 0 past the square), as bytes. FloorLife.ts
// stamps every reef it lays out (the stones' reefs, the outcrops, the coral heads) into it; the
// floor's material reads it (TerrainMaterial.ts `reef`: the skirt's colour, the meadow's cover
// times one minus the halo), and so does the seagrass's layout on the CPU (`haloAt`). Everything is
// a function of the reefs, made once at load with the floor's layout (`set`).

/** The map's texel (m) and its side in texels. */
export const REEF_MAP_CELL = 0.5;
export const REEF_MAP_SIDE = Math.round( 2 * ECOLOGY_HALF / REEF_MAP_CELL );
// the skirt's and the halo's widths past a reef's edge (m), for a reef of radius r: [ a, b ] is a + b r
const SKIRT = [ 0.5, 0.5 ] as const, HALO = [ 2, 1.8 ] as const;

/** A reef's footprint on the floor: its centre and radius (m). */
export interface ReefFootprint { x: number; z: number; radius: number }

/** The map's bytes from the reefs' footprints, a few reefs a step (Growth.ts). */
export function* reefMapSteps( reefs: readonly ReefFootprint[] ): Generator<void, Uint8Array> {

	const n = REEF_MAP_SIDE, out = new Uint8Array( n * n * 2 );
	for ( let k = 0; k < reefs.length; k ++ ) {

		const { x, z, radius: r } = reefs[ k ];
		const skirt = SKIRT[ 0 ] + SKIRT[ 1 ] * r, halo = HALO[ 0 ] + HALO[ 1 ] * r, reach = r + Math.max( skirt, halo );
		const i0 = Math.max( 0, Math.floor( ( x - reach + ECOLOGY_HALF ) / REEF_MAP_CELL ) ), i1 = Math.min( n - 1, Math.ceil( ( x + reach + ECOLOGY_HALF ) / REEF_MAP_CELL ) );
		const j0 = Math.max( 0, Math.floor( ( z - reach + ECOLOGY_HALF ) / REEF_MAP_CELL ) ), j1 = Math.min( n - 1, Math.ceil( ( z + reach + ECOLOGY_HALF ) / REEF_MAP_CELL ) );
		for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

			const d = Math.hypot( - ECOLOGY_HALF + ( i + 0.5 ) * REEF_MAP_CELL - x, - ECOLOGY_HALF + ( j + 0.5 ) * REEF_MAP_CELL - z );
			if ( d > reach ) continue;
			const t = ( j * n + i ) * 2;
			const s = Math.round( 255 * ( 1 - smoothstep( r * 0.6, r + skirt, d ) ) ), h = Math.round( 255 * ( 1 - smoothstep( r + halo * 0.55, r + halo, d ) ) );
			if ( s > out[ t ] ) out[ t ] = s;
			if ( h > out[ t + 1 ] ) out[ t + 1 ] = h;

		}
		if ( ( k & 15 ) === 15 ) yield;

	}
	return out;

}

/** The halo's share at ( x, z ) on the map's bytes (0 .. 1), bilinear as the material reads it. */
export function haloAt( map: Uint8Array, x: number, z: number ): number {

	const n = REEF_MAP_SIDE;
	const fx = ( x + ECOLOGY_HALF ) / REEF_MAP_CELL - 0.5, fz = ( z + ECOLOGY_HALF ) / REEF_MAP_CELL - 0.5;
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
	readonly xform = uniform( new THREE.Vector4( - ECOLOGY_HALF, - ECOLOGY_HALF, 1 / ( 2 * ECOLOGY_HALF ), 1 / ( 2 * ECOLOGY_HALF ) ) );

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
