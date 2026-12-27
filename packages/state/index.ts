// The state of a world: all that is so in it in one table of facts, changed in one way, and its keeping (README.md).
export { type Change, changeText, type Id, readChange } from './change.ts';
export { lot } from './lot.ts';
export { cells, type Field, flag, id, list, maybe, number, one, record, type Shape, table, text } from './shape.ts';
export { MemoryStore, type Store } from './store.ts';
export { type Book, bookOf, compare, type Conversion, type Draft, fact, type Fact, vocabulary, type Vocabulary } from './vocabulary.ts';
export { type Edit, type Setting, World, WORLD } from './World.ts';
export { arrive, type Customs, GATE, leave, parcelOf, settle } from './gate.ts';
export { checksWith, newKeys, signsWith } from './keys.ts';
