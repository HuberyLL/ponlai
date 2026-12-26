// The monitor lizard: a sculpted one, straight, its mouth open.
export default {
	file: 'thin/monitor.mesh', credit: '"Monitor Lizard" by Julian Johnson-Mortimer ( CC BY 4.0 )', turn: [ 0, 90, 0 ],
	whole: {
		ground: - 7.7, high: 15, as: 227, cell: 2.6,
		bones: [
			[ null, [ 'pelvis' ], [ [ 5, - 34 ], [ 6, - 44 ] ] ], [ 'pelvis', [ 'loin', 'back', 'chest' ], [ [ 5, - 34 ], [ 4.5, - 19 ], [ 4.5, - 4 ], [ 5.5, 10 ] ] ], [ 'chest', [ 'neck1', 'neck2', 'neck3' ], [ [ 5.5, 10 ], [ 8, 36 ] ] ], [ 'neck3', [ 'head' ], [ [ 9, 37 ], [ 10.2, 53 ] ] ], [ 'head', [ 'jaw' ], [ [ 7, 38 ], [ 1.6, 51 ] ] ],
			[ 'pelvis', Array.from( { length: 10 }, ( _, k ) => `tail${ k + 1 }` ), [ [ 6, - 44 ], [ 3.6, - 100 ], [ - 1, - 160 ], [ - 5.5, - 227 ] ] ],
			[ 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ], [ [ 5, 4, - 38 ], [ 16, 4, - 36 ], [ 20, - 4.5, - 44 ], [ 23, - 6.5, - 42 ], [ 27, - 7.2, - 36 ] ] ],
			[ 'chest', [ 'humerus', 'radius', 'hand', 'fingers' ], [ [ 6, 4, 14 ], [ 18, 2.6, 10.5 ], [ 20.5, - 4, 11.5 ], [ 23, - 6.2, 15 ], [ 27, - 7.2, 19 ] ] ],
		],
		eye: { at: [ 4.6, 11.4, 43.6 ], r: 1.25, long: 1.1, open: 0.8, proud: 0.3 },
		fine: [ { at: [ 0, 8, 44 ], reach: 11, cell: 2.6 }, { at: [ 24, - 6, 15 ], reach: 8, cell: 3 }, { at: [ 24, - 6, - 41 ], reach: 9, cell: 3 } ],
		bare: { mouth: [ { at: [ 0, 5.6, 43 ], r: [ 3.4, 3.4, 5 ] } ] },
		marks: { nose: [ 10, 54 ], chin: [ 1, 52 ], corner: [ 4.5, 6.5, 39 ], head: [ 11, 40 ], tail: [ - 5.6, - 227 ] },
	},
};
