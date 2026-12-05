// The island's shape: a recipe's skeleton, spread by its width and scaled to the world's size.
//
// The island's shape: a recipe's skeleton spread by its width, its coast wiggled by noise, scaled
// to the world's size and drawn on the land lattice.
//
// The island is not grown or eroded: its outline is drawn directly, as rules within ranges
// (docs/design/island.md, The island's shape).
// - A skeleton: one or more polylines, a half width at each point. A short line with a lobe to one
//   side makes a round island (an uneven oval, never a disc), a long line a narrow one, a bent line
//   a crescent, branches a many-lobed island, a point with a tail that narrows into the island's lee a teardrop. The recipes are ranges of one
//   program's parameters (`RECIPES`), drawn once per world: middle values are common and the ends
//   rare (`mid`).
// - Sand trails from an island into its lee: that is the teardrop's tail, and where Beach.ts puts
//   its beach.
// - The skeleton's distance less its width, the segments joined by a polynomial smooth minimum, is
//   the island's signed distance before noise. Several disconnected polylines (an archipelago) are
//   drawn the same way; no recipe draws one yet, since every part of the land must be reachable on
//   foot.
// - Noise only wiggles the coast: a broad warped octave makes bays and headlands, a fine one the
//   coast's turns. A coast's style (`CoastStyle`) sets their sizes: in metres, so a larger island
//   gets more bays and headlands rather than larger ones, or in the island's radius
//   (`scaledCoast`), so every size has the same few.
// - The skeleton (never the noise) is scaled until the land's area is the one asked for (Playability.ts
//   asks for the one whose flat land is the world size's, `WORLD_SIZES`), by bisection on a 1 m
//   raster; then the land is drawn at the lattice's 0.25 m,
//   rounded (no inlet narrower than about 8 m, no neck narrower than about 6 m), kept to the parts
//   the skeleton lies in, and its lakes filled.
//
// Exact arithmetic only (+ - * /, square roots, floor; noise and hashes from render/data.ts; no
// library transcendentals), so a seed and a size make the same island in every engine.

import { Field2D, roundCorners } from './Field2D.ts';
import { fbm2, hash3i, mulberry32, type Rng } from '../../render/data.ts';
import { LAND, LAND_N, LandLattice, turn } from './LandLattice.ts';

/** The world's sizes: the flat land's area (m^2), the land the coast's band leaves level
 * (Playability.ts draws the land until its flat land is this). */
export const WORLD_SIZES = {
	small: { flat: 3000 },
	medium: { flat: 5000 },
	large: { flat: 8000 },
} as const;
export type WorldSize = keyof typeof WORLD_SIZES;
export const isWorldSize = ( s: unknown ): s is WorldSize => typeof s === 'string' && Object.hasOwn( WORLD_SIZES, s );

/** Every land cell lies within this of the world's centre (m). */
export const LAND_RADIUS = LAND.half - 40;

// The recipes and how often each is drawn.
export const RECIPES = [ 'round', 'long', 'crescent', 'branched', 'ring', 'teardrop' ] as const;
export type Recipe = typeof RECIPES[ number ];
const RECIPE_WEIGHT: Record<Recipe, number> = { round: 0.16, long: 0.2, crescent: 0.18, branched: 0.2, ring: 0.14, teardrop: 0.12 };
// The ring's centre line: its points round the loop, how much its width varies (the wide side,
// where the town goes, and a slower wobble) and how far its line is from a circle.
const RING = { points: 32, w: [ 0.2, 0.26 ], wide: [ 0.15, 0.32 ], wobble: [ 0.04, 0.1 ], oval: [ 0.04, 0.14 ] } as const;
// The teardrop's tail: the half width at its end (a share of the island's radius, under the
// style's least: the tail is the one part meant to narrow to nothing), its width part-way along
// as a share of a straight taper's, and how far its heading strays from the lee (turns).
const TAIL = { end: 0.1, waist: 0.75, stray: 0.1 } as const;

/** A coast's style (m): the broad octave's wavelength and amplitude, the warp's amplitude and
 * wavelength, the fine octave's wavelength and amplitude (the amplitudes scaled by the world's
 * tortuosity, drawn in TORTUOSITY), and the least half width a skeleton point spreads to. */
export interface CoastStyle { broad: number; broadAmp: number; warp: number; warpScale: number; fine: number; fineAmp: number; minHalf: number }
// The coast in metres, whatever the island's size. Its least half width: a coast's band is
// the same width on every size, so a small island's narrow parts would be all band.
const COAST: CoastStyle = { broad: 62, broadAmp: 13, warp: 9, warpScale: 40, fine: 13, fineAmp: 1.8, minHalf: 26 };
// The coast in the island's equivalent radius (`scaledCoast`), for the terrain whose coast band is a
// few metres (Terrain.ts): bays and headlands the island's own size, so every size has the same few
// of them, and narrow parts that stay narrow.
const SCALED = { broad: 1.6, broadAmp: 0.14, warp: 0.25, warpScale: 1.3, fine: 0.4, fineAmp: 0.03, minHalf: 0.32 } as const;
const TORTUOSITY = [ 0.6, 1.5 ] as const;

/** The coast's style in the island's equivalent radius R (m). */
export function scaledCoast( R: number ): CoastStyle {

	const S = SCALED;
	return { broad: S.broad * R, broadAmp: S.broadAmp * R, warp: S.warp * R, warpScale: S.warpScale * R, fine: S.fine * R, fineAmp: S.fineAmp * R, minHalf: S.minHalf * R };

}
// the rounding (m): close (inlets), then open (necks)
const CLOSE = 4, OPEN = 3;

/** A skeleton point: its position and the half width the land spreads to round it (m). */
export interface Bone { x: number; z: number; w: number }

/** What a world's draw chose (`drawShape`): the recipe, its skeleton at unit scale, the smooth
 * minimum's radius and the coast's noise. */
export interface ShapeDraw {
	recipe: Recipe;
	skeleton: Bone[][];
	tail?: Bone; // the end of the island's sand tail (a teardrop's), one of the skeleton's points
	blend: number; // the smooth minimum's radius (m, at unit scale)
	tortuosity: number;
	noise: { ox: number; oz: number };
	style: CoastStyle;
}

/** The island a draw makes: its land, the skeleton at its final scale and the scale. */
export interface Shape {
	draw: ShapeDraw;
	scale: number;
	land: LandLattice;
	area: number;
	// the farthest land cell from the world's centre (m)
	radius: number;
}

/** A value in [ lo, hi ]: the mean of three uniforms, so middle values are common and the ends rare. */
export function mid( rng: Rng, lo: number, hi: number ): number {

	return lo + ( hi - lo ) * ( rng() + rng() + rng() ) / 3;

}

/** A random stream for a seed and a salt. */
export function stream( seed: number, salt: number ): Rng {

	return mulberry32( ( hash3i( seed, salt, 7177 ) * 4294967296 ) >>> 0 );

}

/** Where a candidate seed's swell comes from (turns anticlockwise from +x toward +z, the sea's
 * headings): drawn per world, any heading alike. It cuts the coast (Terrain.ts, Beach.ts), lays the
 * teardrop's tail and is the heading the sea's swell shows (the app hands it to the sea), so the
 * exposed coast is where the swell on screen breaks. */
export function swellTurn( seed: number ): number {

	return hash3i( seed, 5, 23 );

}

// ------------------------------------------------------------------ the draw

/** The shape a candidate seed draws for an area: the recipe, its skeleton and the coast's noise
 * (`scaled`: in the island's radius, `scaledCoast`). */
export function drawShape( seed: number, area: number, scaled = false ): ShapeDraw {

	const rng = stream( seed, 1 );
	let u = rng(), recipe: Recipe = RECIPES[ RECIPES.length - 1 ];
	for ( const r of RECIPES ) { if ( u < RECIPE_WEIGHT[ r ] ) { recipe = r; break; } u -= RECIPE_WEIGHT[ r ]; }
	// the equivalent radius: a disc's of the same area
	const R = Math.sqrt( area / Math.PI );
	let skeleton: Bone[][];
	switch ( recipe ) {

		case 'round': {

			// an oval, its ends of different widths, with a lobe to one side that swells the outline
			// there: a disc is the one outline a small island never has
			const aspect = mid( rng, 1.2, 1.6 ), w = R * Math.sqrt( 1 / aspect ) * 0.95, L = 2 * w * ( aspect - 1 );
			const side = rng() < 0.5 ? - 1 : 1, at = ( rng() - 0.5 ) * 0.9 * L;
			skeleton = [
				[ { x: - L / 2, z: 0, w: w * mid( rng, 0.8, 1 ) }, { x: L / 2, z: 0, w: w * mid( rng, 0.8, 1 ) } ],
				[ { x: at, z: side * w * mid( rng, 0.2, 0.45 ), w: w * mid( rng, 0.65, 0.85 ) } ],
			];
			break;

		}
		case 'long': {

			// aspect: the length over the width
			const aspect = mid( rng, 1.8, 3.2 ), w = R * Math.sqrt( 1 / aspect ) * 0.95, L = 2 * w * ( aspect - 1 );
			const bend = ( rng() * 2 - 1 ) * mid( rng, 0, 0.7 ) * L * 0.3;
			skeleton = [ [
				{ x: - L / 2, z: 0, w: w * mid( rng, 0.7, 1 ) },
				{ x: 0, z: bend, w: w * mid( rng, 0.9, 1.1 ) },
				{ x: L / 2, z: 0, w: w * mid( rng, 0.7, 1 ) },
			] ];
			break;

		}
		case 'crescent': {

			const Rc = R * mid( rng, 1.2, 1.7 ), half = mid( rng, 0.17, 0.3 ), w = R * mid( rng, 0.38, 0.5 );
			const line: Bone[] = [];
			let cx = 0;
			for ( let k = 0; k <= 6; k ++ ) {

				const t = k / 3 - 1, [ c, s ] = turn( t * half );
				line.push( { x: Rc * c, z: Rc * s, w: w * ( 1 - 0.45 * t * t ) } );
				cx += Rc * c / 7;

			}
			for ( const b of line ) b.x -= cx;
			skeleton = [ line ];
			break;

		}
		case 'branched': {

			const arms = rng() < 0.6 ? 3 : 4, a0 = rng(), wc = R * mid( rng, 0.5, 0.6 );
			skeleton = [];
			for ( let k = 0; k < arms; k ++ ) {

				const [ c, s ] = turn( a0 + k / arms + ( rng() - 0.5 ) * 0.12 );
				const l = R * mid( rng, 0.9, 1.4 ), kink = ( rng() - 0.5 ) * 0.3 * l;
				skeleton.push( [
					{ x: 0, z: 0, w: wc },
					{ x: c * l * 0.55 - s * kink, z: s * l * 0.55 + c * kink, w: R * mid( rng, 0.34, 0.42 ) },
					{ x: c * l, z: s * l, w: R * mid( rng, 0.24, 0.32 ) },
				] );

			}
			break;

		}
		case 'ring': {

			// a closed loop round a lagoon: an oval centre line whose width is greater on one side.
			// A ring of radius Rc and half width w has an area of 4 pi Rc w, so Rc = R R / ( 4 w )
			const P = RING, w = R * mid( rng, P.w[ 0 ], P.w[ 1 ] ), Rc = R * R / ( 4 * w );
			const oval = mid( rng, P.oval[ 0 ], P.oval[ 1 ] ), wide = mid( rng, P.wide[ 0 ], P.wide[ 1 ] ), wobble = mid( rng, P.wobble[ 0 ], P.wobble[ 1 ] );
			const toWide = rng(), toWobble = rng();
			const line: Bone[] = [];
			// (the last point is the first: turn( 1 ) is turn( 0 ))
			for ( let k = 0; k <= P.points; k ++ ) {

				const t = k / P.points, [ c, s ] = turn( t ), r = Rc * ( 1 + oval * turn( 2 * t )[ 0 ] );
				line.push( { x: r * c, z: r * s, w: w * ( 1 + wide * turn( t - toWide )[ 0 ] + wobble * turn( 3 * t - toWobble )[ 0 ] ) } );

			}
			skeleton = [ line ];
			break;

		}
		case 'teardrop': {

			// a body and a tail along +x that narrows to its end, faster near the body than a straight
			// taper (the body stays a round mass and the tail a spit), bent a little on the way
			const w = R * mid( rng, 0.78, 0.9 ), L = R * mid( rng, 1.5, 1.9 ), at = mid( rng, 0.45, 0.6 );
			const end = R * TAIL.end, bend = ( rng() - 0.5 ) * 0.3 * L;
			skeleton = [ [ { x: 0, z: 0, w }, { x: L * at, z: bend, w: ( w + ( end - w ) * at ) * TAIL.waist }, { x: L, z: 0, w: end } ] ];
			break;

		}

	}
	// a random heading; the teardrop's tail lies in the lee, the way the swell travels
	const [ c, s ] = turn( recipe === 'teardrop' ? swellTurn( seed ) + 0.5 + ( rng() - 0.5 ) * TAIL.stray : rng() );
	for ( const line of skeleton ) for ( const b of line ) {

		const x = b.x * c - b.z * s, z = b.x * s + b.z * c;
		b.x = x; b.z = z;

	}
	// centred on the world's centre by its box
	const box = skeletonBox( skeleton ), mx = ( box.x0 + box.x1 ) / 2, mz = ( box.z0 + box.z1 ) / 2;
	for ( const line of skeleton ) for ( const b of line ) { b.x -= mx; b.z -= mz; }
	const style = scaled ? scaledCoast( R ) : COAST;
	return {
		recipe, skeleton, tail: recipe === 'teardrop' ? skeleton[ 0 ][ 2 ] : undefined, blend: R * 0.3, tortuosity: mid( rng, TORTUOSITY[ 0 ], TORTUOSITY[ 1 ] ),
		noise: { ox: hash3i( seed, 3, 17 ) * 512, oz: hash3i( seed, 4, 19 ) * 512 },
		style: recipe === 'teardrop' ? { ...style, minHalf: Math.min( style.minHalf, R * TAIL.end ) }
			// (the ring's own widths, which lie under the style's least, set its narrow side)
			: recipe === 'ring' ? { ...style, minHalf: Math.min( style.minHalf, R * RING.w[ 0 ] * ( 1 - RING.wide[ 1 ] - RING.wobble[ 1 ] ) ) } : style,
	};

}

// ------------------------------------------------------------------ the distance

// polynomial smooth minimum
function sminPoly( a: number, b: number, k: number ): number {

	const h = Math.max( k - Math.abs( a - b ), 0 ) / k;
	return Math.min( a, b ) - h * h * k * 0.25;

}

/** The skeleton's signed distance less its width at ( x, z ), at `scale` (m, negative inside). */
export function skeletonDistance( draw: ShapeDraw, scale: number, x: number, z: number ): number {

	// (a ring's segments join by the plain minimum: the smooth one, summed over every segment at the
	// same distance from the lagoon's middle, would fill the lagoon)
	const px = x / scale, pz = z / scale, least = draw.style.minHalf;
	const k = draw.recipe === 'ring' ? 0 : draw.blend * scale;
	const smin = ( a: number, b: number, k: number ) => k > 0 ? sminPoly( a, b, k ) : Math.min( a, b );
	let d = Infinity;
	for ( const line of draw.skeleton ) {

		if ( line.length === 1 ) {

			const b = line[ 0 ], dx = px - b.x, dz = pz - b.z;
			d = smin( d, Math.sqrt( dx * dx + dz * dz ) * scale - Math.max( b.w * scale, least ), k );
			continue;

		}
		for ( let n = 0; n + 1 < line.length; n ++ ) {

			const a = line[ n ], b = line[ n + 1 ], ex = b.x - a.x, ez = b.z - a.z;
			const t = Math.min( 1, Math.max( 0, ( ( px - a.x ) * ex + ( pz - a.z ) * ez ) / ( ex * ex + ez * ez ) ) );
			const dx = px - a.x - t * ex, dz = pz - a.z - t * ez;
			d = smin( d, Math.sqrt( dx * dx + dz * dz ) * scale - Math.max( ( a.w + t * ( b.w - a.w ) ) * scale, least ), k );

		}

	}
	return d;

}

/** The coast's noise at ( x, z ) (m): bays and headlands, and the coast's turns. */
export function coastNoise( draw: ShapeDraw, x: number, z: number ): number {

	const C = draw.style, { ox, oz } = draw.noise, t = draw.tortuosity;
	const wx = x + C.warp * fbm2( x / C.warpScale + ox + 2.1, z / C.warpScale + oz - 5.3, 2 ) * 2;
	const wz = z + C.warp * fbm2( x / C.warpScale + ox - 7.4, z / C.warpScale + oz + 1.6, 2 ) * 2;
	return t * ( fbm2( wx / C.broad + ox + 0.37, wz / C.broad + oz + 4.1, 3 ) * 2 * C.broadAmp
		+ fbm2( x / C.fine + ox - 3.3, z / C.fine + oz + 8.8, 2 ) * 2 * C.fineAmp );

}

// ------------------------------------------------------------------ scaling and drawing

// The skeleton's box at unit scale, each point grown by its width.
function skeletonBox( skeleton: Bone[][] ) {

	let x0 = Infinity, z0 = Infinity, x1 = - Infinity, z1 = - Infinity;
	for ( const line of skeleton ) for ( const b of line ) {

		x0 = Math.min( x0, b.x - b.w ); z0 = Math.min( z0, b.z - b.w );
		x1 = Math.max( x1, b.x + b.w ); z1 = Math.max( z1, b.z + b.w );

	}
	return { x0, z0, x1, z1 };

}

// The noise's reach beyond the skeleton (m): the broad octave and the smooth minimum's swell.
const NOISE_PAD = 36;
const SCALE_RANGE = [ 0.4, 2 ] as const;

/** The island of a draw at the area: the skeleton scaled until the land's area is `area`, drawn on
 * the land lattice, rounded, kept to the skeleton's parts, its lakes filled. */
export function drawIsland( draw: ShapeDraw, area: number ): Shape {

	// the 1 m raster the scale is bisected on: the box at the largest scale, within the lattice
	const box = skeletonBox( draw.skeleton ), H = LAND.half;
	const g = SCALE_RANGE[ 1 ];
	const gx0 = Math.max( - H, Math.floor( box.x0 * g - NOISE_PAD ) ), gz0 = Math.max( - H, Math.floor( box.z0 * g - NOISE_PAD ) );
	const gx1 = Math.min( H, Math.ceil( box.x1 * g + NOISE_PAD ) ), gz1 = Math.min( H, Math.ceil( box.z1 * g + NOISE_PAD ) );
	const nx = gx1 - gx0, nz = gz1 - gz0;
	const noise = new Float64Array( ( nx + 1 ) * ( nz + 1 ) );
	// noise on the raster's corners (x0 + i, z0 + j), for the cells' bilinear estimate
	for ( let j = 0; j <= nz; j ++ ) for ( let i = 0; i <= nx; i ++ ) noise[ j * ( nx + 1 ) + i ] = coastNoise( draw, gx0 + i, gz0 + j );
	const noiseAt = ( x: number, z: number ) => {

		const fx = Math.min( nx - 1e-9, Math.max( 0, x - gx0 ) ), fz = Math.min( nz - 1e-9, Math.max( 0, z - gz0 ) );
		const i = Math.floor( fx ), j = Math.floor( fz ), tx = fx - i, tz = fz - j, k = j * ( nx + 1 ) + i;
		return ( noise[ k ] * ( 1 - tx ) + noise[ k + 1 ] * tx ) * ( 1 - tz ) + ( noise[ k + nx + 1 ] * ( 1 - tx ) + noise[ k + nx + 2 ] * tx ) * tz;

	};
	const areaAt = ( s: number ) => {

		let n = 0;
		for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

			const x = gx0 + i + 0.5, z = gz0 + j + 0.5;
			if ( skeletonDistance( draw, s, x, z ) + noiseAt( x, z ) < 0 ) n ++;

		}
		return n;

	};
	let lo: number = SCALE_RANGE[ 0 ], hi: number = SCALE_RANGE[ 1 ];
	for ( let it = 0; it < 18; it ++ ) {

		const s = ( lo + hi ) / 2;
		if ( areaAt( s ) < area ) lo = s; else hi = s;
		if ( hi - lo < 2e-4 ) break;

	}
	const scale = ( lo + hi ) / 2;

	// the land at the lattice's cells over the scaled box and the rounding's reach round it
	const C = LAND.cell, pad = Math.ceil( 2 * ( CLOSE + OPEN ) / C ) + 2;
	const cellOf = ( v: number ) => Math.floor( ( v + H ) / C );
	const i0 = Math.max( 0, cellOf( box.x0 * scale - NOISE_PAD ) - pad ), j0 = Math.max( 0, cellOf( box.z0 * scale - NOISE_PAD ) - pad );
	const i1 = Math.min( LAND_N, cellOf( box.x1 * scale + NOISE_PAD ) + pad ), j1 = Math.min( LAND_N, cellOf( box.z1 * scale + NOISE_PAD ) + pad );
	const wx = i1 - i0, wz = j1 - j0;
	const mask = new Field2D( - H + i0 * C, - H + j0 * C, wx, wz, C );
	for ( let j = 0; j < wz; j ++ ) {

		const z = - H + ( j0 + j + 0.5 ) * C;
		for ( let i = 0; i < wx; i ++ ) {

			const x = - H + ( i0 + i + 0.5 ) * C, sk = skeletonDistance( draw, scale, x, z );
			let f = sk + noiseAt( x, z );
			// the bilinear noise is within centimetres of the noise: exact only near the coast
			if ( Math.abs( f ) < 1 ) f = sk + coastNoise( draw, x, z );
			// the lattice's border cells stay sea, so every lake test sees open sea round the land
			const edge = i0 + i === 0 || j0 + j === 0 || i0 + i === LAND_N - 1 || j0 + j === LAND_N - 1;
			mask.data[ j * wx + i ] = f < 0 && ! edge ? - 1 : 1;

		}

	}
	const rounded = roundCorners( mask.signedDistance(), CLOSE, OPEN ).data;

	// keep the parts a skeleton point lies in
	const solid = new Uint8Array( wx * wz );
	for ( let k = 0; k < solid.length; k ++ ) solid[ k ] = rounded[ k ] < 0 ? 1 : 0;
	const seeds: number[] = [];
	for ( const line of draw.skeleton ) for ( const b of line ) {

		const i = cellOf( b.x * scale ) - i0, j = cellOf( b.z * scale ) - j0;
		if ( i >= 0 && j >= 0 && i < wx && j < wz && solid[ j * wx + i ] ) seeds.push( j * wx + i );

	}
	const kept = fill( wx, wz, seeds, ( q ) => solid[ q ] === 1 );
	// lakes: sea the window's border cannot reach (the window's border is sea: it lies the rounding's
	// reach beyond the land)
	const border: number[] = [];
	for ( let i = 0; i < wx; i ++ ) border.push( i, ( wz - 1 ) * wx + i );
	for ( let j = 0; j < wz; j ++ ) border.push( j * wx, j * wx + wx - 1 );
	const sea = fill( wx, wz, border.filter( ( q ) => ! kept[ q ] ), ( q ) => ! kept[ q ] );
	// a ring keeps its lagoon, the water round the world's centre (its skeleton is centred there)
	const middle = ( cellOf( 0 ) - j0 ) * wx + cellOf( 0 ) - i0;
	const lagoon = draw.recipe === 'ring' && ! kept[ middle ] ? fill( wx, wz, [ middle ], ( q ) => ! kept[ q ] ) : new Uint8Array( 0 );
	const land = new LandLattice();
	let cells = 0, r2 = 0;
	for ( let q = 0; q < wx * wz; q ++ ) {

		if ( ! kept[ q ] && ( sea[ q ] || lagoon[ q ] ) ) continue;
		const i = q % wx + i0, j = Math.floor( q / wx ) + j0;
		land.set( i, j );
		cells ++;
		const x = - H + ( i + 0.5 ) * C, z = - H + ( j + 0.5 ) * C;
		r2 = Math.max( r2, x * x + z * z );

	}
	return { draw, scale, land, area: cells * C * C, radius: Math.sqrt( r2 ) };

}

// 4-connected flood fill over a window's grid from the given cells, through cells where pass( q )
export function fill( nx: number, nz: number, seeds: number[], pass: ( q: number ) => boolean ): Uint8Array {

	const seen = new Uint8Array( nx * nz ), stack: number[] = [];
	for ( const q of seeds ) if ( ! seen[ q ] ) { seen[ q ] = 1; stack.push( q ); }
	while ( stack.length ) {

		const q = stack.pop() as number, i = q % nx, j = ( q - i ) / nx;
		if ( i + 1 < nx && ! seen[ q + 1 ] && pass( q + 1 ) ) { seen[ q + 1 ] = 1; stack.push( q + 1 ); }
		if ( i > 0 && ! seen[ q - 1 ] && pass( q - 1 ) ) { seen[ q - 1 ] = 1; stack.push( q - 1 ); }
		if ( j + 1 < nz && ! seen[ q + nx ] && pass( q + nx ) ) { seen[ q + nx ] = 1; stack.push( q + nx ); }
		if ( j > 0 && ! seen[ q - nx ] && pass( q - nx ) ) { seen[ q - nx ] = 1; stack.push( q - nx ); }

	}
	return seen;

}
