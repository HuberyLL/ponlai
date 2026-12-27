// What the roofs of a modern city are covered with, and the sides of its sheds and towers. ( how: ../Sheets.ts )
import { type Look, type Member } from '../Drawn.ts';
import type { PitchedKit } from '../Pitched.ts';
import { ALLOY, CAST_GREY, COLOURS, GREY_FACE, PALE_FACE, RENDERS, WHITE_FACE, ZINC, plateSkin, dyed, paint } from '../Finishes.ts';
import { flatBar, folded, trough } from '../Sections.ts';
import { MINERAL, halfRound, memberDown, storeyPanels, cap, cassettes, clapboards, interlocking, ribbed, seamed, shingles, slates, upright, waved } from '../Sheets.ts';

const GREY = paint( COLOURS.grey, 0.02 );
const board = ( look: Look, deep = 0.17 ): Member => flatBar( look, - 0.022, 0, - deep, - 0.012, { rain: 0.3 } );
const WHITE = paint( COLOURS.white, 0, 0.5 ), SOFFIT = plateSkin( WHITE, 'soffit', { cell: 0.06 } );
export const ROOFS = {
	/** a house of boards; of brick, with slates or with tiles; an old barn's or a shed's sheet; a new hall; seams */
	shingled: { cover: shingles(), under: SOFFIT, eave: board( WHITE ), verge: board( WHITE, 0.2 ), gutter: halfRound( WHITE ), ridge: cap( MINERAL, 0.15, 0.012 ) },
	slated: { cover: slates(), under: SOFFIT, eave: board( WHITE ), verge: board( WHITE, 0.2 ), gutter: halfRound( paint( COLOURS.dark ) ), ridge: cap( dyed( CAST_GREY, [ 0.2, 0.075, 0.05 ] ), 0.13, 0.05 ) },
	tiled: { cover: interlocking( dyed( CAST_GREY, [ 0.17, 0.075, 0.05 ] ) ), under: SOFFIT, eave: board( WHITE ), verge: board( WHITE, 0.2 ), gutter: halfRound( paint( COLOURS.dark ) ), ridge: cap( dyed( CAST_GREY, [ 0.17, 0.075, 0.05 ] ), 0.13, 0.06 ) },
	waved: { cover: waved( ZINC, 0.076, 0.018, 10, { rain: 0.4, dust: 0.4, rust: 0.12 } ), ridge: cap( ZINC, 0.25, 0.02 ), verge: folded( ZINC, 0.05, 0.12, 0.004 ), gutter: memberDown( trough( ZINC, 0.14, 0.12, 0.002 ) ) },
	ribbed: { cover: ribbed( paint( [ 0.4, 0.42, 0.43 ] ) ), ridge: cap( paint( [ 0.4, 0.42, 0.43 ] ), 0.3, 0.02 ), verge: folded( paint( COLOURS.blue ), 0.06, 0.2, 0.004 ), gutter: memberDown( trough( paint( COLOURS.blue ), 0.16, 0.14, 0.002 ) ) },
	seamed: { cover: seamed( GREY ), under: SOFFIT, eave: folded( GREY, 0.04, 0.12, 0.004 ), verge: folded( GREY, 0.04, 0.14, 0.004 ), ridge: cap( GREY, 0.1, 0.03 ), gutter: halfRound( GREY ) },
} as const satisfies Record<string, PitchedKit>;

export const CLAD = {
	waved: waved( ZINC, 0.076, 0.018, 10, { rain: 0.5, dust: 0.2, rust: 0.14 } ), blue: ribbed( paint( COLOURS.blue, 0.01 ) ), pale: ribbed( paint( [ 0.55, 0.56, 0.55 ], 0.01 ) ), box: ribbed( paint( [ 0.32, 0.075, 0.03 ], 0.05 ), 0.278, 0.036, 4, { rain: 0.5, dust: 0.3, rust: 0.18 } ), boxtwo: ribbed( paint( [ 0.04, 0.13, 0.26 ], 0.05 ), 0.278, 0.036, 4, { rain: 0.5, dust: 0.3, rust: 0.18 } ),
	white: clapboards( WHITE ), mint: clapboards( paint( COLOURS.mint, 0, 0.5 ) ), alloy: cassettes( ALLOY ), dark: cassettes( paint( COLOURS.dark ) ), cedar: upright(),
	panels: storeyPanels( PALE_FACE ), greypanels: storeyPanels( GREY_FACE ), whitepanels: storeyPanels( WHITE_FACE ), sandpanels: storeyPanels( RENDERS.beige ),
};
