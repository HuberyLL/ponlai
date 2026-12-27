// The beasts that are told on a card ( Card.ts ), each on the skin of its own kind.
import type { Card } from '../Card.ts';
import { CHEETAH } from './cheetah.ts';
import { CHIMP } from './chimp.ts';
import { ELEPHANT } from './elephant.ts';
import { GORILLA } from './gorilla.ts';
import { HIPPO } from './hippo.ts';
import { HORSE } from './horse.ts';
import { MOUSE } from './mouse.ts';
import { OTTER } from './otter.ts';
import { PANDA } from './panda.ts';
import { RED_PANDA } from './redpanda.ts';
import { RHINO } from './rhino.ts';

export const CARDS: readonly Card[] = [ CHEETAH, OTTER, RED_PANDA, HORSE, RHINO, HIPPO, MOUSE, GORILLA, CHIMP, ELEPHANT, PANDA ];
