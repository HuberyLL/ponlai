// Whether the land holds its plants: one switch, which every planter asks.
//
// `plants=off` (a debug option, for the tools that measure the land's own light:
// tools/island/meadow-light.mjs) leaves the land without its groves (no culm, no canopy, no grove
// floor, so the meadow is whole; the ambient light's probes see no medium), without the yunpeng and
// without the other plants (tools/island/verify-plants-off.mjs). Set before anything plants or bakes
// from the groves: on the app's main thread once at load, by each chunk's job in the world's workers
// (Chunks.ts `buildChunk`), and by the land's job for its placement (LandPlacement.ts
// `withPlants`).

let plants = true;

export function setPlants( on: boolean ): void {

	plants = on;

}

export function plantsOn(): boolean {

	return plants;

}

/** Runs `place` on a land with its plants or without, and puts the switch back as it was, so the
 * chunks' jobs a worker runs after it see their own. */
export function withPlants<T>( on: boolean, place: () => T ): T {

	const was = plants;
	plants = on;
	try {

		return place();

	} finally {

		plants = was;

	}

}
