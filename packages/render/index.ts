// The render pipeline's main entry point: what the packages above it take from it that needs three.js.
//
// Another package imports the render pipeline through its entry points, never one of its modules by its
// path (tools/repo/verify-layers.mjs; every entry point is in tools/repo/layers.json): this file, data.ts
// for its plain code, setup.ts for what a page installs before anything else loads, and one for each
// part of the frame. It holds re-exports only, so loading it does nothing else: no top-level await and
// no browser global read at load (tools/repo/verify-entry-points.mjs).
export { fetchAsset } from './FetchAsset.ts';
export { openCoat } from './coat/CoatFile.ts';
export { readLaid, type LaidFile } from './coat/LaidFile.ts';
export { Burning } from './coat/Burning.ts';
export type { Breed } from './coat/Breed.ts';
export { DrawnBeasts, type Bare, type OneBeast } from './coat/DrawnBeasts.ts';
export { DrawnPeople } from './people/Drawn.ts';
export { PersonMaker, type Drawing, type Unfinished } from './people/Maker.ts';
export { readPerson, readShared, type PersonFile, type SharedFile } from './people/PeopleFile.ts';
export { pose, posed, type Pose } from './people/Poses.ts';
export type { Changes } from './people/Shaping.ts';
export { PersonSkeleton } from './people/Skeleton.ts';
