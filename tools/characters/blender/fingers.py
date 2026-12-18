"""Relaxes a clip's hands: each finger curled a little toward the palm and drawn a little together.

A module of the clips' build (tools/characters/README.md), run inside Blender by build.py. The
retarget leaves the fingers at the rig's rest (straight and fanned out, a flat open hand), since
the source's own curl read as claws on our fingers; this turns each finger's joints by the same
amount in every frame. The curl adds to what a clip has, so a clip is relaxed once.
"""
import math

import bpy
from mathutils import Quaternion, Vector

# degrees each joint (1: the knuckle, 2, 3) curls toward the palm, by finger: a hand at rest curls
# more toward the little finger
CURL = {'Index': (12, 18, 12), 'Middle': (16, 22, 14), 'Ring': (20, 26, 16), 'Pinky': (24, 30, 18)}
# the share of its fan-out from the middle finger each finger's knuckle gives up
CLOSE = 0.5
# the thumb's joints brought in toward the palm (degrees about their own bend axis)
THUMB = (0, 12, 10)


def run(clips, scale=1.0):
	"""Relaxes the hands of each clip named, every angle above times `scale` (0: as they rest)."""
	T = bpy.data.objects['CharacterArmature']
	sc = bpy.context.scene
	rest = {b.name: b.matrix_local.to_quaternion() for b in T.data.bones}
	dirs = {b.name: (b.matrix_local.to_3x3() @ Vector((0, 1, 0))).normalized() for b in T.data.bones}
	turns = {}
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
				turns[n] = q
		for j, a in enumerate(THUMB, 1):
			if a: turns[f'Thumb{j}.{s}'] = Quaternion((1, 0, 0), -math.radians(a * scale))

	for act in bpy.data.actions:
		if act.name not in clips: continue
		T.animation_data_create(); T.animation_data.action = act
		if len(act.slots): T.animation_data.action_slot = act.slots[0]
		f0, f1 = (int(round(x)) for x in act.frame_range)
		for f in range(f0, f1 + 1):
			sc.frame_set(f)
			for n, q in turns.items():
				pb = T.pose.bones[n]
				pb.rotation_mode = 'QUATERNION'
				pb.rotation_quaternion = pb.rotation_quaternion @ q
				pb.keyframe_insert('rotation_quaternion', frame=f)
		print('FINGERS', act.name, f1 - f0 + 1, 'frames')
	T.animation_data.action = None
	for pb in T.pose.bones:
		pb.rotation_quaternion = Quaternion(); pb.location = Vector()
