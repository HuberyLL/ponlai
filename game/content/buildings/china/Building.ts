// A house: a skeleton and a list of what it is made of. Nothing here knows how wide it is, how many posts it
// has or what its roof is like; that is the skeleton's ( Houses.ts ). Nothing in a skeleton knows of brick or
// tile; that is the list's. Either can be changed without the other.
import type { Bearing, StructureBuild as Build, Carved } from '../../../../packages/render/making.ts';
import { type Skeleton, bones, headAt } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type FloorKit, floored } from '../Floors.ts';
import { Y, block, from, jog, timber } from '../Laying.ts';
import type { Masonry } from '../Masonry.ts';
import { type StairKit, stepped as climbed } from '../Stairs.ts';
import { type VaultKit, vaulted } from '../Vaults.ts';
import { type WallKit, isClad, walled } from '../Walled.ts';
import { type SetKit, crowned } from './Brackets.ts';
import { type CapKit, type Coped, capped, toothed } from './Caps.ts';
import { type CeilingKit, ceiled } from './Ceilings.ts';
import { type Inlay, type Trim, inlaid, trimmed } from './Fixed.ts';
import { type Coping, gabled } from './Gables.ts';
import { type GroundKit, based, grounded } from './Grounds.ts';
import { type Joinery, filled } from './Joinery.ts';
import { whorled } from './Paints.ts';
import { type RailingKit, railedOff } from './Railings.ts';
import { type RoofKit, framedIn, roofed } from './Roofs.ts';

/** All a house is made of. */
export interface HouseKit {
	roof: RoofKit;
	/** the ties under the eave, where they are painted */
	ties?: 'whorls';
	/** the brackets, where the skeleton has some */
	sets: SetKit;
	walls: WallKit;
	/** the low wall under a window; as the others if not said */
	below?: WallKit;
	coping: Coping;
	joinery: Joinery;
	ground: GroundKit;
	/** what lies on the head of a wall that stands free or goes up past the roof; the teeth on a wall one shoots from */
	cap: CapKit | Coped;
	teeth: { masonry: Masonry; cap: Carved };
	/** by where it stands: round a terrace, or anywhere else */
	rails: { terrace: RailingKit; other: RailingKit };
	floor: FloorKit;
	stair: StairKit;
	vault: VaultKit;
	/** what hangs over a room, where the skeleton has it */
	ceiling: CeilingKit;
	/** what closes the gaps between two sets of brackets */
	between: typeof COMMON.lime;
	/** what is fixed to it when it stands */
	trim?: Trim;
	/** what fills the thin walls between two ties, or lies on the face of the others; only what has a name of its own in the skeleton has one */
	inlay?: Inlay;
	/** what is made otherwise, by the name it has in the skeleton: the brick base under a hall of wood, the wall round a yard; it may be made from what the rest of the list says */
	named?: Readonly<Record<string, Partial<HouseKit> | ( ( kit: HouseKit ) => Partial<HouseKit> )>>;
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

	const { named = {} } = kit, otherwise = ( how: NonNullable<HouseKit[ 'named' ]>[ string ] ) => typeof how === 'function' ? how( kit ) : how, parts = parted( whole, Object.keys( named ) ), house = parts.get( '' )!;
	[ ...parts ].forEach( ( [ name, part ], k ) => name && housed( build, bearing, seed + 7919 * k, part, { ...kit, named: undefined, ...otherwise( named[ name ] ) } ) );

	// (each kind of structure draws its own lots: with another roof every brick stays where it was)
	const own = ( k: number ) => build.structure( bearing, seed * 64 + k ), { roof, ties, sets, walls, below = walls, coping, joinery, ground, between, cap, teeth, rails, floor, stair, vault, ceiling, trim, inlay } = kit;
	grounded( own( 0 ), house, ground );
	based( own( 1 ), house, ground.base, ground.stones );
	framedIn( own( 2 ), house, roof.wood, ties === 'whorls' ? ( long, high, wide ) => whorled( long, high, wide ) : undefined );
	roofed( own( 3 ), house, roof );
	if ( ! isClad( walls ) ) gabled( own( 4 ), house, walls, coping );
	const heads = house.walls.filter( ( { as } ) => as === 'free' || as === 'parapet' );
	const face = own( 5 );
	if ( inlay ) for ( const wall of house.walls ) inlaid( face, wall, inlay );
	else walled( face, house.walls.filter( ( { as } ) => as === 'wall' || as === 'free' || as === 'parapet' || as === 'gable' && isClad( walls ) ), walls );
	if ( heads.length ) capped( own( 9 ), heads, cap );
	toothed( own( 10 ), house.rails, teeth.masonry, teeth.cap );
	for ( const rail of house.rails ) if ( rail.as === 'rail' ) railedOff( own( 11 ), rail, rail.of === 'terrace' ? rails.terrace : rails.other );
	for ( const one of house.floors ) floored( own( 12 ), one, floor );
	for ( const flight of house.flights ) climbed( own( 13 ), flight, stair );
	for ( const one of house.vaults ) vaulted( own( 14 ), one, vault, one.seen );
	for ( const one of house.ceilings ) ceiled( own( 15 ), one, ceiling );
	const low = own( 6 ), s = own( 7 );
	house.bays.forEach( ( bay, k ) => {

		filled( own( 16 + k ), bay, joinery, open[ k ] );
		if ( bay.fill !== 'window' ) return;
		const top = bay.sill - 0.56 * bay.post;
		if ( top < 0.1 ) return;
		const cut = 0.8 * bay.post, l = Math.hypot( bay.to[ 0 ] - bay.from[ 0 ], bay.to[ 2 ] - bay.from[ 2 ] ), way = [ 0, 1, 2 ].map( ( i ) => ( bay.to[ i ] - bay.from[ i ] ) / l ) as [ number, number, number ];
		walled( low, [ { from: from( bay.from, way, cut ), to: from( bay.to, way, - cut ), thick: 1.5 * bay.post + 0.12, head: [ [ 0, top ], [ 9, top ] ] } ], below );

	} );
	for ( const { as, from: a, to: b, head } of house.walls ) {

		const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), way = [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 2 ] - a[ 2 ] ) / l ] as [ number, number, number ];
		if ( as === 'frieze' && ! inlay ) { const h = Math.round( head[ 0 ][ 1 ] * 100 ) / 100; s.place( block( s, 'between the sets', { ...COMMON.dressed, surface: between.surface, skin: between.skin, face: between.face, torn: between.torn, marks: [], cracks: undefined, size: [ Math.round( l * 50 ) / 50, h, 0.05 ] }, 2 ), from( [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ], ( a[ 2 ] + b[ 2 ] ) / 2 ], Y, h / 2 ), way, Y ); }
		if ( as !== 'pediment' ) continue;
		const n = Math.max( 2, Math.round( l / 0.2 ) );
		for ( let i = 0; i < n; i ++ ) { const u = ( i + 0.5 ) * l / n, h = Math.round( Math.min( headAt( head, u - l / n / 2 ), headAt( head, u + l / n / 2 ) ) * 50 ) / 50 + 0.08; s.place( timber( s, 'gable board', { ...roof.wood.board, size: [ 1, Math.round( l / n * 1000 ) / 1000 - 0.001, 0.028 ] }, 3, h ), from( from( [ a[ 0 ], a[ 1 ] - 0.05, a[ 2 ] ], Y, h / 2 ), way, u ), Y, way, { older: jog( s, 0.12 ) } ); }

	}
	if ( trim ) trimmed( build.structure( { ...bearing, coarse: Math.max( 1, 0.55 * ( bearing.coarse ?? 1 ) ) }, seed * 64 + 63 ), house, trim, { rail: rails.terrace, lattice: joinery.hanging !== undefined } );
	// (they are small, and finer than a roof is)
	for ( const [ k, kit ] of [ sets, ceiling.sets ?? sets ].entries() ) {

		const own = house.brackets.filter( ( { against = false } ) => against === Boolean( k ) );
		if ( own.length ) crowned( build, { ...bearing, coarse: Math.max( 1, 0.55 * ( bearing.coarse ?? 1 ) ) }, seed * 64 + 8 + k * 31, k ? bones( { brackets: own } ) : { ...house, brackets: own }, kit );

	}

}
