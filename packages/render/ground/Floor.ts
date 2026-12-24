// The loose ground laid over a land: sand, soil and gravel, each where its rule puts it.
//
// The ground is built in heights. The land's own comes first (Land.ts), then what has shaped it: feet along a
// path, what has fallen and gathered at the foot of rock and stones. Nothing lies on the ground as on a table:
// soil and sand are heaped against it. Over that each surface has a height of its own, its relief, and sinks as
// it thins out; where two meet, whichever stands higher shows. So sand fills the hollows of the soil before it
// covers it, and a border winds round every clod and stone without having been drawn.
//
// Nothing here knows a place by its coordinates: one set of numbers lies on any land.
import { noise3, smoothstep } from '../util/noise.ts';
import { type Roll, type Stone, roll } from './Body.ts';
import type { GrainNumbers } from './Grain.ts';
import { type Land, type Range, type Site, Sites, type Where, share, site } from './Land.ts';
import { type Body, chance } from './Mass.ts';
import { type ReliefNumbers, relief } from './Relief.ts';
import { type RockMesh, SKIN_VALUES, type Skin, type Spot } from './Rock.ts';
import { DRY, type SkinNumbers, skinOf } from './Skin.ts';
import { type Laid, type StoneSet, Strewn, type Under } from './Strewn.ts';

/** One loose surface. */
export interface SurfaceNumbers {
	name: string;
	/** where it lies by itself */
	lies: Where;
	/** how far it sinks below the others as it runs out, metres: the more against its relief, the shorter the stretch over which
	 * it and the next lie in and out of each other */
	thick: number;
	/** how high it is heaped at a stone's foot, against the stone's height, and how far out, against its length (below 0:
	 * washed out round it) */
	apron: readonly [ number, number ];
	/** how deep feet tread it, and the height of the bank they leave at both sides, metres */
	tread: readonly [ number, number ];
	relief: ReliefNumbers;
	skin: SkinNumbers;
	grain: GrainNumbers;
}

export interface FloorNumbers {
	/** what may lie on a land: each takes its share of what those before it have left, and the last takes the rest */
	surfaces: readonly SurfaceNumbers[];
	stones: readonly StoneSet[];
	/** how far a border wanders from where its rule has it: over which length, and how far, metres */
	winding: Roll;
	/** how much of the colour of what lies next to it is in a surface near their border */
	mixed: number;
	/** the slope, metres a metre, up to which the ground lies, and that at which rock shows; how deep the rock is under ground
	 * that lies, metres */
	holds: Range;
	deep: number;
	/** how high it is heaped at the foot of a wall or of a rock that stands on it, metres, and how far out */
	foot: readonly [ number, number ];
	/** the tongues of the last waves: how broad they are, metres; how wet the ground is just above the line they reached, and
	 * the height over which it dries out above that, metres */
	tongues: { broad: number; damp: number; dries: number };
	/** the lines of what the waves carried and left: how far up each lies, against the height the waves run up to, and how
	 * wide it is, metres of height */
	drift: readonly { up: number; wide: number }[];
}

/** The ground as a mesh, and for each point how much of each surface shows there, how hollow it is ( 0 to 1 ), how much of
 * what falls from trees gathers there, and how much of what the waves carry. */
export interface FloorMesh extends RockMesh {
	shares: Float32Array;
	lies: Float32Array;
}
export const LIE_VALUES = 3;

/** How far loose ground stays below the face of bare rock, metres. */
const UNDER_ROCK = 1.2;

export class Floor implements Under {

	readonly numbers: FloorNumbers;
	readonly names: readonly string[];
	readonly sites: Sites;
	private readonly land: Land;
	private readonly seed: number;
	private readonly s: number;
	private readonly rocks: Body | null;
	private readonly strewn: Strewn;
	private readonly skins: readonly Skin[];
	private readonly here = site();
	private readonly there = site();
	private readonly part: Float64Array;

	/** `kinds` are the stones' bodies, one for each set; `rocks` how far a point is from the rocks that stand on the land. */
	constructor( numbers: FloorNumbers, land: Land, seed: number, kinds: readonly Stone[], rocks: Body | null = null ) {

		this.numbers = numbers;
		this.names = numbers.surfaces.map( ( s ) => s.name );
		this.sites = new Sites( land, numbers.holds );
		this.land = land;
		this.seed = seed;
		this.s = chance( seed, 5 ) * 100;
		this.rocks = rocks;
		this.part = new Float64Array( numbers.surfaces.length );
		this.strewn = new Strewn( numbers.stones, kinds, seed, this );
		this.skins = numbers.surfaces.map( ( n ) => skinOf( n.skin, seed, land.water ?? DRY ) );

	}

	/** The stones that lie in a box, x0, x1, z0, z1. */
	stones( box: readonly [ number, number, number, number ] ): Laid[] {

		return this.strewn.laid( box );

	}

	asked( name: string, x: number, z: number ): number {

		return this.land.asked?.[ name ]?.( x, z ) ?? 0;

	}

	/** How much of each surface lies at a place; returns what the rules saw there, which is what lies a little beside it. */
	shares( x: number, z: number, out: Float64Array ): Site {

		const { surfaces, winding } = this.numbers, { s } = this, at = this.sites.at( x + roll( winding, x, z, s + 41 ), z + roll( winding, x, z, s + 67 ), this.there );
		at.drift = this.drift( at.x, at.z, at.over );
		let left = 1;
		if ( this.land.asked ) for ( let k = 0; k < surfaces.length; k ++ ) left -= out[ k ] = Math.min( left, this.asked( surfaces[ k ].name, at.x, at.z ) );
		else out.fill( 0 );
		for ( let k = 0; k < surfaces.length; k ++ ) {

			const w = k === surfaces.length - 1 ? left : left * share( surfaces[ k ].lies, at );
			out[ k ] += w;
			left -= w;

		}
		return at;

	}

	clear( x: number, y: number, z: number ): number {

		return Math.min( this.rocks?.( x, y, z ) ?? Infinity, this.sites.bare( this.sites.at( x, z, this.here ) ) > 0.25 ? - 1 : Infinity );

	}

	/** The ground's height before anything lies on it. */
	base( x: number, z: number ): number {

		const { surfaces, foot } = this.numbers, at = this.sites.at( x, z, this.here ), { s } = this;
		let y = at.y;
		if ( at.walked > 0 ) {

			let deep = 0, bank = 0;
			this.shares( x, z, this.part );
			for ( let k = 0; k < surfaces.length; k ++ ) { deep += this.part[ k ] * surfaces[ k ].tread[ 0 ]; bank += this.part[ k ] * surfaces[ k ].tread[ 1 ]; }
			const side = Math.min( 1, at.walked / 0.4 );
			y += bank * 4 * side * ( 1 - side ) * Math.max( 0, 0.5 + 1.3 * noise3( x / 0.6, s, z / 0.6 ) ) - deep * at.walked;

		}
		if ( at.foot > 0 ) y += foot[ 0 ] * at.foot * ( 0.7 + 0.8 * noise3( x / foot[ 1 ] / 1.6 + s, 1.7, z / foot[ 1 ] / 1.6 ) );
		if ( this.rocks ) y += 0.5 * foot[ 0 ] * Math.exp( - Math.max( 0, this.rocks( x, y, z ) ) / foot[ 1 ] ) * ( 0.7 + 0.8 * noise3( x / foot[ 1 ] / 1.6 + s, 1.7, z / foot[ 1 ] / 1.6 ) );
		return y - UNDER_ROCK * this.sites.bare( at ) * Math.hypot( 1, at.steep );

	}

	/** How far up the waves have run at a place, 0 to 1, against how far they can: rounds that lie over one another, each a
	 * wave's tongue. */
	private run( x: number, z: number, broad: number, seed: number ): number {

		const u = x / broad, v = z / broad, i = Math.floor( u ), j = Math.floor( v );
		let run = 0;
		for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) {

			const k = Math.imul( a, 73856093 ) ^ Math.imul( b, 19349663 ) ^ seed, d = Math.hypot( a + chance( k, 1 ) - u, b + chance( k, 2 ) - v ) / ( 0.75 + 0.45 * chance( k, 3 ) );
			run = Math.max( run, ( 0.55 + 0.45 * chance( k, 4 ) ) * ( 1 - d * d ) );

		}
		return ( 0.3 + 0.7 * run ) * ( 1 + 0.08 * noise3( x / 0.12, this.s, z / 0.12 ) );

	}

	/** How much of what the waves carry they have left at a place: it lies in lines where a tongue ended, thick here and broken there. */
	private drift( x: number, z: number, over: number ): number {

		const { waves = 0.08 } = this.land, { drift, tongues } = this.numbers;
		let most = 0;
		if ( over > 0 ) for ( let k = 0; k < drift.length; k ++ ) {

			const { up, wide } = drift[ k ];
			if ( Math.abs( over - up * waves * 0.7 ) > up * waves ) continue;
			const d = ( over - up * waves * this.run( x, z, tongues.broad * ( 1 + 0.5 * k ), this.seed + 71 * k ) ) / wide;
			most = Math.max( most, Math.exp( - d * d ) * smoothstep( - 0.35, 0.35, noise3( x / 1.4 + k * 7.7, this.s, z / 1.4 ) ) );

		}
		return most;

	}

	/** How wet the ground is at a height: soaked in the water and where a wave has just drawn back, damp above, then dry. */
	wet( x: number, y: number, z: number ): number {

		const { water, waves = 0.08 } = this.land;
		if ( water === undefined ) return 0;
		const { broad, damp, dries } = this.numbers.tongues, over = y - water;
		if ( over <= 0 ) return 1;
		if ( over > 1.1 * waves + dries ) return 0;
		const reach = waves * this.run( x, z, broad, this.seed );
		return Math.max( ( 1 - 0.4 * Math.min( 1, over / reach ) ) * ( 1 - smoothstep( reach, reach + 0.004, over ) ), damp * ( 1 - smoothstep( 0, dries, over - reach ) ) );

	}

	/** The ground over a box, x0, x1, z0, z1, with a point every `step`, round the stones laid in it. */
	mesh( box: readonly [ number, number, number, number ], step: number, laid: readonly Laid[] ): FloorMesh {

		const { surfaces, mixed } = this.numbers, K = surfaces.length, pad = Math.ceil( 0.5 / step ), nx = Math.round( ( box[ 1 ] - box[ 0 ] ) / step ) + 1 + 2 * pad, nz = Math.round( ( box[ 3 ] - box[ 2 ] ) / step ) + 1 + 2 * pad, { s } = this;
		const X = ( i: number ): number => box[ 0 ] + ( i - pad ) * step, Z = ( j: number ): number => box[ 2 ] + ( j - pad ) * step;
		const height = new Float32Array( nx * nz ), heap = new Float32Array( nx * nz ), cover = new Float32Array( nx * nz ).fill( - 1e3 ), shown = new Float32Array( nx * nz * K ), shares = new Float32Array( nx * nz * K ), part = new Float64Array( K );
		// what is heaped at the stones' feet, more on one side than on the other
		for ( const o of laid ) {

			this.shares( o.x, o.z, part );
			const { apron } = surfaces[ part.indexOf( Math.max( ...part ) ) ];
			const L = 2 * o.half[ 0 ], far = Math.abs( apron[ 1 ] ) * L, R = Math.max( o.half[ 0 ], o.half[ 2 ] ) + 2.4 * far, c = Math.cos( o.turn ), t = Math.sin( o.turn );
			for ( let j = Math.max( 0, Math.ceil( ( o.z - R - Z( 0 ) ) / step ) ); j < nz && Z( j ) < o.z + R; j ++ ) for ( let i = Math.max( 0, Math.ceil( ( o.x - R - X( 0 ) ) / step ) ); i < nx && X( i ) < o.x + R; i ++ ) {

				const dx = X( i ) - o.x, dz = Z( j ) - o.z, a = ( dx * c - dz * t ) / o.half[ 0 ], b = ( dx * t + dz * c ) / o.half[ 2 ], q = Math.hypot( a, b ), d = Math.max( 0, q - 0.85 ) * Math.hypot( dx, dz ) / ( q || 1 ), k = i + j * nx;
				if ( q < 1 ) cover[ k ] = Math.max( cover[ k ], o.y + o.half[ 1 ] * Math.sqrt( 1 - q * q ) );
				heap[ k ] += ( apron[ 0 ] * o.half[ 1 ] * Math.exp( - ( ( d / far ) ** 1.4 ) ) * ( 0.75 + 0.9 * noise3( X( i ) / L * 0.8 + s, o.turn, Z( j ) / L * 0.8 ) ) ) ** 3;

			}

		}
		const tops = new Float64Array( K ), walked = new Float32Array( nx * nz ), low = new Float32Array( nx * nz ), wood = new Float32Array( nx * nz ), drift = new Float32Array( nx * nz );
		for ( let j = 0, k = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++, k ++ ) {

			const x = X( i ), z = Z( j ), y = this.base( x, z ) + Math.cbrt( heap[ k ] ), at = this.shares( x, z, part );
			walked[ k ] = at.walked;
			low[ k ] = this.here.low;
			wood[ k ] = at.wood;
			drift[ k ] = at.drift;
			let most = 0, top = - Infinity;
			for ( let q = 0; q < K; q ++ ) most = Math.max( most, part[ q ] );
			for ( let q = 0; q < K; q ++ ) {

				tops[ q ] = part[ q ] < 0.01 ? - Infinity : relief( surfaces[ q ].relief, this.seed + q * 17, x, y, z, y, step, at.walked ) - surfaces[ q ].thick * ( most - part[ q ] ) / most;
				top = Math.max( top, tops[ q ] );

			}
			// (a grain or two of each where they meet)
			let sum = 0, h = 0;
			for ( let q = 0; q < K; q ++ ) if ( tops[ q ] > top - SOFT ) sum += shown[ k * K + q ] = 1 - ( top - tops[ q ] ) / SOFT;
			for ( let q = 0; q < K; q ++ ) {

				const b = shown[ k * K + q ] /= sum;
				if ( b > 0 ) h += b * tops[ q ];
				shares[ k * K + q ] = b * ( 1 - mixed ) + part[ q ] * mixed;

			}
			height[ k ] = y + h;

		}

		// how hollow it is at three sizes, the stones counted in
		const all = height.map( ( y, k ) => Math.max( y, cover[ k ] ) ), hollows = [ 0.015, 0.05, 0.16 ].map( ( r ) => {

			const b = soft( all, nx, nz, Math.max( 1, r / step ) );
			return b.map( ( v, k ) => Math.max( - 1, Math.min( 1, ( v - height[ k ] ) / ( 0.5 * r ) ) ) );

		} );
		const mx = nx - 2 * pad, mz = nz - 2 * pad, position = new Float32Array( mx * mz * 3 ), normal = new Float32Array( mx * mz * 3 ), values = new Float32Array( mx * mz * SKIN_VALUES ), out = new Float64Array( SKIN_VALUES ), show = new Float32Array( mx * mz * K ), lies = new Float32Array( mx * mz * LIE_VALUES );
		const spot: Spot = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, hollow: [ 0, 0, 0 ], across: 0, block: 0, piece: 0, worn: 0, crack: 0, wet: 0 };
		for ( let j = 0, v = 0; j < mz; j ++ ) for ( let i = 0; i < mx; i ++, v ++ ) {

			const k = i + pad + ( j + pad ) * nx, gx = ( height[ k - 1 ] - height[ k + 1 ] ) / 2 / step, gz = ( height[ k - nx ] - height[ k + nx ] ) / 2 / step, l = Math.hypot( gx, 1, gz );
			position.set( [ spot.x = X( i + pad ), spot.y = height[ k ], spot.z = Z( j + pad ) ], v * 3 );
			normal.set( [ spot.nx = gx / l, spot.ny = 1 / l, spot.nz = gz / l ], v * 3 );
			for ( let a = 0; a < 3; a ++ ) spot.hollow[ a ] = hollows[ a ][ k ];
			spot.across = 0.2 * noise3( spot.x / 1.3 + s, 7.7, spot.z / 1.3 );
			spot.worn = walked[ k ];
			spot.wet = this.wet( spot.x, spot.y, spot.z );
			for ( let q = 0; q < K; q ++ ) {

				show[ v * K + q ] = shown[ k * K + q ];
				const w = shares[ k * K + q ];
				if ( w < 0.004 ) continue;
				this.skins[ q ]( spot, out );
				for ( let a = 0; a < SKIN_VALUES; a ++ ) values[ v * SKIN_VALUES + a ] += out[ a ] * w;

			}
			// what falls from the trees is blown and kicked into the hollows, the sides of paths and the feet of stones
			const side = Math.min( 1, walked[ k ] / 0.3 ), hollow = Math.max( 0, Math.min( 1, 0.5 * spot.hollow[ 2 ] + 0.35 * spot.hollow[ 1 ] + 4 * low[ k ] ) );
			lies[ v * LIE_VALUES ] = hollow;
			lies[ v * LIE_VALUES + 2 ] = drift[ k ];
			lies[ v * LIE_VALUES + 1 ] = Math.min( 1, wood[ k ] * ( 0.45 + 0.9 * hollow + 1.6 * side * ( 1 - side ) ) * ( 1 - 0.95 * walked[ k ] ) );

		}
		const index = new Uint32Array( ( mx - 1 ) * ( mz - 1 ) * 6 );
		for ( let j = 0, f = 0; j < mz - 1; j ++ ) for ( let i = 0; i < mx - 1; i ++, f += 6 ) {

			const a = i + j * mx;
			index.set( [ a, a + mx, a + mx + 1, a, a + mx + 1, a + 1 ], f );

		}
		return { position, normal, skin: values, index, shares: show, lies };

	}

}

/** The height over which two surfaces pass into one another where they meet, metres. */
const SOFT = 0.004;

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
