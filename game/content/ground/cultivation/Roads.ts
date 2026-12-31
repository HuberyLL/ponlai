// The ways and courts of the cultivation world, from a track that feet have made to the white stone before a hall.
//
// What is laid is a pattern of pieces and lies on the earth of its joints ( Pieces.ts ); a way that bends or climbs is
// followed by the scene's `way`, so the same numbers pave a court, a winding lane and a stair.
import type { Paving, StoneSet, SurfaceNumbers } from '../../../../packages/render/ground.ts';
import { type Colour, CRUMBLY, CRUMBS, DUST, GREEN, HEWN, LAID, LOOSE, SEEP, cut, earthy, lit } from './Basis.ts';

/** Blue-grey stone from the quarry, the commonest of all that is laid; the brown and the grey of stones taken as they lie; and brick
 * burnt grey. */
const BLUESTONE: readonly Colour[] = [ [ 0.176, 0.19, 0.189 ], [ 0.146, 0.16, 0.162 ], [ 0.212, 0.22, 0.212 ], [ 0.17, 0.17, 0.153 ], [ 0.125, 0.136, 0.14 ] ];
const FIELDSTONE: readonly Colour[] = [ [ 0.27, 0.225, 0.158 ], [ 0.215, 0.182, 0.132 ], [ 0.325, 0.28, 0.205 ], [ 0.235, 0.18, 0.115 ], [ 0.185, 0.172, 0.142 ] ];
const BRICK: readonly Colour[] = [ [ 0.142, 0.148, 0.148 ], [ 0.114, 0.12, 0.122 ], [ 0.175, 0.18, 0.174 ], [ 0.14, 0.134, 0.12 ], [ 0.092, 0.097, 0.1 ] ];

const FACE: SurfaceNumbers[ 'relief' ] = { sheets: [ { length: 0.5, piece: 0.07, high: 0.002, share: 0.24, worn: 0.6 } ], dishes: [ { size: 0.2, deep: 0.0022, worn: 0.8 }, { size: 0.035, deep: 0.0009, worn: 0.6 } ], grain: { length: 0.14, high: 0.0016, fall: 0.9, least: 0.004 } };
const ROUGH: SurfaceNumbers[ 'relief' ] = { sheets: [ { length: 0.6, piece: 0.12, high: 0.005, share: 0.36, worn: 0.8, lean: 0.03 } ], dishes: [ { size: 0.26, deep: 0.007, worn: 0.8 }, { size: 0.06, deep: 0.0022, worn: 0.6 } ], grain: { length: 0.2, high: 0.004, fall: 0.9, least: 0.004 } };
/** where feet go stone is smoother than where they do not */
const SMOOTH = { ...HEWN, rough: { length: 0.03, high: 0.0006, fall: 0.8 } };

const cells = ( long: number, wide: number, more: Partial<Paving> = {} ): Paving => ( { as: 'cells', long: [ long, long ], wide: [ wide, wide ], strays: 0.8, joint: 0.02, ragged: [ [ 0.14, 0.005 ], [ 0.04, 0.0025 ] ], corner: 0.04, round: 0.012, settled: 0.005, leans: 0.012, ...more } );
const rows = ( long: Paving[ 'long' ], wide: Paving[ 'wide' ], more: Partial<Paving> = {} ): Paving => ( { as: 'rows', long, wide, joint: 0.008, ragged: [ [ 0.12, 0.0022 ], [ 0.03, 0.0014 ] ], corner: 0.008, round: 0.006, settled: 0.0025, leans: 0.005, ...more } );

export const WAYS: readonly SurfaceNumbers[] = [
	{
		// a track of beaten yellow earth, the paler the more it is walked on
		...LOOSE, name: 'earth-way', swell: [ [ 2.3, 0.035 ] ],
		relief: { dishes: [ { size: 0.34, deep: 0.013, worn: 0.9 }, { size: 0.12, deep: 0.004, worn: 0.7 } ], grain: { length: 0.3, high: 0.014, fall: 0.88, least: 0.008 } },
		skin: earthy( [ [ 0.38, 0.29, 0.175 ], [ 0.33, 0.247, 0.145 ], [ 0.43, 0.335, 0.21 ] ], { coats: [ { colour: [ [ 0.26, 0.19, 0.112 ], [ 0.195, 0.142, 0.083 ] ], share: 0.34, cover: 0.6, length: 0.2, gather: [ 2.1, 0.8 ], hollow: 0.8, roughness: 0.92 }, { colour: [ [ 0.47, 0.38, 0.25 ], [ 0.51, 0.42, 0.285 ] ], share: 0.32, cover: 0.55, length: 0.5, gather: [ 1.8, 0.7 ], hollow: - 0.3, roughness: 0.95 }, CRUMBS ] } ),
	},
	{
		// broken stone beaten into it, for carts
		...LOOSE, name: 'gravel-way', thick: 0.03, swell: [ [ 2.6, 0.04 ] ], relief: { dishes: [ { size: 0.7, deep: 0.008, worn: 0.9 } ], grain: { length: 0.4, high: 0.012, fall: 0.85, least: 0.006 } },
		skin: earthy( [ [ 0.27, 0.245, 0.2 ], [ 0.225, 0.205, 0.168 ], [ 0.32, 0.292, 0.24 ] ], { coats: [ { colour: [ [ 0.23, 0.182, 0.12 ], [ 0.18, 0.14, 0.09 ] ], share: 0.34, cover: 0.6, length: 0.5, gather: [ 2.2, 0.8 ], hollow: 0.5, roughness: 0.93 }, CRUMBS ] } ),
		grain: { side: 0.3, texels: 1024, rough: { length: 0.04, high: 0.0016, fall: 0.8 }, grains: [ { size: 0.0035, high: 0.0009, differ: 0.4, share: 0.9 }, { size: 0.0085, high: 0.0028, differ: 0.6, share: 0.6 }, { size: 0.017, high: 0.005, differ: 0.5, share: 0.24 } ], pits: [], shade: 0.5, stain: 0.14 },
	},
	{
		// what lies in the joints of all that is laid, and here and there comes over a stone's edge
		...LOOSE, name: 'joint-earth', swell: [ [ 3.6, 0.014 ] ], relief: { grain: { length: 0.34, high: 0.0055, fall: 0.75, least: 0.004 } },
		skin: earthy( [ [ 0.155, 0.122, 0.082 ], [ 0.115, 0.09, 0.06 ], [ 0.2, 0.16, 0.11 ] ], { coats: [ { ...GREEN, share: 0.46, cover: 0.85 }, CRUMBS ] } ),
	},
	{
		// the same where nobody has cleared it for a long time: moss and small weeds in it
		...LOOSE, name: 'joint-moss', swell: [ [ 3.6, 0.014 ] ], relief: { dishes: [ { size: 0.06, deep: - 0.008, worn: 0.6 } ], grain: { length: 0.4, high: 0.017, fall: 0.75, least: 0.004 } },
		skin: earthy( [ [ 0.066, 0.082, 0.022 ], [ 0.046, 0.062, 0.017 ], [ 0.095, 0.107, 0.033 ] ], { edge: 0.35, grime: { colour: [ 0.024, 0.027, 0.012 ], most: 0.8 }, coats: [ { colour: [ [ 0.13, 0.1, 0.064 ], [ 0.09, 0.068, 0.044 ] ], share: 0.3, cover: 0.85, length: 0.14, sharp: 2, gather: [ 1, 0.9 ], roughness: 0.93 }, CRUMBS ], roughness: [ 0.96, 0.6 ] } ),
		grain: { ...CRUMBLY, rough: { length: 0.012, high: 0.0035, fall: 0.6 }, grains: [ { size: 0.0018, high: 0.0011, differ: 0.4, share: 0.85 } ], shade: 0.65 },
	},
	{
		// single stones to step on, in grass
		...LAID, name: 'stepping-stones', on: 'turf-earth', under: 0.028, swell: [ [ 2, 0.05 ] ],
		pieces: cells( 0.66, 0.56, { strays: 0.42, joint: 0.17, corner: 0.09, round: 0.02, ragged: [ [ 0.24, 0.022 ], [ 0.07, 0.006 ] ], settled: 0.008, leans: 0.03, dome: 0.006 } ),
		relief: ROUGH, skin: cut( FIELDSTONE, { coats: [ { ...GREEN, share: 0.42, cover: 0.65 }, { ...DUST, share: 0.2 } ] } ),
	},
	{
		// stones laid as they were found, corner to edge
		...LAID, name: 'flag-way', on: 'joint-earth', under: 0.013, pieces: cells( 0.5, 0.4, { joint: 0.026 } ), relief: ROUGH, skin: cut( FIELDSTONE, { coats: [ { ...GREEN, share: 0.14 }, { ...DUST, share: 0.24 } ] } ),
	},
	{
		// the street of a market town: long slabs across it, hollowed and polished by feet
		...LAID, name: 'slab-street', on: 'joint-earth', under: 0.01, pieces: rows( [ 0.8, 1.35 ], [ 0.3, 0.46 ], { turn: 1.5708, split: 0.12, dome: - 0.004 } ), relief: FACE,
		skin: cut( BLUESTONE, { coats: [ { ...DUST, share: 0.26, cover: 0.42 }, { ...GREEN, share: 0, cover: 0.45 } ], roughness: [ 0.6, 0.22 ] } ), grain: SMOOTH,
	},
	{
		// the court of a sect: great squares, their joints in line
		...LAID, name: 'square-court', on: 'joint-earth', under: 0.007, pieces: rows( [ 0.9, 0.9 ], [ 0.9, 0.9 ], { bond: 0, joint: 0.007, split: 0.06, settled: 0.0016, leans: 0.003 } ), relief: FACE,
		skin: cut( BLUESTONE, { differ: 0.12, coats: [ { ...DUST, share: 0.2, cover: 0.4, length: 0.7 }, { ...GREEN, share: 0, cover: 0.45 } ], roughness: [ 0.66, 0.24 ] } ), grain: SMOOTH,
	},
	{
		// the same in a court that has been left alone: moss in every joint and over the corners
		...LAID, name: 'mossy-court', on: 'joint-moss', under: 0.017, pieces: rows( [ 0.62, 0.62 ], [ 0.62, 0.62 ], { bond: 0.5, joint: 0.022, round: 0.012, split: 0.16, settled: 0.006, leans: 0.014 } ), relief: ROUGH,
		skin: cut( BLUESTONE, { coats: [ { ...GREEN, share: 0.54, cover: 0.78 }, { ...DUST, share: 0.22, cover: 0.4 } ] } ),
	},
	{
		// a garden path of small grey bricks, set on edge at right angles
		...LAID, name: 'herringbone-way', on: 'joint-earth', under: 0.007, pieces: { as: 'herringbone', long: [ 0.26, 0.26 ], wide: [ 0.065, 0.065 ], turn: 0.785, joint: 0.006, ragged: [ [ 0.05, 0.0014 ], [ 0.016, 0.0009 ] ], corner: 0.004, round: 0.005, settled: 0.0028, leans: 0.02, split: 0.05 },
		relief: { dishes: [ { size: 0.05, deep: 0.0016, worn: 0.8 } ], grain: { length: 0.05, high: 0.0012, fall: 0.85, least: 0.004 } }, skin: cut( BRICK, { differ: 0.22, drift: [ 0.2, 0.12 ], coats: [ { ...GREEN, share: 0.02 }, { ...DUST, share: 0.24 } ], roughness: [ 0.88, 0.4 ] } ),
	},
	{
		// a yard of larger ones, laid flat, each row half a brick on
		...LAID, name: 'brick-court', on: 'joint-earth', under: 0.007, pieces: rows( [ 0.3, 0.3 ], [ 0.15, 0.15 ], { bond: 0.5, joint: 0.007, corner: 0.005, settled: 0.003, leans: 0.014, split: 0.07, gone: 0.004 } ),
		relief: { dishes: [ { size: 0.09, deep: 0.0024, worn: 0.8 } ], grain: { length: 0.07, high: 0.0014, fall: 0.85, least: 0.004 } }, skin: cut( BRICK, { differ: 0.2, drift: [ 0.25, 0.12 ], coats: [ { ...GREEN, share: 0 }, { ...DUST, share: 0.2 } ], roughness: [ 0.86, 0.4 ] } ),
	},
	{
		// round stones from a stream, set close
		...LAID, name: 'cobble-way', on: 'joint-earth', under: 0.03, pieces: cells( 0.125, 0.098, { strays: 0.66, joint: 0.009, ragged: [ [ 0.05, 0.0022 ] ], corner: 0.03, round: 0.01, dome: 0.022, settled: 0.005, leans: 0.05 } ),
		relief: { dishes: [ { size: 0.05, deep: 0.0016, worn: 0.8 } ], grain: { length: 0.06, high: 0.0015, fall: 0.9, least: 0.004 } },
		skin: cut( [ ...FIELDSTONE, [ 0.17, 0.182, 0.184 ], [ 0.36, 0.33, 0.27 ], [ 0.22, 0.148, 0.1 ] ], { differ: 0.28, drift: [ 0.12, 0.14 ], coats: [ { ...DUST, share: 0.24, cover: 0.45 }, { ...GREEN, share: 0 } ], roughness: [ 0.56, 0.22 ] } ), grain: SMOOTH,
	},
	{
		// a market street of stones the size of a hand, squared by a hammer and worn round by wheels
		...LAID, name: 'sett-street', on: 'joint-earth', under: 0.014, pieces: rows( [ 0.17, 0.3 ], [ 0.15, 0.2 ], { turn: 1.5708, joint: 0.014, ragged: [ [ 0.09, 0.006 ], [ 0.03, 0.003 ] ], corner: 0.03, round: 0.014, dome: 0.007, settled: 0.005, leans: 0.03 } ),
		relief: { dishes: [ { size: 0.07, deep: 0.0024, worn: 0.8 } ], grain: { length: 0.08, high: 0.002, fall: 0.9, least: 0.004 } },
		skin: cut( [ [ 0.2, 0.168, 0.122 ], [ 0.155, 0.135, 0.105 ], [ 0.25, 0.212, 0.158 ], [ 0.17, 0.165, 0.15 ], [ 0.13, 0.113, 0.09 ] ], { differ: 0.24, drift: [ 0.2, 0.12 ], coats: [ { ...DUST, share: 0.3 }, { ...GREEN, share: 0 } ], roughness: [ 0.6, 0.24 ] } ), grain: SMOOTH,
	},
	{
		// before a hall or over a lake: white marble, cut so well that a blade finds no joint
		...LAID, name: 'marble-way', on: 'joint-earth', under: 0.008, pieces: rows( [ 1.2, 1.2 ], [ 0.6, 0.6 ], { bond: 0.5, joint: 0.004, ragged: [ [ 0.2, 0.0008 ] ], corner: 0.004, round: 0.004, settled: 0.0009, leans: 0.0016 } ),
		relief: { dishes: [ { size: 0.4, deep: 0.0012, worn: 0.8 } ], grain: { length: 0.2, high: 0.0007, fall: 0.9, least: 0.004 } },
		skin: cut( [ [ 0.66, 0.655, 0.62 ], [ 0.6, 0.6, 0.572 ], [ 0.7, 0.695, 0.66 ] ], { differ: 0.07, drift: [ 0.7, 0.07 ], mottle: [ [ 0.2, 0.05 ], [ 0.05, 0.03 ] ], grime: { colour: [ 0.27, 0.245, 0.2 ], most: 0.6 }, edge: 0.03, coats: [ { colour: [ [ 0.46, 0.47, 0.465 ], [ 0.34, 0.355, 0.36 ] ], share: 0.24, cover: 0.45, length: 0.32, streak: 1, gather: [ 0.9, 0.9 ], roughness: 0.4 }, { ...DUST, colour: [ [ 0.45, 0.41, 0.34 ], [ 0.38, 0.34, 0.27 ] ], share: 0.2, cover: 0.4 } ], roughness: [ 0.42, 0.16 ] } ),
		grain: { ...HEWN, rough: { length: 0.03, high: 0.0002, fall: 0.85 }, grains: [ { size: 0.0016, high: 0.00004, differ: 0.08, share: 0.8 } ], pits: [ { every: 0.02, radius: [ 0.0004, 0.0016 ], deep: 0.4, share: 0.2 } ], shade: 0.2, stain: 0.05 },
	},
	{
		// a road of ages ago: heaved by roots, cracked, a good many of its stones gone
		...LAID, name: 'old-road', on: 'joint-moss', under: 0.012, swell: [ [ 2.4, 0.09 ] ], pieces: rows( [ 0.6, 1.15 ], [ 0.42, 0.66 ], { joint: 0.036, ragged: [ [ 0.3, 0.018 ], [ 0.09, 0.009 ], [ 0.03, 0.004 ] ], corner: 0.05, round: 0.024, settled: 0.022, leans: 0.075, gone: 0.17, split: 0.4 } ), relief: ROUGH,
		skin: cut( FIELDSTONE, { differ: 0.2, coats: [ { ...GREEN, share: 0.56, cover: 0.8 }, { colour: [ [ 0.38, 0.39, 0.35 ], [ 0.46, 0.47, 0.42 ] ], share: 0.3, cover: 0.55, length: 0.07, sharp: 2.5, gather: [ 0.6, 0.6 ], roughness: 0.9 }, { ...DUST, share: 0.3 } ], roughness: [ 0.86, 0.36 ] } ),
	},
	{
		// up a mountain, each step one or two long stones laid level across the way
		...LAID, name: 'stone-steps', on: 'joint-earth', under: 0.012, swell: [ [ 3.6, 0.01 ] ], pieces: rows( [ 0.9, 1.5 ], [ 0.36, 0.36 ], { turn: 1.5708, joint: 0.045, ragged: [ [ 0.3, 0.006 ], [ 0.08, 0.003 ] ], corner: 0.012, round: 0.014, dome: - 0.006, settled: 0.004, leans: 0.012, level: 1, front: 0.045, split: 0.1 } ), relief: ROUGH,
		skin: cut( BLUESTONE, { coats: [ { ...GREEN, share: 0.26, cover: 0.6 }, { ...DUST, share: 0.24 }, { ...SEEP, share: 0.36, cover: 0.55 } ] } ),
	},
	{
		// where there were only the mountain's own stones for it
		...LAID, name: 'wild-steps', on: 'joint-moss', under: 0.02, swell: [ [ 2, 0.03 ] ], pieces: rows( [ 1.3, 2.7 ], [ 0.44, 0.56 ], { turn: 1.5708, joint: 0.034, ragged: [ [ 0.5, 0.03 ], [ 0.16, 0.016 ], [ 0.05, 0.007 ] ], corner: 0.04, round: 0.012, dome: - 0.008, settled: 0.016, leans: 0.012, level: 1, front: 0.075, gone: 0.01 } ), relief: ROUGH,
		skin: cut( FIELDSTONE.map( ( c ) => lit( c, 0.75 ) ), { differ: 0.2, coats: [ { ...GREEN, share: 0.5, cover: 0.8 }, { ...DUST, share: 0.24 }, { ...SEEP, share: 0.76 } ], roughness: [ 0.86, 0.36 ] } ),
	},
	{
		// a walk of boards along a cliff or over a bog; what is under it lies in the dark
		...LAID, name: 'plank-way', on: 'under-planks', under: 0.06, swell: [], pieces: rows( [ 2.2, 3 ], [ 0.17, 0.24 ], { joint: 0.011, ragged: [ [ 0.7, 0.003 ], [ 0.12, 0.0014 ] ], corner: 0.004, round: 0.005, settled: 0.004, leans: 0.014, dome: - 0.003, stretch: 16 } ),
		relief: { dishes: [ { size: 0.05, deep: 0.0015, worn: 0.8 } ], grain: { length: 0.034, high: 0.0034, fall: 0.6, least: 0.004 } },
		skin: cut( [ [ 0.23, 0.185, 0.135 ], [ 0.19, 0.158, 0.12 ], [ 0.28, 0.232, 0.178 ], [ 0.205, 0.148, 0.095 ] ], { differ: 0.24, drift: [ 0.11, 0.22 ], mottle: [ [ 0.03, 0.26 ], [ 0.011, 0.24 ] ], grime: { colour: [ 0.045, 0.035, 0.026 ], most: 0.8 }, coats: [ { ...GREEN, share: 0 }, { ...DUST, share: 0.18, cover: 0.35 } ], roughness: [ 0.82, 0.36 ] } ),
		grain: { side: 0.24, texels: 1024, rough: { length: 0.02, high: 0.0006, fall: 0.8 }, grains: [], pits: [ { every: 0.02, radius: [ 0.0005, 0.0018 ], deep: 0.8, share: 0.2 } ], shade: 0.35, stain: 0.12 },
	},
	{ ...LOOSE, name: 'under-planks', relief: {}, skin: earthy( [ [ 0.018, 0.015, 0.012 ], [ 0.012, 0.01, 0.008 ] ] ) },
];

export const WAY_STONES: readonly StoneSet[] = [
	{ kind: 'path-stone', on: [ 'earth-way' ], grown: [ 0.14, 0.05, 0.02 ], each: 12, size: [ 0.18, 0.008 ], cover: 0.014, more: 4.8, gather: [ 1.1, 0.95 ], sunk: [ 0.5, 0.85 ], heaped: 0 },
	{ kind: 'gravel-stone', on: [ 'gravel-way' ], grown: [ 0.06, 0.03, 0.014 ], each: 14, size: [ 0.075, 0.009 ], cover: 0.09, more: 5, gather: [ 2.4, 0.5 ], sunk: [ 0.35, 0.75 ], heaped: 0.3, trod: 0.6 },
];
