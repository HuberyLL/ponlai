// What a city's roofs and the sides of its sheds are covered with: sheets with waves, with ribs, with standing
// seams; shingles, slates and tiles; boards that lap; panels of folded metal and panels cast a storey high. Each
// is a skin ( ../Skins.ts ), so a wall can have it as well as a roof.
import { type Point } from '../../../render/building.ts';
import { type Look, type Member, strip } from '../Drawn.ts';
import { type PitchedKit } from '../Pitched.ts';
import { type Lines, type Panels, type Spread } from '../Skins.ts';
import { type Wear } from '../Wear.ts';
import { ALLOY, CAST_GREY, COLOURS, GREY_FACE, PALE_FACE, RENDERS, WHITE_FACE, ZINC, dyed, flatBar, folded, paint, planed, plateSkin, trough } from './Looks.ts';

const SHEET = 0.0008;
/** A thin sheet by the line of its upper side, from 0 up to its breadth. */
const thin = ( look: Look, line: readonly Point[], fine: number, along: number, wear: Wear = { rain: 0.35, dust: 0.3 } ): Member => [ strip( look, [ ...line, ...[ ...line ].reverse().map( ( [ a, b ] ): Point => [ a - SHEET, b ] ) ], wear, 0, { fine, along } ) ];
/** Sheets with waves: `n` of them on each, half a wave more under the next. */
export const waved = ( look: Look, pitch = 0.076, deep = 0.018, n = 10, wear?: Wear ): Lines => ( { as: 'lines', name: 'waved sheet', thick: deep + 0.002, shows: pitch * n, most: 5.4, lap: 0.15, older: 0.12, variants: 5, member: thin( look, Array.from( { length: 8 * n + 5 }, ( _, k ): Point => [ - deep / 2 + deep / 2 * Math.cos( k * Math.PI / 4 ), k * pitch / 8 ] ), 0.012, 0.12, wear ) } );
/** Sheets with flat ribs, as they stand on new halls. */
export const ribbed = ( look: Look, pitch = 0.2, deep = 0.032, n = 5, wear?: Wear ): Lines => { const w = 0.03, t = 0.02; return { as: 'lines', name: 'ribbed sheet', thick: deep + 0.002, shows: pitch * n, most: 7.4, lap: 0.15, older: 0.06, variants: 4, member: thin( look, [ ...Array.from( { length: n }, ( _, k ) => ( [ [ 0, 0 ], [ 0, w ], [ - deep, w + t ], [ - deep, pitch - t ] ] as const ).map( ( [ a, b ] ): Point => [ a, b + k * pitch ] ) ).flat(), [ 0, pitch * n ], [ 0, pitch * n + w ] ], 0.02, 0.2, wear ) }; };
/** Pans of sheet metal from eave to ridge, folded together at a standing seam. */
export const seamed = ( look: Look, apart = 0.43, high = 0.025 ): Lines => ( { as: 'lines', name: 'seamed pan', thick: high + 0.002, shows: apart, most: 9, older: 0.08, variants: 5, member: thin( look, [ [ - high, 0.002 ], [ - high, apart - 0.006 ], [ 0, apart - 0.005 ], [ 0, apart + 0.004 ], [ - 0.008, apart + 0.004 ] ], 0.02, 0.09 ) } );

const wedge = ( look: Look, high: number, foot: number, head: number, thick: number, more = {} ): Member => [ strip( look, [ [ 0, 0 ], [ - ( head - foot ), high ], [ - ( head - foot ) - thick, high ], [ - foot - ( thick - foot ), 0 ] ], { rain: 0.3, dust: 0.3 }, 0.0008, { fine: 0.016, along: 0.02, ...more } ) ];
const MINERAL = dyed( CAST_GREY, [ 0.115, 0.11, 0.105 ] ), SLATY = dyed( CAST_GREY, [ 0.075, 0.08, 0.092 ] );
/** Felt with grit on it, cut in tabs: each row leaves a hand's breadth of the one below. */
export const shingles = ( look = MINERAL ): Lines => ( { as: 'lines', name: 'shingle', level: true, thick: 0.014, shows: 0.143, most: 0.31, bond: 0.5, older: 0.35, variants: 14, member: wedge( look, 0.2, 0.004, 0.011, 0.004 ) } );
/** Slates, or flat tiles by another colour. */
export const slates = ( look = SLATY, shows = 0.2, wide = 0.25 ): Lines => ( { as: 'lines', name: 'slate', level: true, thick: 0.02, shows, most: wide, bond: 0.5, older: 0.3, variants: 14, member: wedge( look, 1.25 * shows, 0.006, 0.015, 0.006 ) } );
/** Tiles of pressed concrete that hook into one another at their sides, each lying with its foot on the one below. */
export const interlocking = ( look: Look ): Lines => ( { as: 'lines', name: 'roof tile', thick: 0.055, shows: 0.3, most: 0.42, lap: 0.075, step: 0.024, older: 0.2, variants: 12, member: [ strip( look, [ [ - 0.03, 0 ], [ - 0.028, 0.03 ], [ - 0.004, 0.055 ], [ 0, 0.075 ], [ - 0.004, 0.095 ], [ - 0.028, 0.12 ], [ - 0.03, 0.16 ], [ - 0.028, 0.18 ], [ - 0.004, 0.205 ], [ 0, 0.225 ], [ - 0.004, 0.245 ], [ - 0.028, 0.27 ], [ - 0.03, 0.31 ], [ - 0.044, 0.31 ], [ - 0.044, 0 ] ], { rain: 0.35, dust: 0.3 }, 0.004, { fine: 0.012, along: 0.03 } ) ] } );
/** Boards that lap, painted: of wood, or of what is made to look like it. */
export const clapboards = ( look: Look, shows = 0.15 ): Lines => ( { as: 'lines', name: 'clapboard', level: true, thick: 0.026, shows, most: 3.6, older: 0.05, variants: 8, member: wedge( look, shows + 0.025, 0.01, 0.022, 0.007, { along: 0.08 } ) } );
/** Boards standing side by side, grooved into one another. */
export const upright = ( timber = planed( [ 1, 0.022, 0.12 ] ) ): Lines => ( { as: 'lines', name: 'cladding board', timber, thick: 0.022, shows: 0.123, most: 3.2 } );
/** Panels of folded metal hung on a frame, the joints open. */
export const cassettes = ( look: Look, size: readonly [ number, number ] = [ 1.2, 0.6 ] ): Panels => ( { as: 'panels', of: plateSkin( look, 'cassette', { thick: 0.022, cell: 0.04, wear: { rain: 0.25 } } ), size, joint: [ 0.014, 0.014 ], thick: 0.022, fits: true } );
/** Panels cast lying down, a storey high, round their windows. */
export const storeyPanels = ( of: Spread, wide = 3 ): Panels => ( { as: 'panels', of: { ...of, thick: 0.03 }, size: [ wide, 2.8 ], joint: [ 0.018, 0.018 ], thick: 0.03, between: true } );
/** What is seen in an open joint. */
export const DARK = plateSkin( paint( COLOURS.black ), 'behind panels', { cell: 0.1 } );

const GREY = paint( COLOURS.grey, 0.02 ), cap = ( look: Look, wide = 0.16, up = 0.03 ): Member => [ strip( look, [ [ - wide, - 0.35 * wide ], [ - 0.02, up ], [ 0.02, up ], [ wide, - 0.35 * wide ], [ wide, - 0.35 * wide - 0.002 ], [ 0.02, up - 0.002 ], [ - 0.02, up - 0.002 ], [ - wide, - 0.35 * wide - 0.002 ] ], { rain: 0.3, dust: 0.4 }, 0.002, { fine: 0.02, along: 0.1 } ) ];
/** Half round and hung before the eave. */
export const halfRound = ( look: Look, r = 0.056 ): Member => [ strip( look, [ ...Array.from( { length: 13 }, ( _, k ): Point => { const t = Math.PI * ( 1 + k / 12 ); return [ r + 0.012 + r * Math.cos( t ), - 0.03 + r * Math.sin( t ) ]; } ), ...Array.from( { length: 13 }, ( _, k ): Point => { const t = Math.PI * ( 2 - k / 12 ); return [ r + 0.012 + ( r - 0.0025 ) * Math.cos( t ), - 0.03 + ( r - 0.0025 ) * Math.sin( t ) ]; } ) ], { rain: 0.35, dust: 0.3 }, 0, { fine: 0.02, along: 0.12 } ) ];
const board = ( look: Look, deep = 0.17 ): Member => flatBar( look, - 0.022, 0, - deep, - 0.012, { rain: 0.3 } );
const WHITE = paint( COLOURS.white, 0.04, 0.5 ), SOFFIT = plateSkin( WHITE, 'soffit', { cell: 0.06 } );
export const ROOFS = {
	/** a house of boards; of brick, with slates or with tiles; an old barn's or a shed's sheet; a new hall; seams */
	shingled: { cover: shingles(), under: SOFFIT, eave: board( WHITE ), verge: board( WHITE, 0.2 ), gutter: halfRound( WHITE ), ridge: cap( MINERAL, 0.15, 0.012 ) },
	slated: { cover: slates(), under: SOFFIT, eave: board( WHITE ), verge: board( WHITE, 0.2 ), gutter: halfRound( paint( COLOURS.dark ) ), ridge: cap( dyed( CAST_GREY, [ 0.2, 0.075, 0.05 ] ), 0.13, 0.05 ) },
	tiled: { cover: interlocking( dyed( CAST_GREY, [ 0.17, 0.075, 0.05 ] ) ), under: SOFFIT, eave: board( WHITE ), verge: board( WHITE, 0.2 ), gutter: halfRound( paint( COLOURS.dark ) ), ridge: cap( dyed( CAST_GREY, [ 0.17, 0.075, 0.05 ] ), 0.13, 0.06 ) },
	waved: { cover: waved( ZINC, 0.076, 0.018, 10, { rain: 0.4, dust: 0.4, rust: 0.12 } ), ridge: cap( ZINC, 0.25, 0.02 ), verge: folded( ZINC, 0.05, 0.12, 0.004 ), gutter: memberDown( trough( ZINC, 0.14, 0.12, 0.002 ) ) },
	ribbed: { cover: ribbed( paint( [ 0.4, 0.42, 0.43 ] ) ), ridge: cap( paint( [ 0.4, 0.42, 0.43 ] ), 0.3, 0.02 ), verge: folded( paint( COLOURS.blue ), 0.06, 0.2, 0.004 ), gutter: memberDown( trough( paint( COLOURS.blue ), 0.16, 0.14, 0.002 ) ) },
	seamed: { cover: seamed( GREY ), under: SOFFIT, eave: folded( GREY, 0.04, 0.12, 0.004 ), verge: folded( GREY, 0.04, 0.14, 0.004 ), ridge: cap( GREY, 0.1, 0.03 ), gutter: halfRound( GREY ) },
} as const satisfies Record<string, PitchedKit>;
/** A channel lying on its back: a box one hangs under an eave. */
function memberDown( m: Member ): Member { return m.map( ( n ) => ( { ...n, line: n.line.map( ( [ a, b ] ): Point => [ b + 0.08, a - 0.16 ] ).reverse() } ) ); }

export const CLAD = {
	waved: waved( ZINC, 0.076, 0.018, 10, { rain: 0.5, dust: 0.2, rust: 0.14 } ), blue: ribbed( paint( COLOURS.blue, 0.01 ) ), pale: ribbed( paint( [ 0.55, 0.56, 0.55 ], 0.01 ) ), box: ribbed( paint( [ 0.32, 0.075, 0.03 ], 0.05 ), 0.278, 0.036, 4, { rain: 0.5, dust: 0.3, rust: 0.18 } ), boxtwo: ribbed( paint( [ 0.04, 0.13, 0.26 ], 0.05 ), 0.278, 0.036, 4, { rain: 0.5, dust: 0.3, rust: 0.18 } ),
	white: clapboards( paint( COLOURS.white, 0.01, 0.5 ) ), mint: clapboards( paint( COLOURS.mint, 0.03, 0.5 ) ), alloy: cassettes( ALLOY ), dark: cassettes( paint( COLOURS.dark ) ), cedar: upright(),
	panels: storeyPanels( PALE_FACE ), greypanels: storeyPanels( GREY_FACE ), whitepanels: storeyPanels( WHITE_FACE ), sandpanels: storeyPanels( RENDERS.beige ),
};
