// The island's creatures, each a set of numbers for the code in render/creature/.
import type { Kind } from '../../render/creature/Creature.ts';
import { FOX } from './Fox.ts';
import { JINGWEI } from './Jingwei.ts';
import { LION } from './Lion.ts';
import { NINE_TAILED_FOX } from './NineTailedFox.ts';
import { QILIN } from './Qilin.ts';

export const KINDS: Readonly<Record<string, Kind>> = { fox: FOX, ninetails: NINE_TAILED_FOX, qilin: QILIN, lion: LION, jingwei: JINGWEI };
