// What buildings of Europe from 1500 to 1900 are made of: one list for each way of building. The stone ones take what
// Rome's lists say of a quarry ( the orders, their mouldings, floors ) and add the walls, windows and roofs of this
// age; the iron ones share one stock of rolled bars, glass and painted castings.
//
// A window here is a dressing and what stands in it ( ../Windows.ts ), both by name, so a list says "gabled, sashes of
// six panes" and that fits whatever opening a skeleton cuts.
import type { Placed, Point } from '../../../../packages/render/making.ts';
import { DRESSINGS, type Dressing, ORDERS, type Member as RunMember } from '../../../../packages/render/building.ts';
import { type Look, oblong, strip } from '../Drawn.ts';
import type { FloorKit } from '../Floors.ts';
import type { Filling, FrontKit } from '../Fronts.ts';
import type { LedKit } from '../Led.ts';
import type { Masonry } from '../Masonry.ts';
import { MOULDINGS, moulding, pedestal } from '../Mouldings.ts';
import { type OrderKit, type PieceKit, type Stone, inOrder } from '../Orders.ts';
import { cartouche, chimneyPot, figure, garland, greatScroll, hangingScroll, piece, shell, snail, urn, winding } from '../Ornament.ts';
import type { PitchedKit } from '../Pitched.ts';
import { BALUSTER, type Balustrade, CASTINGS, type CastRail } from '../Railings.ts';
import type { IronKit, PlateKit } from '../Riveted.ts';
import type { Skin } from '../Skins.ts';
import type { Cladding } from '../Walled.ts';
import type { Dressings, Paned } from '../Windows.ts';
import { seamed, slates } from '../Sheets.ts';
import { ROOFS } from '../city/Covers.ts';
import { CAST_GREY, COLOURS, PLASTER, ZINC, dyed, paint, plateSkin, spread } from '../Finishes.ts';
import { flatBar, planed } from '../Sections.ts';
import { BRICKED, CLOTHS, PANES } from '../city/Looks.ts';
import type { By } from '../Named.ts';
import type { RoofKit } from '../Coverings.ts';
import { boxLight, lampLight } from '../Finishes.ts';
import { lettered } from '../others/Letters.ts';
import { WHITE_COTTON, woven } from '../others/Stuffs.ts';
import { built } from '../rome/Lists.ts';
import { slabs } from '../rome/Floors.ts';
import { ROME_ROOFS } from '../rome/Roofs.ts';
import { ROME_STONES } from '../rome/Stones.ts';
import type { Kit1500 } from './Building.ts';
import { DUSK, HUES_1500, IRONS, OLD_PANE, QUARRIES_1500, RUSTICATED, plastered, poured, rusticated } from './Stones.ts';

const { brown, pale, white, honey, travertine, buff } = QUARRIES_1500;

// ---- what stands in an opening
const WHITE = paint( [ 0.68, 0.67, 0.62 ], 0.03 ), SNOW = paint( [ 0.8, 0.79, 0.76 ], 0.02 ), OAKEN = paint( [ 0.115, 0.068, 0.036 ], 0 ), GREEN = paint( [ 0.045, 0.1, 0.07 ], 0.02 ), DARK = paint( [ 0.05, 0.045, 0.04 ], 0.02 );
const room = { at: 0.34, of: DUSK }, LINEN = { of: spread( 'linen', CLOTHS.white, 0.004, { cell: 0.08 } ), share: 0.24 };
const paned = ( look: Look, panes: Paned[ 'panes' ], more: Partial<Paned> = {} ): Paned => ( { as: 'paned', look, stile: [ 0.075, 0.06 ], bar: [ 0.028, 0.035 ], panes, glass: OLD_PANE, set: 0.24, parts: 'leaves', behind: room, ...more } );
/** Sashes that slide, by how many panes the window has: a box round them and hardly any stile. */
const sash = ( panes: Paned[ 'panes' ], look = WHITE, more: Partial<Paned> = {} ): Paned => paned( look, panes, { parts: 'halves', stile: [ 0.06, 0.05 ], bar: [ 0.022, 0.03 ], set: 0.12, ...more } );
/** Leaves of a door in fields. */
const leaves = ( look: Look, more: Partial<Paned> = {} ): Paned => paned( look, [ 2, 1 ], { stile: [ 0.12, 0.07 ], kicks: 0.999, ...more } );
const dressing = ( of: Dressing, stone: Stone, fill?: Dressings[ 'fill' ], more: Partial<Dressings> = {} ): Dressings => ( { as: 'dressed', of, stone, fill, ...more } );

// ---- roofs
const SLATE = dyed( CAST_GREY, [ 0.085, 0.09, 0.105 ] ), WELSH = dyed( CAST_GREY, [ 0.105, 0.1, 0.115 ] ), under = ROOFS.slated.under;
const skinned = ( kit: PitchedKit ): RoofKit => ( { cover: { as: 'skin', kit } } ), leadRoll = ( look: Look ) => [ strip( look, [ [ - 0.2, 0.004 ], [ - 0.05, 0.03 ], [ - 0.035, 0.07 ], [ 0, 0.09 ], [ 0.035, 0.07 ], [ 0.05, 0.03 ], [ 0.2, 0.004 ], [ 0, 0.02 ] ], { rain: 0.3 }, 0.004 ) ];
const SLATED = skinned( { cover: slates( SLATE, 0.19, 0.24 ), under, ridge: leadRoll( IRONS.lead ), hip: leadRoll( IRONS.lead ) } ), WELSHED = skinned( { cover: slates( WELSH, 0.21, 0.27 ), under, ridge: ROOFS.slated.ridge } ), ZINCED = skinned( { cover: seamed( ZINC, 0.6 ), under, ridge: leadRoll( ZINC ), hip: leadRoll( ZINC ) } ), CLAY = skinned( ROME_ROOFS.plain ), COPPERED = skinned( { cover: seamed( IRONS.verdigris, 0.55 ), under, ridge: leadRoll( IRONS.verdigris ), hip: leadRoll( IRONS.verdigris ) } );
const domed = ( look: Look, more: Partial<PlateKit> = {} ): PlateKit => ( { look, wear: { rain: 0.35 }, thick: 0.004, lap: 0.03, fine: 0.08, ...more } );
const VESSELS: By<PlateKit> = { other: domed( IRONS.tarred, { thick: 0.012, lap: 0.07, rivets: { head: 0.04, apart: 0.1, rows: 1 } } ), dome: domed( IRONS.lead ), 'slate dome': domed( SLATE, { thick: 0.012, lap: 0.05 } ), copper: domed( IRONS.verdigris ) };

// ---- ornament and what stands about
const gilt = poured( [ 0.72, 0.5, 0.15 ], 0, 0.012 ), black = poured( COLOURS.black );
// ( a line of a few places has corners at them; one of more is the curve through all of them )
const up = ( line: Point[], at: Placed[ 'at' ] = [ 0, 0, 0 ] ): Placed => ( { form: { kind: 'turned', line, straight: line.length < 6 }, at, turn: [ 0, 0, Math.PI / 2 ] } ), facing = ( line: Point[], at: Placed[ 'at' ] = [ 0, 0, 0 ], hollow = false ): Placed => ( { form: { kind: 'turned', straight: true, line, hollow }, at, turn: [ 0, - Math.PI / 2, 0 ] } ), bar = ( size: [ number, number, number ], at: [ number, number, number ], turn?: [ number, number, number ] ): Placed => ( { form: { kind: 'box', size }, at, turn } );
/** A cross of iron, or a ball under one. */
const CROSS = piece( black, [ bar( [ 0.12, 2.1, 0.1 ], [ 0, 1.05, 0 ] ), bar( [ 1.1, 0.12, 0.1 ], [ 0, 1.4, 0 ] ) ] ), BALLED = piece( gilt, [ up( [ [ - 0.2, 0 ], [ - 0.2, 0.12 ], [ 0.2, 0.06 ], [ 0.24, 0 ] ] ), { form: { kind: 'ball', size: [ 0.66, 0.66, 0.66 ] }, at: [ 0, 0.52, 0 ] }, bar( [ 0.08, 1.3, 0.08 ], [ 0, 1.45, 0 ] ), bar( [ 0.62, 0.08, 0.08 ], [ 0, 1.62, 0 ] ) ] ), FINIAL = piece( black, [ up( [ [ 0, 0 ], [ 0, 0.16 ], [ 0.12, 0.13 ], [ 0.2, 0.06 ], [ 0.42, 0.12 ], [ 0.56, 0.1 ], [ 0.66, 0.04 ], [ 1.3, 0.022 ], [ 1.34, 0 ] ] ) ] );
/** The face of a clock, 1.3 wide, with twelve marks and two hands, in a ring; a clock is all three. */
const clockFace = ( ground: Stone, ink: Stone, rim: Stone ): Record<string, PieceKit> => ( {
	'clock face': piece( ground, [ facing( [ [ - 0.06, 0 ], [ - 0.06, 0.6 ], [ 0, 0.6 ], [ 0, 0 ] ] ) ], { soft: 0.001 } ),
	'clock marks': piece( { ...ink, fine: 0.006 }, [ ...Array.from( { length: 12 }, ( _, k ): Placed => { const a = k * Math.PI / 6; return bar( [ k % 3 ? 0.026 : 0.05, 0.13, 0.016 ], [ 0.48 * Math.sin( a ), 0.48 * Math.cos( a ), 0.006 ], [ 0, 0, - a ] ); } ), bar( [ 0.046, 0.34, 0.016 ], [ 0.1, 0.1, 0.022 ], [ 0, 0, - Math.PI / 4 ] ), bar( [ 0.03, 0.5, 0.016 ], [ - 0.04, 0.22, 0.036 ], [ 0, 0, 0.18 ] ), facing( [ [ 0, 0 ], [ 0, 0.045 ], [ 0.05, 0.03 ], [ 0.055, 0 ] ] ) ], { soft: 0.001 } ),
	'clock rim': piece( rim, [ facing( [ [ - 0.06, 0.585 ], [ - 0.06, 0.67 ], [ 0.03, 0.67 ], [ 0.055, 0.64 ], [ 0.055, 0.61 ], [ 0.02, 0.585 ] ], undefined, true ) ], { soft: 0.002 } ),
} );
/** The lantern of a gas lamp, broader above than below: its iron, its four panes, the small flame in it. */
const lantern = ( y: number, z = 0, k = 1 ): Placed[] => [ ...[ 0, 1, 2, 3 ].map( ( q ): Placed => { const a = q * Math.PI / 2 + Math.PI / 4; return { form: { kind: 'limb', line: [ [ 0.13 * k * Math.cos( a ), y, z + 0.13 * k * Math.sin( a ), 0.011 ], [ 0.21 * k * Math.cos( a ), y + 0.42 * k, z + 0.21 * k * Math.sin( a ), 0.011 ] ] } }; } ), bar( [ 0.2 * k, 0.03, 0.2 * k ], [ 0, y, z ] ), bar( [ 0.33 * k, 0.03, 0.33 * k ], [ 0, y + 0.43 * k, z ] ), { form: { kind: 'turned', line: [ [ 0, 0.22 * k ], [ 0.12 * k, 0.11 * k ], [ 0.14 * k, 0.05 * k ], [ 0.22 * k, 0.055 * k ], [ 0.28 * k, 0.015 ], [ 0.36 * k, 0 ] ] }, at: [ 0, y + 0.44 * k, z ], turn: [ 0, 0, Math.PI / 2 ] }, { form: { kind: 'limb', line: [ [ 0, y, z, 0.01 ], [ 0, y + 0.13 * k, z, 0.008 ] ] } } ];
const lanternPanes = ( y: number, z = 0, k = 1 ): PieceKit => { const lean = Math.atan( 0.0566 / 0.42 ), m = 0.118 * k; return piece( PANE_STONE, [ { form: { kind: 'joined', of: [ bar( [ 0.5 * k, 0.4 * k, 0.5 * k ], [ 0, y + 0.215 * k, z ] ), ...[ 0, 1, 2, 3 ].map( ( q ): Placed => { const a = q * Math.PI / 2, c = Math.cos( lean ) / 2; return { form: { kind: 'box', size: [ 1, 1, 1 ] }, at: [ ( m + c ) * Math.sin( a ), y + 0.215 * k - Math.sin( lean ) / 2, z + ( m + c ) * Math.cos( a ) ], turn: [ lean, a, 0 ], less: true, soft: 0.001 }; } ) ] } } ], { soft: 0 } ); }, flame = ( y: number, z = 0, k = 1 ): PieceKit => piece( GASLIGHT, [ { form: { kind: 'ball', size: [ 0.05 * k, 0.1 * k, 0.05 * k ] }, at: [ 0, y + 0.18 * k, z ] } ] );
const PANE_STONE: Stone = { ...poured( [ 0.8, 0.8, 0.78 ], 0, 0.012 ), surface: OLD_PANE.surface }, GASLIGHT: Stone = { ...poured( [ 1, 0.72, 0.36 ], 0, 0.005 ), ...lampLight( [ 1, 0.66, 0.3 ] ) }, MILK: Stone = { ...poured( [ 0.8, 0.78, 0.72 ], 0, 0.02 ), ...boxLight( [ 0.5, 0.45, 0.36 ] ) };
const LAMPS: Record<string, PieceKit> = {
	/** a lamp for gas on its own post, its foot at 0: a fluted foot, a stem, a bar for the ladder */
	'lamp post': piece( poured( [ 0.03, 0.05, 0.045 ], 0.02, 0.008 ), [ up( [ [ 0, 0 ], [ 0, 0.2 ], [ 0.12, 0.2 ], [ 0.16, 0.13 ], [ 0.7, 0.1 ], [ 0.76, 0.13 ], [ 0.82, 0.075 ], [ 2.5, 0.048 ], [ 2.54, 0.075 ], [ 2.58, 0.048 ], [ 2.95, 0.04 ], [ 3, 0.085 ], [ 3.04, 0.03 ], [ 3.05, 0 ] ] ), bar( [ 0.62, 0.028, 0.028 ], [ 0, 2.62, 0 ] ), ...lantern( 3.05 ) ], { soft: 0.004 } ), 'lamp panes': lanternPanes( 3.05 ), 'lamp flame': flame( 3.05 ),
	/** the same on an arm out of a wall */
	'wall arm': piece( poured( COLOURS.black, 0.02, 0.008 ), [ { form: { kind: 'limb', line: [ [ 0, 0, 0, 0.018 ], [ 0, 0.1, 0.16, 0.016 ], [ 0, 0.02, 0.36, 0.014 ], [ 0, - 0.06, 0.42, 0.012 ] ] } }, ...lantern( - 0.58, 0.42, 0.85 ) ], { soft: 0.004 } ), 'wall panes': lanternPanes( - 0.58, 0.42, 0.85 ), 'wall flame': flame( - 0.58, 0.42, 0.85 ),
	/** a long curled arm, and the globe of milk glass that hangs from it */
	'globe arm': piece( poured( COLOURS.black, 0.02, 0.008 ), [ { form: { kind: 'limb', line: [ [ 0, 0, 0, 0.02 ], [ 0, 0.16, 0.3, 0.018 ], [ 0, 0.2, 0.7, 0.016 ], [ 0, 0.12, 1.02, 0.014 ], [ 0, - 0.06, 1.06, 0.014 ] ] } }, { form: { kind: 'limb', line: winding( 0.17, 1.4, 1, 0.013 ).map( ( [ a, b, , w ] ) => [ 0, b - 0.06, a + 0.36, w ] as const ) } }, { form: { kind: 'limb', line: winding( 0.12, 1.3, - 1, 0.011 ).map( ( [ a, b, , w ] ) => [ 0, b + 0.02, a + 0.72, w ] as const ) } }, { form: { kind: 'turned', line: [ [ 0, 0.03 ], [ 0.03, 0.11 ], [ 0.07, 0.08 ], [ 0.1, 0 ] ] }, at: [ 0, - 0.12, 1.06 ], turn: [ 0, 0, Math.PI / 2 ] } ], { soft: 0.004 } ), 'globe glass': piece( MILK, [ { form: { kind: 'ball', size: [ 0.34, 0.4, 0.34 ] }, at: [ 0, - 0.31, 1.06 ] } ] ),
};
const CLOCK = [ 'clock face', 'clock marks', 'clock rim' ], SEVERAL: Kit1500[ 'several' ] = { clock: CLOCK, 'station clock': CLOCK, 'gas lamp': [ 'lamp post', 'lamp panes', 'lamp flame' ], 'platform lamp': [ 'lamp post', 'lamp panes', 'lamp flame' ], 'wall lamp': [ 'wall arm', 'wall panes', 'wall flame' ], 'globe lamp': [ 'globe arm', 'globe glass' ] };
/** The square head a tall iron column has where girders meet on it. */
const CAP = ( k: number ): PieceKit => piece( poured( COLOURS.black, 0.04 ), [ bar( [ 0.86 * k, 0.94, 0.86 * k ], [ 0, 0.47, 0 ] ), bar( [ 1.06 * k, 0.09, 1.06 * k ], [ 0, 0.05, 0 ] ), bar( [ 1.1 * k, 0.1, 1.1 * k ], [ 0, 0.93, 0 ] ), bar( [ 1.4 * k, 0.12, 1.4 * k ], [ 0, 1.04, 0 ] ) ] );
/** What a stone's ornament is, whatever the stone. */
const ornament = ( stone: Stone ): Record<string, PieceKit> => { const cut = { ...stone, fine: 0.02 }, fine = { ...stone, fine: 0.007 }; return { shield: cartouche( fine, 1.7, 2.1 ), 'great shield': cartouche( fine, 3, 3.2 ), figure: figure( fine, 1.95 ), 'roof urn': urn( cut, 1.7 ), 'front urn': urn( cut, 2.6 ), garland: garland( { ...stone, fine: 0.012 }, 1.5 ), 'shell head': shell( { ...stone, fine: 0.012 }, 0.62 ), 'long balcony bracket': hangingScroll( stone, 0.26, 0.62, 0.68 ), 'balcony bracket': hangingScroll( stone, 0.2, 0.42, 0.5 ), 'left scroll': greatScroll( cut, 6.4, 9.6, 1.5, - 1 ), 'right scroll': greatScroll( cut, 6.4, 9.6, 1.5, 1 ), 'corner scroll': greatScroll( cut, 2.5, 3.9, 1.1, 1 ), cross: CROSS, 'ball and cross': BALLED, finial: FINIAL, ...LAMPS, 'chimney pot': chimneyPot( { ...stone, ...POT }, 0.6 ) }; };
const POT: Partial<Stone> = { surface: 'clay', skin: { ...ROME_STONES.travertine.cut.skin, beds: [ [ 0.36, 0.17, 0.095 ], [ 0.31, 0.14, 0.08 ], [ 0.42, 0.21, 0.12 ] ] }, fine: 0.014 };
const BALUSTERS = ( stone: Stone ): Balustrade => ( { as: 'balusters', stone: { ...stone, fine: 0.01 }, line: BALUSTER, apart: 0.36, sill: [ 0.14, 0.3 ], rail: [ 0.14, 0.32 ], pier: { wide: 0.42, every: 3.2 } } );
const cast = ( panel: CastRail[ 'panel' ], more: Partial<CastRail> = {}, look: Look = IRONS.black ): CastRail => ( { as: 'cast', look, panel, rail: [ 0.035, 0.055 ], foot: 0.09, posts: { every: 2.2, thick: 0.03 }, ...more } );
const RAILINGS = { area: cast( CASTINGS.spears, { posts: { every: 2, thick: 0.034, spear: true, head: 0.16 } } ), scrolls: cast( CASTINGS.scrolls ), loops: cast( CASTINGS.loops ), bars: cast( CASTINGS.bars ) };
const slabbed = ( stone: Stone ): FloorKit => ( { slab: { look: stone } } );

/** What every list of stone or plaster has: the orders of a quarry, its ornament, its floors. */
const classical = ( quarry: typeof white, more: Partial<Kit1500>, own?: Stone ): Kit1500 => {

	const stone = own ?? quarry.cut, kit = built( own ? { ...quarry, cut: own } : quarry, { plainColumns: true } );
	return { ...kit, several: SEVERAL, ...more, walls: { ...kit.walls, ...more.walls }, openings: { other: null, bare: null, ...more.openings }, posts: { ...kit.posts, ...more.posts }, bars: { ...kit.bars, ...IRON_BARS( IRONS.black ), ...more.bars } as Kit1500[ 'bars' ], floors: { ...kit.floors, 'stack top': slabbed( stone ), balcony: slabbed( stone ), 'long balcony': slabbed( stone ), 'window balcony': slabbed( stone ), coping: slabbed( stone ), 'step stone': slabbed( stone ), ...more.floors } as Kit1500[ 'floors' ], bands: { ...kit.bands, 'plain string': moulding( PLAIN_STRING, stone ), ...more.bands }, corbels: { ...kit.corbels, ...ornament( stone ), ...clockFace( poured( [ 0.72, 0.7, 0.64 ], 0 ), black, gilt ), ...more.corbels }, vessels: { ...VESSELS, ...more.vessels }, rails: { other: RAILINGS.bars, ...more.rails } } as Kit1500;

};
/** A flat strip across a front; the crown of a whole palace, that stands out as far as it is high, with room under its slab for the blocks that carry it. */
const PLAIN_STRING: readonly RunMember[] = [ [ 'fillet', 0.15, 0.03 ] ], GREAT_CORNICE: readonly RunMember[] = [ [ 'reversa', 0.14, 0.1 ], [ 'fillet', 0.36, 0.08 ], [ 'fillet', 0.05, 0.2 ], [ 'fillet', 0.2, 0.22 ], [ 'fillet', 0.05, 0.36 ], [ 'ovolo', 0.26, 0.58 ], [ 'fillet', 0.58, 0.6 ], [ 'fillet', 0.34, 2 ], [ 'cyma', 0.26, 2.2 ], [ 'fillet', 0.06, 2.22 ] ];

// ---- iron
const flat = ( look: Look ): IronKit => ( { as: 'flat', look, wear: { rust: 0.08, rain: 0.2 } } ), angle = ( look: Look ): IronKit => ( { as: 'angle', look, leaf: 0.14, wear: { rust: 0.1, rain: 0.2 } } ), girder = ( look: Look, rivets = true ): IronKit => ( { as: 'beam', look, leaf: 0.07, wear: { rust: 0.1, rain: 0.2 }, ...rivets ? { rivets: { head: 0.035, apart: 0.12, rows: 1 as const } } : {} } );
/** The bars of a hall by what they do. */
function IRON_BARS( look: Look ): Record<string, IronKit> { return { 'rib chord': girder( look ), 'rib tie': { as: 'rod', look }, 'rib web': angle( look ), 'rib web back': angle( look ), 'rib light chord': { as: 'tee', look, leaf: 0.12 }, purlin: girder( look, false ), 'ridge iron': { as: 'flat', look }, 'dome rib': flat( IRONS.lead ), 'girder chord': angle( look ), 'girder web': flat( look ), 'girder web back': flat( look ), 'screen girder': girder( look ), 'leg beam': girder( look ), 'leg brace': angle( look ), guide: { as: 'tee', look }, 'roller arm': girder( look, false ), 'rail iron': { as: 'beam', look: IRONS.rail, leaf: 0.2 } }; }
/** A slender column of iron with the head of an order. */
const pillar = ( look: Stone, order = ORDERS.tuscan ): OrderKit => ( { ...inOrder( order, look, { plain: true } ).posts[ order.name ], drums: 1 } as OrderKit );
/** Glass between rolled bars, for a roof: the bars go up it, the panes lap. */
const barred = ( look: Look, b = 0.032, d = 0.05 ): FrontKit => ( { rim: flatBar( look, - d, 0.012, 0, b / 2 ), upright: [ strip( look, [ [ - d, - 0.004 ], [ - 0.006, - 0.004 ], [ - 0.006, - b / 2 ], [ 0.006, - b / 2 ], [ 0.006, b / 2 ], [ - 0.006, b / 2 ], [ - 0.006, 0.004 ], [ - d, 0.004 ] ], undefined, 0.0008 ) ], level: flatBar( look, - 0.012, 0.004, - 0.012, 0.012 ), through: 'upright', most: 4, cells: {}, other: { as: 'pane', glass: { ...PANES.bare, surface: 'glassBlock', dust: 0.7 }, at: 0.002 } } );
const plate = ( look: Look, at = 0.012 ): Filling => ( { as: 'panel', skin: plateSkin( look, 'field', { cell: 0.06 } ), at, bead: flatBar( look, - 0.01, 0.012, 0, 0.03 ) } );
const ROOFING = ( look: Look ): By<FrontKit> => { const glass = barred( look ), sheet: Skin = seamed( ZINC, 0.6, 0.02 ); return { other: glass, glass, sheet: { cells: {}, other: { as: 'panel', skin: sheet, at: 0 } }, slates: { cells: {}, other: { as: 'panel', skin: slates( SLATE, 0.2, 0.25 ), at: 0 } }, screen: { ...glass, rim: flatBar( look, - 0.1, 0.06, 0, 0.05 ), cells: {} }, upright: { ...glass, rim: flatBar( look, - 0.08, 0.05, 0, 0.05 ), upright: flatBar( look, - 0.05, 0.03, - 0.025, 0.025 ), level: flatBar( look, - 0.05, 0.03, - 0.03, 0.03 ), cells: { 'iron panel': plate( look ), 'glass door': { as: 'sash', sash: { frame: flatBar( look, - 0.04, 0, 0, 0.07 ), glass: { ...PANES.bare, surface: 'glassBlock' }, bars: { member: flatBar( look, - 0.03, - 0.005, - 0.012, 0.012 ), across: 1, up: 3 } } } } } }; };
/** The front of a shop: wood under many coats of paint, one great pane, a stall below, a light above. */
const shopFront = ( look: Look, brass: Look = IRONS.bronze ): FrontKit => ( { rim: flatBar( look, - 0.09, 0.02, 0, 0.09 ), upright: flatBar( look, - 0.08, 0.015, - 0.04, 0.04 ), level: flatBar( look, - 0.09, 0.03, - 0.045, 0.045 ), cells: { stall: { as: 'panel', skin: plateSkin( look, 'stall', { cell: 0.06 } ), at: 0.03, bead: [ strip( look, [ [ - 0.03, 0 ], [ 0.012, 0 ], [ 0.012, 0.05 ], [ - 0.004, 0.08 ], [ - 0.03, 0.09 ] ], undefined, 0.003 ) ] }, door: { as: 'sash', sash: { frame: flatBar( look, - 0.05, 0, 0, 0.12 ), foot: flatBar( look, - 0.05, 0, 0, 0.62 ), glass: OLD_PANE, bead: flatBar( brass, - 0.012, 0.004, 0, 0.012 ) } }, etched: { as: 'pane', glass: { ...PANES.rolled, dust: 0.4 }, at: 0.03 } }, other: { as: 'pane', glass: { ...OLD_PANE, bow: 0.001 }, at: 0.03 }, behind: [ { as: 'cloth', share: 0.3, drawn: [ 0.35, 0.5 ], at: 0.4, look: CLOTHS.white, fold: 0.1, deep: 0.02 } ] } );

// ---- walls
const skin = ( front: Skin, back: Skin = PLASTER ): Cladding => ( { as: 'skins', front, back, arched: true } );
const bricked = ( like: Masonry, lintel: Stone, beds?: ReadonlyArray<readonly [ number, number, number ]> ): Masonry => ( { ...like, bands: like.bands.map( ( b ) => beds ? { ...b, block: { ...b.block, skin: { ...b.block.skin, beds: [ ...beds ] } } } : b ), sill: { block: { ...like.sill!.block, skin: lintel.skin, surface: lintel.surface }, high: 0.09, out: 0.05 } } as Masonry );
const STOCK = bricked( BRICKED.pale, white.cut, [ [ 0.36, 0.25, 0.13 ], [ 0.3, 0.205, 0.105 ], [ 0.41, 0.3, 0.17 ], [ 0.2, 0.145, 0.09 ] ] ), SMOKED = bricked( BRICKED.brown, white.cut, [ [ 0.15, 0.115, 0.082 ], [ 0.115, 0.088, 0.066 ], [ 0.19, 0.145, 0.1 ], [ 0.085, 0.07, 0.056 ] ] ), REDBRICK = bricked( BRICKED.red, buff.cut, [ [ 0.29, 0.105, 0.065 ], [ 0.24, 0.088, 0.056 ], [ 0.33, 0.13, 0.08 ], [ 0.19, 0.072, 0.05 ] ] ), DUTCH = ( beds: Array<[ number, number, number ]> ) => bricked( { ...BRICKED.brown, bands: [ { ...BRICKED.brown.bands[ 0 ], block: { ...BRICKED.brown.bands[ 0 ].block, size: [ 0.185, 0.042, 0.09 ] } } ] }, white.cut, beds );
const MILLBRICK = bricked( BRICKED.red, buff.cut, [ [ 0.37, 0.115, 0.062 ], [ 0.31, 0.095, 0.052 ], [ 0.42, 0.145, 0.078 ], [ 0.23, 0.075, 0.046 ] ] );
const CREAM = plastered( HUES_1500.white ), LIMED = plastered( [ 0.8, 0.79, 0.75 ] ), YELLOW = plastered( HUES_1500.yellow ), VILLA = plastered( HUES_1500.cream ), FAIR = plastered( [ 0.66, 0.64, 0.58 ] );

const RED_MARBLE: Stone = { ...ROME_STONES.marble.cut, skin: { ...ROME_STONES.marble.cut.skin, beds: [ [ 0.21, 0.115, 0.1 ], [ 0.165, 0.085, 0.078 ], [ 0.29, 0.18, 0.155 ] ] } };
const PINE_CLOTH = woven( 'curtain', [ [ 0.045, 0.13, 0.09 ], [ 0.04, 0.115, 0.08 ], [ 0.052, 0.145, 0.1 ] ], [ [ 0.09, 0.16, 0.12 ], [ 0.07, 0.12, 0.09 ] ] ), WHITE_CLOTH = { ...WHITE_COTTON, surface: 'curtain' };
const SNAIL = snail( { ...YELLOW.stone, fine: 0.02 }, { ...poured( [ 0.06, 0.065, 0.055 ], 0.02, 0.02 ) }, 1.05, 0.8 );
const sign = ( text: string, ground: readonly [ number, number, number ], ink: readonly [ number, number, number ], high: number, long: number ): PieceKit => ( { as: 'piece', of: lettered( { ...poured( ground, 0.02 ) }, text, high, ground, ink, long ).of } );

/** Pipes along a wall: of cast iron, each pushed into the socket of the last; those for steam wound with cloth and whitened; an iron strap over each. */
const IRON_LEADS: LedKit = { strands: { 'rain pipe': { look: IRONS.dark, wear: { rain: 0.4, rust: 0.12 }, most: 1.83, socket: { wider: 0.014, long: 0.09 } }, 'gas pipe': { look: IRONS.brown, wear: { rain: 0.5, rust: 0.2 }, most: 2.7, socket: { wider: 0.012, long: 0.07 } }, 'steam lead': { look: IRONS.white, wear: { rain: 0.6 }, most: 2.7, wound: 0.12 } }, holds: { rain: { strap: { look: IRONS.dark, thick: 0.006, broad: 0.05 } }, other: { rail: [ strip( IRONS.dark, oblong( 0, 0.05, - 0.035, 0.035 ), { rust: 0.2 } ) ], past: 0.08, strap: { look: IRONS.dark, thick: 0.006, broad: 0.05 } } } };

export const LISTS_1500: Readonly<Record<string, Kit1500>> = {
	/** brown stone in three grades, from rough to smooth */
	florentine: classical( brown, {
		walls: { other: rusticated( brown, RUSTICATED.fine, 'smooth block' ), rough: rusticated( brown, RUSTICATED.rough, 'rough block' ), channelled: rusticated( brown, RUSTICATED.channelled, 'cushioned block' ), tracery: rusticated( brown, RUSTICATED.fine, 'smooth block' ) },
		openings: { gate: leaves( OAKEN, { set: 0.7, kicks: undefined, panes: [ 4, 3 ], bar: [ 0.09, 0.03 ], light: undefined } ), 'kneeling window': dressing( DRESSINGS.templed, brown.cut, paned( DARK, [ 4, 6 ], { set: 0.16, parts: 'one', bar: [ 0.03, 0.03 ] } ) ), 'small window': dressing( DRESSINGS.band, brown.cut, paned( DARK, [ 3, 4 ], { set: 0.3, parts: 'one' } ) ), 'twin window': paned( OAKEN, [ 2, 2 ], { set: 0.55 } ) },
		posts: { 'twin column': pillar( brown.cut, ORDERS.corinthian ) }, roofs: { other: CLAY }, bands: { 'great cornice': moulding( GREAT_CORNICE, brown.cut ) }, corbels: { 'cornice block': hangingScroll( brown.cut, 0.42, 0.5, 1.3 ) },
	} ),
	/** plaster over brick, white stone for columns and steps, tiles */
	villa: classical( { ...white, cut: { ...white.cut } }, {
		walls: { stucco: skin( VILLA.wall ), 'dome step': skin( VILLA.wall ), other: skin( VILLA.wall ), tympanum: skin( VILLA.wall ) },
		openings: { 'gabled window': dressing( DRESSINGS.gabled, white.cut, paned( OAKEN, [ 4, 5 ], { parts: 'leaves' } ) ), 'cellar window': dressing( DRESSINGS.band, white.cut, paned( OAKEN, [ 2, 2 ] ) ), 'attic window': dressing( DRESSINGS.band, white.cut, paned( OAKEN, [ 4, 2 ] ) ), 'tall door': dressing( DRESSINGS.level, white.cut, leaves( OAKEN ), { door: true } ) },
		roofs: { other: CLAY }, vessels: { 'dome cap': domed( IRONS.lead ) }, floors: { ceiling: slabbed( VILLA.stone ) },
	} ),
	/** travertine before, plaster behind */
	travertine: classical( travertine, {
		walls: { front: rusticated( travertine, RUSTICATED.fine, 'smooth block' ), plain: skin( FAIR.wall ), stucco: skin( FAIR.wall ) },
		openings: { 'great portal': dressing( DRESSINGS.templedbow, travertine.cut, leaves( OAKEN, { set: 0.4 } ), { door: true } ), 'side portal': dressing( DRESSINGS.templed, travertine.cut, leaves( OAKEN, { set: 0.4 } ), { door: true } ), 'great window': dressing( DRESSINGS.templed, travertine.cut, paned( DARK, [ 4, 7 ], { set: 0.4, parts: 'one' } ) ), niche: dressing( DRESSINGS.bowed, travertine.cut, undefined ), 'plain window': paned( DARK, [ 5, 5 ], { parts: 'one', set: 0.4 } ), 'drum window': paned( DARK, [ 4, 6 ], { parts: 'one', set: 0.35 } ), 'lantern light': paned( DARK, [ 2, 5 ], { parts: 'one', set: 0.12 } ) },
		roofs: { other: CLAY },
	} ),
	/** a church yellow all over, its domes of dark copper */
	yellow: classical( white, {
		several: { ...SEVERAL, 'tower scroll': [ 'volute', 'volute back' ] },
		walls: { other: skin( YELLOW.wall ), front: skin( YELLOW.wall ), stucco: skin( YELLOW.wall ), tympanum: skin( YELLOW.wall ), 'dark lantern': skin( plateSkin( IRONS.darkcopper, 'lantern sheet' ) ) },
		openings: { 'great portal': dressing( DRESSINGS.templedbow, YELLOW.stone, leaves( OAKEN, { set: 0.4 } ), { door: true } ), 'side portal': dressing( DRESSINGS.gabled, YELLOW.stone, leaves( OAKEN, { set: 0.4 } ), { door: true } ), 'great window': dressing( DRESSINGS.templedbow, YELLOW.stone, paned( DARK, [ 5, 9 ], { set: 0.4, parts: 'one' } ) ), niche: dressing( DRESSINGS.keyed, YELLOW.stone ), 'tower window': dressing( DRESSINGS.eared, YELLOW.stone, paned( DARK, [ 3, 5 ], { set: 0.35, parts: 'one' } ) ), 'bell opening': dressing( DRESSINGS.keyed, YELLOW.stone ), 'blind window': dressing( DRESSINGS.gabled, YELLOW.stone, paned( DARK, [ 3, 5 ], { set: 0.35, parts: 'one' } ) ), 'plain window': paned( DARK, [ 5, 6 ], { parts: 'one', set: 0.4 } ), 'drum window': dressing( DRESSINGS.keyed, YELLOW.stone, paned( DARK, [ 3, 7 ], { parts: 'one', set: 0.35 } ) ), 'lantern light': paned( DARK, [ 2, 5 ], { parts: 'one', set: 0.12 } ) },
		roofs: { other: CLAY }, vessels: { dome: domed( IRONS.darkcopper ) }, bars: { 'dome rib': flat( IRONS.darkcopper ) }, corbels: { volute: SNAIL[ 0 ], 'volute back': SNAIL[ 1 ], 'left scroll': greatScroll( { ...YELLOW.stone, fine: 0.02 }, 3.6, 8.4, 1.4, - 1 ), 'right scroll': greatScroll( { ...YELLOW.stone, fine: 0.02 }, 3.6, 8.4, 1.4, 1 ), ...clockFace( poured( [ 0.05, 0.07, 0.12 ], 0 ), gilt, gilt ) },
	}, YELLOW.stone ),
	/** small dark bricks, white stone on their heads, white sashes */
	canal: classical( white, {
		walls: { other: DUTCH( [ [ 0.2, 0.085, 0.055 ], [ 0.165, 0.07, 0.048 ], [ 0.235, 0.105, 0.066 ] ] ), 'house b': DUTCH( [ [ 0.11, 0.06, 0.044 ], [ 0.09, 0.05, 0.038 ], [ 0.135, 0.075, 0.054 ] ] ), 'house c': DUTCH( [ [ 0.27, 0.15, 0.095 ], [ 0.23, 0.125, 0.08 ], [ 0.31, 0.18, 0.115 ] ] ), 'house d': skin( plastered( [ 0.62, 0.58, 0.48 ] ).wall ), 'house d side': skin( plastered( [ 0.62, 0.58, 0.48 ] ).wall ), plinth: rusticated( buff, RUSTICATED.fine, 'foot stone' ), quay: DUTCH( [ [ 0.17, 0.1, 0.075 ], [ 0.13, 0.08, 0.06 ], [ 0.2, 0.125, 0.09 ] ] ) },
		openings: { 'canal window': sash( [ 3, 5 ], WHITE, { set: 0.06, stile: [ 0.09, 0.06 ] } ), 'tall canal window': sash( [ 3, 6 ], WHITE, { set: 0.06, stile: [ 0.09, 0.06 ] } ), 'shuttered window': sash( [ 3, 5 ], WHITE, { set: 0.06, stile: [ 0.09, 0.06 ] } ), 'attic sash': sash( [ 2, 4 ], WHITE, { set: 0.06, stile: [ 0.09, 0.06 ] } ), 'loft window': leaves( GREEN, { set: 0.08, stile: [ 0.08, 0.05 ] } ), 'cellar light': paned( WHITE, [ 3, 1 ], { set: 0.1, parts: 'one' } ), 'stoop door': dressing( DRESSINGS.level, white.cut, paned( GREEN, [ 2, 1 ], { parts: 'one', kicks: 0.7, stile: [ 0.12, 0.07 ], set: 0.14 } ), { door: true } ) },
		roofs: { other: CLAY }, rails: { 'stoop rail': RAILINGS.bars }, bars: { hoist: planed( [ 1, 0.2, 0.16 ], [ 0.6, 0.58, 0.52 ] ), 'gable edge': flat( paint( [ 0.6, 0.57, 0.5 ], 0.02 ) ) },
		corbels: { 'left claw': greatScroll( { ...white.cut, fine: 0.014 }, 1.44, 2.5, 0.3, - 1 ), 'right claw': greatScroll( { ...white.cut, fine: 0.014 }, 1.44, 2.5, 0.3, 1 ), 'neck gable': piece( { ...white.cut, fine: 0.014 }, [ { form: { kind: 'sawn', straight: true, thick: 0.42, line: [ [ - 1.42, 0 ], [ 1.42, 0 ], [ 1.42, 0.12 ], [ 0, 0.72 ], [ - 1.42, 0.12 ] ] } }, bar( [ 2.95, 0.12, 0.56 ], [ 0, 0.06, 0 ] ), ...[ - 1, 1 ].map( ( e ): Placed => bar( [ 1.62, 0.12, 0.56 ], [ e * 0.71, 0.46, 0 ], [ 0, 0, - e * 0.4 ] ) ) ] ), 'neck bow': shell( { ...white.cut, fine: 0.012 }, 1.9, 0.3 ), 'cornice scroll': hangingScroll( { ...white.cut, fine: 0.01 }, 0.2, 0.5, 0.42 ), hook: piece( { ...black, fine: 0.006 }, [ { form: { kind: 'limb', line: [ [ 0, 0.05, 0, 0.018 ], [ 0, - 0.2, 0, 0.018 ], [ 0.07, - 0.3, 0, 0.016 ], [ 0, - 0.38, 0, 0.016 ], [ - 0.08, - 0.3, 0, 0.012 ] ] } } ] ), bollard: piece( { ...buff.cut, fine: 0.012 }, [ up( [ [ - 0.05, 0 ], [ - 0.05, 0.14 ], [ 0.7, 0.115 ], [ 0.78, 0.13 ], [ 0.86, 0.09 ], [ 0.9, 0 ] ] ) ] ) },
	} ),
	/** white stone, slate as blue as the sky before rain, lead on every ridge */
	french: classical( honey, {
		walls: { other: rusticated( honey, RUSTICATED.fine, 'smooth block' ), stone: rusticated( honey, RUSTICATED.fine, 'smooth block' ), base: rusticated( honey, RUSTICATED.channelled, 'cushioned block' ), stack: rusticated( honey, RUSTICATED.fine, 'smooth block' ), dormer: rusticated( honey, RUSTICATED.fine, 'smooth block' ), 'lead dormer': skin( plateSkin( IRONS.lead, 'dormer sheet' ) ), 'lead dormer side': skin( plateSkin( IRONS.lead, 'dormer sheet' ) ) },
		openings: { 'long window': dressing( DRESSINGS.framed, honey.cut, paned( WHITE, [ 4, 6 ] ) ), 'upper window': dressing( DRESSINGS.keyed, honey.cut, paned( WHITE, [ 4, 5 ] ) ), 'dormer window': dressing( DRESSINGS.band, honey.cut, paned( WHITE, [ 4, 4 ] ) ), 'eye window': dressing( DRESSINGS.dormer, honey.cut, paned( WHITE, [ 2, 2 ], { set: 0.1 } ) ), 'round door': dressing( DRESSINGS.keyed, honey.cut, paned( WHITE, [ 4, 5 ], { kicks: 0.2 } ), { door: true } ), 'lantern light': paned( WHITE, [ 2, 4 ], { set: 0.1 } ) },
		roofs: { other: SLATED, steep: SLATED, 'dormer roof': SLATED }, vessels: { 'slate dome': domed( SLATE, { thick: 0.012, lap: 0.05 } ) }, rails: { other: BALUSTERS( honey.cut ) },
	} ),
	/** bricks grey with smoke, a white ground floor, black iron, white sashes */
	georgian: classical( white, {
		walls: { other: SMOKED, brick: SMOKED, ground: SMOKED, kerb: rusticated( white, RUSTICATED.fine, 'kerb stone' ), 'lead dormer': skin( plateSkin( IRONS.lead, 'dormer sheet' ) ), 'lead dormer side': skin( plateSkin( IRONS.lead, 'dormer sheet' ) ) },
		openings: { sash: sash( [ 3, 4 ] ), 'tall sash': sash( [ 3, 5 ] ), 'low sash': sash( [ 3, 2 ] ), 'fan door': dressing( DRESSINGS.blocked, CREAM.stone, paned( paint( [ 0.03, 0.05, 0.09 ], 0 ), [ 2, 1 ], { parts: 'one', kicks: 0.92, fan: 7, stile: [ 0.1, 0.07 ], bar: [ 0.02, 0.03 ], set: 0.2 } ), { door: true } ) },
		posts: { 'door column': pillar( CREAM.stone, ORDERS.ionic ), 'rain pipe': pillar( poured( COLOURS.black ) ) }, bands: { 'door cornice': moulding( MOULDINGS.string, CREAM.stone ) }, roofs: { other: WELSHED }, rails: { 'area rail': RAILINGS.area, 'window balcony rail': RAILINGS.loops },
	} ),
	/** pale limestone sawn flat, black iron along it, zinc and slate above */
	boulevard: classical( pale, {
		walls: { other: rusticated( pale, RUSTICATED.fine, 'smooth block' ), fine: rusticated( pale, RUSTICATED.fine, 'smooth block' ), grooved: rusticated( pale, RUSTICATED.grooved, 'grooved block' ), party: STOCK, 'lead dormer': skin( plateSkin( ZINC, 'dormer sheet' ) ), 'lead dormer side': skin( plateSkin( ZINC, 'dormer sheet' ) ) },
		openings: { 'noble window': dressing( DRESSINGS.bowed, pale.cut, paned( WHITE, [ 2, 3 ], { drapes: LINEN } ) ), 'level window': dressing( DRESSINGS.level, pale.cut, paned( WHITE, [ 2, 3 ], { drapes: LINEN } ) ), 'keyed window': dressing( DRESSINGS.keyed, pale.cut, paned( WHITE, [ 2, 3 ], { drapes: LINEN } ) ), 'band window': dressing( DRESSINGS.framed, pale.cut, paned( WHITE, [ 2, 3 ], { drapes: LINEN } ) ), 'mezzanine window': dressing( DRESSINGS.band, pale.cut, paned( WHITE, [ 2, 2 ], { drapes: LINEN } ) ), 'dormer window': dressing( DRESSINGS.dormer, poured( [ 0.42, 0.43, 0.43 ] ), paned( WHITE, [ 2, 3 ], { set: 0.1 } ) ), 'carriage door': dressing( DRESSINGS.keyed, pale.cut, leaves( paint( [ 0.035, 0.07, 0.06 ], 0 ), { set: 0.3 } ), { door: true } ) },
		roofs: { other: SLATED, mansard: SLATED }, rails: { other: RAILINGS.scrolls, 'long balcony rail': RAILINGS.scrolls, 'window rail': RAILINGS.scrolls }, fronts: { other: shopFront( paint( [ 0.04, 0.07, 0.075 ], 0.01 ) ) }, cloths: { awning: { looks: [ PINE_CLOTH, WHITE_CLOTH ], strip: { wide: 0.21, along: false, lap: 0.01 } }, 'awning skirt': { looks: [ PINE_CLOTH ], scallop: { wide: 0.21, deep: 0.07 } } }, bars: { 'blind arm': { as: 'rod', look: IRONS.black } }, vessels: { 'slate dome': domed( SLATE, { thick: 0.012, lap: 0.04 } ) },
	} ),
	/** plaster painted like stone, marble below, white iron and glass above */
	arcade: classical( pale, {
		walls: { other: skin( plastered( [ 0.66, 0.56, 0.42 ] ).wall ), fine: skin( plastered( [ 0.66, 0.56, 0.42 ] ).wall ), marbled: skin( plastered( [ 0.55, 0.41, 0.34 ] ).wall ) },
		openings: { 'arched shop': dressing( DRESSINGS.keyed, plastered( [ 0.68, 0.6, 0.47 ] ).stone, paned( IRONS.green, [ 2, 1 ], { parts: 'one', fan: 7, stile: [ 0.11, 0.08 ], bar: [ 0.045, 0.05 ], set: 0.12, behind: { at: 1.1, of: DUSK, past: 0.72 } } ) ), 'arched shop door': dressing( DRESSINGS.keyed, plastered( [ 0.68, 0.6, 0.47 ] ).stone, paned( IRONS.green, [ 2, 1 ], { parts: 'leaves', fan: 7, kicks: 0.22, stile: [ 0.11, 0.08 ], bar: [ 0.045, 0.05 ], set: 0.12, behind: { at: 1.1, of: DUSK, past: 0.72 } } ), { door: true } ), 'arcade window': dressing( DRESSINGS.keyed, plastered( [ 0.68, 0.6, 0.47 ] ).stone, paned( WHITE, [ 2, 3 ], { drapes: LINEN } ) ), 'end window': dressing( DRESSINGS.keyed, plastered( [ 0.68, 0.6, 0.47 ] ).stone, paned( WHITE, [ 2, 3 ], { behind: undefined } ) ), 'arcade upper window': dressing( DRESSINGS.eared, plastered( [ 0.68, 0.6, 0.47 ] ).stone, paned( WHITE, [ 2, 3 ], { drapes: LINEN } ) ) },
		floors: { 'marble floor': slabs( { ...ROME_STONES.marble, block: { ...ROME_STONES.marble.block, marks: [], skin: { ...ROME_STONES.marble.block.skin, beds: [ [ 0.105, 0.11, 0.125 ], [ 0.085, 0.09, 0.105 ], [ 0.135, 0.14, 0.15 ] ] } } }, [ 1.1, 0.8 ], 'blue slab' ) },
		bars: IRON_BARS( IRONS.white ), fronts: ROOFING( IRONS.white), roofs: { other: ZINCED }, posts: { pedestal: { ...pedestal( RED_MARBLE ), size: 0.55 }, 'marble flat': inOrder( ORDERS.ionic, RED_MARBLE, { plain: true } ).posts.ionic },
	}, plastered( [ 0.68, 0.6, 0.47 ] ).stone ),
	/** yellow brick gone grey, red arches, painted wood and stone round every window, slate */
	victorian: classical( white, {
		walls: { other: STOCK, brick: STOCK, stock: STOCK, 'garden wall': STOCK, fascia: skin( plateSkin( IRONS.green, 'fascia board' ) ) },
		openings: { 'stone sash': dressing( DRESSINGS.keyed, LIMED.stone, sash( [ 2, 2 ], SNOW ) ), 'plain sash': sash( [ 2, 2 ], SNOW ), 'bay sash': dressing( DRESSINGS.band, LIMED.stone, sash( [ 1, 2 ], SNOW, { behind: { at: 0.16, of: DUSK, past: - 0.02 } } ) ), 'bay sash wide': dressing( DRESSINGS.band, LIMED.stone, sash( [ 2, 2 ], SNOW, { behind: { at: 0.16, of: DUSK, past: - 0.02 } } ) ), 'porch door': dressing( DRESSINGS.scrolled, LIMED.stone, paned( paint( [ 0.17, 0.03, 0.025 ], 0 ), [ 2, 1 ], { parts: 'one', kicks: 0.55, light: 0.16, stile: [ 0.11, 0.07 ], set: 0.2 } ), { door: true } ), 'hooded sash': dressing( DRESSINGS.gabled, LIMED.stone, sash( [ 2, 2 ], SNOW ) ) },
		posts: { 'gate post': { ...pedestal( CREAM.stone ), size: 0.36 }, 'shop pilaster': inOrder( ORDERS.tuscan, poured( [ 0.03, 0.085, 0.055 ], 0.02 ), { plain: true } ).posts.tuscan }, bands: { 'fascia cornice': moulding( MOULDINGS.string, poured( [ 0.03, 0.085, 0.055 ], 0.02 ) ) }, roofs: { other: WELSHED }, rails: { other: RAILINGS.loops, 'garden rail': RAILINGS.bars }, fronts: { other: shopFront( IRONS.green ) },
		corbels: { 'eave bracket': hangingScroll( { ...CREAM.stone, fine: 0.012 }, 0.12, 0.26, 0.28 ), sign: sign( 'THE HERON', [ 0.03, 0.085, 0.055 ], [ 0.7, 0.5, 0.16 ], 0.62, 6.4 ), 'side sign': sign( 'ALES & STOUT', [ 0.03, 0.085, 0.055 ], [ 0.7, 0.5, 0.16 ], 0.62, 8 ) },
	} ),
	/** blue iron, red brick with pale strings, glass and boards over it all */
	station: classical( buff, {
		walls: { other: REDBRICK, 'station wall': REDBRICK }, bands: { 'pale string': moulding( PLAIN_STRING, buff.cut ) }, bars: { ...IRON_BARS( IRONS.blue ), sleeper: planed( [ 1, 0.13, 0.25 ], [ 0.09, 0.07, 0.055 ] ) }, fronts: ROOFING( IRONS.blue ), posts: { 'station pier': inOrder( ORDERS.tuscan, buff.cut, { plain: true } ).posts.tuscan }, floors: { ballast: slabbed( { ...ROME_STONES.travertine.cut, skin: { ...ROME_STONES.travertine.cut.skin, beds: [ [ 0.2, 0.18, 0.15 ], [ 0.17, 0.15, 0.13 ], [ 0.23, 0.21, 0.18 ] ] } } ) },
	} ),
	/** thin white bars and glass on a foot of stone */
	greenhouse: classical( pale, { walls: { other: rusticated( pale, RUSTICATED.fine, 'smooth block' ) }, bars: { ...IRON_BARS( IRONS.white ), 'rib chord': { as: 'tee', look: IRONS.white, leaf: 0.2 }, purlin: { as: 'rod', look: IRONS.white } }, fronts: ROOFING( IRONS.white ), rails: { other: cast( CASTINGS.loops, {}, IRONS.white ) }, posts: { 'porch pilaster': inOrder( ORDERS.tuscan, poured( [ 0.66, 0.66, 0.62 ] ), { plain: true } ).posts.tuscan }, corbels: { finial: { ...FINIAL, of: { ...FINIAL.of, ...paint( [ 0.66, 0.66, 0.62 ] ) } } } } ),
	/** red brick black at its top, iron windows, slate */
	mill: classical( buff, {
		leads: IRON_LEADS,
		walls: { other: MILLBRICK, 'mill brick': MILLBRICK, 'chimney brick': MILLBRICK, 'chimney head': rusticated( buff, RUSTICATED.fine, 'head stone' ), louvre: skin( plateSkin( IRONS.brown, 'louvre board' ) ), 'tank brick': MILLBRICK },
		openings: { 'mill window': paned( IRONS.white, [ 4, 5 ], { parts: 'one', stile: [ 0.12, 0.06 ], bar: [ 0.045, 0.04 ], set: 0.14 } ), 'engine window': paned( IRONS.white, [ 5, 8 ], { parts: 'one', fan: 5, stile: [ 0.12, 0.06 ], bar: [ 0.045, 0.04 ], set: 0.16 } ), 'shed window': paned( IRONS.white, [ 4, 4 ], { parts: 'one', stile: [ 0.12, 0.06 ], bar: [ 0.045, 0.04 ], set: 0.14 } ), 'gas window': paned( IRONS.white, [ 5, 8 ], { parts: 'one', fan: 5, stile: [ 0.12, 0.06 ], bar: [ 0.045, 0.04 ], set: 0.16 } ) },
		bands: { 'pale string': moulding( PLAIN_STRING, buff.cut ) }, roofs: { other: WELSHED, copper: COPPERED }, bars: { ...IRON_BARS( IRONS.dark ), 'saw coping': flat( IRONS.lead ) }, fronts: ROOFING( IRONS.dark ),
		vessels: { copper: domed( IRONS.verdigris ), 'steam pipe': { look: IRONS.white, wear: { rain: 0.4 }, thick: 0.01, lap: 0, flange: { out: 0.07, thick: 0.03, bolts: 10 } } }, posts: { 'pipe stand': pillar( poured( COLOURS.black ) ) },
	} ),
	/** iron red under its paint, tarred plate, brick */
	gasworks: classical( buff, {
		leads: IRON_LEADS,
		walls: { other: REDBRICK, 'chimney head': rusticated( buff, RUSTICATED.fine, 'head stone' ), louvre: skin( plateSkin( IRONS.brown, 'louvre board' ) ), 'tank brick': rusticated( buff, RUSTICATED.fine, 'rim stone' ) },
		openings: { 'gas window': paned( IRONS.dark, [ 5, 8 ], { parts: 'one', fan: 5, stile: [ 0.05, 0.05 ], bar: [ 0.024, 0.03 ], set: 0.16 } ) },
		bands: { 'pale string': moulding( PLAIN_STRING, buff.cut ) }, roofs: { other: WELSHED }, bars: { ...IRON_BARS( IRONS.red ), 'walk bracket': angle( IRONS.dark ), 'ladder side': flat( IRONS.dark ), 'ladder rung': { as: 'rod', look: IRONS.dark } }, floors: { walk: slabbed( poured( [ 0.035, 0.045, 0.045 ], 0.06 ) ) }, rails: { other: RAILINGS.bars, 'walk rail': cast( { wide: 1.1, of: [ { line: [ [ 0, 0.5 ], [ 1.1, 0.5 ] ], r: 0.015 } ] }, { posts: { every: 1.1, thick: 0.032 }, foot: 0.02 }, IRONS.dark ) },
		posts: { 'tier 1 column': pillar( poured( COLOURS.black, 0.04 ) ), 'tier 2 column': pillar( poured( COLOURS.black, 0.04 ) ), 'tier 3 column': pillar( poured( COLOURS.black, 0.04 ) ), 'tank leg': pillar( poured( [ 0.24, 0.05, 0.03 ], 0.05 ) ), 'pipe stand': pillar( poured( COLOURS.black ) ) },
		vessels: { bell: { look: IRONS.tarred, wear: { rain: 0.5, rust: 0.2 }, thick: 0.014, lap: 0.08, rivets: { head: 0.045, apart: 0.11, rows: 1 } }, cooler: { look: IRONS.brown, wear: { rain: 0.4 }, thick: 0.014, lap: 0.08, rivets: { head: 0.045, apart: 0.1, rows: 1 } }, 'tar tank': { look: IRONS.rusty, wear: { rain: 0.5, rust: 0.4 }, thick: 0.014, lap: 0.08, rivets: { head: 0.045, apart: 0.1, rows: 2 } }, main: { look: IRONS.tarred, wear: { rain: 0.4 }, thick: 0.014, lap: 0, flange: { out: 0.09, thick: 0.035, bolts: 12 } } }, corbels: { 'tier cap': CAP( 1 ), 'top cap': CAP( 1.25 ) },
	} ),
};

/** What the parts are shown with, side by side: every dressing of the table on one wall, every railing in one row. */
export const SHOWN: Partial<Kit1500> = {
	walls: { table: skin( VILLA.wall ) },
	openings: Object.fromEntries( ( [ [ 'eared', sash( [ 3, 4 ] ) ], [ 'level', sash( [ 3, 4 ] ) ], [ 'gabled', paned( OAKEN, [ 4, 5 ] ) ], [ 'bowed', paned( OAKEN, [ 4, 5 ] ) ], [ 'templed', paned( GREEN, [ 4, 5 ] ) ], [ 'broken', paned( WHITE, [ 4, 5 ] ) ], [ 'blocked', sash( [ 3, 4 ] ) ], [ 'keyed', sash( [ 2, 2 ] ) ] ] as const ).map( ( [ name, fill ] ) => [ `table ${ name }`, dressing( DRESSINGS[ name ], white.cut, fill ) ] ) ),
	rails: { scrolls: RAILINGS.scrolls, loops: RAILINGS.loops, bars: RAILINGS.bars, spears: RAILINGS.area, stone: BALUSTERS( white.cut ) },
};
