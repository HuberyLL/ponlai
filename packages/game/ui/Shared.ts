import type { Resource } from '../../island/land.ts';
import type { Game } from '../Game.ts';
import { shortfall } from '../sim/stock.ts';
import type { EntityId, Items } from '../sim/types.ts';
import { PALETTE, type Palette } from './Palette.ts';
import { BUILDINGS } from './data/buildings.ts';
import type { BuildingRow } from './data/buildings.ts';
import { RESOURCES, resourceStock, withItems } from './data/resources.ts';
import type { ResourceRow } from './data/resources.ts';

// What the interface's parts share: the game, the selection, the chosen building, the stock.
//
// GameUi owns it and refreshes the stock and the palette once a frame; the parts read it and change
// the selection through it.

export class UiShared {

	readonly game: Game;
	/** null: none */
	selected: EntityId | null = null;
	/** the one the build bar shows (chosen, or under the pointer) while it is open */
	shown: BuildingRow | null = null;
	/** the data's rows (the debug panel's "many" rows add placeholders) */
	resources: ResourceRow[] = withItems( RESOURCES );
	roster: BuildingRow[] = [ ...BUILDINGS ];
	/** bumped when a list changes, so the parts that draw it rebuild */
	lists = 0;
	/** by resource id */
	stock: Items = {};
	/** a new object when the colour-vision mode changes, so the parts that paint in code compare
	 * it with the one they used */
	palette: Palette = PALETTE;
	/** screen pixels per pixel of the design (GameUi `--k`) */
	k = 1;
	/** real time (ms), for the interface's own motion */
	now = 0;
	/** whom the player's words go to, in the order named; none: everyone */
	listeners: EntityId[] = [];
	/** the boxes words over heads keep clear of (interface px), as they stood at the frame's
	 * start, while words show */
	keepClear: { x0: number; x1: number; y0: number; y1: number }[] = [];

	constructor( game: Game ) {

		this.game = game;

	}

	refresh( now: number ): void {

		this.now = now;
		this.stock = resourceStock( this.resources, this.game.stock() );

	}

	/** Empty when the cost is met. */
	short( row: BuildingRow ): Items {

		return shortfall( row.cost, this.stock );

	}

	// found once for a land
	private sizes: { of: readonly Resource[]; most: Map<string, number> } | null = null;

	/** Of the resources of a kind (Resource `size`). */
	largest( kind: string ): number {

		const { list } = this.game.sim.resources;
		if ( this.sizes?.of !== list ) {

			const most = new Map<string, number>();
			for ( const r of list ) most.set( r.kind, Math.max( most.get( r.kind ) ?? 0, r.size ) );
			this.sizes = { of: list, most };

		}
		return this.sizes.most.get( kind ) ?? 1;

	}

	/** By the simulation's kind. */
	readonly buildingName = ( kind: string ): string => this.roster.find( ( r ) => r.kind === kind )?.name ?? kind;

	/** By the simulation's kind. */
	readonly buildingUse = ( kind: string ): string => this.roster.find( ( r ) => r.kind === kind )?.use ?? '';

	/** The dead's included. */
	readonly personName = ( id: string ): string => this.game.sim.nameOf( id ) ?? id;

}
