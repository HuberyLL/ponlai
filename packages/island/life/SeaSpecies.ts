/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/fish/FishSpecies.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type { Anatomy } from './FishGeometry.ts';
import type { FishSkin } from './SwimmerMaterial.ts';

// The bodies and skins of the sea's creatures.
//
// The bodies and skins of the sea's creatures: real species of a warm coast that a warm current
// reaches (as the Kuroshio reaches Taiwan, the Ryukyu Islands and southern Japan), round the
// reef the island's floor carries (Seabed.ts: shallows of white coral sand with tropical
// seagrass, the stones that stand on it, grown over, the slope below the shallows, the open sea
// deeper). Docs: docs/design/life-and-islanders.md, The sea's life.
//
// The anatomy tables are in the fish's frame (FishGeometry.ts: the total length 1), their profiles
// from tidewater's FishSpecies (4811ba4) where it has the family (the mullet, a jack, a clupeid's
// slender silverside), the rest drawn from the species' published proportions. The colours are
// sRGB, from photographs of the living animal in the water (counter-shaded: a dark back, a pale
// belly), the silver a fish's guanine layer: a metal-like specular share of its flank. Each fin
// is fleshy or rayed as the species' own is (`flesh`): every fin of the sharks, and a jack's stiff
// tail; the paired fins' bases (`root`) are a share of their leading ray's length, longer on a
// shark's broad-based fins than on a bony fish's.

// ------------------------------------------------------------------ the hardyhead silverside

/** Atherinomorus lacunosus, the hardyhead silverside: 9 to 13 cm (here 25 to 35), slender, the head broad and flat
 * on top, a large eye, two small dorsal fins far apart, a forked tail; a greenish grey back over a
 * broad silver band along the flank (tidewater's slender silverside, its head broadened and the one
 * dorsal fin made two). Schools of hundreds keep just under the surface over the sand close
 * inshore. */
export const SILVERSIDE: Anatomy = {
	body: 0.82, sec: 2.15,
	top: [ [ 0, 0.004 ], [ 0.03, 0.022 ], [ 0.1, 0.046 ], [ 0.25, 0.066 ], [ 0.45, 0.07 ], [ 0.65, 0.056 ], [ 0.85, 0.034 ], [ 1, 0.026 ] ],
	bot: [ [ 0, 0.004 ], [ 0.03, 0.018 ], [ 0.1, 0.04 ], [ 0.25, 0.064 ], [ 0.45, 0.07 ], [ 0.65, 0.054 ], [ 0.85, 0.03 ], [ 1, 0.024 ] ],
	wid: [ [ 0, 0.004 ], [ 0.05, 0.026 ], [ 0.2, 0.042 ], [ 0.4, 0.042 ], [ 0.7, 0.028 ], [ 1, 0.013 ] ],
	dorsal: [
		{ from: 0.44, to: 0.5, rays: 4, h: [ [ 0, 0.045 ], [ 1, 0.02 ] ], rake: [ 0.4, 0.7 ], notch: 0.1 },
		{ from: 0.64, to: 0.74, rays: 7, h: [ [ 0, 0.05 ], [ 1, 0.02 ] ], rake: [ 0.55, 0.9 ], notch: 0.015 },
	],
	anal: [ { from: 0.62, to: 0.76, rays: 9, h: [ [ 0, 0.045 ], [ 1, 0.018 ] ], rake: [ 0.55, 0.9 ], notch: 0.015 } ],
	pectoral: { u: 0.22, y: 0.02, rays: 6, root: 0.3, lead: 1.0, last: 0.4, len: 0.13, tail: 0.6, dihedral: 0.1 },
	pelvic: { u: 0.42, y: - 0.06, rays: 4, root: 0.35, lead: 0.9, last: 0.4, len: 0.06, tail: 0.6, dihedral: - 0.1 },
	caudal: { len: 0.18, span: 0.13, fork: 0.4, lower: 1, rays: 13 },
};
export const SILVERSIDE_SKIN: FishSkin = {
	back: 0x4e5c50, flank: 0xc4ced0, belly: 0xf0f2f0, fin: 0x8a979c, finEdge: 0x56646c, iris: 0xd8d8c0,
	silver: 0.95, rough: 0.24,
	eye: { u: 0.08, y: 0.015, r: 0.034 },
	pattern: { kind: 'band', color: 0xdfe6e8, h: 0, width: 0.12 },
};

// ------------------------------------------------------------------ the flathead grey mullet

/** Mugil cephalus: a robust, round-backed fish, two dorsal fins far apart, the head broad and
 * flat, dark stripes along the scale rows of its flank (tidewater's mullet). */
export const MULLET: Anatomy = {
	body: 0.82, sec: 2.15,
	top: [ [ 0, 0.008 ], [ 0.03, 0.03 ], [ 0.08, 0.055 ], [ 0.16, 0.08 ], [ 0.28, 0.1 ], [ 0.42, 0.107 ], [ 0.56, 0.1 ], [ 0.7, 0.082 ], [ 0.84, 0.058 ], [ 1, 0.044 ] ],
	bot: [ [ 0, 0.008 ], [ 0.03, 0.028 ], [ 0.08, 0.05 ], [ 0.16, 0.072 ], [ 0.28, 0.088 ], [ 0.42, 0.093 ], [ 0.56, 0.086 ], [ 0.7, 0.07 ], [ 0.84, 0.05 ], [ 1, 0.04 ] ],
	wid: [ [ 0, 0.008 ], [ 0.04, 0.036 ], [ 0.12, 0.06 ], [ 0.25, 0.072 ], [ 0.42, 0.072 ], [ 0.6, 0.06 ], [ 0.8, 0.04 ], [ 1, 0.024 ] ],
	dorsal: [
		{ from: 0.44, to: 0.52, rays: 4, h: [ [ 0, 0.06 ], [ 1, 0.035 ] ], rake: [ 0.35, 0.6 ], notch: 0.125 },
		{ from: 0.66, to: 0.74, rays: 7, h: [ [ 0, 0.06 ], [ 1, 0.025 ] ], rake: [ 0.55, 0.9 ], notch: 0.015 },
	],
	anal: [ { from: 0.62, to: 0.72, rays: 8, h: [ [ 0, 0.055 ], [ 1, 0.025 ] ], rake: [ 0.55, 0.9 ], notch: 0.015 } ],
	pectoral: { u: 0.27, y: 0.03, rays: 7, root: 0.3, lead: 1.0, last: 0.35, len: 0.13, tail: 0.6, dihedral: 0.1 },
	pelvic: { u: 0.4, y: - 0.08, rays: 4, root: 0.35, lead: 0.9, last: 0.4, len: 0.08, tail: 0.6, dihedral: - 0.1 },
	caudal: { len: 0.18, span: 0.13, fork: 0.6, lower: 1, rays: 15 },
};
export const MULLET_SKIN: FishSkin = {
	back: 0x5b6a63, flank: 0xb4bcbe, belly: 0xe6eaea, fin: 0x848c8c, finEdge: 0x5c6464, iris: 0xc8b890,
	silver: 0.6, rough: 0.33,
	eye: { u: 0.075, y: 0.03, r: 0.022 },
	pattern: { kind: 'stripes', color: 0x4e5753, count: 7 },
};

// ------------------------------------------------------------------ the giant trevally

/** Caranx ignobilis, the giant trevally: about a metre (to some 1.7; here 1.6 to 2.1), a deep, thick-set jack
 * (its depth some 3 in the standard length), the head's profile steep and convex over a nearly
 * straight belly, the second dorsal and the anal fin each rising to a lobe at the front, the
 * pectorals long and falcate, a deeply forked tail on a narrow stalk; silvery grey, the back and
 * the fins dusky to black (tidewater's jack, deepened and thickened). Patrols the reef flat, the
 * lagoon and the passes alone or a few together. */
export const GIANT_TREVALLY: Anatomy = {
	body: 0.8, sec: 2.1,
	top: [ [ 0, 0.006 ], [ 0.03, 0.045 ], [ 0.08, 0.09 ], [ 0.16, 0.128 ], [ 0.28, 0.15 ], [ 0.4, 0.15 ], [ 0.55, 0.126 ], [ 0.7, 0.084 ], [ 0.84, 0.04 ], [ 0.94, 0.02 ], [ 1, 0.017 ] ],
	bot: [ [ 0, 0.006 ], [ 0.03, 0.024 ], [ 0.08, 0.05 ], [ 0.16, 0.08 ], [ 0.28, 0.104 ], [ 0.42, 0.11 ], [ 0.56, 0.098 ], [ 0.7, 0.07 ], [ 0.84, 0.036 ], [ 0.94, 0.019 ], [ 1, 0.016 ] ],
	wid: [ [ 0, 0.006 ], [ 0.05, 0.034 ], [ 0.15, 0.058 ], [ 0.3, 0.066 ], [ 0.5, 0.058 ], [ 0.7, 0.04 ], [ 0.88, 0.02 ], [ 1, 0.014 ] ],
	dorsal: [
		{ from: 0.33, to: 0.43, rays: 6, h: [ [ 0, 0.07 ], [ 0.4, 0.055 ], [ 1, 0.012 ] ], rake: [ 0.45, 0.75 ], notch: 0.08 },
		{ from: 0.45, to: 0.86, rays: 13, h: [ [ 0, 0.11 ], [ 0.18, 0.05 ], [ 1, 0.018 ] ], rake: [ 0.6, 1.05 ], notch: 0.015 },
	],
	anal: [ { from: 0.56, to: 0.86, rays: 10, h: [ [ 0, 0.095 ], [ 0.18, 0.042 ], [ 1, 0.016 ] ], rake: [ 0.6, 1.05 ], notch: 0.015 } ],
	pectoral: { u: 0.27, y: - 0.02, rays: 7, root: 0.22, lead: 1.1, last: 0.3, len: 0.24, tail: 0.3, dihedral: - 0.1 },
	pelvic: { u: 0.3, y: - 0.1, rays: 4, root: 0.35, lead: 0.9, last: 0.4, len: 0.07, tail: 0.6, dihedral: - 0.1 },
	// (a jack's tail is stiff and thick at its base, its rays sheathed in skin)
	caudal: { len: 0.24, span: 0.26, fork: 0.2, lower: 1, rays: 15, flesh: true },
};
export const GIANT_TREVALLY_SKIN: FishSkin = {
	back: 0x3a4044, flank: 0x8c9498, belly: 0xd8dcdc, fin: 0x34393d, finEdge: 0x1c1f22, iris: 0xb8b090,
	silver: 0.45, rough: 0.32,
	eye: { u: 0.08, y: 0.04, r: 0.02 },
};

// ------------------------------------------------------------------ the whale shark

/** Rhincodon typus: the broad, flat head with the mouth across its front, the first dorsal fin
 * well back and a second one small, long pectoral fins, the tail's upper lobe the longer; pale
 * spots in rows between pale stripes over a dark grey back. */
export const WHALE_SHARK: Anatomy = {
	body: 0.74, sec: 2.3,
	top: [ [ 0, 0.02 ], [ 0.03, 0.05 ], [ 0.1, 0.074 ], [ 0.2, 0.094 ], [ 0.35, 0.108 ], [ 0.5, 0.1 ], [ 0.65, 0.076 ], [ 0.8, 0.046 ], [ 1, 0.028 ] ],
	bot: [ [ 0, 0.02 ], [ 0.03, 0.045 ], [ 0.1, 0.068 ], [ 0.2, 0.088 ], [ 0.35, 0.098 ], [ 0.5, 0.085 ], [ 0.65, 0.06 ], [ 0.8, 0.034 ], [ 1, 0.024 ] ],
	wid: [ [ 0, 0.04 ], [ 0.03, 0.072 ], [ 0.1, 0.09 ], [ 0.25, 0.1 ], [ 0.4, 0.094 ], [ 0.55, 0.074 ], [ 0.7, 0.05 ], [ 0.85, 0.03 ], [ 1, 0.02 ] ],
	dorsal: [
		{ from: 0.5, to: 0.63, rays: 6, h: [ [ 0, 0.1 ], [ 0.6, 0.07 ], [ 1, 0.01 ] ], rake: [ 0.6, 1.1 ], notch: 0, flesh: true },
		{ from: 0.82, to: 0.87, rays: 3, h: [ [ 0, 0.035 ], [ 1, 0.01 ] ], rake: [ 0.6, 1.0 ], notch: 0, flesh: true },
	],
	anal: [ { from: 0.82, to: 0.87, rays: 3, h: [ [ 0, 0.03 ], [ 1, 0.01 ] ], rake: [ 0.6, 1.0 ], notch: 0, flesh: true } ],
	pectoral: { u: 0.27, y: - 0.06, rays: 6, root: 0.4, lead: 1.1, last: 0.45, len: 0.17, tail: 0.4, dihedral: - 0.25, flesh: true },
	pelvic: { u: 0.62, y: - 0.075, rays: 3, root: 0.6, lead: 0.9, last: 0.45, len: 0.05, tail: 0.6, dihedral: - 0.15, flesh: true },
	caudal: { len: 0.27, span: 0.2, fork: 0.45, lower: 0.62, rays: 13, flesh: true },
};
export const WHALE_SHARK_SKIN: FishSkin = {
	back: 0x3d4d58, flank: 0x55636c, belly: 0xdcdfd9, fin: 0x36444e, finEdge: 0x2c3840, iris: 0x1a1c1c,
	silver: 0, rough: 0.6,
	eye: { u: 0.06, y: 0.01, r: 0.008 },
	pattern: { kind: 'chequer', color: 0xc9d0cc },
};

// ------------------------------------------------------------------ the blacktip reef shark

/** Carcharhinus melanopterus, the blacktip reef shark: 1 to 1.6 m (to some 2; here 2.2 to 2.7), a fusiform
 * requiem shark, its depth some a seventh of its length, the head flattened to a wedge, the snout
 * short and broadly rounded; the first dorsal fin large and falcate, its origin over the pectorals'
 * free rear tips, some a tenth of the length tall, the second dorsal and the anal small and far
 * back; the pectorals long, narrow and falcate, their front edge some 0.18 of the length; the tail
 * heterocercal, its upper lobe some a quarter of the length, its lower lobe under half the upper's.
 * Yellowish to greyish brown above, white below; every fin's tip black, the first dorsal's and the
 * lower caudal lobe's boldest. From above it is a dark shape on the sand, slim, its pectorals
 * spread like wings. Patrols the reef flat and the sandy shallows, its dorsal fin out of the water
 * where it is shallowest. */
export const BLACKTIP: Anatomy = {
	body: 0.74, sec: 2.1,
	top: [ [ 0, 0.004 ], [ 0.03, 0.018 ], [ 0.08, 0.034 ], [ 0.16, 0.054 ], [ 0.28, 0.072 ], [ 0.4, 0.078 ], [ 0.52, 0.07 ], [ 0.66, 0.05 ], [ 0.8, 0.032 ], [ 0.92, 0.022 ], [ 1, 0.019 ] ],
	bot: [ [ 0, 0.004 ], [ 0.03, 0.016 ], [ 0.08, 0.034 ], [ 0.16, 0.052 ], [ 0.28, 0.066 ], [ 0.4, 0.068 ], [ 0.52, 0.06 ], [ 0.66, 0.043 ], [ 0.8, 0.027 ], [ 0.92, 0.019 ], [ 1, 0.017 ] ],
	wid: [ [ 0, 0.008 ], [ 0.03, 0.03 ], [ 0.08, 0.048 ], [ 0.16, 0.06 ], [ 0.28, 0.066 ], [ 0.4, 0.062 ], [ 0.52, 0.052 ], [ 0.66, 0.036 ], [ 0.8, 0.022 ], [ 0.92, 0.014 ], [ 1, 0.011 ] ],
	dorsal: [
		{ from: 0.4, to: 0.55, rays: 7, h: [ [ 0, 0.115 ], [ 0.35, 0.07 ], [ 0.7, 0.025 ], [ 1, 0.012 ] ], rake: [ 0.55, 1.2 ], notch: 0, flesh: true },
		{ from: 0.8, to: 0.85, rays: 3, h: [ [ 0, 0.032 ], [ 1, 0.008 ] ], rake: [ 0.6, 1.1 ], notch: 0, flesh: true },
	],
	anal: [ { from: 0.8, to: 0.85, rays: 3, h: [ [ 0, 0.03 ], [ 1, 0.008 ] ], rake: [ 0.6, 1.1 ], notch: 0, flesh: true } ],
	pectoral: { u: 0.3, y: - 0.04, rays: 6, root: 0.4, lead: 1.05, last: 0.4, len: 0.19, tail: 0.28, dihedral: - 0.2, flesh: true },
	pelvic: { u: 0.6, y: - 0.06, rays: 3, root: 0.6, lead: 0.9, last: 0.4, len: 0.05, tail: 0.6, dihedral: - 0.15, flesh: true },
	caudal: { len: 0.27, span: 0.17, fork: 0.4, lower: 0.45, rays: 11, flesh: true },
};
export const BLACKTIP_SKIN: FishSkin = {
	back: 0x52493a, flank: 0x7d735e, belly: 0xe4e2d8, fin: 0x4e463a, finEdge: 0x0e0f10, iris: 0x6c6a52,
	silver: 0, rough: 0.5,
	// (low on the head's side: the eye is painted by its place along and up the body, and on the
	// flat top of the head it would spread across it)
	eye: { u: 0.075, y: 0.004, r: 0.009 },
	finTip: { midline: 0.62, caudal: 0.7, paired: 0.78 },
};

// ------------------------------------------------------------------ the reef's fish

/** Chromis viridis, the blue-green chromis: 6 to 9 cm (here 16 to 20), a small, deep, compressed damselfish, one
 * long dorsal fin, a deeply forked tail; pale green to light blue all over. Hovers in shoals of a
 * hundred or so close over the branching corals, picking plankton, and drops into them at a
 * threat. */
export const CHROMIS: Anatomy = {
	body: 0.77, sec: 2.2,
	top: [ [ 0, 0.01 ], [ 0.04, 0.05 ], [ 0.12, 0.11 ], [ 0.26, 0.16 ], [ 0.42, 0.165 ], [ 0.6, 0.13 ], [ 0.78, 0.075 ], [ 0.9, 0.05 ], [ 1, 0.045 ] ],
	bot: [ [ 0, 0.01 ], [ 0.04, 0.04 ], [ 0.12, 0.09 ], [ 0.26, 0.135 ], [ 0.42, 0.145 ], [ 0.6, 0.12 ], [ 0.78, 0.07 ], [ 0.9, 0.045 ], [ 1, 0.04 ] ],
	wid: [ [ 0, 0.01 ], [ 0.06, 0.035 ], [ 0.2, 0.052 ], [ 0.4, 0.05 ], [ 0.7, 0.032 ], [ 1, 0.014 ] ],
	dorsal: [ { from: 0.3, to: 0.86, rays: 14, h: [ [ 0, 0.06 ], [ 0.5, 0.075 ], [ 0.8, 0.1 ], [ 1, 0.04 ] ], rake: [ 0.45, 0.95 ], notch: 0.02 } ],
	anal: [ { from: 0.62, to: 0.86, rays: 9, h: [ [ 0, 0.05 ], [ 0.7, 0.09 ], [ 1, 0.035 ] ], rake: [ 0.5, 0.95 ], notch: 0.015 } ],
	pectoral: { u: 0.3, y: - 0.01, rays: 7, root: 0.3, lead: 1.0, last: 0.35, len: 0.16, tail: 0.6, dihedral: 0 },
	pelvic: { u: 0.33, y: - 0.12, rays: 4, root: 0.35, lead: 0.9, last: 0.45, len: 0.12, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.23, span: 0.2, fork: 0.35, lower: 1, rays: 13 },
};
export const CHROMIS_SKIN: FishSkin = {
	back: 0x6fb39a, flank: 0x9fd8c4, belly: 0xd6eee0, fin: 0x8cc8b4, finEdge: 0x6aa894, iris: 0x3a3426,
	silver: 0.35, rough: 0.3,
	eye: { u: 0.085, y: 0.04, r: 0.03 },
};

// The parrotfish's and the fusilier's bodies are from their published proportions, the body's
// depth from FishBase's ratio of the standard length; the tables are in the total length, the
// standard length `body` of it.

/** Scarus ovifrons, the knobsnout parrotfish: 35 to 55 cm (to some 80; here 75 to 110), a robust, oblong body (its
 * depth some 2.6 in the standard length, thick through), the forehead swelling into the knob its
 * name is for over the fused beak, one low dorsal fin, a truncate tail whose lobes grow out with
 * age; a dark greenish blue, paler below, grazing the reef in small groups. */
export const PARROTFISH: Anatomy = {
	body: 0.82, sec: 2.35,
	top: [ [ 0, 0.03 ], [ 0.025, 0.08 ], [ 0.07, 0.12 ], [ 0.12, 0.135 ], [ 0.22, 0.155 ], [ 0.38, 0.168 ], [ 0.55, 0.158 ], [ 0.7, 0.122 ], [ 0.84, 0.08 ], [ 0.94, 0.058 ], [ 1, 0.054 ] ],
	bot: [ [ 0, 0.02 ], [ 0.03, 0.05 ], [ 0.08, 0.09 ], [ 0.16, 0.122 ], [ 0.3, 0.142 ], [ 0.45, 0.146 ], [ 0.6, 0.13 ], [ 0.74, 0.1 ], [ 0.86, 0.068 ], [ 1, 0.05 ] ],
	wid: [ [ 0, 0.02 ], [ 0.05, 0.055 ], [ 0.15, 0.075 ], [ 0.35, 0.08 ], [ 0.6, 0.064 ], [ 0.8, 0.042 ], [ 1, 0.022 ] ],
	dorsal: [ { from: 0.3, to: 0.86, rays: 14, h: [ [ 0, 0.045 ], [ 0.3, 0.05 ], [ 0.8, 0.055 ], [ 1, 0.03 ] ], rake: [ 0.55, 1.0 ], notch: 0.02 } ],
	anal: [ { from: 0.66, to: 0.86, rays: 8, h: [ [ 0, 0.045 ], [ 0.6, 0.055 ], [ 1, 0.03 ] ], rake: [ 0.55, 1.0 ], notch: 0.015 } ],
	pectoral: { u: 0.26, y: 0.0, rays: 7, root: 0.3, lead: 1.0, last: 0.35, len: 0.13, tail: 0.6, dihedral: 0.05 },
	pelvic: { u: 0.31, y: - 0.12, rays: 4, root: 0.35, lead: 0.9, last: 0.45, len: 0.08, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.18, span: 0.18, fork: 0.85, lower: 1, rays: 13 },
};
export const PARROTFISH_SKIN: FishSkin = {
	back: 0x1e4658, flank: 0x2c6a7c, belly: 0x5a9a9a, fin: 0x224e6c, finEdge: 0x2e7494, iris: 0x8a6a40,
	silver: 0.05, rough: 0.4,
	eye: { u: 0.1, y: 0.07, r: 0.018 },
};

/** Pterocaesio digramma, the double-lined fusilier: 20 to 30 cm (here 40 to 50), slender and fusiform (its depth
 * some 3.7 in the standard length), a small mouth, one low dorsal fin, a deeply forked tail; blue to
 * greenish above and white below, two thin yellow lines along the flank, the lower just under the
 * lateral line, the tail's lobes tipped black (FishBase). Schools pick plankton in mid-water round
 * the reefs, from southern Japan and Taiwan southward. */
export const FUSILIER: Anatomy = {
	body: 0.78, sec: 2.05,
	top: [ [ 0, 0.005 ], [ 0.03, 0.024 ], [ 0.08, 0.05 ], [ 0.16, 0.078 ], [ 0.3, 0.1 ], [ 0.44, 0.104 ], [ 0.58, 0.094 ], [ 0.72, 0.07 ], [ 0.86, 0.04 ], [ 0.95, 0.024 ], [ 1, 0.02 ] ],
	bot: [ [ 0, 0.005 ], [ 0.03, 0.02 ], [ 0.08, 0.044 ], [ 0.16, 0.068 ], [ 0.3, 0.088 ], [ 0.44, 0.092 ], [ 0.58, 0.084 ], [ 0.72, 0.064 ], [ 0.86, 0.036 ], [ 0.95, 0.022 ], [ 1, 0.019 ] ],
	wid: [ [ 0, 0.005 ], [ 0.05, 0.022 ], [ 0.15, 0.038 ], [ 0.3, 0.044 ], [ 0.5, 0.04 ], [ 0.7, 0.029 ], [ 0.88, 0.018 ], [ 1, 0.014 ] ],
	dorsal: [ { from: 0.32, to: 0.86, rays: 14, h: [ [ 0, 0.045 ], [ 0.2, 0.04 ], [ 0.7, 0.032 ], [ 1, 0.02 ] ], rake: [ 0.55, 1.0 ], notch: 0.015 } ],
	anal: [ { from: 0.62, to: 0.86, rays: 9, h: [ [ 0, 0.038 ], [ 0.3, 0.032 ], [ 1, 0.018 ] ], rake: [ 0.55, 1.0 ], notch: 0.015 } ],
	pectoral: { u: 0.27, y: - 0.01, rays: 7, root: 0.3, lead: 1.0, last: 0.3, len: 0.14, tail: 0.45, dihedral: - 0.1 },
	pelvic: { u: 0.31, y: - 0.075, rays: 4, root: 0.35, lead: 0.9, last: 0.4, len: 0.06, tail: 0.6, dihedral: - 0.1 },
	caudal: { len: 0.25, span: 0.22, fork: 0.18, lower: 1, rays: 15 },
};
export const FUSILIER_SKIN: FishSkin = {
	back: 0x3a7488, flank: 0xa4bcc6, belly: 0xeaeeee, fin: 0x9aaab0, finEdge: 0x1c2226, iris: 0xc0c0b0,
	silver: 0.35, rough: 0.3,
	eye: { u: 0.08, y: 0.03, r: 0.024 },
	pattern: { kind: 'band', color: 0xd8b844, h: [ 0.42, 0.14 ], width: 0.035 },
};

// ------------------------------------------------------------------ the eagle ray and the green turtle

/** Aetobatus ocellatus, the ocellated eagle ray: its back dark olive grey, close set with small white
 * spots some 2 to 3 cm across, many of them rings round a darker centre (ocelli), its belly white. */
export const EAGLE_RAY_SKIN = {
	back: 0x2c302e, mottle: 0x262a29, margin: 0x232625, belly: 0xe4e6e2, rough: 0.4,
	// the spots: one in most cells of `cell` across (in the disc's width), `r` its radius, a ring
	// round a dark centre of `ring` of it in some
	spots: { color: 0xdcdcd2, cell: 0.06, r: 0.008, ring: 0.55 },
};
/** Chelonia mydas, the green turtle: an olive-brown carapace, each scute streaked dark brown and
 * ochre out from its growth centre, the seams between them pale; its skin dark olive-brown scales
 * edged cream, a cream plastron. */
export const TURTLE_SKIN = { shell: 0x5a4a2c, streak: 0x2a2014, ochre: 0x8a6a34, seam: 0x8a7c5c, skin: 0x40341e, scale: 0xc4ac74, plastron: 0xd6c898 };

// ------------------------------------------------------------------ the moon jelly

/** Aurelia aurita, the moon jelly: the bell to some 40 cm across (here 50 to 70), clear and faintly blue grey, its margin milky, the four gonads lilac pink
 * rings, the oral arms pale; the bell's clearness is the painter's alpha (jellySkin). The
 * island's moon jellies give a pale blue-green light by night, as its yunpeng gives a white one
 * on land (the real animal gives none): `glow`, the colour (linear) and the strength of the
 * brightest tissue on a clear night (emission, scene units), from which each jelly's local light
 * takes its intensity (SeaLife.ts `seaLifeLights`). */
export const JELLY_SKIN = { bell: 0x8c9ca6, margin: 0xb0bec6, gonad: 0xb48cb4, arm: 0xa4a2b4, rough: 0.22, glow: { color: [ 0.3, 0.8, 1 ], level: 0.012 } } as const;
