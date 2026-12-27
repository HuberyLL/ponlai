// The island's creatures, each a set of numbers for the code in render/creature/.
import type { Creature } from '../../../packages/render/creatures.ts';
import { BAIZE } from './Baize.ts';
import { kindOf } from './Card.ts';
import { CARDS } from './cards/index.ts';
import { DIJIANG } from './Dijiang.ts';
import { FENGHUANG } from './Fenghuang.ts';
import { FIGURE_KINDS } from './figures/index.ts';
import { FOX } from './Fox.ts';
import { JINGWEI } from './Jingwei.ts';
import { LION } from './Lion.ts';
import { LUSHU } from './Lushu.ts';
import { NINE_TAILED_FOX } from './NineTailedFox.ts';
import { QILIN } from './Qilin.ts';

export const KINDS: Readonly<Record<string, Creature>> = { fox: FOX, jingwei: JINGWEI, fenghuang: FENGHUANG, dijiang: DIJIANG, baize: BAIZE, lushu: LUSHU, ninetails: NINE_TAILED_FOX, lion: LION, qilin: QILIN, ...Object.fromEntries( [ ...CARDS.map( kindOf ), ...FIGURE_KINDS ].map( ( k ) => [ k.name, k ] ) ) };
