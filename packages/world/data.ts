// The world's part that needs no graphics card: how a cooked world is laid out, and its rivers.
export * from './land/format.ts';
export { bedAt, depthOf, piecesOf, PIECE, RIVER, riversNear, widthOf, type Near } from './land/rivers.ts';
