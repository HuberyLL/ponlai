// The windows, doors and glass fronts of a city, each a list for the same laying ( ../Fronts.ts ): what runs along
// the lines and what fills a cell called window, door, panel, louvre, shutter.
//
// Every list knows the same names, so a skeleton that says "window" and "door" gets sliding aluminium from one
// list and painted steel from another.
import { bones, gridded, like, parted, rectangle, skeletonsTogether as together, walledIn } from '../../../../packages/render/building.ts';
import { type Fitting, type Look, type Member, oblong, strip } from '../Drawn.ts';
import type { Behind, Filling, FrontKit, Sash } from '../Fronts.ts';
import type { Sample } from '../Laying.ts';
import { box } from '../Making.ts';
import type { Lines } from '../Skins.ts';
import { type StoreyedKit, type RoomKit, built } from '../Storeyed.ts';
import { milled } from './Glass.ts';
import { ALLOY, BRONZED, COLOURS, GREY_FACE, INOX, OLD_ALLOY, PLASTER, PVC, RENDERS, RUBBER, SCREED, STONE_GREY, ZINC, paint, plateSkin } from '../Finishes.ts';
import { beam, coping, flatBar, folded, frameBar, lineBar, planed } from '../Sections.ts';
import { BRICKED, CASTS, CLOTHS, PANES, TILED, TILE_BED } from './Looks.ts';

// ---- what is small: handles, rails, blinds

const lever: Fitting = { of: milled( { kind: 'joined', soft: 0.0012, of: [ box( [ 0.034, 0.15, 0.008 ], [ 0, 0, 0.004 ] ), box( [ 0.014, 0.014, 0.045 ], [ 0, 0.03, 0.026 ] ), box( [ 0.12, 0.018, 0.012 ], [ - 0.05, 0.03, 0.05 ] ) ] }, INOX, { fine: 0.002 } ) }, crescent: Fitting = { of: milled( { kind: 'joined', soft: 0.001, of: [ box( [ 0.016, 0.09, 0.008 ], [ 0, 0, 0.004 ] ), box( [ 0.012, 0.045, 0.014 ], [ 0, - 0.005, 0.012 ] ) ] }, ALLOY, { fine: 0.0016 } ) }, stay: Fitting = { of: milled( { kind: 'joined', soft: 0.001, of: [ box( [ 0.03, 0.03, 0.006 ], [ 0, 0, 0.003 ] ), box( [ 0.012, 0.1, 0.01 ], [ 0, - 0.04, 0.02 ] ) ] }, paint( COLOURS.dark, 0.05 ), { fine: 0.0016 } ) };
/** a bar one pulls, as high as an arm */
const pull: Fitting = { of: milled( { kind: 'joined', soft: 0.002, of: [ { form: { kind: 'limb', line: [ [ 0, - 0.35, 0.055, 0.014 ], [ 0, 0.35, 0.055, 0.014 ] ] } }, { form: { kind: 'limb', line: [ [ 0, - 0.25, 0, 0.009 ], [ 0, - 0.25, 0.055, 0.009 ] ] } }, { form: { kind: 'limb', line: [ [ 0, 0.25, 0, 0.009 ], [ 0, 0.25, 0.055, 0.009 ] ] } } ] }, INOX, { fine: 0.003 } ) };
const SLATS: Member = [ strip( paint( [ 0.6, 0.6, 0.57 ] ), [ [ - 0.012, - 0.006 ], [ 0.013, 0.007 ], [ 0.0125, 0.008 ], [ - 0.0125, - 0.005 ] ], undefined, 0, { fine: 0.012, along: 0.2 } ) ];
export const BEHIND = {
	flat: [ { share: 0.42, as: 'cloth', drawn: [ 0.35, 0.5, 0.7, 1 ], at: 0.16, look: CLOTHS.sand, fold: 0.12, deep: 0.03 }, { share: 0.2, as: 'cloth', drawn: [ 0.4, 1 ], at: 0.16, look: CLOTHS.white, fold: 0.1, deep: 0.025 }, { share: 0.1, as: 'cloth', drawn: [ 0.5, 0.8 ], at: 0.16, look: CLOTHS.blue, fold: 0.12, deep: 0.03 }, { share: 0.1, as: 'roller', drawn: [ 0.3, 0.6 ], at: 0.12, look: CLOTHS.white, bar: flatBar( ALLOY, - 0.01, 0.01, - 0.015, 0.005 ) } ],
	office: [ { share: 0.4, as: 'slats', drawn: [ 0.2, 0.35, 0.6, 1 ], at: 0.2, slat: SLATS, apart: 0.024 }, { share: 0.25, as: 'roller', drawn: [ 0.2, 0.4, 0.7 ], at: 0.18, look: CLOTHS.white, bar: flatBar( ALLOY, - 0.01, 0.01, - 0.015, 0.005 ) } ],
} as const satisfies Record<string, readonly Behind[]>;
/** A dim room behind. */
export const ROOM: RoomKit = { deep: 3.2, past: 0.35, wall: { ...PLASTER, name: 'room wall', cell: 0.12 }, floor: { ...SCREED, name: 'room floor', cell: 0.12, wear: undefined } };

// ---- the sashes and what a cell is, by the metal or the plastic of the frame

export interface Trade { look: Look; frame: number; deep: number; sash: number; glass: Sash[ 'glass' ]; handle?: Sash[ 'handle' ] }
const sashOf = ( { look, sash, deep, glass, handle }: Trade, wide = sash ): Sash => ( { frame: frameBar( look, wide, Math.min( 0.045, 0.6 * deep ), 0, 0.018 ), glass, at: 0.02, handle } );
/** What a folded panel, a set of blades and a rolling shutter are when nothing else is said. */
const lacquered = ( look: Look ) => plateSkin( look, 'front panel', { wear: { rain: 0.2 } } );
const blade = ( look: Look, wide: number ): Member => [ strip( look, [ [ - 0.004, 0.5 * wide ], [ 0, 0.5 * wide ], [ 0, 0.5 * wide - 0.006 ], [ - 0.9 * wide, - 0.5 * wide ], [ - 0.9 * wide - 0.002, - 0.5 * wide ], [ - 0.9 * wide - 0.002, - 0.5 * wide + 0.004 ] ].map( ( [ a, b ] ) => [ a + 0.45 * wide, - b ] as const ), { dust: 0.5 }, 0.0006, { fine: 0.01, along: 0.06 } ) ];
export const blades = ( look: Look, apart = 0.075 ): Filling => ( { as: 'blades', blade: blade( look, 1.15 * apart ), apart, at: 0.03, behind: { ...plateSkin( paint( COLOURS.black ), 'dark behind' ), cell: 0.08 } } );
/** The slats of a shutter: each rolled hollow, hooked into the next. */
export const slatted = ( look: Look, high = 0.075 ): Lines => ( { as: 'lines', name: 'slat', thick: 0.02, shows: high, level: true, older: 0.08, variants: 5, member: [ strip( look, [ [ - 0.012, 0 ], [ - 0.002, 0.006 ], [ 0.002, 0.2 * high ], [ 0.004, 0.5 * high ], [ 0.002, 0.8 * high ], [ - 0.006, high - 0.004 ], [ - 0.014, high ], [ - 0.016, high ], [ - 0.016, 0 ] ], { dust: 0.45, rain: 0.35, rust: 0.05 }, 0.001, { fine: 0.007, along: 0.05 } ) ] } );
export const rolling = ( look: Look, down: readonly number[] ): Filling => ( { as: 'shutter', slats: slatted( look ), at: 0.04, down, guide: flatBar( ALLOY, - 0.07, 0, 0, 0.06, { dust: 0.3 } ), bottom: flatBar( ALLOY, - 0.02, 0.012, 0, 0.09, { dust: 0.3, worn: 0.4 } ), box: { member: flatBar( look, - 0.3, 0.02, 0, 0.32, { rain: 0.3, dust: 0.4 } ), high: 0.32 } } );
const leafSkin = ( look: Look ) => ( { ...plateSkin( look, 'leaf' ), cell: 0.02 } );
/** A leaf without glass: flat, of steel or of board. */
export const flush = ( look: Look, turned: readonly number[] = [ 0 ], leaves = 1 ): Filling => ( { as: 'door', leaves, turned, in: true, sash: { frame: flatBar( look, - 0.045, 0, 0, 0.02 ), panel: leafSkin( look ), at: 0.0005, handle: { of: lever, at: 'side', high: 1 } } } );
/** Boards painted or oiled, upright side by side. */
const BOARDED: Lines = { as: 'lines', name: 'front board', timber: planed( [ 1, 0.018, 0.12 ], [ 0.23, 0.13, 0.07 ], 0.04 ), thick: 0.018, shows: 0.122, most: 3 };
/** Panels in colours of their own, whatever the frame's is. */
const coloured: Record<string, Filling> = Object.fromEntries( ( [ [ 'panelwhite', 'white' ], [ 'panelred', 'red' ], [ 'panelblue', 'blue' ], [ 'panelblack', 'black' ], [ 'panelyellow', 'yellow' ] ] as const ).map( ( [ name, c ] ) => [ name, { as: 'panel', skin: lacquered( paint( COLOURS[ c ], 0.01 ) ), at: 0.02 } ] ) );
const cellsOf = ( t: Trade, other: Look, open: readonly number[] = [ 0, 0, 0, 0.35, 0.8 ] ): Record<string, Filling> => ( {
	slide: { as: 'slide', sash: { ...sashOf( t ), handle: { of: crescent, at: 'meeting' } }, count: 2, lap: t.sash, tracks: [ 0.012, 0.012 + 0.62 * t.deep ], open }, slide3: { as: 'slide', sash: sashOf( t ), count: 3, lap: t.sash, tracks: [ 0.012, 0.012 + 0.62 * t.deep, 0.012 ], open }, hung: { as: 'slide', sash: sashOf( t ), count: 2, lap: t.sash, tracks: [ 0.012 + 0.6 * t.deep, 0.012 ], open: [ 0, 0, 0.2 ], up: true },
	casement: { as: 'sash', sash: sashOf( t ), hung: 'left', turned: [ 0, 0, 0, 0.5 ] }, casementright: { as: 'sash', sash: sashOf( t ), hung: 'right', turned: [ 0, 0, 0, 0.6 ] }, awning: { as: 'sash', sash: sashOf( t ), hung: 'head', turned: [ 0, 0, 0.35 ] }, tilt: { as: 'sash', sash: sashOf( t ), hung: 'foot', turned: [ 0, 0, 0.12 ], in: true },
	fixed: { as: 'pane', glass: t.glass!, at: 0.022 }, glassdoor: { as: 'door', leaves: 1, sash: { ...sashOf( t, 0.085 ), foot: frameBar( t.look, 0.2, 0.045, 0, 0.018 ), handle: { of: pull, at: 'side', high: 1.05 } } }, glassdoors: { as: 'door', leaves: 2, sash: { ...sashOf( t, 0.085 ), foot: frameBar( t.look, 0.2, 0.045, 0, 0.018 ), handle: { of: pull, at: 'side', high: 1.05 } } }, balcony: { as: 'slide', sash: sashOf( t, 0.06 ), count: 2, lap: 0.06, tracks: [ 0.012, 0.012 + 0.62 * t.deep ], open: [ 0, 0.4, 0.8 ] },
	door: flush( other ), doors: flush( other, [ 0 ], 2 ), panel: { as: 'panel', skin: lacquered( other ), at: 0.02 }, spandrel: { as: 'panel', skin: lacquered( other ), at: 0.02 }, louvre: blades( t.look ), shutter: rolling( ZINC, [ 1 ] ), half: rolling( ZINC, [ 0.1, 0.45, 1, 1 ] ),
	breast: { as: 'panel', skin: lacquered( other ), at: 0.02 }, boards: { as: 'panel', skin: BOARDED, at: 0.02 }, slit: { as: 'pane', glass: t.glass!, at: 0.18 }, screen: { as: 'pane', glass: { surface: 'windowpane', thick: 0.004, dust: 0.5 }, at: 0.01, bead: undefined }, light: { as: 'sash', sash: sashOf( t ), hung: 'head', turned: [ 0.1, 0.35, 0.55 ] }, doorslide: { as: 'door', leaves: 1, sash: { ...sashOf( t, 0.05 ), handle: undefined } }, gates: flush( other, [ 0 ], 2 ),
	sign: { as: 'panel', skin: lacquered( other ), at: 0 }, fascia: { as: 'panel', skin: lacquered( other ), at: 0 }, gore: { as: 'panel', skin: { ...lacquered( other ), cell: 0.06 }, at: 0 }, porthole: { as: 'port', skin: lacquered( other ), at: 0.01, share: 0.92, glass: t.glass!, ring: flatBar( t.look, - 0.05, 0.03, - 0.02, 0.05, { rain: 0.3 }, 0.008 ) },
	...coloured,
	blocks: { as: 'panel', skin: TILED.square, at: 0.01 }, open: { as: 'open' },
} );
/** A frame all round and bars between, thin from the street and deep into the wall. */
export const windowOf = ( t: Trade, other: Look, more: Partial<FrontKit> = {} ): FrontKit => ( { rim: frameBar( t.look, t.frame, t.deep, 0, 0.022 ), upright: lineBar( t.look, t.frame, t.deep, 0, 0.022 ), level: lineBar( t.look, t.frame, t.deep, 0, 0.022 ), cells: { window: cellsOf( t, other ).slide, ...cellsOf( t, other ) }, other: cellsOf( t, other ).fixed, behind: BEHIND.flat, ...more } );

export const SILVER: Trade = { look: OLD_ALLOY, frame: 0.035, deep: 0.08, sash: 0.042, glass: PANES.clear }, WHITE: Trade = { look: PVC, frame: 0.055, deep: 0.07, sash: 0.065, glass: PANES.clear, handle: { of: lever, at: 'side' } }, STEEL: Trade = { look: paint( COLOURS.dark, 0.04 ), frame: 0.028, deep: 0.045, sash: 0.028, glass: PANES.bare, handle: { of: stay, at: 'foot' } }, BRONZE: Trade = { look: BRONZED, frame: 0.05, deep: 0.09, sash: 0.05, glass: PANES.coated }, GREEN: Trade = { look: paint( COLOURS.green, 0.12 ), frame: 0.03, deep: 0.045, sash: 0.03, glass: PANES.bare, handle: { of: stay, at: 'foot' } }, WOODEN: Trade = { look: paint( COLOURS.white, 0, 0.5 ), frame: 0.045, deep: 0.09, sash: 0.05, glass: PANES.bare };
const flashing = folded( ALLOY, 0.02, 0.03, 0.05 ), ledge: Member = [ strip( STONE_GREY, [ [ - 0.12, 0 ], [ - 0.12, - 0.06 ], [ 0.05, - 0.06 ], [ 0.05, - 0.012 ], [ - 0.02, 0 ] ], { rain: 0.5, dust: 0.4 }, 0.004 ) ];
/** Panes held from outside by a cap screwed down on them, the bearing bar behind. */
const capped = ( look: Look, wide: number, proud: number, deep: number ): Member => [ strip( look, oblong( 0.004, proud, - wide / 2, wide / 2 ), { dust: 0.3, rain: 0.2 } ), strip( RUBBER, oblong( - 0.03, 0.005, - wide / 2 - 0.004, wide / 2 + 0.004 ) ), strip( ALLOY, oblong( - deep, - 0.03, - wide / 2, wide / 2 ) ) ];
const shadowed = plateSkin( paint( [ 0.05, 0.055, 0.06 ] ), 'behind glass' );
export const curtain = ( look: Look, wide: number, proud: number, glass: Sash[ 'glass' ], more: Partial<FrontKit> = {} ): FrontKit => ( {
	upright: capped( look, wide, proud, 0.15 ), level: capped( look, wide, 0.8 * proud, 0.12 ), most: 3.6, behind: BEHIND.office,
	cells: { ...cellsOf( { ...BRONZE, look }, paint( COLOURS.dark ) ), window: { as: 'pane', glass: glass!, at: 0.004 }, spandrel: { as: 'panel', skin: shadowed, at: 0.06, bead: undefined }, awning: { as: 'sash', hung: 'head', turned: [ 0, 0, 0, 0.12 ], sash: { frame: frameBar( look, 0.05, 0.05, 0.012, 0.01 ), glass, at: 0.012 } } }, other: { as: 'pane', glass: glass!, at: 0.004 }, ...more,
} );
export const WINDOWS = {
	/** aluminium that slides, new and old; plastic that swings; painted steel; painted wood */
	sliding: windowOf( SILVER, paint( COLOURS.grey ), { sill: { member: flashing } } ), bronze: windowOf( { ...SILVER, look: BRONZED }, paint( COLOURS.brown ), { sill: { member: folded( BRONZED, 0.02, 0.03, 0.05 ) } } ),
	plastic: windowOf( WHITE, paint( COLOURS.white ), { sill: { member: flashing }, cells: { ...cellsOf( WHITE, paint( COLOURS.white ) ), window: cellsOf( WHITE, paint( COLOURS.white ) ).tilt } } ), steel: windowOf( STEEL, paint( COLOURS.dark ), { behind: undefined, sill: { member: ledge }, cells: { ...cellsOf( STEEL, paint( COLOURS.dark ) ), window: cellsOf( STEEL, paint( COLOURS.dark ) ).fixed } } ), green: windowOf( GREEN, paint( COLOURS.green, 0.08 ), { sill: { member: ledge }, cells: { ...cellsOf( GREEN, paint( COLOURS.green, 0.08 ) ), window: cellsOf( GREEN, paint( COLOURS.green, 0.08 ) ).casement } } ),
	wooden: windowOf( WOODEN, paint( COLOURS.teal ), { sill: { member: [ strip( WOODEN.look, [ [ - 0.1, 0 ], [ - 0.1, - 0.045 ], [ 0.04, - 0.045 ], [ 0.04, - 0.015 ] ], { rain: 0.3, dust: 0.3 }, 0.003 ) ], past: 0.08 }, around: { member: flatBar( WOODEN.look, - 0.02, 0.006, 0, 0.1, { rain: 0.2 } ), out: 0.1 }, cells: { ...cellsOf( WOODEN, paint( COLOURS.teal ) ), window: { as: 'slide', count: 2, lap: 0.05, tracks: [ 0.05, 0.012 ], up: true, open: [ 0, 0, 0.3 ], sash: { ...sashOf( WOODEN ), bars: { member: flatBar( WOODEN.look, - 0.03, - 0.004, - 0.011, 0.011 ), across: 3, up: 2 } } } } } ),
	/** curtain walls: silver caps, dark ones with deep fins, panes with nothing before them, bronze with beams set on them */
	caps: curtain( ALLOY, 0.05, 0.02, PANES.coated ), fins: curtain( paint( COLOURS.dark ), 0.05, 0.02, PANES.coated, { upright: capped( paint( COLOURS.dark ), 0.05, 0.16, 0.15 ) } ), flush: curtain( ALLOY, 0.05, 0.02, PANES.coated, { upright: [ strip( RUBBER, oblong( - 0.03, - 0.004, - 0.008, 0.008 ) ), strip( ALLOY, oblong( - 0.15, - 0.03, - 0.03, 0.03 ) ) ], level: [ strip( RUBBER, oblong( - 0.03, - 0.004, - 0.008, 0.008 ) ), strip( ALLOY, oblong( - 0.12, - 0.03, - 0.03, 0.03 ) ) ] } ),
	beams: curtain( BRONZED, 0.07, 0.012, { ...PANES.coated, surface: 'coatedGlass' }, { upright: [ ...beam( BRONZED, 0.076, 0.15, 0.006, 0.009 ).map( ( n ) => ( { ...n, line: n.line.map( ( [ a, b ] ) => [ b + 0.08, a ] as const ).map( ( [ a, b ] ) => [ a, b ] as const ) } ) ), strip( BRONZED, oblong( - 0.12, 0.004, - 0.05, 0.05 ) ) ], cells: { ...cellsOf( BRONZE, BRONZED ), window: { as: 'pane', glass: PANES.coated, at: 0.03 }, spandrel: { as: 'panel', skin: plateSkin( BRONZED, 'front panel' ), at: 0.03 } } } ),
	/** a shop: tall panes in a slim frame, glass doors, shutters that come down before all of it */
	shop: { rim: frameBar( ALLOY, 0.05, 0.1 ), upright: lineBar( ALLOY, 0.05, 0.1 ), level: lineBar( ALLOY, 0.05, 0.1 ), cells: { ...cellsOf( { ...SILVER, look: ALLOY, glass: PANES.safe }, paint( COLOURS.dark ) ), window: { as: 'pane', glass: PANES.safe, at: 0.03 }, panel: { as: 'panel', skin: lacquered( paint( COLOURS.white ) ), at: 0.01 }, halfshut: rolling( ZINC, [ 0.45 ] ), half: rolling( ZINC, [ 0.1, 0.45, 1, 1 ] ) }, other: { as: 'pane', glass: PANES.safe, at: 0.03 } },
	/** a store's or a garage's: steel all over */
	gates: { rim: flatBar( paint( COLOURS.grey, 0.03 ), - 0.1, 0.004, 0, 0.06, { rust: 0.15 } ), upright: flatBar( paint( COLOURS.grey, 0.03 ), - 0.1, 0.004, - 0.03, 0.03, { rust: 0.15 } ), cells: { ...cellsOf( STEEL, paint( COLOURS.blue, 0.04 ) ), window: { as: 'pane', glass: PANES.wired, at: 0.03 } }, other: flush( paint( COLOURS.blue, 0.04 ) ) },
} as const satisfies Record<string, FrontKit>;

export const CITY_FRONTS = {
	/** four walls to try a window in */
	tiled: { walls: { other: { front: TILED.white, bed: TILE_BED, back: PLASTER } }, fronts: { other: WINDOWS.sliding }, rooms: { other: ROOM } } as StoreyedKit,
	swinging: { walls: { other: { front: RENDERS.pink, back: PLASTER } }, fronts: { other: WINDOWS.plastic }, rooms: { other: ROOM } } as StoreyedKit,
	factory: { walls: { other: { masonry: BRICKED.red, back: PLASTER } }, fronts: { other: WINDOWS.steel }, rooms: { other: ROOM } } as StoreyedKit,
	tower: { fronts: { other: WINDOWS.caps }, rooms: { other: { ...ROOM, past: - 0.05, under: 0, over: 0, open: true } }, floors: { other: { slab: { look: STONE_GREY }, under: PLASTER } } } as StoreyedKit,
	shop: { walls: { other: { front: CASTS.dark, bed: GREY_FACE, back: PLASTER, coping: coping( STONE_GREY, 0.3 ) } }, fronts: { other: WINDOWS.shop }, rooms: { other: ROOM } } as StoreyedKit,
};
export const CITY_FRONT_SAMPLES: Readonly<Record<string, Sample<typeof CITY_FRONTS>>> = {
	// two bays of tiled wall round a corner, a window in each
	tiledwindows: ( build, { tiled }, seed ) => built( build, { age: 0.4, damp: 0.05, coarse: 1.8 }, seed, walledIn( [ [ - 1.9, 0 ], [ 1.3, 0 ], [ 1.3, - 1.6 ], [ - 1.9, - 1.6 ] ], 0, 2.6, 0.24, { none: [ 2 ], open: [ [ { at: 1.5, wide: 1.8, foot: 0.9, head: 2.3, across: [ 1, 2 ], as: [ [ 'panel', 'slide' ], [ 'fixed', 'fixed' ] ], up: [ 1, 0.4 ], back: 0.08 } ], [ { at: 0.75, wide: 0.6, foot: 1.3, head: 2.2, as: 'awning' } ] ] } ), tiled ),
	swingwindows: ( build, { swinging }, seed ) => built( build, { age: 0.4, damp: 0.05, coarse: 1.8 }, seed, walledIn( [ [ - 1.9, 0 ], [ 1.9, 0 ], [ 1.9, - 1.2 ], [ - 1.9, - 1.2 ] ], 0, 2.7, 0.3, { none: [ 2 ], open: [ [ { at: 1.05, wide: 1.2, foot: 0.85, head: 2.25, across: [ 1, 1 ], as: [ [ 'casement', 'casementright' ] ], back: 0.12 }, { at: 2.75, wide: 0.95, foot: 0.02, head: 2.25, as: 'glassdoor', back: 0.12 } ] ] } ), swinging ),
	factorywindow: ( build, { factory }, seed ) => built( build, { age: 0.6, damp: 0.1, coarse: 1.8 }, seed, walledIn( [ [ - 1.9, 0 ], [ 1.9, 0 ], [ 1.9, - 1.2 ], [ - 1.9, - 1.2 ] ], 0, 3, 0.215, { none: [ 2 ], open: [ [ { at: 1.9, wide: 2.4, foot: 0.9, head: 2.6, ring: 0.15, rests: 0.15, across: like( 5, 1 ), up: like( 4, 1 ), as: [ [ 'fixed' ], [ 'fixed', 'awning', '=', 'fixed', 'fixed' ], [ 'fixed', '^', '=', 'fixed', 'fixed' ], [ 'fixed' ] ], back: 0.1 } ] ] } ), factory ),
	// two storeys of a tower, its corner
	curtainfront: ( build, { tower }, seed ) => {

		const up = [ 0, 0.9, 1.3, 3.2, 3.6, 4.5, 4.9, 6.8, 7.2 ], names = [ 'spandrel', '^', 'window', 'awning' ], as = ( i: number, j: number ) => names[ j % 4 === 3 ? i % 3 === 1 ? 3 : 2 : j % 4 ], floor = ( top: number ) => ( { as: 'floor' as const, corners: rectangle( 5.6, 3.6 ).map( ( [ x, z ] ) => [ x - 0.25, z - 2.1 ] as [ number, number ] ), holes: [], top, thick: 0.4, way: [ 1, 0, 0 ] as [ number, number, number ] } );
		built( build, { age: 0.3, damp: 0.04, coarse: 2 }, seed, bones( { floors: [ floor( 0.6 ), floor( 4.2 ), floor( 7.2 ) ], fronts: [ gridded( [ - 3, 0, 0 ], [ 3, 0, 0 ], [ 0, 0, 1 ], parted( 6, 1.5 ), up, as ), gridded( [ 3, 0, 0 ], [ 3, 0, - 3 ], [ 1, 0, 0 ], parted( 3, 1.5 ), up, as ) ] } ), tower );

	},
	cityshop: ( build, { shop }, seed ) => built( build, { age: 0.3, damp: 0.05, coarse: 1.8 }, seed, together( walledIn( [ [ - 2.6, 0 ], [ 2.6, 0 ], [ 2.6, - 1 ], [ - 2.6, - 1 ] ], 0, 3.6, 0.3, { none: [ 2 ], open: [ [ { at: 1.8, wide: 2.9, foot: 0.02, head: 3, across: [ 1.5, 1 ], up: [ 0.35, 1.85, 0.6 ], as: [ [ 'panel', 'glassdoor' ], [ 'window', '^' ], [ 'window', 'window' ] ], back: 0.1 }, { at: 4.3, wide: 1.4, foot: 0.02, head: 3, as: 'halfshut', back: 0.08 } ] ] } ) ), shop ),
};
