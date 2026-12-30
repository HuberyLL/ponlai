/*!
 * Adapted from squirrel-view by Zambrini (https://github.com/Zambrini/squirrel-view-opus-5-6),
 * src/tex_leaf.py.
 * SPDX-FileCopyrightText: Copyright (c) 2026 Zambrini
 * SPDX-License-Identifier: MIT
 */

// The sheets the grown surfaces are read from: a leaf's veins, net and spots; a rind's fibres.
//
// A sheet holds no colour. Its four channels (0 to 1) are the relief, the veins, the spots (an
// older or a younger place than the sheet round it, 0.5 neither) and the cover (0 where the leaf is
// eaten away). The surface's own colours are laid over it by age (Surface.ts), so one sheet serves a
// leaf's whole life, and one blade differs from the next by where its spots are read.
//
// The veins and the Voronoi net are those of its leaf painter, written anew for any outline.
import { fbm2, mulberry32, smoothstep } from '../../util/noise.ts';
import { type Outline, outline } from './Blade.ts';
import { cells, stretched, tiledCells, tiledFbm } from './Tiled.ts';

export interface BladePaint {
	/** side veins off a midrib, fine lines along the whole blade, a fern's side veins that fork, or lines that spread from the foot to the margin */
	veins: 'pinnate' | 'parallel' | 'forked' | 'fan';
	/** the blade the paint is for: its outline, and its length over its width */
	outline: Outline;
	aspect: number;
	/** side veins on one side, or the lines across a parallel-veined blade */
	pairs: number;
	/** how steeply they climb: the tangent of their angle from square to the midrib */
	climb?: number;
	/** how far they swing up at the margin, in the space between two of them */
	swing?: number;
	/** the meshes of the net along the blade's length, and how strongly its threads show (0.5) */
	net?: number;
	threads?: number;
	/** the midrib's width at the foot, as a share of the blade's */
	midrib?: number;
	/** how much the sheet swells between its veins, 0 to 1 */
	quilt?: number;
	/** stripes of an older and a younger colour along a parallel-veined blade: how strong, 0 to 1 */
	streaks?: number;
	/** bands of an older and a younger colour round the foot, as a bracket fungus grows: how many to the tip, and how strong */
	zones?: { count: number; strength: number };
	/** wavering lines of the two that run out from the midrib, as on a kelp's blade: how many across a half, and how strong */
	swirls?: { across: number; strength: number };
	/** a vein along the margin: its width as a share of the blade's */
	hem?: number;
	/** spots on a tile, and how often one is eaten through */
	spots?: number;
	holes?: number;
	/** paintings side by side, each of other veins and spots */
	tiles?: number;
	/** pixels along one tile */
	size?: number;
}

export interface Painting { width: number; height: number; /** four a pixel, rows from the foot */ data: Float32Array }

/** A line's darkness at a distance from it: 1 on it, 0 past its width. */
const line = ( d: number, width: number ) => 1 - smoothstep( width * 0.35, width, d );

export function paintBlade( p: BladePaint, seed: number ): Painting {

	const tiles = p.tiles ?? 1, height = p.size ?? 512, across = Math.max( 32, Math.min( height, Math.round( height / p.aspect * 1.6 / 16 ) * 16 ) ), width = across * tiles;
	const data = new Float32Array( width * height * 4 ), halfLength = 0.5 / p.aspect, cell: [ number, number, number ] = [ 0, 0, 0 ];
	const climb = p.climb ?? 0.7, swing = p.swing ?? 1, midrib = ( p.midrib ?? 0.04 ) * 2 * halfLength, net = p.net ?? 0, threads = p.threads ?? 0.5, quilt = p.quilt ?? 0.5;
	for ( let tile = 0; tile < tiles; tile ++ ) {

		const rng = mulberry32( ( seed * 7919 + tile * 104729 ) >>> 0 ), ox = rng() * 100, oy = rng() * 100, shift = [ rng(), rng() ];
		const spots = Array.from( { length: Math.round( ( p.spots ?? 0 ) * ( 0.4 + 1.2 * rng() ) ) }, () => ( { x: ( rng() * 2 - 1 ) * halfLength * 0.9, y: 0.06 + 0.9 * rng(), r: 0.006 + 0.03 * rng() ** 3, old: rng() < 0.85 ? 1 : - 0.6 } ) );
		// (never as wide as half the blade: a hole right across a narrow leaf leaves its end hanging in the air)
		const holes = Array.from( { length: rng() < ( p.holes ?? 0 ) ? 1 + Math.floor( rng() * 5 ) : 0 }, () => ( { x: ( rng() < 0.6 ? Math.sign( rng() - 0.5 ) * ( 0.7 + 0.35 * rng() ) : rng() * 1.6 - 0.8 ) * halfLength, y: 0.1 + 0.8 * rng(), r: Math.min( 0.012 + 0.035 * rng() ** 2, 0.64 * halfLength ) } ) );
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

				} else if ( p.veins === 'fan' ) {

					// (as they spread, another comes in between each two)
					const q = Math.atan2( x, y + 0.08 ) / 3.1416 * p.pairs + warp * 0.3, r = Math.hypot( x, y ), one = Math.abs( q - Math.round( q ) ), two = Math.abs( 2 * q - Math.round( 2 * q ) );
					const more = smoothstep( 0.3, 0.6, r );
					vein = Math.max( line( one, 0.26 ) * 0.7, line( two, 0.3 ) * 0.45 * more );
					swell = ( 1 - ( 2 * one - 1 ) ** 2 ) * 0.45 * ( 1 - 0.6 * more ) + ( 1 - ( 2 * two - 1 ) ** 2 ) * 0.3 * more;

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

						// (wide meshes waver less, or their threads would break, and their threads are no thicker than those of a closer net)
						const loose = warp * Math.min( 1, net / 26 ) ** 1.5, thin = Math.min( 1, net / 26 ) ** 1.3;
						cells( x * net + loose * 0.9 + ox, y * net * 0.8 + loose * 0.7 + oy, tile + 1, cell );
						mesh = line( cell[ 1 ] - cell[ 0 ], ( 0.13 + 0.12 * Math.max( 0, threads - 0.5 ) ) * thin ) * threads;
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
				// (a stripe keeps between two veins and runs out along them)
				if ( p.streaks ) old += p.streaks * ( 1.5 * fbm2( x / halfLength * p.pairs * 0.42 + ox, y * 2.2 + oy, 3 ) + 0.7 * fbm2( x / halfLength * p.pairs * 1.3 + oy, y * 5 + ox, 2 ) );
				if ( p.zones ) {

					// (each as wide as its season was good, a low ridge at its edge)
					const r = Math.hypot( x, y ) * p.zones.count + 0.5 * warp, band = fbm2( r + ox, 0.5 + 9 * tile, 2 );
					old += 1.7 * p.zones.strength * band;
					swell += 0.5 * p.zones.strength * fbm2( r + ox + 0.35, 0.5 + 9 * tile, 2 );

				}
				if ( p.swirls ) {

					const q = p.swirls.across * ( a / halfLength - 0.55 * y ) + 2.4 * fbm2( x * 3.4 + ox, y * 5 + oy, 3 );
					old += p.swirls.strength * Math.sin( 6.283 * q ) * ( 0.55 + 0.45 * fbm2( x * 7 + oy, y * 7 + ox, 2 ) );

				}
				if ( p.hem ) vein = Math.max( vein, line( Math.max( 0, h - a ), p.hem * 2 * halfLength ) );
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

export interface RindPaint {
	/** fibres across the tile, and how long they are against their width */
	fibres: number;
	long: number;
	/** 0 smooth, 1 torn into strands */
	rough?: number;
	/** fissures along it, from 0 none to 1 deep, and how many run across the tile (by itself, half as many as the fibres) */
	cracks?: number;
	fissures?: number;
	/** how pitted it is between them, 0 to 1 */
	pits?: number;
	/** plates across the tile that crack apart and peel, and how much they stand out, 0 to 1 */
	plates?: { across: number; peel: number };
	/** bands across it, as its growth left them: how many along the tile, and how unlike one is to the next, 0 to 1 */
	zones?: { count: number; strength: number };
	/** flat dark lines that run on along it, waver, join and thin out: how many across the tile, and how dark, 0 to 1 */
	lines?: { count: number; strength: number };
	size?: number;
}

/** A square tile, `v` along the stem: fibres, fissures and plates, with darker and older places. */
export function paintRind( p: RindPaint, seed: number ): Painting {

	const n = p.size ?? 512, data = new Float32Array( n * n * 4 ), rough = p.rough ?? 0.3, cracks = p.cracks ?? 0, pits = p.pits ?? 0, down = Math.max( 1, Math.round( p.fibres / p.long ) );
	const across = p.plates?.across ?? 0, tall = Math.max( 1, Math.round( across * 0.42 ) ), peel = p.plates?.peel ?? 0, { zones, lines } = p, cell = [ 0, 0, 0, 0, 0 ];
	const torn = Math.max( 2, p.fissures ?? Math.round( p.fibres * 0.45 ) ), run = Math.max( 1, Math.round( torn / 5 ) );
	for ( let py = 0; py < n; py ++ ) for ( let px = 0; px < n; px ++ ) {

		const x = ( px + 0.5 ) / n, y = ( py + 0.5 ) / n;
		// (a period must be a whole number of cells both ways, so the two ways are scaled apart by their own periods)
		const warp = tiledFbm( x * 4, y * 4, 4, 3, seed ), bend = tiledFbm( x * 9, y * 9, 9, 3, seed + 31 );
		const fibre = stretched( x + warp * 0.03, y, p.fibres, down, seed + 5 ), fine = stretched( x + bend * 0.008, y, p.fibres * 3, down * 3, seed + 9 );
		const ridge = 1 - Math.abs( fibre ) * 1.8, grain = tiledFbm( x * 48, y * 30, 6, 3, seed + 41 );
		let h = 0.5 + 0.35 * ( ridge - 0.6 ) * ( 0.4 + rough ) + 0.16 * fine + 0.12 * warp + 0.1 * rough * grain, dark = ( 0.55 - ridge ) * 2 * rough, old = 0.6 * tiledFbm( x * 5, y * 5, 5, 4, seed + 21 ) + 0.12 * fine;
		if ( pits > 0 ) {

			const pit = tiledFbm( x * 90, y * 60, 30, 4, seed + 131 );
			h += 0.3 * pits * pit;
			dark = Math.max( dark, pits * smoothstep( 0.12, 0.5, - pit ) );

		}
		if ( cracks > 0 ) {

			// a fissure runs where a noise drawn out along the stem passes through nothing; it opens and closes on its way
			const a = Math.abs( stretched( x + warp * 0.06 + bend * 0.02, y + warp * 0.03, torn, run, seed + 51 ) ), open = smoothstep( - 0.25, 0.35, tiledFbm( x * 6, y * 3, 3, 3, seed + 61 ) );
			const b = Math.abs( stretched( x + warp * 0.04 + bend * 0.03, y, torn * 3, run * 4, seed + 71 ) ), part = smoothstep( 0.02, 0.4, tiledFbm( x * 11, y * 7, 1, 3, seed + 91 ) );
			const cut = Math.max( open * ( 1 - smoothstep( 0.02, 0.17, a ) ), 0.6 * part * ( 1 - smoothstep( 0.01, 0.06 + 0.12 * part, b ) ) ) * cracks;
			h -= 0.42 * cut;
			dark = Math.max( dark, cut );

		}
		if ( across > 0 ) {

			// (wood breaks in angles: its edges are jagged by a fine noise, never bent by a soft one)
			const jag = tiledFbm( x * 40, y * 40, 5, 3, seed + 101 ), chip = tiledFbm( x * 15, y * 15, 15, 2, seed + 111 );
			tiledCells( x * across + jag * 0.24 + chip * 0.3 + warp * 0.25, y * tall + jag * 0.12 + chip * 0.24, across, tall, seed + 81, cell );
			// a plate holds on by one end and stands off at the other: the shade lies where the next one stands over it, and no line runs all round
			const turned = 2.4 * ( cell[ 2 ] - 0.5 ), off = Math.max( 0, Math.min( 1, 0.5 + 0.95 * ( Math.sin( turned ) * cell[ 3 ] + Math.cos( turned ) * cell[ 4 ] ) ) ), under = ( 1 - off ) ** 1.6;
			const wide = smoothstep( - 0.12, 0.42, tiledFbm( x * 7, y * 5, 1, 3, seed + 121 ) ), gap = cell[ 1 ] - cell[ 0 ] + 0.05 * jag, edge = 1 - smoothstep( 0.02 + 0.1 * wide, 0.06 + 0.2 * wide, gap );
			const shade = edge * Math.min( 1, 0.25 * under + 1.1 * wide );
			h += peel * ( 0.16 * ( cell[ 2 ] - 0.5 ) + 0.3 * ( off - 0.5 ) - 0.34 * shade );
			dark = Math.max( dark, shade * Math.min( 1, peel * 1.2 ) );
			old += peel * 0.5 * ( cell[ 2 ] - 0.5 );

		}
		if ( lines ) {

			const a = Math.abs( stretched( x + warp * 0.05 + bend * 0.025, y + warp * 0.06, lines.count, Math.max( 1, Math.round( lines.count / 9 ) ), seed + 151 ) ), wide = 0.17 + 0.2 * tiledFbm( x * 8, y * 4, 4, 3, seed + 161 ) + 0.05 * grain;
			dark = Math.max( dark, lines.strength * ( 1 - smoothstep( wide * 0.55, wide, a ) ) );

		}
		if ( zones ) {

			// each band has a width and a shade of its own, and steps down to the next; their edges run with the fibres
			const at = y * zones.count + 0.45 * warp + 0.16 * bend + 0.05 * fine, band = Math.floor( at ), f = at - band, near = smoothstep( 0.78, 1, f );
			const shade = ( k: number ) => tiledFbm( ( ( ( k % zones.count ) + zones.count ) % zones.count + 0.5 ) / zones.count * 7, 0.37 * 7, 7, 2, seed + 141 ) * 1.6;
			old += zones.strength * ( shade( band ) * ( 1 - near ) + shade( band + 1 ) * near );
			h += 0.22 * zones.strength * ( f - 0.5 ) * ( 1 - near );

		}
		const i = ( py * n + px ) * 4;
		data[ i ] = Math.max( 0, Math.min( 1, h ) );
		data[ i + 1 ] = Math.max( 0, Math.min( 1, dark ) );
		data[ i + 2 ] = Math.max( 0, Math.min( 1, 0.5 + old ) );
		data[ i + 3 ] = 1;

	}
	return { width: n, height: n, data };

}
