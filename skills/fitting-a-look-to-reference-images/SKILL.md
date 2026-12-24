---
name: fitting-a-look-to-reference-images
description: Brings a rendered frame close to the reader's own reference images, or puts right one that looks wrong (too dark, flat, a colour cast, the distance too clear or too milky, a material that does not sit with the rest), by finding the layer that causes each gap and fitting the lighting, atmosphere and post-processing parameters (exposure, tone mapping, sun and sky light, ambient balance, haze and fog, white balance, colour grading). Keeps materials at real values and never tunes one to make up for the lighting, takes still, lossless, unfiltered reference images with their sun position and hour recorded, diagnoses before changing anything, measures by region class and view geometry, works upstream first, checks a function's form before fitting it, stops when a fit does not converge, and judges the whole frame. Use with any physically based renderer (three.js WebGPU first), whenever a look is matched to reference images or photographs, a frame looks wrong, or a new material needs its values.
---

# Fitting a look to reference images

Your reference images show the lighting, colour and atmosphere you aim for, and your frame does not.
This skill finds which parameters cause the gap and fits their values to many measured points. It
fits lighting, atmosphere and post-processing parameters only: a material keeps the real thing's
values ([Material values](#material-values)), and content is chosen by eye beside the reference
images. With no reference image at hand, the table in step 3 still says where to look first. Why
each rule holds: [background.md](background.md).

## Rules most often broken without notice

- Take each reference image for the fit: lossless, at native resolution, with nothing overlaid on
  it, and with its time, weather and sun position written down. A flaw in a reference image never
  shows in the measurements; it shows as a fit that does not converge.
- Diagnose before you change anything. Spend the first part of the work (on a full scene, an hour
  or two) only measuring: where each gap comes from, and which change can reduce it.
- Every measurement carries its view geometry: the angle between the view and the sun, the sun's
  elevation, and the region class (sunlit ground, shadow, sky near the sun, distant land, sea). A
  measurement compared at the wrong geometry makes every fit built on it wrong.
- Work upstream first: exposure and tone mapping, then sun and sky light, then atmosphere and fog,
  then the large surfaces, then the small ones. Fit the main weather (a clear day) before the
  others.
- Check the function's form before you fit its parameters. If the reference's curve has a shape that
  the parameter cannot produce, no value fits.
- Run a short trial before a long fit. A long run that starts from a wrong assumption fails only at
  its end.
- When a fit does not converge, the method is wrong: stop and report the readings. Do not force
  parameters past their sensible range to make it converge.
- Never fit a material's values to a finished frame, and never tune one to make up for the lighting,
  the atmosphere or the post-processing. It absorbs their errors and breaks each time they change.
- Set nothing aside silently. Write down, with the reason, every gap you leave, every measurement
  you drop and every parameter you could not move.

## The project's facts: the binding

Steps marked "(binding: X)" need facts about the project: its views and how to reach a given sun
position and weather, its tools for measuring regions, where its look parameters are and how to set
them, its thresholds for good enough, and where measured values are recorded. When you reach the
step, read section X of `docs/bindings/fitting-a-look-to-reference-images.md`. If the project's
`AGENTS.md` or `CLAUDE.md` names another file for this skill, that file wins.

If there is no binding, find each fact in the project (its capture and probe tools, the look's
tables or settings, its debug handles) and ask the user for what you cannot find, above all the
threshold for good enough. When the work ends, offer to write what you found as the binding, one
section per step.

## Workflow

Copy this checklist and keep it up to date:

```text
- [ ] 0. Get the reference images
- [ ] 1. Match the views
- [ ] 2. Measure by region class
- [ ] 3. Diagnose each gap
- [ ] 4. Plan the order and the acceptance measurements
- [ ] 5. Check the form
- [ ] 6. Short run, then the fit
- [ ] 7. Judge the whole frame
- [ ] 8. Record
```

### 0. Get the reference images

If the images are given, skip this step, but check them against it and ask for what is missing.

1. Choose sources of the quality you aim for: photographs of the kind of place you are making, or
   screenshots you take yourself from games or films. Never use images found online: they are
   recompressed, resized and often colour-graded again.
2. Save lossless images at the display's native resolution: PNG, or the screenshot tool's
   uncompressed copy (many tools save JPEG by default). Use standard dynamic range output with HDR
   off, and leave brightness and gamma at their defaults. An image saved any other way is not the
   image a viewer sees.
3. Turn off everything overlaid on the image: the user interface, filters and photo-mode looks,
   vignette, depth of field, film grain, chromatic aberration, motion blur and lens dirt. Keep the
   source's own tone mapping and colour grading: they are part of its look. Use the source's highest
   quality settings, with dynamic resolution and upscaling off where it allows.
4. Take still images: pause, or use a photo mode with time frozen, so that you can take a view
   again. Keep a photo mode's field of view and exposure at their defaults, and write down any that
   you change.
5. With each image, write down what step 1 needs: the time of day, the weather, the sun's elevation
   and its angle to the view (estimated from the shadows when the source does not show it), the
   settings and the field of view. What you do not write down when you take the image cannot be
   recovered.
6. Take sets, not single images: one view at several hours and weathers. Each image should hold
   the region classes that step 2 measures (sunlit ground and its shadow, sky near and away from the
   sun, distant land, sea).
7. Keep the images out of the repository and within their licence. Images from a game and other
   people's photographs are for comparison only, never shipped.

### 1. Match the views (binding: Views)

1. For each reference image, write down its view geometry: where the sun stands (its elevation, and
   its angle to the view direction), the weather, the time of day, and what the image holds.
2. Set up a view of your scene with the same geometry: the same sun elevation and angle to the
   view, the same weather, and a framing with the same region classes. Render a paused, reproducible
   frame (the project's test or still mode), not a running one.
3. Where no view of yours can match a reference's geometry, do not use that reference for numbers.
   Compare it by eye only, and say so.

### 2. Measure by region class (binding: Measure)

1. Mark the same region classes in each reference and in your frame: sunlit ground, its shadow, sky
   near and away from the sun, distant land, sea, a large mass of plants. Place each box over one
   kind of light, never over mixed sunlight and shadow.
2. Measure each region in both images: the median Oklab lightness, chroma and hue of its pixels
   (`uv run tools/kit/img.py stats <image> --box <name>=x,y,w,h --oklab --split`), and the ratios
   that carry the lighting (lit against shadowed, sky against ground, distant against near).
3. Record one measurement per region per view: the view geometry, the region class, the reference's
   values, your values and the gap. Where the renderer offers them, also read your frame's values
   from the renderer (`tools/kit/probe.mjs`: the exposure, the lights, linear radiance over a box).
   They tell a lighting gap apart from a post-processing gap.

### 3. Diagnose each gap

1. Order the gaps by layer: exposure and tone mapping, sun and sky light, atmosphere and fog, large
   surfaces, small surfaces. A gap that every region shares is upstream (exposure, tone mapping,
   white balance). A gap that only shadowed areas show is in the ambient light. A gap that grows
   with distance is in the atmosphere. The table below names the layer to check first for what a
   viewer sees; stop at the first cause you find.
2. For each gap, name the parameter that can reduce it ([look-parameters.md](look-parameters.md)
   lists this renderer's), and test that it does: move the parameter once in each direction, render,
   and check whether the gap changes and nothing else changes more. A parameter that does not change
   the gap is not the cause.
3. A gap that no lighting, atmosphere or post-processing parameter can change lies in a material's
   model or values, or in the content. Check the material as [Material values](#material-values)
   says. Hand a gap in the content back with the readings.

| What looks wrong | Check first | Then | Last |
| --- | --- | --- | --- |
| The whole frame too dark or too bright; a grey card off its expected value | Exposure: its key value and what it meters | The tone curve's mid grey | Never the albedos |
| One kind of surface too dark (the grass in sun) | Exposure, then the key light against the ambient light | The material's shading model: does it lack light transmitted through the leaf? | Its values, only if outside the real range |
| Shadowed areas too dark or too bright against sunlit ones | The ambient light: sky brightness, bounce light, ambient grade | Occlusion strength; local tone mapping, shadow contrast | Not the albedos |
| A colour cast over everything | White balance; the key light's and the sky's colour | The colour grade | Not the materials |
| One hue off across the whole frame (every green too yellow) | The lighting's colour; the colour grade's hue band for that hue | The class's values, together, within the real range | Never one material alone |
| The distance too clear, too milky or the wrong colour | The atmosphere: haze or fog density, height, colour | Exposure | Not the far materials |
| Highlights clip; the sky burns out | The exposure's highlight limit; the tone curve's shoulder | Bloom | Not the sky's own brightness alone |
| The frame flat or grey | Tone curve contrast; local tone mapping | Ambient light against key light | Not the materials' contrast |
| The night looks like a darker day | The night treatment: night exposure, the Purkinje shift, the night white balance | The night lighting | Not the materials |
| Right at noon, wrong at one time of day or in one weather | The parameter keyframed by that time of day or weather | | Never the materials |
| One material wrong while all others are right in the same lighting | The material's shading model (transmitted light, fuzz, a wet film) | Its values against the real range | |

### 4. Plan the order and the acceptance measurements

1. List the parameters to fit in upstream order, the main weather and hour first.
2. Choose the acceptance measurements: the measurements that decide good enough, spread over the
   views and region classes. Before fitting, set the threshold for each from what a viewer notices
   side by side (binding: Judge).
3. Write down the stop conditions: the residual above which the fit has failed, and each parameter's
   sensible range.

### 5. Check the form

Before you fit a parameter's coefficients, compare the shapes. Plot the gap against what the
parameter varies with (the sun's elevation, the distance, the brightness). If the reference's curve
rises where yours is flat, or falls by another law (exponential against linear with distance, a toe
against a straight line), no coefficient value removes the gap. Change the form, or report that the
parameter cannot fit it, before any fit.

### 6. Short run, then the fit (binding: Parameters)

1. Short run: one or two views, two or three parameter values, a few minutes. Check that the gap
   changes the way the diagnosis said, that the renders are reproducible, and how long one point
   takes.
2. Then fit: many points (every measurement of every view the parameter affects, across the hours
   at which it has keyframes), by least squares on the gaps, in units that match what a viewer sees
   (stops for light, Oklab distance for colour). Fit one layer at a time, in the order of step 4.
3. After each layer, measure everything again: the downstream layers were set on the old input.
4. When the residual stays above its stop condition, or a parameter reaches the end of its range,
   stop. Report the measurements, the residual and what you tried. Do not move to another parameter
   to force the fit.

### 7. Judge the whole frame (binding: Judge)

1. Look at each reference and your frame side by side at full size, then at the region statistics.
2. Good enough means that the region statistics lie within the visible threshold set in step 4, or
   that no difference is seen side by side. About four in five acceptance measurements passing is a
   pass; write the rest down, and do not iterate on them.
3. Stop once good enough holds: a residual far under the threshold leaves nothing to find.
4. Do not reopen a gap that an earlier round closed.

### 8. Record (binding: Record)

- Write the fitted values where the project keeps its look's numbers.
- In the change's notes, write the measurements and their residuals before and after, the
  measurements that did not pass, the gaps set aside and why, and any parameter that could not
  change its gap.

## Material values

A material holds the real thing's values and is never part of a fit. To write a new one, or to check
one that step 3 names (binding: Material values):

1. Find the real values: the albedo (diffuse colour, linear), the roughness and, for leaves and thin
   things, how much light passes through. Take them from a published measurement, credited, or from a
   photograph in even daylight with a colour chart in the frame (white-balanced and exposed on the
   chart's grey patches, read in linear values).
2. Write the values and their source beside the material.
3. Check them against the range that real examples of that kind cover, and against the neighbouring
   materials. A value outside the range is a mistake in the source or a departure. Write a departure
   down with its reason; never leave it in silently.
4. Look at the material first under neutral, known lighting: an 18 % grey card, a grey ball, a chrome
   ball and a colour chart beside it, a neutral exposure and no grade. The grey card must land where
   the lighting says it should.
5. Then look at it in the main view at the main weather and hour, and then in the others. Build it on
   the shared lighting model, so the same light reaches it as every other surface.
