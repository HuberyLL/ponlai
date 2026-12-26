// The kinds of rock and of loose ground that the plans name: the accepted ones ( packages/island/ground/ ), and new ones made of their numbers.
import { GROUND as KINDS, LOOSE_GROUND } from '../../../packages/island/ground/index.ts';

const { cliff, limestone } = KINDS;

/** A surface in other colours: red, green and blue by so much. */
const stained = ( s, by ) => { const c = ( colour ) => colour.map( ( v, a ) => v * by[ a ] ), { skin } = s; return { ...s, skin: { ...skin, beds: skin.beds.map( c ), grime: { ...skin.grime, colour: c( skin.grime.colour ) }, coats: skin.coats.map( ( v ) => ( { ...v, colour: v.colour.map( c ) } ) ) } }; };
/** the beach's sand as a river has it, ground from the pale rock and stained by its clay, and as a desert does, stained by iron; and rock there */
const RIVER = [ 0.62, 0.6, 0.55 ], DESERT = [ 0.8, 0.66, 0.5 ], IRON = [ 1.2, 0.92, 0.7 ], dry = stained( LOOSE_GROUND.surfaces.find( ( s ) => s.name === 'dry-sand' ), DESERT );

const PALE = [ [ 0.31, 0.28, 0.22 ], [ 0.26, 0.235, 0.185 ], [ 0.35, 0.32, 0.255 ], [ 0.29, 0.24, 0.165 ] ];
/** what a level place of such rock gathers: earth, in patches with an edge */
const EARTH = { colour: [ [ 0.2, 0.155, 0.1 ], [ 0.135, 0.102, 0.064 ] ], share: 0.12, cover: 0.92, length: 0.55, sharp: 3, gather: [ 3, 0.4 ], up: 1.5, hollow: 0.8, roughness: 0.93 };

/** The walls of a pit in limestone: a cliff's columns in the pale rock of the forest, streaked by what the rain leaves. No slabs hang on them. */
const karst = {
	...cliff, name: 'karst', family: 'cliff',
	rock: { ...cliff.rock, slabs: undefined },
	skin: {
		...cliff.skin, beds: PALE,
		iron: { colour: [ 0.4, 0.26, 0.13 ], share: 0.22, length: 7 },
		grime: { colour: [ 0.1, 0.092, 0.066 ], most: 0.8 },
		coats: [
			{ colour: [ [ 0.27, 0.245, 0.185 ], [ 0.12, 0.11, 0.085 ] ], share: 0.42, cover: 0.85, length: 0.6, streak: 14, gather: [ 11, 0.7 ], up: - 0.3, hollow: 0.5, roughness: 0.8 },
			{ colour: [ [ 0.3, 0.29, 0.15 ], [ 0.17, 0.185, 0.08 ] ], share: 0.24, cover: 0.6, length: 1.1, streak: 2.4, gather: [ 9, 0.8 ], hollow: 0.3, up: 0.5, roughness: 0.9 },
			{ colour: [ [ 0.4, 0.375, 0.31 ], [ 0.44, 0.415, 0.35 ] ], share: 0.32, cover: 0.6, length: 0.8, streak: 8, gather: [ 8, 0.7 ], up: - 0.4, hollow: - 0.2, roughness: 0.82 },
			EARTH,
		],
		water: undefined,
	},
	grain: cliff.grain,
};

/** The same rock where water has worn it from inside: in one piece, without cracks, scooped out in small as the generator has scooped it out in large, its soft layers eaten back; stained black, streaked white from above, and clay on what looks up. */
const cavern = {
	name: 'cavern', family: 'cliff',
	rock: {
		mass: { dip: 0.04, toward: 0.9, joints: [ 0, 1.57 ], warp: [ [ 14, 0.8, 0.7 ], [ 4, 0.15, 0.14 ] ], cuts: [], trim: 0 },
		wear: { fresh: 0.03, worn: 0.1, share: 0.55, length: 4 },
		relief: {
			layers: { size: 0.55, depth: 0.16, length: 7 },
			dishes: [ { size: 0.62, deep: 0.055, worn: 0.9, patch: 5 }, { size: 0.17, deep: 0.014, worn: 0.8, patch: 1.7 } ],
			flutes: { width: 0.7, run: 7, deep: 0.05, length: 8 }, grain: { length: 2.2, high: 0.05, fall: 0.95, least: 0.02 },
		},
	},
	skin: {
		beds: [ [ 0.35, 0.3, 0.222 ], [ 0.295, 0.256, 0.19 ], [ 0.4, 0.352, 0.265 ], [ 0.33, 0.255, 0.165 ] ],
		band: 2.4, differ: 0, drift: [ 6, 0.24 ], mottle: [ [ 1.6, 0.14 ], [ 0.5, 0.14 ], [ 0.16, 0.12 ] ],
		iron: { colour: [ 0.34, 0.2, 0.09 ], share: 0.26, length: 4 },
		grime: { colour: [ 0.075, 0.064, 0.045 ], most: 0.8 }, edge: 0.18, top: 0,
		coats: [
			{ colour: [ [ 0.15, 0.13, 0.098 ], [ 0.06, 0.053, 0.042 ] ], share: 0.4, cover: 0.8, length: 0.8, streak: 3.5, gather: [ 9, 0.8 ], hollow: 0.3, roughness: 0.7 },
			{ colour: [ [ 0.47, 0.42, 0.325 ], [ 0.56, 0.52, 0.42 ] ], share: 0.26, cover: 0.75, length: 0.45, streak: 12, gather: [ 7, 0.9 ], hollow: - 0.2, roughness: 0.6 },
			{ colour: [ [ 0.27, 0.2, 0.125 ], [ 0.2, 0.145, 0.088 ] ], share: 0.22, cover: 0.85, length: 0.9, gather: [ 5, 0.5 ], up: 1.3, hollow: 0.5, roughness: 0.9 },
		],
		damp: [ 0.4, 1.6 ], roughness: [ 0.76, 0.32 ],
	},
	grain: cliff.grain,
};

/** A rock that stands in a desert: the cliff's, stained by iron, with sand on its ledges. Nothing grows on it, and no sea reaches it. */
const [ streaks, , bared ] = cliff.skin.coats, butte = {
	...cliff, name: 'butte', family: 'cliff',
	skin: { ...stained( { skin: { ...cliff.skin, coats: [ streaks, bared ] } }, IRON ).skin, water: undefined, moss: undefined },
};
butte.skin.coats.push( { ...EARTH, colour: [ dry.skin.beds[ 0 ], dry.skin.coats[ 0 ].colour[ 0 ] ], share: 0.2, length: 1.4 } );

/** What dripping water leaves: smooth, in one piece, ribbed down its length, and damp. */
const flowstone = {
	name: 'flowstone', family: 'flowstone',
	rock: {
		mass: { dip: 0, toward: 0, joints: [ 0, 1.57 ], warp: [], cuts: [], trim: 0 },
		wear: { fresh: 0.03, worn: 0.1, share: 0.8, length: 1 },
		// (all of it less deep than the thinnest tip is thick, or that would come apart)
		relief: { dishes: [ { size: 0.9, deep: 0.04, worn: 0.9 }, { size: 0.3, deep: 0.014, worn: 0.9 } ], flutes: { width: 0.22, run: 6, deep: 0.03, length: 4 }, grain: { length: 0.5, high: 0.008, fall: 0.95, least: 0.006 } },
	},
	skin: {
		beds: [ [ 0.5, 0.41, 0.285 ], [ 0.43, 0.33, 0.21 ], [ 0.56, 0.49, 0.37 ] ],
		band: 2, differ: 0, drift: [ 1.8, 0.2 ], mottle: [ [ 0.4, 0.12 ], [ 0.12, 0.1 ] ],
		iron: { colour: [ 0.42, 0.23, 0.1 ], share: 0.3, length: 2.4 },
		grime: { colour: [ 0.13, 0.105, 0.07 ], most: 0.75 }, edge: 0.15, top: 0.1,
		coats: [
			{ colour: [ [ 0.34, 0.275, 0.18 ], [ 0.22, 0.175, 0.11 ] ], share: 0.28, cover: 0.6, length: 0.12, streak: 16, gather: [ 2, 0.5 ], hollow: 0.5, roughness: 0.6 },
			{ colour: [ [ 0.64, 0.59, 0.48 ], [ 0.7, 0.66, 0.56 ] ], share: 0.3, cover: 0.6, length: 0.1, streak: 12, gather: [ 2, 0.5 ], hollow: - 0.4, roughness: 0.55 },
		],
		damp: [ 0.6, 0.8 ], roughness: [ 0.6, 0.25 ],
	},
	grain: KINDS[ 'stream-rock' ].grain,
};

/** A block come off such a wall. */
const block = { ...KINDS[ 'cliff-block' ], name: 'karst-block', skin: { ...KINDS[ 'cliff-block' ].skin, beds: PALE, grime: { colour: [ 0.1, 0.09, 0.062 ], most: 0.8 }, coats: [ { colour: [ [ 0.27, 0.245, 0.185 ], [ 0.14, 0.13, 0.1 ] ], share: 0.4, cover: 0.8, length: 0.2, streak: 2, hollow: 0.5, roughness: 0.85 }, EARTH ] } };

export const FACES = { cliff: { ...cliff, family: 'cliff' }, limestone: { ...limestone, family: 'limestone' }, karst, cavern, butte, flowstone };
export const GROUND = { ...KINDS, 'karst-block': block };


/** What lies on a cave's floor and in a pit: what the river has sorted, its sand, earth further off, and at the walls and where a roof has come down what fell. */
const cave = {
	...LOOSE_GROUND, foot: [ 0.8, 4.5 ], surfaces: LOOSE_GROUND.surfaces.map( ( s ) => /sand|sea-bed/.test( s.name ) ? stained( s, RIVER ) : s ),
	stones: [
		{ kind: 'karst-block', rock: 'cliff', lies: { foot: [ 0.16, 0.6 ] }, grown: [ 5, 2.2, 0.9, 0.35 ], each: 8, size: [ 6.5, 0.18 ], cover: 0.17, more: 4.3, gather: [ 9, 0.6 ], sunk: [ 0.25, 0.6 ], heaped: 0.8, trod: 0.1 },
		{ kind: 'limestone-rubble', rock: 'cliff', lies: { foot: [ 0.1, 0.55 ] }, grown: [ 0.45, 0.18, 0.06 ], each: 12, size: [ 0.6, 0.02 ], cover: 0.13, more: 4.7, gather: [ 1.6, 0.6 ], sunk: [ 0.25, 0.7 ], heaped: 0.7, trod: 0.2 },
		...LOOSE_GROUND.stones.filter( ( { kind } ) => ! /reef|shell|cliff-block|limestone-rubble/.test( kind ) ),
	],
};

/** Sand that the wind alone has in hand: nobody has walked on it, and it lies in ripples all over, but for the faces that it slides down. Those are no walls: where it lies more than `thick` metres deep it is the ground, however steep. */
const wind = 0.34, slid = { ...dry, name: 'slid-sand', lies: { steep: [ 0.42, 0.56 ] }, swell: [ [ 7, 0.08 ], [ 2.6, 0.02 ] ], relief: { grain: dry.relief.grain } };
const dunes = {
	...LOOSE_GROUND, holds: [ 1.2, 1.8 ], thick: 1.5, wind,
	surfaces: [ slid, { ...slid, name: 'dry-sand', lies: {}, relief: { ...slid.relief, ripples: { ...dry.relief.ripples, way: wind, wander: 0.5, patch: 6, share: 0.96 } } } ],
	stones: LOOSE_GROUND.stones.filter( ( { kind } ) => kind === 'cliff-block' ),
};

export const LOOSE = { island: LOOSE_GROUND, cave, dunes };
