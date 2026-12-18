"""Lifts a clip's body out of the ground, key by key, by what of its trunk lies under the ground.

A module of the clips' build (tools/characters/README.md), run inside Blender by build.py. The
body's moves are scaled by the legs' lengths, right for a stance but too deep for a body on the
ground (lying, it sinks some 25 cm into it), so the clips that sit, lie or work low down have it
lifted: at each key the trunk's lowest point (the body, chest, hips and head meshes, as skinned)
is measured, and the body is raised by what lies under the ground, and MARGIN more, in the
armature's frame. Only the body's place changes: the legs are joined to the feet again in the page
(packages/island/characters/Legs.ts).
"""
import bpy
from mathutils import Vector

# the trunk's meshes, measured as skinned
PARTS = ('Hanming_Body', 'Hanming_Chest', 'Hanming_Hips', 'Hanming_Head')
# the height (m) the trunk's lowest point is lifted to
MARGIN = 0.01


def run(clips):
	"""Lifts each clip named; returns {clip: [lift per key (m)]}."""
	arm = bpy.data.objects['CharacterArmature']; arm.data.pose_position = 'POSE'
	parts = [o for o in bpy.data.objects if o.type == 'MESH' and o.name in PARTS]
	assert len(parts) == len(PARTS), f'the trunk meshes {PARTS} are not all in the file'
	sc = bpy.context.scene
	body = arm.pose.bones['Body']
	out = {}
	for name in clips:
		act = bpy.data.actions[name]
		arm.animation_data_create(); arm.animation_data.action = act
		if len(act.slots): arm.animation_data.action_slot = act.slots[0]
		f0, f1 = (int(round(x)) for x in act.frame_range)
		lifts = {}
		for f in range(f0, f1 + 1):
			sc.frame_set(f)
			dg = bpy.context.evaluated_depsgraph_get()
			lo = 1e9
			for o in parts:
				e = o.evaluated_get(dg); m = e.to_mesh()
				for v in m.vertices: lo = min(lo, (o.matrix_world @ v.co).z)
				e.to_mesh_clear()
			lifts[f] = max(0.0, MARGIN - lo)
		for f in range(f0, f1 + 1):
			sc.frame_set(f)
			bpy.context.view_layer.update()
			mat = body.matrix.copy()
			mat.translation = mat.translation + (arm.matrix_world.inverted().to_3x3() @ Vector((0, 0, lifts[f])))
			body.matrix = mat
			bpy.context.view_layer.update()
			body.keyframe_insert('location', frame=f)
		print('FLOOR', name, 'most lift', round(max(lifts.values()), 3), 'frames', f1 - f0 + 1)
		out[name] = [lifts[f] for f in range(f0, f1 + 1)]
	arm.animation_data.action = None
	for pb in arm.pose.bones: pb.location = Vector(); pb.rotation_quaternion.identity()
	return out
