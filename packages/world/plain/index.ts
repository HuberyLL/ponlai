// A small world made up in a moment, without any file: ground from a height at every place, laid with a sand, a turf and a stone made here,
// and some solids of one colour each. It is the same OpenWorld in the same frame as a cooked one ( World.ts ): for pages that show one thing.
import type { Kit } from '../../render/detail/index.ts';
import type { Sky } from '../air/Sky.ts';
import { surfacesOf } from '../land/Surfaces.ts';
import type { MakesUpscaler } from '../picture/Gathers.ts';
import { Things } from '../things/Things.ts';
import type { Waters } from '../water/Liquids.ts';
import { Swell } from '../water/Swell.ts';
import { OpenWorld } from '../World.ts';
import { type High, mapsOf, SIZE, tilesOf } from './Land.ts';
import { GREEN, soilOf, soils } from './Soils.ts';
import { type PlainSolid, solidsOf } from './Solids.ts';

export type { High } from './Land.ts';
export { SIZE as PLAIN_SIZE } from './Land.ts';
export { Ruled } from './Ruled.ts';
export { Shapes, type PlainPart, type Shown } from './Shapes.ts';
export type { Shape, PlainSolid } from './Solids.ts';

/** `level`: how high its ground lies in the middle, a whole number of eighths of a metre, for the coarsest tiles tell heights by those. It is all sand up to a man's height over that, and turf above. `reach`: how far from the middle `high` counts, metres; it is to have come back to `level` there. */
export interface Plain { level: number; reach?: number; high?: High; solids?: readonly PlainSolid[]; /** its rivers ( land/rivers.ts `PIECE` ), and which liquids they are */ rivers?: Float32Array; waters?: Waters }

/** so far under its level lies the height that the sand goes by ( land/shares.wgsl ); there is no sea at it */
const UNDER = 1.2;
/** far out it rises to low hills, so that it ends as land does: from here to there, and how high they get, metres */
const RISES = [ 170, 900 ] as const, HILLS = 34;

/** `high` round the middle, and past it level ground up to the hills. */
function landOf( { level, reach = 0, high }: Plain ): High {

	return ( x, z ) => {

		const far = Math.hypot( x, z );
		if ( high && far < reach ) return high( x, z );
		if ( far < RISES[ 0 ] ) return level;
		const t = Math.min( 1, ( far - RISES[ 0 ] ) / ( RISES[ 1 ] - RISES[ 0 ] ) );
		return level + t * t * ( 3 - 2 * t ) * HILLS * ( 1 + 0.45 * Math.sin( x * 0.0061 + 1.3 * Math.sin( z * 0.0043 ) ) * Math.cos( z * 0.0067 + 0.7 ) + 0.2 * Math.sin( x * 0.019 + z * 0.013 ) );

	};

}

/** Opens one. `sky`: over it ( `Sky.over` ); it may be one without grown clouds. */
export async function plainWorld( kit: Kit, plain: Plain, sky: Sky, upscaler: MakesUpscaler ): Promise<OpenWorld> {

	const high = landOf( plain ), { level, reach = 0, solids = [], rivers = new Float32Array( 0 ), waters } = plain, sea = level - UNDER, { list, read } = tilesOf( high ), maps = mapsOf( high, reach ), { baked, read: soil } = soils();
	const [ surfaces, { built, packed, list: stand, read: fetch, told }, swell ] = await Promise.all( [ surfacesOf( kit, baked, soil ), solidsOf( solids ), Swell.draw( kit ) ] );
	const cooked = { name: 'plain', size: SIZE, sea, low: level, high: level + 2 * HILLS, tiles: list.length, waters: waters && { sea: [ ...waters.sea ], land: [ ...waters.land ] } };
	const things = new Things( kit, SIZE, built, packed, new ArrayBuffer( 0 ), stand, [ new ArrayBuffer( 0 ), new ArrayBuffer( 0 ) ], fetch );
	return new OpenWorld( kit, cooked, list, read, { ...maps, tides: null, rivers, waters: waters?.lie }, surfaces, things, GREEN, sky, swell, upscaler, { ...told, soil: soilOf( high, sea, SIZE ) } );

}
