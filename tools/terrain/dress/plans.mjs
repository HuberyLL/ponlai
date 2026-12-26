// Stretches of recipes' lands to lay the accepted surfaces on, and from where to look at them: dress.mjs <name>.
//
// A plan says which recipe, and what each part of it is made of ( kinds.mjs ): `face` its walls, `hollow` those of its
// hollows, `fills` what its processes have put into the air, `loose` what lies on it, and `fallen` which stones lie
// where a roof has come down. `worn` names the processes of the recipe's last level that its shape is asked with; what
// the others do there the kinds do better. How finely anything is grown follows from how far it is from the nearest
// camera; `sizes` is how many sizes of box there are at most, where little of a picture is far off: then that is grown
// finer than its distance asks for, so that no border shows across a far wall and a strip of rock a few metres wide at
// a pit's rim is not lost. `map` is how far apart the heights are, metres, that loose ground is laid by: as near to each
// other as the cameras can tell. `reach` is how far round the cameras the land is made; `lit` how far from one the
// light is worked out, and `probes` how far apart it is.
const karst = { recipe: 'caves', face: 'karst', hollow: 'cavern', worn: [ 'dissolve' ], fills: 'flowstone', loose: 'cave', fallen: [ 'karst-block', 'limestone-rubble' ], storeys: [ 'roofed', 'sky' ], map: 0.5 };

export const PLANS = {
	cave: {
		...karst, reach: 420, lit: 340, probes: 5, sizes: 5,
		views: [
			{ name: 'inside', eye: [ - 1085, 122, - 2052 ], target: [ - 1100, 150, - 1960 ], fov: 50 },
			{ name: 'bridge', eye: [ - 1172, 138, - 1850 ], target: [ - 1112, 146, - 1985 ], fov: 50 },
		],
	},
	pits: {
		...karst, reach: 420, lit: 340, probes: 5, sizes: 5,
		views: [ { name: 'above', eye: [ - 985, 318, - 2205 ], target: [ - 1095, 190, - 2070 ], fov: 45 } ],
	},
	dunes: {
		recipe: 'dunes', face: 'butte', worn: [], loose: 'dunes', storeys: [ 'sky' ], map: 1, reach: 4000, lit: 1500, probes: 24, sizes: 7,
		views: [
			{ name: 'wide', eye: [ 1020, 140, - 960 ], target: [ 700, 45, - 60 ], fov: 42 },
			{ name: 'over', eye: [ 1500, 420, - 1500 ], target: [ 250, 20, 150 ], fov: 42 },
		],
	},
};
