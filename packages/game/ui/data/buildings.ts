import { localized, t } from '../i18n/i18n.ts';
import type { Catalogue } from '../i18n/i18n.ts';
import { buildingKind } from '../../sim/registry.ts';

// The build bar's roster: one placeholder row per building, in groups and small groups.
//
// The build bar's roster (docs/design/ui.md, Build bar: "The roster is data"): one row per building, in
// groups and small groups. Every row is a placeholder: the game's buildings are not settled, and
// the names, costs and hours are an example of scale. They cover every state the bar draws:
// buildable, not yet buildable (faint, unclickable), short of a material against the stock (朱),
// and without an icon (the 未绘 glyph). A row whose `kind` names one of the simulation's building kinds
// (sim/registry.ts BuildingDef; today the chest, the bed and the campfire, sim/content/) hands over to the placement
// in the scene when chosen, and its cost is the kind's materials, read from the rules; the others
// show what they would cost until the simulation knows them.
// A kind the player can place is a row here: where it stands in the bar and what it costs are the
// design's, so a kind without one has no default row.
//
// A new building is one more row here and its words in the catalogue (i18n/zh-CN.json `building`:
// name, use and search words, by the row's id; the type check fails on a row without them); a new
// group or small group is named by its rows (and a group here, for its icon and order), its name
// in the catalogue (`build.group`, `build.sub`). Costs name resources by id (data/resources.ts);
// hours are person-hours (one islander 3 h; two together about 1.5 h). The words follow the
// interface's language (i18n/i18n.ts `localized`).

type BuildingId = keyof Catalogue[ 'building' ];
type GroupId = keyof Catalogue[ 'build' ][ 'group' ];
type SubId = keyof Catalogue[ 'build' ][ 'sub' ];

export interface BuildGroup {
	id: GroupId;
	name: string;
	icon: string;
	/** the group of what was placed lately, nearest the mallet: its rows come from what the player placed */
	recent?: true;
}

export interface BuildingRow {
	id: string;
	name: string;
	/** its group's id (BUILD_GROUPS) */
	group: GroupId;
	/** its small group within the group ('' for none) and that small group's name */
	sub: SubId | '';
	subName: string;
	/** its icon (IconArt.ts); null: not drawn yet */
	icon: string | null;
	/** resource id to count */
	cost: Readonly<Record<string, number>>;
	/** person-hours of work */
	hours: number;
	/** what it is for */
	use: string;
	/** more words a search finds it by */
	words: readonly string[];
	/** false: not yet buildable (shown faint, not chosen) */
	buildable: boolean;
	/** the simulation's building kind it places (sim/registry.ts), when there is one */
	kind?: string;
}

const group = ( id: GroupId, icon: string, recent?: true ): BuildGroup => {

	const name = localized( () => t( `build.group.${ id }` ) );
	return { id, get name() { return name(); }, icon, ...( recent ? { recent } : {} ) };

};

/** the groups, in order from the magnifier to the mallet: the recent group stands nearest the mallet */
export const BUILD_GROUPS: readonly BuildGroup[] = [
	group( 'live', 'b_hut' ),
	group( 'food', 'satiety' ),
	group( 'water', 'drop' ),
	group( 'store', 'b_chest' ),
	group( 'work', 'b_carpentry' ),
	group( 'guard', 'b_windbreak' ),
	group( 'recent', 'recent', true ),
];

// (a cost given as a function is read when asked: a kind's materials, registered by the rules'
// content after this module loads)
const row = ( id: BuildingId, group: GroupId, sub: SubId | '', icon: string | null, cost: Record<string, number> | ( () => Readonly<Record<string, number>> ), hours: number, extra: Partial<BuildingRow> = {} ): BuildingRow => {

	const name = localized( () => t( `building.${ id }.name` ) ), subName = localized( () => sub ? t( `build.sub.${ sub }` ) : '' );
	// (a kind the rules know says its store's room in their own kilograms)
	const use = localized( () => t( `building.${ id }.use`, { kg: buildingKind( id )?.capacity ?? 0 } ) ), words = localized( () => t( `building.${ id }.words` ) );
	return {
		id, get name() { return name(); }, group, sub, get subName() { return subName(); }, icon, get cost() { return typeof cost === 'function' ? cost() : cost; }, hours,
		get use() { return use(); }, get words() { return words().split( ' ' ).filter( Boolean ); }, buildable: true, ...extra,
	};

};

export const BUILDINGS: readonly BuildingRow[] = [
	row( 'hut', 'live', 'home', 'b_hut', { log: 6, leaf: 8 }, 3 ),
	row( 'cabin', 'live', 'home', 'b_cabin', { log: 14 }, 6 ),
	row( 'stonehouse', 'live', 'home', 'b_stonehouse', { stone: 10, log: 4 }, 8 ),
	row( 'bed', 'live', 'home', 'b_bed', () => buildingKind( 'bed' )?.materials ?? {}, 3, { kind: 'bed' } ),
	row( 'campfire', 'live', 'fire', 'b_campfire', () => buildingKind( 'campfire' )?.materials ?? {}, 0.25, { kind: 'campfire' } ),
	row( 'rack', 'food', 'sea', 'b_rack', { log: 5 }, 1 ),
	row( 'net', 'food', 'sea', 'b_net', { log: 4, leaf: 6 }, 2 ),
	row( 'jetty', 'food', 'sea', 'b_jetty', { log: 12 }, 4 ),
	row( 'perch', 'food', 'sea', 'b_perch', { stone: 3 }, 1 ),
	row( 'pond', 'food', 'sea', 'b_pond', { stone: 8 }, 5 ),
	row( 'garden', 'food', 'land', 'b_garden', { log: 2 }, 2 ),
	row( 'orchard', 'food', 'land', 'b_orchard', { log: 3 }, 4 ),
	row( 'stove', 'food', 'stove', 'b_stove', { stone: 4 }, 2 ),
	row( 'smoke', 'food', 'stove', 'b_smoke', { log: 6, leaf: 4 }, 3 ),
	row( 'jar', 'water', '', 'b_jar', { stone: 4 }, 2 ),
	row( 'shed', 'water', '', 'b_shed', { log: 6, leaf: 6 }, 3 ),
	row( 'well', 'water', '', 'b_well', { stone: 12 }, 10 ),
	row( 'chest', 'store', '', 'b_chest', () => buildingKind( 'chest' )?.materials ?? {}, 1, { kind: 'chest' } ),
	row( 'granary', 'store', '', 'b_granary', { log: 10, leaf: 6 }, 5 ),
	row( 'woodpile', 'store', '', 'b_woodpile', { log: 1 }, 1 ),
	row( 'carpentry', 'work', '', 'b_carpentry', { log: 8 }, 4 ),
	row( 'mason', 'work', '', 'b_mason', { stone: 6, log: 2 }, 4 ),
	row( 'windbreak', 'guard', 'wind', 'b_windbreak', { log: 8, stone: 4 }, 3 ),
	row( 'stonewall', 'guard', 'wind', 'b_stonewall', { stone: 14 }, 6 ),
	row( 'fence', 'guard', 'wind', null, { culm: 6 }, 2 ),
	row( 'tower', 'guard', 'watch', 'b_tower', { log: 10 }, 6, { buildable: false } ),
	row( 'lighthouse', 'guard', 'watch', 'b_lighthouse', { stone: 16, log: 6 }, 12, { buildable: false } ),
];

/** The roster with each row repeated `times` times in its small group (the debug panel's "many"
 * rows: the bar at a few times today's size), the copies numbered from 2 (`build.copy`). */
export function rosterTimes( times: number ): BuildingRow[] {

	if ( times <= 1 ) return [ ...BUILDINGS ];
	const out: BuildingRow[] = [];
	for ( const r of BUILDINGS ) for ( let k = 0; k < times; k ++ ) {

		// copies sit beside their row (its words, read through it); only the original keeps the
		// simulation's kind
		out.push( k === 0 ? r : {
			id: `${ r.id }_${ k }`, get name() { return t( 'build.copy', { name: r.name, n: k + 1 } ); }, group: r.group, sub: r.sub, get subName() { return r.subName; },
			icon: r.icon, cost: r.cost, hours: r.hours, get use() { return r.use; }, get words() { return r.words; }, buildable: r.buildable,
		} );

	}
	return out;

}
