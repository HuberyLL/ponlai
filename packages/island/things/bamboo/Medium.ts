import { plantsOn } from '../../world/PlantSwitch.ts';
import { CULM, LEAF_MEAN, MOTTLE } from './Colours.ts';
import { GROVES, groveAt } from './Groves.ts';
import { CROWN, culmAt } from './Place.ts';

// The groves as the ambient light's probes see them: a participating medium over the land.
//
// The probes' rays (world/AmbientProbes.ts) march through it (Beer-Lambert). Per cell of a
// world-anchored grid, from the ground to the culms' mean height: the culms as vertical cylinders,
// their density and diameter from GROVES and `groveAt` at the cell, and from where the branches start
// (CROWN `from`) up, a crown where the culms' crowns stand. Each culm the lattice draws (Place.ts
// `culmAt`) spreads its crown along its axis, leaning and bowing out as Draw.ts bends it, and its
// branches' reach round it; a cell's crown is that density over a grove's deep inside (at most 1), its
// vertical transmittance the canopy's `groveSky` at that density. A grove's crowns lean out over its
// edge by a few metres (the culms lean out to the light), so the edge's ground sees them overhead.
// Plain numbers and no three.js, and part of the world's generator (WorldSeed.ts).

/** The grid's cell (m). */
export const MEDIUM_CELL = 1;
// a culm's mean height where its height's middle is `height`: the cut normal (Place.ts `growCulm`)
// keeps it at this share
const mean = ( height: number ) => 0.95 * height;
/** The default groves' top over their ground (m). */
export const MEDIUM_TOP = mean( GROVES.height );
// the points along a crown's axis it is spread over, and how far round them its leaves stand, of its
// longest branch
const CROWN_STEPS = 10, LEAVES_REACH = 0.6;

// The culms' albedo: green to the old colour by the groves' mean age (Place.ts `growCulm`: a fifth
// new, a fifth and more between, the rest old), then the brown mottle over the cover that mean age
// gives (MOTTLE: its cover at the foot, thinning to `top` of it between 0.15 and 0.85 of the culm's
// height, averaged here as a straight ramp).
const AGED_SHARE = 0.22 * 0.55 + 0.58;
const MOTTLE_SHARE = AGED_SHARE * MOTTLE.cover * ( 0.15 + 0.7 * ( 1 + MOTTLE.top ) / 2 + 0.15 * MOTTLE.top );
/** What the medium scatters of the light that reaches it (linear albedos): the culms' and the leaves'.
 * A bamboo leaf lets through about a third of what it reflects in the visible, so its scattering
 * albedo is its reflectance times 1.3. */
export const MEDIUM_ALBEDO = {
	culms: [ 0, 1, 2 ].map( ( c ) => ( CULM.green[ c ] * ( 1 - AGED_SHARE ) + CULM.old[ c ] * AGED_SHARE ) * ( 1 - MOTTLE_SHARE ) + CULM.mottle[ c ] * MOTTLE_SHARE ),
	leaves: LEAF_MEAN.map( ( v ) => 1.3 * v ),
};

/** A square of the grid: its first cell and its cells along a side. */
interface Square { i0: number; k0: number; n: number }

/** The medium over a square of the grid, a number per cell in rows along x: the ground and the medium's
 * top (m; - Infinity where there is none), the crowns' foot (m), the culms' and the leaves' extinction
 * (per m). */
export interface GroveMedium { ground: Float32Array; top: Float32Array; crown: Float32Array; culms: Float32Array; leaves: Float32Array }

/** The medium over `square`, on the land whose coast lies `coast` m away (negative inland) and whose
 * ground is at `height`. None on a land without its plants. */
export function groveMedium( square: Square, coast: ( x: number, z: number ) => number, height: ( x: number, z: number ) => number ): GroveMedium {

	const { i0, k0, n } = square, P = GROVES;
	const medium: GroveMedium = { ground: new Float32Array( n * n ), top: new Float32Array( n * n ).fill( - Infinity ), crown: new Float32Array( n * n ), culms: new Float32Array( n * n ), leaves: new Float32Array( n * n ) };
	if ( ! plantsOn() ) return medium;
	const stands = ( x: number, z: number ) => ! ( coast( x, z ) > - P.inset );
	const crowns = crownsOver( square, stands );
	for ( let k = 0; k < n; k ++ ) for ( let i = 0; i < n; i ++ ) {

		const x = ( i0 + i + 0.5 ) * MEDIUM_CELL, z = ( k0 + k + 0.5 ) * MEDIUM_CELL, c = k * n + i;
		if ( ! stands( x, z ) ) continue;
		const d = groveAt( x, z ), g = height( x, z ), crowned = Math.min( crowns[ c ], 1 );
		// a culm's mean height and diameter at this density (the girth's lognormal keeps its height
		// over its diameter near GROVES `slender`), and the crowns' mean height at theirs
		const H = mean( P.height * ( 0.85 + 0.15 * d ) ), D = H / P.slender;
		const crownH = mean( P.height * ( 0.85 + 0.15 * crowned ) );
		medium.ground[ c ] = g;
		medium.top[ c ] = g + Math.max( H, crownH );
		medium.crown[ c ] = g + CROWN.from * crownH;
		// culms per m^2 times their diameter: a level ray's extinction (per m)
		medium.culms[ c ] = ( P.stray + ( P.dense - P.stray ) * d ) / ( P.cell * P.cell ) * D;
		// the crown's: its depth's optical thickness leaves the canopy's groveSky straight up
		medium.leaves[ c ] = - Math.log( 1 - P.shade * crowned ) / ( ( 1 - CROWN.from ) * crownH );

	}
	return medium;

}

// The crowns' density on the square's cells, over a grove's deep inside: every culm the lattice draws
// with its foot in the square, where one `stands`, its crown in CROWN_STEPS points along its axis (the
// instances' lean and bow, vegetation/PlantInstances.ts `stemAxis`, level offset only), each spread
// over its centre and 8 points round it at the leaves' reach.
function crownsOver( { i0: ci0, k0: ck0, n }: Square, stands: ( x: number, z: number ) => boolean ): Float32Array {

	const P = GROVES, x0 = ci0 * MEDIUM_CELL, z0 = ck0 * MEDIUM_CELL, side = n * MEDIUM_CELL;
	const crowns = new Float32Array( n * n ), share = 1 / ( CROWN_STEPS * 9 ) / ( P.dense / ( P.cell * P.cell ) ) / ( MEDIUM_CELL * MEDIUM_CELL );
	const level = () => 0;
	const i0 = Math.floor( x0 / P.cell ), i1 = Math.ceil( ( x0 + side ) / P.cell );
	const j0 = Math.floor( z0 / P.cell ), j1 = Math.ceil( ( z0 + side ) / P.cell );
	for ( let j = j0; j < j1; j ++ ) for ( let i = i0; i < i1; i ++ ) {

		const culm = culmAt( i, j, stands, level );
		if ( culm === null || culm.x < x0 || culm.x >= x0 + side || culm.z < z0 || culm.z >= z0 + side ) continue;
		const h = culm.height, reach = LEAVES_REACH * CROWN.branch * h, sin = Math.sin( culm.lean );
		for ( let a = 0; a < CROWN_STEPS; a ++ ) {

			const s = CROWN.from + ( 1 - CROWN.from ) * ( a + 0.5 ) / CROWN_STEPS, off = s * h * sin + culm.bow * Math.pow( s, 2.5 );
			const cx = culm.x + culm.outX * off, cz = culm.z + culm.outZ * off;
			for ( let b = 0; b < 9; b ++ ) {

				const r = b === 0 ? 0 : reach, t = b * Math.PI / 4;
				const mi = Math.floor( ( cx + r * Math.cos( t ) ) / MEDIUM_CELL ) - ci0, mk = Math.floor( ( cz + r * Math.sin( t ) ) / MEDIUM_CELL ) - ck0;
				if ( mi >= 0 && mk >= 0 && mi < n && mk < n ) crowns[ mk * n + mi ] += share;

			}

		}

	}
	return crowns;

}
