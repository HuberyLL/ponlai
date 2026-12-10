// The quality tiers' names: the one list every table, option, menu and check takes them from.
//
// The tiers are the settings menu's presets; each layer's quality table has one row per tier
// (Quality.ts), and the graphics options' levelled choices are named
// by them (GraphicsOptions.ts). The names are written here and nowhere else
// (tools/render/verify-graphics-options.mjs checks that no other code lists them): Settings.ts
// takes the `quality` option's values from here, and Quality.ts, which imports Settings.ts, passes
// them on, so this module imports nothing.

export const QUALITY_TIERS = [ 'low', 'medium', 'high', 'ultra' ] as const;
export type QualityTier = typeof QUALITY_TIERS[ number ];
// the reference tier: what a page without `quality` loads where nothing else chooses, and every tool's default
export const DEFAULT_QUALITY: QualityTier = 'ultra';
/** Tiers out of the default choice, the GUI and the menu; still loaded by name (none today). */
export const PARKED_QUALITY: ReadonlyArray<QualityTier> = [];
export const isParkedQuality = ( tier: string ): boolean => ( PARKED_QUALITY as readonly string[] ).includes( tier );
/** The active tiers: all four, the settings menu's presets. */
export const ACTIVE_QUALITY: ReadonlyArray<QualityTier> = QUALITY_TIERS.filter( ( tier ) => ! isParkedQuality( tier ) );

export function isQualityTier( value: unknown ): value is QualityTier {

	return typeof value === 'string' && ( QUALITY_TIERS as readonly string[] ).includes( value );

}
