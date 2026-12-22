/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater),
 * src/world/vegetation/VegMaterials.js (the canopy's palette).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import { CROWN_DRAG } from '../../../render/index.ts';
import { linearRgb } from '../../world/PlantNodes.ts';
import { canopyTint, cardColour, type CanopyLook } from '../CanopyMaterials.ts';

// The broadleaf tree's look, on the leaves and the bark the leaved plants share (CanopyMaterials.ts).
//
// Its cards are tidewater's fresh mid green, from its darker to its lighter value, and each tree's own
// colour lies on a tint of tidewater's dark glossy, fresh mid and yellow greens; its fourth species (a
// blue green), its dry and flowering crowns not yet taken.
// The wind: a tree's sway is slower than a culm's (a rate of 0.04 swings a metre of the plants'
// travel, about 0.4 Hz on a fair day), its crown's drag a leaved crown's, its leaves' flutter 2 Hz:
// starting values, to be set on the plant bed.

// tidewater's tree palette (VegMaterials.js vegCanopyLeafColor), each species from its darker to
// its lighter value: dark glossy, fresh mid green, yellow green
const SPECIES = [ [ 0x283a1b, 0x364a23 ], [ 0x34491f, 0x485c27 ], [ 0x4f5a27, 0x646a31 ] ].map( ( pair ) => pair.map( linearRgb ) );

/** A tree card's vertex colour at its random `cr`: the fresh mid green. */
export const treeCardColour = ( cr: number ) => cardColour( cr, SPECIES, 1 );

export const BROADLEAF_LOOK: CanopyLook = { name: 'broadleaf', tint: canopyTint( SPECIES, 1 ), wind: { rate: 0.04, drag: 2 + CROWN_DRAG.v, flutter: 2 } };
