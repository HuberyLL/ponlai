"""The islanders' skinned body, posed from a clip's frames without Blender's scene: where its skin is, frame by frame.

A module of the clips' build (tools/characters/README.md), used by retarget.py and contact.py
inside Blender. The steps that keep a clip's body out of the ground and out of itself (the floor,
the feet, the arms) need the skin as it is drawn at every frame and at every trial pose, many
times a frame; posing through Blender's scene and its evaluated meshes would take minutes. So the
body is read once from the rig's meshes and skinned here as the page skins it: each vertex moved
by its four heaviest bones' turns since their rest, by weight (linear blend skinning), with numpy.

The meshes are the bare islander's, as the motion check reads it (tools/island/verify-motions.mjs
`PARTS`): the head, the body (with the arms and hands), the chest, the hips, the legs and the bare
feet. Each vertex belongs to the bone that moves it most (its main bone), and the regions below
group those bones into the parts that can touch: the trunk, each thigh, each shin, each upper arm
and each forearm, each hand.
"""
import bpy
import numpy as np
from mathutils import Matrix

# the bare islander's meshes, those the motion check reads
PARTS = ('Hanming_Head', 'Hanming_Body', 'Hanming_Chest', 'Hanming_Hips', 'Hanming_Legs', 'Hanming_FeetBare')
TRUNK = ('Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'Shoulder.R')


def region(bone):
	"""The part a bone moves: trunk, thigh.L, shin.L, foot.L, upperarm.L, forearm.L, hand.L (and .R)."""
	if bone in TRUNK: return 'trunk'
	part, _, side = bone.partition('.')
	names = {'UpperLeg': 'thigh', 'LowerLeg': 'shin', 'Foot': 'foot', 'UpperArm': 'upperarm', 'LowerArm': 'forearm'}
	if part in names: return f'{names[part]}.{side}'
	if side: return f'hand.{side}'  # the wrist and the fingers
	return 'trunk'


class Body:
	"""The rig's rest and the body's skin: its vertices' rest places, weights, main bones and triangles."""

	def __init__(self, T):
		self.order = [b.name for b in T.data.bones]  # parents first
		self.index = {n: i for i, n in enumerate(self.order)}
		self.parent = {b.name: b.parent.name if b.parent else None for b in T.data.bones}
		rest = {b.name: b.matrix_local.copy() for b in T.data.bones}
		self.rest = rest
		self.local = {n: (rest[self.parent[n]].inverted() @ rest[n]) if self.parent[n] else rest[n].copy() for n in rest}
		self.rest_inv = np.array([np.array(rest[n].inverted()) for n in self.order])
		verts, joints, weights, tris = [], [], [], []
		for name in PARTS:
			o = bpy.data.objects[name]
			m = o.data
			groups = {g.index: g.name for g in o.vertex_groups}
			base = len(verts)
			for v in m.vertices:
				verts.append(tuple(o.matrix_world @ v.co))
				gw = sorted(((g.weight, groups[g.group]) for g in v.groups if groups.get(g.group) in self.index and g.weight > 0), reverse=True)[:4]
				total = sum(w for w, _ in gw) or 1.0
				joints.append([self.index[n] for _, n in gw] + [0] * (4 - len(gw)))
				weights.append([w / total for w, _ in gw] + [0.0] * (4 - len(gw)))
			m.calc_loop_triangles()
			tris.extend(tuple(base + i for i in t.vertices) for t in m.loop_triangles)
		self.verts = np.array(verts)
		self.joints = np.array(joints, dtype=np.int64)
		self.weights = np.array(weights)
		self.tris = np.array(tris, dtype=np.int64)
		self.main = [self.order[j] for j in self.joints[:, 0]]
		self.regions = np.array([region(b) for b in self.main])
		self._homo = np.hstack([self.verts, np.ones((len(verts), 1))])

	def where(self, *names):
		"""The vertices of the regions named (indices)."""
		return np.nonzero(np.isin(self.regions, names))[0]

	def pose(self, basis):
		"""A frame's bones in the armature's frame (Matrix by name), from its basis (retarget.py's
		[turn, place] per bone; a place is keyed on Body and the feet alone)."""
		M = {}
		for n in self.order:
			q, loc = basis[n]
			b = Matrix.Translation(loc if n == 'Body' or n.startswith('Foot.') else (0, 0, 0)) @ q.to_matrix().to_4x4()
			p = self.parent[n]
			M[n] = (M[p] @ self.local[n] if p else self.local[n]) @ b
		return M

	def skin(self, M, idx=None):
		"""The vertices (all, or those of idx) where the pose M puts them."""
		S = np.array([np.array(M[n]) for n in self.order]) @ self.rest_inv
		J = self.joints if idx is None else self.joints[idx]
		W = self.weights if idx is None else self.weights[idx]
		V = self._homo if idx is None else self._homo[idx]
		out = np.zeros((len(V), 3))
		for k in range(4):
			out += W[:, k:k + 1] * np.einsum('vij,vj->vi', S[J[:, k]], V)[:, :3]
		return out
