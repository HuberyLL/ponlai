// What the buildings of those who cultivate are made of: old China's lists with old white stone under wood so dark that it is
// nearly black and tiles glazed the green of deep jade; and one of stone alone. What they have besides is in Works.ts.
import { woodOf } from '../../materials/index.ts';
import type { MasonryBlock as Block } from '../../../../packages/render/making.ts';
import { type Finish, treated } from '../Laying.ts';
import { glazed } from '../Making.ts';
import type { Band, Masonry } from '../Masonry.ts';
import type { HouseKit } from '../china/Building.ts';
import { CEILINGS } from '../china/Ceilings.ts';
import { HOUSES, carpentered, joined, wooden } from '../china/Lists.ts';
import { COATED, lacquered } from '../china/Paints.ts';
import { ROOFS, reroofed } from '../china/Roofs.ts';
import { STONES } from '../china/Stones.ts';
import type { CultivationKit } from './Building.ts';
import { CARVINGS } from './Carvings.ts';
import { yellowed } from './Looks.ts';
import { CELLS, WORKS } from './Works.ts';

// ---- the halls of a sect: wood so dark that it is nearly black, gold on the small blocks between, walls and stone of a warm white, tiles green as deep jade
const INK: Finish = { ...COATED, layers: lacquered( [ [ 0.026, 0.0165, 0.0125 ], [ 0.021, 0.0135, 0.0105 ], [ 0.034, 0.021, 0.0155 ] ], { gesso: 0, lacquer: 0, dull: 0.32, rough: 0.32 } ) };
// ( it flakes little: with as much gone as from other glazes of that age, a roof far off would be buff, the colour of the clay under it )
const JADE_GLAZE = glazed( [ [ 0.042, 0.138, 0.09 ], [ 0.058, 0.176, 0.115 ], [ 0.029, 0.098, 0.066 ] ], [ 0.5, 0.55, 0.53 ], [ 1.85, 1.53, 1.54 ], 0.03 );
const { palace, south, plateau } = HOUSES, marble = ( palace.ground.face as Masonry ).bands[ 0 ].block, squared = ( walls: Masonry, block: Block ): Masonry => ( { ...walls, voussoir: walls.voussoir && { ...block, size: walls.voussoir.size }, bands: walls.bands.map( ( b ): Band => ( { ...b, name: `white ${ b.name }`, block: { ...block, size: [ 0.95, 0.34, 0.3 ] } } ) ) } );
const base = palace.named!.base as Partial<HouseKit>;
/** Field stones that hold a slope up: every one as it was found, the wall leaning in. */
const BANK: Partial<HouseKit> = { ground: { ...south.ground, face: { ...south.walls as Masonry, bands: [ { ...( plateau.walls as Masonry ).bands[ 0 ], name: 'bank stone', upto: undefined, batter: 0.06 } ] }, paving: { ...STONES.step, size: [ 0.62, 0.1, 0.42 ] } } };
/** Of what is hewn as large as a house there is one of each. */
const HEWN = Object.fromEntries( Object.entries( CARVINGS ).map( ( [ name, one ] ) => [ name, { ...one, variants: 1 } ] ) );
const banked = ( kit: HouseKit ): CultivationKit => ( { ...kit, named: { ...kit.named, bank: BANK }, things: { ...WORKS, ...HEWN }, cells: CELLS } );

export const CULTIVATION = {
	/** halls, towers and gates of a sect */
	sect: yellowed( {
		...palace, ...carpentered( INK ), ties: undefined, ceiling: CEILINGS.plain( INK ), roof: { ...reroofed( ROOFS.grey, JADE_GLAZE ), wood: wooden( ROOFS.yellow.wood, INK ) }, sets: { style: 'palace', arm: INK, block: woodOf( 'woodGilt' ) }, walls: south.walls, below: south.below,
		joinery: { ...palace.joinery, ...joined( palace.joinery, INK ) }, trim: { ...palace.trim, board: false, brace: { ...palace.trim!.brace!, of: treated( palace.trim!.brace!.of, INK ) } }, named: { ...palace.named, base: { ...base, walls: squared( base.walls as Masonry, marble ) }, bank: BANK }, things: { ...WORKS, ...HEWN }, cells: CELLS,
	} as CultivationKit ),
	/** what is all stone */
	stone: banked( HOUSES.stone ),
};
