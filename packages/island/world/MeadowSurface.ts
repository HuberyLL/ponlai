// The meadow's planting gate: where the island's surface is level and high enough for the sward.

export const MEADOW_MIN_UP = 0.85;
export const MEADOW_MAX_DROP = 0.3;

// A module of its own, so the worker shares the planting gate without importing rendering code.
/** Whether the sward grows on a surface at height `y` whose normal's up component is `up`, where the
 * land's top (the height map) is `top`. */
export function supportsMeadow( y: number, top: number, up: number ): boolean {

	return y >= top - MEADOW_MAX_DROP && up >= MEADOW_MIN_UP;

}
