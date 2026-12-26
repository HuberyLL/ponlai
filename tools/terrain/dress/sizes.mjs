// How finely the dressing tool works, for its main thread and its others.

export const SEED = 7;
/** rock: cells of the lattice along a window, how many points to a side of a cell, the finest cell, metres, and how many sizes there are */
export const ROCK = { per: 64, fine: 2, least: 0.04, levels: 9 };
/** loose ground: points along a square, the finest distance between two, metres */
export const GROUND_SQUARE = { per: 96, least: 0.01, levels: 10 };
/** how many heights a tile of the floors' maps is wide */
export const TILE = 48;
/** how far beyond the places whose water's level is known it stands as high, and how high over it the floor of a pit may lie on which a roof has come down, metres */
export const SHORE = 12, PIT = 30;
/** a pixel at 1080 lines and 50 degrees, for each metre of distance */
export const PIXEL = 8.6e-4;
/** a view's rays, by which it is known what is seen, and how far from where one of them meets the ground that is taken to go on at most, metres */
export const RAYS = { w: 320, h: 180 }, APART = 150;
/** the light: how wide a cell of the lattice of distances is against how far the probes stand apart, and how often light is sent on */
export const LIGHT = { cell: 0.3, bounces: 5 };
/** the bytes of probes that a page can read at once: what WebGPU lets a device bind unless more is asked for */
export const BOUND = 2 ** 27;
/** what of the light ground and rock send back, of each colour */
export const ALBEDO = { loose: [ 0.34, 0.28, 0.2 ], rock: [ 0.42, 0.38, 0.3 ] };
/** the rock that stands behind what is grown, to cast shadows for what is not and to be looked into, not through, where that leaves a slit ( app/scenes/land.ts ): how far in it stands, metres, which is deeper than nearly every block that has fallen */
export const BEHIND = 5.5;
/** what stands in the air: thinner than a wall, and lost in cells that are wide against it */
export const THIN = { per: 64, fine: 1, least: 0.04, levels: 2 };
/** how many cells along a loose stone is grown with, from near to far */
export const STONES = [ 200, 96, 40, 16, 7 ];
/** texels along a tile of grain */
export const TEXELS = 1024;
