import { KIND } from './CharacterMaterial.ts';
import { assetUrl } from '../../render/index.ts';
import type { ProportionName } from './Proportions.ts';
import type { PartSpec } from './Villagers.ts';

// The islanders' looks: bare bodies told apart by hair, beard and skin, and the Hanming dress.
//
// The islanders are built on the rig and parts of a character kit (Ultimate Modular Characters by
// Quaternius, CC0) and painted in the island's palette (sRGB, as they should read in sunlight). The
// game's start with nothing on (`bareLook`, `BARE_LOOKS`); the Hanming look's feather dress and hat
// (below) are kept for the scene's walker to compare (`dress`) and for the game to dress them in.
// The models are assets in public/ (tools/repo/assets.mjs).

/** A look's colours: its parts are painted in them, and a stand-in figure wears them when the parts are missing. */
export interface LookColours { skin: string; hair: string; brows: string; shirt: string; trousers: string; shoes: string; soles: string }

/** A rig file (its skeleton) and the parts dressed on it; `build` their
 * proportions unless the `islander` URL option names others; `ages`: its file holds the shape keys
 * of sex and age, so its figures take a body (FigureAge.ts), the build that of its adult man. */
export interface Look { base: string; parts: PartSpec[]; colours: LookColours; build?: ProportionName; ages?: boolean }

// The Hanming islanders: the people of 含明, west of Penglai, who "stitch birds' feathers into
// clothes, drink the dew and climb high all day for water" (拾遗记 卷十). A woven bamboo hat over
// the head, white feathers stitched into a short-sleeved top worn open over the bare chest and
// belly and into shorts to mid-thigh, bare arms and legs, straw sandals: little cloth, as on an
// island short of everything. No hair and no worked face, the brim's shade over it. Built in
// Blender on the kit's Farmer rig, with the Casual 2 head and the Beach outfit's bare
// body (its vest painted as skin), legs and sandalled feet; the top and shorts are a shell under
// rows of feather cards cut from a photograph, laid as a feather cloak's feathers are tied to its
// backing. Drawn in the island's light at about 6.5 heads (Proportions.ts `real`). A woman's top
// is closed in front and a little longer; the body is in two parts, so that she does not draw the
// trunk her top covers (where the body, skinned unlike the top, would show through it as the old
// stoop) and a man draws the chest and belly his open top shows. Children and the old wear their
// sex's dress, the hat made smaller for a child (FigureAge.ts).
export const hanming = ( name: string ) => assetUrl( `characters/hanming/${ name }.gltf` );

/** `shirt` and `trousers` are the feathers' white and `hair` the hat's straw (for stand-ins),
 * `shoes` the sandals. */
function hanmingLook( c: LookColours, hat: 'Dou' | 'Ruo' ): Look {

	const from = hanming( 'Hanming' );
	return { base: from, colours: c, build: 'real', ages: true, parts: [
		{ from, part: 'Hanming_Head', paint: { Skin: [ c.skin, KIND.skin ], Brows: [ c.brows, KIND.hair ], Eye: [ '#2a1d18', KIND.cloth ] } },
		{ from, part: 'Hanming_Body', paint: { Skin: [ c.skin, KIND.skin ] } },
		{ from, part: 'Hanming_Chest', paint: { Skin: [ c.skin, KIND.skin ] }, sex: 'male' },
		{ from, part: 'Hanming_Legs', paint: { Skin: [ c.skin, KIND.skin ] } },
		{ from, part: 'Hanming_Feet', paint: { Skin: [ c.skin, KIND.skin ], Shoes: [ c.shoes, KIND.leather ] } },
		{ from, part: 'Hanming_Robe', paint: { Robe: [ c.shirt, KIND.cloth ] }, sex: 'male' },
		{ from, part: 'Hanming_Feathers', paint: {}, surface: 'feather', sex: 'male' },
		{ from, part: 'Hanming_RobeF', paint: { Robe: [ c.shirt, KIND.cloth ] }, sex: 'female' },
		{ from, part: 'Hanming_FeathersF', paint: {}, surface: 'feather', sex: 'female' },
		{ from, part: `Hanming_Hat${ hat }`, paint: {}, surface: 'weave' },
	] };

}

const hanmingColours = ( skin: string, brows: string ): LookColours => ( { skin, hair: '#c4a165', brows, shirt: '#d8d4cb', trousers: '#d8d4cb', shoes: '#8a6a45', soles: '#5a4632' } );

/** The scene's islander: the pointed bamboo hat (斗笠). */
export const HANMING = hanmingLook( hanmingColours( '#c99a78', '#3a2a20' ), 'Dou' );

/** The game's islanders: the pointed hat and the flat crowned one (箬笠), skins apart. */
export const HANMING_LOOKS: readonly Look[] = [
	HANMING,
	hanmingLook( hanmingColours( '#b9845f', '#2b1f18' ), 'Ruo' ),
	hanmingLook( hanmingColours( '#d6a986', '#4a3426' ), 'Dou' ),
	hanmingLook( hanmingColours( '#c48f6c', '#33261d' ), 'Ruo' ),
];

/** What an islander has on over the bare body: the feather shorts, the bamboo hat. */
export interface Wear { shorts?: boolean; hat?: boolean }

// The islanders as they start: with nothing on. The Hanming's body with what its dress hid made:
// hips of the kit's own manner where the kit's outfit has shorts (Hanming_Hips, a few rings of flat
// faces from the torso's lower edge to each leg's upper edge) and feet without sandals. No part is
// worked beyond the kit's flat faces. With no hat over the head, its hair shows, and tells the
// islanders apart from the island camera: the hair of the kit's heads, each cut out as a part any
// head wears (tied at the nape, spiky, short, parted, long, swept back, and the short hair with a
// bun on the crown), and their beards (a goatee, a full beard, a moustache), which a grown man may
// wear. A look is one of each for a man and one hair for a woman, on one of the skins; the old's
// hair is grey (Villagers.ts). The feather shorts, fitted to the hips, and the hat are in the same
// file for the game to dress an islander in. Every part holds the shape keys of sex and age, so
// one file serves every body (FigureAge.ts).
const SKINS = [
	[ '#c99a78', '#3a2a20', '#1b1614' ],
	[ '#b9845f', '#2b1f18', '#15110f' ],
	[ '#d6a986', '#4a3426', '#33231a' ],
	[ '#c48f6c', '#33261d', '#241a15' ],
] as const;
const MEN = [ 'Tail', 'Spiky', 'Short', 'Parted', 'Long', 'Swept' ] as const;
const WOMEN = [ 'Bun', 'Long', 'Tail', 'Parted', 'Short' ] as const;
const BEARDS = [ null, null, 'BeardGoatee', null, 'Moustache', null, 'BeardFull' ] as const;

/** The `n`th of the islanders' looks, in what it wears. The lists' lengths share no factor, and
 * the skin steps on once more every round of the men's hair, so neighbours differ in each. */
export function bareLook( n: number, wear: Wear = {} ): Look {

	const from = assetUrl( 'characters/hanming-hips/Hanming.gltf' );
	const [ skin, brows, hair ] = SKINS[ ( n + Math.floor( n / MEN.length ) ) % SKINS.length ];
	const beard = BEARDS[ n % BEARDS.length ];
	const bare: PartSpec[ 'paint' ] = { Skin: [ skin, KIND.skin ] };
	const tresses: PartSpec[ 'paint' ] = { Hair: [ hair, KIND.hair ] };
	return { base: from, build: 'real', ages: true,
		colours: { skin, hair, brows, shirt: skin, trousers: wear.shorts ? '#d8d4cb' : skin, shoes: skin, soles: skin },
		parts: [
			{ from, part: 'Hanming_Head', paint: { ...bare, Brows: [ brows, KIND.hair ], Eye: [ '#2a1d18', KIND.cloth ] } },
			{ from, part: 'Hanming_Body', paint: bare },
			{ from, part: 'Hanming_Chest', paint: bare },
			{ from, part: 'Hanming_Hips', paint: bare },
			{ from, part: 'Hanming_Legs', paint: bare },
			{ from, part: 'Hanming_FeetBare', paint: bare },
			...( wear.shorts ? [
				{ from, part: 'Hanming_Robe', paint: { Robe: [ '#d8d4cb', KIND.cloth ] } },
				{ from, part: 'Hanming_Feathers', paint: {}, surface: 'feather' },
			] : [] ) as PartSpec[],
			...( wear.hat ? [ { from, part: 'Hanming_HatDou', paint: {}, surface: 'weave' } ] : [
				{ from, part: `Hanming_Hair${ MEN[ n % MEN.length ] }`, paint: tresses, sex: 'male' },
				{ from, part: `Hanming_Hair${ WOMEN[ n % WOMEN.length ] }`, paint: tresses, sex: 'female' },
			] ) as PartSpec[],
			...( beard ? [ { from, part: `Hanming_${ beard }`, paint: tresses, sex: 'male', grown: true } ] : [] ) as PartSpec[],
		] };

}

/** The game's islanders. */
export const BARE_LOOKS: readonly Look[] = Array.from( { length: 24 }, ( _, n ) => bareLook( n ) );

/** What the scene's islander wears by the `dress` URL option, for comparison (`feather`: the
 * Hanming's whole dress, HANMING). */
export const DRESSES: Readonly<Record<string, Wear>> = {
	'shorts': { shorts: true },
	'shorts-hat': { shorts: true, hat: true },
	'hat': { hat: true },
};
