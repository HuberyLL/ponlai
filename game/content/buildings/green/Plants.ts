// What the island's plants ask for where they grow on a building: the one place that knows them by name.
//
// The way of planting itself ( render/building/plan/Planted.ts ) knows none of them. A plant is taken for what it looks
// like and for how its like behaves in the real world: a small fig is the tree of a balcony and the one that splits old
// temples; box is clipped; grass and moss come where nobody sweeps. The sizes are those of the grown plants
// ( game/content/plants/ ), measured. Each lives in some climates and not in others, and every place has one: what is good for a
// hotel at the equator is no weed of an abbey.
import type { PlantCharacter } from '../../../../packages/render/building.ts';

const SUN = [ 0.35, 1 ] as const, HALF = [ 0.1, 0.8 ] as const, SHADE = [ 0, 0.45 ] as const, ANY = [ 0, 1 ] as const, DRY = [ 0.1, 0.7 ] as const, FRESH = [ 0.35, 0.9 ] as const, WET = [ 0.5, 1 ] as const;
/** Where frost is long, where summer and winter take turns, where it is always damp and hot, where summer is dry. */
export type Climate = 'cold' | 'mild' | 'warm' | 'dry' | 'mild warm';
export const CHARACTERS: readonly PlantCharacter[] = [
	// ---- trees
	{ of: 'little-fig', lives: 'warm dry', grows: 'tree', high: 4.9, broad: 3.1, sizes: [ 0.35, 1.25 ], soil: 0.5, sun: [ 0.15, 1 ], wet: [ 0.2, 0.9 ], tended: 0.5, share: 1, kinds: 'tree broad ever splits', apart: 1.15 },
	{ of: 'slender-tree', lives: 'cold mild', grows: 'tree', high: 6.2, broad: 1.6, sizes: [ 0.45, 1.3 ], soil: 0.5, sun: [ 0.15, 1 ], wet: [ 0.2, 0.9 ], tended: 0.6, share: 1.3, kinds: 'tree slim splits', apart: 1.25 },
	{ of: 'tiered-pine', lives: 'cold mild dry', grows: 'tree', high: 11.4, broad: 5.1, sizes: [ 0.25, 0.6 ], soil: 0.6, sun: SUN, wet: DRY, tended: 0.7, share: 0.35, kinds: 'tree pine ever', apart: 1.1 },
	{ of: 'sword-leaf-tree', lives: 'warm dry', grows: 'tree', high: 3.2, broad: 1.8, sizes: [ 0.5, 1.1 ], soil: 0.35, sun: SUN, wet: DRY, tended: 0.85, share: 0.4, kinds: 'tree palm', apart: 1.3 },
	{ of: 'canopy-tree', lives: 'warm', grows: 'tree', high: 15, broad: 9, sizes: [ 0.5, 1.1 ], soil: 1.5, sun: [ 0.3, 1 ], wet: FRESH, tended: 0.2, share: 0.001, kinds: 'wood', apart: 1 },
	{ of: 'laurel-tree', lives: 'warm', grows: 'tree', high: 15.4, broad: 9, sizes: [ 0.5, 1.1 ], soil: 1.5, sun: [ 0.3, 1 ], wet: FRESH, tended: 0.2, share: 0.001, kinds: 'wood', apart: 1 },
	{ of: 'feather-palm', lives: 'warm', grows: 'tree', high: 3.4, broad: 2.6, sizes: [ 0.6, 1.2 ], soil: 0.5, sun: [ 0.1, 0.9 ], wet: FRESH, tended: 0.6, share: 0.6, kinds: 'palm', apart: 1.1 },
	// ---- shrubs
	{ of: 'elder', lives: 'cold mild', grows: 'shrub', high: 3, broad: 1.6, sizes: [ 0.25, 1.05 ], soil: 0.2, sun: [ 0.15, 1 ], wet: [ 0.15, 0.9 ], tended: 0.25, share: 1.1, kinds: 'shrub wild splits', apart: 1.1 },
	{ of: 'cliff-shrub', lives: 'mild dry warm', grows: 'shrub', high: 2, broad: 2.3, sizes: [ 0.2, 0.9 ], soil: 0.09, sun: [ 0.2, 1 ], wet: [ 0.05, 0.8 ], tended: 0.35, share: 1, kinds: 'shrub wild', apart: 0.85, clings: true },
	{ of: 'small-leaf-shrub', lives: 'mild dry warm', grows: 'shrub', high: 0.84, broad: 1.1, sizes: [ 0.5, 1.15 ], soil: 0.25, sun: [ 0.1, 1 ], wet: [ 0.2, 0.8 ], tended: 0.9, share: 1.3, kinds: 'shrub box ever', apart: 1 },
	{ of: 'umbrella-leaf', lives: 'warm', grows: 'shrub', high: 4.5, broad: 2.25, sizes: [ 0.35, 0.75 ], soil: 0.4, sun: SHADE, wet: FRESH, tended: 0.6, share: 0.5, kinds: 'shrub lush', apart: 1 },
	{ of: 'fan-palm', lives: 'warm', grows: 'shrub', high: 2.2, broad: 1.7, sizes: [ 0.4, 0.95 ], soil: 0.35, sun: HALF, wet: FRESH, tended: 0.7, share: 0.7, kinds: 'shrub lush palm', apart: 1 },
	{ of: 'shimmer-leaf', lives: 'warm', grows: 'shrub', high: 1.6, broad: 2.5, sizes: [ 0.3, 0.65 ], soil: 0.35, sun: SHADE, wet: FRESH, tended: 0.6, share: 0.6, kinds: 'shrub lush', apart: 0.9 },
	{ of: 'great-leaf', lives: 'warm', grows: 'shrub', high: 3.5, broad: 6.6, sizes: [ 0.13, 0.3 ], soil: 0.4, sun: HALF, wet: WET, tended: 0.55, share: 0.45, kinds: 'lush water', apart: 0.9 },
	// ---- herbs, flowers, ferns
	{ of: 'plume-grass', lives: 'mild dry warm', grows: 'herb', high: 2.3, broad: 2.2, sizes: [ 0.25, 0.6 ], soil: 0.15, sun: SUN, wet: [ 0.1, 0.8 ], tended: 0.55, share: 1.2, kinds: 'herb grass meadow', apart: 0.55 },
	{ of: 'violet-grass', lives: 'mild warm', grows: 'herb', high: 0.4, broad: 0.42, sizes: [ 0.7, 1.3 ], soil: 0.06, sun: SUN, wet: [ 0.1, 0.8 ], tended: 0.45, share: 1.3, kinds: 'herb flower meadow', apart: 1 },
	{ of: 'zhuyu', grows: 'herb', high: 0.32, broad: 0.48, sizes: [ 0.7, 1.3 ], soil: 0.08, sun: [ 0.2, 1 ], wet: [ 0.2, 0.9 ], tended: 0.7, share: 0.8, kinds: 'herb flower meadow', apart: 1 },
	{ of: 'weeds', grows: 'herb', high: 0.22, broad: 0.6, sizes: [ 0.5, 1.2 ], soil: 0.02, sun: [ 0.1, 1 ], wet: [ 0.05, 0.9 ], tended: 0.05, share: 1.6, kinds: 'herb wild meadow', apart: 0.9 },
	{ of: 'magenta-flower', lives: 'warm', grows: 'herb', high: 1.9, broad: 0.7, sizes: [ 0.3, 0.7 ], soil: 0.2, sun: [ 0.2, 1 ], wet: FRESH, tended: 0.85, share: 0.35, kinds: 'herb flower', apart: 1.1 },
	{ of: 'whip-head', lives: 'warm', grows: 'herb', high: 0.9, broad: 0.5, sizes: [ 0.6, 1.1 ], soil: 0.15, sun: [ 0.15, 1 ], wet: FRESH, tended: 0.7, share: 0.4, kinds: 'herb flower', apart: 1.1 },
	{ of: 'violet-rosette', lives: 'warm', grows: 'herb', high: 0.54, broad: 1.2, sizes: [ 0.3, 0.7 ], soil: 0.12, sun: HALF, wet: FRESH, tended: 0.8, share: 0.6, kinds: 'herb lush', apart: 0.9, clings: true },
	{ of: 'beach-strap', lives: 'warm', grows: 'herb', high: 0.84, broad: 1.8, sizes: [ 0.25, 0.55 ], soil: 0.12, sun: [ 0.1, 1 ], wet: [ 0.15, 0.9 ], tended: 0.8, share: 1, kinds: 'herb strap', apart: 0.75, clings: true },
	{ of: 'sword-fern', lives: 'warm', grows: 'herb', high: 0.67, broad: 0.95, sizes: [ 0.4, 1 ], soil: 0.05, sun: SHADE, wet: FRESH, tended: 0.45, share: 1.2, kinds: 'herb fern', apart: 0.9, clings: true },
	{ of: 'shield-fern', lives: 'cold mild', grows: 'herb', high: 1.1, broad: 1.1, sizes: [ 0.35, 0.85 ], soil: 0.06, sun: SHADE, wet: FRESH, tended: 0.45, share: 1.2, kinds: 'herb fern', apart: 0.9, clings: true },
	{ of: 'maidenhair', lives: 'mild warm', grows: 'herb', high: 0.4, broad: 0.4, sizes: [ 0.6, 1.2 ], soil: 0.02, sun: SHADE, wet: WET, tended: 0.4, share: 0.7, kinds: 'herb fern', apart: 0.9, clings: true },
	{ of: 'wall-flower', lives: 'mild dry warm', grows: 'herb', high: 0.5, broad: 0.64, sizes: [ 0.4, 0.9 ], soil: 0.01, sun: [ 0.1, 1 ], wet: [ 0.05, 0.8 ], tended: 0.3, share: 0.6, kinds: 'herb flower', apart: 1, clings: true },
	{ of: 'salad-head', grows: 'herb', high: 0.24, broad: 0.2, sizes: [ 0.75, 1.15 ], soil: 0.18, sun: SUN, wet: FRESH, tended: 1, share: 0.001, kinds: 'food', apart: 2.1 },
	// ---- what covers the ground
	{ of: 'young-turf', grows: 'cover', high: 0.12, broad: 0.16, sizes: [ 0.9, 1.4 ], soil: 0.05, sun: [ 0.1, 1 ], wet: [ 0.1, 0.9 ], tended: 0.8, share: 1, kinds: 'cover turf', apart: 1.35, lies: true },
	{ of: 'soft-grass', lives: 'mild warm', grows: 'cover', high: 0.29, broad: 0.4, sizes: [ 0.7, 1.4 ], soil: 0.04, sun: [ 0.1, 1 ], wet: [ 0.1, 0.9 ], tended: 0.35, share: 1.3, kinds: 'cover grass meadow', apart: 1.2 },
	{ of: 'meadow-grass', lives: 'cold mild', grows: 'cover', high: 0.67, broad: 0.36, sizes: [ 0.45, 1.2 ], soil: 0.05, sun: [ 0.15, 1 ], wet: [ 0.1, 0.9 ], tended: 0.3, share: 1.5, kinds: 'cover grass meadow flower', apart: 1.15 },
	{ of: 'round-leaf', grows: 'cover', high: 0.19, broad: 0.4, sizes: [ 0.6, 1.2 ], soil: 0.05, sun: SHADE, wet: FRESH, tended: 0.5, share: 1, kinds: 'cover leaf', apart: 1.2 },
	{ of: 'creeping-leaf', grows: 'cover', high: 0.06, broad: 0.22, sizes: [ 0.9, 1.6 ], soil: 0.02, sun: [ 0, 0.8 ], wet: [ 0.2, 1 ], tended: 0.5, share: 0.9, kinds: 'cover leaf', apart: 1.3, lies: true },
	{ of: 'leafy-moss', lives: 'mild warm', grows: 'cover', high: 0.03, broad: 0.045, sizes: [ 1.6, 3.4 ], soil: 0, sun: SHADE, wet: WET, tended: 0.1, share: 0.9, kinds: 'cover moss', apart: 1.6, lies: true, clings: true },
	{ of: 'cushion-moss', lives: 'cold mild', grows: 'cover', high: 0.04, broad: 0.05, sizes: [ 1.4, 3.6 ], soil: 0, sun: [ 0, 0.7 ], wet: [ 0.25, 1 ], tended: 0.1, share: 1, kinds: 'cover moss', apart: 1.5, lies: true, clings: true },
	{ of: 'feather-moss', lives: 'cold mild', grows: 'cover', high: 0.07, broad: 0.11, sizes: [ 1, 2.6 ], soil: 0, sun: [ 0, 0.6 ], wet: [ 0.35, 1 ], tended: 0.1, share: 0.7, kinds: 'cover moss', apart: 1.5, lies: true, clings: true },
	{ of: 'litter', grows: 'cover', high: 0.05, broad: 0.57, sizes: [ 0.5, 0.9 ], soil: 0.02, sun: ANY, wet: ANY, tended: 0.1, share: 0.5, kinds: 'cover dead', apart: 1.4, lies: true },
	// ---- what hangs over an edge
	{ of: 'trailing-vine', grows: 'hangs', high: 0.3, broad: 0.4, sizes: [ 0.6, 1.9 ], soil: 0.04, sun: ANY, wet: [ 0.1, 1 ], tended: 0.5, share: 2, kinds: 'hangs', apart: 0.75 },
	{ of: 'long-straps', lives: 'warm', grows: 'hangs', high: 0.3, broad: 0.7, sizes: [ 0.4, 0.8 ], soil: 0.05, sun: HALF, wet: FRESH, tended: 0.5, share: 0.6, kinds: 'hangs', apart: 0.7 },
	{ of: 'tassel-fern', lives: 'warm', grows: 'hangs', high: 0.2, broad: 0.5, sizes: [ 0.5, 1 ], soil: 0.03, sun: SHADE, wet: WET, tended: 0.4, share: 0.6, kinds: 'hangs fern', apart: 0.8 },
	// ---- what clothes a wall
	{ of: 'ivy', lives: 'cold mild dry', grows: 'climbs', high: 0.1, broad: 0.42, sizes: [ 0.5, 1.2 ], soil: 0, sun: ANY, wet: ANY, tended: 0.4, kinds: 'climbs', apart: 0.9, lies: true },
	{ of: 'wall-creeper', lives: 'warm', grows: 'climbs', high: 0.08, broad: 0.41, sizes: [ 0.55, 1.25 ], soil: 0, sun: ANY, wet: ANY, tended: 0.4, kinds: 'climbs', apart: 0.95, lies: true },
];
/** The plant of one name. */
export const character = ( of: string ): PlantCharacter => { const c = CHARACTERS.find( ( o ) => o.of === of ); if ( ! c ) throw new Error( `no plant '${ of }' among those that grow on buildings` ); return c; };
