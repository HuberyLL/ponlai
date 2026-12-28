// The quality tiers' names: the one list every table, option, menu and check takes them from.
//
// The tiers are the settings menu's presets. The names are written here and nowhere else
// (tools/render/verify-graphics-options.mjs checks that no other code lists them).

export const QUALITY_TIERS = [ 'low', 'medium', 'high', 'ultra' ] as const;
export type QualityTier = typeof QUALITY_TIERS[ number ];
/** The reference tier: what is taken where nobody chose. */
export const DEFAULT_QUALITY: QualityTier = 'ultra';

export function isQualityTier( value: unknown ): value is QualityTier {

	return typeof value === 'string' && ( QUALITY_TIERS as readonly string[] ).includes( value );

}
