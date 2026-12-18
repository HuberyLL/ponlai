"""Carries clips cut from motion-capture takes over to the islanders' rig, as actions on CharacterArmature.

A module of the clips' build (tools/characters/README.md), run inside Blender by build.py. The
source is a BVH cut by tools/characters/cut.py from CMU's MotionBuilder-friendly release, its first
frame the take's T pose; its joints are renamed to the names of `BVH_NAMES` (Quaternius's
universal humanoid rig's) and mapped onto ours by `MAP`. Our rig is the Ultimate Modular
Characters kit's: its feet are IK targets under the root, not children of the shins.

For each frame of a clip:
- a mapped bone takes the source bone's turn since its rest pose (the T pose of the cut's first
  frame), in world space, applied to our bone's rest after the two rest poses are aligned by the
  bone's direction to its child (from a T pose, the hands turn as they are);
- the body (our Body, their pelvis) and the ankles move as the source's do, scaled by the ratio
  of the legs' lengths, from our own rest;
- our Foot, one rigid piece with its toes, takes the source foot's turn and then lies along the
  source's line from its ankle to its toes' tip (the source's toes bend);
- each ankle is raised out of the ground: by what of its foot's skin lies under the ground, and
  for a calf on the ground by what of its shin's skin does (`CALF`);
- with the option floor, the body is lifted until the lowest skin of its trunk and hips is MARGIN
  above the ground; where a knee would bend past FOLD, the body is raised until it does not;
- each leg is solved by two-bone IK from the hip the body gives to that ankle, the knee off the
  line between them toward the source's knee and toward our thigh's front (`KNEE_AHEAD`), its
  reach nearing the leg's full length softly (`SOFT`), and the thigh turned about its length so
  that the knee bends as a hinge; our Foot is put at the ankle.
The lift and the ankles' raises are found for every frame first, then spread over the frames
around (`spread_over`: without a jump where a need starts or stops), and the frames made with
them. The skin is the bare islander's, posed as the page poses it (body.py). The fingers do not
take the source's turns (its relaxed curl, on our straight fingers, read as claws) but
fingers.py's curl. Once a clip's frames are made, its arms are turned out of its body and the ground
(contact.py), before a loop is closed and again after a join. Keys: a rotation on every bone, a
location on Body and the feet, at 30 frames a second.

A clip's options (tools/characters/motions.json, `retarget`; numbers are floats):
- tpose: the clip's first frame is a T pose, taken as the source's rest and dropped (the build
  sets it on every clip, since cut.py writes one);
- from, to: the frames of the source kept, counted after the T pose; reverse: played backwards;
- start, end: a clip made before it in the same run; this clip begins at that clip's last frame
  or ends at its first, turning into its own pose over `join` frames (15) with a smoothstep;
- at: a clip made before it; this clip is moved along the ground so its body starts where that
  clip's body ends (that clip's own place, before its joins);
- home: a share of the clip; from there on it is moved along the ground to end with its body over
  the rest's (a way up that ends a step aside);
- alongside: the arms laid alongside the body, straight, that many degrees out from its sides (a
  body lying on a bed as wide as its shoulders); armsin: from that share of the clip on (brought
  in with a smoothstep), armsout: let out until that share;
- armsback: degrees the arms are turned back about the chest's side axis, in every frame (a
  stance whose hands hang ahead of the thighs);
- loop: frames over which the last frame is brought onto the first;
- floor, fingers, cycle: set by the build from the manifest (the clip's `floor`; its `fingers`,
  the curl's share; a clip whose last frame is its first, a loop or a gait's cycle, whose lift,
  raises and arms' turns spread round its seam);
- stance: the feet's distance from the middle, times; lift: the feet's height off their lowest,
  times; gain: the trunk's and arms' swing about the clip's mean pose and the body's bob, times;
  sink: the body's fall below its rest height, times; stride: each foot's distance ahead of or
  behind the body, times (where a leg would no longer reach, the body is lowered until it reaches
  with REACH of its length).
A clip named with a leading _ only serves the others (an `at` that would otherwise wait on a clip
made after it) and is not kept.
"""
import math
import re

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

import contact
import fingers
from body import Body

# a lengthened stride's leg straightened at most to this share of its length
REACH = 0.985
# the share of a leg's length over which its reach nears the full length (soft IK): the ankle of a
# leg stretched to its full length stays about a third of this short of where it is asked to be
SOFT = 0.02
# the floor: the height (m) the lowest point of the trunk and the hips is lifted to
MARGIN = 0.01
# metres: how far ahead of the line from the hip to the ankle the knee is taken to lie when the
# capture's leg is straight (its own knee's offset from that line is added): a straight leg asked
# to bend (an ankle raised out of the ground) bends its knee forward, and one bent clearly follows
# the capture's knee
KNEE_AHEAD = 0.05
# metres an ankle may be raised to lift its shin's skin out of the ground
CALF = 0.1
# degrees a knee bends at most: the captures' deepest (160). Our thigh is shorter than our shin
# where the captures' are as long, so a squat that brings the hip as near the ankle as the
# capture's bends our knee further: the body is raised until the knee bends no further
FOLD = 160.0
# frames over which the floor's lift and the ankles' raise are spread: a moving maximum that many
# frames each way (the lift's, LIFT_PEAK; the ankles', FOOT_PEAK: 0.1 s), then a Gaussian smoothing
# SPREAD frames each way (0.2 s)
LIFT_PEAK, FOOT_PEAK, SPREAD = 1, 3, 6
# frames after a frame shared with another clip (a join's) over which the arms' clearing comes in
HOLD = 5

# our bone <- theirs, and the child each aims at (ours, theirs) to align the rest poses
# The trunk, neck, head and shoulders take the source's turns only (no aim): their rest shapes are
# ours, which the body was modelled on. The fingers are not mapped: the source's relaxed curl,
# turned onto our straight fingers, read as claws (they take fingers.py's curl instead).
MAP = {'Body': ('pelvis', None, None), 'Abdomen': ('spine_01', None, None), 'Torso': ('spine_02', None, None),
	'Chest': ('spine_03', None, None), 'Neck': ('neck_01', None, None), 'Head': ('Head', None, None)}
for s, ss in (('L', 'l'), ('R', 'r')):
	MAP[f'Shoulder.{s}'] = (f'clavicle_{ss}', None, None)
	MAP[f'UpperArm.{s}'] = (f'upperarm_{ss}', f'LowerArm.{s}', f'lowerarm_{ss}')
	MAP[f'LowerArm.{s}'] = (f'lowerarm_{ss}', f'Wrist.{s}', f'hand_{ss}')
	MAP[f'Wrist.{s}'] = (f'hand_{ss}', f'Middle1.{s}', None)
	MAP[f'UpperLeg.{s}'] = (f'thigh_{ss}', f'LowerLeg.{s}', f'calf_{ss}')
	MAP[f'LowerLeg.{s}'] = (f'calf_{ss}', None, None)
	MAP[f'Foot.{s}'] = (f'foot_{ss}', None, None)

Y = Vector((0, 1, 0))

def rot_of(m):
	return m.to_3x3().normalized().to_quaternion()


def spread_over(xs, cyclic, peak):
	"""A need per frame spread over the frames around: the most within `peak` frames, then smoothed by
	a Gaussian SPREAD frames wide each way, so a need that starts or stops at once grows and fades
	without a jump. A steady rise or fall is followed to within `peak` frames' change (the lift's is
	short: a wider maximum holds a body that is lowering to the ground or rising from it clear of
	the ground); a short peak is met as more frames around it hold it (the ankles': a toe that dips
	for a frame or two at a push-off). A cyclic clip's last frame is its first."""
	n = len(xs)
	at = (lambda j: j % (n - 1)) if cyclic and n > 1 else (lambda j: min(max(j, 0), n - 1))
	most = [max(xs[at(j)] for j in range(i - peak, i + peak + 1)) for i in range(n)]
	kernel = [math.exp(-0.5 * (d / (SPREAD / 2)) ** 2) for d in range(-SPREAD, SPREAD + 1)]
	return [sum(k * most[at(i + d)] for k, d in zip(kernel, range(-SPREAD, SPREAD + 1))) / sum(kernel) for i in range(n)]

# a CMU BVH's joints (its MotionBuilder-named release) under the rig library's names; the extra
# spine and neck joints follow the ones mapped
BVH_NAMES = {'Hips': 'pelvis', 'Head': 'Head',
	'LowerBack': 'spine_01', 'Spine': 'spine_02', 'Spine1': 'spine_03', 'Neck': 'neck_01'}
for s, ss in (('Left', 'l'), ('Right', 'r')):
	BVH_NAMES.update({f'{s}Shoulder': f'clavicle_{ss}', f'{s}Arm': f'upperarm_{ss}', f'{s}ForeArm': f'lowerarm_{ss}', f'{s}Hand': f'hand_{ss}',
		f'{s}UpLeg': f'thigh_{ss}', f'{s}Leg': f'calf_{ss}', f'{s}Foot': f'foot_{ss}', f'{s}ToeBase': f'ball_{ss}'})

def import_source(path):
	# a BVH, its own frame rate kept: a cut by cut.py is at 30 frames a second
	objs, acts = set(bpy.data.objects), set(bpy.data.actions)
	bpy.ops.import_anim.bvh(filepath=path, global_scale=0.01, use_fps_scale=False, update_scene_fps=False, update_scene_duration=False)
	new = [o for o in bpy.data.objects if o not in objs]
	S = next(o for o in new if o.type == 'ARMATURE')
	for b in S.data.bones:
		if b.name in BVH_NAMES: b.name = BVH_NAMES[b.name]
	return S, new, [a for a in bpy.data.actions if a not in acts]

def assign(obj, act):
	obj.animation_data_create()
	obj.animation_data.action = act
	if act and getattr(act, 'slots', None) and len(act.slots): obj.animation_data.action_slot = act.slots[0]

def run(sources, keep=False):
	"""Makes the clips of `sources`, a list of (BVH path, [(clip name, options)]), in order.

	Without `keep` every action already in the file goes first; with it, only those made again.
	"""
	T = bpy.data.objects['CharacterArmature']
	assert (T.matrix_world - Matrix.Identity(4)).to_3x3().median_scale < 1e-6, 'our armature is not at identity'
	sc = bpy.context.scene
	sc.render.fps = 30
	# the clips made again go first: a new clip of the same name would be renamed beside them
	if T.animation_data: T.animation_data.action = None
	remade = {name for _path, clips in sources for name, _opt in clips}
	for a in list(bpy.data.actions):
		if not keep or a.name in remade: bpy.data.actions.remove(a)
	kept = [a.name for a in bpy.data.actions]
	print('OUR BONES', len(T.data.bones), 'mapped', len(MAP), 'unmapped', [b.name for b in T.data.bones if b.name not in MAP])

	t_rest = {b.name: b.matrix_local.copy() for b in T.data.bones}
	t_rot = {n: m.to_quaternion() for n, m in t_rest.items()}
	t_pos = {n: m.translation.copy() for n, m in t_rest.items()}
	t_parent = {b.name: b.parent.name if b.parent else None for b in T.data.bones}
	t_local = {n: (t_rest[t_parent[n]].inverted() @ t_rest[n]) if t_parent[n] else t_rest[n].copy() for n in t_rest}
	ORDER = [b.name for b in T.data.bones]  # parents first
	# the skinned body: the floor's trunk and hips (the thighs' skin, which a seat rests on; the
	# shins and the feet are the feet step's), the shins, and each foot's skin in its bone's rest frame
	body = Body(T)
	low = body.where('trunk', 'thigh.L', 'thigh.R')
	shins = {s: body.where(f'shin.{s}') for s in 'LR'}
	sole = {s: (np.array(t_rot[f'Foot.{s}'].inverted().to_matrix()) @ (body.verts[body.where(f'foot.{s}')] - np.array(t_pos[f'Foot.{s}'])).T) for s in 'LR'}
	def foot_low(s, q):
		# the height of the foot's lowest skin above its bone's head, the foot turned to q
		return float((np.array(q.to_matrix()) @ sole[s])[2].min())
	acted = {}  # per clip, what the build's own steps did at each frame (compare.py)

	made = []
	ends = {}  # each clip's body at its last frame, in the armature's frame (at)
	finals = {}  # the keys of each clip made, for a clip that follows it (start, end)
	s_rot = s_pos = C = l1 = l2 = K = None  # the source's rest (rest_from)
	for path, clips in sources:
		S, s_objs, s_acts = import_source(path)
		# the importer leaves the clips on NLA tracks, which would play over the action sampled
		if S.animation_data:
			for tr in list(S.animation_data.nla_tracks): S.animation_data.nla_tracks.remove(tr)
		W = S.matrix_world
		def rest_from(pose):
			# the source's rest: its rest pose, or a T pose it stands in (tpose); our rest is a T pose
			nonlocal s_rot, s_pos, C, l1, l2, K
			s_rot = {n: rot_of(m) for n, m in pose.items()}
			s_pos = {n: m.translation.copy() for n, m in pose.items()}
			# the rest poses aligned: C turns our rest direction onto theirs
			C = {}
			for ours, (theirs, aim_t, aim_s) in MAP.items():
				if ours.startswith('Wrist'):
					# no fingers in a mocap BVH: from a T pose the hand turns as it is, else it aims along its bone
					C[ours] = Quaternion() if tpose else (t_pos[aim_t] - t_pos[ours]).rotation_difference(s_rot[theirs] @ Y)
				elif aim_t:
					C[ours] = (t_pos[aim_t] - t_pos[ours]).rotation_difference(s_pos[aim_s] - s_pos[theirs])
				else:
					C[ours] = Quaternion()
			# the legs' lengths and their ratio
			l1 = {s: (t_pos[f'LowerLeg.{s}'] - t_pos[f'UpperLeg.{s}']).length for s in 'LR'}
			l2 = {s: (t_pos[f'Foot.{s}'] - t_pos[f'LowerLeg.{s}']).length for s in 'LR'}
			sl = (s_pos['calf_l'] - s_pos['thigh_l']).length + (s_pos['foot_l'] - s_pos['calf_l']).length
			K = (l1['L'] + l2['L']) / sl
			print('LEGS ours', round(l1['L'], 3), round(l2['L'], 3), 'theirs', round(sl, 3), 'ratio', round(K, 3))
		tpose = False
		rest_from({**{b.name: W @ b.matrix_local for b in S.data.bones},
			**{f'tip_{ss}': W @ Matrix.Translation(S.data.bones[f'ball_{ss}'].tail_local) for ss in 'lr'}})
		print('SOURCE', path.rsplit('/', 1)[1], 'bones', len(S.data.bones), 'scale', [round(x, 4) for x in W.to_scale()], 'pelvis', [round(x, 3) for x in s_pos['pelvis']], 'head', [round(x, 3) for x in s_pos['Head']], 'actions', len(s_acts))
		for name, options in clips:
			opt = {k: (v if k in ('start', 'end', 'at') else float(v)) for k, v in options.items()}
			stance, gain, lift = opt.get('stance', 1.0), opt.get('gain', 1.0), opt.get('lift', 1.0)
			alongside = math.radians(opt['alongside']) if 'alongside' in opt else None
			assert len(s_acts) == 1, f'{path}: {len(s_acts)} actions, not one'
			act = s_acts[0]
			act.name = 'source:' + path.rsplit('/', 1)[1]  # the new clip may take the same name
			assign(S, act)
			f0, f1 = (int(round(x)) for x in act.frame_range)
			def sample(f):
				sc.frame_set(f)
				bpy.context.view_layer.update()
				# the bones, and the toes' tips (the toe bone's end)
				out = {pb.name: (W @ pb.matrix).copy() for pb in S.pose.bones}
				for ss in 'lr': out[f'tip_{ss}'] = W @ Matrix.Translation(S.pose.bones[f'ball_{ss}'].tail)
				return out
			if opt.get('tpose'):
				# the source's first frame is a T pose: the rest the turns are taken from; from and to
				# count the frames after it
				tpose = True
				rest_from(sample(f0))
				f0 += 1
			f0, f1 = f0 + int(opt.get('from', 0)), (f0 + int(opt['to']) if 'to' in opt else f1)
			# the source's pose at every frame
			samples = [sample(f) for f in range(f0, f1 + 1)]
			if opt.get('reverse'): samples.reverse()
			spread = abs(samples[0]['foot_l'].translation.x - samples[0]['foot_r'].translation.x)
			rise = sum(sm['pelvis'].translation.z for sm in samples) / len(samples)
			floor = {ss: min(sm[f'foot_{ss}'].translation.z for sm in samples) for ss in 'lr'}
			# at=Clip: the clip moved along the ground so that its body starts where that clip's ends
			shift = Vector()
			if 'at' in opt:
				shift = ends[opt['at']] - (t_pos['Body'] + (samples[0]['pelvis'].translation - s_pos['pelvis']) * K)
				shift.z = 0
			floor_on = bool(opt.get('floor'))
			curl = fingers.turns(T, opt.get('fingers', 0.0)) if opt.get('fingers') else {}
			stride = opt.get('stride', 1.0)
			lowered = 0.0
			# home=f: from that share of the clip on, the body and the feet are moved along the ground so
			# that it ends with its body over the rest's (a way up that ends a step aside)
			homing = Vector()
			if 'home' in opt:
				homing = -((samples[-1]['pelvis'].translation - s_pos['pelvis']) * K + shift)
				homing.z = 0
			base_shift = shift
			# two passes over the frames: the first finds how far each frame's body must be lifted
			# (the floor) and each ankle raised (its foot or its calf in the ground); those are spread over the
			# frames around (a moving maximum, then smoothed: never less than a frame needs, and
			# without a jump where a need starts or stops, which a lift made frame by frame has where
			# the lowest point moves from one part to another); the second makes the frames with them
			fixed = None
			for pass_ in range(2):
				last, lifts, feet, frames = {}, [], [], []
				needs = {'lift': [], 'ankle': {'L': [], 'R': []}}
				for k_, sm in enumerate(samples):
					if 'home' in opt:
						w = min(max((k_ / max(len(samples) - 1, 1) - opt['home']) / (1 - opt['home']), 0), 1)
						shift = base_shift + homing * (w * w * (3 - 2 * w))
					sp = {n: m.translation for n, m in sm.items()}
					world = {}
					for ours, (theirs, _a, _b) in MAP.items():
						world[ours] = (rot_of(sm[theirs]) @ s_rot[theirs].inverted()) @ C[ours] @ t_rot[ours]
					# our foot is one rigid piece, toes and all, where the capture's toes bend: it takes the
					# capture's foot's turn, then turns so that the capture's line from its ankle to its
					# toes' tip lies as it does in the take (at a push-off the toes stay flat on the ground
					# while the foot pitches over them: a rigid foot that took the foot's pitch alone would
					# dig its toes in)
					for s, ss in (('L', 'l'), ('R', 'r')):
						rest_line = s_pos[f'tip_{ss}'] - s_pos[f'foot_{ss}']
						line = sp[f'tip_{ss}'] - sp[f'foot_{ss}']
						took = (rot_of(sm[f'foot_{ss}']) @ s_rot[f'foot_{ss}'].inverted()) @ rest_line
						world[f'Foot.{s}'] = took.rotation_difference(line) @ world[f'Foot.{s}']
					# the arms laid alongside the body, straight, `alongside` degrees out from its sides
					# (armsin=f: from that share of the clip on; armsout=f: until that share), turned
					# with our chest: the rest's arms (straight out to the sides) turned down about the
					# chest's forward axis
					u = k_ / max(len(samples) - 1, 1)
					reach_in = 1.0
					if 'armsin' in opt: reach_in = min(max((u - opt['armsin']) / (1 - opt['armsin']), 0), 1)
					if 'armsout' in opt: reach_in = 1 - min(max(u / opt['armsout'], 0), 1)
					reach_in = reach_in * reach_in * (3 - 2 * reach_in)
					# the arms turned `armsback` degrees back about the chest's side axis (hands that a
					# take's stance holds ahead of the thighs, by the side of them)
					if 'armsback' in opt:
						chest = world['Chest'] @ t_rot['Chest'].inverted()
						back = Quaternion(chest @ Vector((1, 0, 0)), math.radians(opt['armsback']))
						for n in ('UpperArm.L', 'LowerArm.L', 'Wrist.L', 'UpperArm.R', 'LowerArm.R', 'Wrist.R'): world[n] = back @ world[n]
					if alongside is not None and reach_in > 0:
						chest = world['Chest'] @ t_rot['Chest'].inverted()
						for s, sign in (('L', 1), ('R', -1)):
							down = chest @ Quaternion((0, 1, 0), sign * (math.pi / 2 - alongside))
							for n in (f'UpperArm.{s}', f'LowerArm.{s}', f'Wrist.{s}'): world[n] = world[n].slerp(down @ t_rot[n], reach_in)
					# a lengthened stride: the body lowered as far as its farthest leg needs to reach; the
					# floor: the body lifted until its trunk and legs are out of the ground. Each solves the
					# legs again from the body's new place (a lift moves the hips' skin, which the thighs
					# carry, by more or less than the body: it is repeated until the lowest point settles)
					drop, folded = 0.0, 0.0
					lifted = fixed['lift'][k_] if fixed else 0.0
					calf = {'L': 0.0, 'R': 0.0}  # each ankle raised further, for its shin's skin
					rose = {'L': 0.0, 'R': 0.0}  # each ankle raised in all
					for attempt in range(12):
						short = fold = 0.0
						M, basis = {}, {}
						for n in ORDER:
							p = t_parent[n]
							base = (M[p] @ t_local[n]) if p else t_local[n].copy()
							if n == 'Body':
								move = (sp['pelvis'] - s_pos['pelvis']) * K
								# the bob about the clip's mean height, by the gain
								move.z += (sp['pelvis'].z - rise) * K * (gain - 1)
								# a fall below the rest height `sink` times as deep
								move.z += min(sp['pelvis'].z - s_pos['pelvis'].z, 0) * K * (opt.get('sink', 1.0) - 1)
								move.z += lifted + folded - drop
								m = Matrix.LocRotScale(t_pos[n] + move + shift, world[n], None)
							elif n.startswith('Foot.'):
								m = Matrix.LocRotScale(ankle[n[-1]], world[n], None)
							elif n.startswith('UpperLeg.'):
								s = n[-1]; ss = s.lower()
								hip = base.translation.copy()
								move = (sp[f'foot_{ss}'] - s_pos[f'foot_{ss}']) * K
								# the feet `stance` as far from the middle, and lifted `lift` as high off their lowest
								move.x = (sp[f'foot_{ss}'].x * stance - s_pos[f'foot_{ss}'].x) * K
								# the foot `stride` as far ahead of or behind the body (the source walks along -y)
								move.y = ((sp[f'foot_{ss}'].y - sp['pelvis'].y) * stride + sp['pelvis'].y - s_pos[f'foot_{ss}'].y) * K
								move.z += (sp[f'foot_{ss}'].z - floor[ss]) * K * (lift - 1)
								target = t_pos[f'Foot.{s}'] + move + shift
								# the foot raised out of the ground: its own skin, and its shin's (a calf
								# resting on the ground, measured below)
								rose[s] = fixed['ankle'][s][k_] if fixed else max(0.0, -(target.z + foot_low(s, world[f'Foot.{s}']))) + calf[s]
								target.z += rose[s]
								d = target - hip
								closest = math.sqrt(l1[s] ** 2 + l2[s] ** 2 + 2 * l1[s] * l2[s] * math.cos(math.radians(FOLD)))
								if d.length < closest - 1e-4:
									# how far the hip must come up for the knee to bend no further than FOLD
									fold = max(fold, d.z + math.sqrt(max(closest ** 2 - d.x ** 2 - d.y ** 2, 0.0)))
								if stride != 1 and d.length > (l1[s] + l2[s]) * REACH:
									# how far the hip must come down for the leg to reach with REACH of its length
									flat = math.hypot(d.x, d.y)
									need = abs(d.z) - math.sqrt(max(((l1[s] + l2[s]) * REACH) ** 2 - flat ** 2, 0.0))
									short = max(short, need)
									lowered = max(lowered, drop + need)
								# the leg's reach nears its full length softly: a straight leg's knee angle changes
								# without bound with the distance to the ankle, so a leg held straight (a stand, a
								# lying body) would bend and straighten with the capture's noise
								full = l1[s] + l2[s]
								soft = full * SOFT
								dist = d.length if d.length <= full - soft else full - soft * math.exp(-(d.length - (full - soft)) / soft)
								dn = d.normalized()
								# the knee bends toward the capture's knee, off the capture's line from its
								# hip to its ankle (scaled), and KNEE_AHEAD toward our thigh's front
								sd = (sp[f'foot_{ss}'] - sp[f'thigh_{ss}']).normalized()
								bend = sp[f'calf_{ss}'] - sp[f'thigh_{ss}']
								bend = (bend - sd * bend.dot(sd)) * K
								front = (world[n] @ t_rot[n].inverted()) @ Vector((0, -1, 0))
								bend = bend + KNEE_AHEAD * front
								bend = bend - dn * bend.dot(dn)
								if bend.length < 1e-5: bend = Vector((0, -1, 0)) - dn * Vector((0, -1, 0)).dot(dn)
								bend.normalize()
								along = (l1[s] ** 2 - l2[s] ** 2 + dist ** 2) / (2 * dist)
								knee[s] = hip + dn * along + bend * math.sqrt(max(l1[s] ** 2 - along ** 2, 0.0))
								ankle[s] = hip + dn * dist
								q = world[n]
								q = (q @ Y).rotation_difference(knee[s] - hip) @ q
								# the thigh turned about its own length until its front lies in the plane the
								# knee bends in: the knee is a hinge (a thigh that kept the capture's twist
								# would bend its knee sideways where our legs' proportions move the knee)
								# (the knee's front, across the thigh: away from the shin, and toward the bend
								# where the leg is straight and the shin gives no direction)
								u = (knee[s] - hip).normalized()
								f_ = (q @ t_rot[n].inverted()) @ Vector((0, -1, 0))
								f_ = f_ - u * f_.dot(u)
								b_ = (knee[s] - ankle[s]) + bend * KNEE_AHEAD
								b_ = b_ - u * b_.dot(u)
								if f_.length > 1e-6 and b_.length > 1e-6: q = f_.rotation_difference(b_) @ q
								m = Matrix.LocRotScale(hip, q, None)
							elif n.startswith('LowerLeg.'):
								s = n[-1]
								q = world[n]
								q = (q @ Y).rotation_difference(ankle[s] - knee[s]) @ q
								m = Matrix.LocRotScale(base.translation, q, None)
							elif n in world:
								m = Matrix.LocRotScale(base.translation, world[n], None)
							elif n in curl:
								m = base @ curl[n].to_matrix().to_4x4()
							else:
								m = base
							if n == 'Body': knee, ankle = {}, {}
							M[n] = m
							b = base.inverted() @ m
							q = b.to_quaternion()
							if n in last and last[n].dot(q) < 0: q.negate()
							last[n] = q
							basis[n] = [q, b.translation.copy()]
						if stride != 1 and attempt == 0:
							drop += short
							continue
						again = fold > 1e-4
						folded += fold
						if floor_on and not fixed:
							lo = float(body.skin(M, low)[:, 2].min())
							want = max(0.0, lifted + MARGIN - lo)
							if abs(want - lifted) > 1e-4:
								lifted = want
								again = True
						# a shin in the ground: its ankle raised by the depth over the share of the way from
						# the hip to the ankle at which its lowest skin lies (as far as raising the ankle
						# moves that point when the leg turns about the hip), so a calf of a leg stretched
						# out on the ground rests on it (at most CALF)
						for s in ('LR' if not fixed else ''):
							shin = body.skin(M, shins[s])
							i = int(shin[:, 2].argmin())
							if shin[i, 2] < -1e-4:
								hp, an = np.array(M[f'UpperLeg.{s}'].translation), np.array(ankle[s])
								share = float(np.dot(shin[i] - hp, an - hp) / max(np.dot(an - hp, an - hp), 1e-9))
								if calf[s] < CALF:
									calf[s] = min(CALF, calf[s] - shin[i, 2] / min(max(share, 0.5), 1.0))
									again = True
						if not again: break
					lifts.append(lifted + folded)
					needs['lift'].append(lifted + folded)
					for s in 'LR': needs['ankle'][s].append(rose[s])
					feet.append(rose['L'] + rose['R'])
					frames.append(basis)
					body_end = M['Body'].translation.copy()
				if pass_ == 0:
					cyclic = bool(opt.get('cycle'))
					fixed = {'lift': spread_over(needs['lift'], cyclic, LIFT_PEAK), 'ankle': {s: spread_over(needs['ankle'][s], cyclic, FOOT_PEAK) for s in 'LR'}}
			# the trunk's and the arms' swing about the clip's mean pose, by the gain (the legs are
			# solved, the body's and the feet's places were scaled above)
			if gain != 1:
				for n in ORDER:
					if not re.match(r'Abdomen|Torso|Chest|Neck|Head|Shoulder|UpperArm|LowerArm', n): continue
					mean = Quaternion((0, 0, 0, 0))
					for basis in frames: mean = mean + basis[n][0]
					mean.normalize()
					for basis in frames:
						axis, angle = (mean.inverted() @ basis[n][0]).to_axis_angle()
						if angle > math.pi: angle -= 2 * math.pi
						basis[n][0] = mean @ Quaternion(axis, angle * gain)
			# the arms out of the body and the ground (contact.py)
			cleared = contact.clear(frames, body, bool(opt.get('cycle'))) if not name.startswith('_') else [0.0] * len(frames)
			# a loop's last frame is its first: what is left of the gap is spread over the last frames
			if 'loop' in opt:
				span = int(opt['loop'])
				worst = max(ORDER, key=lambda n: frames[-1][n][0].rotation_difference(frames[0][n][0]).angle)
				gap = frames[-1][worst][0].rotation_difference(frames[0][worst][0]).angle
				step = max((frames[-1][n][1] - frames[0][n][1]).length for n in ORDER)
				for k in range(span + 1):
					basis = frames[len(frames) - 1 - span + k]
					w = k / span; w = w * w * (3 - 2 * w)
					for n in ORDER:
						q = basis[n][0] @ (frames[-1][n][0].inverted() @ frames[0][n][0]) if k < span else frames[0][n][0]
						basis[n] = [basis[n][0].slerp(q, w), basis[n][1] + (frames[0][n][1] - frames[-1][n][1]) * w] if k < span else [frames[0][n][0].copy(), frames[0][n][1].copy()]
				print('  LOOP', name, 'closed over', span, 'frames: gap', round(math.degrees(gap), 2), 'deg (' + worst + ')', round(step * 1000, 1), 'mm')
			# a clip that follows another begins at that clip's last frame (start=Clip), or ends at its
			# first (end=Clip): its first or last `join` frames turn from that pose into its own
			for key, at in (('start', 0), ('end', -1)):
				if key not in opt: continue
				other = finals[opt[key]][-1 if at == 0 else 0]
				span = int(opt.get('join', 15))
				for k in range(span):
					i = k if at == 0 else len(frames) - 1 - k
					w = k / span; w = w * w * (3 - 2 * w)
					for n in ORDER:
						q, loc = frames[i][n]
						frames[i][n] = [other[n][0].slerp(q, w), other[n][1].lerp(loc, w)]
				print('  JOINED', name, key, opt[key], 'over', span, 'frames')
			# a join turns between two poses each out of the body, and may pass through it: the arms
			# are cleared again, the frame shared with the other clip kept as it is, the HOLD frames
			# after it turned by as much less as they are near (a smoothstep)
			if ('start' in opt or 'end' in opt) and not name.startswith('_'):
				hold = [1.0] * len(frames)
				for key, at in (('start', 0), ('end', -1)):
					if key not in opt: continue
					for k in range(HOLD):
						w = k / HOLD
						hold[k if at == 0 else len(frames) - 1 - k] *= w * w * (3 - 2 * w)
				again = contact.clear(frames, body, False, hold)
				cleared = [a + b for a, b in zip(cleared, again)]
			finals[name] = frames
			ends[name] = body_end
			new = bpy.data.actions.new(name)
			assign(S, None)
			assign(T, new)
			for pb in T.pose.bones: pb.rotation_mode = 'QUATERNION'
			for k, basis in enumerate(frames):
				for pb in T.pose.bones:
					q, loc = basis[pb.name]
					pb.rotation_quaternion = q
					pb.keyframe_insert('rotation_quaternion', frame=k)
					if pb.name == 'Body' or pb.name.startswith('Foot.'):
						pb.location = loc
						pb.keyframe_insert('location', frame=k)
			new.use_fake_user = True
			made.append(name)
			acted[name] = {'floor': lifts, 'feet': feet, 'clear': cleared}
			print('CLIP', name, len(frames), 'frames', opt, 'lowered at most (m)', round(lowered, 3), 'lifted at most (m)', round(max(lifts), 3), 'ankles raised at most (m)', round(max(feet), 3), 'arms turned at most (deg)', round(max(cleared), 1), 'feet apart (theirs, m): rest', round(abs(s_pos['foot_l'].x - s_pos['foot_r'].x), 3), 'first frame', round(spread, 3))
		assign(T, None)
		for o in s_objs: bpy.data.objects.remove(o)
		for a in s_acts: bpy.data.actions.remove(a)

	# only the new clips (and those kept) stay
	for a in list(bpy.data.actions):
		if (a.name not in made and a.name not in kept) or a.name.startswith('_'): bpy.data.actions.remove(a)
	for pb in T.pose.bones:
		pb.rotation_quaternion = Quaternion(); pb.location = Vector()
	return {k: v for k, v in acted.items() if not k.startswith('_')}
