// The processes a recipe can name. A new one is a file here and a line below; the kernel does not change.
import type { Makers } from '../kernel/types.ts';
import { breakOff } from './break.ts';
import { collapse } from './collapse.ts';
import { lift } from './lift.ts';
import { uplift } from './uplift.ts';
import { water } from './water.ts';

export const processes: Makers = { uplift, water, collapse, break: breakOff, lift };
