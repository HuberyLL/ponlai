// The kinds of stone and ground, by name: each is numbers only, grown by the render package's ground.
import type { FloorNumbers, GroundNumbers } from '../../render/data.ts';
import { BEACH, REEF_HEAP, REEF_RUBBLE, SHELL_BIT } from './Beach.ts';
import { MOSSY_LEDGES } from './Ledges.ts';
import { FOREST_PATH, PATH_ROCK, PATH_STONE } from './Path.ts';
import { REEF_SHELF } from './Reef.ts';
import { CLIFF_BLOCK, SEA_ISLET, SEA_STACK, STACK_FOOT } from './Stack.ts';
import { STREAM_BED, STREAM_BOULDER, STREAM_PEBBLE, WET_BOULDER } from './Stream.ts';

const named = <T extends { name: string }>( all: readonly T[] ): Readonly<Record<string, T>> => Object.fromEntries( all.map( ( g ) => [ g.name, g ] ) );

export const GROUND: Readonly<Record<string, GroundNumbers>> = named( [ REEF_SHELF, MOSSY_LEDGES, STREAM_PEBBLE, STREAM_BOULDER, WET_BOULDER, REEF_RUBBLE, REEF_HEAP, SHELL_BIT, PATH_ROCK, PATH_STONE, SEA_STACK, SEA_ISLET, CLIFF_BLOCK ] );
/** The loose ground, with the stones that lie on it. */
export const FLOORS: Readonly<Record<string, FloorNumbers>> = named( [ STREAM_BED, BEACH, FOREST_PATH, STACK_FOOT ] );
