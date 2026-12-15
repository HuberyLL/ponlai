import type { ShoreField } from '../../render/data.ts';
import { hash3i, mulberry32 } from '../../render/data.ts';
import type { Rock, WorldData } from '../world/types.ts';
import { farHeight, openSeaBeds } from '../world/Bathymetry.ts';
import { SEA_HALF, seaZones, seaZonesRecord } from '../world/Seabed.ts';
import { terrainAt, terrainDistance, terrainSample } from '../world/Terrain.ts';
import { REEF_LIMIT, reefAt, reefSample } from '../world/Reef.ts';
import { LAND_REACH } from '../world/WorldShapes.ts';
import { rockExtent } from '../world/Stones.ts';
import { WORLD_SIZES, type WorldSize } from '../world/IslandShape.ts';

// What the sea offers its life at a point.
//
// What the sea offers its life at a point: the distance from the coast and from the shore's
// shallows of a depth (`fromShallows`), the bed's depth, the seagrass, the stones at the cliffs'
// feet, and the reef's bodies that stand on the sand (Reef.ts): how far inside a body's outline the
// point lies, the body's top there, and how the coast near by lies to the swell; and the measures
// the numbers of each kind follow.
//
// Everything here reads the land's own fields (WorldData: the shore's signed distance, the rendered
// floor's height and its beds, the world's grids), so a creature's habitat is a function of the
// land, and nothing is placed by hand. Past the fields' bounds the far floor answers (Bathymetry.ts:
// the far grid's height, `openSeaBeds` on it), and the distance from the coast is the terrain's
// raster's.
//
// The lattices, read once at load:
//   - the zones' (ZONE_CELL, over the terrain's square, SEA_HALF), wherever the bed lies no deeper
//     than ZONE_DEPTH: the shares that are smooth over metres, read bilinear: the bed's hard ground
//     (the island's rock at a rocky coast's foot, Seabed.ts), the reef's own slow fields (Reef.ts
//     `facing`, `deep`, `pass`), how far past the reef's crest a point lies (Terrain.ts `crest`) and
//     the terrain's distance from the coast
//   - the reef's (REEF_CELL, over the box round the reef's bodies): `inside`, `top`, `pool` and
//     `rim` (Reef.ts `reefAt`), which follow the bodies' outlines and so want a finer lattice. Its
//     nodes are read only round the zones' nodes that lie near a body; the rest are far from every
//     body (-REEF_LIMIT). The layout, the reef map and the swimmers all read the reef from it, so
//     they agree on where a body's outline lies.
//
// `floor` is what a swimmer has under it, the bed or a reef body's top; `bed` is the sand alone.

// the zones' lattice (m) and the deepest bed (m) it reads them on
const ZONE_CELL = 2, ZONE_N = 2 * SEA_HALF / ZONE_CELL + 1, ZONE_DEPTH = 24;
// the shares the zones' lattice holds per node
const G_HARD = 0, G_DISTANCE = 1, G_FACING = 2, G_DEEP = 3, G_PASS = 4, G_CREST = 5, G_N = 6;
// how far past the reef's crest (m) a node of the zones' lattice reads where it was not read (the
// deep floor past ZONE_DEPTH, and past the lattice), and a node on land
const PAST_CREST = 100, LAND_CREST = - 100;
// the distance from the coast (m) up to which the shore's field is read: it is the land's own there
// and stops at LAND_REACH, and the terrain's distance, which the zones' lattice holds, is the same
// up to the first of NEAR_DISTANCE (Terrain.ts)
const SHORE_NEAR = 12;
// the reef's lattice (m), and how many of its cells a zones' cell holds
const REEF_CELL = 0.5, REEF_PER_ZONE = ZONE_CELL / REEF_CELL;
// the reef fish's homes on the bodies' tops (`heads`): one per HEAD_CELL metres at most, at least
// HEAD_INSIDE metres inside a body's outline and out of its pools of sand
const HEAD_CELL = 5, HEAD_INSIDE = 1.2;
/** The area of a reef body's top a point of its tops stands for (m²: SeaHabitat `heads`, one at most
 * per HEAD_CELL square). */
export const HEAD_AREA = HEAD_CELL * HEAD_CELL;
// and on the sand at the bodies' feet (`feet`), for the fish that keep beside the reef: one per
// FOOT_CELL metres at most, between the first and the second of FOOT_OUT metres outside a body's
// outline and FOOT_STONES metres clear of every stone
const FOOT_CELL = 5, FOOT_OUT = [ 1.2, 2.5 ] as const, FOOT_STONES = 0.5;

// A stone at least REEF_SIZE metres across its half axis, whose foot lies deeper than REEF_FOOT
// metres, holds life: a smaller stone rolls in a swell, and a shallower one is scoured by the waves
// and dries at the lowest tides (the reef's fish keep round them).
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

/** The sea's habitat over a land (WorldData). */
export class SeaHabitat {

	/** The island's centroid on the sea level's section and its outline's mean radius (m). */
	readonly centre: { x: number; z: number; radius: number };
	/** The island's flat land (m²): the level land its world size is drawn to (IslandShape.ts
	 * WORLD_SIZES), the island's size whatever its shape (a ring's outline holds more land). */
	readonly flatLand: number;
	/** The coast's length (m) and the shelf's area shallower than 6 m (m²). */
	readonly coastLength: number;
	readonly shelfArea: number;
	/** The area of seagrass meadow (cover-weighted, m²) within the fields' bounds. */
	readonly meadowArea: number;
	readonly rocks: readonly Rock[];
	/** The stones that hold life. */
	readonly reefs: readonly Rock[];
	/** Points on the reef bodies' tops, at most one per HEAD_CELL square, and the top's height there
	 * (m): the reef fish's homes. */
	readonly heads: readonly { x: number; z: number; top: number }[];
	/** Points on the sand at the reef bodies' feet, at most one per FOOT_CELL square: the homes of
	 * the fish that keep beside the reef. */
	readonly feet: readonly { x: number; z: number }[];
	/** The shore's field's bounds (m), over which the floor's own fields (its height, its beds) lie. */
	readonly bounds: { x0: number; z0: number; x1: number; z1: number };
	/** The bounds of the square the life is laid out in (m): the terrain's square. */
	readonly reach = { x0: - SEA_HALF, z0: - SEA_HALF, x1: SEA_HALF, z1: SEA_HALF };
	/** The box round the reef's bodies (m); empty (x1 < x0) on a floor without a reef. */
	readonly reefBox: { x0: number; z0: number; x1: number; z1: number };
	private readonly coastAt: ( x: number, z: number ) => number;
	private readonly floorAt: ( x: number, z: number ) => number;
	private readonly grassAt: ( x: number, z: number ) => number;
	private readonly farAt: ( x: number, z: number ) => number;
	// the zones' lattice, G_N shares a node
	private readonly zones = new Float32Array( ZONE_N * ZONE_N * G_N );
	// the reef's lattice over `reefBox`: `inside`, `top`, `pool` and `rim` per node (`top` NaN where
	// not read)
	private readonly reefN: { nx: number; nz: number };
	private readonly reefInsides: Float32Array;
	private readonly reefTops: Float32Array;
	private readonly reefPools: Float32Array;
	private readonly reefRims: Float32Array;
	// the stones, and those that hold life, by where they stand (`offStones`, `offReef`)
	private readonly rockGrid: RockGrid;
	private readonly reefGrid: RockGrid;

	constructor( data: WorldData, size: WorldSize ) {

		this.flatLand = WORLD_SIZES[ size ].flat;
		this.coastAt = lookup( data.shore );
		this.floorAt = lookup( data.seabedField );
		this.grassAt = lookup( data.seabedBeds, 2, 0 );
		this.farAt = farHeight( data.grids.far );
		this.rocks = data.rocks;
		this.reefs = data.rocks.filter( ( r ) => r.s >= REEF_SIZE && r.floor <= REEF_FOOT );
		this.rockGrid = new RockGrid( this.rocks );
		this.reefGrid = new RockGrid( this.reefs );
		const f = data.shore;
		this.bounds = { x0: f.x0, z0: f.z0, x1: f.x0 + f.nx * f.cell, z1: f.z0 + f.nz * f.cell };
		// the land's distance near the coast as the floor reads it (the shore's field, LAND_REACH past
		// it), the terrain's raster's beyond
		const { terrain } = data.grids, Z = seaZonesRecord(), T = terrainSample(), R = reefSample();
		const distance = ( x: number, z: number ) => {

			const near = this.coastAt( x, z );
			return terrainDistance( terrain, Number.isNaN( near ) ? LAND_REACH : near, x, z );

		};
		// ---- the zones' lattice, and its nodes that lie near a reef body (`live`)
		const live = new Uint8Array( ZONE_N * ZONE_N );
		let i0 = ZONE_N, j0 = ZONE_N, i1 = - 1, j1 = - 1;
		for ( let j = 0; j < ZONE_N; j ++ ) for ( let i = 0; i < ZONE_N; i ++ ) {

			const x = - SEA_HALF + i * ZONE_CELL, z = - SEA_HALF + j * ZONE_CELL, o = ( j * ZONE_N + i ) * G_N;
			const s = distance( x, z );
			this.zones[ o + G_DISTANCE ] = s;
			this.zones[ o + G_CREST ] = s <= 0 ? LAND_CREST : PAST_CREST;
			if ( s <= 0 || - this.bed( x, z ) > ZONE_DEPTH ) continue;
			seaZones( terrain, s, x, z, Z );
			this.zones[ o + G_HARD ] = Z.hard;
			reefAt( terrain, terrainAt( terrain, s, x, z, T ), s, x, z, R );
			this.zones[ o + G_CREST ] = T.crest;
			this.zones[ o + G_FACING ] = R.facing;
			this.zones[ o + G_DEEP ] = R.deep;
			this.zones[ o + G_PASS ] = R.pass;
			if ( R.inside <= - REEF_LIMIT ) continue;
			live[ j * ZONE_N + i ] = 1;
			i0 = Math.min( i0, i ); i1 = Math.max( i1, i ); j0 = Math.min( j0, j ); j1 = Math.max( j1, j );

		}
		// ---- the reef's lattice, over the live nodes' box and two zones' cells round it
		i0 = Math.max( 0, i0 - 2 ); j0 = Math.max( 0, j0 - 2 ); i1 = Math.min( ZONE_N - 1, i1 + 2 ); j1 = Math.min( ZONE_N - 1, j1 + 2 );
		const some = i1 >= i0 && j1 >= j0;
		const nx = some ? ( i1 - i0 ) * REEF_PER_ZONE + 1 : 0, nz = some ? ( j1 - j0 ) * REEF_PER_ZONE + 1 : 0;
		const x0 = - SEA_HALF + i0 * ZONE_CELL, z0 = - SEA_HALF + j0 * ZONE_CELL;
		this.reefBox = { x0, z0, x1: x0 + ( nx - 1 ) * REEF_CELL, z1: z0 + ( nz - 1 ) * REEF_CELL };
		this.reefN = { nx, nz };
		this.reefInsides = new Float32Array( nx * nz ).fill( - REEF_LIMIT );
		this.reefTops = new Float32Array( nx * nz ).fill( NaN );
		this.reefPools = new Float32Array( nx * nz );
		this.reefRims = new Float32Array( nx * nz );
		// a zones' cell is read where a node of it or of the cells round it is live: a body narrower
		// than a zones' cell still reads within its limit at the nodes beside it
		const near = ( ci: number, cj: number ) => {

			for ( let j = Math.max( 0, cj - 1 ); j <= Math.min( ZONE_N - 1, cj + 2 ); j ++ ) for ( let i = Math.max( 0, ci - 1 ); i <= Math.min( ZONE_N - 1, ci + 2 ); i ++ ) if ( live[ j * ZONE_N + i ] ) return true;
			return false;

		};
		for ( let cj = j0; cj < j1; cj ++ ) for ( let ci = i0; ci < i1; ci ++ ) {

			if ( ! near( ci, cj ) ) continue;
			// (a cell's last row and column are its neighbours' first, read here too where they are not)
			for ( let b = 0; b <= REEF_PER_ZONE; b ++ ) for ( let a = 0; a <= REEF_PER_ZONE; a ++ ) {

				const k = ( ( cj - j0 ) * REEF_PER_ZONE + b ) * nx + ( ci - i0 ) * REEF_PER_ZONE + a;
				if ( ! Number.isNaN( this.reefTops[ k ] ) ) continue;
				const x = - SEA_HALF + ci * ZONE_CELL + a * REEF_CELL, z = - SEA_HALF + cj * ZONE_CELL + b * REEF_CELL;
				const s = distance( x, z );
				if ( s <= 0 ) {

					this.reefTops[ k ] = this.bed( x, z );
					continue;

				}
				reefAt( terrain, terrainAt( terrain, s, x, z, T ), s, x, z, R );
				this.reefInsides[ k ] = R.inside;
				this.reefTops[ k ] = R.top;
				this.reefPools[ k ] = R.pool;
				this.reefRims[ k ] = R.rim;

			}

		}
		const heads: { x: number; z: number; top: number }[] = [];
		for ( const c of this.candidates( HEAD_CELL, 0x4ead, ( x, z ) => this.reefInside( x, z ) >= HEAD_INSIDE && this.reefPool( x, z ) < 0.5 ) ) heads.push( { x: c.x, z: c.z, top: this.reefTop( c.x, c.z ) } );
		this.heads = heads;
		this.feet = this.candidates( FOOT_CELL, 0xf007, ( x, z ) => {

			const out = - this.reefInside( x, z );
			return out >= FOOT_OUT[ 0 ] && out <= FOOT_OUT[ 1 ] && this.rockGrid.off( x, z, FOOT_STONES );

		} ).map( ( c ) => ( { x: c.x, z: c.z } ) );
		const m = measure( this, f );
		this.centre = m.centre;
		this.coastLength = m.coastLength;
		this.shelfArea = m.shelfArea;
		this.meadowArea = m.meadowArea;

	}

	// a share of the zones' lattice at ( x, z ) (G_*), bilinear; 0 past it
	private zone( x: number, z: number, c: number ): number {

		const fx = ( x + SEA_HALF ) / ZONE_CELL, fz = ( z + SEA_HALF ) / ZONE_CELL;
		const i = Math.floor( fx ), j = Math.floor( fz );
		if ( i < 0 || j < 0 || i + 1 >= ZONE_N || j + 1 >= ZONE_N ) return c === G_DISTANCE ? LAND_REACH : c === G_CREST ? PAST_CREST : 0;
		const u = fx - i, v = fz - j, g = this.zones, k = ( j * ZONE_N + i ) * G_N + c, n = ZONE_N * G_N;
		return ( g[ k ] * ( 1 - u ) + g[ k + G_N ] * u ) * ( 1 - v ) + ( g[ k + n ] * ( 1 - u ) + g[ k + n + G_N ] * u ) * v;

	}

	// the reef's lattice's `a` at ( x, z ), bilinear; `past` outside the box
	private reefRead( a: Float32Array, x: number, z: number, past: number ): number {

		const { nx, nz } = this.reefN;
		const fx = ( x - this.reefBox.x0 ) / REEF_CELL, fz = ( z - this.reefBox.z0 ) / REEF_CELL;
		const i = Math.floor( fx ), j = Math.floor( fz );
		if ( i < 0 || j < 0 || i + 1 >= nx || j + 1 >= nz ) return past;
		const u = fx - i, v = fz - j, k = j * nx + i;
		return ( a[ k ] * ( 1 - u ) + a[ k + 1 ] * u ) * ( 1 - v ) + ( a[ k + nx ] * ( 1 - u ) + a[ k + nx + 1 ] * u ) * v;

	}

	/** The signed distance from the coast (m, > 0 at sea): the shore's field's near the coast, the
	 * terrain's farther out, so it goes on growing past the shore's field's reach. */
	coast( x: number, z: number ): number {

		const d = this.coastAt( x, z );
		return d < SHORE_NEAR ? d : this.zone( x, z, G_DISTANCE );

	}

	/** The bed's height (m, < 0 under the sea): the sand, without what stands on it. */
	bed( x: number, z: number ): number {

		const h = this.floorAt( x, z );
		return Number.isNaN( h ) ? this.farAt( x, z ) : h;

	}

	/** The height of what a swimmer has under it (m): a reef body's top inside its outline, else the
	 * bed. */
	floor( x: number, z: number ): number {

		const bed = this.bed( x, z );
		return this.reefInside( x, z ) > 0 ? Math.max( bed, this.reefTop( x, z ) ) : bed;

	}

	/** The seagrass cover (0 .. 1). */
	grass( x: number, z: number ): number {

		const g = this.grassAt( x, z );
		return Number.isNaN( g ) ? openSeaBeds( x, z, this.farAt( x, z ) )[ 0 ] : g;

	}

	/** How far inside a reef body's outline ( x, z ) lies (m; negative outside, -REEF_LIMIT far from
	 * every body: Reef.ts `inside`). */
	reefInside( x: number, z: number ): number {

		return this.reefRead( this.reefInsides, x, z, - REEF_LIMIT );

	}

	/** The top of the reef body at ( x, z ) (m, < 0 under the sea; Reef.ts `top`); the bed's height
	 * where the reef was not read. */
	reefTop( x: number, z: number ): number {

		const top = this.reefRead( this.reefTops, x, z, NaN );
		return Number.isNaN( top ) ? this.bed( x, z ) : top;

	}

	/** The share of a pool of sand in a body's top at ( x, z ) (0 .. 1): Reef.ts `pool`. */
	reefPool( x: number, z: number ): number {

		return this.reefRead( this.reefPools, x, z, 0 );

	}

	/** How near a body's outline ( x, z ) lies inside it (1 at the outline, 0 past its rim), where most
	 * grows on a body: Reef.ts `rim`. */
	reefRim( x: number, z: number ): number {

		return this.reefRead( this.reefRims, x, z, 0 );

	}

	/** How far round to the island's swell side ( x, z ) lies (0 .. 1): Reef.ts `facing`. */
	reefFacing( x: number, z: number ): number {

		return this.zone( x, z, G_FACING );

	}

	/** How far across the reef ( x, z ) lies, from its shallow end (0) to its deep end (1): Reef.ts
	 * `deep`. */
	reefDeep( x: number, z: number ): number {

		return this.zone( x, z, G_DEEP );

	}

	/** The share of a pass through the reef at ( x, z ) (0 .. 1): a channel of sand from the moat
	 * behind the reef out to the open sea (Reef.ts `pass`). */
	reefPass( x: number, z: number ): number {

		return this.zone( x, z, G_PASS );

	}

	/** How far past the reef's crest ( x, z ) lies (m; Terrain.ts `crest`): negative on the shallows
	 * behind it, positive down the fore reef, the terrace and the fall to the deep floor. The shallows
	 * are what the island's view shows of the floor (Terrain.ts SHALLOWS: past the crest the floor
	 * drops to a terrace 6 to 8 m down and fades into deep blue), so the sea's life keeps behind it. */
	crest( x: number, z: number ): number {

		return this.zone( x, z, G_CREST );

	}

	/** The share of hard ground at ( x, z ) (0 .. 1): a reef body, or the island's rock at a rocky
	 * coast's foot. */
	hard( x: number, z: number ): number {

		return this.reefInside( x, z ) > 0 ? 1 : this.zone( x, z, G_HARD );

	}

	/** Whether ( x, z ) lies at least `gap` metres outside every stone's footprint; with `above`,
	 * only the stones whose top stands over that height (m) count: what swims higher passes over
	 * the rest. */
	offStones( x: number, z: number, gap: number, above = - Infinity ): boolean {

		return this.rockGrid.off( x, z, gap, above );

	}

	/** Whether ( x, z ) lies `gap` metres or more outside every reef body's outline and every stone
	 * that holds life. */
	offReef( x: number, z: number, gap: number ): boolean {

		return this.reefInside( x, z ) <= - gap && this.reefGrid.off( x, z, gap );

	}

	/** Cells of a world-anchored grid of `cell` metres over the laid-out square whose jittered point
	 * `fits`, in the order of a hash of their own (salted by `salt`): the candidates a kind takes its
	 * homes from, so the layout is a function of the land alone. */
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

	/** The distance (m) from the shore's shallows of `shallow` metres (a height, < 0): the land and
	 * the water joined to it whose bed lies higher than that. Where the floor falls fast from the
	 * shore it is the distance from the coast less a metre or two; where it shelves slowly (a beach's
	 * gentle slope, a ring island's lagoon) it is counted from where the water first grows that deep,
	 * so a kind that keeps near the shore in water that deep finds it on every coast alike. Read on
	 * the zones' lattice, bilinear; computed once per depth. */
	fromShallows( shallow: number ): ( x: number, z: number ) => number {

		let field = this.shallowsFields.get( shallow );
		if ( ! field ) this.shallowsFields.set( shallow, field = this.shallowsField( shallow ) );
		const f = field;
		return ( x, z ) => {

			const fx = ( x + SEA_HALF ) / ZONE_CELL, fz = ( z + SEA_HALF ) / ZONE_CELL;
			const i = Math.floor( fx ), j = Math.floor( fz );
			if ( i < 0 || j < 0 || i + 1 >= ZONE_N || j + 1 >= ZONE_N ) return Infinity;
			const u = fx - i, v = fz - j, k = j * ZONE_N + i;
			return ( f[ k ] * ( 1 - u ) + f[ k + 1 ] * u ) * ( 1 - v ) + ( f[ k + ZONE_N ] * ( 1 - u ) + f[ k + ZONE_N + 1 ] * u ) * v;

		};

	}

	private readonly shallowsFields = new Map<number, Float32Array>();

	// the shore's shallows of `shallow` (the land, and the nodes joined to it through nodes whose bed
	// lies higher), then every node's Euclidean distance from them (the separable exact transform of
	// Felzenszwalb and Huttenlocher, 2012, "Distance transforms of sampled functions")
	private shallowsField( shallow: number ): Float32Array {

		const N = ZONE_N, n = N * N, seed = new Uint8Array( n ), queue: number[] = [];
		for ( let k = 0; k < n; k ++ ) if ( this.zones[ k * G_N + G_DISTANCE ] <= 0 ) { seed[ k ] = 1; queue.push( k ); }
		const shallowAt = ( k: number ) => this.bed( - SEA_HALF + ( k % N ) * ZONE_CELL, - SEA_HALF + Math.floor( k / N ) * ZONE_CELL ) > shallow;
		for ( let q = 0; q < queue.length; q ++ ) {

			const k = queue[ q ], i = k % N;
			for ( const m of [ i > 0 ? k - 1 : - 1, i + 1 < N ? k + 1 : - 1, k - N, k + N ] ) {

				if ( m < 0 || m >= n || seed[ m ] || ! shallowAt( m ) ) continue;
				seed[ m ] = 1; queue.push( m );

			}

		}
		// (the unreached nodes' value large but finite, so the parabolas' intersections stay exact to
		// well under a cell: a node's squared distance is at most 2 N² cells)
		const BIG = 1e12, d = new Float64Array( n );
		for ( let k = 0; k < n; k ++ ) d[ k ] = seed[ k ] ? 0 : BIG;
		const line = new Float64Array( N ), v = new Int32Array( N ), z = new Float64Array( N + 1 );
		// one line's squared distances, in place: the lower envelope of the parabolas at its nodes
		const pass = ( at: ( t: number ) => number ) => {

			for ( let t = 0; t < N; t ++ ) line[ t ] = d[ at( t ) ];
			let h = 0; v[ 0 ] = 0; z[ 0 ] = - Infinity; z[ 1 ] = Infinity;
			for ( let q = 1; q < N; q ++ ) {

				let s = ( ( line[ q ] + q * q ) - ( line[ v[ h ] ] + v[ h ] * v[ h ] ) ) / ( 2 * q - 2 * v[ h ] );
				while ( s <= z[ h ] ) {

					h --;
					s = ( ( line[ q ] + q * q ) - ( line[ v[ h ] ] + v[ h ] * v[ h ] ) ) / ( 2 * q - 2 * v[ h ] );

				}
				h ++; v[ h ] = q; z[ h ] = s; z[ h + 1 ] = Infinity;

			}
			for ( let q = 0, w = 0; q < N; q ++ ) {

				while ( z[ w + 1 ] < q ) w ++;
				d[ at( q ) ] = ( q - v[ w ] ) * ( q - v[ w ] ) + line[ v[ w ] ];

			}

		};
		for ( let j = 0; j < N; j ++ ) pass( ( t ) => j * N + t );
		for ( let i = 0; i < N; i ++ ) pass( ( t ) => t * N + i );
		const f = new Float32Array( n );
		for ( let k = 0; k < n; k ++ ) f[ k ] = d[ k ] >= BIG / 2 ? Infinity : Math.sqrt( d[ k ] ) * ZONE_CELL;
		return f;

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

// The stones bucketed by their centres on a square lattice, so that a test of a point reads only the
// stones near it. The sea's life asks it at every node of its swimmers' rooms and of the floor's
// layouts: a test that read every stone of the island took more than a second of each load. A stone
// farther than twice its size from a point is skipped by the test itself, so the stones of cells
// beyond twice the largest size (and a margin) give the same answer as the whole list.
const ROCK_CELL = 4, ROCK_MARGIN = 0.5;
class RockGrid {

	private readonly rocks: readonly Rock[];
	private readonly x0: number;
	private readonly z0: number;
	private readonly nx: number;
	private readonly nz: number;
	// the largest stone's twice its size (m), the farthest a stone reaches in the test
	private readonly reach: number;
	// per cell its first entry in `order` (cells row by row; one past the last at the end)
	private readonly starts: Int32Array;
	private readonly order: Int32Array;

	constructor( rocks: readonly Rock[] ) {

		this.rocks = rocks;
		let x0 = Infinity, z0 = Infinity, x1 = - Infinity, z1 = - Infinity, reach = 0;
		for ( const r of rocks ) {

			x0 = Math.min( x0, r.x ); z0 = Math.min( z0, r.z ); x1 = Math.max( x1, r.x ); z1 = Math.max( z1, r.z );
			reach = Math.max( reach, r.s * 2 );

		}
		const some = rocks.length > 0;
		this.x0 = some ? x0 : 0; this.z0 = some ? z0 : 0; this.reach = reach;
		this.nx = some ? Math.floor( ( x1 - x0 ) / ROCK_CELL ) + 1 : 0;
		this.nz = some ? Math.floor( ( z1 - z0 ) / ROCK_CELL ) + 1 : 0;
		const cellOf = ( r: Rock ) => Math.floor( ( r.z - this.z0 ) / ROCK_CELL ) * this.nx + Math.floor( ( r.x - this.x0 ) / ROCK_CELL );
		this.starts = new Int32Array( this.nx * this.nz + 1 );
		for ( const r of rocks ) this.starts[ cellOf( r ) + 1 ] ++;
		for ( let c = 0; c < this.nx * this.nz; c ++ ) this.starts[ c + 1 ] += this.starts[ c ];
		this.order = new Int32Array( rocks.length );
		const fill = this.starts.slice( 0, - 1 );
		rocks.forEach( ( r, k ) => { this.order[ fill[ cellOf( r ) ] ++ ] = k; } );

	}

	/** Whether ( x, z ) lies at least `gap` metres outside the footprint of each stone whose top
	 * stands over `above`. */
	off( x: number, z: number, gap: number, above = - Infinity ): boolean {

		const R = this.reach + gap + ROCK_MARGIN;
		const i0 = Math.max( 0, Math.floor( ( x - R - this.x0 ) / ROCK_CELL ) ), i1 = Math.min( this.nx - 1, Math.floor( ( x + R - this.x0 ) / ROCK_CELL ) );
		const j0 = Math.max( 0, Math.floor( ( z - R - this.z0 ) / ROCK_CELL ) ), j1 = Math.min( this.nz - 1, Math.floor( ( z + R - this.z0 ) / ROCK_CELL ) );
		// (a row's cells i0 .. i1 are one run of `order`)
		for ( let j = j0; j <= j1; j ++ ) for ( let k = this.starts[ j * this.nx + i0 ], end = this.starts[ j * this.nx + i1 + 1 ]; k < end; k ++ ) {

			const r = this.rocks[ this.order[ k ] ];
			if ( r.y + r.sy <= above ) continue;
			const dx = x - r.x, dz = z - r.z, d = Math.hypot( dx, dz );
			if ( d > r.s * 2 + gap ) continue;
			if ( d < 1e-6 || d < rockExtent( r, dx / d, dz / d ) + gap ) return false;

		}
		return true;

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
		if ( H.bed( x, z ) > - 6 ) shelf += a;
		meadow += H.grass( x, z ) * a;

	}
	const n = Math.max( land, 1 );
	return {
		coastLength: crossings * step * f.cell * Math.PI / 4,
		shelfArea: shelf, meadowArea: meadow,
		centre: { x: cx / n, z: cz / n, radius: Math.sqrt( land * a / Math.PI ) },
	};

}
