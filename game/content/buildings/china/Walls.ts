// The parts of whoever builds with earth and lime: earth rammed between boards, mud on a woven lath, and
// the walls that are limed white, washed red or washed yellow.
//
// Courses of rammed earth are 60 to 120 mm high and the rammer's prints 40 to 60 mm broad, as dug up at the
// city walls of Chang'an.
import type { MasonryBlock as Block, Cane, Carved, PlasterCoat as Coat, Colour, PartMaterial } from '../../../../packages/render/building.ts';
import { disc, growCoat } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, bedded, block, carved, jog, laidInCourses, lying, spot, standing, timber, woven } from '../Laying.ts';
import { WASH, coatedWall, washed } from '../Making.ts';
import { BRICKS } from './Bricks.ts';
import { WOODS } from './Woods.ts';

const { mudBrick, lime, mortar, greyBrick } = COMMON;
type Mineral = Extract<PartMaterial, { kind: 'mineral' }>;
const plain = COMMON.materials.lime as Mineral, bark = COMMON.materials.cane as Extract<PartMaterial, { kind: 'rind' }>;

const MATERIALS: Record<string, PartMaterial> = {
	clay: COMMON.materials.clay, rubbed: BRICKS.materials.rubbed, lime: plain, timber: WOODS.materials.pine, timberEnd: WOODS.materials.pineEnd,
	// loess is all dust: it takes no moss where it is dry
	earth: { ...COMMON.materials.earth as Mineral, weathering: { ...( COMMON.materials.earth as Mineral ).weathering, grime: { colour: [ 0.13, 0.1, 0.07 ], open: 0.12, low: 0.45 }, moss: 0.4 } },
	wash: WASH,
	// rods with their bark on, cut in the hedge
	rod: { ...bark, gloss: 0.72, shine: 0.3, ages: [ [ 0.42, 0.31, 0.19 ], [ 0.31, 0.215, 0.13 ], [ 0.215, 0.15, 0.1 ], [ 0.15, 0.108, 0.076 ], [ 0.095, 0.07, 0.052 ], [ 0.03, 0.022, 0.018 ] ] },
};

const LOESS: readonly Colour[] = [ [ 0.42, 0.31, 0.2 ], [ 0.36, 0.262, 0.165 ], [ 0.465, 0.355, 0.238 ], [ 0.38, 0.272, 0.168 ] ];
/** One course of a rammed wall: beaten hard and smooth at its top, loose and crumbling at its foot, with the pebbles that were in the ground. */
const COURSE: Carved = {
	...mudBrick, straw: undefined, form: { kind: 'box', size: [ 1.62, 0.1, 0.2 ] }, edge: 0.0025, wears: 0.09, warped: { length: 0.16, high: 0.0032 }, chips: { per: 9, deep: [ 0.004, 0.022 ], long: [ 2.4, 7 ] },
	face: { grain: { length: 0.08, high: 0.0036, fall: 0.62, least: 0.002 }, dishes: [ { size: 0.03, deep: 0.004, worn: 1, patch: 0.3 } ], pits: [ { every: 0.016, radius: [ 0.0009, 0.0046 ], deep: 0.7, share: 0.35, crowd: 0.08 } ] },
	marks: [ { kind: 'drawn', on: [ 'sides' ], apart: 0.011, long: 0.4, high: 0.0011, grit: { per: 14, long: 0.12, deep: 0.0024 } } ], cracks: { size: 0.13, wide: 0.0028, deep: 0.009, share: 0.34 }, grit: { every: 0.013, size: 0.0085, colour: [ 0.36, 0.31, 0.25 ], share: 0.16 },
	skin: { ...mudBrick.skin, beds: LOESS, differ: 0.3, drift: [ 0.16, 0.18 ], coats: [ { colour: [ [ 0.52, 0.42, 0.3 ], [ 0.57, 0.48, 0.36 ] ], share: 0.24, cover: 0.45, length: 0.1, roughness: 0.96 }, { colour: [ [ 0.26, 0.18, 0.11 ], [ 0.2, 0.14, 0.09 ] ], share: 0.18, cover: 0.45, length: 0.12, hollow: 0.6, roughness: 0.95 } ] }, fresh: { colour: [ 0.4, 0.26, 0.14 ], share: 0.35 }, fine: 0.0024,
};
/** a hole where one of the poles went through that held the boards, about 80 mm broad */
const HOLED: Carved = { ...COURSE, carved: [ { on: 'front', of: [ - 0.5, 0.42 ].map( ( x ) => disc( x, 0.004, 0.036, { high: 0.13, cut: true, swell: 'flat', over: 0.006 } ) ) } ] };
/** the course that lies open on top, every blow of the rammer in it */
const BEATEN: Carved = { ...COURSE, carved: [ { on: 'top', of: Array.from( { length: 5 }, ( _, j ) => j ).flatMap( ( j ) => Array.from( { length: 30 }, ( _, i ) => disc( ( i - 14.5 ) * 0.054 + 0.027 * ( j % 2 ) + 0.006 * Math.sin( 7 * i + 3 * j ), ( j - 2 ) * 0.045 + 0.005 * Math.cos( 5 * i + j ), 0.025 + 0.002 * Math.sin( 3 * i + 5 * j ), { high: 0.011, cut: true, swell: 'dish', over: 0.02 } ) ) ) } ] };

/** Mud and chopped straw as thick as two fingers, thrown on a woven lath and smoothed; a thin wash of lime over it. */
const DAUB: Coat = {
	...lime, surface: 'earth', thick: 0.03, waves: { length: 0.17, high: 0.011 }, off: { piece: 0.075, share: 0.2, length: 0.34, ragged: 0.006 }, skim: { thick: 0.0005, back: 0.01, share: 0 }, edge: 0.0035,
	face: { grain: { length: 0.07, high: 0.0017, fall: 0.7, least: 0.002 }, pits: [ { every: 0.018, radius: [ 0.0009, 0.004 ], deep: 0.7, share: 0.3, crowd: 0.09 } ] }, torn: mudBrick.torn, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.08, long: 0.24, high: 0.0016, lines: { apart: 0.007, deep: 0.0009 } } ],
	cracks: { size: 0.15, wide: 0.0019, deep: 0.005, share: 0.36, even: 0.08 }, straw: { per: 9500, long: [ 0.008, 0.05 ], wide: [ 0.0012, 0.0038 ], colours: [ [ 0.62, 0.5, 0.3 ], [ 0.7, 0.59, 0.38 ], [ 0.52, 0.4, 0.22 ] ] }, skin: { ...mudBrick.skin, beds: [ [ 0.4, 0.275, 0.17 ], [ 0.35, 0.235, 0.145 ], [ 0.45, 0.32, 0.205 ] ] }, fresh: { colour: [ 0.34, 0.225, 0.135 ], share: 0.4 }, fine: 0.0015,
	layers: [ { thick: 0.0016, levels: 0.45, off: { share: 0.36, flake: 0.03, length: 0.3, ragged: 0.7, rubbed: 0.3 }, skin: { ...lime.skin, coats: [ { colour: [ [ 0.56, 0.47, 0.35 ], [ 0.47, 0.38, 0.27 ] ], share: 0.3, cover: 0.55, length: 0.16, roughness: 0.94 } ] } } ],
};
const ROD: Cane = { ...COMMON.cane, surface: 'rod', oval: 0.06, skin: { share: 0.85, long: 0.2, wide: 0.012, thick: 0.0004 }, wood: [ 0.05, 0.25 ], bark: [ 0.4, 0.85 ] };

/** The white walls of the south: under the coping the rain has drawn black tongues down them, and damp climbs from the foot. */
const WHITE: Coat = {
	...lime, thick: 0.012, waves: { length: 0.3, high: 0.004 }, off: { piece: 0.06, share: 0.12, length: 0.35, ragged: 0.0034 }, skim: { thick: 0.0014, back: 0.03, share: 0.22 }, cracks: { size: 0.24, wide: 0.0009, deep: 0.002, share: 0.22 },
	skin: { ...lime.skin, beds: [ [ 0.8, 0.79, 0.75 ], [ 0.76, 0.75, 0.705 ], [ 0.83, 0.82, 0.785 ] ], coats: [
		{ colour: [ [ 0.5, 0.49, 0.44 ], [ 0.38, 0.375, 0.34 ] ], share: 0.3, cover: 0.5, length: 0.3, streak: 3, roughness: 0.94 }, { colour: [ [ 0.24, 0.24, 0.215 ], [ 0.09, 0.09, 0.08 ] ], share: 0.42, cover: 0.85, length: 0.05, streak: 7, sharp: 1.3, gather: [ 0.3, 0.6 ], from: [ 0.35, 1.08 ], roughness: 0.95 },
		{ colour: [ [ 0.16, 0.16, 0.145 ], [ 0.06, 0.06, 0.055 ] ], share: 0.6, cover: 0.8, length: 0.05, streak: 1.6, sharp: 1.6, from: [ 0.84, 1.06 ], roughness: 0.95 }, { colour: [ [ 0.36, 0.35, 0.28 ], [ 0.2, 0.205, 0.15 ] ], share: 0.5, cover: 0.75, length: 0.09, sharp: 1.5, to: [ 0.02, 0.34 ], roughness: 0.94 },
	] },
	fresh: { colour: [ 0.42, 0.4, 0.35 ], share: 1 }, fine: 0.0013,
};

const RED = washed( [ [ 0.31, 0.056, 0.036 ], [ 0.275, 0.047, 0.031 ], [ 0.345, 0.07, 0.045 ] ], [ [ 0.42, 0.16, 0.115 ], [ 0.47, 0.21, 0.155 ] ], { pale: [ [ 0.46, 0.15, 0.105 ], [ 0.53, 0.225, 0.17 ] ], dark: [ [ 0.2, 0.045, 0.034 ], [ 0.13, 0.04, 0.032 ] ], gone: 0.1 } );
const YELLOW = washed( [ [ 0.7, 0.36, 0.07 ], [ 0.66, 0.325, 0.058 ], [ 0.74, 0.4, 0.09 ] ], [ [ 0.72, 0.62, 0.45 ], [ 0.64, 0.52, 0.34 ] ], { pale: [ [ 0.75, 0.47, 0.155 ], [ 0.77, 0.54, 0.24 ] ], dark: [ [ 0.42, 0.22, 0.06 ], [ 0.22, 0.14, 0.06 ] ], gone: 0.17 } );

/** Lime, sand and clay beaten together with rice water until it stops giving way: a floor harder than brick. */
const FLOOR: Block = {
	...mortar, size: [ 1.5, 0.06, 1.3 ], face: { grain: { length: 0.16, high: 0.0012, fall: 0.7, least: 0.002 }, dishes: [ { size: 0.09, deep: 0.0011, worn: 1 } ], pits: [ { every: 0.02, radius: [ 0.0006, 0.003 ], deep: 0.7, share: 0.25, crowd: 0.09 } ] }, cracks: { size: 0.42, wide: 0.0016, deep: 0.004, share: 0.5 }, grit: { every: 0.0085, size: 0.0046, colour: [ 0.33, 0.29, 0.245 ], share: 0.42 },
	skin: { ...mortar.skin, beds: [ [ 0.44, 0.33, 0.235 ], [ 0.38, 0.28, 0.195 ], [ 0.5, 0.39, 0.285 ] ], drift: [ 0.2, 0.2 ], coats: [ { colour: [ [ 0.26, 0.195, 0.14 ], [ 0.2, 0.15, 0.11 ] ], share: 0.35, cover: 0.55, length: 0.22, roughness: 0.7 }, { colour: [ [ 0.6, 0.55, 0.47 ], [ 0.68, 0.64, 0.56 ] ], share: 0.16, cover: 0.55, length: 0.05, sharp: 2, roughness: 0.92 } ], roughness: [ 0.76, 0.25 ] }, fine: 0.0022,
};

export const WALLS = { materials: MATERIALS, course: COURSE, holed: HOLED, beaten: BEATEN, daub: DAUB, rod: ROD, white: WHITE, red: RED, yellow: YELLOW, floor: FLOOR, brick: { ...greyBrick, size: [ 0.255, 0.048, 0.125 ] } as Block, mortar: { ...mortar, size: [ 1, 1, 0.07 ] } as Block, fitted: BRICKS.fitted, slurry: BRICKS.slurry, post: { ...COMMON.beam, size: [ 1.05, 0.11, 0.1 ] } as typeof COMMON.beam };

type Numbers = typeof WALLS;

export const WALL_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	rammed: ( build, { course, holed, beaten }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.04 }, seed ), high = 0.0965;
		for ( let k = 0; k < 9; k ++ ) s.place( k === 3 || k === 7 ? carved( s, 'holed course', holed, 2 ) : k === 8 ? carved( s, 'beaten course', beaten, 1 ) : carved( s, 'course', course, 6 ), [ jog( s, 0.02 ), ( k + 0.5 ) * high, - 0.1 + jog( s, 0.0028 ) - 0.007 * k ], [ s.rng() < 0.5 || k === 8 ? 1 : - 1, 0, 0 ], Y, { older: jog( s, 0.12 ) } );

	},
	daub: ( build, { daub, rod, post }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.05 }, seed ), wide = 1.24, high = 0.96;
		for ( const e of [ - 1, 1 ] ) s.place( timber( s, 'post', post, 2 ), [ e * ( wide / 2 + 0.045 ), 0.525, - 0.02 ], Y, [ 0, 0, 1 ] );
		woven( s, standing( [ 0, 0.02, - 0.036 ] ), rod, { wide: wide - 0.03, high: 1, apart: 0.2, stake: 0.014, rod: [ 0.0055, 0.0095 ] } );
		s.place( s.kind( 'daub', [], 1000, ( mesh, own ) => growCoat( mesh, daub, wide, high, own, ( x, z ) => 0.75 * Math.max( 0, 0.8 * x - 0.5 * z - 0.18 ) - 0.16 ) ), [ 0, 0.02 + high / 2, - 0.014 ], X, [ 0, 0, 1 ] );

	},
	whitewall: ( build, n, seed ) => coatedWall( build.structure( { age: 0.6, damp: 0.16 }, seed ), n, n.white, 1.5, 1.1, 0, ( x, z ) => 0.8 * Math.max( 0, 0.45 * x + 0.9 * z - 0.24 ) - 0.12 ),
	// red above, fitted brick at its foot
	redwall: ( build, n, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0.05 }, seed ), foot = 0.252, p = standing( [ 0, 0, 0.022 ] );
		bedded( s, p, n.slurry, 1.5, foot, 0.005 );
		laidInCourses( s, p, 'fitted brick', n.fitted, { wide: 1.5, high: foot, joint: 0.0012, loose: [ 0.0002, 0.0002, 0.001 ], variants: 18, older: 0.2 } );
		coatedWall( s, n, n.red, 1.5, 0.85, foot, ( _x, z ) => 0.5 * Math.max( 0, z - 0.3 ) - 0.1 );

	},
	yellowwall: ( build, n, seed ) => coatedWall( build.structure( { age: 0.4, damp: 0.06 }, seed ), n, n.yellow, 1.5, 1.1, 0, ( x, z ) => 0.9 * Math.max( 0, 0.9 * z - 0.4 * x - 0.36 ) - 0.1 ),
	limefloor: ( build, { floor }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.02 }, seed );
		s.place( block( s, 'floor', floor, 1 ), spot( lying(), 0, 0, - 0.03 ), X, Y );

	},
};
