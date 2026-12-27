// The doors and windows of medieval Europe: a church's, a castle's, a town's, a farm's.
// ( how an opening is filled: ../Openings.ts )
import type { Carved, Point, Timber } from '../../../../packages/render/making.ts';
import type { Moulding } from '../Arches.ts';
import type { CoatedTimber } from '../Laying.ts';
import type { Glazing, OpeningKit } from '../Openings.ts';
import { EUROPE_GLASS } from './Glass.ts';
import { EUROPE_METALS } from './Metals.ts';
import { EUROPE_ROOFS } from './Roofs.ts';
import { EUROPE_STONES } from './Stones.ts';
import { EUROPE_WOODS } from './Woods.ts';

type Look = Omit<Carved, 'form'>;
const { cut } = EUROPE_STONES, { quarries: _quarries, saint, saintLead } = EUROPE_GLASS, { door } = EUROPE_WOODS, { board, hinge, port, nails } = EUROPE_METALS, MOULDED: Look = { ...cut, fine: 0.0024 };
/** A stone of an order: square at the back, a roll between two hollows where one sees it, `w` broad and `d` deep. */
const rolled = ( w: number, d: number, r: number ): Moulding => ( { stone: MOULDED, long: 0.34, joint: 0.004, variants: 4, section: [ [ - d, 0 ], [ - 2.2 * r, 0 ], [ - 2 * r, 0.3 * r ], ...[ 200, 160, 120, 90, 60, 20, - 20 ].map( ( a ): Point => { const t = ( a + 45 ) * Math.PI / 180; return [ - r + r * Math.cos( Math.PI - t ) * - 1, r - r * Math.sin( Math.PI - t ) * - 1 ]; } ).filter( ( [ z, y ] ) => z <= 0.001 && y >= - 0.001 ), [ - 0.3 * r, 2 * r ], [ 0, 2.2 * r ], [ 0, w ], [ - d, w ] ] } );
const flatRoll = ( w: number, d: number, r: number ): Moulding => ( { ...rolled( w, d, r ), section: [ [ - d, 0 ], [ - 2.4 * r, 0 ], [ - 2.1 * r, 0.35 * r ], [ - 1.9 * r, 0.12 * r ], [ - 1.4 * r, - 0.02 * r ], [ - 0.8 * r, 0.12 * r ], [ - 0.3 * r, 0.6 * r ], [ - 0.12 * r, 1.2 * r ], [ - 0.3 * r, 1.8 * r ], [ - 0.5 * r, 2.05 * r ], [ - 0.02, 2.3 * r ], [ 0, 2.4 * r ], [ 0, w ], [ - d, w ] ] } );
const GLASS: Glazing = { breadth: 0.1, height: 0.141, melts: [ 'forestGlassB', 'forestGlassA', 'forestGlassB', 'forestGlassC', 'forestGlassA' ], bars: 0.42 }, DOOR: NonNullable<OpeningKit[ 'door' ]> = { board, strap: hinge.strap, ring: door.ring, ledge: door.ledge, straps: 2 };
const HOOD: Moulding = { stone: MOULDED, long: 0.4, variants: 3, section: [ [ - 0.06, 0 ], [ 0.03, 0 ], [ 0.055, 0.018 ], [ 0.07, 0.05 ], [ 0.05, 0.07 ], [ 0, 0.1 ], [ - 0.06, 0.1 ] ] };
const { form: _bed, ...LIME } = EUROPE_ROOFS.ridge.lime.bed, PANEL: Look = { ...LIME, fine: 0.01 };
const OAKEN = EUROPE_WOODS.frame.beam as CoatedTimber, BOARDS: Timber = { ...board, size: [ 1, 0.024, 0.2 ] }, LEDGE: Timber = { ...door.ledge, size: [ 1, 0.026, 0.09 ] };
export const OPENINGS = {
	door: { set: 0.16, door: DOOR },
	/** a church's doorway in three orders */
	portal: { orders: [ { of: flatRoll( 0.17, 0.24, 0.045 ), narrows: 0.16, back: 0.02 }, { of: flatRoll( 0.2, 0.24, 0.045 ), narrows: 0.19, back: 0.24 } ], hood: HOOD, set: 0.5, door: { ...DOOR, leaves: 2, straps: 3 } },
	housedoor: { frame: { wood: OAKEN, broad: 0.12, deep: 0.14 }, set: 0.08, door: DOOR },
	gate: { set: 0.5, grille: { post: port.post, shoe: port.shoe, stud: nails.round, apart: port.apart, raised: 0.62 }, door: { ...DOOR, leaves: 2, straps: 3 } },
	/** glass between bars of stone, with rings over them if there is room */
	traceried: { set: 0.28, hood: HOOD, mullion: { look: MOULDED, broad: 0.13, deep: 0.2 }, glass: GLASS },
	stained: { set: 0.3, hood: HOOD, mullion: { look: MOULDED, broad: 0.13, deep: 0.22 }, glass: { ...GLASS, picture: { of: saint, lead: saintLead } } },
	lancet: { set: 0.3, glass: GLASS },
	cross: { set: 0.18, mullion: { look: MOULDED, broad: 0.13, deep: 0.18 }, glass: GLASS },
	/** in a timber wall: a frame with leaded glass, or open between bars of oak */
	casement: { frame: { wood: OAKEN, broad: 0.09, deep: 0.12 }, set: 0.05, mullion: undefined, glass: GLASS },
	bars: { frame: { wood: OAKEN, broad: 0.09, deep: 0.13 }, set: 0.05, bars: { wood: OAKEN, thick: 0.055, apart: 0.17 } },
	/** the same glass with a leaf of boards to either side */
	shuttered: { frame: { wood: OAKEN, broad: 0.09, deep: 0.12 }, set: 0.05, glass: GLASS, shutters: { board: BOARDS, ledge: LEDGE, as: 'aside' } },
	/** where a craftsman sells what he makes: open, with a table before it */
	stall: { frame: { wood: OAKEN, broad: 0.12, deep: 0.14 }, shutters: { board: BOARDS, ledge: LEDGE, as: 'stall' } },
	/** the same in a wall of stone: an arch of two rings over a slab */
	market: { orders: [ { of: flatRoll( 0.12, 0.16, 0.032 ), narrows: 0.11, back: 0.02 }, { of: flatRoll( 0.12, 0.16, 0.032 ), narrows: 0.11, back: 0.17 } ], counter: { stone: EUROPE_STONES.ashlar, high: 0.15, out: 0.24 } },
	louvres: { set: 0.25, louvres: { board: { ...board, size: [ 1, 0.024, 0.2 ] }, apart: 0.17 } },
	/** a bell's: louvres in the lights of a traceried window */
	bellwindow: { set: 0.4, mullion: { look: MOULDED, broad: 0.13, deep: 0.2 }, louvres: { board: { ...board, size: [ 1, 0.024, 0.2 ] }, apart: 0.17 } },
	/** as wide as a bay */
	cathedralwindow: { set: 0.4, hood: HOOD, mullion: { look: MOULDED, broad: 0.2, deep: 0.36, eye: 6 }, glass: { ...GLASS, breadth: 0.14, height: 0.2, picture: { of: saint, lead: saintLead } } },
	townwindow: { set: 0.24, mullion: { look: MOULDED, broad: 0.12, deep: 0.17, arch: 'arc', rise: 0.5 }, glass: GLASS },
	townportal: { orders: [ { of: flatRoll( 0.17, 0.2, 0.045 ), narrows: 0.16, back: 0.03 }, { of: flatRoll( 0.17, 0.2, 0.045 ), narrows: 0.16, back: 0.2 } ], set: 0.4, door: { ...DOOR, leaves: 2, straps: 3 } },
	archwindow: { set: 0.28, mullion: { look: MOULDED, broad: 0.1, deep: 0.14 }, glass: GLASS },
	grated: { set: 0.12, grate: 0.16 },
	shop: { set: 0.3, door: { ...DOOR, leaves: 2, straps: 3 } },
	barndoor: { set: 0.3, door: { ...DOOR, leaves: 2, straps: 3 } },
	/** an arch before a wall and not through it, limed within */
	niche: { set: 0.16, back: { look: PANEL, thick: 0.2 } },
	arcade: { orders: [ { of: flatRoll( 0.12, 0.2, 0.035 ), narrows: 0.11, back: 0.03 } ] },
} as const satisfies Readonly<Record<string, OpeningKit>>;
