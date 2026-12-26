// The phoenix ( 凤凰, Shanhaijing: "its shape is like a cock's, five-coloured and patterned ... it sings and dances by
// itself" ): a crane's height and bearing in a golden pheasant's colours. A golden head with a crest of threads, a cape
// barred with night blue, a scarlet breast, a green mantle, a golden rump; blue wings under crimson, and eight plumes, each
// with an eye at its end. It stands 1.3 m high. Its numbers are the units of the raven it is made of
// ( tools/island/creature/measures/fenghuang.mjs ).
import type { Kind } from '../../render/creature/Creature.ts';
import type { Trail } from '../../render/creature/Trail.ts';
import { bird, fly, perch, spread, type Carries } from './Birds.ts';
import { ARM, coverts, feather } from './Quills.ts';

const UNIT = 0.0026, TALL = 235, LINKS = 9;

/** Upright, its neck in a curve, its train on the ground behind it. */
const BEARING: Carries = { hips: - 16, trunk: - 24, neck: - 50, nose: 4 };

const OVER = coverts( { greater: 'greater', median: 'median', lesser: 'lesser', under: 'under' } );

/** Four plumes to either side, the middle ones the longest: they leave the tail in one stream and part toward their ends. */
const TRAINS: Trail[] = [ 0.03, 0.1, 0.19, 0.3 ].map( ( aside, k ) => ( {
	bones: Array.from( { length: LINKS }, ( _, i ) => `plume${ 'ABCD'[ k ] }${ i + 1 }` ), both: true, swing: [ 1.7, 0.75 ], damp: 0.62, weight: 0.42,
	hang: { way: [ aside, 0.16 - 0.05 * k, - 1 ], mid: [ 1.3 * aside, - 0.5, - 1 ], tip: [ 2.1 * aside, - 0.2, - 1 ] }, sway: { far: [ 7, 9 ], often: 0.3 + 0.04 * k, from: 0.21 * k },
} ) );

export const FENGHUANG: Kind = {
	name: 'fenghuang',
	unit: UNIT,
	eyes: { iris: [ 0.3, 0.05, 0.008 ], inner: [ 0.72, 0.36, 0.05 ], broad: 0.86, pupil: [ 0.42, 0.42 ], white: [ 0.03, 0.016, 0.012 ], threads: 0.9 },
	plumage: {
		inks: {
			root: { colour: [ 0.05, 0.03, 0.022 ] },
			gold: { colour: [ 0.7, 0.37, 0.045 ], vary: 0.14, lustre: 0.16 },
			straw: { colour: [ 0.8, 0.58, 0.2 ], vary: 0.1, lustre: 0.12 },
			ember: { colour: [ 0.62, 0.15, 0.014 ], vary: 0.14, lustre: 0.08 },
			scarlet: { colour: [ 0.43, 0.026, 0.01 ], vary: 0.16, lustre: 0.06 },
			crimson: { colour: [ 0.2, 0.01, 0.014 ], vary: 0.16, lustre: 0.14 },
			night: { colour: [ 0.01, 0.014, 0.04 ], vary: 0.1, lustre: 0.55 },
			sapphire: { colour: [ 0.014, 0.05, 0.25 ], vary: 0.14, lustre: 0.75 },
			teal: { colour: [ 0.012, 0.15, 0.14 ], vary: 0.14, lustre: 0.8 },
			leaf: { colour: [ 0.03, 0.14, 0.035 ], vary: 0.18, lustre: 0.75 },
			bronze: { colour: [ 0.2, 0.13, 0.02 ], vary: 0.16, lustre: 0.6 },
		},
		sorts: {
			face: feather( 'contour', [ { ink: 'scarlet' }, { ink: 'ember', edge: 0.3, soft: 0.1, share: 0.6 } ] ),
			line: feather( 'contour', [ { ink: 'night' } ] ),
			crown: feather( 'contour', [ { ink: 'root' }, { ink: 'gold', along: [ 0.35, 1 ], soft: 0.08 }, { ink: 'straw', along: [ 0.75, 1 ], soft: 0.12, share: 0.6 } ] ),
			throat: feather( 'contour', [ { ink: 'root' }, { ink: 'ember', along: [ 0.35, 1 ], soft: 0.1 }, { ink: 'gold', edge: 0.3, soft: 0.1, share: 0.6 } ] ),
			// ( each of the cape's ends in a bar of night between two of gold: together they are its rings )
			cape: feather( 'tile', [ { ink: 'root' }, { ink: 'ember', along: [ 0.3, 1 ], soft: 0.08 }, { ink: 'gold', along: [ 0.62, 1 ], soft: 0.08, share: 0.75 }, { ink: 'night', along: [ 0.84, 0.925 ], soft: 0.02 } ] ),
			mantle: feather( 'contour', [ { ink: 'root' }, { ink: 'leaf', along: [ 0.36, 1 ], soft: 0.08 }, { ink: 'teal', spot: [ 0.72, 0, 0.2, 0.5 ], soft: 0.08, share: 0.7 }, { ink: 'night', edge: 0.26, soft: 0.06 }, { ink: 'gold', edge: 0.07, soft: 0.04, share: 0.7 } ] ),
			rump: feather( 'hackle', [ { ink: 'root' }, { ink: 'gold', along: [ 0.25, 1 ], soft: 0.1 }, { ink: 'ember', along: [ 0.7, 1 ], soft: 0.14, share: 0.5 } ] ),
			breast: feather( 'contour', [ { ink: 'root' }, { ink: 'scarlet', along: [ 0.4, 1 ], soft: 0.1 }, { ink: 'ember', edge: 0.16, soft: 0.08, share: 0.45 } ] ),
			belly: feather( 'downy', [ { ink: 'root' }, { ink: 'crimson', along: [ 0.35, 1 ], soft: 0.14 }, { ink: 'scarlet', along: [ 0.7, 1 ], soft: 0.15, share: 0.6 } ] ),
			crest: feather( 'filament', [ { ink: 'gold' }, { ink: 'straw', along: [ 0.4, 0.84 ], soft: 0.1, share: 0.7 }, { ink: 'scarlet', along: [ 0.86, 1 ], soft: 0.03 } ] ),
			lesser: feather( 'covert', [ { ink: 'root' }, { ink: 'crimson', along: [ 0.25, 1 ], soft: 0.1 }, { ink: 'scarlet', spot: [ 0.74, 0, 0.24, 0.6 ], soft: 0.1, share: 0.7 }, { ink: 'gold', edge: 0.16, soft: 0.05, share: 0.8 } ] ),
			median: feather( 'covert', [ { ink: 'crimson' }, { ink: 'ember', along: [ 0.45, 1 ], soft: 0.14 }, { ink: 'night', along: [ 0.8, 0.89 ], soft: 0.02 }, { ink: 'straw', along: [ 0.9, 1 ], soft: 0.02, share: 0.85 } ] ),
			greater: feather( 'covert', [ { ink: 'crimson' }, { ink: 'teal', along: [ 0.42, 1 ], soft: 0.12 }, { ink: 'night', along: [ 0.82, 0.92 ], soft: 0.03 }, { ink: 'gold', along: [ 0.93, 1 ], soft: 0.02, share: 0.9 } ], { vane: [ [ 0, 0.015, 0.02 ], [ 0.15, 0.06, 0.09 ], [ 0.5, 0.085, 0.13 ], [ 0.85, 0.08, 0.12 ], [ 0.96, 0.045, 0.06 ], [ 1, 0.006, 0.006 ] ] } ),
			under: feather( 'covert', [ { ink: 'root' }, { ink: 'ember', along: [ 0.2, 1 ], soft: 0.1 }, { ink: 'gold', edge: 0.2, soft: 0.08, share: 0.6 } ] ),
			primary: feather( 'primary', [ { ink: 'crimson' }, { ink: 'night', along: [ 0.55, 1 ], soft: 0.14, share: 0.9 }, { ink: 'gold', across: [ - 1, - 0.55 ], soft: 0.12, share: 0.8 }, { ink: 'scarlet', across: [ 0.3, 1 ], along: [ 0.1, 0.55 ], soft: 0.12, share: 0.6 } ] ),
			secondary: feather( 'secondary', [ { ink: 'sapphire' }, { ink: 'crimson', across: [ 0.35, 1 ], soft: 0.16, share: 0.85 }, { ink: 'night', along: [ 0.84, 0.94 ], soft: 0.03 }, { ink: 'gold', along: [ 0.945, 1 ], soft: 0.012, share: 0.9 } ] ),
			rectrix: feather( 'rectrix', [ { ink: 'crimson' }, { ink: 'scarlet', across: [ 0.2, 1 ], soft: 0.2, share: 0.7 }, { ink: 'gold', edge: 0.18, soft: 0.06, share: 0.8 }, { ink: 'night', along: [ 0.86, 0.94 ], soft: 0.03 } ] ),
			plume: feather( 'plume', [
				{ ink: 'crimson' }, { ink: 'scarlet', along: [ 0.08, 0.5 ], soft: 0.08, share: 0.8 }, { ink: 'ember', along: [ 0.3, 0.8 ], soft: 0.14, share: 0.75 }, { ink: 'gold', along: [ 0.55, 1 ], soft: 0.14 }, { ink: 'bronze', across: [ - 0.45, 0.45 ], along: [ 0.3, 0.88 ], soft: 0.12, share: 0.7 },
				// ( the eye: rings of leaf green, bronze and teal round a dark heart )
				{ ink: 'leaf', spot: [ 0.93, 0, 0.05, 0.92 ], soft: 0.008 }, { ink: 'bronze', spot: [ 0.934, 0, 0.038, 0.74 ], soft: 0.006 }, { ink: 'teal', spot: [ 0.938, 0, 0.028, 0.58 ], soft: 0.005 }, { ink: 'night', spot: [ 0.944, 0, 0.016, 0.36 ], soft: 0.004 },
			] ),
		},
		cloak: [
			{
				broad: 1, over: 3.5, lift: 13, sag: 0.25,
				long: { bridge: 2.4, face: 2.3, brow: 2.6, crown: 3.2, cheek: 3, jowl: 3.2, jaw: 2.8, throat: 4, nape: 5.4, ruff: 5.4, bib: 5.2, back: 8.4, rump: 9, flank: 9, breast: 7.6, belly: 9, thigh: 7, knee: 5, shank: 3.6, tailRoot: 9, wing: 5.4, wingTip: 4.4, wingUnder: 5.4 },
				sorts: [
					{ tones: { breast: 1 } },
					{ tones: { lesser: 1 }, where: { on: 'wing' } },
					{ tones: { under: 1 }, where: { on: 'wing', high: [ - 1, 0 ], soft: 0.1 } },
					{ tones: { crown: 1 }, where: [ { on: 'head' }, { on: 'neck', along: [ 0, 0.2 ], soft: 0.1 } ] },
					{ tones: { throat: 1 }, where: { on: [ 'head', 'neck' ], high: [ - 1, - 0.45 ], soft: 0.12 } },
					{ tones: { cape: 1 }, where: { on: 'neck', along: [ 0.12, 1 ], high: [ - 0.5, 1 ], soft: 0.1 } },
					{ tones: { cape: 1 }, where: { on: 'trunk', along: [ 0, 0.08 ], high: [ 0, 1 ], soft: 0.05 } },
					{ tones: { mantle: 1 }, where: { on: 'trunk', along: [ 0.06, 0.52 ], high: [ 0.1, 1 ], soft: 0.06 } },
					{ tones: { rump: 1 }, where: [ { on: 'trunk', along: [ 0.52, 1 ], high: [ 0.15, 1 ], soft: 0.06 }, { on: 'tail', high: [ 0, 1 ] } ] },
					{ tones: { belly: 1 }, where: [ { on: 'trunk', along: [ 0.6, 1 ], high: [ - 1, - 0.4 ], soft: 0.1 }, { on: 'hind' }, { on: 'tail', high: [ - 1, 0 ] } ] },
					{ tones: { face: 1 }, where: { beside: [ 'eye', 2.1 ], soft: 0.1 } },
					// a dark line from the beak through the eye and on behind it, drawn up
					{ tones: { line: 1 }, where: { on: 'head', line: [ [ - 2.4, - 0.5, 0.16 ], [ - 1, - 0.1, 0.3 ], [ 1, 0.3, 0.34 ], [ 2.6, 1, 0.12 ] ], soft: 0.08 } },
				],
			},
			// the crest: threads from the back of its crown, bent back
			{ where: { on: 'head', along: [ 1.14, 1.86 ], high: [ 0.82, 1 ], soft: 0.05 }, broad: 1, over: 23, lift: 40, sag: 0, wild: 0.8, long: { brow: 4.2, crown: 4.8 }, sorts: [ { tones: { crest: 1 } } ] },
		],
		fans: [
			{ quill: 'primary', sorts: [ [ 1, 'primary' ] ], broad: 1.12, tilt: 7, arm: ARM, thick: 5, rows: OVER.hand },
			{ quill: 'secondary', sorts: [ [ 1, 'secondary' ] ], broad: 1.05, tilt: 8, arm: ARM, thick: 6, rows: OVER.forearm },
			{ quill: 'tertial', sorts: [ [ 1, 'secondary' ] ], broad: 1.2, tilt: 8, arm: ARM, thick: 7, rows: OVER.upperArm },
			{ quill: 'rectrix', sorts: [ [ 1, 'rectrix' ] ], tilt: 5, rows: [ { at: 0.02, long: [ 0.5, 0.55 ], many: 2, sort: 'rump', lift: 6 }, { at: 0.06, long: [ 0.34, 0.4 ], many: 2, sort: 'belly', lift: 6, under: true } ] },
		],
		trains: [ 'A', 'B', 'C', 'D' ].map( ( k ) => ( { chain: `plume${ k }`, sort: 'plume', tilt: 0 } ) ),
		rough: 0.4, through: 0.28, film: [ 400, 450 ],
	},
	hide: {
		skin: { colour: [ 0.14, 0.05, 0.035 ], rough: 0.7 }, lid: { colour: [ 0.05, 0.02, 0.018 ], rough: 0.5 }, beak: { colour: [ 0.13, 0.066, 0.022 ], rough: 0.26 }, inside: { colour: [ 0.3, 0.1, 0.09 ], rough: 0.4, wet: 0.6 },
		leg: { colour: [ 0.36, 0.17, 0.035 ], rough: 0.45, grain: [ 0.5, 1.6 ] }, claw: { colour: [ 0.03, 0.02, 0.016 ], rough: 0.28 },
	},
	build: bird( { out: 3, stack: 0.8, slope: 20 } ),
	flights: { fly: fly( TALL, UNIT, { speed: 4.4, beats: 1.15, high: 2.6 } ) },
	// ( on the ground its train lies behind it; from a rock or a branch it hangs )
	acts: { look: perch( { ...BEARING, trail: [ 16, 4, 0, 0 ] } ), spread: spread( TALL, { ...BEARING, trail: [ 16, 4, 0, 0 ] } ), perched: perch( { ...BEARING, trail: [ - 34, - 26, 0, 0 ] } ) },
	trails: TRAINS,
	breath: 0.4,
};
