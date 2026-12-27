// The creatures, each a set of numbers for the code in packages/render/creature/.
import type { Creature } from '../../../packages/render/creatures.ts';
import { kindOf } from './Card.ts';
import { CARDS } from './cards/index.ts';
import { DIJIANG } from './Dijiang.ts';
import { FIGURE_KINDS } from './figures/index.ts';
import { JINGWEI } from './Jingwei.ts';
import { LOONG } from './Loong.ts';
import { QILIN } from './Qilin.ts';

export const KINDS: Readonly<Record<string, Creature>> = Object.fromEntries( [ DIJIANG, JINGWEI, QILIN, LOONG, ...CARDS.map( kindOf ), ...FIGURE_KINDS ].map( ( k ) => [ k.name, k ] ) );
