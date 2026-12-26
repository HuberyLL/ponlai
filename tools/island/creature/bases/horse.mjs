// The horse: a sculpted bare skin, standing, its mouth shut, its dock straight behind it. Its own units, about a millimetre; x to
// its left, y up, z ahead. Its eyes are small holes, which an animal's own lids are drawn over ( refine.mjs ); its hooves are the skin's.
export default {
	file: 'scans/equine_model.glb', credit: '"Equine Model" by Lova Dahn ( CC BY 4.0 )', nodes: [ 'Object_3', 'Object_4' ], scale: 1000, near: 0.5,
	// the lips' edges, from the middle to the corner, each a little out from where they touch, and a place in the mouth between them ( it is shut )
	ridges: {
		upperLip: [ [ 0, 1388.5, 1152 ], [ 8, 1389, 1150 ], [ 22, 1395, 1148 ], [ 31, 1401, 1142 ], [ 31, 1413, 1134 ], [ 31, 1420, 1122 ], [ 32, 1431, 1116 ] ],
		lowerLip: [ [ 0, 1384, 1146 ], [ 16, 1383, 1145 ], [ 27, 1390, 1143 ], [ 31, 1395, 1141 ], [ 31, 1416, 1129 ], [ 31, 1421, 1125 ], [ 32, 1431, 1116 ] ],
	},
	inside: { at: [ 4, 1399, 1118 ], within: [ 'upperLip', 'lowerLip' ] },
	// ( a slit in the crest before the withers )
	sew: { at: [ 4, 1458, 412 ], reach: 9 },
	joints: {
		tail: [ [ 0, 1273, - 680 ], [ 0, 1280, - 880 ], [ 0, 1284, - 1090 ] ], croup: [ 0, 1300, - 440 ], loin: [ 0, 1300, - 230 ], back: [ 0, 1262, 190 ],
		nape: [ [ 0, 1225, 520 ], [ 0, 1450, 690 ], [ 0, 1665, 860 ] ],
		nose: [ 0, 1455, 1190 ], jaw: [ 0, 1610, 915 ], chin: [ 0, 1378, 1130 ], ear: [ 46, 1742, 943 ], earTip: [ 62, 1850, 990 ], eye: [ 62.5, 1650.5, 1018.5 ], look: [ 80.8, 1651.6, 1030.6 ],
		blade: [ 70, 1350, 330 ], shoulder: [ 150, 1060, 540 ], elbow: [ 130, 870, 390 ], wrist: [ 98, 435, 430 ], knuckle: [ 100, 153, 440 ], finger: [ 104, 14, 540 ],
		hip: [ 120, 1180, - 530 ], knee: [ 160, 900, - 385 ], hock: [ 150, 515, - 680 ], ball: [ 140, 153, - 668 ], toe: [ 145, 14, - 570 ],
	},
	neck: { withers: [ 0, 1400, 330 ], breast: [ 0, 1050, 610 ], poll: [ 0, 1772, 890 ], throat: [ 0, 1500, 850 ] },
	marks: { nose: [ '', 0, 1455, 1190 ], chin: [ '', 0, 1378, 1130 ], corner: [ '', 32, 1431, 1116 ], head: [ '', 0, 1640, 1010 ] },
	eye: { at: [ 62.5, 1650.5, 1018.5 ], ball: 19.6, lid: 20.8, out: [ 0.83, 0.05, 0.55 ], across: [ 0.55, 0.03, - 0.83 ], edge: [
		{ at: - 17, top: - 3, bottom: - 3 }, { at: - 12, top: 4.5, bottom: - 8.5 }, { at: - 5, top: 9.5, bottom: - 10 }, { at: 1, top: 10.6, bottom: - 9.6 }, { at: 7, top: 9.2, bottom: - 7.6 }, { at: 12, top: 6, bottom: - 4.4 }, { at: 16.5, top: 0.5, bottom: 0.5 },
	] },
	// ( its hooves are taken as they are, feet.mjs )
	hooves: true,
	places: {
		nose: [ [ 0, 1476, 1180 ], [ 0, 1440, 1187 ], [ 0, 1411, 1182 ], [ 45, 1448, 1160 ] ], nostril: [ [ 23, 1441, 1188 ], [ 29, 1459, 1178.3 ], [ 40, 1445, 1170.3 ], [ 25, 1421, 1174.5 ] ],
		ear: [ [ 42.7, 1766.4, 965.3 ], [ 43.1, 1804.5, 980.7 ], [ 64.9, 1856.5, 994.7 ], [ 89, 1809.6, 970.5 ], [ 56.1, 1743, 943.4 ] ],
	},
	cell: 9,
	fine: [ { at: [ 64, 1650, 1020 ], reach: 32, cell: 1.2 }, { at: [ 0, 1430, 1150 ], reach: 74, cell: 2.2 }, { at: [ 0, 1590, 1000 ], reach: 190, cell: 5 }, { at: [ 55, 1795, 965 ], reach: 70, cell: 2.6 }, { at: [ 102, 40, 500 ], reach: 90, cell: 3.6 }, { at: [ 145, 40, - 610 ], reach: 90, cell: 3.6 } ],
	bare: {
		nose: [ { kind: 'ball', name: 'nose', at: [ 0, 1416, 1184 ], r: [ 30, 34, 18 ], base: true } ],
		hoof: [ { kind: 'ball', name: 'fore', at: [ 104, 0, 505 ], r: [ 74, 62, 82 ], base: true }, { kind: 'ball', name: 'hind', at: [ 145, 0, - 606 ], r: [ 74, 62, 82 ], base: true } ],
	},
	soft: { hoof: 3.4, nose: 12 },
};
