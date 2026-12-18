"""Runs the Blender half of the islanders' clips' build from a plan that build-motions.mjs writes.

Run by tools/characters/build-motions.mjs, which cuts the takes and writes the plan from
tools/characters/motions.json; run it by hand only to repeat a build's Blender half from the plan
it left (artifacts/motions/build/plan.json). The steps, in order (tools/characters/README.md):
load the rig from the shipped model (rig.py) or open the last build's file (`--clip`), carry the
cut clips over to the rig, their feet and bodies kept out of the ground (retarget.py), relax the
hands (fingers.py), save the file, compare each clip with its take (compare.py), and export the
clips (export.py).

Usage:
  blender -b [<last build .blend>] --python tools/characters/blender/build.py -- <plan.json>

Options:
  plan.json   the plan: the rig or the file kept, the retarget's sources and clips in order, the
              clips the fingers take, where to save, export and report

Output: the build's .blend, <export>/Motions.gltf and .bin, the comparison as JSON and text, what
the retarget's own steps did at each frame (the plan's `acted`, for the comparison), and progress
lines on stdout (RIG, CLIP, FINGERS, COMPARED, EXPORTED).

GPU lock and browser: neither (Blender in the background, no render). Cost: about 15 s for
the ten clips, most of it the comparison.

Exit codes: 0 built; 1 a step failed (Blender's own exit code after a Python error).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'kit'))
from help import answer_help  # noqa: E402

answer_help(__file__)

import json  # noqa: E402
import os  # noqa: E402
import traceback  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))


def main():
	import bpy
	import compare
	import export
	import fingers
	import retarget
	import rig
	plan = json.load(open(sys.argv[sys.argv.index('--') + 1]))
	if plan['rig']: rig.load(plan['rig'])
	# what the retarget's own steps did at each frame, those of the clips kept from the last build included
	acted = json.load(open(plan['acted'])) if not plan['rig'] and os.path.exists(plan['acted']) else {}
	acted.update(retarget.run([(path, [(name, opt) for name, opt in clips]) for path, clips in plan['sources']], keep=not plan['rig']))
	with open(plan['acted'], 'w') as fh: json.dump(acted, fh)
	for scale in sorted(set(plan['fingers'].values())):
		fingers.run([c for c, s in plan['fingers'].items() if s == scale], scale)
	bpy.ops.wm.save_as_mainfile(filepath=plan['save'])
	print('SAVED', plan['save'])
	if plan['compare']:
		report = compare.run(plan, acted)
		os.makedirs(os.path.dirname(plan['report']['json']), exist_ok=True)
		print(compare.write(report, plan['report']['json'], plan['report']['text']))
	if plan['export']: export.run(plan['export'])


try:
	main()
except Exception:
	traceback.print_exc()
	sys.exit(1)
