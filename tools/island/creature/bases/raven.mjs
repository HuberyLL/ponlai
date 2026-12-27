// The raven: a sculpted bare skin, standing, its wings held out, its beak open. Its own units; x to its left, y up, z ahead.
// Its eye is a shallow pit: it is opened there, and round lids are drawn ( refine.mjs ). The long feathers it was sculpted with
// are not used; their places and lengths are, evened out ( `fans` ).
export default {
	file: 'scans/raven_model.glb', credit: '"Raven Model" by Lova Dahn ( CC BY 4.0 )', nodes: [ 'Object_8' ], scale: 1000,
	// the beak's two edges, from its tip to the mouth's corner
	ridges: {
		upper: [ [ 0, 220.2, 193.1 ], [ 2.6, 226.8, 183 ], [ 4.4, 232.2, 174 ], [ 6.3, 235.9, 165 ], [ 8.4, 239.5, 155 ], [ 13, 243, 144 ] ],
		lower: [ [ 0, 207.9, 184.1 ], [ 3.2, 214.7, 180 ], [ 4.6, 220.9, 174 ], [ 5.8, 228.4, 165 ], [ 8.2, 235.1, 155 ], [ 13, 243, 144 ] ],
	},
	inside: { at: [ 0, 243.9, 160 ], within: [ 'upper', 'lower' ] },
	hole: { at: [ 18.2, 254, 137 ], reach: 4.4 },
	joints: {
		tail: [ [ 0, 141, - 126 ], [ 0, 121, - 164 ] ], croup: [ 0, 178, - 62 ], loin: [ 0, 192, - 28 ], back: [ 0, 207, 8 ],
		nape: [ [ 0, 217, 48 ], [ 0, 232, 76 ], [ 0, 251, 103 ] ],
		nose: [ 0, 220, 193 ], jaw: [ 0, 242, 129 ], chin: [ 0, 208, 184 ], eye: [ 14.3, 253.7, 135.3 ], look: [ 24.7, 254.3, 138.9 ],
		wing: [ [ 48, 220, 33 ], [ 106, 213, - 13 ], [ 204, 212, 33 ], [ 272, 205, 40 ] ],
		hip: [ 34, 158, - 42 ], knee: [ 43, 118, - 16 ], heel: [ 39, 61, - 30 ], ball: [ 40, 10, - 3 ], toe: [ 41, 3, 47 ], spur: [ 39, 3, - 43 ],
	},
	neck: { withers: [ 0, 246, 30 ], breast: [ 0, 176, 90 ], poll: [ 0, 274, 88 ], throat: [ 0, 222, 122 ], taut: 0 },
	marks: { nose: [ '', 0, 220, 193 ], chin: [ '', 0, 208, 184 ], corner: [ '', 13, 243, 143 ], head: [ '', 0, 254, 130 ] },
	eye: { at: [ 14.3, 253.7, 135.3 ], ball: 6.3, lid: 6.7, out: [ 0.945, 0.05, 0.33 ], across: [ 0.33, 0, - 0.945 ], edge: [
		{ at: - 5.7, top: - 0.4, bottom: - 0.4 }, { at: - 4.5, top: 2.6, bottom: - 3 }, { at: - 2.2, top: 4.3, bottom: - 4.4 }, { at: 0, top: 4.8, bottom: - 4.9 }, { at: 2.3, top: 4.4, bottom: - 4.4 }, { at: 4.5, top: 2.8, bottom: - 2.8 }, { at: 5.7, top: 0.2, bottom: 0.2 },
	] },
	fans: [
		{ quill: 'primary', on: 'wing3', many: 10, root: [ [ 264, 206, 40 ], [ 234, 209, 32 ], [ 206, 210, 25 ] ], turn: [ [ 0, - 2 ], [ 0.33, 13 ], [ 0.66, 34 ], [ 1, 58 ] ], long: [ [ 0, 172 ], [ 0.14, 246 ], [ 0.33, 302 ], [ 0.6, 262 ], [ 1, 232 ] ], droop: [ [ 0, 5 ], [ 1, 6 ] ] },
		{ quill: 'secondary', on: 'wing2', many: 11, root: [ [ 198, 209, 21 ], [ 152, 209, - 2 ], [ 108, 208, - 20 ] ], turn: [ [ 0, 63 ], [ 0.5, 76 ], [ 1, 87 ] ], long: [ [ 0, 226 ], [ 0.5, 206 ], [ 1, 186 ] ], droop: [ [ 0, 6 ], [ 1, 9 ] ] },
		{ quill: 'tertial', on: 'wing1', many: 3, root: [ [ 98, 208, - 17 ], [ 70, 208, - 8 ] ], turn: [ [ 0, 88 ], [ 1, 92 ] ], long: [ [ 0, 172 ], [ 1, 140 ] ], droop: [ [ 0, 9 ], [ 1, 10 ] ] },
		{ quill: 'rectrix', on: 'tail1', many: 6, root: [ [ 21, 128, - 140 ], [ 12, 127, - 148 ], [ 3, 128, - 152 ] ], turn: [ [ 0, 66 ], [ 1, 88 ] ], long: [ [ 0, 176 ], [ 1, 192 ] ], droop: [ [ 0, 23 ], [ 1, 25 ] ] },
	],
	cell: 3.2,
	fine: [ { at: [ 18, 254, 137 ], reach: 10, cell: 0.45 }, { at: [ 0, 236, 165 ], reach: 34, cell: 1 }, { at: [ 0, 250, 125 ], reach: 40, cell: 1.6 }, { at: [ 40, 8, 2 ], reach: 52, cell: 1.1 } ],
	bare: {
		beak: [ { kind: 'loft', name: 'beak', sections: [ { at: [ 0, 241, 151 ], wide: 19, up: 24, down: 17 }, { at: [ 0, 232, 170 ], wide: 15, up: 20, down: 22 }, { at: [ 0, 222, 200 ], wide: 9, up: 14, down: 22 } ], base: true } ],
		leg: [ { kind: 'cord', name: 'leg', points: [ [ 39, 60, - 30 ], [ 40, 36, - 16 ], [ 40, 10, - 3 ] ], r: [ 12, 10, 13 ], base: true }, { kind: 'cord', name: 'toes', points: [ [ 40, 4, 58 ], [ 40, 6, 0 ], [ 40, 4, - 56 ] ], r: [ 40, 34, 26 ], base: true } ],
		claw: [
			...[ [ [ 40, 9, 38 ], [ 40, 7, 45 ], [ 40, 1, 48 ] ], [ [ 20, 8, 31 ], [ 17, 6, 37 ], [ 16, 1, 39 ] ], [ [ 62, 8, 31 ], [ 65, 6, 36 ], [ 66, 1, 39 ] ], [ [ 39, 9, - 33 ], [ 39, 8, - 39 ], [ 39, 1, - 43 ] ] ].map( ( points, k ) => ( { kind: 'cord', name: `claw${ k }`, points, r: [ 3.4, 3.4, 3 ], base: true } ) ),
		],
	},
	soft: { beak: 2.4, leg: 2.4, claw: 0.5 },
};
