// The loose ground: soil, sand and gravel, and the stones that lie in it.
//
// It is a height over the plane. The land's own rise and fall comes first, then what has shaped it (feet
// along a path), then what has gathered at the feet of the stones: nothing lies on the ground as on a
// table, soil and sand are heaped against it. Stones longer than about two centimetres are stones, grown
// as rock is (Rock.ts) and laid here from the largest down: few large, many small, each at rest on the
// ground or on larger ones and part sunk; what is smaller is in the ground's own grain (Grain.ts).
//
// A stone's place depends on the seed and on the larger stones near it, so any part of the ground may be
// laid alone. The skin is the rocks' own (Skin.ts), which goes by hollows, heights and slopes: a stone's
// foot is a hollow, and grime, damp and moss find it.
import { noise3, smoothstep } from '../util/noise.ts';
import { type Roll, type Stone, halfOf, roll } from './Body.ts';
import type { GrainNumbers } from './Grain.ts';
import { type Body, chance } from './Mass.ts';
import { type ReliefNumbers, relief } from './Relief.ts';
import { type RockMesh, SKIN_VALUES, type Spot } from './Rock.ts';
import { type SkinNumbers, skinOf } from './Skin.ts';

/** Stones of one kind on the ground. */
export interface StoneSet {
	/** the kind's name; it is grown at each of these lengths, metres, `each` different stones a length */
	kind: string;
	grown: readonly number[];
	each: number;
	/** the largest one's length and the smallest one's, metres */
	size: readonly [ number, number ];
	/** the share of the ground the largest cover where they lie, and how many there are of half a length for each
	 * of the whole: at 4 every size covers as much */
	cover: number;
	more: number;
	/** the length of the patches they come in, metres, and how strongly: 0 evenly, 1 bare beside full */
	gather: readonly [ number, number ];
	/** the least and the most of a stone's height that is in the ground */
	sunk: readonly [ number, number ];
	/** how far one may stand over another: 0 none does, 1 heaped */
	heaped: number;
	/** the share of them left where the ground is trodden; feet kick the rest aside */
	trod?: number;
	/** they lie along lines at these heights, metres, as wide as `wide` and winding by `wind` over a metre or two, as the
	 * sea leaves them */
	lines?: { at: readonly number[]; wide: number; wind: number };
	/** they lie in rounds only: x, z and radius, metres */
	rounds?: readonly ( readonly [ number, number, number ] )[];
}

export interface FloorNumbers {
	name: string;
	/** the piece shown: low and high along x and z, metres, and the distance between two of its points */
	box: readonly [ number, number, number, number ];
	step: number;
	/** its height at the middle, how much it rises for each metre along x and z, and its slow rises and falls */
	level: number;
	slope: readonly [ number, number ];
	roll: Roll;
	/** a path along z: half its width, how deep it is trodden and the height of the bank beside it, metres; how it winds */
	path?: { half: number; deep: number; bank: number; wind: Roll };
	/** the waves smooth it and pack it firm below the first of these heights, and no longer reach the second, metres */
	washed?: readonly [ number, number ];
	/** how high soil or sand is heaped at a stone's foot, against the stone's height, and how far out, against its
	 * length (below 0: washed out round it) */
	apron: readonly [ number, number ];
	/** the kind of rock that comes through the ground, and how high and how far out the ground is heaped at its foot, metres */
	rock?: string;
	foot?: readonly [ number, number ];
	stones: readonly StoneSet[];
	relief: ReliefNumbers;
	skin: SkinNumbers;
	grain: GrainNumbers;
}

/** A stone at rest: which of its set, where its middle is, metres, how it is turned and leant, radians, and its size
 * against the one grown. */
export interface Laid {
	set: number;
	/** which of the set's grown lengths, and which stone of that length */
	length: number;
	which: number;
	x: number;
	y: number;
	z: number;
	turn: number;
	lean: readonly [ number, number ];
	scale: number;
	/** half its length, height and breadth, metres */
	half: readonly [ number, number, number ];
}

const mix = ( a: number, b: number ): number => {

	let h = Math.imul( a ^ b, 0x9E3779B1 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
	return ( h ^ ( h >>> 13 ) ) | 0;

};

/** The seed of one of the grown stones of a set. */
export const stoneSeed = ( set: number, length: number, which: number ): number => 1 + set * 97 + length * 31 + which;

// (a stone's faces cut into the round body its numbers give: across its middle it is about this much of that)
const FULL = 0.8;

export class Floor {

	readonly numbers: FloorNumbers;
	private readonly seed: number;
	private readonly s: number;
	private readonly kinds: readonly Stone[];
	private readonly rock: Body | null;

	/** `kinds` are the stones' bodies, one for each set; `rock` what comes through the ground. */
	constructor( numbers: FloorNumbers, seed: number, kinds: readonly Stone[], rock: Body | null = null ) {

		this.numbers = numbers;
		this.seed = seed;
		this.s = chance( seed, 5 ) * 100;
		this.kinds = kinds;
		this.rock = rock;

	}

	/** How trodden the ground is at a point: 1 in the middle of the path, 0 beside it. */
	trodden( x: number, z: number ): number {

		const p = this.numbers.path;
		if ( ! p ) return 0;
		const away = Math.abs( x - roll( p.wind, 0, z, this.s + 3 ) ) + 0.12 * noise3( x / 0.35, this.s, z / 0.35 );
		return 1 - smoothstep( 0.7 * p.half, 1.15 * p.half, away );

	}

	/** How firm the ground is at a height: 1 where feet or waves have packed it, 0 where it lies loose. */
	private firm( x: number, y: number, z: number ): number {

		const w = this.numbers.washed;
		return Math.max( this.trodden( x, z ), w ? 1 - smoothstep( w[ 0 ], w[ 1 ], y + 0.3 * ( w[ 1 ] - w[ 0 ] ) * noise3( x / 1.1 + this.s, 2.3, z / 1.1 ) ) : 0 );

	}

	/** The ground's height before anything lies on it. */
	base( x: number, z: number ): number {

		const n = this.numbers, p = n.path;
		let y = n.level + n.slope[ 0 ] * x + n.slope[ 1 ] * z + roll( n.roll, x, z, this.s );
		if ( p ) {

			const away = Math.abs( x - roll( p.wind, 0, z, this.s + 3 ) ) / p.half;
			y += p.bank * ( 0.6 + 0.8 * noise3( x / 0.5, this.s, z / 0.5 ) ) * Math.exp( - ( ( ( away - 1.35 ) / 0.3 ) ** 2 ) ) - p.deep * ( 1 - smoothstep( 0.45, 1.25, away ) );

		}
		if ( this.rock && n.foot ) {

			const [ high, far ] = n.foot, l = 1.6 * far;
			y += high * Math.exp( - Math.max( 0, this.rock( x, y, z ) ) / far ) * ( 0.7 + 0.8 * noise3( x / l + this.s, 1.7, z / l ) );

		}
		return y;

	}

	/** The stones that lie in a box, x0, x1, z0, z1. */
	stones( box: readonly [ number, number, number, number ] ): Laid[] {

		const { stones: sets } = this.numbers, classes: { set: number; length: number; share: number }[] = [];
		sets.forEach( ( s, set ) => {

			// (each size 0.72 of the one before, so half is a little over two sizes down)
			for ( let length = s.size[ 0 ], k = 0; length >= s.size[ 1 ]; length *= 0.72, k ++ ) classes.push( { set, length, share: s.cover * ( s.more / 4 ) ** ( k * 0.474 ) } );

		} );
		classes.sort( ( a, b ) => b.length - a.length );
		if ( classes.length === 0 ) return [];
		const margin = 2.5 * classes[ 0 ].length, cell = Math.max( 0.05, classes[ 0 ].length / 4 ), kept = new Map<number, Laid[]>(), out: Laid[] = [];
		const at = ( x: number, z: number ): number => Math.floor( x / cell ) * 65536 + Math.floor( z / cell );
		const near = ( x: number, z: number, r: number ): Set<Laid> => {

			const found = new Set<Laid>();
			for ( let i = Math.floor( ( x - r ) / cell ); i <= Math.floor( ( x + r ) / cell ); i ++ ) for ( let j = Math.floor( ( z - r ) / cell ); j <= Math.floor( ( z + r ) / cell ); j ++ ) for ( const s of kept.get( i * 65536 + j ) ?? [] ) found.add( s );
			return found;

		};
		for ( let c = 0; c < classes.length; c ++ ) {

			const { set, length, share } = classes[ c ], g = length * 0.95, laid: Laid[] = [];
			for ( let i = Math.floor( ( box[ 0 ] - margin ) / g ); i <= ( box[ 1 ] + margin ) / g; i ++ ) for ( let j = Math.floor( ( box[ 2 ] - margin ) / g ); j <= ( box[ 3 ] + margin ) / g; j ++ ) {

				const s = this.place( set, length, share, g, mix( mix( mix( this.seed, 977 + c * 131 + set ), i ), j ), i, j, near );
				if ( s ) laid.push( s );

			}
			// (stones of one size do not see each other: they keep to their own squares)
			for ( const s of laid ) {

				const r = Math.max( s.half[ 0 ], s.half[ 2 ] );
				for ( let x = s.x - r; x < s.x + r + cell; x += cell ) for ( let z = s.z - r; z < s.z + r + cell; z += cell ) {

					const k = at( Math.min( x, s.x + r ), Math.min( z, s.z + r ) ), l = kept.get( k );
					if ( ! l ) kept.set( k, [ s ] );
					else if ( ! l.includes( s ) ) l.push( s );

				}
				if ( s.x > box[ 0 ] - r && s.x < box[ 1 ] + r && s.z > box[ 2 ] - r && s.z < box[ 3 ] + r ) out.push( s );

			}

		}
		return out;

	}

	private place( set: number, length: number, share: number, g: number, key: number, i: number, j: number, near: ( x: number, z: number, r: number ) => Set<Laid> ): Laid | null {

		const n = this.numbers.stones[ set ], x = ( i + 0.5 + 0.55 * ( chance( key, 1 ) - 0.5 ) ) * g, z = ( j + 0.5 + 0.55 * ( chance( key, 2 ) - 0.5 ) ) * g, s = this.s + set * 9.1;
		// (a stone fills a little over half of its square)
		let here = share / 0.55 * ( 1 - ( 1 - ( n.trod ?? 0 ) ) * this.trodden( x, z ) );
		if ( n.gather[ 1 ] > 0 ) here *= Math.max( 0, 1 + 2.6 * n.gather[ 1 ] * noise3( x / n.gather[ 0 ] + s, s, z / n.gather[ 0 ] - s ) );
		if ( n.rounds ) here *= Math.max( ...n.rounds.map( ( [ X, Z, R ] ) => 1 - smoothstep( 0.6 * R, R, Math.hypot( x - X, z - Z ) * ( 1 + 0.35 * noise3( x / R * 2 + s, 0, z / R * 2 ) ) ) ) );
		const ground = this.base( x, z );
		if ( n.lines ) {

			const y = ground + n.lines.wind * ( noise3( x / 1.7 + s, 3.1, z / 6 ) + 0.4 * noise3( x / 0.5, s, z / 2 ) );
			here *= Math.max( ...n.lines.at.map( ( h, k ) => ( 0.4 + 1.2 * chance( this.seed, 31 + k ) ) * Math.exp( - ( ( ( y - h ) / n.lines!.wide ) ** 2 ) ) ) );

		}
		if ( chance( key, 3 ) >= here ) return null;
		// which of the grown ones: the length nearest to its own
		const L = length * ( 0.84 + 0.36 * chance( key, 4 ) );
		let which = 0;
		for ( let k = 1; k < n.grown.length; k ++ ) if ( Math.abs( Math.log( n.grown[ k ] / L ) ) < Math.abs( Math.log( n.grown[ which ] / L ) ) ) which = k;
		const v = Math.floor( chance( key, 5 ) * n.each ), one = halfOf( this.kinds[ set ], stoneSeed( set, which, v ) ), scale = L / n.grown[ which ], unit = n.grown[ which ] / 2 / this.kinds[ set ].half[ 0 ] * scale;
		const half = [ one[ 0 ] * unit * FULL, one[ 1 ] * unit * 0.95, one[ 2 ] * unit * FULL ] as const, r = ( half[ 0 ] + half[ 2 ] ) / 2, turn = chance( key, 6 ) * Math.PI * 2;
		if ( this.rock && this.rock( x, ground, z ) < 0.6 * r ) return null;
		const others = [ ...near( x, z, r ) ], close = 1 - 0.5 * n.heaped;
		for ( const o of others ) if ( Math.hypot( o.x - x, o.z - z ) < close * ( r + ( o.half[ 0 ] + o.half[ 2 ] ) / 2 ) ) return null;
		// at rest: as low as the ground and the larger stones let its under side come
		const top = ( X: number, Z: number ): number => {

			let y = - Infinity;
			for ( const o of others ) {

				const c = Math.cos( o.turn ), t = Math.sin( o.turn ), a = ( ( X - o.x ) * c - ( Z - o.z ) * t ) / o.half[ 0 ], b = ( ( X - o.x ) * t + ( Z - o.z ) * c ) / o.half[ 2 ], e = 1 - a * a - b * b;
				if ( e > 0 ) y = Math.max( y, o.y + o.half[ 1 ] * Math.sqrt( e ) );

			}
			return y;

		};
		const sunk = n.sunk[ 0 ] + ( n.sunk[ 1 ] - n.sunk[ 0 ] ) * chance( key, 7 ), low = ground + half[ 1 ] * ( 1 - 2 * sunk );
		let y = low;
		for ( let k = 0; k < 9; k ++ ) {

			const a = k * 0.785398, d = k === 8 ? 0 : 0.62, h = top( x + Math.cos( a ) * d * r, z + Math.sin( a ) * d * r );
			y = Math.max( y, h + half[ 1 ] * Math.sqrt( 1 - d * d ) );

		}
		if ( y - low > half[ 1 ] * 2.4 * n.heaped + 1e-6 ) return null;
		// leaning with what it lies on
		const e = 0.7 * r, up = ( X: number, Z: number ): number => Math.max( this.base( X, Z ), top( X, Z ) );
		const lean = [ up( x + e, z ) - up( x - e, z ), up( x, z + e ) - up( x, z - e ) ].map( ( d, k ) => Math.max( - 0.5, Math.min( 0.5, Math.atan2( d, 2 * e ) * 0.8 + 0.24 * ( chance( key, 8 + k ) - 0.5 ) ) ) );
		return { set, length: which, which: v, x, y, z, turn, lean: [ lean[ 0 ], lean[ 1 ] ], scale, half };

	}

	/** The ground over a box, x0, x1, z0, z1, as a mesh with a point every `step`, round the stones laid in it. */
	mesh( box: readonly [ number, number, number, number ], step: number, laid: readonly Laid[] ): RockMesh {

		const n = this.numbers, pad = Math.ceil( 0.5 / step ), nx = Math.round( ( box[ 1 ] - box[ 0 ] ) / step ) + 1 + 2 * pad, nz = Math.round( ( box[ 3 ] - box[ 2 ] ) / step ) + 1 + 2 * pad;
		const X = ( i: number ): number => box[ 0 ] + ( i - pad ) * step, Z = ( j: number ): number => box[ 2 ] + ( j - pad ) * step;
		const height = new Float32Array( nx * nz ), heap = new Float32Array( nx * nz ), cover = new Float32Array( nx * nz ).fill( - 1e3 ), firm = new Float32Array( nx * nz ), s = this.s;
		// what is heaped at the stones' feet, more on one side than on the other
		for ( const o of laid ) {

			const L = 2 * o.half[ 0 ], far = Math.abs( n.apron[ 1 ] ) * L, R = Math.max( o.half[ 0 ], o.half[ 2 ] ) + 2.4 * far, c = Math.cos( o.turn ), t = Math.sin( o.turn );
			for ( let j = Math.max( 0, Math.ceil( ( o.z - R - Z( 0 ) ) / step ) ); j < nz && Z( j ) < o.z + R; j ++ ) for ( let i = Math.max( 0, Math.ceil( ( o.x - R - X( 0 ) ) / step ) ); i < nx && X( i ) < o.x + R; i ++ ) {

				const dx = X( i ) - o.x, dz = Z( j ) - o.z, a = ( dx * c - dz * t ) / o.half[ 0 ], b = ( dx * t + dz * c ) / o.half[ 2 ], q = Math.hypot( a, b ), d = Math.max( 0, q - 0.85 ) * Math.hypot( dx, dz ) / ( q || 1 ), k = i + j * nx;
				if ( q < 1 ) cover[ k ] = Math.max( cover[ k ], o.y + o.half[ 1 ] * Math.sqrt( 1 - q * q ) );
				const e = n.apron[ 0 ] * o.half[ 1 ] * Math.exp( - ( ( d / far ) ** 1.4 ) ) * ( 0.75 + 0.9 * noise3( X( i ) / L * 0.8 + s, o.turn, Z( j ) / L * 0.8 ) );
				heap[ k ] += Math.abs( e ) ** 3;

			}

		}
		const sign = n.apron[ 0 ] < 0 ? - 1 : 1;
		for ( let j = 0, k = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++, k ++ ) {

			const x = X( i ), z = Z( j );
			const y = this.base( x, z ) + sign * Math.cbrt( heap[ k ] );
			height[ k ] = y + relief( n.relief, this.seed, x, y, z, y, step, firm[ k ] = this.firm( x, y, z ) );

		}

		// how hollow it is at three sizes, the stones counted in
		const all = height.map( ( y, k ) => Math.max( y, cover[ k ] ) ), hollows = [ 0.015, 0.05, 0.16 ].map( ( r ) => {

			const b = soft( all, nx, nz, Math.max( 1, r / step ) );
			return b.map( ( v, k ) => Math.max( - 1, Math.min( 1, ( v - height[ k ] ) / ( 0.5 * r ) ) ) );

		} );
		const mx = nx - 2 * pad, mz = nz - 2 * pad, position = new Float32Array( mx * mz * 3 ), normal = new Float32Array( mx * mz * 3 ), values = new Float32Array( mx * mz * SKIN_VALUES ), out = new Float64Array( SKIN_VALUES ), skin = skinOf( n.skin, this.seed );
		const spot: Spot = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, hollow: [ 0, 0, 0 ], across: 0, block: 0, piece: 0, worn: 0, crack: 0 };
		for ( let j = 0, v = 0; j < mz; j ++ ) for ( let i = 0; i < mx; i ++, v ++ ) {

			const k = i + pad + ( j + pad ) * nx, gx = ( height[ k - 1 ] - height[ k + 1 ] ) / 2 / step, gz = ( height[ k - nx ] - height[ k + nx ] ) / 2 / step, l = Math.hypot( gx, 1, gz );
			position.set( [ spot.x = X( i + pad ), spot.y = height[ k ], spot.z = Z( j + pad ) ], v * 3 );
			normal.set( [ spot.nx = gx / l, spot.ny = 1 / l, spot.nz = gz / l ], v * 3 );
			for ( let a = 0; a < 3; a ++ ) spot.hollow[ a ] = hollows[ a ][ k ];
			spot.across = 0.2 * noise3( spot.x / 1.3 + s, 7.7, spot.z / 1.3 );
			spot.worn = firm[ k ];
			skin( spot, out );
			values.set( out, v * SKIN_VALUES );

		}
		const index = new Uint32Array( ( mx - 1 ) * ( mz - 1 ) * 6 );
		for ( let j = 0, f = 0; j < mz - 1; j ++ ) for ( let i = 0; i < mx - 1; i ++, f += 6 ) {

			const a = i + j * mx;
			index.set( [ a, a + mx, a + mx + 1, a, a + mx + 1, a + 1 ], f );

		}
		return { position, normal, skin: values, index };

	}

}

/** A box of heights blurred by about `r` cells: three running means along each axis. */
function soft( a: Float32Array, nx: number, nz: number, r: number ): Float32Array {

	const w = Math.max( 1, Math.round( r ) );
	let from = a.slice(), to = new Float32Array( a.length );
	for ( let pass = 0; pass < 3; pass ++ ) for ( const [ n, step, lines, next ] of [ [ nx, 1, nz, nx ], [ nz, nx, nx, 1 ] ] ) {

		for ( let l = 0; l < lines; l ++ ) {

			const o = l * next, get = ( i: number ): number => from[ o + Math.max( 0, Math.min( n - 1, i ) ) * step ];
			let sum = 0;
			for ( let i = - w; i <= w; i ++ ) sum += get( i );
			for ( let i = 0; i < n; i ++ ) {

				to[ o + i * step ] = sum / ( 2 * w + 1 );
				sum += get( i + w + 1 ) - get( i - w );

			}

		}
		[ from, to ] = [ to, from ];

	}
	return from;

}
