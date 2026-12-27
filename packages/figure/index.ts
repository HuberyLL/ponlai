// The figures' entry point: people's bodies of any sex and age, which the motion library (packages/motion) moves.
//
// They stand in on the pages that show motion and cameras until the detailed people (packages/render/people/)
// have bones to be moved by. It holds re-exports only.
export { loadFigure } from './Figure.ts';
export type { FigureBody } from './Figure.ts';
export { figureLook } from './looks.ts';
export { loadMotions } from './Motions.ts';
