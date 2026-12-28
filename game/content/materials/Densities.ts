// How heavy each material is, kilograms on a cubic metre. What is made of it takes its weight from here and from how
// much room it takes up (making/Weight.ts); nothing is weighed by hand. A material without a number does not compile.
//
// A mesh of cloth, thatch or rope takes up more room than its threads do, so theirs are what such a thing weighs as it
// lies there and not what a fibre weighs.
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
import type { MaterialName } from './index.ts';

/** All of a shelf alike, but for the few that are said. */
const each = <Shelf extends object>( shelf: Shelf, heavy: number, but: Partial<Record<keyof Shelf, number>> = {} ) => Object.fromEntries( Object.keys( shelf ).map( ( name ) => [ name, but[ name as keyof Shelf ] ?? heavy ] ) ) as Record<keyof Shelf, number>;
const wood = ( ...of: ReadonlyArray<readonly [ name: string, heavy: number ]> ) => Object.fromEntries( of.flatMap( ( [ name, heavy ] ) => [ [ name, heavy ], [ `${ name }End`, heavy ] ] ) );

export const DENSITIES: Readonly<Record<MaterialName, number>> = {
	...each( STONES, 2600, { bluestone: 2900, granite: 2700, lava: 2800, coralStone: 1900, shellstone: 2200, travertine: 2400, limestone: 2400, marble: 2700, antiqueMarble: 2700, dryMarble: 2700 } ),
	...each( JADES, 2950, { crystal: 2650, litCrystal: 2650, gourd: 350 } ),
	...each( EARTHS, 1700 ), ...each( CLAYS, 1900 ), ...each( GLAZES, 2100 ), ...each( LIMES, 1500 ), ...each( CEMENTS, 2300 ),
	...each( METALS, 7800, { bronze: 8600, courtBronze: 8600, gilt: 8700, copper: 8900, lead: 11300, dullLead: 11300, zinc: 7100 } ),
	// (a coat takes the weight of what lies under it, which is iron as a rule)
	...each( COATS, 7800, { water: 1000, lacquer: 700, glassPaint: 2500, gildedPaint: 700, solarCell: 2500 } ),
	...each( GLASSES, 2500 ), ...each( STAINED, 2500 ), ...each( POTS, 2500 ),
	...each( WOODS, 480, wood( [ 'oak', 700 ], [ 'roofOak', 700 ], [ 'elm', 640 ], [ 'rosewood', 950 ], [ 'teak', 650 ], [ 'palm', 800 ], [ 'nanmu', 610 ], [ 'larch', 590 ], [ 'cypress', 510 ], [ 'aspen', 430 ] ) ), 
	...each( STRAWS, 120 ), ...each( RODS, 550, { bamboo: 650, cane: 450 } ), ...each( CORDS, 750 ),
	...each( CLOTHS, 500, { silk: 700, woolFelt: 250, duck: 600 } ), ...each( PAPERS, 600 ), ...each( HIDES, 900, { bone: 1900, shell: 2700 } ),
	...each( PLASTICS, 1150 ), ...each( TARS, 1200, { asphalt: 2300 } ), ...each( WAXES, 930 ), ...each( LAMPS, 1150 ), ...each( LIGHTS, 0 ),
};
