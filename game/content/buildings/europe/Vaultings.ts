// Vaults of medieval Europe: small squared stones on moulded ribs, brick on the edge of a barrel, and stone
// slabs that climb a spire. ( how a vault is laid: ../Vaults.ts )
import { type MasonryBlock as Block, type Carved, type Point } from '../../../../packages/render/building.ts';
import type { Moulding } from '../Arches.ts';
import type { Sample } from '../Laying.ts';
import { type VaultKit, vaulted } from '../Vaults.ts';
import { EUROPE_BRICKS } from './Bricks.ts';
import { EUROPE_STONES } from './Stones.ts';

const { vault, joint, ashlar } = EUROPE_STONES, { gothic } = EUROPE_BRICKS;

/** The section of the small vault's rib, from its under side, and its stone without a form. */
const RIB: Moulding = ( () => { const { form, ...stone } = vault.rib, line = form.kind === 'turned' ? form.line : [], low = Math.min( ...line.map( ( p ) => p[ 1 ] ) ); return { stone: { ...stone, fine: 0.0022 } as Omit<Carved, 'form'>, section: line.map( ( [ x, y ] ): Point => [ x, y - low ] ), long: 0.36, joint: 0.003, variants: 4 }; } )();
/** A stone of the web: its face is the side that is seen from the room. */
const WEB: Block = { ...vault.web, marks: vault.web.marks.map( ( m ) => ( { ...m, on: [ 'under' as const ] } ) ), size: [ 0.3, 0.14, 0.12 ], fine: 0.003 };
const STONE: VaultKit = { stone: WEB, bed: joint, joint: 0.009, back: 0.006, long: [ 0.7, 0.85, 1, 1.2, 1.4 ], loose: [ 0.001, 0.0016, 0.006 ] };

export const EUROPE_VAULTINGS = {
	materials: { ...EUROPE_STONES.materials, ...EUROPE_BRICKS.materials },
	/** small stones on ribs */
	ribbed: { ...STONE, rib: { diagonal: RIB, side: RIB, high: 0.21 }, boss: { stone: vault.boss, under: 0, half: 0.115 } } as VaultKit,
	stone: STONE,
	brick: { stone: { ...gothic.stretcher, size: [ 0.285, 0.095, 0.138 ] }, bed: { ...gothic.bed, size: [ 1, 1, 0.05 ] }, joint: 0.012, back: 0.005, loose: [ 0.002, 0.002, 0.006 ] } as VaultKit,
	/** the slabs of a spire, seen from without */
	spire: { stone: { ...ashlar, size: [ 0.5, 0.27, 0.18 ], fine: 0.0022 }, bed: joint, joint: 0.007, back: 0.006, long: [ 0.8, 1, 1.2 ], loose: [ 0.0006, 0.0014, 0.003 ] } as VaultKit,
};
type Numbers = typeof EUROPE_VAULTINGS;

const box = ( w: number, d: number ): Array<[ number, number ]> => [ [ - w / 2, d / 2 ], [ w / 2, d / 2 ], [ w / 2, - d / 2 ], [ - w / 2, - d / 2 ] ], ringOf = ( n: number, r: number ): Array<[ number, number ]> => Array.from( { length: n }, ( _, k ) => { const a = ( k + 0.5 ) * 2 * Math.PI / n; return [ r * Math.cos( a ), r * Math.sin( a ) ]; } );
export const EUROPE_VAULTING_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	// one bay on ribs, longer than broad, its side arches pointed so that all crowns are level
	ribvault: ( build, { ribbed }, seed ) => vaulted( build.structure( { age: 0.3, damp: 0.02, coarse: 1.6 }, seed ), { as: 'ribs', corners: box( 4, 3 ), spring: 2.2, rise: 2.3, crown: 2.3, thick: 0.14, arch: 'pointed' }, ribbed ),
	groinvault: ( build, { stone }, seed ) => vaulted( build.structure( { age: 0.4, damp: 0.05, coarse: 1.8 }, seed ), { as: 'groin', corners: box( 3.4, 3 ), spring: 1.6, rise: 1.5, thick: 0.14 }, stone ),
	barrelvault: ( build, { brick }, seed ) => vaulted( build.structure( { age: 0.4, damp: 0.05, coarse: 1.8 }, seed ), { as: 'barrel', corners: box( 3, 3.4 ), spring: 1.4, rise: 0.9, thick: 0.14, arch: 'basket' }, brick ),
	dome: ( build, { brick }, seed ) => vaulted( build.structure( { age: 0.4, damp: 0.05, coarse: 2 }, seed ), { as: 'dome', corners: ringOf( 8, 1.7 ), spring: 1.4, rise: 1.7, thick: 0.14, arch: 'pointed', open: 0.92 }, brick, 'both' ),
	stonespire: ( build, { spire }, seed ) => vaulted( build.structure( { age: 0.6, damp: 0.1, coarse: 2 }, seed ), { as: 'cloister', corners: ringOf( 8, 1.3 ), spring: 0, rise: 5.2, thick: 0.18, arch: 'straight' }, spire, 'outside' ),
};
