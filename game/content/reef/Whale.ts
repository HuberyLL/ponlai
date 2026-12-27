// The skeleton of a great whale that sank here long ago, and what its bones wear ( render/reef/Whale.ts ).
//
// The reef has taken it over as it takes a rock, but less: what is ivory still shows between the
// crusts, pitted where the sea has eaten into it.
import type { Reef, Rock, Whale } from '../../../packages/render/reef.ts';
import { reef } from './Reef.ts';
import { bed, rock } from './Rock.ts';

export const whale: Whale = { long: 25, fallen: 0.14, broken: 0.12, slipped: 1, strewn: 4, touch: 0.008 };

/** Worms that live on nothing but bones ( Osedax ): a thin trunk rooted in the bone, on it four plumes red with blood, their gills. */
const boneworm: Rock[ 'sitting' ][ number ] = {
	small: {
		form: 'feathers', body: 'pale', radius: 0.0011, high: 0.016, count: [ 4, 4 ], out: [ 0.12, 0.6 ],
		feather: { arm: 'blood', side: 'blood', length: [ 0.011, 0.016 ], thick: [ 0.0006, 0.00025 ], bend: { arc: - 0.5, wander: 0.15 }, pairs: 17, long: 0.0026, fine: 0.0002, open: 0.5, raised: 0.3, curl: 0.3, steps: 7 },
	},
	kinds: 8, room: 0.01, clump: 0.15, share: 0.13, light: [ 0, 1 ], size: [ 0.6, 1.3 ], up: 0.35, on: 'down',
};
/** how much of each small thing of the reef's there is on bones: little weed, that would hide them, and fewer young corals */
const share = ( { form }: Rock[ 'sitting' ][ number ][ 'small' ] ) => form === 'fans' || form === 'chain' || form === 'tuft' ? 0.25 : form === 'young' ? 0.35 : 0.55;

export const bones: Rock = {
	surface: 'ivory', cell: 0.008, blend: 0.012, uneven: 0.005,
	// flutes along the bone, long cracks, the holes its vessels went through; where its shell has gone, the sponge inside it
	relief: [
		{ over: 0.26, high: 0.008, crease: 0.1 }, { over: 0.05, high: 0.0018, crease: 0.1, along: 9 }, { over: 0.07, high: 0.009, crease: 0, split: 0.035, along: 8 }, { over: 0.03, high: 0.005, crease: 0, split: 0.05, along: 9 },
		{ over: 0.015, high: 0.009, crease: 1, pits: 0.022, along: 1.5 }, { over: 0.0055, high: 0.0028, crease: 1, pits: 0.045 },
		{ over: 0.02, high: 0.004, crease: 0.4, inner: true }, { over: 0.0085, high: 0.006, crease: 1, pits: 0.36, along: 1.5, inner: true }, { over: 0.0045, high: 0.0025, crease: 1, pits: 0.4, inner: true },
	],
	shell: { thick: 0.0045, gone: 0.04 },
	settle: 0.05, ragged: 0.85, free: 12, crusts: rock.crusts,
	// (only the short kinds: long threads would hide a rib)
	down: { ...rock.down, tufts: rock.down.tufts.filter( ( q ) => q.high < 0.012 ), bare: 0.8 },
	sitting: [ ...rock.sitting.map( ( s ) => ( { ...s, share: share( s.small ) * s.share } ) ), boneworm ],
};

/** How much more often than on the reef a kind settles on the bones; what is not named, a quarter as often. */
const OFTEN: Readonly<Record<string, number>> = { pinkanemone: 3.2, bandedanemone: 3.2, bluedaisies: 1.8, crowns: 0.8, featherstar: 1.7, squirts: 0.9, greytubes: 0.5, softbush: 1.1, rose: 0.12, discs: 0.35, ribbon: 0.4, lips: 0.3, redspines: 0.6, whips: 0.2, seapen: 0.2, tubeanemone: 1.3, scallop: 0.4 };

/** What stands on the bones: the reef's own kinds, fewer of those that build a reef and more of those that hold to a bone, so that its shape still shows between them; the balls no broader than the bone. */
export const onBones: Reef[ 'standing' ] = reef.standing.filter( ( s ) => ! s.plant ).map( ( s ) => ( { ...s, share: s.share * ( OFTEN[ s.coral ] ?? 0.25 ), bears: s.coral === 'brain' || s.coral === 'stars' ? 0.35 : s.bears } ) );

/** The sand it lies on: far from any reef, with little broken coral on it, and next to no banks, which would bury the bones of its fingers. */
export const openSand: Reef[ 'bed' ] = { ...bed, bank: 0.01, pieces: bed.pieces.map( ( q ) => ( { ...q, per: 0.15 * q.per } ) ) };
