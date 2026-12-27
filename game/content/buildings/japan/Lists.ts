// What the houses of Japan are made of: one list for each way of building, over the common stock and Japan's own
// tiles, covers and stones.
//
// Wood is hardly ever painted. It goes grey in the rain, brown in the smoke, and only a shrine's gate and a hall in
// the old court's manner are red; what is white is lime, and it lies over the very rafters where fire is feared.
import { type Carved, type PartMaterial, type Point } from '../../../../packages/render/building.ts';
import { type CoatedTimber, treated } from '../Laying.ts';
import { ADZED, kept, wood } from '../Making.ts';
import { type RoofKit as Covering } from '../europe/Coverings.ts';
import { EUROPE_ROOFS } from '../europe/Roofs.ts';
import { type HouseKit } from '../china/Building.ts';
import { CAPS } from '../china/Caps.ts';
import { type Joinery } from '../china/Joinery.ts';
import { HOUSES, boards, carpentered, inWood, limed, plainly } from '../china/Lists.ts';
import { type WoodRail } from '../china/Railings.ts';
import { ROOFS, type RoofWood } from '../china/Roofs.ts';
import { STONES } from '../china/Stones.ts';
import { WALLS } from '../china/Walls.ts';
import { PIECE } from '../china/Woods.ts';
import { type JapanKit } from './Building.ts';
import { JAPAN_COVERS } from './Covers.ts';
import { JAPAN_STONES } from './Stones.ts';
import { JAPAN_ROOFS } from './Tiles.ts';

const WOOD = {
	// planed and never oiled, a few winters old; the same after a thousand years; smoked and wiped with soot in oil; burnt black so that it neither burns nor rots
	Fresh: wood( [ 0.6, 0.46, 0.29 ], [ 0.5, 0.35, 0.2 ], [ 0.62, 0.46, 0.29 ], [ 0.2, 0.1, 0.05 ], { late: 0.2, proud: 0.6, streaks: 0.25, gloss: 0.55, shine: 0.34 } ),
	Grey: wood( [ 0.3, 0.245, 0.185 ], [ 0.235, 0.18, 0.13 ], [ 0.32, 0.255, 0.19 ], [ 0.09, 0.06, 0.04 ], { late: 0.34, proud: 1.2, streaks: 0.45 } ),
	Old: wood( [ 0.17, 0.115, 0.075 ], [ 0.115, 0.075, 0.05 ], [ 0.165, 0.11, 0.072 ], [ 0.045, 0.028, 0.02 ], { late: 0.36, proud: 1.2, streaks: 0.5 } ),
	Smoked: wood( [ 0.088, 0.054, 0.036 ], [ 0.058, 0.035, 0.025 ], [ 0.082, 0.05, 0.034 ], [ 0.022, 0.014, 0.01 ], { late: 0.2, proud: 0.7, streaks: 0.4, gloss: 0.5, shine: 0.36 } ),
	Charred: wood( [ 0.022, 0.021, 0.021 ], [ 0.015, 0.0145, 0.015 ], [ 0.03, 0.029, 0.029 ], [ 0.012, 0.011, 0.011 ], { late: 0.5, proud: 2.2, streaks: 0.3, gloss: 0.5, shine: 0.4 } ),
	Vermilion: wood( [ 0.47, 0.082, 0.028 ], [ 0.4, 0.062, 0.022 ], [ 0.45, 0.076, 0.027 ], [ 0.17, 0.034, 0.016 ], { late: 0.06, streaks: 0.22 } ),
	Bark: wood( [ 0.135, 0.092, 0.064 ], [ 0.096, 0.064, 0.045 ], [ 0.15, 0.105, 0.075 ], [ 0.05, 0.034, 0.025 ], { late: 0.5, proud: 1.6, streaks: 0.7, fibres: 60 } ),
	Shingle: wood( [ 0.235, 0.2, 0.165 ], [ 0.18, 0.15, 0.12 ], [ 0.25, 0.215, 0.175 ], [ 0.08, 0.06, 0.05 ], { late: 0.4, proud: 1.2, streaks: 0.7 } ),
};
type Kind = keyof typeof WOOD;
type Aged = { soft: readonly [ number, number, number ]; hard: readonly [ number, number, number ] };
/** What each comes to: dry under an eave, and out in the rain. Soot, coal and cinnabar stay what they are, only duller. */
const AGED: Partial<Record<Kind, readonly [ dry: Aged, rained: Aged ]>> = {
	Fresh: [ { soft: [ 0.36, 0.235, 0.13 ], hard: [ 0.43, 0.29, 0.165 ] }, { soft: [ 0.29, 0.25, 0.2 ], hard: [ 0.4, 0.35, 0.285 ] } ],
	Grey: [ { soft: [ 0.2, 0.158, 0.115 ], hard: [ 0.285, 0.23, 0.17 ] }, { soft: [ 0.17, 0.155, 0.136 ], hard: [ 0.3, 0.276, 0.244 ] } ],
	Old: [ { soft: [ 0.095, 0.06, 0.039 ], hard: [ 0.15, 0.098, 0.063 ] }, { soft: [ 0.105, 0.088, 0.073 ], hard: [ 0.2, 0.17, 0.14 ] } ],
	Smoked: [ { soft: [ 0.05, 0.031, 0.022 ], hard: [ 0.084, 0.053, 0.037 ] }, { soft: [ 0.07, 0.056, 0.047 ], hard: [ 0.13, 0.107, 0.09 ] } ],
	Charred: [ { soft: [ 0.017, 0.0165, 0.017 ], hard: [ 0.031, 0.03, 0.03 ] }, { soft: [ 0.028, 0.027, 0.027 ], hard: [ 0.055, 0.053, 0.052 ] } ],
	Vermilion: [ { soft: [ 0.38, 0.06, 0.021 ], hard: [ 0.43, 0.075, 0.027 ] }, { soft: [ 0.36, 0.085, 0.045 ], hard: [ 0.42, 0.115, 0.066 ] } ],
	Bark: [ { soft: [ 0.085, 0.056, 0.039 ], hard: [ 0.135, 0.093, 0.066 ] }, { soft: [ 0.092, 0.079, 0.066 ], hard: [ 0.165, 0.145, 0.122 ] } ],
};
const grownOld = ( name: Kind, side: Parameters<typeof kept>[ 0 ] ): PartMaterial => { const n = kept( side ), aged = AGED[ name ]; return aged ? { ...n, weathering: { ...n.weathering, browned: aged[ 0 ], greyed: aged[ 1 ] } } : n; };
// (straw that has lain in the rain for ten winters: grey, a little brown where it is torn)
const DRY = ( name: 'straw' | 'strawLeaf' ): PartMaterial => { const n = EUROPE_ROOFS.materials[ name ] as Extract<PartMaterial, { kind: 'rind' }>; return { ...n, weathering: { ...n.weathering, bleached: [ 0.3, 0.275, 0.232 ], bleach: 1.2, ages: 0.12 }, ages: [ [ 0.55, 0.47, 0.34 ], [ 0.5, 0.42, 0.3 ], [ 0.43, 0.352, 0.25 ], [ 0.35, 0.284, 0.205 ], [ 0.25, 0.202, 0.15 ], [ 0.12, 0.096, 0.074 ] ] } as PartMaterial; };
const MATERIALS: Record<string, PartMaterial> = Object.fromEntries( Object.entries( WOOD ).flatMap( ( [ name, [ side, end ] ] ) => [ [ `japan${ name }`, grownOld( name as Kind, side ) ], [ `japan${ name }End`, end ] ] ) );
/** Taken out of the red lacquer it was drawn in, and cut from another wood. */
const cutFrom = <T extends CoatedTimber>( { coat: _coat, ...n }: T, name: Kind ): T => treated( n as T, of( name ) );
const of = ( name: Kind ) => ( { wood: `japan${ name }`, end: `japan${ name }End` } ), piece = ( name: Kind, high = 0.1, wide = 0.1 ): CoatedTimber => ( { ...PIECE, ...of( name ), size: [ 1, high, wide ] } );
const timbers = ( main: Kind, small: Kind = main ): RoofWood => { const { round, square, board, strip, purlin, post } = ROOFS.grey.wood; return { squared: true, round: treated( round, of( small ) ), square: treated( square, of( small ) ), board: treated( board, of( small ) ), strip: treated( strip, of( small ) ), purlin: treated( purlin, of( main ) ), post: treated( post, of( main ) ) }; };
/** Lime over the rafters, the boards on them and the strips along the eave; the posts stay bare. */
const limedOver = ( n: RoofWood ): RoofWood => { const on = <T extends CoatedTimber>( t: T ): T => treated( t, JAPAN_ROOFS.lime ); return { ...n, round: on( n.round ), square: on( n.square ), board: on( n.board ), strip: on( n.strip ), purlin: on( n.purlin ) }; };

// ---- what closes an opening: paper on a wide lattice, slats toward the street, thick bars of plaster
const { paper } = HOUSES.north.joinery, joinery = ( frame: Kind, stick: Kind = frame ): Joinery => { const { bench, plank, stile } = HOUSES.hills.joinery, on = ( t: CoatedTimber, k = frame ) => cutFrom( t, k ); return { frame: on( piece( frame ) ), stile: on( stile, stick ), stick: { ...on( HOUSES.hills.joinery.stick, stick ), size: [ 1, 0.011, 0.02 ] }, lattice: 'panes', leaf: 1.95, pane: 1.3, skirt: 0.22, paper, most: 1.9, plank: on( plank ), bench: { seat: on( bench.seat ), rail: on( bench.rail ), rib: on( bench.rib ) } }; };
const slatted = ( n: Joinery, name: Kind ): Joinery => ( { ...n, frame: treated( n.frame, of( name ) ), stile: treated( n.stile, of( name ) ), stick: { ...treated( n.stick, of( name ) ), size: [ 1, 0.024, 0.034 ] }, lattice: 'slats', fixed: true, paper: undefined } );
const LIMED = ( n: Joinery ): Joinery => { const on = ( t: CoatedTimber ) => treated( t, JAPAN_ROOFS.lime ); return { ...n, frame: on( n.frame ), stile: on( n.stile ), stick: { ...on( n.stick ), size: [ 1, 0.042, 0.05 ] }, lattice: 'bars', fixed: true, paper: undefined }; };

// ---- walls: white lime; clay with chopped straw in it, brown or the ochre of a townhouse; planks laid level or upright
// (rain has washed clay a little paler here and there; nothing of the streaks of a wall that is a hundred winters old)
type Colour = readonly [ number, number, number ];
const darker = ( [ a, b, c ]: Colour, k: number ): Colour => [ a * k, b * k, c * k ], clay = ( beds: readonly Colour[] ) => limed( { ...JAPAN_ROOFS.limed, beds, differ: 0.03, mottle: [ [ 0.02, 0.07 ], [ 0.005, 0.09 ] ], coats: [ { colour: [ darker( beds[ 0 ], 1.16 ), darker( beds[ 1 ], 1.12 ) ], share: 0.3, cover: 0.35, length: 0.5, streak: 2, roughness: 0.95 }, { colour: [ darker( beds[ 0 ], 0.72 ), darker( beds[ 1 ], 0.68 ) ], share: 0.16, cover: 0.3, length: 0.3, streak: 3, roughness: 0.95 } ] } as typeof WALLS.white.skin );
const WHITE = limed( { ...WALLS.white.skin, coats: [ { colour: [ [ 0.6, 0.58, 0.52 ], [ 0.5, 0.485, 0.44 ] ], share: 0.2, cover: 0.35, length: 0.6, streak: 3, roughness: 0.94 }, { colour: [ [ 0.3, 0.3, 0.27 ], [ 0.2, 0.2, 0.18 ] ], share: 0.14, cover: 0.5, length: 0.07, streak: 7, sharp: 1.3, gather: [ 0.3, 0.6 ], from: [ 0.5, 1.08 ], roughness: 0.95 } ] } as typeof WALLS.white.skin ), OCHRE = clay( [ [ 0.42, 0.31, 0.17 ], [ 0.375, 0.27, 0.145 ], [ 0.46, 0.35, 0.2 ] ] ), YELLOW = clay( [ [ 0.5, 0.345, 0.155 ], [ 0.455, 0.31, 0.135 ], [ 0.545, 0.385, 0.18 ] ] );
const wall = ( front: ReturnType<typeof limed> | ReturnType<typeof boards>, back = front ) => ( { as: 'skins' as const, front, back } ), planks = ( name: Kind, level = false ) => boards( piece( name ), level );

// ---- the ground: posts on flat stones as the river left them
const PEBBLE: Carved = { ...( ( { form: _form, ...look } ) => look )( STONES.cheek ), chips: undefined, fine: 0.006, form: { kind: 'ball', size: [ 0.62, 0.24, 0.56 ] } };
/** What hangs in the point of a gable: a leaf with its lobes turned in, a boss of six sides on it. */
const PENDANT: Carved = ( () => {

	const half: Point[] = [ [ 0, - 0.5 ], [ 0.05, - 0.46 ], [ 0.13, - 0.4 ], [ 0.21, - 0.36 ], [ 0.25, - 0.27 ], [ 0.2, - 0.2 ], [ 0.12, - 0.22 ], [ 0.13, - 0.13 ], [ 0.2, - 0.05 ], [ 0.2, 0.06 ], [ 0.12, 0.12 ] ], six = Array.from( { length: 6 }, ( _, i ): Point => [ 0.055 * Math.cos( i * Math.PI / 3 ), 0.055 * Math.sin( i * Math.PI / 3 ) - 0.06 ] ).flatMap( ( p ) => [ p, p ] );
	return { ...JAPAN_ROOFS.lime, edge: 0.006, fine: 0.003, form: { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'sawn', thick: 0.05, line: [ ...half, ...half.slice( 1 ).reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ] } }, { form: { kind: 'sawn', thick: 0.1, line: six } } ] } };

} )();
/** The same cut from a board. */
const boarded = ( name: Kind ): Carved => ( { ...PENDANT, surface: `japan${ name }` } );

const { framed, old } = HOUSES, LANE = JAPAN_ROOFS.house, white = wall( WHITE );
const covered = ( name: Exclude<keyof typeof JAPAN_COVERS, 'deep' | 'shrine'> | 'deep' | 'shrine', more: Omit<Covering, 'cover'> = {} ): Omit<Covering, 'rafter'> => ( { cover: JAPAN_COVERS[ name ], ...more } );
/** A plain house in one wood, its floor, its rails and its stairs of the same. */
const plain = ( main: Kind, small: Kind, more: Partial<HouseKit> ): HouseKit => {

	const house = plainly( inWood( framed, of( main ) ) ), rail: WoodRail = { ...carpentered( of( small ) ).rails.other as WoodRail, lattice: 'bars' };
	return { ...house, roof: { ...LANE, wood: timbers( main ) }, walls: white, below: white, joinery: joinery( main, small ), rails: { terrace: rail, other: rail }, ground: { ...house.ground, base: PEBBLE, stones: 'lowest' }, trim: undefined, named: {
		// (the wall one shoots through and its small roof; a window on the street; one behind bars; the skirt of a tower)
		// (what stands on a great roof, and a gate, has no fish on its ridge)
		gable: ( { roof } ) => ( { roof: { ...roof, ridge: roof.ridge && { ...roof.ridge, tails: undefined } } } ),
		shot: { walls: white, cap: { ...CAPS.grey, set: LANE.set, ridge: LANE.hip, pitch: 0.5, out: 0.12 } }, street: ( { joinery: n } ) => ( { joinery: slatted( n, small ) } ), bars: ( { joinery: n } ) => ( { joinery: LIMED( n ) } ),
		skirt: { roof: { ...LANE, wood: timbers( small ), cover: { cover: { as: 'scales', name: 'skirt board', piece: { wood: piece( small ) }, courses: [ [ 1.5, 0.21, 0.022, 1.45 ] ], gap: 0.004, hangs: 0.02, variants: 6, loose: 0.5 } } } },
	}, ...more };

};
const ALOFT = { ...framed.ground, stones: 'none' } as HouseKit[ 'ground' ];
const crest = { look: ( ( { form: _form, ...look } ) => look )( JAPAN_ROOFS.house.set.cover ), long: 0.3, leg: 0.11, thick: 0.016 };
const stock = ( name: Kind ): Pick<JapanKit, 'rampart' | 'timber' | 'bark' | 'stone' | 'round'> => ( { rampart: JAPAN_STONES.rampart, timber: { ...piece( name ), broad: { ...ADZED, deep: 0.0006 } }, bark: piece( 'Bark' ), stone: JAPAN_STONES.flat, round: { wall: { ...JAPAN_ROOFS.lime, skin: YELLOW.look.skin }, cane: piece( 'Fresh' ) } } );
const temple = ( name: Kind ): HouseKit => { const base = plain( name, name, {} ); return { ...base, roof: { ...JAPAN_ROOFS.temple, wood: { ...timbers( name ), squared: undefined } }, sets: { ...old.sets, arm: of( name ), block: of( name ) }, walls: white, below: wall( planks( name ) ), ground: old.ground, between: old.between, trim: { bells: true }, joinery: { ...joinery( name ), lattice: 'grid', paper: undefined, skirt: 0.3 } }; };

export const JAPAN = {
	materials: { ...HOUSES.materials, ...JAPAN_ROOFS.materials, ...JAPAN_STONES.materials, ...MATERIALS, japanStraw: DRY( 'straw' ), japanStrawLeaf: DRY( 'strawLeaf' ) },
	/** a castle: white lime from the foot to the ridge, over the eaves too, on dry stone; gates of bare timber */
	castle: { house: plain( 'Old', 'Old', { roof: { ...JAPAN_ROOFS.castle, wood: limedOver( timbers( 'Old' ) ) }, ground: ALOFT } ), square: true, plastered: true, ...stock( 'Old' ), bars: { of: treated( piece( 'Old' ), JAPAN_ROOFS.lime ), wide: 0.085, apart: 0.17 }, pendant: { of: PENDANT, wide: 5 } } as JapanKit,
	/** a temple: cypress gone brown, brackets with lime between them, round tiles */
	temple: { house: temple( 'Old' ), square: false, ...stock( 'Old' ), pendant: { of: boarded( 'Old' ), wide: 6 } } as JapanKit,
	/** a hall in the manner of the old court, and the gate of a shrine: red with cinnabar, white between */
	vermilion: { house: { ...temple( 'Vermilion' ), ground: { ...old.ground, stones: 'none' } }, square: false, ...stock( 'Vermilion' ), pendant: { of: boarded( 'Vermilion' ), wide: 6 } } as JapanKit,
	/** the oldest shrines: planed cypress and nothing on it, straw on the roof */
	plain: { house: plain( 'Fresh', 'Fresh', { roof: { ...LANE, wood: timbers( 'Fresh' ), cover: covered( 'shrine' ) }, walls: wall( planks( 'Fresh', true ) ), below: wall( planks( 'Fresh', true ) ), ground: ALOFT } ), square: false, ...stock( 'Fresh' ) } as JapanKit,
	/** a street of a city: wood wiped with soot, slats, ochre clay, tiles in one piece */
	town: { house: plain( 'Smoked', 'Smoked', { walls: wall( OCHRE ), below: wall( planks( 'Charred' ) ), between: { ...framed.between, skin: OCHRE.look.skin } } ), square: true, ...stock( 'Smoked' ) } as JapanKit,
	/** a farmer's house in the mountains: half a metre of straw, boards black with a hundred winters' smoke, paper */
	village: { house: plain( 'Old', 'Grey', { roof: { ...LANE, wood: timbers( 'Old' ), cover: covered( 'deep' ) }, walls: wall( planks( 'Old' ) ), below: wall( planks( 'Old' ) ) } ), square: true, ...stock( 'Old' ) } as JapanKit,
	/** a hut to drink tea in: thin shingles, yellow clay, posts as thin as an arm */
	tea: { house: plain( 'Grey', 'Fresh', { roof: { ...LANE, wood: timbers( 'Grey' ), cover: covered( 'thin', { crest, hip: crest } ) }, walls: wall( YELLOW ), below: wall( YELLOW ), between: { ...framed.between, skin: YELLOW.look.skin } } ), square: true, plastered: true, ...stock( 'Grey' ) } as JapanKit,
	/** a prince's house in his garden: thin shingles, white walls and white paper */
	garden: { house: plain( 'Grey', 'Fresh', { roof: { ...LANE, wood: timbers( 'Grey' ), cover: covered( 'thin', { crest, hip: crest } ) } } ), square: true, ...stock( 'Grey' ) } as JapanKit,
	/** an inn or a bath of many storeys: dark wood, lime, paper, tiles in one piece under a high ridge */
	inn: { house: plain( 'Smoked', 'Fresh', { roof: { ...LANE, ridge: JAPAN_ROOFS.temple.ridge, wood: timbers( 'Smoked' ) } } ), square: true, ...stock( 'Smoked' ), pendant: { of: PENDANT, wide: 6 } } as JapanKit,
	/** a bridge or anything else of bare great timbers on piers of dry stone */
	bridge: { house: plain( 'Old', 'Old', {} ), square: false, ...stock( 'Old' ), rampart: JAPAN_STONES.pier } as JapanKit,
};
