// The render pipeline's main entry point: the only names other packages import from the render pipeline.
//
// Another package imports the render pipeline through this file (or through render/data.ts, for its
// plain code, or render/setup.ts, for what the app installs before the render pipeline loads),
// never one of its modules by its path (tools/repo/verify-layers.mjs). It holds re-exports only, so
// loading it loads the whole renderer, whose modules declare and register as they load and do
// nothing else: no top-level await and no browser global read at load
// (tools/repo/verify-entry-points.mjs). The debug modules the app loads on demand are not here:
// they are lazy entry points (tools/repo/layers.json), imported dynamically or for their types
// only.
export { placeVegetation, vegetationCasters, bakeRainCollision, createMovingShadows } from './RenderStages.ts';
export type { RenderParts } from './RenderStages.ts';
export { startScene } from './assemble/StartScene.ts';
export type { SceneContent, SceneContext } from './assemble/StartScene.ts';
export { fetchAsset } from './FetchAsset.ts';
export { OPEN_SEA_SHORE, neutralFields, neutralLattice, neutralSeaLattice } from './NeutralInputs.ts';
export { SurfaceLightingModel } from './lighting/SurfaceLighting.ts';
export { writeMeter } from './lighting/MeterLight.ts';
export { MovingShadows } from './lighting/MovingShadows.ts';
export { UnderwaterLightingModel, underwaterLight } from './lighting/Underwater.ts';
export { PersonSkeleton } from './people/Skeleton.ts';
export { PersonMaker } from './people/Maker.ts';
export { People, inTheMaking } from './people/People.ts';
export { readPerson, readShared } from './people/PeopleFile.ts';
export { pose, posed, type Pose } from './people/Poses.ts';
export type { PersonFile, SharedFile } from './people/PeopleFile.ts';
export { declareSceneEvents, renderEvent } from './post/SceneEvents.ts';
export { shared } from './shared.ts';
export type { Shared } from './shared.ts';
export { defaultPlant } from './vegetation/DefaultPlant.ts';
export { vegetationMaterial } from './vegetation/Material.ts';
export { PLANT_PART, PlantInstances, levelDraws, placeVertex } from './vegetation/PlantInstances.ts';
export type { PlantInstance } from './vegetation/PlantInstances.ts';
export { Vegetation } from './vegetation/Registry.ts';
export type { PlantSite, VegetationKind } from './vegetation/Registry.ts';
