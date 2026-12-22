import { hash3i, mulberry32, type Bounds } from '../../../render/data.ts';
import { JOINTS } from '../../world/Cliff.ts';
import type { LandLattice } from '../../world/LandLattice.ts';
import { resourceId, type Resource, type ResourceBlock } from '../../world/Resources.ts';
import { beachShare, inlandDepth, terrainSample, type TerrainGrids } from '../../world/Terrain.ts';
import type { Rock } from '../../world/types.ts';
import { groundAt, landArea, walkableAt, type Footprint, type HeightFn } from '../../world/WorldShapes.ts';
import { groveAt, middleOf, outsideGroves } from '../bamboo/Groves.ts';
import { canopies, rooms, type ThingSites } from '../Placed.ts';
import { range, stream, type Range } from '../Planting.ts';

// The outcrops: where they stand, the stones each holds, and what people take of them.
//
// In a few places the island's rock comes out through the meadow (docs/design/island.md, The stone
// outcrops): one to three jointed blocks with pieces broken off them lying round, each a solid of its
// own (world/Stones.ts `makeRockSDF`), as each goes when it is gathered. An outcrop is no thing
// (things/Placed.ts): it is one resource of several stones, drawn as one mesh. The folder: Mesh.ts
// meshes the stones in the world's worker, Draw.ts draws them as they are taken, Materials.ts is their
// surface, Clearing.ts the worn meadow round them, views.json the views to judge them by.
//
// They are placed after every plant and move none (world/LandPlacement.ts), from the land's own data:
// - The candidates are the points of a world lattice on the open meadow, clear of every plant. The
//   first outcrop is the one nearest the land's middle, by the ground people build on; each next the
//   farthest from those taken. Where that gives too few with loose pieces, or none near the middle,
//   wider candidates (`wide`) stand in.
// - An outcrop's stones are drawn from its candidate's stream: the blocks turned to the rock's joints,
//   the others leaning on the first, then the pieces round it, each dropped where it does not fit.
// - They are kept in the order they go: the pieces as laid, then the blocks from the smallest. A stone
//   stands while more than the units of those after it are left.
// Plain numbers and no three.js, and part of the generator, as every Place.ts is.

export const OUTCROPS = {
	// one per `per` m2 of land, `least` to `most`; a candidate per cell of `lattice` m, `inland` m in
	// from the coast (`bank` more behind a beach), `inset` in from the top's edge, `groves` out of every
	// grove, `crowns` clear of the woods' crowns, `middle` from the land's middle, `gap` from each other
	per: 1400, least: 2, most: 9, lattice: 4, inland: 8, bank: 4, inset: 1.2, groves: 4, crowns: 3, middle: 10, gap: 16,
	// every world holds `least` outcrops of `loose` pieces or more, the stone the first islanders gather
	// by hand, the first within `near` m of the middle: a short walk, with room on a narrow ring for one
	// beyond its grove and pines. The wider candidates that make up for them lie within `level` m of the
	// plateau's level, which keeps them off a beach's bank
	near: 26, loose: 3, wide: { inland: 6, level: 0.05, groves: 2, crowns: 1, gap: 8 },
	// the blocks: how many, the first's width (m), the others' share of it, how close they lean (their
	// middles' distance over the two half widths), their turn off the joints, the turns round the first tried
	blocks: [ 1, 3 ], blockSize: [ 1.5, 2.6 ], smaller: [ 0.55, 0.8 ], lean: [ 0.75, 0.95 ], turn: 0.35, tries: 4,
	pieces: [ 5, 9 ], pieceSize: [ 0.25, 0.5 ], spread: [ 1.2, 3.4 ], pieceInset: 0.5,
	// a stone's height over its width
	thickness: { block: [ 0.6, 0.9 ], piece: [ 0.4, 0.75 ] },
	// how far a stone's middle stands over the ground at its foot, in its heights: a block shows a little
	// over half of itself (its body lies from -0.72 to about +0.9 about its middle), a piece lies bedded
	sink: [ 0.15, 0.35 ], bed: [ 0.55, 0.65 ],
	// a block's units per m3 of its width cubed
	units: 2.5,
	// the room a stone keeps clear round it, in its widths
	clear: 0.5,
} satisfies Record<string, number | Range | Record<string, number | Range>>;

/** A stone is about twice its rock's `s` across at its longest (1.5 to 2.6 times). */
export const WIDTH = 2;

/** A stone of an outcrop. */
export interface OutcropStone {
	x: number; z: number;
	/** its longest width (m) */
	size: number;
	/** the room it keeps clear of the plants (m), as a plant's (things/Placed.ts `room`) */
	room: number;
	/** its units: a piece 1, a block by its volume */
	units: number;
	/** whether it is a block (else a piece) */
	block: boolean;
	/** its height over its width, and how far its middle stands over the lowest ground under it (in its
	 * heights): what seats it on a ground */
	thickness: number;
	lift: number;
	/** its solid (world/Stones.ts `makeRockSDF`), seated on the land */
	rock: Rock;
}

/** An outcrop: its candidate cell ( i, j ) of the lattice, its middle and its stones in the order
 * they go. */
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
	plants: ThingSites;
}

// a stone's room: its width and the clearance round it
const roomOf = ( size: number ) => size * ( 1 + OUTCROPS.clear );
const RING = Array.from( { length: 8 }, ( _, k ) => [ Math.cos( k * Math.PI / 4 ), Math.sin( k * Math.PI / 4 ) ] );

/** The outcrops on `ground`, in the order they were taken. */
export function placeOutcrops( ground: OutcropGround ): Outcrop[] {

	const O = OUTCROPS, g = ground.terrain, middle = middleOf(), cell = O.lattice, b = ground.box;
	// every plant with its room, and the crowns the woods are made of
	const held = rooms( ground.plants ), crowns = canopies( ground.plants );
	// clear of every plant by both rooms, as one plant keeps clear of another
	const clearOfPlants = ( x: number, z: number, room: number ) => held.every( ( p ) => Math.hypot( p.x - x, p.z - z ) >= ( p.room + room ) / 2 );
	const crownEdge = ( x: number, z: number ) => crowns.reduce( ( m, c ) => Math.min( m, Math.hypot( c.x - x, c.z - z ) - c.reach ), Infinity );
	const onTop = ( x: number, z: number, inset: number ) => ground.rim( x, z ) < - inset;

	// (the outcrops' streams salted by the land's area, so lands that share a lattice cell near the
	// middle do not share its stones)
	const area = landArea( ground.land ), salt = Math.round( area ) % 65536;
	// the candidates where `fits` lets them, clear of every plant by their first block's room, in
	// their ranks' order (among equals the first so ranked wins)
	const gather = ( fits: ( x: number, z: number ) => boolean ) => {

		const list: Candidate[] = [];
		for ( let j = Math.floor( b.z0 / cell ); j * cell < b.z1; j ++ ) for ( let i = Math.floor( b.x0 / cell ); i * cell < b.x1; i ++ ) {

			const rng = stream( i, j, 9203 ), x = ( i + rng() ) * cell, z = ( j + rng() ) * cell;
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
		return outsideGroves( x, z ) >= O.groves && crownEdge( x, z ) >= O.crowns && fromMiddle( { x, z } ) >= O.middle;

	} );
	// the wider candidates, found when needed
	const W = O.wide, top = terrainSample();
	let wider: Candidate[] | null = null;
	const wide = () => wider ??= gather( ( x, z ) => {

		if ( inlandDepth( g, x, z ) < W.inland || ! onTop( x, z, O.inset ) || ! walkableAt( ground.fp, x, z ) ) return false;
		groundAt( ground.fp, x, z, top );
		return top.height >= top.plateau - W.level && outsideGroves( x, z ) >= W.groves && crownEdge( x, z ) >= W.crowns && fromMiddle( { x, z } ) >= O.middle;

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

// The stones of the outcrop at candidate `c`, each kept where `fits` lets it.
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

/** A saved island's `outcrops`, their stones seated again on its land's `height`: as they were, where
 * the ground is the one they were placed on. */
export function seatOutcrops( outcrops: readonly Outcrop[], height: HeightFn ): Outcrop[] {

	return outcrops.map( ( o ) => ( { ...o, stones: o.stones.map( ( s ) => ( { ...s, rock: seat( height, s.rock.seed, s.x, s.z, s.size, s.thickness, s.rock.rot, s.lift ) } ) ) } ) );

}

// ------------------------------------------------------------------ what people take

/** The id of an outcrop's resource: its cell of the outcrops' lattice. */
export const outcropId = ( outcrop: Outcrop ) => resourceId( 'stone', outcrop );

/** An outcrop as the roster lists it (world/Resources.ts): its stones' units, its largest block's
 * width, and the ground each block covers while it stands; people step over a piece. */
export function outcropResource( outcrop: Outcrop ): Resource {

	const { x, z, stones } = outcrop, full = stones.reduce( ( n, s ) => n + s.units, 0 ), blocks: ResourceBlock[] = [];
	let over = full, size = 0;
	for ( const s of stones ) {

		over -= s.units;
		if ( ! s.block ) continue;
		blocks.push( { x: s.x, z: s.z, r: s.size / 2, over } );
		size = Math.max( size, s.size );

	}
	return { id: outcropId( outcrop ), kind: 'stone', x, z, full, size, blocks };

}

/** The units of each stone of the outcrops, in the order they go, by their resources' ids: the game's
 * rules tell the pieces one takes by hand from the blocks by them (game/sim/resources.ts). */
export const outcropParts = ( outcrops: readonly Outcrop[] ): Record<string, number[]> => Object.fromEntries( outcrops.map( ( o ) => [ outcropId( o ), o.stones.map( ( s ) => s.units ) ] ) );

/** How many of `outcrop`'s stones have gone at `left` of its units. */
export function stonesGone( outcrop: Outcrop, left: number ): number {

	let after = outcrop.stones.reduce( ( n, s ) => n + s.units, 0 );
	const standing = outcrop.stones.findIndex( ( s ) => left > ( after -= s.units ) );
	return standing < 0 ? outcrop.stones.length : standing;

}
