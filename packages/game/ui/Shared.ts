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
// What the interface's parts share: the game, the islander selected, whom the player's words go
// to, the building chosen in the build bar, the lists in use, the island's stock by resource, the
// palette of the player's colour-vision mode and the forms the watching interface is tried in. GameUi owns it and refreshes the stock and the palette once a frame; the parts
// read it and change the selection through it.

export class UiShared {

	readonly game: Game;
	/** the islander selected (the speak bar speaks to them), or null */
	selected: EntityId | null = null;
	/** the building the build bar shows (chosen, or under the pointer) while it is open: the top
	 * row's counts it lacks turn 朱 */
	shown: BuildingRow | null = null;
	/** the lists in use: the data's rows (the debug panel's "many" rows add placeholders) */
	resources: ResourceRow[] = withItems( RESOURCES );
	roster: BuildingRow[] = [ ...BUILDINGS ];
	/** bumped when a list changes, so the parts that draw it rebuild */
	lists = 0;
	/** the island's stock by resource id (data/resources.ts resourceStock) */
	stock: Items = {};
	/** the colours as the player's colour-vision mode has them (Palette.ts `palette`): a new
	 * object when the mode changes, so the parts that paint in code compare it with the one they used */
	palette: Palette = PALETTE;
	/** the interface's scale: screen pixels per pixel of the design (GameUi `--k`) */
	k = 1;
	/** real time now (ms), for the interface's own motion */
	now = 0;
	/** the lines the player has said so far (each one's number: People.hear) */
	lines = 0;
	/** whom the player's words go to: the islanders named (a click, Shift and a click, an @ in the
	 * speak bar), in the order named; none: everyone */
	listeners: EntityId[] = [];
	/** the forms the watching interface is tried in, to be compared on screen until one is chosen
	 * (the console's: `__PONLAI__.game.ui.looks`): how a thought over a head differs from words
	 * said (`small`: smaller and dimmer; `paren`: in brackets, in 苍; `trail`: smaller and dimmer,
	 * two small rings leading down to the head), how many characters of an intent it shows before
	 * the ellipsis, how long it holds (ms), and what a line does whose place over the head another's
	 * words hold (`wait`: comes out once the place is clear, or goes only to 近事 after a while;
	 * `drop`: goes only to 近事 at once) */
	looks: { thought: 'small' | 'paren' | 'trail'; chars: number; hold: number; crowd: 'wait' | 'drop' } = { thought: 'small', chars: 16, hold: 4000, crowd: 'wait' };
	/** the boxes words over heads keep clear of (the top row, the cards: interface px), as they
	 * stood at the frame's start, while words show (GameUi) */
	keepClear: { x0: number; x1: number; y0: number; y1: number }[] = [];

	constructor( game: Game ) {

		this.game = game;

	}

	/** Once a frame, before the parts update. */
	refresh( now: number ): void {

		this.now = now;
		this.stock = resourceStock( this.resources, this.game.stock() );

	}

	/** What a building's cost lacks against the stock (sim/stock.ts shortfall); empty when met. */
	short( row: BuildingRow ): Items {

		return shortfall( row.cost, this.stock );

	}

	// the largest of each kind of resource on the island, found once for a land
	private sizes: { of: readonly Resource[]; most: Map<string, number> } | null = null;

	/** The size of the largest resource of a kind on the island (Resource `size`). */
	largest( kind: string ): number {

		const { list } = this.game.sim.resources;
		if ( this.sizes?.of !== list ) {

			const most = new Map<string, number>();
			for ( const r of list ) most.set( r.kind, Math.max( most.get( r.kind ) ?? 0, r.size ) );
			this.sizes = { of: list, most };

		}
		return this.sizes.most.get( kind ) ?? 1;

	}

	/** A building's name by the simulation's kind (the roster's row that places it). */
	readonly buildingName = ( kind: string ): string => this.roster.find( ( r ) => r.kind === kind )?.name ?? kind;

	/** What a building is for, in a few words, by the simulation's kind (its roster row's `use`). */
	readonly buildingUse = ( kind: string ): string => this.roster.find( ( r ) => r.kind === kind )?.use ?? '';

	/** An islander's name by id, the dead's included. */
	readonly personName = ( id: string ): string => this.game.sim.nameOf( id ) ?? id;

}
