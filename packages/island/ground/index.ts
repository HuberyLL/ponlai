// The kinds of stone and ground, by name: each is numbers only, grown by the render package's ground.
import type { GroundNumbers } from '../../render/data.ts';
import { MOSSY_LEDGES } from './Ledges.ts';
import { REEF_SHELF } from './Reef.ts';

export const GROUND: Readonly<Record<string, GroundNumbers>> = Object.fromEntries( [ REEF_SHELF, MOSSY_LEDGES ].map( ( g ) => [ g.name, g ] ) );
