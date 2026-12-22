/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/VegMaterials.js (the shrubs' palette).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { CROWN_DRAG } from '../../../render/index.ts';
import { linearRgb } from '../../world/PlantNodes.ts';
import { canopyTint, cardColour, type CanopyLook } from '../CanopyMaterials.ts';

// The shrub's look, on the leaves and the bark the leaved plants share (CanopyMaterials.ts; tidewater
// draws a shrub's cards from tiles of round and narrow leaves of their own: not yet taken).
//
// Its cards are tidewater's sea grape green, from its darker to its lighter value, each shrub's own
// colour at its place on a tint whose keys are tidewater's three shrubs, and its sway is faster than a
// tree's (a rate of 0.12, as the banana's).

// tidewater's shrub palette (vegCanopyLeafColor's s0 to s2): sea grape, croton, hibiscus
const SHRUBS = [ [ 0x3f5522, 0x52662a ], [ 0x2c421e, 0x44561f ], [ 0x34521c, 0x466624 ] ].map( ( pair ) => pair.map( linearRgb ) );

/** A shrub card's vertex colour at its random `cr`: the sea grape's green. */
export const shrubCardColour = ( cr: number ) => cardColour( cr, SHRUBS, 0 );

export const SHRUB_LOOK: CanopyLook = { name: 'shrub', tint: canopyTint( SHRUBS, 0 ), wind: { rate: 0.12, drag: 2 + CROWN_DRAG.v, flutter: 2 } };
