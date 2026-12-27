// Which coral lives where on a reef, and how thickly ( render/reef/Reef.ts reads this ).
//
// Tables, palms, antlers and fingers on the bright crest; balls, roses, plates and flowers down the
// slope; fans and whips where the water comes from; sponges, soft corals and sea squirts out of the
// light; a few things in the sand. What is loud in colour is rare. Below five metres the crest's kinds
// thin out and the great weeds take the stones; the turtle grass keeps a strip of bare sand between
// itself and the reef, as wide as the fish that eat it dare to go.
import type { CoralNumbers, Reef } from '../../../packages/render/reef.ts';
import { REEF } from './index.ts';
import { bed, rock } from './Rock.ts';

/** how many colours a kind comes in: its surfaces say it */
const formsOf = ( { surfaces }: CoralNumbers ) => 1 + Math.max( ...Object.values( surfaces ).map( ( { forms = [] } ) => forms.length ) );

const standing: Reef[ 'standing' ] = [
	{ coral: 'table', depth: [ 0.4, 5.6 ], seeds: 3, round: 0.27, foot: 0.1, light: [ 0.72, 1 ], facing: [ 0.5, 1 ], per: 1.6, clump: 1.1, share: 0.4, size: [ 0.55, 1.5 ], up: 0.92, sunk: 0.06, glows: 0.85 },
	{ coral: 'elkhorn', depth: [ 0.4, 4.8 ], seeds: 3, round: 0.24, foot: 0.17, light: [ 0.65, 1 ], facing: [ 0.35, 1 ], per: 2, clump: 0.9, share: 0.3, size: [ 0.5, 1.4 ], up: 0.85, sunk: 0.08, glows: 0.45 },
	{ coral: 'staghorn', depth: [ 0.4, 5.6 ], seeds: 3, round: 0.25, foot: 0.13, light: [ 0.5, 1 ], facing: [ 0.2, 1 ], per: 4, clump: 0.8, share: 0.4, size: [ 0.4, 1.3 ], up: 0.7, sunk: 0.03, glows: 0.6 },
	{ coral: 'fingers', seeds: 2, round: 0.21, foot: 0.17, light: [ 0.4, 1 ], facing: [ 0.3, 1 ], per: 6, clump: 0.6, share: 0.3, size: [ 0.3, 0.95 ], up: 0.6, sunk: 0.045, glows: 0.5 },
	{ coral: 'clam', seeds: 2, round: 0.3, foot: 0.24, light: [ 0.55, 1 ], facing: [ 0.6, 1 ], per: 1, clump: 1, share: 0.13, size: [ 0.7, 1.2 ], up: 0.7, sunk: 0.04, glows: 0.8 },
	{ coral: 'brain', seeds: 2, round: 0.22, foot: 0.24, light: [ 0.3, 1 ], facing: [ 0.1, 1 ], per: 3, clump: 0.7, share: 0.13, size: [ 0.3, 1 ], up: 0.35, sunk: 0.05, glows: 0.6 },
	{ coral: 'stars', seeds: 2, round: 0.22, foot: 0.22, light: [ 0.25, 0.95 ], facing: [ 0.1, 1 ], per: 3, clump: 0.6, share: 0.12, size: [ 0.35, 1 ], up: 0.35, sunk: 0.05, glows: 0.8 },
	{ coral: 'rose', seeds: 2, round: 0.27, foot: 0.09, light: [ 0.25, 0.95 ], facing: [ - 0.1, 0.95 ], per: 3, clump: 0.8, share: 0.18, size: [ 0.4, 1.3 ], up: 0.45, sunk: 0.02, glows: 0.7 },
	{ coral: 'ribbon', seeds: 2, round: 0.22, foot: 0.2, light: [ 0.3, 1 ], facing: [ 0.3, 1 ], per: 3, clump: 0.6, share: 0.1, size: [ 0.5, 1.3 ], up: 0.4, sunk: 0.03, glows: 0.7 },
	{ coral: 'discs', seeds: 2, round: 0.18, foot: 0.14, light: [ 0.2, 0.9 ], facing: [ 0, 1 ], per: 5, clump: 0.6, share: 0.13, size: [ 0.5, 1.2 ], up: 0.3, sunk: 0.02, glows: 0.8 },
	{ coral: 'crowns', seeds: 2, round: 0.15, foot: 0.13, light: [ 0.15, 0.9 ], facing: [ - 0.2, 1 ], per: 7, clump: 0.5, share: 0.14, size: [ 0.5, 1.2 ], up: 0.3, sunk: 0.02, glows: 0.9 },
	{ coral: 'lips', seeds: 2, round: 0.2, foot: 0.17, light: [ 0.2, 0.9 ], facing: [ 0.1, 1 ], per: 4, clump: 0.5, share: 0.05, size: [ 0.6, 1.1 ], up: 0.3, sunk: 0.02, glows: 0.7 },
	{ coral: 'seafan', seeds: 3, round: 0.24, foot: 0.05, light: [ 0.25, 1 ], facing: [ - 0.25, 0.85 ], swept: [ 0.2, 1 ], faces: true, per: 2.5, clump: 0.9, share: 0.24, size: [ 0.4, 1.15 ], up: 0.75, sunk: 0.02, glows: 0.35 },
	{ coral: 'whips', seeds: 2, round: 0.17, foot: 0.07, light: [ 0.3, 1 ], facing: [ 0.15, 1 ], swept: [ - 0.1, 1 ], per: 3, clump: 0.8, share: 0.15, size: [ 0.6, 1.25 ], up: 0.85, sunk: 0.02, glows: 0.5 },
	{ coral: 'sealily', seeds: 2, round: 0.2, foot: 0.02, light: [ 0.3, 1 ], facing: [ 0.3, 1 ], swept: [ - 0.1, 1 ], per: 2.5, clump: 0.7, share: 0.06, size: [ 0.55, 1 ], up: 0.95, sunk: 0.01, glows: 0.6 },
	{ coral: 'softbush', seeds: 2, round: 0.24, foot: 0.05, light: [ 0.1, 0.75 ], facing: [ - 0.6, 0.65 ], per: 4, clump: 0.6, share: 0.13, size: [ 0.5, 1.25 ], up: 0.35, sunk: 0.01, glows: 0.5 },
	{ coral: 'olivetubes', seeds: 2, round: 0.23, foot: 0.09, light: [ 0.15, 0.75 ], facing: [ - 0.1, 1 ], per: 3, clump: 0.8, share: 0.13, size: [ 0.6, 1.4 ], up: 0.75, sunk: 0.02, glows: 0.5 },
	{ coral: 'greytubes', seeds: 2, round: 0.16, foot: 0.13, light: [ 0, 0.6 ], facing: [ - 0.7, 0.6 ], per: 7, clump: 0.5, share: 0.24, size: [ 0.4, 1.1 ], up: 0.3, sunk: 0.02, glows: 0.7 },
	{ coral: 'squirts', seeds: 2, round: 0.15, foot: 0.13, light: [ 0, 0.45 ], facing: [ - 1, - 0.2 ], per: 9, clump: 0.6, share: 0.4, size: [ 0.6, 1.4 ], up: 0, sunk: 0.03, glows: 0.8 },
	{ coral: 'featherstar', seeds: 2, round: 0.15, foot: 0.01, light: [ 0.4, 1 ], facing: [ 0.2, 1 ], per: 3, clump: 0.7, share: 0.14, size: [ 0.6, 1.2 ], up: 0.6, sunk: 0, glows: 0.5 },
	{ coral: 'redspines', seeds: 2, round: 0.19, foot: 0.16, light: [ 0.2, 0.95 ], facing: [ 0.1, 1 ], per: 3, clump: 0.5, share: 0.07, size: [ 0.6, 1.3 ], up: 0.1, sunk: 0.03, glows: 0.5 },
	{ coral: 'pinkanemone', seeds: 2, round: 0.2, foot: 0.11, light: [ 0.35, 1 ], facing: [ 0.3, 1 ], per: 3, clump: 0.5, share: 0.07, size: [ 0.6, 1.25 ], up: 0.2, sunk: 0.01, glows: 0.7 },
	{ coral: 'bandedanemone', seeds: 2, round: 0.18, foot: 0.07, light: [ 0.2, 0.9 ], facing: [ 0.2, 1 ], per: 3, clump: 0.5, share: 0.06, size: [ 0.6, 1.2 ], up: 0.2, sunk: 0.01, glows: 0.8 },
	{ coral: 'bluedaisies', seeds: 2, round: 0.17, foot: 0.14, light: [ 0.1, 0.8 ], facing: [ - 0.2, 1 ], per: 5, clump: 0.5, share: 0.07, size: [ 0.5, 1.1 ], up: 0, sunk: 0.03, glows: 0.9 },
	{ coral: 'seapen', seeds: 3, round: 0.13, foot: 0, light: [ 0, 1 ], facing: [ 0, 1 ], sand: [ 0.25, 3 ], faces: true, per: 1.6, clump: 1, share: 0.13, size: [ 0.6, 1.3 ], up: 1, sunk: 0, glows: 0.8 },
	{ coral: 'tubeanemone', seeds: 2, round: 0.2, foot: 0, light: [ 0, 1 ], facing: [ 0, 1 ], sand: [ 0.2, 2.5 ], per: 1, clump: 1.2, share: 0.13, size: [ 0.7, 1.2 ], up: 1, sunk: 0.04, glows: 0.7 },
	{ coral: 'great-kelp', plant: true, seeds: 3, tall: 8.6, depth: [ 5, 14 ], round: 0.9, foot: 0.34, light: [ 0.45, 1 ], facing: [ 0.35, 1 ], per: 1.1, clump: 2.6, share: 0.62, size: [ 0.5, 1 ], up: 1, sunk: 0.03, glows: 0 },
	{ coral: 'horned-stalk', plant: true, seeds: 3, tall: 4.7, depth: [ 5, 14 ], round: 0.8, foot: 0.16, light: [ 0.45, 1 ], facing: [ 0.35, 1 ], per: 0.35, clump: 2, share: 0.3, size: [ 0.55, 1.05 ], up: 1, sunk: 0.03, glows: 0 },
	{ coral: 'float-weed', plant: true, seeds: 3, tall: 1.7, depth: [ 1.6, 9 ], round: 0.4, foot: 0.12, light: [ 0.5, 1 ], facing: [ 0.35, 1 ], per: 2.5, clump: 1.1, share: 0.14, size: [ 0.35, 0.8 ], up: 1, sunk: 0.02, glows: 0 },
	{ coral: 'shining-sward', plant: true, seeds: 4, depth: [ 3.2, 14 ], round: 0.2, foot: 0.24, light: [ 0.3, 0.95 ], facing: [ 0.25, 1 ], per: 12, clump: 1.2, share: 0.12, size: [ 0.35, 0.75 ], up: 0.6, sunk: 0.02, glows: 1 },
	{ coral: 'turtle-grass', plant: true, seeds: 4, tall: 0.7, depth: [ 0.8, 9 ], round: 0.17, foot: 0, light: [ 0, 1 ], facing: [ 0, 1 ], sand: [ 0.9, 12 ], per: 16, clump: 2.2, share: 0.42, size: [ 0.6, 1.15 ], up: 1, sunk: 0.02, glows: 0 },
	{ coral: 'scallop', seeds: 2, round: 0.25, foot: 0, light: [ 0, 1 ], facing: [ 0, 1 ], sand: [ 0.25, 2 ], per: 0.5, clump: 1.5, share: 0.18, size: [ 0.8, 1.25 ], up: 1, sunk: 0, glows: 0 },
];

export const reef: Reef = {
	rock, bed, lit: { over: 0.75, share: 0.58 },
	standing: standing.map( ( s ) => s.plant ? s : { ...s, forms: formsOf( REEF[ s.coral ] ) } ),
};
