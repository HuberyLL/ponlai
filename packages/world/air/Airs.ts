// The airs of a world's places: over the sands hangs dust, over burnt land smoke that its glow lights from below, and round the highest
// mountain the clouds lie deeper than anywhere. What one sees is this, times the hour, times the weather.
//
// Two things follow from a place's air. What truly hangs in it belongs to the place, and is seen from afar as well: a wall of dust on the
// horizon, a red glow at night. It is told by a small map of the whole world, which is made once ( `lay` ), and by cells before the eye
// ( `look`: airsseen.wgsl ). How a picture is developed goes with the eye instead, and turns to that of a place as one comes into it: over
// kilometres, for so softly do the maps of whose air lies where begin ( tools/world/airs.mjs ).
import { BUFFER, halfOf, TEXTURE, type Bindings, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { EARTHLY, leaning, NO_LEAN, owning, type Clime, type Lean, type OwnSky, type SkyName } from '../../render/heavens/index.ts';
import { AIRED, MAP } from '../land/format.ts';
import type { Vec } from '../maths.ts';
import code from './airs.wgsl?raw';
import { STILL, type Drifts } from './Drift.ts';
import type { Runs } from './Pools.ts';
import lit from './airslit.wgsl?raw';
import seen from './airsseen.wgsl?raw';

/** what a shader that asks for it begins with; and one that asks for the light it sends as well */
export const AIR_OF = code, AIR_LIT = `${ code }\n${ lit }`;

/** What the air of a place is like. */
export interface Air {
	/** what of the sky over it is another than the Earth's ( render/heavens/Own.ts ): it goes with the eye, as the picture's lean does */
	sky?: Partial<OwnSky>;
	/** the weather that it always has, whatever it is elsewhere */
	weather?: SkyName;
	/** what lies over its ground: its colour, as the share of light that it sends on; how much of the light a kilometre of it takes out of its way; over how many metres it thins to a third */
	dust: { colour: Vec; thick: number; tall: number };
	/** what hangs higher, of the same colour: how high over the ground its middle is, and half its depth, metres; and how much of the day's light it sends on, 1 as much as the dust: smoke is black with soot */
	pall?: { thick: number; high: number; deep: number; sends?: number };
	/** how much more of what lies there a storm raises than from ordinary dry land, 1 as much */
	stirs?: number;
	/** how uneven both are, 0 to 1 */
	uneven: number;
	/** the light of the ground, a white card in the sun being about 1, and over how many metres it is lost */
	glow?: { light: Vec; tall: number };
	/** how much there is of the sea of clouds, and of the rain, times what the weather gives */
	pools: number;
	rains: number;
	/** how much of what falls there is snow at any height, 0 to 1 */
	snows?: number;
	/** what drifts in it close to the ground, 0 to 1, by a quiet day; and the colour of its motes of light, which come out as it gets dark, and of its dew */
	drifts?: Partial<Drifts>;
	motes?: Vec;
	/** how a picture leans that is taken in it ( render/heavens/Tone.ts ); and by how many stops more the lens closes once the lamp stands high, or opens if less than 0: most of all where all the ground is white */
	lean: Lean;
	glares?: number;
}

const CLEAN: Vec = [ 0.86, 0.93, 1 ];
/** What stands dark before a low sun keeps its own colour in all of them. */
const SOFT: Lean = { ...NO_LEAN, soft: 1 };
/**
 * That of all land and sea between the places, in a world that has any: ivory light under a sky of old green and blue, as on a painting on silk. No place is as bright as a photograph
 * of a fine day: lights are few, and what is near stands dark before what is far.
 */
const PLAIN: Air = {
	sky: { turns: [ 0.92, 1.2, 0.78 ], sun: [ 1.05, 1, 0.9 ], haze: 1.5 }, dust: { colour: [ 0.86, 0.94, 0.92 ], thick: 0.01, tall: 900 }, uneven: 0.5, pools: 1, rains: 1,
	lean: { ...SOFT, darks: [ 0.95, 1.01, 1.03 ], lights: [ 1.03, 1.005, 0.94 ], print: 1.12, fill: 1.15, foot: 0.03, ev: - 0.5 }, glares: 0.15,
};
/** Each by the name that a world has for it ( land/format.ts `airs` ). */
export const AIRS: Readonly<Record<string, Air>> = {
	// cold and thin over a sea of clouds that hardly ever goes, under a sky of green jade that the low sun turns to rose
	high: {
		sky: { turns: [ 0.72, 1.35, 0.95 ], sun: [ 1.05, 1, 0.92 ], drapes: 0.2 }, dust: { colour: CLEAN, thick: 0.012, tall: 1600 }, uneven: 0.5,
		pools: 1.3, rains: 1, drifts: { motes: 0.06 }, lean: { ...SOFT, darks: [ 0.94, 1.01, 1.05 ], lights: [ 1.01, 1.005, 0.98 ], chroma: 1.02, blues: 1.1, print: 1.14, fill: 1.15, foot: 0.03, ev: - 0.5 }, glares: 0.15,
	},
	// all is brown and red: the sun a disc behind smoke, the ground lit from its own cracks
	burnt: {
		sky: { turns: [ 1.7, 0.85, 0.6 ], sun: [ 1.05, 0.95, 0.85 ], haze: 1.5, face: 5 }, dust: { colour: [ 0.43, 0.275, 0.2 ], thick: 0.075, tall: 900 }, pall: { thick: 1.4, high: 3000, deep: 800, sends: 0.24 }, stirs: 0.4, uneven: 0.8, glow: { light: [ 0.46, 0.092, 0.022 ], tall: 950 },
		pools: 0, rains: 0, drifts: { ash: 0.55, embers: 0.5 }, lean: { ...SOFT, darks: [ 1, 0.98, 0.99 ], lights: [ 1.06, 0.98, 0.87 ], wb: [ 1.03, 1, 0.9 ], chroma: 0.88, blues: 0.4, print: 1.1, fill: 2.6, foot: 0.032, ev: - 0.4, open: 0.75 }, glares: 0.5,
	},
	// fine ice in the air over land that never thaws: a pale sun, and white all round when the wind takes the snow up again
	ice: {
		sky: { turns: [ 0.7, 1.7, 1.25 ], sun: [ 0.93, 1, 1.04 ], haze: 2, drapes: 0.5 }, dust: { colour: [ 0.93, 0.98, 1 ], thick: 0.08, tall: 420 }, uneven: 0.7,
		pools: 0.65, rains: 1, snows: 1, drifts: { snow: 0.12 }, lean: { ...SOFT, darks: [ 0.9, 1.01, 1.1 ], lights: [ 0.97, 1.005, 1.04 ], wb: [ 0.97, 1, 1.03 ], chroma: 1, blues: 0.95, print: 1.12, foot: 0.03, ev: - 0.75 }, glares: 0.55,
	},
	// dust as far as one sees, red gold against the sun, which is as large here as nowhere else
	sands: {
		sky: { turns: [ 1.4, 1.35, 0.55 ], sun: [ 1.05, 0.97, 0.85 ], haze: 1.5, face: 9 }, dust: { colour: [ 0.9, 0.57, 0.27 ], thick: 0.12, tall: 1300 }, stirs: 2.2, pall: { thick: 0.22, high: 2800, deep: 900 }, uneven: 0.75,
		pools: 0, rains: 0, drifts: { sand: 0.35 }, lean: { ...SOFT, darks: [ 0.98, 0.99, 1.03 ], lights: [ 1.06, 0.975, 0.89 ], wb: [ 1.05, 0.99, 0.95 ], chroma: 0.85, blues: 0.45, print: 1.05, fill: 3.6, foot: 0.03, ev: - 0.6, open: 0.7 }, glares: 0.35,
	},
	// where the dead go: never a whole day, ink and green, a cold light low in the mist
	gloom: {
		sky: { turns: [ 0.6, 1.1, 0.8 ], sun: [ 0.46, 0.55, 0.52 ], haze: 1.8, drapes: 0.35 }, dust: { colour: [ 0.5, 0.74, 0.7 ], thick: 0.07, tall: 520 }, pall: { thick: 0.35, high: 3400, deep: 700, sends: 0.8 }, uneven: 0.85, glow: { light: [ 0.008, 0.05, 0.042 ], tall: 380 },
		pools: 1, rains: 0.6, drifts: { motes: 0.2 }, motes: [ 0.15, 1, 0.7 ], lean: { ...SOFT, darks: [ 0.9, 1.01, 1.07 ], lights: [ 0.93, 1.03, 1 ], chroma: 0.46, print: 1.1, fill: 3, foot: 0.045, ev: - 1.15, open: 0.4 }, glares: 0.6,
	},
	// the sky was torn here: crimson, and violet where it is deep
	rent: {
		sky: { turns: [ 2.5, 0.6, 0.95 ], sun: [ 1, 0.88, 0.86 ], haze: 1.4, drapes: 0.4 }, dust: { colour: [ 0.8, 0.62, 0.7 ], thick: 0.04, tall: 900 }, uneven: 0.8,
		pools: 1.2, rains: 1, drifts: { motes: 0.08 }, motes: [ 1, 0.35, 0.6 ], lean: { ...SOFT, darks: [ 0.98, 0.95, 1.07 ], lights: [ 1.05, 0.97, 0.98 ], chroma: 0.82, print: 1.08, fill: 3.2, foot: 0.03, ev: - 0.75 }, glares: 0.25,
	},
	// where the sun goes down: a sky of green copper, and under it all is gold
	dusk: {
		sky: { turns: [ 0.7, 1.1, 0.6 ], sun: [ 1.15, 0.97, 0.74 ], haze: 1.3, face: 7 }, dust: { colour: [ 0.94, 0.78, 0.55 ], thick: 0.03, tall: 900 }, uneven: 0.6,
		pools: 1.1, rains: 0.7, drifts: { motes: 0.06 }, motes: [ 1, 0.8, 0.4 ], lean: { ...SOFT, darks: [ 0.9, 1.01, 1.1 ], lights: [ 1.07, 1, 0.86 ], chroma: 1, print: 1.05, fill: 4, foot: 0.035, ev: - 0.4 }, glares: 0.25,
	},
	// green and wet: one peak behind the other, each paler and more golden
	jade: {
		sky: { turns: [ 0.95, 1.5, 0.5 ], sun: [ 1.05, 1, 0.78 ], haze: 1.5 }, dust: { colour: [ 0.8, 0.9, 0.7 ], thick: 0.045, tall: 600 }, uneven: 0.85,
		pools: 1.3, rains: 1, drifts: { motes: 0.12, petals: 0.03 }, motes: [ 0.6, 1, 0.3 ], lean: { ...SOFT, darks: [ 0.93, 1.03, 0.98 ], lights: [ 1.02, 1.02, 0.9 ], chroma: 0.95, print: 1.22, fill: 1.2, foot: 0.035, ev: - 0.6 }, glares: 0.75,
	},
	// islands of those who do not die: air like the inside of a shell over a green sea
	pearl: {
		sky: { turns: [ 3.3, 0.85, 1.05 ], sun: [ 1.06, 0.98, 0.9 ], haze: 1.2, drapes: 0.3 }, dust: { colour: [ 0.98, 0.88, 0.93 ], thick: 0.03, tall: 700 }, uneven: 0.7,
		pools: 1.1, rains: 0.8, drifts: { petals: 0.12, motes: 0.05 }, motes: [ 1, 0.75, 0.9 ], lean: { ...SOFT, darks: [ 0.97, 0.98, 1.08 ], lights: [ 1.05, 0.98, 1 ], chroma: 1.15, print: 1.1, fill: 1.2, foot: 0.035, ev: - 0.42 }, glares: 0.2,
	},
	// where the suns bathe: it is morning in the water before it is in the sky
	dawn: {
		sky: { turns: [ 2.9, 0.95, 0.65 ], sun: [ 1.15, 0.96, 0.74 ], haze: 1.8, face: 10 }, dust: { colour: [ 1, 0.8, 0.62 ], thick: 0.05, tall: 450 }, uneven: 0.75, glow: { light: [ 0.09, 0.045, 0.014 ], tall: 260 },
		pools: 0.8, rains: 0.5, drifts: { motes: 0.2 }, motes: [ 1, 0.62, 0.22 ], lean: { ...SOFT, darks: [ 0.99, 0.98, 1.03 ], lights: [ 1.08, 0.99, 0.88 ], chroma: 1.02, print: 1.12, fill: 1.2, foot: 0.03, ev: - 0.55 },
	},
	// all water goes down here, and the light after it
	abyss: {
		sky: { turns: [ 0.75, 0.5, 1.5 ], sun: [ 0.66, 0.7, 0.85 ], haze: 1.3, drapes: 0.55 }, dust: { colour: [ 0.66, 0.7, 0.95 ], thick: 0.05, tall: 500 }, uneven: 0.85, glow: { light: [ 0.008, 0.02, 0.05 ], tall: 300 },
		pools: 1.2, rains: 1, drifts: { motes: 0.22 }, motes: [ 0.3, 0.55, 1 ], lean: { ...SOFT, darks: [ 0.9, 0.97, 1.13 ], lights: [ 0.97, 0.99, 1.05 ], chroma: 0.76, blues: 0.95, print: 1.14, fill: 1.2, foot: 0.035, ev: - 1.15 }, glares: 0.45,
	},
	// the thunder's own lake: it never clears up here, all is slate and violet, and the water has a charge on it that glows
	thunder: {
		weather: 'storm', sky: { turns: [ 1.25, 0.72, 1.45 ], sun: [ 0.86, 0.84, 1 ], haze: 1.4 }, dust: { colour: [ 0.72, 0.69, 0.92 ], thick: 0.045, tall: 420 }, uneven: 0.85, glow: { light: [ 0.03, 0.016, 0.075 ], tall: 260 },
		pools: 0.2, rains: 0.7, drifts: { motes: 0.25 }, motes: [ 0.7, 0.55, 1 ], lean: { ...SOFT, darks: [ 0.94, 0.94, 1.12 ], lights: [ 1, 0.975, 1.05 ], chroma: 0.72, blues: 0.72, print: 1.1, fill: 3, foot: 0.045, ev: - 0.05 }, glares: - 0.6,
	},
	// where the foxes with nine tails are: a rose haze in which nothing is quite sure, and small blue fires once it gets dark
	foxes: {
		sky: { turns: [ 2.3, 0.9, 1.15 ], sun: [ 1.16, 0.94, 0.84 ], haze: 1.7, face: 6 }, dust: { colour: [ 1, 0.8, 0.8 ], thick: 0.075, tall: 420 }, uneven: 0.8,
		pools: 0.65, rains: 0.6, drifts: { petals: 0.16, motes: 0.3 }, motes: [ 0.3, 0.75, 1 ], lean: { ...SOFT, darks: [ 0.98, 0.96, 1.08 ], lights: [ 1.14, 0.95, 0.94 ], chroma: 1.15, blues: 0.8, print: 1.02, fill: 2, foot: 0.045, ev: - 0.35 }, glares: 0.35,
	},
	// a lake as a painter of old has it: rain like smoke, and one ink, thinner and thinner with the distance
	ink: {
		weather: 'rain', sky: { turns: [ 0.95, 1.05, 0.95 ], sun: [ 0.98, 1, 0.98 ], haze: 1.8 }, dust: { colour: [ 0.92, 0.96, 0.97 ], thick: 0.1, tall: 480 }, uneven: 0.8,
		pools: 0.5, rains: 0.5, lean: { ...SOFT, darks: [ 0.96, 1, 1.03 ], lights: [ 1.005, 1.005, 0.985 ], chroma: 0.24, print: 1.04, fill: 2.4, foot: 0.055, ev: - 0.1 }, glares: 0,
	},
	// where people have wings: over all weather, a deep sky and white light, and nothing under one but clouds
	winged: {
		weather: 'clear', sky: { turns: [ 0.8, 0.9, 1.2 ], sun: [ 1.08, 1.03, 0.94 ], haze: 0.8 }, dust: { colour: CLEAN, thick: 0.006, tall: 1200 }, uneven: 0.5,
		pools: 1.55, rains: 0, drifts: { motes: 0.05 }, motes: [ 1, 0.95, 0.75 ], lean: { ...SOFT, darks: [ 0.95, 0.99, 1.08 ], lights: [ 1.03, 1.01, 0.97 ], chroma: 1.15, blues: 0.9, print: 1.12, fill: 1.4, foot: 0.03, ev: - 0.3 }, glares: 0.85,
	},
	// the plain on which all grain sows itself: warm light through green, and seeds of light that rise from the ground
	field: {
		weather: 'fair', sky: { turns: [ 0.95, 1.12, 0.88 ], sun: [ 1.12, 1.03, 0.76 ], haze: 1.1 }, dust: { colour: [ 0.98, 0.96, 0.74 ], thick: 0.022, tall: 320 }, uneven: 0.7, glow: { light: [ 0.005, 0.008, 0.0012 ], tall: 160 },
		pools: 0.15, rains: 1, drifts: { motes: 0.4, petals: 0.05 }, motes: [ 0.75, 1, 0.28 ], lean: { ...SOFT, darks: [ 0.96, 1.01, 0.98 ], lights: [ 1.05, 1.015, 0.89 ], chroma: 1.18, print: 1.05, fill: 3.4, foot: 0.045, ev: - 0.2 }, glares: 0.15,
	},
	// the one green valley in the sands, where sweet dew falls for people to drink: washed air like jade, gold light, mist on the grass, and the dust of the desert all round
	dew: {
		weather: 'fair', sky: { turns: [ 0.72, 1.16, 1.06 ], sun: [ 1.02, 1.05, 0.92 ], haze: 1.2 }, dust: { colour: [ 0.94, 1, 0.94 ], thick: 0.085, tall: 130 }, uneven: 0.6, glow: { light: [ 0.005, 0.006, 0.0025 ], tall: 120 },
		pools: 0.7, rains: 0, drifts: { dew: 0.13, petals: 0.03 }, motes: [ 1, 0.92, 0.5 ], lean: { ...SOFT, darks: [ 0.94, 1.03, 1.02 ], lights: [ 1, 1.02, 0.97 ], chroma: 1.05, print: 1.05, fill: 3, foot: 0.04, ev: - 0.2 }, glares: 0.3,
	},
};

/** What the light has become that comes down to the eye: of the lamp's, of the sky's, what of the lamp's comes from all over, and what the ground's glow adds ( airs.wgsl `PastAir` ). */
export interface Past { lamp: Vec; round: Vec; astray: Vec; glow: Vec; /** the share of the lamp's face that is seen */ free: number; /** and what of the lamp's light that the clouds hold back comes down all the same, from all over */ turned: number }
const NOTHING: Past = { lamp: [ 1, 1, 1 ], round: [ 1, 1, 1 ], astray: [ 0, 0, 0 ], glow: [ 0, 0, 0 ], free: 1, turned: 0 };
// A drop of water keeps next to nothing of the light it meets, so what a cloud holds back comes down from all over; a heap of it loses about half of that at its
// sides. ( The worlds that have no airs were tuned without it. )
const TURNED = 0.5;
/** What the eye finds where it stands. */
export interface Here { past: Past; /** stops that all of it keeps from what lies there */ dusty: number; /** how far the lens closes toward the bright side of the sky ( Sky.ts `adapt` ) */ squints: number; rains: number; snows: number; drifts: Drifts; /** the colour of the motes */ motes: Vec; lean: Lean }

/** over how many metres above the ground there is a third left of what drifts */
const DRIFTS: Drifts = { snow: 1e6, sand: 90, ash: 1500, embers: 350, petals: 160, motes: 220, dew: 90 };
/** the numbers of a place on the maps ( airs.wgsl `PlaceAir` ), and the cells before the eye */
const EACH = 20, CELLS = [ 160, 90, 56 ] as const;
/** the ground that it lies on is the lowest so many texels round, smoothed over as many */
const ROUND = 3;
/** airs.wgsl has it too: how much of the light from all round comes in under a pall */
const SIDEWAYS = 0.3;
/** Haze that lies over so many miles shines toward the sun, and all on that side would be white: for each stop that it is brighter there the lens closes by so many. */
const SQUINTS = 0.65;
/** by how many stops a picture is darker for all the dust that a wind raises beyond a quiet day's */
const STORMS = 0.28;
/** What falls is a place's own before its air is: from such a share of that on, all of it. ( Who stands at the edge of the burning land and looks at it does not see it through rain. ) */
const EARLY = 0.3;
/** The grounds' glow is told for a night's lens, which multiplies light by so much. The day here is not as many times brighter than the night as in truth: a glow that stayed as it is would be
 * lost by day, and at dusk most of all, where the lens is shut for the sky. So it goes along with the lens, by this power. */
const NIGHT = 26, GLOWS = 0.8;
/** the motes' colour where a place tells none; and how much of them is seen by day, and of the dew, which takes the sun */
const MOTES: Vec = [ 0.35, 1, 0.75 ], DAYS = 0.2, SPARKLES = 0.7;

export class Airs {

	private readonly numbers: GpuBuffer;
	private readonly maps: GpuTexture;
	private readonly smooth: GpuSampler;
	private readonly cells: GpuTexture;
	/** the maps once more, for the eye: EACH numbers a place; and how high the ground is that such air lies on */
	private readonly own: Float32Array;
	private readonly ground: Float32Array;
	private readonly mine: { air: Air; much: Uint8Array }[];
	/** whether there is any */
	readonly some: boolean;

	/** `names`, `lie`: whose air lies where ( airs.bin ); `heights`: how high the land lies, MAP by MAP ( and `height`, the same as numbers ), `side` metres wide; `sea`: its level. */
	constructor( private readonly kit: Kit, names: readonly string[], lie: Uint8Array, private readonly heights: GpuTexture, private readonly height: Float32Array, private readonly side: number, sea: number ) {

		const all = AIRED * AIRED;
		this.mine = names.map( ( name, k ) => {

			if ( ! AIRS[ name ] ) throw new Error( `world: there is no air ${ name }` );
			return { air: AIRS[ name ], much: lie.subarray( k * all, ( k + 1 ) * all ) };

		} );
		this.some = this.mine.length > 0;
		const size = this.some ? AIRED : 1;
		this.numbers = kit.buffer( 'airs', 48, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.smooth = kit.sampler( 'airs', true );
		this.maps = kit.texture( 'airs, where', 'rgba16float', [ size, size, EACH / 4 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.cells = kit.texture( 'airs, seen', 'rgba16float', this.some ? [ ...CELLS ] : [ 1, 1, 1 ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.ground = this.some ? groundOf( height, sea ) : new Float32Array( 0 );
		this.own = new Float32Array( this.some ? all * EACH : EACH );
		if ( this.some ) this.tell();
		this.go( 0, 1, 1, NOTHING );

	}

	/** How much of each a place has, 1 in all, the plain one's last. */
	private shares( k: number, much = ( of: Uint8Array ): number => of[ k ] ): number[] {

		const each = this.mine.map( ( one ) => much( one.much ) / 255 ), sum = Math.max( each.reduce( ( a, b ) => a + b, 0 ), 1 ), shares = each.map( ( v ) => v / sum );
		return [ ...shares, 1 - shares.reduce( ( a, b ) => a + b, 0 ) ];

	}

	/** Works the maps out from what the airs are like, and hands them to the card. */
	private tell(): void {

		const { own: out, ground } = this, airs = [ ...this.mine.map( ( { air } ) => air ), PLAIN ];
		// ( each number counts by how much there is of what it tells of )
		const thick = ( air: Air ): number => air.dust.thick + ( air.pall?.thick ?? 0 ), low = ( air: Air ): number => air.dust.thick, hangs = ( air: Air ): number => air.pall?.thick ?? 0, shines = ( air: Air ): number => air.glow ? 1 : 0;
		// ( over a ground at the height 0 )
		const told = ( shares: readonly number[] ): number[] => {

			const mean = ( of: ( air: Air ) => number, by = ( _: Air ): number => 1 ): number => { let sum = 0, all = 0; airs.forEach( ( air, i ) => { const w = shares[ i ] * by( air ); sum += w * of( air ); all += w; } ); return all > 0 ? sum / all : of( PLAIN ); };
			return [
				...[ 0, 1, 2 ].map( ( c ) => mean( ( air ) => air.dust.colour[ c ], thick ) ), mean( low ) / 1000,
				0, mean( ( air ) => air.dust.tall, low ), mean( ( air ) => air.pools ), mean( ( air ) => air.uneven, thick ),
				...[ 0, 1, 2 ].map( ( c ) => mean( ( air ) => air.glow?.light[ c ] ?? 0 ) ), mean( ( air ) => air.glow?.tall ?? 500, shines ) || 500,
				mean( ( air ) => air.pall?.high ?? 3000, hangs ), mean( ( air ) => air.pall?.deep ?? 500, hangs ), mean( ( air ) => air.stirs ?? 1, low ), mean( hangs ) / 1000,
				mean( ( air ) => air.pall?.sends ?? 1, hangs ), mean( ( air ) => air.pall ? 1 : 0 ), 0, 0,
			];

		}, alone = airs.map( ( _, i ) => told( airs.map( ( _, j ) => i === j ? 1 : 0 ) ) );
		for ( let k = 0; k < AIRED * AIRED; k ++ ) {

			const shares = this.shares( k ), only = shares.findIndex( ( v ) => v > 0.9999 );
			out.set( only < 0 ? told( shares ) : alone[ only ], k * EACH );
			for ( const at of [ 4, 12 ] ) out[ k * EACH + at ] += ground[ k ];

		}
		for ( let layer = 0; layer < EACH / 4; layer ++ ) this.kit.device.queue.writeTexture( { texture: this.maps, origin: [ 0, 0, layer ] }, Uint16Array.from( { length: AIRED * AIRED * 4 }, ( _, k ) => halfOf( out[ Math.floor( k / 4 ) * EACH + layer * 4 + k % 4 ] ) ), { bytesPerRow: AIRED * 8 }, [ AIRED, AIRED, 1 ] );

	}

	/** Goes on to the next picture: the second it is, how much dust the wind has raised, and what the light has become where the eye is. */
	private go( time: number, raised: number, glows: number, { lamp, free, turned }: Past ): void {

		this.kit.device.queue.writeBuffer( this.numbers, 0, Float32Array.of( this.side, this.some ? 1 : 0, time, raised, ...lamp, free, glows, turned, 0, 0 ) );

	}

	/** Between which texels of a map, `wide` of them a side, a place lies: what they tell of it, from the first one's number on. */
	private between( x: number, z: number, wide = AIRED ): { k: number; mid( of: ArrayLike<number>, step?: number, first?: number ): number } {

		const at = [ x, z ].map( ( v ) => Math.min( Math.max( ( v / this.side + 0.5 ) * wide - 0.5, 0 ), wide - 1.001 ) ), [ i, j ] = at.map( Math.floor ), [ u, v ] = [ at[ 0 ] - i, at[ 1 ] - j ], k = j * wide + i;
		return { k, mid( of, step = 1, first = 0 ) { const n = ( o: number ): number => of[ ( k + o ) * step + first ]; return ( n( 0 ) * ( 1 - u ) + n( 1 ) * u ) * ( 1 - v ) + ( n( wide ) * ( 1 - u ) + n( wide + 1 ) * u ) * v; } };

	}

	/** How much of what falls from the clouds comes down as rain at a place, 0 to 1: so a shower that is seen from afar ends where dry land begins. */
	readonly wets = ( x: number, z: number ): number => this.wetsBy( this.between( x, z ).mid );

	private wetsBy( mid: ( of: ArrayLike<number> ) => number ): number { return this.mine.reduce( ( left, { air, much } ) => left * ( 1 - early( mid( much ) ) * ( 1 - air.rains ) ), 1 ); }

	/** What the sky has of its own over a place; nothing where no place has any. */
	skyAt( [ x, , z ]: Vec ): OwnSky | undefined {

		if ( ! this.some ) return undefined;
		const { k, mid } = this.between( x, z ), shares = this.shares( k, ( of ) => mid( of ) );
		return owning( [ ...this.mine.map( ( { air } ) => air ), PLAIN ].map( ( { sky }, q ) => [ { ...EARTHLY, ...sky }, shares[ q ] ] ) );

	}

	/** What the eye finds at a place and a second, when the lamp stands `high` ( the sine of that ), the wind has raised so much, and the lens multiplies light by `gain`. */
	here( [ x, y, z ]: Vec, time: number, high: number, raised: number, gain: number ): Here {

		if ( ! this.some ) return { past: NOTHING, dusty: 0, squints: 0, rains: 1, snows: 0, drifts: STILL, motes: MOTES, lean: NO_LEAN };
		const { k, mid } = this.between( x, z ), n = Array.from( { length: EACH }, ( _, q ) => mid( this.own, EACH, q ) ), over = Math.max( y - n[ 4 ], 0 ), three = ( of: ( c: number ) => number ): Vec => [ of( 0 ), of( 1 ), of( 2 ) ];
		const low = ( 1 + ( raised - 1 ) * n[ 14 ] ) * n[ 3 ] * n[ 5 ] * Math.exp( - over / n[ 5 ] ), hung = n[ 15 ] * Math.min( Math.max( n[ 12 ] + n[ 13 ] - y, 0 ), 2 * n[ 13 ] ), deep = low + hung, straight = Math.exp( - 0.35 * deep / Math.max( high, 0.15 ) );
		const round = three( ( c ) => { const loses = ( 1 - 0.6 * n[ 7 ] ) * Math.sqrt( 3 * ( 1 - n[ c ] ) * ( 1 - 0.7 * n[ c ] ) ), sides = SIDEWAYS * Math.sqrt( n[ c ] ); return Math.exp( - low * loses ) * ( Math.exp( - hung * loses ) * ( 1 - sides ) + sides ); } );
		const glows = Math.max( NIGHT / gain, 1 ) ** GLOWS, free = Math.exp( - deep / Math.max( high, 0.05 ) ), shares = this.shares( k, ( of ) => mid( of ) ), airs = [ ...this.mine.map( ( { air } ) => air ), PLAIN ];
		const past: Past = { lamp: three( ( c ) => round[ c ] * straight ), round, astray: three( ( c ) => round[ c ] * ( 1 - straight ) * Math.max( high, 0 ) ), glow: three( ( c ) => glows * n[ 8 + c ] * Math.exp( - over / n[ 11 ] ) ), free, turned: TURNED };
		// ( what drifts does so over the ground itself, which may lie some hundred metres higher than the dust's )
		const stands = Math.max( y - this.between( x, z, MAP ).mid( this.height ), 0 );
		const drifts = ( name: keyof Drifts ): number => airs.reduce( ( sum, air, q ) => sum + shares[ q ] * ( air.drifts?.[ name ] ?? 0 ), 0 ) * Math.exp( - stands / DRIFTS[ name ] );
		this.go( time, raised, glows, past );
		// ( what is lost of the light on level ground, about: a third of it comes from all round )
		const lit = 0.2126 * round[ 0 ] + 0.7152 * round[ 1 ] + 0.0722 * round[ 2 ];
		return {
			past, squints: SQUINTS, dusty: - Math.log2( Math.max( lit * ( 1 - 0.5 * ( 1 - straight ) ), 1e-3 ) ),
			rains: this.wetsBy( mid ), snows: Math.max( ...this.mine.map( ( { air, much } ) => early( mid( much ) ) * ( air.snows ?? 0 ) ) ),
			// ( where no rain falls a storm brings more of what the place has )
			drifts: { snow: drifts( 'snow' ), sand: Math.min( drifts( 'sand' ) * raised, 1 ), ash: Math.min( drifts( 'ash' ) * Math.sqrt( raised ), 1 ), embers: Math.min( drifts( 'embers' ) * Math.sqrt( raised ), 1 ), petals: drifts( 'petals' ), motes: drifts( 'motes' ) * Math.min( DAYS + gain / NIGHT, 1 ), dew: drifts( 'dew' ) * Math.min( SPARKLES + gain / NIGHT, 1 ) },
			motes: three( ( c ) => { let sum = 0, all = 0; airs.forEach( ( air, q ) => { const w = shares[ q ] * ( ( air.drifts?.motes ?? 0 ) + ( air.drifts?.dew ?? 0 ) ); sum += w * ( air.motes ?? MOTES )[ c ]; all += w; } ); return all > 0 ? sum / all : MOTES[ c ]; } ),
			// ( a lens is not opened for a storm of sand )
			lean: leaning( airs.map( ( { lean, drifts, glares = 0 }, q ) => [ { ...lean, ev: lean.ev - STORMS * ( raised - 1 ) * ( drifts?.sand ?? 0 ) - glares * Math.min( Math.max( high, 0 ) / 0.6, 1 ) }, shares[ q ] ] ) ),
		};

	}

	/** The places whose air has a weather of its own, metres east and south: each as round as what it covers is large. */
	get climes(): Clime[] {

		const cell = this.side / AIRED, wide = ( much: Uint8Array, from: number ): number => cell * Math.sqrt( much.reduce( ( n, v ) => n + ( v / 255 > from ? 1 : 0 ), 0 ) / Math.PI );
		return this.mine.flatMap( ( { air: { weather }, much } ) => {

			if ( ! weather ) return [];
			let [ x, z, all ] = [ 0, 0, 0 ];
			much.forEach( ( v, k ) => { x += v * ( k % AIRED ); z += v * Math.floor( k / AIRED ); all += v; } );
			const at = [ x, z ].map( ( v ) => ( ( v / all + 0.5 ) / AIRED - 0.5 ) * this.side ) as [ number, number ], full = wide( much, 0.9 );
			return [ { at, wide: full, edge: Math.max( wide( much, 0.05 ) - full, cell ), weather } ];

		} );

	}

	/** What a shader that asks for it is given. */
	get lies(): Bindings { return { placed_air: this.numbers, airs_lie: this.maps, airs_by: this.smooth, airs_seen: this.cells }; }

	/** Works out what of it stands before the eye. `asks`: what such a shader begins with; `falls`: the light on the air ( fog.wgsl `fill` ); `grain`: what makes it uneven ( Pools.ts ). */
	look( run: Runs, asks: readonly string[], falls: GpuTexture, grain: Bindings ): void {

		if ( this.some ) run( 'airs, look', [ ...asks, seen ], { ...grain, land: this.heights, fog: falls, airs_out: this.cells }, CELLS[ 0 ] / 8, Math.ceil( CELLS[ 1 ] / 8 ) );

	}

}

/** How much of what falls at a place is that of an air of which so much lies there, 0 to 255. */
function early( much: number ): number {

	const t = Math.min( much / 255 / EARLY, 1 );
	return t * t * ( 3 - 2 * t );

}

/** How high the ground is that such air lies on, AIRED by AIRED: the lowest near a place, smoothed. */
function groundOf( height: Float32Array, sea: number ): Float32Array {

	const wide = MAP / AIRED, over = ( of: Float32Array, how: ( values: number[] ) => number ): Float32Array => {

		const along = ( from: Float32Array, step: number ): Float32Array => Float32Array.from( from, ( _, k ) => { const q = step === 1 ? k % AIRED : Math.floor( k / AIRED ); return how( Array.from( { length: 2 * ROUND + 1 }, ( _, o ) => from[ k + step * ( Math.min( Math.max( q + o - ROUND, 0 ), AIRED - 1 ) - q ) ] ) ); } );
		return along( along( of, 1 ), AIRED );

	};
	const least = Float32Array.from( { length: AIRED * AIRED }, ( _, k ) => {

		let low = Infinity;
		for ( let j = 0; j < wide; j += 2 ) for ( let i = 0; i < wide; i += 2 ) low = Math.min( low, height[ ( Math.floor( k / AIRED ) * wide + j ) * MAP + k % AIRED * wide + i ] );
		return Math.max( low, sea );

	} );
	const mean = ( v: number[] ): number => v.reduce( ( a, b ) => a + b, 0 ) / v.length;
	return over( over( over( least, ( v ) => Math.min( ...v ) ), mean ), mean );

}
