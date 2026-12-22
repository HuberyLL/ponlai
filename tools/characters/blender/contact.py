"""Keeps a clip's legs and arms out of its body and out of the ground, by the least turn of each limb at its joint to the trunk.

A module of the clips' build (tools/characters/README.md), run by retarget.py on every clip once
its frames are made, before a loop is closed. Our figure's proportions differ from the actors'
(shorter arms, a deeper chest and belly), and its skin is rigid where an actor's flesh gives: a
hand that rests on the actor's thigh or belly lies inside ours, one that pushes on the floor lies
under it, and a thigh folded against the actor's chest (a deep crouch, a knee hugged on the way
down to the ground) puts our knee inside the chest.

Inside is judged against the body's parts as closed volumes: each bone's volume is the skin of the
vertices it moves most, cut into slices SLICE high along the bone, each slice's outline the median
distance of its vertices from its middle in BINS directions round the bone, read from the skin as
it is posed that frame (body.py). A leg's shin and its thigh beyond the groin's fold (CREASE) are
tested against the trunk above the hips and the other leg; then an arm's forearm and hand (every
HAND_EVERY-th vertex of the hand) against the trunk, the legs and the other arm, and its upper
arm beyond the armpit's fold against the legs; all against the ground. A point inside lies as
deep as its slice's outline is beyond it in its direction. The points inside one part leave it
one way, their directions from their slices' middles weighted by their depths (each point's own
direction points every way from a hand deep inside a thigh, and no one turn meets them all);
under the ground, up. The volumes are those the motion check (tools/island/verify-motions.mjs)
judges by, built the same way, so what this clears the check sees as clear; that a cleared pose
also looks right is read from stills of it.

Where points lie inside, the limb is turned by the least turn that brings them CLEAR outside: each
point inside bounds the turn (to first order, its move along its way out is at least its depth),
and the bounds are met one by one from no turn (Kaczmarz's method); the limb is turned, tested
again, until no point is deeper than DEEP. Of the turns that clear a frame, the one nearest the
turn the frame before needed is taken, so a hand between two parts (a thigh and the belly) leaves
them the same way from frame to frame. A hand that rests on the body so ends on its surface,
neither inside it nor held off. A point outside by less than NEAR bounds the turn too, so that it
does not bring that point in. The body does not move with the limb, so its volumes are read once
a frame.

An arm turns whole about the shoulder joint (the upper arm's head), by a turn of any axis kept in
the frame of the shoulder bone, so it moves with the trunk; the elbow, the wrist and the fingers
keep the take's bend. A leg turns about the line from its hip to its ankle alone: the hip and the
foot stay where the take puts them and the knee moves aside, as a person's does whose belly is in
the way. A leg held straight cannot be cleared so (the turn only twists it): thighs that press
together as they pass are set apart by the clip's `stance`.

The turns are then spread over time: each frame takes the largest turn within HOLD frames, then
smoothed by a Gaussian SPREAD frames wide each way, so a turn grows and fades over some 0.4 s
instead of popping (a leg's over LEG_HOLD and LEG_SPREAD, some 0.8 s). A frame's turn was found
for its own pose, so an arm's spread is kept short: a turn spread far would swing a neighbouring
frame's arm, whose hand lies elsewhere, into another part. What the smoothing leaves inside, or
brings in, is found and turned again, PASSES times in all, until no frame needs a turn. A cyclic
clip spreads round its seam.
"""
import math

import numpy as np
from mathutils import Quaternion, Vector

# metres a point is brought outside the volume it was inside; the deepest a point may stay; how
# near outside a point must be for a turn not to bring it in
CLEAR = 0.004
DEEP = 0.006
NEAR = 0.03
# a volume's slices: their height (m) and the directions of their outline
SLICE, BINS = 0.05, 24
# frames each way a turn is held at its largest (0.07 s) and then spread over (0.2 s); the
# passes of finding and spreading
HOLD, SPREAD = 2, 6
PASSES = 10
# the same for a leg's turn (0.1 s, 0.4 s): a leg turns much further than an arm (a knee folded
# against the chest goes round it), and its foot stays, so a turn spread far brings no part in
LEG_HOLD, LEG_SPREAD = 3, 12
# trials of a frame's turn, and the most one trial turns (radians)
TRIALS = 10
STEP = 0.35
# every how many of the hand's vertices are tested (the forearm's all)
HAND_EVERY = 2
# metres of a thigh from the hip, and of an upper arm from the shoulder, left untested: the folds
# of the groin and the armpit, which every bent joint creases (the motion check leaves them out)
CREASE = 0.12
TRUNK = ('Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head')


class Volumes:
	"""The bones' volumes an arm may enter, for a body (body.py)."""

	def __init__(self, body):
		self.body = body
		self.vols = {}
		names = list(TRUNK) + [f'{p}.{s}' for p in ('UpperLeg', 'LowerLeg', 'UpperArm', 'LowerArm') for s in 'LR']
		for n in names:
			b = body.index[n]
			members = np.nonzero(body.joints[:, 0] == b)[0]
			# the members' heights along the bone at rest
			ys = (body.verts[members] - np.array(body.rest[n].translation)) @ np.array(body.rest[n].to_3x3().col[1])
			y0, y1 = np.percentile(ys, 2), np.percentile(ys, 98)
			count = max(1, round((y1 - y0) / SLICE))
			self.vols[n] = (members, y0, (y1 - y0) / count, count)
		legs = [f'{p}.{t}' for p in ('UpperLeg', 'LowerLeg') for t in 'LR']
		beyond = lambda bone, part: (lambda v: v[(body.verts[v] - np.array(body.rest[bone].translation)) @ np.array(body.rest[bone].to_3x3().col[1]) >= CREASE])(body.where(part))
		# an arm: its forearm and hand against the trunk, the legs and the other arm; its upper arm
		# beyond the armpit's fold against the legs (an elbow on a knee)
		self.arms = {s: [(np.concatenate([body.where(f'forearm.{s}'), body.where(f'hand.{s}')[::HAND_EVERY]]), list(TRUNK) + legs + [f'UpperArm.{o}', f'LowerArm.{o}']),
			(beyond(f'UpperArm.{s}', f'upperarm.{s}'), legs)] for s, o in (('L', 'R'), ('R', 'L'))}
		# a leg: its shin, and its thigh beyond the groin's fold, against the trunk above the hips
		# and the other leg
		self.legs = {s: [(np.concatenate([beyond(f'UpperLeg.{s}', f'thigh.{s}'), body.where(f'shin.{s}')]),
			[n for n in TRUNK if n not in ('Body', 'Hips')] + [f'UpperLeg.{o}', f'LowerLeg.{o}'])] for s, o in (('L', 'R'), ('R', 'L'))}

	def posed(self, M, P):
		"""Each volume's slices in pose M (P: the skin): its frame and per slice its middle and outline."""
		out = {}
		for n, (members, y0, h, count) in self.vols.items():
			R = np.array(M[n].to_3x3().normalized())
			c = np.array(M[n].translation)
			local = (P[members] - c) @ R
			middle = np.zeros((count, 2))
			outlines = np.full((count, BINS), -1.0)  # (a slice with too few vertices to say: never inside)
			for i in range(count):
				# (each slice reads half a slice beyond its ends, so its outline does not jump between slices)
				band = local[(local[:, 1] >= y0 + (i - 0.5) * h) & (local[:, 1] <= y0 + (i + 1.5) * h)]
				if len(band) < 8: continue
				cx = (np.percentile(band[:, 0], 2) + np.percentile(band[:, 0], 98)) / 2
				cz = (np.percentile(band[:, 2], 2) + np.percentile(band[:, 2], 98)) / 2
				dx, dz = band[:, 0] - cx, band[:, 2] - cz
				sec = sector(dx, dz)
				r = np.hypot(dx, dz)
				known = [np.median(r[sec == k]) if np.any(sec == k) else None for k in range(BINS)]
				outline = outlines[i]
				for k in range(BINS):
					if known[k] is not None:
						outline[k] = known[k]
						continue
					for d in range(1, BINS):
						near = [x for x in (known[(k + d) % BINS], known[(k - d) % BINS]) if x is not None]
						if near:
							outline[k] = min(near)
							break
				middle[i] = cx, cz
			out[n] = (R, c, y0, h, count, middle, outlines)
		return out

	@staticmethod
	def depths(volumes, names, points, margin=0.0):
		"""Each point's depth in the ground and in each volume named where it is deeper than -margin
		(outside by less than margin), with its way out (a unit vector) and the surface's number (0:
		the ground): (point, depth, way, surface) arrays, a point in several volumes once for each."""
		rows = []
		k = np.nonzero(-points[:, 2] > -margin)[0]
		rows.append((k, -points[k, 2], np.tile([0.0, 0.0, 1.0], (len(k), 1)), np.zeros(len(k), dtype=int)))
		for g, n in enumerate(names, 1):
			R, c, y0, h, count, middle, outlines = volumes[n]
			local = (points - c) @ R
			k = np.nonzero((local[:, 1] >= y0) & (local[:, 1] <= y0 + h * count))[0]
			if not len(k): continue
			i = np.minimum(np.floor((local[k, 1] - y0) / h).astype(int), count - 1)
			dx, dz = local[k, 0] - middle[i, 0], local[k, 2] - middle[i, 1]
			r = np.maximum(np.hypot(dx, dz), 1e-6)
			outline = outlines[i, sector(dx, dz)]
			d = outline - r
			near = (d > -margin) & (outline > 0)
			k, d, dx, dz, r = k[near], d[near], dx[near], dz[near], r[near]
			rows.append((k, d, np.stack([dx / r, np.zeros_like(r), dz / r], axis=1) @ R.T, np.full(len(k), g)))
		return tuple(np.concatenate(x) for x in zip(*rows))


def sector(dx, dz):
	"""The direction round a bone a point lies in, of BINS."""
	return (np.floor((np.arctan2(dz, dx) + math.pi) / (2 * math.pi) * BINS).astype(int)) % BINS


def least_turn(groups, hinge, volumes, start, axis=None):
	"""The least turn (a quaternion in the armature's frame, about the hinge) that brings each
	group's points out of the volumes it names and the ground (groups: (points, names) each): none
	where none is needed, else the nearest to `start` (the turn the frame before needed, so that a
	hand between two parts leaves them the same way from one frame to the next). axis: the one axis
	the turn may be about (a unit vector), else any."""
	total = Quaternion()
	points = np.concatenate([p for p, _ in groups])
	names = sorted({n for _, names_ in groups for n in names_})
	first = np.cumsum([0] + [len(p) for p, _ in groups])
	for trial in range(TRIALS):
		now = hinge + (points - hinge) @ np.array(total.to_matrix()).T
		rows = []
		for g, (_, own) in enumerate(groups):
			k, depth, way, part = Volumes.depths(volumes, own, now[first[g]:first[g + 1]], NEAR)
			# (a surface's number is its place in all the names, so a part is one over the groups)
			rows.append((k + first[g], depth, way, np.array([0] + [names.index(n) + 1 for n in own])[part]))
		k, depth, way, part = (np.concatenate(x) for x in zip(*rows))
		if not len(k) or depth.max() <= DEEP: break
		# the points inside a part leave it one way, the way out of its points weighted by their
		# depth: each point's own way out from the middle of its slice points every way from a hand
		# deep inside a thigh, and no one turn meets them all
		for g in np.unique(part[depth > 0]):
			inside = (part == g) & (depth > 0)
			mean = (way[inside] * depth[inside, None]).sum(axis=0)
			if np.linalg.norm(mean) > 1e-9: way[inside] = mean / np.linalg.norm(mean)
		if trial == 0 and start.angle > 1e-4:
			total = start.copy()
			continue
		# each point inside, or outside by less than NEAR, bounds the turn w: its move w x r along
		# its way out is at least its depth and CLEAR, w . (r x way) >= depth + CLEAR (a point
		# outside bounds it only where the turn would bring it in); the bounds are met one by one,
		# from no turn, deepest first (Kaczmarz's method)
		order = np.argsort(-depth)
		a = np.cross(now[k[order]] - hinge, way[order])
		if axis is not None: a = np.outer(a @ axis, axis)
		b = depth[order] + CLEAR
		aa = (a * a).sum(axis=1)
		w = np.zeros(3)
		for _sweep in range(30):
			short = b - a @ w
			if short.max() <= 1e-5: break
			for j in np.nonzero(short > 1e-5)[0]:
				sj = b[j] - a[j] @ w
				if sj > 1e-6 and aa[j] > 1e-10: w += sj / aa[j] * a[j]
		angle = float(np.linalg.norm(w))
		if angle < 1e-6: break
		total = Quaternion(Vector(w / angle), min(angle, STEP)) @ total
	return total


def spread_turns(turns, cyclic, hold=HOLD, spread=SPREAD):
	"""Turns per frame (rotation vectors) spread over the frames around: each frame the largest
	turn within `hold` frames, then smoothed by a Gaussian `spread` frames wide each way. A cyclic
	clip's last frame is its first."""
	n = len(turns)
	at = (lambda j: j % (n - 1)) if cyclic and n > 1 else (lambda j: min(max(j, 0), n - 1))
	most = np.array([max((turns[at(j)] for j in range(i - hold, i + hold + 1)), key=np.linalg.norm) for i in range(n)])
	kernel = np.array([math.exp(-0.5 * (d / (spread / 2)) ** 2) for d in range(-spread, spread + 1)])
	kernel /= kernel.sum()
	return [sum(k * most[at(i + d)] for k, d in zip(kernel, range(-spread, spread + 1))) for i in range(n)]


def clear(frames, body, cyclic, hold=None):
	"""Turns the legs and then the arms of `frames` (retarget.py's: per frame, each bone's [turn,
	place] relative to its rest) out of the body and the ground, in place. Returns each frame's
	turn, in degrees (both sides', all passes), for the comparison: the arms', the legs'. hold: a
	share per frame of the turn it takes (a frame another clip shares, 0), else all."""
	vol = Volumes(body)
	legs = settle(frames, body, vol, cyclic, hold, 'UpperLeg', 'Body', vol.legs, 'Foot')
	arms = settle(frames, body, vol, cyclic, hold, 'UpperArm', 'Shoulder', vol.arms, None)
	return arms, legs


def settle(frames, body, vol, cyclic, hold, limb, base, probes, end):
	"""Turns each side's `limb` bone at its joint until its probes are out of the volumes they are
	tested against (probes: per side, (vertices, volumes' names) each): a turn of any axis, kept in the frame of the bone `base` (the limb's parent; one a side
	where it has sides), or with `end` a turn about the line from the joint to that bone's place
	alone (a leg about the line from its hip to its ankle, which leaves the foot where it is)."""
	n = len(frames)
	done = [0.0] * n
	for _pass in range(PASSES):
		found = {'L': [], 'R': []}
		lines = {'L': [], 'R': []}
		before = {'L': np.zeros(3), 'R': np.zeros(3)}
		for f in range(n):
			M = body.pose(frames[f])
			P = body.skin(M)
			volumes = vol.posed(M, P)
			for s in 'LR':
				parent = M[f'{base}.{s}' if f'{base}.{s}' in M else base].to_quaternion()
				hinge = np.array(M[f'{limb}.{s}'].translation)
				size = float(np.linalg.norm(before[s]))
				if end:
					# (a turn about the line is kept as its angle; the line, in the base bone's frame)
					axis = np.array(M[f'{end}.{s}'].translation) - hinge
					axis /= max(np.linalg.norm(axis), 1e-9)
					start = Quaternion(Vector(axis), float(before[s][0])) if size > 1e-7 else Quaternion()
					t = least_turn([(P[v], names) for v, names in probes[s]], hinge, volumes, start, axis)
					axis_, angle = t.to_axis_angle()
					if angle > math.pi: angle -= 2 * math.pi
					found[s].append(np.array([angle * (1.0 if float(np.array(axis_) @ axis) >= 0 else -1.0), 0.0, 0.0]))
					lines[s].append(np.array(parent.inverted() @ Vector(axis)))
				else:
					# (turns are kept in the base bone's frame, as rotation vectors)
					start = parent @ Quaternion(Vector(before[s] / size), size) @ parent.inverted() if size > 1e-7 else Quaternion()
					t = least_turn([(P[v], names) for v, names in probes[s]], hinge, volumes, start)
					t = parent.inverted() @ t @ parent
					axis_, angle = t.to_axis_angle()
					if angle > math.pi: angle -= 2 * math.pi
					found[s].append(np.array(axis_) * angle)
				before[s] = found[s][-1]
		if max(np.linalg.norm(v) for s in 'LR' for v in found[s]) < 1e-4: break
		for s in 'LR':
			bone = f'{limb}.{s}'
			local = body.local[bone].to_quaternion()
			for f, v in enumerate(spread_turns(found[s], cyclic, *((LEG_HOLD, LEG_SPREAD) if end else ()))):
				if end: v = lines[s][f] * v[0]
				if hold is not None: v = v * hold[f]
				angle = float(np.linalg.norm(v))
				if angle < 1e-7: continue
				t = Quaternion(Vector(v / angle), angle)
				# the bone's key is its turn relative to its rest under its parent, so a turn t in the
				# parent's frame about the joint is local^-1 t local applied before it
				q, loc = frames[f][bone]
				frames[f][bone] = [(local.inverted() @ t @ local) @ q, loc]
				done[f] += math.degrees(angle)
	return done
