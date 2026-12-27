// The places this kind was examined on: real ones by their published measures and two of our own, each a skeleton with
// numbers of its own and the name of a list. Where the numbers come from is told in the look's own notes.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Outfit, outfitAt } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { DENSE_MATERIALS } from '../dense/Stuffs.ts';
import { MATERIALS_1500 } from '../europe1500/Stones.ts';
import { assembled } from './Building.ts';
import { firstLander, moonBase, redSettlement } from './Grounds.ts';
import { type SpaceList, SPACE_LISTS } from './Lists.ts';
import { clothRooms, firstStation, mendingHarbour, trussStation, turningRing } from './Orbit.ts';
import { insideRing } from './Ring.ts';
import { joinedThreeWays, thingsSetOut } from './Scenes.ts';
import { detectorHall, drillPlatform, foldingPad, launchTower, polarStation, radioDish, refineryCorner, yardCrane } from './Yards.ts';

/** A place or a piece of one, and how it is looked at: `coarse`, how coarse its parts are, by how far one stands before it; `near`, what of it stands there. */
export interface SeenPlace { list: SpaceList; plan: () => Outfit; coarse?: number; near?: ( at: Vec ) => boolean; age?: number }
export const SPACE_WHOLES = {
	// ---- on earth
	launchtower: { list: 'pad', plan: () => launchTower(), coarse: 7 },
	foldingpad: { list: 'oldpad', plan: () => foldingPad(), coarse: 3 },
	drillplatform: { list: 'sea', plan: () => drillPlatform(), coarse: 4 },
	refinery: { list: 'works', plan: () => refineryCorner(), coarse: 2.5 },
	radiodish: { list: 'dish', plan: () => radioDish(), coarse: 7 },
	yardcrane: { list: 'crane', plan: () => yardCrane(), coarse: 7 },
	detector: { list: 'cavern', plan: () => detectorHall(), coarse: 1.8 },
	polarstation: { list: 'polar', plan: () => polarStation(), coarse: 2 },
	// ---- in orbit
	trussstation: { list: 'orbit', plan: () => trussStation(), coarse: 3 },
	firststation: { list: 'seventies', plan: () => outfitAt( firstStation(), { at: [ 0, 0, 0 ], x: [ 0, 1, 0 ], y: [ - 1, 0, 0 ], z: [ 0, 0, 1 ] } ), coarse: 4 },
	clothmodule: { list: 'orbit', plan: () => clothRooms(), coarse: 4 },
	turningring: { list: 'colony', plan: () => turningRing(), coarse: 1 },
	insidering: { list: 'colony', plan: () => insideRing(), coarse: 1 },
	// ---- on the ground of others
	firstlander: { list: 'lander', plan: () => firstLander(), coarse: 1 },
	moonbase: { list: 'moon', plan: () => moonBase(), coarse: 2 },
	// ---- our own
	orbitharbour: { list: 'orbit', plan: () => mendingHarbour(), coarse: 2.5 },
	redsettlement: { list: 'mars', plan: () => redSettlement(), coarse: 2 },
	// ---- what is new here, by itself
	kit: { list: 'orbit', plan: () => joinedThreeWays(), coarse: 2 },
	parts: { list: 'setout', plan: () => thingsSetOut(), coarse: 1 },
} as const satisfies Readonly<Record<string, SeenPlace>>;

/** The lists with the materials they name. */
export const SPACE_WORKS = { materials: { ...MATERIALS_1500, ...DENSE_MATERIALS }, lists: SPACE_LISTS };
type Laid = Sample<typeof SPACE_WORKS>;
/** One of them laid out, or what of it stands near. */
export const asPlace = ( { list, plan, coarse = 5, near, age = 0.4 }: SeenPlace ): Laid => ( build, { lists }, seed ) => {

	assembled( build, { age, damp: 0.04, coarse }, seed, plan(), lists[ list ] );
	if ( near ) build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at: [ x, y, z ] } ) => near( [ x, y, z ] ) ) );

};
const whole = ( name: keyof typeof SPACE_WHOLES, ...by: Parameters<Laid> ): void => asPlace( SPACE_WHOLES[ name ] )( ...by );
// ( each is written out: the tool that grows samples looks for the file that lays one by its name )
export const SPACE_WHOLE_SAMPLES: Readonly<Record<string, Laid>> = {
	splaunchtower: ( build, works, seed ) => whole( 'launchtower', build, works, seed ),
	spfoldingpad: ( build, works, seed ) => whole( 'foldingpad', build, works, seed ),
	spdrillplatform: ( build, works, seed ) => whole( 'drillplatform', build, works, seed ),
	sprefinery: ( build, works, seed ) => whole( 'refinery', build, works, seed ),
	spradiodish: ( build, works, seed ) => whole( 'radiodish', build, works, seed ),
	spyardcrane: ( build, works, seed ) => whole( 'yardcrane', build, works, seed ),
	spdetector: ( build, works, seed ) => whole( 'detector', build, works, seed ),
	sppolarstation: ( build, works, seed ) => whole( 'polarstation', build, works, seed ),
	sptrussstation: ( build, works, seed ) => whole( 'trussstation', build, works, seed ),
	spfirststation: ( build, works, seed ) => whole( 'firststation', build, works, seed ),
	spclothmodule: ( build, works, seed ) => whole( 'clothmodule', build, works, seed ),
	spturningring: ( build, works, seed ) => whole( 'turningring', build, works, seed ),
	spinsidering: ( build, works, seed ) => whole( 'insidering', build, works, seed ),
	spfirstlander: ( build, works, seed ) => whole( 'firstlander', build, works, seed ),
	spmoonbase: ( build, works, seed ) => whole( 'moonbase', build, works, seed ),
	sporbitharbour: ( build, works, seed ) => whole( 'orbitharbour', build, works, seed ),
	spkit: ( build, works, seed ) => whole( 'kit', build, works, seed ),
	spparts: ( build, works, seed ) => whole( 'parts', build, works, seed ),
	spredsettlement: ( build, works, seed ) => whole( 'redsettlement', build, works, seed ),
};
