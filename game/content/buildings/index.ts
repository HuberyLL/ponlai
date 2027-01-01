// The island's buildings: each age's materials, parts and plans, and small pieces of them to look at.
import { type StructureBuild as Build, type Log, type Shaped, type Solid, type StandingLog as Standing, type MadeVec as Vec, feel, groundOf, growBundle, growLog, layLine, layRope, marksIn, shapeLog, tieCrossing, tieHead, weaveMat } from '../../../packages/render/making.ts';
import { matWall, thatch } from '../../../packages/render/building.ts';
import { BAMBOOS, BAMBOO_SAMPLES } from './china/Bamboos.ts';
import { SETS, SET_SAMPLES } from './china/Brackets.ts';
import { BRICKS, BRICK_SAMPLES } from './china/Bricks.ts';
import { HOUSES, HOUSE_SAMPLES } from './china/Lists.ts';
import { GABLES, GABLE_SAMPLES } from './china/Gables.ts';
import { JOINERIES, JOINERY_SAMPLES } from './china/Joinery.ts';
import { MASONRIES, MASONRY_SAMPLES } from './china/Masonries.ts';
import { METALS, METAL_SAMPLES } from './china/Metals.ts';
import { PAINTINGS, PAINT_SAMPLES } from './china/Paints.ts';
import { PAPERS, PAPER_SAMPLES } from './china/Papers.ts';
import { ROOFS, ROOF_SAMPLES } from './china/Roofs.ts';
import { STONES, STONE_SAMPLES } from './china/Stones.ts';
import { STOREY_SAMPLES } from './china/Storeys.ts';
import { TILES, TILE_SAMPLES } from './china/Tiles.ts';
import { WALLS, WALL_SAMPLES } from './china/Walls.ts';
import { WHOLE_SAMPLES } from './china/Wholes.ts';
import { WOODS, WOOD_SAMPLES } from './china/Woods.ts';
import { CITY_CONCRETE, CITY_CONCRETE_SAMPLES } from './city/Concrete.ts';
import { CITY_TILES, CITY_TILE_SAMPLES } from './city/Tiles.ts';
import { CITY_GROUNDS, CITY_GROUND_SAMPLES } from './city/Grounds.ts';
import { CITY_METALS, CITY_METAL_SAMPLES } from './city/Metals.ts';
import { CITY_GLASS, CITY_GLASS_SAMPLES } from './city/Glass.ts';
import { CITY_PLASTICS, CITY_PLASTIC_SAMPLES } from './city/Plastics.ts';
import { CITY_BOARDS, CITY_BOARD_SAMPLES } from './city/Boards.ts';
import { CITY_UNITS, CITY_UNIT_SAMPLES } from './city/Units.ts';
import { CITY_FLOORS, CITY_FLOOR_SAMPLES } from './city/Floors.ts';
import { CITY_FRONTS, CITY_FRONT_SAMPLES } from './city/Fronts.ts';
import { CITY_STAIRS, CITY_STAIR_SAMPLES } from './city/Stairs.ts';
import { CITY_BUILDINGS } from './city/Lists.ts';
import { CITY_BUILDING_SAMPLES } from './city/Samples.ts';
import { COMMON } from './Common.ts';
import { COMMON_SAMPLES } from './CommonSamples.ts';
import { EUROPE_STONES, EUROPE_STONE_SAMPLES } from './europe/Stones.ts';
import { EUROPE_BRICKS, EUROPE_BRICK_SAMPLES } from './europe/Bricks.ts';
import { EUROPE_MASONRIES, EUROPE_MASONRY_SAMPLES } from './europe/Masonries.ts';
import { EUROPE_ROOFS, EUROPE_ROOF_SAMPLES } from './europe/Roofs.ts';
import { EUROPE_STONEWORK, EUROPE_STONEWORK_SAMPLES } from './europe/Stonework.ts';
import { EUROPE_VAULTINGS, EUROPE_VAULTING_SAMPLES } from './europe/Vaultings.ts';
import { EUROPE_WALLS, EUROPE_WALL_SAMPLES } from './europe/Walls.ts';
import { EUROPE_WOODS, EUROPE_WOOD_SAMPLES } from './europe/Woods.ts';
import { EUROPE_METALS, EUROPE_METAL_SAMPLES } from './europe/Metals.ts';
import { EUROPE_GLASS, EUROPE_GLASS_SAMPLES } from './europe/Glass.ts';
import { CARVINGS, CARVING_SAMPLES } from './cultivation/Carvings.ts';
import { DENSE_WORKS, DENSE_WORK_SAMPLES } from './dense/Works.ts';
import { GREEN_WORKS, GREEN_WORK_SAMPLES } from './green/Works.ts';
import { FLOWING_WORKS, FLOWING_WORK_SAMPLES } from './flowing/Works.ts';
import { DESERT_WORKS, DESERT_WORK_SAMPLES } from './desert/Works.ts';
import { EUROPE_WORKS, EUROPE_WORK_SAMPLES } from './europe/Works.ts';
import { ANCIENT } from './ancient/Lists.ts';
import { ANCIENT_PART_SAMPLES } from './ancient/Parts.ts';
import { ANCIENT_WHOLE_SAMPLES } from './ancient/Wholes.ts';
import { INDIA } from './india/Lists.ts';
import { INDIA_PART_SAMPLES } from './india/Parts.ts';
import { INDIA_WHOLE_SAMPLES } from './india/Wholes.ts';
import { ROME_FLOORS, ROME_FLOOR_SAMPLES } from './rome/Floors.ts';
import { ROME_ROOFS, ROME_ROOF_SAMPLES } from './rome/Roofs.ts';
import { ROME_STONES, ROME_STONE_SAMPLES } from './rome/Stones.ts';
import { ROME_WALLS, ROME_WALL_SAMPLES } from './rome/Walls.ts';
import { ROME_WHOLE_SAMPLES, ROME_WORKS } from './rome/Wholes.ts';
import { SPACE_WHOLE_SAMPLES, SPACE_WORKS } from './space/Wholes.ts';
import { JAPAN } from './japan/Lists.ts';
import { JAPAN_PART_SAMPLES } from './japan/Parts.ts';
import { CULTIVATION } from './cultivation/Lists.ts';
import { CULTIVATION_SAMPLES } from './cultivation/Wholes.ts';
import { CULTIVATION_PARTS, CULTIVATION_PART_SAMPLES } from './cultivation/Makings.ts';
import { JAPAN_WHOLE_SAMPLES } from './japan/Wholes.ts';
import { EUROPE_FOLK_SAMPLES } from './europe/Folk.ts';
import { OTHERS_WORKS, OTHERS_WORK_SAMPLES } from './others/Works.ts';
import { TRIBE_WORKS, TRIBE_WORK_SAMPLES } from './tribe/Works.ts';
import { EUROPE1500_SCENE_SAMPLES } from './europe1500/Scenes.ts';
import { EUROPE1500_WHOLE_SAMPLES, EUROPE1500_WORKS } from './europe1500/Wholes.ts';
import type { Sample } from './Laying.ts';
import { type Era, TRIBE } from './Tribe.ts';

const NEW = { age: 0, damp: 0 };
/** two or three years after it was put up: what faces the sky has gone grey */
const USED = { age: 0.32, damp: 0.05 };

/** A coil of rope let fall on the ground, one turn over another, its end run out beside it. */
function coil( turns: number, radius: number, thick: number ): Vec[] {

	const line = Array.from( { length: turns * 48 + 1 }, ( _, k ): Vec => {

		const a = k / 48 * 6.2832, r = radius * ( 1 + 0.1 * Math.sin( 0.41 * a + 1 ) + 0.03 * Math.sin( 2 * a + 0.4 ) );
		return [ r * Math.cos( a ) + 0.012 * Math.sin( 0.23 * a ), thick * ( 0.6 + 1.05 * k / 48 ), r * Math.sin( a ) + 0.012 * Math.cos( 0.31 * a ) ];

	} ), from = line[ line.length - 1 ];
	for ( let k = 1; k <= 24; k ++ ) line.push( [ from[ 0 ] + 0.009 * k, from[ 1 ], from[ 2 ] + 0.012 * k + 0.02 * Math.sin( k * 0.35 ) ] );
	return layLine( line, { solids: [ groundOf( () => 0 ) ], thick, falls: 0.03, held: [ false, false ], stiff: 0.5, grip: 0.97, rounds: 400 } );

}

/** A post, a beam on it and a pole of the roof beside it, tied to one another: none quite where it should be. */
function joint( build: Build, era: Era, seed: number ): void {

	const s = build.structure( USED, seed ), { log, lashing, thatch: { pole } } = era, d = lashing.rope.thick, post = 0.07, beam = 0.06, sunk = 0.028, pitch = 0.82;
	const standing = ( form: Log, at: Vec, way: Vec, up: Vec ): Standing & { form: Log; grown: Shaped } => ( { at, way, up, length: form.length, form, grown: shapeLog( form, Math.floor( s.rng() * 4294967296 ) ) } );
	// the beam lies along x with its middle at the height 0, in a hollow cut for it in the post's head
	const lies = standing( { ...log, length: 1.9, radius: [ beam * 1.06, beam * 0.95 ], crooked: 0.012 }, [ - 1.05, 0.004, 0.006 ], [ 1, 0.006, - 0.008 ], [ 0, 1, 0 ] );
	const stands = standing( { ...log, length: 1.5, radius: [ post * 1.08, post ], crooked: 0.014, ends: [ log.ends[ 0 ], { reach: 0.008, bites: 14, broken: 0.12, saddle: { radius: beam * 1.06, deep: sunk } } ] }, [ 0.012, - 1.5 - beam + sunk + 0.002, 0.004 ], [ - 0.008, 1, 0.004 ], [ 0, 0, 1 ] );
	const up: Vec = [ 0.02, Math.sin( pitch ), - Math.cos( pitch ) ], out: Vec = [ 0, Math.cos( pitch ), Math.sin( pitch ) ], r = pole.radius[ 0 ] * 1.05, far = beam + r - 0.004, x = post + r + 0.045, foot = 0.62;
	const leans = standing( { ...pole, length: 1.7, radius: [ r, r * 0.86 ] }, [ x - up[ 0 ] * foot, out[ 1 ] * far - up[ 1 ] * foot, out[ 2 ] * far - up[ 2 ] * foot ], up, out );
	const near: Solid[] = [ feel( lies, 0.65, 1.55 ), feel( stands, 1.0, 1.5 ), feel( leans, foot - 0.35, foot + 0.35 ) ];
	const head = s.kind( 'lashing', [], 1000, ( mesh, own ) => tieHead( mesh, lashing, near.slice( 0, 2 ), beam, post, own ) );
	s.place( head, [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ] );
	// the pole's tie: laid out where the two lie on one another, in the frame of the beam and the pole
	const at: Vec = [ x, out[ 1 ] * beam, out[ 2 ] * beam ], side: Vec = [ 0, - Math.sin( pitch ), Math.cos( pitch ) ], turned = near.map( ( solid ): Solid => ( a, b, c, way ) => {

		const d = solid( at[ 0 ] + a, at[ 1 ] + out[ 1 ] * b + side[ 1 ] * c, at[ 2 ] + out[ 2 ] * b + side[ 2 ] * c, way ), [ wx, wy, wz ] = way;
		way[ 0 ] = wx;
		way[ 1 ] = wy * out[ 1 ] + wz * out[ 2 ];
		way[ 2 ] = wy * side[ 1 ] + wz * side[ 2 ];
		return d;

	} );
	const slung = s.kind( 'lashing', [ 'pole' ], 1000, ( mesh, own ) => tieCrossing( mesh, { ...lashing, turns: lashing.turns - 1, round: 2 }, turned, beam, r, [ 0, 0, 1 ], own ) );
	s.place( slung, at, [ 1, 0, 0 ], out );
	// the logs grow last, with the marks the ropes left in them
	const ropes = [ ...s.about<Vec[]>( head ), ...s.about<Vec[]>( slung ).map( ( [ a, b, c ] ): Vec => [ at[ 0 ] + a, at[ 1 ] + out[ 1 ] * b + side[ 1 ] * c, at[ 2 ] + out[ 2 ] * b + side[ 2 ] * c ] ) ];
	for ( const [ part, one ] of [ [ 'beam', lies ], [ 'post', stands ], [ 'rafter', leans ] ] as const ) s.place( s.kind( part, [ one.length ], 1000, ( mesh ) => one.grown.grow( mesh, marksIn( one, ropes, d ) ) ), one.at, one.way, one.up );

}

/** Two metres of a roof from its eave up, the last courses still to come. It is held up by two beams on four posts as high as a person can reach, so that it stands wherever it is looked at. */
function roof( build: Build, era: Era, seed: number ): void {

	const pitch = 0.83, half = 1.05, up: Vec = [ 0, Math.sin( pitch ), - Math.cos( pitch ) ], down: Vec = [ 0, - Math.cos( pitch ), - Math.sin( pitch ) ], { thatch: form } = era, beam = 0.05, frame = build.structure( USED, seed + 1 );
	// (what holds it up is there for its shadow, and may be laid in larger cells)
	const log = { ...era.log, fine: [ 0.0022, 0.0046 ] as [ number, number ] };
	for ( const w of [ 0.5, 1.95 ] ) {

		const under = form.pole.radius[ 0 ] + beam, y = up[ 1 ] * w + down[ 1 ] * under, z = up[ 2 ] * w + down[ 2 ] * under, long = 2 * half + 0.3, high = 1.62 + y - beam + 0.02;
		frame.place( frame.kind( 'beam', [ long ], 4, ( mesh, own ) => growLog( mesh, { ...log, length: long, radius: [ beam * 1.05, beam * 0.92 ], crooked: 0.012 }, own ) ), [ - long / 2, y, z ], [ 1, 0, 0 ], [ 0, 1, 0 ] );
		for ( const x of [ - 0.8, 0.8 ] ) frame.place( frame.kind( 'post', [ high ], 1, ( mesh, own ) => growLog( mesh, { ...log, length: high, radius: [ 0.066, 0.058 ], crooked: 0.014 }, own ) ), [ x, y - beam - high + 0.02, z ], [ 0, 1, 0 ], x < 0 ? [ 0, 0, 1 ] : [ 1, 0, 0 ] );

	}
	thatch( build.structure( USED, seed ), form, { eave: [ [ - half, 0, 0 ], [ half, 0, 0 ] ], up, length: 2.75, covered: 2.42 } );

}

const TRIBE_SAMPLES: Readonly<Record<string, Sample<Era>>> = {
	log: ( build, era, seed ) => { const s = build.structure( NEW, seed ); s.place( build.stock.kind( 'log', [ era.log.length ], seed, ( mesh, own ) => growLog( mesh, era.log, own ) ), [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ); },
	bundle: ( build, era, seed ) => { const s = build.structure( NEW, seed ); s.place( build.stock.kind( 'bundle', [], seed, ( mesh, own ) => growBundle( mesh, era.bundle, own ) ), [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ); },
	rope: ( build, era, seed ) => { const s = build.structure( NEW, seed ); s.place( build.stock.kind( 'rope', [ 'coil' ], seed, ( mesh, own ) => layRope( mesh, era.rope, coil( 8, 0.105, era.rope.thick ), own ) ), [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ); },
	mat: ( build, era, seed ) => { const s = build.structure( NEW, seed ); s.place( build.stock.kind( 'mat', [ era.mat.width, era.mat.height ], seed, ( mesh, own ) => weaveMat( mesh, era.mat, own ) ), [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ] ); },
	roof,
	joint,
	wall: ( build, era, seed ) => matWall( build.structure( USED, seed ), era.matWall, [ - 0.93, 0, 0 ], [ 0.93, 0, 0 ], 1.55 ),
};

/** The tables as they are, once it is sure that no piece's name stands in two of them: the tools ask for a piece by its name alone and would only ever find the first. */
function apart<T extends Readonly<Record<string, { readonly samples: object }>>>( tables: T ): T {

	const at = new Map<string, string>();
	for ( const [ table, { samples } ] of Object.entries( tables ) ) for ( const name of Object.keys( samples ) ) {

		const other = at.get( name );
		if ( other !== undefined ) throw new Error( `the piece "${ name }" stands in ${ other } and in ${ table }: name one of them after its age` );
		at.set( name, table );

	}
	return tables;

}

/** Every table of numbers with the pieces that show what it makes: one for each age, or for each trade of an age that has many. */
export const TABLES = apart( {
	common: { numbers: COMMON, samples: COMMON_SAMPLES },
	tribe: { numbers: TRIBE, samples: TRIBE_SAMPLES },
	chinaTiles: { numbers: TILES, samples: TILE_SAMPLES },
	chinaBricks: { numbers: BRICKS, samples: BRICK_SAMPLES },
	chinaWoods: { numbers: WOODS, samples: WOOD_SAMPLES },
	chinaWalls: { numbers: WALLS, samples: WALL_SAMPLES },
	chinaPaints: { numbers: PAINTINGS, samples: PAINT_SAMPLES },
	chinaMetals: { numbers: METALS, samples: METAL_SAMPLES },
	chinaPapers: { numbers: PAPERS, samples: PAPER_SAMPLES },
	chinaStones: { numbers: STONES, samples: STONE_SAMPLES },
	chinaBrackets: { numbers: SETS, samples: SET_SAMPLES },
	chinaMasonries: { numbers: MASONRIES, samples: MASONRY_SAMPLES },
	chinaGables: { numbers: GABLES, samples: GABLE_SAMPLES },
	chinaHouses: { numbers: HOUSES, samples: HOUSE_SAMPLES },
	chinaStoreys: { numbers: HOUSES, samples: STOREY_SAMPLES },
	chinaWholes: { numbers: HOUSES, samples: WHOLE_SAMPLES },
	cultivationWholes: { numbers: CULTIVATION, samples: CULTIVATION_SAMPLES },
	cultivationParts: { numbers: CULTIVATION_PARTS, samples: CULTIVATION_PART_SAMPLES },
	japanWholes: { numbers: JAPAN, samples: JAPAN_WHOLE_SAMPLES },
	japanParts: { numbers: JAPAN, samples: JAPAN_PART_SAMPLES },
	chinaJoineries: { numbers: JOINERIES, samples: JOINERY_SAMPLES },
	chinaRoofs: { numbers: ROOFS, samples: ROOF_SAMPLES },
	chinaBamboos: { numbers: BAMBOOS, samples: BAMBOO_SAMPLES },
	europeStones: { numbers: EUROPE_STONES, samples: EUROPE_STONE_SAMPLES },
	europeBricks: { numbers: EUROPE_BRICKS, samples: EUROPE_BRICK_SAMPLES },
	europeRoofs: { numbers: EUROPE_ROOFS, samples: EUROPE_ROOF_SAMPLES },
	europeWalls: { numbers: EUROPE_WALLS, samples: EUROPE_WALL_SAMPLES },
	europeWoods: { numbers: EUROPE_WOODS, samples: EUROPE_WOOD_SAMPLES },
	europeMetals: { numbers: EUROPE_METALS, samples: EUROPE_METAL_SAMPLES },
	europeVaultings: { numbers: EUROPE_VAULTINGS, samples: EUROPE_VAULTING_SAMPLES },
	europeStonework: { numbers: EUROPE_STONEWORK, samples: EUROPE_STONEWORK_SAMPLES },
	europeMasonries: { numbers: EUROPE_MASONRIES, samples: EUROPE_MASONRY_SAMPLES },
	europeGlass: { numbers: EUROPE_GLASS, samples: EUROPE_GLASS_SAMPLES },
	europeWorks: { numbers: EUROPE_WORKS, samples: EUROPE_WORK_SAMPLES },
	desertWorks: { numbers: DESERT_WORKS, samples: DESERT_WORK_SAMPLES },
	othersWorks: { numbers: OTHERS_WORKS, samples: OTHERS_WORK_SAMPLES },
	tribeWorks: { numbers: TRIBE_WORKS, samples: TRIBE_WORK_SAMPLES },
	europeFolk: { numbers: EUROPE_WORKS, samples: EUROPE_FOLK_SAMPLES },
	cultivationCarvings: { numbers: CARVINGS, samples: CARVING_SAMPLES },
	denseWorks: { numbers: DENSE_WORKS, samples: DENSE_WORK_SAMPLES },
	greenWorks: { numbers: GREEN_WORKS, samples: GREEN_WORK_SAMPLES },
	flowingWorks: { numbers: FLOWING_WORKS, samples: FLOWING_WORK_SAMPLES },
	cityConcrete: { numbers: CITY_CONCRETE, samples: CITY_CONCRETE_SAMPLES },
	cityTiles: { numbers: CITY_TILES, samples: CITY_TILE_SAMPLES },
	cityGrounds: { numbers: CITY_GROUNDS, samples: CITY_GROUND_SAMPLES },
	cityMetals: { numbers: CITY_METALS, samples: CITY_METAL_SAMPLES },
	cityGlass: { numbers: CITY_GLASS, samples: CITY_GLASS_SAMPLES },
	cityPlastics: { numbers: CITY_PLASTICS, samples: CITY_PLASTIC_SAMPLES },
	cityBoards: { numbers: CITY_BOARDS, samples: CITY_BOARD_SAMPLES },
	cityUnits: { numbers: CITY_UNITS, samples: CITY_UNIT_SAMPLES },
	cityFloors: { numbers: CITY_FLOORS, samples: CITY_FLOOR_SAMPLES },
	cityFronts: { numbers: CITY_FRONTS, samples: CITY_FRONT_SAMPLES },
	cityStairs: { numbers: CITY_STAIRS, samples: CITY_STAIR_SAMPLES },
	cityBuildings: { numbers: CITY_BUILDINGS, samples: CITY_BUILDING_SAMPLES },
	romeStones: { numbers: ROME_STONES, samples: ROME_STONE_SAMPLES },
	romeWalls: { numbers: ROME_WALLS, samples: ROME_WALL_SAMPLES },
	romeRoofs: { numbers: ROME_ROOFS, samples: ROME_ROOF_SAMPLES },
	romeFloors: { numbers: ROME_FLOORS, samples: ROME_FLOOR_SAMPLES },
	romeWholes: { numbers: ROME_WORKS, samples: ROME_WHOLE_SAMPLES },
	europe1500Wholes: { numbers: EUROPE1500_WORKS, samples: { ...EUROPE1500_WHOLE_SAMPLES, ...EUROPE1500_SCENE_SAMPLES } },
	spaceWholes: { numbers: SPACE_WORKS, samples: SPACE_WHOLE_SAMPLES },
	ancientWholes: { numbers: ANCIENT, samples: ANCIENT_WHOLE_SAMPLES },
	ancientParts: { numbers: ANCIENT, samples: ANCIENT_PART_SAMPLES },
	indiaWholes: { numbers: INDIA, samples: INDIA_WHOLE_SAMPLES },
	indiaParts: { numbers: INDIA, samples: INDIA_PART_SAMPLES },
} as const );
