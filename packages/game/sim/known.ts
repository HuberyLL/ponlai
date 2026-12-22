import { atBuilding, isBuilt } from './buildings.ts';
import type { Grid } from './grid.ts';
import { distance } from './maths.ts';
import { activityDef } from './registry.ts';
import { heapOf } from './piles.ts';
import { reachable } from './resources.ts';
import { SIGHT, isAware } from './senses.ts';
import type { Resource } from '../../island/land.ts';
import type { Sim } from './Sim.ts';
import type { BuildingState, EntityId, Known, Vec2, Villager } from './types.ts';

// What an islander has seen of the island: the ground and what grows on it, and what was put there.
//
// Each islander knows only the places they have seen (Villager.known, saved): nobody knows the
// island they wake on, and it is found by walking it. It is kept in two parts:
//
// - The ground (`land`): in patches of PATCH ground cells a side (2 m), a bit each. What
//   grows somewhere, or lies there as rock, is the land's and never moves, so whoever has seen the
//   ground has seen it: one truth for "do I know of a palm" and "is there land over there I have
//   not seen".
// - The things put there since (`things`, by id): the buildings and the piles. Ground seen before
//   one was put there tells nothing of it. A pile that is gone is forgotten by all (`forget`).
//
// Coming within SIGHT is seeing (`look`, each tick after the walk, for whoever hears and sees). The
// ground is looked over from the cell of the ground grid one stands on, once for each cell come to,
// and a patch is seen as soon as any of it could be in sight from anywhere on that cell: whatever
// is in sight is known, and the edge of what is known lies up to a patch beyond. It is whole
// numbers of cells alone. A building is seen too when someone in sight stands at it. What is said
// of a place teaches nothing: whoever hears of palms in the north goes there and sees. A site the
// player set out is the one thing known unseen, by everyone, as the player's marks are (work.ts).
//
// It is what happened to one islander, so nothing of the world follows from it: only what they
// perceive (agent.ts), and where they go by it (content/actions.ts).
//
// What a walk came upon is told with its end (events.ts `finished` `saw`), counted by kind, a stand
// that grows as one (resources.ts `patchOf`) once, and what lies on the ground by item (piles.ts
// `heapOf`). What an islander set out to look round (registry.ts ActivityDef `looks`) tells of
// every place it found; any other walk only of a kind they had known none of, or of a building:
// that is new to them (`struck`), and ends a look round.
//
// Where there is more to see (`sidesOf`): the sides, as a map has them with north up (north is
// towards -z, east towards +x), where there is ground they have not seen and can walk to, whichever way
// the walk goes: over a lagoon too, where one can go round it. The land is walked out from where
// they stand, patch by patch, so a side with nothing but sea, or whose land is all seen, is not
// there. Where a look that way goes is the unseen patch of that side fewest steps off.

/** the sides there are, as a map has them with north up */
export const SIDES = [ 'north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest' ] as const;
export type Side = typeof SIDES[ number ];

/** the side of a patch of ground (cells of the ground grid) */
const PATCH = 4;
// the tangent of 22.5 degrees: a way within that of north, east, south or west is that side's
const HALF_SIDE = 0.41421356237309503;

const sideLength = ( grid: Grid ) => grid.cols / PATCH;
const patchOfCell = ( grid: Grid, k: number ) => Math.floor( Math.floor( k / grid.cols ) / PATCH ) * sideLength( grid ) + Math.floor( k % grid.cols / PATCH );
const has = ( land: readonly number[], patch: number ) => ( land[ patch >>> 5 ] >>> ( patch & 31 ) & 1 ) === 1;

/** Whether an islander has seen the ground of a cell. */
export function knowsCell( sim: Sim, body: Readonly<Villager>, k: number ): boolean {

	return k >= 0 && has( body.known.land, patchOfCell( sim.grid, k ) );

}

/** Whether an islander knows what grows at a point: they have seen its ground, or have it in sight. */
export function knowsGround( sim: Sim, body: Readonly<Villager>, p: Vec2 ): boolean {

	return knowsCell( sim, body, sim.grid.indexAt( p.x, p.z ) ) || distance( p, body.pos ) <= SIGHT;

}

/** Whether an islander knows of a pile (or a building once built: `knowsBuilding`): they have seen it,
 * or have it in sight. */
export function knowsPlaced( body: Readonly<Villager>, thing: { id: EntityId } & Vec2 ): boolean {

	return body.known.things[ thing.id ] === true || distance( thing, body.pos ) <= SIGHT;

}

/** Whether an islander knows of a building: a site everyone does. */
export function knowsBuilding( body: Readonly<Villager>, b: BuildingState ): boolean {

	return ! isBuilt( b ) || knowsPlaced( body, b );

}

// per roster: what grows on each patch of ground, in the roster's order
const growing = new WeakMap<readonly Resource[], Map<number, Resource[]>>();

function growsOn( sim: Sim ): Map<number, Resource[]> {

	let found = growing.get( sim.resources.list );
	if ( ! found ) {

		growing.set( sim.resources.list, found = new Map() );
		for ( const r of sim.resources.list ) {

			const patch = patchOfCell( sim.grid, sim.grid.indexAt( r.x, r.z ) ), there = found.get( patch );
			if ( there ) there.push( r );
			else found.set( patch, [ r ] );

		}

	}
	return found;

}

/** How many of each kind of the land's resources an islander knows of and could walk to. */
export function kindsKnown( sim: Sim, body: Readonly<Villager> ): Record<string, number> {

	const out: Record<string, number> = {};
	for ( const r of sim.resources.list ) if ( knowsGround( sim, body, r ) && reachable( sim, r ) ) out[ r.kind ] = ( out[ r.kind ] ?? 0 ) + 1;
	return out;

}

/** What a new islander knows: what it sees from where it comes to the island. */
export function newKnown( sim: Sim, body: Villager ): Known {

	const known: Known = { land: new Array( sideLength( sim.grid ) * sideLength( sim.grid ) / 32 ).fill( 0 ), things: {} };
	seeGround( sim, body, known );
	seeThings( sim, body, known );
	return known;

}

// the cell each body last looked over the ground from (not saved: looking again from it adds nothing)
const looked = new WeakMap<Villager, number>();

/** Each tick, once it has walked: what has come into an islander's sight is known to it from now on
 * (see the header). */
export function look( sim: Sim, body: Villager ): void {

	const found = seeThings( sim, body, body.known );
	if ( isAware( body ) && looked.get( body ) !== sim.grid.indexAt( body.pos.x, body.pos.z ) ) found.push( ...seeGround( sim, body, body.known ) );
	const doing = body.activity;
	if ( ! doing || found.length === 0 ) return;
	const all = activityDef( doing.does )?.looks === true;
	for ( const { kind, told } of found ) {

		if ( told ) doing.struck = true;
		if ( all || told || doing.saw?.[ kind ] !== undefined ) doing.saw = { ...doing.saw, [ kind ]: ( doing.saw?.[ kind ] ?? 0 ) + 1 };

	}

}

/** What was put on the island is there no more: nobody knows of it. */
export function forget( sim: Sim, id: EntityId ): void {

	for ( const v of sim.state.villagers ) delete v.known.things[ id ];

}

// what was found, by kind, and whether any walk tells of it
interface Found { kind: string; told: boolean }

// the ground come into sight; what grows there that was not known, a stand once
function seeGround( sim: Sim, body: Villager, known: Known ): Found[] {

	const { grid } = sim, n = sideLength( grid ), k = grid.indexAt( body.pos.x, body.pos.z ), grows = growsOn( sim );
	if ( k < 0 ) return [];
	looked.set( body, k );
	const i = k % grid.cols, j = Math.floor( k / grid.cols ), reach = Math.round( SIGHT / grid.size ), fresh: number[] = [];
	// (the cells between two spans of them, none where they touch or overlap)
	const gap = ( cell: number, patch: number ) => Math.max( 0, patch * PATCH - cell - 1, cell - ( patch + 1 ) * PATCH );
	const from = ( cell: number ) => Math.max( 0, Math.floor( ( cell - reach ) / PATCH ) - 1 ), to = ( cell: number ) => Math.min( n - 1, Math.floor( ( cell + reach ) / PATCH ) + 1 );
	for ( let pj = from( j ); pj <= to( j ); pj ++ ) for ( let pi = from( i ); pi <= to( i ); pi ++ ) {

		const dx = gap( i, pi ), dz = gap( j, pj ), patch = pj * n + pi;
		if ( dx * dx + dz * dz <= reach * reach && ! has( known.land, patch ) ) fresh.push( patch );

	}
	const came = fresh.flatMap( ( patch ) => grows.get( patch ) ?? [] ), stands = new Map<string, string>();
	// (as things were before: which kinds there were none known of, which stands no part was known of)
	const seen = ( r: Resource ) => has( known.land, patchOfCell( grid, grid.indexAt( r.x, r.z ) ) );
	for ( const r of came ) {

		const stand = sim.resources.patchOf( r.id );
		if ( ! stand?.some( ( id ) => seen( sim.resources.get( id )! ) ) ) stands.set( stand?.[ 0 ] ?? r.id, r.kind );

	}
	const had = new Set( stands.size === 0 ? [] : sim.resources.list.filter( seen ).map( ( r ) => r.kind ) );
	for ( const patch of fresh ) known.land[ patch >>> 5 ] |= 1 << ( patch & 31 );
	return [ ...stands.values() ].map( ( kind ) => ( { kind, told: ! had.has( kind ) } ) );

}

// the buildings and piles come into sight, and the sites, which everyone knows of; those that were
// not known
function seeThings( sim: Sim, body: Villager, known: Known ): Found[] {

	const found: Found[] = [], aware = isAware( body ), { buildings, piles, villagers } = sim.state;
	for ( const b of buildings ) {

		if ( known.things[ b.id ] ) continue;
		const inSight = aware && ( distance( b, body.pos ) <= SIGHT || villagers.some( ( v ) => v !== body && distance( v.pos, body.pos ) <= SIGHT && atBuilding( sim.grid, b, v.pos ) ) );
		if ( isBuilt( b ) && ! inSight ) continue;
		known.things[ b.id ] = true;
		if ( isBuilt( b ) ) found.push( { kind: b.kind, told: true } );

	}
	if ( aware ) for ( const pile of piles ) {

		if ( known.things[ pile.id ] || distance( pile, body.pos ) > SIGHT ) continue;
		known.things[ pile.id ] = true;
		found.push( ...Object.keys( pile.items ).map( ( item ) => ( { kind: heapOf( item ), told: false } ) ) );

	}
	return found;

}

// the side a patch lies to, so many patches east and south of where one stands
function sideOf( east: number, south: number ): Side {

	const across = Math.abs( east ), along = Math.abs( south ), slant = Math.min( across, along ) > Math.max( across, along ) * HALF_SIDE;
	const ns = south < 0 ? 'north' : 'south', ew = east > 0 ? 'east' : 'west';
	return slant ? `${ ns }${ ew }` : along > across ? ns : ew;

}

/** The sides to which an islander can walk to ground it has not seen, each with the cell a look
 * that way goes to (see the header), in the order of SIDES. */
export function sidesOf( sim: Sim, body: Readonly<Villager> ): Map<Side, number> {

	const { grid } = sim, n = sideLength( grid ), found = new Map<Side, number>(), k = grid.indexAt( body.pos.x, body.pos.z );
	// (whoever stands cut off from the main ground can walk to none of it)
	if ( k < 0 || ( grid.region[ k ] >= 0 && grid.region[ k ] !== grid.main ) ) return found;
	// (the cell of a patch nearest its middle that can be walked to, or -1)
	const standOn = ( pi: number, pj: number ) => {

		let best = - 1, least = Infinity;
		for ( let j = 0; j < PATCH; j ++ ) for ( let i = 0; i < PATCH; i ++ ) {

			const c = ( pj * PATCH + j ) * grid.cols + pi * PATCH + i, di = 2 * i + 1 - PATCH, dj = 2 * j + 1 - PATCH, off = di * di + dj * dj;
			if ( off < least && grid.region[ c ] === grid.main ) [ best, least ] = [ c, off ];

		}
		return best;

	};
	const first = patchOfCell( grid, k ), i0 = first % n, j0 = Math.floor( first / n ), queue = [ first ], been = new Uint8Array( n * n );
	been[ first ] = 1;
	for ( let head = 0; head < queue.length && found.size < SIDES.length; head ++ ) {

		const at = queue[ head ], i = at % n, j = Math.floor( at / n );
		for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

			const pi = i + di, pj = j + dj, patch = pj * n + pi;
			if ( pi < 0 || pj < 0 || pi >= n || pj >= n || been[ patch ] === 1 ) continue;
			been[ patch ] = 1;
			const cell = standOn( pi, pj );
			if ( cell < 0 ) continue;
			queue.push( patch );
			if ( has( body.known.land, patch ) ) continue;
			const side = sideOf( pi - i0, pj - j0 );
			if ( ! found.has( side ) ) found.set( side, cell );

		}

	}
	return new Map( SIDES.flatMap( ( side ) => found.has( side ) ? [ [ side, found.get( side )! ] ] : [] ) );

}
