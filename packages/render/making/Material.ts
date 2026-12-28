// What the building's parts are made of: the plants' two kinds of surface, a sheet that light comes
// through and a rind, with this folder's paints beside theirs, solid wood, what has no grain (stone,
// fired clay, earth, lime), glass, and how each grows old.
//
// How old and how damp a part is stands in its line (Build.ts), so one grown log serves the new
// house and the ruin. Its material says once what those two numbers do to it: how far it goes along
// its own ramp of colours, how much of the sun's grey it takes, where the mould gets into it, what the
// wet does to it, and what grows on it where it stays wet.
import type { GrainNumbers } from '../ground/Grain.ts';
import type { BladePaint, RindPaint } from '../vegetation/grown/Paint.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import type { Rgb, Rind, Sheet } from '../vegetation/grown/Surface.ts';
import type { GrainPaint, PartPaint, YearsPaint } from './Paint.ts';

export interface Weathering {
	/** how far along its colours the oldest is from the new */
	ages: number;
	/** the colour the sun and the rain bleach it to, and how much of it the oldest has */
	bleached: Rgb;
	bleach: number;
	/** the mould that takes it in clouds along the grain: its colour, how much of it the newest has already, how far a cloud reaches along it and across, metres */
	mould: { colour: Rgb; share: number; long: number; wide: number };
	/** soaked, against dry: its colour, and how much smoother it is */
	soaked: Rgb;
	slick: number;
	/** how much moss and algae take it where it is old and damp, 0 to 1 */
	moss: number;
}

/** Stone, brick, earth, lime: its colours stand in its mesh (Block.ts), and its finest grain is a tile laid on from three sides (ground/Grain.ts). */
export interface Mineral {
	kind: 'mineral';
	grain: GrainNumbers;
	/** how strongly it mirrors: 0.5 a dressed stone */
	shine: number;
	/** what lies over it where its outermost coat is whole, a glaze, lacquer, leaf of gold ( its mesh says where, Solid.ts ): how strongly that mirrors, how much of the grain shows through it, 0 to 1, and whether it is a metal */
	finish?: { shine: number; grain: number; metal?: boolean };
	/** so thin that light comes through it, paper, shell, horn: what colour that gets on its way, and how much of the light goes through */
	through?: { colour: Rgb; share: number };
	/** light goes into it and comes out again beside where it went in, as in jade, wax or white marble: what colour it gets there, how far it goes, metres, and how much of the light does so */
	into?: { colour: Rgb; far: number; share: number };
	/** one sees into it, as into a crystal: how much of the light goes through its faces, how strongly it bends there, and how much of its inside is veiled by what grew in with it, in clouds so long, metres */
	clear?: { share: number; bends: number; veil: number; long: number };
	/** it shines by itself, in the colour that stands in its mesh: how many times as bright as that colour would be under white light of strength one. Whoever draws it puts lamps where it lights what is round it */
	glows?: number;
	weathering: {
		/** the dirt of years: its colour, and how much of the part's own it hides on the oldest out in the open and in the hollows */
		grime: { colour: Rgb; open: number; low: number };
		/** rounds of lichen on what faces the sky: their colours, and how much of the oldest they cover */
		lichen: { colours: readonly [ Rgb, Rgb ]; share: number };
		soaked: Rgb;
		slick: number;
		moss: number;
	};
}

/** Solid wood (Timber.ts). Its years are painted on one sheet, laid on by how old the tree was where that wood grew, its fibres on another, laid on by the place on the face. */
export interface Timbered {
	kind: 'wood';
	paint: YearsPaint;
	fibre: GrainPaint;
	/** how far the hard lines of the years stand out, new and at its oldest, and the relief of the fibres, metres */
	relief: { years: Span; fibres: number };
	gloss: number;
	shine: number;
	/** fresh from the tool: the outer wood, the heart, a knot, and what lies in a crack or round a dead knot; the hard line of a year against the soft wood beside it, as a factor; how strongly the streaks show, 0 to 1 */
	colours: { sap: Rgb; heart: Rgb; knot: Rgb; dark: Rgb; hard: Rgb; streaks: number };
	weathering: {
		/** what years under an eave make of its soft wood and of its hard lines, and what the sun and the rain do: the lines, dark when it was new, are then the pale ones */
		browned: { soft: Rgb; hard: Rgb };
		greyed: { soft: Rgb; hard: Rgb };
		/** how sharply one strip along the grain differs in that from the next, 0 to 1 */
		strips: number;
		soaked: Rgb;
		slick: number;
		moss: number;
	};
}

/** Window glass (Pane.ts): its colour is what is left of the light on its way through; what dulls it is the dust of years. */
export interface Glass {
	kind: 'glass';
	/** what a metre of it leaves of the light: seen through its cut edge it is green */
	clear: Rgb;
	/** its refractive index */
	bends: number;
	/** coloured in the pot: what one pane of it leaves of the light */
	stained?: Rgb;
	weathering: {
		/** dust and the marks of rain: their colour, and how much of the light they take on the oldest, out in the open and along its rim, where no cloth comes */
		dust: { colour: Rgb; open: number; rim: number };
	};
}

/** Nothing but light in the air ( Light.ts ): whoever draws it adds it to what lies behind. Its colour stands in its mesh, and beside it how much of it is there. */
export interface Lit {
	kind: 'light';
	/** how many times as bright as its colour would be under white light of strength one */
	glows: number;
	/** `fall`: threads side by side that run down it; `veil`: slow clouds with bright seams between them; `cord`: something round, bright where one looks through the most of it */
	as: 'fall' | 'veil' | 'cord';
	/** how far it is from one thread or one cloud to the next, metres; how much of all the light is in them and not between them, 0 to 1; how fast they run, metres a second */
	threads: { every: number; share: number; runs: number };
	/** how much of what lies behind it can no longer be seen where it is brightest, 0 to 1 */
	hides: number;
}

type Painted<S> = Omit<S, 'paint'> & { paint: BladePaint | RindPaint | PartPaint; weathering: Weathering };
export type PartMaterial = Painted<Sheet> | Painted<Rind> | Mineral | Timbered | Glass | Lit;
