// Pieces of the city's buildings to look at: two bays by two storeys, a corner, a small house whole. The same plans
// and lists as the whole buildings ( Houses.ts, Lists.ts ), only shorter.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type FrontBay, type Opening, type Skeleton, balconyOn, bones, curtained, insetBy, moved, parted, pitchedOver, sideOf, stairs, street, skeletonsTogether as together, walledIn } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { built } from '../Storeyed.ts';
import { capeCod, crate, escapeOn, flats, office, rampTower, school, stagedFront } from './Houses.ts';
import { CITY_BUILDINGS } from './Lists.ts';

const hole = ( wide: number, foot: number, head: number, as: Opening[ 'as' ], more: Partial<Opening> = {} ): Omit<Opening, 'at'> => ( { wide, foot, head, as, ...more } );
/** One bay with a wide window, one with a balcony, two storeys high, seen from its corner. */
const cornerPiece = ( row = 'Wb', more: Parameters<typeof flats>[ 2 ] = {} ): Skeleton => flats( row, '', { storeys: 2, foot: 0.5, deep: 2.2, parapet: 0.5, none: [ 1, 2 ], ...more } );
/** Storeys of windows with stone round them, an iron stair before two of them. */
const ironed = (): Skeleton => {

	const open: FrontBay[ 'open' ] = () => hole( 1, 0.56, 2.46, 'hung', { ring: 0.2, rests: 0.14, back: 0.12 } ), kinds: Record<string, FrontBay> = { e: { wide: 2.45, open, out: ( { side, at, bays, foot } ) => escapeOn( side, { at: ( at[ 0 ] + at[ at.length - 1 ] ) / 2, wide: bays[ 0 ] + 1.4, storeys: 2, high: 3.15, foot: foot + 0.35 } ) }, w: { wide: 2.2, open } };
	return flats( 'eew', '', { storeys: 2, high: 3.15, foot: 0, deep: 1.8, thick: 0.3, parapet: 0.5, kinds, none: [ 2, 3 ] } );

};
/** Three boxes, one across the others, with sides of glass. */
const stacked = (): Skeleton => {

	const w = 2.44, l = 6.06, h = 2.59, glass: Opening[ 'as' ] = [ [ 'window', 'window', 'window' ] ], one = ( x: number, y: number, z: number, turn: number, how: Parameters<typeof crate>[ 1 ] ) => moved( crate( l, how ), [ x, y, z ], turn );
	return together( one( w / 2, h, - l / 2, 0, { front: glass, left: glass } ), one( w + l / 2 + 0.05, 0, - w / 2, Math.PI / 2, { left: glass, front: false, back: false } ), one( l / 2, 0, - l + w / 2, Math.PI / 2, { front: false, back: false } ), bones( { posts: [ { foot: [ 0.12, 0, - 0.12 ], head: [ 0.12, h, - 0.12 ], radius: 0.09, corner: true, wide: [ 0.09, 0.09 ] } ] } ) );

};

export const CITY_BUILDING_SAMPLES: Readonly<Record<string, Sample<typeof CITY_BUILDINGS>>> = {
	// ---- pieces of real buildings, from the places their photographs were taken from
	ironstairs: ( build, { redbrick }, seed ) => built( build, { age: 0.5, damp: 0.05, coarse: 1.6 }, seed, ironed(), redbrick ),
	panelflats: ( build, { pebbled }, seed ) => built( build, { age: 0.5, damp: 0.1, coarse: 2.1 }, seed, flats( 'Wsl', '', { storeys: 2, foot: 1.15, deep: 2.4, parapet: 0.6, none: [ 2, 3 ] } ), pebbled ),
	oldbalconies: ( build, { weathered }, seed ) => built( build, { age: 0.8, damp: 0.2, coarse: 1.5 }, seed, flats( 'wcb', '', { storeys: 2, foot: 0.2, deep: 2, thick: 0.24, parapet: 0.4, none: [ 2, 3 ] } ), weathered ),
	boxhouse: ( build, { redfreight }, seed ) => built( build, { age: 0.3, damp: 0.05, coarse: 1.4 }, seed, moved( stacked(), [ - 3, 0, 2.4 ] ), redfreight ),
	boardhouse: ( build, { clapboard }, seed ) => built( build, { age: 0.4, damp: 0.05, coarse: 1.6 }, seed, capeCod( 7.4, 6.2, 2.3, 0.9, [ [ { at: 1.6, ...hole( 1.9, 0.55, 2, [ [ 'hung', 'hung' ] ], { across: [ 1, 1 ] } ) }, { at: 3.7, ...hole( 0.92, 0.02, 2.05, 'door' ) }, { at: 5.7, ...hole( 1.6, 0.7, 2, [ [ 'hung', 'hung' ] ], { across: [ 1, 1 ] } ) } ], [ { at: 1.9, ...hole( 0.85, 0.7, 2, 'hung' ) }, { at: 4.4, ...hole( 0.85, 0.7, 2, 'hung' ) } ], [], [ { at: 3, ...hole( 0.85, 0.7, 2, 'hung' ) } ] ] ), clapboard ),
	// ---- one piece of a house by four lists
	pieceintiles: ( build, { stripped }, seed ) => built( build, { age: 0.6, damp: 0.1, coarse: 1.6 }, seed, cornerPiece(), stripped ),
	pieceinbrick: ( build, { palebrick, redbrick }, seed ) => built( build, { age: 0.4, damp: 0.05, coarse: 1.6 }, seed, cornerPiece(), { ...palebrick, floors: { ...palebrick.floors, balcony: redbrick.floors.iron, roof: redbrick.floors.roof }, rails: redbrick.rails } ),
	pieceinconcrete: ( build, { boarded }, seed ) => built( build, { age: 0.5, damp: 0.15, coarse: 1.7 }, seed, cornerPiece(), boarded ),
	pieceinboards: ( build, { clapboard, white }, seed ) => built( build, { age: 0.3, damp: 0.05, coarse: 1.5 }, seed, cornerPiece(), { ...clapboard, floors: { ...white.floors, floor: clapboard.floors.other }, rails: white.rails } ),
	// ---- the structures again: another length, another angle, another list
	curtainturned: ( build, { bronze }, seed ) => {

		const line = [ [ - 2.6, 1.1 ], [ 1.2, 1.1 ], [ 2.7, - 1.1 ], [ - 2.6, - 1.1 ] ] as const, floor = ( top: number ) => ( { as: 'floor' as const, corners: insetBy( line, 0.16 ), holes: [], top, thick: 0.3, way: [ 1, 0, 0 ] as Vec } );
		built( build, { age: 0.3, damp: 0.05, coarse: 2.2 }, seed, moved( together( bones( { floors: [ floor( 0.3 ), floor( 3.7 ), floor( 6.8 ) ] } ), curtained( line, 0, [ 0, 0.35, 3.3, 3.8, 6.4, 6.9 ], ( _side, long ) => parted( long, 1.05 ), ( _i, j ) => j % 2 ? 'window' : 'spandrel', { off: 0.02 } ) ), [ 0, 0, 0 ], 0.45 ), { ...bronze, rooms: { other: null } } );

	},
	stairturned: ( build, { overpass }, seed ) => built( build, { age: 0.5, damp: 0.1, coarse: 1.8 }, seed, moved( stairs( { high: 3.3, wide: 1.7, room: [ 7.6, 1.7 ], most: 11, turn: 'straight', rail: { high: 1.05, outer: true } } ), [ - 3.8, 0, 0.85 ], 0.45 ), overpass ),
	tilesturned: ( build, { mosaic }, seed ) => {

		const c = [ [ - 2.7, 0.9 ], [ 0.4, 1.3 ], [ 2.3, - 0.6 ], [ - 2.4, - 1.2 ] ] as const;
		built( build, { age: 0.6, damp: 0.1, coarse: 2.4 }, seed, together( walledIn( c, 0, 2.7, 0.2, { of: 'shops', none: [ 2 ], open: [ [ { at: 0.75, ...hole( 0.8, 0.02, 2.1, 'door' ) }, { at: 2.15, ...hole( 1.3, 0.8, 2.1, [ [ 'casement', 'fixed' ], [ 'fixed', 'fixed' ] ], { across: [ 1, 1 ], up: [ 1, 0.35 ] } ) } ], [ { at: 1.3, ...hole( 1.1, 0.9, 2, [ [ 'slide' ] ] ) } ] ] } ), balconyOn( sideOf( c, 0 ), { at: 1.5, wide: 2.9, deep: 0.55, top: 2.5, thick: 0.1, of: 'balcony' } ) ), mosaic );

	},
	streetbend: ( build, { street: kit }, seed ) => built( build, { age: 0.6, damp: 0.1, coarse: 2.2 }, seed, street( { line: [ [ - 6.5, 0.6 ], [ 0, 0 ], [ 5.5, - 2.6 ] ], road: 4.4, walk: 1.7, crossings: [ 4.2 ], cross: 2.4, drains: 4 } ), kit ),
	stagepiece: ( build, { stage }, seed ) => built( build, { age: 0.5, damp: 0.1, coarse: 3.4 }, seed, stagedFront( 5, 4.6, 0.8, [ 1, 2, 3 ] ), stage ),
	// ---- a ramp that winds round, a roof that bows, corridors that stand out on beams
	rampround: ( build, { parking }, seed ) => built( build, { age: 0.5, damp: 0.1, coarse: 2.4 }, seed, rampTower( { radius: 4.4, wide: 2.6, rise: 2.6, turns: 0.8, from: 0.9, hand: - 1, posts: 4, roof: false } ), parking ),
	bowroof: ( build, { stop, parking }, seed ) => {

		const long = 5.4, deep = 2.6, high = 2.2, posts = parted( long, 1.8 ).flatMap( ( a ) => [ 1, - 1 ].map( ( e ) => ( { foot: [ a - long / 2, 0, e * ( deep / 2 - 0.1 ) ] as Vec, head: [ a - long / 2, high, e * ( deep / 2 - 0.1 ) ] as Vec, radius: 0.04, corner: false } ) ) ), bars = [ 1, - 1 ].map( ( e ) => ( { as: 'beam' as const, from: [ - long / 2, high - 0.05, e * ( deep / 2 - 0.1 ) ] as Vec, to: [ long / 2, high - 0.05, e * ( deep / 2 - 0.1 ) ] as Vec, high: 0.06, wide: 0.05 } ) );
		built( build, { age: 0.4, damp: 0.05, coarse: 1.8 }, seed, moved( together( bones( { posts, bars } ), pitchedOver( { corners: [ [ - long / 2, deep / 2 ], [ long / 2, deep / 2 ], [ long / 2, - deep / 2 ], [ - long / 2, - deep / 2 ] ], foot: high, pitch: 0.62, bow: 7, eave: 0.12, over: 0.2, thick: 0.045, rafter: 0, purlins: { apart: 0.5, high: 0.05, wide: 0.04 } } ) ), [ 0, 0, 0 ], 0.3 ), { ...stop, roofs: parking.roofs } );

	},
	corridors: ( build, { schoolgreen }, seed ) => built( build, { age: 0.6, damp: 0.1, coarse: 2.4 }, seed, school( 1, 2, { hung: true, bay: 4.2 } ), schoolgreen ),
	officeroom: ( build, { indoors }, seed ) => built( build, { age: 0.2, damp: 0, coarse: 2.2 }, seed, office( 4.2, 4.4, 3.1, 0.55 ), indoors ),
};
