// The player's graphics options: a settings menu's choices, each mapped onto the quality table.
//
// The options a game's graphics menu offers (the presets are the quality tiers, Quality.ts): each
// option has a few choices, and each choice sets fields of the tier's profile (`QualityProfile`) by
// their paths, the same paths `?tier.<path>` overrides. A choice of a levelled option (`levels`:
// high, medium, low) takes its fields from that tier's row, so a preset is always one choice of
// every option and the values have one home, the table in Quality.ts. The menu
// shows what a game's does, the sea's reflections and the haze among them even where a level saves
// little; what nobody could see change (the sky's cadence, the refracted sun's) stays per tier only.
// A few options reach past high (`ultra`); no preset does, since high is the
// reference image. What is not the profile's (the controls, the interface, the brightness) is
// the game's (packages/game/settings/PlayerSettings.ts).
//
// `resolveGraphics` turns a stored choice into the tier to build and the `tier.*` overrides that
// carry the player's own choices (the options that differ from its base tier's row); the
// app installs them with the URL's settings (app/GraphicsSettings.ts), so every module reads them
// through `qualityProfile` as it reads an A/B override, and an override in the URL, given after
// them, wins. A stored record that is not exactly of this version's shape (another version, an
// unknown option or choice, a missing one) resolves to nothing: the app drops it.
//
// - Every option and every preset changes on a running page, through the render pipeline's setters
//   (the resolution, the pacer, the runtime quality: `RenderStages.ts` `applySkyQuality`), and
//   draws what a fresh load with the choice draws. A preset also sets the tier's settings no option
//   names (the render's baseline and floor, the environment's source, the rain's shading, the
//   cadences), all runtime ones (`changedSettings`); the tiers share every load setting.
// - A preset names the options marked `preset`: every option of the graphics page. The display
//   page's (the resolution, the dynamic resolution, the frame-rate cap) belong to the player's
//   screen and are not: choosing a preset leaves them as they are, and changing one leaves the
//   preset's name.
// - No option changes the weather, the clock or the lighting state (Quality.ts): a choice changes
//   the cost, never the mood.
// - tools/render/verify-graphics-options.mjs checks the table: every path exists in the profile,
//   every tier row is one choice of every option, every option's fields have a runtime setter.
//
// This module imports types and the table only, so the CPU-only tools read it under plain node.
import { QUALITY, QUALITY_TIERS, RUNTIME_SETTINGS, isQualityTier, qualityProfile, type QualityProfile, type QualityTier } from './Quality.ts';

/** Where the menu shows an option: the display page, or a section of the graphics page. */
export type GraphicsGroup = 'display' | 'image' | 'shadows' | 'world' | 'effects';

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
	/** the profile's fields the option sets, by path (all runtime settings: Quality.ts RUNTIME_SETTINGS) */
	readonly fields: readonly string[];
	readonly choices: readonly GraphicsChoice[];
	/** whether a preset names the option's choice: a preset sets it to its tier's, and a choice of it
	 * that is no preset's makes the record custom; an option outside the presets (the display's)
	 * keeps its choice under any preset and never changes the preset's name */
	readonly preset: boolean;
}

/** The profile's value at a path (`water.mirrorScale`), or undefined where the path names none. */
export function profileAt( profile: Readonly<QualityProfile>, path: string ): unknown {

	let node: unknown = profile;
	for ( const name of path.split( '.' ) ) {

		if ( node === null || typeof node !== 'object' || ! ( name in node ) ) return undefined;
		node = ( node as Record<string, unknown> )[ name ];

	}
	return node;

}

// a levelled option's choices: low, medium and high, each its tier's row at the fields
function levels( fields: readonly string[] ): GraphicsChoice[] {

	return QUALITY_TIERS.map( ( tier ) => ( { id: tier, values: Object.fromEntries( fields.map( ( f ) => [ f, profileAt( QUALITY[ tier ], f ) ] ) ) } ) );

}

function choices( field: string, list: ReadonlyArray<readonly [ string, unknown ]> ): GraphicsChoice[] {

	return list.map( ( [ id, value ] ) => ( { id, values: { [ field ]: value } } ) );

}

function option( id: string, group: GraphicsGroup, fields: readonly string[], list: GraphicsChoice[], { preset }: { preset: boolean } ): GraphicsOption {

	return { id, group, fields, choices: list, preset };

}

const on = ( field: string ): GraphicsChoice[] => choices( field, [ [ 'off', false ], [ 'on', true ] ] );

/** The menu's options, in its order; an option's choices from the least to the most. */
export const GRAPHICS_OPTIONS: readonly GraphicsOption[] = [
	// the output's height in device pixels, its width the view's aspect (a PC game's list of
	// resolutions; the menu offers those below the display's own, RESOLUTION_ROWS); native: the
	// display's own
	option( 'resolution', 'display', [ 'render.dynamic.rows' ], choices( 'render.dynamic.rows', [ ...RESOLUTION_ROWS.map( ( r ) => [ String( r ), r ] as const ), [ 'native', 0 ] ] ), { preset: false } ),
	option( 'dynamic', 'display', [ 'render.dynamic.pinned' ], choices( 'render.dynamic.pinned', [ [ 'off', true ], [ 'on', false ] ] ), { preset: false } ),
	// the pacer's rate: 0 renders on every refresh
	option( 'frameRate', 'display', [ 'frameRate' ], choices( 'frameRate', [ [ '30', 30 ], [ '60', 60 ], [ '90', 90 ], [ '120', 120 ], [ 'max', 0 ] ] ), { preset: false } ),
	// (no anti-aliasing option: the game runs its TAA, the tier's `aa`)
	// the share of the resolution that is rendered and upscaled (FSR's and DLSS's ratios); auto:
	// the tier's own pixel count (high's is 1440p's at 4K output)
	option( 'upscale', 'image', [ 'render.dynamic.upscale' ], choices( 'render.dynamic.upscale', [ [ 'auto', 0 ], [ 'off', 1 ], [ 'quality', 1.5 ], [ 'balanced', 1.7 ], [ 'performance', 2 ], [ 'ultra', 3 ] ] ), { preset: true } ),
	option( 'sharpening', 'image', [ 'sharpening' ], choices( 'sharpening', [ [ 'off', 0 ], [ 'low', 0.5 ], [ 'medium', 1 ], [ 'high', 1.75 ] ] ), { preset: true } ),
	option( 'filtering', 'image', [ 'textureFiltering' ], choices( 'textureFiltering', [ [ '2x', 2 ], [ '4x', 4 ], [ '8x', 8 ], [ '16x', 16 ] ] ), { preset: true } ),
	option( 'shadowMap', 'shadows', [ 'sunShadowMap' ], choices( 'sunShadowMap', [ [ 'low', 1024 ], [ 'medium', 1536 ], [ 'high', 2048 ], [ 'ultra', 4096 ] ] ), { preset: true } ),
	// the meadow's screen-space shadows; without them the ambient occlusion is off too (it reads their prepass)
	option( 'meadowShadows', 'shadows', [ 'meadowShadows' ], on( 'meadowShadows' ), { preset: true } ),
	// those shadows over the whole scene: at a culm's foot, in a rock's seams
	option( 'contactShadows', 'shadows', [ 'contactShadows' ], on( 'contactShadows' ), { preset: true } ),
	option( 'ao', 'shadows', [ 'ao' ], on( 'ao' ), { preset: true } ),
	option( 'clouds', 'world', [ 'cloudView', 'cloudDome', 'cloudMarch' ], levels( [ 'cloudView', 'cloudDome', 'cloudMarch' ] ), { preset: true } ),
	option( 'haze', 'world', [ 'post.hazeGrid' ], levels( [ 'post.hazeGrid' ] ), { preset: true } ),
	// (the sea's mirror's size over the render's, per axis)
	option( 'reflections', 'world', [ 'water.mirrorScale' ], choices( 'water.mirrorScale', [ [ 'low', 0.25 ], [ 'medium', 0.35 ], [ 'high', 0.5 ], [ 'ultra', 0.75 ] ] ), { preset: true } ),
	option( 'vegetation', 'world', [ 'grassDensity' ], choices( 'grassDensity', [ [ 'low', 0.6 ], [ 'medium', 0.8 ], [ 'high', 1 ] ] ), { preset: true } ),
	// the reef's colonies laid out (a share of them, thinned evenly)
	option( 'seaFloor', 'world', [ 'seaFloor' ], levels( [ 'seaFloor' ] ), { preset: true } ),
	option( 'fallingLeaves', 'world', [ 'fallingLeaves' ], on( 'fallingLeaves' ), { preset: true } ),
	option( 'bloom', 'effects', [ 'effects.bloom' ], on( 'effects.bloom' ), { preset: true } ),
	option( 'flare', 'effects', [ 'effects.flare' ], on( 'effects.flare' ), { preset: true } ),
	option( 'vignette', 'effects', [ 'effects.vignette' ], on( 'effects.vignette' ), { preset: true } ),
];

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
export const GRAPHICS_VERSION = 6;

const same = ( a: unknown, b: unknown ): boolean => JSON.stringify( a ) === JSON.stringify( b );

export function findOption( id: string ): GraphicsOption | undefined {

	return GRAPHICS_OPTIONS.find( ( o ) => o.id === id );

}

/** The choice of `option` a tier's row holds (its own level first). */
export function tierChoice( option: GraphicsOption, tier: QualityTier ): string {

	const row = QUALITY[ tier ];
	const matches = option.choices.filter( ( c ) => option.fields.every( ( f ) => same( c.values[ f ], profileAt( row, f ) ) ) );
	return ( matches.find( ( c ) => c.id === tier ) ?? matches[ 0 ] )?.id ?? option.choices[ 0 ].id;

}

/** Every option's choice under a tier. */
export function presetChoices( tier: QualityTier ): Record<string, string> {

	return Object.fromEntries( GRAPHICS_OPTIONS.map( ( o ) => [ o.id, tierChoice( o, tier ) ] ) );

}

/** A record for a named preset (its tier's choices). */
export function presetRecord( tier: QualityTier ): GraphicsRecord {

	return { v: GRAPHICS_VERSION, preset: tier, base: tier, options: presetChoices( tier ) };

}

// the options a preset's name stands for
const inPreset = ( o: GraphicsOption ): boolean => o.preset;

/** The record with another preset: its tier's choices, the display's as they were. */
export function withPreset( record: GraphicsRecord, tier: QualityTier ): GraphicsRecord {

	const display = GRAPHICS_OPTIONS.filter( ( o ) => ! inPreset( o ) ).map( ( o ) => [ o.id, record.options[ o.id ] ] );
	return { v: GRAPHICS_VERSION, preset: tier, base: tier, options: { ...presetChoices( tier ), ...Object.fromEntries( display ) } };

}

/** The record with one option changed: it becomes custom unless every choice of the graphics page
 * is again its base's (or another tier's, which it then names). */
export function withChoice( record: GraphicsRecord, id: string, choice: string ): GraphicsRecord {

	const options = { ...record.options, [ id ]: choice };
	const named = [ record.base, ...QUALITY_TIERS ].find( ( tier ) => GRAPHICS_OPTIONS.every( ( o ) => ! inPreset( o ) || options[ o.id ] === tierChoice( o, tier ) ) );
	return named ? { v: GRAPHICS_VERSION, preset: named, base: named, options } : { v: GRAPHICS_VERSION, preset: 'custom', base: record.base, options };

}

/** A stored value as a record of this version, or null when it is not exactly one. */
export function readGraphicsRecord( value: unknown ): GraphicsRecord | null {

	if ( value === null || typeof value !== 'object' ) return null;
	const r = value as Partial<GraphicsRecord>;
	if ( r.v !== GRAPHICS_VERSION || ! isQualityTier( r.base ) || ! ( r.preset === 'custom' || isQualityTier( r.preset ) ) ) return null;
	if ( r.preset !== 'custom' && r.preset !== r.base ) return null;
	const options = r.options;
	if ( ! options || typeof options !== 'object' ) return null;
	const ids = Object.keys( options );
	if ( ids.length !== GRAPHICS_OPTIONS.length ) return null;
	for ( const o of GRAPHICS_OPTIONS ) if ( ! o.choices.some( ( c ) => c.id === ( options as Record<string, unknown> )[ o.id ] ) ) return null;
	return { v: r.v, preset: r.preset, base: r.base, options: { ...options } };

}

/** A setting's value as a `tier.<path>` override takes it (Quality.ts `qualityProfile`). */
export function overrideValue( value: unknown ): string {

	return value !== null && typeof value === 'object' ? JSON.stringify( value ) : String( value );

}

/** What a record builds: its tier and the overrides of the choices that differ from its row (`tier.<path>`, value). */
export function resolveGraphics( record: GraphicsRecord ): { tier: QualityTier; overrides: Array<[ string, string ]> } {

	const row = QUALITY[ record.base ];
	const overrides: Array<[ string, string ]> = [];
	for ( const o of GRAPHICS_OPTIONS ) {

		const choice = o.choices.find( ( c ) => c.id === record.options[ o.id ] )!;
		for ( const f of o.fields ) if ( ! same( choice.values[ f ], profileAt( row, f ) ) ) overrides.push( [ `tier.${ f }`, overrideValue( choice.values[ f ] ) ] );

	}
	return { tier: record.base, overrides };

}

/** The profile a record builds: its tier's row with its choices, as a fresh load with it builds it
 * (without the URL's own `tier.*` overrides). */
export function graphicsProfile( record: GraphicsRecord ): QualityProfile {

	const { tier, overrides } = resolveGraphics( record );
	return qualityProfile( tier, overrides );

}

/** The runtime settings (Quality.ts RUNTIME_SETTINGS) whose values differ between two profiles:
 * what a change from `a` to `b` applies on a running page. */
export function changedSettings( a: Readonly<QualityProfile>, b: Readonly<QualityProfile> ): string[] {

	return RUNTIME_SETTINGS.filter( ( path ) => ! same( profileAt( a, path ), profileAt( b, path ) ) );

}

/** The profile's fields a choice sets. */
export function choiceValues( id: string, choice: string ): Readonly<Record<string, unknown>> {

	return findOption( id )?.choices.find( ( c ) => c.id === choice )?.values ?? {};

}
