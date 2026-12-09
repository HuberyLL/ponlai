import * as THREE from 'three/webgpu';
import { texture, vec2 } from 'three/tsl';
import { MEADOW_EXTENT, MEADOW_SIZE, meadowTexels } from '../materials/Meadow.ts';

// The sward's cover and depth over the ground, baked from the meadow's anchors.
//
// The sward's cover and depth over the ground: whether and how deep in the meadow each point of its
// turf lies, for the ground under the blades (TerrainMaterial.ts's meadow ground). Every anchor that
// holds turf gives its tussock's depth (Grass.ts `plantGrass`: the share of a tussock's roots its
// height and blades darken, the measure that darkens its own blades toward the root; about 0 for a
// short tussock) or, for a gap where no tussock grows, -1 (no cover, no depth), and the fields are
// their means about each point over about a tussock's reach: each anchor's weight, cover and depth
// spread over the four texels round it, then all blurred by a binomial of one texel's sigma, and
// divided. A short tussock covers its ground as a tall one does (a short turf is a closed mat);
// only a gap leaves it bare. Under the tall sward the ground lies deep in its shade; in the
// short turf (the low patches) and the gaps between tall tussocks the
// light reaches it, as in a real meadow, where the ground under short turf is lit and the deep
// shade lies only under the tall sward. One root layer for the whole meadow drew the short
// patches' ground as dark as the tall sward's, and they read as dark holes in the meadow.
// The fields are the meadow map's G (cover) and A (depth) channels (Meadow.ts: its R the turf's
// tone, over the land lattice's extent at 0.25 m, about the planting anchors' spacing): the
// terrain's fragment stage samples all the textures WebGPU allows it, and a map of its own was one
// too many. This module
// holds the map: the materials sample it through one base node (`swardField`), set when the meadow
// is planted (Grass.ts `buildGrass`).
//
// The sward's crowns (`tuftCrowns`) over the same lattice: each tuft's crown is a dome over
// CROWN_REACH round its origin, its top over the root at the centre (the tuft's `top`, Grass.ts),
// and a texel holds the highest crown over it. Its height over the ground goes into the meadow
// map's B (over CROWN_SCALE), for the turf's shade toward the light (TerrainMaterial.ts,
// MeadowCanopy.ts `meadowGroundLight`); its world height (or BARE where none reaches, below any
// turf, so a gap or the sea shades nothing) into the sward's top (`canopyTop`, `canopyTopMap`),
// for the shadows the taller tussocks cast onto their neighbours (MeadowCanopy.ts `meadowCastLight`):
// a half-float map of its own, baked and set as the meadow map is. No kernel samples it now:
// MeadowCanopy.ts `meadowCastLight`, which would, has no caller.

const SIZE = MEADOW_SIZE;
const BLUR = [ 1, 4, 6, 4, 1 ].map( ( w ) => w / 16 );
// (the anchors' weight below which a texel holds no turf: it takes the fallback)
const HELD = 1e-3;

function meadowMap( data: Uint8Array, size: number ): THREE.DataTexture {

	const tex = new THREE.DataTexture( data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType );
	// (linear values: a conversion would part the turf from its blades' colours)
	tex.colorSpace = THREE.NoColorSpace;
	tex.minFilter = tex.magFilter = THREE.LinearFilter;
	tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
	tex.generateMipmaps = false;
	tex.needsUpdate = true;
	tex.name = 'meadow';
	return tex;

}

/** The base node the materials sample the meadow map through ( xz / MEADOW_EXTENT + 0.5 ): empty
 * until the meadow is planted (Grass.ts `buildGrass`). */
export const swardField = texture( meadowMap( new Uint8Array( 4 ), 1 ), vec2( 0 ) );

/** The meadow map with the fields of the meadow's anchors `sward` ( x, z and the tussock's depth,
 * 0 to 1, or -1 for a gap, per anchor that holds turf, in the anchors' order); texels with no
 * turf take the depth `fallback` and full cover. */
export function swardMap( sward: ArrayLike<number>, fallback: number, crowns?: Crowns ): THREE.DataTexture {

	const n = SIZE * SIZE;
	const deep = new Float32Array( n ), held = new Float32Array( n ), cover = new Float32Array( n );
	for ( let k = 0; k < sward.length; k += 3 ) {

		const fx = ( sward[ k ] / MEADOW_EXTENT + 0.5 ) * SIZE - 0.5, fz = ( sward[ k + 1 ] / MEADOW_EXTENT + 0.5 ) * SIZE - 0.5;
		const i = Math.floor( fx ), j = Math.floor( fz ), u = fx - i, v = fz - j, d = Math.max( sward[ k + 2 ], 0 ), c = sward[ k + 2 ] < 0 ? 0 : 1;
		if ( i < 0 || j < 0 || i >= SIZE - 1 || j >= SIZE - 1 ) continue;
		const at = j * SIZE + i;
		const w = [ ( 1 - u ) * ( 1 - v ), u * ( 1 - v ), ( 1 - u ) * v, u * v ], to = [ at, at + 1, at + SIZE, at + SIZE + 1 ];
		for ( let t = 0; t < 4; t ++ ) {

			held[ to[ t ] ] += w[ t ];
			deep[ to[ t ] ] += w[ t ] * d;
			cover[ to[ t ] ] += w[ t ] * c;

		}

	}
	// the binomial along x, then along z (taps past the extent's edge left out: no turf reaches it)
	const blur = ( from: Float32Array, to: Float32Array, step: number ) => {

		for ( let j = 0; j < SIZE; j ++ ) for ( let i = 0; i < SIZE; i ++ ) {

			const at = j * SIZE + i, along = step === 1 ? i : j;
			let s = 0;
			for ( let o = - 2; o <= 2; o ++ ) if ( along + o >= 0 && along + o < SIZE ) s += BLUR[ o + 2 ] * from[ at + o * step ];
			to[ at ] = s;

		}

	};
	const across = new Float32Array( n );
	for ( const field of [ deep, held, cover ] ) {

		blur( field, across, 1 );
		blur( across, field, SIZE );

	}
	const out = meadowTexels().slice(), rest = Math.round( fallback * 255 );
	const share = ( f: Float32Array, k: number ) => Math.round( Math.min( Math.max( f[ k ] / held[ k ], 0 ), 1 ) * 255 );
	for ( let k = 0; k < n; k ++ ) {

		out[ k * 4 + 1 ] = held[ k ] > HELD ? share( cover, k ) : 255;
		out[ k * 4 + 3 ] = held[ k ] > HELD ? share( deep, k ) : rest;
		if ( crowns ) out[ k * 4 + 2 ] = Math.round( Math.min( crowns.over[ k ] / CROWN_SCALE, 1 ) * 255 );

	}
	return meadowMap( out, SIZE );

}

/** Sets the meadow map `field` (`swardMap`) on the base node. */
export function setSwardField( field: THREE.DataTexture ): void {

	swardField.value = field;

}

// A tuft's crown reaches this far (m) round its origin: its roots' disc and the arch of its blades
// over its neighbours'.
const CROWN_REACH = 0.35;
/** The meadow map's B: the crowns' height over the ground, over this (m). */
export const CROWN_SCALE = 1;
// under every ground turf grows on (above the swash: WorldShapes.ts `turfAt`)
const BARE = - 2;

function canopyMap( data: Uint16Array, size: number ): THREE.DataTexture {

	const tex = new THREE.DataTexture( data, size, size, THREE.RedFormat, THREE.HalfFloatType );
	tex.minFilter = tex.magFilter = THREE.LinearFilter;
	tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
	tex.generateMipmaps = false;
	tex.needsUpdate = true;
	tex.name = 'canopy-top';
	return tex;

}

/** The base node the meadow's still kernel samples the sward's top through ( xz / MEADOW_EXTENT +
 * 0.5 ): bare until the meadow is planted. */
export const canopyTop = texture( canopyMap( new Uint16Array( [ THREE.DataUtils.toHalfFloat( BARE ) ] ), 1 ), vec2( 0 ) );

/** The sward's top over the tufts (`tuftCrowns`). */
export interface Crowns { top: Float32Array; over: Float32Array }

/** The crowns of the tufts of `lists` (each its origin and its top over it, m) over the meadow
 * map's lattice: the highest crown's world height (`top`, BARE where none reaches) and its height
 * over its tuft's root (`over`, 0 there). */
export function tuftCrowns( lists: readonly ( readonly { origin: THREE.Vector3; top: number }[] )[] ): Crowns {

	const crown = new Float32Array( SIZE * SIZE ).fill( BARE ), over = new Float32Array( SIZE * SIZE );
	const texel = MEADOW_EXTENT / SIZE, reach = Math.ceil( CROWN_REACH / texel );
	for ( const list of lists ) for ( const t of list ) {

		const fx = ( t.origin.x / MEADOW_EXTENT + 0.5 ) * SIZE - 0.5, fz = ( t.origin.z / MEADOW_EXTENT + 0.5 ) * SIZE - 0.5;
		const ci = Math.round( fx ), cj = Math.round( fz );
		for ( let j = Math.max( cj - reach, 0 ); j <= Math.min( cj + reach, SIZE - 1 ); j ++ ) {

			for ( let i = Math.max( ci - reach, 0 ); i <= Math.min( ci + reach, SIZE - 1 ); i ++ ) {

				const r2 = ( ( i - fx ) ** 2 + ( j - fz ) ** 2 ) * texel * texel / ( CROWN_REACH * CROWN_REACH );
				if ( r2 >= 1 ) continue;
				const at = j * SIZE + i, h = t.top * ( 1 - r2 );
				crown[ at ] = Math.max( crown[ at ], t.origin.y + h );
				over[ at ] = Math.max( over[ at ], h );

			}

		}

	}
	return { top: crown, over };

}

/** The sward's top map of `crowns` (`tuftCrowns`). */
export function canopyTopMap( crowns: Crowns ): THREE.DataTexture {

	const out = new Uint16Array( SIZE * SIZE );
	for ( let k = 0; k < out.length; k ++ ) out[ k ] = THREE.DataUtils.toHalfFloat( crowns.top[ k ] );
	return canopyMap( out, SIZE );

}

/** Sets the sward's top `map` (`canopyTopMap`) on its base node. */
export function setCanopyTop( map: THREE.DataTexture ): void {

	canopyTop.value = map;

}

