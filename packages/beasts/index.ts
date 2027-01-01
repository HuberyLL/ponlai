// How beasts move, live: the bodies, the gaits, what carries the one by the other, and what each does left to itself. Plain
// TypeScript, without three.js and without the browser.
export { readBody, type BeastBody } from './Body.ts';
export { built, type BeastBuild } from './Build.ts';
export type { Sent, Tuned } from './Fight.ts';
export type { Haunt } from './Haunt.ts';
export { broadOf, creeps, lifeOf, PACES, passerOf, type Steered, type Life, type BeastPace } from './Life.ts';
export { struckAt, type Passer } from './Passers.ts';
export { chances } from './turns.ts';
