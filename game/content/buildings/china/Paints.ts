// The painter's parts: red lacquer on a coat of brick dust, blood and oil, gold leaf, painted beams, the
// board with a name on it; and what the weather makes of all that.
//
// The coat under the lacquer is put on in five layers with hemp between them, 8 to 12 mm in all; new wood
// is first scarred with an axe so that it holds.
import type { Carved, Colour, PartMaterial } from '../../../../packages/render/building.ts';
import { cloud, laid, vine } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, carved } from '../Laying.ts';
import { OLD_WOOD } from '../Making.ts';
import { dyed } from './Dragon.ts';
import { DYES, ceilingBar, ceilingField, dragonBeam, flowerBeam, signs, whorlBeam } from './Painting.ts';
import { ENDS } from './Patterns.ts';
import { STONES } from './Stones.ts';

type Mineral = Extract<PartMaterial, { kind: 'mineral' }>;
type Layer = NonNullable<Carved[ 'layers' ]>[ number ];
type Skin = Carved[ 'skin' ];
const clay = COMMON.materials.clay as Mineral, { mortar } = COMMON, NONE = { ...clay.weathering.lichen, share: 0 };

const FINE = { ...clay.grain, rough: { length: 0.006, high: 0.00006, fall: 0.7 }, grains: [ { size: 0.0006, high: 0.00004, differ: 0.1, share: 0.6 } ], pits: [ { every: 0.008, radius: [ 0.0002, 0.0007 ], deep: 0.6, share: 0.12 } ], shade: 0.2, stain: 0.04 } as const satisfies Mineral[ 'grain' ];
const MATERIALS: Record<string, PartMaterial> = {
	...Object.fromEntries( [ 'granite', 'stone', 'marble' ].map( ( k ) => [ k, STONES.materials[ k ] ] ) ),
	// (hairlines run through the hard coat, finer than any point of its mesh)
	lacquer: { ...clay, shine: 0.22, grain: { ...FINE, cracks: { size: 0.05, width: 0.0004, deep: 0.0003, share: 0.32 } }, finish: { shine: 0.62, grain: 0.06 }, weathering: { grime: { colour: [ 0.13, 0.1, 0.075 ], open: 0.12, low: 0.5 }, lichen: NONE, soaked: [ 0.62, 0.6, 0.58 ], slick: 0.12, moss: 0 } },
	// what is painted is dull, and the gold on it bright
	paint: { ...clay, shine: 0.16, grain: FINE, finish: { shine: 0.5, grain: 0.3, metal: true }, weathering: { grime: { colour: [ 0.1, 0.08, 0.06 ], open: 0.16, low: 0.45 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.56 ], slick: 0.12, moss: 0 } },
};

const GOLD: Colour = [ 0.93, 0.6, 0.215 ];
export const VERMILION: readonly Colour[] = [ [ 0.215, 0.0165, 0.0105 ], [ 0.19, 0.0145, 0.0095 ], [ 0.24, 0.02, 0.012 ] ];
/** the colours of the drawings ( Painting.ts ) */
const PAINTS: Array<{ colour: Colour; gold?: boolean }> = [];
( [ [ 'blue', [ 0.022, 0.068, 0.25 ] ], [ 'green', [ 0.028, 0.185, 0.098 ] ], [ 'paleBlue', [ 0.2, 0.35, 0.56 ] ], [ 'paleGreen', [ 0.25, 0.49, 0.33 ] ], [ 'white', [ 0.76, 0.74, 0.66 ] ], [ 'ink', [ 0.014, 0.014, 0.016 ] ], [ 'gold', GOLD ], [ 'red', [ 0.42, 0.045, 0.024 ] ], [ 'paleRed', [ 0.62, 0.24, 0.155 ] ], [ 'ochre', [ 0.58, 0.31, 0.06 ] ], [ 'deepGreen', [ 0.01, 0.075, 0.042 ] ], [ 'deepBlue', [ 0.009, 0.024, 0.115 ] ] ] as Array<[ keyof typeof DYES, Colour ]> ).forEach( ( [ name, colour ] ) => { PAINTS[ DYES[ name ] ] = name === 'gold' ? { colour, gold: true } : { colour }; } );

const GESSO: Skin = { beds: [ [ 0.34, 0.305, 0.255 ], [ 0.29, 0.255, 0.21 ], [ 0.39, 0.355, 0.3 ] ], band: 40, differ: 0.08, drift: [ 0.1, 0.14 ], mottle: [ [ 0.02, 0.08 ], [ 0.005, 0.1 ] ], grime: { colour: [ 0.1, 0.082, 0.062 ], most: 0.7, from: 0.12 }, edge: 0.1, top: 0, coats: [ { colour: [ [ 0.3, 0.14, 0.1 ], [ 0.26, 0.1, 0.07 ] ], share: 0.3, cover: 0.5, length: 0.08, roughness: 0.92 } ], roughness: [ 0.92, 0.3 ] };

interface Old { gesso: number; lacquer: number; dull: number; rough: number }
/** Gesso and lacquer over it: how much of each has gone, and what is left of the gloss. */
export const lacquered = ( beds: readonly Colour[], { gesso, lacquer, dull, rough }: Old ): Layer[] => {

	const [ r, g, b ] = beds[ 0 ], chalk = ( k: number ): Colour => [ r + ( 0.62 - r ) * k, g + ( 0.42 - g ) * k, b + ( 0.35 - b ) * k ];
	return [
		{ thick: 0.0062, levels: 0.97, skin: GESSO, cracks: { size: 0.17, wide: 0.0024, share: 0.45 * dull, even: 0.09 }, off: { share: gesso, flake: 0.085, length: 0.42, ragged: 0.4, rubbed: 0.1 } },
		{ thick: 0.0007, off: { share: lacquer, flake: 0.021, length: 0.32, ragged: 0.8, rubbed: 0.3 }, skin: {
			beds, band: 40, differ: 0.05, drift: [ 0.3, 0.1 ], mottle: [ [ 0.05, 0.03 ], [ 0.008, 0.02 ] ], grime: { colour: [ 0.11, 0.045, 0.03 ], most: 0.45, from: 0.14 }, edge: 0.03, top: 0, roughness: [ rough, 0.06 ],
			coats: dull > 0.2 ? [ { colour: [ chalk( 0.04 ), chalk( 0.14 ) ], share: 0.55, cover: 0.5 + 0.2 * dull, length: 0.24, streak: 3, sharp: 0.6, roughness: rough + 0.12 }, { colour: [ chalk( 0.14 ), chalk( 0.24 ) ], share: 0.12 + 0.12 * dull, cover: 0.35, length: 0.05, streak: 5, sharp: 0.7, roughness: rough + 0.18 }, { colour: [ [ 0.1, 0.04, 0.032 ], [ 0.07, 0.035, 0.03 ] ], share: 0.2 * dull, cover: 0.4, length: 0.09, streak: 4, sharp: 0.7, roughness: 0.6 } ] : [ { colour: [ chalk( 0.05 ), chalk( 0.1 ) ], share: 0.3, cover: 0.4, length: 0.3, roughness: rough + 0.08 } ],
		} },
	];

};
/** the scars of the axe, about 10 mm apart and 2 deep */
const SCARRED: Carved[ 'marks' ] = [ { kind: 'strokes', on: [ 'sides', 'top' ], way: 0.35, apart: 0.017, long: 0.036, deep: 0.002, sure: 0.1, share: 0.5 }, { kind: 'drawn', on: [ 'sides', 'top', 'under' ], apart: 0.0026, long: 0.3, high: 0.0005, grit: { per: 30, long: 0.2, deep: 0.0012 } } ];
export const COATED: Omit<Carved, 'form'> = {
	surface: 'lacquer', face: { grain: { length: 0.12, high: 0.0009, fall: 0.7, least: 0.004 } }, torn: { grain: { length: 0.02, high: 0.0012, fall: 0.6, least: 0.002 } }, marks: SCARRED, skin: OLD_WOOD, fresh: { colour: [ 0.36, 0.24, 0.15 ], share: 0.4 },
	edge: 0.0016, wears: 0.35, layers: lacquered( VERMILION, { gesso: 0, lacquer: 0.02, dull: 0, rough: 0.2 } ), fine: 0.0018,
};
/** A column stands along x: turned, drawing in at its head. */
const shaft = ( r: number, long: number ): Carved[ 'form' ] => ( { kind: 'turned', straight: true, line: [ [ 0, 0 ], [ 0, r ], [ long, 0.985 * r ], [ long, 0 ] ] } );
const NEW_COLUMN: Carved = { ...COATED, form: shaft( 0.16, 1.5 ) };
const OLD_COLUMN: Carved = { ...COATED, form: shaft( 0.17, 1.3 ), layers: lacquered( [ [ 0.27, 0.036, 0.022 ], [ 0.235, 0.03, 0.019 ], [ 0.31, 0.048, 0.029 ] ], { gesso: 0.14, lacquer: 0.27, dull: 1, rough: 0.42 } ), foot: { more: 0.62, high: 0.62 }, fine: 0.0014 };

/** Gesso, then paint and leaf of gold on it. `gone`: how much of the paint has. */
const painted = ( gone: number, gesso = 0.03 ): Layer[] => [
	{ thick: 0.0034, levels: 0.95, skin: GESSO, cracks: { size: 0.16, wide: 0.0017, share: 0.3, even: 0.08 }, off: { share: gesso, flake: 0.03, length: 0.3, ragged: 0.7, rubbed: 0.1 } },
	{ thick: 0.0003, off: { share: gone, flake: 0.0075, length: 0.16, ragged: 0.9, rubbed: 0.35 }, skin: { beds: [ [ 0.5, 0.5, 0.5 ], [ 0.46, 0.46, 0.46 ], [ 0.54, 0.54, 0.54 ] ], band: 40, differ: 0, drift: [ 0.14, 0.14 ], mottle: [ [ 0.03, 0.06 ], [ 0.006, 0.05 ] ], grime: { colour: [ 0.07, 0.058, 0.045 ], most: 0.55, from: 0.12 }, edge: 0.03, top: 0, coats: [ { colour: [ [ 0.24, 0.2, 0.155 ], [ 0.18, 0.15, 0.115 ] ], share: 0.3, cover: 0.22, length: 0.1, roughness: 0.85 } ], roughness: [ 0.78, 0.3 ] } },
];
/** A beam with a painting on its front, its other sides in one colour. */
function beam( long: number, tall: number, deep: number, front: ReturnType<typeof whorlBeam>, dye: number, gone: number ): Carved {

	const whole = ( a: number, b: number ) => [ { line: [ [ - a, - b ], [ a, - b ], [ a, b ], [ - a, b ] ], straight: true, filled: true, high: 0, paint: [ [ dye, 1 ] ] } as const ];
	return { ...COATED, surface: 'paint', form: { kind: 'box', size: [ long, tall, deep ] }, edge: 0.007, layers: painted( gone ), fine: 0.0012, carved: [ { on: 'front', of: front, paints: PAINTS, ground: dye }, ...( [ 'top', 'under' ] as const ).map( ( on ) => ( { on, of: whole( long, deep ), paints: PAINTS, ground: dye } ) ), ...( [ 'near', 'far' ] as const ).map( ( on ) => ( { on, of: whole( deep, tall ), paints: PAINTS, ground: DYES.green } ) ) ] };

}

/** A tie or a beam of any size with the whorls of the Qing on its front. */
export const whorled = ( long: number, high: number, wide: number ): Carved => beam( long, high, wide, whorlBeam( long, high ), DYES.green, 0.09 );

/** one colour all over a side */
const all = ( dye: number ) => ( { line: [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] as Array<[ number, number ]>, straight: true, filled: true, high: 0, paint: [ [ dye, 1 ] ] as const } );
/** How high strokes stand, less or more, their drawing the same. */
const lower = ( of: ReturnType<typeof laid>, k: number ) => of.map( ( s ) => ( { ...s, high: s.high * k } ) );
const frame = ( w: number, h: number ) => ( [ 0, 0.016 ] as const ).map( ( d ) => ( { line: [ [ - w + d, - h + d ], [ w - d, - h + d ], [ w - d, h - d ], [ - w + d, h - d ], [ - w + d, - h + d ] ] as Array<[ number, number ]>, straight: true, wide: d ? 0.0018 : 0.0045, high: d ? 0.0016 : 0.004, paint: [ [ DYES.gold, 1 ] ] as const } ) );
/** The lower panel of a palace door: a dragon in a ring, clouds in the corners, all of it gold on red. */
const GILDED: Carved = {
	...COATED, surface: 'paint', form: { kind: 'box', size: [ 0.62, 0.7, 0.03 ] }, edge: 0.002, marks: [], cracks: undefined, fine: 0.0011, layers: painted( 0.035, 0 ),
	carved: [ { on: 'front', paints: [ ...PAINTS.slice( 0, DYES.red ), { colour: [ 0.36, 0.034, 0.018 ] }, ...PAINTS.slice( DYES.red + 1 ) ], ground: DYES.red, of: [ all( DYES.red ), ...frame( 0.285, 0.325 ), ...lower( laid( dyed( ENDS.coiled, DYES.gold ), { size: 0.225 } ), 0.45 ), ...[ - 1, 1 ].flatMap( ( e ) => [ - 1, 1 ].flatMap( ( f ) => laid( dyed( [ ...cloud( 0.2, 0.05, 0 ), ...laid( cloud( 0.2, 0.05, 0 ), { at: [ 0.6, - 0.5 ], turn: - 0.7, size: 0.8 } ) ], DYES.gold ), { at: [ e * 0.2, f * 0.25 ], turn: e * f > 0 ? 0.6 : - 0.6, size: 0.12, flip: e > 0 } ) ) ) ] } ],
};

/** The board over a door: deep blue, four signs of gold, in a frame of red with golden clouds. */
const BOARD = { wide: 1.02, high: 0.36, rim: 0.085 };
const rail = ( long: number, waves: number ): Carved => {

	const wave = long / waves;
	return { ...COATED, surface: 'paint', marks: [], cracks: undefined, edge: 0.004, fine: 0.0011, layers: painted( 0.05, 0 ), form: { kind: 'box', size: [ long, BOARD.rim, 0.05 ] }, carved: [ { on: 'front', paints: PAINTS, ground: DYES.gold, of: [
		all( DYES.gold ), { line: [ [ - long, 0 ], [ long, 0 ] ], straight: true, wide: 0.0315, high: 0.007, cut: true, swell: 'flat', over: 0.006 }, ...Array.from( { length: waves }, ( _, k ) => k - ( waves - 1 ) / 2 ).flatMap( ( k ) => laid( dyed( vine( wave, 0.058, { high: 0.0085, wide: 0.0024, bloom: true } ), DYES.gold ), { at: [ k * wave, 0 ] } ) ),
	] } ] };

};
const PLAQUE = {
	...BOARD,
	board: { ...COATED, surface: 'paint', marks: [], cracks: undefined, edge: 0.002, fine: 0.0012, layers: painted( 0.05, 0.01 ), form: { kind: 'box', size: [ BOARD.wide, BOARD.high, 0.03 ] }, carved: [ { on: 'front', paints: [ { colour: [ 0.009, 0.02, 0.068 ] }, ...PAINTS.slice( 1 ) ], ground: 0, of: [ all( 0 ), ...signs( 0.2, 0.235, 0.006 ) ] } ] } as Carved,
	across: rail( BOARD.wide + 2 * BOARD.rim, 6 ), upright: rail( BOARD.high, 2 ),
};

/** A ceiling in fields between bars, all painted before it was put up. */
const FIELD = 0.5, BAR = 0.075, CEILING = {
	...( [ [ 'dragon', true ], [ 'lotus', false ] ] as const ).reduce( ( all, [ name, dragons ] ) => ( { ...all, [ name ]: { ...COATED, surface: 'paint', marks: [], cracks: undefined, edge: 0.001, fine: 0.0015, layers: painted( 0.06, 0.01 ), form: { kind: 'box', size: [ FIELD, 0.02, FIELD ] }, carved: [ { on: 'under', paints: PAINTS, ground: DYES.green, of: ceilingField( FIELD, dragons ) } ] } } ), {} as Record<'dragon' | 'lotus', Carved> ),
	bar: { ...COATED, surface: 'paint', marks: [], cracks: undefined, edge: 0.005, fine: 0.0013, layers: painted( 0.05, 0.02 ), form: { kind: 'box', size: [ FIELD + BAR, 0.075, BAR ] }, carved: [ { on: 'under', paints: PAINTS, ground: DYES.green, of: ceilingBar( FIELD + BAR, BAR ) }, ...( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, paints: PAINTS, ground: DYES.green, of: [ all( DYES.green ), { line: [ [ - 1, - 0.024 ], [ 1, - 0.024 ] ] as Array<[ number, number ]>, straight: true, wide: 0.0019, high: 0.0022, paint: [ [ DYES.gold, 1 ] ] as const } ] } ) ) ] } as Carved,
};

export const PAINTINGS = { materials: MATERIALS, column: NEW_COLUMN, oldColumn: OLD_COLUMN, base: STONES.bases[ 0 ], whorls: beam( 1.7, 0.34, 0.24, whorlBeam( 1.7, 0.34 ), DYES.green, 0.09 ), dragons: beam( 1.7, 0.34, 0.24, dragonBeam( 1.7, 0.34 ), DYES.green, 0.05 ), flowers: beam( 1.5, 0.3, 0.2, flowerBeam( 1.5, 0.3 ), DYES.green, 0.14 ), gilded: GILDED, plaque: PLAQUE, ceiling: CEILING, mortar };

export const PAINT_SAMPLES: Readonly<Record<string, Sample<typeof PAINTINGS>>> = {
	redcolumn: ( build, { column, base }, seed ) => {

		const s = build.structure( { age: 0.12, damp: 0 }, seed );
		s.place( carved( s, 'base', base, 1 ), [ 0, 0.045, 0 ], X, Y, { older: 0.3 } );
		s.place( carved( s, 'column', column, 1 ), [ 0, 0.1, 0 ], Y, Z );

	},
	oldlacquer: ( build, { oldColumn }, seed ) => { const s = build.structure( { age: 0.7, damp: 0.08 }, seed ); s.place( carved( s, 'old column', oldColumn, 1 ), [ 0, 0, 0 ], Y, Z ); },
	gilding: ( build, { gilded }, seed ) => { const s = build.structure( { age: 0.3, damp: 0 }, seed ); s.place( carved( s, 'gilded panel', gilded, 1 ), [ 0, 0.42, 0 ], X, Y ); },
	xuanzi: ( build, { whorls }, seed ) => { const s = build.structure( { age: 0.35, damp: 0 }, seed ); s.place( carved( s, 'painted beam', whorls, 1 ), [ 0, 0.42, 0 ], X, Y ); },
	hexi: ( build, { dragons }, seed ) => { const s = build.structure( { age: 0.25, damp: 0 }, seed ); s.place( carved( s, 'dragon beam', dragons, 1 ), [ 0, 0.42, 0 ], X, Y ); },
	songpaint: ( build, { flowers }, seed ) => { const s = build.structure( { age: 0.45, damp: 0 }, seed ); s.place( carved( s, 'flower beam', flowers, 1 ), [ 0, 0.42, 0 ], X, Y ); },
	plaque: ( build, { plaque: { board, across, upright } }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0 }, seed ), y = 0.42;
		s.place( carved( s, 'board', board, 1 ), [ 0, y, - 0.012 ], X, Y );
		for ( const e of [ - 1, 1 ] ) {

			s.place( carved( s, 'rail', across, 2 ), [ 0, y + e * ( BOARD.high + BOARD.rim ) / 2, 0 ], X, Y );
			s.place( carved( s, 'upright', upright, 2 ), [ e * ( BOARD.wide + BOARD.rim ) / 2, y, - 0.0006 ], Y, [ - 1, 0, 0 ] );

		}

	},
	// seen from the floor
	ceiling: ( build, { ceiling }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.02 }, seed ), step = FIELD + BAR, y = 1.25;
		for ( let i = 0; i < 3; i ++ ) for ( let j = 0; j < 2; j ++ ) s.place( carved( s, `field ${ ( i + j ) % 2 }`, ( i + j ) % 2 ? ceiling.lotus : ceiling.dragon, 3 ), [ ( i - 1 ) * step, y + 0.045, ( j - 0.5 ) * step ], X, Y );
		for ( let i = 0; i < 4; i ++ ) for ( let j = 0; j < 2; j ++ ) s.place( carved( s, 'bar', ceiling.bar, 6 ), [ ( i - 1.5 ) * step, y + 0.0373, ( j - 0.5 ) * step ], Z, Y );
		for ( let i = 0; i < 3; i ++ ) for ( let j = 0; j < 3; j ++ ) s.place( carved( s, 'bar', ceiling.bar, 6 ), [ ( i - 1 ) * step, y + 0.0378, ( j - 1 ) * step ], X, Y );

	},
};
