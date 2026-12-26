// Pieces of medieval buildings, two to five metres each, that show how the structures are laid: the field, the
// edge, the corner. Every one is a small skeleton under one of the lists; one whose name ends in `turned` is the
// same way of laying at another length, in another direction, under another seed.
import { type Bearing, type Build, type Opens, type Skeleton, type Vec, arcade, bones, box, bridge, carried, evenly, moved, together } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';
import { EUROPE_BRICKS } from './Bricks.ts';
import { type EuropeKit, housed } from './Building.ts';
import { EUROPE_GLASS } from './Glass.ts';
import { BATTLED, across, arched, chimney, opens, pitched } from './Houses.ts';
import { EUROPE_LISTS } from './Lists.ts';
import { EUROPE_METALS } from './Metals.ts';
import { EUROPE_ROOFS } from './Roofs.ts';
import { EUROPE_STONES } from './Stones.ts';
import { EUROPE_WALLS } from './Walls.ts';
import { EUROPE_WOODS } from './Woods.ts';

/** The lists with the materials of every trade. ( where two trades say another thing of a stone or a wood, the mason and the carpenter have the last word ) */
export const EUROPE_WORKS = { materials: { ...EUROPE_GLASS.materials, ...EUROPE_BRICKS.materials, ...EUROPE_ROOFS.materials, ...EUROPE_METALS.materials, ...EUROPE_WALLS.materials, ...EUROPE_STONES.materials, ...EUROPE_WOODS.materials }, ...EUROPE_LISTS };
type Lists = typeof EUROPE_LISTS;

const piece = ( list: keyof Lists, plan: () => Skeleton, { turn = 0, coarse = 2, age = 0.45, damp = 0.08 }: { turn?: number } & Partial<Bearing> = {} ): Sample<typeof EUROPE_WORKS> => ( build: Build, numbers, seed: number ) => housed( build, { age, damp, coarse }, seed, turn ? moved( plan(), [ 0, 0, 0 ], turn ) : plan(), numbers[ list ] as EuropeKit );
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
/** A walk on columns along a court: arches, a vault over it, the wall behind. */
const walk = ( n: number, bay: number, deep = 2.6 ): Skeleton => {

	const long = n * bay, spring = 1.75, x = ( k: number ) => ( k - n / 2 ) * bay;
	return together( arcade( [ - long / 2, 0, 0 ], [ long / 2, 0, 0 ], { n, spring, head: 3.9, thick: 0.5, between: 0.42, post: 0.13, deep: 2, arch: 'pointed', rise: 0.62 } ), bones( {
		vaults: Array.from( { length: n }, ( _, k ) => ( { as: 'groin' as const, corners: [ [ x( k ), - 0.25 ], [ x( k + 1 ), - 0.25 ], [ x( k + 1 ), - deep ], [ x( k ), - deep ] ] as Array<[ number, number ]>, spring, rise: 1.35, thick: 0.14, arch: 'pointed' as const } ) ),
		walls: [ { as: 'wall', of: 'wall', from: [ - long / 2, 0, - deep - 0.25 ], to: [ long / 2, 0, - deep - 0.25 ], thick: 0.5, out: [ 0, 0, 1 ], head: [ [ 0, 3.9 ], [ long, 3.9 ] ] } ],
		floors: [ { as: 'floor', of: 'paved', corners: [ [ - long / 2, 0.25 ], [ long / 2, 0.25 ], [ long / 2, - deep ], [ - long / 2, - deep ] ], holes: [], top: 0, thick: 0.12, way: [ 1, 0, 0 ] } ],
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
const TILE_ROOF = pitched( { as: 'half', upto: 0.9, over: 0.22 }, 50, 0.32 );

export const EUROPE_WORK_SAMPLES: Readonly<Record<string, Sample<typeof EUROPE_WORKS>>> = {
	// ---- roofs: a verge, a hip and a ridge each
	tiledroof: piece( 'weald', () => roofEnd( 3.6, 3.6, TILE_ROOF ) ),
	tiledroofturned: piece( 'german', () => together( roofEnd( 4.4, 3, pitched( { as: 'hips' }, 56, 0.3, { flatter: [ 0.9, 40 ] } ) ), across( [ 0.2, 1.05 ], 2, 1.2, 1.3, 0.75, { pitch: 56, eave: 0.12, rafter: 0.08, cover: 0.08 }, { front: undefined, storeys: [ { high: 0.75, opens: [ [ opens( 'casement', 0.6, 0.55, 0.12, 0.5 ) ] ] } ] } ) ), { turn: 27 * RAD } ),
	slateroof: piece( 'cotswold', () => together( roofEnd( 3.6, 3.4, pitched( { as: 'gables', over: 0.1 }, 50, 0.28 ) ), chimney( [ 0.9, 0 ], 3.1, 1.5 ) ) ),
	strawhouse: piece( 'thatch', () => roofEnd( 3.6, 3.4, pitched( { as: 'half', upto: 0.8, over: 0.3 }, 52, 0.45, { cover: 0.42 } ) ), { coarse: 2.4 } ),
	hollowroof: piece( 'tuscan', () => roofEnd( 3.6, 3.4, pitched( { as: 'hips' }, 24, 0.55 ) ) ),
	shingleroof: piece( 'stave', () => together( roofEnd( 3, 2.8, pitched( { as: 'gables', over: 0.35 }, 60, 0.35, { rafter: 0.1 } ), { thick: 0.12 }, 1.2 ), bones( { posts: [ { of: 'dragon', foot: [ - 1.8, 1.2 + 1.4 * Math.tan( 60 * RAD ) + 0.05, 0 ], head: [ - 1.8, 2.5 + 1.4 * Math.tan( 60 * RAD ), 0 ], radius: 0.05, corner: false, way: [ - 1, 0, 0 ] } ] } ) ) ),
	leadenroof: piece( 'minster', () => roofEnd( 3.6, 2.6, pitched( { as: 'lean', over: 0.05 }, 24, 0.12 ), { of: [ 'wall', 'wall', null, 'wall' ], gable: undefined } ) ),
	conedroof: piece( 'castle', () => carried( { on: { round: 1.7 }, of: 'wall', thick: 0.4, storeys: [ { high: 1.3 } ], roof: pitched( { as: 'cone' }, 58, 0.3, { flatter: [ 0.7, 44 ], of: 'cap' } ) } ) ),
	// ---- frames
	framecorner: piece( 'close', () => jettied( 3, 2.8 ) ),
	framecornerturned: piece( 'nogged', () => jettied( 3.8, 2.4, 0.3 ), { turn: - 24 * RAD } ),
	germanframe: piece( 'german', () => jettied( 3.4, 2.8, 0.3 ) ),
	netframe: piece( 'french', () => jettied( 3.2, 2.8, 0.35 ) ),
	hallroof: piece( 'weald', () => hall( 'crown' ) ),
	hallroofturned: piece( 'cotswold', () => hall( 'hammer', 6.2, 2.4 ), { turn: 18 * RAD } ),
	// ---- what stands in a wall
	churchwindow: piece( 'minster', () => walled( 3.2, 4.2, 0.7, [ arched( 'traceried', 1.6, 1.9, 0.7, 1.7, 'pointed', 1.45, { lights: 3, ring: 0.3 } ) ] ) ),
	churchwindowturned: piece( 'cotswold', () => walled( 4.6, 3.6, 0.7, [ arched( 'traceried', 1.4, 1.2, 0.8, 1.1, 'pointed', 1, { lights: 2, ring: 0.28 } ), arched( 'lancet', 3.4, 0.6, 0.9, 1.2, 'pointed', 0.55, { ring: 0.26, sunk: 0.2 } ) ] ), { turn: 22 * RAD } ),
	churchportal: piece( 'minster', () => walled( 3.6, 3.8, 0.9, [ arched( 'portal', 1.8, 2, 0, 1.75, 'pointed', 1.4, { ring: 0.34 } ) ] ) ),
	castlegate: piece( 'castle', () => walled( 4.6, 4.6, 1, [ arched( 'gate', 2.3, 2.5, 0, 2.1, 'pointed', 1.5, { ring: 0.42 } ) ], { head: { ...BATTLED, high: 1.5, sill: 0.8, merlon: 1.1, gap: 0.6 } } ) ),
	townhousewindow: piece( 'hansa', () => walled( 3.4, 3.6, 0.5, [ arched( 'archwindow', 1.7, 1.7, 0.8, 1.2, 'arc', 0.6, { ring: 0.28 } ) ] ) ),
	shopfront: piece( 'german', () => carried( { on: box( 3.4, 0.24 ), of: [ 'wall', null, null, null ], thick: 0.22, storeys: [ { high: 2.7, opens: [ [ opens( 'shop', 1.15, 1.6, 0.8, 1.3 ), opens( 'housedoor', 2.75, 0.95, 0, 1.95 ) ] ] } ] } ) ),
	// ---- walks, bridges, galleries
	cloisterwalk: piece( 'abbey', () => walk( 2, 1.9 ) ),
	cloisterwalkturned: piece( 'tuscan', () => walk( 3, 1.6, 2.2 ), { turn: 24 * RAD } ),
	bridgepier: piece( 'bridge', () => pier( 3.2 ), { coarse: 2.4 } ),
	inngallery: piece( 'weald', () => gallery( 2 ) ),
	inngalleryturned: piece( 'close', () => gallery( 3, 1.6 ), { turn: - 20 * RAD } ),
	// (a niche in a stepped gable, blind)
	steppedgable: piece( 'hansa', () => carried( { on: box( 3.6, 2.6 ), of: 'wall', thick: 0.42, storeys: [ { high: 1.2 } ], roof: pitched( { as: 'gables', over: 0 }, 55, 0.25, { toward: true, past: { as: 'steps', high: 0.55, steps: 3 } } ), gable: { of: 'wall', opens: [ arched( 'niche', evenly( 2, 3.6, 1.3 ), 0.62, 0.35, 0.8, 'pointed', 0.5, { ring: 0.14 } ) ] } } ) ),
};
