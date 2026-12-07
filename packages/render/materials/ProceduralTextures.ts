/*!
 * hash12 and hash22 are "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW).
 * SPDX-FileCopyrightText: Copyright (c) 2014 David Hoskins
 * SPDX-License-Identifier: MIT
 *
 * The sand layer's grain and fbm (`sandBake`) adapted from tidewater by Daniel Greenheck
 * (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import {
	Fn, If, Loop, uv, texture, uniform, float, int, vec2, vec3, vec4, normalize, fract, floor, dot, mod, mix,
	length, smoothstep, sin, abs, pow, max, clamp,
} from 'three/tsl';
import { fetchAsset } from '../FetchAsset.ts';
import { filterSurface } from './TextureFiltering.ts';
import { laceTexture } from '../ocean/SurfFoam.ts';

// Tileable detail textures baked on the GPU once at startup: rock, moss and sand.
//
// Tileable detail textures baked on the GPU once at startup (no image files):
//   heights   R rock (beds, fractures)   G moss cushions   B sand ripples   A lichen spots
//   normalsA  RG rock normal             BA moss normal
//   normalsB  RG sand normal             B crack mask      A low-frequency variation
//   lace      the surf's lace (ocean/SurfFoam.ts `laceTexture`, generated on the CPU), upsampled:
//             the swash's foam on the sand reads it here, so the sand takes no binding of its own
//   sand      RG the grain's slope (`SAND_GRAIN_SLOPE`)   B the beach sand's grain   A smooth fbm
//             (`sandBake`: tidewater's sand grain and its generic fbm)
// All periodic over [0, 1), mipmapped, anisotropic. Each is baked into a 2D target of its own (the
// normals read the heights), then every level of the five is copied into the layers of one array
// texture (`DETAIL_LAYER`), which the materials read: one binding where there were four, the same
// texels and the same filtering, so the terrain's fragment stage keeps slots free under WebGPU's 16
// sampled textures.
// The scans' texture arrays are loaded here too (`scanArray`): the scene names the files, a layer
// each, and what each layer is (the island's: GroundTextures.ts).

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type I = THREE.Node<'int'>;

export const hash22 = Fn( ( [ p ]: [ V2 ] ) => {

	const a = fract( vec3( p.x, p.y, p.x ).mul( vec3( 0.1031, 0.1030, 0.0973 ) ) ).toVar();
	a.addAssign( dot( a, a.yzx.add( 33.33 ) ) );
	return fract( a.xx.add( a.yz ).mul( a.zy ) ).mul( 2 ).sub( 1 );

} ).setLayout( { name: 'hash22', type: 'vec2', inputs: [ { name: 'p', type: 'vec2' } ] } );

/** A hash of a 2D point to 0..1 (Hoskins's hash12, one scale on every axis). */
export const hash12 = Fn( ( [ p ]: [ V2 ] ) => {

	const a = fract( vec3( p.x, p.y, p.x ).mul( 0.1031 ) ).toVar();
	a.addAssign( dot( a, a.yzx.add( 33.33 ) ) );
	return fract( a.x.add( a.y ).mul( a.z ) );

} ).setLayout( { name: 'hash12', type: 'float', inputs: [ { name: 'p', type: 'vec2' } ] } );

// gradient noise with an integer period
export const pnoise = Fn( ( [ p, per ]: [ V2, V2 ] ) => {

	const i = floor( p ).toVar();
	const f = fract( p ).toVar();
	const u = f.mul( f ).mul( f ).mul( f.mul( f.mul( 6 ).sub( 15 ) ).add( 10 ) );
	const ga = dot( hash22( mod( i, per ) ), f );
	const gb = dot( hash22( mod( i.add( vec2( 1, 0 ) ), per ) ), f.sub( vec2( 1, 0 ) ) );
	const gc = dot( hash22( mod( i.add( vec2( 0, 1 ) ), per ) ), f.sub( vec2( 0, 1 ) ) );
	const gd = dot( hash22( mod( i.add( vec2( 1, 1 ) ), per ) ), f.sub( vec2( 1, 1 ) ) );
	return mix( mix( ga, gb, u.x ), mix( gc, gd, u.x ), u.y ).mul( 1.4 );

} ).setLayout( { name: 'pnoise', type: 'float', inputs: [ { name: 'p', type: 'vec2' }, { name: 'per', type: 'vec2' } ] } );

const pfbm = Fn( ( [ q, per0, oct ]: [ V2, F, I ] ) => {

	const s = float( 0 ).toVar(), a = float( 0.5 ).toVar(), n = float( 0 ).toVar(), per = float( per0 ).toVar();
	Loop( { start: int( 0 ), end: oct, type: 'int', condition: '<' }, () => {

		s.addAssign( a.mul( pnoise( q.mul( per ), vec2( per ) ) ) );
		n.addAssign( a );
		a.mulAssign( 0.5 );
		per.mulAssign( 2 );

	} );
	return s.div( n );

} ).setLayout( { name: 'pfbm', type: 'float', inputs: [ { name: 'q', type: 'vec2' }, { name: 'per0', type: 'float' }, { name: 'oct', type: 'int' } ] } );

const fbm = ( q: V2, per: number, oct: number ) => pfbm( q, float( per ), int( oct ) );

// periodic cellular noise: F1, F2
const pcell = Fn( ( [ q, per ]: [ V2, F ] ) => {

	const p = q.mul( per );
	const i = floor( p ).toVar();
	const f = fract( p ).toVar();
	const f1 = float( 9 ).toVar(), f2 = float( 9 ).toVar();
	Loop( { start: int( - 1 ), end: int( 1 ), condition: '<=' }, { start: int( - 1 ), end: int( 1 ), condition: '<=' }, ( { i: y, j: x } ) => {

		const o = vec2( float( x ), float( y ) );
		const d = length( o.add( 0.5 ).add( hash22( mod( i.add( o ), vec2( per ) ) ).mul( 0.42 ) ).sub( f ) ).toVar();
		If( d.lessThan( f1 ), () => {

			f2.assign( f1 );
			f1.assign( d );

		} ).ElseIf( d.lessThan( f2 ), () => {

			f2.assign( d );

		} );

	} );
	return vec2( f1, f2 );

} ).setLayout( { name: 'pcell', type: 'vec2', inputs: [ { name: 'q', type: 'vec2' }, { name: 'per', type: 'float' } ] } );

const heightBake = ( q: V2 ) => Fn( () => {

	// rock: weathered, bedded, with two joint sets (one near-vertical) and solution pits
	const warp = fbm( q.add( 0.31 ), 3, 3 ).toVar();
	const beds = smoothstep( 0.1, 0.9, sin( q.y.mul( 6 ).add( warp.mul( 0.8 ) ).mul( 6.2831853 ) ).mul( 0.5 ).add( 0.5 ) );
	const fr = float( 1 ).sub( abs( pnoise( q.mul( 4 ).add( vec2( warp.mul( 0.7 ) ) ), vec2( 4 ) ) ) );
	const fr2 = float( 1 ).sub( abs( pnoise( vec2( q.x.mul( 9 ), q.y.mul( 2 ) ).add( vec2( warp.mul( 1.3 ), 0 ) ), vec2( 9, 2 ) ) ) );
	const fractures = max( pow( fr, 40 ), pow( fr2, 50 ).mul( 0.8 ) );
	const pits = float( 1 ).sub( smoothstep( 0, 0.35, pcell( q, float( 26 ) ).x ) );
	const rock = fbm( q, 4, 7 ).mul( 0.24 ).add( 0.52 ).add( beds.mul( 0.06 ) ).sub( fractures.mul( 0.14 ) ).sub( pits.mul( 0.04 ) ).add( fbm( q, 48, 3 ).mul( 0.025 ) );
	// moss cushions: overlapping rounded lumps with fine fibres
	const m1 = pcell( q, float( 22 ) ), m2 = pcell( q.add( 0.37 ), float( 41 ) );
	const moss = float( 1 ).sub( smoothstep( 0, 0.85, m1.x ) ).mul( 0.4 )
		.add( float( 1 ).sub( smoothstep( 0, 0.7, m2.x ) ).mul( 0.25 ) )
		.add( fbm( q, 96, 3 ).mul( 0.2 ) )
		.add( fbm( q, 8, 4 ).mul( 0.5 ).add( 0.5 ).mul( 0.25 ) );
	// sand ripples: asymmetric crests, warped, with bifurcations
	const rw = fbm( q.add( 0.71 ), 2, 4 ).mul( 1.6 ).add( fbm( q, 8, 2 ).mul( 0.25 ) );
	const ph = fract( q.x.mul( 11 ).add( q.y.mul( 3 ) ).add( rw ) ).toVar();
	const ripple = smoothstep( 0, 0.72, ph ).mul( float( 1 ).sub( smoothstep( 0.72, 1, ph ) ) );
	const sand = ripple.mul( 0.75 ).add( fbm( q, 128, 2 ).mul( 0.5 ).add( 0.5 ).mul( 0.25 ) );
	// lichen and pale crust spots
	const lich = smoothstep( 0.2, 0.55, fbm( q.add( 0.13 ), 14, 4 ) ).mul( smoothstep( - 0.1, 0.4, fbm( q, 4, 2 ) ) );
	return vec4( clamp( rock, 0, 1 ), clamp( moss, 0, 1 ), clamp( sand, 0, 1 ), lich );

} )();

// crack mask and low-frequency variation for normalsB
const crackBake = ( q: V2 ) => Fn( () => {

	const warp = fbm( q.add( 0.31 ), 3, 3 ).toVar();
	const fr = float( 1 ).sub( abs( pnoise( q.mul( 4 ).add( vec2( warp.mul( 0.7 ) ) ), vec2( 4 ) ) ) );
	const fr2 = float( 1 ).sub( abs( pnoise( vec2( q.x.mul( 9 ), q.y.mul( 2 ) ).add( vec2( warp.mul( 1.3 ), 0 ) ), vec2( 9, 2 ) ) ) );
	return vec2( max( pow( fr, 40 ), pow( fr2, 50 ).mul( 0.8 ) ), fbm( q.add( 0.5 ), 2, 4 ).mul( 0.5 ).add( 0.5 ) );

} )();

// The beach sand's grain and a smooth fbm, as tidewater's detail texture has them (its
// world/terrain/DetailTextures.js, channels B and A): the grain is gradient noise of 180 and 90 cells
// a tile, 0.45 + 0.2 ( 0.55 n180 + 0.45 n90 ) (its sparse pebbles left out); the fbm five octaves
// from 4 cells a tile, 0.5 + 0.55 fbm. (Its seeds are ours: the second octave's lattice and the
// fbm's tile are offset, so neither repeats the other noises here.) The grain's slope d/du, d/dv (a tile's units) is taken from
// the same function at half a texel each way and stored over SAND_GRAIN_SLOPE about 0.5, so a
// material bends its normal by it where tidewater takes the screen derivatives of the height.
/** The grain's slope (per tile) that the sand layer's RG store as 0 and 1. */
export const SAND_GRAIN_SLOPE = 160;
const sandGrain = Fn( ( [ q ]: [ V2 ] ) => pnoise( q.mul( 180 ), vec2( 180 ) ).mul( 0.55 ).add( pnoise( q.mul( 90 ).add( vec2( 37.5, 11.5 ) ), vec2( 90 ) ).mul( 0.45 ) ).mul( 0.2 ).add( 0.45 ) )
	.setLayout( { name: 'sandGrain', type: 'float', inputs: [ { name: 'q', type: 'vec2' } ] } );
const sandBake = ( q: V2, size: number ) => Fn( () => {

	const e = 0.5 / size;
	const du = sandGrain( q.add( vec2( e, 0 ) ) ).sub( sandGrain( q.sub( vec2( e, 0 ) ) ) ).div( 2 * e );
	const dv = sandGrain( q.add( vec2( 0, e ) ) ).sub( sandGrain( q.sub( vec2( 0, e ) ) ) ).div( 2 * e );
	const slope = vec2( du, dv ).div( SAND_GRAIN_SLOPE ).mul( 0.5 ).add( 0.5 );
	return vec4( clamp( slope, 0, 1 ), clamp( sandGrain( q ), 0, 1 ), clamp( fbm( q.add( vec2( 0.37, 0.61 ) ), 4, 5 ).mul( 0.55 ).add( 0.5 ), 0, 1 ) );

} )();

export interface DetailTextures {
	// the baked maps: each a layer of one array texture (`DETAIL_LAYER`), sampled as
	// `texture( tex.heights, uv )`
	heights: THREE.TextureNode;
	lace: THREE.TextureNode;
	normalsA: THREE.TextureNode;
	normalsB: THREE.TextureNode;
	sand: THREE.TextureNode;
	// the scans, a layer per file given: colour (sRGB) and detail (normal x, y and roughness)
	scanAlbedo: THREE.DataArrayTexture;
	scanDetail: THREE.DataArrayTexture;
}

/** The baked maps' layers in their array texture. */
export const DETAIL_LAYER = { heights: 0, normalsA: 1, normalsB: 2, lace: 3, sand: 4 } as const;

// The scans' texels on a side. One array per map (colour, detail), a layer per scan, keeps a
// material that reads several within WebGPU's 16 sampled textures.
const SCAN_SIZE = 1024;

// A scan's pixels, decoded as stored (no colour conversion; the detail maps carry no alpha, so
// the canvas's premultiplied storage keeps them exact), bottom row first as a loaded texture's
// flipped upload has them.
async function scanPixels( path: string ): Promise<Uint8ClampedArray> {

	const blob = await ( await fetchAsset( `textures/${ path }` ) ).blob();
	const bitmap = await createImageBitmap( blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' } );
	const canvas = new OffscreenCanvas( SCAN_SIZE, SCAN_SIZE );
	const context = canvas.getContext( '2d' )!;
	context.drawImage( bitmap, 0, 0, SCAN_SIZE, SCAN_SIZE );
	bitmap.close();
	return context.getImageData( 0, 0, SCAN_SIZE, SCAN_SIZE ).data;

}

async function scanArray( files: readonly string[], suffix: string, colorSpace: string ): Promise<THREE.DataArrayTexture> {

	const layers = await Promise.all( files.map( ( file ) => scanPixels( file + suffix ) ) );
	const data = new Uint8Array( SCAN_SIZE * SCAN_SIZE * 4 * layers.length );
	layers.forEach( ( pixels, i ) => data.set( pixels, i * SCAN_SIZE * SCAN_SIZE * 4 ) );
	const map = new THREE.DataArrayTexture( data, SCAN_SIZE, SCAN_SIZE, layers.length );
	map.colorSpace = colorSpace;
	map.wrapS = map.wrapT = THREE.RepeatWrapping;
	map.magFilter = THREE.LinearFilter;
	map.minFilter = THREE.LinearMipmapLinearFilter;
	map.generateMipmaps = true;
	filterSurface( map, 8 );
	map.needsUpdate = true;
	return map;

}

// texels on a side of the baked detail layers
export const DETAIL_SIZE = 1024;

/** Bakes the detail maps and loads the scans `scans` names, a layer each in that order: files
 * under the assets' textures/, without the map's suffix (`_albedo.jpg`, `_detail.png`). */
export async function bakeProceduralTextures( renderer: THREE.WebGPURenderer, scans: readonly string[], size = DETAIL_SIZE ): Promise<DetailTextures> {

	const make = ( name: string ) => {

		const rt = new THREE.RenderTarget( size, size, {
			type: THREE.UnsignedByteType, generateMipmaps: true,
			minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
			wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false,
			// (the bakes read it a texel per pixel, where the filter's ratio changes nothing; the array
			// it is copied into is filtered: `detailArray`)
			anisotropy: 8,
		} );
		rt.texture.name = name;
		return rt;

	};

	const heights = make( 'heights' ), normalsA = make( 'normalsA' ), normalsB = make( 'normalsB' ), lace = make( 'lace' ), sand = make( 'sand' );
	const quad = new THREE.QuadMesh( new THREE.NodeMaterial() );
	const render = ( rt: THREE.RenderTarget, node: THREE.Node ) => {

		const mat = new THREE.NodeMaterial();
		mat.fragmentNode = node;
		quad.material = mat;
		renderer.setRenderTarget( rt );
		quad.render( renderer );
		mat.dispose();

	};

	const prev = renderer.getRenderTarget();
	render( heights, heightBake( uv() ) );

	// normals from the height channels: relief (m) / texel size (m) per channel
	const strength = uniform( new THREE.Vector3( 18.0, 8.0, 9.0 ) );
	const tH = heights.texture;
	const e = 1 / size;
	const l = texture( tH, uv().sub( vec2( e, 0 ) ) ), r = texture( tH, uv().add( vec2( e, 0 ) ) );
	const d = texture( tH, uv().sub( vec2( 0, e ) ) ), u = texture( tH, uv().add( vec2( 0, e ) ) );
	const dx = r.sub( l ).mul( 0.5 * size / 1024 ), dy = u.sub( d ).mul( 0.5 * size / 1024 );
	const nr = normalize( vec3( dx.r.mul( strength.x ).negate(), dy.r.mul( strength.x ).negate(), 1 ) );
	const nm = normalize( vec3( dx.g.mul( strength.y ).negate(), dy.g.mul( strength.y ).negate(), 1 ) );
	const ns = normalize( vec3( dx.b.mul( strength.z ).negate(), dy.b.mul( strength.z ).negate(), 1 ) );
	render( normalsA, vec4( nr.xy.mul( 0.5 ).add( 0.5 ), nm.xy.mul( 0.5 ).add( 0.5 ) ) );
	const cl = crackBake( uv() );
	render( normalsB, vec4( ns.xy.mul( 0.5 ).add( 0.5 ), cl.x, cl.y ) );
	const laceMap = laceTexture();
	render( lace, texture( laceMap, uv() ).level( float( 0 ) ) );
	render( sand, sandBake( uv(), size ) );

	renderer.setRenderTarget( prev );
	const detail = detailArray( renderer, [ heights, normalsA, normalsB, lace, sand ], size );
	const layer = ( i: number ) => texture( detail ).depth( int( i ) );

	// Scans supply what the generated textures do not (the island's: the stone's irregular mineral
	// relief, the ground's soil and fallen leaves). Keep the detail maps linear.
	const [ scanAlbedo, scanDetail ] = await Promise.all( [ scanArray( scans, '_albedo.jpg', THREE.SRGBColorSpace ), scanArray( scans, '_detail.png', THREE.NoColorSpace ) ] );
	return {
		heights: layer( DETAIL_LAYER.heights ), lace: layer( DETAIL_LAYER.lace ),
		normalsA: layer( DETAIL_LAYER.normalsA ), normalsB: layer( DETAIL_LAYER.normalsB ), sand: layer( DETAIL_LAYER.sand ), scanAlbedo, scanDetail,
	};

}

// The baked targets' every level copied into the layers of one array texture (in DETAIL_LAYER's
// order), with the targets' sampler; the targets are freed. The array is allocated with its mips
// and its own generation turned off before the copies, so its levels are the targets' box-filtered
// mips exactly (a copy into level 0 would otherwise regenerate them).
function detailArray( renderer: THREE.WebGPURenderer, targets: THREE.RenderTarget[], size: number ): THREE.Texture {

	const array = new THREE.RenderTarget( size, size, {
		depth: targets.length, type: THREE.UnsignedByteType, generateMipmaps: true,
		minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
		wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false,
	} );
	array.texture.name = 'detail';
	filterSurface( array.texture, 8 );
	renderer.initRenderTarget( array );
	array.texture.generateMipmaps = false;
	const levels = Math.floor( Math.log2( size ) ) + 1;
	const region = new THREE.Box2();
	const at = new THREE.Vector3();
	targets.forEach( ( rt, i ) => {

		for ( let level = 0; level < levels; level ++ ) {

			const s = Math.max( size >> level, 1 );
			region.min.set( 0, 0 );
			region.max.set( s, s );
			// eslint-disable-next-line ponlai/history-on-graph -- a bake at load: the baked targets' levels go into an array's layers, which no frame reads as a history
			renderer.copyTextureToTexture( rt.texture, array.texture, region, at.set( 0, 0, i ), level, level );

		}
		rt.dispose();

	} );
	return array.texture;

}
