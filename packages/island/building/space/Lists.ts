// What stations, bases and the yards that serve them are made of: one list a place. In orbit nothing rusts and
// nothing is dusty: white cloth, screwed sheet, foil, and all of it yellowed a little by the sun. On the moon dust
// lies on what looks up and clings to the feet; on Mars it is on everything. On earth it is steel under paint, and
// the salt of a coast has been at it.
import { type Look, oblong, strip } from '../Drawn.ts';
import type { HeapKit } from '../Heaped.ts';
import type { LedKit } from '../Led.ts';
import type { RailKit } from '../Rails.ts';
import type { IronKit, PlateKit } from '../Riveted.ts';
import type { Wear } from '../Wear.ts';
import type { Wrap } from '../Wrapped.ts';
import { pipe } from '../city/Looks.ts';
import { FLIGHTS, LANDINGS, RAILS } from '../city/Stairs.ts';
import type { By } from '../europe/Building.ts';
import type { SpaceKit } from './Building.ts';
import { BLUE_CELL, CLEAR, COATS, DARK_CELL, DARK_GLASS, DUSTS, EARTHS, FOILS, INOX, OLD_ALLOY, RUBBER, WOVEN, ZINC, paletteOf } from './Stuffs.ts';

type Dust = NonNullable<Wrap[ 'dust' ]>;
const SCREW = { look: OLD_ALLOY, apart: 0.24, wide: 0.022 };
const sheet = ( look: Look, more: Partial<Wrap> = {} ): Wrap => ( { as: 'wrap', look, form: { as: 'sheet', bow: 0.004 }, gap: 0.016, thick: 0.02, under: COATS.dark, screws: SCREW, wear: { worn: 0.5 }, ...more } );
const blanket = ( look: Look, more: Partial<Wrap> = {}, [ tie, deep, crease ]: readonly [ number, number, number ] = [ 0.42, 0.03, 0.007 ] ): Wrap => ( { as: 'wrap', look, form: { as: 'blanket', tie, deep, crease }, gap: 0.012, thick: 0.015, under: COATS.dark, wear: { worn: 0.4 }, ...more } );
/** foil hangs in many small sharp creases, cloth in few soft ones */
const crinkled = ( look: Look, more: Partial<Wrap> = {} ) => blanket( look, { fine: 0.035, ...more }, [ 0.36, 0.022, 0.016 ] );
const waffle = ( look: Look, more: Partial<Wrap> = {} ): Wrap => ( { as: 'wrap', look, form: { as: 'waffle', cell: 0.3, rib: 0.03, deep: 0.025 }, gap: 0.01, thick: 0.01, wear: { worn: 0.6 }, ...more } );
const poured = ( look: Look, size: readonly [ number, number ], more: Partial<Wrap> = {} ): Wrap => ( { as: 'wrap', look, form: { as: 'sheet', bow: 0 }, gap: 0.02, thick: 0.02, size, under: COATS.dark, fine: 0.2, wear: { rain: 0.6, worn: 0.8 }, ...more } );
const plate = ( look: Look, size: readonly [ number, number ], wear: Wear = { rain: 0.5, rust: 0.12, worn: 0.4 }, more: Partial<Wrap> = {} ): Wrap => ( { as: 'wrap', look, form: { as: 'sheet', bow: 0.004 }, gap: 0.006, thick: 0.004, size, under: COATS.dark, fine: 0.12, wear, ...more } );
const ribbed = ( look: Look, pitch = 0.25, deep = 0.04, more: Partial<Wrap> = {} ): Wrap => ( { as: 'wrap', look, form: { as: 'ribbed', pitch, deep }, gap: 0.004, thick: 0.004, wear: { rain: 0.6, worn: 0.4 }, ...more } );
const dusty = ( kit: Wrap, dust: Dust ): Wrap => ( { ...kit, dust } );

const rod = ( look: Look, wear?: Wear ): IronKit => ( { as: 'rod', look, wear } ), beam = ( look: Look, wear?: Wear ): IronKit => ( { as: 'beam', look, leaf: 0.07, wear } ), box = ( look: Look, wear?: Wear ): IronKit => ( { as: 'box', look, leaf: 0.06, wear } ), flat = ( look: Look, wear?: Wear ): IronKit => ( { as: 'flat', look, wear } ), angle = ( look: Look, wear?: Wear ): IronKit => ( { as: 'angle', look, leaf: 0.14, wear } );
/** Everything of iron by what it does, all of one coat: tubes for what is round, rolled bars for the rest. */
const irons = ( look: Look, wear?: Wear, more: By<IronKit> = {} ): By<IronKit> => ( { other: box( look, wear ), chord: rod( look, wear ), ring: rod( look, wear ), web: rod( look, wear ), pipe: rod( look, wear ), strut: rod( look, wear ), leg: rod( look, wear ), stay: rod( look, wear ), beam: beam( look, wear ), girder: beam( look, wear ), joist: beam( look, wear ), column: beam( look, wear ), brace: angle( look, wear ), side: flat( look, wear ), rung: rod( look, wear ), bracket: angle( look, wear ), frame: box( look, wear ), rail: beam( look, wear ), cable: rod( COATS.black ), ...more } );
const strands = ( of: Readonly<Record<string, readonly [ Look, ( Wear | undefined )?, boolean? ]>>, strap: Look = OLD_ALLOY ): LedKit => ( { strands: Object.fromEntries( Object.entries( of ).map( ( [ k, [ look, wear, limp ] ] ) => [ k, limp ? { look, wear, limp } : { look, wear, most: 3, socket: { wider: 0.006, long: 0.05 } } ] ) ), holds: { other: { rail: [ strip( strap, oblong( 0, 0.03, - 0.014, 0.014 ) ) ], past: 0.03, strap: { look: strap, thick: 0.003, broad: 0.024 } } } } );
const tubeRail = ( look: Look ): RailKit => ( { posts: { member: pipe( look, 0.022 ), every: 1.5, sunk: 0.08 }, top: pipe( look, 0.022 ), lines: { member: pipe( look, 0.016 ), at: [ 0.12, 0.55 ] } } );
const main = ( look: Look, wear?: Wear, more: Partial<PlateKit> = {} ): PlateKit => ( { look, wear, thick: 0.006, lap: 0, fine: 0.06, flange: { out: 0.05, thick: 0.02, bolts: 12 }, ...more } );
const works = ( look: Look, wear?: Wear ): Pick<SpaceKit, 'floors' | 'flights' | 'rails' | 'walls'> => ( { walls: { other: null }, floors: { other: LANDINGS.grating, plate: { slab: { look, wear } } }, flights: { other: FLIGHTS.grating }, rails: { other: tubeRail( look ), zinc: RAILS.zinc } } );

const YELLOWED: Wear = { worn: 0.6 };
// ---- in orbit
const ORBIT_IRONS = irons( OLD_ALLOY, { worn: 0.4 }, { 'wing beam': box( COATS.white ), umbilical: rod( RUBBER ), mast: rod( INOX ), 'mast chord': rod( INOX ), 'mast ring': rod( INOX ), 'mast web': rod( COATS.black ), 'warm pipe': rod( INOX ) } );
const ORBIT_LEADS = strands( { power: [ RUBBER, undefined, true ], signal: [ WOVEN.white, undefined, true ], warm: [ INOX ], cool: [ OLD_ALLOY ], air: [ INOX ], other: [ RUBBER ] } );
const orbit: SpaceKit = {
	...works( OLD_ALLOY ), bars: ORBIT_IRONS, leads: ORBIT_LEADS, vessels: { umbilical: { look: WOVEN.white, thick: 0.004, lap: 0, fine: 0.04 }, main: main( INOX ) },
	wraps: { other: sheet( COATS.offwhite, { odd: { look: WOVEN.white, share: 0.2 }, wear: YELLOWED } ), barrel: sheet( COATS.offwhite, { odd: { look: WOVEN.old, share: 0.16 }, wear: YELLOWED } ), end: blanket( WOVEN.white ), neck: sheet( OLD_ALLOY, { screws: undefined } ), ball: blanket( WOVEN.green ), 'green barrel': blanket( WOVEN.green ), 'green end': blanket( WOVEN.green ), 'cloth hull': blanket( WOVEN.white, { size: [ 1.15, 1.5 ], fine: 0.05 }, [ 0.55, 0.075, 0.008 ] ), foil: crinkled( FOILS.gold ), silver: crinkled( FOILS.silver ), waffle: waffle( OLD_ALLOY ), cloth: blanket( WOVEN.white ), plate: sheet( COATS.white ), dark: sheet( COATS.black, { screws: undefined } ), 'hollow': sheet( COATS.dark, { screws: undefined } ), red: sheet( COATS.red ), solid: sheet( WOVEN.white, { size: [ 3.4, 2.6 ], form: { as: 'ribbed', pitch: 0.7, deep: 0.02 }, screws: undefined } ) },
	things: { other: paletteOf(), crate: paletteOf( { signal: COATS.blue } ), cells: paletteOf( { cells: BLUE_CELL } ), box: paletteOf( { cover: WOVEN.white } ), tank: paletteOf( { body: WOVEN.white, cover: WOVEN.old } ), bell: paletteOf( { metal: COATS.dark, dark: COATS.black } ) },
};
/** a station of the first years: gold that shows where the shade is missing, white paint, bare ribs */
const seventies: SpaceKit = { ...orbit, wraps: { ...orbit.wraps, other: sheet( COATS.white, { size: [ 1.6, 2 ] } ), barrel: sheet( COATS.white, { size: [ 1.6, 2 ] } ), 'gold barrel': crinkled( FOILS.gold, { size: [ 1.5, 1.4 ] } ), end: waffle( COATS.white ), awning: crinkled( FOILS.copper, { size: [ 1.4, 1.4 ] } ), 'white side': sheet( COATS.white ), 'black side': sheet( COATS.black ) }, bars: { ...ORBIT_IRONS, chord: rod( COATS.white ), web: rod( COATS.white ), ring: rod( COATS.white ), ladder: rod( OLD_ALLOY ) }, things: { ...orbit.things, cells: paletteOf( { cells: BLUE_CELL } ) } };

// ---- on the ground of others
const MOON: Dust = { colour: DUSTS.moon, much: 0.5 }, MARS: Dust = { colour: DUSTS.mars, much: 0.7 };
const MOON_HEAP: HeapKit = { look: EARTHS.moon, fresh: [ 0.1, 0.097, 0.09 ] }, MARS_HEAP: HeapKit = { look: EARTHS.mars, rough: [ 0.05, 0.6 ], fresh: [ 0.2, 0.08, 0.04 ] };
const ground = ( look: Look, dust: Dust ): Record<string, Wrap> => ( { ground: { as: 'wrap', look, form: { as: 'sheet' }, gap: 0, thick: 0 }, pad: poured( look, [ 3, 3 ], { screws: undefined } ), printed: { as: 'wrap', look, form: { as: 'printed', layer: 0.09, deep: 0.05 }, gap: 0, thick: 0.03, size: [ 1.2, 2.4 ], fine: 0.05 }, barrel: dusty( sheet( COATS.white, { wear: YELLOWED } ), dust ), end: dusty( blanket( WOVEN.white ), dust ), neck: dusty( sheet( OLD_ALLOY, { screws: undefined } ), dust ), ball: dusty( blanket( WOVEN.white ), dust ), 'cloth hull': dusty( blanket( WOVEN.white, {}, [ 0.55, 0.075, 0.008 ] ), dust ), foil: dusty( crinkled( FOILS.gold ), { ...dust, much: 0.3 * dust.much } ), amber: dusty( crinkled( FOILS.amber ), { ...dust, much: 0.3 * dust.much } ), silver: dusty( crinkled( FOILS.silver ), { ...dust, much: 0.3 * dust.much } ), black: dusty( crinkled( FOILS.black ), { ...dust, much: 0.3 * dust.much } ), plate: dusty( sheet( COATS.white ), dust ), grey: dusty( sheet( COATS.grey ), dust ), dark: sheet( COATS.black, { screws: undefined } ), red: dusty( sheet( COATS.red ), dust ), sandy: dusty( sheet( COATS.sand ), dust ), cloth: dusty( blanket( WOVEN.white ), dust ), glass: { as: 'wrap', look: CLEAR, form: { as: 'sheet' }, gap: 0.05, thick: 0.01, size: [ 1.6, 1.1 ], fine: 0.4 } } );
const based = ( earth: Look, printed: Look, dust: Dust, heap: HeapKit, more: Partial<SpaceKit> = {} ): SpaceKit => { const w = ground( earth, dust ); return { ...orbit, bars: irons( OLD_ALLOY, { dust: 0.4 }, { mast: rod( INOX ), column: box( COATS.white, { dust: 0.4 } ) } ), leads: ORBIT_LEADS, wraps: { ...w, other: w.plate, printed: { ...w.printed, look: printed } }, heaps: { other: heap }, things: { other: paletteOf( { cover: FOILS.gold, back: earth } ), stone: paletteOf( { back: earth } ), foot: paletteOf( { cover: FOILS.gold } ), tank: paletteOf( { body: WOVEN.white, cover: FOILS.gold } ), cells: paletteOf( { cells: DARK_CELL } ) }, ...more }; };
const moon = based( EARTHS.moon, EARTHS.moonprinted, MOON, MOON_HEAP ), mars = based( EARTHS.mars, EARTHS.marsprinted, MARS, MARS_HEAP );

/** the first ship there: foil on its lower half, thin sheet on the upper, nothing painted that need not be */
const lander: SpaceKit = { ...moon, bars: irons( OLD_ALLOY, undefined, { 'foil leg': rod( FOILS.gold ), 'dark leg': rod( FOILS.black ), ladder: rod( OLD_ALLOY ) } ), wraps: { ...moon.wraps, other: sheet( COATS.grey ), foil: crinkled( FOILS.gold, { size: [ 0.85, 0.75 ] } ), amber: crinkled( FOILS.amber, { size: [ 0.85, 0.75 ] } ), black: crinkled( FOILS.black, { size: [ 0.8, 0.9 ] } ), silver: sheet( OLD_ALLOY, { size: [ 0.75, 0.8 ] } ), grey: sheet( COATS.grey, { size: [ 0.7, 0.8 ], screws: { ...SCREW, apart: 0.12, wide: 0.014 } } ), metal: sheet( OLD_ALLOY, { screws: undefined } ), glass: sheet( DARK_GLASS, { screws: undefined, gap: 0 } ) } };
/** where thousands live: slag cast in blocks, ribs a street wide, glass, and inside it grass and white houses. Everything is seen from far off, so its points lie metres apart. */
const vast = ( look: Look, more: Partial<Wrap> = {} ): Wrap => ( { as: 'wrap', look, form: { as: 'sheet', bow: 0.1 }, gap: 0.8, thick: 0.6, fine: 4, under: COATS.dark, wear: { worn: 0.6 }, ...more } );
const colony: SpaceKit = { ...orbit, bars: irons( COATS.offwhite, undefined, { stay: rod( COATS.dark ), 'great rib': rod( COATS.offwhite ) } ), wraps: { other: vast( COATS.offwhite ), shield: vast( COATS.offwhite, { odd: { look: COATS.grey, share: 0.1 } } ), daylight: vast( DARK_GLASS, { gap: 1.4 } ), 'sky pane': vast( COATS.daylight, { gap: 0.6, under: undefined } ), mirror: vast( COATS.mirror, { size: [ 40, 60 ], gap: 1 } ), grass: vast( COATS.lawn, { gap: 0, thick: 0, under: undefined, fine: 1.5 } ), riser: vast( COATS.offwhite, { gap: 0.04, thick: 0, under: undefined, size: [ 3, 6 ] } ), water: vast( COATS.water, { gap: 0, thick: 0, under: undefined } ), house: vast( COATS.white, { gap: 0, thick: 0, under: undefined, form: { as: 'sheet', bow: 0 }, fine: 1 } ), 'house pane': vast( DARK_GLASS, { gap: 0.2, thick: 0, under: undefined, form: { as: 'sheet', bow: 0 }, fine: 1, size: [ 1.7, 1.6 ] } ) } };

// ---- on earth
const SALT: Wear = { rust: 0.22, rain: 0.5, worn: 0.5 }, KEPT: Wear = { rust: 0.06, rain: 0.35, worn: 0.4 };
const yard = ( look: Look, wear: Wear, more: Partial<SpaceKit> = {}, coats: Partial<SpaceKit[ 'wraps' ]> = {} ): SpaceKit => ( {
	...works( look, wear ), bars: irons( look, wear, more.bars as By<IronKit> ), vessels: { main: main( INOX, { rain: 0.3 } ), ...more.vessels },
	leads: strands( { other: [ ZINC, { rain: 0.4, dust: 0.3 } ], power: [ RUBBER, undefined, true ] }, ZINC ),
	wraps: { other: plate( look, [ 2.4, 1.5 ], wear ), concrete: poured( EARTHS.concrete, [ 3, 3 ] ), scorched: poured( EARTHS.scorched, [ 3, 3 ] ), apron: poured( EARTHS.concrete, [ 6, 6 ] ), steel: plate( look, [ 2.4, 1.5 ], wear ), ribs: ribbed( look ), white: plate( COATS.white, [ 2.4, 1.5 ], KEPT ), grey: plate( COATS.grey, [ 2.4, 1.5 ], wear ), dark: plate( COATS.dark, [ 2.4, 1.5 ], wear ), red: plate( COATS.red, [ 2.4, 1.5 ], wear ), yellow: plate( COATS.yellow, [ 2.4, 1.5 ], wear ), orange: plate( COATS.tankorange, [ 3, 3 ], { worn: 0.6 } ), glass: { ...plate( CLEAR, [ 1.2, 1.6 ], {} ), gap: 0.05 }, green: plate( COATS.green, [ 1.5, 1.2 ], KEPT ), ...coats },
	things: { other: paletteOf( { body: COATS.offwhite, second: COATS.grey, metal: ZINC, cover: WOVEN.old, signal: COATS.yellow, wear } ), ...more.things },
	...more.posts ? { posts: more.posts } : {}, ...more.fronts ? { fronts: more.fronts } : {},
} );

export const SPACE_LISTS = {
	orbit, seventies, colony, moon, lander, mars,
	pad: yard( COATS.tower, SALT, { bars: { arm: box( COATS.tower, SALT ), 'red chord': rod( COATS.towerred, SALT ), mast: rod( COATS.white, SALT ) } } ),
	oldpad: yard( COATS.green, KEPT, { bars: {} }, { rocket: plate( COATS.offwhite, [ 2.6, 2.1 ], { worn: 0.3 } ), 'grey rocket': plate( COATS.grey, [ 2.6, 2.1 ], { worn: 0.3 } ) } ),
	sea: yard( COATS.rigyellow, SALT, { bars: { 'red chord': rod( COATS.rigred, SALT ), 'derrick chord': angle( COATS.offwhite, SALT ), 'derrick ring': angle( COATS.offwhite, SALT ), 'derrick web': angle( COATS.offwhite, SALT ), 'crane chord': rod( COATS.offwhite, SALT ), 'crane web': rod( COATS.offwhite, SALT ), 'crane ring': rod( COATS.offwhite, SALT ) } }, { hull: plate( COATS.rigred, [ 3, 3 ], SALT ), column: plate( COATS.rigyellow, [ 3, 3 ], SALT ) } ),
	works: yard( COATS.grey, KEPT, { vessels: { main: main( INOX, { rain: 0.4 } ), column: main( INOX, { rain: 0.5 } ), ball: { look: COATS.white, wear: KEPT, thick: 0.02, lap: 0, fine: 0.1 } }, bars: { platform: angle( COATS.grey ) } }, { column: plate( INOX, [ 1.2, 2 ], { rain: 0.5 }, { gap: 0.004 } ), ball: plate( COATS.white, [ 2.4, 3 ], KEPT ), roof: plate( COATS.white, [ 2, 3 ], KEPT ) } ),
	dish: yard( COATS.white, KEPT, {}, { panel: plate( COATS.white, [ 2.2, 1.9 ], { worn: 0.2, rain: 0.2 }, { gap: 0.02 } ) } ),
	crane: yard( COATS.yellow, KEPT, {}, { other: plate( COATS.yellow, [ 3.2, 3 ], KEPT ) } ),
	cavern: yard( COATS.red, { worn: 0.2 }, { bars: { orange: box( COATS.orange ), blue: box( COATS.blue ), chamber: box( OLD_ALLOY ), beam: beam( COATS.yellow ) } }, { iron: plate( COATS.red, [ 3, 3 ], { worn: 0.2 }, { gap: 0.02 } ), chamber: plate( OLD_ALLOY, [ 2.4, 2 ], { worn: 0.2 }, { gap: 0.03 } ), copper: plate( FOILS.copper, [ 1, 1 ], { worn: 0.3 } ) } ),
	polar: { ...yard( COATS.grey, { worn: 0.3 }, {}, { ground: { as: 'wrap', look: WOVEN.white, form: { as: 'sheet' }, gap: 0, thick: 0 }, 'blue side': sheet( COATS.blue, { size: [ 2.4, 2.4 ], screws: undefined } ), 'red side': sheet( COATS.red, { size: [ 2.4, 2.4 ], screws: undefined } ), barrel: sheet( COATS.blue ), glass: { ...plate( CLEAR, [ 1.2, 1.2 ], {} ), gap: 0.05 } } ), leads: ORBIT_LEADS } as SpaceKit,
} as const satisfies Record<string, SpaceKit>;
export type SpaceList = keyof typeof SPACE_LISTS;
