// The pond turtle: a scan of a real one, its neck stretched out and its head turned a little on it. Its shell, its body and its left
// legs are unrolled each on their own; the body is not told where it lies in the shell. Shell and legs are taken smooth: plates and
// scales are grown on them.
const BOTH = [ 1, - 1 ];

export default {
	file: 'thin/turtle.mesh', credit: '"クサガメ Reeve\'s Pond Turtle" ( Mauremys reevesii ) by ffish.asia / floraZia.com, CC0 1.0', turn: [ 0, 90, 0 ],
	head: true, // ( its mouth gapes: its head is the scan's own, animal.mjs )
	sleeves: {
		turtle: {
			sort: 'body', side: 'left', thick: 1.72, plain: [ [ 'breast', 'vent' ] ], ups: { snout: [ 0.17, 0.98, 0 ], gape: [ 0.17, 0.98, 0 ], nape: [ 0.1, 0.99, 0 ], breast: [ 0, 1, 0 ] },
			knots: { snout: [ 0.21, - 0.02, 6.36 ], eye: [ 0.2, 0, 6.2 ], gape: [ 0.19, 0.03, 5.9 ], nape: [ 0.15, 0.14, 4.95 ], breast: [ 0, 0.08, 3.4 ], waist: [ 0, 0.3, 0 ], vent: [ 0.05, - 0.1, - 3.9 ], tip: [ 0.3, - 0.68, - 4.95 ] },
			reach: { snout: 0.45, eye: 0.55, gape: 0.66, nape: 0.75, breast: 0.75, waist: 0.8, vent: 0.45, tip: 0.2 },
			eye: { at: [ 0.5, 0.14, 6.24 ], r: 0.12 },
			without: [ { at: [ 0.51, 0.14, 6.21 ], r: 0.14, over: true }, { at: [ - 0.12, 0.24, 6.2 ], r: 0.17, over: true }, { at: [ 0.2, - 0.19, 6.13 ], r: [ 0.6, 0.12, 0.42 ], over: true }, { at: [ - 0.25, - 0.08, 6.05 ], r: [ 0.14, 0.14, 0.17 ], over: true }, { at: [ 0, 0.3, 0 ], r: 3.18, over: true }, { at: [ 0, 0.3, - 2.2 ], r: 1.9, over: true } ],
		},
		'turtle-shell': {
			sort: 'shell', side: 'left', plain: [ [ 'front', 'back' ] ],
			knots: { front: [ 0, 0.42, 1.9 ], middle: [ 0, 0.45, 0 ], back: [ 0, 0.3, - 2.5 ] }, reach: { front: 2.45, middle: 2.5, back: 2.5 },
			// ( between the shell's rim and its floor: the neck, the legs, the tail and the skin round them )
			without: [
				{ at: [ 0, 0.05, 3 ], r: [ 0.75, 0.5, 1 ], over: true }, { at: [ 0.05, 0.1, 4.7 ], r: [ 0.9, 0.9, 1.6 ], over: true }, { at: [ 0, 0.3, 3.62 ], r: [ 0.8, 0.5, 0.42 ], over: true }, { at: [ 0, - 0.1, - 3.9 ], r: [ 0.7, 0.36, 0.7 ], over: true }, { at: [ 0.2, - 0.5, - 4.7 ], r: 0.6, over: true },
				...BOTH.flatMap( ( s ) => [ [ 0.9, - 0.1, 2.8, 0.6, 0.42, 0.8 ], [ 1.5, - 0.22, 2.4, 0.6, 0.32, 0.8 ], [ 2.1, - 0.37, 2, 0.5, 0.3, 0.6 ], [ 2.8, - 0.9, 1.9, 0.6, 0.6, 0.6 ], [ 0.9, - 0.15, - 3.4, 0.7, 0.36, 0.8 ], [ 1.6, - 0.25, - 2.8, 0.6, 0.32, 0.8 ], [ 2.1, - 0.37, - 2.6, 0.5, 0.35, 0.9 ], [ 2.9, - 0.75, - 2.6, 0.6, 0.6, 0.8 ], [ 2.6, - 0.8, - 3.6, 0.7, 0.7, 0.7 ] ].map( ( [ x, y, z, ...r ] ) => ( { at: [ x * s, y, z ], r, over: true } ) ) ),
			],
		},
		'turtle-fore': { sort: 'limb', side: 'left', plain: [ [ 'root', 'end' ] ], up: [ 0, 0, 1 ], knots: { root: [ 1.7, - 0.2, 2.05 ], knee: [ 2.4, - 0.68, 1.97 ], heel: [ 2.95, - 1.1, 1.85 ], ball: [ 3.15, - 1.33, 1.8 ], end: [ 3.26, - 1.47, 1.76 ] }, reach: { root: 0.42, knee: 0.5, heel: 0.55, ball: 0.55, end: 0.42 }, stray: 0.12, without: [ { at: [ 0, 0.3, 0 ], r: [ 2.25, 1.8, 3.4 ], over: true }, { at: [ 3.35, - 1.98, 1.7 ], r: [ 0.7, 0.36, 0.9 ], over: true } ] },
		'turtle-hind': { sort: 'limb', side: 'left', plain: [ [ 'root', 'end' ] ], up: [ 0, 0, 1 ], knots: { root: [ 1.65, - 0.3, - 2.7 ], knee: [ 2.45, - 0.62, - 2.5 ], heel: [ 3, - 1.1, - 2.42 ], ball: [ 3.18, - 1.32, - 2.4 ], end: [ 3.28, - 1.46, - 2.38 ] }, reach: { root: 0.4, knee: 0.5, heel: 0.62, ball: 0.72, end: 0.6 }, stray: 0.12, without: [ { at: [ 0, 0.3, 0 ], r: [ 2.3, 1.8, 3.9 ], over: true }, { at: [ 3.3, - 1.98, - 2.4 ], r: [ 0.8, 0.38, 1.1 ], over: true } ] },
	},
};
