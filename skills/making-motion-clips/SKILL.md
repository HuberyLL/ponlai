---
name: making-motion-clips
description: Makes a character's animation clips from motion capture and finds what is wrong with them, when a limb passes through the body, a leg twitches, a head whips round in a loop, a figure sinks into the ground or floats, feet slide, a clip pops as it passes to the next, or the pace is uneven or slow. Treats the captured take as the baseline, builds every clip from a manifest so that it can be made again, checks all clips with the field's fixed measures of motion quality instead of one tool for each fault somebody notices, chooses cut points by pose distance, leaves the joins between clips to blends at run time, sets each clip's pace from real-world figures, and looks at every frame before calling a clip done. Use whenever clips are made, retargeted, recut or replaced for a rigged character in a real-time renderer (three.js first), or when animation that came from capture is said to twitch, clip through itself, slide, pop or drag.
---

# Making motion clips

A character plays clips cut from people's captured motion. A clip can be wrong in ways nobody has
pointed out yet, and a fix for one fault can plant another. The method: keep the take as the
baseline, build every clip from a manifest, check all of them with fixed measures, and look at
every frame.

## Rules for the whole task

- The take is the baseline. Whatever the finished clip has that its take does not is either a
  named step of the build, written in the manifest, or a defect. The build compares each clip
  with its take and lists every difference with the step that explains it.
- Find faults with the fixed measures below, over every clip and every frame, from the data.
  Never write a tool for one fault somebody saw: what a person noticed is a sample of what is
  wrong, and the same measure finds the rest.
- Take each limit from the raw takes (their most, with a margin; gaits apart from the rest), never
  from what looks right. Never loosen a limit to make a clip pass. A clip that cannot meet one
  states why where its limit is written.
- A take can carry a fault itself, and a limit read from the takes is blind to it: measurement
  noise, a head whose frame the skeleton's fit left turned, an actor's soft body where the
  character's is rigid. Such a rule takes its limit from the body (a joint's range, what the eye
  sees), and the takes are read only to find the cause: a fault that holds through every take of
  one actor, standing included, is the fit's, not the performance's.
- A rule is proved by planting its fault and seeing it found. A rule that has never failed proves
  nothing.
- A correction and the rule that judges it must not share one model. A step that moves the arms
  out of the body's volumes passes a rule that uses the same volumes, by construction: the stills
  are its judge.
- Numbers that pass are not the end. Look at every frame of every clip and of every join on a
  contact sheet, and say what the figure is seen doing. A clip that passes and does not look like
  a person doing the thing is not done.
- The clips are made again from the takes by one command. Nobody edits the built file.
- Choose the take before fixing the clip. A take at the wrong pace, or of a slightly different
  action, costs more to correct than another take costs to find.

## The project's facts: the binding

Steps marked "(binding: X)" need facts about the project: the clips and what each is for, where
the takes come from, the manifest and the build, the check and its limits, how to look at a clip,
and how the character's code plays the clips. Read section X of
`docs/bindings/making-motion-clips.md` when you reach the step. If the project's `AGENTS.md` or
`CLAUDE.md` names another file for this skill, that file wins.

No binding: find the file the character's clips load from and the code that plays them, list the
clips and what each is for, and offer to write what you found as the binding when the work ends.

## The measures

| Measure | What it reads | A usual cause |
| --- | --- | --- |
| Spike, jerk | A bone's turn or place that jumps for a frame or two, or changes at once | A leg solved to its full length, a constraint switching on, a key lost |
| Loop | A loop's last frame against its first; a bone quicker at the seam than in the rest of the loop | A cut where the two poses differ; one gesture in a short loop, which repeats as a tic |
| Join | The poses either side of each change of clip the character's code can make | Clips from different takes; a movement with no way in or out |
| Ground | A part below the ground; the whole figure above it; a planted foot that slides | The floor set from the wrong point; a foot copied by angle onto a foot of another shape |
| Penetration | Any part of a limb inside the trunk, the head or another limb, the folds at the groin and the armpit left out | The character's build differs from the actor's; an actor's flesh gives where a thigh folds against the chest, a rigid skin does not |
| Posture | The head held turned or tilted against the chest for a second or more | The fit of the take's skeleton left a bone's own frame turned; a stretch in which the actor looks aside |
| Tremor | A joint's place shaking above a few hertz, more than the eye sees in a still figure plus a share of the joint's own travel | The capture's measurement noise, kept or folded in by resampling without a low-pass |
| Joint | A knee or an elbow bent sideways or backwards | A retarget that copies turns a hinge cannot make |
| Pacing | The clip's length, how long nothing moves, the speed at its ends, a gait's ground speed | A careful actor; a cut that keeps the preparation or the settling |

## Workflow

### 1. Say what each clip is for and how long it takes (binding: Clips, Pacing)

List the clips the character's code plays and how each follows the others. Give each a pace from
real-world figures: a gait's ground speed, how long a healthy adult takes to sit down, to rise, to
lie down. Cite only what a source you opened states. Where none is found, measure several takes of
the action and write the range as measured, and never a range that leaves the measurements out.

### 2. Choose the takes (binding: Takes)

Read the capture library's index for the action; look at several takes by different people before
choosing. Prefer one continuous take for clips that follow each other (down, there, up): they
share a pose and a place. A way up is its own capture, never a way down played backwards: the
weight moves the wrong way. A gait's take has the ground speed the character moves at, so that it
plays at its captured rate.

### 3. Cut by search (binding: Cuts)

Take a fit's offset out of a take before anything reads it: where an actor's head sits turned
through all of that actor's takes, the mean turn and tilt against the chest are the skeleton's
fit, not the performance. A search that compares two actors' takes with the offset left in counts
it as a turn of the neck and picks its frames by it.

Choose each cut by pose distance over a short window, velocities included: a loop's two ends, the
frame a clip hands over to the next. Record the frames found in the manifest. A loop is long
enough that nothing in it stands out: measure the quickest gesture against the rest of the loop
and reject a cut that keeps one. Where an actor fidgets every few seconds, the calmest two seconds
loop better than four that hold a look to one side. Close a loop that is nearly still by
spreading what its end lacks of its start over the whole of it: a blend at its end gives a slow
drift back in a third of a second, as a nod each time round.

Low-pass each take before it is resampled, as biomechanics filters captured motion: a Butterworth
run forward and backward, each joint's turn as a quaternion, never its Euler angles. Read each
clip's cut-off from its stretch's spectrum: above the bands that stand clear of the noise's floor,
below those that hold only the floor. A tremor rule judges what is left, and its limit comes from
what the eye sees, never from the takes, whose noise is the tremor.

### 4. Retarget, each correction a named step (binding: Steps)

Carry the take to the rig, then correct only what the character's own build makes wrong, each
correction a step with an option in the manifest:

- Legs solved to their feet reach softly near their full length, or a straight leg bends and
  straightens with the capture's noise.
- A foot is aimed along its own length, ankle to toe, when the rig's foot is one piece.
- The ground is where the feet stand flat, not the lowest point of any frame.
- An arm inside the body is turned out at the shoulder by the least angle that clears it, eased
  in and out over several frames.
- A hinge bends only as a hinge.

### 5. Check, then compare with the take (binding: Check, Comparison)

Run the check on every clip and read its flags by measure. Read the comparison for differences no
step explains. Fix the cause in the step that made it, or choose another take or cut.

### 6. A slow clip (binding: Pacing)

A clip outside its pace is corrected in this order: a take at an ordinary pace; then the stretches
where nothing happens cut away (the preparation, a pause, the settling); then played faster by a
small stated share, and never where the body falls.

### 7. Leave the joins to the character's code (binding: Runtime)

Do not bake one clip's end into the next clip's start: a baked join is a second motion nobody
captured. The code that plays the clips blends each change for as long as the two poses are apart,
so that no bone turns quicker than people turn it, and a clip only has to start near where the one
before ends. A movement too far from the stand for a blend gets its own way in and way out. Starts
and stops of a gait take about a step, as people's do.

### 8. Look (binding: Preview)

Make a contact sheet of every frame of each changed clip and of each sequence the code plays,
before and after, from a view that shows the fault. Say what is seen.

### 9. Prove the check and report (binding: Planted faults)

Plant a fault for each rule added or changed and see it found. Report the flags before and after
by measure, each limit that a clip states an exception to and why, the takes used and rejected,
and the sheets.
