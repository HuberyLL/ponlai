# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "pillow"]
# ///
"""Measures and arranges captures: differences, crops, sheets, thumbnails, means, statistics, flicker, leaps.

It does the image work around pictures (tools/world/look.mjs and the pages' own tools): how two
pictures or sets differ, a region's colour and light, a crop or a labelled sheet for the eye, a
clip's flicker, what leaps in a flight. Use it instead of a Pillow or NumPy script of one's own. How to check a visual change with it:
skills/verifying-rendering-changes/SKILL.md.

Usage:
  uv run tools/kit/img.py diff  A B            [region] [--thr 1,2,8,32] [--bbox-thr 0] [--heat P] [--json]
  uv run tools/kit/img.py crop  IMG|DIR...     region [--zoom N] --out DIR
  uv run tools/kit/img.py sheet IMG|DIR...     [region] [--labels a,b] [--cols N] [--diff] [--zoom N | --scale F | --width W] [--text PX] --out FILE
  uv run tools/kit/img.py thumb IMG|DIR...     [--short 360] [--quality 88] --out DIR
  uv run tools/kit/img.py mean  IMG|DIR...     [--codes] --out FILE
  uv run tools/kit/img.py stats IMG|DIR...     [region] [--pct 1,5,50,95,99] [--oklab] [--linear] [--split] [--cover] [--mask M [--against B]] [--json]
  uv run tools/kit/img.py flicker CLIP|DIR...  [region] [--frames a-b] [--spike 20,40] [--odd 2.5] [--drop-odd] [--map P] [--json] [--save]
  uv run tools/kit/img.py leaps CLIP|DIR...    [--frames a-b] [--over 6] [--out SHEET] [--json]

Options:
  region        --box [name=]x,y,w,h (repeatable) and/or --anchor name[,name]|all [--anchors FILE.json]
  --match glob  the files a directory stands for (default *.png, sorted by name)
  --gain g      the scale of diff's heat map, sheet's --diff column and flicker's map (default 8)
  --jobs n      diff and flicker: worker threads (default half the CPUs, 1 to 4)
  --json        prints JSON instead of a table (diff, stats, flicker)
  diff          --thr levels counted (1,2,8,32); --bbox-thr the box's level (0); --heat a heat map
  crop          --zoom nearest-neighbour factor (1); --out the directory (required)
  sheet         --labels; --cols; --diff; --zoom (1), --scale or --width; --text the labels' height
                in pixels (10); --out the file (required)
  thumb         --short the short side in pixels (360); --quality JPEG quality (88); --out (required)
  mean          --codes averages the code values as stored; --out the file (required)
  stats         --pct percentiles (1,5,50,95,99); --oklab; --linear; --split; --cover; --mask; --against
  flicker       --frames a-b; --spike levels (20,40); --odd factor (2.5, 0 none); --drop-odd; --map; --save
  leaps         --frames a-b; --over levels (6); --out a sheet of the worst moments

`uv run` reads the dependencies from the script's own block (PEP 723), so no system Pillow or
NumPy is needed. A directory stands for its PNGs; `diff` and `sheet` pair directories by file name.

Regions: --box takes pixels of the image as stored (a capture at dpr 2 has twice the CSS size).
--anchor reads the named crop anchors of the capture's JSON (<name>.json next to <name>.png,
`crops`: the views table; for diff, B's JSON, else A's), `all` every anchor in it;
--anchors FILE reads them from a capture JSON or a { name: {x, y, w, h} } file instead. An anchor
the capture reports missing (off screen) is skipped with a note on stderr.

diff: per pair and region, `identical` (equal decoded pixels), the max and mean absolute channel
difference, the count of pixels over each --thr level (a pixel counts when its largest channel
difference exceeds the level), the mean signed difference B - A per channel (`bias`), the luma
mean's change (`dL`, Rec. 709 on code values) and the bounding box [x, y, w, h] of the pixels over
--bbox-thr. --heat writes
the per-pixel max channel difference times --gain (clipped).

crop: every region of every image, zoomed by --zoom. sheet: a labelled grid. Files (or one
directory's PNGs) take a column each (--cols wraps them into rows when no region is given); several
directories take a column each and a row per shared file name. Each region adds rows, cut with
the same box from every column (an anchor's box comes from the first column's capture JSON). --diff
adds a column after two inputs: their difference times --gain. Tiles are 1:1 unless --zoom
(nearest, integer), --scale or --width (box filter) is given; a full frame wider than 1280 px is
scaled down to 1280. thumb: a box-filtered JPEG, a frame kept to be recognised, not measured.

mean: the per-pixel mean of images of one size, written as a PNG: a many-sample reference made of
captures that each take one sample (a direction, a jitter, a moment), or the mean of a clip. The
mean is taken in linear light (sRGB decoded) and encoded back, as light adds; --codes averages the
code values instead, which keeps a share exact when each capture marks a pixel either fully in one
colour or in another (a debug view's hit and miss).

stats: per image and region, the metrics of tools/kit/pixels.py (mean RGB, luma mean and standard
deviation, the mean luma difference of adjacent pixels, the share of pixels with luma over 245) and
the luma percentiles of --pct. --oklab adds the median Oklab L, C and hue (degrees) of the
region's pixels (sRGB decoded), the screen colour a look is judged by. --linear adds the mean
linear luminance Y (sRGB decoded, Rec. 709), the --pct percentiles of Y and the Oklab L, a and b of
the mean linear colour: light compared in stops (log2 of a ratio of Y), colour as an Oklab distance.
--split gives the means under and over the region's median L and of its darkest 5 % and brightest
10 % (oklab_split). --cover adds the share of pixels (%) whose red exceeds twice their green: a
part drawn red to be counted. --mask M reads a mask
picture of the same view (a file, or a directory of the same names) and splits the region's pixels
into those it marks and the rest: the marked share, both parts' median Oklab L, C and hue with their
10th and 90th percentiles, and each marked pixel against the rest round it (mask_stats); --against B
compares them with the same pixels of the view without what the mask marks.

flicker: frame-to-frame flicker of consecutive frames per region: a directory of PNGs named by
frame number, or one that holds them in full/. A gap is
refused, and at least 5 frames are needed. It gives F, the temporal high-pass Fhp,
one-frame flashes over the --spike levels, the per-pixel std and the mean, and lists odd frames
(flicker_clip). A clip of 120 frames at 60 fps is the usual run; the sea's own motion is a useful
control region. Only the regions are kept in memory,
so give regions rather than the whole frame for long 4K runs.

leaps: what changes at once in a flight, on the way from far to near: each small square of a frame is
looked for in the next, so that what only moves is set aside, and what is then left over is compared with the
frames round it (leaps_clip). It gives the share of squares that leap (per mille), the number of moments in
which more than 1 % of the picture does, and the worst ones; --out draws those. An edge that goes by
close to the eye uncovers what was not there, and is a finding too: look at the sheet.

Output: tables on stdout (JSON with --json); notes on stderr. Files: diff --heat and flicker --map
write a .png for one pair, clip or region, else a directory of <name>[.<region>].diff.png or
<clip>[.<region>].flash.png; crop writes <out>/<name>.<region>.png; sheet writes --out; thumb writes
<out>/<name>.jpg; mean writes --out; flicker --save writes <clip>/flicker.json; leaps writes --out, one
for each clip.

GPU lock and browser: neither; it reads image files. Cost: under a second to seconds per image; a
long 4K clip takes longer. It runs with the application policy on macOS (tools/kit/qos.mjs).

Exit codes: 0 done; 1 a usage error the tool reports (no region for crop, mismatched inputs, a gap
in a clip) or a file it cannot read; 2 a bad option (argparse).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from help import answer_help  # noqa: E402

answer_help(__file__)

import argparse  # noqa: E402
import json  # noqa: E402
import os  # noqa: E402
from concurrent.futures import ThreadPoolExecutor  # noqa: E402
from project import project  # noqa: E402

# The application scheduling policy on macOS (tools/kit/qos.mjs): the process
# re-executes itself in place under taskpolicy -a, and its pool threads ask for the user-initiated
# QoS.
QOS_ENV = project()["machine"]["envPrefix"] + "QOS"
QOS = sys.platform == "darwin" and os.environ.get(QOS_ENV) != "off"
if QOS and os.environ.get(QOS_ENV) != str(os.getpid()):
    os.environ[QOS_ENV] = str(os.getpid())
    os.execv("/usr/sbin/taskpolicy", ["/usr/sbin/taskpolicy", "-a", sys.executable, *sys.orig_argv[1:]])


def raise_thread():
    if QOS:
        import ctypes
        ctypes.CDLL(None).pthread_set_qos_class_self_np(0x19, 0)  # QOS_CLASS_USER_INITIATED


import numpy as np
from PIL import Image, ImageDraw, ImageFont

from pixels import LEVELS, LUMA, Files, bbox, bias, decode, metrics, stats  # noqa: E402

FULL_MAX = 1280


def ints(s):
    return [int(v) for v in s.split(",") if v != ""]


def expand(paths, match):
    """A directory stands for its PNGs matching the pattern, sorted by name."""
    out = []
    for p in map(Path, paths):
        out += sorted(p.glob(match)) if p.is_dir() else [p]
    return out


def anchors_of(img, a):
    """--anchors FILE, else <img>.json's `crops`"""
    f = Path(a.anchors) if a.anchors else Path(img).with_suffix(".json")
    if not f.exists():
        return {}
    d = json.loads(f.read_text())
    return d.get("crops", {} if "url" in d else d)


def box_arg(s):
    """`x,y,w,h` or `name=x,y,w,h`, as (label, (x, y, w, h))"""
    name, _, v = s.rpartition("=")
    x, y, w, h = ints(v)
    return (name or f"{x}_{y}_{w}_{h}", (x, y, w, h))


def regions(imgs, a, shape):
    """[(label, (x, y, w, h))] for the first image of imgs that has what is asked; the whole frame
    when no region is asked."""
    out = [box_arg(b) for b in a.box or []]
    if a.anchor:
        crops = {}
        for img in imgs:
            crops = anchors_of(img, a)
            if crops:
                break
        names = list(crops) if a.anchor == "all" else a.anchor.split(",")
        for n in names:
            c = crops.get(n)
            if c is None or "x" not in c:
                why = "not in the capture's anchors" if c is None else f"missing: {c.get('missing', '?')}"
                print(f"note: anchor {n} skipped ({why})", file=sys.stderr)
                continue
            out.append((n, (c["x"], c["y"], c["w"], c["h"])))
    if not a.box and not a.anchor:
        out.append((None, (0, 0, shape[1], shape[0])))
    return out


def cut(X, box):
    x, y, w, h = box
    return X[y:y + h, x:x + w]


def gain_lut(g):
    return np.minimum(np.arange(256) * g, 255).astype(np.uint8)


# ---------------------------------------------------------------------------------------------- diff

def diff_pair(name, fa, fb, a, levels):
    fs = Files()
    A, B = fs.load(fa), fs.load(fb)
    if A.shape != B.shape:
        return [{"name": name, "a": str(fa), "b": str(fb), "sizeMismatch": [list(A.shape), list(B.shape)]}]
    ident = fs.same(fa, fb)
    rows = []
    for label, box in regions([fb, fa], a, A.shape):
        RA, RB = cut(A, box), cut(B, box)
        D, M, r = stats(RA, RB, levels)
        n = M.size
        sa, sb = RA.reshape(-1, 3).sum(0, dtype=np.int64), RB.reshape(-1, 3).sum(0, dtype=np.int64)
        r = {"name": name, "region": label, "box": list(box), "identical": ident if label is None else r["max"] == 0} | r
        r["bias"] = bias(RA, RB)
        r["dL"] = round(float(LUMA @ (sb - sa) / n), 5)
        b = bbox(M, a.bbox_thr)
        r["bbox"] = None if b is None else [b[0] + box[0], b[1] + box[1], b[2], b[3]]
        if a.heat and r["max"] > 0:
            heat = Path(a.heat)
            if heat.suffix.lower() != ".png":
                heat.mkdir(parents=True, exist_ok=True)
                heat = heat / (Path(name).stem + (f".{label}" if label else "") + ".diff.png")
            else:
                heat.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(gain_lut(a.gain)[M]).save(heat)
            r["heat"] = str(heat)
        rows.append(r)
    return rows


def cmd_diff(a):
    pa, pb = Path(a.a), Path(a.b)
    if pa.is_dir() != pb.is_dir():
        sys.exit("diff: give two images or two directories")
    if pa.is_dir():
        names = [p.name for p in sorted(pa.glob(a.match))]
        pairs = [(n, pa / n, pb / n) for n in names if (pb / n).exists()]
        missing = [n for n in names if not (pb / n).exists()] + [p.name for p in sorted(pb.glob(a.match)) if not (pa / p.name).exists()]
    else:
        pairs, missing = [(pb.name if pa.name == pb.name else f"{pa.name} vs {pb.name}", pa, pb)], []
    if a.heat and len(pairs) > 1 and Path(a.heat).suffix.lower() == ".png":
        sys.exit("diff: --heat takes a directory when there are several pairs")
    levels = tuple(ints(a.thr))
    with ThreadPoolExecutor(max_workers=max(1, a.jobs), initializer=raise_thread) as pool:
        results = [r for rows in pool.map(lambda p: diff_pair(*p, a, levels), pairs) for r in rows]
    if a.json:
        print(json.dumps({"pairs": results, "missing": missing}, indent=2))
        return
    w = max([len(r["name"] + (f" / {r['region']}" if r.get("region") else "")) for r in results] + [4])
    print(f"{'name':{w}} {'ident':5} {'max':>4} {'mean':>8} " + " ".join(f"{'>' + str(l):>9}" for l in levels)
          + f" {'bias R,G,B':>22} {'dL':>8}  bbox x,y,w,h")
    for r in results:
        n = r["name"] + (f" / {r['region']}" if r.get("region") else "")
        if "sizeMismatch" in r:
            print(f"{n:{w}} size {r['sizeMismatch'][0]} vs {r['sizeMismatch'][1]}")
            continue
        bb = ",".join(map(str, r["bbox"])) if r["bbox"] else "-"
        print(f"{n:{w}} {('yes' if r['identical'] else 'no'):5} {r['max']:4} {r['mean']:8.4f} "
              + " ".join(f"{r['over'][str(l)]:9}" for l in levels)
              + f" {','.join(f'{v:+.3f}' for v in r['bias']):>22} {r['dL']:+8.3f}  {bb}" + (f"  {r['heat']}" if r.get("heat") else ""))
    for n in missing:
        print(f"{n:{w}} only on one side")


# ---------------------------------------------------------------------------------------------- crop

def zoomed(X, z):
    return X if z == 1 else np.repeat(np.repeat(X, z, axis=0), z, axis=1)


def cmd_crop(a):
    if not a.box and not a.anchor:
        sys.exit("crop: give --box and/or --anchor")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for f in expand(a.images, a.match):
        X = decode(f)
        for label, box in regions([f], a, X.shape):
            p = out / f"{f.stem}.{label}.png"
            Image.fromarray(zoomed(cut(X, box), a.zoom)).save(p)
            print(p)


# --------------------------------------------------------------------------------------------- thumb

def cmd_thumb(a):
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for f in expand(a.images, a.match):
        im = Image.fromarray(decode(f))
        k = a.short / min(im.size)
        if k < 1:
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.BOX)
        p = out / f"{f.stem}.jpg"
        im.save(p, quality=a.quality)
        print(p)


# ---------------------------------------------------------------------------------------------- mean

def cmd_mean(a):
    files = expand(a.images, a.match)
    if not files:
        sys.exit("mean: no images")
    total = None
    for f in files:
        X = decode(f).astype(np.float64) / 255
        if not a.codes:
            X = np.where(X <= 0.04045, X / 12.92, ((X + 0.055) / 1.055) ** 2.4)
        if total is not None and X.shape != total.shape:
            sys.exit(f"mean: {f} is {X.shape[1]}x{X.shape[0]}, the first {total.shape[1]}x{total.shape[0]}")
        total = X if total is None else total + X
    M = total / len(files)
    if not a.codes:
        M = np.where(M <= 0.0031308, M * 12.92, 1.055 * M ** (1 / 2.4) - 0.055)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.clip(np.round(M * 255), 0, 255).astype(np.uint8)).save(a.out)
    print(f"{a.out} (the mean of {len(files)})")


# --------------------------------------------------------------------------------------------- sheet

def tile_size(X, a, region):
    h, w = X.shape[:2]
    if a.width:
        return a.width, max(1, round(h * a.width / w))
    if a.scale:
        return max(1, round(w * a.scale)), max(1, round(h * a.scale))
    if region is None and a.zoom == 1 and w > FULL_MAX:
        return FULL_MAX, max(1, round(h * FULL_MAX / w))
    return w * a.zoom, h * a.zoom


def to_tile(X, a, region, nearest=False):
    w, h = tile_size(X, a, region)
    if (w, h) == (X.shape[1], X.shape[0]):
        return Image.fromarray(X)
    if a.zoom > 1 and not a.width and not a.scale:
        return Image.fromarray(zoomed(X, a.zoom))
    return Image.fromarray(X).resize((w, h), Image.NEAREST if nearest else Image.BOX)


def cmd_sheet(a):
    inputs = [Path(p) for p in a.images]
    dirs = [p.is_dir() for p in inputs]
    if any(dirs) and not all(dirs):
        sys.exit("sheet: give images or directories, not both")
    if all(dirs) and len(inputs) > 1:
        names = [p.name for p in sorted(inputs[0].glob(a.match)) if all((d / p.name).exists() for d in inputs[1:])]
        groups = [(Path(n).stem, [d / n for d in inputs]) for n in names]
        labels = a.labels.split(",") if a.labels else [d.name for d in inputs]
    else:
        files = expand(a.images, a.match)
        labels = a.labels.split(",") if a.labels else [f.stem for f in files]
        groups = [(None, files)]
        if a.cols and not a.box and not a.anchor:
            groups = [(None, files[i:i + a.cols]) for i in range(0, len(files), a.cols)]
            labels = [labels[i:i + a.cols] for i in range(0, len(files), a.cols)]
    if a.diff and len(groups[0][1]) != 2:
        sys.exit("sheet: --diff needs exactly two inputs")
    lut = gain_lut(a.gain)
    rows = []  # [(title, [(label, PIL image)])]
    for gi, (gname, files) in enumerate(groups):
        imgs = [decode(f) for f in files]
        glabels = labels[gi] if a.cols and isinstance(labels[0], list) else labels
        for label, box in regions(files, a, imgs[0].shape):
            tiles = [cut(X, box) for X in imgs]
            row = [(glabels[j] if j < len(glabels) else files[j].stem, to_tile(t, a, label)) for j, t in enumerate(tiles)]
            if a.diff:
                if tiles[0].shape != tiles[1].shape:
                    sys.exit(f"sheet: --diff on images of different sizes ({files[0]}, {files[1]})")
                _, M, st = stats(tiles[0], tiles[1])
                row.append((f"diff x{a.gain:g} (max {st['max']})", to_tile(lut[M], a, label, nearest=True)))
            title = " / ".join(s for s in (gname, label) if s)
            rows.append((title, row))
    gap, bar = 4, a.text + 8
    font = ImageFont.load_default(a.text)
    cols = max(len(r) for _, r in rows)
    cw = [max((r[j][1].width for _, r in rows if j < len(r)), default=0) for j in range(cols)]
    rh = [max(t.height for _, t in r) + bar for _, r in rows]
    im = Image.new("RGB", (sum(cw) + gap * (cols - 1), sum(rh) + gap * (len(rows) - 1)), "#202020")
    dr = ImageDraw.Draw(im)
    y = 0
    for (title, row), h in zip(rows, rh):
        x = 0
        for j, (label, t) in enumerate(row):
            im.paste(t, (x, y + bar))
            dr.text((x + 4, y + 3), (f"{title}: {label}" if title and j == 0 else label), fill="white", font=font)
            x += cw[j] + gap
        y += h + gap
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out)
    print(f"{out} ({im.width}x{im.height}, {len(rows)} rows x {cols} columns)")


# --------------------------------------------------------------------------------------------- stats

def cmd_stats(a):
    pct = [float(p) for p in a.pct.split(",")] if a.pct else []
    res = []
    for f in expand(a.images, a.match):
        X = decode(f)
        for label, box in regions([f], a, X.shape):
            R = cut(X, box)
            m = metrics(R)
            y = R.astype(np.float64) @ LUMA
            m["lumaPercentiles"] = {f"{p:g}": round(float(v), 2) for p, v in zip(pct, np.percentile(y, pct))}
            if a.oklab:
                m["oklab"] = oklab_median(R)
            if a.split:
                m["split"] = oklab_split(R)
            if a.linear:
                m["linear"] = linear_stats(R, pct)
            if a.cover:
                rgb = R[..., :3].astype(np.int32)
                m["cover"] = round(float(np.mean(rgb[..., 0] > 2 * rgb[..., 1])) * 100, 2)
            if a.mask:
                bare = cut(decode(mask_of(f, a.against)), box) if a.against else None
                m["mask"] = mask_stats(R, cut(decode(mask_of(f, a.mask)), box), bare)
            res.append({"name": f.name, "region": label, "box": list(box)} | m)
    if a.json:
        print(json.dumps(res, indent=2))
        return
    w = max([len(r["name"] + (f" / {r['region']}" if r["region"] else "")) for r in res] + [4])
    print(f"{'name':{w}} {'mean R,G,B':>20} {'luma':>7} {'std':>6} {'adj':>6} {'>245%':>7}  " + " ".join(f"{'p' + k:>7}" for k in (f"{p:g}" for p in pct)))
    for r in res:
        n = r["name"] + (f" / {r['region']}" if r["region"] else "")
        print(f"{n:{w}} {','.join(f'{v:.1f}' for v in r['meanRGB']):>20} {r['lumaMean']:7.2f} {r['lumaStdDev']:6.2f} "
              f"{r['meanAdjacentLumaDifference']:6.3f} {r['brightPixelPercent']:7.3f}  "
              + " ".join(f"{v:7.2f}" for v in r["lumaPercentiles"].values())
              + (f"  oklab L {r['oklab']['L']:.3f} C {r['oklab']['C']:.3f} h {r['oklab']['h']:.1f}" if "oklab" in r else "")
              + (f"  cover {r['cover']:.1f}%" if "cover" in r else ""))
        if "linear" in r:
            k = r["linear"]
            print(f"  linear Y {k['Y']:.5f}  " + " ".join(f"p{p} {v:.5f}" for p, v in k["percentiles"].items())
                  + f"  oklab L {k['L']:.4f} a {k['a']:+.4f} b {k['b']:+.4f}")
        if "split" in r:
            print(f"  median L {r['split']['medianL']:.3f}")
            for part, p in r["split"]["parts"].items():
                print(f"  {part:5} L {p['L']:.3f} C {p['C']:.3f} h {p['h']:5.1f}  rgb {','.join(f'{v:.4f}' for v in p['rgb'])}  ({p['px']} px)")
        if "mask" in r:
            k = r["mask"]
            print(f"  marked {k['share']:.2f} %  edge {k['edgeShare']:.2f} %"
                  + (f"  dL {k['dL']:+.4f} dC {k['dC']:+.4f}" if "dL" in k else ""))
            for key, what in (("near", "against the rest round them"), ("against", "against the same pixels")):
                if key in k:
                    g = k[key]
                    print(f"  {what}: dL {g['dL']:+.4f} [{g['dL10']:+.4f}, {g['dL90']:+.4f}]  dC {g['dC']:+.4f} [{g['dC10']:+.4f}, {g['dC90']:+.4f}]")
            for part in ("marked", "rest"):
                p = k.get(part)
                if p:
                    print(f"  {part:6} L {p['L']:.3f} [{p['L10']:.3f}, {p['L90']:.3f}]  C {p['C']:.3f} [{p['C10']:.3f}, {p['C90']:.3f}]"
                          f"  h {p['h']:5.1f} [{p['h10']:5.1f}, {p['h90']:5.1f}]  ({p['px']} px)")


def mask_of(f, mask):
    """The mask capture of image f: --mask a file, or a directory holding one of f's name."""
    m = Path(mask)
    return m / Path(f).name if m.is_dir() else m


def mask_stats(R, M, bare=None):
    """The region's pixels in three parts: `marked` where the mask differs from the image by more than
    16 levels in a channel and its red is its largest, `edge` where it differs so and its green is,
    `rest` the others. The test is the largest channel and not a ratio, since a bright paint leaves
    the display chain desaturated: about the sun a marked red comes out salmon, its red under twice
    its green. Each marked pixel's dL and dC are against the rest round it, since the rest of a sky
    is lighter or darker by its elevation. Against `bare`, the same view without what the mask
    marks, the differences leave out a change the marked pixels made to the whole frame (an exposure
    that meters the frame)."""
    if M.shape != R.shape or (bare is not None and bare.shape != R.shape):
        return {"error": f"mask shape {list(M.shape)} against {list(R.shape)}"}
    c = M[..., :3].reshape(-1, 3).astype(np.int32)
    painted = np.abs(c - R[..., :3].reshape(-1, 3).astype(np.int32)).max(axis=1) > 16
    marked = painted & (c[:, 0] > c[:, 1]) & (c[:, 0] > c[:, 2])
    edge = painted & (c[:, 1] > c[:, 0]) & (c[:, 1] > c[:, 2])
    rest = ~marked & ~edge
    _, L, A, B = oklab_pixels(R)
    C, H = np.hypot(A, B), np.degrees(np.arctan2(B, A)) % 360

    def part(keep):
        if not keep.any():
            return None
        h = H[keep]
        # so a spread across 0 / 360 reads as one
        centre = np.degrees(np.arctan2(np.sin(np.radians(h)).mean(), np.cos(np.radians(h)).mean())) % 360
        h = centre + (h - centre + 180) % 360 - 180
        q = lambda v: [round(float(x), 4) for x in np.percentile(v, [10, 50, 90])]
        (l10, l50, l90), (c10, c50, c90), (h10, h50, h90) = q(L[keep]), q(C[keep]), q(h)
        return {"L": l50, "L10": l10, "L90": l90, "C": c50, "C10": c10, "C90": c90,
                "h": round(h50 % 360, 1), "h10": round(h10 % 360, 1), "h90": round(h90 % 360, 1), "px": int(keep.sum())}

    out = {"share": round(float(marked.mean()) * 100, 2), "edgeShare": round(float(edge.mean()) * 100, 2),
           "marked": part(marked), "rest": part(rest)}
    if out["marked"] and out["rest"]:
        out["dL"] = round(out["marked"]["L"] - out["rest"]["L"], 4)
        out["dC"] = round(out["marked"]["C"] - out["rest"]["C"], 4)
    if marked.any() and rest.any():
        # the Gaussian mean (a sigma of 1 % of the region's width) over the rest's pixels only, so
        # neither the marked nor the edge pull in
        h, w = R.shape[:2]
        sigma = max(4.0, 0.01 * w)
        keep = rest.reshape(h, w).astype(np.float64)
        dL = (L.reshape(h, w) - masked_blur(L.reshape(h, w), keep, sigma)).reshape(-1)[marked]
        dC = (C.reshape(h, w) - masked_blur(C.reshape(h, w), keep, sigma)).reshape(-1)[marked]
        (l10, l50, l90), (c10, c50, c90) = ([round(float(x), 4) for x in np.percentile(v, [10, 50, 90])] for v in (dL, dC))
        out["near"] = {"dL": l50, "dL10": l10, "dL90": l90, "dC": c50, "dC10": c10, "dC90": c90}
    if bare is not None and marked.any():
        _, L0, A0, B0 = oklab_pixels(bare)
        dL, dC = (L - L0)[marked], (C - np.hypot(A0, B0))[marked]
        (l10, l50, l90), (c10, c50, c90) = ([round(float(x), 4) for x in np.percentile(v, [10, 50, 90])] for v in (dL, dC))
        out["against"] = {"dL": l50, "dL10": l10, "dL90": l90, "dC": c50, "dC10": c10, "dC90": c90}
    return out


def oklab_of_linear(lin):
    """The Oklab L, a and b of linear sRGB colours (..., 3) (Björn Ottosson's Oklab)."""
    lms = lin @ np.array([[0.4122214708, 0.2119034982, 0.0883024619],
                          [0.5363325363, 0.6806995451, 0.2817188376],
                          [0.0514459929, 0.1073969566, 0.6299787005]])
    l_, m_, s_ = np.moveaxis(np.cbrt(lms), -1, 0)
    L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_
    A = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_
    B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    return L, A, B


def oklab_pixels(R):
    """linear RGB (n, 3), then L, a and b (each n)"""
    c = R[..., :3].reshape(-1, 3).astype(np.float64) / 255
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    L, A, B = oklab_of_linear(lin)
    return lin, L, A, B


def linear_stats(R, pct):
    lin, _, _, _ = oklab_pixels(R)
    y = lin @ np.array([0.2126, 0.7152, 0.0722])
    L, A, B = oklab_of_linear(lin.mean(axis=0))
    return {"Y": round(float(y.mean()), 6),
            "percentiles": {f"{p:g}": round(float(v), 6) for p, v in zip(pct, np.percentile(y, pct))},
            "L": round(float(L), 5), "a": round(float(A), 5), "b": round(float(B), 5)}


def oklab_median(R):
    """The median Oklab L, C and hue (degrees) of 8-bit sRGB pixels."""
    _, L, A, B = oklab_pixels(R)
    h = np.degrees(np.arctan2(B, A)) % 360
    return {"L": round(float(np.median(L)), 4), "C": round(float(np.median(np.hypot(A, B))), 4), "h": round(float(np.median(h)), 1)}


def oklab_split(R):
    """Four parts, each the mean Oklab L, C and hue (C and h taken from the mean a and b) and the mean
    linear RGB of its pixels: `under` and `over` the region's own median L (a crown's dark and lit
    halves), `p5` the darkest 5 % and `p90` the brightest 10 %."""
    lin, L, A, B = oklab_pixels(R)
    median, low, high = np.percentile(L, [50, 5, 90])

    def mean_of(keep):
        a, b = float(A[keep].mean()), float(B[keep].mean())
        return {"L": round(float(L[keep].mean()), 4), "C": round(float(np.hypot(a, b)), 4), "h": round(float(np.degrees(np.arctan2(b, a)) % 360), 1),
                "rgb": [round(float(v), 5) for v in lin[keep].mean(axis=0)], "px": int(keep.sum())}

    return {"medianL": round(float(median), 4),
            "parts": {"under": mean_of(L <= median), "over": mean_of(L >= median), "p5": mean_of(L <= low), "p90": mean_of(L >= high)}}


# -------------------------------------------------------------------------------------------- flicker

# an odd frame also flashes this share of pixels (0.5 per mille) above the median, so a clip that
# hardly flashes (a ground truth) lists none
ODD_FLOOR = 0.5e-3
LUMA32 = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)


def clip_frames(d, span):
    """[(frame, path)] in frame order, within span (a, b) when given"""
    d = Path(d)
    src = d / "full" if (d / "full").is_dir() else d
    # (tools/world/look.mjs writes m0.png, m1.png)
    files = sorted((int(p.stem.removeprefix("m")), p) for p in src.glob("*.png") if p.stem.removeprefix("m").isdigit())
    if span:
        files = [(i, p) for i, p in files if span[0] <= i <= span[1]]
    gaps = [files[k][0] for k in range(1, len(files)) if files[k][0] != files[k - 1][0] + 1]
    if gaps:
        sys.exit(f"clip {src}: frames not consecutive (a gap before frame {gaps[0]}); pick a run with --frames")
    if len(files) < 5:
        sys.exit(f"clip {src}: {len(files)} frames, the measures need at least 5")
    return files


def flicker_clip(d, a):
    """The flicker measures of one clip, per region. Luma is Rec. 709 of the 8-bit values (float32),
    in levels:
      F       mean |L_t - L_t-1|
      Fhp     mean |L_t - ( L_t-2 + L_t+2 ) / 2|, the temporal high-pass
      spike   s = L_t - ( L_t-1 + L_t+1 ) / 2, a one-frame flash: the share of pixel-frames with |s|
              over each --spike level and with s over the first (`bright`), in per mille, its 99.9th
              percentile (`p999`), and the share of pixels that flash over the first level at least
              once (`once`, %)
      std     the mean per-pixel standard deviation over the frames; `mean` the luma mean
    The map is the share of frames whose |s| exceeds the first level, times 255 x --gain.
    Odd frames: a paused page's stepped frames now and then come out as a discrete alternative image
    (scattered vegetation pixels off by up to 190 levels),
    which in a 120-frame meadow clip raised Fhp by about 5 % and the flashes by about 6 % from one
    frame. A frame whose flash share over all the regions exceeds --odd times the clip's median and
    the median by ODD_FLOOR is listed (`odd`); --drop-odd leaves out every term that reads one, so
    A/Bs of small effects compare the wind's flicker rather than which clip caught an odd frame."""
    files = clip_frames(d, tuple(ints(a.frames.replace("-", ","))) if a.frames else None)
    first = decode(files[0][1])
    regs = regions([files[0][1]], a, first.shape)
    levels = [float(v) for v in a.spike.split(",")]

    def lumas(f):
        Y = decode(f).astype(np.float32) @ LUMA32
        return [cut(Y, box).copy() for _, box in regs]

    with ThreadPoolExecutor(max_workers=max(1, a.jobs), initializer=raise_thread) as pool:
        per = list(pool.map(lumas, [p for _, p in files]))
    n = len(files)
    stacks = [np.stack([f[k] for f in per]) for k in range(len(regs))]
    share = sum((np.abs(s[1:-1] - (s[:-2] + s[2:]) / 2) > levels[0]).sum(axis=(1, 2)) for s in stacks) / sum(s[0].size for s in stacks)
    med = float(np.median(share))
    odd = [int(i) + 1 for i in np.nonzero((share > a.odd * med) & (share > med + ODD_FLOOR))[0]] if a.odd > 0 else []
    out = {"clip": str(d), "frames": [files[0][0], files[-1][0]], "odd": [files[i][0] for i in odd], "dropped": bool(a.drop_odd and odd), "regions": []}
    bad = np.zeros(n, bool)
    if a.drop_odd:
        bad[odd] = True
    # none of the terms kept reads an odd frame
    k1 = ~(bad[:-1] | bad[1:])
    k2 = ~(bad[:-4] | bad[2:-2] | bad[4:])
    ks = ~(bad[:-2] | bad[1:-1] | bad[2:])
    for k, (label, box) in enumerate(regs):
        s = stacks[k]
        d1 = np.abs(np.diff(s, axis=0))[k1]
        hp = np.abs(s[2:-2] - (s[:-4] + s[4:]) / 2)[k2]
        sp = (s[1:-1] - (s[:-2] + s[2:]) / 2)[ks]
        ab = np.abs(sp)
        r = {"region": label, "box": list(box), "F": round(float(d1.mean()), 3), "Fhp": round(float(hp.mean()), 3)}
        for v in levels:
            r[f"spike>{v:g}"] = round(float((ab > v).mean()) * 1e3, 3)
        r[f"bright>{levels[0]:g}"] = round(float((sp > levels[0]).mean()) * 1e3, 3)
        r["p999"] = round(float(np.percentile(ab, 99.9)), 2)
        flashes = ab > levels[0]
        r["once"] = round(float(flashes.any(axis=0).mean()) * 100, 2)
        r["std"] = round(float(s[~bad].std(axis=0).mean()), 3)
        r["mean"] = round(float(s[~bad].mean()), 2)
        if a.map:
            m = Path(a.map)
            if m.suffix.lower() != ".png":
                m.mkdir(parents=True, exist_ok=True)
                m = m / (Path(d).name + (f".{label}" if label else "") + ".flash.png")
            else:
                m.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(np.clip(flashes.mean(axis=0) * 255 * a.gain, 0, 255).astype(np.uint8)).save(m)
            r["map"] = str(m)
        out["regions"].append(r)
    if a.save:
        (Path(d) / "flicker.json").write_text(json.dumps(out, indent=1))
    return out


LEAP_SIZE = (320, 180)
LEAP_SQUARE, LEAP_REACH, LEAP_ROUND = 10, 7, 4


def leaps_clip(d, a):
    """What changes at once while the camera moves. Each square of a frame (32 by 18 of them) is looked
    for in the next frame, up to LEAP_REACH of 320 pixels to each side; what is left over after that, the mean
    luma difference in levels, is set against its median over the frames round it. So what only moves is no
    finding, nor what changes evenly as water does; what an edge that goes by uncovers is one. A frame is told
    by its number, the later of the two."""
    files = clip_frames(d, tuple(ints(a.frames.replace("-", ","))) if a.frames else None)
    W, H = LEAP_SIZE
    B, R = LEAP_SQUARE, LEAP_REACH

    def small(p):
        return np.asarray(Image.open(p).convert("L").resize((W, H), Image.BOX)).astype(np.float32)

    with ThreadPoolExecutor(max_workers=max(1, a.jobs), initializer=raise_thread) as pool:
        A = list(pool.map(small, [p for _, p in files]))

        def rest(i):
            best = np.full((H // B, W // B), np.inf, np.float32)
            P = np.pad(A[i + 1], R, mode="edge")
            for y in range(2 * R + 1):
                for x in range(2 * R + 1):
                    e = np.abs(A[i] - P[y:y + H, x:x + W]).reshape(H // B, B, W // B, B).mean((1, 3))
                    np.minimum(best, e, out=best)
            return best

        S = np.stack(list(pool.map(rest, range(len(A) - 1))))
    X = np.stack([S[i] - np.median(S[max(0, i - LEAP_ROUND):i + LEAP_ROUND + 1], axis=0) for i in range(len(S))])
    # (the picture's own edge brings what was not there)
    X[:, :, [0, -1]] = X[:, [0, -1]] = 0
    hit = X > a.over
    share = hit.mean((1, 2))
    worst = [int(i) for i in np.argsort(-share, kind="stable")[:10] if share[i] > 0]
    out = {"clip": str(d), "frames": [files[0][0], files[-1][0]], "leaps": round(float(hit.mean()) * 1e3, 3),
           "moments": int((share > 0.01).sum()),
           "worst": [{"frame": files[i + 1][0], "share": round(float(share[i]) * 100, 1), "levels": round(float(X[i].max()), 1)} for i in worst]}
    if a.out and worst:
        w, h = 640, 360
        sheet = Image.new("RGB", (2 * w + 4, min(len(worst), 6) * (h + 4)))
        for k, i in enumerate(worst[:6]):
            for c in (0, 1):
                im = Image.open(files[i + c][1]).convert("RGB").resize((w, h))
                g = ImageDraw.Draw(im)
                for y, x in zip(*np.nonzero(hit[i])):
                    g.rectangle((x * w // (W // B), y * h // (H // B), (x + 1) * w // (W // B), (y + 1) * h // (H // B)), outline=(255, 60, 0))
                g.text((4, 3), str(files[i + c][0]), fill=(255, 255, 0))
                sheet.paste(im, ((w + 4) * c, (h + 4) * k))
        out["sheet"] = str(a.out if len(a.clips) == 1 else Path(a.out).with_stem(f"{Path(a.out).stem}-{Path(d).name}"))
        Path(out["sheet"]).parent.mkdir(parents=True, exist_ok=True)
        sheet.save(out["sheet"])
    return out


def cmd_leaps(a):
    res = [leaps_clip(d, a) for d in a.clips]
    if a.json:
        print(json.dumps(res, indent=2))
        return
    w = max([len(Path(c["clip"]).name) for c in res] + [4])
    print(f"{'clip':{w}} {'leaps‰':>7} {'moments':>7}  worst: frame share% levels")
    for c in res:
        print(f"{Path(c['clip']).name:{w}} {c['leaps']:7.3f} {c['moments']:7d}  " + "; ".join(f"{m['frame']} {m['share']:g} {m['levels']:g}" for m in c["worst"]) + (f"  {c['sheet']}" if c.get("sheet") else ""))


def cmd_flicker(a):
    if a.map and Path(a.map).suffix.lower() == ".png" and (len(a.clips) > 1 or len(a.box or []) + (1 if a.anchor else 0) > 1):
        sys.exit("flicker: --map takes a directory when there are several clips or regions")
    res = [flicker_clip(d, a) for d in a.clips]
    if a.json:
        print(json.dumps(res, indent=2))
        return
    lv = [f"{float(v):g}" for v in a.spike.split(",")]
    w = max([len(Path(c["clip"]).name + (f" / {r['region']}" if r["region"] else "")) for c in res for r in c["regions"]] + [4])
    print(f"{'clip':{w}} {'F':>6} {'Fhp':>6} " + " ".join(f"{'>' + v + '‰':>8}" for v in lv)
          + f" {'bright‰':>8} {'p999':>6} {'once%':>6} {'std':>6} {'mean':>7}")
    for c in res:
        for r in c["regions"]:
            n = Path(c["clip"]).name + (f" / {r['region']}" if r["region"] else "")
            print(f"{n:{w}} {r['F']:6.3f} {r['Fhp']:6.3f} " + " ".join(f"{r['spike>' + v]:8.3f}" for v in lv)
                  + f" {r['bright>' + lv[0]]:8.3f} {r['p999']:6.2f} {r['once']:6.2f} {r['std']:6.3f} {r['mean']:7.2f}"
                  + (f"  {r['map']}" if r.get("map") else ""))
        if c["odd"]:
            print(f"  odd frames {c['odd']}" + (" (dropped)" if c["dropped"] else " (kept: --drop-odd leaves them out)"))


# ---------------------------------------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description="Image differences, crops, sheets and statistics for captures.")
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p):
        p.add_argument("--box", action="append", help="x,y,w,h in image pixels (repeatable)")
        p.add_argument("--anchor", help="named crop anchors from the capture JSON: a,b or all")
        p.add_argument("--anchors", help="anchors from this JSON file instead of <image>.json")
        p.add_argument("--match", default="*.png", help="the files a directory stands for")

    p = sub.add_parser("diff", help="differences of two images or two directories")
    p.add_argument("a")
    p.add_argument("b")
    common(p)
    p.add_argument("--thr", default=",".join(map(str, LEVELS)), help="levels to count pixels over")
    p.add_argument("--bbox-thr", type=int, default=0, help="the level the bounding box encloses")
    p.add_argument("--heat", help="heat map: a .png file for one pair, else a directory")
    p.add_argument("--gain", type=float, default=8)
    p.add_argument("--json", action="store_true")
    p.add_argument("--jobs", type=int, default=min(4, max(1, (os.cpu_count() or 2) // 2)))
    p.set_defaults(fn=cmd_diff)

    p = sub.add_parser("crop", help="cut boxes or named anchors")
    p.add_argument("images", nargs="+")
    common(p)
    p.add_argument("--zoom", type=int, default=1)
    p.add_argument("--out", required=True)
    p.set_defaults(fn=cmd_crop)

    p = sub.add_parser("sheet", help="a labelled grid of images or crops")
    p.add_argument("images", nargs="+")
    common(p)
    p.add_argument("--labels")
    p.add_argument("--cols", type=int)
    p.add_argument("--diff", action="store_true")
    p.add_argument("--gain", type=float, default=8)
    p.add_argument("--zoom", type=int, default=1)
    p.add_argument("--scale", type=float)
    p.add_argument("--width", type=int)
    p.add_argument("--text", type=int, default=10, help="the labels' height in pixels")
    p.add_argument("--out", required=True)
    p.set_defaults(fn=cmd_sheet)

    p = sub.add_parser("thumb", help="small JPEGs of images")
    p.add_argument("images", nargs="+")
    p.add_argument("--match", default="*.png", help="the files a directory stands for")
    p.add_argument("--short", type=int, default=360)
    p.add_argument("--quality", type=int, default=88)
    p.add_argument("--out", required=True)
    p.set_defaults(fn=cmd_thumb)

    p = sub.add_parser("mean", help="the per-pixel mean of images, in linear light")
    p.add_argument("images", nargs="+")
    p.add_argument("--match", default="*.png", help="the files a directory stands for")
    p.add_argument("--codes", action="store_true", help="average the code values as stored")
    p.add_argument("--out", required=True)
    p.set_defaults(fn=cmd_mean)

    p = sub.add_parser("stats", help="mean, luma, percentiles per image or region")
    p.add_argument("images", nargs="+")
    common(p)
    p.add_argument("--pct", default="1,5,50,95,99")
    p.add_argument("--oklab", action="store_true", help="the median Oklab L, C and hue")
    p.add_argument("--linear", action="store_true", help="the mean linear luminance Y, its --pct percentiles and the Oklab L, a, b of the mean linear colour")
    p.add_argument("--split", action="store_true", help="the means under and over the median L, of the darkest 5 %% and the brightest 10 %%")
    p.add_argument("--cover", action="store_true", help="the share of red pixels (a part drawn red)")
    p.add_argument("--mask", help="a mask capture of the same view (a file, or a directory of the same names): Oklab medians of its marked pixels and the rest")
    p.add_argument("--against", help="with --mask, the same view without what the mask marks (a file or a directory): the marked pixels' own dL and dC")
    p.add_argument("--json", action="store_true")
    p.set_defaults(fn=cmd_stats)

    p = sub.add_parser("flicker", help="frame-to-frame flicker of a clip's consecutive frames per region")
    p.add_argument("clips", nargs="+")
    common(p)
    p.add_argument("--frames", help="a-b: the frames to keep")
    p.add_argument("--spike", default="20,40", help="the flash levels counted (the first also for `bright`, `once` and --map)")
    p.add_argument("--map", help="flash map: a .png file for one clip and region, else a directory")
    p.add_argument("--gain", type=float, default=8)
    p.add_argument("--json", action="store_true")
    p.add_argument("--save", action="store_true", help="write <clip>/flicker.json")
    p.add_argument("--odd", type=float, default=2.5, help="an odd frame flashes this many times the clip's median (0: none)")
    p.add_argument("--drop-odd", action="store_true", help="leave out the terms that read an odd frame")
    p.add_argument("--jobs", type=int, default=min(4, max(1, (os.cpu_count() or 2) // 2)))
    p.set_defaults(fn=cmd_flicker)

    p = sub.add_parser("leaps", help="what changes at once in a flight, moving things set aside")
    p.add_argument("clips", nargs="+")
    p.add_argument("--frames", help="a-b, by number")
    p.add_argument("--over", type=float, default=6, help="levels that a square changes by beyond its neighbours in time")
    p.add_argument("--out", help="a sheet of the worst moments, before and after, the squares marked")
    p.add_argument("--json", action="store_true")
    p.add_argument("--jobs", type=int, default=min(4, max(1, (os.cpu_count() or 2) // 2)))
    p.set_defaults(fn=cmd_leaps)

    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
