// The plants grown from numbers, by name.
import type { PlantNumbers } from '../../render/plants.ts';
import { SHIELD_FERN, SWORD_FERN, TREE_FERN } from './Fern.ts';
import { SOFT_GRASS, YOUNG_TURF } from './Grass.ts';
import { CREEPING_BANK, CREEPING_LEAF, CUSHION_MOSS, FEATHER_BANK, FEATHER_MOSS, LEAFY_MOSS, LITTER, PALE_MOSS, ROUND_LEAF } from './Ground.ts';
import { SURFACE_ROOT } from './Roots.ts';
import { CANOPY_TREE, LAUREL_TREE } from './Trees.ts';
import { LIANAS, NEST_FERN, TASSEL_FERN } from './Vines.ts';

export const FLORA: Readonly<Record<string, PlantNumbers>> = Object.fromEntries( [ CANOPY_TREE, LAUREL_TREE, TREE_FERN, SWORD_FERN, SHIELD_FERN, LIANAS, NEST_FERN, TASSEL_FERN, SOFT_GRASS, YOUNG_TURF, ROUND_LEAF, CREEPING_LEAF, CREEPING_BANK, CUSHION_MOSS, LEAFY_MOSS, FEATHER_MOSS, FEATHER_BANK, PALE_MOSS, LITTER, SURFACE_ROOT ].map( ( p ) => [ p.name, p ] ) );
