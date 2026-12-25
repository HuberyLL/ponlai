// The sand of a sea floor, and what lies on it: ripples the waves have drawn, crumbs of shell in
// their troughs, and pieces of dead coral that thin out from the reef's foot.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony, LIKE_SKIN } from './Colony.ts';
import { Hull } from './Hull.ts';
import { type Piece, addCrumb, addPiece } from './Rubble.ts';
import { edgeOf } from './Shade.ts';

/** Where the sand lies: a rectangle, its height in it before the waves have shaped it, and how far a place is from the rock, metres ( below 0 inside it ). `cell`: its grid, for a place too large for the bed's own. */
export interface Ground { low: readonly [ number, number ]; high: readonly [ number, number ]; height( x: number, z: number ): number; rock( x: number, y: number, z: number ): number; cell?: number }

export interface Bed {
	surface: string;
	cell: number;
	/** its slow rises: over how many metres, and how high */
	swell: readonly { over: number; high: number }[];
	/** ripples: metres from crest to crest and how high; the way the waves run, radians; how they wind; and what share of the sand has them */
	ripples: { length: number; high: number; way: number; wind: number; share: number };
	/** small unevenness */
	grain: readonly { over: number; high: number }[];
	/** how high the sand is swept up against the rock, metres */
	bank: number;
	/** the sand beyond the place, only to be seen from afar: how far it runs on, metres, and its grid */
	far: { reach: number; cell: number };
	/** crumbs: how many a square metre where they gather, how big, metres */
	crumbs: { surface: string; per: number; size: Span; kinds: number };
	/** pieces of dead coral: by the rock's foot how many a square metre, over what distance they thin out, and the least there are anywhere */
	pieces: { piece: Piece; kinds: number; per: number; fades: number; least: number; size: Span }[];
}

export interface Laid { colony: Colony; /** the sand's height once the waves have shaped it */ height( x: number, z: number ): number }

/** The sand round the place, coarse: rings of points that start on its rim and stand further apart the further out they lie. */
function far( { reach, cell }: Bed[ 'far' ], { low, high }: Ground, height: ( x: number, z: number ) => number ): [ Float32Array, Uint32Array, Float32Array, Float32Array ] {

	const mx = ( low[ 0 ] + high[ 0 ] ) / 2, mz = ( low[ 1 ] + high[ 1 ] ) / 2, hx = ( high[ 0 ] - low[ 0 ] ) / 2, hz = ( high[ 1 ] - low[ 1 ] ) / 2, around = Math.ceil( 8 * Math.max( hx, hz ) / cell ), position: number[] = [], index: number[] = [];
	let rings = 0;
	for ( let r = 0; r < reach; r += cell * ( 1 + 6 * r / reach ), rings ++ ) for ( let j = 0; j <= around; j ++ ) {

		// (from the rectangle's rim out to a round)
		const a = ( j % around ) / around * 6.283185, c = Math.cos( a ), s = Math.sin( a ), k = 1 / Math.max( Math.abs( c ) / hx, Math.abs( s ) / hz ), x = mx + c * ( k + r ), z = mz + s * ( k + r );
		position.push( x, height( x, z ) - ( r === 0 ? 0.004 : 0 ), z );
		if ( rings > 0 && j > 0 ) {

			const d = position.length / 3 - 1, b = d - around - 1;
			index.push( b - 1, d, d - 1, b - 1, b, d );

		}

	}
	const n = position.length / 3;
	return [ Float32Array.from( position ), Uint32Array.from( index ), new Float32Array( n ).fill( 0.4 ), new Float32Array( n ).fill( 1 ) ];

}

export function layBed( t: Bed, ground: Ground, seed: number ): Laid {

	const colony = new Colony(), rng = mulberry32( seed ), n = rng() * 70, { ripples: r } = t, cell = ground.cell ?? t.cell, cx = Math.cos( r.way ), cz = Math.sin( r.way );
	const edge = edgeOf( r.share );
	const height = ( x: number, z: number ): number => {

		let h = ground.height( x, z );
		for ( const s of t.swell ) h += s.high * noise3( x / s.over + n, z / s.over, 1.7 );
		const near = ground.rock( x, h, z ), wind = r.wind * ( noise3( x * 1.7, z * 1.7 + n, 0 ) + 0.35 * noise3( x * 5.1 + n, z * 5.1, 0 ) ), phase = 6.283 * ( ( x * cx + z * cz ) / r.length + wind ), where = smoothstep( edge - 0.15, edge + 0.2, noise3( x * 0.6 + n, 4.4, z * 0.6 ) );
		// (a sharp crest and a wide trough, as waves that run back and forth leave them)
		const crest = ( 1 - Math.abs( Math.sin( phase / 2 ) ) ) ** 1.35;
		h += r.high * where * ( crest - 0.33 ) * ( 0.75 + 0.5 * noise3( x * 3.3, z * 3.3, n ) ) * smoothstep( 0.02, 0.35, near );
		for ( const g of t.grain ) h += g.high * noise3( x / g.over, z / g.over, n );
		// (the sand is swept up against the rock, and scoured out a hand's breadth before it)
		h += t.bank * Math.exp( - Math.max( 0, near ) / 0.05 ) - 0.02 * Math.exp( - ( ( ( near - 0.16 ) / 0.1 ) ** 2 ) );
		return h;

	};
	const nx = Math.round( ( ground.high[ 0 ] - ground.low[ 0 ] ) / cell ), nz = Math.round( ( ground.high[ 1 ] - ground.low[ 1 ] ) / cell ), m = nz + 1, position = new Float32Array( ( nx + 1 ) * m * 3 ), age = new Float32Array( ( nx + 1 ) * m ), light = new Float32Array( ( nx + 1 ) * m ), off = new Float32Array( ( nx + 1 ) * m ), index = new Uint32Array( nx * nz * 6 );
	for ( let i = 0, q = 0; i <= nx; i ++ ) for ( let j = 0; j <= nz; j ++, q ++ ) {

		const x = ground.low[ 0 ] + i * cell, z = ground.low[ 1 ] + j * cell;
		position[ q * 3 ] = x;
		position[ q * 3 + 1 ] = height( x, z );
		position[ q * 3 + 2 ] = z;
		off[ q ] = ground.rock( x, position[ q * 3 + 1 ], z );
		age[ q ] = 0.35 + 0.35 * noise3( x * 2.3 + n, z * 2.3, 3 ) + 0.15 * noise3( x * 11, z * 11 + n, 3 );
		light[ q ] = 1 + 0.05 * noise3( x * 30, z * 30, n );

	}
	for ( let i = 0, o = 0; i < nx; i ++ ) for ( let j = 0; j < nz; j ++ ) {

		const a = i * m + j, b = a + 1, c = a + m, d = c + 1;
		for ( const v of [ a, b, d, a, d, c ] ) index[ o ++ ] = v;

	}
	const out = new Hull( ...far( t.far, ground, height ) );
	out.write( colony.mesh.surface( t.surface ), { own: 0.5 } );
	const hull = new Hull( position, index, age, light ), normals = hull.normals, own = rng();
	hull.write( colony.mesh.surface( t.surface ), { own } );
	/** sets a thing down on the sand, on whichever side it falls */
	const set = ( p: Vec, kind: number, size: number, sunk: number, tone: number ) => {

		const at = ( Math.round( ( p[ 0 ] - ground.low[ 0 ] ) / cell ) * m + Math.round( ( p[ 2 ] - ground.low[ 1 ] ) / cell ) ) * 3, up: Vec = unit( [ normals[ at ] + 0.2 * gauss( rng ), normals[ at + 1 ], normals[ at + 2 ] + 0.2 * gauss( rng ) ] ), a = rng() * 6.283, x = squareTo( [ Math.cos( a ), 0, Math.sin( a ) ], up );
		colony.place( [ p[ 0 ], p[ 1 ] + sunk * size, p[ 2 ] ], x, up, size, kind, [ LIKE_SKIN + tone, vary( rng, 0.1 ), 0.4 * gauss( rng ), own ] );

	};
	const { crumbs } = t, chips = colony.kindsOf( crumbs, crumbs.kinds, ( mesh ) => addCrumb( mesh, crumbs.surface, rng ) ), least = Math.sqrt( 0.6 / crumbs.per );
	for ( const s of hull.strew( rng, least, ( i ) => {

		const x = position[ i * 3 ], z = position[ i * 3 + 2 ];
		if ( off[ i ] < 0.01 ) return 0;
		// (they gather in the troughs and in drifts; elsewhere the sand is nearly clean)
		const drift = noise3( x * 1.6 + n, 9, z * 1.6 ) + 0.5 * noise3( x * 6, 9 + n, z * 6 ) + 0.5 * Math.exp( - off[ i ] / 0.25 );
		return least * mix( 4.5, 1, smoothstep( - 0.25, 0.45, drift ) );

	}, 3 ) ) set( s.p, chips[ Math.floor( rng() * chips.length ) ], crumbs.size[ 0 ] + ( crumbs.size[ 1 ] - crumbs.size[ 0 ] ) * rng() ** 3, 0.12, 0.2 * gauss( rng ) );
	for ( const { piece, kinds, per, fades, least: some, size } of t.pieces ) {

		const numbers = colony.kindsOf( piece, kinds, ( mesh ) => addPiece( mesh, piece, rng ) ), room = Math.sqrt( 0.6 / per ), long = ( piece.radius[ 0 ] + piece.radius[ 1 ] ) / 2;
		for ( const s of hull.strew( rng, room, ( i ) => {

			if ( off[ i ] < 0.01 ) return 0;
			const x = position[ i * 3 ], z = position[ i * 3 + 2 ], lies = Math.max( some, Math.exp( - off[ i ] / fades ) * ( 1 + 1.4 * noise3( x * 2.1, z * 2.1, n ) ) );
			return room / Math.sqrt( Math.max( 0.004, Math.min( 1, lies ) ) );

		}, 4 ) ) {

			const k = mix( size[ 0 ], size[ 1 ], rng() ** 1.4 );
			set( s.p, numbers[ Math.floor( rng() * numbers.length ) ], k, long * piece.flat * ( 0.9 * rng() - 0.15 ), 0.12 * gauss( rng ) );

		}

	}
	return { colony, height };

}
