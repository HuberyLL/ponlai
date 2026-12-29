// Puppets: machines with joints as those who cultivate build them, each a list for the one making ( makings/Machine.ts ).
import { type HeldItem as Item, type BodyMember as Member, beast, bird, crawler, gripped, man, serpent } from '../../../../packages/render/making.ts';
import { DARK, GREY } from '../../buildings/cultivation/Looks.ts';
import { lacquered } from '../Looks.ts';
import { pawOf, vanesOf } from '../makings/Ends.ts';
import type { Stuff } from '../makings/Kit.ts';
import { type Look, type Machine, type Shell, machineOf } from '../makings/Machine.ts';
import { STUFFS, crystalStuff } from './Stuffs.ts';

const { darkBronze, bronze, gilt, brownLacquer, blackLacquer, redLacquer, leafJade, blackIron, bone } = STUFFS;
/** Lacquer the colour of old ivory, for a face. */
const IVORY: Stuff = { ...blackLacquer, look: lacquered( [ 0.6, 0.52, 0.4 ], { fine: 0.001 } ) };
/** Stone worked for something of a man's size: its grain is as fine as that asks. */
const hewn = ( look: typeof GREY ): Stuff => ( { look: { ...look, fine: 0.0016, edge: 0.0016, wears: 0.12, warped: { length: 0.09, high: 0.0012 }, chips: { per: 1.6, deep: [ 0.0012, 0.006 ], long: [ 2, 6 ] } }, up: 0.0016, line: 0.0012, ink: gilt.ink } );
const GRANITE = hewn( GREY ), BASALT = hewn( DARK );
const sides = <T>( of: Readonly<Record<string, T>> ) => of;

// ---- of wood

/** One turned block, and a hoop let round it. */
const block = ( from: number, to: number, more: Partial<Shell> = {} ): Shell => ( { stuff: 'elm', from, to, ends: 0.007, ...more } ), hoop = ( at: number, wide: number, more: Partial<Shell> = {} ): Shell => ( { stuff: darkBronze, from: at - wide / 2, to: at + wide / 2, off: 0.045, wall: 0.004, ...more } );
const cuff = ( from: number, to: number, more: Partial<Shell> = {} ): Shell => ( { stuff: darkBronze, from, to, off: 0.07, wall: 0.005, bead: 0.0025, bands: [ { at: 0.5, wide: 0.62, of: [ 'wisps' ], times: 2 } ], ...more } );

// ---- of iron

const lames = ( from: number, to: number, plates: number, more: Partial<Shell> = {} ): Shell => ( { stuff: blackIron, from, to, plates, wall: 0.0035, flare: 0.05, lap: 0.4, bead: 0.0022, ...more } ), core = ( from: number, to: number, stuff: Look, off = - 0.3 ): Shell => ( { stuff, from, to, off, ends: 0.008 } );

// ---- of stone

const ashlar = ( from: number, to: number, more: Partial<Shell> = {} ): Shell => ( { stuff: GRANITE, from, to, square: 5.5, ends: 0.018, ...more } );

/** What a beast of bronze has on it, whichever it is. */
const plated = ( skin: Look, { under = blackLacquer, trim, of, mane = false }: { /** what lies within and shows at the joints */ under?: Look; trim: Look; /** let into its plates with gold */ of?: Shell[ 'of' ]; mane?: boolean } ): Pick<Machine, 'covers' | 'joints'> => { const inlaid: Partial<Shell> = of ? { of, by: 'wire', times: 6 } : {}; return {
	covers: sides( {
		hips: [ core( - 0.4, 1, under, - 0.22 ), { stuff: skin, from: - 0.46, to: 1.06, plates: 3, up: true, lap: 0.34, flare: 0.07, wall: 0.004, bead: 0.0028, square: 2.4, keel: 0.06, ...inlaid } ],
		spine: [ core( - 0.1, 1.1, under, - 0.25 ), { stuff: skin, from: 0.02, to: 1.02, plates: 5, up: true, lap: 0.5, flare: 0.08, wall: 0.004, bead: 0.0028, square: 2.4, keel: 0.06, ...inlaid } ],
		chest: [ core( 0, 1.1, under, - 0.22 ), { stuff: skin, from: - 0.04, to: 1.04, plates: 3, up: true, lap: 0.34, flare: 0.07, wall: 0.004, bead: 0.0028, square: 2.4, keel: 0.06, ...inlaid } ],
		neck: [ core( - 0.1, 1.05, under, - 0.25 ), { stuff: skin, from: - 0.06, to: 1.02, plates: mane ? 3 : 4, up: true, lap: 0.5, flare: mane ? 0.3 : 0.13, wall: 0.005, bead: 0.0032 } ], head: null, jaw: null,
		tail: [ { stuff: skin, from: 0.02, to: 1.06, off: 0.1, flare: - 0.12, ends: 0.004 } ],
		plate: [ { stuff: skin, from: 0.0, to: 1.12, off: 0.1, round: [ 0.25, 0.42 ], wall: 0.005, bead: 0.0025, bands: [ { at: 0.55, wide: 0.6, of: [ 'coil' ] } ] } ],
		foreUpper: [ core( 0, 1, under, - 0.38 ), { stuff: skin, from: 0.0, to: 0.86, capped: 0.6, round: [ 0.12, 0.78 ], wall: 0.0045, off: 0.04, swells: 0.06, bead: 0.0025, studs: [ [ 0.9, 7, 0.0045 ] ] } ],
		hindUpper: [ core( 0, 1, under, - 0.38 ), { stuff: skin, from: 0.02, to: 0.84, capped: 0.55, round: [ 0.14, 0.78 ], wall: 0.0045, off: 0.03, swells: 0.05, bead: 0.0028, bands: [ { at: 0.45, wide: 0.5, of: [ 'coil' ] } ], studs: [ [ 0.92, 8, 0.005 ] ] } ],
		limb: [ core( 0, 1, under, - 0.42 ), { stuff: skin, from: 0.12, to: 0.94, round: [ 0, 0.62 ], wall: 0.0045, off: 0.08, bead: 0.0025, bands: [ { at: 0.5, wide: 0.7, of: [ 'hooks' ] } ] } ],
		foot: [ core( 0, 1, under, - 0.3 ), { stuff: skin, from: 0.08, to: 0.98, round: [ 0, 0.6 ], plates: 3, lap: 0.45, flare: 0.1, wall: 0.0035, off: 0.12, bead: 0.002 } ], toes: null,
	} ),
	joints: sides( { trunk: null, neck: null, head: null, plate: null, tail: { as: 'ball', r: 0.86, stuff: under }, jaw: null, foreUpper: { as: 'hinge', r: 0.66, half: 1.06, cheeks: { r: 1.2, thick: 0.006, ringed: true }, stuff: blackIron, pins: trim }, hindUpper: null, limb: { as: 'hinge', r: 0.86, half: 1.12, cheeks: { r: 1.1, thick: 0.005, ringed: true }, stuff: blackIron, pins: trim }, foot: { as: 'hinge', r: 1.05, half: 1.1, cheeks: { r: 1.05, thick: 0.004 }, stuff: blackIron, pins: trim }, toes: { as: 'hinge', r: 0.55, half: 0.86, stuff: blackIron, pins: trim } } ),
}; };
const paws = ( pads: Look, claws: Look, toes = 4 ): Machine[ 'ends' ] => ( _, m ) => { if ( m.as !== 'toes' ) return []; const p = pawOf( m, { toes, claw: 0.36 } ); return [ [ pads, p.pads ], [ claws, p.claws ] ]; };

/** The feathers of a bird of metal: long ones on the hand and the arm, two rows of short ones over their roots, a tail. */
const plumes = ( long: Look, short: Look, k: number ): Machine[ 'ends' ] => ( name, m: Member ) => {

	const side = name.replace( /^(left|right)/, '' );
	if ( side === 'WingHand' ) return [ [ long, vanesOf( m, { count: 10, from: 1, to: 0.02, long: [ 0.36 * k, 0.33 * k ], wide: 0.052 * k, turn: [ 0.27, 0.43 ], over: - 0.004 * k } ) ], [ short, vanesOf( m, { count: 9, from: 1, to: 0.04, long: [ 0.14 * k, 0.16 * k ], wide: 0.04 * k, turn: [ 0.3, 0.44 ], over: 0.004 * k } ) ] ];
	if ( side === 'WingLower' ) return [ [ long, vanesOf( m, { count: 11, from: 0.97, to: 0.02, long: [ 0.31 * k, 0.24 * k ], wide: 0.05 * k, turn: [ 0.44, 0.5 ], over: - 0.004 * k } ) ], [ short, [ ...vanesOf( m, { count: 13, from: 1, to: 0, long: [ 0.16 * k, 0.14 * k ], wide: 0.038 * k, turn: [ 0.45, 0.5 ], over: 0.004 * k } ), ...vanesOf( m, { count: 14, from: 1, to: 0, long: [ 0.075 * k, 0.07 * k ], wide: 0.03 * k, turn: [ 0.45, 0.5 ], over: 0.01 * k } ) ] ] ];
	if ( side === 'WingUpper' ) return [ [ long, vanesOf( m, { count: 6, from: 1, to: 0.25, long: [ 0.22 * k, 0.17 * k ], wide: 0.05 * k, turn: [ 0.5, 0.53 ], over: - 0.004 * k } ) ], [ short, vanesOf( m, { count: 7, from: 1, to: 0.1, long: [ 0.11 * k, 0.09 * k ], wide: 0.036 * k, turn: [ 0.5, 0.52 ], over: 0.006 * k } ) ] ];
	if ( name === 'tail' ) return [ [ long, [ - 1, 1 ].flatMap( ( s ) => vanesOf( { ...m, out: [ s, 0, 0 ] }, { count: 5, from: 0.5, to: 0.7, long: [ 0.3 * k, 0.4 * k ], wide: 0.055 * k, turn: [ 0.42, 0.496 ], over: 0.0, lies: 0.1 } ) ) ] ];
	return [];

};

const GUARD = man( { high: 2.02, wide: 1.16, girth: 1.12, armGirth: 1.2, legGirth: 1.12, neck: 0.7, hands: 1.12, feet: 1.1 } );
export const PUPPETS = {
	/** a servant: every limb one turned block of wood, hung on balls of bronze, a pale face tied on */
	woodenServant: machineOf( {
		frame: man( { high: 1.68, neck: 1.05, head: 1.06 } ), coarse: 2.2,
		covers: {
			hips: [ block( - 0.36, 0.84, { ends: 0.016 } ), hoop( 0.36, 0.16, { off: 0.03, wall: 0.006, bead: 0.003, bands: [ { at: 0.5, wide: 0.6, of: [ 'fret' ], times: 2 } ] } ) ], spine: [ core( - 0.4, 1.3, bronze, - 0.5 ), block( - 0.1, 0.72, { plates: 2, lap: - 0.06, ends: 0.012, off: - 0.06 } ) ],
			chest: [ block( - 0.42, 1.02, { ends: 0.018, square: 2.3 } ), { stuff: darkBronze, from: 0.84, to: 1.06, off: 0.07, wall: 0.006, bead: 0.003, square: 2.3 } ], neck: [ block( 0.0, 0.9, { off: - 0.05 } ) ], shoulder: null, pad: null, skirt: null,
			upperArm: [ block( 0.1, 0.88 ), hoop( 0.2, 0.05 ), hoop( 0.82, 0.05 ) ], lowerArm: [ block( 0.12, 0.93 ), cuff( 0.5, 0.94 ) ], hand: [ block( 0.08, 0.98, { square: 2.8 } ) ], finger: [ block( 0.12, 0.96, { ends: 0.003 } ) ],
			upperLeg: [ block( 0.08, 0.9 ), hoop( 0.17, 0.035 ), hoop( 0.85, 0.035 ) ], lowerLeg: [ block( 0.1, 0.92 ), cuff( 0.3, 0.9, { round: [ 0, 0.56 ], off: 0.12, bands: [ { at: 0.5, wide: 0.8, of: [ 'wisps' ] } ] } ) ], foot: [ block( - 0.3, 0.96, { square: 3 } ) ], toes: [ block( 0.06, 1, { square: 2.6 } ) ],
		},
		joints: { trunk: null, neck: null, head: { as: 'ball', r: 0.86, stuff: bronze }, limb: { as: 'ball', r: 0.92, stuff: bronze }, upperLeg: { as: 'ball', r: 0.82, stuff: bronze }, hand: { as: 'ball', r: 0.72, stuff: bronze }, finger: { as: 'ball', r: 0.72, stuff: bronze }, foot: { as: 'ball', r: 0.95, stuff: bronze }, toes: null },
		head: { of: { as: 'mask', jaw: true, crest: 'knot' }, skull: brownLacquer, face: IVORY, trim: darkBronze },
		mounts: [ { on: 'chest', at: 0.2, turn: 0, as: 'ring', size: 0.05, high: 0.012, stuff: bronze }, { on: 'chest', at: 0.2, turn: 0, as: 'stone', size: 0.027, high: 0.013, stuff: leafJade } ],
	} ),
	/** a guard: a whole suit of black iron, and nobody in it */
	ironGuard: machineOf( {
		frame: GUARD, coarse: 2.2, stands: { ...gripped( GUARD, 'left', 0.7 ), ...gripped( GUARD, 'right', 0.7 ) },
		covers: {
			hips: [ core( - 0.3, 0.8, brownLacquer, - 0.06 ), { stuff: bronze, from: 0.5, to: 0.92, off: 0.1, wall: 0.006, bead: 0.0035, bands: [ { at: 0.5, wide: 0.7, of: [ 'wisps' ], times: 4 } ] } ],
			spine: [ lames( - 0.05, 1.08, 4, { off: 0.04, up: true } ) ],
			chest: [ core( - 0.45, 0.98, brownLacquer, - 0.06 ), { stuff: blackIron, from: - 0.5, to: 1, off: 0.03, wall: 0.005, keel: 0.09, square: 2.3, lines: [ [ 0.1, 0.003, 0.003 ], [ 0.86, 0.003, 0.003 ] ] }, { stuff: bronze, from: 0.86, to: 1.12, off: 0.12, wall: 0.006, bead: 0.0035 } ],
			neck: [ core( - 0.2, 1.1, brownLacquer, - 0.1 ), lames( - 0.1, 0.9, 3, { off: 0.32, flare: 0.12 } ) ], shoulder: null,
			pad: [ lames( - 0.12, 0.56, 4, { off: 0.42, capped: 0.6, swells: 0.12, flare: 0.09, round: [ 0.25, 0.66 ], studs: [ [ 0.72, 9, 0.004 ] ] } ) ],
			skirt: [ lames( - 0.14, 0.72, 5, { off: 0.12, flare: 0.07, round: [ 0.16, 0.6 ], studs: [ [ 0.72, 9, 0.004 ] ] } ) ],
			upperArm: [ core( 0, 1, brownLacquer, - 0.12 ), lames( 0.4, 0.88, 3, { off: 0.08 } ) ], lowerArm: [ core( 0, 1, brownLacquer, - 0.15 ), { stuff: blackIron, from: 0.14, to: 0.96, off: 0.16, wall: 0.004, bead: 0.0028, bands: [ { at: 0.14, wide: 0.13, of: [ 'fret' ], times: 2 }, { at: 0.84, wide: 0.13, of: [ 'fret' ], times: 2 } ], studs: [ [ 0.5, 6, 0.0045 ] ] } ],
			hand: [ core( 0.04, 0.98, brownLacquer, - 0.08 ), { stuff: blackIron, from: 0.05, to: 0.98, plates: 3, lap: 0.4, flare: 0.05, round: [ 0, 0.5 ], off: 0.08, wall: 0.003, square: 2.8 } ], finger: [ { stuff: blackIron, from: 0.06, to: 0.98, ends: 0.003, square: 3 } ],
			upperLeg: [ core( 0, 1, brownLacquer, - 0.1 ), lames( 0.55, 0.9, 3, { off: 0.05, round: [ 0, 0.6 ] } ) ],
			lowerLeg: [ core( 0, 1, brownLacquer, - 0.14 ), { stuff: blackIron, from: 0.1, to: 0.98, round: [ 0, 0.68 ], off: 0.14, wall: 0.0045, keel: 0.12, bead: 0.003, bands: [ { at: 0.5, wide: 0.75, of: [ 'wisps' ] } ] } ],
			foot: [ core( - 0.3, 0.98, brownLacquer, - 0.1 ), { stuff: blackIron, from: 0.0, to: 1.02, plates: 4, up: true, lap: 0.4, flare: 0.05, round: [ 0, 0.62 ], off: 0.06, wall: 0.003, square: 2.8 } ], toes: [ { stuff: blackIron, from: 0.02, to: 1.02, square: 2.6 } ],
		},
		joints: { trunk: null, neck: null, head: null, plate: null, limb: { as: 'ball', r: 0.95, stuff: darkBronze }, upperLeg: { as: 'ball', r: 0.8, stuff: darkBronze }, lowerArm: { as: 'hinge', r: 1.0, half: 1.2, cheeks: { r: 1.15, thick: 0.007, ringed: true }, stuff: darkBronze, pins: bronze }, lowerLeg: { as: 'hinge', r: 1.0, half: 1.06, cheeks: { r: 1.05, thick: 0.008, ringed: true }, stuff: darkBronze, pins: bronze }, hand: { as: 'ball', r: 0.8, stuff: darkBronze }, finger: { as: 'hinge', r: 0.85, half: 0.8, stuff: darkBronze }, foot: { as: 'ball', r: 0.9, stuff: darkBronze }, toes: null },
		head: { of: { as: 'helm', horns: true, spike: 0.5 }, skull: blackLacquer, face: blackIron, trim: bronze },
		mounts: [ ...[ 0.075, - 0.075 ].map( ( turn ) => ( { on: 'chest', at: 0.28, turn, as: 'boss', size: 0.082, high: 0.014, stuff: bronze, of: [ 'coil' ] } as const ) ), { on: 'hips', at: 0.5, turn: 0, off: 0.1, as: 'boss', size: 0.06, high: 0.016, stuff: bronze, of: [ 'coil' ] } ],
	} ),
	/** a guard of a gate: blocks of stone half as high again as a man, a lantern for its head */
	stoneGuard: machineOf( {
		frame: man( { high: 2.75, legs: 0.76, trunk: 1.02, arms: 1.1, wide: 1.72, hips: 1.2, girth: 1.42, armGirth: 1.9, legGirth: 1.4, neck: 0.55, head: 1.05, hands: 1.9, feet: 1.45, fingers: 3 } ), coarse: 3.4, net: 1.4,
		covers: {
			hips: [ ashlar( - 0.3, 0.96 ), { stuff: darkBronze, from: 0.42, to: 0.72, off: 0.03, wall: 0.012, square: 5.5, bead: 0.005, bands: [ { at: 0.5, wide: 0.7, of: [ 'thunder' ], times: 4 } ] } ], spine: [ core( - 0.3, 1.2, darkBronze, - 0.5 ), ashlar( 0, 1, { stuff: BASALT, off: - 0.1, plates: 3, lap: - 0.05, ends: 0.016 } ) ],
			chest: [ ashlar( - 0.42, 0.98, { ends: 0.03, lines: [ [ 0.2, 0.007, 0.007 ] ], bands: [ { at: 0.1, wide: 0.13, of: [ 'thunder' ], times: 4 } ] } ) ], neck: [ ashlar( - 0.2, 1, { stuff: BASALT } ) ], shoulder: null, skirt: [ ashlar( - 0.02, 0.62, { off: 0.12, round: [ 0.12, 0.44 ], wall: 0.045, plates: 2, lap: - 0.03 } ) ],
			pad: [ ashlar( - 0.02, 0.42, { off: 0.2, capped: 0.62, square: 3.6, round: [ 0.25, 0.72 ], wall: 0.05, bands: [ { at: 0.82, wide: 0.24, of: [ 'fret' ] } ] } ) ],
			upperArm: [ ashlar( 0.12, 0.88, { plates: 3, lap: - 0.05, ends: 0.012 } ) ], lowerArm: [ ashlar( 0.1, 0.96, { plates: 4, lap: - 0.045, off: 0.1, swells: 0.12, ends: 0.014 } ) ],
			hand: [ ashlar( 0.04, 1 ) ], finger: [ ashlar( 0.08, 0.97, { ends: 0.006 } ) ], upperLeg: [ ashlar( 0.05, 0.9, { plates: 2, lap: - 0.04, ends: 0.014 } ) ], lowerLeg: [ ashlar( 0.1, 0.94, { plates: 3, lap: - 0.045, off: 0.1, ends: 0.014 } ) ], foot: [ ashlar( - 0.4, 0.98 ) ], toes: [ ashlar( 0.03, 1 ) ],
		},
		joints: { trunk: null, neck: null, head: null, plate: null, limb: { as: 'ball', r: 0.92, stuff: darkBronze }, upperLeg: { as: 'ball', r: 0.8, stuff: darkBronze }, hand: { as: 'ball', r: 0.85, stuff: darkBronze }, finger: { as: 'hinge', r: 0.8, half: 0.75, stuff: darkBronze }, foot: { as: 'ball', r: 0.95, stuff: darkBronze }, toes: null },
		head: { of: { as: 'lantern' }, skull: GRANITE, face: BASALT, trim: BASALT, glass: crystalStuff( 'fire', 0.001 ) },
		mounts: [ { on: 'chest', at: 0.5, turn: 0, off: 0.0, as: 'ring', size: 0.12, high: 0.03, stuff: darkBronze }, { on: 'chest', at: 0.5, turn: 0, as: 'stone', size: 0.066, high: 0.03, stuff: leafJade } ],
	} ),
	/** a wolf of bronze plates over a dark frame */
	wolf: machineOf( { frame: beast( { high: 0.86 } ), coarse: 1.7, ...plated( bronze, { trim: darkBronze } ), head: { of: { as: 'hound' }, skull: bronze, face: bronze, trim: darkBronze, glass: leafJade, teeth: bone, jaw: bronze }, ends: paws( bronze, bone ) } ),
	/** a tiger of red lacquer and gold, heavier and lower */
	tiger: machineOf( { frame: beast( { high: 1.02, long: 1.16, neck: 0.72, legs: 0.86, girth: 1.22, legGirth: 1.42, head: 0.98, paws: 1.5, tail: 1.45, tails: 11, proud: 0.45 } ), coarse: 1.9, net: 1.2, ...plated( redLacquer, { trim: gilt, of: [ 'wisps' ], mane: true } ), head: { of: { as: 'hound', ears: 'round', snout: 0.72 }, skull: redLacquer, face: gilt, trim: gilt, glass: leafJade, teeth: bone, jaw: redLacquer }, ends: paws( redLacquer, bone ) } ),
	/** a bird of bronze that carries letters, as broad as an eagle */
	bronzeBird: machineOf( {
		frame: bird( { wide: 1.9, neck: 1.1 } ), coarse: 1.6, net: 0.75,
		covers: { chest: [ core( - 0.1, 1, blackLacquer, - 0.2 ), { stuff: bronze, from: - 0.12, to: 1.02, plates: 7, up: true, lap: 0.5, flare: 0.1, wall: 0.0025, bead: 0.0015 } ], neck: [ { stuff: bronze, from: - 0.05, to: 1.05, plates: 3, up: true, lap: 0.5, flare: 0.14, wall: 0.003, bead: 0.0019 } ], head: null, tail: [ core( 0, 1, blackIron, 0 ) ], limb: [ { stuff: bronze, from: 0, to: 1, ends: 0.003, lines: [ [ 0.12, 0.0015, 0.0015 ], [ 0.88, 0.0015, 0.0015 ] ] } ], foot: [ { stuff: blackIron, from: 0, to: 1 } ], legUpper: [ { stuff: darkBronze, from: 0, to: 0.96, plates: 3, flare: 0.1, wall: 0.002, bead: 0.0012 } ], toes: null },
		joints: { trunk: null, neck: null, head: null, tail: null, limb: { as: 'hinge', r: 0.95, half: 1.15, cheeks: { r: 1.15, thick: 0.003, ringed: true }, stuff: blackIron, pins: bronze }, foot: { as: 'hinge', r: 1.05, half: 1.3, stuff: blackIron, pins: bronze }, legUpper: null, toes: null },
		head: { of: { as: 'beaked' }, skull: bronze, face: darkBronze, trim: darkBronze, glass: leafJade }, ends: plumes( darkBronze, bronze, 1.9 / 1.72 ),
		stands: { leftWingUpper: [ 0, 0, 0.62 ], rightWingUpper: [ 0, 0, - 0.62 ], leftWingLower: [ 0, 0, - 0.2 ], rightWingLower: [ 0, 0, 0.2 ], leftWingHand: [ 0, 0, - 0.16 ], rightWingHand: [ 0, 0, 0.16 ] },
	} ),
	/** what crawls through a mountain for its masters: eight legs of iron, a shell of black lacquer */
	spider: machineOf( {
		frame: crawler( { high: 0.72, girth: 1.25, bag: 1.3 } ), coarse: 1.7,
		covers: { chest: [ { stuff: blackLacquer, from: - 0.05, to: 1.02, ends: 0.02, bands: [], lines: [ [ 0.3, 0.002, 0.003 ], [ 0.62, 0.002, 0.003 ] ] } ], bag: [ core( 0, 1, blackLacquer, - 0.12 ), { stuff: blackLacquer, from: - 0.02, to: 1.02, plates: 5, lap: 0.4, flare: 0.05, wall: 0.004, bead: 0.0025, by: 'wire' } ], head: [ { stuff: blackLacquer, from: 0, to: 0.92, ends: 0.02 } ], root: [ { stuff: bronze, from: 0, to: 1, ends: 0.005 } ], upper: [ { stuff: blackLacquer, from: 0.05, to: 0.965, keel: 0.3 }, { stuff: bronze, from: 0.8, to: 0.9, off: 0.1, wall: 0.004, bead: 0.002 } ], lower: [ { stuff: blackLacquer, from: 0.03, to: 0.975, keel: 0.3 } ], foot: [ { stuff: blackIron, from: 0.01, to: 1, keel: 0.3 } ] },
		joints: { trunk: null, tail: null, head: null, limb: { as: 'hinge', r: 1.05, half: 1.15, cheeks: { r: 1.05, thick: 0.004, ringed: true }, stuff: blackIron, pins: bronze }, foot: { as: 'hinge', r: 1.1, half: 1.2, stuff: blackIron, pins: bronze } },
		mounts: [ { on: 'chest', at: 0.46, turn: 0, as: 'ring', size: 0.036, high: 0.01, stuff: bronze }, { on: 'chest', at: 0.46, turn: 0, as: 'stone', size: 0.02, high: 0.012, stuff: leafJade }, ...[ 0.06, - 0.06, 0.15, - 0.15 ].map( ( turn, k ) => ( { on: 'head', at: k < 2 ? 0.66 : 0.4, turn, as: 'stone', size: k < 2 ? 0.013 : 0.01, high: 0.008, stuff: leafJade } as const ) ) ],
	} ),
	/** a dragon of iron rings, each let into the next, that winds as a snake does */
	ironDragon: machineOf( {
		frame: serpent( { long: 1.7, count: 30, legs: [ 8, 19 ], girth: 1.12 } ), coarse: 1.2,
		covers: { ring: [ { stuff: darkBronze, from: - 0.3, to: 1.04, off: - 0.12, wall: 0.002, flare: - 0.06 }, { stuff: blackIron, from: - 0.12, to: 0.98, plates: 1, flare: 0.13, wall: 0.0022, bead: 0.0016, round: [ 0, 0.68 ], keel: 0.12, bands: [ { at: 0.5, wide: 0.7, of: [ 'hooks' ], times: 5 } ] }, { stuff: bronze, from: - 0.1, to: 0.96, flare: 0.1, wall: 0.002, round: [ 0.5, 0.36 ], off: - 0.02 } ], head: null, jaw: null, legUpper: [ { stuff: blackIron, from: 0, to: 0.96, ends: 0.003 } ], legLower: [ { stuff: blackIron, from: 0.06, to: 0.98, ends: 0.003 } ], toes: null },
		joints: { trunk: null, head: null, jaw: null, toes: null, limb: { as: 'hinge', r: 0.9, half: 1.05, cheeks: { r: 1.1, thick: 0.002 }, stuff: bronze, pins: bronze } },
		head: { of: { as: 'hound', horns: true, snout: 1.05 }, skull: blackIron, face: bronze, trim: bronze, glass: gilt, teeth: bone, jaw: blackIron }, ends: paws( blackIron, bronze ),
		mounts: [ { on: 'ring', at: 0.5, turn: 0, off: 0.1, as: 'spike', size: 0.006, high: 0.02, stuff: bronze } ],
	} ),
	/** a doll of peach wood no longer than a hand is broad twice, that takes upon itself what was meant for somebody */
	doll: machineOf( {
		frame: man( { high: 0.24, head: 1.7, neck: 0.8, legs: 0.86, hands: 1.2, feet: 1.2, armGirth: 1.25, legGirth: 1.25, girth: 1.15 } ), coarse: 0.55,
		covers: { hips: [ { stuff: 'cypress', from: - 0.36, to: 0.9, ends: 0.003 } ], spine: [ { stuff: 'cypress', from: - 0.2, to: 1, ends: 0.002, off: - 0.08 }, { stuff: redLacquer, from: 0.3, to: 0.62, off: 0.04, wall: 0.0018 } ], chest: [ { stuff: 'cypress', from: - 0.42, to: 1.02, ends: 0.003 } ], neck: [ { stuff: 'cypress', from: - 0.1, to: 1.1 } ], shoulder: null, pad: null, skirt: null, limb: [ { stuff: 'cypress', from: 0.1, to: 0.93, ends: 0.0012 } ], hand: [ { stuff: 'cypress', from: - 0.05, to: 1.5, square: 2.4, ends: 0.003 } ], finger: null, foot: [ { stuff: 'cypress', from: - 0.3, to: 1.5, square: 2.4, ends: 0.002 } ], toes: null },
		joints: { trunk: null, neck: null, head: null, finger: null, toes: null, hand: null, foot: null, plate: null, limb: { as: 'ball', r: 0.92, stuff: 'cypress' } },
		head: { of: { as: 'mask' }, skull: 'cypress', face: 'cypress', trim: redLacquer },
	} ),
} satisfies Record<string, Item>;
