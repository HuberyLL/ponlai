// How far off the first thing is in every place of the cameras' pictures, and by that what of a mesh they see.
//
// All that is grown is drawn into them on the processor, by many threads into one memory; then a triangle
// stays if one of its corners lies no further off than what is in the picture round it. The rest hides
// behind that or looks away, and is most of it: a wall of blocks has as many faces inside its cracks as outside.
import { rayOf } from './seen.mjs';

/** how many places a picture is high, and how much more of the land than the page's it shows, for what moves a little at its edges */
const HIGH = 1080, WIDER = 1.05;

/** A camera's eye: where a place falls in its picture, and how far off it is. */
function eyeOf( view, far ) {

	const h = HIGH, w = Math.round( h * 16 / 9 ), ray = rayOf( view ), f = ray( 0, 0 ), t = Math.tan( view.fov * Math.PI / 360 ) * WIDER, [ X, Y, Z ] = view.eye, l = Math.hypot( f[ 0 ], f[ 2 ] ), r = [ - f[ 2 ] / l, f[ 0 ] / l ], up = [ - r[ 1 ] * f[ 1 ], r[ 1 ] * f[ 0 ] - r[ 0 ] * f[ 2 ], r[ 0 ] * f[ 1 ] ], s = h / 2 / t;
	return {
		w, h, far, X, Y, Z,
		see( x, y, z, out, o ) {

			const a = x - X, b = y - Y, c = z - Z, d = a * f[ 0 ] + b * f[ 1 ] + c * f[ 2 ];
			out[ o + 2 ] = d;
			if ( d < 0.05 ) return;
			out[ o ] = w / 2 + ( a * r[ 0 ] + c * r[ 1 ] ) / d * s;
			out[ o + 1 ] = h / 2 - ( a * up[ 0 ] + b * up[ 1 ] + c * up[ 2 ] ) / d * s;

		},
	};

}

/** the memory that the pictures of so many cameras need, for every thread to have the same */
export const pictureMemory = ( views ) => views.map( () => new Float32Array( new SharedArrayBuffer( HIGH * Math.round( HIGH * 16 / 9 ) * 4 ) ).fill( Infinity ) );

/** how much further off than what is in the picture a seen corner may be reckoned, metres at a distance of `d` */
const slack = ( d ) => 0.02 + 0.003 * d;

export class Pictures {

	constructor( views, memory ) {

		this.eyes = views.map( ( v, i ) => eyeOf( v, memory[ i ] ) );
		this.spare = new Float32Array( 0 );

	}

	seen( eye, position ) {

		if ( this.spare.length < position.length ) this.spare = new Float32Array( position.length );
		const out = this.spare;
		for ( let o = 0; o < position.length; o += 3 ) eye.see( position[ o ], position[ o + 1 ], position[ o + 2 ], out, o );
		return out;

	}

	/** A mesh without the triangles that look away from every camera, or lie outside every picture. */
	facing( { position, index } ) {

		const { eyes } = this, to = [];
		for ( let f = 0; f < index.length; f += 3 ) {

			const a = index[ f ] * 3, b = index[ f + 1 ] * 3, c = index[ f + 2 ] * 3, ax = position[ a ], ay = position[ a + 1 ], az = position[ a + 2 ], ux = position[ b ] - ax, uy = position[ b + 1 ] - ay, uz = position[ b + 2 ] - az, vx = position[ c ] - ax, vy = position[ c + 1 ] - ay, vz = position[ c + 2 ] - az;
			const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
			for ( const { X, Y, Z } of eyes ) if ( ( X - ax ) * nx + ( Y - ay ) * ny + ( Z - az ) * nz > 0 ) { to.push( index[ f ], index[ f + 1 ], index[ f + 2 ] ); break; }

		}
		return Uint32Array.from( to );

	}

	/** Draws a mesh into every picture. */
	draw( { position, index } ) {

		for ( const eye of this.eyes ) {

			const { w, h, far } = eye, p = this.seen( eye, position );
			for ( let f = 0; f < index.length; f += 3 ) {

				const a = index[ f ] * 3, b = index[ f + 1 ] * 3, c = index[ f + 2 ] * 3, da = p[ a + 2 ], db = p[ b + 2 ], dc = p[ c + 2 ];
				if ( da < 0.05 || db < 0.05 || dc < 0.05 ) continue;
				const ax = p[ a ], ay = p[ a + 1 ], bx = p[ b ] - ax, by = p[ b + 1 ] - ay, cx = p[ c ] - ax, cy = p[ c + 1 ] - ay, turn = bx * cy - by * cx;
				if ( turn === 0 ) continue;
				const x0 = Math.max( 0, Math.ceil( ax + Math.min( 0, bx, cx ) - 0.5 ) ), x1 = Math.min( w - 1, Math.floor( ax + Math.max( 0, bx, cx ) - 0.5 ) ), y0 = Math.max( 0, Math.ceil( ay + Math.min( 0, by, cy ) - 0.5 ) ), y1 = Math.min( h - 1, Math.floor( ay + Math.max( 0, by, cy ) - 0.5 ) );
				for ( let y = y0; y <= y1; y ++ ) for ( let x = x0; x <= x1; x ++ ) {

					const u = x + 0.5 - ax, v = y + 0.5 - ay, s = ( u * cy - v * cx ) / turn, t = ( bx * v - by * u ) / turn;
					if ( s < 0 || t < 0 || s + t > 1 ) continue;
					const d = da + ( db - da ) * s + ( dc - da ) * t, k = y * w + x;
					if ( d < far[ k ] ) far[ k ] = d;

				}

			}

		}

	}

	/** Whether a ball of radius `r` is in any picture and not all behind what is there. */
	ball( x, y, z, r ) {

		const p = this.one;
		for ( const eye of this.eyes ) {

			const { w, h, far } = eye;
			eye.see( x, y, z, p, 0 );
			const d = p[ 2 ];
			if ( d < - r ) continue;
			if ( d < 2 * r + 0.1 ) return true;
			const R = Math.ceil( r / d * h ) + 1, x0 = Math.max( 0, Math.floor( p[ 0 ] - R ) ), x1 = Math.min( w - 1, Math.floor( p[ 0 ] + R ) ), y0 = Math.max( 0, Math.floor( p[ 1 ] - R ) ), y1 = Math.min( h - 1, Math.floor( p[ 1 ] + R ) ), step = Math.max( 1, R >> 2 );
			for ( let b = y0; b <= y1; b += step ) for ( let a = x0; a <= x1; a += step ) if ( d - r <= far[ b * w + a ] + slack( d ) ) return true;

		}
		return false;

	}
	one = new Float32Array( 3 );

	/** The corners of a mesh that a camera sees, marked with 1. */
	corners( position ) {

		const marks = new Uint8Array( position.length / 3 );
		for ( const eye of this.eyes ) {

			const { w, h, far } = eye, p = this.seen( eye, position );
			for ( let v = 0, o = 0; v < marks.length; v ++, o += 3 ) {

				const d = p[ o + 2 ], x = Math.floor( p[ o ] ), y = Math.floor( p[ o + 1 ] );
				if ( marks[ v ] || d < 0.05 || x < 0 || y < 0 || x >= w || y >= h ) continue;
				let most = 0;
				for ( let b = Math.max( 0, y - 1 ); b <= Math.min( h - 1, y + 1 ); b ++ ) for ( let a = Math.max( 0, x - 1 ); a <= Math.min( w - 1, x + 1 ); a ++ ) most = Math.max( most, far[ b * w + a ] );
				if ( d <= most + slack( d ) ) marks[ v ] = 1;

			}

		}
		return marks;

	}

	/** A mesh without the triangles no camera sees, and without the corners that then have none; null if nothing is left. `per` is how many numbers each of its arrays holds for a corner. */
	left( mesh, per ) {

		const { index } = mesh, marks = this.corners( mesh.position ), to = new Int32Array( marks.length ).fill( - 1 ), kept = [];
		let n = 0;
		for ( let f = 0; f < index.length; f += 3 ) {

			if ( ! marks[ index[ f ] ] && ! marks[ index[ f + 1 ] ] && ! marks[ index[ f + 2 ] ] ) continue;
			for ( let c = 0; c < 3; c ++ ) { const v = index[ f + c ]; if ( to[ v ] < 0 ) to[ v ] = n ++; kept.push( to[ v ] ); }

		}
		if ( ! n ) return null;
		const out = { index: Uint32Array.from( kept ) };
		for ( const [ key, k ] of Object.entries( per ) ) {

			const from = mesh[ key ], a = out[ key ] = new from.constructor( n * k );
			for ( let v = 0; v < to.length; v ++ ) if ( to[ v ] >= 0 ) for ( let e = 0; e < k; e ++ ) a[ to[ v ] * k + e ] = from[ v * k + e ];

		}
		return out;

	}

}
