"""Exports the file's clips as <dir>/Motions.gltf: the rig's bones and one animation per action, no mesh.

A module of the clips' build (tools/characters/README.md), run inside Blender by build.py, last:
it removes every object but the armature. Each frame of each action is sampled, in the order of the
actions' names.
"""
import os

import bpy


def run(out):
	os.makedirs(out, exist_ok=True)
	arm = bpy.data.objects['CharacterArmature']
	for o in list(bpy.data.objects):
		if o != arm: bpy.data.objects.remove(o)
	arm.data.pose_position = 'POSE'
	arm.animation_data_create()
	arm.animation_data.action = None
	for tr in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(tr)
	# the exporter takes the actions on the NLA tracks
	for act in sorted(bpy.data.actions, key=lambda a: a.name):
		tr = arm.animation_data.nla_tracks.new(); tr.name = act.name
		strip = tr.strips.new(act.name, int(act.frame_range[0]), act)
		if len(act.slots): strip.action_slot = act.slots[0]
		tr.mute = True
	bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'Motions.gltf'), export_format='GLTF_SEPARATE',
		export_animations=True, export_animation_mode='ACTIONS', export_skins=True, export_yup=True, export_apply=False,
		export_force_sampling=True, export_optimize_animation_size=False, use_selection=False)
	print('EXPORTED', sorted((f, os.path.getsize(os.path.join(out, f))) for f in os.listdir(out)))
