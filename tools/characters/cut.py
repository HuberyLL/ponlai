"""Cuts a stretch of a motion-capture take, or one stride cycle of a walk, into a BVH at 30 frames a second.

The first step of the islanders' clips (tools/characters/README.md): build-motions.mjs runs it for
every clip of tools/characters/motions.json. The take is a BVH of CMU's motion capture database in
its MotionBuilder-friendly release (Y up, 120 frames a second, frame 0 a T pose). Plain Python, no
Blender, standard library only.

Usage:
  python3 tools/characters/cut.py <take.bvh> <out.bvh> [--range a,b [--loop [--even]] [--origin o] [--face d] [--rate r]] [--speed lo,hi] [--from f] [--to f] [--pick n] [--maxturn r] [--maxspread s] [--blend s] [--smooth hz] [--tpose] [--info file.json]
  python3 tools/characters/cut.py <take.bvh> <out.bvh> --level [--neutral a,b]

Options:
  --range a,b    frames a to b of the take as they are (a posture, a stand, work), held where the
                 hips are at the origin (a) and turned so they face +Z there; without it, one
                 stride cycle
  --loop         with --range: its end is blended into the frames just before a, so it loops
  --even         with --loop: the loop is closed by turning every frame a share of the way from
                 the cut's end to its start, growing evenly over the whole cut, with no blend at
                 its end: for a posture held nearly still, whose slow drift a blend over a third
                 of a second would give back at once, as a nod each time the loop comes round
  --origin o     with --range: the take's frame whose hips' place and facing the cut is held at
                 and turned by (a): clips cut from one take with one origin share their ground
  --face d       with --range: turned d degrees more
  --rate r       with --range: played r times as fast as it was captured (1)
  --speed lo,hi  a cycle's mean speed in m/s (0,99)
  --from, --to   the take's frames a cycle is looked for in (all)
  --pick n       the n-th best cycle (0)
  --maxturn r    a cycle's most turn, rad/s (99); --maxspread s: its most spread of speed (99)
  --blend s      seconds over which a loop's end turns into the frames before its start (0.35)
  --smooth hz    low-passes the take at this cut-off before it is resampled (none): a Butterworth
                 run forward and backward, each joint's turn as a quaternion (The low-pass, below)
  --tpose        the take's first frame (its T pose) is written before the cut, standing on the
                 take's floor (its ankles at a flat foot's height, below): retarget.py takes it as
                 the source's rest
  --info file    writes what was cut as JSON: the take's frames a and b, its frame rate, the rows
                 written and the first row the loop blends (build-motions.mjs reads it)
  --level        cuts nothing: writes the take whole, at its own frame rate, with its neck and
                 head levelled (Levelling, below). The build's searches and cuts read that file
  --neutral a,b  with --level: the take's frames the neck's and the head's neutral is read over
                 (all of it)

A stride cycle runs from a left heel strike (the left ankle farthest ahead of the hips) to the
next. The take's path is smoothed over a cycle to rank the cycles by how straight and steady the
stretch around them is and how alike their two ends are; the cycle cut is taken relative to a
straight line from its first hips to its last, walked at an even pace (the body's own sway and the
steps' surge stay in the clip), and turned so that line points along +Z. Its last frame is the next
cycle's first, put where the first is, so the clip loops in place. A cycle always loops: over its
last --blend seconds its frames turn into those of the stride before its start (each joint's turn
slerped, the root's place lerped). Frames are resampled to 30 a second, each channel interpolated
(angles the short way). The rest pose's root offset is raised so a straight leg's ankle rests at
the height of the take's ankles where a foot stands flat and still (the floor, below).

Levelling (--level): a take's skeleton is fitted to its actor once, and the
fit can leave a bone's own frame turned against the bone, so that a head held straight reads as
turned and tilted through every take of that actor. A person's head is turned and tilted to the
left as much as to the right against the chest, so over the frames of --neutral the mean turn of
the neck, and of the head, against the chest is taken to differ from the T pose's by a nod alone
(the mean read as a turn to a side, then a nod, then a tilt); the turn and the tilt are the fit's
offset, a fixed turn in the bone's own frame, and are taken out of every frame. The nod stays: a
person may look down for a whole take. Read so, an actor whose head the fit left turned by a
sixth of a circle stands at the take's end with a level head. It is a step before the cuts, so
that the build's searches compare the poses the clips will have: an offset left in would count
as a turn of the neck between two actors' takes.

The low-pass: the capture's measurement noise, a floor of turning spread up to 60 Hz, is taken out
before the take is resampled to 30 frames a second (which would fold it into the clip). It filters
the whole take after its T pose, so a cut has no edge effect; the searches read the take without
it, so they find the same frames whatever the cut-off. How each clip's cut-off is chosen:
tools/characters/README.md, The low-pass.

Output: the BVH, and on stdout the ranked cycles (cycle mode), the frames cut, the floor and the
rest's lift.

GPU lock and browser: neither. Cost: a second or two for a long take.

Exit codes: 0 written; 1 no cycle in range, nothing before the cut to blend a loop into, or an
unknown option.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'kit'))
from help import answer_help  # noqa: E402

answer_help(__file__)

import json  # noqa: E402
import math  # noqa: E402
import re  # noqa: E402

FLAGS = ('--tpose', '--loop', '--even', '--level')
VALUED = ('range', 'origin', 'face', 'rate', 'speed', 'from', 'to', 'pick', 'maxturn', 'maxspread', 'blend', 'neutral', 'smooth', 'info')
argv = sys.argv[1:]
flags_all = [x[2:] for x in argv if x in FLAGS]
args = [x for x in argv if x not in FLAGS]
if len(args) < 2 or (len(args) - 2) % 2:
	sys.exit('cut.py: usage: cut.py <take.bvh> <out.bvh> [options] (--help)')
src, out = args[0], args[1]
opt = {}
for i in range(2, len(args), 2):
	if not args[i].startswith('--') or args[i][2:] not in VALUED:
		sys.exit(f'cut.py: unknown option {args[i]} (--help)')
	opt[args[i][2:]] = args[i + 1]
lo, hi = (float(x) for x in opt.get('speed', '0,99').split(','))

text = open(src).read()
head, motion = text.split('MOTION')
lines = motion.strip().split('\n')
dt = float(lines[1].split(':')[1])
data = [[float(x) for x in l.split()] for l in lines[2:]]
FPS = round(1 / dt)

# the hierarchy: joints, their offsets and channels, for forward kinematics of the legs
joints = []; stack = []; cur = None
for tok in re.finditer(r'(ROOT|JOINT)\s+(\S+)|End Site|OFFSET\s+(\S+)\s+(\S+)\s+(\S+)|CHANNELS\s+(\d+)\s+([^\n]+)|\{|\}', head):
	s = tok.group(0)
	if tok.group(1):
		cur = {'name': tok.group(2), 'parent': stack[-1] if stack else None, 'end': False}; joints.append(cur)
	elif s == 'End Site':
		cur = {'name': None, 'parent': stack[-1], 'end': True}
	elif tok.group(3):
		cur['offset'] = [float(tok.group(i)) for i in (3, 4, 5)]
	elif tok.group(6):
		cur['channels'] = tok.group(7).split()
	elif s == '{':
		stack.append(cur)
	elif s == '}':
		stack.pop()
col = 0
for j in joints:
	j['col'] = col; col += len(j['channels'])
byname = {j['name']: j for j in joints}
ANKLE = {side: next(n for n in (side + 'Ankle', side + 'Foot') if n in byname) for side in ('Left', 'Right')}
KNEE = {side: next(n for n in (side + 'Knee', side + 'Leg') if n in byname) for side in ('Left', 'Right')}
WRIST = {side: next(n for n in (side + 'Wrist', side + 'Hand') if n in byname) for side in ('Left', 'Right')}
def chain_len(name):
	j = byname[name]; L = 0
	while j['parent']: L += math.hypot(*j['offset']); j = j['parent']
	return L
# metres per unit: the hip-to-ankle length taken as 0.87 m (only for the speeds printed)
UNIT = 0.87 / (chain_len(ANKLE['Left']) - chain_len(byname[KNEE['Left']]['parent']['name']))

def rot(axis, deg):
	c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
	if axis == 'X': return [[1, 0, 0], [0, c, -s], [0, s, c]]
	if axis == 'Y': return [[c, 0, s], [0, 1, 0], [-s, 0, c]]
	return [[c, -s, 0], [s, c, 0], [0, 0, 1]]
def mul(a, b): return [[sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
def app(a, v): return [sum(a[i][k] * v[k] for k in range(3)) for i in range(3)]

def world(frame, name):
	# the joint's position (the take's units)
	chain = []; j = byname[name]
	while j: chain.append(j); j = j['parent']
	R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; P = [0, 0, 0]
	for j in reversed(chain):
		vals = frame[j['col']:j['col'] + len(j['channels'])]
		off = j['offset'][:]
		if j['parent'] is None:
			off = [off[0] + vals[0], off[1] + vals[1], off[2] + vals[2]]
		P = [P[i] + app(R, off)[i] for i in range(3)]
		for ch, v in zip(j['channels'], vals):
			if ch.endswith('rotation'): R = mul(R, rot(ch[0], v))
	return P

n = len(data)
def euler(R, order):
	# angles (deg) a, b, c with R = rot(order[0], a) rot(order[1], b) rot(order[2], c)
	idx = {'X': 0, 'Y': 1, 'Z': 2}
	i, j, k = (idx[c] for c in order)
	sign = 1 if (j - i) % 3 == 1 else -1
	b = math.asin(max(-1, min(1, sign * R[i][k])))
	a = math.atan2(-sign * R[j][k], R[k][k])
	c = math.atan2(-sign * R[i][j], R[i][i])
	return [math.degrees(a), math.degrees(b), math.degrees(c)]
f0, f1 = int(opt.get('from', 1)), int(opt.get('to', n - 1))
def quat(R):
	tr = R[0][0] + R[1][1] + R[2][2]
	if tr > 0:
		S = math.sqrt(tr + 1) * 2; return [S / 4, (R[2][1] - R[1][2]) / S, (R[0][2] - R[2][0]) / S, (R[1][0] - R[0][1]) / S]
	if R[0][0] > R[1][1] and R[0][0] > R[2][2]:
		S = math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2; return [(R[2][1] - R[1][2]) / S, S / 4, (R[0][1] + R[1][0]) / S, (R[0][2] + R[2][0]) / S]
	if R[1][1] > R[2][2]:
		S = math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2; return [(R[0][2] - R[2][0]) / S, (R[0][1] + R[1][0]) / S, S / 4, (R[1][2] + R[2][1]) / S]
	S = math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2; return [(R[1][0] - R[0][1]) / S, (R[0][2] + R[2][0]) / S, (R[1][2] + R[2][1]) / S, S / 4]

def matrix(q):
	w, x, y, z = q
	return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
		[2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
		[2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]

def turn_of(frame, j):
	# a joint's turn under its parent
	R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
	for k2, c in enumerate(j['channels']):
		if c.endswith('rotation'): R = mul(R, rot(c[0], frame[j['col'] + k2]))
	return R

def set_turn(frame, j, R):
	rc = [(k2, c) for k2, c in enumerate(j['channels']) if c.endswith('rotation')]
	for (k2, c), ang in zip(rc, euler(R, ''.join(c[0] for _, c in rc))): frame[j['col'] + k2] = ang

def transposed(R): return [[R[j][i] for j in range(3)] for i in range(3)]

def level(names, chest, frames):
	# The neck's and the head's turn against the chest, its mean over `frames` brought to the T
	# pose's (frame 0) but for a nod (a turn about X, the axis from side to side): the rest of the
	# mean is the offset E of the bone's own frame, a fixed turn applied after the bone's
	# (against = true E), taken out of every frame of the take.
	offsets = {}
	for name in names:
		chain = []; j = byname[name]
		while j['name'] != chest: chain.append(j); j = j['parent']
		chain.reverse()
		def against(frame):
			R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
			for j in chain: R = mul(R, turn_of(frame, j))
			return R
		first = quat(against(data[frames[0]])); mean = [0.0] * 4
		for f in frames:
			q = quat(against(data[f]))
			if sum(x * y for x, y in zip(q, first)) < 0: q = [-x for x in q]
			mean = [m + x for m, x in zip(mean, q)]
		size = math.sqrt(sum(x * x for x in mean))
		A = mul(transposed(against(data[0])), matrix([x / size for x in mean]))
		# the mean as a turn to a side, then a nod, then a tilt: the nod is the actor's
		nod = euler(A, 'YXZ')[1]
		offsets[name] = mul(rot('X', -nod), A)
	for name, E in offsets.items():
		j = byname[name]
		kids = [k for k in joints if k['parent'] is j]
		for frame in data[1:]:
			# the bone's turn without its offset; its children keep theirs in the world
			set_turn(frame, j, mul(turn_of(frame, j), transposed(E)))
			for k in kids: set_turn(frame, k, mul(E, turn_of(frame, k)))
		print('levelled %s: its offset %.1f degrees' % (name, math.degrees(2 * math.acos(min(1.0, abs(quat(E)[0]))))))

# --level: the take whole, at its own frame rate, its neck and head levelled, and nothing else
if 'level' in flags_all:
	if 'Spine1' in byname:
		na, nb = (int(x) for x in opt['neutral'].split(',')) if 'neutral' in opt else (1, n - 1)
		level([x for x in ('Neck', 'Head') if x in byname], 'Spine1', range(max(na, 1), min(nb, n - 1) + 1))
	with open(out, 'w') as fh:
		fh.write(head + 'MOTION\n' + lines[0] + '\n' + lines[1] + '\n')
		for r in data: fh.write(' '.join('%.6f' % x for x in r) + '\n')
	print('WROTE', out)
	sys.exit(0)

hips = [(d[0], d[2]) for d in data]
# the path: the hips smoothed over about a cycle
W = FPS
def smooth(seq, w):
	h = w // 2; out = []
	for i in range(len(seq)):
		a, b = max(0, i - h), min(len(seq), i + h + 1)
		out.append((sum(p[0] for p in seq[a:b]) / (b - a), sum(p[1] for p in seq[a:b]) / (b - a)))
	return out
path = smooth(hips, W)
head_ = [math.atan2(path[min(i + 1, n - 1)][0] - path[max(i - 1, 0)][0], path[min(i + 1, n - 1)][1] - path[max(i - 1, 0)][1]) for i in range(n)]
# unwrap and smooth the heading
for i in range(1, n):
	while head_[i] - head_[i - 1] > math.pi: head_[i] -= 2 * math.pi
	while head_[i] - head_[i - 1] < -math.pi: head_[i] += 2 * math.pi
hs = smooth([(h, 0) for h in head_], W); head_ = [h[0] for h in hs]
speed = [math.hypot(path[min(i + 1, n - 1)][0] - path[max(i - 1, 0)][0], path[min(i + 1, n - 1)][1] - path[max(i - 1, 0)][1]) / (2 * dt) * UNIT for i in range(n)]

RANGE = 'range' in opt
if RANGE:
	# a stretch of the take as it is: from a to b (frames), held where it starts and turned to face +Z
	a, b = (int(x) for x in opt['range'].split(','))
	b = min(b, n - 2)
	T, v = (b - a) * dt, 0.0
else:
	# left heel strikes: the left ankle farthest ahead of the hips along the heading
	ahead = []
	for i in range(n):
		if i < f0 or i > f1: ahead.append(-1e9); continue
		a = world(data[i], ANKLE['Left'])
		ahead.append((a[0] - data[i][0]) * math.sin(head_[i]) + (a[2] - data[i][2]) * math.cos(head_[i]))
	SW = FPS // 5
	strikes = [i for i in range(f0 + 2, f1 - 2) if ahead[i] > 0 and ahead[i] == max(ahead[max(i - SW, 0):i + SW + 1])]

	cands = []
	for a, b in zip(strikes, strikes[1:]):
		T = (b - a) * dt
		if not 0.7 < T < 1.6: continue
		v = sum(speed[a:b]) / (b - a)
		if not lo <= v <= hi: continue
		turn = abs(head_[b] - head_[a]) / T  # rad per second
		# steadiness: speed spread over the cycle and its neighbours
		span = speed[max(a - (b - a), 0):min(b + (b - a), n)]
		spread = (max(span) - min(span)) / v
		# the two ends alike: the legs' joints relative to the hips
		diff = 0
		for jn in (ANKLE['Left'], ANKLE['Right'], KNEE['Left'], KNEE['Right'], WRIST['Left'], WRIST['Right']):
			pa, pb = world(data[a], jn), world(data[b], jn)
			ra = [pa[0] - data[a][0], pa[1] - data[a][1], pa[2] - data[a][2]]
			rb = [pb[0] - data[b][0], pb[1] - data[b][1], pb[2] - data[b][2]]
			ca, sa = math.cos(-head_[a]), math.sin(-head_[a]); cb, sb = math.cos(-head_[b]), math.sin(-head_[b])
			ra = [ra[0] * ca + ra[2] * sa, ra[1], -ra[0] * sa + ra[2] * ca]
			rb = [rb[0] * cb + rb[2] * sb, rb[1], -rb[0] * sb + rb[2] * cb]
			diff = max(diff, math.dist(ra, rb) * UNIT * 100)
		score = turn * 2 + spread + diff / 10
		if turn > float(opt.get('maxturn', 99)) or spread > float(opt.get('maxspread', 99)): continue
		cands.append((score, a, b, v, T, turn, spread, diff))
	cands.sort()
	print(f'{len(strikes)} strikes, {len(cands)} cycles in range; best:')
	for c in cands[:8]:
		print('  score %.2f frames %d-%d speed %.2f m/s cycle %.3f s turn %.2f rad/s spread %.2f ends %.1f cm' % c)
	pick = int(opt.get('pick', 0))
	if not cands: sys.exit('no cycle')
	_, a, b, v, T, *_ = cands[pick]

# resampled to 30 fps: N frames over the cycle plus the next cycle's first (a range played at its
# rate)
RATE = float(opt.get('rate', 1)) if RANGE else 1
N = round(T * 30 / RATE)
BLEND = float(opt.get('blend', 0.35))  # seconds
rootcols = byname['Hips']['channels']

def raw(t):
	# the take at a fractional frame (low-passed by --smooth: `motion`, below), each channel
	# interpolated (angles the short way)
	i = min(int(t), n - 2); u = t - i
	row = []
	for c in range(len(motion[i])):
		x0, x1 = motion[i][c], motion[i + 1][c]
		if c >= 3:
			while x1 - x0 > 180: x1 -= 360
			while x1 - x0 < -180: x1 += 360
		row.append(x0 + (x1 - x0) * u)
	return row

def facing(frame):
	R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
	for c in [c for c in rootcols if c.endswith('rotation')]: R = mul(R, rot(c[0], frame[rootcols.index(c)]))
	f = app(R, [0, 0, 1])
	return math.atan2(f[0], f[2])
ORIGIN = int(opt.get('origin', a)) if RANGE else a
FACE = (facing(data[ORIGIN]) if RANGE else 0) + math.radians(float(opt.get('face', 0)))

def placed(t):
	# the hips relative to the cycle's path, a straight line from the hips at its start to the hips
	# at its end walked at an even pace (extended before it), turned so the path points along +Z
	row = raw(t)
	if RANGE:
		px, pz, h = data[ORIGIN][0], data[ORIGIN][2], FACE
	else:
		w = (t - a) / (b - a)
		px = data[a][0] + (data[b][0] - data[a][0]) * w
		pz = data[a][2] + (data[b][2] - data[a][2]) * w
		h = math.atan2(data[b][0] - data[a][0], data[b][2] - data[a][2])
	dx, dz = row[0] - px, row[2] - pz
	row[0] = dx * math.cos(h) - dz * math.sin(h)
	row[2] = dx * math.sin(h) + dz * math.cos(h)
	rc = [c for c in rootcols if c.endswith('rotation')]
	ri = [rootcols.index(c) for c in rc]
	R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
	for c, k2 in zip(rc, ri): R = mul(R, rot(c[0], row[k2]))
	R = mul(rot('Y', -math.degrees(h)), R)
	for k2, ang in zip(ri, euler(R, ''.join(c[0] for c in rc))): row[k2] = ang
	return row

def slerp(p, q, u):
	d = sum(x * y for x, y in zip(p, q))
	if d < 0: q = [-x for x in q]; d = -d
	if d > 0.9995: r = [x + (y - x) * u for x, y in zip(p, q)]
	else:
		th = math.acos(d); s0, s1 = math.sin((1 - u) * th) / math.sin(th), math.sin(u * th) / math.sin(th)
		r = [x * s0 + y * s1 for x, y in zip(p, q)]
	m = math.sqrt(sum(x * x for x in r)); return [x / m for x in r]

def blend(r1, r2, u):
	# each joint's turn slerped, the root's place lerped
	out = r1[:]
	for j in joints:
		ch = j['channels']; col = j['col']
		for k2, c in enumerate(ch):
			if c.endswith('position'): out[col + k2] = r1[col + k2] + (r2[col + k2] - r1[col + k2]) * u
		rc = [(k2, c) for k2, c in enumerate(ch) if c.endswith('rotation')]
		M1 = M2 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
		for k2, c in rc: M1 = mul(M1, rot(c[0], r1[col + k2])); M2 = mul(M2, rot(c[0], r2[col + k2]))
		M = matrix(slerp(quat(M1), quat(M2), u))
		for (k2, c), ang in zip(rc, euler(M, ''.join(c[0] for _, c in rc))): out[col + k2] = ang
	return out

# The low-pass (--smooth): the capture's measurement noise taken out of the take before it is
# resampled. A take's turning holds a floor of noise above the few hertz a person's movement
# reaches, and taking every fourth frame with no low-pass first would fold its 15-60 Hz part into
# the clip as well. The practice of biomechanics: a second-order Butterworth low-pass run forward and
# backward, fourth order in effect and with no lag, its cut-off raised by 1 / 0.802 so the two passes
# together fall 3 dB at the cut-off asked for (Winter, Biomechanics and Motor Control of Human
# Movement, 4th ed., 2009, ch. 3). Each joint's turn is filtered as a quaternion (its sign kept
# continuous, each component filtered, the result renormalised) and the root's place by coordinate,
# never the Euler channels, which wrap. The whole take after its T pose is filtered, its ends
# extended by odd reflection, so a cut has no edge effect wherever it lies; the searches (the cycle's
# strikes, the floor, the origin) read the take unfiltered, so they find the same frames.
def butterworth(fc):
	# a second-order low-pass's coefficients (b, a) at FPS, for a two-pass cut-off fc (Hz)
	w = math.tan(math.pi * fc / 0.802 / FPS); k = math.sqrt(2); d = 1 + k * w + w * w
	return [w * w / d, 2 * w * w / d, w * w / d], [2 * (w * w - 1) / d, (1 - k * w + w * w) / d]

def filtfilt(xs, fc):
	# xs filtered forward and backward, each end extended by odd reflection over three of the
	# cut-off's periods; the filter starts settled on the extension's first value
	(b0, b1, b2), (a1, a2) = butterworth(fc)
	m = len(xs); pad = min(m - 1, 3 * round(FPS / fc))
	ys = [2 * xs[0] - xs[k] for k in range(pad, 0, -1)] + xs + [2 * xs[-1] - xs[m - 1 - k] for k in range(1, pad + 1)]
	for _ in range(2):
		x0 = ys[0]; s1 = s2 = 0.0; out = []
		for x in ys:
			x -= x0; y = b0 * x + s1
			s1 = b1 * x - a1 * y + s2; s2 = b2 * x - a2 * y
			out.append(y + x0)
		ys = out[::-1]
	return ys[pad:pad + m]

def nearest_euler(R, order, near):
	# R's angles in this channel order, of its two solutions the one nearer the captured angles
	# `near`, each angle carried to within 180 degrees of its own (so a frame's interpolation runs
	# the way the take's did)
	a, b, c = euler(R, order)
	out = None
	for cand in ([a, b, c], [a + 180, 180 - b, c + 180]):
		cand = [x + 360 * round((y - x) / 360) for x, y in zip(cand, near)]
		d = sum(abs(x - y) for x, y in zip(cand, near))
		if out is None or d < out[0]: out = (d, cand)
	return out[1]

def lowpass(rows, fc):
	# the take's rows after its T pose (row 0, kept as it is), low-passed at fc Hz
	body = rows[1:]
	out = [r[:] for r in body]
	for j in joints:
		col_, ch = j['col'], j['channels']
		for k2, c in enumerate(ch):
			if c.endswith('position'):
				for r, y in zip(out, filtfilt([r[col_ + k2] for r in body], fc)): r[col_ + k2] = y
		rc = [(k2, c) for k2, c in enumerate(ch) if c.endswith('rotation')]
		if not rc: continue
		qs = []
		for r in body:
			M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
			for k2, c in rc: M = mul(M, rot(c[0], r[col_ + k2]))
			q = quat(M)
			if qs and sum(x * y for x, y in zip(q, qs[-1])) < 0: q = [-x for x in q]
			qs.append(q)
		comps = [filtfilt([q[i] for q in qs], fc) for i in range(4)]
		order = ''.join(c[0] for _, c in rc)
		for f, r in enumerate(out):
			q = [comps[i][f] for i in range(4)]; m = math.sqrt(sum(x * x for x in q)); q = [x / m for x in q]
			angles = nearest_euler(matrix(q), order, [body[f][col_ + k2] for k2, _ in rc])
			for (k2, _), ang in zip(rc, angles): r[col_ + k2] = ang
	return rows[:1] + out

SMOOTH = float(opt.get('smooth', 0))
motion = lowpass(data, SMOOTH) if SMOOTH > 0 else data
if SMOOTH > 0: print(f'low-passed the take at {SMOOTH:g} Hz')

# the seam: over the cut's last BLEND seconds, the frames turn into those just before its start
# (the stride before), so its last frame is its first and the loop runs on without a jump
L = BLEND * FPS
LOOP = not RANGE or 'loop' in flags_all
EVEN = LOOP and 'even' in flags_all
if LOOP and not EVEN and a - L < 0: sys.exit('nothing before the cut to blend its end into')
rows = []
first_blended = None
for k in range(N + 1):
	t = a + (b - a) * k / N
	row = placed(t)
	if LOOP and not EVEN and t > b - L:
		if first_blended is None: first_blended = k
		u = (t - (b - L)) / L; u = u * u * (3 - 2 * u)
		row = blend(row, placed(t - (b - a)), u)
	rows.append(row)
if EVEN:
	# --even: what the cut's end lacks of its start (each joint's turn under its parent, the root's
	# place), given to frame k by its share k / N: the last frame is the first, and every frame's
	# rate changes by the same small amount
	first_blended = 1
	start, end = rows[0], rows[-1]
	for k in range(1, N + 1):
		u = k / N; row = rows[k]
		for j in joints:
			for k2, c in enumerate(j['channels']):
				if c.endswith('position'): row[j['col'] + k2] += (start[j['col'] + k2] - end[j['col'] + k2]) * u
			if not any(c.endswith('rotation') for c in j['channels']): continue
			lack = quat(mul(turn_of(start, j), transposed(turn_of(end, j))))
			set_turn(row, j, mul(matrix(slerp([1, 0, 0, 0], lack, u)), turn_of(row, j)))
print(f'cut frames {a}-{b} ({T:.3f} s, {v:.2f} m/s, loop {LOOP}) into {N} frames at 30 fps; hips drift over the cycle {math.hypot(rows[-1][0] - rows[0][0], rows[-1][2] - rows[0][2]) * UNIT * 100:.1f} cm')
# the rest pose stands on the take's floor: the root's offset (a rest place only; the channels are
# where it is) raised so a straight leg's ankle rests at the height of an ankle whose foot stands
# flat on the ground. That height is read where a foot stands flat (its pitch, ankle to toe, within
# FLAT degrees of the T pose's) and still (its ankle slower than STILL m/s) for at least STAND
# seconds: the median of those heights, of the foot that stands higher where both do (the other is
# lifted onto the ground by the retarget's feet step). A take where no foot stands so (a sit, a gait)
# takes the lowest its ankles come down. The lowest ankle alone is no floor: a heel resting on the
# ground with the leg stretched out puts the capture's ankle lower than a flat foot's (by some
# 10 cm in a take of sitting down, which hung the standing figure that far above the ground).
# The floor is the take's, read over all of its frames after the T pose, not the cut's: clips cut
# from one take (a way down, a posture, a way up) stand on one ground, so the body's height carries
# from one into the next
FLAT, STILL, STAND = 5.0, 0.1, 0.25
TOE = {side: side + 'ToeBase' for side in ('Left', 'Right')}
rest_ankle = 0
j_ = byname[ANKLE['Left']]
while j_['parent']: rest_ankle += j_['offset'][1]; j_ = j_['parent']
def pitch(frame, side):
	p, q = world(frame, ANKLE[side]), world(frame, TOE[side])
	return math.degrees(math.atan2(q[1] - p[1], math.hypot(q[0] - p[0], q[2] - p[2])))
standing = {}
for side in ('Left', 'Right'):
	t_pitch = pitch(data[0], side)
	heights = []
	for i in range(1, n):
		p, q = world(data[i], ANKLE[side]), world(data[min(i + 1, n - 1)], ANKLE[side])
		if math.dist(p, q) * FPS * UNIT < STILL and abs(pitch(data[i], side) - t_pitch) < FLAT: heights.append(p[1])
	if len(heights) >= STAND * FPS: standing[side] = sorted(heights)[len(heights) // 2]
lowest = min(min(world(data[i], ANKLE[s_])[1] for s_ in ('Left', 'Right')) for i in range(1, n))
floor = max(standing.values()) if standing else lowest
print(f'floor: ankles of flat feet {", ".join(f"{k} {v * UNIT:.3f}" for k, v in standing.items()) or "none"}; lowest ankle {lowest * UNIT:.3f} m')
lift = floor - rest_ankle
head = re.sub(r'(ROOT\s+\S+\s*\{\s*OFFSET\s+)(\S+)\s+(\S+)\s+(\S+)', lambda m: f'{m.group(1)}{m.group(2)} {lift:.5f} {m.group(4)}', head, count=1)
print(f'rest hips raised to {lift * UNIT:.3f} m (the ankles\' floor)')
TPOSE = 'tpose' in flags_all
if TPOSE:
	# the take's first frame, its T pose, first: retarget.py's tpose, standing on the take's floor
	# (its lower ankle at the floor's height)
	t = data[0][:]; t[0] = t[2] = 0
	t[1] += floor - min(world(t, ANKLE[s_])[1] for s_ in ('Left', 'Right'))
	print(f'T pose hips moved by {(t[1] - data[0][1]) * UNIT:.3f} m onto the floor')
	rows.insert(0, t)
with open(out, 'w') as fh:
	fh.write(head + 'MOTION\nFrames: %d\nFrame Time: %.6f\n' % (len(rows), 1 / 30))
	for r in rows: fh.write(' '.join('%.6f' % x for x in r) + '\n')
if 'info' in opt:
	# what was cut, for the build's comparison with the take: the rows after the T pose sample the
	# take at a + (b - a) * k / rows-1 (its own frames), and from `blended` on the loop blends them
	with open(opt['info'], 'w') as fh:
		json.dump({'a': a, 'b': b, 'fps': FPS, 'rows': N + 1, 'tpose': TPOSE, 'loop': LOOP,
			'blended': first_blended, 'cycle': not RANGE}, fh)
print('WROTE', out)
