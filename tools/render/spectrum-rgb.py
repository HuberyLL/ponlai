# /// script
# requires-python = ">=3.10"
# dependencies = ["colour-science>=0.4.4", "numpy"]
# ///
"""Turns a measured reflectance spectrum into the linear Rec. 709 albedo a material takes.

A material's albedo is set from a measured spectrum where one exists (a sand, a rock, a leaf):
the spectrum is integrated against the CIE 1931 2-degree colour matching functions under
illuminant D65, normalised so that a white of reflectance 1 has Y = 1, and taken from XYZ to
linear Rec. 709 (sRGB's primaries, no transfer curve), the space the shaders work in. The tables
are colour-science's (the CIE's own, at 1 nm); the spectrum is interpolated onto them. Cite the
spectrum's source where its numbers are used, as GroundLook.ts does.

Usage:
  uv run tools/render/spectrum-rgb.py FILE [--range 380,780] [--json]

Options:
  FILE        the spectrum: two numbers a line, wavelength (nm) and reflectance (0 to 1); other
              lines (headers, comments) and rows with a negative wavelength (end markers) are skipped
  --range     the wavelengths integrated over, nm (380,780); the spectrum must cover them
  --json      prints JSON instead of the table

Prints the linear Rec. 709 albedo, red and blue over green, and the luminance Y. A flat spectrum
of reflectance r gives ( r, r, r ): D65 is Rec. 709's white.

Exit codes: 0 done; 2 a bad option, or a spectrum that cannot be read or does not cover the range.
"""

import json
import sys


def fail(message):
    print(f"spectrum-rgb: {message}", file=sys.stderr)
    sys.exit(2)


def read_spectrum(path):
    """The (wavelength, reflectance) rows of a file, sorted; other lines are skipped."""
    rows = []
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            for line in f:
                parts = line.replace(",", " ").split()
                if len(parts) < 2:
                    continue
                try:
                    nm, r = float(parts[0]), float(parts[1])
                except ValueError:
                    continue
                if nm >= 0:
                    rows.append((nm, r))
    except OSError as e:
        fail(f"cannot read {path}: {e.strerror}")
    if len(rows) < 2:
        fail(f"{path} holds no spectrum (two numbers a line)")
    rows.sort()
    return rows


def parse(argv):
    path, lo, hi, as_json = None, 380.0, 780.0, False
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == "--json":
            as_json = True
        elif a == "--range":
            i += 1
            try:
                lo, hi = (float(v) for v in argv[i].split(","))
            except (IndexError, ValueError):
                fail("--range takes two wavelengths, nm: --range 380,780")
        elif a.startswith("--"):
            fail(f"unknown option {a} (--help prints the manual)")
        elif path is None:
            path = a
        else:
            fail(f"one spectrum at a time ({a})")
        i += 1
    if path is None:
        fail("no spectrum given (--help prints the manual)")
    if not lo < hi:
        fail("--range must rise")
    return path, lo, hi, as_json


def main(argv):
    if not argv or "--help" in argv or "-h" in argv:
        print(__doc__.strip())
        return 0
    path, lo, hi, as_json = parse(argv)
    rows = read_spectrum(path)
    if rows[0][0] > lo or rows[-1][0] < hi:
        fail(f"the spectrum covers {rows[0][0]:g} to {rows[-1][0]:g} nm, not the range {lo:g} to {hi:g}")

    import numpy as np
    import colour

    nm = np.arange(lo, hi + 0.5, 1.0)
    r = np.interp(nm, [w for w, _ in rows], [v for _, v in rows])
    shape = colour.SpectralShape(lo, hi, 1)
    cmfs = colour.MSDS_CMFS["CIE 1931 2 Degree Standard Observer"].copy().align(shape).values
    light = colour.SDS_ILLUMINANTS["D65"].copy().align(shape).values
    weights = cmfs * light[:, None]
    xyz = (weights * r[:, None]).sum(axis=0) / weights[:, 1].sum()
    rgb = colour.RGB_COLOURSPACES["sRGB"].matrix_XYZ_to_RGB @ xyz

    result = {
        "file": path,
        "range": [lo, hi],
        "rgb": [round(float(v), 4) for v in rgb],
        "redOverGreen": round(float(rgb[0] / rgb[1]), 3),
        "blueOverGreen": round(float(rgb[2] / rgb[1]), 3),
        "Y": round(float(xyz[1]), 4),
    }
    if as_json:
        print(json.dumps(result))
    else:
        r0, g0, b0 = result["rgb"]
        print(f"{path} ({lo:g} to {hi:g} nm, CIE 1931 2-degree, D65)")
        print(f"  linear Rec. 709  ( {r0}, {g0}, {b0} )")
        print(f"  red / green {result['redOverGreen']}, blue / green {result['blueOverGreen']}, Y {result['Y']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
