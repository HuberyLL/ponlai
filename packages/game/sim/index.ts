// The game's headless entry point: what the app takes from the game before the game itself loads.
//
// Every file it loads imports relative paths only (tools/repo/verify-layers.mjs), and it loads in
// plain node (tools/repo/verify-entry-points.mjs).
export { GAME_SETTINGS } from '../GameSettings.ts';
export { usualWalk } from './abilities.ts';
export { islandRecordOf, topFromTiles } from './grid.ts';
export { LOCALES, detectLocale, type Locale } from '../ui/i18n/locales.ts';
export { inspectSave, readSlot, resumesSave } from '../save.ts';
