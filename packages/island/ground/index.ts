// The kinds of stone and ground, by name: each is numbers only, grown by the render package's ground.
import type { GroundNumbers } from '../../render/data.ts';
import { REEF_HEAP, REEF_RUBBLE, SHELL_BIT } from './Beach.ts';
import { MOSSY_LEDGES } from './Ledges.ts';
import { PATH_ROCK, PATH_STONE } from './Path.ts';
import { REEF_SHELF } from './Reef.ts';
import { CLIFF_BLOCK, SEA_ISLET, SEA_STACK } from './Stack.ts';
import { STREAM_BOULDER, STREAM_PEBBLE, WET_BOULDER } from './Stream.ts';

export { LOOSE_GROUND } from './Loose.ts';

export const GROUND: Readonly<Record<string, GroundNumbers>> = Object.fromEntries( [ REEF_SHELF, MOSSY_LEDGES, STREAM_PEBBLE, STREAM_BOULDER, WET_BOULDER, REEF_RUBBLE, REEF_HEAP, SHELL_BIT, PATH_ROCK, PATH_STONE, SEA_STACK, SEA_ISLET, CLIFF_BLOCK ].map( ( g ) => [ g.name, g ] ) );
