// The render pipeline's setup entry point: a page's options, the quality tiers and the picture's choices.
//
// It holds what a page needs before its other modules load, since they may read an option as they
// load. Every file it loads imports relative paths only, and it loads in plain node, where the
// interface's checks read the settings through it (tools/repo/verify-entry-points.mjs). A name is in one
// entry point only.
export { DEFAULT_QUALITY, QUALITY_TIERS } from './QualityTiers.ts';
export type { QualityTier } from './QualityTiers.ts';
export { PICTURE_GRAPHICS, type PictureProfile } from './Picture.ts';
export { createGraphics } from './GraphicsOptions.ts';
export type { GraphicsModel, GraphicsRecord } from './GraphicsOptions.ts';
export { installSettings, parseSettings, settingProblems, settingsFor } from './Settings.ts';
export type { SettingsQuery, SettingsTable } from './Settings.ts';
