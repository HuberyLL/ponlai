// More of what those who cultivate have about them, as lists: what is played and beaten, fanned, thrown and bound with,
// worn, and ridden in.
import { type HeldItem as Item, man } from '../../../../packages/render/making.ts';
import { DYES, cord } from '../Looks.ts';
import { pipeOf } from '../makings/Blown.ts';
import type { Cabin } from '../makings/Cabin.ts';
import { crossedOf } from '../makings/Crossed.ts';
import { discOf } from '../makings/Disc.ts';
import { fanOf } from '../makings/Fan.ts';
import { carriageOf, hullOf } from '../makings/Hull.ts';
import type { Stuff } from '../makings/Kit.ts';
import { beaded, chained, coiledRope, netted, plaited, spiral } from '../makings/Linked.ts';
import { type Shell, machineOf } from '../makings/Machine.ts';
import { shaftedOf } from '../makings/Shaft.ts';
import { drumOf } from '../makings/Struck.ts';
import { strungOf } from '../makings/Strung.ts';
import { vesselOf } from '../makings/Vessel.ts';
import { sharp } from '../../buildings/Making.ts';
import { STUFFS as S } from './Stuffs.ts';

// ---- what is played
const played = {
	zither: strungOf( { long: 1.21, wall: 0.009, square: 3.2, of: S.blackLacquer, body: [ [ 0, 0.066, 0.011, 0.021 ], [ 0.03, 0.069, 0.013, 0.023 ], [ 0.24, 0.079, 0.0165, 0.027 ], [ 0.27, 0.073, 0.017, 0.027 ], [ 0.36, 0.073, 0.018, 0.028 ], [ 0.39, 0.083, 0.0185, 0.028 ], [ 0.7, 0.095, 0.02, 0.029 ], [ 0.8, 0.092, 0.02, 0.029 ], [ 0.83, 0.077, 0.02, 0.028 ], [ 0.89, 0.075, 0.02, 0.027 ], [ 0.93, 0.089, 0.02, 0.026 ], [ 1, 0.09, 0.018, 0.024 ] ],
		strings: { count: 7, dye: DYES.ivory, thick: 0.0014, between: [ 0.012, 0.945 ], apart: [ 0.045, 0.118 ] }, bridges: { of: 'rosewood', high: [ 0.003, 0.0115 ], thick: 0.009 }, studs: { of: S.pearl, at: [ 1 / 8, 1 / 6, 1 / 5, 1 / 4, 1 / 3, 2 / 5, 1 / 2, 3 / 5, 2 / 3, 3 / 4, 4 / 5, 5 / 6, 7 / 8 ].map( ( t ) => 0.945 - 0.933 * t ), r: 0.0042, aside: 0.83 },
		holes: [ { at: 0.62, long: 0.2, wide: 0.026, behind: true }, { at: 0.24, long: 0.1, wide: 0.022, behind: true } ], feet: { of: S.whiteJade, at: 0.38, r: 0.012, high: 0.022, apart: 0.09 }, hung: { dye: DYES.crimson, long: 0.12, count: 7 } } ),
	lute: strungOf( { long: 0.76, wall: 0.008, square: 2.3, of: 'rosewood', body: [ [ 0, 0.07, 0.006, 0.024 ], [ 0.05, 0.118, 0.006, 0.034 ], [ 0.18, 0.152, 0.007, 0.043 ], [ 0.32, 0.146, 0.007, 0.043 ], [ 0.5, 0.1, 0.0075, 0.038 ], [ 0.64, 0.056, 0.008, 0.032 ], [ 0.76, 0.031, 0.0085, 0.027 ], [ 1, 0.023, 0.009, 0.023 ] ], face: { of: 'fir', thick: 0.0045 },
		strings: { count: 4, dye: DYES.ivory, thick: 0.0013, between: [ 0.1, 0.985 ], apart: [ 0.07, 0.027 ] }, bridges: { of: 'rosewood', high: [ 0.009, 0.008 ], thick: 0.01 }, bars: { of: S.whiteJade, at: [ 0.4, 0.45, 0.5, 0.545, 0.59, 0.63, 0.67, 0.71, 0.75, 0.81, 0.87, 0.93 ], high: 0.0058, wide: 0.05 },
		pegs: { of: S.whiteJade, at: [ 1.045, 1.085, 1.125, 1.165 ], long: 0.12, r: 0.0055 }, head: { of: 'rosewood', at: 0.985, long: 0.2, back: 0.075 } } ),
	warDrum: drumOf( { r: 0.29, belly: 0.345, deep: 0.5, of: { ...S.redLacquer, look: { ...S.redLacquer.look, fine: 0.0022 }, up: 0.003, line: 0.0022 }, bands: [ { wide: 0.4, times: 5, of: [ 'dragons' ] } ], skin: { ...S.rawhide, line: 0.0024, look: { ...S.rawhide.look, fine: 0.0026 } }, drawn: [ { as: 'coil' } ], nails: { of: S.gold, count: 44, r: 0.0125 }, rings: S.gilt, stand: { of: S.blackLacquer, high: 0.62 } } ),
	handDrum: drumOf( { r: 0.052, belly: 0.057, deep: 0.052, of: S.redLacquer, bands: [ { wide: 0.36, times: 8, of: [ 'hooks' ] } ], skin: S.rawhide, drawn: [ { as: 'coil' } ], nails: { of: S.gold, count: 26, r: 0.0026 }, handle: { of: S.blackLacquer, long: 0.17, beads: S.darkJade, cord: DYES.crimson, hung: { dye: DYES.crimson, long: 0.07 } } } ),
	jadeFlute: pipeOf( { long: 0.56, line: [ [ 0, 0.0128 ], [ 0.3, 0.0124 ], [ 0.7, 0.0118 ], [ 1, 0.0114 ] ], bore: 0.0078, of: S.leafJade, holes: [ [ 0.2, 0.0042 ], ...[ 0.47, 0.525, 0.58, 0.645, 0.7, 0.755 ].map( ( t ) => [ t, 0.0036 ] as const ) ], caps: S.gold, bound: { dye: DYES.crimson, at: [ 0.085, 0.36, 0.86 ], wide: 0.011 }, hung: { dye: DYES.crimson, long: 0.12, bead: S.whiteJade.look } } ),
	endPipe: pipeOf( { long: 0.76, line: [ [ 0, 0.0142 ], ...[ 0.13, 0.31, 0.5, 0.69, 0.87 ].flatMap( ( t ) => [ [ t - 0.012, 0.0136 ], [ t - 0.004, 0.0151 ], [ t + 0.003, 0.0139 ], [ t + 0.008, 0.0149 ], [ t + 0.018, 0.0135 ] ] as const ), [ 1, 0.0144 ] ], bore: 0.0088, of: S.bamboo, holes: [ 0.36, 0.43, 0.545, 0.6, 0.655, 0.78 ].map( ( t ) => [ t, 0.0042 ] as const ), bound: { dye: DYES.pine, at: [ 0.06, 0.235, 0.94 ], wide: 0.014 } } ),
};

// ---- fans
const fans = {
	foldingFan: fanOf( { as: 'folding', long: 0.3, from: 0.135, ribs: 17, spread: 2.5, of: 'rosewood', guards: S.whiteJade, leaf: S.goldPaper, hung: { dye: DYES.crimson, long: 0.08, bead: S.whiteJade.look } } ),
	featherFan: fanOf( { as: 'feathers', handle: S.whiteJade, held: 0.15, rows: [ { of: S.whiteFeather, count: 11, long: [ 0.3, 0.22 ], wide: 0.06, spread: 2.0 }, { of: S.blackFeather, count: 11, long: [ 0.16, 0.12 ], wide: 0.044, spread: 1.95 }, { of: S.whiteFeather, count: 9, long: [ 0.09, 0.07 ], wide: 0.034, spread: 1.9 } ], hung: { dye: DYES.pine, long: 0.08 } } ),
	leafFan: fanOf( { as: 'leaf', long: 0.36, wide: 0.27, of: { ...S.leafJade, up: 0.0012, line: 0.0006 }, stalk: S.gold, held: 0.16, hung: { dye: DYES.crimson, long: 0.08 } } ),
};

// ---- what cuts, binds and is sat on
const bound = {
	shears: crossedOf( { stuff: S.gold, long: 0.17, half: 0.016, thick: 0.0052, open: 0.5, bow: { long: 0.13, wide: 0.05, r: 0.0056 }, of: [ { as: 'wisps', up: 0.0005, line: 0.0004 } ], pin: S.darkJade, hung: { dye: DYES.crimson, long: 0.08 } } ),
	dartChain: chained( { of: S.steel, link: [ 0.026, 0.017, 0.0044 ], line: spiral( 0.05, 0.125, 3.2, 0.14 ), ends: [ { as: 'ring', of: S.bronze, size: 0.026 }, { as: 'dart', of: S.steel, size: 0.13 } ] } ),
	shackles: chained( { of: S.blackIron, link: [ 0.044, 0.03, 0.0082 ], line: Array.from( { length: 25 }, ( _, k ) => { const u = k / 24; return [ 0.52 * ( u - 0.5 ), 0.09 * Math.sin( 2 * Math.PI * u ), 0 ]; } ), ends: [ { as: 'cuff', of: S.darkBronze, size: 0.043 }, { as: 'cuff', of: S.darkBronze, size: 0.043 } ] } ),
	bindingRope: coiledRope( { rope: { ...cord( 0.013 ), yarn: 'floss', fibre: 'floss', whole: 6, dyed: { colour: [ 0.5, 0.3, 0.075 ], rough: 0.42 }, frayed: 0 }, radius: 0.085, rounds: 7, caps: S.gold, hung: { dye: DYES.crimson, long: 0.1 } } ),
	castingNet: netted( { dye: [ 0.5, 0.32, 0.1 ], cord: 0.0036, count: 22, winds: 0.42, ring: S.gold, weights: { of: S.gold, r: 0.0085 }, bell: [ [ 0.82, 0.03 ], [ 0.79, 0.05 ], [ 0.7, 0.105 ], [ 0.55, 0.18 ], [ 0.38, 0.265 ], [ 0.2, 0.36 ], [ 0.03, 0.455 ] ] } ),
	cushion: plaited( { rope: cord( 0.036, { yarn: 'newStraw', fibre: 'newStrawLeaf', yarns: 12, pitch: 2.6, uneven: 0.5, fine: 0.0044, columns: 2, frayed: 0, fuzz: { per: 160, length: [ 0.004, 0.016 ], thick: 0.0007 } } ), radius: 0.25, layers: 3 } ),
	/** to count by, of a dark wood; the other to throw, each bead by itself */
	countingBeads: beaded( { of: S.peachWood, r: 0.0085, count: 54, marks: { of: S.leafJade, every: 18, r: 0.0098 }, head: { of: S.gold, r: 0.0125 }, cord: DYES.crimson, hung: { dye: DYES.crimson, long: 0.08 } } ),
	thrownBeads: beaded( { of: { ...S.seaJade, line: 0.0008, up: 0.0009 }, r: 0.021, count: 18, carved: [ 'wisps' ], head: { of: S.gold, r: 0.025 }, cord: DYES.ivory, hung: { dye: DYES.ivory, long: 0.1 } } ),
	turtleShield: discOf( { stuff: { ...S.darkBronze, look: { ...S.darkBronze.look, fine: 0.0015 }, up: 0.0022, line: 0.0014 }, radius: 0.24, thick: 0.0036, swells: 0.062, rim: { wide: 0.026, high: 0.005 }, rings: [ { from: 0.158, to: 0.21, times: 12, of: [ 'petals' ] } ], face: { of: [ { as: 'scutes', every: 0.1 } ], within: 0.11 }, bar: S.leather } ),
	herbHoe: shaftedOf( { long: 0.62, of: 'elm', line: [ [ 0, 0.0145 ], [ 0.05, 0.013 ], [ 0.6, 0.0125 ], [ 1, 0.0135 ] ], bends: [ 0.012, 0, 0.004, 0.0, 0.008 ], rings: [ { at: 0.9, long: 0.022, out: 0.003, stuff: S.bronze } ], bound: { between: [ 0.08, 0.36 ], dye: DYES.pine, corded: true }, head: { as: 'hoe', stuff: S.leafJade, long: 0.15, wide: 0.075 } } ),
	inkstone: vesselOf( { stuff: S.inkStone, wall: 0.0075, floor: 0.0225, line: [ ...sharp( [ 0, 0.07 ], [ 0.004, 0.073 ] ), [ 0.014, 0.07 ], ...sharp( [ 0.026, 0.076 ], [ 0.03, 0.076 ] ) ], bands: [ { between: [ 0.0065, 0.0225 ], times: 10, of: [ 'hooks' ] } ], legs: { as: 'ball', count: 5, high: 0.012 } } ),
};

// ---- what is worn
/** A body for armour to be made to: nothing of it is there itself. */
const WEARER = man( { high: 1.78, fingers: 4 } );
const jerkin = ( from: number, to: number, off = 0.05 ): Shell => ( { stuff: S.leather, from, to, off, wall: 0.0035 } ), lames = ( from: number, to: number, plates: number, more: Partial<Shell> = {} ): Shell => ( { stuff: S.steel, from, to, plates, off: 0.12, wall: 0.0028, flare: 0.05, lap: 0.45, bead: 0.0024, ...more } );
const only = ( of: Record<string, readonly Shell[]> ) => ( { ...Object.fromEntries( [ 'trunk', 'neck', 'head', 'jaw', 'limb', 'plate', 'foot', 'toes', 'hand', 'finger', 'tail' ].map( ( k ) => [ k, null ] ) ), ...of } );
const worn = {
	armour: machineOf( { frame: WEARER, coarse: 1.6, covers: only( {
		hips: [ jerkin( - 0.35, 1.05 ), lames( 0.3, 1.0, 2, { stuff: S.gilt, off: 0.17 } ), ...[ 0, 0.5 ].map( ( turn ) => lames( - 1.9, 0.36, 5, { off: 0.2, flare: 0.03, up: true, round: [ turn, 0.2 ], studs: [ [ 0.72, 10, 0.003 ] ] } ) ) ], spine: [ jerkin( - 0.05, 1.05 ), lames( - 0.1, 1.05, 4, { off: 0.11, up: true } ) ],
		chest: [ jerkin( - 0.55, 0.96 ), { stuff: S.steel, from: - 0.5, to: 0.98, off: 0.12, wall: 0.0035, keel: 0.06, square: 2.2, bands: [ { at: 0.86, wide: 0.1, of: [ 'hooks' ], times: 12 }, { at: 0.12, wide: 0.1, of: [ 'hooks' ], times: 12 } ] }, { stuff: S.gilt, from: 0.88, to: 1.1, off: 0.2, wall: 0.0035, bead: 0.003 } ],
		pad: [ lames( - 0.16, 0.66, 5, { off: 0.42, capped: 0.62, swells: 0.12, round: [ 0.25, 0.7 ], studs: [ [ 0.75, 9, 0.003 ] ] } ), { stuff: S.gilt, from: - 0.06, to: 0.3, off: 0.62, capped: 0.5, round: [ 0.25, 0.5 ], wall: 0.003, bead: 0.0026, of: [ 'mask' ] } ],
		upperArm: [ jerkin( - 0.3, 0.72, 0.16 ) ], skirt: [ jerkin( - 0.25, 0.6, 0.12 ), lames( - 0.2, 0.8, 6, { off: 0.2, flare: 0.075, round: [ 0.18, 0.62 ], studs: [ [ 0.75, 10, 0.003 ] ] } ) ],
	} ), mounts: [ { on: 'chest', at: 0.22, turn: 0, off: 0.12, as: 'boss', size: 0.062, high: 0.011, stuff: S.gilt, of: [ 'coil' ] }, { on: 'hips', at: 0.66, turn: 0, off: 0.2, as: 'boss', size: 0.046, high: 0.014, stuff: S.gilt, of: [ 'coil' ] } ] } ),
	helmet: machineOf( { frame: WEARER, coarse: 1.4, covers: only( {} ), head: { of: { as: 'helm', spike: 0.5, worn: true }, face: S.steel, trim: S.gilt } } ),
	bracer: machineOf( { frame: WEARER, coarse: 1, down: [ - 1, 0, 0 ], covers: only( { rightLowerArm: [ jerkin( 0.2, 0.94, 0.1 ), { stuff: S.gold, from: 0.24, to: 0.9, plates: 4, lap: 0.24, flare: 0.05, off: 0.16, wall: 0.0022, bead: 0.0016, round: [ 0.25, 0.7 ], bands: [ { at: 0.5, wide: 0.62, of: [ 'hooks' ], times: 5 } ] } ] } ) } ),
	halfMask: machineOf( { frame: WEARER, coarse: 1, down: [ 0, 0, - 1 ], covers: only( {} ), head: { of: { as: 'mask', worn: { half: true, rays: true } }, face: S.silver, trim: S.silver } } ),
	demonMask: machineOf( { frame: WEARER, coarse: 1, down: [ 0, 0, - 1 ], covers: only( {} ), head: { of: { as: 'mask', worn: { horns: true, tusks: true } }, face: S.redLacquer, trim: S.gold } } ),
};

// ---- what one rides in
const PAPER: Stuff = { ...S.whitePaper, look: { ...S.whitePaper.look, edge: 0.0004 } };
const tower = ( more: Partial<Cabin> & Pick<Cabin, 'size' | 'storeys' | 'bays'> ): Cabin => ( { less: 0.34, posts: 'woodVermilion', panels: 'rosewood', behind: PAPER, net: 0.008, roof: { of: S.greenGlaze, ridge: S.gilt, gable: 'woodVermilion', over: 0.52, skirt: 0.34, high: 0.5, lift: 0.2, row: 0.105 }, ...more } );
const ridden = {
	/** a leaf of jade that has grown to carry two */
	leafBoat: hullOf( { of: { ...S.leafJade, up: 0.007, line: 0.004 }, trim: S.leafJade, long: 2.6, square: 1.9, wall: 0.03, rim: 0.016, net: 0.006, lines: [ [ 0, 0.012, 0.46, 0.43 ], [ 0.05, 0.075, 0.41, 0.3 ], [ 0.18, 0.27, 0.34, 0.1 ], [ 0.38, 0.41, 0.31, 0.01 ], [ 0.58, 0.41, 0.31, 0 ], [ 0.78, 0.27, 0.36, 0.08 ], [ 0.93, 0.09, 0.46, 0.29 ], [ 1, 0.012, 0.55, 0.52 ] ], sides: [ { along: [ 0.2, 0.8 ], down: [ 0.1, 0.62 ], of: [ { as: 'wisps', every: 1.5 } ] } ], stems: { of: S.leafJade, behind: 0.3 } } ),
	smallBoat: hullOf( { of: 'fir', trim: 'elm', long: 4.6, square: 3, wall: 0.03, rim: 0.024, net: 0.006, seams: 5, rails: [ 0.16 ], lines: [ [ 0, 0.3, 0.66, 0.36 ], [ 0.12, 0.45, 0.54, 0.12 ], [ 0.35, 0.6, 0.46, 0 ], [ 0.6, 0.6, 0.46, 0 ], [ 0.85, 0.42, 0.56, 0.14 ], [ 1, 0.24, 0.72, 0.43 ] ], thwarts: [ [ 0.13, 0.1 ], [ 0.82, 0.1 ] ], deck: { at: 0.14, between: [ 0.1, 0.88 ], of: 'fir' }, awning: { between: [ 0.32, 0.68 ], high: 0.78, of: S.matting, hoops: 'elm' }, oars: [ { from: [ 0.35, 0.46, 0.1 ], to: [ 3.9, 0.474, - 0.12 ], of: 'elm' } ] } ),
	/** a ship of the air: a tower behind, a railing round its deck, a bow that rolls in on itself */
	flyingShip: hullOf( { of: 'woodRed', trim: S.blackLacquer, long: 13.5, square: 2.6, wall: 0.11, rim: 0.075, net: 0.014, seams: 9, rails: [ 0.2, 0.42 ], lines: [ [ 0, 1.15, 3.05, 1.5 ], [ 0.08, 1.45, 2.7, 0.9 ], [ 0.25, 1.85, 2.25, 0.2 ], [ 0.5, 1.95, 2.05, 0 ], [ 0.72, 1.6, 2.2, 0.16 ], [ 0.88, 0.92, 2.7, 0.85 ], [ 1, 0.3, 3.5, 2.35 ] ], sides: [ { along: [ 0.74, 0.93 ], down: [ 0.22, 0.4 ], of: [ { as: 'wisps', every: 1.4 } ], stuff: { ...S.gilt, up: 0.02, line: 0.014 } } ], deck: { at: 1.85, between: [ 0.05, 0.9 ], of: 'fir' }, railing: { high: 0.62, between: [ 0.02, 0.96 ], every: 0.62 }, stern: { of: { ...S.gilt, up: 0.016, line: 0.011 }, r: 0.5, under: 0.72, face: [ 'mask' ] }, stems: { of: S.gilt, ahead: 1.35, behind: 0.9 }, cabins: [ { at: 0.27, of: tower( { size: [ 3.5, 2.3 ], storeys: [ 1.95, 1.6 ], bays: [ 4, 3 ], board: { of: S.blackLacquer, signs: [ { as: 'signs', first: 77, line: 0.01, up: 0.006 } ] } } ) } ] } ),
	/** a carriage for beasts to draw */
	carriage: carriageOf( { frame: S.blackLacquer, metal: S.gilt, wheel: { r: 0.62, spokes: 18 }, poles: 1.7, net: 0.005, cabin: { ...tower( { size: [ 1.5, 1.15 ], storeys: [ 1.4 ], bays: [ 2, 1 ] } ), less: 0, net: 0.004, posts: S.blackLacquer, roof: { of: S.blackLacquer, ridge: S.gilt, gable: S.redLacquer, over: 0.24, skirt: 0.17, high: 0.2, lift: 0.12, row: 0.055 } } } ),
};

export const GEAR = { ...played, ...fans, ...bound, ...worn, ...ridden } satisfies Readonly<Record<string, Item>>;
