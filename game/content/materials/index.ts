// What the things of a world are made of: every material by its name, one name for one material. A part says its name
// as its surface, whatever it is a part of, so that a house, a tool and a pot of the same clay are of the same clay.
//
// A material is a substance in a state: `oak` as it was sawn, `roofOak` after years in the rain, `oakVarnished` on a
// floor. What it is here is its grain, its shine and what age and water do to it; the colour of stone, clay, lime,
// metal and paint stands in the numbers of what is made of them, since one of these has many.
import type { PartMaterial } from '../../../packages/render/making.ts';
import { CLOTHS, HIDES, PAPERS } from './Cloth.ts';
import { CLAYS, EARTHS, GLAZES } from './Earth.ts';
import { GLASSES, POTS, STAINED } from './Glass.ts';
import { JADES } from './Jade.ts';
import { LIGHTS } from './Light.ts';
import { CEMENTS, LIMES } from './Lime.ts';
import { LAMPS, PLASTICS, TARS, WAXES } from './Made.ts';
import { COATS, METALS } from './Metal.ts';
import { CORDS, RODS, STRAWS } from './Stalk.ts';
import { STONES } from './Stone.ts';
import { WOODS } from './Wood.ts';

const SHELVES = [ STONES, JADES, EARTHS, CLAYS, GLAZES, LIMES, CEMENTS, METALS, COATS, GLASSES, STAINED, POTS, WOODS, STRAWS, RODS, CORDS, CLOTHS, PAPERS, HIDES, PLASTICS, WAXES, TARS, LAMPS, LIGHTS ] as const;
type NameOf<Shelf> = Shelf extends unknown ? keyof Shelf : never;
export type MaterialName = NameOf<( typeof SHELVES )[ number ]>;

/** Every material by its name, once it is sure that no name stands on two shelves. */
export const MATERIALS = ( () => {

	const all: Record<string, PartMaterial> = {};
	for ( const shelf of SHELVES ) for ( const [ name, material ] of Object.entries( shelf ) ) {

		if ( name in all ) throw new Error( `two materials are called '${ name }': a name means one of them` );
		all[ name ] = material;

	}
	return all as Readonly<Record<MaterialName, PartMaterial>>;

} )();

/** A wood that has an end of its own to show where it is sawn across. */
export type WoodName = { [ Name in MaterialName ]: `${ Name }End` extends MaterialName ? Name : never }[ MaterialName ];
/** What a timber says of the wood it is of: the name of its side and that of its end. */
export const woodOf = <Name extends WoodName>( name: Name ) => ( { wood: name, end: `${ name }End` } as const );
