// What the things of those who cultivate are made of, each with how fine one works in it and with what one draws on it:
// a list of an item names one of these and nothing else about its surface.
import { type Carved, type Colour, type ThinSheet, type Traced } from '../../../../packages/render/making.ts';
import { THIN, plainSkin } from '../../buildings/Making.ts';
import { GOLD, OLD_BRONZE, type Phase, ROCK, crystal, jade } from '../../buildings/cultivation/Looks.ts';
import type { Stuff } from '../makings/Kit.ts';
import { DRAWN, DYES, FORGED, GILT, HANDLED_BRONZE, POLISHED_STEEL, PORCELAIN, lacquered, papered } from '../Looks.ts';

type Look = Stuff[ 'look' ];
/** What a hot needle leaves: a brown line, and beside it the skin a little scorched. */
const BURNT: Traced = { surface: 'gourd', colours: [ [ 0.045, 0.018, 0.009 ], [ 0.19, 0.07, 0.02 ] ], rough: 0.5, high: 0.00002, fine: 0.0012, ragged: 0.25, pools: 0.35 };
/** Cobalt as it comes out of the fire: dark where the brush stood, and a wash of the same thinned with water. */
const BLUE: Traced = { surface: 'whiteGlaze', colours: [ [ 0.018, 0.036, 0.17 ], [ 0.13, 0.215, 0.44 ] ], rough: 0.09, high: 0.00002, fine: 0.00075, ragged: 0.22, pools: 0.4 };
/** A blade's pattern, etched dark. */
const ETCHED: Traced = { surface: 'gilt', colours: [ [ 0.062, 0.05, 0.034 ] ], rough: 0.62, high: 0.00002, fine: 0.004 };
const smooth = ( surface: string, beds: readonly Colour[], rough: readonly [ number, number ], more: Partial<Carved> = {} ): Look => ( {
	surface, edge: 0.001, wears: 0.05, fine: 0.0008, face: { grain: { length: 0.02, high: 0.00006, fall: 0.7, least: 0.002 } }, torn: {}, marks: [], fresh: { colour: [ 0.5, 0.35, 0.16 ], share: 0 },
	skin: plainSkin( [ ...beds ], { differ: 0.06, drift: [ 0.08, 0.2 ], mottle: [ [ 0.03, 0.16 ], [ 0.007, 0.08 ] ], grime: { colour: [ 0.2 * beds[ 0 ][ 0 ], 0.18 * beds[ 0 ][ 1 ], 0.2 * beds[ 0 ][ 2 ] ], most: 0.5, from: 0.1 }, coats: [ { colour: [ [ 0.6 * beds[ 0 ][ 0 ], 0.5 * beds[ 0 ][ 1 ], 0.5 * beds[ 0 ][ 2 ] ], [ 0.45 * beds[ 0 ][ 0 ], 0.36 * beds[ 0 ][ 1 ], 0.4 * beds[ 0 ][ 2 ] ] ], share: 0.2, cover: 0.45, length: 0.03, roughness: rough[ 0 ] } ], roughness: rough } ), ...more,
} );
const glazedIn = ( low: Colour, high: Colour ): Look => { const [ glass ] = PORCELAIN.layers!; return { ...PORCELAIN, skin: plainSkin( [ [ 0.55, 0.5, 0.43 ] ], { roughness: [ 0.7, 0.2 ] } ), layers: [ { ...glass, thick: 0.0003, ran: { low, high }, skin: { ...glass.skin, beds: [ low.map( ( v, k ) => ( v + high[ k ] ) / 2 ) as unknown as Colour, low ] } } ] }; };
/** The same with its uppermost skin rougher: metal rubbed with ash and not with oil. */
const satin = ( look: Look, roughness: readonly [ number, number ] ): Look => ( { ...look, skin: look.layers ? look.skin : { ...look.skin, roughness }, layers: look.layers?.map( ( l ) => ( { ...l, skin: { ...l.skin, roughness, coats: l.skin.coats.map( ( c ) => ( { ...c, roughness: roughness[ 0 ] } ) ) } } ) ) } );
const jaded = ( tint: Parameters<typeof jade>[ 0 ], rust = 0.05 ): Stuff => ( { look: { ...jade( tint, { fine: 0.0006, rust } ), edge: 0.0008 }, up: 0.001, line: 0.00042, ink: DRAWN.gold } );
const metal = ( look: Look, ink: Traced = DRAWN.gold ): Stuff => ( { look, up: 0.00085, line: 0.0005, ink } );
const lacquer = ( colour: Colour ): Stuff => ( { look: lacquered( colour, { fine: 0.001 } ), up: 0.0006, line: 0.0005, ink: { ...DRAWN.gold, colours: [ GOLD, [ 0.5 * GOLD[ 0 ], 0.5 * GOLD[ 1 ], 0.45 * GOLD[ 2 ] ] ], fine: 0.0008 }, outline: 0.0006 } );

export const STUFFS = {
	bronze: metal( HANDLED_BRONZE ), darkBronze: metal( { ...OLD_BRONZE, fine: 0.0006 } ), gilt: metal( GILT ), /** all of gold, or so small that none has come off */ gold: metal( { ...GILT, fine: 0.0004, layers: GILT.layers!.map( ( l ) => ( { ...l, off: { ...l.off, share: 0 } } ) ) } ), steel: { ...metal( satin( POLISHED_STEEL, [ 0.34, 0.12 ] ), ETCHED ), up: 0.0004, line: 0.0004 }, iron: metal( FORGED ),
	blackIron: metal( { ...FORGED, layers: undefined, skin: plainSkin( [ [ 0.042, 0.042, 0.046 ], [ 0.055, 0.054, 0.058 ], [ 0.032, 0.032, 0.036 ] ], { mottle: [ [ 0.012, 0.2 ], [ 0.003, 0.15 ] ], edge: 0.5, roughness: [ 0.66, 0.2 ] } ), fine: 0.0008 } ),
	silver: metal( { ...POLISHED_STEEL, skin: plainSkin( [ [ 0.62, 0.6, 0.55 ] ], { grime: { colour: [ 0.06, 0.055, 0.05 ], most: 0.9, from: 0.05 }, roughness: [ 0.3, 0.15 ] } ), layers: undefined } ),
	whiteJade: jaded( 'fat' ), leafJade: jaded( 'leaf' ), darkJade: jaded( 'spinach' ), seaJade: jaded( 'sea' ), inkJade: jaded( 'ink' ),
	blueAndWhite: { look: PORCELAIN, up: 0.0001, line: 0.00034, ink: BLUE, outline: 0.0002 }, celadon: { look: glazedIn( [ 0.24, 0.4, 0.32 ], [ 0.5, 0.62, 0.52 ] ), up: 0.0009, line: 0.0006, ink: DRAWN.gold }, skyGlaze: { look: glazedIn( [ 0.3, 0.44, 0.5 ], [ 0.55, 0.66, 0.68 ] ), up: 0.0009, line: 0.0006, ink: DRAWN.gold },
	gourd: { look: smooth( 'gourd', [ [ 0.34, 0.145, 0.04 ], [ 0.29, 0.115, 0.032 ], [ 0.4, 0.185, 0.055 ] ], [ 0.2, 0.1 ], { fine: 0.0013, warped: { length: 0.07, high: 0.0014 } } ), up: 0.0001, line: 0.00045, ink: BURNT, outline: 0.00034 },
	bone: { look: smooth( 'gourd', [ [ 0.62, 0.53, 0.37 ], [ 0.56, 0.46, 0.3 ], [ 0.7, 0.62, 0.46 ] ], [ 0.34, 0.15 ], { warped: { length: 0.05, high: 0.0012 } } ), up: 0.0006, line: 0.0005, ink: { ...DRAWN.cinnabar, fine: 0.0007 } },
	redLacquer: lacquer( [ 0.24, 0.02, 0.014 ] ), blackLacquer: lacquer( [ 0.02, 0.018, 0.018 ] ), brownLacquer: lacquer( [ 0.1, 0.034, 0.018 ] ), peachWood: { ...lacquer( [ 0.27, 0.11, 0.045 ] ), ink: { ...DRAWN.cinnabar, fine: 0.0007 } },
	redPill: { look: lacquered( [ 0.4, 0.05, 0.02 ], { fine: 0.0005, wears: 0.02, layers: undefined, skin: plainSkin( [ [ 0.33, 0.045, 0.02 ], [ 0.4, 0.07, 0.03 ] ], { mottle: [ [ 0.004, 0.2 ], [ 0.0012, 0.15 ] ], roughness: [ 0.5, 0.15 ] } ) } ), up: 0.0004, line: 0.00035, ink: DRAWN.gold }, goldPill: { ...metal( { ...GILT, fine: 0.0003 } ), up: 0.0005, line: 0.0003 }, pearl: { look: { ...jade( 'fat', { rust: 0 } ), skin: plainSkin( [ [ 0.78, 0.75, 0.7 ], [ 0.76, 0.72, 0.71 ] ], { roughness: [ 0.14, 0.03 ] } ), layers: undefined }, up: 0.0003, line: 0.0004, ink: DRAWN.gold },
	redSilk: { look: { ...lacquered( DYES.crimson ), surface: 'dyedSilk', layers: undefined, skin: { ...lacquered( DYES.crimson ).skin, beds: [ DYES.crimson ], roughness: [ 0.62, 0.1 ] }, warped: { length: 0.006, high: 0.0007 } }, up: 0.0003, line: 0.0004, ink: DRAWN.goldThread },
	/** glazed as roof tiles are, deep green */
	greenGlaze: { look: glazedIn( [ 0.012, 0.06, 0.042 ], [ 0.05, 0.16, 0.11 ] ), up: 0.0009, line: 0.0006, ink: DRAWN.gold },
	/** a cane of bamboo, rubbed brown by hands */
	bamboo: { look: smooth( 'bamboo', [ [ 0.21, 0.1, 0.034 ], [ 0.16, 0.07, 0.024 ], [ 0.27, 0.14, 0.05 ] ], [ 0.28, 0.12 ], { fine: 0.0009 } ), up: 0.0006, line: 0.0005, ink: DRAWN.ink },
	/** a mat of split bamboo, some summers old */
	matting: { look: smooth( 'bamboo', [ [ 0.3, 0.2, 0.09 ], [ 0.25, 0.16, 0.07 ], [ 0.36, 0.25, 0.12 ] ], [ 0.6, 0.15 ] ), up: 0.0022, line: 0.0024, ink: DRAWN.ink },
	/** stretched over a drum */
	rawhide: { look: smooth( 'parchment', [ [ 0.62, 0.48, 0.3 ], [ 0.55, 0.41, 0.24 ], [ 0.68, 0.55, 0.36 ] ], [ 0.5, 0.15 ], { fine: 0.0014 } ), up: 0.0001, line: 0.0006, ink: { ...DRAWN.cinnabar, fine: 0.0014 } },
	leather: { look: smooth( 'leather', [ [ 0.075, 0.034, 0.019 ], [ 0.06, 0.027, 0.016 ], [ 0.09, 0.042, 0.023 ] ], [ 0.46, 0.2 ] ), up: 0.0008, line: 0.0006, ink: DRAWN.gold },
	/** feathers of a crane, and of a black bird */
	whiteFeather: { look: smooth( 'silk', [ [ 0.74, 0.73, 0.7 ], [ 0.7, 0.68, 0.64 ] ], [ 0.62, 0.1 ] ), up: 0.0003, line: 0.0003, ink: DRAWN.ink }, blackFeather: { look: smooth( 'silk', [ [ 0.03, 0.032, 0.042 ], [ 0.022, 0.023, 0.03 ] ], [ 0.42, 0.12 ] ), up: 0.0003, line: 0.0003, ink: DRAWN.gold },
	/** paper laid double over ribs, sprinkled with gold or left as it is */
	goldPaper: { look: smooth( 'paper', [ [ 0.62, 0.4, 0.13 ], [ 0.56, 0.35, 0.1 ] ], [ 0.42, 0.12 ] ), up: 0.0001, line: 0.0008, ink: { ...DRAWN.cinnabar, fine: 0.0009 } }, whitePaper: { look: smooth( 'whitePaper', [ [ 0.74, 0.69, 0.58 ], [ 0.7, 0.64, 0.52 ] ], [ 0.8, 0.1 ] ), up: 0.0001, line: 0.0008, ink: { ...DRAWN.ink, fine: 0.0009 } },
	/** the stone ink is ground on */
	inkStone: { look: smooth( 'blackStone', [ [ 0.075, 0.04, 0.042 ], [ 0.06, 0.034, 0.038 ], [ 0.09, 0.05, 0.05 ] ], [ 0.42, 0.18 ] ), up: 0.001, line: 0.0007, ink: DRAWN.gold },
	/** gold on silk */
	embroidery: { look: GILT, up: 0.0001, line: 0.0006, ink: DRAWN.goldThread },
} as const satisfies Record<string, Stuff>;
export const crystalStuff = ( phase: Phase, fine = 0.0006 ): Stuff => ( { look: crystal( phase, fine ), up: 0.0004, line: 0.0004, ink: DRAWN.gold } );
export const ORE: Look = { ...ROCK, fine: 0.0022, edge: 0.004, warped: { length: 0.04, high: 0.009 }, face: { ...ROCK.face } };

export const PAPERS = { yellow: papered( [ 0.66, 0.41, 0.075 ], { thick: 0.00034, fine: 0.0014 } ), red: papered( [ 0.42, 0.035, 0.022 ], { thick: 0.00034, fine: 0.0014 } ), white: papered( [ 0.72, 0.66, 0.52 ], { thick: 0.00034, fine: 0.0016 } ), old: papered( [ 0.47, 0.34, 0.18 ], { thick: 0.0005, fine: 0.0018 } ), blue: papered( [ 0.03, 0.06, 0.13 ], { thick: 0.0008, fine: 0.0016 } ) } as const;
/** A thin plate of a stuff as one of the slips of a book. */
export const plateOf = ( { look }: Stuff, wide: number, thick: number ) => ( { ...THIN, surface: look.surface, skin: look.layers?.[ 0 ]?.skin ?? look.skin, waves: [], wide, thick, fine: 0.0014, along: 0.012 } satisfies ThinSheet & { wide: number } );
