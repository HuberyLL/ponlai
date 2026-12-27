// The surfaces of built things as the graphics card reads them ( paint.wgsl `Skin` ).

/** the most surfaces there can be, and the numbers of one */
export const SKINS = 128, SKIN = 36;
/** how far the wind takes anything at strength 1 ( wind.wgsl ), metres */
export const STRAYS = 0.27;

type Rgb = readonly [ number, number, number ];
export interface SkinNumbers { kind: string; ages?: readonly Rgb[]; through?: Rgb; share?: number; gloss?: number; matt?: number; shine?: number; pale?: number; relief: number; mottle?: number; vein?: Rgb; clear?: number; grain?: number; /** which of the pictures is its own */ sheet?: number }

export function skinOf( s: SkinNumbers, sheet: number ): Float32Array {

	const out = new Float32Array( SKIN ), w = [ s.kind === 'sheet' ? 1 : s.kind === 'rind' ? 2 : 3, s.relief, s.mottle ?? 0, s.sheet ?? sheet, s.pale ?? 1, s.share ?? 0 ];
	w.forEach( ( v, i ) => out.set( [ ...( s.ages?.[ i ] ?? [ 0, 0, 0 ] ), v ], i * 4 ) );
	out.set( [ ...( s.through ?? [ 0, 0, 0 ] ), s.clear ?? 0.5 ], 24 );
	out.set( [ ...( s.vein ?? [ 1, 1, 1 ] ), 0 ], 28 );
	out.set( [ s.gloss ?? 0.5, s.matt ?? s.gloss ?? 0.5, s.shine ?? 0.5, s.grain ?? 0 ], 32 );
	return out;

}
