// One beast on one card: on which animal's skin its body is made, what stands on it, what hair it wears in which colours, and how it bears itself.
// What all beasts on four legs have in common is told here once, and what many of them share has a name ( Coats.ts ), so a card holds only what
// makes this one. Its places are told on one animal, the cat ( game/tools/creatures/yardstick.mjs ), and carried from there to the beast's own skin: so what
// is told of a place on the head lies on any head there. On every beast the top of the shoulder blade stands 452 above the ground.
import type { Coat, Creature, Leather, EyeLook, Plumage, Row, Scales, HornLook, Trail, Triple } from '../../../packages/render/creatures.ts';
import type { STUFFS } from './Coats.ts';
import { look, roar, spreading, type Bears } from './Acts.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import { winged, type Shape, type Spliced, type Wings } from './Figure.ts';
import { gallop, hoofed, trot, walk } from './Gaits.ts';

/** How high the top of the shoulder blade stands on every card. */
export const HIGH = 452;

/**
 * A beast's claws against those that such feet have as a rule ( game/tools/creatures/claws.mjs ), one at the end of each toe that its skin shows: so many times as `long` and as `thick`; how steeply they leave the toe ( `down` ) and how far they turn
 * down from there to the tip ( `bent` ), degrees; how much of them is `out`, 1 all; and of what `stuff` they are.
 */
export interface Claws { long?: number; thick?: number; down?: number; bent?: number; out?: number; stuff?: keyof typeof STUFFS }

/** What every beast's body can have besides its flesh. */
interface Worn {
	/** its claws, where the usual ones of such feet do not serve; `false`: none */
	claws?: Claws | false;
	/** how its eyes are cut against those of the animals it is of: so many times as long and as wide open, their outer corners so many degrees higher ( lids.ts ) */
	eyes?: { long?: number; open?: number; slant?: number; /** of a body joined by its bones: how large the ball is and how far it stands out */ size?: number; proud?: number };
	/** a bird's wings; their feathers are the card's `plumage` */
	wings?: Wings;
	/** the last touch on the finished body, bone by bone ( build.mjs ); `first`: what is drawn out so far that its skin has to be made fine after it */
	build?: Build;
	first?: Build;
}

/** A body joined of any animals by their bones, part by part ( game/tools/creatures/spliced.mjs ): for what no one animal can lend its skin to. */
export interface Frame extends Omit<Spliced, 'claws'>, Worn {}

/** A body on the skin of one of the library's animals, its `host` ( game/tools/creatures/body.mjs ): pulled towards another's form, or with another's head. */
export interface Hosted extends Worn, Pick<Spliced, 'horns' | 'limbs'> {
	host: Shape;
	/** towards whose build, and towards whose face, and how much of the way; of some of the face's places alone another share */
	pull?: { body?: [ Shape, number ]; head?: [ Shape, number, Partial<Record<'eye' | 'nose' | 'nostril' | 'ear' | 'jaw' | 'chin' | 'upper' | 'lower' | 'skull', number>>? ] };
	/** whose head it has instead of its own */
	head?: Shape;
	/** how much larger a part is than on them */
	grow?: Partial<Record<'head' | 'ear' | 'tail' | 'legs' | 'paws', number>>;
	/** how steeply its neck rises as it stands at rest, degrees ( 40: most ), and how steeply its face points down, where that is not as with the animals it is of */
	neck?: number;
	nose?: number;
	/** how far its upper lip hangs over the lower one, in the head's length */
	flews?: number;
	/** whether it shows a cat's teeth, which it does unless it stands on hooves */
	teeth?: boolean;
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

/** So many links has every tail ( game/tools/creatures/joints.mjs ). */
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
