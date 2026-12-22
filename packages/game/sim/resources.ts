import type { Resource } from '../../island/land.ts';
import { cellsWithin } from './ground.ts';
import { bagOf, count, fits, bring, room, weightOfKind } from './items.ts';
import { endSpent, isMarked } from './marks.ts';
import { planar } from './maths.ts';
import { dropAt } from './piles.ts';
import type { Place, PlaceOption } from './places.ts';
import { buildingKind, optionsAt, yieldOf, yieldsOf } from './registry.ts';
import type { BySize, YieldDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import { isHeavy } from './work.ts';
import type { Items, ResourceAmount, SimSystems, Vec2 } from './types.ts';

// The resources system: the land's roster by id, how much of each is left, what it bears, and taking.
//
// - The roster (the island's world/Resources.ts, given to the simulation: types.ts IslandInput
//   `resources`) is the land's, never the game's state: a new game and a loaded one on the same
//   world read the same. What can be taken from a kind, and how, is its ways of taking (registry.ts
//   YieldDef, the game's in content/); this module names no kind.
// - Two amounts. A resource's own (`left`, in units: an outcrop's stones, a clump's culms, a tree's
//   1) falls as it is taken, and decides whether its blocks stand: a block stands while more than
//   its `over` is left, and a standing block blocks its ground (`resourceGround`). What it bears
//   (`bears`, by the way of taking it: dry branches on a shrub) is taken without harming it, at
//   most the way's `most` units on a whole one.
// - Only what is not whole is kept (SimSystems.resources.amounts, by id, in the order each first
//   changed), so a save holds a few entries, never the roster.
// - What grows in one stand, listed as several resources, is a patch (the island's
//   world/ResourcePatches.ts; `patchOf`: a bamboo grove's clumps): the player marks it whole
//   (marks.ts), while each clump keeps its own amounts and is stood at by itself.
// - The resources are too many to list to an islander (some 1,500 on a large world): it perceives
//   the NEAREST of each kind it knows (`nearestResources`) and those it stands at (`resourcesAt`),
//   never the rest.

/** Its own number, or its function of the resource's size. */
function bySize( value: BySize, r: Resource ): number {

	return typeof value === 'number' ? value : value( r.size );

}

/** What a unit of a way of taking gives: a whole number, at least one. */
export function eachOf( y: YieldDef, r: Resource ): number {

	return Math.max( 1, Math.round( bySize( y.each, r ) ) );

}

/** The work a unit takes (game seconds of an ordinary adult's), at least one. */
export function workOf( y: YieldDef, r: Resource ): number {

	return Math.max( 1, bySize( y.work, r ) );

}

/** standing within this distance (m) of a resource's blocks (its middle, for one without) is
 * standing at it: within arm's reach of a trunk, round an outcrop's blocks where its pieces lie */
export const REACH = 1;
/** the resources of each kind an islander perceives beside those it stands at */
export const NEAREST = 3;

export class Resources {

	readonly list: readonly Resource[];
	/** counts every change of an amount (not saved): a view draws again when it moved */
	version = 0;
	private readonly byId: Map<string, Resource>;
	private readonly parts: Readonly<Record<string, readonly number[]>>;
	private readonly state: SimSystems[ 'resources' ];
	private readonly patches = new Map<string, readonly string[]>();

	constructor( roster: readonly Resource[], parts: Readonly<Record<string, readonly number[]>>, state: SimSystems[ 'resources' ], patches: readonly ( readonly string[] )[] = [] ) {

		this.list = roster;
		this.byId = new Map( roster.map( ( r ) => [ r.id, r ] ) );
		this.parts = parts;
		this.state = state;
		for ( const patch of patches ) for ( const id of patch ) this.patches.set( id, patch );

	}

	get( id: string ): Resource | undefined {

		return this.byId.get( id );

	}

	/** The clumps of the patch a resource grows in, itself among them, in the roster's order; null
	 * for one that stands singly. */
	patchOf( id: string ): readonly string[] | null {

		return this.patches.get( id ) ?? null;

	}

	/** In its units; 0 for an id the land does not hold. */
	left( id: string ): number {

		return this.state.amounts[ id ]?.left ?? this.byId.get( id )?.full ?? 0;

	}

	/** By id, for each one that is not whole (a view's `show`). */
	leftAll(): Record<string, number> {

		const out: Record<string, number> = {};
		for ( const id of Object.keys( this.state.amounts ) ) out[ id ] = this.state.amounts[ id ].left;
		return out;

	}

	/** The size of each resource growing back, by id: a share of grown (a view's `show`; an id not
	 * listed is grown). */
	sizeAll(): Record<string, number> {

		const out: Record<string, number> = {};
		for ( const id of Object.keys( this.state.amounts ) ) {

			const size = this.state.amounts[ id ].size;
			if ( size !== undefined ) out[ id ] = size;

		}
		return out;

	}

	/** The units a way of taking from `left` leaves: it takes the parts that go first (the parts'
	 * order is the island's: world/Resources.ts) while each is at most its `most` units, so by hand
	 * an outcrop's pieces, never its blocks. */
	floor( r: Resource, y: YieldDef ): number {

		// (a resource without parts listed is parts of one unit, each of which every way takes)
		const parts = this.parts[ r.id ];
		if ( ! parts ) return 0;
		let floor = r.full;
		for ( const units of parts ) {

			if ( units > y.most ) break;
			floor -= units;

		}
		return floor;

	}

	/** Units. */
	available( r: Resource, y: YieldDef ): number {

		const a = this.state.amounts[ r.id ];
		if ( y.from === 'bears' ) return a?.bears[ y.id ] ?? y.most;
		// (nothing while what came back still grows)
		if ( a?.size !== undefined ) return 0;
		return Math.max( 0, ( a?.left ?? r.full ) - this.floor( r, y ) );

	}

	/** Made where it is whole, and kept from now on until whole again. */
	amountOf( r: Resource ): ResourceAmount {

		return this.state.amounts[ r.id ] ??= { left: r.full, bears: {}, next: {} };

	}

	get amounts(): Record<string, ResourceAmount> {

		return this.state.amounts;

	}

}

/** A disc per block that stands, in the roster's order; `r` 0 is the cell under its point. */
export function resourceGround( sim: Sim ): { x: number; z: number; r: number }[] {

	const out: { x: number; z: number; r: number }[] = [];
	for ( const resource of sim.resources.list ) {

		const left = sim.resources.left( resource.id );
		for ( const b of resource.blocks ?? [] ) if ( left > b.over ) out.push( b );

	}
	return out;

}

// ------------------------------------------------------------------ taking and growing back

/** Take units of a way from a resource (the caller checked they are there): its clock of growing
 * back starts, and the ground follows when a block falls. */
function take( sim: Sim, r: Resource, y: YieldDef, units: number ): void {

	const res = sim.resources, a = res.amountOf( r ), tick = sim.state.systems.clock.tick;
	if ( y.from === 'bears' ) a.bears[ y.id ] = res.available( r, y ) - units;
	else {

		const was = a.left;
		a.left -= units;
		if ( ( r.blocks ?? [] ).some( ( b ) => was > b.over && a.left <= b.over ) ) sim.reground();

	}
	if ( y.regrow > 0 && a.next[ y.id ] === undefined ) a.next[ y.id ] = tick + y.regrow;
	res.version ++;

}

// the cells the blocks that stand again at `left` + 1 units would block
function standingAgain( sim: Sim, r: Resource, left: number ): Set<number> {

	const cells = new Set<number>();
	for ( const b of r.blocks ?? [] ) {

		if ( b.over !== left ) continue;
		cells.add( sim.grid.indexAt( b.x, b.z ) );
		for ( const k of cellsWithin( sim.grid, b, b.r ) ) cells.add( k );

	}
	return cells;

}

function inTheWay( sim: Sim, cells: Set<number> ): boolean {

	if ( cells.size === 0 ) return false;
	const grid = sim.grid, state = sim.state;
	if ( state.villagers.some( ( v ) => cells.has( grid.indexAt( v.pos.x, v.pos.z ) ) ) ) return true;
	if ( state.piles.some( ( p ) => cells.has( grid.indexAt( p.x, p.z ) ) ) ) return true;
	return state.buildings.some( ( b ) => {

		const radius = buildingKind( b.kind )?.radius ?? 0;
		return cells.has( grid.indexAt( b.x, b.z ) ) || cellsWithin( grid, b, radius ).some( ( k ) => cells.has( k ) );

	} );

}

/** A tick of growing back. A unit taken comes back after the way's `regrow` game seconds, one at a
 * time (`next`, the tick the next one comes back, by the way whose units they are). One whose
 * blocks would stand again where a body, a pile or a building is waits until the ground is clear,
 * so nothing grows under anything. A way that names `sizes` (a felled tree's) brings a unit back
 * small, then a step up each `regrow`; while it grows, nothing can be taken from `left`: a sapling
 * is not felled. A resource whole and grown again is no longer kept. */
export function stepResources( sim: Sim ): void {

	const res = sim.resources, amounts = res.amounts, tick = sim.state.systems.clock.tick;
	for ( const id of Object.keys( amounts ) ) {

		const a = amounts[ id ], r = res.get( id );
		if ( ! r ) continue;
		for ( const way of Object.keys( a.next ) ) {

			if ( tick < a.next[ way ] ) continue;
			const y = yieldOf( r.kind, way );
			if ( ! y || y.regrow === 0 ) {

				delete a.next[ way ];
				continue;

			}
			if ( y.from === 'bears' ) {

				a.bears[ way ] ++;
				if ( a.bears[ way ] >= y.most ) delete a.bears[ way ];

			} else if ( a.size !== undefined ) {

				// a step of size; past the last, grown
				const size = y.sizes?.find( ( s ) => s > a.size! );
				if ( size === undefined ) delete a.size;
				else a.size = size;

			} else {

				if ( a.left < res.floor( r, y ) || a.left >= r.full ) {

					delete a.next[ way ];
					continue;

				}
				const cells = standingAgain( sim, r, a.left );
				if ( inTheWay( sim, cells ) ) continue;
				a.left ++;
				if ( y.sizes && y.sizes.length > 0 ) a.size = y.sizes[ 0 ];
				if ( cells.size > 0 ) sim.reground();

			}
			const grown = y.from === 'bears' ? a.bears[ way ] === undefined : a.left >= r.full && a.size === undefined;
			if ( grown ) delete a.next[ way ];
			else a.next[ way ] = tick + y.regrow;
			res.version ++;

		}
		if ( a.left >= r.full && a.size === undefined && Object.keys( a.bears ).length === 0 && Object.keys( a.next ).length === 0 ) delete amounts[ id ];

	}

}

// ------------------------------------------------------------------ the option of a way of taking

// why a way cannot take from a resource now, or null
function refusal( sim: Sim, r: Resource, y: YieldDef ): string | null {

	if ( sim.resources.available( r, y ) === 0 ) return `nothing left to ${ y.id } at ${ r.id }`;
	if ( ! y.own && ! isMarked( sim, r.id, y.id ) ) return `${ r.id } is not marked to ${ y.id }`;
	return null;

}

// how many of an item fit in a holder
const fitting = ( h: { items: Items; capacity: number }, item: string ) => Math.max( 0, Math.floor( room( h ) / weightOfKind( item ) ) );

// the units a `do` takes: those its count asks for (by default as many as the bag takes, at least
// one), at most what is there
function unitsFor( sim: Sim, r: Resource, y: YieldDef, wanted: number | undefined, fit: number ): number {

	const each = eachOf( y, r );
	const units = wanted !== undefined ? Math.ceil( wanted / each ) : Math.max( 1, Math.floor( fit / each ) );
	return Math.min( units, sim.resources.available( r, y ) );

}

/** The option of a way of taking at a resource. It works for the units the count asks and is
 * refused when the bag takes not one more of a light item. What the bag does not take is laid at
 * the islander's feet, so nothing taken is lost; a heavy item (work.ts `isHeavy`) is all laid there
 * whatever the bag holds. */
function yieldOption( r: Resource, y: YieldDef, reaches: ( k: number ) => boolean ): PlaceOption {

	return {
		open: ( sim ) => refusal( sim, r, y ) === null,
		start: ( sim, body, args ) => {

			const no = refusal( sim, r, y );
			if ( no ) return { ok: false, reason: no };
			const bag = bagOf( sim, body );
			if ( ! isHeavy( y.item ) && ! fits( bag, y.item, 1 ) ) return { ok: false, reason: `cannot carry another ${ y.item }` };
			const units = unitsFor( sim, r, y, args.count, fitting( bag, y.item ) );
			return { ok: true, seconds: Math.ceil( units * workOf( y, r ) / sim.ability( body, y.ability ) ) };

		},
		holds: ( sim, body ) => {

			if ( ! reaches( sim.grid.indexAt( body.pos.x, body.pos.z ) ) ) return `no longer at ${ r.id }`;
			return refusal( sim, r, y );

		},
		finish: ( sim, body, args ) => {

			// (what is there and what the bag takes now: others may have taken some meanwhile)
			const bag = bagOf( sim, body ), fit = fitting( bag, y.item );
			const units = unitsFor( sim, r, y, args.count, fit );
			// (a heavy item all lies where it was taken: it moves only by a take for a site)
			const made = units * eachOf( y, r ), carried = isHeavy( y.item ) ? 0 : Math.min( made, args.count ?? made, fit );
			take( sim, r, y, units );
			bring( sim, bag, y.item, carried );
			// what the bag does not take lies where it was taken
			if ( made > carried ) dropAt( sim, { items: { [ y.item ]: made - carried }, capacity: Infinity }, body.pos, y.item, made - carried );
			sim.emit( { kind: 'gathered', tick: sim.state.systems.clock.tick, who: body.id, place: r.id, action: y.id, item: y.item, count: made, units } );
			endSpent( sim, r, body.id );
			return { ok: true, value: made > carried ? `took ${ made } ${ y.item } from ${ r.id }, ${ made - carried } left lying` : `took ${ made } ${ y.item } from ${ r.id }` };

		},
	};

}

// ------------------------------------------------------------------ resources as places

// per roster: each resource's reach (its middle, the radius) and the resources by the cells they reach
const reaches = new WeakMap<readonly Resource[], { reach: Map<string, { cells: number[]; set: Set<number> }>; byCell: Map<number, Resource[]> }>();

function reachOf( sim: Sim ) {

	let found = reaches.get( sim.resources.list );
	if ( ! found ) {

		const reach = new Map<string, { cells: number[]; set: Set<number> }>(), byCell = new Map<number, Resource[]>();
		for ( const r of sim.resources.list ) {

			let radius = 0;
			for ( const b of r.blocks ?? [] ) radius = Math.max( radius, planar( b.x - r.x, b.z - r.z ) + b.r );
			const cells = cellsWithin( sim.grid, r, radius + REACH );
			reach.set( r.id, { cells, set: new Set( cells ) } );
			for ( const k of cells ) {

				let here = byCell.get( k );
				if ( ! here ) byCell.set( k, here = [] );
				here.push( r );

			}

		}
		reaches.set( sim.resources.list, found = { reach, byCell } );

	}
	return found;

}

/** What its ways of taking give from it now, to anyone who perceives it: by item (an item two ways
 * give, added), and by way (those that give something now; `marked` for a way that is not the
 * islanders' own). */
function shows( sim: Sim, r: Resource ): Record<string, unknown> {

	const gives: Items = {}, ways: Record<string, { gives: Items; marked?: boolean }> = {};
	for ( const y of yieldsOf( r.kind ) ) {

		const n = sim.resources.available( r, y ) * eachOf( y, r );
		if ( n <= 0 ) continue;
		gives[ y.item ] = count( gives, y.item ) + n;
		const way: { gives: Items; marked?: boolean } = { gives: { [ y.item ]: n } };
		if ( ! y.own ) way.marked = isMarked( sim, r.id, y.id );
		ways[ y.id ] = way;

	}
	return { gives, ways };

}

export function resourcePlace( sim: Sim, r: Resource ): Place {

	const { cells, set } = reachOf( sim ).reach.get( r.id )!;
	const at = ( k: number ) => set.has( k );
	const options: Record<string, PlaceOption> = {};
	for ( const y of yieldsOf( r.kind ) ) options[ y.id ] = yieldOption( r, y, at );
	return {
		id: r.id,
		kind: r.kind,
		reaches: at,
		near: () => cells,
		distance: ( q ) => planar( q.x - r.x, q.z - r.z ),
		shows: () => shows( sim, r ),
		options: { ...options, ...optionsAt( r.kind, r ) },
	};

}

export function resourceById( sim: Sim, id: string ): Place | null {

	const r = sim.resources.get( id );
	return r ? resourcePlace( sim, r ) : null;

}

/** Those whose reach holds cell k, in the roster's order. */
export function resourcesAt( sim: Sim, k: number ): Place[] {

	return ( reachOf( sim ).byCell.get( k ) ?? [] ).map( ( r ) => resourcePlace( sim, r ) );

}

/** A cell of its reach is on the main ground. */
export function reachable( sim: Sim, r: Resource ): boolean {

	const grid = sim.grid;
	return reachOf( sim ).reach.get( r.id )!.cells.some( ( k ) => grid.region[ k ] === grid.main );

}

/** Whether an islander may take something from a resource now, by any of its ways. */
export function offers( sim: Sim, r: Resource ): boolean {

	return yieldsOf( r.kind ).some( ( y ) => refusal( sim, r, y ) === null );

}

/** Of those `among` takes, the nearest a point that a way of taking can take something from now and
 * that can be walked to. */
export function nearestTaking( sim: Sim, p: Vec2, y: YieldDef, among: ( r: Resource ) => boolean ): Resource | null {

	let best: Resource | null = null, least = Infinity;
	for ( const r of sim.resources.list ) {

		if ( r.kind !== y.of || ! among( r ) || sim.resources.available( r, y ) === 0 ) continue;
		const d = planar( r.x - p.x, r.z - p.z );
		if ( d >= least || ! reachable( sim, r ) ) continue;
		[ best, least ] = [ r, d ];

	}

	return best;

}

/** The NEAREST of each kind to a point that have something an islander may take and can be walked
 * to, of those `known`, nearest first (then by the roster's order), the kinds in the order their
 * first comes. */
export function nearestResources( sim: Sim, p: Vec2, known: ( r: Resource ) => boolean = () => true ): Resource[] {

	const found = new Map<string, { r: Resource; d: number }[]>();
	const kinds = new Map<string, boolean>();
	for ( const r of sim.resources.list ) {

		let has = kinds.get( r.kind );
		if ( has === undefined ) kinds.set( r.kind, has = yieldsOf( r.kind ).length > 0 );
		if ( ! has || ! known( r ) || ! offers( sim, r ) ) continue;
		const d = planar( r.x - p.x, r.z - p.z );
		let near = found.get( r.kind );
		if ( ! near ) found.set( r.kind, near = [] );
		near.push( { r, d } );

	}
	const out: Resource[] = [];
	for ( const near of found.values() ) {

		near.sort( ( a, b ) => a.d - b.d );
		let n = 0;
		for ( const { r } of near ) {

			if ( n === NEAREST ) break;
			if ( ! reachable( sim, r ) ) continue;
			out.push( r );
			n ++;

		}

	}
	return out;

}
