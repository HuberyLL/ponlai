// One beast on one card: of which animals its body is mixed, what stands on it, what hair it wears in which colours, and how it bears itself.
// What all beasts on four legs have in common is told here once, and what many of them share has a name ( Coats.ts ), so a card holds only what
// makes this one. Its numbers are those of the one skin that they all share ( game/tools/creatures/shared.mjs ): on every one of them the top of the
// shoulder blade stands 452 above the ground, and what is told of a place on the head lies on any head there.
import type { Coat, Creature, Leather, EyeLook, Plumage, Row, Scales, HornLook, Trail, Triple } from '../../../packages/render/creatures.ts';
import { look, roar, spreading, type Bears } from './Acts.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import { winged, type Shape, type Spliced, type Wings } from './Figure.ts';
import { gallop, hoofed, trot, walk } from './Gaits.ts';

/** How high the top of the shoulder blade stands on every card. */
export const HIGH = 452;

export interface Frame extends Spliced {
	/** how steeply its neck rises as it stands at rest, degrees ( 40: most ), and how steeply its face points down, where that is not as with the animals it is of */
	neck?: number;
	nose?: number;
	/** whose feet, where they are not those of the animal that its legs are mostly of; and how much larger than the leg asks for */
	feet?: Shape | { fore: Shape; hind: Shape };
	paws?: number;
	/** whether it shows a cat's teeth, which it does unless it stands on hooves */
	teeth?: boolean;
	/** how its eyes are cut against those of the animals it is of: so many times as long and as wide open, their outer corners so many degrees higher ( lids.ts ) */
	eyes?: { long?: number; open?: number; slant?: number; /** of a body joined by its bones alone: how large the ball is and how far it stands out */ size?: number; proud?: number };
	/** a bird's wings, on a body joined by its bones; their feathers are the card's `plumage` */
	wings?: Wings;
	/** the last touch on the finished body, bone by bone ( build.mjs ); `first`: what is drawn out so far that its skin has to be made fine after it */
	build?: Build;
	first?: Build;
}

/** A body made of the library's animals on their own skins ( game/tools/creatures/body.mjs ): one is the host, pulled towards another's form, or with another's head. */
export interface Hosted extends Pick<Frame, 'horns' | 'limbs' | 'neck' | 'nose' | 'teeth' | 'eyes' | 'build' | 'first'> {
	host: Shape;
	/** towards whose build, and towards whose face, and how much of the way; of some of the face's places alone another share */
	pull?: { body?: [ Shape, number ]; head?: [ Shape, number, Partial<Record<'eye' | 'nose' | 'nostril' | 'ear' | 'jaw' | 'chin' | 'upper' | 'lower' | 'skull', number>>? ] };
	/** whose head it has instead of its own */
	head?: Shape;
	grow?: { head?: number; ear?: number };
	/** how far its upper lip hangs over the lower one, in the head's length */
	flews?: number;
}

export interface Build {
	size?: number;
	long?: Record<string, number>;
	girth?: Record<string, number | [ number, number ]>;
	lean?: Record<string, number | [ number, number, number ]>;
	swells?: { at: Triple; reach: Triple; by?: Triple; move?: Triple; both?: boolean }[];
	creases?: { path: Triple[]; wide: number; deep: number; heart: Triple; both?: boolean }[];
	even?: number;
	/** its hands do not stand on the ground: their legs keep their own length */
	free?: boolean;
}

export interface Card {
	name: string;
	/** how high its withers stand, in metres */
	tall: number;
	body: Frame | Hosted;
	coat?: Coat;
	scales?: Scales;
	plumage?: Plumage;
	/** the colours of the skin that shows between its scales, where that is not as its hair is */
	flesh?: Creature['flesh'];
	eyes: EyeLook;
	whiskers?: Row[];
	hide: Record<string, Leather>;
	horn: Record<string, HornLook>;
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
export function kindOf( { name, tall, body, coat, scales, plumage, flesh, eyes, whiskers, hide, horn, hooved, hips = hooved ? 395 : 370, walks: [ low, down ] = [ 14, 4 ], bears, tail, trails = [], lids, breath = 0.5 * tall ** - 0.6 }: Card ): Creature {

	const wings = 'wings' in body ? body.wings : undefined, unit = tall / HIGH, stands = { neck: 14, nose: 2, ...bears };
	return {
		name, unit, coat, scales, plumage, flesh, eyes, whiskers, hide, horn, build: wings ? { ...FOUR_LEGS, wings: winged( wings ) } : FOUR_LEGS, lids, breath,
		gaits: { walk: ( hooved ? hoofed.walk : walk )( hips, unit, { neck: low, nose: down } ), trot: trot( hips, unit ), gallop: gallop( hips, unit ) },
		acts: { look: look( hips, stands ), roar: wings ? spreading( roar( hips, stands ) ) : roar( hips, stands ) },
		trails: [ ...tail ? [ { bones: TAIL, ...tail } ] : [], ...trails ],
	};

}
