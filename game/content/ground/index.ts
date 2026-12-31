// The kinds of stone and ground, by name: each is numbers only, grown by the render package's ground.
import type { GroundNumbers } from '../../../packages/render/ground.ts';
import { groundToned } from '../ColourLaw.ts';
import { SHELL_BIT } from './Beach.ts';
import { CLIFF, CLIFF_BLOCK } from './Cliff.ts';
import { CULTIVATION_ROCKS } from './cultivation/index.ts';
import { LIMESTONE, LIMESTONE_RUBBLE } from './Limestone.ts';
import { DRY_REEF, REEF, REEF_RUBBLE, SUNK_REEF } from './Reef.ts';
import { GRAVEL_STONE, PATH_STONE, SOIL_CRUMB, WOOD_STONE } from './Soil.ts';
import { STREAM_PEBBLE, STREAM_ROCK, WET_BOULDER } from './Stream.ts';

export { LOOSE_GROUND, groundOf } from './Loose.ts';

export const GROUND: Readonly<Record<string, GroundNumbers>> = Object.fromEntries( [ LIMESTONE, REEF, SUNK_REEF, DRY_REEF, CLIFF, STREAM_ROCK, WET_BOULDER, REEF_RUBBLE, LIMESTONE_RUBBLE, CLIFF_BLOCK, SHELL_BIT, STREAM_PEBBLE, PATH_STONE, WOOD_STONE, SOIL_CRUMB, GRAVEL_STONE, ...CULTIVATION_ROCKS ].map( ( g ) => [ g.name, groundToned( g ) ] ) );
