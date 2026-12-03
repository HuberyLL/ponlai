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
// fringing reef the island's floor is (Seabed.ts: the reef flat and its moat's seagrass, the reef
// front, the slopes' sand and patch reefs, the open sea deeper). Docs:
// docs/design/life-and-islanders.md, The sea's life.
//
// The anatomy tables are in the fish's frame (FishGeometry.ts: the total length 1), their profiles
// from tidewater's FishSpecies (4811ba4) where it has the family (the mullet, a jack, a clupeid's
// slender silverside), the rest drawn from the species' published proportions. The colours are
// sRGB, from photographs of the living animal in the water (counter-shaded: a dark back, a pale
// belly), the silver a fish's guanine layer: a metal-like specular share of its flank.

// ------------------------------------------------------------------ the far-eastern sardine

/** Sardinops melanostictus: a slender clupeid, one dorsal fin mid-back, a forked tail; a row of
 * dark spots along each flank (its name's "black spots"). */
export const SARDINE: Anatomy = {
	body: 0.82, sec: 2.1,
	top: [ [ 0, 0.003 ], [ 0.03, 0.017 ], [ 0.1, 0.038 ], [ 0.25, 0.062 ], [ 0.45, 0.07 ], [ 0.65, 0.057 ], [ 0.85, 0.034 ], [ 1, 0.025 ] ],
	bot: [ [ 0, 0.003 ], [ 0.03, 0.016 ], [ 0.1, 0.036 ], [ 0.25, 0.062 ], [ 0.45, 0.07 ], [ 0.65, 0.053 ], [ 0.85, 0.03 ], [ 1, 0.023 ] ],
	wid: [ [ 0, 0.003 ], [ 0.05, 0.016 ], [ 0.2, 0.031 ], [ 0.4, 0.034 ], [ 0.7, 0.024 ], [ 1, 0.012 ] ],
	dorsal: [ { from: 0.42, to: 0.55, rays: 9, h: [ [ 0, 0.05 ], [ 1, 0.02 ] ], rake: [ 0.5, 0.85 ], notch: 0.015 } ],
	anal: [ { from: 0.74, to: 0.86, rays: 9, h: [ [ 0, 0.025 ], [ 1, 0.015 ] ], rake: [ 0.6, 0.9 ], notch: 0.015 } ],
	pectoral: { u: 0.2, y: - 0.03, rays: 6, lead: 1.0, last: 0.4, len: 0.1, tail: 0.6, dihedral: - 0.15 },
	pelvic: { u: 0.5, y: - 0.06, rays: 4, lead: 0.9, last: 0.4, len: 0.05, tail: 0.6, dihedral: - 0.1 },
	caudal: { len: 0.18, span: 0.11, fork: 0.35, lower: 1, rays: 13 },
};
export const SARDINE_SKIN: FishSkin = {
	back: 0x2c4a5e, flank: 0xb9c6cc, belly: 0xeef0ee, fin: 0x8a979c, finEdge: 0x56646c, iris: 0xd8d8c0,
	silver: 0.95, rough: 0.24,
	eye: { u: 0.075, y: 0.012, r: 0.03 },
	pattern: { kind: 'spotRow', color: 0x1d2a33, h: 0.12, count: 11 },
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
	pectoral: { u: 0.27, y: 0.03, rays: 7, lead: 1.0, last: 0.35, len: 0.13, tail: 0.6, dihedral: 0.1 },
	pelvic: { u: 0.4, y: - 0.08, rays: 4, lead: 0.9, last: 0.4, len: 0.08, tail: 0.6, dihedral: - 0.1 },
	caudal: { len: 0.18, span: 0.13, fork: 0.6, lower: 1, rays: 15 },
};
export const MULLET_SKIN: FishSkin = {
	back: 0x5b6a63, flank: 0xb4bcbe, belly: 0xe6eaea, fin: 0x848c8c, finEdge: 0x5c6464, iris: 0xc8b890,
	silver: 0.6, rough: 0.33,
	eye: { u: 0.075, y: 0.03, r: 0.022 },
	pattern: { kind: 'stripes', color: 0x4e5753, count: 7 },
};

// ------------------------------------------------------------------ the greater amberjack

/** Seriola dumerili: a long, fusiform jack, a low soft dorsal fin along the back, a deeply forked
 * tail, an amber stripe from the eye to the tail and a dark band across the nape (tidewater's jack,
 * slimmed to an amberjack's depth). */
export const AMBERJACK: Anatomy = {
	body: 0.8, sec: 2.0,
	top: [ [ 0, 0.004 ], [ 0.03, 0.022 ], [ 0.08, 0.048 ], [ 0.16, 0.074 ], [ 0.28, 0.094 ], [ 0.42, 0.098 ], [ 0.56, 0.088 ], [ 0.7, 0.066 ], [ 0.84, 0.036 ], [ 0.94, 0.021 ], [ 1, 0.018 ] ],
	bot: [ [ 0, 0.004 ], [ 0.03, 0.018 ], [ 0.08, 0.04 ], [ 0.16, 0.064 ], [ 0.28, 0.082 ], [ 0.42, 0.087 ], [ 0.56, 0.078 ], [ 0.7, 0.058 ], [ 0.84, 0.032 ], [ 0.94, 0.019 ], [ 1, 0.017 ] ],
	wid: [ [ 0, 0.004 ], [ 0.05, 0.022 ], [ 0.15, 0.04 ], [ 0.3, 0.048 ], [ 0.5, 0.044 ], [ 0.7, 0.032 ], [ 0.88, 0.02 ], [ 1, 0.016 ] ],
	dorsal: [
		{ from: 0.34, to: 0.42, rays: 5, h: [ [ 0, 0.03 ], [ 1, 0.015 ] ], rake: [ 0.4, 0.7 ], notch: 0.15 },
		{ from: 0.44, to: 0.84, rays: 12, h: [ [ 0, 0.06 ], [ 0.15, 0.045 ], [ 1, 0.02 ] ], rake: [ 0.55, 1.05 ], notch: 0.015 },
	],
	anal: [ { from: 0.6, to: 0.84, rays: 9, h: [ [ 0, 0.05 ], [ 0.15, 0.038 ], [ 1, 0.018 ] ], rake: [ 0.55, 1.05 ], notch: 0.015 } ],
	pectoral: { u: 0.29, y: - 0.01, rays: 7, lead: 1.0, last: 0.3, len: 0.15, tail: 0.45, dihedral: - 0.1 },
	pelvic: { u: 0.31, y: - 0.075, rays: 4, lead: 0.9, last: 0.4, len: 0.07, tail: 0.6, dihedral: - 0.1 },
	caudal: { len: 0.22, span: 0.19, fork: 0.25, lower: 1, rays: 15 },
};
export const AMBERJACK_SKIN: FishSkin = {
	back: 0x5a7088, flank: 0xbcc8d0, belly: 0xe6ecee, fin: 0x7c8a94, finEdge: 0x3c444c, iris: 0xc8c0a0,
	silver: 0.55, rough: 0.3,
	eye: { u: 0.07, y: 0.025, r: 0.018 },
	pattern: { kind: 'band', color: 0xb59a52, h: 0.05, width: 0.09 },
};

// ------------------------------------------------------------------ the Indo-Pacific bottlenose dolphin

/** Tursiops aduncus: a long, slim beak and a rounded melon, the falcate dorsal fin mid-back, the
 * flippers angled down behind the head, flukes some a quarter of the length across; its tail stock
 * tall and narrow. No anal or pelvic fins. */
export const DOLPHIN: Anatomy = {
	body: 0.87, sec: 2.05,
	top: [ [ 0, 0.008 ], [ 0.03, 0.016 ], [ 0.055, 0.028 ], [ 0.1, 0.068 ], [ 0.2, 0.098 ], [ 0.35, 0.115 ], [ 0.5, 0.11 ], [ 0.65, 0.088 ], [ 0.8, 0.055 ], [ 0.92, 0.03 ], [ 1, 0.018 ] ],
	bot: [ [ 0, 0.006 ], [ 0.03, 0.012 ], [ 0.06, 0.02 ], [ 0.1, 0.05 ], [ 0.2, 0.088 ], [ 0.35, 0.105 ], [ 0.5, 0.098 ], [ 0.65, 0.072 ], [ 0.8, 0.04 ], [ 0.92, 0.022 ], [ 1, 0.014 ] ],
	wid: [ [ 0, 0.006 ], [ 0.03, 0.012 ], [ 0.06, 0.02 ], [ 0.12, 0.055 ], [ 0.25, 0.086 ], [ 0.4, 0.09 ], [ 0.55, 0.076 ], [ 0.7, 0.05 ], [ 0.85, 0.024 ], [ 1, 0.012 ] ],
	dorsal: [ { from: 0.42, to: 0.58, rays: 7, h: [ [ 0, 0.11 ], [ 0.7, 0.07 ], [ 1, 0.01 ] ], rake: [ 0.55, 1.0 ], notch: 0 } ],
	anal: [],
	pectoral: { u: 0.2, y: - 0.06, rays: 5, lead: 1.05, last: 0.55, len: 0.14, tail: 0.45, dihedral: - 0.55 },
	pelvic: { u: 0, y: 0, rays: 0, lead: 0, last: 0, len: 0, tail: 0, dihedral: 0 },
	caudal: { len: 0.13, span: 0.125, fork: 0.65, lower: 1, rays: 9, flukes: true },
};
export const DOLPHIN_SKIN: FishSkin = {
	back: 0x383e42, flank: 0x5f676c, belly: 0xc9cbc8, fin: 0x363c40, finEdge: 0x2e3337, iris: 0x2a2620,
	silver: 0, rough: 0.35,
	eye: { u: 0.1, y: 0.0, r: 0.012 },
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
		{ from: 0.5, to: 0.63, rays: 6, h: [ [ 0, 0.1 ], [ 0.6, 0.07 ], [ 1, 0.01 ] ], rake: [ 0.6, 1.1 ], notch: 0 },
		{ from: 0.82, to: 0.87, rays: 3, h: [ [ 0, 0.035 ], [ 1, 0.01 ] ], rake: [ 0.6, 1.0 ], notch: 0 },
	],
	anal: [ { from: 0.82, to: 0.87, rays: 3, h: [ [ 0, 0.03 ], [ 1, 0.01 ] ], rake: [ 0.6, 1.0 ], notch: 0 } ],
	pectoral: { u: 0.27, y: - 0.06, rays: 6, lead: 1.1, last: 0.45, len: 0.17, tail: 0.4, dihedral: - 0.25 },
	pelvic: { u: 0.62, y: - 0.075, rays: 3, lead: 0.9, last: 0.45, len: 0.05, tail: 0.6, dihedral: - 0.15 },
	caudal: { len: 0.27, span: 0.2, fork: 0.45, lower: 0.62, rays: 13 },
};
export const WHALE_SHARK_SKIN: FishSkin = {
	back: 0x3d4d58, flank: 0x55636c, belly: 0xdcdfd9, fin: 0x36444e, finEdge: 0x2c3840, iris: 0x1a1c1c,
	silver: 0, rough: 0.6,
	eye: { u: 0.06, y: 0.01, r: 0.008 },
	pattern: { kind: 'chequer', color: 0xc9d0cc },
};

// ------------------------------------------------------------------ the reef's fish

/** Chromis notata, the pearl-spot chromis: a small, deep, compressed damselfish, one long dorsal
 * fin, a deeply forked tail; dark olive brown, paler below, a white spot under the end of the
 * dorsal fin. Hovers in aggregations over the rocky reef, picking plankton. */
export const CHROMIS: Anatomy = {
	body: 0.77, sec: 2.2,
	top: [ [ 0, 0.01 ], [ 0.04, 0.05 ], [ 0.12, 0.11 ], [ 0.26, 0.16 ], [ 0.42, 0.165 ], [ 0.6, 0.13 ], [ 0.78, 0.075 ], [ 0.9, 0.05 ], [ 1, 0.045 ] ],
	bot: [ [ 0, 0.01 ], [ 0.04, 0.04 ], [ 0.12, 0.09 ], [ 0.26, 0.135 ], [ 0.42, 0.145 ], [ 0.6, 0.12 ], [ 0.78, 0.07 ], [ 0.9, 0.045 ], [ 1, 0.04 ] ],
	wid: [ [ 0, 0.01 ], [ 0.06, 0.035 ], [ 0.2, 0.052 ], [ 0.4, 0.05 ], [ 0.7, 0.032 ], [ 1, 0.014 ] ],
	dorsal: [ { from: 0.3, to: 0.86, rays: 14, h: [ [ 0, 0.06 ], [ 0.5, 0.075 ], [ 0.8, 0.1 ], [ 1, 0.04 ] ], rake: [ 0.45, 0.95 ], notch: 0.02 } ],
	anal: [ { from: 0.62, to: 0.86, rays: 9, h: [ [ 0, 0.05 ], [ 0.7, 0.09 ], [ 1, 0.035 ] ], rake: [ 0.5, 0.95 ], notch: 0.015 } ],
	pectoral: { u: 0.3, y: - 0.01, rays: 7, lead: 1.0, last: 0.35, len: 0.16, tail: 0.6, dihedral: 0 },
	pelvic: { u: 0.33, y: - 0.12, rays: 4, lead: 0.9, last: 0.45, len: 0.12, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.23, span: 0.2, fork: 0.35, lower: 1, rays: 13 },
};
export const CHROMIS_SKIN: FishSkin = {
	back: 0x2e2c22, flank: 0x4a4434, belly: 0x847a64, fin: 0x2c2a22, finEdge: 0x1c1a16, iris: 0x3a3426,
	silver: 0.1, rough: 0.42,
	eye: { u: 0.085, y: 0.04, r: 0.03 },
	marks: [ { kind: 'spot', u: 0.6, y: 0.1, r: 0.03, color: 0xe8e8e0 } ],
};

/** Chaetodon auripes, the oriental butterflyfish: a disc-deep, very compressed body, a pointed
 * snout, long dorsal and anal fins, a squarish tail; golden yellow with fine dark lines along the
 * scale rows, a black bar through the eye with a white one behind it. Mostly in pairs, picking at
 * the reef. */
export const BUTTERFLYFISH: Anatomy = {
	body: 0.84, sec: 2.3,
	top: [ [ 0, 0.008 ], [ 0.05, 0.035 ], [ 0.12, 0.1 ], [ 0.25, 0.2 ], [ 0.42, 0.24 ], [ 0.6, 0.215 ], [ 0.78, 0.13 ], [ 0.9, 0.06 ], [ 1, 0.05 ] ],
	bot: [ [ 0, 0.008 ], [ 0.05, 0.03 ], [ 0.12, 0.085 ], [ 0.25, 0.18 ], [ 0.42, 0.215 ], [ 0.6, 0.19 ], [ 0.78, 0.115 ], [ 0.9, 0.055 ], [ 1, 0.045 ] ],
	wid: [ [ 0, 0.008 ], [ 0.08, 0.028 ], [ 0.25, 0.042 ], [ 0.45, 0.04 ], [ 0.7, 0.026 ], [ 1, 0.012 ] ],
	dorsal: [ { from: 0.3, to: 0.9, rays: 15, h: [ [ 0, 0.05 ], [ 0.5, 0.07 ], [ 0.8, 0.075 ], [ 1, 0.03 ] ], rake: [ 0.6, 1.1 ], notch: 0.015 } ],
	anal: [ { from: 0.58, to: 0.9, rays: 10, h: [ [ 0, 0.05 ], [ 0.6, 0.075 ], [ 1, 0.03 ] ], rake: [ 0.6, 1.1 ], notch: 0.015 } ],
	pectoral: { u: 0.32, y: - 0.02, rays: 6, lead: 1.0, last: 0.35, len: 0.12, tail: 0.6, dihedral: 0 },
	pelvic: { u: 0.36, y: - 0.17, rays: 4, lead: 0.9, last: 0.45, len: 0.1, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.16, span: 0.17, fork: 1, lower: 1, rays: 11 },
};
export const BUTTERFLYFISH_SKIN: FishSkin = {
	back: 0xb88c2e, flank: 0xd0a43a, belly: 0xd8b85a, fin: 0xc49a34, finEdge: 0x3a2a14, iris: 0x1a1612,
	silver: 0, rough: 0.4,
	eye: { u: 0.11, y: 0.045, r: 0.025 },
	pattern: { kind: 'stripes', color: 0x6a4c1e, count: 9 },
	marks: [ { kind: 'bar', from: 0.085, to: 0.14, color: 0x16140f }, { kind: 'bar', from: 0.14, to: 0.17, color: 0xe6e0d0 } ],
};

/** Oplegnathus fasciatus, the barred knifejaw: a deep, compressed body, the teeth fused into a
 * parrot-like beak, a spiny dorsal fin running into the soft one; grey white under seven black bars,
 * the first through the eye. Alone or a few together, crushing urchins and shellfish off the
 * stones. */
export const KNIFEJAW: Anatomy = {
	body: 0.82, sec: 2.2,
	top: [ [ 0, 0.012 ], [ 0.04, 0.05 ], [ 0.12, 0.12 ], [ 0.26, 0.18 ], [ 0.42, 0.19 ], [ 0.6, 0.165 ], [ 0.78, 0.1 ], [ 0.9, 0.065 ], [ 1, 0.058 ] ],
	bot: [ [ 0, 0.012 ], [ 0.04, 0.045 ], [ 0.12, 0.1 ], [ 0.26, 0.155 ], [ 0.42, 0.17 ], [ 0.6, 0.145 ], [ 0.78, 0.09 ], [ 0.9, 0.06 ], [ 1, 0.052 ] ],
	wid: [ [ 0, 0.012 ], [ 0.06, 0.04 ], [ 0.2, 0.062 ], [ 0.42, 0.06 ], [ 0.7, 0.04 ], [ 1, 0.018 ] ],
	dorsal: [ { from: 0.28, to: 0.86, rays: 15, h: [ [ 0, 0.055 ], [ 0.2, 0.08 ], [ 0.55, 0.045 ], [ 0.75, 0.085 ], [ 1, 0.035 ] ], rake: [ 0.5, 1.0 ], notch: 0.03 } ],
	anal: [ { from: 0.62, to: 0.86, rays: 9, h: [ [ 0, 0.05 ], [ 0.5, 0.085 ], [ 1, 0.035 ] ], rake: [ 0.5, 1.0 ], notch: 0.015 } ],
	pectoral: { u: 0.3, y: - 0.03, rays: 7, lead: 1.0, last: 0.35, len: 0.14, tail: 0.6, dihedral: 0 },
	pelvic: { u: 0.34, y: - 0.14, rays: 4, lead: 0.9, last: 0.45, len: 0.1, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.18, span: 0.17, fork: 0.85, lower: 1, rays: 13 },
};
const KNIFEJAW_BAR = 0x1e2022;
export const KNIFEJAW_SKIN: FishSkin = {
	back: 0x9a9e98, flank: 0xc4c6be, belly: 0xd6d6cc, fin: 0x5a5e5c, finEdge: 0x2a2c2c, iris: 0x2a2a24,
	silver: 0.15, rough: 0.38,
	eye: { u: 0.085, y: 0.05, r: 0.022 },
	marks: [ [ 0.07, 0.115 ], [ 0.19, 0.25 ], [ 0.32, 0.38 ], [ 0.44, 0.5 ], [ 0.56, 0.61 ], [ 0.67, 0.71 ], [ 0.77, 0.81 ] ]
		.map( ( [ from, to ] ) => ( { kind: 'bar' as const, from, to, color: KNIFEJAW_BAR } ) ),
};

// ------------------------------------------------------------------ the shallows' schools and grazers
// (each its own body from its published proportions, the body's depth from FishBase's ratio of the
// standard length; the tables are in the total length, the standard length `body` of it)

/** Abudefduf vaigiensis, the Indo-Pacific sergeant: 15 to 20 cm, a deep, compressed damselfish
 * (its depth some 1.7 in the standard length), the snout short and blunt, one dorsal fin of 13
 * spines into a raised soft part, the anal fin's soft part raised to match, a forked tail of
 * rounded lobes; silvery white with a yellow back and five black bars. Schools of tens hover a
 * metre or two over the reef. */
export const SERGEANT: Anatomy = {
	body: 0.79, sec: 2.25,
	top: [ [ 0, 0.014 ], [ 0.04, 0.06 ], [ 0.1, 0.13 ], [ 0.2, 0.2 ], [ 0.34, 0.235 ], [ 0.5, 0.225 ], [ 0.66, 0.175 ], [ 0.8, 0.105 ], [ 0.9, 0.07 ], [ 1, 0.062 ] ],
	bot: [ [ 0, 0.014 ], [ 0.04, 0.05 ], [ 0.1, 0.11 ], [ 0.2, 0.17 ], [ 0.34, 0.2 ], [ 0.5, 0.19 ], [ 0.66, 0.15 ], [ 0.8, 0.095 ], [ 0.9, 0.065 ], [ 1, 0.056 ] ],
	wid: [ [ 0, 0.012 ], [ 0.06, 0.038 ], [ 0.2, 0.056 ], [ 0.4, 0.054 ], [ 0.7, 0.036 ], [ 1, 0.016 ] ],
	dorsal: [ { from: 0.3, to: 0.88, rays: 15, h: [ [ 0, 0.05 ], [ 0.15, 0.065 ], [ 0.6, 0.06 ], [ 0.8, 0.11 ], [ 1, 0.04 ] ], rake: [ 0.5, 1.0 ], notch: 0.025 } ],
	anal: [ { from: 0.63, to: 0.88, rays: 9, h: [ [ 0, 0.05 ], [ 0.6, 0.1 ], [ 1, 0.035 ] ], rake: [ 0.5, 1.0 ], notch: 0.015 } ],
	pectoral: { u: 0.3, y: - 0.02, rays: 7, lead: 1.0, last: 0.35, len: 0.15, tail: 0.6, dihedral: 0 },
	pelvic: { u: 0.32, y: - 0.16, rays: 4, lead: 0.9, last: 0.45, len: 0.12, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.21, span: 0.2, fork: 0.55, lower: 1, rays: 13 },
};
export const SERGEANT_SKIN: FishSkin = {
	back: 0x8c8644, flank: 0xa8aca2, belly: 0xd0d2c8, fin: 0x7c7c6c, finEdge: 0x3c3e3a, iris: 0x2a2a24,
	silver: 0.12, rough: 0.4,
	eye: { u: 0.075, y: 0.05, r: 0.026 },
	marks: [ [ 0.2, 0.25 ], [ 0.34, 0.39 ], [ 0.48, 0.53 ], [ 0.62, 0.67 ], [ 0.76, 0.8 ] ]
		.map( ( [ from, to ] ) => ( { kind: 'bar' as const, from, to, color: 0x1c1e1e } ) ),
};

/** Siganus fuscescens, the mottled spinefoot: 20 to 30 cm, an oval, compressed body (its depth some
 * 2.3 in the standard length), a small mouth under a short snout, one dorsal fin of 13 sharp spines
 * and 10 soft rays, a long anal fin of 7 spines from under the middle of the body, a shallowly
 * forked tail; olive brown with pale spots, grazing the seagrass and the algae in schools of tens. */
export const RABBITFISH: Anatomy = {
	body: 0.83, sec: 2.2,
	top: [ [ 0, 0.008 ], [ 0.04, 0.04 ], [ 0.1, 0.085 ], [ 0.2, 0.14 ], [ 0.34, 0.175 ], [ 0.5, 0.178 ], [ 0.66, 0.15 ], [ 0.8, 0.098 ], [ 0.92, 0.055 ], [ 1, 0.046 ] ],
	bot: [ [ 0, 0.008 ], [ 0.04, 0.034 ], [ 0.1, 0.075 ], [ 0.2, 0.12 ], [ 0.34, 0.152 ], [ 0.5, 0.156 ], [ 0.66, 0.132 ], [ 0.8, 0.088 ], [ 0.92, 0.05 ], [ 1, 0.042 ] ],
	wid: [ [ 0, 0.008 ], [ 0.06, 0.034 ], [ 0.2, 0.054 ], [ 0.45, 0.054 ], [ 0.7, 0.036 ], [ 1, 0.015 ] ],
	dorsal: [ { from: 0.26, to: 0.9, rays: 15, h: [ [ 0, 0.05 ], [ 0.15, 0.07 ], [ 0.6, 0.06 ], [ 0.8, 0.065 ], [ 1, 0.03 ] ], rake: [ 0.55, 1.0 ], notch: 0.03 } ],
	anal: [ { from: 0.5, to: 0.9, rays: 11, h: [ [ 0, 0.04 ], [ 0.3, 0.058 ], [ 0.8, 0.06 ], [ 1, 0.028 ] ], rake: [ 0.55, 1.0 ], notch: 0.025 } ],
	pectoral: { u: 0.27, y: - 0.02, rays: 7, lead: 1.0, last: 0.35, len: 0.13, tail: 0.6, dihedral: 0 },
	pelvic: { u: 0.3, y: - 0.12, rays: 4, lead: 0.9, last: 0.45, len: 0.09, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.17, span: 0.17, fork: 0.82, lower: 1, rays: 13 },
};
export const RABBITFISH_SKIN: FishSkin = {
	back: 0x5c5a3c, flank: 0x7c785a, belly: 0xb4ae90, fin: 0x6a644a, finEdge: 0x3e3a2a, iris: 0x8a7a40,
	silver: 0.08, rough: 0.45,
	eye: { u: 0.07, y: 0.045, r: 0.026 },
	marks: [ { kind: 'spot', u: 0.35, y: 0.08, r: 0.02, color: 0xb4b096 }, { kind: 'spot', u: 0.5, y: 0.02, r: 0.02, color: 0xb4b096 }, { kind: 'spot', u: 0.62, y: 0.1, r: 0.018, color: 0xb4b096 } ],
};

/** Trachurus japonicus, the Japanese jack mackerel: 20 to 30 cm, fusiform and a little compressed
 * (its depth some 4 in the standard length), a large eye, a tall first dorsal fin of 8 spines apart
 * from the long, low second, two free spines before the anal fin, a deeply forked tail; a
 * blue-green back over a bright silver flank, a black spot on the gill cover. Schools of hundreds
 * cruise the reef's edge in mid-water. */
export const JACK_MACKEREL: Anatomy = {
	body: 0.81, sec: 2.05,
	top: [ [ 0, 0.005 ], [ 0.03, 0.024 ], [ 0.08, 0.05 ], [ 0.16, 0.076 ], [ 0.28, 0.094 ], [ 0.4, 0.098 ], [ 0.55, 0.088 ], [ 0.7, 0.064 ], [ 0.84, 0.036 ], [ 0.94, 0.02 ], [ 1, 0.017 ] ],
	bot: [ [ 0, 0.005 ], [ 0.03, 0.022 ], [ 0.08, 0.046 ], [ 0.16, 0.07 ], [ 0.28, 0.088 ], [ 0.4, 0.092 ], [ 0.55, 0.082 ], [ 0.7, 0.06 ], [ 0.84, 0.033 ], [ 0.94, 0.018 ], [ 1, 0.016 ] ],
	wid: [ [ 0, 0.005 ], [ 0.05, 0.024 ], [ 0.15, 0.042 ], [ 0.3, 0.05 ], [ 0.5, 0.046 ], [ 0.7, 0.032 ], [ 0.88, 0.019 ], [ 1, 0.015 ] ],
	dorsal: [
		{ from: 0.3, to: 0.4, rays: 6, h: [ [ 0, 0.075 ], [ 0.4, 0.06 ], [ 1, 0.015 ] ], rake: [ 0.45, 0.75 ], notch: 0.08 },
		{ from: 0.42, to: 0.86, rays: 13, h: [ [ 0, 0.048 ], [ 0.12, 0.038 ], [ 1, 0.018 ] ], rake: [ 0.55, 1.05 ], notch: 0.015 },
	],
	anal: [ { from: 0.56, to: 0.86, rays: 10, h: [ [ 0, 0.04 ], [ 0.12, 0.032 ], [ 1, 0.016 ] ], rake: [ 0.55, 1.05 ], notch: 0.015 } ],
	pectoral: { u: 0.27, y: - 0.015, rays: 7, lead: 1.05, last: 0.3, len: 0.19, tail: 0.35, dihedral: - 0.1 },
	pelvic: { u: 0.29, y: - 0.08, rays: 4, lead: 0.9, last: 0.4, len: 0.06, tail: 0.6, dihedral: - 0.1 },
	caudal: { len: 0.24, span: 0.21, fork: 0.22, lower: 1, rays: 15 },
};
export const JACK_MACKEREL_SKIN: FishSkin = {
	back: 0x3c5a5e, flank: 0xc4ccd0, belly: 0xe8ecec, fin: 0x8a949a, finEdge: 0x3c444a, iris: 0xd0c8a8,
	silver: 0.7, rough: 0.28,
	eye: { u: 0.07, y: 0.025, r: 0.03 },
	marks: [ { kind: 'spot', u: 0.2, y: 0.045, r: 0.014, color: 0x1a2024 } ],
};

/** Scarus ovifrons, the knobsnout parrotfish: 35 to 55 cm (to some 80), a robust, oblong body (its
 * depth some 2.6 in the standard length, thick through), the forehead swelling into the knob its
 * name is for over the fused beak, one low dorsal fin, a truncate tail whose lobes grow out with
 * age; blue-green, grazing the reef in small groups. */
export const PARROTFISH: Anatomy = {
	body: 0.82, sec: 2.35,
	top: [ [ 0, 0.03 ], [ 0.025, 0.08 ], [ 0.07, 0.12 ], [ 0.12, 0.135 ], [ 0.22, 0.155 ], [ 0.38, 0.168 ], [ 0.55, 0.158 ], [ 0.7, 0.122 ], [ 0.84, 0.08 ], [ 0.94, 0.058 ], [ 1, 0.054 ] ],
	bot: [ [ 0, 0.02 ], [ 0.03, 0.05 ], [ 0.08, 0.09 ], [ 0.16, 0.122 ], [ 0.3, 0.142 ], [ 0.45, 0.146 ], [ 0.6, 0.13 ], [ 0.74, 0.1 ], [ 0.86, 0.068 ], [ 1, 0.05 ] ],
	wid: [ [ 0, 0.02 ], [ 0.05, 0.055 ], [ 0.15, 0.075 ], [ 0.35, 0.08 ], [ 0.6, 0.064 ], [ 0.8, 0.042 ], [ 1, 0.022 ] ],
	dorsal: [ { from: 0.3, to: 0.86, rays: 14, h: [ [ 0, 0.045 ], [ 0.3, 0.05 ], [ 0.8, 0.055 ], [ 1, 0.03 ] ], rake: [ 0.55, 1.0 ], notch: 0.02 } ],
	anal: [ { from: 0.66, to: 0.86, rays: 8, h: [ [ 0, 0.045 ], [ 0.6, 0.055 ], [ 1, 0.03 ] ], rake: [ 0.55, 1.0 ], notch: 0.015 } ],
	pectoral: { u: 0.26, y: 0.0, rays: 7, lead: 1.0, last: 0.35, len: 0.13, tail: 0.6, dihedral: 0.05 },
	pelvic: { u: 0.31, y: - 0.12, rays: 4, lead: 0.9, last: 0.45, len: 0.08, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.18, span: 0.18, fork: 0.85, lower: 1, rays: 13 },
};
export const PARROTFISH_SKIN: FishSkin = {
	back: 0x2c6260, flank: 0x3c847a, belly: 0x76a894, fin: 0x2c5872, finEdge: 0x3c8aa0, iris: 0x8a6a40,
	silver: 0.05, rough: 0.4,
	eye: { u: 0.1, y: 0.07, r: 0.018 },
};

/** Pagrus major, the red seabream: 40 to 60 cm, a deep, compressed sparid (its depth some 2.3 in
 * the standard length), the head's upper profile steep, one dorsal fin of 12 spines and 10 soft
 * rays, long, pointed pectoral fins reaching back to the anal fin, a forked tail edged black; rose
 * pink with a scatter of small blue spots, keeping near the bottom along the reef's edge. */
export const SEABREAM: Anatomy = {
	body: 0.8, sec: 2.2,
	top: [ [ 0, 0.01 ], [ 0.04, 0.06 ], [ 0.1, 0.125 ], [ 0.2, 0.18 ], [ 0.32, 0.2 ], [ 0.46, 0.196 ], [ 0.62, 0.16 ], [ 0.78, 0.1 ], [ 0.9, 0.06 ], [ 1, 0.052 ] ],
	bot: [ [ 0, 0.01 ], [ 0.04, 0.035 ], [ 0.1, 0.07 ], [ 0.2, 0.115 ], [ 0.34, 0.145 ], [ 0.48, 0.15 ], [ 0.62, 0.13 ], [ 0.78, 0.085 ], [ 0.9, 0.055 ], [ 1, 0.048 ] ],
	wid: [ [ 0, 0.01 ], [ 0.06, 0.038 ], [ 0.2, 0.06 ], [ 0.42, 0.058 ], [ 0.7, 0.04 ], [ 1, 0.017 ] ],
	dorsal: [ { from: 0.3, to: 0.86, rays: 15, h: [ [ 0, 0.06 ], [ 0.15, 0.085 ], [ 0.55, 0.05 ], [ 0.8, 0.055 ], [ 1, 0.03 ] ], rake: [ 0.5, 1.0 ], notch: 0.03 } ],
	anal: [ { from: 0.66, to: 0.86, rays: 8, h: [ [ 0, 0.05 ], [ 0.4, 0.06 ], [ 1, 0.03 ] ], rake: [ 0.55, 1.0 ], notch: 0.015 } ],
	pectoral: { u: 0.3, y: - 0.06, rays: 8, lead: 1.05, last: 0.3, len: 0.21, tail: 0.3, dihedral: - 0.05 },
	pelvic: { u: 0.33, y: - 0.135, rays: 4, lead: 0.9, last: 0.45, len: 0.1, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.2, span: 0.18, fork: 0.4, lower: 1, rays: 15 },
};
export const SEABREAM_SKIN: FishSkin = {
	back: 0xb4706c, flank: 0xcc948c, belly: 0xe4d0c8, fin: 0xb47a78, finEdge: 0x4a3236, iris: 0xc89a60,
	silver: 0.2, rough: 0.35,
	eye: { u: 0.09, y: 0.065, r: 0.024 },
	marks: [ { kind: 'spot', u: 0.3, y: 0.1, r: 0.01, color: 0x6c9ac8 }, { kind: 'spot', u: 0.45, y: 0.06, r: 0.01, color: 0x6c9ac8 }, { kind: 'spot', u: 0.55, y: 0.12, r: 0.01, color: 0x6c9ac8 } ],
};

/** Pterocaesio digramma, the double-lined fusilier: 20 to 30 cm, slender and fusiform (its depth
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
	pectoral: { u: 0.27, y: - 0.01, rays: 7, lead: 1.0, last: 0.3, len: 0.14, tail: 0.45, dihedral: - 0.1 },
	pelvic: { u: 0.31, y: - 0.075, rays: 4, lead: 0.9, last: 0.4, len: 0.06, tail: 0.6, dihedral: - 0.1 },
	caudal: { len: 0.25, span: 0.22, fork: 0.18, lower: 1, rays: 15 },
};
export const FUSILIER_SKIN: FishSkin = {
	back: 0x3a7488, flank: 0xa4bcc6, belly: 0xeaeeee, fin: 0x9aaab0, finEdge: 0x1c2226, iris: 0xc0c0b0,
	silver: 0.35, rough: 0.3,
	eye: { u: 0.08, y: 0.03, r: 0.024 },
	pattern: { kind: 'band', color: 0xd8b844, h: [ 0.42, 0.14 ], width: 0.035 },
};

// ------------------------------------------------------------------ the goatfish

/** Parupeneus multifasciatus, the manybar goatfish: 20 cm (to 35), elongate and a little
 * compressed, a sloping snout with a pair of barbels under the chin (not modelled: under a pixel
 * from the game's view), two dorsal fins far apart, a forked tail; grey to red with pale scale
 * edges, a broad black bar on the tail's stalk and another under the front of the second dorsal,
 * paler between them, a narrow dusky bar under the gap between the dorsals (FishBase). Forages over
 * sand and rubble by day, probing it for small crabs and shrimps; southern Japan southward. */
export const GOATFISH: Anatomy = {
	body: 0.8, sec: 2.2,
	top: [ [ 0, 0.006 ], [ 0.04, 0.032 ], [ 0.1, 0.066 ], [ 0.2, 0.098 ], [ 0.32, 0.108 ], [ 0.46, 0.104 ], [ 0.6, 0.088 ], [ 0.72, 0.064 ], [ 0.84, 0.046 ], [ 1, 0.04 ] ],
	bot: [ [ 0, 0.006 ], [ 0.04, 0.034 ], [ 0.1, 0.064 ], [ 0.2, 0.084 ], [ 0.32, 0.094 ], [ 0.46, 0.088 ], [ 0.6, 0.074 ], [ 0.72, 0.055 ], [ 0.84, 0.04 ], [ 1, 0.035 ] ],
	wid: [ [ 0, 0.006 ], [ 0.06, 0.04 ], [ 0.2, 0.06 ], [ 0.4, 0.058 ], [ 0.6, 0.045 ], [ 0.8, 0.03 ], [ 1, 0.02 ] ],
	dorsal: [
		{ from: 0.28, to: 0.38, rays: 8, h: [ [ 0, 0.09 ], [ 1, 0.03 ] ], rake: [ 0.45, 0.8 ], notch: 0.03 },
		{ from: 0.5, to: 0.6, rays: 9, h: [ [ 0, 0.07 ], [ 1, 0.04 ] ], rake: [ 0.5, 0.9 ], notch: 0.015 },
	],
	anal: [ { from: 0.53, to: 0.62, rays: 7, h: [ [ 0, 0.06 ], [ 1, 0.035 ] ], rake: [ 0.5, 0.9 ], notch: 0.015 } ],
	pectoral: { u: 0.25, y: - 0.01, rays: 7, lead: 1.0, last: 0.35, len: 0.14, tail: 0.6, dihedral: 0 },
	pelvic: { u: 0.28, y: - 0.085, rays: 4, lead: 0.9, last: 0.45, len: 0.1, tail: 0.5, dihedral: - 0.2 },
	caudal: { len: 0.2, span: 0.17, fork: 0.5, lower: 1, rays: 15 },
};
export const GOATFISH_SKIN: FishSkin = {
	back: 0x8c5a50, flank: 0xbe8e7e, belly: 0xe6d8cc, fin: 0xc4a074, finEdge: 0x6a86a0, iris: 0xc8a050,
	silver: 0.1, rough: 0.4,
	eye: { u: 0.1, y: 0.035, r: 0.02 },
	marks: [
		{ kind: 'bar', from: 0.42, to: 0.45, color: 0x5a4640 },
		{ kind: 'bar', from: 0.5, to: 0.57, color: 0x221c1a },
		{ kind: 'bar', from: 0.76, to: 0.83, color: 0x221c1a },
	],
};

// ------------------------------------------------------------------ the rays and the turtle

/** Hemitrygon akajei, the red stingray: a brown back, its rim more orange, a pale belly. */
export const STINGRAY_SKIN = { back: 0x7a5a3a, mottle: 0x5f4630, margin: 0xa06a3c, belly: 0xe2d6c8, rough: 0.55 };
/** Aetobatus narutobiei: the Naruto eagle ray's plain dark brown back, its belly white. */
export const EAGLE_RAY_SKIN = { back: 0x3d3a30, mottle: 0x34312a, margin: 0x2e2b24, belly: 0xe0e2de, rough: 0.4 };
/** Chelonia mydas, the green turtle: an olive-brown carapace, each scute streaked dark brown and
 * ochre out from its growth centre, the seams between them pale; its skin dark scales edged pale, a
 * cream plastron. */
export const TURTLE_SKIN = { shell: 0x5a4a2c, streak: 0x2a2014, ochre: 0x8a6a34, seam: 0x8a7c5c, skin: 0x4a4636, scale: 0xb8ae90, plastron: 0xd6c898 };

// ------------------------------------------------------------------ the moon jelly

/** Aurelia aurita: the clear bell faintly blue grey, its margin milky, the four gonads lilac pink
 * rings, the oral arms pale; the bell's clearness is the painter's coverage (jellySkin). */
export const JELLY_SKIN = { bell: 0x8c9ca6, margin: 0xb0bec6, gonad: 0xb48cb4, arm: 0xa4a2b4, rough: 0.22 };
