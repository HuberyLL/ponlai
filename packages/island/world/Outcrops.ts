import { hash3i, mulberry32, noise3, type Bounds } from '../../render/data.ts';
import { groveAt, middleOf, outsideGroves } from './BambooGroves.ts';
import { JOINTS } from './Cliff.ts';
import { standing } from '../things/Placed.ts';
import { PLANTS, type IslandPlants } from './IslandPlants.ts';
import type { LandLattice } from './LandLattice.ts';
import { BED } from './PlantSites.ts';
import { beachShare, inlandDepth, terrainSample, type TerrainGrids } from './Terrain.ts';
import { makeRockSDF } from './Stones.ts';
import type { Rock } from './types.ts';
import { groundAt, landArea, walkableAt, type Footprint, type HeightFn } from './WorldShapes.ts';

// The island's rock showing through the meadow: where its outcrops stand and the stones each holds.
//
// The outcrops: in a few places the island's rock comes out through the meadow, far apart, inland
// and on the open meadow (docs/design/island.md, The rim and The other plants: no stone on a beach
// or its bank, no band of stone along the rim, never stones sprinkled evenly). An outcrop is one to
// three jointed blocks with a few pieces broken off them lying round, each stone a piece of the
// island's rock (Stones.ts `makeRockSDF`: it breaks along the cliff's joints and beds). They are the
// game's stone: finite, each stone gone when it is gathered (Resources.ts), so each is a solid of
// its own, never part of the island's mesh.
//
// The placement (`placeOutcrops`), in the land's own placement after every plant of it
// (LandPlacement.ts), from the land, its grids, the footprint and fixed-seed lattices alone:
// - How many: one per `per` m2 of the land, `least` to `most`.
// - The candidates: one per cell of a world lattice of `lattice` m (its point jittered by the
//   cell's hash), on the turf's top at least `inland` m in from the coast and `inset` m in from the
//   top's edge (the rim ground's distance), where people walk, off a beach and its bank (where the
//   coast is a beach, `inland` + `bank` m in), at least `groves` m out of every grove, `pines` m
//   clear of every pine's crown, `middle` m from the land's middle (BambooGroves.ts `middleOf`) and
//   clear of every plant by its room and its own first block's (its width and `clear` of it).
// - The first outcrop is the candidate nearest the land's middle, so a stone lies by the open
//   ground people build on; each next one the candidate farthest from those taken, never nearer
//   than `gap` m (fewer outcrops where the meadow is narrow: a ring island's).
// - Every world holds at least `least` outcrops of `loose` pieces or more (the stone people gather
//   by hand), the first within `near` m of the middle. Where the nearest candidate stands farther or
//   holds fewer pieces, the first is the nearest within `near` m that holds them, of the candidates
//   and then of the wider ones (`wide`: in from the coast's walk on the plateau's level, off a
//   beach's bank, nearer the groves and the pines); where the land gives fewer than `least` that
//   hold them, more stand among the wider candidates, farthest from those taken and `wide.gap` m
//   apart, each that holds fewer passed over.
// - Its stones, from the candidate's own stream (its rank's, salted by the land's area: lands that
//   share a cell share no stones): `blocks` blocks, the first at the candidate, the others leaning
//   against it (their centres `lean` of the two half widths apart, at the first of `tries` turns
//   round it where they fit),
//   all turned to the rock's joints (Cliff.ts JOINTS) give or take `turn`, each `blockSize` m across
//   (the others `smaller` of that); then `pieces` pieces, `pieceSize` m across, round it `spread` m
//   out, each turned any way. A block or a piece is kept where it lies on the turf's top (`inset`
//   in, a piece's `pieceInset`), outside the groves, clear of every plant's room and of the stones
//   kept before it; else it is dropped. Stones move no plant.
// - A stone (`OutcropStone`): its centre, its size (its longest width, m: a block's or a piece's;
//   Stones.ts's stone is about twice its `s` across, `WIDTH`), its units (a piece 1, a block by its
//   volume, max( 2, round( `units` size^3 ) )) and its rock (Stones.ts `Rock`, seated on the land's
//   height: on the lowest ground under its body, a block sunk `sink`, a piece bedded `bed`).
// - An outcrop's stones are kept in the order they go as it is gathered (Resources.ts): the pieces
//   first, in the order they were laid, then the blocks from the smallest to the largest.
// Plain numbers and no three.js: the headless game places the same (WorldLand.ts).

export const OUTCROPS = {
	per: 1400, least: 2, most: 9, lattice: 4, inland: 8, bank: 4, inset: 1.2, groves: 4, pines: 3, middle: 10, gap: 16,
	// every world holds at least `least` outcrops of `loose` pieces or more (the stone the first
	// islanders gather by hand), the first within `near` m of the middle; where the land gives fewer,
	// or none that near, more stand among the wider candidates (`wide`): `inland` m in, within `level`
	// m of the plateau's level (off a beach's bank), `groves` m out of every grove, `pines` m clear of
	// every pine's crown and `gap` m apart
	// (`near`: a short walk, and room on a narrow ring, where the grove and the pines fill the land
	// round the middle, for a stone beyond them)
	near: 26, loose: 3, wide: { inland: 6, level: 0.05, groves: 2, pines: 1, gap: 8 },
	blocks: [ 1, 3 ] as const, blockSize: [ 1.5, 2.6 ] as const, smaller: [ 0.55, 0.8 ] as const, lean: [ 0.75, 0.95 ] as const, turn: 0.35, tries: 4,
	pieces: [ 5, 9 ] as const, pieceSize: [ 0.25, 0.5 ] as const, spread: [ 1.2, 3.4 ] as const, pieceInset: 0.5,
	// a block's height over its size (Stones.ts's thickness), and a piece's
	thickness: { block: [ 0.6, 0.9 ] as const, piece: [ 0.4, 0.75 ] as const },
	// how far a stone's middle stands over its foot's ground, in its heights: a block's body lies
	// from -0.72 to about +0.9 of its height about its middle (Stones.ts), so a block shows a little
	// over half of itself and a piece lies on the ground, bedded a little
	sink: [ 0.15, 0.35 ] as const, bed: [ 0.55, 0.65 ] as const,
	units: 2.5,
	// the room a stone keeps clear of the plants and of the other stones (in its widths), and of the
	// plants' rooms (IslandPlants.ts PLANTS `room`) as one plant keeps it of another
	clear: 0.5,
};

/** Stones.ts's stone is about twice its size `s` across at its longest (1.5 to 2.6 times). */
export const WIDTH = 2;

/** A stone of an outcrop (see the header). */
export interface OutcropStone {
	x: number; z: number;
	/** its longest width (m) */
	size: number;
	/** the room it keeps clear of the plants (m), as a plant's (IslandPlants.ts PLANTS `room`) */
	room: number;
	/** its units: a piece 1, a block by its volume */
	units: number;
	/** whether it is a block (else a piece) */
	block: boolean;
	/** its height over its width (Stones.ts `sy` over `s`), and how far its middle stands over the
	 * lowest ground under it (in its heights): what seats it on a ground (`seatStone`) */
	thickness: number;
	lift: number;
	/** its solid (Stones.ts `makeRockSDF`), seated on the land */
	rock: Rock;
}

/** An outcrop: its candidate cell ( i, j ) of the lattice, its middle and its stones in the order
 * they go (see the header). */
export interface Outcrop { i: number; j: number; x: number; z: number; stones: OutcropStone[] }

/** What the outcrops are placed on: the land, its footprint and terrain rasters, the distance from
 * the edge of the turf's top (m, negative inland), the land's height, the box the lattice runs over
 * and the plants placed before them. */
export interface OutcropGround {
	land: LandLattice;
	fp: Footprint;
	terrain: TerrainGrids;
	rim: ( x: number, z: number ) => number;
	height: HeightFn;
	box: Bounds;
	plants: IslandPlants;
}

const range = ( r: readonly [ number, number ], t: number ) => r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * t;
// a stone's room: its width and the clearance round it
const roomOf = ( size: number ) => size * ( 1 + OUTCROPS.clear );
const RING = Array.from( { length: 8 }, ( _, k ) => [ Math.cos( k * Math.PI / 4 ), Math.sin( k * Math.PI / 4 ) ] );

/** The outcrops on `ground` (see the header), in the order they were taken. */
export function placeOutcrops( ground: OutcropGround ): Outcrop[] {

	const O = OUTCROPS, g = ground.terrain, middle = middleOf(), cell = O.lattice, b = ground.box;
	// every plant with its room (IslandPlants.ts PLANTS `room`)
	const P = ground.plants, rooms: { x: number; z: number; room: number }[] = [];
	const hold = ( sites: readonly { x: number; z: number }[], room: number ) => { for ( const p of sites ) rooms.push( { x: p.x, z: p.z, room } ); };
	hold( P.trees, PLANTS.room.broadleaf );
	hold( P.pines, PLANTS.room.pine );
	for ( const [ thing, site ] of standing( P.things ) ) hold( [ site ], thing.room );
	hold( P.bananas, PLANTS.room.banana );
	for ( const k of BED.understory.kinds ) hold( P.understory[ k.kind ], PLANTS.room[ k.kind ] );
	hold( P.ferns, PLANTS.room.fern );
	// clear of every plant by both rooms, as one plant keeps clear of another
	const clearOfPlants = ( x: number, z: number, room: number ) => rooms.every( ( p ) => Math.hypot( p.x - x, p.z - z ) >= ( p.room + room ) / 2 );
	const pineEdge = ( x: number, z: number ) => P.pines.reduce( ( m, p ) => Math.min( m, Math.hypot( p.x - x, p.z - z ) - PLANTS.pines.crown * p.scale ), Infinity );
	const onTop = ( x: number, z: number, inset: number ) => ground.rim( x, z ) < - inset;

	// (the outcrops' streams salted by the land's area, so lands that share a lattice cell near the
	// middle do not share its stones)
	const area = landArea( ground.land ), salt = Math.round( area ) % 65536;
	// the candidates where `fits` lets them, clear of every plant by their first block's room, in
	// their ranks' order (among equals the first so ranked wins)
	const gather = ( fits: ( x: number, z: number ) => boolean ) => {

		const list: Candidate[] = [];
		for ( let j = Math.floor( b.z0 / cell ); j * cell < b.z1; j ++ ) for ( let i = Math.floor( b.x0 / cell ); i * cell < b.x1; i ++ ) {

			const rng = mulberry32( ( hash3i( i, j, 9203 ) * 4294967296 ) >>> 0 ), x = ( i + rng() ) * cell, z = ( j + rng() ) * cell;
			if ( ! fits( x, z ) ) continue;
			const rank = hash3i( i, j, 9209 + salt );
			if ( ! clearOfPlants( x, z, roomOf( firstBlock( rank ) ) ) ) continue;
			list.push( { i, j, x, z, rank, salt } );

		}
		return list.sort( ( p, q ) => p.rank - q.rank );

	};
	const fromMiddle = ( c: { x: number; z: number } ) => Math.hypot( c.x - middle.x, c.z - middle.z );
	const candidates = gather( ( x, z ) => {

		const depth = inlandDepth( g, x, z );
		if ( depth < O.inland || beachShare( g, x, z ) >= 0.3 && depth < O.inland + O.bank || ! onTop( x, z, O.inset ) || ! walkableAt( ground.fp, x, z ) ) return false;
		return outsideGroves( x, z ) >= O.groves && pineEdge( x, z ) >= O.pines && fromMiddle( { x, z } ) >= O.middle;

	} );
	// the wider candidates (`wide`), found when needed: on the plateau's level (off a beach's bank),
	// out of the coast's walk, nearer the groves and the pines
	const W = O.wide, top = terrainSample();
	let wider: Candidate[] | null = null;
	const wide = () => wider ??= gather( ( x, z ) => {

		if ( inlandDepth( g, x, z ) < W.inland || ! onTop( x, z, O.inset ) || ! walkableAt( ground.fp, x, z ) ) return false;
		groundAt( ground.fp, x, z, top );
		return top.height >= top.plateau - W.level && outsideGroves( x, z ) >= W.groves && pineEdge( x, z ) >= W.pines && fromMiddle( { x, z } ) >= O.middle;

	} );

	const count = Math.min( O.most, Math.max( O.least, Math.round( area / O.per ) ) );
	const outcrops: Outcrop[] = [];
	const lay = ( c: Candidate ) => outcropAt( c, ground, ( x, z, size, inset ) => onTop( x, z, inset ) && groveAt( x, z ) === 0 && clearOfPlants( x, z, roomOf( size ) ) );
	// whether an outcrop holds `loose` pieces or more, to gather by hand
	const loose = ( o: Outcrop ) => o.stones.filter( ( s ) => ! s.block ).length >= O.loose;
	// the candidate of `list` farthest from the outcrops taken, at least `gap` m from them
	const farthest = ( list: Candidate[], gap: number ) => {

		let best: Candidate | null = null, most = gap;
		for ( const c of list ) {

			const r = Math.min( ...outcrops.map( ( o ) => Math.hypot( c.x - o.x, c.z - o.z ) ) );
			if ( r > most ) {

				most = r;
				best = c;

			}

		}
		return best;

	};
	// the candidate of `list` nearest the middle, and those of `list` within `near` m of it, the
	// nearest first (among equals the first so ranked)
	const nearest = ( list: Candidate[] ) => list.reduce<Candidate | null>( ( n, c ) => n === null || fromMiddle( c ) < fromMiddle( n ) ? c : n, null );
	const near = ( list: Candidate[] ) => list.filter( ( c ) => fromMiddle( c ) <= O.near ).sort( ( p, q ) => fromMiddle( p ) - fromMiddle( q ) );
	// the first: the candidate nearest the middle where it stands within `near` m and holds `loose`
	// pieces; else the nearest that does of the candidates within `near` m, then of the wider ones;
	// else the nearest candidate, then the nearest wider one
	const first = nearest( candidates );
	let laid = first && lay( first );
	if ( ! laid || fromMiddle( first! ) > O.near || ! loose( laid ) ) {

		for ( const c of [ ...near( candidates ), ...near( wide() ) ] ) {

			const o = lay( c );
			if ( ! loose( o ) ) continue;
			laid = o;
			break;

		}

	}
	if ( ! laid ) {

		const other = nearest( wide() );
		laid = other && lay( other );

	}
	if ( ! laid ) return outcrops;
	outcrops.push( laid );
	// the others farthest from those taken
	for ( let c = farthest( candidates, O.gap ); c && outcrops.length < count; c = farthest( candidates, O.gap ) ) outcrops.push( lay( c ) );
	// while fewer than `least` hold `loose` pieces, the wider candidates farthest from those taken,
	// `gap` m apart; one that holds fewer is passed over
	const passed = new Set<Candidate>();
	while ( outcrops.filter( loose ).length < O.least ) {

		const c = farthest( wide().filter( ( q ) => ! passed.has( q ) ), W.gap );
		if ( ! c ) break;
		passed.add( c );
		const o = lay( c );
		if ( loose( o ) ) outcrops.push( o );

	}
	return outcrops;

}

// A candidate for an outcrop: its cell, its point, its rank (its stream's seed) and the salt.
interface Candidate { i: number; j: number; x: number; z: number; rank: number; salt: number }

// The stream of the outcrop of `rank`, and the size of its first block (its third draw).
const streamOf = ( rank: number ) => mulberry32( ( rank * 4294967296 ) >>> 0 );
function firstBlock( rank: number ): number {

	const rng = streamOf( rank );
	rng();
	rng();
	return range( OUTCROPS.blockSize, rng() );

}

// The stones of the outcrop at candidate `c` (see the header), each kept where `fits` lets it.
function outcropAt( c: Candidate, ground: OutcropGround, fits: ( x: number, z: number, size: number, inset: number ) => boolean ): Outcrop {

	const O = OUTCROPS, rng = streamOf( c.rank ), kept: OutcropStone[] = [];
	// clear of the stones kept before it (by both halves of their widths), but the first block for
	// one that leans on it
	const apart = ( x: number, z: number, size: number, from = 0 ) => kept.every( ( s, k ) => k < from || Math.hypot( s.x - x, s.z - z ) >= ( s.size + size ) / 2 );
	const blocks = Math.round( range( O.blocks, rng() ) ), pieces = Math.round( range( O.pieces, rng() ) );
	const first = range( O.blockSize, rng() ), joints = JOINTS.azimuth + ( rng() - 0.5 ) * O.turn;
	const stoneSeed = ( k: number ) => Math.floor( hash3i( c.i, c.j, 9300 + k + c.salt * 64 ) * 1e9 );
	for ( let k = 0; k < blocks; k ++ ) {

		const size = k === 0 ? first : first * range( O.smaller, rng() ), turn = rng() * Math.PI * 2, lean = range( O.lean, rng() );
		const thickness = range( O.thickness.block, rng() ), rot = joints + ( rng() - 0.5 ) * 0.2, lift = range( O.sink, rng() );
		// (a block leaning on the first may touch it, never another: tried at `tries` turns round it)
		const r = k === 0 ? 0 : ( first + size ) / 2 * lean;
		let x = c.x, z = c.z, found = k === 0;
		for ( let t = 0; ! found && t < O.tries; t ++ ) {

			const a = turn + t / O.tries * Math.PI * 2;
			x = c.x + Math.cos( a ) * r;
			z = c.z + Math.sin( a ) * r;
			found = fits( x, z, size, O.inset ) && apart( x, z, size, 1 );

		}
		if ( ! found ) continue;
		kept.push( { x, z, size, room: roomOf( size ), units: Math.max( 2, Math.round( O.units * size ** 3 ) ), block: true, thickness, lift, rock: seat( ground.height, stoneSeed( k ), x, z, size, thickness, rot, lift ) } );

	}
	for ( let k = 0; k < pieces; k ++ ) {

		const a = ( k + rng() ) / pieces * Math.PI * 2, r = range( O.spread, rng() ), x = c.x + Math.cos( a ) * r, z = c.z + Math.sin( a ) * r;
		const size = range( O.pieceSize, rng() ), thickness = range( O.thickness.piece, rng() ), rot = rng() * Math.PI * 2, lift = range( O.bed, rng() );
		if ( ! fits( x, z, size, O.pieceInset ) || ! apart( x, z, size * ( 1 + O.clear ) ) ) continue;
		kept.push( { x, z, size, room: roomOf( size ), units: 1, block: false, thickness, lift, rock: seat( ground.height, stoneSeed( 16 + k ), x, z, size, thickness, rot, lift ) } );

	}
	// the order they go: the pieces as laid, then the blocks from the smallest
	const order = [ ...kept.filter( ( s ) => ! s.block ), ...kept.filter( ( s ) => s.block ).map( ( s, k ) => ( { s, k } ) ).sort( ( p, q ) => p.s.size - q.s.size || p.k - q.k ).map( ( { s } ) => s ) ];
	return { i: c.i, j: c.j, x: c.x, z: c.z, stones: order };

}

// A stone of `size` m across at ( x, z ) on `height`, its middle `lift` of its height over the
// lowest ground under its body.
function seat( height: HeightFn, seed: number, x: number, z: number, size: number, thickness: number, rot: number, lift: number ): Rock {

	const s = size / WIDTH, sy = s * thickness;
	let floor = height( x, z );
	for ( const reach of [ 0.45, 0.8 ] ) for ( const [ ux, uz ] of RING ) floor = Math.min( floor, height( x + ux * size * 0.5 * reach, z + uz * size * 0.5 * reach ) );
	return { x, z, s, sy, y: floor + sy * lift, floor, rot, seed };

}

/** A stone's solid seated again on `height` (a saved island's land: WorldLand.ts `recordedLand`): its
 * own, where the ground is the one it was placed on. */
export function seatStone( height: HeightFn, stone: OutcropStone ): Rock {

	return seat( height, stone.rock.seed, stone.x, stone.z, stone.size, stone.thickness, stone.rock.rot, stone.lift );

}

/** How many of `outcrop`'s stones have gone at `left` of its units (its stones go in order, each
 * when the amount falls to the units of those after it: Resources.ts). */
export function stonesGone( outcrop: Outcrop, left: number ): number {

	let after = outcrop.stones.reduce( ( n, s ) => n + s.units, 0 ), gone = 0;
	for ( const s of outcrop.stones ) {

		after -= s.units;
		if ( left > after ) break;
		gone ++;

	}
	return gone;

}

// ------------------------------------------------------------------ the clearing round them

/** The meadow round an outcrop's stones (GrassGround.ts `plantGrass`): bare ground within `bare` m
 * of a stone's foot (its outline just over its lowest ground, measured out from its middle), then
 * over `worn` m (from a small piece's to a block's of 1 m and over) the grass thinning back in,
 * `keep` of it at the bare ground's edge, and shorter, `short` of its height there; the distance
 * broken by a low noise of `fray` m, so the edge never reads as a drawn line. */
export const CLEARING = { bare: 0.08, worn: [ 0.3, 0.7 ] as const, keep: 0.55, short: 0.45, fray: 0.1 };
// the rays a stone's foot's outline is measured along
const OUTLINE = 24;

/** How the meadow grows round the stones (see CLEARING): the share of the grass kept at a point
 * and its height's factor, both 1 away from every stone. */
export interface GrassClearing {
	keep( x: number, z: number ): number;
	height( x: number, z: number ): number;
}

/** The clearing round `outcrops`' stones (CLEARING): a function of where they stand, whatever of
 * them is left, so the ground a gathered stone leaves is the same worn ground. */
export function outcropClearing( outcrops: readonly Outcrop[] ): GrassClearing {

	const C = CLEARING, cell = 4, rays = OUTLINE;
	// each stone's foot as an outline (its radius along `rays` rays, just over its lowest ground),
	// binned by a lattice of `cell` m over the ground it clears
	const bins = new Map<number, { x: number; z: number; radius: Float64Array; worn: number }[]>();
	const key = ( i: number, j: number ) => ( i + 4096 ) * 8192 + j + 4096;
	for ( const o of outcrops ) for ( const st of o.stones ) {

		const r = st.rock, sdf = makeRockSDF( r ), y = r.floor + 0.05, radius = new Float64Array( rays );
		for ( let k = 0; k < rays; k ++ ) {

			const ux = Math.cos( k / rays * Math.PI * 2 ), uz = Math.sin( k / rays * Math.PI * 2 );
			let lo = 0, hi = st.size;
			for ( let n = 0; n < 16; n ++ ) {

				const m = ( lo + hi ) / 2;
				if ( sdf( r.x + ux * m, y, r.z + uz * m ) < 0 ) lo = m; else hi = m;

			}
			radius[ k ] = lo;

		}
		const worn = range( C.worn, Math.min( 1, Math.max( 0, ( st.size - OUTCROPS.pieceSize[ 0 ] ) / ( 1 - OUTCROPS.pieceSize[ 0 ] ) ) ) );
		const reach = st.size + C.bare + worn + C.fray;
		for ( let j = Math.floor( ( st.z - reach ) / cell ); j <= Math.floor( ( st.z + reach ) / cell ); j ++ ) for ( let i = Math.floor( ( st.x - reach ) / cell ); i <= Math.floor( ( st.x + reach ) / cell ); i ++ ) {

			const k = key( i, j );
			if ( ! bins.has( k ) ) bins.set( k, [] );
			bins.get( k )!.push( { x: st.x, z: st.z, radius, worn } );

		}

	}
	// the distance (m) from ( x, z ) out past a stone's outline, along the ray from its middle
	const past = ( s: { x: number; z: number; radius: Float64Array }, x: number, z: number ) => {

		const dx = x - s.x, dz = z - s.z, f = ( Math.atan2( dz, dx ) / ( Math.PI * 2 ) + 1 ) % 1 * rays;
		const k = Math.floor( f ), t = f - k, r = s.radius[ k % rays ] * ( 1 - t ) + s.radius[ ( k + 1 ) % rays ] * t;
		return Math.hypot( dx, dz ) - r;

	};
	// the nearest stone's share of the worn band at ( x, z ) (0 on the bare ground, 1 beyond)
	const band = ( x: number, z: number ) => {

		const near = bins.get( key( Math.floor( x / cell ), Math.floor( z / cell ) ) );
		if ( ! near ) return 1;
		let t = 1;
		const fray = noise3( x * 1.7 + 3.1, 0.5, z * 1.7 - 8.3 ) * C.fray / 0.27;
		for ( const s of near ) t = Math.min( t, Math.max( 0, ( past( s, x, z ) + fray - C.bare ) / s.worn ) );
		return t;

	};
	const ease = ( t: number ) => t >= 1 ? 1 : t * t * ( 3 - 2 * t );
	return {
		keep: ( x, z ) => {

			const t = band( x, z );
			return t <= 0 ? 0 : C.keep + ( 1 - C.keep ) * ease( t );

		},
		height: ( x, z ) => C.short + ( 1 - C.short ) * ease( band( x, z ) ),
	};

}
