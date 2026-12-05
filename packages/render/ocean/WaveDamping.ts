import * as THREE from 'three/webgpu';
import { texture, float, vec4, max, min, mix, smoothstep } from 'three/tsl';
import type { OceanFFT } from './OceanFFT.ts';
import type { ShoreWaves } from './ShoreWaves.ts';
import type { Shared } from '../shared.ts';

// How much of each FFT cascade a point of the sea keeps: depth, the lee and the rock.
//
// How much of each FFT cascade a point of the sea keeps: tidewater's shallow-water attenuation by
// the floor's depth under it (OceanFFT.attenuation), the island's lee (the shelter field: every
// band, see LEE), the shallows' calmer ripples (SHALLOW_RIPPLES) and, for the two short cascades,
// the last 7 m before the rock.
// The two long cascades (waves over 5.5 m) keep LONG_KEEP of their height over a deeper floor on
// the shelf, where tidewater's attenuation would leave them a tenth: tidewater hands its shallows
// to beach waves of their own, while ours keep the sea's own waves, which reach the rock and break
// on it (ShoreWaves.ts). On the shelf (about 2 m deep) the sea's long waves, 5 to 25 m, slow by a
// quarter at most and bend little, so they keep their open-sea course.
// The sea's surface (Water.ts), the long waves the light under it follows (WaveMaps.ts) and the
// waves that break on the rock (ShoreWaves.ts) all take these weights, so all see one sea.
// Near the island the swell is the coast's own (ShoreWaves.ts `swellAt`): refracted over the shelf
// and bent round into the lee, where the FFT's swell would run straight on. `coast` is its share
// (COAST_SWELL), and the longest cascade, which holds the swell, gives way to it by that share.

type V2 = THREE.Node<'vec2'>;

// Where the coast's swell takes over: over a floor from `deep` m down to `shelf` m, and in the
// island's lee (1 - the shelter field's R), within the shore field, fading out over its last `edge`
// m (the fields beyond it repeat their edge).
export const COAST_SWELL = { deep: 20, shelf: 8, edge: 8 } as const;

// What the island's lee leaves of each band of waves at its deepest (the shelter field's R at 0).
// The sea's waves are one field over the whole sea that knows nothing of the island: whatever the
// lee leaves of them runs on behind it in their own direction, as if through the rock, and the
// rock's foam follows them. An island casts a wave shadow: the short wind waves (1 to 5 m)
// and the ripples are cut off, as waves much shorter than the island are, and a cove or the water
// behind the island lies nearly smooth, with only a low swell bending in (the coast's swell,
// COAST_SWELL, which takes the long waves' place there). So the lee leaves the
// short waves a tenth, the ripples under a third and the long waves an eighth. The slopes no pixel
// resolves are damped with them in the glints, which narrow there (Water.ts `surface`); the sky's
// reflection keeps the open sea's spread, so the lee stands level with the sea round it.
export const LEE = { long: 0.12, medium: 0.08, fine: 0.3 };

// What the shallows leave of the ripples (the finest cascade): `keep` of their height over a floor
// up to `full` m down, all of it again from `none` m. Water a few metres deep over a reef is fetch-
// limited and often slicked, so its ripples are far lower than the open sea's, which Cox and Munk's
// clean-sea slope describes: half the height is a quarter of the slope, between their clean and
// slicked seas at the gentle wind. The floor seen through it is then lit by the longer, slower
// waves, not a net that changes several times a second.
export const SHALLOW_RIPPLES = { keep: 0.5, full: 4, none: 8 };

// the share of a long wave's height over LONG_KEEP_DEPTH that it keeps on the shelf, at least
const LONG_KEEP = 0.75;
// the depth (m) over which a long wave keeps its full height: an island's floor passes it on its
// shelf's outer slope, so the open sea's waves stay as tidewater's attenuation leaves them
const LONG_KEEP_DEPTH = 8;

export interface WaveDampingInputs {
	fft: OceanFFT;
	shared: Shared;
	shore: THREE.Texture | THREE.TextureNode; // the shore's sea-level distance (world fields)
	seabedHeight: THREE.Texture | THREE.TextureNode; // the height of the bed under the water (world fields)
	shoreWaves: ShoreWaves;
}

/** The cascades' weights at a world xz (explicit levels: any stage, any branch), the floor's
 * depth there under the mean sea, and the coast's swell's share there (COAST_SWELL). */
export function waveDamping( { fft, shared, shore, seabedHeight, shoreWaves }: WaveDampingInputs, xz: V2 ): { weights: THREE.Node<'vec4'>; seaDepth: THREE.Node<'float'>; coast: THREE.Node<'float'> } {

	const fieldUV = ( p: V2 ) => p.sub( shared.shoreXform.xy ).mul( shared.shoreXform.zw );
	const uvAt = fieldUV( xz );
	const sd = texture( shore, uvAt ).level( float( 0 ) ).r;
	// Shelter changes the physical wave amplitude; the finest wind detail stays alive.
	const shelter = shoreWaves.shelter.sample( uvAt ).level( float( 0 ) );
	const coastDamp = mix( float( 0.45 ), float( 1 ), smoothstep( 0, 7, sd ) );
	const longDamp = mix( float( LEE.long ), float( 1 ), shelter.r );
	const mediumDamp = mix( float( LEE.medium ), float( 1 ), shelter.r );
	const fineDamp = mix( float( LEE.fine ), float( 1 ), shelter.r );
	const seaDepth = shared.waterLevel.sub( texture( seabedHeight, fieldUV( xz ) ).level( float( 0 ) ).r );
	const depthDamp = ( c: number ) => c <= 1 ? max( fft.attenuation( c, seaDepth ), fft.attenuation( c, float( LONG_KEEP_DEPTH ) ).mul( LONG_KEEP ) ) : fft.attenuation( c, seaDepth );
	const shallowDamp = mix( float( SHALLOW_RIPPLES.keep ), float( 1 ), smoothstep( SHALLOW_RIPPLES.full, SHALLOW_RIPPLES.none, seaDepth ) );
	// (the distance to the shore field's edge, m: its uv from the edge over its texels per metre)
	const edge = min( min( uvAt.x, float( 1 ).sub( uvAt.x ) ).div( shared.shoreXform.z ), min( uvAt.y, float( 1 ).sub( uvAt.y ) ).div( shared.shoreXform.w ) );
	const coast = max( smoothstep( COAST_SWELL.deep, COAST_SWELL.shelf, seaDepth ), float( 1 ).sub( shelter.r ) )
		.mul( smoothstep( 0, COAST_SWELL.edge, edge ) ).toVar();
	const damping = [ longDamp.mul( float( 1 ).sub( coast ) ), longDamp, mediumDamp, fineDamp.mul( shallowDamp ) ].map( ( lee, c ) => depthDamp( c ).mul( lee ).mul( c <= 1 ? float( 1 ) : coastDamp ) );
	return { weights: vec4( damping[ 0 ], damping[ 1 ], damping[ 2 ], damping[ 3 ] ), seaDepth, coast };

}
