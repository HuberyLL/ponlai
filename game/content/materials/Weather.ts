// What the materials share: the kinds they are of, and what weather, rooms and dry air make of one. A material here
// is a substance in a state, so most are a plain one with a state laid on it.
import type { PartMaterial } from '../../../packages/render/making.ts';

export type Materials = Readonly<Record<string, PartMaterial>>;
export type Mineral = Extract<PartMaterial, { kind: 'mineral' }>;
export type Wood = Extract<PartMaterial, { kind: 'wood' }>;
export type Rind = Extract<PartMaterial, { kind: 'rind' }>;
export type Leaf = Extract<PartMaterial, { kind: 'sheet' }>;
export type Glass = Extract<PartMaterial, { kind: 'glass' }>;

/** The lichens of a stone out in the rain, grey-green and yellow, and none at all. */
export const LICHEN = { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0.35 } as const, NONE = { ...LICHEN, share: 0 } as const;
/** Where it hardly rains: dust, `open` of it on what faces the sky, and little else grows. */
export const dry = ( m: Mineral, open: number ): Mineral => ( { ...m, weathering: { ...m.weathering, grime: { ...m.weathering.grime, open }, lichen: { ...m.weathering.lichen, share: 0.01 }, moss: 0.05 } } );
