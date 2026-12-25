// All that a recipe can name. What is new, a process or a kind of rock, is a file and a line in its
// folder's index; the kernel is told of them here and does not change.
import type { Makers } from './kernel/types.ts';
import * as processes from './processes/index.ts';
import * as rocks from './rocks/index.ts';

export const makers: Makers = { processes, rocks };
