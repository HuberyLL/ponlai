"""Compares each finished clip with the stretch of the take it was cut from, frame by frame, and names what explains each difference.

A module of the clips' build (tools/characters/README.md), run inside Blender by build.py after
the last step that changes a clip. The take is the person's own motion, so it is the reference:
what a clip does that the take does not is either a step of the manifest that changes the motion
there on purpose, or a fault.

The take's stretch is cut again by cut.py over the clip's frames a to b, without the loop's blend
(a cycle held where it starts, not on the spot), and sampled at the clip's frames: clip frame j
reads the stretch's row `from + j` (`to - j` when the clip is reversed). The measures:
- Turning rate of each mapped bone (retarget.py `MAP`) between consecutive frames, in degrees a
  second: its turn relative to its nearest mapped ancestor (Body for the legs and the trunk's first
  bone; the world for Body and the feet), and in the take the same pair of bones. The retarget
  gives each bone the source's turn on a fixed rest, so the two agree exactly where no step acts;
  the legs alone are solved again by IK. Flagged where the clip turns faster than the take by more
  than RATE_ABS (RATE_ABS_LEGS for the legs) and RATE_REL of the take's rate; a take under STILL
  there is named still. The summary also names each bone's fastest turn of PEAK or more, with the
  take's rate at that moment (`peaks` in the JSON for every bone).
- The body's speed along the ground and up, in m/s: Body in the clip, the pelvis times the legs'
  ratio in the take. Flagged where they differ by more than SPEED.
- Each hand's place relative to its shoulder, in the body's frame (the pelvis's turn since the
  rest), in arm lengths (upper arm and forearm), as forward, out to its side and up: the clip's
  against the take's arm directions laid on our arm's lengths, which the retarget gives exactly
  where no step acts. Flagged where they differ by more than HAND. The means of both, and of the
  take's hand on its own arm, are listed per clip: where the take's own arm differs from it on
  ours, the difference is the two arms' proportions.

Each flagged stretch names the steps active over it (the plan's `steps` per frame: the cut's
loop and cycle, a join at the start or end, the arms laid alongside or turned back, the way
home; and the steps the retarget takes on its own, named where what they did changes: the floor's
lift, the feet raised out of the ground, the arms turned out of the body) that can change that
measure (`explains`). It is explained when one is active, else listed as unexplained, with the
part of the retarget that changes it when there is one (the legs' IK). The tolerances sit above
what each clip shows where no step can change the measure (printed per clip; measured over the
ten clips: the arms and trunk within 7.1 deg/s, the legs within 70 deg/s outside their IK faults,
the body's speed and the hands exactly) and below the faults the clips are known for.
"""
import json
import math

import bpy
from mathutils import Quaternion, Vector

from retarget import MAP, assign, import_source, rot_of

# a rate flagged where the clip turns faster than the take by more than this (degrees a second;
# the legs, solved by IK, by more than RATE_ABS_LEGS)...
RATE_ABS = 30.0
RATE_ABS_LEGS = 90.0
# ... and by more than this share of the take's own rate
RATE_REL = 0.5
# a take turning slower than this (degrees a second) is still
STILL = 10.0
# the body's speed (m/s) flagged where clip and take differ by more than this
SPEED = 0.1
# the clip's turns named in the summary, with the take's at the same moment (degrees a second)
PEAK = 500.0
# a hand's place (arm lengths) flagged where clip and take differ by more than this
HAND = 0.1

ARM = ('UpperArm', 'LowerArm', 'Wrist')
LEG = ('UpperLeg', 'LowerLeg', 'Foot')
TRUNK = ('Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Shoulder')
# the steps that change the whole motion where they act
EVERYTHING = {'cut-loop', 'loop', 'start', 'end'}


def explains(measure, bone=None):
	"""The steps that can change a measure (and a bone's turn) where they are active."""
	if measure == 'rate':
		part = bone.split('.')[0]
		if part in ARM: return EVERYTHING | {'alongside', 'armsback', 'gain', 'clear'}
		if part in LEG: return EVERYTHING | {'stance', 'stride', 'lift', 'sink', 'floor', 'feet'}
		if part in TRUNK: return EVERYTHING | {'gain'}
		return EVERYTHING
	if measure == 'ground': return EVERYTHING | {'home', 'cut-cycle'}
	if measure == 'up': return EVERYTHING | {'floor', 'gain', 'sink', 'stride'}
	return EVERYTHING | {'alongside', 'armsback', 'gain', 'clear'}


def touches(measure, bone=None):
	"""The part of the retarget that changes a measure everywhere, named for an unexplained one."""
	if measure == 'rate' and bone.split('.')[0] in LEG: return 'legs solved by IK (retarget)'
	return None


def ancestors(T):
	# each mapped bone's nearest mapped ancestor in our rig (None: the world)
	out = {}
	for b in T.data.bones:
		if b.name not in MAP: continue
		p = b.parent
		while p and p.name not in MAP: p = p.parent
		out[b.name] = p.name if p else None
	return out


def angle(q0, q1):
	d = abs(q0.dot(q1))
	return 2 * math.acos(min(1.0, d))


def stretches(flags):
	# runs of consecutive flagged indices
	runs, cur = [], []
	for i in flags:
		if cur and i != cur[-1] + 1: runs.append(cur); cur = []
		cur.append(i)
	if cur: runs.append(cur)
	return runs


def run(plan, acted):
	"""Compares each clip of `plan` (build.py's) with its take; returns the report."""
	T = bpy.data.objects['CharacterArmature']
	sc = bpy.context.scene
	anc = ancestors(T)
	t_rest = {b.name: b.matrix_local.copy() for b in T.data.bones}
	l_ours = (t_rest['LowerLeg.L'].translation - t_rest['UpperLeg.L'].translation).length + (t_rest['Foot.L'].translation - t_rest['LowerLeg.L'].translation).length
	seg = lambda rest, a, b: (rest[b].translation - rest[a].translation).length
	arm_ours = {s: (seg(t_rest, f'UpperArm.{s}', f'LowerArm.{s}'), seg(t_rest, f'LowerArm.{s}', f'Wrist.{s}')) for s in 'LR'}
	body_rest = t_rest['Body'].to_quaternion()
	report = {'tolerances': {'rate_abs': RATE_ABS, 'rate_abs_legs': RATE_ABS_LEGS, 'rate_rel': RATE_REL, 'still': STILL, 'speed': SPEED, 'hand': HAND}, 'clips': {}}
	for clip in plan['compare']:
		name = clip['name']
		# the take's stretch, its T pose its rest
		S, s_objs, s_acts = import_source(clip['reference'])
		if S.animation_data:
			for tr in list(S.animation_data.nla_tracks): S.animation_data.nla_tracks.remove(tr)
		W = S.matrix_world
		act = s_acts[0]
		assign(S, act)
		f0 = int(round(act.frame_range[0]))

		def sample(f):
			sc.frame_set(f)
			bpy.context.view_layer.update()
			return {pb.name: (W @ pb.matrix).copy() for pb in S.pose.bones}
		rest = sample(f0)
		s_rot = {n: rot_of(m) for n, m in rest.items()}
		s_pos = {n: m.translation for n, m in rest.items()}
		l_src = (s_pos['calf_l'] - s_pos['thigh_l']).length + (s_pos['foot_l'] - s_pos['calf_l']).length
		K = l_ours / l_src
		arm_src = {s: ((s_pos[f'lowerarm_{s.lower()}'] - s_pos[f'upperarm_{s.lower()}']).length, (s_pos[f'hand_{s.lower()}'] - s_pos[f'lowerarm_{s.lower()}']).length) for s in 'LR'}
		rows = clip['rows']
		take = [sample(f0 + 1 + r) for r in rows]
		assign(S, None)
		for o in s_objs: bpy.data.objects.remove(o)
		for a in s_acts: bpy.data.actions.remove(a)

		# the finished clip
		act = bpy.data.actions[name]
		assign(T, act)
		ours = []
		for j in range(len(rows)):
			sc.frame_set(j)
			bpy.context.view_layer.update()
			ours.append({pb.name: pb.matrix.copy() for pb in T.pose.bones})
		assign(T, None)
		for pb in T.pose.bones:
			pb.rotation_quaternion = Quaternion(); pb.location = Vector()
		n = len(rows)
		assert n == len(clip['steps']), f'{name}: {n} frames, {len(clip["steps"])} in the plan'

		def rel_ours(k, b):
			q = rot_of(ours[k][b])
			return q if anc[b] is None else rot_of(ours[k][anc[b]]).inverted() @ q

		def rel_take(k, b):
			q = rot_of(take[k][MAP[b][0]])
			return q if anc[b] is None else rot_of(take[k][MAP[anc[b]][0]]).inverted() @ q

		def hand(k, s, which):
			# a hand's place relative to its shoulder, in the body's frame, in arm lengths (the upper
			# arm's and the forearm's): the clip's; the take's on our arm's proportions (its two
			# segments' directions, our lengths), which the retarget gives where no step acts; the
			# take's own
			if which == 'clip':
				m = ours[k]; turn = rot_of(m['Body']) @ body_rest.inverted(); L1, L2 = arm_ours[s]
				v = m[f'Wrist.{s}'].translation - m[f'UpperArm.{s}'].translation
			else:
				m = take[k]; ss = s.lower(); turn = rot_of(m['pelvis']) @ s_rot['pelvis'].inverted()
				a, b, c = (m[f'{j}_{ss}'].translation for j in ('upperarm', 'lowerarm', 'hand'))
				L1, L2 = arm_ours[s] if which == 'take' else arm_src[s]
				v = (b - a).normalized() * L1 + (c - b).normalized() * L2
			v = turn.inverted() @ v / (L1 + L2)
			# forward is -Y at rest, out is away from the middle, up is +Z
			return (-v.y, v.x if s == 'L' else -v.x, v.z)

		steps = [set(s) for s in clip['steps']]
		# the retarget's own steps (the floor's lift, the feet raised, the arms cleared): active where what they did changes
		for step, done in acted.get(name, {}).items():
			for j in range(min(n, len(done)) - 1):
				if abs(done[j + 1] - done[j]) > 1e-6: steps[j].add(step)
		between = [steps[j] | steps[j + 1] for j in range(n - 1)]
		findings, quiet, peaks = [], {}, {}

		def judge(measure, bone, values, base, flagged, unit):
			for run_ in stretches(flagged):
				active = set().union(*(between[j] for j in run_))
				why = sorted(active & explains(measure, bone))
				peak = max(run_, key=lambda j: abs(values[j] - base[j]))
				f = {'measure': measure, 'bone': bone, 'from': round(run_[0] / 30, 3), 'to': round((run_[-1] + 1) / 30, 3),
					'frames': [run_[0], run_[-1] + 1], 'clip': round(values[peak], 3), 'take': round(base[peak], 3), 'unit': unit,
					'at': round((peak + 1) / 30, 3), 'explained': why}
				if measure == 'rate' and base[peak] < STILL: f['take_still'] = True
				if not why and touches(measure, bone): f['part'] = touches(measure, bone)
				findings.append(f)

		def track_quiet(key, d, acting):
			# the largest difference between two frames outside every step that can change it
			for j in range(n - 1):
				if not between[j] & acting: quiet[key] = max(quiet.get(key, 0.0), d[j])

		# turning rates
		for b in MAP:
			c = [math.degrees(angle(rel_ours(j, b), rel_ours(j + 1, b))) * 30 for j in range(n - 1)]
			t = [math.degrees(angle(rel_take(j, b), rel_take(j + 1, b))) * 30 for j in range(n - 1)]
			legs = b.split('.')[0] in LEG
			flagged = [j for j in range(n - 1) if c[j] - t[j] > max(RATE_ABS_LEGS if legs else RATE_ABS, RATE_REL * t[j])]
			judge('rate', b, c, t, flagged, 'deg/s')
			group = 'legs' if legs else 'arms' if b.split('.')[0] in ARM else 'trunk'
			track_quiet(f'rate {group}', [abs(x - y) for x, y in zip(c, t)], explains('rate', b))
			# the clip's fastest turn of the bone, and the take's there
			p = max(range(n - 1), key=lambda j: c[j])
			peaks[b] = {'at': round((p + 1) / 30, 3), 'clip': round(c[p], 1), 'take': round(t[p], 1)}
		# the body's speed along the ground and up
		bo = [ours[j]['Body'].translation for j in range(n)]
		bt = [take[j]['pelvis'].translation * K for j in range(n)]
		for measure, pick in (('ground', lambda v: Vector((v.x, v.y, 0))), ('up', lambda v: Vector((0, 0, v.z)))):
			c = [(pick(bo[j + 1]) - pick(bo[j])).length * 30 for j in range(n - 1)]
			t = [(pick(bt[j + 1]) - pick(bt[j])).length * 30 for j in range(n - 1)]
			d = [abs(x - y) for x, y in zip(c, t)]
			judge(measure, 'Body', c, t, [j for j in range(n - 1) if d[j] > SPEED], 'm/s')
			track_quiet(f'speed {measure}', d, explains(measure))
		# the hands' places
		hands = {}
		for s in 'LR':
			c = [hand(j, s, 'clip') for j in range(n)]
			t = [hand(j, s, 'take') for j in range(n)]
			own = [hand(j, s, 'own') for j in range(n)]
			d = [math.dist(x, y) for x, y in zip(c, t)]
			flagged = [j for j in range(n) if d[j] > HAND]
			for run_ in stretches(flagged):
				active = set().union(*(steps[j] for j in run_))
				why = sorted(active & explains('hand'))
				peak = max(run_, key=lambda j: d[j])
				f = {'measure': 'hand', 'bone': f'Wrist.{s}', 'from': round(run_[0] / 30, 3), 'to': round(run_[-1] / 30, 3),
					'frames': [run_[0], run_[-1]], 'clip': [round(x, 3) for x in c[peak]], 'take': [round(x, 3) for x in t[peak]],
					'unit': 'arm lengths (forward, out, up)', 'at': round(peak / 30, 3), 'explained': why}
				findings.append(f)
			for j in range(n):
				if not steps[j] & explains('hand'): quiet['hand'] = max(quiet.get('hand', 0.0), d[j])
			mean = lambda vs: [round(sum(v[i] for v in vs) / len(vs), 3) for i in range(3)]
			hands[s] = {'clip': mean(c), 'take': mean(t), 'take_own': mean(own)}
		findings.sort(key=lambda f: (bool(f['explained']), f['from']))
		report['clips'][name] = {'frames': n, 'take': clip['take'], 'take_frames': clip['take_frames'], 'steps': clip['named_steps'],
			'quiet': {k: round(v, 3) for k, v in sorted(quiet.items())}, 'hands_mean': hands, 'peaks': peaks, 'findings': findings}
		print('COMPARED', name, len(findings), 'findings', sum(1 for f in findings if not f['explained']), 'unexplained')
	return report


def summary(report):
	"""The report as text: per clip, the unexplained findings first, then the explained."""
	tol = report['tolerances']
	out = [f"Clips against their takes. Flagged: a turn faster than the take's by more than {tol['rate_abs']:g} deg/s "
		f"({tol['rate_abs_legs']:g} for the legs) and {tol['rate_rel']:g} of its rate; the body's speed off by {tol['speed']:g} m/s; "
		f"a hand off by {tol['hand']:g} arm lengths from the take's on our arm.", '']
	for name, c in report['clips'].items():
		un = [f for f in c['findings'] if not f['explained']]
		ex = [f for f in c['findings'] if f['explained']]
		out.append(f"{name} ({c['frames']} frames, take {c['take']} frames {c['take_frames'][0]}-{c['take_frames'][1]}; steps: {', '.join(c['steps']) or 'none'}): "
			f"{len(un)} unexplained, {len(ex)} explained")
		out.append('  largest difference where no step acts: ' + ', '.join(f'{k} {v:g}' for k, v in c['quiet'].items()))
		out.append('  hands, mean place (forward, out, up; arm lengths): ' + '; '.join(
			f"{s} clip {h['clip']} take {h['take']} (take's own arm {h['take_own']})" for s, h in c['hands_mean'].items()))
		fast = [f"{b} {p['clip']:g} at {p['at']:.2f} s (take {p['take']:g})" for b, p in c['peaks'].items() if p['clip'] >= PEAK]
		if fast: out.append(f'  turns of {PEAK:g} deg/s or more: ' + ', '.join(fast))
		for f in un + ex:
			what = 'UNEXPLAINED' + (f" ({f['part']})" if f.get('part') else '') if not f['explained'] else 'explained by ' + ', '.join(f['explained'])
			still = ', take still' if f.get('take_still') else ''
			out.append(f"  {f['measure']} {f['bone']} {f['from']:.2f}-{f['to']:.2f} s (peak at {f['at']:.2f} s): clip {f['clip']} take {f['take']} {f['unit']}{still}; {what}")
		out.append('')
	return '\n'.join(out)


def write(report, path_json, path_text):
	with open(path_json, 'w') as fh: json.dump(report, fh, indent='\t')
	text = summary(report)
	with open(path_text, 'w') as fh: fh.write(text + '\n')
	return text
