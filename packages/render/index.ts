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
export type { SceneContent, SceneContext, SceneFrameSpec } from './assemble/StartScene.ts';
export type { SceneFrame } from './assemble/SceneFrame.ts';
export type { SceneJumpContent } from './assemble/SceneJump.ts';
export type { SceneHandlesContent } from './assemble/SceneHandles.ts';
export { assetUrl, fetchAsset } from './FetchAsset.ts';
export { OPEN_SEA_SHORE, neutralFields, neutralLattice, neutralSeaLattice } from './NeutralInputs.ts';
export { classifyBy } from './debug/Classes.ts';
export type { ClassRule } from './debug/Classes.ts';
export { debugFlags } from './debug/DebugFlags.ts';
export { FrameStats } from './debug/FrameStats.ts';
export { TEST_MODE } from './debug/TestMode.ts';
export { HDR } from './post/HdrOutput.ts';
export { tuneApi } from './debug/Tune.ts';
export { GAIN, WIND_VIEW } from './debug/WindView.ts';
export { CANOPY_SHADE } from './lighting/AmbientSample.ts';
export type { AmbientReceiver } from './lighting/AmbientSample.ts';
export type { AmbientView } from './lighting/AmbientVolume.ts';
export { SurfaceLightingModel } from './lighting/SurfaceLighting.ts';
export type { UserDataKey, UserDataName } from './UserData.ts';
export { testSources } from './lighting/LocalLights.ts';
export { CANOPY_TOP } from './lighting/MeadowCanopy.ts';
export { meterKey, writeMeter } from './lighting/MeterLight.ts';
export { MovingShadows } from './lighting/MovingShadows.ts';
export { UnderwaterLightingModel, underwaterLight } from './lighting/Underwater.ts';
export { AMBIENT_SETTINGS } from './look/AmbientLook.ts';
export { People, readPerson, readShared } from './people/People.ts';
export type { PersonFile, SharedFile } from './people/PeopleFile.ts';
export type { SurfCoast } from './ocean/ShoreWaveField.ts';
export { AA_MODE, TEMPORAL } from './post/Antialiasing.ts';
export type { AAMode } from './post/Antialiasing.ts';
export type { DayKey } from './post/DayKeys.ts';
export { highlight } from './post/Highlight.ts';
export type { HighlightStyle } from './post/Highlight.ts';
export { receiveScreenAO } from './post/GTAO.ts';
export { LOCAL_TONE } from './post/LocalTone.ts';
export { motionNode, motionState, velocityOutput } from './post/Motion.ts';
export type { PipelineSettings } from './post/Pipeline.ts';
export { declareSceneEvents, renderEvent } from './post/SceneEvents.ts';
export { debugViewChoices } from './post/graph/DebugView.ts';
export { shared } from './shared.ts';
export type { Shared } from './shared.ts';
export { DAY_PRESETS } from './sky/DayCycle.ts';
export type { DayCycle, DayPreset } from './sky/DayCycle.ts';
export { markSkyRetune } from './sky/SkyRetune.ts';
export { WEATHER_PRESETS, WIND_LEVELS, isParkedWeather } from './sky/Weather.ts';
export type { Weather } from './sky/Weather.ts';
export { REFERENCE_SPEED, setWindDisplacement, windField } from './weather/Wind.ts';
export type { WindUniforms } from './weather/Wind.ts';
export { boundsSteps } from './util/Steps.ts';
export { previousSway, useRestPoseShadows } from './vegetation/VegetationShadow.ts';
export { followWindMotionFlag } from './vegetation/WindMotion.ts';
export { useLeafCoverage } from './vegetation/Coverage.ts';
export { defaultPlant } from './vegetation/DefaultPlant.ts';
export { CROWN_DRAG, meanLean } from './vegetation/Deform.ts';
export { vegetationMaterial } from './vegetation/Material.ts';
export { PLANT_PART, PlantInstances, levelDraws, placeVertex, stemAxis } from './vegetation/PlantInstances.ts';
export type { PlantInstance } from './vegetation/PlantInstances.ts';
export { Vegetation } from './vegetation/Registry.ts';
export type { PlantSite, VegetationKind } from './vegetation/Registry.ts';
