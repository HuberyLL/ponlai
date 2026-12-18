"""Loads the islanders' rig and skinned body from the shipped model into an empty Blender file.

A module of the clips' build (tools/characters/README.md), run inside Blender by build.py, first.
The clips are keyed on the rig of `public/characters/hanming-hips/Hanming.gltf` (CharacterArmature,
with every body part skinned to it): the model the game wears, exported from Blender, so its glTF
importer's default bone orientation (made for files Blender exported) gives back the bones' rest
matrices as they were made, which every key of a clip is relative to. floor.py measures the skinned
trunk meshes, at their basis shape (the file's shape-key weights are 0).
"""
import bpy
from mathutils import Matrix


def load(path):
	bpy.ops.wm.read_factory_settings(use_empty=True)
	bpy.ops.import_scene.gltf(filepath=path)
	arm = bpy.data.objects.get('CharacterArmature')
	assert arm and arm.type == 'ARMATURE', f'{path} holds no CharacterArmature'
	assert (arm.matrix_world - Matrix.Identity(4)).to_3x3().median_scale < 1e-6, 'the rig is not at identity'
	for a in list(bpy.data.actions): bpy.data.actions.remove(a)
	if arm.animation_data: arm.animation_data.action = None
	print('RIG', path, len(arm.data.bones), 'bones', len([o for o in bpy.data.objects if o.type == 'MESH']), 'meshes')
	return arm
