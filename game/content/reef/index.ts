// Everything that grows on the sea floor, by name.
import type { CoralNumbers } from '../../../packages/render/reef.ts';
import { brain, crowns, discs, elkhorn, fingers, lips, ribbon, rose, staghorn, stars, table } from './Hard.ts';
import { SOFT } from './Soft.ts';

export const REEF: Record<string, CoralNumbers> = { staghorn, fingers, table, elkhorn, brain, stars, rose, lips, ribbon, discs, crowns, ...SOFT };
