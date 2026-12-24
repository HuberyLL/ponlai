// The plants grown from numbers, by name.
import type { PlantNumbers } from '../../render/vegetation/grown/Grown.ts';
import { SHIELD_FERN, SWORD_FERN, TREE_FERN } from './Fern.ts';
import { SOFT_GRASS } from './Grass.ts';
import { CUSHION_MOSS, FEATHER_MOSS, LITTER, ROUND_LEAF } from './Ground.ts';
import { CANOPY_TREE } from './Trees.ts';
import { LIANAS, NEST_FERN } from './Vines.ts';

export const FLORA: Readonly<Record<string, PlantNumbers>> = Object.fromEntries( [ CANOPY_TREE, TREE_FERN, SWORD_FERN, SHIELD_FERN, LIANAS, NEST_FERN, SOFT_GRASS, ROUND_LEAF, CUSHION_MOSS, FEATHER_MOSS, LITTER ].map( ( p ) => [ p.name, p ] ) );
