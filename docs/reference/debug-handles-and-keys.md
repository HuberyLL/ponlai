# Debug handles and keys

This page lists what the running app offers to a tool or to a person at the keyboard: the debug
handles that the capture, probe and verify tools drive, and the keyboard shortcuts. The app's URL options are in
[URL options](url-options.md). These commands serve the app: `npm run dev` (port 5190),
`npm run preview` (port 5191, the production build) and `tools/kit/serve.mjs` (a worktree's server
on a free port).

Contents:

- [Debug handles](#debug-handles)
- [Keys](#keys)

## Debug handles

`window.__PONLAI__` (the scene's handles) and `window.__THREE_GAME_DIAGNOSTICS__` (the diagnostics)
exist only on the dev server, or with `?debug` in the query (or `?profile`, which also loads the
frame profiler). A production preview needs `debug` for the tools to access them. Every handle,
with what it holds, is listed where it is published: the render pipeline's in
`packages/render/assemble/SceneHandles.ts` (`exposeSceneHandles`; among them `applyQuality`, which
applies runtime quality settings as a settings menu does, and `movingShadows`, the shadow map of
what moves), the test scenes' in `demos/scenes/ScenePage.ts` (`scenePage`: the scene's views, its times
and readings).

- `__PONLAI__.loop.step( { frames, dt, scale, camera, onFrame, clock, converge } )` stops the live
  frame loop and advances its tick itself, with fixed timestamps. It bypasses the frame pacer and
  the dynamic resolution, and it takes nothing from the wall clock. `__PONLAI__.loop.start()`
  resumes the live loop.
- `__PONLAI__.establishScene( query )` jumps to a whole scene in place, as a fresh load of
  `?<query>` would draw it: weather, time of day, moon, scene clock and camera. It clears what is
  left over from the earlier scenes. Load-time options must match those of the loaded page. This
  lets one page capture a whole set of views. The contract is in
  `packages/render/assemble/SceneJump.ts`, and `tools/render/scenes.mjs --verify` checks it.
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
Most counters in the diagnostics are rebuilt every 30 frames. Read live counters, such as
`__PONLAI__.pipelines.total`, from `__PONLAI__`.

## Keys

The test scenes take no key of their own. What the camera, motion, interface and world pages answer to is
written on the pages themselves.
