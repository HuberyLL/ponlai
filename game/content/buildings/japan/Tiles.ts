// Japan's own tiles, as numbers: the one tile of a house, a trough and a roll in one piece, that did away with the
// round tiles; the smoked grey of its kilns, which shines like dull silver; ridges built up of many flat courses;
// the demon's face that shuts a ridge's end; the fish with its tail in the air that keeps fire from a castle; and
// the white lime a castle's tiles are pointed with.
//
// Temples and castles keep the round and the hollow tiles they came with ( ../china/Tiles.ts ), in this clay.
import { type Carved, type Form, type Placed, type Point, type DrawnStroke as Stroke, type BuildingVec as Vec, laid } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { FIRED, sharp } from '../Making.ts';
import { ROOFS, type RidgeKit, type RoofKit } from '../china/Roofs.ts';
import { TILES, type TileSet } from '../china/Tiles.ts';
import { WALLS } from '../china/Walls.ts';

type Clay = Omit<Carved, 'form' | 'marks'>;
/** Fired, and at the end smoked with pine until the soot lies on it as a skin; older ones have gone lighter and duller by patches. */
export const SMOKED: Clay = {
	...FIRED, burnt: { colour: [ 0.062, 0.064, 0.068 ], share: 0.14, shaded: 0 }, cracks: undefined, warped: { length: 0.16, high: 0.0008 }, chips: { per: 2, deep: [ 0.0005, 0.004 ], long: [ 3, 8 ] },
	skin: { ...FIRED.skin, beds: [ [ 0.112, 0.117, 0.125 ], [ 0.092, 0.096, 0.104 ], [ 0.142, 0.147, 0.155 ], [ 0.168, 0.17, 0.172 ] ], roughness: [ 0.5, 0.3 ], coats: [ { colour: [ [ 0.23, 0.235, 0.235 ], [ 0.18, 0.185, 0.188 ] ], share: 0.25, cover: 0.4, length: 0.09, roughness: 0.72 } ] },
};
const inClay = ( n: Carved, clay: Clay ): Carved => ( { ...n, ...clay, marks: [], layers: undefined, chips: n.chips && clay.chips, edge: n.edge, fine: n.fine } );

/** Three commas that chase one another: water, against fire. For a disc of radius 1. */
const COMMAS: Stroke[] = [ 0, 1, 2 ].flatMap( ( k ): Stroke[] => laid( [
	{ line: [ [ 0.02, 0.2 ], [ 0.16, 0.13 ], [ 0.27, 0.24 ], [ 0.27, 0.42 ], [ 0.12, 0.56 ], [ - 0.12, 0.6 ], [ - 0.36, 0.5 ], [ - 0.55, 0.26 ], [ - 0.6, 0.02 ], [ - 0.42, 0.26 ], [ - 0.2, 0.38 ], [ - 0.04, 0.34 ] ], filled: true, high: 0.09, over: 0.06, swell: 'crest' },
], { turn: k * 2 * Math.PI / 3 } ) );
/** Its rim, and a ring of beads. */
const DISC: Stroke[] = [ { line: Array.from( { length: 25 }, ( _, i ): Point => [ 0.88 * Math.cos( i * Math.PI / 12 ), 0.88 * Math.sin( i * Math.PI / 12 ) ] ), wide: 0.1, high: 0.06, swell: 'flat', over: 0.03 }, ...COMMAS ];

/** The section of a house's tile in z and y, its trough on the ground: at the left its edge goes up to lie under the next one's roll, at the right that roll. */
const WAVE: readonly Point[] = [ [ - 0.15, 0.024 ], [ - 0.13, 0.0125 ], [ - 0.1, 0.0035 ], [ - 0.06, 0 ], [ - 0.02, 0.0015 ], [ 0.015, 0.0085 ], [ 0.045, 0.0235 ], [ 0.07, 0.042 ], [ 0.095, 0.0525 ], [ 0.12, 0.0505 ], [ 0.138, 0.041 ], [ 0.15, 0.027 ] ], THICK = 0.016, ROLL = 0.103;
const waved = ( long: number ): Placed => {

	const over = WAVE.map( ( [ z, y ], i ): Point => { const [ p, q ] = [ WAVE[ Math.max( 0, i - 1 ) ], WAVE[ Math.min( WAVE.length - 1, i + 1 ) ] ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); return [ z - THICK * ( q[ 1 ] - p[ 1 ] ) / l, y + THICK * ( q[ 0 ] - p[ 0 ] ) / l ]; } );
	return { form: { kind: 'run', long, line: [ WAVE[ 0 ], ...WAVE, WAVE[ WAVE.length - 1 ], over[ over.length - 1 ], ...over.reverse(), over[ over.length - 1 ] ] }, at: [ long / 2, 0, 0 ] };

};
const ROUND: Vec = [ 0, - Math.PI / 2, 0 ];
/** At the eave: a face with three commas shuts the roll, and a lip hangs from the trough. */
const faced = ( long: number ): Form => ( { kind: 'joined', soft: 0.003, of: [
	waved( long ), { form: { kind: 'turned', straight: true, line: [ [ - 0.014, 0 ], [ - 0.014, 0.047 ], [ 0.003, 0.047 ], [ 0.003, 0 ] ] }, at: [ 0, 0.026, ROLL ], carved: [ { on: 'near', of: laid( DISC, { size: 0.047 } ) } ] },
	{ form: { kind: 'sawn', thick: 0.014, line: sharp( [ - 0.15, 0.03 ], [ - 0.13, 0.026 ], [ - 0.06, 0.012 ], [ 0.02, 0.018 ], [ 0.07, 0.03 ], [ 0.07, - 0.026 ], [ 0.02, - 0.036 ], [ - 0.06, - 0.04 ], [ - 0.13, - 0.034 ], [ - 0.15, - 0.024 ] ) }, at: [ - 0.004, 0, 0 ], turn: ROUND },
] } );

/** Flat courses over one another, each a little further in than the one it lies on, in one block as they are seen from the street. */
const courses = ( half: number, n: number, less = 0.006, high = 0.026 ): Form => {

	const side = Array.from( { length: n }, ( _, k ): Point[] => { const h = half - k * less, y = k * high; return sharp( [ h, y ], [ h, y + 0.62 * high ], [ h - 0.011, y + 0.62 * high ], [ h - 0.011, y + high ] ); } ).flat();
	return { kind: 'run', long: 0.3, straight: true, line: [ ...side, ...side.slice().reverse().map( ( [ z, y ] ): Point => [ - z, y ] ) ] };

};
const BAKED: Omit<Carved, 'form'> = { ...SMOKED, marks: [], fine: 0.0016 };
/** White lime, as it is put on a castle's joints and on the sides of its ridges. */
const LIMED: Carved[ 'skin' ] = { ...COMMON.lime.skin, beds: WALLS.white.skin.beds, differ: 0.015, mottle: [ [ 0.05, 0.02 ] ], coats: [ { colour: [ [ 0.6, 0.58, 0.52 ], [ 0.5, 0.485, 0.44 ] ], share: 0.16, cover: 0.35, length: 0.35, streak: 2.5, roughness: 0.94 } ] };
const LIME: Omit<Carved, 'form'> = { surface: 'lime', face: { grain: { length: 0.05, high: 0.0012, fall: 0.6, least: 0.002 } }, torn: {}, marks: [], skin: LIMED, fresh: { colour: [ 0.8, 0.77, 0.7 ], share: 0 }, edge: 0.004, wears: 0.02, fine: 0.0022 };

/** A demon to frighten what is worse: a face on a plate whose feet run out over the roof. It looks along x, away from the ridge; `high`: from its feet to its horns. */
export function demon( high: number, clay: Clay = SMOKED, deep = 0.12 ): Carved {

	const k = high / 0.6, at = ( x: number, y: number, z: number ): Vec => [ x * k, y * k, z * k ], ball = ( x: number, y: number, z: number, a: number, b: number, c: number, less = false ): Placed => ( { form: { kind: 'ball', size: [ a * k, b * k, c * k ] }, at: at( x, y, z ), less, soft: 0.012 * k } ), both = ( of: ( e: number ) => Placed ): Placed[] => [ of( - 1 ), of( 1 ) ];
	const line: Point[] = [ [ - 0.34, - 0.06 ], [ - 0.4, 0 ], [ - 0.36, 0.06 ], [ - 0.27, 0.05 ], [ - 0.22, 0.12 ], [ - 0.24, 0.24 ], [ - 0.22, 0.38 ], [ - 0.14, 0.48 ], [ 0, 0.52 ], [ 0.14, 0.48 ], [ 0.22, 0.38 ], [ 0.24, 0.24 ], [ 0.22, 0.12 ], [ 0.27, 0.05 ], [ 0.36, 0.06 ], [ 0.4, 0 ], [ 0.34, - 0.06 ] ];
	return { ...BAKED, ...clay, chips: { per: 1, deep: [ 0.0006, 0.006 ], long: [ 3, 8 ] }, edge: 0.004 * k, fine: 0.0034 * Math.max( 0.6, k ), form: { kind: 'joined', soft: 0.012 * k, of: [
		{ form: { kind: 'sawn', thick: deep, line: [ line[ 0 ], ...line, line[ line.length - 1 ] ].map( ( [ x, y ] ): Point => [ x * k, y * k ] ) }, at: at( 0, 0, 0 ), turn: [ 0, Math.PI / 2, 0 ] },
		// (brows that meet over the nose, eyes that start from the head, cheeks, a mouth with its corners drawn down and two teeth in it, a beard in curls)
		...both( ( e ) => ( { form: { kind: 'limb', line: [ [ deep / 2, 0.335 * k, e * 0.015 * k, 0.026 * k ], [ deep / 2 + 0.03 * k, 0.38 * k, e * 0.08 * k, 0.034 * k ], [ deep / 2 + 0.01 * k, 0.4 * k, e * 0.17 * k, 0.018 * k ] ] } } ) ), ...both( ( e ) => ball( deep / 2 / k + 0.012, 0.31, e * 0.085, 0.085, 0.07, 0.085 ) ),
		ball( deep / 2 / k + 0.03, 0.245, 0, 0.12, 0.11, 0.1 ), ...both( ( e ) => ball( deep / 2 / k + 0.012, 0.215, e * 0.125, 0.09, 0.09, 0.1 ) ), { form: { kind: 'limb', line: [ [ deep / 2 + 0.02 * k, 0.11 * k, - 0.13 * k, 0.016 * k ], [ deep / 2 + 0.03 * k, 0.17 * k, 0, 0.03 * k ], [ deep / 2 + 0.02 * k, 0.11 * k, 0.13 * k, 0.016 * k ] ] }, less: true },
		...both( ( e ) => ( { form: { kind: 'limb', line: [ [ deep / 2 + 0.015 * k, 0.15 * k, e * 0.085 * k, 0.014 * k ], [ deep / 2 + 0.03 * k, 0.09 * k, e * 0.095 * k, 0.004 * k ] ] } } ) ), ...both( ( e ) => ( { form: { kind: 'limb', line: [ [ deep / 2, 0.06 * k, e * 0.03 * k, 0.026 * k ], [ deep / 2, 0.03 * k, e * 0.13 * k, 0.026 * k ], [ deep / 2 - 0.01 * k, 0.02 * k, e * 0.25 * k, 0.03 * k ] ] } } ) ),
		// (horns)
		...both( ( e ) => ( { form: { kind: 'limb', line: [ [ 0.01, 0.44 * k, e * 0.1 * k, 0.034 * k ], [ 0.03 * k, 0.53 * k, e * 0.16 * k, 0.024 * k ], [ 0.02 * k, 0.6 * k, e * 0.15 * k, 0.005 * k ] ] } } ) ),
	] } };

}
/** Turned about its own height, for the end of a ridge where x runs inward. */
const about = ( n: Carved, x: number ): Carved => ( { ...n, form: { kind: 'joined', of: [ { form: n.form, at: [ x, 0, 0 ], turn: [ 0, Math.PI, 0 ] } ] } } );
/** What a ridge's end is drawn for ( ridged, ../china/Roofs.ts ): 0.364 high, its edge at - 0.39. A demon stands right before the ridge, whose courses run up to his back. */
const shut = ( face: number, clay: Clay = SMOKED ): Pick<RidgeKit, 'ends' | 'swallowed'> => ( { ends: about( demon( face, clay, 0.09 ), - 0.3 ), swallowed: 0.14 } );

/** A fish with the head of a tiger, cast in bronze or fired: it bites the ridge, its body goes up in a bow and its tail stands over it in the air. x runs inward along the ridge. */
export const FISH: Carved = ( () => {

	// (its back from the nape to the tail's root, and how thick it is there)
	const spine: Array<readonly [ number, number, number, number ]> = [ [ 0.2, 0.13, 0, 0.12 ], [ 0.02, 0.16, 0, 0.15 ], [ - 0.13, 0.27, 0, 0.142 ], [ - 0.19, 0.45, 0, 0.115 ], [ - 0.16, 0.63, 0, 0.08 ], [ - 0.07, 0.78, 0, 0.052 ], [ 0.02, 0.87, 0, 0.036 ] ];
	const fin = ( line: Point[], thick: number, at: Vec, turn?: Vec ): Placed => ( { form: { kind: 'sawn', thick, line: [ line[ 0 ], ...line, line[ line.length - 1 ] ] }, at, turn } );
	const teeth = spine.slice( 1, 6 ).map( ( [ x, y, , r ], i ): Placed => { const [ u, v ] = [ spine[ i + 2 ][ 0 ] - spine[ i ][ 0 ], spine[ i + 2 ][ 1 ] - spine[ i ][ 1 ] ], l = Math.hypot( u, v ), n: Point = [ - v / l, u / l ]; return { form: { kind: 'limb', line: [ [ x + n[ 0 ] * r * 0.8, y + n[ 1 ] * r * 0.8, 0, 0.03 ], [ x + n[ 0 ] * ( r + 0.07 ) + 0.03 * u / l, y + n[ 1 ] * ( r + 0.07 ) + 0.03 * v / l, 0, 0.006 ] ] } }; } );
	return { ...BAKED, chips: undefined, edge: 0.004, fine: 0.0046, form: { kind: 'joined', soft: 0.02, of: [
		{ form: { kind: 'limb', line: spine } }, ...teeth,
		// the tail: two lobes spread like a fan, along the ridge and a little across it
		fin( [ [ 0, 0.82 ], [ - 0.12, 0.98 ], [ - 0.2, 1.12 ], [ - 0.08, 1.09 ], [ - 0.02, 1.2 ], [ 0.05, 1.1 ], [ 0.12, 1.22 ], [ 0.16, 1.08 ], [ 0.29, 1.1 ], [ 0.2, 0.95 ], [ 0.06, 0.84 ] ], 0.05, [ 0, 0, 0 ] ),
		...( [ - 1, 1 ] as const ).map( ( e ) => fin( [ [ 0.05, 0.16 ], [ - 0.02, 0.32 ], [ - 0.06, 0.46 ], [ 0.02, 0.4 ], [ 0.06, 0.47 ], [ 0.1, 0.36 ], [ 0.17, 0.4 ], [ 0.14, 0.2 ] ], 0.035, [ 0, 0, e * 0.15 ], [ e * 0.42, 0, 0 ] ) ),
		// the head: a brow, eyes, a jaw that closes on the ridge, whiskers
		{ form: { kind: 'ball', size: [ 0.34, 0.24, 0.3 ] }, at: [ 0.2, 0.13, 0 ] }, { form: { kind: 'ball', size: [ 0.2, 0.13, 0.22 ] }, at: [ 0.35, 0.1, 0 ] }, ...( [ - 1, 1 ] as const ).flatMap( ( e ): Placed[] => [ { form: { kind: 'ball', size: [ 0.07, 0.07, 0.06 ] }, at: [ 0.27, 0.215, e * 0.1 ] }, { form: { kind: 'limb', line: [ [ 0.36, 0.23, e * 0.06, 0.015 ], [ 0.24, 0.265, e * 0.12, 0.03 ], [ 0.12, 0.27, e * 0.15, 0.01 ] ] } } ] ),
		{ form: { kind: 'box', size: [ 0.4, 0.1, 0.22 ] }, at: [ 0.05, 0.03, 0 ] },
	] } };

} )();

/** The same form `k` times as large. */
const grown = ( f: Form, k: number ): Form => {

	const by = ( v: Vec ): Vec => [ v[ 0 ] * k, v[ 1 ] * k, v[ 2 ] * k ];
	if ( f.kind === 'joined' ) return { ...f, soft: f.soft && f.soft * k, of: f.of.map( ( p ) => ( { ...p, form: grown( p.form, k ), at: p.at && by( p.at ), soft: p.soft && p.soft * k } ) ) };
	if ( f.kind === 'limb' ) return { ...f, line: f.line.map( ( p ) => p.map( ( v ) => v * k ) as unknown as typeof p ) };
	if ( f.kind === 'sawn' ) return { ...f, thick: f.thick * k, line: f.line.map( ( [ x, y ] ): Point => [ x * k, y * k ] ) };
	return f.kind === 'ball' || f.kind === 'box' ? { ...f, size: by( f.size ) } : f;

};
/** A fish so high as it stands on a ridge's end, its tail over where that stops. */
const fishOf = ( high: number ): Carved => { const k = high / 1.2; return { ...FISH, fine: FISH.fine * k, form: { kind: 'joined', of: [ { form: grown( FISH.form, k ), at: [ 0.22 + 0.36 * k, 0, 0 ] } ] } }; };

const { cover, under, drip, end, cap, fill, row } = TILES.yellow, joint = end.form as Extract<Form, { kind: 'joined' }>, R = row.radius + 0.0015;
/** Round and hollow ones for a temple or a castle, three commas on the end of each row; `lime`: what they are bedded in. */
const round = ( clay: Clay, lime: Carved[ 'skin' ] ): TileSet => ( {
	cover: inClay( cover, clay ), under: inClay( under, clay ), drip: inClay( drip, clay ), cap: inClay( cap, clay ), fill: { ...fill, skin: lime }, row,
	end: { ...inClay( end, clay ), form: { ...joint, of: [ joint.of[ 0 ], { ...joint.of[ 1 ], carved: [ { on: 'near', of: laid( DISC, { size: R } ) } ] } ] } },
} );
/** How wide the lime over a joint of a castle's roof is: a third of what is seen of a tile, so that the whole roof is white from afar. */
const BAND = 0.11;
const TEMPLE = round( SMOKED, TILES.grey.fill.skin ), CASTLE: TileSet = { ...round( SMOKED, LIMED ), joint: { wide: BAND, of: { ...LIME, edge: 0.003, chips: undefined, fine: 0.0016, form: { kind: 'joined', of: [ { form: { kind: 'turned', arc: Math.PI, straight: false, line: [ [ 0, row.radius - 0.004 ], [ 0, row.radius + 0.002 ], [ 0.018, row.radius + 0.011 ], [ BAND - 0.018, row.radius + 0.011 ], [ BAND, row.radius + 0.002 ], [ BAND, row.radius - 0.004 ] ] }, at: [ 0, - row.radius, 0 ] } ] } } } };
const PAN: TileSet = { ...TEMPLE, pan: { tile: { ...SMOKED, marks: [], fine: 0.0013, form: { kind: 'joined', of: [ waved( 0.29 ) ] } }, eave: { ...SMOKED, marks: [], fine: 0.001, form: faced( 0.29 ) } }, row: { long: 0.29, radius: 0.055, under: 0.29, shown: 0.225, thick: THICK, apart: 0.265, lifted: 0.014, hollow: 0.2 } };

const { core } = ROOFS.grey.hip, flat = ( half: number, look = BAKED ): Carved => ( { ...look, form: courses( half, 1 ) } ), built = ( half: number, n: number, look = BAKED ): Carved => ( { ...look, form: courses( half, n ) } );
/** A ridge of so many flat courses. */
const ridge = ( half: number, n: number, look?: Omit<Carved, 'form'> ): RidgeKit => ( { core: { ...core, skin: look?.skin ?? core.skin }, flat: flat( half ), bull: built( half - 0.012, n, look ), high: n * 0.026 } );
const WOOD = { ...ROOFS.grey.wood, squared: true };
export const JAPAN_ROOFS = {
	materials: { ...ROOFS.materials, ...WALLS.materials },
	/** a house's: tiles in one piece, five courses on the ridge and a small demon at either end */
	house: { set: PAN, wood: WOOD, hip: ridge( 0.1, 2 ), ridge: { ...ridge( 0.12, 5 ), ...shut( 0.5 ) } } as RoofKit,
	/** a temple's: round and hollow tiles, a high ridge, a demon on every end and on every corner */
	temple: { set: TEMPLE, wood: WOOD, hip: ridge( 0.11, 5 ), ridge: { ...ridge( 0.15, 11 ), ...shut( 0.62 ) }, beasts: { file: [], horned: demon( 0.5 ), size: 0.95 } } as RoofKit,
	/** a castle's: every joint of its tiles white with lime, and a fish on either end of the ridge */
	castle: { set: CASTLE, wood: WOOD, hip: ridge( 0.11, 4, LIME ), ridge: { ...ridge( 0.16, 10, LIME ), ...shut( 0.6 ), tails: fishOf( 1.5 ) }, beasts: { file: [], horned: demon( 0.45 ), size: 0.9 } } as RoofKit,
	fish: FISH, demon: demon( 0.6 ), lime: LIME, limed: LIMED,
} as const;
