import { KIND } from './CharacterMaterial.ts';
import { assetUrl } from '../render/index.ts';
import type { ProportionName } from './Proportions.ts';
import type { PartSpec } from './Figure.ts';

// The figures' looks: one bare body, told apart by hair, beard and skin.
//
// They are built on the rig and parts of a character kit (Ultimate Modular Characters by Quaternius,
// CC0): the kit's heads' hair, each cut out as a part any head wears, their beards, and shorts fitted to
// the hips. Every part holds the shape keys of sex and age, so one file serves every body (FigureAge.ts).
// The model is an asset in public/ (tools/repo/assets.mjs).

/** A rig file (its skeleton), the parts dressed on it and the build of its adult man. */
export interface Look { base: string; parts: PartSpec[]; build: ProportionName }

// The lists' lengths share no factor, and the skin steps on once more every round of the men's hair, so
// neighbours differ in each.
const MEN = [ 'Tail', 'Spiky', 'Short', 'Parted', 'Long', 'Swept' ], WOMEN = [ 'Bun', 'Long', 'Tail', 'Parted', 'Short' ];
const BEARDS = [ null, null, 'BeardGoatee', null, 'Moustache', null, 'BeardFull' ];
// skin, brows, hair
const SKINS = [
	[ '#c99a78', '#3a2a20', '#1b1614' ],
	[ '#b9845f', '#2b1f18', '#15110f' ],
	[ '#d6a986', '#4a3426', '#33231a' ],
	[ '#c48f6c', '#33261d', '#241a15' ],
] as const;

/** The `n`th look; `shorts`: in shorts. */
export function figureLook( n: number, shorts = false ): Look {

	const from = assetUrl( 'characters/hanming-hips/Hanming.gltf' );
	const [ skin, brows, hair ] = SKINS[ ( n + Math.floor( n / MEN.length ) ) % SKINS.length ], beard = BEARDS[ n % BEARDS.length ];
	const bare: PartSpec[ 'paint' ] = { Skin: [ skin, KIND.skin ] }, tresses: PartSpec[ 'paint' ] = { Hair: [ hair, KIND.hair ] };
	const parts: PartSpec[] = [
		{ from, part: 'Hanming_Head', paint: { ...bare, Brows: [ brows, KIND.hair ], Eye: [ '#2a1d18', KIND.cloth ] } },
		...[ 'Body', 'Chest', 'Hips', 'Legs', 'FeetBare' ].map( ( part ) => ( { from, part: `Hanming_${ part }`, paint: bare } ) ),
		{ from, part: `Hanming_Hair${ MEN[ n % MEN.length ] }`, paint: tresses, sex: 'male' },
		{ from, part: `Hanming_Hair${ WOMEN[ n % WOMEN.length ] }`, paint: tresses, sex: 'female' },
	];
	if ( shorts ) parts.push( { from, part: 'Hanming_Robe', paint: { Robe: [ '#d8d4cb', KIND.cloth ] } }, { from, part: 'Hanming_Feathers', paint: {}, surface: 'feather' } );
	if ( beard ) parts.push( { from, part: `Hanming_${ beard }`, paint: tresses, sex: 'male', grown: true } );
	return { base: from, build: 'real', parts };

}
