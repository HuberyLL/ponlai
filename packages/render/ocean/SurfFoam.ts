/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { If, float, vec2, vec3, vec4, texture, fract, floor, sin, abs, max, mix, pow, sqrt, clamp, length, dot, normalize, cross, sign, smoothstep, dFdx, dFdy, luminance } from 'three/tsl';
import { filterSurface } from '../materials/TextureFiltering.ts';
import { LACE_SIZE } from './LaceField.ts';
import { laceTexels } from './LaceBake.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

// The surf's foam: the lace it is drawn on, its look and its light.
//
// tidewater's SurfFoam.js and the sand's foam of its ShoreSim.js, rewritten in TSL.
//
// White water is a volume of bubbles: a dense mat, bright from every side, with a lumpy, bubbly
// surface (darker in its own dips), tearing into patches and then into lace (thin strands of bubbles
// round clear holes) as it decays. Thin foam is translucent over the water's colour.
//
// The lace is a tileable texture generated once on the CPU (`laceTexture`, LACE_TILE m a tile, its
// texels LaceField.ts's, baked off the main thread: LaceBake.ts):
//   R the distance to the nearest strand of bubbles (warped cell edges and the contours of a noise),
//     0 on a strand, 1 in the middle of a hole: thresholded by the foam's amount it gives a dense
//     mat, foam with holes, lace and thin strands as the foam decays
//   G small bubbles, clustered along the strands
//   B a soft mottling (the foam's density varies)
//   A a random value per cell (staggers when the foam left on the sand pops)
// The water reads it as a texture of its own.
//
// The pattern lives in world space, never in the coordinates of the displaced surface (the shore
// waves' horizontal motion would draw it into streaks). On the water it is carried by the water with
// a dual-phase flow map (`flowLace`): two copies half a cycle apart, each carried by the flow for
// one cycle and then put down again at random, cross-faded, so neither is stretched for long and
// the resets never show; steep faces of white water read a vertical projection rolling down them,
// blended with the level one by the samples' results, never by their coordinates (a coordinate
// mixed between two projections changes faster across a pixel than its gradients say, and the
// pattern aliases).
// The shore's waves are closed forms of the scene clock (Surf.ts, ShoreWaves.ts), so the flow is
// one too, and a paused frame holds the same foam however it was reached.

/** Metres per tile of the lace texture. */
export const LACE_TILE = 3.5;
/** `bump` the relief of the white water and of thick foam (the normal's perturbation), `period`
 * the flow map's cycle (s), `maxFlow` the fastest flow the pattern follows (m/s; faster flow leaves
 * it behind, which bounds its stretch per cycle). */
export const SURF_FOAM = { bump: 0.7, period: 1.2, maxFlow: 2.5 } as const;

/** The foam's cover below which the surf's look is skipped (`surfFoamShading`); its cover fades in
 * from there. */
const SURF_COVER = 0.04;

let cachedLace: THREE.DataTexture | null = null;

/** The lace texture (made on first use from the bake's texels, LaceBake.ts, then shared): RGBA8,
 * repeating, mipmapped. */
export function laceTexture(): THREE.DataTexture {

	if ( cachedLace ) return cachedLace;
	const map = new THREE.DataTexture( laceTexels(), LACE_SIZE, LACE_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType );
	map.name = 'surfLace';
	map.colorSpace = THREE.NoColorSpace;
	map.wrapS = map.wrapT = THREE.RepeatWrapping;
	map.magFilter = THREE.LinearFilter;
	map.minFilter = THREE.LinearMipmapLinearFilter;
	map.generateMipmaps = true;
	filterSurface( map, 8 );
	map.needsUpdate = true;
	cachedLace = map;
	return map;

}

const sat = ( x: F ) => clamp( x, 0, 1 );

/** The lace at pattern coordinates q (m), carried by `flow` (m/s, the same coordinates), with q's
 * screen derivatives gx, gy; `salt` sets the copies apart. */
export type LaceAt = ( q: V2, flow: V2, salt: number, gx: V2, gy: V2 ) => V4;

const hash11 = ( x: F ) => fract( sin( x.mul( 91.7 ).add( 17.3 ) ).mul( 43758.5453 ) );

/** The lace of `lace` (a texture or a texture node) carried by the water: the dual-phase flow map
 * at the scene clock `time` (s). */
export function flowLace( lace: THREE.Texture | THREE.TextureNode, time: F ): LaceAt {

	return ( q, flow, salt, gx, gy ) => {

		const P = SURF_FOAM.period, M = SURF_FOAM.maxFlow;
		const t = time.div( P );
		const v = clamp( flow, vec2( - M ), vec2( M ) ).mul( P );
		const out = vec4( 0 ).toVar();
		for ( let k = 0; k < 2; k ++ ) {

			const tk = t.add( k * 0.5 + salt * 0.37 );
			const ph = fract( tk );
			const cycle = floor( tk ).add( k * 13.1 + salt * 5.7 );
			const jitter = vec2( hash11( cycle ), hash11( cycle.add( 0.5 ) ) ).mul( 7 );
			const p = q.sub( v.mul( ph.sub( 0.5 ) ) ).div( LACE_TILE ).add( jitter ).toVar();
			// (the two weights always add up to 1)
			const w = float( 1 ).sub( abs( ph.mul( 2 ).sub( 1 ) ) ).toVar();
			out.addAssign( texture( lace, p ).grad( gx.div( LACE_TILE ), gy.div( LACE_TILE ) ).mul( w ) );

		}

		return out;

	};

}

/** What `surfFoamShading` reads at a pixel. */
export interface FoamArgs {
	/** the lace at a point (`flowLace`, `stillLace`) */
	lace: LaceAt;
	/** the pixel's world position (m) and its screen derivatives */
	P: V3; dPdx: V3; dPdy: V3;
	/** all the foam here (0 to 1), and the foam drawn outside the surf (the whitecaps') */
	coverage: F; foam: F;
	/** the pixel's footprint on the surface (m) */
	footprint: F;
	/** a fine bubble detail (0 to 1) */
	bubbles: F;
	/** white water made by a wave right here (a burst at the rock) */
	fresh: F;
	/** foam carried by the water */
	carried: F;
	/** how much the surf's look replaces the foam outside it (0 to 1) */
	surf: F;
	/** the surface's normal, and the up component of the wave's own (without its ripples) */
	normal: V3; baseNormalY: F;
	/** the waves' direction here (unit, xz) and the water's flow (m/s, xz) */
	dir: V2; flow: V2;
	/** towards the sun */
	sunDir: V3;
}

/** The foam's look at a pixel (`surfFoamShading`), what `surfFoamLight` lights. The relief is split
 * into world-space patterns and their weights: the weights come from values interpolated across a
 * mesh, whose screen gradients are constant per triangle, and differentiating the product drew every
 * triangle as a flat facet into the foam; only the patterns are differentiated. */
export interface FoamInfo {
	foam: F; density: F; height: F; surf: F; ww: F; relief: F; selfShadow: F; cavity: F;
	reliefPat: F; reliefK: F; thinPat: F; thinK: F; bubPat: F; bubK: F;
}

/** The surf's foam at a pixel: its cover and what lights it (tidewater's surfFoamShading). */
export function surfFoamShading( a: FoamArgs ): FoamInfo {

	const P = a.P, xz = P.xz;
	const opacity = float( a.foam ).toVar(), density = sat( a.coverage ).toVar(), height = float( 0 ).toVar();
	// how much of it is white water (deeper crevices), its relief (m), the sun's and the sky's reach
	// into its churn
	const wwOut = float( 0 ).toVar(), wwRelief = float( 0 ).toVar(), wwShadow = float( 1 ).toVar(), wwCav = float( 1 ).toVar();
	const reliefPat = float( 0 ).toVar(), reliefK = float( 0 ).toVar(), thinPat = float( 0 ).toVar(), thinK = float( 0 ).toVar();
	const bubPat = float( 0 ).toVar(), bubK = float( 0 ).toVar();
	If( a.surf.greaterThan( 0 ).and( a.coverage.greaterThan( SURF_COVER ) ), () => {

		const dir = a.dir, flow = a.flow;
		// Pattern: the world-space lace carried by the flow; on steep faces a vertical projection
		// (along the crest by height) rolling down the face (from the wave's own
		// normal: steep ripples must not switch the projection)
		const steep = smoothstep( 0.82, 0.5, a.baseNormalY ).toVar();
		const ww = sat( a.fresh.mul( 1.4 ) ).toVar();
		// far pixels (a lace cell under a few pixels) use the pattern's mean alone ("far" below)
		const nearby = a.footprint.lessThan( 0.12 ).toVar();
		const gx = a.dPdx.xz, gy = a.dPdy.xz;
		const flat = vec4( 0.5 ).toVar();
		If( nearby, () => {

			flat.assign( a.lace( xz, flow, 0, gx, gy ) );

		} );
		const lace = flat.toVar();
		// lumps of tumbling white water (~0.6 m), only where there is white water
		const lumps = float( 0.5 ).toVar();
		const tangent = vec2( dir.y.negate(), dir.x ).toVar();
		// (squeezed vertically: a front a metre or two high must not show single lumps as columns;
		// the along-crest coordinate warped by a slow noise, so the tile does not repeat as a row of
		// identical lumps along the front)
		const al = dot( xz, tangent ).toVar();
		const qv = vec2( al.add( sin( al.mul( 0.19 ).add( 0.8 ) ).mul( 2.1 ) ).add( sin( al.mul( 0.47 ).add( 2.9 ) ).mul( 0.6 ) ).add( sin( P.y.mul( 1.7 ).add( al.mul( 0.11 ) ) ).mul( 0.5 ) ), P.y.mul( 1.1 ) ).toVar();
		const qgx = vec2( dot( gx, tangent ), a.dPdx.y.mul( 1.1 ) ), qgy = vec2( dot( gy, tangent ), a.dPdy.y.mul( 1.1 ) );
		const down = vec2( 0, - 0.9 );
		If( steep.greaterThan( 0.01 ).and( nearby ), () => {

			lace.assign( mix( flat, a.lace( qv, down, 1, qgx, qgy ), steep ) );

		} );
		// Churning white water is a pile of foam lumps at several scales (tumbling masses ~1.3 m,
		// clumps ~0.5 m, clusters of bubbles ~0.2 m): a relief (m) for the normals, sunlit caps and
		// self-shadowed crevices (a short march towards the sun through the lumps)
		If( ww.greaterThan( 0.02 ).and( nearby ), () => {

			const L = a.sunDir;
			const A = 0.22; // the lumps' relief (m)
			const NdL = dot( a.normal, L );
			const tanE = NdL.div( max( length( L.sub( a.normal.mul( NdL ) ) ), 0.05 ) ).toVar();
			// The pile in each projection (its big and mid lumps, and the sun's occlusion by them), the
			// two blended by `steep` as the lace is: by their results, never by their coordinates. A
			// coordinate mixed by `steep` moves across a pixel by the two projections' difference (the
			// world's xz against the height, tens of metres) times steep's change, which the gradients
			// passed with it leave out: the pattern was read many texels apart at its finest level and
			// drew square, dithered blocks in bands across a face wherever steep ran between 0 and 1.
			const big = float( 0 ).toVar(), mid = float( 0 ).toVar(), occ = float( 0 ).toVar();
			const pile = ( pq: V2, pflow: V2, pgx: V2, pgy: V2, Lp: V2, weight: F ) => {

				const bigAt = ( o: V2 ) => sqrt( a.lace( pq.add( o ).div( 6 ), pflow.div( 6 ), 2, pgx.div( 6 ), pgy.div( 6 ) ).x );
				const here = bigAt( vec2( 0 ) ).toVar();
				// the sun's direction in the pattern's coordinates
				const Ld = Lp.div( max( length( Lp ), 1e-3 ) ).toVar();
				const shade = float( 0 ).toVar();
				for ( const d of [ 0.14, 0.34, 0.7 ] ) {

					shade.assign( max( shade, smoothstep( 0, 0.05, bigAt( Ld.mul( d ) ).sub( here ).mul( A ).sub( tanE.mul( d ) ) ) ) );

				}

				big.addAssign( here.mul( weight ) );
				mid.addAssign( sqrt( a.lace( pq.div( 2.2 ), pflow.div( 2.2 ), 3, pgx.div( 2.2 ), pgy.div( 2.2 ) ).x ).mul( weight ) );
				occ.addAssign( shade.mul( weight ) );

			};
			// (smoothstep is exactly 0 and 1 outside its edges: each projection runs where it weighs)
			If( steep.lessThan( 1 ), () => pile( xz, flow, gx, gy, L.xz, float( 1 ).sub( steep ) ) );
			If( steep.greaterThan( 0 ), () => pile( qv, down, qgx, qgy, vec2( dot( L.xz, tangent ), L.y.mul( 1.1 ) ), steep ) );
			lumps.assign( big.mul( 0.6 ).add( mid.mul( 0.4 ) ) );
			reliefPat.assign( big.mul( A ).add( mid.mul( A * 0.45 ) ).add( float( 1 ).sub( lace.x ).mul( A * 0.12 ) ) );
			wwRelief.assign( reliefPat.mul( ww ) );
			wwShadow.assign( float( 1 ).sub( occ.mul( mix( float( 0.85 ), float( 0.7 ), steep ) ) ) );
			// the crevices between the lumps: hidden from the sky too
			wwCav.assign( mix( float( 0.5 ), float( 1 ), smoothstep( 0.05, 0.75, lumps ) ) );

		} );

		// White water: the aerated mass of a burst at the rock.
		// Dense and opaque, its surface boiling: lumps with shaded crevices, clusters of bubbles on
		// each; it tears and shows the water through only at its edges (ragged fingers, not a clean
		// boundary).
		const boil = lace.x.mul( 0.7 ).add( lace.z.mul( 0.3 ) );
		const wwEdge = smoothstep( 0.25, 0.75, ww.mul( 1.35 ).sub( boil.mul( 0.3 ) ).sub( float( 1 ).sub( lumps ).mul( 0.5 ) ) );
		const whitewater = ww.mul( 0.25 ).add( wwEdge.mul( 0.75 ) ).mul( float( 1 ).sub( boil ).mul( 0.12 ).add( 0.88 ) );

		// Foam carried by the water: a lacy web of strands and clusters of bubbles round holes; with
		// more foam the strands widen into a mat, as it spreads and thins it tears into filaments
		// (w the strands' half-width: they cover 6 % of the area at 0.1, 34 % at 0.3, 82 % at 0.6;
		// the holes' edges ragged with bubbles, their sizes differing from patch to patch)
		const c = sat( a.carried.add( max( a.coverage.sub( a.carried ).sub( a.fresh ), 0 ).mul( 0.5 ) ).sub( 0.05 ).div( 0.95 ) ).toVar();
		const w = max( pow( c, 1.4 ).mul( 0.9 ).mul( lace.z.mul( 0.5 ).add( 0.75 ) ).add( lace.y.sub( 0.5 ).mul( 0.06 ) ), 0 ).toVar();
		const soft = a.footprint.mul( 4.5 ).add( 0.05 );
		const mat = float( 1 ).sub( smoothstep( w.sub( soft ), w.add( soft ), lace.x ) ).mul( smoothstep( 0, 0.05, c ) );
		// scattered bubbles in the holes beside the strands
		const bub = lace.y.mul( smoothstep( w.add( 0.25 ), w, lace.x ) ).mul( smoothstep( 0.02, 0.2, c ) ).mul( 0.5 );
		// thin foam is translucent and uneven, thick foam opaque
		const inner = sat( w.sub( lace.x ).div( 0.25 ) ).toVar();
		const laceFoam = max( mat.mul( sat( inner.mul( 0.35 ).add( 0.45 ).add( lace.z.mul( 0.3 ) ) ) ), bub );

		// once a lace cell (~0.2 m) covers a few pixels, the pattern's mean
		const far = smoothstep( 0.03, 0.12, a.footprint ).toVar();
		// The white water's mean is no flat tone: its trail tears into patches the tumbling masses'
		// size (the lumps' big pattern, cells ~1.3 m), which stay visible long after the lace has
		// averaged out, and only its freshest core stays whole. The pattern's own mip levels take it
		// to its mean once a cell covers a few pixels; from there the trail's mean is the white water's.
		const wwFar = ww.mul( 0.95 ).toVar();
		If( ww.greaterThan( 0.02 ).and( far.greaterThan( 0 ) ), () => {

			const coarse = sqrt( a.lace( xz.div( 6 ), flow.div( 6 ), 2, gx.div( 6 ), gy.div( 6 ) ).x );
			const torn = smoothstep( 0.25, 0.75, ww.mul( 1.35 ).sub( float( 1 ).sub( coarse ).mul( 0.6 ) ) );
			wwFar.assign( mix( torn, ww, smoothstep( 0.4, 1.2, a.footprint ) ).mul( 0.95 ) );

		} );
		const average = max( sat( pow( w, 1.45 ).mul( 1.9 ) ).mul( 0.8 ), wwFar );
		const near = max( laceFoam, whitewater );
		// (faded in from the cover below which the surf's look is skipped: its white water starts at a
		// quarter of the fresh white water's amount, not at nothing, and where the white water thins
		// out over a beach's end that step drew a straight, hard edge across the open water)
		opacity.assign( mix( a.foam, mix( near, average, far ), a.surf.mul( smoothstep( SURF_COVER, SURF_COVER * 2.5, a.coverage ) ) ) );

		// the optical thickness (thin foam translucent, thick foam scattering as snow does) and a
		// relief for the lighting: lumpy boiling white water, thick foam higher than its thin edges
		density.assign( max( sat( c.mul( 1.3 ) ).mul( inner.mul( 0.5 ).add( 0.5 ) ), ww ) );
		const reliefThin = inner.mul( sat( c.mul( 1.5 ) ) ).toVar();
		const relief = reliefThin.mul( float( 1 ).sub( ww ) );
		wwOut.assign( ww.mul( float( 1 ).sub( far.mul( 0.6 ) ) ) );
		// far away the lumps average out: a mean shadowing of the churn instead
		wwShadow.assign( mix( wwShadow, float( 0.82 ), far ) );
		wwCav.assign( mix( wwCav, float( 0.8 ), far ) );
		wwRelief.mulAssign( float( 1 ).sub( far ) );
		height.assign( relief.add( a.bubbles.mul( 0.15 ) ).mul( a.surf ).mul( float( 1 ).sub( far ) ) );
		reliefK.assign( ww.mul( float( 1 ).sub( far ) ) );
		thinPat.assign( reliefThin );
		thinK.assign( float( 1 ).sub( ww ).mul( a.surf ).mul( float( 1 ).sub( far ) ) );
		bubPat.assign( a.bubbles.mul( 0.15 ) );
		bubK.assign( a.surf.mul( float( 1 ).sub( far ) ) );

	} );
	return {
		foam: opacity, density, height, surf: a.surf, ww: wwOut, relief: wwRelief, selfShadow: wwShadow, cavity: wwCav,
		reliefPat, reliefK, thinPat, thinK, bubPat, bubK,
	};

}

/** Henyey-Greenstein's phase function (1/sr) of the cosine of the scattering angle, asymmetry g. */
export const phaseHG = ( cosT: F, g: number ) => float( ( 1 - g * g ) / ( 4 * Math.PI ) ).div( pow( max( cosT.mul( - 2 * g ).add( 1 + g * g ), 1e-4 ), 1.5 ) );

/**
 * The foam's radiance (tidewater's surfFoamLight): a dense scatterer under a wrapped diffuse sun
 * (light diffuses through the bubbles) and the sky, darker in the dips of its bubbly relief, glowing
 * at its thin edges when backlit. N the surface's normal, L towards the sun, V towards the eye, `sun`
 * the sun's irradiance, `sky` the sky's irradiance over pi, P the world position. Takes screen
 * derivatives: call it in uniform control flow.
 */
export function surfFoamLight( info: FoamInfo, N: V3, L: V3, V: V3, sun: V3, sky: V3, P: V3 ): V3 {

	const ww = info.ww, cavity = info.cavity;
	// the relief's normal from the screen gradient of its height (Mikkelsen's surface gradient):
	// the thin foam's relief (in units of ~3 cm) and the white water's lumps (m), the patterns'
	// gradients alone scaled by their weights (`FoamInfo`)
	const kb = SURF_FOAM.bump * 0.04;
	const dpx = dFdx( P ), dpy = dFdy( P );
	const dhdx = dFdx( info.reliefPat ).mul( info.reliefK ).add( dFdx( info.thinPat ).mul( info.thinK ).add( dFdx( info.bubPat ).mul( info.bubK ) ).mul( kb ) );
	const dhdy = dFdy( info.reliefPat ).mul( info.reliefK ).add( dFdy( info.thinPat ).mul( info.thinK ).add( dFdy( info.bubPat ).mul( info.bubK ) ).mul( kb ) );
	const r1 = cross( dpy, N ), r2 = cross( N, dpx );
	const det = dot( dpx, r1 );
	const grad = r1.mul( dhdx ).add( r2.mul( dhdy ) ).mul( sign( det ) );
	const Nf = normalize( N.mul( abs( det ) ).sub( grad ).add( N.mul( 1e-6 ) ) );
	const NdL = dot( Nf, L );
	// foam lets light diffuse into it (wrapped lighting), churning white water much less: its sides
	// away from the sun shaded grey-blue by the sky, its caps sunlit, its crevices in its lumps' shadow
	const wrap = mix( float( 0.45 ), float( 0.12 ), ww );
	const diff = sat( NdL.mul( float( 1 ).sub( wrap ) ).add( wrap ) ).mul( mix( float( 1 ), info.selfShadow, ww ) );
	// the dips between the lumps are shaded by the lumps round them (the sky's occlusion)
	const ao = mix( mix( float( 1 ), info.height.mul( 0.3 ).add( 0.76 ), info.surf ), cavity, ww );
	// light through thin aerated water (torn edges, thin foam): green-white,
	// strongly forward-scattered
	const thin = float( 1 ).sub( info.density ).mul( 0.8 ).add( ww.mul( float( 1 ).sub( cavity ) ).mul( 0.3 ) );
	const trans = phaseHG( dot( V.negate(), L ), 0.55 ).mul( thin ).mul( 1.3 );
	const transCol = mix( vec3( 1 ), vec3( 0.6, 0.92, 0.82 ), ww.mul( 0.7 ).add( 0.3 ) );
	// light bounced round inside the churn (from its sunlit lumps) keeps the shaded foam from going
	// as dark and as blue as the open sky alone would make it
	const amb = mix( sky, vec3( luminance( sky ) ), ww.mul( 0.35 ) ).mul( ao ).add( sun.mul( ww.mul( 0.05 ) ).mul( ao ) );
	return sun.mul( diff.mul( mix( float( 1 ), sqrt( cavity ), ww ) ).div( Math.PI ).add( transCol.mul( trans ) ) ).add( amb ).mul( 0.86 );

}
