// What those who cultivate the breath of heaven and earth hold: a sword that flies, a seal as heavy as a hill, what an
// elixir is made in and kept in, slips that hold a sign. Each is made after the best of its kind that old China left us,
// with its outline, its ornament and its craft, and is used with care; what is not of this world about it is one thin
// line that shines, or nothing one sees.
//
// One way of making is one file.
import type { HeldItem as Item } from '../../../../packages/render/making.ts';
import { arrayPlate } from './ArrayPlate.ts';
import { bell } from './Bell.ts';
import { furnace } from './Furnace.ts';
import { gourd } from './Gourd.ts';
import { jadeSlip } from './JadeSlip.ts';
import { mirror } from './Mirror.ts';
import { pillBottle } from './Pills.ts';
import { storagePouch } from './Pouch.ts';
import { seal } from './Seal.ts';
import { slipBook } from './SlipBook.ts';
import { spiritStone } from './SpiritStone.ts';
import { swordOfBronze } from './Sword.ts';
import { talismans } from './Talismans.ts';
import { umbrella } from './Umbrella.ts';

export const CULTIVATION = {
	stoneOfWood: spiritStone( 'wood', 11 ), stoneOfFire: spiritStone( 'fire', 12 ), stoneOfEarth: spiritStone( 'earth', 13 ), stoneOfMetal: spiritStone( 'metal', 14 ), stoneOfWater: spiritStone( 'water', 15 ), arrayPlate,
	swordOfBronze, seal, bell, umbrella, mirror, gourd, furnace, pillBottle, talismans, jadeSlip, slipBook, storagePouch,
} as const satisfies Readonly<Record<string, Item>>;
