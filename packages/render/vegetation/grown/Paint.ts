// The sheets the grown surfaces are read from: a leaf's veins, net and spots; a rind's fibres.
//
// A sheet holds no colour. Its four channels (0 to 1) are the relief, the veins, the spots (an
// older or a younger place than the sheet round it, 0.5 neither) and the cover (0 where the leaf is
// eaten away). The surface's own colours are laid over it by age (Surface.ts), so one sheet serves a
// leaf's whole life, and one blade differs from the next by where its spots are read.
//
// The veins and the Voronoi net follow the leaf painter of zambrini-squirrel (tex_leaf.py, MIT
// License, Copyright (c) 2026 Zambrini; the notice is in CREDITS.md), written anew for any outline.
import { fbm2, mulberry32, smoothstep } from '../../util/noise.ts';
import { type Outline, outline } from './Blade.ts';

export interface BladePaint {
	/** side veins off a midrib, fine lines along the whole blade, or a fern's side veins that fork */
	veins: 'pinnate' | 'parallel' | 'forked';
	/** the blade the paint is for: its outline, and its length over its width */
	outline: Outline;
	aspect: number;
	/** side veins on one side, or the lines across a parallel-veined blade */
	pairs: number;
	/** how steeply they climb: the tangent of their angle from square to the midrib */
	climb?: number;
	/** how far they swing up at the margin, in the space between two of them */
	swing?: number;
	/** the meshes of the net along the blade's length */
	net?: number;
	/** the midrib's width at the foot, as a share of the blade's */
	midrib?: number;
	/** how much the sheet swells between its veins, 0 to 1 */
	quilt?: number;
	/** spots on a tile, and how often one is eaten through */
	spots?: number;
	holes?: number;
	/** paintings side by side, each of other veins and spots */
	tiles?: number;
	/** pixels along one tile */
	size?: number;
}

export interface Painting { width: number; height: number; /** four a pixel, rows from the foot */ data: Float32Array }

/** The distances to the nearest and the second nearest of points strewn one a cell, and the nearest's number. */
export function cells( x: number, y: number, seed: number, out: [ number, number, number ] ): void {

	const xi = Math.floor( x ), yi = Math.floor( y );
	let a = 9, b = 9, id = 0;
	for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) {

		let h = Math.imul( xi + i, 0x27d4eb2d ) ^ Math.imul( yi + j, 0x165667b1 ) ^ Math.imul( seed, 0x9E3779B1 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
		h ^= h >>> 13;
		const px = ( h & 0xffff ) / 65536, py = ( ( h >>> 16 ) & 0xffff ) / 65536, d = Math.hypot( xi + i + px - x, yi + j + py - y );
		if ( d < a ) {

			b = a;
			a = d;
			id = ( ( Math.imul( h, 0x2545F491 ) >>> 8 ) & 0xffff ) / 65536;

		} else if ( d < b ) b = d;

	}
	out[ 0 ] = a;
	out[ 1 ] = b;
	out[ 2 ] = id;

}

/** A line's darkness at a distance from it: 1 on it, 0 past its width. */
const line = ( d: number, width: number ) => 1 - smoothstep( width * 0.35, width, d );

export function paintBlade( p: BladePaint, seed: number ): Painting {

	const tiles = p.tiles ?? 1, height = p.size ?? 512, across = Math.max( 32, Math.min( height, Math.round( height / p.aspect * 1.6 / 16 ) * 16 ) ), width = across * tiles;
	const data = new Float32Array( width * height * 4 ), halfLength = 0.5 / p.aspect, cell: [ number, number, number ] = [ 0, 0, 0 ];
	const climb = p.climb ?? 0.7, swing = p.swing ?? 1, midrib = ( p.midrib ?? 0.04 ) * 2 * halfLength, net = p.net ?? 0, quilt = p.quilt ?? 0.5;
	for ( let tile = 0; tile < tiles; tile ++ ) {

		const rng = mulberry32( ( seed * 7919 + tile * 104729 ) >>> 0 ), ox = rng() * 100, oy = rng() * 100, shift = [ rng(), rng() ];
		const spots = Array.from( { length: Math.round( ( p.spots ?? 0 ) * ( 0.4 + 1.2 * rng() ) ) }, () => ( { x: ( rng() * 2 - 1 ) * halfLength * 0.9, y: 0.06 + 0.9 * rng(), r: 0.006 + 0.03 * rng() ** 3, old: rng() < 0.85 ? 1 : - 0.6 } ) );
		const holes = Array.from( { length: rng() < ( p.holes ?? 0 ) ? 1 + Math.floor( rng() * 5 ) : 0 }, () => ( { x: ( rng() < 0.6 ? Math.sign( rng() - 0.5 ) * ( 0.7 + 0.35 * rng() ) : rng() * 1.6 - 0.8 ) * halfLength, y: 0.1 + 0.8 * rng(), r: 0.012 + 0.035 * rng() ** 2 } ) );
		for ( let py = 0; py < height; py ++ ) {

			const y = ( py + 0.5 ) / height, h = outline( p.outline, y ) * halfLength;
			for ( let px = 0; px < across; px ++ ) {

				const x = ( ( px + 0.5 ) / across - 0.5 ) / 0.49 * halfLength, a = Math.abs( x ), rho = Math.min( 1.2, a / Math.max( h, 1e-4 ) ), k = x < 0 ? 0 : 1;
				const warp = fbm2( x * 14 + ox, y * 14 + oy, 2 );
				let vein = 0, dent = 0, swell = 0;
				if ( p.veins === 'parallel' ) {

					const q = x / halfLength * p.pairs * 0.5 + warp * 0.1, d = Math.abs( q - Math.round( q ) );
					const strong = Math.round( q ) % 4 === 0 ? 1 : 0.5;
					vein = line( d, 0.3 ) * strong * 0.5;
					swell = ( 1 - ( 2 * d - 1 ) ** 2 ) * 0.4;
					dent = line( a, midrib * ( 1.05 - 0.8 * y ) );

				} else {

					// the side vein through this point leaves the midrib at `y0`
					const y0 = y - a * climb - swing / p.pairs * rho ** 3 + warp * 0.18 / p.pairs, q = y0 * p.pairs * ( 1 + 0.12 * ( 1 - y ) ) + shift[ k ];
					const d = Math.abs( q - Math.round( q ) ) / p.pairs / Math.hypot( 1, climb ), w = 0.0042 * ( 1 - 0.72 * Math.min( rho, 1 ) ) * ( p.veins === 'forked' ? 0.8 : 1 );
					let side = y0 > 0.005 ? line( d, w * 1.7 ) * ( 1 - 0.45 * rho ) : 0;
					let near = d;
					if ( p.veins === 'forked' && rho > 0.42 ) {

						const e = Math.abs( Math.abs( q - Math.round( q ) ) - 0.23 * smoothstep( 0.42, 0.62, rho ) ) / p.pairs;
						side = Math.max( side * ( 1 - smoothstep( 0.42, 0.55, rho ) ), line( e, w * 1.5 ) * 0.8 );
						near = Math.min( near, e );

					}
					let mesh = 0;
					if ( net > 0 ) {

						cells( x * net + warp * 0.9 + ox, y * net * 0.8 + warp * 0.7 + oy, tile + 1, cell );
						mesh = line( cell[ 1 ] - cell[ 0 ], 0.13 ) * 0.5;
						const coarse = cell[ 2 ];
						cells( x * net * 3.1 + ox, y * net * 3.1 + oy, tile + 57, cell );
						mesh = Math.max( mesh, line( cell[ 1 ] - cell[ 0 ], 0.16 ) * 0.22 );
						swell += 0.12 * ( cell[ 2 ] - 0.5 ) + 0.1 * ( coarse - 0.5 );

					}
					const main = line( a, midrib * ( 1.08 - 0.9 * y ) + 0.0012 );
					vein = Math.max( main, side * 0.85, mesh );
					dent = Math.max( main, side * 0.7, mesh * 0.35 );
					swell += quilt * ( 1 - Math.exp( - ( ( near * p.pairs * 2.6 ) ** 2 ) ) ) * ( 1 - Math.exp( - ( ( a / ( midrib + 0.01 ) ) ** 2 ) * 0.3 ) );

				}
				let old = 0.32 * fbm2( x * 9 + oy, y * 9 + ox, 4 ) + 0.18 * fbm2( x * 45 + ox, y * 45 + oy, 3 );
				for ( const s of spots ) {

					const d = Math.hypot( x - s.x, y - s.y ) + 0.35 * s.r * fbm2( x * 60 + ox, y * 60 + oy, 2 );
					old += s.old * ( 0.62 * ( 1 - smoothstep( s.r * 0.5, s.r, d ) ) + 0.2 * ( 1 - smoothstep( s.r, s.r * 2.1, d ) ) );

				}
				let cover = 1;
				for ( const c of holes ) {

					const d = Math.hypot( x - c.x, y - c.y ) + 0.6 * c.r * fbm2( x * 38 + oy, y * 38 + ox, 3 );
					cover = Math.min( cover, smoothstep( c.r * 0.96, c.r * 1.04, d ) );
					old += 0.55 * ( 1 - smoothstep( c.r, c.r * 1.45, d ) );

				}
				const grain = 0.05 * fbm2( x * 160 + ox, y * 160 + oy, 2 ), i = ( py * width + tile * across + px ) * 4;
				data[ i ] = Math.max( 0, Math.min( 1, 0.45 + 0.42 * swell - 0.34 * dent + grain ) );
				data[ i + 1 ] = vein;
				data[ i + 2 ] = Math.max( 0, Math.min( 1, 0.5 + 0.5 * old ) );
				data[ i + 3 ] = cover;

			}

		}

	}
	return { width, height, data };

}

/** Gradient noise that repeats after `period` cells both ways. */
export function tiled( x: number, y: number, period: number, seed: number ): number {

	const xi = Math.floor( x ), yi = Math.floor( y ), fx = x - xi, fy = y - yi;
	const at = ( i: number, j: number ) => {

		const cx = ( ( xi + i ) % period + period ) % period, cy = ( ( yi + j ) % period + period ) % period;
		let h = Math.imul( cx + 1, 0x27d4eb2d ) ^ Math.imul( cy + 1, 0x165667b1 ) ^ Math.imul( seed + 1, 0x9E3779B1 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
		h ^= h >>> 13;
		const a = ( h & 0xffff ) / 65536 * 6.283185;
		return Math.cos( a ) * ( fx - i ) + Math.sin( a ) * ( fy - j );

	};
	const u = fx * fx * fx * ( fx * ( fx * 6 - 15 ) + 10 ), v = fy * fy * fy * ( fy * ( fy * 6 - 15 ) + 10 );
	const a = at( 0, 0 ), b = at( 1, 0 ), c = at( 0, 1 ), d = at( 1, 1 );
	return 1.4 * ( ( a + ( b - a ) * u ) * ( 1 - v ) + ( c + ( d - c ) * u ) * v );

}

export function tiledFbm( x: number, y: number, period: number, octaves: number, seed: number ): number {

	let sum = 0, amp = 0.5;
	for ( let o = 0; o < octaves; o ++ ) {

		sum += amp * tiled( x * 2 ** o, y * 2 ** o, period * 2 ** o, seed + o * 13 );
		amp *= 0.5;

	}
	return sum;

}

export interface RindPaint {
	/** fibres across the tile, and how long they are against their width */
	fibres: number;
	long: number;
	/** 0 smooth, 1 torn into strands */
	rough?: number;
	size?: number;
}

/** A square tile, `v` along the stem: fibres, with darker and older places. */
export function paintRind( p: RindPaint, seed: number ): Painting {

	const n = p.size ?? 512, data = new Float32Array( n * n * 4 ), rough = p.rough ?? 0.3, down = Math.max( 1, Math.round( p.fibres / p.long ) );
	for ( let py = 0; py < n; py ++ ) for ( let px = 0; px < n; px ++ ) {

		const x = ( px + 0.5 ) / n, y = ( py + 0.5 ) / n;
		// (a period must be a whole number of cells both ways, so the two ways are scaled apart by their own periods)
		const warp = tiledFbm( x * 4, y * 4, 4, 3, seed );
		const fibre = stretched( x + warp * 0.03, y, p.fibres, down, seed + 5 ), fine = stretched( x, y, p.fibres * 3, down * 3, seed + 9 );
		const ridge = 1 - Math.abs( fibre ) * 1.8;
		const i = ( py * n + px ) * 4;
		data[ i ] = Math.max( 0, Math.min( 1, 0.5 + 0.35 * ( ridge - 0.6 ) * ( 0.4 + rough ) + 0.18 * fine + 0.12 * warp ) );
		data[ i + 1 ] = Math.max( 0, Math.min( 1, ( 0.55 - ridge ) * 2 * rough ) );
		data[ i + 2 ] = Math.max( 0, Math.min( 1, 0.5 + 0.6 * tiledFbm( x * 5, y * 5, 5, 4, seed + 21 ) + 0.12 * fine ) );
		data[ i + 3 ] = 1;

	}
	return { width: n, height: n, data };

}

/** Noise of `nx` by `ny` cells over the unit tile, repeating. */
function stretched( x: number, y: number, nx: number, ny: number, seed: number ): number {

	const X = x * nx, Y = y * ny, xi = Math.floor( X ), yi = Math.floor( Y ), fx = X - xi, fy = Y - yi;
	const at = ( i: number, j: number ) => {

		const cx = ( ( xi + i ) % nx + nx ) % nx, cy = ( ( yi + j ) % ny + ny ) % ny;
		let h = Math.imul( cx + 1, 0x27d4eb2d ) ^ Math.imul( cy + 1, 0x165667b1 ) ^ Math.imul( seed + 1, 0x9E3779B1 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
		h ^= h >>> 13;
		const a = ( h & 0xffff ) / 65536 * 6.283185;
		return Math.cos( a ) * ( fx - i ) + Math.sin( a ) * ( fy - j );

	};
	const u = fx * fx * ( 3 - 2 * fx ), v = fy * fy * ( 3 - 2 * fy ), a = at( 0, 0 ), b = at( 1, 0 ), c = at( 0, 1 ), d = at( 1, 1 );
	return 1.4 * ( ( a + ( b - a ) * u ) * ( 1 - v ) + ( c + ( d - c ) * u ) * v );

}
