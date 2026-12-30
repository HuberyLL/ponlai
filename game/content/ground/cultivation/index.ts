// The grounds of the cultivation world, by name: its earths and sands, what falls on them, snow, ice and lava, its ways and
// courts, and its rock. They lie beside the older ones ( ../index.ts ): a land takes from both what it needs ( ../Loose.ts, groundOf ).
import type { GroundNumbers, StoneSet, SurfaceNumbers } from '../../../../packages/render/ground.ts';
import { COLD, FIRE_STONES, LAVA } from './ColdAndFire.ts';
import { CINDER, DARK_CRUMB, DEAD_STONE, EARTHS, EARTH_STONES, RED_CRUMB, RED_STONE, SHARP_STONE } from './Earth.ts';
import { FALLEN } from './Fallen.ts';
import { WAYS, WAY_STONES } from './Roads.ts';
import { BLACK_ROCK, CAVE_ROCK, FIRE_ROCK, ICE_ROCK, JADE_BIT, JADE_ROCK, OCHRE_ROCK, PEAK_ROCK, RED_ROCK, SHELF_ROCK, SNOW_ROCK } from './Rocks.ts';
import { DESERTS, DESERT_STONES } from './Sands.ts';
import { SPIRIT, SPIRIT_STONES } from './Spirit.ts';

export const CULTIVATION_SURFACES: readonly SurfaceNumbers[] = [ ...EARTHS, ...DESERTS, ...FALLEN, ...COLD, ...LAVA, ...SPIRIT, ...WAYS ];
export const CULTIVATION_STONES: readonly StoneSet[] = [ ...EARTH_STONES, ...DESERT_STONES, ...FIRE_STONES, ...SPIRIT_STONES, ...WAY_STONES ];
export const CULTIVATION_ROCKS: readonly GroundNumbers[] = [ PEAK_ROCK, OCHRE_ROCK, SHELF_ROCK, RED_ROCK, BLACK_ROCK, CAVE_ROCK, JADE_ROCK, FIRE_ROCK, ICE_ROCK, SNOW_ROCK, SHARP_STONE, RED_STONE, DEAD_STONE, CINDER, RED_CRUMB, DARK_CRUMB, JADE_BIT ];
