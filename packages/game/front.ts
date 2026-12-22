// The game's front-end entry point: the loading screen, which the app shows before the game loads.
//
// It stays small: the game itself (index.ts), with the title screen and the menus, loads behind it.
export { showLoading } from './front/Loading.ts';
export type { LoadingScreen } from './front/Loading.ts';
