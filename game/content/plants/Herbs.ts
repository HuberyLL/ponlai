// The herbs of a physic garden: what the old herbals (Shennong bencao jing, Bencao gangmu) set store by, each at
// its real size and in the dress of the season it is gathered in. In a garden of those who cultivate the
// same kinds stand in beds, only older: the older a herb, the more leaves its whorl has and the darker they are.
import type { Blade, Cluster, PlantNumbers, Rind, Ring, Sheet, Shoot, Turned } from '../../../packages/render/plants.ts';
import { POLLEN, petal, stamens } from './Blossom.ts';
import { ROUND_LEAF } from './Ground.ts';
import { stalk } from './Stalk.ts';
import { ROOTLET, VINE } from './Vines.ts';

/** a herb's leaf: colours by age, what its outline is, and what else is its own */
export const herb = ( ages: Sheet[ 'ages' ], outline: Blade[ 'outline' ], aspect: number, paint: Partial<Sheet[ 'paint' ]> = {}, own: Partial<Sheet> = {} ): Sheet => {

	const { paint: usual, ...sheet } = ROUND_LEAF.surfaces.herb as Sheet;
	return { ...sheet, ages, paint: { ...usual, outline, aspect, size: 1024, ...paint }, ...own };

};
/** a herb's stem: its colours by age */
export const stem = ( ages: Rind[ 'ages' ], own: Partial<Rind> = {} ): Rind => ( { ...ROUND_LEAF.surfaces.stalk as Rind, ages, ...own } );
/** a leaf like a hand: a stalk, and at its end leaflets in pairs, the hindmost the smallest, with one in front */
export const hand = ( leaflet: Blade, petiole: number, pairs: number, own: Partial<Shoot> = {} ): Shoot => ( {
	kind: 'shoot', length: petiole, radius: [ petiole * 0.019, petiole * 0.014 ], surface: 'stalk', sides: 7, steps: 12, bend: { arc: 0.35, wander: 0.08 }, bare: 0.965, rank: 'pairs', count: pairs, crowd: 1,
	outline: { widest: 0.95, base: 0.7, tip: 0.3, foot: 0.42, end: 0.95 }, angle: [ 1.85, 0.82 ], member: leaflet, terminal: true, vary: 0.1, ...own,
} );
/** one of something, straight on from what bears it */
export const one = ( member: Ring[ 'member' ], own: Partial<Ring> = {} ): Ring => ( { kind: 'ring', count: [ 1, 1 ], member, rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.4, 0.4 ], vary: 0.1, ...own } );
/** what stands together at one place along a line, a joint's whorl or a bunch: on a stub that goes under in the line */
const bunch = ( rings: Ring[] ): Shoot => stalk( { length: 0.0015, radius: [ 0.0007, 0.0007 ], surface: 'stalk', sides: 4, steps: 1, vary: 0.05, terminal: { kind: 'cluster', rings } } );
/** a herb that comes up in so many stems */
const clump = ( name: string, rings: Ring[], surfaces: PlantNumbers[ 'surfaces' ], own: { crowns?: [ number, number ]; spread?: number; vary?: number; perched?: boolean } = {} ): PlantNumbers => ( { name, habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.12, ...own, rings, surfaces } );

const GREEN: Sheet[ 'ages' ] = [ [ 0.2, 0.3, 0.06 ], [ 0.105, 0.18, 0.04 ], [ 0.05, 0.105, 0.028 ], [ 0.16, 0.155, 0.04 ], [ 0.24, 0.14, 0.045 ], [ 0.1, 0.06, 0.032 ] ];
const GREEN_STEM: Rind[ 'ages' ] = [ [ 0.2, 0.27, 0.075 ], [ 0.16, 0.22, 0.06 ], [ 0.14, 0.17, 0.055 ], [ 0.17, 0.13, 0.055 ], [ 0.13, 0.085, 0.045 ], [ 0.065, 0.045, 0.03 ] ];
/** a berry's skin, full of juice: colours by age */
export const berry = ( ages: Rind[ 'ages' ], tint: [ number, number, number ], own: Partial<Rind> = {} ): Rind => ( {
	kind: 'rind', ages, gloss: 0.2, shine: 0.6, paint: { fibres: 10, long: 2, rough: 0.15, pits: 0.3, size: 128 }, relief: 0.00006, mottle: 0.2, flesh: { share: 0.5, deep: 0.003, tint }, ...own,
} );
export const BERRY: Turned = { kind: 'turned', surface: 'berry', length: 0.0085, radius: 0.0046, section: [ [ 0, 0.2 ], [ 0.06, 0.6 ], [ 0.3, 0.98 ], [ 0.65, 0.96 ], [ 0.92, 0.55 ], [ 1, 0.12 ], [ 0.97, 0 ] ], rows: 2, sides: 16, vary: 0.16 };

// ---- ginseng (Panax ginseng): one stem of 40 to 60 cm, at its top a whorl of four to six leaves like hands, each of five toothed leaflets of 5 to 14 cm; over them on a bare stalk an umbel of red berries
const GINSENG_OUTLINE = { widest: 0.56, base: 0.85, tip: 0.72, foot: 0.02 };
const GINSENG_LEAFLET: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.128, width: 0.05, outline: GINSENG_OUTLINE, rows: 96, columns: 12, margin: { kind: 'teeth', count: 24, depth: 0.055, uneven: 0.3, keen: 1.4, from: 0.14 }, bend: { arc: 0.6, weight: 0.24, twist: 0.12, wander: 0.05 }, fold: 0.26, cup: - 0.25,
	wave: { count: 2, height: 0.05 }, pucker: { count: 8, height: 0.055, climb: 1 }, ages: { tip: 0.05, edge: 0.05 }, torn: { count: 0.15, depth: 0.4 }, stalk: { length: 0.014, radius: 0.0009, surface: 'stalk' }, rib: { radius: 0.0009, surface: 'stalk' }, tiles: 2, vary: 0.16,
};
const UMBEL: Cluster = { kind: 'cluster', rings: [ { kind: 'ring', count: [ 26, 40 ], member: stalk( { length: 0.019, radius: [ 0.00055, 0.0007 ], surface: 'stalk', sides: 4, steps: 5, bend: { arc: 0.12, wander: 0.1 }, vary: 0.16, terminal: BERRY } ), rise: [ 1.5, - 0.5 ], radius: [ 0, 0.0018 ], drop: [ 0, 0.002 ], size: [ 1.05, 0.9 ], age: [ 0.42, 0.36 ], vary: 0.12 } ] };
const GINSENG_STEM = stalk( {
	length: 0.36, radius: [ 0.0042, 0.0032 ], surface: 'stalk', sides: 10, steps: 18, groove: 0.1, bend: { arc: 0.12, wander: 0.08, waves: 1.3 }, vary: 0.14,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 4, 6 ], even: true, member: hand( GINSENG_LEAFLET, 0.095, 2 ), rise: [ 0.62, 0.42 ], radius: [ 0.002, 0.0026 ], size: [ 1.05, 0.9 ], age: [ 0.34, 0.5 ], lightness: [ 1.08, 0.92 ], vary: 0.14 },
		one( stalk( { length: 0.2, radius: [ 0.0019, 0.0016 ], surface: 'stalk', sides: 7, steps: 12, bend: { arc: 0.1, wander: 0.08 }, vary: 0.15, terminal: UMBEL } ) ),
	] },
} );
const GINSENG_SURFACES: PlantNumbers[ 'surfaces' ] = {
	leaf: herb( GREEN, GINSENG_OUTLINE, 2.56, { pairs: 9, climb: 1, net: 24, tiles: 2 }, { gloss: 0.45, pale: 1.4 } ), stalk: stem( [ [ 0.24, 0.26, 0.085 ], [ 0.19, 0.2, 0.06 ], [ 0.17, 0.13, 0.055 ], [ 0.16, 0.085, 0.05 ], [ 0.11, 0.065, 0.04 ], [ 0.06, 0.042, 0.03 ] ] ),
	berry: berry( [ [ 0.35, 0.36, 0.06 ], [ 0.55, 0.1, 0.03 ], [ 0.56, 0.018, 0.014 ], [ 0.4, 0.012, 0.014 ], [ 0.16, 0.012, 0.014 ], [ 0.06, 0.014, 0.014 ] ], [ 1, 0.18, 0.08 ] ),
};
export const GINSENG: PlantNumbers = clump( 'ginseng', [ { kind: 'ring', count: [ 1, 2 ], member: GINSENG_STEM, rise: [ 1.5, 1.2 ], radius: [ 0, 0.02 ], size: [ 1.1, 0.8 ], age: [ 0.45, 0.4 ], vary: 0.12 } ], GINSENG_SURFACES );

// ---- seven leaves, one flower (Paris polyphylla): a bare purple stem of 30 to 60 cm, seven leaves of 12 to 18 cm in one whorl, and on a stalk over it a green star with threads of gold and a dark heart
const PARIS_OUTLINE = { widest: 0.52, base: 0.62, tip: 0.8, foot: 0.05 };
const PARIS_LEAF: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.155, width: 0.05, outline: PARIS_OUTLINE, rows: 40, columns: 14, bend: { arc: 0.7, weight: 0.3, wander: 0.05, twist: 0.14 }, fold: 0.22, cup: - 0.3, wave: { count: 2.4, height: 0.06 }, pucker: { count: 4, height: 0.04, climb: 1.6 }, ages: { tip: 0.08, edge: 0.05 },
	torn: { count: 0.12, depth: 0.4 }, stalk: { length: 0.018, radius: 0.0013, surface: 'stalk' }, rib: { radius: 0.0011, surface: 'stalk' }, tiles: 2, vary: 0.14,
};
const SEPAL: Blade = { ...PARIS_LEAF, surface: 'sepal', length: 0.062, width: 0.0175, rows: 20, columns: 8, bend: { arc: 0.5, wander: 0.06, twist: 0.2 }, torn: undefined, stalk: { length: 0.003, radius: 0.0009, surface: 'stalk' }, rib: undefined };
const PARIS_FLOWER: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 5, 7 ], even: true, member: SEPAL, rise: [ 0.5, 0.2 ], radius: [ 0.0022, 0.0026 ], size: [ 1.05, 0.9 ], age: [ 0.24, 0.32 ], vary: 0.14 },
	{ kind: 'ring', count: [ 6, 8 ], even: true, member: stalk( { length: 0.075, radius: [ 0.0006, 0.0004 ], surface: 'thread', sides: 4, steps: 14, bend: { arc: 0.5, wander: 0.24, waves: 1.2 }, vary: 0.2 } ), rise: [ 0.75, 0.5 ], radius: [ 0.002, 0.0024 ], size: [ 1.1, 0.8 ], age: [ 0.3, 0.4 ], vary: 0.16 },
	{ ...stamens( [ 10, 14 ], 0.011, [ 1.15, 0.85 ], 'thread' ), radius: [ 0.0026, 0.0034 ] },
	one( { kind: 'turned', surface: 'heart', length: 0.0085, radius: 0.0042, section: [ [ 0, 0.4 ], [ 0.12, 0.85 ], [ 0.42, 1 ], [ 0.72, 0.62 ], [ 0.86, 0.34 ], [ 1, 0 ] ], rows: 3, sides: 20, furrows: [ { count: 5, depth: 0.12, from: 1, to: 4 } ], vary: 0.1 } ),
] };
const PARIS_STEM = stalk( {
	length: 0.38, radius: [ 0.0046, 0.0036 ], surface: 'stem', sides: 10, steps: 18, bend: { arc: 0.1, wander: 0.07, waves: 1.2 }, vary: 0.16,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 7, 7 ], even: true, member: PARIS_LEAF, rise: [ 0.42, 0.24 ], radius: [ 0.003, 0.0034 ], size: [ 1.05, 0.92 ], age: [ 0.36, 0.5 ], lightness: [ 1.06, 0.94 ], vary: 0.1 },
		one( stalk( { length: 0.13, radius: [ 0.0024, 0.0019 ], surface: 'stem', sides: 8, steps: 10, bend: { wander: 0.1 }, vary: 0.2, terminal: PARIS_FLOWER } ) ),
	] },
} );
export const SEVEN_LEAVES: PlantNumbers = clump( 'seven-leaves', [ { kind: 'ring', count: [ 1, 3 ], member: PARIS_STEM, rise: [ 1.5, 1.2 ], radius: [ 0, 0.05 ], size: [ 1.1, 0.7 ], age: [ 0.42, 0.36 ], vary: 0.14 } ], {
	leaf: herb( [ [ 0.17, 0.27, 0.06 ], [ 0.09, 0.165, 0.042 ], [ 0.042, 0.095, 0.03 ], [ 0.13, 0.135, 0.04 ], [ 0.21, 0.13, 0.045 ], [ 0.095, 0.058, 0.032 ] ], PARIS_OUTLINE, 3.1, { pairs: 5, climb: 1.7, swing: 0.9, net: 20, quilt: 0.6, tiles: 2 }, { gloss: 0.34, shine: 0.3 } ),
	sepal: herb( [ [ 0.3, 0.42, 0.075 ], [ 0.2, 0.32, 0.055 ], [ 0.12, 0.22, 0.045 ], [ 0.2, 0.19, 0.05 ], [ 0.24, 0.14, 0.05 ], [ 0.1, 0.06, 0.034 ] ], PARIS_OUTLINE, 3.5, { pairs: 4, climb: 1.7, size: 512 }, { share: 0.5 } ),
	stalk: stem( GREEN_STEM ), stem: stem( [ [ 0.2, 0.2, 0.085 ], [ 0.15, 0.1, 0.07 ], [ 0.12, 0.052, 0.06 ], [ 0.1, 0.042, 0.05 ], [ 0.075, 0.042, 0.04 ], [ 0.045, 0.03, 0.026 ] ] ),
	thread: { ...POLLEN, ages: [ [ 0.62, 0.5, 0.08 ], [ 0.58, 0.44, 0.06 ], [ 0.5, 0.34, 0.045 ], [ 0.36, 0.2, 0.04 ], [ 0.2, 0.11, 0.035 ], [ 0.09, 0.055, 0.025 ] ] }, pollen: POLLEN,
	heart: berry( [ [ 0.16, 0.06, 0.13 ], [ 0.1, 0.022, 0.085 ], [ 0.07, 0.014, 0.055 ], [ 0.05, 0.012, 0.035 ], [ 0.04, 0.014, 0.025 ], [ 0.03, 0.014, 0.018 ] ], [ 1, 0.3, 0.7 ], { gloss: 0.34, shine: 0.4 } ),
} );

// ---- Solomon's seal, the yellow essence (Polygonatum sibiricum): arched stems of 60 to 100 cm, whorls of four to six narrow leaves with hooked tips, and under every whorl pairs of pale bells tipped with green
const SEAL_OUTLINE = { widest: 0.32, base: 0.55, tip: 1.35 };
const SEAL_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.105, width: 0.0125, outline: SEAL_OUTLINE, rows: 26, columns: 6, bend: { arc: 0.6, weight: 0.4, limp: 0.9, wander: 0.08, twist: 0.2 }, fold: 0.35, cup: - 0.2, ages: { tip: 0.24, edge: 0.05, from: 0.88 }, tiles: 4, vary: 0.2 };
const BELL: Turned = {
	kind: 'turned', surface: 'bell', inside: 'bell', rim: 5, length: 0.0125, radius: 0.0032, section: [ [ 0, 0.3 ], [ 0.04, 0.72 ], [ 0.3, 0.86 ], [ 0.6, 0.74 ], [ 0.86, 0.92 ], [ 1, 1.35 ], [ 0.98, 1.24 ], [ 0.8, 0.7 ], [ 0.4, 0.55 ], [ 0.2, 0 ] ], rows: 3, sides: 24, lobes: { count: 6, depth: 0.3 }, ages: { rim: - 0.3 }, vary: 0.14,
};
const BELLS = stalk( { length: 0.019, radius: [ 0.0006, 0.0005 ], surface: 'stalk', sides: 4, steps: 8, bend: { weight: 3, limp: - 0.3, wander: 0.1 }, vary: 0.2, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 2, 3 ], member: stalk( { length: 0.008, radius: [ 0.00045, 0.0005 ], surface: 'stalk', sides: 4, steps: 5, bend: { weight: 2 }, vary: 0.2, terminal: BELL } ), rise: [ 0.9, 0.6 ], radius: [ 0, 0.0005 ], size: [ 1, 0.9 ], age: [ 0.3, 0.5 ], vary: 0.16 } ] } } );
const WHORL = bunch( [
	{ kind: 'ring', count: [ 2, 3 ], even: true, member: SEAL_LEAF, rise: [ 0.5, 0.3 ], radius: [ 0.001, 0.0012 ], size: [ 1.05, 0.9 ], age: [ 0.3, 0.46 ], vary: 0.16 },
	{ kind: 'ring', count: [ 1, 2 ], member: BELLS, rise: [ 0.1, - 0.2 ], radius: [ 0.001, 0.0014 ], size: [ 1, 0.9 ], age: [ 0.3, 0.45 ], vary: 0.2 },
] );
const SEAL_STEM: Shoot = {
	kind: 'shoot', length: 0.86, radius: [ 0.0038, 0.0013 ], surface: 'stalk', sides: 9, steps: 46, bend: { arc: 0.55, weight: 0.5, wander: 0.08, waves: 1.6 }, bare: 0.3, rank: 'pairs', count: 11, crowd: 1.1,
	outline: { widest: 0.35, base: 0.4, tip: 0.5, foot: 0.85, end: 0.45 }, angle: [ 1.35, 1 ], light: 0.35, member: WHORL, terminal: SEAL_LEAF, vary: 0.12, aged: - 0.14,
};
export const YELLOW_ESSENCE: PlantNumbers = clump( 'yellow-essence', [ { kind: 'ring', count: [ 3, 6 ], member: SEAL_STEM, rise: [ 1.45, 1.05 ], radius: [ 0, 0.07 ], size: [ 1.1, 0.65 ], age: [ 0.44, 0.36 ], vary: 0.2 } ], {
	leaf: herb( [ [ 0.19, 0.29, 0.07 ], [ 0.11, 0.19, 0.05 ], [ 0.06, 0.12, 0.038 ], [ 0.17, 0.165, 0.045 ], [ 0.26, 0.16, 0.05 ], [ 0.12, 0.074, 0.038 ] ], SEAL_OUTLINE, 8.4, { veins: 'parallel', pairs: 7, quilt: 0.2, tiles: 4 }, { gloss: 0.42, shine: 0.24, back: { colour: [ 0.2, 0.28, 0.19 ], cover: 0.6 }, relief: 0.0003 } ),
	stalk: stem( [ [ 0.2, 0.25, 0.085 ], [ 0.17, 0.2, 0.07 ], [ 0.15, 0.15, 0.065 ], [ 0.15, 0.11, 0.06 ], [ 0.12, 0.08, 0.045 ], [ 0.065, 0.045, 0.03 ] ] ),
	bell: { kind: 'rind', ages: [ [ 0.3, 0.5, 0.16 ], [ 0.56, 0.66, 0.36 ], [ 0.76, 0.76, 0.56 ], [ 0.64, 0.54, 0.34 ], [ 0.36, 0.24, 0.13 ], [ 0.14, 0.09, 0.055 ] ], gloss: 0.5, shine: 0.2, paint: { fibres: 12, long: 4, rough: 0.15, size: 128 }, relief: 0.00005, mottle: 0.1, flesh: { share: 0.7, deep: 0.002 } },
}, { crowns: [ 1, 2 ], spread: 0.16 } );

// ---- dendrobium (Dendrobium nobile): on bark and rock, a bundle of jointed canes of 25 to 45 cm, swollen between the joints and wrapped in torn silver sheaths; short straps at the upper joints, and orchids of 6 cm, white with violet tips and a dark throat
const CANE_LEAF_OUTLINE = { widest: 0.42, base: 0.4, tip: 0.42, foot: 0.6 };
const CANE_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.078, width: 0.019, outline: CANE_LEAF_OUTLINE, rows: 22, columns: 8, bend: { arc: 0.5, weight: 0.1, wander: 0.05, twist: 0.14 }, fold: 0.38, cup: - 0.2, ages: { tip: 0.12 }, thick: 0.0008, tiles: 4, vary: 0.2 };
const TEPAL_OUTLINE = { widest: 0.5, base: 0.6, tip: 0.55, foot: 0.12 };
const TEPAL: Blade = { kind: 'blade', surface: 'tepal', length: 0.034, width: 0.0135, outline: TEPAL_OUTLINE, rows: 18, columns: 8, bend: { arc: 0.35, twist: 0.12, wander: 0.05 }, fold: 0.1, cup: - 0.3, wave: { count: 1.6, height: 0.08 }, crumple: { height: 0.02, size: 0.5 }, ages: { tip: - 0.34, keen: 2.2 }, tiles: 4, vary: 0.12 };
const ORCHID: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 3, 3 ], even: true, member: TEPAL, rise: [ 0.25, 0.15 ], radius: [ 0.0014, 0.0016 ], size: [ 1, 0.96 ], age: [ 0.44, 0.46 ], vary: 0.08 },
	{ kind: 'ring', count: [ 2, 2 ], even: true, member: { ...TEPAL, width: 0.02 }, rise: [ 0.34, 0.24 ], radius: [ 0.0012, 0.0014 ], size: [ 1, 0.96 ], age: [ 0.44, 0.46 ], vary: 0.08 },
	{ kind: 'ring', count: [ 1, 1 ], member: { ...TEPAL, surface: 'lip', length: 0.03, width: 0.026, outline: { widest: 0.5, base: 0.7, tip: 0.4, foot: 0.4 }, cup: 1.3, fold: 0, wave: { count: 3, height: 0.1 }, bend: { arc: - 0.5 } }, rise: [ 0.75, 0.75 ], radius: [ 0.0016, 0.0016 ], size: [ 1, 1 ], age: [ 0.44, 0.44 ], vary: 0.06 },
	one( { kind: 'turned', surface: 'column', length: 0.008, radius: 0.0021, section: [ [ 0, 0.6 ], [ 0.5, 0.8 ], [ 0.85, 1 ], [ 1, 0 ] ], rows: 2, sides: 10, vary: 0.1 } ),
] };
const ORCHIDS = bunch( [ { kind: 'ring', count: [ 1, 3 ], member: stalk( { length: 0.03, radius: [ 0.0009, 0.001 ], surface: 'tepal-stalk', sides: 5, steps: 8, bend: { arc: 0.2, wander: 0.16, weight: 0.4 }, vary: 0.2, terminal: ORCHID } ), rise: [ 1.2, 0.6 ], radius: [ 0, 0.0008 ], size: [ 1, 0.88 ], age: [ 0.42, 0.42 ], vary: 0.16 } ] );
const CANE = ( share: { bare: number; count: number }, member: Shoot[ 'member' ], terminal: Shoot[ 'terminal' ], own: Partial<Shoot> = {} ): Shoot => ( {
	kind: 'shoot', length: 0.36, radius: [ 0.0042, 0.0048 ], surface: 'cane', tile: 0.05, sides: 14, steps: 64, joints: { every: 0.026, depth: - 0.2 }, bend: { arc: 0.5, weight: 0.35, wander: 0.12, waves: 1.3 }, rank: 'alternate', crowd: 1,
	outline: { widest: 0.5, base: 0.4, tip: 0.4, foot: 0.75, end: 0.75 }, angle: [ 1.1, 0.7 ], vary: 0.18, missing: 0.12, ...share, member, terminal, ...own,
} );
export const DENDROBIUM: PlantNumbers = clump( 'dendrobium', [
	{ kind: 'ring', count: [ 5, 8 ], member: CANE( { bare: 0.42, count: 7 }, CANE_LEAF, true ), rise: [ 1.3, 0.35 ], radius: [ 0.004, 0.026 ], size: [ 1.1, 0.7 ], age: [ 0.3, 0.44 ], vary: 0.24 },
	{ kind: 'ring', count: [ 5, 8 ], member: CANE( { bare: 0.4, count: 6 }, ORCHIDS, ORCHIDS, { angle: [ 1.25, 0.9 ], light: 0.2, missing: 0.2 } ), rise: [ 1.1, 0.1 ], radius: [ 0.006, 0.03 ], size: [ 1.15, 0.8 ], age: [ 0.42, 0.55 ], vary: 0.22 },
	{ kind: 'ring', count: [ 26, 40 ], member: { ...ROOTLET, length: 0.14 }, rise: [ 0.1, - 1.3 ], radius: [ 0.01, 0.035 ], drop: [ 0, 0.03 ], size: [ 0.4, 1.7 ], age: [ 0.3, 0.9 ], vary: 0.7 },
], {
	leaf: herb( [ [ 0.2, 0.3, 0.05 ], [ 0.12, 0.2, 0.034 ], [ 0.06, 0.12, 0.024 ], [ 0.18, 0.17, 0.035 ], [ 0.27, 0.16, 0.045 ], [ 0.12, 0.07, 0.034 ] ], CANE_LEAF_OUTLINE, 4.1, { veins: 'parallel', pairs: 9, quilt: 0, size: 512 }, { gloss: 0.32, shine: 0.45, relief: 0.0002 } ),
	// (young it is violet, grown it is white: the tips of its petals are younger than their feet)
	tepal: petal( [ [ 0.5, 0.08, 0.42 ], [ 0.68, 0.3, 0.64 ], [ 0.84, 0.76, 0.84 ], [ 0.7, 0.58, 0.5 ], [ 0.42, 0.28, 0.18 ], [ 0.16, 0.1, 0.06 ] ], [ 1.05, 0.92, 1.05 ], TEPAL_OUTLINE, 2.5, { shine: 0.24 } ),
	lip: petal( [ [ 0.5, 0.08, 0.42 ], [ 0.68, 0.3, 0.64 ], [ 0.82, 0.74, 0.7 ], [ 0.7, 0.58, 0.5 ], [ 0.42, 0.28, 0.18 ], [ 0.16, 0.1, 0.06 ] ], [ 1.05, 0.92, 1.05 ], { widest: 0.5, base: 0.7, tip: 0.4, foot: 0.4 }, 1.15, { paint: { veins: 'fan', outline: { widest: 0.5, base: 0.7, tip: 0.4, foot: 0.4 }, aspect: 1.15, pairs: 11, spots: 1, size: 256 }, vein: [ 0.5, 0.2, 0.42 ] } ),
	stalk: stem( GREEN_STEM ), column: { ...POLLEN, ages: [ [ 0.7, 0.6, 0.6 ], [ 0.6, 0.35, 0.5 ], [ 0.34, 0.05, 0.16 ], [ 0.24, 0.05, 0.1 ], [ 0.16, 0.06, 0.06 ], [ 0.08, 0.04, 0.03 ] ] }, 'tepal-stalk': stem( [ [ 0.5, 0.45, 0.4 ], [ 0.5, 0.42, 0.4 ], [ 0.46, 0.34, 0.36 ], [ 0.34, 0.22, 0.18 ], [ 0.2, 0.12, 0.08 ], [ 0.08, 0.05, 0.035 ] ] ),
	cane: { kind: 'rind', ages: [ [ 0.22, 0.27, 0.07 ], [ 0.22, 0.22, 0.06 ], [ 0.26, 0.19, 0.055 ], [ 0.3, 0.19, 0.07 ], [ 0.3, 0.22, 0.14 ], [ 0.17, 0.13, 0.09 ] ], gloss: 0.36, shine: 0.42, paint: { fibres: 18, long: 9, rough: 0.25, zones: { count: 2, strength: 0.4 }, size: 512 }, relief: 0.0002, mottle: 0.3 }, vine: VINE,
}, { perched: true } );

// ---- monkshood (Aconitum carmichaelii): stems of 80 to 120 cm, dark leaves cut to the stalk into five toothed parts, and a spire of hooded flowers of ink blue; its root is a poison
const MONK_OUTLINE = { widest: 0.62, base: 1, tip: 0.8 };
const MONK_PART: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.078, width: 0.044, outline: MONK_OUTLINE, rows: 50, columns: 12, margin: { kind: 'teeth', count: 5, depth: 0.5, uneven: 0.4, keen: 1.6, from: 0.36 }, bend: { arc: 0.4, wander: 0.05, twist: 0.12 }, fold: 0.2, cup: - 0.3, wave: { count: 1.5, height: 0.05 },
	ages: { tip: 0.08, edge: 0.05 }, rib: { radius: 0.0007, surface: 'stalk' }, tiles: 2, vary: 0.2,
};
const MONK_LEAF = hand( MONK_PART, 0.05, 2, { angle: [ 1.5, 0.6 ], outline: { widest: 0.95, base: 0.7, tip: 0.3, foot: 0.55, end: 0.95 } } );
const HOOD: Blade = { kind: 'blade', surface: 'hood', length: 0.026, width: 0.027, outline: { widest: 0.45, base: 0.45, tip: 0.42, foot: 0.5 }, rows: 14, columns: 12, bend: { arc: 1.7 }, fold: 0, cup: 2.3, tiles: 4, vary: 0.1 };
const WING: Blade = { ...HOOD, length: 0.018, width: 0.016, rows: 8, columns: 8, bend: { arc: - 0.3 }, cup: 0.7 };
const MONK_FLOWER: Shoot = stalk( {
	length: 0.03, radius: [ 0.0009, 0.001 ], surface: 'stalk', sides: 5, steps: 7, bend: { arc: 0.3, wander: 0.1 }, vary: 0.2,
	terminal: { kind: 'cluster', rings: [
		// (the hood stands over it, a wing on each side and two narrow ones below)
		{ kind: 'ring', count: [ 1, 1 ], member: HOOD, rise: [ 0.75, 0.75 ], radius: [ 0.001, 0.001 ], size: [ 1, 1 ], age: [ 0.3, 0.3 ], vary: 0.08 },
		{ kind: 'ring', count: [ 3, 4 ], even: true, member: WING, rise: [ 0.9, 0.7 ], radius: [ 0.001, 0.0014 ], size: [ 1, 0.8 ], age: [ 0.24, 0.36 ], vary: 0.12 },
		stamens( [ 6, 9 ], 0.007, [ 1.3, 1 ], 'thread' ),
	] },
} );
const SPIRE: Shoot = {
	kind: 'shoot', length: 0.32, radius: [ 0.0028, 0.0012 ], surface: 'stalk', sides: 7, steps: 16, bend: { wander: 0.08 }, bare: 0.08, rank: 'spiral', count: 26, crowd: 1.25, outline: { widest: 0.2, base: 0.4, tip: 0.7, foot: 0.95, end: 0.28 }, angle: [ 1.1, 0.5 ], member: MONK_FLOWER, terminal: MONK_FLOWER, vary: 0.14, aged: - 0.24,
};
export const MONKSHOOD: PlantNumbers = clump( 'monkshood', [ { kind: 'ring', count: [ 2, 4 ], member: {
	kind: 'shoot', length: 0.68, radius: [ 0.0046, 0.003 ], surface: 'stalk', sides: 9, steps: 30, bend: { arc: 0.14, wander: 0.07, waves: 1.4 }, bare: 0.16, rank: 'spiral', count: 13, crowd: 1.1, outline: { widest: 0.35, base: 0.4, tip: 0.6, foot: 0.7, end: 0.42 }, angle: [ 1.25, 0.9 ], light: 0.5, member: MONK_LEAF, terminal: SPIRE, vary: 0.16, aged: - 0.2, missing: 0.05,
}, rise: [ 1.5, 1.25 ], radius: [ 0, 0.05 ], size: [ 1.1, 0.72 ], age: [ 0.5, 0.42 ], vary: 0.14 } ], {
	leaf: herb( [ [ 0.15, 0.24, 0.055 ], [ 0.075, 0.14, 0.038 ], [ 0.034, 0.075, 0.025 ], [ 0.12, 0.12, 0.036 ], [ 0.2, 0.12, 0.042 ], [ 0.09, 0.055, 0.03 ] ], MONK_OUTLINE, 1.8, { pairs: 5, climb: 1.2, net: 22, tiles: 2 }, { gloss: 0.36, shine: 0.34 } ), stalk: stem( GREEN_STEM ),
	hood: petal( [ [ 0.1, 0.09, 0.42 ], [ 0.062, 0.045, 0.34 ], [ 0.045, 0.026, 0.25 ], [ 0.08, 0.04, 0.2 ], [ 0.12, 0.07, 0.1 ], [ 0.08, 0.05, 0.04 ] ], [ 0.9, 0.85, 1.2 ], HOOD.outline, 1, { shine: 0.24 } ),
	thread: { ...POLLEN, ages: [ [ 0.5, 0.48, 0.5 ], [ 0.36, 0.32, 0.42 ], [ 0.2, 0.15, 0.3 ], [ 0.14, 0.1, 0.14 ], [ 0.1, 0.07, 0.06 ], [ 0.06, 0.04, 0.03 ] ] }, pollen: POLLEN,
} );

// ---- the balloon flower (Platycodon grandiflorus): stems of 50 to 80 cm with blue-green leaves, buds blown up like little lanterns, and wide five-pointed bells of violet blue with dark veins
const BALLOON_LEAF_OUTLINE = { widest: 0.4, base: 0.6, tip: 1 };
const BALLOON_PETAL_OUTLINE = { widest: 0.34, base: 0.3, tip: 0.85, foot: 0.62 };
const BALLOON_FLOWER: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 5, 5 ], even: true, member: { kind: 'blade', surface: 'petal', length: 0.034, width: 0.031, outline: BALLOON_PETAL_OUTLINE, rows: 22, columns: 12, bend: { arc: 0.75, limp: 0.5 }, fold: 0.16, cup: 0.35, wave: { count: 1.5, height: 0.04 }, crumple: { height: 0.02, size: 0.4 }, tiles: 4, vary: 0.07 }, rise: [ 0.92, 0.86 ], radius: [ 0.003, 0.0032 ], size: [ 1, 0.97 ], age: [ 0.3, 0.36 ], vary: 0.06 },
	{ kind: 'ring', count: [ 5, 5 ], even: true, member: { kind: 'blade', surface: 'leaf', length: 0.011, width: 0.004, outline: BALLOON_LEAF_OUTLINE, rows: 6, columns: 4, bend: { arc: - 0.2 }, tiles: 4, vary: 0.1 }, rise: [ 0.7, 0.6 ], radius: [ 0.0034, 0.0036 ], drop: [ 0.001, 0.001 ], size: [ 1, 1 ], age: [ 0.35, 0.4 ], vary: 0.1 },
	{ ...stamens( [ 5, 5 ], 0.011, [ 1.1, 0.9 ], 'thread' ) }, one( stalk( { length: 0.016, radius: [ 0.0009, 0.0014 ], surface: 'thread', sides: 5, steps: 3, vary: 0.1 } ) ),
] };
const BALLOON: Turned = { kind: 'turned', surface: 'bud', length: 0.022, radius: 0.0125, section: [ [ 0, 0.24 ], [ 0.12, 0.6 ], [ 0.4, 1 ], [ 0.68, 0.86 ], [ 0.9, 0.36 ], [ 1, 0 ] ], rows: 3, sides: 30, lobes: { count: 5, depth: 0.16 }, ages: { end: 0.1 }, vary: 0.24 };
const BALLOON_BUD = stalk( { length: 0.055, radius: [ 0.0012, 0.0011 ], surface: 'stalk', sides: 6, steps: 8, bend: { arc: 0.2, wander: 0.16 }, vary: 0.24, terminal: BALLOON } );
export const BALLOON_FLOWERS: PlantNumbers = clump( 'balloon-flower', [ { kind: 'ring', count: [ 4, 7 ], member: {
	kind: 'shoot', length: 0.6, radius: [ 0.0034, 0.0018 ], surface: 'stalk', sides: 8, steps: 26, bend: { arc: 0.24, wander: 0.09, waves: 1.4 }, bare: 0.1, rank: 'spiral', count: 24, crowd: 1, outline: { widest: 0.4, base: 0.5, tip: 0.6, foot: 0.6, end: 0.42 }, angle: [ 1.2, 0.7 ], light: 0.4,
	member: { kind: 'blade', surface: 'leaf', length: 0.062, width: 0.027, outline: BALLOON_LEAF_OUTLINE, rows: 48, columns: 8, margin: { kind: 'teeth', count: 12, depth: 0.05, uneven: 0.3, keen: 1.4 }, bend: { arc: 0.4, twist: 0.12 }, fold: 0.26, cup: - 0.2, ages: { tip: 0.08, edge: 0.04 }, tiles: 4, vary: 0.2 },
	terminal: { kind: 'cluster', rings: [
		one( stalk( { length: 0.035, radius: [ 0.0013, 0.0012 ], surface: 'stalk', sides: 6, steps: 6, bend: { arc: 0.7, wander: 0.2 }, vary: 0.2, terminal: BALLOON_FLOWER } ), { rise: [ 1.2, 1.2 ] } ),
		{ kind: 'ring', count: [ 1, 3 ], member: BALLOON_BUD, rise: [ 1.1, 0.7 ], radius: [ 0.0005, 0.001 ], drop: [ 0, 0.03 ], size: [ 1, 0.7 ], age: [ 0.3, 0.12 ], vary: 0.3 },
	] }, vary: 0.16, aged: - 0.16,
}, rise: [ 1.45, 1 ], radius: [ 0, 0.05 ], size: [ 1.1, 0.7 ], age: [ 0.46, 0.38 ], vary: 0.18 } ], {
	leaf: herb( [ [ 0.17, 0.27, 0.09 ], [ 0.095, 0.17, 0.064 ], [ 0.048, 0.1, 0.044 ], [ 0.15, 0.14, 0.045 ], [ 0.24, 0.14, 0.05 ], [ 0.1, 0.06, 0.034 ] ], BALLOON_LEAF_OUTLINE, 2.3, { pairs: 6, climb: 1.1, tiles: 4, size: 512 } ), stalk: stem( GREEN_STEM ), pollen: POLLEN,
	petal: petal( [ [ 0.32, 0.26, 0.66 ], [ 0.24, 0.17, 0.6 ], [ 0.19, 0.125, 0.52 ], [ 0.22, 0.14, 0.4 ], [ 0.22, 0.13, 0.17 ], [ 0.12, 0.075, 0.06 ] ], [ 0.95, 0.9, 1.15 ], BALLOON_PETAL_OUTLINE, 1.1, { vein: [ 0.42, 0.34, 0.6 ] } ),
	bud: { kind: 'rind', ages: [ [ 0.3, 0.42, 0.2 ], [ 0.32, 0.36, 0.42 ], [ 0.24, 0.19, 0.5 ], [ 0.2, 0.14, 0.4 ], [ 0.2, 0.12, 0.16 ], [ 0.1, 0.065, 0.055 ] ], gloss: 0.5, shine: 0.2, paint: { fibres: 20, long: 5, rough: 0.2, size: 128 }, relief: 0.00008, mottle: 0.1, flesh: { share: 0.5, deep: 0.002 } },
	thread: { ...POLLEN, ages: [ [ 0.62, 0.58, 0.6 ], [ 0.56, 0.5, 0.6 ], [ 0.5, 0.42, 0.56 ], [ 0.34, 0.26, 0.26 ], [ 0.18, 0.12, 0.09 ], [ 0.08, 0.055, 0.035 ] ] },
} );

// ---- angelica (Angelica dahurica): a hollow purple stem of 1.5 to 2 m, leaves cut twice, their sheaths swollen round the stem, and over all flat heads a hand wide, umbels of umbels of tiny white flowers
const ANGEL_OUTLINE = { widest: 0.46, base: 0.65, tip: 0.85 };
const ANGEL_LEAFLET: Blade = {
	kind: 'blade', surface: 'leaf', length: 0.072, width: 0.03, outline: ANGEL_OUTLINE, rows: 40, columns: 8, margin: { kind: 'teeth', count: 9, depth: 0.14, uneven: 0.4, keen: 1.4 }, bend: { arc: 0.45, twist: 0.14, wander: 0.05 }, fold: 0.24, cup: - 0.2, wave: { count: 1.6, height: 0.05 }, ages: { tip: 0.06, edge: 0.05 }, tiles: 4, vary: 0.24,
};
const ANGEL_SIDE: Shoot = { kind: 'shoot', length: 0.16, radius: [ 0.0018, 0.0009 ], surface: 'stalk', sides: 5, steps: 8, bend: { arc: 0.2, wander: 0.08 }, bare: 0.34, rank: 'pairs', count: 2, crowd: 1, outline: { widest: 0.4, base: 0.4, tip: 0.5, foot: 0.9, end: 0.8 }, angle: [ 1.05, 0.85 ], member: ANGEL_LEAFLET, terminal: true, vary: 0.14 };
const ANGEL_LEAF: Shoot = { ...ANGEL_SIDE, length: 0.46, radius: [ 0.0052, 0.0018 ], sides: 8, steps: 20, groove: 0.2, bend: { arc: 0.5, weight: 0.35, wander: 0.06 }, bare: 0.36, count: 3, member: ANGEL_SIDE, terminal: true, outline: { widest: 0.3, base: 0.4, tip: 0.6, foot: 0.95, end: 0.6 }, vary: 0.14 };
const TINY: Blade = { kind: 'blade', surface: 'white', length: 0.0024, width: 0.002, outline: { widest: 0.6, base: 0.5, tip: 0.3 }, rows: 2, columns: 2, bend: { arc: 0.4 }, cup: 0.4, vary: 0.2 };
const UMBELLET = stalk( { length: 0.075, radius: [ 0.0009, 0.0007 ], surface: 'stalk', sides: 4, steps: 7, bend: { arc: - 0.22, wander: 0.06 }, vary: 0.12, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 16, 22 ], member: stalk( { length: 0.011, radius: [ 0.0003, 0.0003 ], surface: 'stalk', sides: 3, steps: 2, bend: { arc: - 0.2 }, vary: 0.2, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 5, 5 ], even: true, member: TINY, rise: [ 0.45, 0.3 ], radius: [ 0.0003, 0.0004 ], size: [ 1.05, 0.9 ], age: [ 0.3, 0.45 ], vary: 0.2 } ] } } ), rise: [ 1.5, 0.35 ], radius: [ 0, 0.0008 ], size: [ 0.8, 1.05 ], age: [ 0.3, 0.45 ], vary: 0.14 } ] } } );
const GREAT_UMBEL = ( length: number ): Shoot => stalk( { length, radius: [ 0.0036, 0.0026 ], surface: 'purple', sides: 8, steps: 12, bend: { arc: - 0.2, weight: - 0.7, wander: 0.08 }, vary: 0.2, terminal: { kind: 'cluster', rings: [ { kind: 'ring', count: [ 26, 34 ], member: UMBELLET, rise: [ 1.5, 0.42 ], radius: [ 0, 0.003 ], size: [ 0.78, 1.06 ], age: [ 0.3, 0.42 ], vary: 0.1 } ] } } );
export const ANGELICA: PlantNumbers = clump( 'angelica', [
	{ kind: 'ring', count: [ 1, 1 ], member: {
		kind: 'shoot', length: 1.25, radius: [ 0.0135, 0.0056 ], surface: 'purple', tile: 0.08, sides: 14, steps: 40, joints: { every: 0.24, depth: - 0.14 }, bend: { arc: 0.08, wander: 0.05, waves: 1.3 }, bare: 0.12, rank: 'spiral', count: 7, crowd: 1.1, outline: { widest: 0.25, base: 0.5, tip: 0.7, foot: 0.95, end: 0.4 }, angle: [ 0.95, 0.7 ], member: ANGEL_LEAF,
		terminal: { kind: 'cluster', rings: [
			one( GREAT_UMBEL( 0.2 ), { size: [ 1.15, 1.15 ] } ), { kind: 'ring', count: [ 2, 3 ], member: GREAT_UMBEL( 0.36 ), rise: [ 1.05, 0.85 ], radius: [ 0.004, 0.006 ], drop: [ 0.05, 0.34 ], size: [ 0.95, 0.75 ], age: [ 0.4, 0.44 ], vary: 0.16 },
		] }, vary: 0.12, aged: - 0.16,
	}, rise: [ 1.5, 1.45 ], radius: [ 0, 0 ], size: [ 1.05, 1 ], age: [ 0.46, 0.44 ], vary: 0.1 },
	{ kind: 'ring', count: [ 3, 5 ], member: { ...ANGEL_LEAF, length: 0.6 }, rise: [ 1.2, 0.6 ], radius: [ 0.012, 0.02 ], size: [ 1.05, 0.7 ], age: [ 0.4, 0.62 ], vary: 0.2 },
], {
	leaf: herb( [ [ 0.18, 0.28, 0.065 ], [ 0.1, 0.17, 0.045 ], [ 0.048, 0.1, 0.032 ], [ 0.16, 0.15, 0.042 ], [ 0.25, 0.15, 0.048 ], [ 0.1, 0.062, 0.034 ] ], ANGEL_OUTLINE, 2.4, { pairs: 7, climb: 1, tiles: 4, size: 512 } ), stalk: stem( GREEN_STEM ), purple: stem( [ [ 0.2, 0.25, 0.09 ], [ 0.16, 0.16, 0.075 ], [ 0.13, 0.07, 0.065 ], [ 0.12, 0.05, 0.05 ], [ 0.1, 0.055, 0.042 ], [ 0.055, 0.036, 0.028 ] ], { shine: 0.3, mottle: 0.4 } ),
	white: petal( [ [ 0.6, 0.66, 0.46 ], [ 0.72, 0.74, 0.64 ], [ 0.76, 0.76, 0.7 ], [ 0.62, 0.56, 0.42 ], [ 0.36, 0.26, 0.16 ], [ 0.14, 0.09, 0.055 ] ], [ 1, 1, 0.9 ], TINY.outline, 1.2, { paint: { veins: 'fan', outline: TINY.outline, aspect: 1.2, pairs: 3, size: 64 } } ),
} );

// ---- the snow lotus (Saussurea involucrata): from the rocks under the snow line, 20 to 30 cm; a stem close with leaves, and round its head of purple florets a dozen thin pale bracts, shut like hands round a lamp
const BRACT_OUTLINE = { widest: 0.42, base: 0.55, tip: 0.6, foot: 0.35 };
const BRACT: Blade = {
	kind: 'blade', surface: 'bract', length: 0.088, width: 0.052, outline: BRACT_OUTLINE, rows: 56, columns: 16, margin: { kind: 'teeth', count: 16, depth: 0.03, uneven: 0.4 }, bend: { arc: - 0.6, limp: 0.3, wander: 0.05, twist: 0.1 }, fold: 0.06, cup: 0.95, wave: { count: 2.4, height: 0.07 }, pucker: { count: 6, height: 0.03, climb: 1.4 }, crumple: { height: 0.025, size: 0.5 }, ages: { tip: 0.2, edge: 0.1 }, tiles: 2, vary: 0.16,
};
const SNOW_LEAF: Blade = { ...BRACT, surface: 'leaf', length: 0.12, width: 0.034, outline: { widest: 0.42, base: 0.5, tip: 0.85, foot: 0.3 }, rows: 64, columns: 10, margin: { kind: 'teeth', count: 18, depth: 0.07, uneven: 0.4 }, bend: { arc: 0.7, weight: 0.2, wander: 0.05, twist: 0.12 }, cup: - 0.2, fold: 0.25, tiles: 2, rib: { radius: 0.0009, surface: 'stalk' } };
const FLORETS: Turned = { kind: 'turned', surface: 'purple', length: 0.0125, radius: 0.0062, section: [ [ 0, 0.3 ], [ 0.2, 0.85 ], [ 0.6, 1 ], [ 0.9, 0.72 ], [ 1, 0 ] ], rows: 3, sides: 18, lumps: { across: 5, height: 0.2 }, vary: 0.2 };
export const SNOW_LOTUS: PlantNumbers = clump( 'snow-lotus', [ { kind: 'ring', count: [ 1, 2 ], member: {
	kind: 'shoot', length: 0.17, radius: [ 0.0085, 0.0075 ], surface: 'stalk', sides: 12, steps: 14, bend: { wander: 0.08 }, bare: 0.04, rank: 'spiral', count: 20, crowd: 0.9, outline: { widest: 0.3, base: 0.5, tip: 0.5, foot: 0.9, end: 0.75 }, angle: [ 1.3, 0.75 ], member: SNOW_LEAF, vary: 0.16, aged: - 0.12,
	terminal: { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 13, 17 ], member: BRACT, rise: [ 1.1, 0.4 ], open: 1, radius: [ 0.009, 0.0115 ], size: [ 0.86, 1.08 ], age: [ 0.26, 0.42 ], vary: 0.14 },
		{ kind: 'ring', count: [ 14, 20 ], member: stalk( { length: 0.017, radius: [ 0.0016, 0.0018 ], surface: 'stalk', sides: 5, steps: 3, vary: 0.2, terminal: FLORETS } ), rise: [ 1.5, 1.3 ], radius: [ 0, 0.0065 ], drop: [ - 0.012, - 0.006 ], size: [ 1.1, 0.9 ], age: [ 0.4, 0.5 ], vary: 0.14 },
	] },
}, rise: [ 1.5, 1.25 ], radius: [ 0, 0.05 ], size: [ 1.05, 0.72 ], age: [ 0.46, 0.4 ], vary: 0.14 } ], {
	leaf: herb( [ [ 0.24, 0.32, 0.11 ], [ 0.15, 0.22, 0.08 ], [ 0.09, 0.145, 0.055 ], [ 0.2, 0.18, 0.065 ], [ 0.26, 0.17, 0.07 ], [ 0.12, 0.08, 0.045 ] ], SNOW_LEAF.outline, 3.5, { pairs: 9, climb: 1.1, tiles: 2 } ), stalk: stem( GREEN_STEM ),
	bract: herb( [ [ 0.52, 0.62, 0.28 ], [ 0.6, 0.66, 0.36 ], [ 0.68, 0.68, 0.45 ], [ 0.62, 0.54, 0.3 ], [ 0.42, 0.3, 0.14 ], [ 0.18, 0.12, 0.065 ] ], BRACT_OUTLINE, 1.7, { veins: 'fan', pairs: 13, quilt: 0.3, threads: 0.6, tiles: 2 }, { through: [ 1.05, 1.02, 0.75 ], share: 0.55, gloss: 0.42, shine: 0.3, pale: 1.05, relief: 0.0003, vein: [ 0.82, 0.86, 0.62 ] } ),
	purple: { ...POLLEN, ages: [ [ 0.34, 0.16, 0.32 ], [ 0.24, 0.06, 0.22 ], [ 0.13, 0.026, 0.12 ], [ 0.1, 0.03, 0.07 ], [ 0.08, 0.04, 0.045 ], [ 0.05, 0.03, 0.026 ] ], paint: { fibres: 26, long: 4, rough: 0.6, pits: 0.6, size: 256 }, relief: 0.0004 },
} );

// ---- gentian (Gentiana): a tuft of 8 to 15 cm, narrow leaves in crossed pairs and at the tips upright trumpets of the deepest blue, folded between their five points
const GENTIAN_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.027, width: 0.0072, outline: { widest: 0.36, base: 0.5, tip: 1 }, rows: 12, columns: 6, bend: { arc: 0.4 }, fold: 0.34, ages: { tip: 0.1 }, tiles: 4, vary: 0.2 };
const TRUMPET: Turned = {
	kind: 'turned', surface: 'blue', inside: 'blue', rim: 6, length: 0.036, radius: 0.0106, section: [ [ 0, 0.16 ], [ 0.12, 0.3 ], [ 0.45, 0.46 ], [ 0.75, 0.55 ], [ 0.9, 0.74 ], [ 0.99, 1.1 ], [ 1, 1.36 ], [ 0.99, 1.08 ], [ 0.88, 0.68 ], [ 0.6, 0.42 ], [ 0.3, 0.22 ], [ 0.15, 0 ] ], rows: 4, sides: 60, lobes: { count: 5, depth: 0.42 }, furrows: [ { count: 5, depth: 0.05, from: 1, to: 5.4 } ], wave: { count: 5, height: 0.05 }, ages: { rim: - 0.2 }, vary: 0.12,
};
const GENTIAN_SHOOT: Shoot = { kind: 'shoot', length: 0.085, radius: [ 0.0013, 0.0011 ], surface: 'stalk', sides: 6, steps: 12, bend: { arc: 0.2, weight: - 0.7, wander: 0.12 }, bare: 0.1, rank: 'crossed', count: 6, crowd: 0.9, outline: { widest: 0.6, base: 0.5, tip: 0.4, foot: 0.7, end: 0.95 }, angle: [ 1.1, 0.7 ], member: GENTIAN_LEAF, terminal: TRUMPET, vary: 0.2, aged: - 0.2 };
export const GENTIAN: PlantNumbers = clump( 'gentian', [
	{ kind: 'ring', count: [ 9, 15 ], member: GENTIAN_SHOOT, rise: [ 1.45, 0.6 ], radius: [ 0, 0.04 ], size: [ 1.1, 0.75 ], age: [ 0.46, 0.4 ], vary: 0.2 },
	{ kind: 'ring', count: [ 10, 16 ], member: { ...GENTIAN_SHOOT, length: 0.07, terminal: true }, rise: [ 1.1, 0.25 ], radius: [ 0.01, 0.05 ], size: [ 1, 0.7 ], age: [ 0.4, 0.56 ], vary: 0.26 },
], {
	leaf: herb( GREEN, GENTIAN_LEAF.outline, 3.7, { veins: 'parallel', pairs: 5, size: 256 }, { gloss: 0.36, shine: 0.34, relief: 0.0002 } ), stalk: stem( [ [ 0.2, 0.22, 0.08 ], [ 0.17, 0.16, 0.07 ], [ 0.14, 0.09, 0.06 ], [ 0.13, 0.065, 0.05 ], [ 0.1, 0.06, 0.04 ], [ 0.055, 0.038, 0.028 ] ] ),
	blue: { kind: 'rind', ages: [ [ 0.07, 0.14, 0.62 ], [ 0.03, 0.06, 0.5 ], [ 0.022, 0.03, 0.34 ], [ 0.05, 0.05, 0.24 ], [ 0.12, 0.09, 0.12 ], [ 0.08, 0.055, 0.045 ] ], gloss: 0.46, shine: 0.24, paint: { fibres: 30, long: 7, rough: 0.2, zones: { count: 3, strength: 0.16 }, size: 256 }, relief: 0.0001, mottle: 0.16, flesh: { share: 0.45, deep: 0.002, tint: [ 0.5, 0.6, 1 ] } },
} );

// ---- the ghost pipe (Monotropa uniflora): in deep shade, without any green: stems of 10 to 20 cm clear as wax, scales instead of leaves, and on each one bowed bell
const GHOST_SCALE: Blade = { kind: 'blade', surface: 'ghost', length: 0.0135, width: 0.0058, outline: { widest: 0.4, base: 0.6, tip: 0.7 }, rows: 8, columns: 6, bend: { arc: - 0.3 }, cup: 0.9, ages: { tip: 0.24 }, tiles: 4, vary: 0.2 };
const GHOST_BELL: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 5, 5 ], even: true, member: { ...GHOST_SCALE, length: 0.021, width: 0.0105, outline: { widest: 0.66, base: 0.5, tip: 0.3, foot: 0.55 }, rows: 14, columns: 8, bend: { arc: - 0.35 }, cup: 0.9, ages: { tip: 0.1 } }, rise: [ 1.2, 1.15 ], radius: [ 0.0028, 0.003 ], size: [ 1, 0.96 ], age: [ 0.24, 0.34 ], vary: 0.08 }, one( { kind: 'turned', surface: 'waxen', length: 0.011, radius: 0.0034, section: [ [ 0, 0.6 ], [ 0.4, 1 ], [ 0.8, 0.7 ], [ 1, 0.8 ], [ 1.02, 0 ] ], rows: 2, sides: 14, vary: 0.1 } ),
] };
export const GHOST_PIPE: PlantNumbers = clump( 'ghost-pipe', [ { kind: 'ring', count: [ 7, 13 ], member: {
	kind: 'shoot', length: 0.15, radius: [ 0.0027, 0.0022 ], surface: 'waxen', sides: 9, steps: 26, bend: { wander: 0.1, coil: { turns: 0.42, from: 0.72 } }, bare: 0.12, rank: 'spiral', count: 13, crowd: 1, outline: { widest: 0.7, base: 0.4, tip: 0.4, foot: 0.5, end: 0.9 }, angle: [ 0.32, 0.2 ], member: GHOST_SCALE, terminal: GHOST_BELL, vary: 0.18, aged: 0.1,
}, rise: [ 1.5, 1.1 ], radius: [ 0, 0.026 ], size: [ 1.15, 0.5 ], age: [ 0.24, 0.4 ], vary: 0.24 } ], {
	ghost: petal( [ [ 0.82, 0.82, 0.86 ], [ 0.78, 0.77, 0.8 ], [ 0.72, 0.68, 0.7 ], [ 0.56, 0.42, 0.44 ], [ 0.2, 0.14, 0.14 ], [ 0.05, 0.04, 0.04 ] ], [ 1, 1, 1.02 ], { widest: 0.5, base: 0.5, tip: 0.5 }, 2.2, { share: 0.56, gloss: 0.4, vein: [ 0.92, 0.9, 0.92 ] } ),
	waxen: { kind: 'rind', ages: [ [ 0.8, 0.8, 0.84 ], [ 0.76, 0.75, 0.77 ], [ 0.7, 0.66, 0.68 ], [ 0.54, 0.42, 0.42 ], [ 0.22, 0.15, 0.14 ], [ 0.06, 0.045, 0.04 ] ], gloss: 0.4, shine: 0.32, paint: { fibres: 10, long: 6, rough: 0.12, size: 128 }, relief: 0.00006, mottle: 0.1, flesh: { share: 0.9, deep: 0.006, tint: [ 1, 0.94, 0.96 ] } },
} );

// ---- the orchid of the scholars (Cymbidium goeringii, C. sinense): a fan of long narrow leaves that rise and fall over, and low among them stalks of pale green flowers with a freckled lip
const REED_OUTLINE = { widest: 0.3, base: 0.4, tip: 1.1, foot: 0.7 };
const ORCHID_BLADE: Blade = { kind: 'blade', surface: 'reed', length: 0.5, width: 0.0125, outline: REED_OUTLINE, rows: 44, columns: 6, bend: { arc: 0.5, weight: 0.85, limp: 0.7, wander: 0.08, waves: 1.2, twist: 0.6 }, fold: 0.42, cup: - 0.2, ages: { tip: 0.34, keen: 7 }, tiles: 4, vary: 0.2 };
const GREEN_TEPAL: Blade = { ...TEPAL, surface: 'green', length: 0.032, width: 0.0088, ages: { tip: - 0.1 }, cup: 0.3 };
const GREEN_ORCHID: Cluster = { kind: 'cluster', rings: [
	{ kind: 'ring', count: [ 3, 3 ], even: true, member: GREEN_TEPAL, rise: [ 0.3, 0.2 ], radius: [ 0.0013, 0.0015 ], size: [ 1.05, 1 ], age: [ 0.38, 0.42 ], vary: 0.1 },
	{ kind: 'ring', count: [ 2, 2 ], even: true, member: { ...GREEN_TEPAL, length: 0.025, bend: { arc: - 0.5 } }, rise: [ 1, 0.9 ], radius: [ 0.0011, 0.0013 ], size: [ 1, 1 ], age: [ 0.38, 0.42 ], vary: 0.1 },
	{ kind: 'ring', count: [ 1, 1 ], member: { ...GREEN_TEPAL, surface: 'freckled', length: 0.021, width: 0.0125, bend: { arc: 1.5 }, cup: 0.8, wave: { count: 2.4, height: 0.12 } }, rise: [ 0.8, 0.8 ], radius: [ 0.0013, 0.0013 ], size: [ 1, 1 ], age: [ 0.4, 0.4 ], vary: 0.08 },
	one( { kind: 'turned', surface: 'column', length: 0.01, radius: 0.0021, section: [ [ 0, 0.6 ], [ 0.5, 0.8 ], [ 0.85, 1 ], [ 1, 0 ] ], rows: 2, sides: 10, vary: 0.1 } ),
] };
const GREEN_STEMLET: Shoot = stalk( { length: 0.028, radius: [ 0.0011, 0.0012 ], surface: 'stalk', sides: 5, steps: 7, bend: { arc: 0.3, wander: 0.1 }, vary: 0.2, terminal: GREEN_ORCHID } );
export const SCHOLARS_ORCHID: PlantNumbers = clump( 'scholars-orchid', [
	{ kind: 'ring', count: [ 6, 9 ], member: ORCHID_BLADE, rise: [ 1.5, 0.95 ], open: 0.9, radius: [ 0.002, 0.012 ], size: [ 1.1, 0.7 ], age: [ 0.34, 0.52 ], weight: [ 0.7, 1.2 ], vary: 0.24 },
	{ kind: 'ring', count: [ 0, 2 ], member: { ...ORCHID_BLADE, bend: { arc: 0.4, weight: 2.4, wander: 0.1, twist: 1 }, fold: 0.7 }, rise: [ 0.4, 0 ], radius: [ 0.01, 0.014 ], size: [ 0.9, 0.7 ], age: [ 0.84, 0.98 ], vary: 0.3 },
	{ kind: 'ring', count: [ 0, 2 ], member: { kind: 'shoot', length: 0.28, radius: [ 0.0024, 0.0016 ], surface: 'stalk', sides: 7, steps: 18, bend: { arc: 0.12, wander: 0.08 }, bare: 0.48, rank: 'alternate', count: 5, crowd: 1, outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.95, end: 0.8 }, angle: [ 1, 0.6 ], member: GREEN_STEMLET, terminal: GREEN_STEMLET, vary: 0.16 }, rise: [ 1.4, 1.1 ], radius: [ 0.008, 0.014 ], size: [ 1.05, 0.85 ], age: [ 0.38, 0.42 ], vary: 0.14 },
], {
	reed: herb( [ [ 0.17, 0.26, 0.05 ], [ 0.085, 0.15, 0.034 ], [ 0.04, 0.085, 0.024 ], [ 0.17, 0.16, 0.04 ], [ 0.3, 0.2, 0.08 ], [ 0.16, 0.1, 0.05 ] ], REED_OUTLINE, 40, { veins: 'parallel', pairs: 9, quilt: 0, midrib: 0.05, streaks: 0.2, tiles: 4 }, { gloss: 0.34, shine: 0.4, relief: 0.0002 } ),
	green: petal( [ [ 0.5, 0.62, 0.24 ], [ 0.46, 0.56, 0.22 ], [ 0.44, 0.5, 0.2 ], [ 0.46, 0.4, 0.17 ], [ 0.34, 0.22, 0.1 ], [ 0.14, 0.09, 0.05 ] ], [ 1.05, 1.05, 0.6 ], TEPAL_OUTLINE, 3.6, { vein: [ 0.8, 0.5, 0.5 ] } ),
	freckled: petal( [ [ 0.74, 0.76, 0.5 ], [ 0.76, 0.74, 0.55 ], [ 0.74, 0.7, 0.55 ], [ 0.6, 0.44, 0.3 ], [ 0.36, 0.22, 0.14 ], [ 0.14, 0.09, 0.05 ] ], [ 1.05, 1, 0.8 ], TEPAL_OUTLINE, 1.7, { paint: { veins: 'fan', outline: TEPAL_OUTLINE, aspect: 1.7, pairs: 7, spots: 26, size: 256 } } ),
	column: { ...POLLEN, ages: [ [ 0.66, 0.66, 0.36 ], [ 0.6, 0.56, 0.3 ], [ 0.5, 0.4, 0.2 ], [ 0.34, 0.22, 0.1 ], [ 0.18, 0.11, 0.06 ], [ 0.08, 0.05, 0.03 ] ] }, stalk: stem( [ [ 0.3, 0.32, 0.14 ], [ 0.26, 0.24, 0.12 ], [ 0.22, 0.15, 0.1 ], [ 0.2, 0.11, 0.075 ], [ 0.13, 0.075, 0.05 ], [ 0.065, 0.042, 0.03 ] ] ),
}, { crowns: [ 2, 3 ], spread: 0.05 } );

// ---- gastrodia, the herb of heaven's hemp (Gastrodia elata): no leaf and no green, a straight stem of 60 to 120 cm the red of brick with dry scales, and a long spike of waxy little flasks
const FLASK: Turned = { kind: 'turned', surface: 'flask', inside: 'flask', rim: 5, length: 0.0135, radius: 0.0052, section: [ [ 0, 0.3 ], [ 0.14, 0.8 ], [ 0.4, 1 ], [ 0.7, 0.8 ], [ 0.92, 0.62 ], [ 1, 0.9 ], [ 0.97, 0.76 ], [ 0.8, 0.5 ], [ 0.6, 0 ] ], rows: 3, sides: 20, lobes: { count: 5, depth: 0.14 }, ages: { rim: - 0.3 }, vary: 0.16 };
export const GASTRODIA: PlantNumbers = clump( 'gastrodia', [ { kind: 'ring', count: [ 1, 3 ], member: {
	kind: 'shoot', length: 0.62, radius: [ 0.0062, 0.0042 ], surface: 'brick', tile: 0.06, sides: 12, steps: 26, bend: { arc: 0.06, wander: 0.05 }, bare: 0.08, rank: 'spiral', count: 7, crowd: 1, outline: { widest: 0.4, base: 0.4, tip: 0.4, foot: 0.95, end: 0.7 }, angle: [ 0.24, 0.2 ], member: { ...GHOST_SCALE, surface: 'husk', length: 0.03, width: 0.012, wave: { count: 1.4, height: 0.08 }, torn: { count: 1, depth: 0.6 } }, vary: 0.12,
	terminal: { kind: 'shoot', length: 0.3, radius: [ 0.0042, 0.0016 ], surface: 'brick', tile: 0.06, sides: 9, steps: 20, bend: { wander: 0.06 }, bare: 0.04, rank: 'spiral', count: 48, crowd: 1.3, outline: { widest: 0.25, base: 0.4, tip: 0.7, foot: 0.95, end: 0.34 }, angle: [ 1.25, 0.5 ], member: stalk( { length: 0.007, radius: [ 0.0008, 0.0009 ], surface: 'brick', sides: 5, steps: 3, bend: { arc: 0.4 }, vary: 0.2, terminal: FLASK } ), terminal: FLASK, vary: 0.14, aged: - 0.3 },
}, rise: [ 1.5, 1.4 ], radius: [ 0, 0.05 ], size: [ 1.1, 0.6 ], age: [ 0.46, 0.4 ], vary: 0.12 } ], {
	brick: stem( [ [ 0.5, 0.32, 0.16 ], [ 0.42, 0.2, 0.09 ], [ 0.32, 0.125, 0.055 ], [ 0.24, 0.095, 0.045 ], [ 0.16, 0.08, 0.042 ], [ 0.08, 0.05, 0.032 ] ], { shine: 0.3, mottle: 0.25, flesh: { share: 0.35, deep: 0.003 } } ), husk: petal( [ [ 0.4, 0.26, 0.15 ], [ 0.34, 0.2, 0.11 ], [ 0.28, 0.16, 0.085 ], [ 0.24, 0.14, 0.075 ], [ 0.18, 0.11, 0.065 ], [ 0.1, 0.066, 0.042 ] ], [ 1.1, 0.95, 0.7 ], GHOST_SCALE.outline, 2.4 ),
	flask: { kind: 'rind', ages: [ [ 0.62, 0.56, 0.28 ], [ 0.56, 0.42, 0.18 ], [ 0.48, 0.28, 0.115 ], [ 0.36, 0.17, 0.075 ], [ 0.2, 0.1, 0.05 ], [ 0.09, 0.055, 0.035 ] ], gloss: 0.36, shine: 0.36, paint: { fibres: 14, long: 3, rough: 0.2, size: 128 }, relief: 0.00006, mottle: 0.14, flesh: { share: 0.7, deep: 0.003 } },
} );

// ---- wolfberry (Lycium barbarum): a bush of 1 to 1.5 m, long thin rods that arch over to the ground, small grey-green leaves in tufts and everywhere hanging berries of 15 mm, orange red
const WOLF_LEAF: Blade = { kind: 'blade', surface: 'leaf', length: 0.034, width: 0.0085, outline: { widest: 0.5, base: 0.75, tip: 0.8 }, rows: 10, columns: 4, bend: { arc: 0.4, weight: 0.1, twist: 0.2 }, fold: 0.25, wave: { count: 1.4, height: 0.05 }, ages: { tip: 0.05 }, tiles: 4, vary: 0.3 };
const WOLFBERRY_FRUIT: Turned = { ...BERRY, length: 0.0165, radius: 0.0047, section: [ [ 0, 0.3 ], [ 0.08, 0.66 ], [ 0.35, 1 ], [ 0.7, 0.92 ], [ 0.93, 0.46 ], [ 1, 0 ] ], sides: 12, vary: 0.2 };
const TUFT = bunch( [
	{ kind: 'ring', count: [ 3, 5 ], member: WOLF_LEAF, rise: [ 1.1, 0.4 ], radius: [ 0.0006, 0.001 ], size: [ 1.1, 0.75 ], age: [ 0.3, 0.5 ], vary: 0.24 },
	{ kind: 'ring', count: [ 0, 3 ], member: stalk( { length: 0.015, radius: [ 0.0005, 0.0006 ], surface: 'stalk', sides: 3, steps: 6, bend: { weight: 4, limp: - 0.2, wander: 0.1 }, vary: 0.2, terminal: WOLFBERRY_FRUIT } ), rise: [ 0.6, 0 ], radius: [ 0.0006, 0.001 ], size: [ 1.05, 0.7 ], age: [ 0.52, 0.26 ], vary: 0.24 },
] );
const ROD: Shoot = { kind: 'shoot', length: 0.55, radius: [ 0.0022, 0.001 ], surface: 'twig', tile: 0.04, sides: 5, steps: 16, bend: { arc: 0.5, weight: 1, wander: 0.14 }, bare: 0.08, rank: 'spiral', count: 17, crowd: 1, outline: { widest: 0.5, base: 0.4, tip: 0.5, foot: 0.8, end: 0.6 }, angle: [ 1.2, 0.8 ], member: TUFT, terminal: TUFT, vary: 0.2, missing: 0.08 };
export const WOLFBERRY: PlantNumbers = clump( 'wolfberry', [ { kind: 'ring', count: [ 6, 9 ], member: { ...ROD, length: 1.15, radius: [ 0.0085, 0.002 ], sides: 8, steps: 30, bend: { arc: 0.55, weight: 0.5, limp: 0.5, wander: 0.16, waves: 1.6 }, bare: 0.3, count: 8, outline: { widest: 0.3, base: 0.5, tip: 0.6, foot: 0.9, end: 0.5 }, angle: [ 0.95, 0.7 ], member: ROD, terminal: ROD, woody: 0.3 }, rise: [ 1.45, 0.8 ], radius: [ 0, 0.05 ], size: [ 1.1, 0.7 ], age: [ 0.5, 0.44 ], vary: 0.2 } ], {
	leaf: herb( [ [ 0.2, 0.28, 0.1 ], [ 0.125, 0.19, 0.07 ], [ 0.072, 0.125, 0.05 ], [ 0.18, 0.165, 0.055 ], [ 0.27, 0.17, 0.055 ], [ 0.11, 0.07, 0.038 ] ], WOLF_LEAF.outline, 4, { pairs: 4, climb: 1.5, size: 256 } ), stalk: stem( GREEN_STEM ), twig: { ...VINE, ages: [ [ 0.34, 0.3, 0.2 ], [ 0.32, 0.27, 0.18 ], [ 0.29, 0.235, 0.155 ], [ 0.23, 0.18, 0.12 ], [ 0.15, 0.115, 0.08 ], [ 0.07, 0.055, 0.04 ] ] },
	berry: berry( [ [ 0.22, 0.34, 0.06 ], [ 0.6, 0.3, 0.04 ], [ 0.62, 0.07, 0.016 ], [ 0.46, 0.024, 0.013 ], [ 0.22, 0.02, 0.014 ], [ 0.08, 0.018, 0.014 ] ], [ 1, 0.24, 0.06 ] ),
} );
