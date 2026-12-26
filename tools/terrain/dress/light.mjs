// What the sky gives each place of a land, straight and off the rock: the renderer's probes ( packages/render/lighting/ProbeFormat.ts ).
//
// Each probe sends rays through the land's shape. A ray that gets out carries the sky; one that ends on
// rock or ground carries what that sends back, which it had from the probes round it a round before: so
// each round adds one more bounce, and the light finds its way round the corners of a cave ( the method of
// Majercik and others, "Dynamic Diffuse Global Illumination with Ray-Traced Irradiance Fields", JCGT 2019 ).
// The sky is white and even here: the renderer multiplies in the real one, and the sun, every frame.
import { META_VEC4, PROBE_STRIDE, shBasis } from '../../../packages/render/lighting/ProbeFormat.ts';

export const RAYS = 192;
/** the light a face gives its probe, by the bands: a clamped cosine's */
const LOBE = [ Math.PI, 2 * Math.PI / 3, 2 * Math.PI / 3, 2 * Math.PI / 3, Math.PI / 4, Math.PI / 4, Math.PI / 4, Math.PI / 4, Math.PI / 4 ];

const WAYS = new Float64Array( RAYS * 3 ), BASIS = new Float64Array( RAYS * 9 );
for ( let r = 0; r < RAYS; r ++ ) {

	const y = 1 - ( 2 * r + 1 ) / RAYS, s = Math.sqrt( 1 - y * y ), a = r * Math.PI * ( 3 - Math.sqrt( 5 ) );
	WAYS.set( [ s * Math.cos( a ), y, s * Math.sin( a ) ], r * 3 );
	shBasis( WAYS[ r * 3 ], WAYS[ r * 3 + 1 ], WAYS[ r * 3 + 2 ], BASIS, r * 9 );

}

/** Distances from the rock on a lattice, read between its points. */
export class Room {

	constructor( { x0, y0, z0, cell, nx, ny, nz, data } ) {

		Object.assign( this, { x0, y0, z0, cell, nx, ny, nz, data } );

	}

	/** whether a place is so far in that all it is read from is there */
	holds( x, y, z ) {

		const u = ( x - this.x0 ) / this.cell, v = ( y - this.y0 ) / this.cell, w = ( z - this.z0 ) / this.cell;
		return u >= 1 && v >= 1 && w >= 1 && u < this.nx - 2 && v < this.ny - 2 && w < this.nz - 2;

	}

	at( x, y, z ) {

		const { nx, data } = this, nxy = nx * this.ny, u = ( x - this.x0 ) / this.cell, v = ( y - this.y0 ) / this.cell, w = ( z - this.z0 ) / this.cell, i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k, n = ( k * this.ny + j ) * nx + i;
		const p = data[ n ] + ( data[ n + 1 ] - data[ n ] ) * a, q = data[ n + nx ] + ( data[ n + nx + 1 ] - data[ n + nx ] ) * a, r = data[ n + nxy ] + ( data[ n + nxy + 1 ] - data[ n + nxy ] ) * a, o = data[ n + nxy + nx ] + ( data[ n + nxy + nx + 1 ] - data[ n + nxy + nx ] ) * a, e = p + ( q - p ) * b;
		return e + ( r + ( o - r ) * b - e ) * c;

	}

	/**
	 * Makes no place deeper in the rock than it is far from the air, which is measured from point to point,
	 * there and back over the lattice: a block of cracked rock does not know how thin the one before it is
	 * ( packages/terrain/kernel/ground.ts `wornAt` ), and takes itself for deep where it is nearly outside.
	 */
	measure() {

		const { data, nx, ny, nz, cell } = this, nxy = nx * ny, back = [];
		for ( let k = - 1; k < 1; k ++ ) for ( let j = - 1; j < 2; j ++ ) for ( let i = - 1; i < 2; i ++ ) if ( k < 0 || j < 0 || ( j === 0 && i < 0 ) ) back.push( [ k * nxy + j * nx + i, cell * Math.hypot( i, j, k ) ] );
		const inner = ( told ) => { for ( let k = 1; k < nz - 1; k ++ ) for ( let j = 1; j < ny - 1; j ++ ) for ( let i = 1, n = k * nxy + j * nx + 1; i < nx - 1; i ++, n ++ ) if ( data[ n ] < 0 ) told( n ); };
		inner( ( n ) => { for ( const o of [ 1, nx, nxy ] ) for ( const m of [ n - o, n + o ] ) if ( data[ m ] >= 0 ) data[ n ] = Math.max( data[ n ], data[ n ] * cell / ( data[ m ] - data[ n ] ) ); } );
		inner( ( n ) => { for ( const [ o, far ] of back ) if ( data[ n + o ] < 0 ) data[ n ] = Math.max( data[ n ], data[ n + o ] - far ); } );
		for ( let k = nz - 2; k > 0; k -- ) for ( let j = ny - 2; j > 0; j -- ) for ( let i = nx - 2, n = k * nxy + j * nx + i; i > 0; i --, n -- ) if ( data[ n ] < 0 ) for ( const [ o, far ] of back ) if ( data[ n - o ] < 0 ) data[ n ] = Math.max( data[ n ], data[ n - o ] - far );
		return this;

	}

	/** the way out of the rock at a place */
	way( x, y, z, out ) {

		const e = 0.6 * this.cell, a = this.at( x + e, y, z ) - this.at( x - e, y, z ), b = this.at( x, y + e, z ) - this.at( x, y - e, z ), c = this.at( x, y, z + e ) - this.at( x, y, z - e ), l = Math.hypot( a, b, c ) || 1;
		out[ 0 ] = a / l;
		out[ 1 ] = b / l;
		out[ 2 ] = c / l;

	}

}

/** Where the probes of rows `from` to `to` ( of z ) stand: moved out of rock that is less than half a step deep, none in deeper rock. */
export function settle( room, { x0, y0, z0, spacing, nx, ny, probes }, from, to ) {

	const n = new Float64Array( 3 );
	for ( let k = from; k < to; k ++ ) for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const o = ( ( k * ny + j ) * nx + i ) * PROBE_STRIDE + META_VEC4 * 4, x = x0 + i * spacing, y = y0 + j * spacing, z = z0 + k * spacing, d = room.holds( x, y, z ) ? room.at( x, y, z ) : 6;
		let move = 0;
		if ( d < 0.25 * spacing ) move = 0.25 * spacing - d;
		if ( move > 0.6 * spacing ) continue;
		if ( move > 0 ) {

			room.way( x, y, z, n );
			const X = x + n[ 0 ] * move, Y = y + n[ 1 ] * move, Z = z + n[ 2 ] * move;
			if ( room.at( X, Y, Z ) < 0.05 * spacing ) continue;
			probes.set( [ n[ 0 ] * move, n[ 1 ] * move, n[ 2 ] * move ], o );

		}
		probes[ o + 3 ] = 1;

	}

}

/** The light at a face from the probes round it, white sky over white ground being 1 for each colour: what it takes in over pi. */
function fell( { x0, y0, z0, spacing, nx, ny, nz }, from, x, y, z, n, out ) {

	const u = Math.min( Math.max( ( x - x0 ) / spacing, 0 ), nx - 1.001 ), v = Math.min( Math.max( ( y - y0 ) / spacing, 0 ), ny - 1.001 ), w = Math.min( Math.max( ( z - z0 ) / spacing, 0 ), nz - 1.001 ), i = u | 0, j = v | 0, k = w | 0;
	let sum = 0;
	out.fill( 0 );
	shBasis( n[ 0 ], n[ 1 ], n[ 2 ], FACE, 0 );
	for ( let c = 0; c < 8; c ++ ) {

		const a = c & 1, b = c >> 1 & 1, e = c >> 2, o = ( ( ( k + e ) * ny + j + b ) * nx + i + a ) * PROBE_STRIDE;
		if ( from[ o + META_VEC4 * 4 + 3 ] === 0 ) continue;
		// (a probe behind the face knows little of its light)
		const dx = i + a - u, dy = j + b - v, dz = k + e - w, l = Math.hypot( dx, dy, dz ) || 1, faces = ( ( dx * n[ 0 ] + dy * n[ 1 ] + dz * n[ 2 ] ) / l + 1 ) / 2, g = ( a ? u - i : 1 - u + i ) * ( b ? v - j : 1 - v + j ) * ( e ? w - k : 1 - w + k ) * ( faces * faces + 0.05 );
		if ( ! ( g > 1e-6 ) ) continue;
		sum += g;
		for ( let q = 0; q < 9; q ++ ) {

			const f = g * LOBE[ q ] * FACE[ q ] / Math.PI, p = o + q * 4, sky = from[ p ];
			out[ 0 ] += f * ( sky + from[ p + 1 ] );
			out[ 1 ] += f * ( sky + from[ p + 2 ] );
			out[ 2 ] += f * ( sky + from[ p + 3 ] );

		}

	}
	for ( let q = 0; q < 3; q ++ ) out[ q ] = sum > 0 ? Math.max( 0, out[ q ] / sum ) : 0;

}
const FACE = new Float64Array( 9 );

/** One round for the probes of rows `from` to `to`: reads the last round's from `before`, writes this one's. `albedo( n, y )` is what the face sends back of each colour. */
export function round( room, lattice, before, from, to, albedo ) {

	const { x0, y0, z0, spacing, nx, ny, probes } = lattice, n = new Float64Array( 3 ), lit = new Float64Array( 3 ), sum = new Float64Array( 36 ), W = 4 * Math.PI / RAYS;
	for ( let k = from; k < to; k ++ ) for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const o = ( ( k * ny + j ) * nx + i ) * PROBE_STRIDE, m = o + META_VEC4 * 4;
		if ( probes[ m + 3 ] === 0 ) continue;
		const X = x0 + i * spacing + probes[ m ], Y = y0 + j * spacing + probes[ m + 1 ], Z = z0 + k * spacing + probes[ m + 2 ];
		sum.fill( 0 );
		for ( let r = 0; r < RAYS; r ++ ) {

			const a = WAYS[ r * 3 ], b = WAYS[ r * 3 + 1 ], c = WAYS[ r * 3 + 2 ];
			let t = 0, x = X, y = Y, z = Z, met = false;
			for ( let s = 0; s < 400 && room.holds( x, y, z ); s ++ ) {

				const d = room.at( x, y, z );
				if ( d < 0.04 && t > 0 ) { met = true; break; }
				t += Math.max( 0.15 * room.cell, 0.9 * d );
				x = X + a * t;
				y = Y + b * t;
				z = Z + c * t;

			}
			let sky = 0;
			if ( ! met ) {

				// (out of the land that is known: the sky above, and open ground below)
				if ( b > 0 ) sky = 1;
				else { n[ 0 ] = 0; n[ 1 ] = 1; n[ 2 ] = 0; lit.fill( 1 ); }

			} else {

				room.way( x, y, z, n );
				fell( lattice, before, x + n[ 0 ] * 0.4 * spacing, y + n[ 1 ] * 0.4 * spacing, z + n[ 2 ] * 0.4 * spacing, n, lit );

			}
			const back = sky ? null : albedo( n );
			for ( let q = 0; q < 9; q ++ ) {

				const f = W * BASIS[ r * 9 + q ];
				if ( sky ) sum[ q * 4 ] += f;
				else for ( let e = 0; e < 3; e ++ ) sum[ q * 4 + 1 + e ] += f * back[ e ] * lit[ e ];

			}

		}
		probes.set( sum, o );

	}

}

/** Gives the probes that stand in rock their neighbours' mean, so that nothing dark is read through a wall. */
export function fillIn( { nx, ny, nz, probes } ) {

	const at = ( i, j, k ) => ( ( k * ny + j ) * nx + i ) * PROBE_STRIDE, M = META_VEC4 * 4 + 3;
	let left = [], done = new Uint8Array( nx * ny * nz );
	for ( let q = 0; q < done.length; q ++ ) if ( probes[ q * PROBE_STRIDE + M ] > 0 ) done[ q ] = 1; else left.push( q );
	while ( left.length ) {

		const next = [], found = [];
		for ( const q of left ) {

			const i = q % nx, j = Math.floor( q / nx ) % ny, k = Math.floor( q / nx / ny ), sum = new Float32Array( 36 );
			let n = 0;
			for ( const [ a, b, c ] of [ [ 1, 0, 0 ], [ - 1, 0, 0 ], [ 0, 1, 0 ], [ 0, - 1, 0 ], [ 0, 0, 1 ], [ 0, 0, - 1 ] ] ) {

				if ( i + a < 0 || j + b < 0 || k + c < 0 || i + a >= nx || j + b >= ny || k + c >= nz || ! done[ ( ( k + c ) * ny + j + b ) * nx + i + a ] ) continue;
				const o = at( i + a, j + b, k + c );
				for ( let e = 0; e < 36; e ++ ) sum[ e ] += probes[ o + e ];
				n ++;

			}
			if ( n ) found.push( [ q, sum.map( ( v ) => v / n ) ] ); else next.push( q );

		}
		if ( ! found.length ) break;
		for ( const [ q, sum ] of found ) { probes.set( sum, q * PROBE_STRIDE ); done[ q ] = 1; }
		left = next;

	}

}

/** The probe of open level ground that sends back `albedo`: what every place outside the lattice reads. */
export function openProbe( albedo ) {

	const p = new Float32Array( PROBE_STRIDE ), a = 0.282095 * 2 * Math.PI, b = 0.488603 * Math.PI;
	p.set( [ a, ...albedo.map( ( v ) => a * v ), b, ...albedo.map( ( v ) => - b * v ) ] );
	p[ META_VEC4 * 4 + 3 ] = 1;
	return p;

}

/** The face `off` metres outside the rock ( below 0: in it ), as a mesh: a point in each cell it runs through. */
export function shellOf( room, off ) {

	const { nx, ny, nz, cell, x0, y0, z0, data } = room, nxy = nx * ny, at = new Int32Array( nxy * nz ).fill( - 1 ), position = [], index = [];
	for ( let k = 0; k < nz - 1; k ++ ) for ( let j = 0; j < ny - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

		const n = k * nxy + j * nx + i, v = [ 0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1 ].map( ( o ) => data[ n + o ] - off );
		let x = 0, y = 0, z = 0, e = 0;
		for ( let c = 0; c < 8; c ++ ) for ( let a = 1; a < 8; a <<= 1 ) {

			if ( c & a || v[ c ] < 0 === v[ c | a ] < 0 ) continue;
			const t = v[ c ] / ( v[ c ] - v[ c | a ] );
			x += ( c & 1 ) + ( a === 1 ? t : 0 );
			y += ( c >> 1 & 1 ) + ( a === 2 ? t : 0 );
			z += ( c >> 2 ) + ( a === 4 ? t : 0 );
			e ++;

		}
		if ( ! e ) continue;
		at[ n ] = position.length / 3;
		position.push( x0 + ( i + x / e ) * cell, y0 + ( j + y / e ) * cell, z0 + ( k + z / e ) * cell );

	}
	for ( let k = 1; k < nz - 1; k ++ ) for ( let j = 1; j < ny - 1; j ++ ) for ( let i = 1; i < nx - 1; i ++ ) {

		const n = k * nxy + j * nx + i, inside = data[ n ] < off;
		for ( const [ o, a, b ] of [ [ 1, nx, nxy ], [ nx, nxy, 1 ], [ nxy, 1, nx ] ] ) {

			if ( inside === data[ n + o ] < off ) continue;
			const p = at[ n - a - b ], q = at[ n - b ], r = at[ n ], s = at[ n - a ];
			if ( p < 0 || q < 0 || r < 0 || s < 0 ) continue;
			index.push( ...( inside ? [ p, q, r, p, r, s ] : [ p, r, q, p, s, r ] ) );

		}

	}
	const normal = new Int8Array( position.length / 3 * 4 ), w = new Float64Array( 3 );
	for ( let v = 0; v < position.length / 3; v ++ ) {

		if ( ! room.holds( position[ v * 3 ], position[ v * 3 + 1 ], position[ v * 3 + 2 ] ) ) { normal[ v * 4 + 1 ] = 127; continue; }
		room.way( position[ v * 3 ], position[ v * 3 + 1 ], position[ v * 3 + 2 ], w );
		for ( let a = 0; a < 3; a ++ ) normal[ v * 4 + a ] = Math.round( w[ a ] * 127 );

	}
	return { position: Float32Array.from( position ), normal, index: Uint32Array.from( index ) };

}
