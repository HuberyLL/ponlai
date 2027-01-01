// What stands in a cooked world, as it lies on the disk: every plant and stone, by the cell it stands in.
//
// There are three crowds of them: what is seen from anywhere, what is seen from some way off, and what only the near needs. The
// first is all there from the start, the others are fetched as one comes near.

/** the side of a cell, metres */
export const CELL = 64;
export const CROWDS = 3;
/** One of them: x, y, z; then its kind, how it is turned, how large it is and a lot to tell it by, a byte each; then the way the ground faces under it, x and z, and how deep in the wood it is. */
export const ONE = 5;
/** how large, as a byte: from the least to the most */
export const LEAST = 0.4, MOST = 1.8;
/** A stone's top as one steps on it: how high it is over each square of a grid of so many each way, over the ball it lies in, from its middle; null where there is none of it. */
export const TOPS = 24;
/** One cell of a crowd in the list: i, j, the crowd, where it begins and how many there are. */
export const ENTRY = 5;
/** how many places each way are told of how the small ones look from afar ( tools/world/cover.mjs ) */
export const COVER = 1024;
