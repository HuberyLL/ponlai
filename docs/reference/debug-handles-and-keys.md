# Debug handles and keys

This page lists what the running app offers to a tool or to a person at the keyboard: the debug
handles that the capture, probe and verify tools drive, the keyboard shortcuts, the island camera's
controls and the GUI's performance readout. The app's URL options are in
[URL options](url-options.md). These commands serve the app: `npm run dev` (port 5190),
`npm run preview` (port 5191, the production build) and `tools/kit/serve.mjs` (a worktree's server
on a free port).

Contents:

- [Debug handles](#debug-handles)
- [Keys](#keys)
- [The island camera](#the-island-camera)
- [Performance readout](#performance-readout)

## Debug handles

`window.__PONLAI__` (the scene's handles) and `window.__THREE_GAME_DIAGNOSTICS__` (the diagnostics)
exist only on the dev server, or with `?debug` in the query (or `?profile`, which also loads the
frame profiler). A production preview needs `debug` for the tools to access them. Every handle,
with what it holds, is listed where it is published: the render pipeline's in
`packages/render/assemble/SceneHandles.ts` (`exposeSceneHandles`; among them `applyQuality`, which
applies runtime quality settings as the settings menu does, and `movingShadows`, the shadow map of
what moves), the island page's in `app/Diagnostics.ts`.

- `__PONLAI__.loop.step( { frames, dt, scale, camera, onFrame, clock, converge } )` stops the live
  frame loop and advances its tick itself, with fixed timestamps. It bypasses the frame pacer and
  the dynamic resolution, and it takes nothing from the wall clock. `__PONLAI__.loop.start()`
  resumes the live loop.
- `__PONLAI__.establishScene( query )` jumps to a whole scene in place, as a fresh load of
  `?<query>` would draw it: weather, time of day, moon, scene clock and camera. It clears what is
  left over from the earlier scenes. Load-time options must match those of the loaded page. This
  lets one page capture a whole set of views. The contract is in
  `packages/render/assemble/SceneJump.ts`, and `tools/island/verify-scene-jump.mjs` checks it.
  `__PONLAI__.sceneJump` is 1 when the page supports the exact scene jump; the capture tools use
  this.
- The diagnostics also report the scene's anti-aliasing mode (`aa`, and `aaSource`: `url` or
  `tier`, which says where it came from), the number of pipelines created so far (`pipelines`,
  counted by `packages/render/debug/PipelineCounter.ts`) and `graph`, the frame graph's dev
  counters. These counters are the attachment load and store operations that the graph rewrote
  and expected in the last frame, the frames in which they differed, and the render targets found
  at a size other than their size class's.
- `__THREE_GAME_DIAGNOSTICS__.settled` is true once the paused page will draw the same frame from
  then on, and `settle` says why it is not true yet: [Test mode](test-mode.md), Settled.
- `__PONLAI__.resources.show( left, size )` draws the island's resources at the units `left` of
  each, by resource id (`{ 'stone:3,-2': 4, 'pine:212,87': 0, 'bamboo:40,12': 3 }`; an id not
  listed is full), and each tree and shrub at its `size` while it grows back (`{ 'pine:200,90': 0.5
  }`, 0 to 1; an id not listed is grown), as the game's rules leave them. A load with the `amounts`
  option draws the same. The contract is in `packages/island/world/ResourceView.ts`.
- `__PONLAI__.placement()` returns what the drawn world stands on its land as its land job placed
  it (the culms, pines, palms, shrubs, outcrops and resources; a saved island's from its record)
  and `identity`, the land's name in the world cache.

Most counters in the diagnostics are rebuilt every 30 frames. Read live counters, such as
`__PONLAI__.pipelines.total`, from `__PONLAI__`.

## Keys

- H toggles the GUI.
- Space pauses.
- R, or 1, 2 and 3, jump to the island, horizon and sky views.
- F toggles a corner readout of the frame cadence.

The game's page takes H, F, 2 and 3 only as a debug page (the dev server, `debug` or `profile`). Its
other keys are the player's to bind in the settings menu, with these standard keys
(`packages/game/settings/PlayerSettings.ts`): Space pauses, R returns to the island view, B opens
the build bar, / searches it, Enter speaks, J opens the record, and the island camera's keys are
those below.

## The island camera

The island camera starts at the island view's pose. The land's centre is in the middle of the frame,
and the camera stands at the distance the game is played at. It looks 45 degrees down (`polar` 45)
from the `az` heading, and keeps that pitch at every zoom and turn: the island view never tilts
(`packages/island/camera/IslandFraming.ts`). While the camera still holds that pose, it follows
the pose when the window's shape changes.

The manual controls move it (`packages/island/camera/IslandCameraControls.ts`):

- A right drag grabs the ground. A middle drag, or a left drag with Option or Ctrl held, turns the
  view about the centre of the screen. In the review views it tilts too. A plain left drag does
  not move the camera: the left button is the game's.
- The wheel zooms in toward the pointer, to 35 m (`ISLAND_NEAREST`), and out toward the land's
  centre, to where the whole land and its bamboo fit the frame from every heading, without its
  shallows (`farthestDistance`). The view starts at 70 m (`PLAY_DISTANCE`), the distance the game
  is played at, or at the farthest zoom if a small land has that nearer (all three in
  `packages/island/camera/IslandFraming.ts`). The field of view stays the same at every
  distance. The review views zoom in to 22 m.
- On a trackpad, a two-finger swipe pans, a pinch zooms, and a swipe with Option held turns.
- W, A, S, D or the arrow keys pan, Q and E turn (Q carries the camera left round the centre of
  the screen, E right), and `=` and `-` (or the keypad's `+` and `-`) zoom in and out.
- R, or a double click of the middle button, returns to the island view's pose.

In the game these are the standard values. The settings menu changes the pan, rotation and zoom
speeds, the turn's direction and the keys, and can turn on moving at the screen's edge
(`app/PlayerControl.ts`).

The pivot stays over the land and its shallows: the convex hull of every point where the sea floor
lies less than 10 m down, out to the edge of the reef platform. If you pull it past that area, it
moves on against a growing resistance (at most 10 m farther) and springs back once you let go.
`cameraInput=off`, or the GUI's Camera › move by hand, holds the view at its pose. Q and E, or a
right or middle drag, then turn it about the land's centre, and the wheel does not zoom.

## Performance readout

The GUI's Performance folder (`packages/render/debug/FrameStats.ts`, which reads the rendered
frames' `requestAnimationFrame` timestamps) shows:

- the frame rate over the last second;
- the 95th percentile and the maximum of the frame interval over the last 5 s;
- the frames that are late by a refresh against the paced interval, and the intervals
  over 25 ms, since the scene appeared (or since the reset button was pressed);
- the render scale and the GPU's median frame time (with the dynamic resolution);
- how the quality tier was chosen.
