import { fbm2, hash3i, mulberry32, noise3, smoothstep, type Bounds } from '../../render/data.ts';
import { inlandDepth, landStart, TERRAIN_CELL, TERRAIN_HALF, type TerrainGrids } from './Terrain.ts';

// Where the bamboo stands: a few groves anywhere on the land in from the coast's walk.
//
// Where the bamboo stands (Bamboo.ts builds the culms): a few groves on the land in from the coast's
// walk, among the island's other plants (IslandPlants.ts) and the open meadow. Each grove grows as
// a running bamboo's does: its rhizomes carry it out dense inside, its culms of varied height, its
// edges running out in lobes and tongues where the rhizomes advanced, a few culms standing alone
// ahead of it on the open ground.
//
// - The ring is by how far inland a point lies (Terrain.ts `inlandDepth`, from the land's rasters,
//   which the world's workers and the main thread read alike): in from the coast's walk (WalkLoop.ts,
//   5 m in), all the way to the middle (`ring`), except about the game's start (`start`: the flat
//   land nearest the world's origin, Terrain.ts `landStart`, where the first islanders stand,
//   game/sim/grid.ts `start`), which no grove covers.
// - The groves' middles (`setGroveLand`, once per land): each cell of a world lattice (`site`) draws
//   a point and a radius (`radius`); a point well inside the ring is a candidate, ranked by a hash
//   of its cell, and the candidates are taken in that order, each `gap` m of meadow clear of those
//   taken before, until the groves hold about `cover` of the land (a mean grove's disc each). So the
//   count follows the land's area: one or two on a small island, a handful on a large one. A land
//   with no candidate well inside the ring (a narrow one, a ring island's) still holds one grove,
//   at the candidate where the ring is fullest (`narrow`), so every world holds bamboo to cut.
// - The groves are a field of the point (`groveAt`): each grove a disc about its middle whose edge a
//   low noise pushes out and in (`lobe` of its radius; the noise's domain warped, so the edge runs
//   out in lobes and tongues), dense to sparse within a metre or so (`edge`). Out of the ring the
//   field falls by `rise`, so no grove reaches the coast's walk; a grove's edge there
//   follows the lobes and the ring's fall together, never a contour.
// - Each cell of a world lattice (`cell`) draws once from a stream of its own whether a culm stands
//   in it (likely in a grove, now and then on the open meadow), where, and the culm's height, girth,
//   age, lean and the seed of its form and of its leaves' colour (BambooColours.ts leafBandAt).
// - The heights in a grove vary as a stand of moso bamboo's do: a coefficient of variation of 0.16
//   to 0.18 (Yang and Tang 2021, Journal of Zhejiang A&F University 38(6); Zhou et al. 2023,
//   Frontiers in Plant Science 14: 1095126). The taller culms are the thicker: those sources give a
//   correlation, and the form is our choice, the diameter at the foot growing as the height to the
//   1.25 (the height as the diameter to the 0.8) with a lognormal spread about it (`size`). Each
//   draw is a quantile of its one uniform: a normal cut at 0.6 and 1.4 of the mean for the height.
//   No other rule: the culms stand wherever the land's top is (`inset` in from the cliff's edge, so
//   a foot stands on the ground).
// - The grove's floor is the meadow's soil and grass, the grass sparser inside (`grassOnLitter`,
//   GROVES `litter`): it thins over a few metres about the culm line to a share of the meadow's
//   (each point kept by a hash against the share left there), along an edge frayed by a second
//   warped noise, never a contour of the groves' field. The grove's inner floor (`litterAt`) begins
//   on the same frayed edge, where the yunpeng do not stand (YunpengSites.ts). Functions of the
//   point and the land, as the groves are; the meadow tests them per anchor.
// - Inside a grove a culm stands nearly upright; toward its open edge it leans out down the
//   density's slope, to the open ground and the light, and bows over at the top in an arc, and it
//   is a little shorter (the youngest culms are at the front).
// A culm belongs to the box its foot lies in (`plantCulms`: the land's placement plants a land chunk
// at a time, LandPlacement.ts), and each cell draws the same wherever a box starts, so the chunks'
// sites together are the whole land's. The land's job plants them with the page's options: the
// switch and the look are module state here, set for its placement alone (`withPlanting`).
// Plain numbers and no three.js, so the world's workers and node can plant it.

export const GROVES = {
	cell: 0.9, // the lattice a culm may stand in (m): one draw per cell
	scale: 16, // the groves' edge noise wavelength (m)
	warp: 5, // how far the noise's domain is pushed (m): the groves' lobed edges
	cover: 0.1, // about the share of the land the groves hold
	// the ring, by how far inland a point lies (`inlandDepth`): the groves rise in from the coast's
	// walk between `ring`'s two depths (m); `rise` lowers the field out of the ring, past a grove's
	// middle
	ring: [ 6.5, 9 ] as const,
	// the clearing about the game's start (`startOf`): the ring falls to nothing over its last half (m)
	start: 14,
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

// the groves' own look, which `loadBambooLook` keeps where its option names none
const LOOK = { cover: GROVES.cover, height: GROVES.height };

/** Another look for the app to load (`bamboo=cover,height`, for comparing): the groves' share of
 * the land and a grown culm's height (m), each left out (or the option null) the default. A
 * load-time setting: set before the meadow and the bamboo are planted (both read the groves): on
 * the app's main thread once at load, and in the land's job (`withPlanting`), which the page names
 * it to (WorldChunks.ts). */
export function loadBambooLook( option: string | null ): void {

	const [ cover, height ] = ( option ?? '' ).split( ',' ).map( Number );
	GROVES.cover = Number.isFinite( cover ) && cover > 0 && cover <= 1 ? cover : LOOK.cover;
	GROVES.height = Number.isFinite( height ) && height > 1 ? height : LOOK.height;

}

// Whether the land holds its plants (`setPlants`).
let plants = true;
// The land's rasters the ring reads, the game's start and the groves' middles and radii
// (`setGroveLand`).
let land: TerrainGrids | null = null, start = { x: 0, z: 0 };
let groves: { x: number; z: number; r: number }[] = [];
// the groves' share of the land the middles were found for (another look finds them again)
let landCover = 0;

/** The land the groves follow: its terrain rasters (WorldShapes.ts WorldGrids `terrain`), from
 * which the ring and the groves' middles are found (see the header). Set before anything reads the
 * groves: on the app's main thread once the land is known, and by each chunk's job in the world's
 * workers from its window (Chunks.ts `buildChunk`); every copy of the rasters gives the same. */
export function setGroveLand( terrain: TerrainGrids ): void {

	if ( land === terrain && landCover === GROVES.cover ) return;
	land = terrain;
	landCover = GROVES.cover;
	const P = GROVES, n = Math.round( 2 * TERRAIN_HALF / TERRAIN_CELL ) + 1;
	// the game's start, and the land's area and its box from the rasters' nodes
	start = landStart( terrain );
	let area = 0, x0 = Infinity, z0 = Infinity, x1 = - Infinity, z1 = - Infinity;
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const d = terrain.near[ j * n + i ];
		if ( d >= 0 ) continue;
		const x = i * TERRAIN_CELL - TERRAIN_HALF, z = j * TERRAIN_CELL - TERRAIN_HALF;
		area += TERRAIN_CELL * TERRAIN_CELL;
		x0 = Math.min( x0, x ); z0 = Math.min( z0, z ); x1 = Math.max( x1, x ); z1 = Math.max( z1, z );

	}
	// the groves' middles: candidates well inside the ring, taken in their cells' hash order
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
	// a land with no middle well inside the ring (a narrow one, a ring island's) still holds a
	// grove: where the ring is fullest (the first so ranked among equals)
	if ( groves.length === 0 ) {

		const best = candidates.reduce<typeof candidates[ number ] | null>( ( b, c ) => b === null || c.ring > b.ring ? c : b, null );
		if ( best ) groves.push( { x: best.x, z: best.z, r: best.r } );

	}

}

/** Whether the land holds its plants: `plants=off` (a debug option, for the tools that measure the
 * land's own light: tools/island/meadow-light.mjs) leaves it without its groves (no culm, no
 * canopy, no grove floor, so the meadow is whole; the ambient light's probes, AmbientProbes.ts, see
 * no medium), without the yunpeng (YunpengSites.ts) and without the island's other plants
 * (IslandPlants.ts; tools/island/verify-plants-off.mjs). Set before anything plants or bakes from
 * the groves: on the app's main thread once at load, and by each chunk's job in the world's workers
 * (Chunks.ts `buildChunk`), which names it. */
export function setPlants( on: boolean ): void {

	plants = on;

}

/** Whether the land holds its plants (`setPlants`). */
export function plantsOn(): boolean {

	return plants;

}

/** Runs `place` on the land of `terrain` with its plants switched by `options.plants` (`setPlants`)
 * and the groves' look `options.bamboo` (`loadBambooLook`), and returns what it gives: the land's
 * job in the world's workers plants with the page's options this way (LandPlacement.ts). The switch
 * and the look are put back as they were afterwards, so the chunks' jobs a worker runs after it see
 * their own (they plant by the default look: the look does not reach them). */
export function withPlanting<T>( terrain: TerrainGrids, options: { plants: boolean; bamboo: string | null }, place: () => T ): T {

	const was = { plants, cover: GROVES.cover, height: GROVES.height };
	setPlants( options.plants );
	loadBambooLook( options.bamboo );
	setGroveLand( terrain );
	try {

		return place();

	} finally {

		plants = was.plants;
		GROVES.cover = was.cover;
		GROVES.height = was.height;

	}

}

/** A culm's place and build: its foot, height (m), foot radius (m), age (0 new to 1 old), the
 * level way it leans ( outX, outZ ), its lean (rad) and bow (m), the groves' density at its foot
 * and the seed of its form and its leaves' colour. */
export interface CulmSite {
	x: number; y: number; z: number; grove: number;
	height: number; radius: number; age: number;
	outX: number; outZ: number; lean: number; bow: number;
	seed: number;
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

/** The groves on the land set (`setGroveLand`): each one's middle and radius (m), before its
 * edge's noise. */
export function grovesOf(): readonly { x: number; z: number; r: number }[] {

	if ( ! land ) throw new Error( 'BambooGroves: the groves are read before their land is set (setGroveLand)' );
	return groves;

}

/** The game's start on the land set (`setGroveLand`; Terrain.ts `landStart`: its flat land nearest
 * the world's origin), where the first islanders stand; the tall plants keep clear of it (GROVES
 * `start`). */
export function startOf(): { x: number; z: number } {

	if ( ! land ) throw new Error( 'BambooGroves: the start is read before the land is set (setGroveLand)' );
	return start;

}

// The ring's share at ( x, z ): 1 in it, 0 on the coast's walk and about the game's start.
function ringAt( x: number, z: number ): number {

	if ( ! land ) throw new Error( 'BambooGroves: the groves are read before their land is set (setGroveLand)' );
	const depth = inlandDepth( land, x, z ), S = GROVES.start;
	return smoothstep( GROVES.ring[ 0 ], GROVES.ring[ 1 ], depth ) * smoothstep( S / 2, S, Math.hypot( x - start.x, z - start.z ) );

}

// How far inside the nearest grove ( x, z ) lies, in its radius (positive in a grove, 1 at its
// middle less its edge's push), lowered out of the ring; far below zero far from every grove. The
// radius of the grove it is read in goes to `nearestGrove` (0 far from every grove).
const nearestGrove = { r: 0 };
function groveLevel( x: number, z: number ): number {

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

	if ( ! plants ) return 0;
	return smoothstep( - GROVES.edge, GROVES.edge, groveLevel( x, z ) );

}

/** How far ( x, z ) lies out from the groves' edge, where their density is a half (m, negative in
 * a grove): the level over its fall along the nearest grove's radius, so a metre out reads about a
 * metre; Infinity far from every grove (more than about 3 m beyond the farthest lobe). */
export function outsideGroves( x: number, z: number ): number {

	if ( ! plants ) return Infinity;
	const level = groveLevel( x, z );
	return nearestGrove.r > 0 ? - level * nearestGrove.r : Infinity;

}

/** The share of the sky a point of the ground at ( x, z ) sees past the groves' canopy: a grove's
 * floor lies in its shade, lit by the sky through the gaps between the culms' leaves (GROVES
 * `shade`), the open meadow under the whole sky. The world's sky visibility takes it (the
 * island's ground and the meadow's tufts, Chunks.ts), and the culms by their height (Bamboo.ts),
 * where the materials do not read the ambient volume, whose probes see the canopy themselves
 * (lighting/AmbientSample.ts CANOPY_SHADE). Beside the volume only the meadow's blades keep the
 * canopy, relative to their tips (Grass.ts `aoCanopy`, `grass.ao.canopy`, by GROVES `shade`
 * from the soil map's density). */
export function groveSky( x: number, z: number ): number {

	return 1 - GROVES.shade * groveAt( x, z );

}

// The litter's fraying noise: a low fractal sum, its domain warped (`litter.warp`), about [-1, 1].
function frayNoise( x: number, z: number ): number {

	const L = GROVES.litter, f = 1 / L.scale, w = L.warp, g = f * 2.3;
	const ux = x + w * noise3( x * g + 9.4, 3.3, z * g - 6.1 ), uz = z + w * noise3( x * g - 2.8, 8.1, z * g + 5.5 );
	return fbm2( ux * f - 14.2, uz * f + 31.7, 3 );

}

/** The grove's inner floor at ( x, z ), 0 (outside) to 1 (well inside): the groves' noise about its
 * threshold, frayed by a noise of its own. A function of the point and the land, as `groveAt`
 * is. */
export function litterAt( x: number, z: number ): number {

	if ( ! plants ) return 0;
	const L = GROVES.litter, v = groveLevel( x, z );
	if ( v < L.gate[ 0 ] - L.fray ) return 0;
	return smoothstep( L.gate[ 0 ], L.gate[ 1 ], v + L.fray * frayNoise( x, z ) );

}

/** Whether grass grows at ( x, z ) for the groves: kept by a hash of the point against the share
 * of the grass the groves leave there (thinning over a few metres into a grove, so the meadow goes
 * over into the sparser grass under the culms gradually). */
export function grassOnLitter( x: number, z: number ): boolean {

	if ( ! plants ) return true;
	const L = GROVES.litter, v = groveLevel( x, z );
	if ( v < L.thin[ 0 ] - L.fray ) return true;
	const bare = ( 1 - L.inside ) * smoothstep( L.thin[ 0 ], L.thin[ 1 ], v + L.fray * frayNoise( x, z ) );
	return hash3i( Math.round( x * 64 ), Math.round( z * 64 ), 7177 ) >= bare;

}

/** The culms over the land's top (`rim`: the distance from the edge of the turf's top, negative
 * inland: RimGround.ts `landRimDistance`) whose feet lie in `box` (half-open, as the chunks tile
 * the plane), on the ground `groundAt` gives, in the lattice's row order. */
export function plantCulms( rim: ( x: number, z: number ) => number, groundAt: ( x: number, z: number ) => number, box: Bounds ): CulmSite[] {

	const P = GROVES, cell = P.cell;
	const stands = ( x: number, z: number ) => inBox( box, x, z ) && ! ( rim( x, z ) > - P.inset );
	const sites: CulmSite[] = [];
	for ( let j = Math.floor( box.z0 / cell ); j * cell < box.z1; j ++ ) {

		for ( let i = Math.floor( box.x0 / cell ); i * cell < box.x1; i ++ ) {

			const site = culmAt( i, j, stands, groundAt );
			if ( site !== null ) sites.push( site );

		}

	}
	return sites;

}

const inBox = ( b: Bounds, x: number, z: number ) => x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1;

/** The culm the lattice's cell ( i, j ) draws, or null: none drawn, or its foot where `stands`
 * says no culm stands (plantCulms: `inset` in from the cliff's edge). On the ground `groundAt`
 * gives. */
export function culmAt( i: number, j: number, stands: ( x: number, z: number ) => boolean, groundAt: ( x: number, z: number ) => number ): CulmSite | null {

	if ( ! plants ) return null;
	const P = GROVES, cell = P.cell;
	const rng = mulberry32( ( hash3i( i, j, 4517 ) * 4294967296 ) >>> 0 );
	// the foot within the cell's middle, so two culms stand at least a third of a cell apart
	const x = ( i + 0.167 + 0.667 * rng() ) * cell, z = ( j + 0.167 + 0.667 * rng() ) * cell;
	const level = groveLevel( x, z ), d = smoothstep( - P.edge, P.edge, level );
	// (the strays ahead of a grove, out to about half its radius past its edge)
	if ( rng() >= P.stray * smoothstep( - 0.6, - P.edge, level ) + ( P.dense - P.stray ) * d ) return null;
	if ( ! stands( x, z ) ) return null;
	// out from the grove: down its density's slope, turned a little (anywhere where it is flat)
	const e = 0.5;
	const gx = groveAt( x + e, z ) - groveAt( x - e, z ), gz = groveAt( x, z + e ) - groveAt( x, z - e );
	const g = Math.hypot( gx, gz );
	const away = g > 1e-3 ? Math.atan2( - gz, - gx ) : rng() * Math.PI * 2;
	return growCulm( rng, x, z, d, away, groundAt );

}

/** The culm at ( x, z ), on the ground `groundAt` gives, where the groves' density is `d`, leaning
 * out toward `away` (rad, turned a little): its height, girth, age, lean, bow and seed drawn from
 * `rng` in that order (`culmAt`; the plant bed grows its own, PlantBed.ts). */
export function growCulm( rng: () => number, x: number, z: number, d: number, away: number, groundAt: ( x: number, z: number ) => number ): CulmSite {

	const P = GROVES;
	const turn = away + ( rng() - 0.5 ) * 1.2;
	const open = 1 - d;
	const S = P.size;
	const height = P.height * ( 0.85 + 0.15 * d ) * 0.95 * ( 1 + S.cv * cutNormal( rng(), S.cut / S.cv ) );
	const radius = height / P.slender / 2 * ( height / ( 0.95 * P.height ) ) ** ( S.power - 1 ) * Math.exp( S.spread * cutNormal( rng(), 3 ) - S.spread * S.spread / 2 );
	const k = rng();
	const age = k < 0.2 ? 0 : k < 0.42 ? 0.35 + 0.4 * rng() : 1;
	const lean = P.lean[ 0 ] + ( P.lean[ 1 ] - P.lean[ 0 ] ) * open * open + ( rng() - 0.5 ) * 0.06;
	const bow = height * ( P.bow[ 0 ] + ( P.bow[ 1 ] - P.bow[ 0 ] ) * open ) * ( 0.6 + 0.8 * rng() );
	const seed = ( rng() * 4294967296 ) >>> 0;
	return { x, y: groundAt( x, z ), z, grove: d, height, radius, age, outX: Math.cos( turn ), outZ: Math.sin( turn ), lean, bow, seed };

}

/** The quantile at `u` (0..1) of a standard normal cut at -a and a: the normal's quantile of u
 * spread over the cut's share of its distribution. */
function cutNormal( u: number, a: number ): number {

	const lo = normalCdf( - a );
	return normalQuantile( lo + u * ( 1 - 2 * lo ) );

}

/** The standard normal's distribution function (erfc by Abramowitz and Stegun's 7.1.26, an error
 * under 1.5e-7). */
function normalCdf( x: number ): number {

	const t = 1 / ( 1 + 0.3275911 * Math.abs( x ) / Math.SQRT2 );
	const erfc = t * ( 0.254829592 + t * ( - 0.284496736 + t * ( 1.421413741 + t * ( - 1.453152027 + t * 1.061405429 ) ) ) ) * Math.exp( - x * x / 2 );
	return x >= 0 ? 1 - erfc / 2 : erfc / 2;

}

/** The standard normal's quantile function (P. J. Acklam's rational approximation, a relative
 * error under 1.2e-9). */
function normalQuantile( p: number ): number {

	const a = [ - 39.69683028665376, 220.9460984245205, - 275.9285104469687, 138.357751867269, - 30.66479806614716, 2.506628277459239 ];
	const b = [ - 54.47609879822406, 161.5858368580409, - 155.6989798598866, 66.80131188771972, - 13.28068155288572 ];
	const c = [ - 0.007784894002430293, - 0.3223964580411365, - 2.400758277161838, - 2.549732539343734, 4.374664141464968, 2.938163982698783 ];
	const d = [ 0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416 ];
	const tail = ( q: number ) => ( ( ( ( ( c[ 0 ] * q + c[ 1 ] ) * q + c[ 2 ] ) * q + c[ 3 ] ) * q + c[ 4 ] ) * q + c[ 5 ] ) / ( ( ( ( d[ 0 ] * q + d[ 1 ] ) * q + d[ 2 ] ) * q + d[ 3 ] ) * q + 1 );
	if ( p < 0.02425 ) return tail( Math.sqrt( - 2 * Math.log( p ) ) );
	if ( p > 1 - 0.02425 ) return - tail( Math.sqrt( - 2 * Math.log( 1 - p ) ) );
	const q = p - 0.5, r = q * q;
	return ( ( ( ( ( a[ 0 ] * r + a[ 1 ] ) * r + a[ 2 ] ) * r + a[ 3 ] ) * r + a[ 4 ] ) * r + a[ 5 ] ) * q / ( ( ( ( ( b[ 0 ] * r + b[ 1 ] ) * r + b[ 2 ] ) * r + b[ 3 ] ) * r + b[ 4 ] ) * r + 1 );

}
