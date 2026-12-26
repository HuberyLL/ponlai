// One animal without four legs on one card: a snake, a fish, a bird, a turtle. Their bodies are put together from unrolled animals
// ( tools/island/creature/rolled.mjs ): of which ones the head, the neck, the trunk and the tail are, and how long and how thick each is against
// theirs. All lengths here are measured by the trunk: at its thickest its radius is 100 on every one of them, in the mean.
import type { EyeLook, Kind, Leather, Plumage, Scales, ShellLook, Stuff, Trail, Vec } from '../../render/creatures.ts';
import { fly, perch, spread, type Carries } from './Birds.ts';

/** The unrolled animals of the library. */
export type Rolled = 'viper' | 'keelback' | 'carp' | 'goldfish' | 'bream' | 'salmon' | 'shark' | 'puffer' | 'eel' | 'catfish' | 'ray' | 'whale' | 'turtle' | 'snapper' | 'gull' | 'crow' | 'hawk' | 'owl' | 'swan' | 'grouse' | 'penguin' | 'parakeet' | 'eagle';
/** The animals that have a skin of their own and are mixed with no other: a scan each, with its bones told ( tools/island/creature/whole.mjs ). */
export type Whole = 'gorilla' | 'chimp' | 'elephant' | 'panda' | 'treefrog' | 'monitor' | 'crocodile' | 'trex' | 'salamander' | 'crab' | 'beetle' | 'greatwhite';
export type RolledShares = Partial<Record<Rolled, number>>;
export type Stretch = 'head' | 'neck' | 'trunk' | 'tail';
/** A body put together from any animals of the library, by their bones ( tools/island/creature/spliced.mjs, which tells what each of these is ). */
export interface Spliced {
	parts: Partial<Record<'head' | 'neck' | 'trunk' | 'tail' | 'fore' | 'hind' | 'ear', string | Record<string, number>>>;
	grow?: Record<string, number>;
	long?: Record<string, number>;
	at?: { fore?: number; hind?: number };
	line?: Record<string, number | [ number, number ]>;
	size?: number;
	cell?: number;
	links?: number;
	naked?: Record<string, string[]>;
}
/** Along the middle of a body: its snout, the eye, the corner of the mouth, where the head ends, where the neck does, the trunk's middle and end, the tail's tip; or so far from one of them to the next. */
export type Knot = 'snout' | 'eye' | 'gape' | 'nape' | 'breast' | 'waist' | 'vent' | 'tip';
export type On = Knot | [ Knot, number ];

export interface Form {
	/** it is one scan of its own and mixed with no other; what is told of a mixed one does not count then */
	whole?: Whole;
	spliced?: Spliced;
	mix?: { body: RolledShares } & Partial<Record<Stretch, RolledShares>>;
	/** how much thicker and how much longer a stretch is than on them */
	grow?: Partial<Record<Stretch, number>>;
	long?: Partial<Record<Stretch, number>>;
	/** wider and higher about a place, between two others: a cobra's hood, a carp's hump */
	girth?: { on: On; reach: [ On, On ]; wide?: number; high?: number }[];
	/** it rests with its belly on the ground; or its line rises towards the front so many degrees at these places */
	lies?: boolean;
	/** its line is as bent as that of the animals it is of */
	stands?: boolean;
	line?: Partial<Record<Knot, number>>;
	/** how many bones each stretch has */
	links?: { trunk: number; neck: number; tail: number };
	/** its eyes against those of the animals its head is of: so many times as large, their opening as long and as high, how far the ball stands out of it, its outer corner so many degrees higher; moved up and ahead by columns and rows of the map */
	eyes?: { size?: number; long?: number; open?: number; proud?: number; slant?: number; up?: number; ahead?: number };
	/** its fins by name; those of a pair have bones of that name, `1` and `2` */
	fins?: Record<string, Fin>;
	/** a turtle's shell, and its legs by their pair ( `fore`, `hind` ), each of the animals it names */
	shell?: Piece;
	limbs?: Partial<Record<'fore' | 'hind', Limb>>;
	/** what a bird has besides its body ( tools/island/creature/plucked.mjs ) */
	beak?: Beak;
	/** how far its face runs out ahead of the eyes against the birds it is of, and how full it is: 2 an egg's end */
	face?: { long?: number; full?: number };
	shanks?: Shanks;
	wings?: Wings;
	tail?: TailFan;
	/** where the mouth of the animal it has its head of stood open: so far out the hollow's bottom lies, 1 shuts it */
	mouth?: number;
	/** where its skin is to be finer than all over it */
	fine?: { at: Vec; reach: number; cell: number }[];
}

/** A part unrolled on its own: of which animals, how much thicker ( all of it, or at each of its knots ), how much longer, how much wider and higher in section, moved from where it is on them, and its far end once more. */
export interface Piece { of: RolledShares; grow?: number | number[]; long?: number; wide?: number; high?: number; move?: Vec; ends?: Vec }
/** A leg. `melt`: over what breadth it passes into the body; `claws`: so many round its end, so far to either side of straight ahead, how long and how thick at the root, how much their tips are drawn down. */
export interface Limb extends Piece { melt?: number; claws?: { many?: number; spread?: number; long: number; r: number; droop?: number; stuff?: string } }

/** A beak. Its lengths are shares of the head's radius at the eye. */
export interface Beak {
	long: number;
	/** from its root ( 0 ) to its tip ( 1 ): how high its ridge stands over the line where its halves meet, how deep the lower half is under it, how broad it is to each side */
	rows: [ number, number, number, number ][];
	/** how high that line lies along it, where it is not straight */
	bend?: [ number, number ][];
	/** how full its section is: 2 an ellipse, less a roof */
	full?: number;
	/** how long the lower half is against the upper one, which hooks over it */
	short?: number;
	/** the whole of it turned nose down, degrees, and moved up and ahead */
	down?: number;
	at?: [ number, number ];
	/** where the nostril lies along it and down from the ridge, degrees, and how long it is; or none */
	nostril?: [ number, number, number ] | null;
}

/** A bird's leg below the body: how long the shin and the shank are and how thick the shank, half of it, how long the longest toe. */
export interface Shanks {
	tibia: number;
	tarsus: number;
	toes?: number;
	r?: number;
	/** half as thick as its feathered thigh is */
	thigh?: number;
	/** how far the shin leans back and the shank forward, degrees */
	lean?: [ number, number ];
	/** where on the trunk its hip lies, how far to the side, how far below the middle, how far the knee lies ahead of it */
	at?: On;
	apart?: number;
	low?: number;
	ahead?: number;
	/** which way each toe points, 0 straight ahead, and how long it is against the longest; a web between those that point ahead */
	angles?: number[];
	spans?: number[];
	web?: boolean;
	claws?: { long?: number; r?: number; droop?: number };
	scutes?: number;
}

/** A bird's wings: how far it is from the shoulder to the hand's tip, how long the feathers of the hand and of the forearm are against a raven's, how many the hand, the forearm and the upper arm have. */
export interface Wings {
	long: number;
	hand?: number;
	broad?: number;
	many?: [ number, number, number ];
	/** where on the trunk the shoulder lies, how far down from the back ( 0 to 1 ), how deep in the flesh */
	at?: On;
	high?: number;
	sunk?: number;
	flesh?: number;
	/** folded: how far off the flank it stands, how far it slopes down to the rear and how upright it is, degrees */
	out?: number;
	slope?: number;
	roll?: number;
}

/** The long feathers of a tail: how long the outermost and the middle ones are, how many on either side, which way they point ( 90 straight back ), how far they hang below the body's line. */
export interface TailFan { long: [ number, number ]; many?: number; turn?: [ number, number ]; droop?: number; wide?: number; over?: number }

/** A sheet held out by rays ( tools/island/creature/fins.mjs ). */
export interface Fin {
	/** where its root begins and ends along the body; without, it stands round the end of the tail, from the upper edge to the lower one */
	on?: [ On, On ];
	/** how far down from the middle of the back its root lies, degrees, at its beginning and its end: 0 on the back, 180 under the belly; anywhere else there is one on either side */
	at?: number | [ number, number ];
	/** along the root, 0 to 1: how long its rays are there, and how far they lean back, degrees ( at the tail's end: upwards ) */
	rays: [ number, number, number ][];
	many?: number;
	/** how thick a ray is; how much stouter the first; how deep the edge is cut between two; by how much a ray bends back on its way; how much the sheet bends down and ripples, shares of its length */
	thick?: number;
	spine?: number;
	cut?: number;
	curl?: number;
	cup?: number;
	ripple?: number;
	sunk?: number;
	/** a solid one without rays: half its thickness at the root and at the tip */
	blade?: [ number, number ];
	/** of a pair: how far its two bones beat, degrees, and how often in a second, if it does more than balance */
	beat?: { far: [ number, number ]; often: number };
}

/** What every one of them says of itself. */
export interface Figure {
	name: string;
	/** how thick its trunk is at its thickest, in metres */
	thick: number;
	body: Form;
	scales?: Scales;
	flesh?: Kind['flesh'];
	eyes: EyeLook;
	hide: Record<string, Leather>;
	horn?: Record<string, Stuff>;
	trails?: Trail[];
	breath?: number;
}

const chain = ( of: string, many: number ) => Array.from( { length: many }, ( _, k ) => `${ of }${ k + 1 }` );

/** The bones of a body with so many links ( rolled.mjs ). */
export const spineOf = ( { trunk, neck }: { trunk: number; neck: number } ) => ( { trunk: [ 'pelvis', ...chain( 'spine', trunk - 2 ), 'chest' ], neck: chain( 'neck', neck ), head: 'head', eyes: 'eye' } );

export const SNAKE_LINKS = { trunk: 40, neck: 6, tail: 12 };

export interface Snake extends Figure {
	/** how steeply its last joints before the head rise when it has rolled itself up and looks about, degrees, and how wide its innermost ring is */
	rears?: number[];
	ring?: number;
}

/** A snake: it lies rolled up with its head raised, or goes along in windings. */
export function snakeOf( { name, thick, body, scales, flesh, eyes, hide, horn, trails, breath = 0.12, rears = [ 24, 58, 78, 70, 40, 14 ], ring = 250 }: Snake ): Kind {

	const ground = { high: 0, up: 0, bank: 0, ahead: 60, legs: [], strokes: 0, lies: true };
	return {
		name, unit: thick / 200, scales, flesh, eyes, hide, horn, trails, breath, blink: [ 0, 1 ],
		build: { ...spineOf( body.links ?? SNAKE_LINKS ), legs: [], swells: { chest: [ 0.02, 0.01 ] } },
		swims: {
			look: { ...ground, speed: 0, winding: 1000, aside: 0, rise: rears, nose: 4, coil: { inner: ring, apart: 214 } },
			go: { ...ground, speed: 260, winding: 1500, aside: 330, rise: [ 4, 10, 12, 6 ], nose: 0 },
		},
	};

}

export const FISH_LINKS = { trunk: 7, neck: 2, tail: 5 };

export interface Fish extends Figure {
	/** how fast it goes and how often it strokes when it takes its time, and how far its tail swings then */
	speed?: number;
	beats?: number;
	swings?: number;
	/** its tail goes up and down */
	whale?: boolean;
	/** how much of the swing its head shares, and how long the wave is that runs down it, in lengths of its body: an eel bends all along */
	wave?: { head?: number; long?: number };
}

/** A fish, or a whale: it hangs in the water, or swims. */
export function fishOf( { name, thick, body, scales, flesh, eyes, hide, horn, trails = [], breath = 0.6, speed = 120, beats = 0.9, swings = 70, whale = false, wave: own }: Fish ): Kind {

	const water = { high: 0, up: 0, bank: 0, ahead: 0, winding: 1000, aside: 0, rise: 0, nose: 0, legs: [], strokes: 0 }, wave = { head: 0.16, long: 1.05, ...own, upright: whale };
	const pairs = Object.entries( body.fins ?? {} ).filter( ( [ , f ] ) => f.on && f.at !== undefined && f.at !== 0 && f.at !== 180 ).map( ( [ fin, { beat } ], k ): Trail => ( { bones: [ `${ fin }1`, `${ fin }2` ], both: true, swing: [ 1.4, 0.9 ], damp: 0.6, weight: 0.3, sway: { ...beat ?? { far: [ 16, 10 ], often: 0.7 }, from: 0.2 * k } } ) );
	return {
		name, unit: thick / 200, scales, flesh, eyes, hide, horn, trails: [ ...pairs, ...trails ], breath, blink: [ 0, 1 ],
		build: { ...body.whole && { jaw: 'jaw' }, ...spineOf( body.links ?? FISH_LINKS ), legs: [], swells: { head: [ 0.03, 0 ] } },
		swims: {
			look: { ...water, speed: 0, wave: { ...wave, beats: whale ? 0.2 : 0.4, far: swings } },
			go: { ...water, speed, wave: { ...wave, beats, far: 1.5 * swings } },
		},
	};

}

/** A turtle's body in its shell needs few joints; its neck bends. */
export const TURTLE_LINKS = { trunk: 2, neck: 5, tail: 4 };

const HIND = { upper: 'femur', lower: 'tibia', foot: 'foot', toes: 'toes' }, FORE = { upper: 'humerus', lower: 'radius', foot: 'hand', toes: 'fingers' };

export interface Turtle extends Figure {
	/** how far it goes in a stride, and how many of them it makes in a second */
	stride?: number;
	pace?: number;
	shell: ShellLook;
}

/** A turtle: it walks under a shell that does not bend, or stands and turns its head. */
export function turtleOf( { name, thick, body, scales, shell, flesh, eyes, hide, horn, trails = [], breath = 0.2, stride = 120, pace = 0.5 }: Turtle ): Kind {

	const tread = { down: 0.76, lift: 20, crest: 0.5, ahead: 0, narrow: 0, rise: 5, sway: 0, yaw: 0, roll: 0 };
	return {
		name, unit: thick / 200, scales, shell, flesh, eyes, hide, horn, trails, breath, blink: [ 0.12, 0.5 ],
		build: { ...spineOf( body.links ?? TURTLE_LINKS ), legs: [ HIND, FORE ], shell: 'shell', swells: { neck1: [ 0.03, 0.04 ] } },
		gaits: { walk: { stride, pace, hind: { ...tread, falls: [ 0, 0.5 ], slope: [ [ 0, - 12 ], [ 0.7, 18 ], [ 0.88, - 6 ] ], toes: [ [ 0, 0 ], [ 0.7, 14 ], [ 0.88, - 8 ] ] }, fore: { ...tread, falls: [ 0.56, 0.06 ], slope: [ [ 0, - 14 ], [ 0.7, 14 ], [ 0.88, - 8 ] ], toes: [ [ 0, 0 ], [ 0.7, 10 ], [ 0.88, - 8 ] ] }, low: 0, neck: - 4, nose: 2, steady: 0.4, nod: 0.6 } },
		acts: { look: { seconds: 8, loop: true, keys: [
			[ 0, { neck: [ - 16, 4, 0 ], head: [ - 4, 8, 0 ], feet: [ { at: [ 0, 0, - 10 ] }, { at: [ 0, 0, 14 ] }, { at: [ 0, 0, 16 ] }, { at: [ 0, 0, - 12 ] } ] } ],
			[ 2, { neck: [ - 18, 14, 0 ], head: [ - 6, 26, 2 ] } ], [ 3.6, { neck: [ - 18, 15, 0 ], head: [ - 5, 29, 3 ] } ],
			[ 5.4, { neck: [ - 14, - 8, 0 ], head: [ 0, - 16, - 1 ] } ], [ 6.6, { neck: [ - 14, - 9, 0 ], head: [ 1, - 18, - 1 ] } ],
		] } },
	};

}

/** A bird's trunk is stiff; its neck winds. */
export const BIRD_LINKS = { trunk: 4, neck: 6, tail: 1 };

export interface Bird extends Figure {
	plumage: Plumage;
	/** how it holds itself against the way its body was unrolled, degrees nose down */
	carries?: Carries;
	/** metres a second, and how often it beats its wings */
	speed?: number;
	beats?: number;
}

/** A bird: it stands and looks about, spreads its wings, or flies. */
export function birdOf( { name, thick, body, plumage, eyes, hide, horn, trails, breath = 0.4, carries = {}, speed = 9, beats = 2.4 }: Bird ): Kind {

	const { wings, shanks } = body, unit = thick / 200, tall = shanks ? 0.8 * shanks.tibia + 0.92 * shanks.tarsus + 40 : 100, k = ( wings?.long ?? 0 ) / 224;
	return {
		name, unit, plumage, eyes, hide, trails, breath, blink: [ 0.25, 0.75 ], horn: { claw: { tones: [ [ 0.05, 0.036, 0.03 ], [ 0.018, 0.014, 0.012 ] ], rough: [ 0.4, 0.26 ] }, ...horn },
		build: {
			...spineOf( body.links ?? BIRD_LINKS ), ...( body.beak && { jaw: 'jaw' } ), swells: { chest: [ 0.02, 0.016 ] },
			legs: shanks ? [ HIND ] : [],
			...( wings && { wings: [ { arm: [ 'wing1', 'wing2', 'wing3' ], quills: [ 'primary', 'secondary', 'tertial' ], shut: { arm: [ 99, - 60, 97 ], quills: [ 100, 93 ], roll: wings.roll ?? 76, slope: wings.slope ?? 22, out: wings.out ?? 26, stack: 0.7 * k } } ] } ),
			...( body.tail && { fan: { on: 'tail1', quill: 'rectrix' } } ),
		},
		acts: { look: perch( carries ), ...( wings && { spread: spread( tall, carries ) } ) },
		...( wings && { flights: { fly: fly( tall, unit, { speed, beats } ) } } ),
	};

}

export interface Crawler extends Figure {
	/** its bones: how many its trunk, its neck and its tail have */
	links: { trunk: string[]; neck: number };
	jaw?: boolean;
	stride?: number;
	pace?: number;
}

/** What goes on four legs that stand out from its sides: a frog, a lizard, a newt. It walks as its whole trunk winds, or looks about. */
export function crawlerOf( { name, thick, scales, flesh, eyes, hide, horn, trails = [], breath = 0.5, links: { trunk, neck }, jaw, stride = 120, pace = 1 }: Crawler ): Kind {

	const tread = { down: 0.7, lift: 16, crest: 0.5, ahead: 0, narrow: 0, rise: 3, sway: 8, yaw: 9, roll: 0 };
	return {
		name, unit: thick / 200, scales, flesh, eyes, hide, horn, trails, breath, blink: [ 0.12, 0.5 ],
		build: { trunk, neck: Array.from( { length: neck }, ( _, k ) => `neck${ k + 1 }` ), head: 'head', eyes: 'eye', ...jaw && { jaw: 'jaw' }, legs: [ HIND, FORE ], swells: { [ trunk[ trunk.length - 1 ] ]: [ 0.03, 0.02 ] } },
		gaits: { walk: { stride, pace, hind: { ...tread, falls: [ 0, 0.5 ], slope: [ [ 0, 0 ] ], toes: [ [ 0, 0 ] ] }, fore: { ...tread, falls: [ 0.5, 0 ], slope: [ [ 0, 0 ] ], toes: [ [ 0, 0 ] ] }, low: 0, neck: 0, nose: 0, steady: 0.5, nod: 0.4 } },
		acts: { look: { seconds: 6, loop: true, keys: [ [ 0, { neck: [ - 4, 4, 0 ], head: [ - 4, 8, 0 ] } ], [ 1.6, { neck: [ - 5, 8, 0 ], head: [ - 5, 16, 2 ] } ], [ 3.2, { neck: [ - 4, - 5, 0 ], head: [ - 3, - 10, - 1 ] } ], [ 4.6, { neck: [ - 3, - 4, 0 ], head: [ - 3, - 8, 0 ] } ] ] } },
	};

}

export interface Legged extends Figure {
	/** its pairs of legs by their bones' name, the hind ones first; each has four joints */
	legs: string[];
	/** how far it goes in a second, its own unit */
	speed?: number;
}

/** What goes on many legs under a hard shell: a crab, a beetle. */
export function leggedOf( { name, thick, scales, flesh, eyes, hide, horn, trails = [], breath = 0.3, legs, speed = 160 }: Legged ): Kind {

	const ground = { high: 0, up: 0, bank: 0, ahead: 60, lies: true, winding: 1000, aside: 0, rise: 0, nose: 0 }, still = legs.map( () => ( { held: [ 0, 0, 0, 0 ], swing: [ 0, 0, 0, 0 ] } ) );
	return {
		name, unit: thick / 200, scales, flesh, eyes, hide, horn, trails, breath, blink: [ 0, 1 ],
		build: { trunk: [ 'pelvis', 'chest' ], neck: [], head: 'head', legs: legs.map( ( l ) => ( { upper: `${ l }1`, lower: `${ l }2`, foot: `${ l }3`, toes: `${ l }4` } ) ), swells: {} },
		swims: { look: { ...ground, speed: 0, legs: still, strokes: 0 }, go: { ...ground, speed, legs: still.map( ( l ) => ( { ...l, swing: [ 14, 6, 0, 0 ] } ) ), strokes: 8 } },
	};

}
