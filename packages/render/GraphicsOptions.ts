// The player's graphics options: a settings menu's choices, each mapped onto a layer's quality table.
//
// The options a game's graphics menu offers (the presets are the quality tiers, QualityTiers.ts):
// each option has a few choices, and each choice sets fields of the tier's profile by their paths,
// the same paths `?tier.<path>` overrides. As a game's menu does, every option a preset sets has
// one choice per tier, named by it (`levels`: low, medium, high, ultra), whose fields are that
// tier's row of its layer's table: a preset is the same level of every such option, and the values
// have one home, the table. An option that was a switch has four levels too, low's off. The menu
// shows what a game's does, the sea's reflections and the haze among them even where a level saves
// little, and an option may set several fields that make one thing (the clouds' view, dome, march
// and shadow; the sky's light and its cadences). What is not the profile's (the controls, the
// interface, the brightness) is the game's (packages/game/settings/PlayerSettings.ts).
//
// Each layer declares its part of the quality as a `QualityLayer`, beside its own code, as it
// declares its URL options (Settings.ts): its table, its runtime parts and reads (Quality.ts
// `RUNTIME_PARTS`), and its options. The render pipeline's is `RENDER_GRAPHICS`, here; the island's
// is its own. An app merges the layers it builds (`createGraphics`), and every function of the menu
// is a member of the merged model: the merged table, runtime settings and options (layer by layer;
// the menu shows them by group). Two layers that declare the same field, option or part make
// `createGraphics` throw, naming both.
//
// `resolveGraphics` turns a stored choice into the tier to build and the `tier.*` overrides that
// carry the player's own choices (the options that differ from its base tier's row); the app
// installs them with the URL's settings (app/GraphicsSettings.ts), so every module reads them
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
//   display page's (the resolution, the dynamic resolution, the frame-rate cap), which belong to the
//   player's screen, and the tastes (the sharpening, the lens's effects). Choosing a preset leaves
//   them as they are, and changing one leaves the preset's name. A choice of a preset option that is
//   no tier's (the ultra performance upscale) makes the record custom.
// - An option's lower level may draw with a cheaper method, not only fewer samples (Quality.ts).
// - tools/render/verify-graphics-options.mjs checks the merged model: every path exists in the
//   profile, every tier row is one choice of every option, every option sets runtime settings only,
//   and no two layers declare one name.
//
// This module imports types, the table and the settings' reader only, so the CPU-only tools read it
// under plain node.
import { QUALITY, RUNTIME_PARTS, RUNTIME_READ, profileOf, type QualityProfile, type QualityTable, type RuntimeParts } from './Quality.ts';
import { QUALITY_TIERS, isQualityTier, type QualityTier } from './QualityTiers.ts';
import { settings } from './Settings.ts';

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
	/** the profile's fields the option sets, by path (all runtime settings: its layer's runtime parts
	 * and reads) */
	readonly fields: readonly string[];
	readonly choices: readonly GraphicsChoice[];
	/** whether a preset names the option's choice: a preset sets it to its tier's, and a choice of it
	 * that is no preset's makes the record custom; an option outside the presets (the display's)
	 * keeps its choice under any preset and never changes the preset's name */
	readonly preset: boolean;
}

/** A layer's part of the quality: what it declares beside its code, and an app merges
 * (`createGraphics`). */
export interface QualityLayer<P extends object = object, Parts extends RuntimeParts = RuntimeParts> {
	/** the layer's name, for the errors that name it */
	readonly name: string;
	/** its profile's row per tier */
	readonly table: QualityTable<P>;
	/** its runtime parts, in the order they apply (their functions: QualityParts.ts) */
	readonly parts: Parts;
	/** its runtime settings no part applies, each with who reads it */
	readonly read: Readonly<Record<string, string>>;
	/** its options, in the menu's order within each group */
	readonly options: readonly GraphicsOption[];
}

/** The profile's value at a path (`water.mirrorScale`), or undefined where the path names none. */
export function profileAt( profile: object, path: string ): unknown {

	let node: unknown = profile;
	for ( const name of path.split( '.' ) ) {

		if ( node === null || typeof node !== 'object' || ! ( name in node ) ) return undefined;
		node = ( node as Record<string, unknown> )[ name ];

	}
	return node;

}

/** A levelled option's choices: one per tier, named by it, each its tier's row of `table` at the fields. */
export function levels<P extends object>( table: QualityTable<P>, fields: readonly string[] ): GraphicsChoice[] {

	return QUALITY_TIERS.map( ( tier ) => ( { id: tier, values: Object.fromEntries( fields.map( ( f ) => [ f, profileAt( table[ tier ], f ) ] ) ) } ) );

}

/** An option's choices of one field, by id and value. */
export function choices( field: string, list: ReadonlyArray<readonly [ string, unknown ]> ): GraphicsChoice[] {

	return list.map( ( [ id, value ] ) => ( { id, values: { [ field ]: value } } ) );

}

/** A switch's choices: off and on. */
export const on = ( field: string ): GraphicsChoice[] => choices( field, [ [ 'off', false ], [ 'on', true ] ] );

export function option( id: string, group: GraphicsGroup, fields: readonly string[], list: GraphicsChoice[], { preset }: { preset: boolean } ): GraphicsOption {

	return { id, group, fields, choices: list, preset };

}

const CLOUDS = [ 'cloudView', 'cloudDome', 'cloudMarch', 'cloudShadowRows' ];
const WATER = [ 'refractedSun', 'swimmerShadows' ];
const MIRROR = [ 'water.mirrorScale', 'water.mirrorContent' ];
const GI = [ 'environmentSource', 'skyUpdateInterval', 'environmentEvery' ];

/** The render pipeline's options, in the menu's order; an option's choices from the least to the most. */
const RENDER_OPTIONS: readonly GraphicsOption[] = [
	// the output's height in device pixels, its width the view's aspect (a PC game's list of
	// resolutions; the menu offers those below the display's own, RESOLUTION_ROWS); native: the
	// display's own
	option( 'resolution', 'display', [ 'render.dynamic.rows' ], choices( 'render.dynamic.rows', [ ...RESOLUTION_ROWS.map( ( r ) => [ String( r ), r ] as const ), [ 'native', 0 ] ] ), { preset: false } ),
	option( 'dynamic', 'display', [ 'render.dynamic.pinned' ], choices( 'render.dynamic.pinned', [ [ 'off', true ], [ 'on', false ] ] ), { preset: false } ),
	// the pacer's rate: auto, the tier's (`frameRate`, with its fallback), or every n-th refresh of the
	// player's display, so each choice is a rate the display holds evenly (a menu offers those at 30 fps
	// or above, FramePacer `choices()`, and names each by its rate: 120, 60, 40 and 30 at 120 Hz)
	option( 'frameRate', 'display', [ 'frameDivisor' ], choices( 'frameDivisor', [ [ 'auto', 0 ], [ '1', 1 ], [ '2', 2 ], [ '3', 3 ], [ '4', 4 ] ] ), { preset: false } ),
	// (no anti-aliasing option: the game runs its TAA, the tier's `aa`)
	// the resolution over the render per axis, the upscalers' ratios (FSR's and DLSS's): the presets
	// take native to performance; ultra performance is the player's own
	option( 'upscale', 'image', [ 'render.dynamic.upscale' ], choices( 'render.dynamic.upscale', [ [ 'native', 1 ], [ 'quality', 1.5 ], [ 'balanced', 1.7 ], [ 'performance', 2 ], [ 'ultraPerformance', 3 ] ] ), { preset: true } ),
	// a taste, as a game's sharpening slider is: no preset sets it
	option( 'sharpening', 'image', [ 'sharpening' ], choices( 'sharpening', [ [ 'off', 0 ], [ 'low', 0.5 ], [ 'medium', 1 ], [ 'high', 1.75 ] ] ), { preset: false } ),
	option( 'filtering', 'image', [ 'textureFiltering' ], levels( QUALITY, [ 'textureFiltering' ] ), { preset: true } ),
	// which of the materials' costly parts are drawn (the stone's and soil's tiles, the ground's
	// marched shade)
	option( 'materials', 'image', [ 'materialQuality' ], levels( QUALITY, [ 'materialQuality' ] ), { preset: true } ),
	option( 'shadowMap', 'shadows', [ 'sunShadowMap' ], levels( QUALITY, [ 'sunShadowMap' ] ), { preset: true } ),
	// the meadow's screen-space shadows; without them the ambient occlusion is off too (it reads their prepass)
	option( 'meadowShadows', 'shadows', [ 'meadowShadows' ], levels( QUALITY, [ 'meadowShadows' ] ), { preset: true } ),
	// those shadows over the whole scene: at a culm's foot, in a rock's seams
	option( 'contactShadows', 'shadows', [ 'contactShadows' ], levels( QUALITY, [ 'contactShadows' ] ), { preset: true } ),
	// the sun's soft shadow's samples: its penumbra's grain, not its width
	option( 'shadowFilter', 'shadows', [ 'shadowFilter' ], levels( QUALITY, [ 'shadowFilter' ] ), { preset: true } ),
	// the shadows of what moves (the birds, the crabs, the islanders): their map's size, low's none
	option( 'movingShadows', 'shadows', [ 'movingShadowMap' ], levels( QUALITY, [ 'movingShadowMap' ] ), { preset: true } ),
	// off, then its steps
	option( 'ao', 'lighting', [ 'ao', 'aoSteps' ], levels( QUALITY, [ 'ao', 'aoSteps' ] ), { preset: true } ),
	// the sky's light as the scene takes it: the environment's source, how often the sky is baked
	// again and the environment filtered from it (a bake's cost comes in one frame every interval)
	option( 'globalIllumination', 'lighting', GI, levels( QUALITY, GI ), { preset: true } ),
	// (with the share of the clouds' shadow map refreshed a frame)
	option( 'clouds', 'lighting', CLOUDS, levels( QUALITY, CLOUDS ), { preset: true } ),
	option( 'haze', 'lighting', [ 'post.hazeGrid' ], levels( QUALITY, [ 'post.hazeGrid' ] ), { preset: true } ),
	// the sun's shafts through the haze: its shadow's samples per cell of its grid
	option( 'volumetricLight', 'lighting', [ 'hazeShadowSamples' ], levels( QUALITY, [ 'hazeShadowSamples' ] ), { preset: true } ),
	// the distance at which the plants take their far level and thin out, the meadow's thinning too
	option( 'detail', 'world', [ 'detailDistance' ], levels( QUALITY, [ 'detailDistance' ] ), { preset: true } ),
	// the water's own work: how often the sun's map under the water is drawn again as the sun turns,
	// and whether what swims casts its shadow on the floor (low's none)
	option( 'water', 'world', WATER, levels( QUALITY, WATER ), { preset: true } ),
	// (what the sea's mirror draws, and its size over the render's, per axis; low's none, the sky alone)
	option( 'reflections', 'world', MIRROR, levels( QUALITY, MIRROR ), { preset: true } ),
	// the lens's effects are a taste: no preset sets them
	option( 'bloom', 'effects', [ 'effects.bloom' ], on( 'effects.bloom' ), { preset: false } ),
	option( 'flare', 'effects', [ 'effects.flare' ], on( 'effects.flare' ), { preset: false } ),
	option( 'vignette', 'effects', [ 'effects.vignette' ], on( 'effects.vignette' ), { preset: false } ),
	// the lens's optional effects (post/LensEffects.ts), off by default: a taste too
	option( 'depthOfField', 'effects', [ 'effects.depthOfField' ], choices( 'effects.depthOfField', [ [ 'off', 0 ], [ 'on', 1 ], [ 'high', 2 ] ] ), { preset: false } ),
	// (under the temporal anti-aliasing only: it reads the velocity)
	option( 'motionBlur', 'effects', [ 'effects.motionBlur' ], choices( 'effects.motionBlur', [ [ 'off', 0 ], [ 'low', 1 ], [ 'high', 2 ] ] ), { preset: false } ),
	option( 'filmGrain', 'effects', [ 'effects.filmGrain' ], choices( 'effects.filmGrain', [ [ 'off', 0 ], [ 'low', 1 ], [ 'medium', 2 ], [ 'high', 3 ] ] ), { preset: false } ),
	option( 'chromaticAberration', 'effects', [ 'effects.chromaticAberration' ], on( 'effects.chromaticAberration' ), { preset: false } ),
];

/** The render pipeline's part of the quality: its table, runtime parts and reads, and options. */
export const RENDER_GRAPHICS: QualityLayer<QualityProfile, typeof RUNTIME_PARTS> = { name: 'render', table: QUALITY, parts: RUNTIME_PARTS, read: RUNTIME_READ, options: RENDER_OPTIONS };

export type GraphicsPreset = QualityTier | 'custom';

/** What the app stores for the player (one key, app/GraphicsSettings.ts). */
export interface GraphicsRecord {
	v: number;
	preset: GraphicsPreset;
	/** the tier a custom preset starts from and builds (a named preset's own tier) */
	base: QualityTier;
	/** every option's choice */
	options: Record<string, string>;
}

/** bumped when the options or their choices change, so a stored record of another shape is dropped */
export const GRAPHICS_VERSION = 9;

/** A setting's value as a `tier.<path>` override takes it (Quality.ts `profileOf`). */
export function overrideValue( value: unknown ): string {

	return value !== null && typeof value === 'object' ? JSON.stringify( value ) : String( value );

}

// a profile made of the layers' profiles: each layer's profile type, intersected
type ProfileOf<L> = L extends QualityLayer<infer P, RuntimeParts> ? P : never;
type Intersection<U> = ( U extends unknown ? ( u: U ) => void : never ) extends ( i: infer I ) => void ? I : never;
/** The profile of merged layers: every layer's fields. */
export type MergedProfile<L extends readonly QualityLayer[]> = Intersection<ProfileOf<L[ number ]>> & object;

/** The layers an app builds, merged: the menu's model. */
export interface GraphicsModel<P extends object = object> {
	readonly layers: readonly QualityLayer[];
	/** every layer's row per tier, merged */
	readonly table: QualityTable<P>;
	/** the settings that change on a running page: every layer's parts' and reads', layer by layer */
	readonly runtimeSettings: readonly string[];
	/** every layer's options, layer by layer (the menu shows them by group) */
	readonly options: readonly GraphicsOption[];
	/** Every layer's profile at a tier with `tier.*` overrides over it (the installed ones by
	 * default), merged. Throws a RangeError on an override that names no layer's setting. */
	profile( tier: QualityTier, overrides?: ReadonlyArray<readonly [ string, string ]> ): P;
	/** The overrides (`tier.<path>`) whose first name is no layer's field. */
	unknownOverrides( overrides: ReadonlyArray<readonly [ string, string ]> ): string[];
	findOption( id: string ): GraphicsOption | undefined;
	/** The choice of `option` a tier's row holds (its own level first). */
	tierChoice( option: GraphicsOption, tier: QualityTier ): string;
	/** Every option's choice under a tier. */
	presetChoices( tier: QualityTier ): Record<string, string>;
	/** A record for a named preset (its tier's choices). */
	presetRecord( tier: QualityTier ): GraphicsRecord;
	/** The record with another preset: its tier's choices, the choices of the options outside the
	 * presets as they were. */
	withPreset( record: GraphicsRecord, tier: QualityTier ): GraphicsRecord;
	/** The record with one option changed: it becomes custom unless every preset option's choice is
	 * again its base's (or another tier's, which it then names). */
	withChoice( record: GraphicsRecord, id: string, choice: string ): GraphicsRecord;
	/** A stored value as a record of this version, or null when it is not exactly one. */
	readGraphicsRecord( value: unknown ): GraphicsRecord | null;
	/** What a record builds: its tier and the overrides of the choices that differ from its row
	 * (`tier.<path>`, value). */
	resolveGraphics( record: GraphicsRecord ): { tier: QualityTier; overrides: Array<[ string, string ]> };
	/** The profile a record builds: its tier's row with its choices, as a fresh load with it builds it
	 * (without the URL's own `tier.*` overrides). */
	graphicsProfile( record: GraphicsRecord ): P;
	/** The runtime settings whose values differ between two profiles: what a change from `a` to `b`
	 * applies on a running page. */
	changedSettings( a: Readonly<P>, b: Readonly<P> ): string[];
	/** The profile's fields a choice sets. */
	choiceValues( id: string, choice: string ): Readonly<Record<string, unknown>>;
}

const same = ( a: unknown, b: unknown ): boolean => JSON.stringify( a ) === JSON.stringify( b );

/** Merges the layers an app builds into the menu's model. Throws when two layers declare the same
 * field, option or runtime part, naming both. */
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
