// The player's graphics options: a settings menu's choices, each mapped onto a layer's quality table.
//
// The presets are the quality tiers (QualityTiers.ts). Each option has a few choices, and each
// choice sets fields of the tier's profile. The rows of a layer's table are the presets: a preset is, of
// every option it sets, the choice its row holds.
//
// Each layer declares its part of the quality as a `QualityLayer`, beside its own code (Picture.ts is
// the one there is). An app merges the layers it builds (`createGraphics`), and every function of the
// menu is a member of the merged model.
//
// The app stores the player's choices as a record. `graphicsProfile` turns it into the settings to
// draw with: its base tier's row with the player's own choices over it. A stored record that is not
// exactly of this version's shape (another version, an unknown option or choice, a missing one) reads
// as nothing: the app drops it.
//
// A preset sets the options marked `preset`. The rest are the player's own: the display's (the
// resolution, the frame rate), which belong to the player's screen. Choosing a preset leaves them as they
// are, and changing one leaves the preset's name.
//
// tools/render/verify-graphics-options.mjs checks the merged model. This module imports the tiers' names
// only, so plain node reads it.
import { QUALITY_TIERS, isQualityTier, type QualityTier } from './QualityTiers.ts';

/** A layer's profile per tier. */
export type QualityTable<P> = Readonly<Record<QualityTier, Readonly<P>>>;

/** Where the menu shows an option: the display page, or a section of the graphics page. */
export type GraphicsGroup = 'display' | 'image';

/** The resolution option's heights in device pixels (720p to 4K); a height at or above the display's
 * own renders natively, so the menu offers only those below it besides native. */
export const RESOLUTION_ROWS: readonly number[] = [ 720, 900, 1080, 1440, 1800, 2160 ];

export interface GraphicsChoice {
	readonly id: string;
	/** the profile's fields this choice sets */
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
export interface QualityLayer<P extends object = object> {
	readonly name: string;
	readonly table: QualityTable<P>;
	readonly options: readonly GraphicsOption[];
}

export function choices( field: string, list: ReadonlyArray<readonly [ string, unknown ]> ): GraphicsChoice[] {

	return list.map( ( [ id, value ] ) => ( { id, values: { [ field ]: value } } ) );

}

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
export const GRAPHICS_VERSION = 11;

// a profile made of the layers' profiles: each layer's profile type, intersected
type ProfileOf<L> = L extends QualityLayer<infer P> ? P : never;
type Intersection<U> = ( U extends unknown ? ( u: U ) => void : never ) extends ( i: infer I ) => void ? I : never;
export type MergedProfile<L extends readonly QualityLayer[]> = Intersection<ProfileOf<L[ number ]>> & object;

/** The layers an app builds, merged. */
export interface GraphicsModel<P extends object = object> {
	readonly table: QualityTable<P>;
	readonly options: readonly GraphicsOption[];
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
	/** What to draw with: the record's base tier with the player's own choices over it. */
	graphicsProfile( record: GraphicsRecord ): P;
}

/** Throws when two layers declare the same field or option, naming both. */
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

	}
	const table = Object.fromEntries( QUALITY_TIERS.map( ( tier ) => [ tier, Object.assign( {}, ...layers.map( ( l ) => l.table[ tier ] ) ) ] ) ) as QualityTable<P>;
	const options = layers.flatMap( ( l ) => l.options );

	const findOption = ( id: string ) => options.find( ( o ) => o.id === id );
	const tierChoice = ( option: GraphicsOption, tier: QualityTier ): string => {

		const row = table[ tier ] as Record<string, unknown>;
		const matches = option.choices.filter( ( c ) => option.fields.every( ( f ) => c.values[ f ] === row[ f ] ) );
		return ( matches.find( ( c ) => c.id === tier ) ?? matches[ 0 ] )?.id ?? option.choices[ 0 ].id;

	};
	const presetChoices = ( tier: QualityTier ) => Object.fromEntries( options.map( ( o ) => [ o.id, tierChoice( o, tier ) ] ) );
	return {
		table, options, findOption, tierChoice, presetChoices,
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
		graphicsProfile: ( record ) => Object.assign( {}, table[ record.base ], ...options.map( ( o ) => o.choices.find( ( c ) => c.id === record.options[ o.id ] )!.values ) ) as P,
	};

}
