// The walking loop's waypoints as the figure takes them.
//
// The walking loop's waypoints (WalkLoop.ts), kept flat in the world's data (WorldData.walk), as
// the x, z pairs the walking figure's curve is made through (characters/Villagers.ts).

/** The waypoints of a walking loop kept as x, z pairs (WorldData.walk). */
export function walkPoints( flat: Float64Array ): [ number, number ][] {

	const points: [ number, number ][] = [];
	for ( let k = 0; k + 1 < flat.length; k += 2 ) points.push( [ flat[ k ], flat[ k + 1 ] ] );
	return points;

}
