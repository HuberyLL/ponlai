/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Flight.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { BIRD, type BirdKind } from './BirdShapes.ts';
import type { Glide } from './BirdPose.ts';

// How each species flies, as tidewater's flight model has it (4811ba4).

/** A species' flight: its cruising airspeed and least speed (m/s), its largest bank (rad), its
 * roll rate (rad/s), its climb and sink rates (m/s), its wingbeat's frequency (Hz) and amplitude,
 * its wings in a glide (BirdPose.ts `setWings`), and the share of the time it flaps (`duty`). */
export interface FlightTable {
	speed: number; minSpeed: number; maxBank: number; roll: number; climb: number; sink: number; freq: number; amp: number;
	glide: Glide; duty: number;
}

export const FLIGHT: Readonly<Record<BirdKind, FlightTable>> = {
	[ BIRD.GULL ]: {
		speed: 10.5, minSpeed: 6, maxBank: 0.85, roll: 2.6, climb: 2.4, sink: 0.7, freq: 3.1, amp: 0.85,
		glide: { elev: 0.1, sweep: - 0.12, twist: 0.02, elbow: 0.22, wrist: 0.5, hand: - 0.22 }, duty: 0.35,
	},
	[ BIRD.TERN ]: {
		speed: 9, minSpeed: 5, maxBank: 0.95, roll: 3, climb: 2.2, sink: 0.8, freq: 2.7, amp: 0.95,
		glide: { elev: 0.12, sweep: - 0.1, twist: 0.02, elbow: 0.25, wrist: 0.55, hand: - 0.12 }, duty: 0.85,
	},
	[ BIRD.PELICAN ]: {
		speed: 11, minSpeed: 7, maxBank: 0.6, roll: 1.4, climb: 1.6, sink: 0.55, freq: 1.6, amp: 0.62,
		glide: { elev: 0.02, sweep: - 0.05, twist: 0.02, elbow: 0.12, wrist: 0.12, hand: 0.06 }, duty: 0.2,
	},
	[ BIRD.FRIGATE ]: {
		speed: 9, minSpeed: 6, maxBank: 0.55, roll: 1.2, climb: 1.2, sink: 0.45, freq: 2.0, amp: 0.55,
		glide: { elev: 0.1, sweep: - 0.18, twist: 0.03, elbow: 0.42, wrist: 0.85, hand: - 0.28 }, duty: 0.02,
	},
	[ BIRD.SANDERLING ]: {
		speed: 13, minSpeed: 6, maxBank: 1.0, roll: 4, climb: 2.5, sink: 1.2, freq: 11, amp: 0.8,
		glide: { elev: 0.08, sweep: - 0.05, twist: 0.02, elbow: 0.3, wrist: 0.55, hand: - 0.15 }, duty: 0.8,
	},
};
