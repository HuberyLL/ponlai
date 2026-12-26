// The stones of these ages, and the reeds: the sandstone and the limestone of the Nile, granite, the limestone of
// the forest, each as it is cut to a form and as a block.
import type { Block, Carved, Colour, PartMaterial } from '../../../render/building.ts';
import { DESERT_MATERIALS } from '../desert/Stuffs.ts';
import { EUROPE_STONES } from '../europe/Stones.ts';

/** What is taken of a stone: what is cut to a form from it, and a squared block. */
export interface Quarry { cut: Omit<Carved, 'form'>; block: Block }
const { cut, ashlar } = EUROPE_STONES;
export const ANCIENT_MATERIALS: Record<string, PartMaterial> = { ...EUROPE_STONES.materials, ...DESERT_MATERIALS };
const quarried = ( surface: string, beds: readonly Colour[], fresh: Colour, more: Partial<Block> = {} ): Quarry => { const skin = { ...cut.skin, beds: [ ...beds ], iron: undefined }; return { cut: { ...cut, surface, skin, fresh: { colour: fresh, share: 0.3 } }, block: { ...ashlar, surface, skin, fresh: { colour: fresh, share: 0.3 }, size: [ 1, 0.5, 0.4 ], ...more } }; };
export const SANDSTONE = quarried( 'stone', [ [ 0.5, 0.36, 0.215 ], [ 0.45, 0.32, 0.19 ], [ 0.55, 0.41, 0.26 ], [ 0.48, 0.33, 0.185 ] ], [ 0.6, 0.45, 0.29 ] );
export const LIMESTONE = quarried( 'limestone', [ [ 0.58, 0.485, 0.355 ], [ 0.53, 0.44, 0.31 ], [ 0.63, 0.54, 0.41 ] ], [ 0.68, 0.6, 0.47 ] );
export const ROUGHSTONE = quarried( 'limestone', [ [ 0.47, 0.37, 0.24 ], [ 0.42, 0.32, 0.2 ], [ 0.52, 0.42, 0.28 ] ], [ 0.56, 0.46, 0.32 ] );
export const GRANITE = quarried( 'stone', [ [ 0.35, 0.3, 0.26 ], [ 0.4, 0.33, 0.28 ], [ 0.31, 0.275, 0.24 ] ], [ 0.46, 0.4, 0.35 ] );
export const REEDS: Omit<Carved, 'form'> = { ...cut, surface: 'mud', skin: { ...cut.skin, beds: [ [ 0.5, 0.37, 0.19 ], [ 0.44, 0.32, 0.16 ], [ 0.56, 0.42, 0.23 ] ], iron: undefined }, fresh: { colour: [ 0.56, 0.42, 0.23 ], share: 0.2 } };
