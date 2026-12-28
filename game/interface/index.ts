// The game's own interface: its entry point. It is written in the interface system's sentences
// (packages/ui) and asks the game through `Play` (data.ts) alone, so it runs over the game or a
// stand-in for it.
export { GameInterface } from './GameInterface.ts';
export { lookOf } from './look.ts';
export { MAKING, MakingInterface, SLIDERS, type Making, type MakingPage } from './create.ts';
