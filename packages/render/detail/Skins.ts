// The surfaces of built things as the graphics card reads them ( paint.wgsl `Skin` ).

/** the numbers of one surface */
export const SKIN = 36;
/** how far the wind takes anything at strength 1 ( wind.wgsl ), metres */
export const STRAYS = 0.27;

type Rgb = readonly [ number, number, number ];
export interface SkinNumbers { kind: string; ages?: readonly Rgb[]; through?: Rgb; share?: number; gloss?: number; matt?: number; shine?: number; pale?: number; relief: number; mottle?: number; vein?: Rgb; clear?: number; grain?: number; /** which of the pictures is its own */ sheet?: number; /** and a second one, a wood's fibres */ second?: number;
	/** of stone, clay, metal, lacquer ( making/Material.ts `Mineral` ): what lies over it where it is whole, how strongly that mirrors and how much of the grain shows through it; whether that is a metal; the dirt of years, and how much there is in the open and in the hollows; lichen, and how much of the oldest it covers */
	finish?: readonly [ number, number ]; metal?: boolean; grime?: Rgb; dirt?: readonly [ number, number ]; lichen?: Rgb; crusts?: number;
	/** of wood ( `Timbered` ) */
	fibres?: number; strips?: number; colours?: { sap: Rgb; heart: Rgb; knot: Rgb; dark: Rgb; hard: Rgb; streaks: number }; browned?: { soft: Rgb; hard: Rgb }; greyed?: { soft: Rgb; hard: Rgb } }

/** paint.wgsl's */
const KINDS: Readonly<Record<string, number>> = { sheet: 1, rind: 2, stone: 3, mineral: 4, wood: 5 };

export function skinOf( s: SkinNumbers, sheet: number ): Float32Array {

	const out = new Float32Array( SKIN ), w = [ KINDS[ s.kind ], s.relief, s.mottle ?? 0, s.sheet ?? sheet, s.pale ?? 1, s.share ?? 0 ];
	w.forEach( ( v, i ) => out.set( [ ...( s.ages?.[ i ] ?? [ 0, 0, 0 ] ), v ], i * 4 ) );
	out.set( [ ...( s.through ?? [ 0, 0, 0 ] ), s.clear ?? 0.5 ], 24 );
	out.set( [ ...( s.vein ?? [ 1, 1, 1 ] ), 0 ], 28 );
	out.set( [ s.gloss ?? 0.5, s.matt ?? s.gloss ?? 0.5, s.shine ?? 0.5, s.grain ?? 0 ], 32 );
	const rows = ( from: number, ...those: ( readonly number[] )[] ) => those.forEach( ( v, i ) => out.set( v, ( from + i ) * 4 ) );
	if ( s.kind === 'mineral' ) rows( 0, s.grime!, [ ...s.dirt!, s.finish?.[ 1 ] ?? 1 ], [ ...( s.lichen ?? [ 0, 0, 0 ] ), s.crusts ?? 0 ], [ s.finish ? 1 : 0, s.metal ? 1 : 0 ] );
	if ( s.kind === 'wood' ) {

		const { colours: c, browned, greyed } = s;
		rows( 0, c!.sap, c!.heart, [ ...c!.knot, s.second! ], c!.dark, [ ...c!.hard, c!.streaks ], [ ...browned!.soft, s.fibres! ], [ ...browned!.hard, s.strips! ], greyed!.soft );
		// ( the hard lines of grey wood are paler than what lies between them, not of another colour )
		out[ 35 ] = greyed!.hard[ 1 ] / greyed!.soft[ 1 ];

	}
	return out;

}
