"""Relaxes a clip's hands: each finger curled a little toward the palm and drawn a little together.

A module of the clips' build (tools/characters/README.md), read by retarget.py inside Blender.
The retarget gives the fingers none of the source's turns (its relaxed curl, on our straight and
fanned-out fingers, read as claws); instead each finger's joints are turned by these amounts in
every frame, from the rig's rest, before the arms are kept out of the body (contact.py), which
tests the hands as curled.
"""
import math

from mathutils import Quaternion, Vector

# degrees each joint (1: the knuckle, 2, 3) curls toward the palm, by finger: a hand at rest curls
# more toward the little finger
CURL = {'Index': (12, 18, 12), 'Middle': (16, 22, 14), 'Ring': (20, 26, 16), 'Pinky': (24, 30, 18)}
# the share of its fan-out from the middle finger each finger's knuckle gives up
CLOSE = 0.5
# the thumb's joints brought in toward the palm (degrees about their own bend axis)
THUMB = (0, 12, 10)


def turns(T, scale=1.0):
	"""Each finger joint's turn (by bone name), relative to its rest, every angle above times
	`scale` (0: as they rest)."""
	rest = {b.name: b.matrix_local.to_quaternion() for b in T.data.bones}
	dirs = {b.name: (b.matrix_local.to_3x3() @ Vector((0, 1, 0))).normalized() for b in T.data.bones}
	out = {}
	for s in 'LR':
		for finger, angles in CURL.items():
			for j, a in enumerate(angles, 1):
				n = f'{finger}{j}.{s}'
				# the bend axis is the bone's own X: a turn of -a about it brings the tip toward the palm
				q = Quaternion((1, 0, 0), -math.radians(a * scale))
				if j == 1 and finger != 'Middle':
					# toward the middle finger's direction, about the axis across the two, in the bone's frame
					w = dirs[n].rotation_difference(dirs[f'Middle1.{s}'])
					w = Quaternion(w.axis, w.angle * CLOSE * scale)
					q = (rest[n].inverted() @ w @ rest[n]) @ q
				out[n] = q
		for j, a in enumerate(THUMB, 1):
			if a: out[f'Thumb{j}.{s}'] = Quaternion((1, 0, 0), -math.radians(a * scale))
	return out
