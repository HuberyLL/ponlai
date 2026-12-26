// A house: a skeleton and a list of what it is made of. Nothing here knows how wide it is, how many posts it
// has or what its roof is like; that is the skeleton's ( Houses.ts ). Nothing in a skeleton knows of brick or
// tile; that is the list's. Either can be changed without the other.
import { type Bearing, type Build, type Carved, type Coat, type Skeleton, type Timber, bones, frameOf, headAt } from '../../../render/building.ts';
import { COMMON } from '../Common.ts';
import { type FloorKit, floored } from '../Floors.ts';
import { type CoatedTimber, type Finish, type Sample, Y, block, from, jog, timber, treated } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { type StairKit, stepped as climbed } from '../Stairs.ts';
import { type VaultKit, vaulted } from '../Vaults.ts';
import { type SetKit, SETS, crowned } from './Brackets.ts';
import { BRICKS } from './Bricks.ts';
import { CAPS, type CapKit, capped, toothed } from './Caps.ts';
import { type Coping, GREY_COPING, gabled } from './Gables.ts';
import { BASE, type GroundKit, based, grounded } from './Grounds.ts';
import { NANCHAN, courtHouse } from './Houses.ts';
import { JOINERIES, type Joinery, filled } from './Joinery.ts';
import { MASONRIES } from './Masonries.ts';
import { COATED, PAINTINGS, VERMILION, lacquered, whorled } from './Paints.ts';
import { MARBLE_RAIL, type RailingKit, type WoodRail, railedOff } from './Railings.ts';
import { ROOFS, type RoofKit, type RoofWood, framedIn, roofed } from './Roofs.ts';
import { STONES } from './Stones.ts';
import { WALLS } from './Walls.ts';
import { PIECE, WOODS, of } from './Woods.ts';

/** All a house is made of. */
export interface HouseKit {
	roof: RoofKit;
	/** the ties under the eave, where they are painted */
	ties?: 'whorls';
	/** the brackets, where the skeleton has some */
	sets: SetKit;
	walls: Masonry;
	/** the low wall under a window; as the others if not said */
	below?: Masonry;
	coping: Coping;
	joinery: Joinery;
	ground: GroundKit;
	/** what lies on the head of a wall that stands free or goes up past the roof; the teeth on a wall one shoots from */
	cap: CapKit;
	teeth: { masonry: Masonry; cap: Carved };
	/** by where it stands: round a terrace, or anywhere else */
	rails: { terrace: RailingKit; other: RailingKit };
	floor: FloorKit;
	stair: StairKit;
	vault: VaultKit;
	/** what closes the gaps between two sets of brackets */
	between: typeof COMMON.lime;
	/** what is made otherwise, by the name it has in the skeleton: the brick base under a hall of wood, the wall round a yard */
	named?: Readonly<Record<string, Partial<HouseKit>>>;
}

/** A skeleton in parts: what has one of the names, each by itself, and the rest under ''. */
function parted( house: Skeleton, names: readonly string[] ): Map<string, Skeleton> {

	const out = new Map<string, Skeleton>( [ [ '', bones() ] ] );
	for ( const k of Object.keys( house ) as Array<keyof Skeleton> ) for ( const one of house[ k ] ) {

		const { of = '' } = one as { of?: string }, name = names.includes( of ) ? of : '';
		let part = out.get( name );
		if ( ! part ) out.set( name, part = bones() );
		( part[ k ] as unknown[] ).push( one );

	}
	return out;

}

/** Puts up a house. `open`: which bays' doors stand open, and how far their leaves are turned. */
export function housed( build: Build, bearing: Bearing, seed: number, whole: Skeleton, kit: HouseKit, { open = [] }: { open?: ReadonlyArray<readonly number[]> } = {} ): void {

	const { named = {} } = kit, parts = parted( whole, Object.keys( named ) ), house = parts.get( '' )!;
	[ ...parts ].forEach( ( [ name, part ], k ) => name && housed( build, bearing, seed + 7919 * k, part, { ...kit, named: undefined, ...named[ name ] } ) );

	// (each kind of structure draws its own lots: with another roof every brick stays where it was)
	const own = ( k: number ) => build.structure( bearing, seed * 64 + k ), { roof, ties, sets, walls, below = walls, coping, joinery, ground, between, cap, teeth, rails, floor, stair, vault } = kit;
	grounded( own( 0 ), house, ground );
	based( own( 1 ), house, ground.base );
	framedIn( own( 2 ), house, roof.wood, ties === 'whorls' ? ( long, high, wide ) => whorled( long, high, wide ) : undefined );
	roofed( own( 3 ), house, roof );
	gabled( own( 4 ), house, walls, coping );
	const heads = house.walls.filter( ( { as } ) => as === 'free' || as === 'parapet' );
	masoned( own( 5 ), house.walls.filter( ( { as } ) => as === 'wall' || as === 'free' || as === 'parapet' ), walls );
	if ( heads.length ) capped( own( 9 ), heads, cap );
	toothed( own( 10 ), house.rails, teeth.masonry, teeth.cap );
	for ( const rail of house.rails ) if ( rail.as === 'rail' ) railedOff( own( 11 ), rail, rail.of === 'terrace' ? rails.terrace : rails.other );
	for ( const one of house.floors ) floored( own( 12 ), one, floor );
	for ( const flight of house.flights ) climbed( own( 13 ), flight, stair );
	for ( const one of house.vaults ) vaulted( own( 14 ), one, vault );
	const low = own( 6 ), s = own( 7 );
	house.bays.forEach( ( bay, k ) => {

		filled( own( 16 + k ), bay, joinery, open[ k ] );
		if ( bay.fill !== 'window' ) return;
		const top = bay.sill - 0.56 * bay.post, cut = 0.8 * bay.post, l = Math.hypot( bay.to[ 0 ] - bay.from[ 0 ], bay.to[ 2 ] - bay.from[ 2 ] ), way = [ 0, 1, 2 ].map( ( i ) => ( bay.to[ i ] - bay.from[ i ] ) / l ) as [ number, number, number ];
		masoned( low, [ { from: from( bay.from, way, cut ), to: from( bay.to, way, - cut ), thick: 1.5 * bay.post + 0.12, head: [ [ 0, top ], [ 9, top ] ] } ], below );

	} );
	for ( const { as, from: a, to: b, head } of house.walls ) {

		const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), way = [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 2 ] - a[ 2 ] ) / l ] as [ number, number, number ];
		if ( as === 'frieze' ) { const h = Math.round( head[ 0 ][ 1 ] * 100 ) / 100; s.place( block( s, 'between the sets', { ...COMMON.dressed, surface: between.surface, skin: between.skin, face: between.face, torn: between.torn, marks: [], cracks: undefined, size: [ Math.round( l * 50 ) / 50, h, 0.05 ] }, 2 ), from( [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ], ( a[ 2 ] + b[ 2 ] ) / 2 ], Y, h / 2 ), way, Y ); }
		if ( as !== 'pediment' ) continue;
		const n = Math.max( 2, Math.round( l / 0.2 ) );
		for ( let i = 0; i < n; i ++ ) { const u = ( i + 0.5 ) * l / n, h = Math.round( Math.min( headAt( head, u - l / n / 2 ), headAt( head, u + l / n / 2 ) ) * 50 ) / 50 + 0.08; s.place( timber( s, 'gable board', { ...roof.wood.board, size: [ 1, Math.round( l / n * 1000 ) / 1000 - 0.001, 0.028 ] }, 3, h ), from( from( [ a[ 0 ], a[ 1 ] - 0.05, a[ 2 ] ], Y, h / 2 ), way, u ), Y, way, { older: jog( s, 0.12 ) } ); }

	}
	// (they are small, and finer than a roof is)
	if ( house.brackets.length ) crowned( build, { ...bearing, coarse: Math.max( 1, 0.55 * ( bearing.coarse ?? 1 ) ) }, seed * 64 + 8, house, sets );

}

const finished = ( beds: Parameters<typeof lacquered>[ 0 ], old: Parameters<typeof lacquered>[ 1 ] ): Finish => ( { ...COATED, layers: lacquered( beds, old ) } );
/** The red of a palace, not new; the green of its rafters' ends and lattices; the brown oil of a house in the south. */
const RED = finished( VERMILION, { gesso: 0, lacquer: 0, dull: 0.3, rough: 0.3 } ), GREEN = finished( [ [ 0.03, 0.14, 0.085 ], [ 0.026, 0.12, 0.074 ], [ 0.036, 0.16, 0.098 ] ], { gesso: 0, lacquer: 0.03, dull: 0.35, rough: 0.4 } ), BROWN = finished( [ [ 0.062, 0.027, 0.0135 ], [ 0.05, 0.021, 0.011 ], [ 0.076, 0.034, 0.017 ] ], { gesso: 0, lacquer: 0, dull: 0.3, rough: 0.36 } );
const wooden = ( wood: RoofWood, main: Finish, rafters: Finish = main ): RoofWood => ( { ...wood, round: treated( wood.round, rafters ), square: treated( wood.square, rafters ), board: treated( wood.board, main ), strip: treated( wood.strip, main ), purlin: treated( wood.purlin, main ), post: treated( wood.post, main ) } );
const joined = ( n: Joinery, coat: Finish ): Joinery => { const on = ( t: Timber ) => treated( t, coat ); return { ...n, frame: on( n.frame ), stile: on( n.stile ), stick: on( n.stick ), plank: on( n.plank ), bench: { seat: on( n.bench.seat ), rail: on( n.bench.rail ), rib: on( n.bench.rib ) } }; };
const washed = ( band: Masonry[ 'bands' ][ 0 ], coat: Coat ): Masonry[ 'bands' ][ 0 ] => ( { ...band, name: 'brick under a coat', inset: 0, coat } );

const { courtyard, plain } = MASONRIES, [ footing, fitted, brick ] = courtyard.bands, yard = { ...BRICKS.fitted, size: [ 0.28, 0.06, 0.28 ] } as typeof BRICKS.fitted, marble = { ...STONES.step, surface: 'marble', skin: STONES.sill.skin } as typeof STONES.step;
const STONE_GROUND: GroundKit = { face: { ...courtyard, bands: [ fitted ] }, cap: { ...STONES.step, size: [ 1.1, 0.13, 0.4 ] }, paving: yard, step: STONES.step, cheek: STONES.cheek, base: BASE, plinth: STONES.plinth };
/** A floor of boards on joists, a board along its edge; a stair of boards; a rail of wood. */
const carpentered = ( coat?: Finish ): Pick<HouseKit, 'floor' | 'stair' | 'rails'> => {

	const on = ( n: CoatedTimber ) => coat ? treated( n, coat ) : n, sawn = ( high: number, wide: number ): CoatedTimber => ( { ...PIECE, size: [ 1, high, wide ] } );
	return {
		floor: { joists: { timber: on( sawn( 0.09, 0.07 ) ), apart: 0.6, drop: 0 }, cover: { as: 'lines', name: 'floor board', timber: { ...ROOFS.grey.wood.board, size: [ 1, 0.03, 0.2 ] }, thick: 0.03, shows: 0.2, most: 3.2 }, trim: on( sawn( 0.18, 0.04 ) ) },
		stair: { wood: { tread: { ...sawn( 0.04, 0.3 ) }, riser: sawn( 0.02, 0.17 ), string: on( sawn( 0.3, 0.06 ) ) } },
		rails: { terrace: MARBLE_RAIL, other: { as: 'wood', post: on( { ...PIECE, size: [ 1, 0.11, 0.11 ] } ), hand: on( { ...PIECE, size: [ 1, 0.07, 0.08 ] } ), stile: on( { ...WOODS.stile, size: [ 1, 0.045, 0.05 ] } ), stick: on( WOODS.stick ), lattice: 'steps', long: 1.7 } as WoodRail },
	};

};
/** A barrel over a gate or a passage, its bricks along it. */
const BARREL: VaultKit = { stone: { ...BRICKS.city, size: [ 0.4, 0.105, 0.2 ] }, bed: BRICKS.cityBed, joint: 0.008, back: 0.006, loose: [ 0.001, 0.0015, 0.003 ] };
const WALLED = { teeth: { masonry: CAPS.city, cap: CAPS.tooth }, vault: BARREL };
export const HOUSES = {
	materials: { ...ROOFS.materials, ...JOINERIES.materials, ...MASONRIES.materials, ...SETS.materials, ...PAINTINGS.materials, ...STONES.materials, ...WALLS.materials, ...COMMON.materials },
	/** a courtyard's house in the north: grey tile, grey brick, bare fir */
	north: { ...WALLED, ...carpentered(), cap: CAPS.grey, roof: ROOFS.grey, sets: { style: 'palace' }, walls: courtyard, below: plain, coping: GREY_COPING, joinery: JOINERIES.plain, ground: STONE_GROUND, between: COMMON.lime } as HouseKit,
	/** a hall of the Tang: grey tile, timber washed red, great brackets with lime between them, red walls */
	old: { ...WALLED, ...carpentered( of( 'washed' ) ), cap: CAPS.grey, roof: { ...ROOFS.grey, wood: wooden( ROOFS.grey.wood, of( 'washed' ) ) }, sets: { style: 'hall', arm: of( 'washed' ), block: of( 'washed' ) }, walls: { ...courtyard, bands: [ { ...brick, upto: 0.6, inset: 0 }, washed( brick, WALLS.red ) ] }, coping: GREY_COPING, joinery: { ...joined( JOINERIES.plain, of( 'washed' ) ), lattice: 'bars', hanging: 'bars', fixed: true, stud: undefined }, ground: STONE_GROUND, between: COMMON.lime } as HouseKit,
	/** a palace: yellow glaze, red lacquer, red walls on fitted brick, marble */
	palace: {
		...WALLED, ...carpentered( of( 'red' ) ), cap: CAPS.yellow, roof: { ...ROOFS.yellow, wood: wooden( ROOFS.yellow.wood, RED, GREEN ) }, ties: 'whorls', sets: { style: 'palace', arm: of( 'blue' ), block: of( 'green' ) }, walls: { ...courtyard, bands: [ { ...fitted, upto: 0.9 }, washed( brick, WALLS.red ) ] }, below: { ...courtyard, bands: [ fitted ] }, coping: GREY_COPING,
		joinery: { ...joined( JOINERIES.plain, RED ), lattice: 'petals', leaf: 3.2 }, ground: { ...STONE_GROUND, face: { ...courtyard, bands: [ { ...footing, upto: undefined, block: { ...marble, size: [ 0.9, 0.2, 0.26 ] } } ] }, cap: { ...marble, size: [ 1.1, 0.13, 0.4 ] }, step: marble, cheek: { ...STONES.cheek, surface: 'marble', skin: STONES.sill.skin } }, between: COMMON.lime,
	} as HouseKit,
	/** a house in the south: small tiles, white walls, brown oiled wood, windows like cracked ice */
	south: {
		...WALLED, ...carpentered( of( 'washed' ) ), cap: CAPS.small, roof: { ...ROOFS.small, wood: wooden( ROOFS.small.wood, BROWN ) }, sets: { style: 'palace', arm: of( 'washed' ), block: of( 'washed' ) }, walls: { ...courtyard, bands: [ { ...brick, upto: 0.45, inset: 0 }, washed( brick, WALLS.white ) ] }, below: { ...plain, bands: [ washed( brick, WALLS.white ) ] }, coping: GREY_COPING, joinery: { ...joined( JOINERIES.plain, BROWN ), lattice: 'ice', hanging: 'grid' }, ground: STONE_GROUND, between: COMMON.lime,
	} as HouseKit,
};

/** The same bones for all three. */
const three = ( kit: HouseKit, build: Build, seed: number, age: number ): void => { const house = frameOf( courtHouse( [ 3 ] ), 0 ); housed( build, { age, damp: 0.08, coarse: 2.4 }, seed, house, kit, { open: [ [ 0, 0, 0.9, 0 ] ] } ); };
/** One front corner of a hall from the middle of its posts up, laid as part of the whole: `side` 1 the right one, - 1 the left. */
const corner = ( kit: HouseKit, build: Build, seed: number, side: number ): void => {

	housed( build, { age: 0.6, damp: 0.05, coarse: 2.8 }, seed, frameOf( NANCHAN, 0 ), kit );
	const near = build.lines.filter( ( { at } ) => side * at[ 0 ] > 1.2 && at[ 1 ] > 3 && at[ 2 ] > 0.4 );
	build.lines.splice( 0, build.lines.length, ...near );

};
export const HOUSE_SAMPLES: Readonly<Record<string, Sample<typeof HOUSES>>> = {
	// one skeleton, three lists; a palace is kept up better
	northhouse: ( build, { north }, seed ) => three( north, build, seed, 0.45 ),
	palacehouse: ( build, { palace }, seed ) => three( palace, build, seed, 0.2 ),
	hallleft: ( build, { old }, seed ) => corner( old, build, seed, - 1 ),
	hallright: ( build, { old }, seed ) => corner( old, build, seed, 1 ),
	southhouse: ( build, { south }, seed ) => three( south, build, seed, 0.4 ),
};
