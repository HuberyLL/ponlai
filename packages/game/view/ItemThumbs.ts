import * as THREE from 'three/webgpu';
import { layThumb } from './Pieces.ts';
import { PropBuilder } from './Props.ts';

// An item's picture for the interface: its own model on the island, drawn small on the CPU.
//
// An item's picture (docs/design/ui.md, Items; tools/game/verify-item-pictures.mjs checks them): the
// heap its kind lies in on the island (Pieces.ts, the same table PileView lays), laid small
// (Pieces.ts layThumb) and drawn from one fixed view in one fixed light, so every kind reads alike
// and a new kind has its picture with no drawing of its own.
//
// It is drawn on the CPU, not by the renderer: the heaps are a few thousand flat-coloured facets,
// which a z-buffer rasterizer draws in milliseconds, so a picture needs no pipeline of its own, no
// render target and no wait for a shader to compile at load. It is drawn on first use and kept.
//
// The look: a view from 35° above, near enough (EYE heap radii) that a long heap's near end, its cut
// ends showing, is drawn larger than its far end; the key light from the upper left and in front,
// warm, a cool sky light over what the heap does not hide from it (its vertices' `ao`: PropBuilder),
// a little bounce from below, then exposed and put through a soft shoulder into sRGB. The edges are
// supersampled (SS² samples a pixel). The heap is fitted to the square with a margin, centred, so a
// long kind (a log, a culm) fills it along its diagonal (layThumb turns it so).
//
// Rules: deterministic (no randomness, no clock): a kind's picture is the same on every load. Only
// the item's model decides what it shows: the interface draws no item of its own.

/** The picture's side (px): drawn once at this size, scaled down by the page. */
export const THUMB = 128;
const SS = 3, MARGIN = 0.04;
const ELEVATION = 35 * Math.PI / 180;
// the lights (linear), as directions toward them in the view's frame (x right, y up, z toward the viewer)
const KEY = new THREE.Vector3( - 0.55, 0.7, 0.45 ).normalize(), KEY_COLOUR = [ 2.5, 2.3, 1.95 ];
const SKY_COLOUR = [ 0.75, 0.85, 1.0 ], BOUNCE = new THREE.Vector3( 0.2, - 1, 0.3 ).normalize(), BOUNCE_COLOUR = [ 0.18, 0.17, 0.12 ];
const EXPOSURE = 1;
// the eye's distance, in the heap's radii: near enough that a long heap's near end is drawn larger
const EYE = 2.2;

export interface Pixels { width: number; height: number; data: Uint8ClampedArray }

const srgb = ( c: number ) => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** ( 1 / 2.4 ) - 0.055;
// a soft shoulder: linear in the dark, rolling off toward white
const shoulder = ( c: number ) => c < 0.6 ? c : 0.6 + 0.4 * ( 1 - Math.exp( - ( c - 0.6 ) / 0.4 ) );

/** A kind's picture as RGBA pixels (straight alpha), THUMB square. */
export function thumbPixels( kind: string, size = THUMB ): Pixels {

	const b = new PropBuilder();
	layThumb( b, kind );
	const g = b.geometry( `thumb:${ kind }` );
	const pos = g.getAttribute( 'position' ).array as Float32Array, nor = g.getAttribute( 'normal' ).array as Float32Array;
	const col = g.getAttribute( 'color' ).array as Float32Array, ao = g.getAttribute( 'ao' ).array as Float32Array;
	const n = pos.length / 3;
	// the view: turned about y by nothing (layThumb lays the heap for this view), tilted down
	const view = new THREE.Matrix4().makeRotationX( ELEVATION );
	const p = new THREE.Vector3(), q = new THREE.Vector3();
	const sx = new Float32Array( n ), sy = new Float32Array( n ), rw = new Float32Array( n ), lit = new Float32Array( n * 3 );
	let x0 = Infinity, x1 = - Infinity, y0 = Infinity, y1 = - Infinity;
	// the eye, on the view's axis at a few times the heap's size from its middle
	const { center, radius } = g.boundingSphere!, eye = radius * EYE, mid = center.clone().applyMatrix4( view );
	for ( let i = 0; i < n; i ++ ) {

		p.fromArray( pos, i * 3 ).applyMatrix4( view ).sub( mid );
		const near = eye / ( eye - p.z );
		sx[ i ] = p.x * near;
		sy[ i ] = p.y * near;
		// (the reciprocal of its distance from the eye: linear across the screen, as the depth and the
		// perspective-correct weights need it)
		rw[ i ] = 1 / ( eye - p.z );
		x0 = Math.min( x0, sx[ i ] );
		x1 = Math.max( x1, sx[ i ] );
		y0 = Math.min( y0, sy[ i ] );
		y1 = Math.max( y1, sy[ i ] );
		q.fromArray( nor, i * 3 ).transformDirection( view );
		const key = Math.max( q.dot( KEY ), 0 ), sky = ao[ i ] * ( 0.55 + 0.45 * q.y ), bounce = Math.max( q.dot( BOUNCE ), 0 );
		for ( let c = 0; c < 3; c ++ ) lit[ i * 3 + c ] = col[ i * 3 + c ] * ( key * KEY_COLOUR[ c ] + sky * SKY_COLOUR[ c ] + bounce * BOUNCE_COLOUR[ c ] ) * EXPOSURE;

	}
	g.dispose();
	// fitted to the square, centred, on the supersampled grid (y down)
	const side = size * SS, fit = side * ( 1 - 2 * MARGIN ) / Math.max( x1 - x0, y1 - y0, 1e-6 );
	const ox = side / 2 - ( x0 + x1 ) / 2 * fit, oy = side / 2 + ( y0 + y1 ) / 2 * fit;
	for ( let i = 0; i < n; i ++ ) {

		sx[ i ] = ox + sx[ i ] * fit;
		sy[ i ] = oy - sy[ i ] * fit;

	}
	const depth = new Float32Array( side * side ).fill( - Infinity ), rgb = new Float32Array( side * side * 3 );
	for ( let t = 0; t < n; t += 3 ) {

		const ax = sx[ t ], ay = sy[ t ], bx = sx[ t + 1 ], by = sy[ t + 1 ], cx = sx[ t + 2 ], cy = sy[ t + 2 ];
		const area = ( bx - ax ) * ( cy - ay ) - ( by - ay ) * ( cx - ax );
		if ( Math.abs( area ) < 1e-9 ) continue;
		const i0 = Math.max( Math.floor( Math.min( ax, bx, cx ) ), 0 ), i1 = Math.min( Math.ceil( Math.max( ax, bx, cx ) ), side - 1 );
		const j0 = Math.max( Math.floor( Math.min( ay, by, cy ) ), 0 ), j1 = Math.min( Math.ceil( Math.max( ay, by, cy ) ), side - 1 );
		for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

			const px = i + 0.5, py = j + 0.5;
			// barycentric weights (both windings: the facets are seen from either side)
			const w0 = ( ( bx - px ) * ( cy - py ) - ( by - py ) * ( cx - px ) ) / area;
			const w1 = ( ( cx - px ) * ( ay - py ) - ( cy - py ) * ( ax - px ) ) / area;
			const w2 = 1 - w0 - w1;
			if ( w0 < 0 || w1 < 0 || w2 < 0 ) continue;
			// the nearest wins (the largest reciprocal distance); the colour, perspective-correct
			const a0 = w0 * rw[ t ], a1 = w1 * rw[ t + 1 ], a2 = w2 * rw[ t + 2 ], near = a0 + a1 + a2, k = j * side + i;
			if ( near <= depth[ k ] ) continue;
			depth[ k ] = near;
			for ( let c = 0; c < 3; c ++ ) rgb[ k * 3 + c ] = ( a0 * lit[ t * 3 + c ] + a1 * lit[ ( t + 1 ) * 3 + c ] + a2 * lit[ ( t + 2 ) * 3 + c ] ) / near;

		}

	}
	// down to the picture: the samples' colours averaged over those covered (in linear light, then
	// encoded), coverage as alpha
	const data = new Uint8ClampedArray( size * size * 4 );
	for ( let j = 0; j < size; j ++ ) for ( let i = 0; i < size; i ++ ) {

		let r = 0, gg = 0, bb = 0, covered = 0;
		for ( let v = 0; v < SS; v ++ ) for ( let u = 0; u < SS; u ++ ) {

			const k = ( j * SS + v ) * side + i * SS + u;
			if ( depth[ k ] === - Infinity ) continue;
			covered ++;
			r += shoulder( rgb[ k * 3 ] );
			gg += shoulder( rgb[ k * 3 + 1 ] );
			bb += shoulder( rgb[ k * 3 + 2 ] );

		}
		if ( covered === 0 ) continue;
		const o = ( j * size + i ) * 4;
		data[ o ] = srgb( r / covered ) * 255;
		data[ o + 1 ] = srgb( gg / covered ) * 255;
		data[ o + 2 ] = srgb( bb / covered ) * 255;
		data[ o + 3 ] = covered / ( SS * SS ) * 255;

	}
	return { width: size, height: size, data };

}

const urls = new Map<string, string>();

/** A kind's picture as a URL an image can show (drawn on first use, then kept). */
export function itemThumb( kind: string ): string {

	let url = urls.get( kind );
	if ( url === undefined ) {

		const { width, height, data } = thumbPixels( kind );
		const canvas = document.createElement( 'canvas' );
		canvas.width = width;
		canvas.height = height;
		canvas.getContext( '2d' )!.putImageData( new ImageData( data as Uint8ClampedArray<ArrayBuffer>, width, height ), 0, 0 );
		url = canvas.toDataURL();
		urls.set( kind, url );

	}
	return url;

}
