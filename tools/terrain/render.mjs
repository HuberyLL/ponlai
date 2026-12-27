// Draws triangles as a grey model on the CPU: the sun, the open sky and a little haze.
//
// The sky's light is counted, not guessed: the scene is looked at from many directions spread over
// the sky, and a place is lit by those that see it. `render( mesh, view )` gives { width, height,
// data }, 8-bit RGB. Only the first `mesh.casts` numbers of `mesh.idx`, if given, throw shadows.
// `tint( x, y, z, distance )` may give a place a colour of its own. The mesh's arrays lie in shared
// memory and every worker takes some directions.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

const GREY = [ 0.44, 0.425, 0.4 ];

const norm = ( v ) => { const l = Math.hypot( ...v ); return v.map( ( c ) => c / l ); };
const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];

/** Fills depth ( and, with `id`, the triangle ) for vertices already placed on a w x h plane. */
function raster( P, idx, w, h, y0, y1, depth, id ) {

	for ( let t = 0; t < idx.length; t += 3 ) {

		const a = idx[ t ] * 3, b = idx[ t + 1 ] * 3, c = idx[ t + 2 ] * 3;
		const ax = P[ a ], ay = P[ a + 1 ], bx = P[ b ], by = P[ b + 1 ], cx = P[ c ], cy = P[ c + 1 ], az = P[ a + 2 ], bz = P[ b + 2 ], cz = P[ c + 2 ];
		if ( az !== az || bz !== bz || cz !== cz ) continue;
		let lx = Math.ceil( Math.min( ax, bx, cx ) - 0.5 ), hx = Math.floor( Math.max( ax, bx, cx ) - 0.5 ), ly = Math.ceil( Math.min( ay, by, cy ) - 0.5 ), hy = Math.floor( Math.max( ay, by, cy ) - 0.5 );
		if ( lx < 0 ) lx = 0; if ( hx >= w ) hx = w - 1; if ( ly < y0 ) ly = y0; if ( hy >= y1 ) hy = y1 - 1;
		if ( lx > hx || ly > hy ) continue;
		const area = ( bx - ax ) * ( cy - ay ) - ( by - ay ) * ( cx - ax );
		if ( area === 0 ) continue;
		const k = 1 / area, e1x = ( by - cy ) * k, e1y = ( cx - bx ) * k, e2x = ( cy - ay ) * k, e2y = ( ax - cx ) * k;
		for ( let y = ly; y <= hy; y ++ ) {

			let u = ( lx + 0.5 - bx ) * e1x + ( y + 0.5 - by ) * e1y, v = ( lx + 0.5 - cx ) * e2x + ( y + 0.5 - cy ) * e2y;
			for ( let x = lx, o = ( y - y0 ) * w + lx; x <= hx; x ++, o ++, u += e1x, v += e2x ) {

				if ( u < - 1e-6 || v < - 1e-6 || u + v > 1.000001 ) continue;
				const z = u * az + v * bz + ( 1 - u - v ) * cz;
				if ( z < depth[ o ] ) {

					depth[ o ] = z;
					if ( id ) id[ o ] = t;

				}

			}

		}

	}

}

function work( { mesh, view, pixels, share, of } ) {

	const { pos, nor, idx } = mesh, { width: w, height: h, eye, target, fov } = view, n = pos.length / 3;
	const f = norm( [ target[ 0 ] - eye[ 0 ], target[ 1 ] - eye[ 1 ], target[ 2 ] - eye[ 2 ] ] ), r = norm( cross( f, [ 0, 1, 0 ] ) ), u = cross( r, f ), s = h / 2 / Math.tan( fov * Math.PI / 360 );
	const P = new Float32Array( n * 3 );
	if ( view.stage === 'see' ) {

		for ( let k = 0; k < n; k ++ ) {

			const x = pos[ 3 * k ] - eye[ 0 ], y = pos[ 3 * k + 1 ] - eye[ 1 ], z = pos[ 3 * k + 2 ] - eye[ 2 ], d = x * f[ 0 ] + y * f[ 1 ] + z * f[ 2 ];
			if ( d < 1 ) { P[ 3 * k + 2 ] = NaN; continue; }
			P[ 3 * k ] = w / 2 + s * ( x * r[ 0 ] + y * r[ 1 ] + z * r[ 2 ] ) / d;
			P[ 3 * k + 1 ] = h / 2 - s * ( x * u[ 0 ] + y * u[ 1 ] + z * u[ 2 ] ) / d;
			P[ 3 * k + 2 ] = - 1 / d;

		}
		const y0 = Math.floor( h * share / of ), y1 = Math.floor( h * ( share + 1 ) / of ), depth = new Float32Array( w * ( y1 - y0 ) ).fill( 0 ), id = new Int32Array( w * ( y1 - y0 ) ).fill( - 1 );
		raster( P, idx, w, h, y0, y1, depth, id );
		for ( let y = y0; y < y1; y ++ ) for ( let x = 0; x < w; x ++ ) {

			const o = ( y - y0 ) * w + x, p = 7 * ( y * w + x );
			if ( id[ o ] < 0 ) { pixels[ p + 3 ] = - 1; continue; }
			const d = - 1 / depth[ o ], q = [ ( x + 0.5 - w / 2 ) / s, ( h / 2 - y - 0.5 ) / s ];
			for ( let c = 0; c < 3; c ++ ) pixels[ p + c ] = eye[ c ] + d * ( f[ c ] + q[ 0 ] * r[ c ] + q[ 1 ] * u[ c ] );
			pixels[ p + 3 ] = d;
			// the normal of the three corners, weighed by how near the pixel lies to each
			let nx = 0, ny = 0, nz = 0;
			for ( let c = 0; c < 3; c ++ ) {

				const v = idx[ id[ o ] + c ] * 3, g = 1 / ( 1e-3 + ( P[ v ] - x - 0.5 ) ** 2 + ( P[ v + 1 ] - y - 0.5 ) ** 2 );
				nx += nor[ v ] * g; ny += nor[ v + 1 ] * g; nz += nor[ v + 2 ] * g;

			}
			const l = Math.hypot( nx, ny, nz ) || 1;
			pixels[ p + 4 ] = nx / l; pixels[ p + 5 ] = ny / l; pixels[ p + 6 ] = nz / l;

		}
		return {};

	}
	// light: for each direction, what it sees of the scene lies in its light
	const light = new Float32Array( w * h ), { box } = view, casts = mesh.casts ? idx.subarray( 0, mesh.casts ) : idx;
	for ( let q = share; q < view.lights.length; q += of ) {

		const { dir, power, size } = view.lights[ q ], a = norm( cross( dir, Math.abs( dir[ 1 ] ) > 0.95 ? [ 1, 0, 0 ] : [ 0, 1, 0 ] ) ), b = cross( a, dir );
		let ax = Infinity, bx = - Infinity, ay = Infinity, by = - Infinity;
		for ( let c = 0; c < 8; c ++ ) {

			const p = [ box[ c & 1 ? 3 : 0 ], box[ c & 2 ? 4 : 1 ], box[ c & 4 ? 5 : 2 ] ], x = dot( p, a ), y = dot( p, b );
			ax = Math.min( ax, x ); bx = Math.max( bx, x ); ay = Math.min( ay, y ); by = Math.max( by, y );

		}
		const k = size / Math.max( bx - ax, by - ay ), W = Math.ceil( ( bx - ax ) * k ), H = Math.ceil( ( by - ay ) * k ), depth = new Float32Array( W * H ).fill( Infinity ), bias = 1.6 / k;
		for ( let v = 0; v < n; v ++ ) {

			const x = pos[ 3 * v ], y = pos[ 3 * v + 1 ], z = pos[ 3 * v + 2 ];
			P[ 3 * v ] = ( x * a[ 0 ] + y * a[ 1 ] + z * a[ 2 ] - ax ) * k;
			P[ 3 * v + 1 ] = ( x * b[ 0 ] + y * b[ 1 ] + z * b[ 2 ] - ay ) * k;
			P[ 3 * v + 2 ] = - ( x * dir[ 0 ] + y * dir[ 1 ] + z * dir[ 2 ] );

		}
		raster( P, casts, W, H, 0, H, depth, null );
		for ( let o = 0; o < w * h; o ++ ) {

			const p = 7 * o;
			if ( pixels[ p + 3 ] < 0 ) continue;
			const nx = pixels[ p + 4 ], ny = pixels[ p + 5 ], nz = pixels[ p + 6 ], c = nx * dir[ 0 ] + ny * dir[ 1 ] + nz * dir[ 2 ];
			if ( c <= 0 ) continue;
			// a step off the surface, so that a slope does not shade itself
			const g = bias * 1.1, x = pixels[ p ] + nx * g, y = pixels[ p + 1 ] + ny * g, z = pixels[ p + 2 ] + nz * g;
			const X = Math.floor( ( x * a[ 0 ] + y * a[ 1 ] + z * a[ 2 ] - ax ) * k ), Y = Math.floor( ( x * b[ 0 ] + y * b[ 1 ] + z * b[ 2 ] - ay ) * k );
			if ( X >= 0 && Y >= 0 && X < W && Y < H && depth[ Y * W + X ] < - ( x * dir[ 0 ] + y * dir[ 1 ] + z * dir[ 2 ] ) - bias * 0.5 ) continue;
			light[ o ] += c * power;

		}

	}
	return { light };

}

export async function render( mesh, { width, height, eye, target, fov, sun = [ - 0.55, 0.62, 0.55 ], sky = 48, haze = 5200, grain = 2048, tint = null, threads = Math.max( 1, availableParallelism() - 1 ) } ) {

	const view = { width, height, eye, target, fov, stage: 'see' };
	const pixels = new Float32Array( new SharedArrayBuffer( width * height * 7 * 4 ) );
	const workers = Array.from( { length: threads }, () => new Worker( new URL( import.meta.url ), { workerData: 'render' } ) );
	const all = ( stage ) => Promise.all( workers.map( ( w, share ) => new Promise( ( done, fail ) => {

		w.once( 'message', done );
		w.once( 'error', fail );
		w.postMessage( { mesh, view: { ...view, ...stage }, pixels, share, of: threads } );

	} ) ) );
	await all( { stage: 'see' } );

	const box = [ Infinity, Infinity, Infinity, - Infinity, - Infinity, - Infinity ];
	for ( let q = 0; q < ( mesh.casts ?? mesh.idx.length ); q ++ ) for ( let c = 0; c < 3; c ++ ) {

		const p = mesh.pos[ 3 * mesh.idx[ q ] + c ];
		box[ c ] = Math.min( box[ c ], p );
		box[ c + 3 ] = Math.max( box[ c + 3 ], p );

	}
	const lights = [], s = norm( sun );
	for ( let k = 0; k < sky; k ++ ) {

		// evenly spread over the upper half, each worth the same share of an even sky
		const y = ( k + 0.5 ) / sky, a = k * 2.399963, r = Math.sqrt( 1 - y * y );
		lights.push( { dir: [ r * Math.cos( a ), y, r * Math.sin( a ) ], power: ( 0.75 + 0.5 * y ) * 0.6 * 2 / sky, size: Math.round( grain * 0.5 ) } );

	}
	for ( let k = 0; k < 6; k ++ ) { const a = k * 2.4, r = 0.011 * Math.sqrt( k + 0.5 ); lights.push( { dir: norm( [ s[ 0 ] + r * Math.cos( a ), s[ 1 ] + r * Math.sin( a ), s[ 2 ] - r * Math.cos( a ) ] ), power: 1.75 / 6, size: grain } ); }
	const parts = await all( { stage: 'light', lights, box } );
	for ( const w of workers ) await w.terminate();

	const data = new Uint8Array( width * height * 3 ), f = norm( [ target[ 0 ] - eye[ 0 ], target[ 1 ] - eye[ 1 ], target[ 2 ] - eye[ 2 ] ] ), t = Math.tan( fov * Math.PI / 360 );
	for ( let o = 0; o < width * height; o ++ ) {

		const y = Math.floor( o / width ), up = f[ 1 ] + ( 0.5 - y / height ) * 2 * t, air = [ 0.80, 0.83, 0.86 ], high = [ 0.52, 0.61, 0.72 ], q = Math.max( 0, Math.min( 1, up * 2.2 + 0.1 ) );
		const d = pixels[ 7 * o + 3 ], colour = d >= 0 && tint?.( pixels[ 7 * o ], pixels[ 7 * o + 1 ], pixels[ 7 * o + 2 ], d ) || GREY;
		for ( let c = 0; c < 3; c ++ ) {

			let v = air[ c ] + ( high[ c ] - air[ c ] ) * q;
			if ( d >= 0 ) {

				let l = 0;
				for ( const p of parts ) l += p.light[ o ];
				l = colour[ c ] * ( l + 0.05 );
				const fog = 1 - Math.exp( - d / haze ) * 1;
				v = l * ( 1 - fog ) + air[ c ] * 0.92 * fog;

			}
			// a little noise, or the sky falls into bands
			const n = Math.imul( o * 3 + c + 1, 0x9e3779b1 ), dither = ( ( n ^ ( n >>> 15 ) ) >>> 0 ) / 4294967296;
			data[ 3 * o + c ] = Math.min( 255, Math.floor( 255 * Math.pow( Math.min( 1, v / ( 1 + 0.12 * v ) ), 1 / 2.2 ) + dither ) );

		}

	}
	return { width, height, data };

}

if ( ! isMainThread && workerData === 'render' ) parentPort.on( 'message', ( m ) => {

	const r = work( m );
	parentPort.postMessage( r, r.light ? [ r.light.buffer ] : [] );

} );
