// The monitor lizard: a sculpted one, straight, its mouth open.
/** A claw out of a toe: from within it over its tip and on, bowed down. */
const claw = ( bone, [ a, b, c ], [ x, y, z ] ) => { const go = ( t, up ) => [ a + ( x - a ) * t, b + ( y - b ) * t + up, c + ( z - c ) * t ]; return { bone, path: [ go( 0.2, 0.1 ), go( 0.8, 0.34 ), go( 1.35, 0.42 ), go( 1.75, 0 ) ], r: [ 0.52, 0.5, 0.34, 0.05 ] }; };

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
		claws: [
			...[ [ [ 27.68, - 6.93, 19.11 ], [ 29.39, - 7.3, 19.45 ] ], [ [ 27.2, - 6.79, 19.4 ], [ 27.63, - 7.1, 21.15 ] ], [ [ 23.8, - 6.56, 20.71 ], [ 24.57, - 7, 22.63 ] ], [ [ 27.28, - 7, 16.45 ], [ 28.88, - 7.4, 16.39 ] ], [ [ 20.2, - 6.72, 19.3 ], [ 20.01, - 7.1, 21.35 ] ] ].map( ( v ) => claw( 'fingers', ...v ) ),
			...[ [ [ 28.82, - 6.51, - 39 ], [ 30.68, - 7.2, - 38.7 ] ], [ [ 29.3, - 6.77, - 42.61 ], [ 31.24, - 7.4, - 42.61 ] ], [ [ 24.35, - 6.26, - 35.7 ], [ 26, - 6.7, - 34.25 ] ], [ [ 20.17, - 6.41, - 35.72 ], [ 20.98, - 6.9, - 33.75 ] ], [ [ 25.63, - 6.87, - 46.26 ], [ 27.65, - 7.2, - 46.79 ] ] ].map( ( v ) => claw( 'toes', ...v ) ),
		],
		marks: { nose: [ 10, 54 ], chin: [ 1, 52 ], corner: [ 4.5, 6.5, 39 ], head: [ 11, 40 ], tail: [ - 5.6, - 227 ] },
	},
};
