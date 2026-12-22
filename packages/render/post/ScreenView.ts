import { uniform } from 'three/tsl';

// Whether a draw belongs to the scene camera's frame, for the screen-space results read at a pixel.
//
// The screen-space ambient occlusion and shadows are computed for the scene camera's frame, and a
// material reads them at its own pixel or marches them through the scene camera's projection. A
// camera that draws the same materials into an image of its own (the sea's mirror camera,
// ocean/SeaMirror.ts) marks itself `userData.offScreen`; its draws read these results as open and
// lit, and the sun's map alone shadows them. A per-object uniform lets one material serve both
// cameras: its scene draw and its copy in the mirror are separate render objects, each with its own
// uniform values. The local lights (lighting/LocalLights.ts) need no switch: their cluster lookup
// goes through the scene camera's view from the world position, and a source outside the fragment's
// range adds nothing, so a mirrored fragment can miss a source but never takes a wrong one.

export const onScreen = /*@__PURE__*/ uniform( 1 ).onObjectUpdate( ( { camera } ) => camera ? ( camera.userData.offScreen === true ? 0 : 1 ) : undefined );
