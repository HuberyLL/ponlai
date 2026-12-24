// The game's lazy main entry point, loaded by a dynamic import as the game starts.
//
// Import it dynamically or for its types only (tools/repo/layers.json), so the game's code stays in
// a chunk of its own.
export { Game } from './Game.ts';
export { Front } from './front/Front.ts';
export type { GraphicsControl, LanguageControl } from './front/Front.ts';
export { PlayerSettings, scale } from './settings/PlayerSettings.ts';
