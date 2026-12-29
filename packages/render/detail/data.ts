// The detail system's part that needs no graphics card: a thing's levels, and how they are laid out for one.
export { build, type Thing } from './Build.ts';
export { CORNER, PART, type Material, type Mesh, type Parts } from './Mesh.ts';
export { pack, type Packed } from './Pack.ts';
export { carriedAt, countsOf, unpacked, type Unpacked } from './Unpack.ts';
export { meshoptReady } from './Meshopt.ts';
