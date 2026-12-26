// One beast on one card: of which animals its body is mixed, what stands on it, what hair it wears in which colours, and how it bears itself.
// What all beasts on four legs have in common is told here once, and what many of them share has a name ( Coats.ts ), so a card holds only what
// makes this one. Its numbers are those of the one skin that they all share ( tools/island/creature/shared.mjs ): on every one of them the top of the
// shoulder blade stands 452 above the ground, and what is told of a place on the head lies on any head there.
import type { Coat, Kind, Leather, EyeLook, Row, Scales, Stuff, Trail, Vec } from '../../render/creatures.ts';
import { look, roar, type Bears } from './Acts.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import type { Spliced, Whole } from './Figure.ts';
import { gallop, hoofed, trot, walk } from './Gaits.ts';

/** How high the top of the shoulder blade stands on every card. */
export const HIGH = 452;

/** The animals of the library; and those of which it has the heads alone. */
export type Shape = 'cat' | 'lioness' | 'tiger' | 'cheetah' | 'dog' | 'bear' | 'redpanda' | 'otter' | 'mouse' | 'horse' | 'goat' | 'okapi' | 'pig' | 'bull' | 'rhino' | 'hippo' | Head;
export type Head = 'lion' | 'grizzly' | 'wolf' | 'stag' | 'guardian' | 'stonelion' | 'pixiu';

/** Where on a body: each lies in a wider one that speaks for it where the card does not name it ( tools/island/creature/mixed.mjs ). */
export type Region = 'body' | 'trunk' | 'front' | 'belly' | 'rump' | 'neck' | 'tail' | 'legs' | 'fore' | 'hind' | 'head' | 'ear' | 'nose' | 'muzzle' | 'chin' | 'eye' | 'brow' | 'cheek' | 'skull';

/** How much of each animal: shares of their sum. One may be more than all of it against others below nought, which makes what tells it from them stronger than it ever was. */
export type Shares = Partial<Record<Shape, number>>;

export interface Beam { path: Vec[]; r: number[]; flat?: number }

export interface Frame extends Omit<Spliced, 'grow'> {
	/** it is one scan of its own and mixed with no other ( Figure.ts ); what is told of a mixed one does not count then */
	whole?: Whole;
	/** of which animals, region by region */
	mix?: { body: Shares } & Partial<Record<Region, Shares>>;
	/** how much larger a region, or a part, is than on them */
	grow?: Partial<Record<Region, number>> | Spliced[ 'grow' ];
	/** how steeply its neck rises as it stands at rest, degrees ( 40: most ), and how steeply its face points down, where that is not as with the animals it is of */
	neck?: number;
	nose?: number;
	/** whose feet, where they are not those of the animal that its legs are mostly of; and how much larger than the leg asks for */
	feet?: Shape | { fore: Shape; hind: Shape };
	paws?: number;
	/** whether it shows a cat's teeth, which it does unless it stands on hooves */
	teeth?: boolean;
	/** how its eyes are cut against those of the animals it is of: so many times as long and as wide open, their outer corners so many degrees higher ( lids.ts ) */
	eyes?: { long?: number; open?: number; slant?: number };
	/** what stands in its skin and does not bend, each beam from its root under the skin to its tip ( antler.mjs ) */
	horns?: { stuff: string; bone: 'head' | 'jaw'; beams: Beam[]; cell: number; furrow?: number; many?: number; long?: number; burr?: number; at?: number; join?: number }[];
	/** what grows out of its skin and bends: barbels, more tails ( sprout.mjs ) */
	limbs?: { name: string; parent: string; from: Vec; way: Vec; rest: Vec; long: number; links: number; r: number[]; hole: number; step: number }[];
	/** the last touch on the mixed body, bone by bone ( build.mjs ); `first`: what is drawn out so far that its skin has to be made fine after it */
	build?: Build;
	first?: Build;
}

export interface Build {
	size?: number;
	long?: Record<string, number>;
	girth?: Record<string, number | [ number, number ]>;
	lean?: Record<string, number | [ number, number, number ]>;
	swells?: { at: Vec; reach: Vec; by?: Vec; move?: Vec; both?: boolean }[];
	creases?: { path: Vec[]; wide: number; deep: number; heart: Vec; both?: boolean }[];
	even?: number;
	/** its hands do not stand on the ground: their legs keep their own length */
	free?: boolean;
}

export interface Card {
	name: string;
	/** how high its withers stand, in metres */
	tall: number;
	body: Frame;
	coat?: Coat;
	scales?: Scales;
	/** the colours of the skin that shows between its scales, where that is not as its hair is */
	flesh?: Kind['flesh'];
	eyes: EyeLook;
	whiskers?: Row[];
	hide: Record<string, Leather>;
	horn: Record<string, Stuff>;
	/** it goes on hooves, and what that changes in its walk */
	hooved?: boolean;
	/** how high its hips stand, where that is not as with most */
	hips?: number;
	/** how much lower than at rest it bears its neck and its nose as it walks; and as it looks round and roars, against a fox, and how far its mouth stands open then */
	walks?: [ number, number ];
	bears?: Bears;
	/** how its tail hangs and swings */
	tail?: Omit<Trail, 'bones'>;
	trails?: Trail[];
	lids?: number;
	breath?: number;
}

/** So many links has every tail ( shared.mjs ). */
const TAIL = Array.from( { length: 8 }, ( _, k ) => `tail${ k + 1 }` );

/** The kind that a card tells of. */
export function kindOf( { name, tall, coat, scales, flesh, eyes, whiskers, hide, horn, hooved, hips = hooved ? 395 : 370, walks: [ low, down ] = [ 14, 4 ], bears, tail, trails = [], lids, breath = 0.5 * tall ** - 0.6 }: Card ): Kind {

	const unit = tall / HIGH, stands = { neck: 14, nose: 2, ...bears };
	return {
		name, unit, coat, scales, flesh, eyes, whiskers, hide, horn, build: FOUR_LEGS, lids, breath,
		gaits: { walk: ( hooved ? hoofed.walk : walk )( hips, unit, { neck: low, nose: down } ), trot: trot( hips, unit ), gallop: gallop( hips, unit ) },
		acts: { look: look( hips, stands ), roar: roar( hips, stands ) },
		trails: [ ...tail ? [ { bones: TAIL, ...tail } ] : [], ...trails ],
	};

}
