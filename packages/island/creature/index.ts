// The island's creatures, each a set of numbers for the code in render/creature/.
import type { Kind } from '../../render/creatures.ts';
import { BAIZE } from './Baize.ts';
import { kindOf } from './Card.ts';
import { CARDS } from './cards/index.ts';
import { DIJIANG } from './Dijiang.ts';
import { FENGHUANG } from './Fenghuang.ts';
import { FIGURE_KINDS } from './figures/index.ts';
import { FOX } from './Fox.ts';
import { JINGWEI } from './Jingwei.ts';
import { LION } from './Lion.ts';
import { LOONG } from './Loong.ts';
import { NINE_TAILED_FOX } from './NineTailedFox.ts';
import { LUSHU } from './Lushu.ts';
import { QILIN } from './Qilin.ts';
import { QIONGQI } from './Qiongqi.ts';

export const KINDS: Readonly<Record<string, Kind>> = { fox: FOX, ninetails: NINE_TAILED_FOX, qilin: QILIN, lion: LION, jingwei: JINGWEI, fenghuang: FENGHUANG, dijiang: DIJIANG, loong: LOONG, baize: BAIZE, qiongqi: QIONGQI, lushu: LUSHU, ...Object.fromEntries( [ ...CARDS.map( kindOf ), ...FIGURE_KINDS ].map( ( k ) => [ k.name, k ] ) ) };
