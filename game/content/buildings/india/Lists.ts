// What buildings of India and of the lands east of it are made of: one list for each way of building. A list says
// nothing of a building's size or shape ( India.ts, East.ts ). The two halves share no list.
import type { Bundle, Carved, Colour, Inlay, InlayTint, Placed } from '../../../../packages/render/making.ts';
import { type Member, STANCES, lion as lionOf, person, sizedAs } from '../../../../packages/render/building.ts';
import type { Hewn } from '../Fitted.ts';
import type { MassKit } from '../Masses.ts';
import type { MouldBand } from '../Orders.ts';
import { FILLS } from '../ancient/Lists.ts';
import { DESERT_LISTS } from '../desert/Lists.ts';
import { BRICKWORK, PAVINGS, STILL, TILES, coursed as slabbed, garland, scrolls } from '../desert/Patterns.ts';
import { GYPSUM, MARBLE, spread } from '../desert/Stuffs.ts';
import { glazed } from '../Making.ts';
import type { BlockStair } from '../Masses.ts';
import type { Spread } from '../Skins.ts';
import { TRIBE } from '../Tribe.ts';
import type { Frieze, IndiaKit, Several } from './Building.ts';
import { type Dyes, cornerShrine, cushion, gablet, jewel, longShrine, lotusHead, nicheShrine, openBell, spire, upright, vase } from './Copies.ts';
import { boardVines, budOf, cellPost, crowned, flameGable, flamePorch, giant, godNiches, goldBell, gableField, goldGable, guardian, houseDoor, housePost, jewelPair, leaves, lionNiche, monsterGate, monsterNiche, monsterRow, porchPost, railJewel, sittingNiche, smallPagoda, snakeHood, squarePost, stairLion, stoneFace, threeHeads, towerTip, tuffFace, tuffPanel, turnedWindow, wallBoard, wallBud, wallCrown, wallMaidens, whiteLion, whitePillar, wing } from './EastPieces.ts';
import { type Look, crowd, cut, elephants, horses, procession } from './Figures.ts';
import { type BayPieces, HALL_PILLARS, bay, bayFoot, boughWoman, box, gateBeam, gateElephants, gateHead, goldTip, kiosk, limb, niche, nichePeople, nicheScreen, parapetShrines, pilaster, pinnacle, railBay, restingBull, riders, roseArch, roseWindow, roundCrest, shield, shut, sided, southHead, umbrellas, wellArch, wellOriel, wellPillar, wellStairs, wheel } from './Pieces.ts';
import { type Swept, curl, horn, neck, tongue } from './Roofs.ts';
import { BUFFSTONE, GOLD, GREYSTONE, INDIA_MATERIALS, LAVA, MOUNDSTONE, PAINTS, REDBRICK, SOUTH_GRANITE, TUFF, WELLSTONE, WHITE_MARBLE, coated, painted } from './Stones.ts';
import type { Quarry } from '../ancient/Stones.ts';

const hewn = ( name: string, { block }: Quarry, courses: readonly number[], long: readonly number[], more: Partial<Hewn> = {} ): Hewn => ( { as: 'hewn', name, block: { ...block, fine: 0.008 }, thick: 0.35, joint: [ 0.003, 0.003 ], courses, long, ...more } );
const mass = ( face: MassKit[ 'face' ], more: Partial<MassKit> = {} ): MassKit => ( { as: 'mass', face, top: face, ...more } ), stair = ( step: BlockStair[ 'step' ], more: Partial<BlockStair> = {} ): BlockStair => ( { as: 'blocks', step, side: step, ...more } );
/** A moulding by its members, drawn one high in all. */
const band = ( { cut: stone }: Quarry, members: readonly Member[], deep = 0.35 ): MouldBand => ( { as: 'moulding', members, deep, stone: { ...stone, fine: 0.012, chips: undefined }, long: 2.4 } );
const piece = ( of: Carved, variants = 1 ): Several => ( { as: 'several', of: [ of ], uneven: 0, variants } ), frieze = ( of: readonly Carved[], wide: number, more: Partial<Frieze> = {} ): Frieze => ( { as: 'frieze', of, wide, ...more } ), several = ( of: readonly Carved[], more: Partial<Several> = {} ): Several => ( { as: 'several', of, ...more } );

/** Something long and plain, that needs few points. */
const boards = ( look: Look ): Look => ( { ...look, fine: 0.012 } );
/** One coat in one colour over a whole wall; what lies in the dark behind an opening; a sheet of marble, and slabs of it. */
const spreadOf = ( name: string, colour: Colour ): Spread => ( { ...spread( name, { ...GYPSUM, skin: { ...GYPSUM.skin, beds: [ colour, colour.map( ( v ) => 0.92 * v ) as unknown as Colour, colour.map( ( v ) => 0.95 * v + 0.02 ) as unknown as Colour ] } } ), cell: 0.06 } ), DARK: Look = { ...painted( [ 0.016, 0.014, 0.012 ], 0 ), fine: 0.05 };
const MARBLE_SHEET = { ...GYPSUM, surface: 'marble', skin: { ...GYPSUM.skin, beds: [ ...MARBLE ] } }, WHITE_SLABS: Inlay = slabbed( [ 1.1, 0.66 ], [ { colours: MARBLE, rough: 0.4, gone: 0 }, { colours: [ [ 0.7, 0.68, 0.63 ], [ 0.75, 0.72, 0.68 ] ], rough: 0.42, gone: 0 } ], { across: 4, up: 6, odd: 0.3, of: { surface: 'marble', joint: 0.0012, edge: [ 0.0016, 0.001 ], leans: 0.0012, bed: { surface: 'marble', colour: [ 0.45, 0.42, 0.36 ], deep: 0.003 }, differ: 0.05 }, lengths: [ 0.8, 1, 1.25 ], seed: 31 } );

/** Lines that every tower of the first half has round it. */
const LINES = {
	slab: [ [ 'fillet', 0.08, 0.02 ], [ 'fillet', 0.72, 0.16 ], [ 'cyma', 0.2, 0.04 ] ], ledge: [ [ 'fillet', 0.3, 0.1 ], [ 'cavetto', 0.3, 0.3 ], [ 'fillet', 0.4, 0.34 ] ], roll: [ [ 'fillet', 0.14, 0.06 ], [ 'torus', 0.72, 0.3 ], [ 'fillet', 0.14, 0.06 ] ], lotus: [ [ 'fillet', 0.14, 0.4 ], [ 'reversa', 0.72, 0.06 ], [ 'fillet', 0.14, 0.04 ] ], groove: [ [ 'fillet', 1, 0.02 ] ],
	eave: [ [ 'cavetto', 0.2, 0.2 ], [ 'fillet', 0.1, 0.95 ], [ 'cyma', 0.6, 0.35 ], [ 'fillet', 0.1, 0.25 ] ], seat: [ [ 'fillet', 0.12, 0.1 ], [ 'slope', 0.72, 0.42 ], [ 'torus', 0.16, 0.48 ] ],
} as const satisfies Readonly<Record<string, readonly Member[]>>;
const lines = ( of: Quarry ) => Object.fromEntries( Object.entries( LINES ).map( ( [ k, m ] ) => [ k, band( of, m ) ] ) );
/** A square pillar with its foot, an eight-sided middle, a vase of leaves and brackets: 3 high. */
const pillar = ( look: Look ): Carved => cut( look, [ box( [ 0.62, 0.3, 0.62 ], [ 0, 0.15, 0 ] ), box( [ 0.46, 0.7, 0.46 ], [ 0, 0.6, 0 ] ), upright( shut( [ [ 0.92, 0.25 ], [ 1.75, 0.24 ] ] ), [ 0, 0, 0 ], { straight: true, section: sided( 8 ) } ), upright( shut( [ [ 1.72, 0.27 ], [ 1.8, 0.27 ], [ 1.86, 0.2 ], [ 2.02, 0.3 ], [ 2.18, 0.31 ], [ 2.3, 0.22 ], [ 2.36, 0.22 ] ] ) ), box( [ 0.62, 0.12, 0.62 ], [ 0, 2.42, 0 ] ), ...[ 0, 1 ].map( ( k ): Placed => ( { form: { kind: 'sawn', thick: 0.3, line: [ [ - 0.25, 2.46 ], [ 0.25, 2.46 ], [ 0.62, 2.78 ], [ 0.66, 3 ], [ - 0.66, 3 ], [ - 0.62, 2.78 ] ] }, turn: [ 0, k * Math.PI / 2, 0 ] } ) ) ], 0.014 );
/** A gable of horseshoes, one over another, with a figure's place in it: 2.4 wide, 3.6 high. */
const TOWER_GABLE: Placed[] = [ box( [ 2.2, 0.5, 0.5 ], [ 0, 0.25, 0 ] ), box( [ 1.7, 1, 0.4 ], [ 0, 0.9, 0 ] ), gablet( 1, 0.36, [ 0, 1.75, 0.05 ] ), gablet( 0.46, 0.3, [ - 0.88, 0.95, 0.12 ] ), gablet( 0.46, 0.3, [ 0.88, 0.95, 0.12 ] ), gablet( 0.42, 0.44, [ 0, 0.72, 0.14 ] ) ];

const list = ( kit: Omit<IndiaKit, 'walls'> & Partial<Pick<IndiaKit, 'walls'>> ): IndiaKit => ( { walls: { other: null as never }, openings: { other: null }, floors: { other: { as: 'paving', over: { of: PAVINGS.stone }, under: { of: PAVINGS.stone } } }, ...kit } );

/** the warm sandstone of the north */
const buff = ( () => {

	const look: Look = { ...BUFFSTONE.cut, chips: undefined }, small = hewn( 'buff block', BUFFSTONE, [ 0.42, 0.5, 0.38 ], [ 0.7, 0.95, 1.2 ] ), course = hewn( 'spire block', BUFFSTONE, [ 0.8 ], [ 0.7, 0.9, 1.1 ] );
	return list( {
		fill: FILLS.rubble, grounds: { other: mass( small ), spire: mass( course ), 'spire groove': mass( course ), 'roof slab': mass( course ), shade: { ...mass( small ), backs: {} } }, flights: { other: stair( small ) },
		bands: { ...lines( BUFFSTONE ), figures: frieze( crowd( 'graces', look ), 0.47, { least: 0.6 } ), elephants: frieze( elephants( look ), 1.42, { uneven: 0.5, least: 0.5 } ), procession: frieze( procession( look ), 0.86, { uneven: 0.5, least: 0.4 } ) },
		corbels: { 'half spire': piece( cut( look, spire( { half: 1, high: 4.7, courses: 15 } ), 0.014 ) ), spirelet: piece( cut( look, spire( { half: 1, high: 4.4, courses: 9 } ), 0.022 ) ), 'small arch': piece( cut( look, [ gablet( 0.34, 0.2, [ 0, 0.24, 0 ] ) ], 0.014 ) ), 'small roof': piece( cut( look, [ box( [ 1.5, 0.3, 1.5 ], [ 0, 0.15, 0 ] ), box( [ 1.15, 0.26, 1.15 ], [ 0, 0.42, 0 ] ), box( [ 0.8, 0.22, 0.8 ], [ 0, 0.66, 0 ] ), cushion( 0.42, 0.24, 0.8, 16 ), vase( 0.5, 1 ) ], 0.018 ) ), 'tower gable': piece( cut( look, TOWER_GABLE, 0.018 ) ), pillar: piece( pillar( look ) ), 'short pillar': piece( cut( look, [ box( [ 0.4, 0.24, 0.4 ], [ 0, 0.12, 0 ] ), box( [ 0.3, 1.1, 0.3 ], [ 0, 0.75, 0 ] ), box( [ 0.46, 0.12, 0.46 ], [ 0, 1.34, 0 ] ), box( [ 0.8, 0.26, 0.36 ], [ 0, 1.52, 0 ] ) ], 0.014 ) ),
			'tower head': piece( cut( look, [ upright( shut( [ [ - 0.1, 1.5 ], [ 0.1, 1.5 ], [ 0.14, 1.12 ], [ 0.5, 1.1 ] ] ), [ 0, 0, 0 ], { straight: true } ), cushion( 1.9, 0.95, 0.42, 34 ), upright( shut( [ [ 1.3, 1 ], [ 1.46, 1.1 ], [ 1.6, 0.7 ] ] ) ), cushion( 0.9, 0.4, 1.56, 22 ), vase( 1.7, 1.92 ) ], 0.03 ) ), 'roof bell': piece( cut( look, [ upright( shut( [ [ - 0.1, 0.8 ], [ 0.1, 0.8 ] ] ), [ 0, 0, 0 ], { straight: true } ), upright( [ [ 0.08, 0 ], [ 0.08, 0.95 ], [ 0.3, 0.98 ], [ 0.55, 0.8 ], [ 0.72, 0.4 ], [ 0.74, 0 ] ], [ 0, 0, 0 ], { ribs: { count: 26, deep: 0.08 } } ), cushion( 0.5, 0.24, 0.74, 18 ), vase( 0.8, 0.94 ) ], 0.022 ) ) },
	} );

} )();

// ---- the south
/** What a tower's storeys have between them there: a cornice like a wave, that carries small horseshoes. */
const WAVE: readonly Member[] = [ [ 'fillet', 0.12, 0.3 ], [ 'cavetto', 0.1, 0.5 ], [ 'fillet', 0.06, 1.05 ], [ 'ovolo', 0.5, 0.42 ], [ 'fillet', 0.22, 0.4 ] ];
/** Colours by turns, each on its own plaster. */
const hues = ( ...names: Array<keyof typeof PAINTS> ): Look[] => names.map( ( n ) => painted( PAINTS[ n ] ) );
/** The same for things whose pieces have colours of their own. */
const dyedIn = ( ...names: Array<keyof typeof PAINTS> ): Look[] => names.map( ( n ) => coated( PAINTS[ n ] ) );
const each = ( of: readonly Look[], piece_: ( look: Look, k: number ) => Carved ): Carved[] => of.map( piece_ );
const southern = ( stone: Quarry ) => { const look: Look = { ...stone.cut, chips: undefined }; return { bands: { ...lines( stone ), wave: band( stone, WAVE ), pilasters: frieze( [ pilaster( look ) ], 0.42, { every: true, uneven: 0.25, least: 0.4 } ), 'lion row': frieze( [ cut( look, sizedAs( lionOf(), 0.95 ), 0.013 ) ], 0.62, { every: true, uneven: 0.4 } ), 'elephant row': frieze( elephants( look ), 1.42, { uneven: 0.5 } ), 'horse row': frieze( horses( look ), 1.12, { uneven: 0.5 } ) }, corbels: { niche: several( [ 0, 1, 2, 3 ].map( ( k ) => niche( look, nichePeople( k ) ) ), { uneven: 0.3 } ), 'corner shrine': piece( cut( look, cornerShrine(), 0.016 ) ), 'niche shrine': piece( cut( look, nicheShrine(), 0.016 ) ), 'long shrine': piece( cut( look, longShrine(), 0.018 ) ), 'south head': piece( southHead( look ) ), 'resting bull': piece( restingBull( look ) ) } }; };
const granite = ( () => { const small = hewn( 'granite block', SOUTH_GRANITE, [ 0.6, 0.52, 0.66 ], [ 1.1, 1.5, 1.9 ] ); return list( { grounds: { other: mass( small ) }, flights: { other: stair( small ) }, ...southern( SOUTH_GRANITE ) } ); } )();
/** What painted people wear, and the colours a small shrine has beside its walls'. */
const HAIR = [ 0.03, 0.024, 0.02 ] as const, WEAR = ( [ 'red', 'yellow', 'green', 'cream', 'blue', 'violet', 'rose', 'sky', 'leaf' ] as const ).map( ( n ) => ( { cloth: PAINTS[ n ], gold: PAINTS[ n === 'yellow' ? 'red' : 'yellow' ], hair: HAIR } ) );
const dyes = ( ...[ trim, roof, arch, deep, tip ]: Array<keyof typeof PAINTS> ): Dyes => ( { trim: PAINTS[ trim ], roof: PAINTS[ roof ], arch: PAINTS[ arch ], deep: PAINTS[ deep ], tip: PAINTS[ tip ] } );
const SHRINES = [ dyes( 'rose', 'leaf', 'sky', 'red', 'yellow' ), dyes( 'cream', 'rose', 'yellow', 'blue', 'red' ), dyes( 'blue', 'green', 'cream', 'red', 'yellow' ), dyes( 'red', 'blue', 'leaf', 'violet', 'cream' ), dyes( 'yellow', 'violet', 'pink', 'blue', 'yellow' ), dyes( 'green', 'red', 'blue', 'yellow', 'yellow' ) ];
/** the same stone below, and over it plaster in every colour */
const paintedGate = ( () => {

	const south = southern( SOUTH_GRANITE ), small = hewn( 'granite block', SOUTH_GRANITE, [ 0.6, 0.52, 0.66 ], [ 1.1, 1.5, 1.9 ] ), skins = dyedIn( 'skin', 'blue', 'skin', 'cream', 'green', 'skin', 'pink', 'skin', 'sky', 'cream', 'skin', 'white', 'skin', 'leaf' ), wall = { ...spreadOf( 'painted plaster', PAINTS.rose ) }, line = ( name: keyof typeof PAINTS, members: readonly Member[] ): MouldBand => ( { ...band( SOUTH_GRANITE, members ), stone: { ...painted( PAINTS[ name ] ), fine: 0.012 } } );
	return list( {
		grounds: { other: mass( small ), 'painted wall': mass( wall ), dark: { as: 'whole', stone: DARK } }, flights: { other: stair( small ) },
		bands: { ...south.bands, crowd: frieze( crowd( 'graces', skins, 0.013, WEAR ), 0.46, { out: 0.02 } ), 'low crowd': frieze( [ ...crowd( 'sitting', dyedIn( 'skin', 'blue', 'cream', 'green' ), 0.013, WEAR ), ...crowd( 'folk', dyedIn( 'cream', 'skin', 'pink', 'skin' ), 0.013, WEAR ) ], 0.58 ), 'painted line': line( 'yellow', LINES.slab ), 'painted wave': line( 'sky', WAVE ) },
		corbels: { ...south.corbels, 'painted niche': several( each( dyedIn( 'sky', 'leaf', 'pink' ), ( look, k ) => niche( look, nichePeople( k, WEAR[ k ], PAINTS[ k === 1 ? 'blue' : 'skin' ] ), SHRINES[ 2 * k ] ) ), { uneven: 0.3 } ), 'painted guard': several( crowd( 'graces', dyedIn( 'blue', 'skin', 'green', 'skin', 'cream' ), 0.013, WEAR ) ), 'painted shrine': several( each( dyedIn( 'yellow', 'sky', 'pink', 'leaf', 'cream', 'blue' ), ( look, k ) => cut( look, k % 2 ? nicheShrine( SHRINES[ k ] ) : cornerShrine( SHRINES[ k ] ), 0.018 ) ), { uneven: 0.4 } ), 'painted roof': several( each( dyedIn( 'cream', 'pink', 'sky' ), ( look, k ) => cut( look, longShrine( undefined, undefined, SHRINES[ ( 2 * k + 1 ) % 6 ] ), 0.018 ) ), { uneven: 0.4 } ), 'gate head': piece( cut( coated( PAINTS.sky ), gateHead( SHRINES[ 5 ] ), 0.018 ) ) },
	} );

} )();

// ---- the mound, the tomb
const moundstone = ( () => {

	const look: Look = { ...MOUNDSTONE.cut, chips: undefined }, small = hewn( 'mound block', MOUNDSTONE, [ 0.24, 0.28, 0.2 ], [ 0.4, 0.55, 0.7 ] ), one = ( of: ( look: Look ) => Carved ) => piece( of( look ) );
	return list( {
		grounds: { other: mass( small ), 'gate pillar': { as: 'whole', stone: { ...look, fine: 0.014 } } }, flights: { other: stair( small ) },
		bands: { coping: band( MOUNDSTONE, [ [ 'fillet', 0.12, 0.42 ], [ 'fillet', 0.36, 0.46 ], [ 'ovolo', 0.52, 0.1 ] ], 0.5 ), 'gate folk': frieze( [ ...crowd( 'folk', look, 0.013 ), ...elephants( look ).slice( 0, 2 ).map( ( e ) => ( { ...e, form: { kind: 'joined' as const, of: sizedAs( e.form.kind === 'joined' ? e.form.of : [], 0.8 ), soft: 0 } } ) ) ], 0.5, { uneven: 0.6, least: 0.4 } ), 'gate line': band( MOUNDSTONE, [ [ 'fillet', 1, 0.5 ] ], 0.5 ) },
		corbels: { 'rail bay': one( railBay ), umbrellas: one( umbrellas ), 'gate elephants': one( gateElephants ), 'gate beam': one( gateBeam ), 'gate post': piece( cut( look, [ box( [ 0.3, 1.16, 0.3 ], [ 0, 0.5, 0 ] ), ...person( STANCES.standing, { head: 'cap', skirt: 0.5 } ) ], 0.014 ) ), 'gate woman': one( boughWoman ), 'gate wheel': one( wheel ), 'gate shield': one( shield ), 'gate rider': several( riders( look ) ) },
	} );

} )();
/** A flat inlay in marble: the stones of a drawing for tiles, each colour another stone; what was the ground is the marble itself. */
const JEWELS: InlayTint[] = [ MARBLE, [ [ 0.05, 0.16, 0.1 ], [ 0.07, 0.19, 0.12 ] ], [ [ 0.05, 0.13, 0.085 ], [ 0.09, 0.17, 0.11 ] ], [ [ 0.42, 0.09, 0.05 ], [ 0.5, 0.16, 0.07 ] ], [ [ 0.04, 0.036, 0.036 ] ], MARBLE, [ [ 0.06, 0.18, 0.1 ] ], MARBLE ].map( ( colours, k ) => ( { colours: colours as Colour[], rough: k % 5 ? 0.3 : 0.38, gone: 0 } ) );
const inMarble = ( of: Inlay ): Inlay => ( { ...of, surface: 'marble', tints: JEWELS, joint: 0.0006, edge: [ 0.0008, 0.0006 ], leans: 0.0006, bed: { surface: 'marble', colour: [ 0.6, 0.57, 0.5 ], deep: 0.001 } } );
const marble = ( () => {

	const slabs = WHITE_SLABS, wall = { as: 'faced', of: slabs, lining: MARBLE_SHEET } as const, base = DESERT_LISTS.tiled, vines = inMarble( scrolls( { wide: 2.6, ground: TILES.cobalt, vine: TILES.green, leaves: [ TILES.green, TILES.white, TILES.turquoise ], blossom: [ TILES.yellow, TILES.yellow ] } ) ), lay = ( of: Inlay, more: object = {} ) => ( { of, ...more } ), script = inMarble( garland( { wide: 1.5, ground: TILES.cobalt, vine: TILES.dark, fine: TILES.dark, leaves: [ TILES.dark, TILES.dark ], blossom: [ TILES.yellow, TILES.dark ], edge: [ TILES.dark, TILES.cobalt ] } ) ), look: Look = { ...WHITE_MARBLE.cut, chips: undefined };
	return { ...( base as unknown as IndiaKit ), grounds: { other: mass( { as: 'inlaid', name: 'marble slab', of: slabs } ), shade: { as: 'whole', stone: DARK } }, bands: { ...lines( WHITE_MARBLE ) }, corbels: { kiosk: piece( kiosk( look ) ), pinnacle: piece( pinnacle( look ) ), 'small pinnacle': piece( pinnacle( look ) ), 'niche screen': piece( nicheScreen( look ) ) }, walls: { other: wall, niche: { ...wall, faces: 'back' } }, floors: { other: { as: 'paving', over: { of: slabs }, under: { of: slabs }, rim: { of: slabs } }, water: { as: 'paving', over: { of: STILL } } }, vaults: { other: { as: 'domed', of: slabs } }, combs: { other: { surface: 'marble', fine: 0.02, facet: [ { colour: [ 0.76, 0.74, 0.69 ], rough: 0.4, gone: 0 } ], flat: { colour: [ 0.72, 0.7, 0.65 ], rough: 0.4, gone: 0 }, uneven: 0.002 } }, panels: { other: null, spandrel: lay( vines ), 'script band': lay( script, { across: true } ), 'plain band': null, 'flower band': lay( vines ), jamb: null, dado: null, nichewall: null }, openings: { ...( base.openings as object ), rope: null, alcove: { as: 'blind', of: { of: slabs }, set: 3.1 }, screen: { ...( base.openings as Record<string, object> ).screen, look: look, plan: { on: '6', angle: 60, wide: 0.42 }, rib: 0.05, rim: 0.12, set: 0.3 } } } as unknown as IndiaKit;

} )();

// ---- the west
const parts = ( { wall, lines: white, screens }: BayPieces, name: string, look: readonly [ Look, Look, Look ] ) => Object.fromEntries( ( [ [ name, wall, look[ 0 ] ], [ `${ name } lines`, white, look[ 1 ] ], [ `${ name } screens`, screens, look[ 2 ] ] ] as const ).filter( ( [ , of ] ) => of.length ).map( ( [ k, of, l ] ) => [ k, piece( cut( l, of, 0.012 ) ) ] ) );
const rose = ( () => {

	const pink: Look = painted( [ 0.56, 0.235, 0.145 ], 0.2 ), white: Look = painted( [ 0.74, 0.62, 0.52 ], 0.1 ), look = [ pink, white, painted( [ 0.5, 0.25, 0.17 ], 0.2 ) ] as const, small = parts( bay( 1.72, 0.5 ), 'small bay', look );
	return list( { grounds: { other: mass( spreadOf( 'rose plaster', [ 0.56, 0.235, 0.145 ] ) ) }, bands: { 'white line': { ...band( MOUNDSTONE, [ [ 'fillet', 0.3, 0.3 ], [ 'cavetto', 0.4, 0.8 ], [ 'fillet', 0.3, 0.9 ] ] ), stone: { ...white, fine: 0.012 } } }, corbels: { ...parts( bay( 2.1, 0.78 ), 'bay', look ), ...small, ...parts( bayFoot( 2.1, 0.78 ), 'bay foot', look ), ...parts( roseArch(), 'rose arch', look ), ...parts( roseWindow(), 'rose window', look ), 'round crest': piece( roundCrest( pink ) ), 'gold tip': piece( goldTip( GOLD ) ) } } );

} )();
const wellstone = ( () => {

	const look: Look = { ...WELLSTONE.cut, chips: undefined }, small = hewn( 'well block', WELLSTONE, [ 0.28, 0.34, 0.24 ], [ 0.45, 0.65, 0.85 ], { loose: [ 0.012, 0.008 ] } );
	return list( { grounds: { other: mass( small ), 'well roof': mass( spreadOf( 'lime roof', [ 0.52, 0.42, 0.3 ] ) ), 'well back': mass( spreadOf( 'rose lime', [ 0.5, 0.3, 0.2 ] ) ), shade: { as: 'whole', stone: DARK } }, bands: { 'well eave': band( WELLSTONE, [ [ 'fillet', 0.2, 0.25 ], [ 'slope', 0.35, 1.1 ], [ 'fillet', 0.1, 1.15 ], [ 'cyma', 0.35, 0.3 ] ] ) }, corbels: { 'well stairs': piece( wellStairs( look ), 5 ), 'well pillar': piece( wellPillar( look ) ), 'well arch': piece( wellArch( look ) ), 'well oriel': piece( wellOriel( look ) ) }, floors: { other: { as: 'paving', over: { of: PAVINGS.stone } }, 'green water': { as: 'paving', over: { of: { ...STILL, tints: [ { colours: [ [ 0.034, 0.06, 0.02 ] ], rough: 0.16 } ] } } } } } );

} )();
/** the grey brown granite of the hall of pillars, brick over it */
const bundles = ( () => {

	const look: Look = { ...SOUTH_GRANITE.cut, chips: undefined }, small = hewn( 'granite block', SOUTH_GRANITE, [ 0.5, 0.42 ], [ 1, 1.4 ] ), south = southern( SOUTH_GRANITE );
	return list( { grounds: { other: mass( small ), brick: mass( { as: 'inlaid', name: 'red brick', of: BRICKWORK.tan } ) }, flights: { other: stair( small ) }, bands: { ...south.bands, 'wave eave': band( SOUTH_GRANITE, [ [ 'fillet', 0.1, 0.55 ], [ 'cavetto', 0.14, 0.95 ], [ 'fillet', 0.08, 1.75 ], [ 'cyma', 0.52, 0.75 ], [ 'fillet', 0.16, 0.3 ] ], 0.6 ), 'brick shrines': frieze( parapetShrines( { ...REDBRICK.cut, chips: undefined } ), 1.25, { uneven: 0.5 } ) }, corbels: { 'bundle pillar': piece( HALL_PILLARS.bundle( look ) ), 'beast pillar': piece( HALL_PILLARS.beast( look ) ), 'plain pillar': piece( HALL_PILLARS.plain( look ) ) } } );

} )();

// ---- the east: the temples of the plain
/** What their walls have at foot and head: the same courses, the head a mirror of the foot. */
const EAST_LINES = {
	slab: LINES.slab, roll: LINES.roll, groove: LINES.groove, lotus: [ [ 'fillet', 0.12, 0.42 ], [ 'reversa', 0.7, 0.06 ], [ 'fillet', 0.18, 0.08 ] ], rising: [ [ 'fillet', 0.18, 0.06 ], [ 'cyma', 0.66, 0.4 ], [ 'fillet', 0.16, 0.44 ] ],
	'tier line': [ [ 'fillet', 0.12, 0.08 ], [ 'cavetto', 0.18, 0.26 ], [ 'fillet', 0.08, 0.3 ], [ 'ovolo', 0.22, 0.5 ], [ 'fillet', 0.2, 0.56 ], [ 'cyma', 0.2, 0.36 ] ],
} as const satisfies Readonly<Record<string, readonly Member[]>>;
const eastern = ( of: Quarry ) => Object.fromEntries( Object.entries( EAST_LINES ).map( ( [ k, m ] ) => [ k, band( of, m ) ] ) );
/** Pieces of stone with a rib along the middle of each, laid in rows up a vault: a roof that looks as if it were tiled. */
const ribbed = ( look: Look ): Swept => ( { as: 'swept', cover: { as: 'tiles', looks: [ look ], line: [ [ 0, - 0.5 ], [ 1, - 0.5 ], [ 1, 0.5 ], [ 0, 0.5 ] ], long: 0.62, wide: 0.42, thick: 0.13, shows: 0.55 }, ridge: { of: cut( look, [ box( [ 0.5, 0.2, 0.3 ], [ 0, 0, 0 ] ), limb( [ [ 0, 0.05, 0, 0.11 ], [ 0, 0.26, 0, 0.08 ], [ 0, 0.42, 0, 0.015 ] ] ) ], 0.018 ), long: 0.5 } } );
const greystone = ( () => {

	const look: Look = { ...GREYSTONE.cut, chips: undefined }, small = hewn( 'grey block', GREYSTONE, [ 0.42, 0.36, 0.48 ], [ 0.8, 1.1, 1.4 ], { loose: [ 0.012, 0.01 ] } ), one = ( of: ( look: Look ) => Carved ) => piece( of( look ) );
	return list( {
		grounds: { other: mass( small ), shade: { as: 'whole', stone: DARK } }, flights: { other: stair( small ) }, roofs: { other: ribbed( look ) },
		bands: { ...eastern( GREYSTONE ), maidens: frieze( wallMaidens( look, crowd( 'maidens', look ) ), 0.44, { uneven: 0.12, least: 0.5 } ) }, bars: { snake: { as: 'rod', look: boards( look ), long: 3 } },
		corbels: { bud: one( budOf ), 'flame gable': one( flameGable ), 'flame door': piece( flamePorch( look, 2.5, true ) ), 'flame porch': piece( flamePorch( look, 2.1 ) ), 'lotus head': piece( cut( look, lotusHead(), 0.02 ) ), 'turned window': one( turnedWindow ), 'square post': one( squarePost ), 'stair lion': one( stairLion ), 'stone face': one( stoneFace ), 'three heads': one( threeHeads ), giant: several( [ giant( look, 0 ), giant( look, 1 ) ] ), 'snake hood': one( snakeHood ), 'wall bud': one( wallBud ) },
	} );

} )();
// ---- the island of fire
const lava = ( () => {

	const look: Look = { ...LAVA.cut, chips: undefined }, small = hewn( 'lava block', LAVA, [ 0.24, 0.21, 0.27 ], [ 0.36, 0.5, 0.62 ], { loose: [ 0.01, 0.008 ] } ), one = ( of: ( look: Look ) => Carved ) => piece( of( look ) );
	return list( {
		fill: FILLS.rubble, grounds: { other: mass( small ) }, flights: { other: stair( small ) }, bands: { ...eastern( LAVA ), story: frieze( [ ...crowd( 'folk', look, 0.013 ), ...crowd( 'sitting', look, 0.013 ), ...elephants( look, 0.016 ).slice( 0, 1 ) ], 0.42, { uneven: 0.7, least: 0.4 } ), gods: frieze( godNiches( look, [ ...crowd( 'maidens', look ).slice( 0, 4 ), ...crowd( 'graces', look ).slice( 6, 8 ) ] ), 0.62, { uneven: 0.1 } ), 'monster row': frieze( [ monsterRow( look ) ], 1.5, { uneven: 0.2 } ), 'niche row': frieze( [ lionNiche( look ) ], 2.1, { uneven: 0.1, least: 0.4 } ) },
		corbels: { 'sitting niche': one( sittingNiche ), 'jewel pair': one( jewelPair ), 'monster gate': one( monsterGate ), 'stair lion': one( stairLion ), 'open bell': piece( cut( look, openBell( { r: 1, high: 2.1 } ), 0.018 ) ), 'great bell': piece( cut( look, openBell( { r: 1, high: 2.05, rows: 0 } ), 0.018 ) ), jewel: piece( cut( look, jewel(), 0.018 ) ), 'main jewel': piece( cut( look, jewel( 26 ), 0.016 ) ), 'monster niche': one( monsterNiche ), 'rail jewel': one( railJewel ) },
	} );

} )();
// ---- the golden bell
const gold = ( () => {

	const lime: Look = painted( [ 0.76, 0.73, 0.65 ], 0.08 ), wall = mass( spreadOf( 'white lime', [ 0.76, 0.73, 0.65 ] ) );
	return list( { grounds: { other: wall }, flights: { other: stair( hewn( 'marble step', WHITE_MARBLE, [ 0.3 ], [ 1.2, 1.6 ] ) ) }, bands: { ...eastern( WHITE_MARBLE ) }, corbels: { ...Object.fromEntries( Object.entries( goldBell( GOLD ) ).map( ( [ k, of ] ) => [ k, piece( of ) ] ) ), 'small pagoda': piece( smallPagoda( GOLD ) ), 'white lion': piece( whiteLion( lime ) ) } } );

} )();
// ---- the hall: tiles in fields of colour
const tint = ( beds: Colour[], low: Colour = [ 0.55, 0.45, 0.4 ], high: Colour = [ 1.3, 1.3, 1.4 ] ): Look => ( { ...glazed( beds, low, high, 0.05 ), marks: [] } );
const layered = ( () => {

	const orange = tint( [ [ 0.62, 0.225, 0.02 ], [ 0.68, 0.27, 0.03 ], [ 0.56, 0.19, 0.016 ] ] ), green = tint( [ [ 0.02, 0.15, 0.06 ], [ 0.03, 0.19, 0.08 ] ] ), gilded = ( of: readonly Placed[], fine = 0.011 ) => cut( GOLD, of, fine ), marbleWall = mass( { as: 'inlaid', name: 'marble slab', of: WHITE_SLABS } ), white: Look = { ...WHITE_MARBLE.cut, chips: undefined }, red: Look = painted( [ 0.3, 0.03, 0.02 ], 0.05 ), dark: Look = painted( [ 0.05, 0.045, 0.06 ], 0.05 );
	// ( a tile like a leaf: its foot is a point )
	const roofs = ( head: boolean ): Swept => ( { as: 'swept', cover: { as: 'tiles', looks: [ orange, green, orange ], borders: [ 0.75, 0.22 ], line: [ [ 0, 0 ], [ 0.3, - 0.5 ], [ 1, - 0.5 ], [ 1, 0.5 ], [ 0.3, 0.5 ] ], long: 0.36, wide: 0.2, thick: 0.018, shows: 0.2 }, bed: { look: boards( red ), wide: 0.6, thick: 0.05 }, ridge: head ? { of: cut( white, [ { form: { kind: 'run', long: 0.9, line: [ [ - 0.16, - 0.1 ], [ 0.16, - 0.1 ], [ 0.12, 0.08 ], [ 0.13, 0.16 ], [ - 0.13, 0.16 ], [ - 0.12, 0.08 ] ] } } ], 0.016 ), long: 0.9 } : undefined, verge: { of: gilded( tongue( 0.42, 0.42 ) ), long: 0.42 }, head: head ? { of: gilded( neck() ), size: 1.9 } : undefined, foot: { of: gilded( curl() ), size: 1.3 } } );
	return list( {
		grounds: { other: marbleWall, 'red beam': mass( spreadOf( 'red paint', [ 0.3, 0.03, 0.02 ] ) ), 'red ceiling': mass( spreadOf( 'red paint', [ 0.3, 0.03, 0.02 ] ) ) }, flights: { other: stair( hewn( 'marble step', WHITE_MARBLE, [ 0.17 ], [ 1.2, 1.6 ] ) ) }, roofs: { other: roofs( true ), 'glazed skirt': roofs( false ) }, bars: { 'gable board': { as: 'beam', look: boards( red ) } },
		bands: { ...eastern( WHITE_MARBLE ), 'gold line': { ...band( WHITE_MARBLE, EAST_LINES.rising ), stone: { ...GOLD, fine: 0.012 } }, 'white line': band( WHITE_MARBLE, EAST_LINES.lotus ) },
		corbels: { 'gold gable': piece( goldGable( GOLD ) ), 'gable field': piece( gableField( painted( [ 0.015, 0.07, 0.11 ], 0.04 ) ) ), 'white pillar': piece( whitePillar( white ) ), 'crowned window': piece( crowned( GOLD ) ), 'window leaves': piece( leaves( dark ) ), 'crowned door': piece( crowned( GOLD, true ) ), 'door leaves': piece( leaves( dark, true ) ), 'white lion': piece( whiteLion( white ) ) },
	} );

} )();
// ---- the island of temples
const SOFT_BRICK: Inlay = { ...BRICKWORK.tan, tints: BRICKWORK.tan.tints.map( ( t ): InlayTint => ( { ...t, colours: [ [ 0.42, 0.165, 0.085 ], [ 0.36, 0.135, 0.07 ], [ 0.47, 0.2, 0.105 ] ] } ) ) };
/** Tufts of the black hair of the sugar palm, as thick as an arm is long. */
const palm = ( long: number ): Bundle => ( { ...TRIBE.thatch.tuft, blade: 'palm hair', stalk: 'palm hair', blades: 210, stalks: 0, length: [ 0.94 * long, long ], width: [ 0.003, 0.009 ], held: [ 0.11, 0.02 ], foot: [ 0.11, 0.02 ], tips: [ 0.12, 0.024 ], bevel: 0.03, locks: { count: 5, drawn: 0.15 }, age: [ 0.1, 0.8 ], over: undefined, rows: 8 } );
const tuff = ( () => {

	const look: Look = { ...TUFF.cut, chips: undefined }, small = hewn( 'tuff block', TUFF, [ 0.2, 0.24 ], [ 0.4, 0.55, 0.7 ] ), one = ( of: ( look: Look ) => Carved ) => piece( of( look ) ), wood: Look = painted( [ 0.3, 0.07, 0.03 ], 0.15 );
	return list( { grounds: { other: mass( small ), 'red wall': mass( { as: 'inlaid', name: 'red brick', of: SOFT_BRICK } ), cell: mass( spreadOf( 'cell wood', [ 0.26, 0.07, 0.03 ] ) ) }, flights: { other: stair( small ) }, bands: { 'tuff line': band( TUFF, EAST_LINES[ 'tier line' ] ) }, corbels: { 'right wing': piece( wing( look, 1 ) ), 'left wing': piece( wing( look, - 1 ) ), 'tuff face': one( tuffFace ), 'tuff panel': one( tuffPanel ), 'wall crown': one( wallCrown ), guardian: one( guardian ), 'cell post': piece( cellPost( wood ) ), 'tower tip': piece( towerTip( look ) ) },
		roofs: { other: { as: 'swept', cover: { as: 'fibre', of: palm( 0.8 ), long: 0.8, wide: 0.22, thick: 0.05, shows: 0.2, butt: 4 }, bed: { look: boards( wood ), wide: 0.5, thick: 0.04 } } } } );

} )();
// ---- the house with the saddle
const saddle = ( () => {

	const brown: Look = painted( [ 0.2, 0.055, 0.03 ], 0.1 ), vines = hues( 'yellow', 'cream', 'leaf' ).map( ( l, k ): Look => k ? l : painted( [ 0.62, 0.36, 0.08 ], 0.1 ) ), dark: Look = painted( [ 0.1, 0.055, 0.035 ], 0.1 ), hornOf = cut( painted( [ 0.42, 0.4, 0.36 ], 0.1 ), horn( 0.55 ), 0.014 );
	return list( { grounds: { other: mass( spreadOf( 'house wood', [ 0.15, 0.06, 0.035 ] ) ) }, flights: { other: stair( hewn( 'step stone', LAVA, [ 0.18 ], [ 0.7, 0.9 ] ) ) }, bars: { 'gable mat': { as: 'beam', look: boards( brown ) } }, bands: { 'carved line': { ...band( BUFFSTONE, [ [ 'fillet', 0.2, 0.05 ], [ 'cavetto', 0.25, 0.16 ], [ 'fillet', 0.35, 0.18 ], [ 'ovolo', 0.2, 0.05 ] ] ), stone: { ...painted( [ 0.62, 0.36, 0.08 ], 0.1 ), fine: 0.012 } } },
		corbels: { 'carved panel': several( each( [ brown, dark, painted( PAINTS.red ) ], ( l ) => wallBoard( l ) ), { uneven: 0 } ), 'carved window': piece( wallBoard( brown, true ) ), 'panel vines': several( each( vines, ( l ) => boardVines( l ) ), { uneven: 0 } ), 'window vines': piece( boardVines( vines[ 0 ], true ) ), 'house post': piece( housePost( dark ) ), 'porch post': piece( porchPost( brown ) ), 'house door': piece( houseDoor( brown ) ) },
		roofs: { other: { as: 'swept', cover: { as: 'fibre', of: palm( 0.9 ), long: 0.9, wide: 0.24, thick: 0.045, shows: 0.26, butt: 3 }, bed: { look: boards( dark ), wide: 0.6, thick: 0.04 }, ridge: { of: cut( painted( [ 0.42, 0.4, 0.36 ], 0.1 ), [ { form: { kind: 'run', long: 0.62, line: [ [ - 0.14, - 0.1 ], [ 0.14, - 0.1 ], [ 0.08, 0.06 ], [ 0, 0.1 ], [ - 0.08, 0.06 ] ] } } ], 0.014 ), long: 0.6 }, verge: { of: cut( painted( [ 0.62, 0.36, 0.08 ], 0.1 ), [ box( [ 0.62, 0.28, 0.07 ], [ 0, - 0.06, 0 ] ), box( [ 0.62, 0.06, 0.1 ], [ 0, 0.08, 0 ] ) ], 0.012 ), long: 0.6 }, head: { of: hornOf, size: 1.7 } } } } );

} )();

export const INDIA = { materials: INDIA_MATERIALS, buff, granite, paintedGate, moundstone, marble, rose, wellstone, bundles, greystone, lava, gold, layered, tuff, saddle };
