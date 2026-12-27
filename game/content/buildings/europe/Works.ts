// Pieces of medieval buildings, two to five metres each, that show how the structures are laid: the field, the
// edge, the corner. Every one is a small skeleton under one of the lists; one whose name ends in `turned` is the
// same way of laying at another length, in another direction, under another seed.
import type { Bearing, StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Opens, type Skeleton, arcade, bones, box, bridge, carried, evenly, moved, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { EUROPE_BRICKS } from './Bricks.ts';
import { type EuropeKit, housed } from './Building.ts';
import { EUROPE_GLASS } from './Glass.ts';
import { dovecote, postMill } from './Castles.ts';
import { staveChurch } from './Churches.ts';
import { BATTLED, across, arched, chimney, cruckHouse, gabledHouse, opens, pitched, smithy, walledYard, wealden, well } from './Houses.ts';
import { EUROPE_LISTS } from './Lists.ts';
import { EUROPE_METALS } from './Metals.ts';
import { EUROPE_ROOFS } from './Roofs.ts';
import { EUROPE_ROUGH } from './Rough.ts';
import { EUROPE_STONES } from './Stones.ts';
import { cobbled } from './Streets.ts';
import { EUROPE_WALLS } from './Walls.ts';
import { EUROPE_WOODS } from './Woods.ts';

/** The lists with the materials of every trade. ( where two trades say another thing of a stone or a wood, the mason and the carpenter have the last word ) */
export const EUROPE_WORKS = { materials: { ...EUROPE_GLASS.materials, ...EUROPE_BRICKS.materials, ...EUROPE_ROOFS.materials, ...EUROPE_ROUGH.materials, ...EUROPE_METALS.materials, ...EUROPE_WALLS.materials, ...EUROPE_STONES.materials, ...EUROPE_WOODS.materials }, ...EUROPE_LISTS };
type Lists = typeof EUROPE_LISTS;

const piece = ( build: Build, numbers: typeof EUROPE_WORKS, seed: number, list: keyof Lists, plan: () => Skeleton, { turn = 0, coarse = 2.6, age = 0.45, damp = 0.08 }: { turn?: number } & Partial<Bearing> = {} ): void => housed( build, { age, damp, coarse }, seed, turn ? moved( plan(), [ 0, 0, 0 ], turn ) : plan(), numbers[ list ] as EuropeKit );
const RAD = Math.PI / 180, window_ = ( at: number, foot = 0.95, high = 1 ): Opens => opens( 'casement', at, 1.05, foot, high );

/** The end of a small house under a roof: the wall only as high as it takes to see the eave from below. */
const roofEnd = ( wide: number, deep: number, roof: Parameters<typeof carried>[ 0 ][ 'roof' ], more: Partial<Parameters<typeof carried>[ 0 ]> = {}, high = 1.5 ): Skeleton => carried( { on: box( wide, deep ), of: 'wall', thick: 0.3, storeys: [ { high } ], roof, gable: { of: 'gable' }, ...more } );
/** The corner of a house of two storeys, the upper one standing out to both sides. */
const jettied = ( wide: number, deep: number, out = 0.42 ): Skeleton => carried( { on: box( wide, deep ), of: 'wall', thick: 0.22, storeys: [
	{ high: 2.5, opens: [ [ window_( wide - 1.1 ) ] ] },
	{ high: 2.3, floor: 0.26, out: [ out, out, 0, 0 ], opens: [ [ window_( wide - 1.2, 0.95, 0.9 ) ], [ window_( 1.3, 0.95, 0.9 ) ] ] },
] } );
/** A roof seen from the floor of its hall: two bays between three frames. */
const hall = ( as: 'crown' | 'king' | 'hammer' | 'scissor', wide = 5.4, bay = 2.6 ): Skeleton => carried( { on: box( 2 * bay, wide ), of: [ null, null, 'wall', 'wall' ], thick: 0.35, storeys: [ { high: 2.6 } ], roof: pitched( { as: 'gables', over: 0.05 }, 48, 0.3, { purlins: [ 1.3 ], truss: { as, at: [ 0.5, bay, 2 * bay - 0.3 ], down: 2.6 } } ) } );
/** One wall with one thing in it. */
const walled = ( wide: number, high: number, thick: number, one: readonly Opens[], more: Partial<Parameters<typeof carried>[ 0 ]> = {} ): Skeleton => carried( { on: box( wide, thick ), of: [ 'wall', null, null, null ], thick, storeys: [ { high, opens: [ one ] } ], ...more } );
/** A walk along a court: arches on pairs of thin columns that stand on a low wall, a vault over it, the wall behind. */
const walk = ( n: number, bay: number, deep = 2.6 ): Skeleton => {

	const long = n * bay, low = 0.55, spring = 1.95, x = ( k: number ) => ( k - n / 2 ) * bay;
	return together( carried( { on: box( long + 0.5, 0.5 ), of: [ 'low', 'low', null, 'low' ], thick: 0.5, storeys: [ { high: low } ] } ), arcade( [ - long / 2, low, 0 ], [ long / 2, low, 0 ], { n, spring: spring - low, head: 3.9 - low, thick: 0.5, between: 0.42, post: 0.09, deep: 2, arch: 'pointed', rise: 0.62, posts: 'colonnette' } ), bones( {
		vaults: Array.from( { length: n }, ( _, k ) => ( { as: 'groin' as const, corners: [ [ x( k ), - 0.25 ], [ x( k + 1 ), - 0.25 ], [ x( k + 1 ), - deep ], [ x( k ), - deep ] ] as Array<[ number, number ]>, spring, rise: 1.35, thick: 0.14, arch: 'pointed' as const } ) ),
		walls: [ { as: 'wall', of: 'wall', from: [ - long / 2, 0, - deep - 0.25 ], to: [ long / 2, 0, - deep - 0.25 ], thick: 0.5, out: [ 0, 0, 1 ], head: [ [ 0, 3.9 ], [ long, 3.9 ] ] } ],
		floors: [ { as: 'floor', of: 'paved', corners: [ [ - long / 2, - 0.1 ], [ long / 2, - 0.1 ], [ long / 2, - deep ], [ - long / 2, - deep ] ], holes: [], top: 0, thick: 0.12, way: [ 1, 0, 0 ] } ],
	} ) );

};
/** One pier of a bridge and half an arch to either side. */
const pier = ( span: number, wide = 3.4 ): Skeleton => bridge( { spans: [ span, span ], piers: [ 0.4, 1.5, 0.4 ], wide, parapet: { high: 0.85, thick: 0.35 }, spring: 0.9, ends: 0.9 + span / 2 + 0.5, over: 0.12, ring: 0.42, waters: { high: 1.5, pitch: 58 } } );
/** A gallery on posts before an upper floor, a stair up to it. */
const gallery = ( n: number, bay = 1.9 ): Skeleton => {

	const long = n * bay, low = 2.5, z = 1.35, xs = Array.from( { length: n + 1 }, ( _, k ) => ( k - n / 2 ) * bay );
	return together( carried( { on: box( long, 0.22 ), of: [ 'wall', null, null, null ], thick: 0.2, storeys: [ { high: low, opens: [ [ opens( 'housedoor', 0.5 * bay + 0.1, 1, 0, 1.95 ) ] ] }, { high: 2.2, of: [ 'upper', null, null, null ], opens: [ [ opens( 'housedoor', long - 0.55 * bay, 0.95, 0, 1.85 ) ] ] } ] } ), bones( {
		posts: xs.map( ( x ) => ( { of: 'post', foot: [ x, 0, z ] as Vec, head: [ x, low + 2.2, z ] as Vec, radius: 0.09, corner: false } ) ),
		bars: xs.slice( 1 ).flatMap( ( x, k ) => [ low - 0.3, low + 2.1 ].map( ( y ) => ( { as: 'beam' as const, of: 'plate', from: [ xs[ k ], y, z ] as Vec, to: [ x, y, z ] as Vec, high: 0.18, wide: 0.16 } ) ) ),
		floors: [ { as: 'floor', of: 'gallery', corners: [ [ - long / 2, z + 0.1 ], [ long / 2, z + 0.1 ], [ long / 2, 0.12 ], [ - long / 2, 0.12 ] ], holes: [], top: low, thick: 0.22, way: [ 0, 0, 1 ] } ],
		rails: xs.slice( 1 ).map( ( x, k ) => ( { as: 'rail' as const, line: [ [ xs[ k ] + 0.09, low, z ], [ x - 0.09, low, z ] ] as Vec[], high: 0.95 } ) ),
	} ) );

};
/** A small house of one room and a loft: one skeleton that stands in several lists. */
const smallHouse = (): Skeleton => together( carried( { on: box( 5.4, 4.4 ), of: 'wall', thick: 0.32, storeys: [ { high: 2.5, opens: [ [ opens( 'housedoor', 3.9, 1, 0, 1.95 ), opens( 'casement', 1.6, 1.1, 0.95, 1 ) ], [ opens( 'casement', 2.2, 1, 0.95, 1 ) ] ] } ], roof: pitched( { as: 'gables', over: 0.2 }, 50, 0.35, { purlins: [ 1.3 ] } ), gable: { of: 'gable', opens: [ opens( 'casement', 2.2, 0.8, 0.6, 0.8 ) ] } } ), chimney( [ - 1.4, 0 ], 4.2, 1.7 ) );
const TILE_ROOF = pitched( { as: 'half', upto: 0.9, over: 0.22 }, 50, 0.32 );

export const EUROPE_WORK_SAMPLES: Readonly<Record<string, Sample<typeof EUROPE_WORKS>>> = {
	// ---- roofs: a verge, a hip and a ridge each
	tiledroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'weald', () => roofEnd( 3.6, 3.6, TILE_ROOF ) ),
	tiledroofturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'german', () => together( roofEnd( 4.4, 3, pitched( { as: 'hips' }, 56, 0.3, { flatter: [ 0.9, 40 ] } ) ), across( [ 0.2, 1.05 ], 2, 1.2, 1.3, 0.75, { pitch: 56, eave: 0.12, rafter: 0.08, cover: 0.08 }, { front: undefined, storeys: [ { high: 0.75, opens: [ [ opens( 'casement', 0.6, 0.55, 0.12, 0.5 ) ] ] } ] } ) ), { turn: 27 * RAD } ),
	slateroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', () => together( roofEnd( 3.6, 3.4, pitched( { as: 'gables', over: 0.1 }, 50, 0.28 ) ), chimney( [ 0.9, 0 ], 3.1, 1.5 ) ) ),
	strawhouse: ( build, numbers, seed ) => piece( build, numbers, seed, 'thatch', () => roofEnd( 3.6, 3.4, pitched( { as: 'half', upto: 0.8, over: 0.3 }, 52, 0.45, { cover: 0.42 } ) ), { coarse: 2.8 } ),
	hollowroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'tuscan', () => roofEnd( 3.6, 3.4, pitched( { as: 'hips' }, 24, 0.55 ) ) ),
	shingleroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'stave', () => together( roofEnd( 3, 2.8, pitched( { as: 'gables', over: 0.35 }, 60, 0.35, { rafter: 0.1 } ), { thick: 0.12 }, 1.2 ), bones( { posts: [ { of: 'dragon', foot: [ - 1.8, 1.2 + 1.4 * Math.tan( 60 * RAD ) + 0.05, 0 ], head: [ - 1.8, 2.5 + 1.4 * Math.tan( 60 * RAD ), 0 ], radius: 0.05, corner: false, way: [ - 1, 0, 0 ] } ] } ) ) ),
	leadenroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'minster', () => roofEnd( 3.6, 2.6, pitched( { as: 'lean', over: 0.05 }, 24, 0.12 ), { of: [ 'wall', 'wall', null, 'wall' ], gable: undefined } ) ),
	conedroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'castle', () => carried( { on: { round: 1.7 }, of: 'wall', thick: 0.4, storeys: [ { high: 1.3 } ], roof: pitched( { as: 'cone' }, 58, 0.3, { flatter: [ 0.7, 44 ], of: 'cap' } ) } ) ),
	// ---- frames
	framecorner: ( build, numbers, seed ) => piece( build, numbers, seed, 'close', () => jettied( 3, 2.8 ) ),
	framecornerturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'nogged', () => jettied( 3.8, 2.4, 0.3 ), { turn: - 24 * RAD } ),
	germanframe: ( build, numbers, seed ) => piece( build, numbers, seed, 'german', () => jettied( 3.4, 2.8, 0.3 ) ),
	netframe: ( build, numbers, seed ) => piece( build, numbers, seed, 'french', () => jettied( 3.2, 2.8, 0.35 ) ),
	hallroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'weald', () => hall( 'crown' ) ),
	hallroofturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', () => hall( 'hammer', 6.2, 2.4 ), { turn: 18 * RAD } ),
	// ---- what stands in a wall
	churchwindow: ( build, numbers, seed ) => piece( build, numbers, seed, 'minster', () => walled( 3.2, 4.2, 0.7, [ arched( 'traceried', 1.6, 1.9, 0.7, 1.7, 'pointed', 1.45, { lights: 3, ring: 0.3 } ) ] ) ),
	churchwindowturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', () => walled( 4.6, 3.6, 0.7, [ arched( 'traceried', 1.4, 1.2, 0.8, 1.1, 'pointed', 1, { lights: 2, ring: 0.28 } ), arched( 'lancet', 3.4, 0.6, 0.9, 1.2, 'pointed', 0.55, { ring: 0.26, sunk: 0.2 } ) ] ), { turn: 22 * RAD } ),
	churchportal: ( build, numbers, seed ) => piece( build, numbers, seed, 'minster', () => walled( 3.6, 3.8, 0.9, [ arched( 'portal', 1.8, 2, 0, 1.75, 'pointed', 1.4, { ring: 0.34 } ) ] ) ),
	castlegate: ( build, numbers, seed ) => piece( build, numbers, seed, 'castle', () => walled( 4.6, 4.6, 1, [ arched( 'gate', 2.3, 2.5, 0, 2.1, 'pointed', 1.5, { ring: 0.42 } ) ], { head: { ...BATTLED, high: 1.5, sill: 0.8, merlon: 1.1, gap: 0.6 } } ) ),
	townhousewindow: ( build, numbers, seed ) => piece( build, numbers, seed, 'hansa', () => walled( 3.4, 3.6, 0.5, [ arched( 'archwindow', 1.7, 1.7, 0.8, 1.2, 'arc', 0.6, { ring: 0.28, lights: 3 } ) ] ) ),
	shopfront: ( build, numbers, seed ) => piece( build, numbers, seed, 'german', () => carried( { on: box( 3.8, 0.24 ), of: [ 'wall', null, null, null ], thick: 0.22, storeys: [ { high: 2.7, opens: [ [ opens( 'stall', 1.25, 1.7, 0.8, 1.35 ), opens( 'housedoor', 3.05, 0.95, 0, 1.95 ) ] ] }, { high: 2.1, floor: 0.26, out: [ 0.3, 0, 0, 0 ], of: [ 'upper', null, null, null ], opens: [ [ opens( 'shuttered', [ 1.05, 2.85 ], 0.8, 0.75, 1 ) ] ] } ] } ) ),
	shopfrontturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', () => walled( 5.4, 3.5, 0.5, [ arched( 'market', 1.45, 1.75, 0.85, 0.75, 'basket', 0.62, { ring: 0.24 } ), arched( 'market', 4.35, 1.3, 0.85, 0.75, 'basket', 0.5, { ring: 0.24 } ), arched( 'door', 2.98, 0.9, 0, 1.6, 'basket', 0.32, { ring: 0.2 } ) ] ), { turn: - 14 * RAD, damp: 0.35 } ),
	// ---- walks, bridges, galleries
	cloisterwalk: ( build, numbers, seed ) => piece( build, numbers, seed, 'abbey', () => walk( 2, 1.9 ) ),
	cloisterwalkturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'tuscan', () => walk( 3, 1.6, 2.2 ), { turn: 24 * RAD } ),
	bridgepier: ( build, numbers, seed ) => piece( build, numbers, seed, 'bridge', () => pier( 3.2 ), { coarse: 2.8 } ),
	inngallery: ( build, numbers, seed ) => piece( build, numbers, seed, 'weald', () => gallery( 2 ) ),
	inngalleryturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'close', () => gallery( 3, 1.6 ), { turn: - 20 * RAD } ),
	// (a niche in a stepped gable, blind)
	steppedgable: ( build, numbers, seed ) => piece( build, numbers, seed, 'hansa', () => carried( { on: box( 3.6, 2.6 ), of: 'wall', thick: 0.42, storeys: [ { high: 1.2 } ], roof: pitched( { as: 'gables', over: 0 }, 55, 0.25, { toward: true, past: { as: 'steps', high: 0.55, steps: 3 } } ), gable: { of: 'wall', opens: [ arched( 'niche', evenly( 2, 3.6, 1.3 ), 0.62, 0.35, 0.8, 'pointed', 0.5, { ring: 0.14 } ) ] } } ) ),
	cobbledstreet: ( build, _numbers, seed ) => cobbled( build.structure( { age: 0.4, damp: 0.25, coarse: 1.8 }, seed ), [ [ - 0.4, 3.2 ], [ 0.1, 0.2 ], [ - 1.6, - 3 ] ], { wide: 2.6 } ),
	cobbledstreetturned: ( build, _numbers, seed ) => cobbled( build.structure( { age: 0.6, damp: 0.4, coarse: 1.8 }, seed + 6 ), [ [ - 3.4, 0.9 ], [ - 0.9, - 0.4 ], [ 1.2, - 0.1 ], [ 3.2, - 1.2 ] ], { wide: 1.9, gutter: 0.26 } ),
	// ---- whole buildings, as coarse as one sees them from across the road
	wealdenhouse: ( build, numbers, seed ) => piece( build, numbers, seed, 'weald', () => wealden(), { coarse: 6 } ),
	cruckcottage: ( build, numbers, seed ) => piece( build, numbers, seed, 'thatch', () => cruckHouse(), { coarse: 5 } ),
	dovehouse: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', () => dovecote(), { coarse: 4.5 } ),
	millonpost: ( build, numbers, seed ) => piece( build, numbers, seed, 'mill', () => postMill(), { coarse: 5 } ),
	churchofstaves: ( build, numbers, seed ) => piece( build, numbers, seed, 'stave', () => staveChurch(), { coarse: 7 } ),
	cornershop: ( build, numbers, seed ) => piece( build, numbers, seed, 'german', () => gabledHouse( { wide: 6.6, deep: 7, storeys: [ 2.9, 2.5 ], pitch: 56, stalls: true, windows: 3 } ), { coarse: 5 } ),
	openforge: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', () => smithy(), { coarse: 5 } ),
	drawwell: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', () => well(), { coarse: 2.4 } ),
	farmyard: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', () => walledYard( { wide: 8, deep: 5 } ), { coarse: 4 } ),
	// ---- one house, four lists
	houseofoak: ( build, numbers, seed ) => piece( build, numbers, seed, 'weald', smallHouse, { coarse: 4 } ),
	houseofstone: ( build, numbers, seed ) => piece( build, numbers, seed, 'cotswold', smallHouse, { coarse: 4 } ),
	houseofbrick: ( build, numbers, seed ) => piece( build, numbers, seed, 'hansa', smallHouse, { coarse: 4 } ),
	houseoflime: ( build, numbers, seed ) => piece( build, numbers, seed, 'ochre', smallHouse, { coarse: 4 } ),
	houseofflint: ( build, numbers, seed ) => piece( build, numbers, seed, 'norfolk', smallHouse, { coarse: 4 } ),
};
