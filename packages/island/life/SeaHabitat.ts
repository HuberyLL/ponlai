import type { ShoreField } from '../../render/data.ts';
import { hash3i, mulberry32, smoothstep } from '../../render/data.ts';
import type { Rock, WorldData } from '../world/types.ts';
import { farHeight, openSeaBeds } from '../world/Bathymetry.ts';
import { SEA_HALF, seaZones, seaZonesRecord, type SeaZones } from '../world/Seabed.ts';
import { terrainDistance } from '../world/Terrain.ts';
import { LAND_REACH } from '../world/WorldShapes.ts';
import { rockExtent } from '../world/Stones.ts';

// What the sea offers its life at a point.
//
// What the sea offers its life at a point: the distance from the coast, the floor's depth, the
// seagrass, the stones, and the reef's ground the floor's own zones make (Seabed.ts SeaZones: the
// rock that stands through the platform's sand at a rocky coast's foot, in clusters and along the
// platform's rim, the edge's slope and the deep floor); and the measures the numbers of each kind
// follow.
//
// Everything here reads the land's own fields (WorldData: the shore's signed distance, the rendered
// floor's height and its beds, the world's grids), so a creature's habitat is a function of the
// land, and nothing is placed by hand. Past the fields' bounds the far floor answers (Bathymetry.ts:
// the far grid's height, `openSeaBeds` on it), and the distance from the coast is the terrain's
// raster's.
//
// The reef's ground. The floor's zones are read once at load on a ZONE_CELL lattice over the
// terrain's square (SEA_HALF), wherever the floor lies no deeper than ZONE_DEPTH (the deepest any of
// the floor's life grows, with a margin), and reduced to the few shares the layout needs (`ground`):
// how much of the floor is hard ground, how much of it the reef's colonies cover, where large coral
// heads stand, where the rubble's mounds lie on the sand, and the sea cliff's share of the coast
// near by (the layout's exposure to the swell). The shares are smooth over metres, so the lattice
// carries them; the layout reads them bilinear.
//
// Where the colonies grow, zone by zone (`ground`, the shares of the floor):
//   - the rock at a rocky coast's foot: scoured by the waves, a few colonies (COVER.foot)
//   - the platform's rim, where its edge is too steep to hold sand: about half grown over
//     (COVER.rim)
//   - the clusters of rock on the platform and down the edge's upper slope: mounds crowded with
//     colonies, where the large heads stand (COVER.cluster)
//   - the edge's slope off its rock: sand with the rubble's mounds (COVER.rubble)
//   - the platform's sand: bare, and the seagrass's meadows (Bathymetry.ts `seabedBeds`), which
//     hold no colonies
//   - the stones: what each carries (FloorLife.ts `reef`)

// the zones' lattice (m) and the deepest floor (m) it reads them on
const ZONE_CELL = 2, ZONE_N = 2 * SEA_HALF / ZONE_CELL + 1, ZONE_DEPTH = 24;
// the shares the lattice holds per node (`ground`)
const G_HARD = 0, G_COVER = 1, G_HEAD = 2, G_RUBBLE = 3, G_EXPOSURE = 4, G_DISTANCE = 5, G_CREST = 6, G_MOAT = 7, G_N = 8;
// the share of each zone's hard ground the reef's colonies cover, and the share of the edge's
// slope's sand that is the rubble mounds' ground
const COVER = { foot: 0.35, rim: 0.5, cluster: 0.7, rubble: 0.5 } as const;
// the reef fish's homes on the reef's heads (`heads`): one per HEAD_CELL metres at most, where the
// heads' share reaches HEAD_COVER
const HEAD_CELL = 5, HEAD_COVER = 0.5;

// A reef grows on a stone at least REEF_SIZE metres across its half axis, whose foot lies deeper than
// REEF_FOOT metres: a smaller stone rolls in a swell, and a shallower one is scoured by the waves
// and dries at the lowest tides (FloorLife.ts settles them, the reef's fish keep round them).
const REEF_SIZE = 0.3, REEF_FOOT = - 1.4;

// bilinear lookup in a world field's channel `c` of `stride` (texel centres at x0 + ( i + 0.5 ) *
// cell); NaN outside
function lookup( f: ShoreField, stride = 1, c = 0 ): ( x: number, z: number ) => number {

	return ( x, z ) => {

		const fx = ( x - f.x0 ) / f.cell - 0.5, fz = ( z - f.z0 ) / f.cell - 0.5;
		const i = Math.floor( fx ), j = Math.floor( fz );
		if ( i < 0 || j < 0 || i + 1 >= f.nx || j + 1 >= f.nz ) return NaN;
		const u = fx - i, v = fz - j, d = f.data, k = j * f.nx + i;
		const at = ( n: number ) => d[ n * stride + c ];
		return ( at( k ) * ( 1 - u ) + at( k + 1 ) * u ) * ( 1 - v ) + ( at( k + f.nx ) * ( 1 - u ) + at( k + f.nx + 1 ) * u ) * v;

	};

}

// The reef's ground at a point from its zones (see the header): the hard ground's share, the share
// the colonies cover, the large heads' share, the rubble mounds' ground (sand between the reef's
// features, where the floor's outcrops lie: SeaEcology.ts), into `out` at `o`.
function ground( Z: SeaZones, out: Float32Array, o: number ): void {

	// the outcrops off the coast's foot and the platform's rim: the clusters, where the heads stand
	const cluster = Z.hard * ( 1 - Math.max( Z.foot, Z.rim ) );
	out[ o + G_HARD ] = Z.hard;
	out[ o + G_COVER ] = Z.hard * Math.max( COVER.foot * Z.foot, COVER.rim * Z.rim, COVER.cluster * ( 1 - Math.max( Z.foot, Z.rim ) ) );
	out[ o + G_HEAD ] = cluster;
	out[ o + G_RUBBLE ] = COVER.rubble * Z.slope * ( 1 - Z.hard );
	out[ o + G_EXPOSURE ] = Z.exposure;
	out[ o + G_CREST ] = 0;
	out[ o + G_MOAT ] = cluster * Z.platform;

}

/** The sea's habitat over a land (WorldData). */
export class SeaHabitat {

	/** The island's centroid on the sea level's section and its outline's mean radius (m). */
	readonly centre: { x: number; z: number; radius: number };
	/** The coast's length (m) and the shelf's area shallower than 6 m (m²). */
	readonly coastLength: number;
	readonly shelfArea: number;
	/** The area of seagrass meadow (cover-weighted, m²) within the fields' bounds. */
	readonly meadowArea: number;
	readonly rocks: readonly Rock[];
	/** The stones a reef grows on. */
	readonly reefs: readonly Rock[];
	/** The reef's heads: points where large coral heads stand (the clusters of rock on the platform
	 * and down the edge's upper slope), the floor's height there, at most one per HEAD_CELL square. */
	readonly heads: readonly { x: number; z: number; floor: number }[];
	/** The shore's field's bounds (m), over which the floor's own fields (its height, its beds) lie. */
	readonly bounds: { x0: number; z0: number; x1: number; z1: number };
	/** The reef's ground's bounds (m): the terrain's square. */
	readonly reach = { x0: - SEA_HALF, z0: - SEA_HALF, x1: SEA_HALF, z1: SEA_HALF };
	private readonly coastAt: ( x: number, z: number ) => number;
	private readonly floorAt: ( x: number, z: number ) => number;
	private readonly grassAt: ( x: number, z: number ) => number;
	private readonly farAt: ( x: number, z: number ) => number;
	// the reef's ground on the zones' lattice, G_N shares a node
	private readonly grounds = new Float32Array( ZONE_N * ZONE_N * G_N );

	constructor( data: WorldData ) {

		this.coastAt = lookup( data.shore );
		this.floorAt = lookup( data.seabedField );
		this.grassAt = lookup( data.seabedBeds, 2, 0 );
		this.farAt = farHeight( data.grids.far );
		this.rocks = data.rocks;
		this.reefs = data.rocks.filter( ( r ) => r.s >= REEF_SIZE && r.floor <= REEF_FOOT );
		const f = data.shore;
		this.bounds = { x0: f.x0, z0: f.z0, x1: f.x0 + f.nx * f.cell, z1: f.z0 + f.nz * f.cell };
		// the zones' lattice: the land's distance near the coast as the floor reads it (the shore's
		// field, LAND_REACH past it), the terrain's raster's beyond
		const { terrain } = data.grids, Z = seaZonesRecord();
		for ( let j = 0; j < ZONE_N; j ++ ) for ( let i = 0; i < ZONE_N; i ++ ) {

			const x = - SEA_HALF + i * ZONE_CELL, z = - SEA_HALF + j * ZONE_CELL, o = ( j * ZONE_N + i ) * G_N;
			const near = this.coastAt( x, z );
			const s = terrainDistance( terrain, Number.isNaN( near ) ? LAND_REACH : near, x, z ), depth = - this.floor( x, z );
			this.grounds[ o + G_DISTANCE ] = s;
			if ( s <= 0 || depth > ZONE_DEPTH ) continue;
			ground( seaZones( terrain, s, x, z, Z ), this.grounds, o );

		}
		const heads: { x: number; z: number; floor: number }[] = [];
		for ( const c of this.candidates( HEAD_CELL, 0x4ead, ( x, z ) => this.ground( x, z, G_HEAD ) >= HEAD_COVER ) ) heads.push( { x: c.x, z: c.z, floor: this.floor( c.x, c.z ) } );
		this.heads = heads;
		const m = measure( this, f );
		this.centre = m.centre;
		this.coastLength = m.coastLength;
		this.shelfArea = m.shelfArea;
		this.meadowArea = m.meadowArea;

	}

	// a share of the reef's ground at ( x, z ) (G_*), bilinear on its lattice; 0 past it
	private ground( x: number, z: number, c: number ): number {

		const fx = ( x + SEA_HALF ) / ZONE_CELL, fz = ( z + SEA_HALF ) / ZONE_CELL;
		const i = Math.floor( fx ), j = Math.floor( fz );
		if ( i < 0 || j < 0 || i + 1 >= ZONE_N || j + 1 >= ZONE_N ) return c === G_DISTANCE ? LAND_REACH : 0;
		const u = fx - i, v = fz - j, g = this.grounds, k = ( j * ZONE_N + i ) * G_N + c, n = ZONE_N * G_N;
		return ( g[ k ] * ( 1 - u ) + g[ k + G_N ] * u ) * ( 1 - v ) + ( g[ k + n ] * ( 1 - u ) + g[ k + n + G_N ] * u ) * v;

	}

	/** Whether the reef's ground holds anything in the ZONE_CELL square whose corner node is ( i,
	 * j ) (the layout skips the squares without, FloorLife.ts `patchReefs`). */
	groundIn( i: number, j: number ): boolean {

		if ( i < 0 || j < 0 || i + 1 >= ZONE_N || j + 1 >= ZONE_N ) return false;
		const g = this.grounds, k = ( j * ZONE_N + i ) * G_N, n = ZONE_N * G_N;
		return g[ k + G_HARD ] + g[ k + G_N + G_HARD ] + g[ k + n + G_HARD ] + g[ k + n + G_N + G_HARD ] > 0;

	}

	/** The reef's ground's lattice cell (m); its first node lies at `reach`'s ( x0, z0 ). */
	readonly zoneCell = ZONE_CELL;

	/** The signed distance from the coast (m, > 0 at sea): the shore's field's, the terrain's
	 * raster's past it. */
	coast( x: number, z: number ): number {

		const d = this.coastAt( x, z );
		return Number.isNaN( d ) ? Math.max( LAND_REACH, this.ground( x, z, G_DISTANCE ) ) : d;

	}

	/** The floor's height (m, < 0 under the sea). */
	floor( x: number, z: number ): number {

		const h = this.floorAt( x, z );
		return Number.isNaN( h ) ? this.farAt( x, z ) : h;

	}

	/** The seagrass cover (0 .. 1). */
	grass( x: number, z: number ): number {

		const g = this.grassAt( x, z );
		return Number.isNaN( g ) ? openSeaBeds( x, z, this.farAt( x, z ) )[ 0 ] : g;

	}

	/** The reef's colonies' cover at ( x, z ), the share of the floor they take (0 where none grow:
	 * the sand, the pools, the grooves, the channels, a meadow), and the hard ground's share (see the
	 * header). */
	reefCover( x: number, z: number ): { cover: number; hard: number } {

		const meadow = 1 - smoothstep( 0.2, 0.5, this.grass( x, z ) );
		return { cover: this.ground( x, z, G_COVER ) * meadow, hard: this.ground( x, z, G_HARD ) };

	}

	/** The large coral heads' share at ( x, z ): the clusters of rock on the platform and down the
	 * edge's upper slope. */
	headCover( x: number, z: number ): number {

		return this.ground( x, z, G_HEAD );

	}

	/** The rubble mounds' ground at ( x, z ): the sand of the platform's edge's slope, off its rock. */
	rubbleGround( x: number, z: number ): number {

		return this.ground( x, z, G_RUBBLE );

	}

	/** The platform's shares at ( x, z ), 0 .. 1: a reef `crest` (none: the terrain has no reef
	 * flat) and the clusters of rock on the platform (`moat`). */
	flatAt( x: number, z: number ): { crest: number; moat: number } {

		return { crest: this.ground( x, z, G_CREST ), moat: this.ground( x, z, G_MOAT ) };

	}

	/** The coast's exposure to the swell round ( x, z ) (the sea cliff's share of the coast near
	 * by, 0 .. 1). */
	exposure( x: number, z: number ): number {

		return this.ground( x, z, G_EXPOSURE );

	}

	/** Whether ( x, z ) lies at least `gap` metres outside every stone's footprint. */
	offStones( x: number, z: number, gap: number ): boolean {

		for ( const r of this.rocks ) {

			const dx = x - r.x, dz = z - r.z, d = Math.hypot( dx, dz );
			if ( d > r.s * 2 + gap ) continue;
			if ( d < 1e-6 || d < rockExtent( r, dx / d, dz / d ) + gap ) return false;

		}
		return true;

	}

	/** Whether ( x, z ) lies `gap` metres or more outside every reef stone's footprint. */
	offReef( x: number, z: number, gap: number ): boolean {

		for ( const r of this.reefs ) {

			const dx = x - r.x, dz = z - r.z, d = Math.hypot( dx, dz );
			if ( d > r.s * 2 + gap ) continue;
			if ( d < 1e-6 || d < rockExtent( r, dx / d, dz / d ) + gap ) return false;

		}
		return true;

	}

	/** Cells of a world-anchored grid of `cell` metres over the reef's ground's bounds whose jittered
	 * point `fits`, in the order of a hash of their own (salted by `salt`): the candidates a kind
	 * takes its homes from, so the layout is a function of the land alone. */
	candidates( cell: number, salt: number, fits: ( x: number, z: number ) => boolean, margin = 0 ): { x: number; z: number; seed: number }[] {

		const B = this.reach, out: { x: number; z: number; seed: number; key: number }[] = [];
		for ( let cj = Math.floor( ( B.z0 - margin ) / cell ); cj * cell < B.z1 + margin; cj ++ ) for ( let ci = Math.floor( ( B.x0 - margin ) / cell ); ci * cell < B.x1 + margin; ci ++ ) {

			// (an integer: the generator takes its seed's 32 bits)
			const seed = Math.floor( hash3i( ci, cj, salt ) * 4294967296 );
			const rng = mulberry32( seed );
			const x = ( ci + 0.5 + ( rng() - 0.5 ) * 0.8 ) * cell, z = ( cj + 0.5 + ( rng() - 0.5 ) * 0.8 ) * cell;
			if ( fits( x, z ) ) out.push( { x, z, seed, key: rng() } );

		}
		out.sort( ( a, b ) => a.key - b.key );
		return out;

	}

	/** Picks up to `count` of `cands` at least `apart` metres from each other. */
	static spread<T extends { x: number; z: number }>( cands: readonly T[], count: number, apart: number ): T[] {

		const out: T[] = [];
		for ( const c of cands ) {

			if ( out.length >= count ) break;
			if ( out.some( ( o ) => Math.hypot( o.x - c.x, o.z - c.z ) < apart ) ) continue;
			out.push( c );

		}
		return out;

	}

}

// The coast's length on the shore's field (the crossings of its zero between neighbours of a 0.5 m
// lattice, times the spacing, times pi / 4: a curve's crossings of a square lattice count its
// length in the city-block metric, 4 / pi times its own on average), the shelf's and the meadows'
// areas, and the land's centroid and mean radius.
function measure( H: SeaHabitat, f: ShoreField ) {

	const step = Math.max( 1, Math.round( 0.5 / f.cell ) ), d = f.data;
	let crossings = 0, land = 0, cx = 0, cz = 0, shelf = 0, meadow = 0;
	const a = ( step * f.cell ) ** 2;
	for ( let j = 0; j + step < f.nz; j += step ) for ( let i = 0; i + step < f.nx; i += step ) {

		const k = j * f.nx + i, v = d[ k ] < 0;
		if ( v !== d[ k + step ] < 0 ) crossings ++;
		if ( v !== d[ k + step * f.nx ] < 0 ) crossings ++;
		const x = f.x0 + ( i + 0.5 ) * f.cell, z = f.z0 + ( j + 0.5 ) * f.cell;
		if ( v ) {

			land ++; cx += x; cz += z;
			continue;

		}
		const floor = H.floor( x, z );
		if ( floor > - 6 ) shelf += a;
		meadow += H.grass( x, z ) * a;

	}
	const n = Math.max( land, 1 );
	return {
		coastLength: crossings * step * f.cell * Math.PI / 4,
		shelfArea: shelf, meadowArea: meadow,
		centre: { x: cx / n, z: cz / n, radius: Math.sqrt( land * a / Math.PI ) },
	};

}
