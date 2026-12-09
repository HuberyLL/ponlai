---
name: removing-motion-stutters
description: Finds and removes stutters in animated creatures and other simulated motion, such as an animal that freezes for a moment and jumps on, a body that twitches from side to side, a turn that starts at full speed, or a swimmer stroking on the spot against a wall, when the motion is meant to be smooth and every existing check passes. Reads the state the renderer draws every frame, judges it with two rules (a step out of proportion to the last, an angle whose rate jumps), finds the cause by tracing one animal, fixes it in the simulation, and proves the check by planting an old fault back. Use with any stepped or interpolated simulation drawn by a real-time renderer (three.js first) whenever moving things are said to hitch, stutter, jitter, snap or get stuck.
---

# Removing motion stutters

Something that moves on screen hitches, though every check of where it goes passes. The method:
read what each frame draws, find the frames that read as a stutter with two rules, trace one
animal to the cause, fix the simulation at the source, and prove the check by putting an old fault
back.

## Rules for the whole task

- Judge the drawn state, the values the renderer reads this frame (the place and angles between
  two steps, the bend a shader applies), never the simulation's own state. A smooth state at 20
  steps a second can still be drawn as straight pieces with kinks, and a state that moves can be
  drawn standing still.
- Read every frame at the display's rate, for every animal, from data, not from video. A clip
  shows that something is wrong; the per-frame numbers show which animal, which frame and which
  quantity.
- Never loosen a threshold to make a case pass. Set it so that the quickest motion the design
  wants passes and the stutter fails, then fix what fails.
- Prove a new check by planting a fault it is for and seeing it fail with the expected message.
- Some stutters leave no trace in the simulation's data: uneven frame pacing, and motion vectors
  or temporal anti-aliasing that smear or drag a moving object. Measure frame times or capture a
  clip for those (step 6).

## The project's facts: the binding

Steps marked "(binding: X)" need facts about the project: where the drawn state is read, the check
that reads it and its constants, how to trace one animal, the faults to plant, and how to measure
frame pacing. Read section X of `docs/bindings/removing-motion-stutters.md` when you reach the
step. If the project's `AGENTS.md` or `CLAUDE.md` names another file for this skill, that file
wins.

No binding: find the place where the renderer reads each animal's state (the interpolation
between steps, the uniforms or instance attributes it writes), write a headless loop that steps the
simulation at 60 frames a second and reads that state, and offer to write what you found as the
binding when the work ends.

## Workflow

Copy this checklist and keep it up to date:

```text
- [ ] 1. Read the drawn state every frame
- [ ] 2. Count the stutters with two rules
- [ ] 3. Trace one animal to the cause
- [ ] 4. Fix at the source
- [ ] 5. Prove the check
- [ ] 6. Check what the data cannot see
```

### 1. Read the drawn state every frame (binding: Drawn state)

Step the simulation as the page does, at 60 frames a second, and at each frame read every animal's
drawn sample: its place, each angle the renderer applies (heading, pitch, roll, a head, a body's
bend) and its mode (flying, standing, under water) when it has one. Keep the last three samples of
each animal.

### 2. Count the stutters with two rules (binding: Thresholds)

1. A step out of proportion: within one mode, a frame's step is more than k times the last
   frame's plus a small slack, or the other way round. This catches a freeze followed by a jump, a
   sudden stop and a teleport. Skip the frames where the mode changes, and a last frame cut short.
2. An angle's rate that jumps: the second difference of an angle over three frames, wrapped to a
   half turn, is over a limit. This catches a turn that starts or stops at its fastest.
3. Set the limits from the quickest smooth motion the design wants: measure it, then allow about
   twice that. A bird's quick peck must pass, a turn from rest at full rate must fail.
4. Add the kind's own measures where the two rules miss a stutter: a shape that reverses quickly
   (a body bending one way and back within a fraction of a second), or a drawn speed that says the
   animal swims while its place stands still.
5. Count by kind and state and what jumped, each with its first case and its place, and report a
   rate a member a minute so worlds of different sizes compare.

### 3. Trace one animal to the cause (binding: Trace)

Take the busiest animal of the worst kind and print its drawn sample and the simulation's terms
for a few seconds around its stutters. Read the trace before you guess. When several terms could
cause it, switch one off at a time behind a temporary switch and count again: the term whose
removal clears the count is the cause. Remove the switches and the trace before you commit.

### 4. Fix at the source (binding: Fixes)

The causes found most often, and their fixes:

- A state change that spends its first step without moving: the step that starts the new state
  also moves the animal.
- A correction applied to the place (pushed up out of the ground, held at a wall): correct the
  velocity instead, by a rate the animal could reach, and let the place follow.
- A turn or a motion from rest that eases toward its target with a first-order approach starts at
  its fastest rate: use a critically damped spring, which starts and ends at rest.
- A fixed step coarser than the frame draws a quick motion as straight pieces with a kink at each
  step: step at least as often as the frames, when the cost allows, or smooth what is drawn.
- A quantity divided by a small speed (a curvature from a turn rate) blows up as the animal slows:
  divide by at least its cruise speed, and filter what reaches the drawn shape.
- A feeler that probes along the heading, whose push turns the heading, feeds back into itself
  over uneven ground: probe finer than the obstacles and in directions fixed in the world, or look
  along the way the animal is turning.
- An animal blocked at a wall that keeps its speed strokes on the spot; one that keeps its heading
  stays pressed there: after the slide, its speed is what the slide let through and it turns along
  the wall at most its own turn rate, and no rate it stores grows past that limit.

### 5. Prove the check (binding: Planted faults)

Put one of the old faults back (the line that a fix added, removed again), run the check on one
world and see it fail with the message you expect, then restore the line. Do this for each kind of
rule the check holds.

### 6. Check what the data cannot see (binding: Frame time)

When the counts are clean and the motion still looks uneven, measure frame times on the page (the
spread, not only the mean) and look at a clip with and without temporal anti-aliasing. Uneven frame
pacing and smeared motion vectors are the renderer's, not the simulation's.

Why the method works this way, and the sources: [background.md](background.md).
