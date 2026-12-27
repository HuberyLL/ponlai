// The frames of medieval Europe: how the timbers of a wall stand in England, Germany and France, and what fills
// the fields between them. ( how a frame is put together: ../Frames.ts )
import type { Pattern } from '../../../../packages/render/building.ts';
import type { Filling } from '../Frames.ts';
import type { CoatedTimber } from '../Laying.ts';
import { EUROPE_WOODS } from './Woods.ts';

const { beam, brace, peg, panel, within } = EUROPE_WOODS.frame, bentWood: CoatedTimber = { ...brace, form: undefined, carved: undefined };
/** Close studs with one rail, as they stand in England; great square panels with bent braces; the frames of Germany with their long struts; those of France with crosses. */
export const PATTERNS = {
	close: { sill: 0.22, plate: 0.2, post: 0.24, stud: 0.17, rail: 0.16, brace: 0.2, bays: 3.2, apart: 0.32, rails: [ 0.5 ], through: 'rails', gable: { apart: 0.34, every: 1.15 } },
	panels: { sill: 0.22, plate: 0.2, post: 0.24, stud: 0.15, rail: 0.15, brace: 0.19, bays: 2.6, apart: 0.95, rails: [ 0.5 ], through: 'studs', braces: { ends: 'arch' }, gable: { apart: 0.95, every: 1 } },
	hall: { sill: 0.22, plate: 0.2, post: 0.26, stud: 0.16, rail: 0.16, brace: 0.22, bays: 3.2, apart: 1.3, rails: [], through: 'studs', braces: { ends: 'down', between: [ 'down' ] } },
	german: { sill: 0.2, plate: 0.18, post: 0.2, stud: 0.16, rail: 0.14, brace: 0.17, bays: 2.6, apart: 0.85, rails: [ 0.36, 0.7 ], through: 'studs', braces: { ends: 'man', between: [ 'man' ] }, low: 'cross', gable: { apart: 0.8, every: 1.05, braces: { ends: 'long', between: [ 'man' ] } } },
	french: { sill: 0.2, plate: 0.18, post: 0.2, stud: 0.14, rail: 0.14, brace: 0.14, bays: 2.4, apart: 0.55, rails: [ 0.36 ], through: 'studs', braces: { ends: 'long' }, low: 'cross', gable: { apart: 0.5, every: 1.3 } },
} satisfies Readonly<Record<string, Pattern>>;
export const DAUBED: Filling = { as: 'coat', coat: panel, core: within, sunk: 0.012 };
export const EUROPE_FRAMES = { wood: beam as CoatedTimber, bent: bentWood, peg, patterns: PATTERNS as Readonly<Record<string, Pattern>>, daub: DAUBED };
