import { fbm2, hash3i, mulberry32, noise3, smoothstep } from '../../../render/data.ts';
import { plantsOn } from '../../world/PlantSwitch.ts';
import { inlandDepth, landMiddle, TERRAIN_CELL, TERRAIN_HALF, type TerrainGrids } from '../../world/Terrain.ts';

// The bamboo's groves as a field of the land: what the rest of the island asks of them.
//
// A few groves stand on the land in from the coast's walk, each grown as a running bamboo's is: dense
// inside, its edges running out in lobes and tongues where the rhizomes advanced. The culms that stand
// in them are Place.ts's.
//
// - The groves stand in a ring by how far inland a point lies (`ring`), except about the land's middle
//   (`middle`), which no grove covers: open ground to build on.
// - The groves' middles (`setGroveLand`): each cell of a world lattice (`site`) draws a point and a
//   radius; the points well inside the ring are taken in the order of a hash of their cells, each `gap`
//   m of meadow clear of those taken before, until the groves hold about `cover` of the land (a mean
//   grove's disc each). So the count follows the land's area: one or two on a small island, a handful
//   on a large one.
// - Out of the ring the groves' field falls by `rise`, so no grove reaches the coast's walk; a grove's
//   edge there follows the lobes and the ring's fall together, never a contour.
// - The grove's floor is the meadow's soil and grass, the grass sparser inside (`grassOnLitter`, GROVES
//   `litter`), along an edge frayed by a second warped noise. The grove's inner floor (`litterAt`)
//   begins on the same frayed edge, where the yunpeng do not stand (YunpengSites.ts).
//
// The land and the look are module state, set before anything reads the groves; the land's job sets
// them for its placement alone (`withGroves`). Plain numbers and no three.js, and part of the world's
// generator (WorldSeed.ts).

export const GROVES = {
	cell: 0.9, // the lattice a culm may stand in (m): one draw per cell
	scale: 16, // the groves' edge noise wavelength (m)
	warp: 5, // how far the noise's domain is pushed (m): the groves' lobed edges
	cover: 0.1, // about the share of the land the groves hold
	// the groves rise in from the coast's walk between these two depths inland (m, `inlandDepth`); `rise`
	// lowers the field out of the ring, past a grove's middle
	ring: [ 6.5, 9 ] as const,
	// the clearing about the land's middle (m): the ring falls to nothing over its last half
	middle: 14,
	rise: 1,
	// the groves' middles: a lattice of `site` m, a grove's radius drawn between `radius`'s (m), the
	// meadow left between two groves (`gap`, m) and how far the noise moves a grove's edge (`lobe`,
	// of its radius)
	site: 6, radius: [ 6, 10 ] as const, gap: 6, lobe: 0.35,
	// a land with no middle well inside the ring still holds one grove (every world holds a grove
	// the game's bamboo is cut from), at the candidate where the ring is fullest, if over `narrow`
	narrow: 0.5,
	edge: 0.07, // a grove's edge, in its radius: dense to sparse within a metre or so
	dense: 0.85, // a cell's chance of a culm inside a grove
	stray: 0.04, // and on the open meadow ahead of a grove's edge (`culmAt`)
	height: 13, // a grown culm's height (m), inside a grove: their mean there is 0.95 of it
	slender: 130, // a culm's height over its diameter at the foot, at the grove's mean height
	// the culms' sizes: the height's coefficient of variation (`cv`, a normal cut at `cut` of the
	// mean each way), the foot's diameter as the height to the power `power` (D ~ H^1.25,
	// H ~ D^0.8), and its spread about that (`spread`, the sd of its log, cut at three sds)
	size: { cv: 0.175, cut: 0.4, power: 1.25, spread: 0.12 },
	lean: [ 0.04, 0.28 ] as const, // a culm's lean (rad) inside a grove and at its open edge
	bow: [ 0.04, 0.16 ] as const, // how far the top bows over (of the height), inside and at the edge
	inset: 0.35, // a foot's least distance in from the cliff's edge (m)
	shade: 0.72, // the share of the sky a full grove's canopy hides from its floor (`groveSky`)
	// the grove's inner floor (`litterAt`): where it begins and is whole, in the groves'
	// noise about its threshold (`gate`: the culm line at 0), how far a second noise frays that edge
	// (`fray`, in the same units, times the noise's about -1 to 1), and that noise's wavelength and
	// its domain's push (`scale`, `warp`, m)
	litter: { gate: [ - 0.02, 0.04 ], fray: 0.2, scale: 2.5, warp: 1.5,
		// how the grass thins into a grove (`grassOnLitter`): the share of it kept falls from all to
		// `inside` across `thin` of the same frayed noise, a few metres each way of where the inner
		// floor begins, and stays at `inside` under the culms
		thin: [ - 0.12, 0.14 ], inside: 0.35 },
};

const LOOK = { cover: GROVES.cover, height: GROVES.height };

/** Another look for the app to load (`bamboo=cover,height`, for comparing): the groves' share of the
 * land and a grown culm's height (m), each left out the default. Set once at load, before the meadow
 * and the bamboo are planted (both read the groves), and in the land's job (`withGroves`). */
export function loadBambooLook( option: string | null ): void {

	const [ cover, height ] = ( option ?? '' ).split( ',' ).map( Number );
	GROVES.cover = Number.isFinite( cover ) && cover > 0 && cover <= 1 ? cover : LOOK.cover;
	GROVES.height = Number.isFinite( height ) && height > 1 ? height : LOOK.height;

}

let land: TerrainGrids | null = null, middle = { x: 0, z: 0 };
let groves: { x: number; z: number; r: number }[] = [];
// the groves' share of the land the middles were found for (another look finds them again)
let landCover = 0;

/** The land the groves follow, from its terrain rasters (WorldShapes.ts WorldGrids `terrain`). Set
 * before anything reads the groves: on the app's main thread once the land is known, and by each
 * chunk's job in the world's workers from its window (Chunks.ts `buildChunk`); every copy of the
 * rasters gives the same. */
export function setGroveLand( terrain: TerrainGrids ): void {

	if ( land === terrain && landCover === GROVES.cover ) return;
	land = terrain;
	landCover = GROVES.cover;
	const P = GROVES, n = Math.round( 2 * TERRAIN_HALF / TERRAIN_CELL ) + 1;
	middle = landMiddle( terrain );
	let area = 0, x0 = Infinity, z0 = Infinity, x1 = - Infinity, z1 = - Infinity;
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const d = terrain.near[ j * n + i ];
		if ( d >= 0 ) continue;
		const x = i * TERRAIN_CELL - TERRAIN_HALF, z = j * TERRAIN_CELL - TERRAIN_HALF;
		area += TERRAIN_CELL * TERRAIN_CELL;
		x0 = Math.min( x0, x ); z0 = Math.min( z0, z ); x1 = Math.max( x1, x ); z1 = Math.max( z1, z );

	}
	const candidates: { x: number; z: number; r: number; rank: number; ring: number }[] = [];
	for ( let j = Math.floor( z0 / P.site ); j * P.site <= z1; j ++ ) for ( let i = Math.floor( x0 / P.site ); i * P.site <= x1; i ++ ) {

		const rng = mulberry32( ( hash3i( i, j, 4733 ) * 4294967296 ) >>> 0 );
		const x = ( i + rng() ) * P.site, z = ( j + rng() ) * P.site, r = P.radius[ 0 ] + ( P.radius[ 1 ] - P.radius[ 0 ] ) * rng();
		const ring = ringAt( x, z );
		if ( ring > P.narrow ) candidates.push( { x, z, r, rank: hash3i( i, j, 4751 ), ring } );

	}
	candidates.sort( ( a, b ) => a.rank - b.rank );
	const mean = ( P.radius[ 0 ] + P.radius[ 1 ] ) / 2, count = Math.max( 1, Math.round( P.cover * area / ( Math.PI * mean * mean ) ) );
	groves = [];
	for ( const c of candidates ) {

		if ( groves.length >= count ) break;
		if ( c.ring > 0.99 && groves.every( ( g ) => Math.hypot( g.x - c.x, g.z - c.z ) >= g.r + c.r + P.gap ) ) groves.push( { x: c.x, z: c.z, r: c.r } );

	}
	// no middle well inside the ring (`narrow`): where the ring is fullest (the first so ranked among
	// equals)
	if ( groves.length === 0 ) {

		const best = candidates.reduce<typeof candidates[ number ] | null>( ( b, c ) => b === null || c.ring > b.ring ? c : b, null );
		if ( best ) groves.push( { x: best.x, z: best.z, r: best.r } );

	}

}

/** Runs `place` with the groves on the land of `terrain`, in the look `look` (`loadBambooLook`), and
 * returns what it gives. The look is put back as it was afterwards, so the chunks' jobs a worker runs
 * after it see their own (they plant by the default look: the look does not reach them). */
export function withGroves<T>( terrain: TerrainGrids, look: string | null, place: () => T ): T {

	const { cover, height } = GROVES;
	loadBambooLook( look );
	setGroveLand( terrain );
	try {

		return place();

	} finally {

		GROVES.cover = cover;
		GROVES.height = height;

	}

}

// The grove field's noise: a low fractal sum, its domain warped twice (broadly, then finer, so the
// edges run out in tongues), about [-1, 1].
function groveNoise( x: number, z: number ): number {

	const w = GROVES.warp, f = 1 / GROVES.scale, g = f * 2.7;
	const ux = x + w * noise3( x * f * 0.9 + 3.1, 7.7, z * f * 0.9 - 1.3 );
	const uz = z + w * noise3( x * f * 0.9 - 5.2, 2.9, z * f * 0.9 + 4.4 );
	const wx = ux + w * 0.45 * noise3( ux * g - 8.6, 1.9, uz * g + 2.2 );
	const wz = uz + w * 0.45 * noise3( ux * g + 6.4, 5.3, uz * g - 3.7 );
	return fbm2( wx * f + 26.1, wz * f + 1.3, 3 );

}

/** Each grove's middle and radius (m), before its edge's noise. */
export function grovesOf(): readonly { x: number; z: number; r: number }[] {

	if ( ! land ) throw new Error( 'bamboo/Groves.ts: the groves are read before their land is set (setGroveLand)' );
	return groves;

}

/** The land's flat ground nearest the world's origin (Terrain.ts `landMiddle`); the tall plants keep
 * clear of it (GROVES `middle`). */
export function middleOf(): { x: number; z: number } {

	if ( ! land ) throw new Error( 'bamboo/Groves.ts: the middle is read before the land is set (setGroveLand)' );
	return middle;

}

// The ring's share at ( x, z ): 1 in it, 0 on the coast's walk and about the land's middle.
function ringAt( x: number, z: number ): number {

	if ( ! land ) throw new Error( 'bamboo/Groves.ts: the groves are read before their land is set (setGroveLand)' );
	const depth = inlandDepth( land, x, z ), S = GROVES.middle;
	return smoothstep( GROVES.ring[ 0 ], GROVES.ring[ 1 ], depth ) * smoothstep( S / 2, S, Math.hypot( x - middle.x, z - middle.z ) );

}

// the radius of the grove `groveLevel` last read its point in (0 far from every grove)
const nearestGrove = { r: 0 };
/** How far inside the nearest grove ( x, z ) lies, in its radius (positive in a grove, 1 at its middle
 * less its edge's push), lowered out of the ring; far below zero far from every grove. Holds whether
 * the land has its plants or not. */
export function groveLevel( x: number, z: number ): number {

	const P = GROVES;
	let level = - 2;
	nearestGrove.r = 0;
	for ( const g of groves ) {

		const d = Math.hypot( x - g.x, z - g.z );
		if ( d < g.r * ( 1 + P.lobe ) + 3 && 1 - d / g.r > level ) {

			level = 1 - d / g.r;
			nearestGrove.r = g.r;

		}

	}
	if ( level <= - 1 ) return level;
	return level + P.lobe * groveNoise( x, z ) - P.rise * ( 1 - ringAt( x, z ) );

}

/** The groves' density at ( x, z ): 1 inside a grove, 0 on the open meadow, the edge between. */
export function groveAt( x: number, z: number ): number {

	if ( ! plantsOn() ) return 0;
	return smoothstep( - GROVES.edge, GROVES.edge, groveLevel( x, z ) );

}

/** How far ( x, z ) lies out from the groves' edge, where their density is a half (m, negative in
 * a grove): the level over its fall along the nearest grove's radius, so a metre out reads about a
 * metre; Infinity far from every grove (more than about 3 m beyond the farthest lobe). */
export function outsideGroves( x: number, z: number ): number {

	if ( ! plantsOn() ) return Infinity;
	const level = groveLevel( x, z );
	return nearestGrove.r > 0 ? - level * nearestGrove.r : Infinity;

}

/** The share of the sky a point of the ground at ( x, z ) sees past the groves' canopy: a grove's floor
 * lies in its shade, lit by the sky through the gaps between the culms' leaves (GROVES `shade`). The
 * world's sky visibility takes it (the island's ground and the meadow's tufts, Chunks.ts), and the
 * culms by their height (Materials.ts), where the materials do not read the ambient volume, whose
 * probes see the canopy themselves (lighting/AmbientSample.ts CANOPY_SHADE). Beside the volume only the
 * meadow's blades keep the canopy, relative to their tips (Grass.ts `aoCanopy`, `grass.ao.canopy`, by
 * GROVES `shade` from the soil map's density). */
export function groveSky( x: number, z: number ): number {

	return 1 - GROVES.shade * groveAt( x, z );

}

// The litter's fraying noise: a low fractal sum, its domain warped (`litter.warp`), about [-1, 1].
function frayNoise( x: number, z: number ): number {

	const L = GROVES.litter, f = 1 / L.scale, w = L.warp, g = f * 2.3;
	const ux = x + w * noise3( x * g + 9.4, 3.3, z * g - 6.1 ), uz = z + w * noise3( x * g - 2.8, 8.1, z * g + 5.5 );
	return fbm2( ux * f - 14.2, uz * f + 31.7, 3 );

}

/** The grove's inner floor at ( x, z ), 0 (outside) to 1 (well inside), its edge frayed by a noise of
 * its own. */
export function litterAt( x: number, z: number ): number {

	if ( ! plantsOn() ) return 0;
	const L = GROVES.litter, v = groveLevel( x, z );
	if ( v < L.gate[ 0 ] - L.fray ) return 0;
	return smoothstep( L.gate[ 0 ], L.gate[ 1 ], v + L.fray * frayNoise( x, z ) );

}

/** Whether grass grows at ( x, z ) for the groves: kept by a hash of the point against the share of the
 * grass the groves leave there. */
export function grassOnLitter( x: number, z: number ): boolean {

	if ( ! plantsOn() ) return true;
	const L = GROVES.litter, v = groveLevel( x, z );
	if ( v < L.thin[ 0 ] - L.fray ) return true;
	const bare = ( 1 - L.inside ) * smoothstep( L.thin[ 0 ], L.thin[ 1 ], v + L.fray * frayNoise( x, z ) );
	return hash3i( Math.round( x * 64 ), Math.round( z * 64 ), 7177 ) >= bare;

}
