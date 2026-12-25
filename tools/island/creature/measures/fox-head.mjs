// The fox's face: where its eyes, ears, mouth and nose are. Millimetres, in the head's frame ( fox.mjs ),
// read on photographs of living foxes from the side and from the front.

/** The eyeball's middle, in the head's frame. */
export const EYE = [ 24.5, 0.2, - 0.8 ];

/** Which way the lids open, the way from their inner corner to the outer one ( level, and 45 degrees to the side ), and how high the upper one's edge and the lower one's stand along it: an almond, its outer corner pointed and higher than the inner one, the lower lid straight up to it. */
export const LIDS = { at: EYE, ball: 8.28, lid: 9.6, out: [ 0.714, 0, 0.7 ], across: [ 0.7, 0.02, - 0.714 ], edge: [
	{ at: - 10.8, top: - 2.2, bottom: - 2.2 }, { at: - 9, top: 1.2, bottom: - 3.4 }, { at: - 6.5, top: 4, bottom: - 4.2 }, { at: - 3.5, top: 5.8, bottom: - 4.6 }, { at: - 0.5, top: 6.4, bottom: - 4.5 },
	{ at: 2.5, top: 6, bottom: - 3.8 }, { at: 5.3, top: 4.8, bottom: - 2.6 }, { at: 8, top: 2.9, bottom: - 1.1 }, { at: 10.4, top: 0.7, bottom: 0.3 },
] };

/** Where the lips meet, from the middle to the corner under the eye. */
export const MOUTH = [ [ 0, - 40.5, 68.5 ], [ 5, - 42, 66.5 ], [ 8, - 44, 62 ], [ 9.6, - 46, 55 ], [ 10.4, - 47.2, 47 ], [ 11.4, - 46.8, 38 ], [ 13.4, - 45.6, 28 ], [ 16, - 44.1, 18 ], [ 18.8, - 43.1, 8 ], [ 20.6, - 42.6, 2.5 ] ];

/** The edge of the nose's bare leather, from its middle above, down behind the nostril and in again to the lip's furrow: 18.6 at its widest, above the nostrils. */
export const NOSE = [ [ 0, - 15.2, 70 ], [ 3.5, - 15.6, 69.5 ], [ 6.2, - 17, 69 ], [ 8.3, - 19.4, 68.4 ], [ 9.3, - 22.4, 67.8 ], [ 9.4, - 25, 68.4 ], [ 8.6, - 28, 70.8 ], [ 6.4, - 31, 73.6 ], [ 3.2, - 33.8, 75 ], [ 1, - 36, 74.4 ], [ 0, - 37.2, 73.4 ] ];

/** 86 from its foot to its tip; its opening is widest, 52, a third of the way up, and still 44 two thirds up. */
export const EAR = { at: [ 36, 5, - 61 ], tip: [ 71, 82, - 48 ], face: [ 0.46, - 0.1, 0.88 ], rows: [
	{ at: 0, round: 15, front: 100, back: 112, ridge: 11, thick: 4.6 },
	{ at: 0.1, round: 20.5, front: 95, back: 108, ridge: 16, thick: 3.7 },
	{ at: 0.2, round: 25, front: 87, back: 101, ridge: 20, thick: 3 },
	{ at: 0.36, round: 26.5, front: 78, back: 86, ridge: 20.5, thick: 2.4 },
	{ at: 0.54, round: 25.2, front: 74, back: 80, ridge: 18, thick: 2 },
	{ at: 0.66, round: 23.1, front: 70, back: 76, ridge: 15, thick: 1.8 },
	{ at: 0.77, round: 20.4, front: 60, back: 64, ridge: 9.5, thick: 1.6 },
	{ at: 0.89, round: 15.1, front: 42, back: 46, ridge: 4, thick: 1.4 },
	{ at: 1, round: 9, front: 14, back: 14, ridge: 0.3, thick: 1.2 },
] };
