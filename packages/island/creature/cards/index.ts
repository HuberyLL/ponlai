// The beasts that are told on a card ( Card.ts ).
import type { Card } from '../Card.ts';
import { BOAR } from './boar.ts';
import { BUFFALO } from './buffalo.ts';
import { DEER } from './deer.ts';
import { LIN } from './lin.ts';
import { NINE_TAILS } from './ninetails.ts';
import { PIXIU } from './pixiu.ts';
import { SHISHI } from './shishi.ts';
import { SNOW_LEOPARD } from './snowleopard.ts';
import { TAOTIE } from './taotie.ts';
import { WHITE_TIGER } from './tiger.ts';
import { WOLF } from './wolf.ts';
import { ZEBRA } from './zebra.ts';

export const CARDS: readonly Card[] = [ WOLF, WHITE_TIGER, SNOW_LEOPARD, NINE_TAILS, DEER, BOAR, ZEBRA, BUFFALO, TAOTIE, PIXIU, SHISHI, LIN ];
