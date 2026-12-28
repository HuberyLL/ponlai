// The render pipeline's main entry point: what the packages above it take from it that needs three.js.
//
// Another package imports the render pipeline through its entry points, never one of its modules by its
// path (tools/repo/verify-layers.mjs; every entry point is in tools/repo/layers.json): this file, data.ts
// for its plain code, setup.ts for what a page installs before anything else loads, and one for each
// part of the frame. It holds re-exports only, so loading it does nothing else: no top-level await and
// no browser global read at load (tools/repo/verify-entry-points.mjs).
export { assetUrl, fetchAsset } from './FetchAsset.ts';
export { PersonSkeleton } from './people/Bones.ts';
export { PersonMaker } from './people/Maker.ts';
export { People, readPerson, readShared } from './people/People.ts';
export { pose, posed, type Pose } from './people/Poses.ts';
export type { PersonFile, SharedFile } from './people/PeopleFile.ts';
