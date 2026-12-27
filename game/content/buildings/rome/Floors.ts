// What one walks on in a Roman house and before it, and what hangs over a great room: small stones that make a
// drawing, plates of coloured marble, slabs along a street, the sunk panels of a vault.
import type { MasonryBlock as Block, Colour, PartMaterial } from '../../../../packages/render/building.ts';
import { ringOf } from '../../../../packages/render/building.ts';
import { type CofferKit, coffered } from '../Coffers.ts';
import type { FloorKit } from '../Floors.ts';
import type { Sample } from '../Laying.ts';
import { tessellated } from '../Paving.ts';
import type { Set } from '../Skins.ts';
import type { VaultKit } from '../Vaults.ts';
import { EUROPE_STONES } from '../europe/Stones.ts';
import { type Quarry, ROME_STONES } from './Stones.ts';
import { ROME_WALLS } from './Walls.ts';

const { ashlar } = EUROPE_STONES, { marble, road } = ROME_STONES, MATERIALS: Record<string, PartMaterial> = ROME_WALLS.materials;
const dyed = ( beds: readonly Colour[], surface = 'romeMarble' ): Block => ( { ...marble.block, surface, size: [ 0.013, 0.012, 0.013 ], differ: 0.12, edge: [ 0.0006, 0.0018 ], ragged: { size: 0.003, high: 0.0004 }, chips: { per: 3, deep: [ 0.0004, 0.002 ], long: [ 2, 5 ], corners: 0.3, corner: [ 0.001, 0.003 ] }, cracks: undefined, face: { grain: { length: 0.01, high: 0.0002, fall: 0.6, least: 0.001 } }, fine: 0.0011, skin: { ...marble.block.skin, beds, coats: [ { colour: [ [ 0.3, 0.26, 0.2 ], [ 0.22, 0.19, 0.145 ] ], share: 0.3, cover: 0.3, length: 0.05, roughness: 0.8 } ] } } );
const WHITE = 0, BLACK = 1, RED = 2, GOLD = 3, CUBES: Block[] = [ dyed( [ [ 0.62, 0.57, 0.47 ], [ 0.55, 0.5, 0.41 ], [ 0.67, 0.62, 0.53 ] ] ), dyed( [ [ 0.06, 0.057, 0.055 ], [ 0.085, 0.08, 0.075 ], [ 0.045, 0.043, 0.042 ] ], 'romeLava' ), dyed( [ [ 0.33, 0.12, 0.08 ], [ 0.38, 0.16, 0.105 ] ] ), dyed( [ [ 0.52, 0.36, 0.16 ], [ 0.57, 0.42, 0.21 ] ] ) ];
/** Waves that run round the edge, a plait within them, a star of lozenges with a flower in the middle. */
const drawn = ( half: number ) => ( x: number, z: number ): number => {

	const u = Math.max( Math.abs( x ), Math.abs( z ) ), v = Math.abs( x ) > Math.abs( z ) ? z : x, in_ = half - u;
	if ( in_ < 0.035 ) return BLACK;
	if ( in_ < 0.05 ) return WHITE;
	if ( in_ < 0.13 ) { const t = ( ( v / 0.11 ) % 1 + 1 ) % 1, h = ( in_ - 0.05 ) / 0.08, a = Math.atan2( h - 0.45, t - 0.55 ), r = Math.hypot( h - 0.45, t - 0.55 ); return h < 0.16 || r < 0.1 || ( Math.abs( r - 0.31 - 0.035 * a ) < 0.09 && h > 0.05 ) || ( t < 0.4 && h < 0.5 - t ) ? BLACK : WHITE; }
	if ( in_ < 0.155 ) return in_ < 0.143 ? WHITE : BLACK;
	if ( in_ < 0.27 ) { const w = 2 * Math.PI * v / 0.17, m = ( in_ - 0.2125 ) / 0.042, a = m - Math.sin( w ), b = m + Math.sin( w ), over = Math.cos( w ) > 0; const [ p, q ] = over ? [ a, b ] : [ b, a ], one = ( d: number, dye: number ) => Math.abs( d ) < 0.24 ? dye : Math.abs( d ) < 0.52 ? WHITE : - 1; if ( Math.abs( m ) > 1.35 ) return BLACK; const f = one( p, over ? RED : GOLD ); if ( f >= 0 ) return f; const g = one( q, over ? GOLD : RED ); return g >= 0 ? g : BLACK; }
	if ( in_ < 0.285 ) return BLACK;
	const r = Math.hypot( x, z ), a = Math.atan2( z, x );
	if ( r < 0.12 ) { const k = 0.075 + 0.032 * Math.cos( 8 * a ); return r < 0.02 ? GOLD : r < k ? RED : r < k + 0.014 ? BLACK : WHITE; }
	if ( r < 0.14 ) return BLACK;
	const [ p, q ] = [ ( x + z ) / 0.13, ( x - z ) / 0.13 ], i = Math.floor( p ), j = Math.floor( q ), e = Math.min( p - i, i + 1 - p, q - j, j + 1 - q );
	return e < 0.07 ? BLACK : ( i + j ) % 2 ? WHITE : e > 0.32 ? ( i % 2 ? RED : GOLD ) : WHITE;

};

/** Slabs of a stone with joints one hardly sees. */
export const slabs = ( { block, cut }: Quarry, [ long, wide ]: readonly [ number, number ] = [ 1.2, 0.7 ], name = 'floor slab' ): FloorKit => ( { slab: { look: cut }, cover: { as: 'set', name, block: { ...block, size: [ long, wide, 0.12 ], fine: 0.006 }, thick: 0.12, back: 0.01, joint: [ 0.006, 0.006 ], shift: 0.5, loose: [ 0.0012, 0.002, 0.002 ], variants: 8, older: 0.2 } as Set } );
/** Plates of marble from all over the empire, cut to squares. */
const PLATES: FloorKit = { slab: { look: marble.cut }, cover: { as: 'set', name: 'marble plate', block: { ...marble.block, size: [ 0.6, 0.6, 0.05 ], marks: [], chips: { ...marble.block.chips, per: 1, corners: 0.08 }, fine: 0.005, skin: { ...marble.block.skin, beds: [ [ 0.62, 0.58, 0.5 ], [ 0.52, 0.36, 0.15 ], [ 0.6, 0.55, 0.47 ], [ 0.2, 0.055, 0.05 ], [ 0.56, 0.42, 0.22 ], [ 0.38, 0.36, 0.34 ] ], differ: 0.05, coats: [ { colour: [ [ 0.34, 0.3, 0.23 ], [ 0.26, 0.23, 0.175 ] ], share: 0.36, cover: 0.35, length: 0.3, roughness: 0.75 } ], roughness: [ 0.5, 0.4 ] } }, thick: 0.05, back: 0.004, joint: [ 0.003, 0.003 ], loose: [ 0.0004, 0.0008, 0.001 ], variants: 14, older: 0.2 } as Set };
/** Small stones laid as a plain white field, from so far away that none is seen by itself. */
const FIELD: FloorKit = { slab: { look: { ...marble.cut, skin: { ...marble.cut.skin, beds: [ [ 0.56, 0.51, 0.42 ], [ 0.52, 0.47, 0.385 ] ] } } } };

/** The panels of a dome with an open eye: twenty-eight to a ring, five rings, plain over them; and those of a barrel, eight-sided. */
const DOME: CofferKit = { as: 'coffers', stone: { ...ROME_WALLS.concrete, fine: 0.018 }, plain: { ...ROME_WALLS.concrete, fine: 0.02 }, across: 28, rows: 5, upto: 0.66, shape: 'square', rib: 0.2, steps: 4, deep: 0.16, thick: 0.8, gap: - 0.003, variants: 2 }, BARREL: CofferKit = { ...DOME, across: 6, rows: 5, upto: 1, shape: 'octagon', rib: 0.12, steps: 3, deep: 0.2, thick: 1.1 };

/** Where two barrels go through one another: cast on boards, whose lines it keeps. */
const GROIN: VaultKit = { stone: { ...ashlar, surface: ROME_WALLS.concrete.surface, skin: ROME_WALLS.concrete.skin, marks: [], size: [ 2.6, 0.45, 0.4 ], fine: 0.01 }, bed: { ...ROME_WALLS.bed, fine: 0.02 }, joint: 0.012, back: 0.008, long: [ 0.7, 1, 1.3 ], loose: [ 0.002, 0.004, 0.003 ] };

export const ROME_FLOORS = { materials: MATERIALS, cubes: CUBES, bed: { ...ROME_WALLS.bed, fine: 0.004 } as Block, plates: PLATES, field: FIELD, road, dome: DOME, barrel: BARREL, groin: GROIN };
type Numbers = typeof ROME_FLOORS;
export const ROME_FLOOR_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	romemosaic: ( build, { cubes, bed }, seed ) => tessellated( build.structure( { age: 0.4, damp: 0.05 }, seed ), [ 1.3, 1.3 ], 0.04, { stones: cubes, bed, size: 0.0125, joint: 0.0022, of: drawn( 0.65 ) } ),
	// a third of a small dome seen from within
	romecoffers: ( build, { dome }, seed ) => coffered( build.structure( { age: 0.4, damp: 0.05 }, seed ), { as: 'dome', corners: ringOf( 32, 2 * 2.6 * Math.sin( Math.PI / 32 ) ), spring: 0.3, rise: 2.6, thick: 0.3, open: 0.86 }, { ...dome, thick: 0.2, deep: 0.022, stone: { ...dome.stone, fine: 0.005, edge: 0.004 }, plain: { ...dome.plain, fine: 0.006, edge: 0.004 } } ),
};
