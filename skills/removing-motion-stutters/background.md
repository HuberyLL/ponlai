# Removing motion stutters: background

Why the method in [SKILL.md](SKILL.md) works this way, the typical cases behind it, and the
sources.

## Why the drawn state

A simulation stepped at a fixed rate is drawn between its last two steps. Glenn Fiedler's
["Fix Your Timestep!"](https://gafferongames.com/post/fix_your_timestep/) describes this: the
renderer interpolates between the previous and the current physics state. What the eye sees is the
interpolated state, so a check of the steps alone misses two kinds of stutter. Within a step, the
interpolation draws a straight piece, and a quick motion becomes a polyline with a kink at each
step. Between two steps, a state that did not move for one step draws as a freeze for that step,
then a jump. Reading the drawn state at the display's rate sees both.

## Why two rules

Most stutters are either in the place (a freeze, a jump, a stop) or in an angle (a turn that starts
or stops at its fastest). A ratio of consecutive steps finds the first without knowing the
animal's speed: a smooth motion changes its step a little from frame to frame, a stutter by a
factor. The slack keeps a near-still animal's tiny steps from failing on their ratio. The second
difference of an angle is its change of rate in a frame: a smooth turn builds its rate over
several frames, a stutter changes it at once. A limit about twice the quickest wanted motion keeps
deliberate quick motion (a bird's peck) passing while a turn from rest at full rate fails.

## Typical cases

- An animal changing state (starting to land, starting to dive) spends the first step of the new
  state setting up and not moving: a freeze of one step, then a jump.
- A correction pushes the place out of the ground: the place jumps by the correction in one frame.
  The same correction on the velocity, at a rate the animal can reach, moves it smoothly.
- A head, a turn or a lean eases toward its target by a fixed share each frame. Such a first-order
  approach starts at its fastest rate, a jump in the angle's rate. A critically damped spring
  starts and ends at rest and does not overshoot.
- A body's bend follows its curvature, the turn rate over the speed. A slow animal divides small
  corrections by a small speed, and its body whips from side to side while its heading barely
  moves.
- Containment, as Craig Reynolds describes it in
  ["Steering Behaviors For Autonomous Characters"](https://www.red3d.com/cwr/steer/gdc99/),
  predicts the character's future position and steers it back when that position leaves the
  allowed region. Over uneven ground, a probe ahead along the heading moves with each turn, and its
  push, which turns the heading, feeds back into itself: the animal swings from side to side. A
  probe in directions fixed in the world has no such loop.
- An animal held at a wall that keeps its speed strokes on the spot. One that keeps its heading
  stays pressed there. One whose stored turn rate grows with each blocked step spins.

## When the data is clean and the motion is not

The renderer adds its own unevenness. Frames that arrive at uneven intervals make even motion look
uneven; the spread of frame times shows it, not their mean. Temporal anti-aliasing reprojects the
last frame by motion vectors; an object whose motion vectors are wrong, or are overwritten by a
surface drawn over it, smears or drags. A clip compared with and without temporal anti-aliasing
shows it.
