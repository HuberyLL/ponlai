// The render pipeline's setup entry point: the settings, quality tiers and look types loaded first.
//
// The render pipeline's setup entry point: what the app layer needs before the render pipeline's
// other modules load, since they read it as they load: the settings (parsed from the URL and
// installed), the quality tiers, the render pipeline's part of the quality and what a layer above
// declares its own part with (Quality.ts, GraphicsOptions.ts: an app merges the parts with
// `createGraphics`), and the render scale a tier sets; and the look's types and the
// render pipeline's neutral set, which the app picks from and hands to the render pipeline's
// stages, with the prevailing wind's heading a look's swell is set against. The app's first module
// (PageSettings.ts) installs the settings through it. Every file it loads imports relative paths
// only, and it loads in plain node, where the headless game reads the settings through it
// (tools/repo/verify-entry-points.mjs). A name is in one entry point only: these are not in
// render/index.ts.
export { ACTIVE_QUALITY, DEFAULT_QUALITY, QUALITY, QUALITY_TIERS, isQualityTier, loadTier, profileOf } from './Quality.ts';
export type { QualityTier, QualityTable } from './Quality.ts';
export { GRAPHICS_VERSION, RENDER_GRAPHICS, choices, createGraphics, levels, on, option, profileAt } from './GraphicsOptions.ts';
export type { GraphicsOption, GraphicsRecord, QualityLayer } from './GraphicsOptions.ts';
export { installSettings, mergeSettings, numberSetting, parseSettings, RENDER_SETTINGS, settingProblems, settingsFor } from './Settings.ts';
export type { SettingName, SettingsQuery, SettingsTable } from './Settings.ts';
export type { AmbientLook, AmbientRowLook, BloomKey, DayLook, DesaturationKey, DisplayLook, ExposureKey, ExposureLook, FullKey, HazeLook, LandSkyRow, LocalLightsLook, Look, MeadowCanopyLook, OcclusionLook, Rgb, SeaLook, SharingKey, SkyLook, WindLook } from './look/Look.ts';
export { NEUTRAL_LOOK } from './look/NeutralLook.ts';
export { PREVAILING_HEADING } from './sky/Weather.ts';
export { renderPixelRatio } from './post/RenderScale.ts';
export type { LoadPart, LoadStage } from './assemble/SceneHost.ts';
