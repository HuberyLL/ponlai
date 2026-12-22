# Test mode

The test mode is a way of loading a page so that its frames are reproducible: the same query draws
the same picture on every load and after every scene jump, normally to the byte. The capture, parity
and verify tools rely on it, and judge a change by visible differences ([How two sets are
compared](../../tools/kit/parity/README.md#how-two-sets-are-compared)). The rule behind it is
`ARCHITECTURE.md`, rule 4 ([its full
text](architecture-rules.md#rule-4-determinism-and-path-independence)).

## What the test mode is

- The query contains `paused`. It loads `aa=off` (no anti-aliasing, so no history) whatever
  anti-aliasing mode the quality tier uses (every tier uses `taa`); an explicit `aa=` takes
  precedence.
- The capture is taken once `__THREE_GAME_DIAGNOSTICS__.settled` is true (described below). This is
  what `tools/kit/capture.mjs` waits for before it captures.
- Every capture, parity and verify tool loads its pages this way.

## The switch

The test mode has one switch, in `packages/render/debug/TestMode.ts`. It is read once at load. It
is on with `paused`, unless `testMode=0` turns it off. `tools/kit/parity/capture-clip.mjs` loads
with `testMode=0`, so its clips show the motion. Every history-dependent rendering effect that does
not settle on its own on a still scene reads the switch, and the switch freezes it or turns it off.

## The history-dependent effects

| Effect | How the test mode handles it |
| --- | --- |
| The temporal resolve (`aa=taa`, `fsr3`, `gt`) | Frozen by its rest image (`TemporalRest.ts`) and compared within the temporal tolerance (`tools/kit/tolerance.py`). |
| The clouds' view, the sky's bakes, the refracted sun's map | They settle on their own on a still scene; `settled` waits for them. |
| The haze's shadow (`packages/render/weather/VolumetricHaze.ts`) | On a still scene, it averages a fixed sequence of jitters, starting from nothing, and then holds the result; `settled` waits for it. |
| The sea's mirror (`packages/render/ocean/SeaMirror.ts`) | Stateless: drawn whole each frame from the scene camera, with no history, so it needs no switch. |
| The exposure's adaptation (`packages/render/post/Exposure.ts`) | While the scene clock does not step, it reaches its target exposure at once, so the pause freezes it. It keeps `settled` false until it has reached its target. |
| The pre-exposure (`packages/render/post/PreExposure.ts`) | A whole-stop scale of the stored radiance, taken from the exposure read back from the GPU. A scene jump resets it, and on a still scene it reaches the same value whatever came before. It keeps `settled` false until the scale a frame used is the one that frame's own exposure asks for. That exposure is read from a frame drawn at least the tier's settle frames (`restSettle`) into a run of quiet frames of the same view. Under `aa=off` the scale does not change once the page is settled. Under the temporal modes, an exposure close to a half stop can still change it, and `settled` then turns false. |
| The sea life (`packages/island/life/SeaLife.ts`, `FloorLife.ts`) | Each creature's pose, each plant's sway and the swimmers' shadows on the floor are functions of the scene clock and of a layout that the land determines, with no history: a paused page never moves them, a scene jump draws what a fresh load draws. They need no switch. |
| The ambient probes' fade after what people built changed them (`packages/render/lighting/AmbientVolume.ts`) | A paused clock ends it at once, as a cut does, so a paused page draws the changed probes; while it runs, `settled` is false. |
| The falling leaves (`packages/island/world/FallingLeaves.ts`) | Off under the switch: they are not created, so `settled` never waits for them. |
| The lens's optional effects (`packages/render/post/LensEffects.ts`) | The depth of field, the film grain and the chromatic aberration hold no state and stay as chosen: the grain's seed steps with the scene clock, so a paused page holds it. The motion blur reads the velocity, which `aa=off` has none of, so it is never drawn. |
| The HDR output (`packages/render/post/HdrOutput.ts`) | Off: the canvas is SDR unless the address names `hdr=on`, since a tool's page reads none of the player's settings. |

A new history-dependent effect follows `docs/bindings/verifying-rendering-changes.md`, History.

## Settled

`__THREE_GAME_DIAGNOSTICS__.settled` is updated every frame, in every anti-aliasing mode. It is true
once the paused page will draw the same frame from then on. A capture therefore waits for it instead
of for a fixed time or frame count (`packages/render/post/Settled.ts`).

- It reuses the temporal rest's key (camera, scene clock, render and output sizes, epoch:
  `TemporalRest.ts`).
- It becomes true once that key, the redraw counts of the sun's maps and a forced lightning strike
  have stayed the same for the tier's `restSettle` frames (8). In addition, no sky bake or
  transition may be in progress, nothing may be pending (a periodic bake that is due, the refracted
  sun's map lagging behind its light, a queued redraw of the sun's shadow, an asynchronous pipeline
  compile), and the loading screen must have faded out.
- Under `taa`, `gt` and `fsr3`, the temporal rest must also have converged on quiet frames
  only.
- Any change of the key turns it false: a camera move, a resize, a seek, `establishScene`, or any
  scene event, which increments the epoch under `aa=off` too.

`__THREE_GAME_DIAGNOSTICS__.settle` says why the page is not settled yet: `frames` of `need`,
`stable`, `shown`, `pending` (names), `since` (the frame on which it turned true) and, under the
temporal modes, `stale`. `stale` means the rest converged across a refresh: increment the epoch
(`__PONLAI__.taa.epoch.bump()`) and wait again.

## A paused page's frame queue

In the test mode, a paused page keeps at most two rendered frames queued on the GPU
(`packages/render/post/FramePacer.ts`, "A paused page's queue"). The tools' headless browser has no
vsync and no frame-rate limit. Without this bound, two pages sharing the GPU each queued hundreds of
frames of work, and every readback (the pre-exposure's, a probe's radiance) and every screenshot
waited behind that work.

The bound changes how many frames per second a paused page draws, never what it draws: the parity
views and the probe readings are the same bytes with and without it. A running page is not bounded,
and neither is a paused page loaded with `testMode=0`. A held frame is an animation frame on which
the page does not advance its frame loop (`docs/bindings/writing-tools-and-checks.md`, Build, on
waiting for rendered frames).
