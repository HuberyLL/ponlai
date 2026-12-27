import type { UserDataKey, UserDataName } from '../../render/index.ts';

// The `userData` keys the island keeps to itself, set and read above the render pipeline.
//
// The render pipeline never names them. A file of the island names a key of the render pipeline's list
// (packages/render/UserData.ts) or of this one, and nothing else (tools/repo/verify-layers.mjs, its
// userData check, which also fails on a key here that no file of the island names). A key the render
// pipeline reads belongs on its list; one spelt as a key of the render pipeline's does not compile.
//
// Data only, importing types alone, so the CPU-only tools load it under plain node.

export const ISLAND_USER_DATA = {
	part: {
		on: 'object', sets: 'world/World.ts', reads: 'world/World.ts',
		means: 'the land chunk a world mesh draws, with what its job derived from it',
	},
} as const satisfies Record<string, UserDataKey> & { [ K in UserDataName ]?: never };
