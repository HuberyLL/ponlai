// The horned beetle: a scan of a real one, on its legs. The numbered cube that lay beside it is left out.
const leg = ( name, on, places ) => [ on, [ 1, 2, 3, 4 ].map( ( k ) => `${ name }${ k }` ), places ];
export default {
	file: 'thin/rhino-beetle.mesh', credit: '"カブトムシ Japanese Rhinoceros Beetle" ( Trypoxylus dichotomus ) by ffish.asia / floraZia.com, CC0 1.0', turn: [ 0, 90, 0 ],
	whole: {
		ground: - 0.0168, high: 0.0105, as: 200, cell: 1.5, keep: [ [ - 0.026, - 0.02, - 0.04 ], [ 0.026, 0.03, 0.045 ] ], thick: 0.03,
		bones: [
			[ null, [ 'pelvis' ], [ [ 0.002, - 0.003 ], [ 0, - 0.025 ] ] ], [ 'pelvis', [ 'chest' ], [ [ 0.003, 0.0025 ], [ 0.006, 0.016 ] ] ], [ 'chest', [ 'head' ], [ [ 0.004, 0.0175 ], [ 0.007, 0.0255 ] ] ],
			leg( 'front', 'chest', [ [ 0.006, - 0.002, 0.008 ], [ 0.0175, - 0.0005, 0.0085 ], [ 0.0205, - 0.0095, 0.0175 ], [ 0.0205, - 0.0145, 0.024 ], [ 0.021, - 0.0165, 0.026 ] ] ),
			leg( 'second', 'pelvis', [ [ 0.007, - 0.004, - 0.001 ], [ 0.015, - 0.002, - 0.001 ], [ 0.0225, - 0.0115, - 0.0075 ], [ 0.0222, - 0.014, - 0.0125 ], [ 0.0225, - 0.0165, - 0.0145 ] ] ),
			leg( 'hind', 'pelvis', [ [ 0.007, - 0.004, - 0.01 ], [ 0.0165, - 0.002, - 0.0135 ], [ 0.0155, - 0.011, - 0.0235 ], [ 0.0135, - 0.014, - 0.032 ], [ 0.0135, - 0.0165, - 0.035 ] ] ),
		],
		fine: [ { at: [ 0, 0.006, 0.022 ], reach: 0.02, cell: 2.4 }, { at: [ 0.018, - 0.008, 0 ], reach: 0.034, cell: 2.4 }, { at: [ 0, 0.004, 0 ], reach: 0.03, cell: 3 } ],
		marks: { nose: [ 0.004, 0.0265 ], chin: [ 0, 0.025 ], corner: [ 0.003, 0, 0.024 ], head: [ 0.008, 0.021 ], tail: [ - 0.003, - 0.0272 ] },
	},
};
