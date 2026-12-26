// Walls of the Roman builder: a core of rubble and mortar as hard as rock, and before it a thin face that also
// was the mould it was poured in. The face says when it was built: small stones set on their corners like the
// meshes of a net, or long thin bricks with mortar as thick as they are. Over most of them went plaster, painted
// in broad fields with thin lines.
import { type Block, type Carved, type Coat, type Colour, type PartMaterial, type Placed, type Point, type Stretch, type Stroke, type Structure, type Vec, disc } from '../../../render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, block, carved, cutBlock, jog } from '../Laying.ts';
import { GREEN_BRONZE, METAL, WASH, washed } from '../Making.ts';
import { type Band, type Masonry, masoned } from '../Masonry.ts';
import type { Stone } from '../Orders.ts';
import type { Set } from '../Skins.ts';
import { skinned } from '../Skins.ts';
import { EUROPE_BRICKS } from '../europe/Bricks.ts';
import { EUROPE_MASONRIES } from '../europe/Masonries.ts';
import { EUROPE_STONES } from '../europe/Stones.ts';
import { ROME_STONES } from './Stones.ts';

const { brick, mortar } = COMMON, { gothic } = EUROPE_BRICKS, { rubble } = EUROPE_MASONRIES;
const MATERIALS: Record<string, PartMaterial> = { ...EUROPE_MASONRIES.materials, ...ROME_STONES.materials, clay: COMMON.materials.clay, wash: WASH, bronze: METAL.bronze };

// ---- brick
/** The brick of the city: a great flat tile broken in triangles, its long side out: from the yellow of straw to a dull red. */
const ROMAN: Block = {
	...gothic.stretcher, surface: 'clay', size: [ 0.27, 0.037, 0.12 ], differ: 0.05, bowed: 0.001, twisted: 0.004, edge: [ 0.0012, 0.0045 ], ragged: { size: 0.006, high: 0.0008 }, burnt: undefined, marks: [], chips: { per: 5, deep: [ 0.0006, 0.005 ], long: [ 3, 9 ], corners: 0.2, corner: [ 0.002, 0.009 ], broken: 0.03 }, fine: 0.002,
	skin: { ...brick.skin, beds: [ [ 0.4, 0.2, 0.112 ], [ 0.45, 0.265, 0.155 ], [ 0.36, 0.155, 0.085 ], [ 0.49, 0.33, 0.205 ], [ 0.42, 0.225, 0.13 ], [ 0.34, 0.17, 0.105 ] ], differ: 0.14, drift: [ 0.08, 0.14 ], coats: [ { colour: [ [ 0.2, 0.15, 0.115 ], [ 0.13, 0.105, 0.085 ] ], share: 0.34, cover: 0.45, length: 0.2, streak: 3, gather: [ 0.5, 0.5 ], roughness: 0.93 }, { colour: [ [ 0.5, 0.44, 0.35 ], [ 0.58, 0.52, 0.43 ] ], share: 0.1, cover: 0.4, length: 0.06, gather: [ 0.3, 0.8 ], roughness: 0.95 } ] },
};
/** Mortar of lime and the sand of a volcano, as thick as the bricks. */
const POZZOLAN: Block = { ...mortar, size: [ 1, 1, 0.09 ], face: { grain: { length: 0.05, high: 0.003, fall: 0.75, least: 0.002 }, pits: [ { every: 0.014, radius: [ 0.0008, 0.003 ], deep: 0.7, share: 0.3, crowd: 0.05 } ] }, grit: { every: 0.006, size: 0.003, colour: [ 0.2, 0.14, 0.11 ], share: 0.4 }, fine: 0.0034, skin: { ...mortar.skin, beds: [ [ 0.4, 0.345, 0.27 ], [ 0.35, 0.3, 0.235 ], [ 0.45, 0.395, 0.315 ] ], grime: { colour: [ 0.15, 0.13, 0.1 ], most: 0.6, from: 0.14 } } };
const BRICKED: Band = { name: 'thin brick', block: ROMAN, bed: POZZOLAN, joint: 0.017, back: 0.007, loose: [ 0.004, 0.0016, 0.006 ], variants: 20, older: 0.2, stones: { long: [ 0.7, 0.85, 1, 1.1, 1.25 ], high: [ 0.054 ] } };
const LINTEL = rubble.lintel, BRICK: Masonry = { bands: [ BRICKED ], lintel: LINTEL, lintels: 0.28, voussoir: { ...ROMAN, size: [ 0.45, 0.04, 0.3 ] } };
/** The same with bricks twice as long: a wall so large that no one sees the single one. */
const GREAT: Masonry = { ...BRICK, bands: [ { ...BRICKED, name: 'great thin brick', block: { ...ROMAN, size: [ 0.58, 0.042, 0.14 ], fine: 0.003 }, joint: 0.022, stones: { ...BRICKED.stones!, high: [ 0.064 ] } } ], voussoir: { ...ROMAN, size: [ 0.6, 0.045, 0.3 ] } };

// ---- the net
/** A small pyramid of tufa, its square foot outward. */
const TUFA: Block = { ...EUROPE_STONES.ashlar, surface: 'romeShell', size: [ 0.076, 0.076, 0.07 ], askew: 0.02, edge: [ 0.003, 0.009 ], ragged: { size: 0.01, high: 0.0012 }, marks: [], chips: { per: 7, deep: [ 0.001, 0.008 ], long: [ 3, 7 ], corners: 0.4, corner: [ 0.004, 0.014 ] }, fine: 0.0022, skin: { ...EUROPE_STONES.ashlar.skin, beds: [ [ 0.3, 0.235, 0.155 ], [ 0.25, 0.195, 0.13 ], [ 0.35, 0.285, 0.195 ], [ 0.27, 0.24, 0.185 ], [ 0.22, 0.165, 0.11 ] ], coats: [ { colour: [ [ 0.17, 0.15, 0.12 ], [ 0.11, 0.1, 0.082 ] ], share: 0.3, cover: 0.45, length: 0.18, streak: 2, roughness: 0.94 } ] }, fresh: { colour: [ 0.4, 0.33, 0.23 ], share: 0.5 } };
const NET: Set = { as: 'set', name: 'net stone', block: TUFA, thick: 0.07, back: 0.007, joint: [ 0.013, 0.013 ], askew: true, variants: 24, loose: [ 0.0014, 0.002, 0.02 ], older: 0.25 };

// ---- plaster and its colours
const dyed = ( of: readonly Colour[], gone = 0.14 ): Coat => { const mean = [ 0, 1, 2 ].map( ( k ) => of.reduce( ( t, c ) => t + c[ k ], 0 ) / of.length ), pale = ( k: number ): Colour => mean.map( ( v ) => v + ( 0.62 - v ) * k ) as unknown as Colour, dark = ( k: number ): Colour => mean.map( ( v ) => v * k ) as unknown as Colour; return { ...washed( of, [ [ 0.56, 0.48, 0.37 ], [ 0.5, 0.42, 0.32 ] ], { pale: [ pale( 0.22 ), pale( 0.38 ) ], dark: [ dark( 0.62 ), dark( 0.42 ) ], gone } ), fine: 0.0026 }; };
const COLOURS = { white: dyed( [ [ 0.68, 0.62, 0.51 ], [ 0.63, 0.57, 0.46 ], [ 0.72, 0.665, 0.56 ] ], 0.1 ), red: dyed( [ [ 0.35, 0.07, 0.036 ], [ 0.31, 0.058, 0.032 ], [ 0.39, 0.09, 0.048 ] ] ), ochre: dyed( [ [ 0.55, 0.34, 0.1 ], [ 0.5, 0.3, 0.085 ], [ 0.59, 0.385, 0.135 ] ] ), black: dyed( [ [ 0.034, 0.03, 0.028 ], [ 0.045, 0.039, 0.034 ] ], 0.1 ) };
/** Bands of plaster over rubble from the foot up, each with its colour: a dark foot, a broad field, white over it. */
const painted = ( ...of: ReadonlyArray<readonly [ upto: number | undefined, colour: keyof typeof COLOURS ]> ): Masonry => ( { ...rubble, voussoir: BRICK.voussoir, bands: of.map( ( [ upto, colour ] ) => ( { ...rubble.bands[ 0 ], name: 'core stone', upto, coat: COLOURS[ colour ] } ) ) } );

// ---- a wall painted in fields, near
const DYES: readonly Colour[] = [ [ 0.33, 0.052, 0.028 ], [ 0.6, 0.37, 0.1 ], [ 0.03, 0.027, 0.026 ], [ 0.7, 0.65, 0.54 ], [ 0.075, 0.19, 0.13 ], [ 0.17, 0.33, 0.36 ], [ 0.5, 0.17, 0.09 ] ], [ RED, GOLD, BLACK, WHITE, GREEN, BLUE, PINK ] = [ 0, 1, 2, 3, 4, 5, 6 ] as const;
const flat = { high: 0, over: 0.02 } as const, oblong = ( x0: number, x1: number, y0: number, y1: number, dye: number ): Stroke => ( { line: [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ], straight: true, filled: true, paint: [ [ dye, 1 ] ], ...flat } ), rule = ( line: readonly Point[], wide: number, dye: number ): Stroke => ( { line, straight: true, wide, high: 0, paint: [ [ dye, 1 ] ] } ), round = ( x0: number, x1: number, y0: number, y1: number, wide: number, dye: number ): Stroke => rule( [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ], [ x0, y0 ] ], wide, dye );
/** A slender painted column with a leaf at every step and a bowl on it; a garland between two; a small bird. */
const stalk = ( x: number, y0: number, y1: number ): Stroke[] => [ oblong( x - 0.05, x + 0.05, y0, y1, BLACK ), rule( [ [ x, y0 + 0.02 ], [ x, y1 - 0.04 ] ], 0.0045, GOLD ), ...Array.from( { length: Math.floor( ( y1 - y0 ) / 0.085 ) }, ( _, k ) => y0 + 0.06 + k * 0.085 ).flatMap( ( y ): Stroke[] => [ 1, - 1 ].map( ( e ): Stroke => ( { line: [ [ x, y ], [ x + e * 0.018, y + 0.012 ], [ x + e * 0.034, y + 0.034 ] ], wide: [ 0.003, 0.0075, 0.002 ], high: 0, paint: [ [ GREEN, 1 ] ] } ) ) ), disc( x, y1 - 0.045, 0.016, { ...flat, paint: [ [ GOLD, 1 ] ] } ) ];
const garland = ( x0: number, x1: number, y: number, sag: number ): Stroke[] => { const n = 26, at = ( t: number ): Point => [ x0 + ( x1 - x0 ) * t, y - sag * 4 * t * ( 1 - t ) ]; return [ { line: Array.from( { length: 13 }, ( _, k ) => at( k / 12 ) ), wide: 0.0032, high: 0, paint: [ [ GREEN, 1 ] ] }, ...Array.from( { length: n }, ( _, k ): Stroke => { const [ x, v ] = at( ( k + 0.5 ) / n ), e = k % 2 ? 1 : - 1; return { line: [ [ x, v ], [ x + 0.008, v + e * 0.016 ], [ x + 0.02, v + e * 0.024 ] ], wide: [ 0.002, 0.006, 0.0015 ], high: 0, paint: [ [ k % 5 === 2 ? PINK : GREEN, 1 ] ] }; } ) ]; };
const bird = ( x: number, y: number, k: number ): Stroke[] => [ { line: [ [ x - 0.05 * k, y ], [ x - 0.015 * k, y + 0.014 ], [ x + 0.02 * k, y + 0.02 ], [ x + 0.034 * k, y + 0.036 ], [ x + 0.05 * k, y + 0.032 ], [ x + 0.03 * k, y + 0.004 ], [ x, y - 0.014 ] ], filled: true, ...flat, paint: [ [ BLUE, 0.006 ], [ WHITE, 1 ] ] }, rule( [ [ x + 0.004 * k, y - 0.01 ], [ x + 0.006 * k, y - 0.034 ] ], 0.0016, GOLD ), { line: [ [ x - 0.03 * k, y + 0.004 ], [ x - 0.07 * k, y - 0.012 ] ], wide: [ 0.008, 0.003 ], high: 0, paint: [ [ BLUE, 1 ] ] } ];
const W = 2.2, H = 2.5, FRESCO: Carved = {
	surface: 'wash', face: { grain: { length: 0.09, high: 0.0006, fall: 0.75, least: 0.002 } }, torn: { grain: { length: 0.02, high: 0.0012, fall: 0.6, least: 0.002 } }, marks: [], cracks: { size: 0.34, wide: 0.0007, deep: 0.0018, share: 0.2 }, fresh: { colour: [ 0.6, 0.53, 0.42 ], share: 0.8 }, edge: 0.004, wears: 0.3, warped: { length: 0.5, high: 0.0022 }, chips: { per: 3, deep: [ 0.002, 0.014 ], long: [ 4, 12 ] }, fine: 0.0032,
	skin: { beds: [ [ 0.6, 0.53, 0.42 ], [ 0.55, 0.48, 0.375 ] ], band: 40, differ: 0.03, drift: [ 0.3, 0.08 ], mottle: [ [ 0.05, 0.05 ], [ 0.01, 0.04 ] ], grime: { colour: [ 0.2, 0.16, 0.12 ], most: 0.4, from: 0.15 }, edge: 0.05, top: 0, coats: [], roughness: [ 0.7, 0.3 ] },
	layers: [ { thick: 0.0004, off: { share: 0.09, flake: 0.018, length: 0.3, ragged: 0.9, rubbed: 0.2 }, skin: { beds: [ DYES[ RED ] ], band: 40, differ: 0.05, drift: [ 0.3, 0.1 ], mottle: [ [ 0.06, 0.08 ], [ 0.012, 0.05 ] ], grime: { colour: [ 0.12, 0.08, 0.06 ], most: 0.4, from: 0.2 }, edge: 0.03, top: 0, coats: [ { colour: [ [ 0.62, 0.55, 0.46 ], [ 0.68, 0.61, 0.52 ] ], share: 0.14, cover: 0.3, length: 0.16, roughness: 0.93 } ], roughness: [ 0.6, 0.3 ] } } ],
	form: { kind: 'box', size: [ W, H, 0.05 ] },
	carved: [ { on: 'front', paints: DYES.map( ( colour ) => ( { colour } ) ), ground: RED, of: [
		// ( the foot: black, with plants of thin lines; the broad fields; a white zone over them )
		oblong( - W / 2 - 0.1, W / 2 + 0.1, - H / 2 - 0.1, - H / 2 + 0.56, BLACK ), oblong( - 0.42, 0.42, - H / 2 + 0.6, H / 2 - 0.5, GOLD ), oblong( - W / 2 - 0.1, W / 2 + 0.1, H / 2 - 0.44, H / 2 + 0.1, WHITE ),
		rule( [ [ - W, - H / 2 + 0.58 ], [ W, - H / 2 + 0.58 ] ], 0.014, GREEN ), rule( [ [ - W, - H / 2 + 0.6 ], [ W, - H / 2 + 0.6 ] ], 0.003, WHITE ), rule( [ [ - W, H / 2 - 0.46 ], [ W, H / 2 - 0.46 ] ], 0.02, GREEN ), rule( [ [ - W, H / 2 - 0.44 ], [ W, H / 2 - 0.44 ] ], 0.004, WHITE ),
		...[ - 0.77, 0.77 ].flatMap( ( x ) => [ round( x - 0.28, x + 0.28, - H / 2 + 0.68, H / 2 - 0.56, 0.0035, GOLD ), ...garland( x - 0.27, x + 0.27, H / 2 - 0.62, 0.09 ), round( x - 0.3, x + 0.3, - H / 2 + 0.08, - H / 2 + 0.48, 0.0032, GOLD ) ] ), round( - 0.37, 0.37, - H / 2 + 0.68, H / 2 - 0.58, 0.0035, RED ), round( - 0.38, 0.38, - H / 2 + 0.08, - H / 2 + 0.48, 0.0032, WHITE ), ...garland( - 0.35, 0.35, H / 2 - 0.64, 0.1 ),
		...[ - 0.46, 0.46, - W / 2 + 0.02, W / 2 - 0.02 ].flatMap( ( x ) => stalk( x, - H / 2 + 0.6, H / 2 - 0.47 ) ), ...bird( - 0.77, - 0.02, 1 ), ...bird( 0.77, - 0.02, - 1 ),
		// ( a small picture in the middle: hills under a pale sky, a tree, a white house )
		oblong( - 0.17, 0.17, - 0.12, 0.26, BLUE ), { line: [ [ - 0.17, - 0.12 ], [ 0.17, - 0.12 ], [ 0.17, 0 ], [ 0.08, 0.05 ], [ 0, 0.02 ], [ - 0.09, 0.075 ], [ - 0.17, 0.03 ] ], filled: true, straight: true, ...flat, paint: [ [ GREEN, 1 ] ] }, oblong( 0.03, 0.11, 0.0, 0.055, WHITE ), { line: [ [ - 0.08, - 0.05 ], [ - 0.075, 0.09 ] ], wide: 0.005, high: 0, paint: [ [ BLACK, 1 ] ] }, disc( - 0.07, 0.12, 0.045, { ...flat, paint: [ [ GREEN, 1 ] ] } ), round( - 0.18, 0.18, - 0.13, 0.27, 0.008, BLACK ), round( - 0.19, 0.19, - 0.14, 0.28, 0.003, WHITE ),
		...Array.from( { length: 5 }, ( _, k ) => - 0.88 + k * 0.44 ).flatMap( ( x ): Stroke[] => [ rule( [ [ x, H / 2 - 0.42 ], [ x, H / 2 - 0.12 ] ], 0.004, RED ), ...garland( x, x + 0.44, H / 2 - 0.16, 0.08 ) ] ), rule( [ [ - W, H / 2 - 0.1 ], [ W, H / 2 - 0.1 ] ], 0.012, RED ),
	] } ],
};

// ---- small things
/** Brick rubbed to a moulding. */
const BRICK_STONE: Stone = { ...ROME_STONES.travertine.cut, surface: 'clay', skin: ROMAN.skin, face: ROMAN.face, fresh: ROMAN.fresh, fine: 0.004 };
/** What a mason leaves of concrete cast on boards: the marks of the boards, stones that show. */
const CONCRETE: Stone = { ...ROME_STONES.travertine.cut, surface: 'lime', skin: { ...POZZOLAN.skin, beds: [ [ 0.42, 0.355, 0.265 ], [ 0.37, 0.31, 0.23 ], [ 0.46, 0.4, 0.31 ] ], coats: [ { colour: [ [ 0.26, 0.225, 0.17 ], [ 0.18, 0.155, 0.12 ] ], share: 0.4, cover: 0.45, length: 0.4, streak: 2, roughness: 0.94 } ] }, face: { grain: { length: 0.08, high: 0.003, fall: 0.8, least: 0.003 }, pits: [ { every: 0.03, radius: [ 0.001, 0.007 ], deep: 0.6, share: 0.3, crowd: 0.1 } ] }, edge: 0.012, fine: 0.006 };
/** A lamp of bronze that hangs on chains, two spouts with a flame. */
const LAMP: Carved = { ...GREEN_BRONZE, face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.26, 0.12 ], share: 0.2 }, edge: 0.0008, wears: 0.05, fine: 0.0011, form: { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'ball', size: [ 0.1, 0.042, 0.085 ] }, at: [ 0, 0, 0 ] }, ...[ 1, - 1 ].flatMap( ( e ): Placed[] => [ { form: { kind: 'limb', line: [ [ e * 0.04, 0.004, 0, 0.014 ], [ e * 0.075, 0.006, 0, 0.012 ], [ e * 0.1, 0.012, 0, 0.014 ] ] } }, { form: { kind: 'turned', line: [ [ 0, 0 ], [ 0, 0.007 ], [ 0.02, 0.007 ], [ 0.02, 0 ] ] }, at: [ e * 0.1, 0.012, 0 ], turn: [ 0, 0, Math.PI / 2 ], less: true } ] ), { form: { kind: 'limb', line: [ [ 0, 0.016, 0, 0.004 ], [ 0, 0.05, 0, 0.003 ] ] } } ] } };

export const ROME_WALLS = { materials: MATERIALS, brick: BRICK, great: GREAT, net: NET, bed: POZZOLAN, thin: ROMAN, painted, colours: COLOURS, fresco: FRESCO, brickwork: BRICK_STONE, concrete: CONCRETE, lamp: LAMP };
type Numbers = typeof ROME_WALLS;

const wall = ( from: Vec, to: Vec, thick: number, high: number, holes: Stretch[ 'holes' ] = [] ): Stretch => ( { from, to, thick, head: [ [ 0, high ], [ 99, high ] ], holes } );
/** A field of net with two courses of brick over and under it and a pier of brick beside it, as they built whole towns. */
function netted( s: Structure, { net, thin, bed }: Numbers ): void {

	const wide = 1.5, rows = 5, pitch = 0.054, field = 0.95, low = rows * pitch;
	const course = ( y: number, x0: number, x1: number, shift: number ) => { let x = x0; for ( let k = 0; x < x1 - 0.05; k ++ ) { const l = Math.min( x1 - x, k || ! shift ? 0.27 + jog( s, 0.03 ) : 0.15 ); s.place( block( s, 'thin brick', { ...thin, size: [ Math.round( ( l - 0.015 ) * 100 ) / 100, 0.037, 0.1 ] }, 6 ), [ x + l / 2, y, - 0.05 + jog( s, 0.0016 ) ], [ 1, jog( s, 0.006 ), 0 ], Y, { older: jog( s, 0.2 ) } ); x += l; } };
	for ( let r = 0; r < rows; r ++ ) for ( const y of [ ( r + 0.5 ) * pitch, low + field + ( r + 0.5 ) * pitch ] ) course( y, - wide / 2, wide / 2, r % 2 );
	for ( let r = 0; r * pitch < field - 0.02; r ++ ) course( low + ( r + 0.5 ) * pitch, wide / 2 - ( r % 6 < 3 ? 0.42 : 0.3 ), wide / 2, r % 2 );
	const steps: Point[] = [ [ - wide / 2, 0 ], ...Array.from( { length: 6 }, ( _, k ): Point[] => { const x = wide / 2 - ( k % 2 ? 0.3 : 0.42 ), y = k * 3 * pitch; return y < field ? [ [ x, y ], [ x, Math.min( field, y + 3 * pitch ) ] ] : []; } ).flat(), [ - wide / 2, field ] ];
	skinned( s, { at: [ 0, low, 0 ], along: X, up: Y, out: [ 0, 0, 1 ], area: { corners: steps, holes: [] } }, net );
	const high = 2 * low + field;
	s.place( cutBlock( s, 'bed', bed, [ [ - wide / 2, 0 ], [ wide / 2, 0 ], [ wide / 2, high ], [ - wide / 2, high ] ], 0.08, 1 ), [ 0, 0, - 0.05 ], X, Y );

}
export const ROME_WALL_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	romebrick: ( build, { brick: of }, seed ) => masoned( build.structure( { age: 0.45, damp: 0.08, coarse: 1.2 }, seed ), [ wall( [ - 0.95, 0, 0 ], [ 0.95, 0, 0 ], 0.6, 1.9, [ { at: 0.95, wide: 0.85, foot: 0.5, head: 1.2, rise: 0.12, ring: 0.45, arch: 'arc' } ] ) ], of ),
	romenet: ( build, n, seed ) => netted( build.structure( { age: 0.5, damp: 0.1, coarse: 1.2 }, seed ), n ),
	romefresco: ( build, { fresco }, seed ) => { const s = build.structure( { age: 0.4, damp: 0.04 }, seed ); s.place( carved( s, 'painted wall', fresco, 1 ), [ 0, H / 2, 0 ], X, Y ); },
	romelamp: ( build, { lamp }, seed ) => { const s = build.structure( { age: 0.4, damp: 0.04 }, seed ); s.place( carved( s, 'lamp', lamp, 1 ), [ 0, 0.05, 0 ], X, Y ); },
};
