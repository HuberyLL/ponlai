// Castles: white towers of many roofs on a foot of dry stone that curves outward, the walls with loopholes that run
// between them, and the gates one has to turn a corner behind.
//
// A keep is a pile of plain storeys, each with a skirt of a roof over it, each some bays smaller than the last, and
// on the skirts stand gables that nobody needs: they are its face. The stone foot is told as rings of ground, each
// a little wider than the one on it; whoever lays it takes them for one face that bends.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Hole, type Skeleton, type Wall, bones, frameOf, married, moved, rectangle, skeletonsTogether as together, widened } from '../../../../packages/render/building.ts';
import { freeWall } from '../china/Gates.ts';
import { type Opened, pierced } from '../china/Works.ts';
import { type Home, KEN, bays, filled, home, piled, roofAt } from './Frames.ts';
import { type GableOn, gable } from './Gables.ts';

/** A foot of dry stone under whatever stands on `top`: `out`: how much further out it is at the ground, `bend`: 1 is a straight slope, more is upright at the top and runs out below. It is told as rings of ground called `rampart`, about a course high each. */
export function rampart( top: readonly Corner[], high: number, { out = 0.28 * high, bend = 1.6, foot = 0, course = 0.45 }: { out?: number; bend?: number; foot?: number; course?: number } = {} ): Skeleton {

	const n = Math.max( 1, Math.round( high / course ) );
	return bones( { grounds: Array.from( { length: n }, ( _, k ) => ( { of: 'rampart', corners: widened( top, out * ( 1 - ( k + 0.5 ) / n ) ** bend ), foot: foot + high * k / n, high: high / n } ) ) } );

}

/** Puts gables on one of a house's roofs, and marries them to it. */
export function gabledOn( house: Skeleton, which: number, gables: readonly Skeleton[] ): Skeleton {

	if ( ! gables.length ) return house;
	const { roofs } = house, met = married( bones( { roofs: [ roofs[ which ] ] } ), ...gables );
	return { ...together( house, { ...met, roofs: [] } ), roofs: roofs.flatMap( ( r, i ) => i === which ? met.roofs : [ r ] ) };

}

/** A gable on a storey's skirt: before which side, how far from its middle, bays; how wide, bays, and how high; how far out of the wall it stands, a share of the eave. */
export interface OnSkirt extends Omit<GableOn, 'wide' | 'long' | 'rise' | 'shuts'> { side: 0 | 1 | 2 | 3; at?: number; wide: number; rise: number; stands?: number }
/** A storey of a keep: how many bays it is wide and deep, how high its walls are, what stands on the roof over it. `skirt` false: only a floor lies on it. */
export interface Tiered { wide: number; deep: number; high: number; skirt?: boolean; gables?: readonly OnSkirt[]; /** no window in it */ blind?: boolean }

/** Small windows with bars of plaster, two by two, in every wall that goes past one of these floors. */
export function barred( house: Skeleton, floors: ReadonlyArray<{ at: number; high: number }>, { every = 3.9, wide = 0.75, tall = 1.15, over = 0.85, pair = 1.05 }: { every?: number; wide?: number; tall?: number; over?: number; pair?: number } = {} ): Skeleton {

	return pierced( house, ( wall, long ) => {

		if ( wall.as !== 'wall' || long < 2.5 ) return [];
		const top = Math.max( ...wall.head.map( ( [ , h ] ) => h ) ), n = Math.max( 1, Math.round( ( long - 1 ) / every ) );
		return floors.flatMap( ( { at, high } ): Opened[] => {

			const foot = at + over - wall.from[ 1 ];
			if ( foot < 0.2 || foot + tall > top || high < over + tall + 0.15 ) return [];
			return Array.from( { length: n }, ( _, i ) => long * ( i + 0.5 ) / n ).flatMap( ( c ) => ( pair && long / n > 2 * pair + 0.6 ? [ - pair / 2, pair / 2 ] : [ 0 ] ).map( ( e ): Opened => ( { at: c + e, wide, foot, head: foot + tall } ) ) );

		} );

	} );

}

/** A keep, or a turret: storeys of white walls one on the other, each under its skirt with the gables it is told, the last under a roof with a gable to either side. It stands on nothing yet. */
export function keep( storeys: readonly Tiered[], { ken = KEN.capital, pitch = 5.4, eave = 2.05, sweep = 0.55, laid = 0.24, top = { as: 'both', upto: 1.3, over: 0.45 }, windows = {} }: { ken?: number; pitch?: number; eave?: number; sweep?: number; laid?: number; top?: Home[ 'closing' ]; windows?: Parameters<typeof barred>[ 2 ] } = {} ): Skeleton {

	const plans = storeys.map( ( { wide, deep, high, skirt = true }, k ) => {

		const next = storeys[ k + 1 ], inset = next ? Math.max( 0.12, Math.max( wide - next.wide, deep - next.deep ) / 2 * ken ) : 0;
		return { ...home( bays( wide, ken ), bays( deep, ken ), { plain: true, post: 0.24, high, floor: 0, pitch, hollow: 0.12, eave: eave * ( 1 - 0.05 * k ), laid, wall: 0.3, out: 0.24, closing: ! next ? top : skirt ? { as: 'skirt', upto: inset } : { as: 'floor', out: 0, thick: 0.1 }, fills: [ filled( wide, 'wall' ), filled( deep, 'wall' ), filled( wide, 'wall' ), filled( deep, 'wall' ) ] } ), sweep: { out: 0.3 * sweep, up: sweep, reach: ( next ? inset : 1.3 ) + 0.2 } };

	} );
	const { house: pile, floors, eaves } = piled( plans );
	let house = pile, roof = plans.filter( ( p ) => p.closing.as !== 'floor' ).length;
	for ( let k = storeys.length - 1; k >= 0; k -- ) {

		if ( plans[ k ].closing.as === 'floor' ) continue;
		roof --;
		const { wide, deep, gables = [] } = storeys[ k ], plan = plans[ k ], far = plan.eave.out;
		house = gabledOn( house, roof, gables.map( ( { side, at = 0, wide: broad, stands = 0.55, ...more } ) => {

			const z = ( side % 2 ? wide : deep ) * ken / 2 + stands * far, y = eaves[ k ] + roofAt( plan, - stands * far ) + 0.05, a = at * ken, put: Vec = [ [ a, y, z ], [ z, y, - a ], [ - a, y, - z ], [ - z, y, a ] ][ side ] as Vec;
			return gable( put, side, { ...more, shuts: true, wide: broad * ken, long: ( storeys[ k + 1 ] ? Math.max( ( side % 2 ? wide - storeys[ k + 1 ].wide : deep - storeys[ k + 1 ].deep ) * ken / 2, 0 ) + 0.6 : 0.5 * ( side % 2 ? wide : deep ) * ken ) + stands * far } );

		} ) );

	}
	return barred( house, floors.map( ( at, k ) => ( { at, high: storeys[ k ].high } ) ).filter( ( _, k ) => ! storeys[ k ].blind ), windows );

}

/** The same on its foot of stone, which stands a little out of the walls. */
export const onRampart = ( house: Skeleton, wide: number, deep: number, high: number, more: Parameters<typeof rampart>[ 2 ] = {} ): Skeleton => together( rampart( widened( rectangle( wide, deep ), 0.45 ), high, more ), moved( house, [ 0, high, 0 ] ) );

/** A wall between two towers of a castle, white under a small roof of its own, with holes to shoot through: tall ones for a bow, and round and three-cornered ones for a gun between them. `foot`: how high what it stands on is. */
export function shotWall( a: Corner, b: Corner, foot = 0, { high = 1.95, thick = 0.3, every = 1.6 }: { high?: number; thick?: number; every?: number } = {} ): Wall {

	const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), n = Math.max( 1, Math.floor( ( long - 0.6 ) / every ) );
	return freeWall( a, b, high, { thick, foot, of: 'shot', holes: Array.from( { length: n }, ( _, i ): Hole => { const at = long / 2 + ( i - ( n - 1 ) / 2 ) * every; return i % 3 === 1 ? { at, wide: 0.17, foot: 0.72, head: 1.32 } : { at, wide: 0.26, foot: 0.6, head: 0.86 }; } ) } );

}
/** The outer gate: two thick square posts with doors between them under a roof of its own, and behind each a smaller post under a small roof that runs back, so that the leaves are covered when they stand open. */
export function outerGate( wide = 4.3, high = 4.2 ): Skeleton {

	const front = frameOf( home( [ wide ], [ 0.9 ], { plain: true, post: 0.52, high, floor: 0, pitch: 5, eave: 1.05, laid: 0.18, closing: { as: 'gables', over: 0.95 }, fills: [ [ 'boards' ], [ 'open' ], [ 'open' ], [ 'open' ] ] } ) ), z = - 1.6;
	const wings = [ - 1, 1 ].map( ( e ) => moved( frameOf( home( [ 2.1 ], [ 0.42 ], { plain: true, post: 0.26, high: high - 1, floor: 0, pitch: 5, eave: 0.55, laid: 0.16, closing: { as: 'gables', over: 0.2 }, fills: [ [ 'open' ], [ 'open' ], [ 'open' ], [ 'open' ] ] } ) ), [ e * wide / 2, 0, z ], Math.PI / 2 ) );
	const gate = together( front, ...wings );
	return { ...gate, roofs: gate.roofs.map( ( r ) => ( { ...r, of: 'gable' } ) ) };

}
export interface GateSquare { /** how high the stone under the walls is, how high that under the gatehouse */ low?: number; base?: number; /** the gatehouse: how many bays long and deep, how wide the way through it is */ long?: number; deep?: number; way?: number; /** how far the square goes from the outer gate to its back */ yard?: number; turret?: boolean }
/** A castle's gate one has to turn behind: an outer gate in the wall, a square with walls all round it, and to the right the great gate, whose upper floor is a long white house that lies across the gap from one stone foot to the other. A turret of two storeys stands on the wall's far corner. */
export function gateSquare( { low = 1.5, base = 4.6, long = 11, deep = 3, way = 4.6, yard = 15, turret = true }: GateSquare = {} ): Skeleton {

	const K = KEN.capital, L = long * K, D = deep * K, x0 = 7.5, x1 = x0 + D, parts: Skeleton[] = [], z = ( v: number ) => v - yard / 2, square = ( a: number, b: number, c: number, d: number ): Corner[] => [ [ a, d ], [ b, d ], [ b, c ], [ a, c ] ];
	// ---- the two feet the great gate lies across, and the way between them
	const back = z( 0 ) - ( L - yard ), mid = back + L / 2;
	for ( const e of [ - 1, 1 ] ) parts.push( rampart( widened( square( x0, x1, e < 0 ? back : mid + way / 2, e < 0 ? mid - way / 2 : back + L ), 0.35 ), base, { out: 0.9 } ) );
	const upper = keep( [ { wide: long, deep, high: 3 } ], { ken: K, top: { as: 'both', upto: 1.1, over: 0.4 }, eave: 1.35 } );
	parts.push( moved( upper, [ ( x0 + x1 ) / 2, base, mid ], Math.PI / 2 ) );
	const through = home( [ way * 0.27, way * 0.46, way * 0.27 ], [ D / 2, D / 2 ], { plain: true, post: 0.55, high: base - 0.42, floor: 0, closing: { as: 'floor', out: 0, thick: 0.12 }, fills: [ [ 'boards', 'boards', 'boards' ], [ 'open', 'open' ], [ 'open', 'open', 'open' ], [ 'open', 'open' ] ] } );
	parts.push( moved( frameOf( { ...through, seat: 0.3, beam: { high: 0.42, wide: 0.34 }, tie: { high: 0.4, wide: 0.4 } } ), [ ( x0 + x1 ) / 2, 0, mid ], - Math.PI / 2 ) );
	// ---- the wall to the outside with the outer gate in it, and the one on the left
	const front = back + L - 0.8, left = - 13, gate = - 3.2, half = 3.2, T = 1.1;
	for ( const [ a, b ] of [ [ left, gate - half ], [ gate + half, x0 - 0.3 ] ] ) { parts.push( rampart( square( a, b, front - T, front ), low, { out: 0.35, bend: 1.3 } ) ); parts.push( bones( { walls: [ shotWall( [ a, front - 0.35 ], [ b, front - 0.35 ], low ) ] } ) ); }
	parts.push( moved( outerGate(), [ gate, 0, front - 0.7 ] ), rampart( square( left, left + T, front - T - yard, front - T ), low, { out: 0.35, bend: 1.3 } ), bones( { walls: [ shotWall( [ left + 0.35, front - T - yard ], [ left + 0.35, front - T ], low ) ] } ) );
	if ( turret ) parts.push( moved( onRampart( keep( [ { wide: 4, deep: 3, high: 3.1, gables: [ { side: 0, wide: 2, rise: 1.05 } ] }, { wide: 3, deep: 2, high: 2.7 } ], { eave: 1.25, top: { as: 'both', upto: 0.85, over: 0.35 }, windows: { every: 3, pair: 0.9, over: 0.8, tall: 1, wide: 0.6 } } ), 4 * K, 3 * K, 4.2, { out: 1.1 } ), [ left - 2.6, 0, front - 2.3 ] ) );
	return together( ...parts );

}
