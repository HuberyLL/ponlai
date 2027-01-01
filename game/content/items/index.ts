// Things people hold and use, by name, each told in numbers: its pieces, of which material and how they were formed, how
// they are joined, where it is held, and what use has left on it ( making/Item.ts ). There are few on purpose, each for
// something none before it could do; what a world needs is made when it needs it.
import { type HeldItem as Item, type PartMaterial, type Stuffs, growItem } from '../../../packages/render/making.ts';
import { DENSITIES } from '../materials/Densities.ts';
import { MATERIALS, type MaterialName } from '../materials/index.ts';
import { kept } from '../materials/Weather.ts';
import { axe } from './Axe.ts';
import { backpack } from './Backpack.ts';
import { ball } from './Ball.ts';
import { basket } from './Basket.ts';
import { bow } from './Bow.ts';
import { box } from './Box.ts';
import { CULTIVATION } from './cultivation/index.ts';
import { jar } from './Jar.ts';
import { kettle } from './Kettle.ts';
import { knife } from './Knife.ts';
import { lantern } from './Lantern.ts';
import { MACHINES } from './machines/index.ts';
import { waterSkin } from './WaterSkin.ts';

export const ITEMS = { axe, jar, basket, bow, waterSkin, knife, box, lantern, ball, backpack, kettle, ...CULTIVATION, ...MACHINES } as const satisfies Readonly<Record<string, Item>>;
export type ItemName = keyof typeof ITEMS;

const known = ( surface: string ): MaterialName => {

	if ( ! ( surface in MATERIALS ) ) throw new Error( `the catalogue of materials has no '${ surface }'` );
	return surface as MaterialName;

};
/** What its surfaces are drawn with: the catalogue's own, as they are on what is kept indoors. */
export const ITEM_MATERIALS = Object.fromEntries( Object.entries( MATERIALS ).map( ( [ name, m ] ) => [ name, kept( m ) ] ) ) as Readonly<Record<MaterialName, PartMaterial>>;
/** What an item is grown with: how heavy its materials are, and where each keeps its colour. */
export const STUFFS: Stuffs = {
	heavy: ( surface ) => DENSITIES[ known( surface ) ],
	coloured: ( surface ) => { const { kind } = MATERIALS[ known( surface ) ]; return kind === 'mineral' || kind === 'glass' ? 'mesh' : kind === 'wood' ? 'wood' : 'rind'; },
};

/** Grows one: its pieces as meshes, what it weighs, where it is held and how it lies. `pose`: how far each of its moves has gone, 0 to 1, and how far a bow is `drawn`, metres. */
export const grown = ( item: Item, seed: number, pose: Readonly<Record<string, number>> = {}, stuffs = STUFFS ) => growItem( item, stuffs, seed, pose );
