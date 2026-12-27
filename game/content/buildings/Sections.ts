// The sections that most of what is made in a works is drawn, rolled or folded to: a frame's bar, a tube, a rolled
// beam, a channel, a folded edge, a coping, a planed length of wood.
import type { Carved, Colour, Point, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Look, type Member, type Strip, channel, oblong, rolled, strip, tube } from './Drawn.ts';
import { BARE, RUBBER, about } from './Finishes.ts';
import type { CoatedTimber } from './Laying.ts';
import { JOINER, enamelled } from './Making.ts';
import type { Wear } from './Wear.ts';

const lined = ( look: Look, wear?: Wear, round = 0.001 ) => ( ...lines: ReadonlyArray<readonly Point[]> ): Strip[] => lines.map( ( line ) => strip( look, line, wear, round ) );
/** A frame's bar: `deep` from the front backwards from `at`, `wide` in from the edge; with a rubber beside the pane. */
export const frameBar = ( look: Look, wide: number, deep: number, at = 0, glass = 0.022, wear: Wear = { dust: 0.4 } ): Member => [ ...lined( look, wear )( oblong( at - deep, at, 0, wide ) ), ...lined( RUBBER )( oblong( - glass - 0.012, - glass + 0.006, wide - 0.001, wide + 0.004 ) ) ];
/** The same between two panes, its middle on the line. */
export const lineBar = ( look: Look, wide: number, deep: number, at = 0, glass = 0.022, wear: Wear = { dust: 0.4 } ): Member => [ ...lined( look, wear )( oblong( at - deep, at, - wide / 2, wide / 2 ) ), ...lined( RUBBER )( oblong( - glass - 0.012, - glass + 0.006, - wide / 2 - 0.004, wide / 2 + 0.004 ) ) ];
export const flatBar = ( look: Look, a0: number, a1: number, b0: number, b1: number, wear?: Wear, round = 0.001 ): Member => lined( look, wear, round )( oblong( a0, a1, b0, b1 ) );
export const pipe = ( look: Look, r: number, a = 0, b = 0, wear?: Wear ): Member => [ { ...strip( look, tube( r, a, b, r > 0.03 ? 20 : r > 0.008 ? 14 : 8 ), wear, 0 ) } ];
/** Rolled steel by its height and breadth, its middle at 0. */
export const beam = ( look: Look, h: number, b: number, web = 0.007, flange = 0.011, wear: Wear = { dust: 0.3 } ): Member => lined( look, wear, 0.0015 )( rolled( h, b, web, flange ) );
export const trough = ( look: Look, h: number, b: number, thick = 0.006, wear?: Wear ): Member => lined( look, wear, 0.0015 )( channel( h, b, thick, thick * 1.3 ) );
/** A coping or a drip of folded sheet over a wall's head: `wide` of the wall, its outer face at 0, `down` in front, its fall inward. */
export const folded = ( look: Look, wide: number, down: number, over = 0.03, wear: Wear = { dust: 0.5, rain: 0.2 } ): Member => lined( look, wear, 0.001 )( [ [ over, - down ], [ over, 0.012 ], [ - wide - over, - 0.004 ], [ - wide - over, - down ], [ - wide - over + 0.002, - down ], [ - wide - over + 0.002, - 0.006 ], [ over - 0.002, 0.01 ], [ over - 0.002, - down ] ] );
/** A length of concrete or stone laid on a wall's head, with a groove for the drip under each edge. */
export const coping = ( look: Look, wide: number, high = 0.06, over = 0.05, wear: Wear = { dust: 0.6, rain: 0.5 } ): Member => lined( look, wear, 0.004 )( [ [ over, 0 ], [ over, high ], [ - wide / 2, high * 1.25 ], [ - wide - over, high ], [ - wide - over, 0 ], [ - wide - over + 0.014, 0 ], [ - wide - over + 0.018, 0.008 ], [ - wide - over + 0.026, 0.008 ], [ - wide - over + 0.03, 0 ], [ over - 0.03, 0 ], [ over - 0.026, 0.008 ], [ over - 0.018, 0.008 ], [ over - 0.014, 0 ] ] );
/** Wood for a frame, a rail or a tread: planed, painted if a colour is said. */
export const planed = ( size: Vec, c?: Colour, gone = 0.02 ): CoatedTimber => ( { ...JOINER, size, fine: [ 0.02, 0.004 ], ...c && { coat: { ...BARE, ...enamelled( about( c ), { gone, rough: 0.5 } ), face: {}, edge: 0.0025, wears: 0.05, fine: 0.006 } as Omit<Carved, 'form'> } } );
