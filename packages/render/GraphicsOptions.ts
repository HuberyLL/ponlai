// The player's graphics options: a settings menu's choices, each mapped onto a layer's quality table.
//
// The presets are the quality tiers (QualityTiers.ts). Each option has a few choices, and each
// choice sets fields of the tier's profile by their paths, the same paths `?tier.<path>` overrides.
// As a game's menu does, every option a preset sets has one choice per tier, named by it (`levels`:
// low, medium, high, ultra), whose fields are that tier's row of its layer's table: a preset is the
// same level of every such option, and the values have one home, the table. An option that was a
// switch has four levels too, low's off, and an option may set several fields that make one thing.
// What is not the profile's (the controls, the interface, the brightness) is the
// app's own.
//
// Each layer declares its part of the quality as a `QualityLayer`, beside its own code. An app
// merges the layers it builds (`createGraphics`), and every function of the menu is a member of the
// merged model.
//
// `resolveGraphics` turns a stored choice into the tier to build and the `tier.*` overrides that
// carry the player's own choices (the options that differ from its base tier's row); the app
// installs them with the URL's settings, so every module reads them
// through its layer's profile as it reads an A/B override, and an override in the URL, given after
// them, wins. A stored record that is not exactly of this version's shape (another version, an
// unknown option or choice, a missing one) resolves to nothing: the app drops it. A layer's profile
// skips the overrides of other layers' fields, so the entry checks that every override names some
// layer's field (`unknownOverrides`).
//
// - Every option and every preset changes on a running page, through the frame's setters (the
//   resolution, the pacer) and the runtime parts each layer registers (QualityParts.ts), and
//   draws what a fresh load with the choice draws. A preset also sets the tier's settings no option
//   names (the temporal rest's sequence), all runtime ones (`changedSettings`); the tiers share
//   every load setting.
// - A preset names the options marked `preset`. The rest are the player's own and are not: the
//   display page's (the resolution, the dynamic resolution, the frame-rate cap), which belong to
//   the player's screen, and the tastes (the sharpening, the lens's effects). Choosing a preset
//   leaves them as they are, and changing one leaves the preset's name.
//
// - tools/render/verify-graphics-options.mjs checks the merged model: every path exists in the
//   profile, every tier row is one choice of every option, every option sets runtime settings only,
//   and no two layers declare one name.
//
// This module imports the tiers' names and the settings' reader only, so the CPU-only tools read it
// under plain node. The tables are Picture.ts (what the player's interface offers) and Quality.ts with
// assemble/PipelineGraphics.ts (the frame graph's).
import { QUALITY_TIERS, isQualityTier, type QualityTier } from './QualityTiers.ts';
import { settings } from './Settings.ts';

/** A layer's profile per tier. */
export type QualityTable<P> = Readonly<Record<QualityTier, Readonly<P>>>;

/** A layer's runtime parts: each part of the scene that applies runtime settings, by name, with the
 * paths of the settings it applies, in the order the parts apply. The stage that builds a part
 * registers its function (QualityParts.ts). */
export type RuntimeParts = Readonly<Record<string, readonly string[]>>;

/** Where the menu shows an option: the display page, or a section of the graphics page. */
export type GraphicsGroup = 'display' | 'image' | 'shadows' | 'lighting' | 'world' | 'effects';

/** The resolution option's heights in device pixels (720p to 4K); a height at or above the display's
 * own renders natively, so the menu offers only those below it besides native. */
export const RESOLUTION_ROWS: readonly number[] = [ 720, 900, 1080, 1440, 1800, 2160 ];

export interface GraphicsChoice {
	readonly id: string;
	/** the profile's fields this choice sets, by path (a levelled option's come from its tier's row) */
	readonly values: Readonly<Record<string, unknown>>;
}

export interface GraphicsOption {
	readonly id: string;
	readonly group: GraphicsGroup;
	readonly fields: readonly string[];
	readonly choices: readonly GraphicsChoice[];
	/**
	 * whether a preset sets the option: a choice of it that is no tier's (the ultra performance
	 * upscale) then makes the record custom
	 */
	readonly preset: boolean;
}

/** See the header. */
export interface QualityLayer<P extends object = object, Parts extends RuntimeParts = RuntimeParts> {
	readonly name: string;
	readonly table: QualityTable<P>;
	/** its runtime parts, in the order they apply (their functions: QualityParts.ts) */
	readonly parts: Parts;
	/** its runtime settings that no part applies, each with who reads it */
	readonly read: Readonly<Record<string, string>>;
	readonly options: readonly GraphicsOption[];
}

/**
 * A layer's profile at a tier with `tier.<setting path>=<value>` overrides over it, for A/B
 * captures of one setting (`tier.post.hazeGrid.width=128`, `tier.water.mirrorScale=0.75`) and for
 * the player's graphics options, applied in order, so a later one wins. An override whose first
 * name is not a field of this table is another layer's and is skipped (`unknownOverrides`
 * checks those); one that names a field of this table must name an existing
 * setting under it. Numbers, booleans and comma lists are parsed, and a value that opens with `{`
 * or `[` is JSON that replaces the whole setting (`tier.cloudView={"render":0.5}`).
 */
export function profileOf<P extends object>( table: QualityTable<P>, tier: QualityTier, overrides: ReadonlyArray<readonly [ string, string ]> ): P {

	// a JSON copy, not structuredClone: that keeps the table's shared objects shared (the tiers'
	// `taa` copies share TAA's nested arrays), so an override of one setting would change its siblings too
	const profile = JSON.parse( JSON.stringify( table[ tier ] ) ) as P;
	for ( const [ key, raw ] of overrides ) {

		const path = key.slice( 5 ).split( '.' );
		if ( ! ( path[ 0 ] in profile ) ) continue;
		let node = profile as unknown as Record<string, unknown>;
		for ( const name of path.slice( 0, - 1 ) ) node = node?.[ name ] as Record<string, unknown>;
		const last = path[ path.length - 1 ];
		if ( ! node || typeof node !== 'object' || ! ( last in node ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
		const parse = ( v: string ): unknown => v === 'true' ? true : v === 'false' ? false : v !== '' && Number.isFinite( Number( v ) ) ? Number( v ) : v;
		if ( raw.startsWith( '{' ) || raw.startsWith( '[' ) ) node[ last ] = JSON.parse( raw ) as unknown;
		else node[ last ] = Array.isArray( node[ last ] ) ? raw.split( ',' ).map( parse ) : parse( raw );

	}
	return profile;

}

/** Undefined where the path (`water.mirrorScale`) names no field. */
export function profileAt( profile: object, path: string ): unknown {

	let node: unknown = profile;
	for ( const name of path.split( '.' ) ) {

		if ( node === null || typeof node !== 'object' || ! ( name in node ) ) return undefined;
		node = ( node as Record<string, unknown> )[ name ];

	}
	return node;

}

/** One choice per tier, named by it: its row of `table` at the fields. */
export function levels<P extends object>( table: QualityTable<P>, fields: readonly string[] ): GraphicsChoice[] {

	return QUALITY_TIERS.map( ( tier ) => ( { id: tier, values: Object.fromEntries( fields.map( ( f ) => [ f, profileAt( table[ tier ], f ) ] ) ) } ) );

}

export function choices( field: string, list: ReadonlyArray<readonly [ string, unknown ]> ): GraphicsChoice[] {

	return list.map( ( [ id, value ] ) => ( { id, values: { [ field ]: value } } ) );

}

export const on = ( field: string ): GraphicsChoice[] => choices( field, [ [ 'off', false ], [ 'on', true ] ] );

export function option( id: string, group: GraphicsGroup, fields: readonly string[], list: GraphicsChoice[], { preset }: { preset: boolean } ): GraphicsOption {

	return { id, group, fields, choices: list, preset };

}

export type GraphicsPreset = QualityTier | 'custom';

/** What the app stores for the player. */
export interface GraphicsRecord {
	v: number;
	preset: GraphicsPreset;
	/** the tier a custom preset starts from and builds (a named preset's own tier) */
	base: QualityTier;
	options: Record<string, string>;
}

/** bumped when the options or their choices change, so a stored record of another shape is dropped */
export const GRAPHICS_VERSION = 10;

/** A setting's value as a `tier.<path>` override takes it (`profileOf`). */
export function overrideValue( value: unknown ): string {

	return value !== null && typeof value === 'object' ? JSON.stringify( value ) : String( value );

}

// a profile made of the layers' profiles: each layer's profile type, intersected
type ProfileOf<L> = L extends QualityLayer<infer P, RuntimeParts> ? P : never;
type Intersection<U> = ( U extends unknown ? ( u: U ) => void : never ) extends ( i: infer I ) => void ? I : never;
export type MergedProfile<L extends readonly QualityLayer[]> = Intersection<ProfileOf<L[ number ]>> & object;

/** The layers an app builds, merged. */
export interface GraphicsModel<P extends object = object> {
	readonly layers: readonly QualityLayer[];
	readonly table: QualityTable<P>;
	/** the settings that change on a running page */
	readonly runtimeSettings: readonly string[];
	readonly options: readonly GraphicsOption[];
	/** Every layer's profile at a tier with `tier.*` overrides over it (the installed ones by
	 * default), merged. Throws a RangeError on an override that names no layer's setting. */
	profile( tier: QualityTier, overrides?: ReadonlyArray<readonly [ string, string ]> ): P;
	unknownOverrides( overrides: ReadonlyArray<readonly [ string, string ]> ): string[];
	findOption( id: string ): GraphicsOption | undefined;
	/** The choice of `option` a tier's row holds (its own level first). */
	tierChoice( option: GraphicsOption, tier: QualityTier ): string;
	presetChoices( tier: QualityTier ): Record<string, string>;
	/** A fresh record for a named preset. */
	presetRecord( tier: QualityTier ): GraphicsRecord;
	/** The options outside the presets keep their choices. */
	withPreset( record: GraphicsRecord, tier: QualityTier ): GraphicsRecord;
	/** The record with one option changed: it becomes custom unless every preset option's choice is
	 * again its base's (or another tier's, which it then names). */
	withChoice( record: GraphicsRecord, id: string, choice: string ): GraphicsRecord;
	/** A stored value as a record of this version, or null when it is not exactly one. */
	readGraphicsRecord( value: unknown ): GraphicsRecord | null;
	/** What a record builds: its tier and the overrides of the choices that differ from its row
	 * (`tier.<path>`, value). */
	resolveGraphics( record: GraphicsRecord ): { tier: QualityTier; overrides: Array<[ string, string ]> };
	/**
	 * The profile a fresh load with the record builds, without the URL's own `tier.*` overrides.
	 */
	graphicsProfile( record: GraphicsRecord ): P;
	/** The runtime settings whose values differ between two profiles: what a change from `a` to `b`
	 * applies on a running page. */
	changedSettings( a: Readonly<P>, b: Readonly<P> ): string[];
	choiceValues( id: string, choice: string ): Readonly<Record<string, unknown>>;
}

const same = ( a: unknown, b: unknown ): boolean => JSON.stringify( a ) === JSON.stringify( b );

/** Throws when two layers declare the same field, option or runtime part, naming both. */
export function createGraphics<const L extends readonly QualityLayer[]>( layers: L ): GraphicsModel<MergedProfile<L>> {

	type P = MergedProfile<L>;
	const owner = new Map<string, string>();
	const claim = ( kind: string, name: string, layer: QualityLayer ) => {

		const key = `${ kind } ${ name }`, other = owner.get( key );
		if ( other !== undefined ) throw new Error( `createGraphics: the ${ other } and ${ layer.name } layers both declare the ${ kind } ${ name }` );
		owner.set( key, layer.name );

	};
	for ( const layer of layers ) {

		for ( const field of Object.keys( layer.table.high ) ) claim( 'field', field, layer );
		for ( const o of layer.options ) claim( 'option', o.id, layer );
		for ( const part of Object.keys( layer.parts ) ) claim( 'part', part, layer );

	}
	const fields = new Set( layers.flatMap( ( l ) => Object.keys( l.table.high ) ) );
	const table = Object.fromEntries( QUALITY_TIERS.map( ( tier ) => [ tier, Object.assign( {}, ...layers.map( ( l ) => l.table[ tier ] ) ) ] ) ) as QualityTable<P>;
	const runtimeSettings = layers.flatMap( ( l ) => [ ...Object.values( l.parts ).flat(), ...Object.keys( l.read ) ] );
	const options = layers.flatMap( ( l ) => l.options );

	const unknownOverrides = ( overrides: ReadonlyArray<readonly [ string, string ]> ): string[] => overrides.map( ( [ key ] ) => key ).filter( ( key ) => ! fields.has( key.slice( 5 ).split( '.' )[ 0 ] ) );
	const profile = ( tier: QualityTier, overrides: ReadonlyArray<readonly [ string, string ]> = settings.prefixed( 'tier.' ) ): P => {

		for ( const key of unknownOverrides( overrides ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
		return Object.assign( {}, ...layers.map( ( l ) => profileOf( l.table, tier, overrides ) ) ) as P;

	};
	const findOption = ( id: string ) => options.find( ( o ) => o.id === id );
	const tierChoice = ( option: GraphicsOption, tier: QualityTier ): string => {

		const row = table[ tier ];
		const matches = option.choices.filter( ( c ) => option.fields.every( ( f ) => same( c.values[ f ], profileAt( row, f ) ) ) );
		return ( matches.find( ( c ) => c.id === tier ) ?? matches[ 0 ] )?.id ?? option.choices[ 0 ].id;

	};
	const presetChoices = ( tier: QualityTier ) => Object.fromEntries( options.map( ( o ) => [ o.id, tierChoice( o, tier ) ] ) );
	const resolveGraphics = ( record: GraphicsRecord ) => {

		const row = table[ record.base ];
		const overrides: Array<[ string, string ]> = [];
		for ( const o of options ) {

			const choice = o.choices.find( ( c ) => c.id === record.options[ o.id ] )!;
			for ( const f of o.fields ) if ( ! same( choice.values[ f ], profileAt( row, f ) ) ) overrides.push( [ `tier.${ f }`, overrideValue( choice.values[ f ] ) ] );

		}
		return { tier: record.base, overrides };

	};

	return {
		layers, table, runtimeSettings, options, profile, unknownOverrides, findOption, tierChoice, presetChoices, resolveGraphics,
		presetRecord: ( tier ) => ( { v: GRAPHICS_VERSION, preset: tier, base: tier, options: presetChoices( tier ) } ),
		withPreset( record, tier ) {

			const own = options.filter( ( o ) => ! o.preset ).map( ( o ) => [ o.id, record.options[ o.id ] ] );
			return { v: GRAPHICS_VERSION, preset: tier, base: tier, options: { ...presetChoices( tier ), ...Object.fromEntries( own ) } };

		},
		withChoice( record, id, choice ) {

			const chosen = { ...record.options, [ id ]: choice };
			const named = [ record.base, ...QUALITY_TIERS ].find( ( tier ) => options.every( ( o ) => ! o.preset || chosen[ o.id ] === tierChoice( o, tier ) ) );
			return named ? { v: GRAPHICS_VERSION, preset: named, base: named, options: chosen } : { v: GRAPHICS_VERSION, preset: 'custom', base: record.base, options: chosen };

		},
		readGraphicsRecord( value ) {

			if ( value === null || typeof value !== 'object' ) return null;
			const r = value as Partial<GraphicsRecord>;
			if ( r.v !== GRAPHICS_VERSION || ! isQualityTier( r.base ) || ! ( r.preset === 'custom' || isQualityTier( r.preset ) ) ) return null;
			if ( r.preset !== 'custom' && r.preset !== r.base ) return null;
			const stored = r.options;
			if ( ! stored || typeof stored !== 'object' ) return null;
			if ( Object.keys( stored ).length !== options.length ) return null;
			for ( const o of options ) if ( ! o.choices.some( ( c ) => c.id === ( stored as Record<string, unknown> )[ o.id ] ) ) return null;
			return { v: r.v, preset: r.preset, base: r.base, options: { ...stored } };

		},
		graphicsProfile( record ) {

			const { tier, overrides } = resolveGraphics( record );
			return profile( tier, overrides );

		},
		changedSettings: ( a, b ) => runtimeSettings.filter( ( path ) => ! same( profileAt( a, path ), profileAt( b, path ) ) ),
		choiceValues: ( id, choice ) => findOption( id )?.choices.find( ( c ) => c.id === choice )?.values ?? {},
	};

}
