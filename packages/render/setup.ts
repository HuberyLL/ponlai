// The render pipeline's setup entry point: the settings, quality tiers and neutral look loaded first.
//
// It holds what the app layer needs before the render pipeline's other modules load, since they
// read it as they load. The app's first module (PageSettings.ts) installs the settings through it.
// Every file it loads imports relative paths only, and it loads in plain node, where the headless
// game reads the settings through it (tools/repo/verify-entry-points.mjs). A name is in one entry
// point only: these are not in render/index.ts.
export { DEFAULT_QUALITY, isQualityTier, QUALITY_TIERS } from './Quality.ts';
export type { QualityTier } from './Quality.ts';
export { RENDER_GRAPHICS, createGraphics } from './GraphicsOptions.ts';
export type { GraphicsModel, GraphicsRecord } from './GraphicsOptions.ts';
export { installSettings, mergeSettings, parseSettings, RENDER_SETTINGS, settingProblems, settingsFor } from './Settings.ts';
export type { SettingsQuery, SettingsTable } from './Settings.ts';
export type { Look } from './look/Look.ts';
export { NEUTRAL_LOOK } from './look/NeutralLook.ts';
