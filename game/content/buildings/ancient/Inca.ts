// Buildings of the Inca as skeletons: a house with niches between terraces, a wall in zigzags, a bridge of grass.
//
// Everything of theirs leans a little toward its middle. A wall is thicker at its foot than at its head, and every
// opening in it, door, window or niche, is narrower at its head than at its foot by a tenth or more, so that the
// stone over it can be short. A roof is as steep as straw needs in the mountains' rain, nearly twice as high as the
// wall under it.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Ground, type Recess, type Skeleton, type Wall, bones, box, carried, moved, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { mass, oblong } from '../Bodies.ts';

/** `wide`, `deep`: outside at its foot; `high`: its walls; `thick`; `pitch`: degrees; `doors`: how many in its front, how wide at the foot and the head, how high; `niches`: how many along the back inside, the same of each and how high over the floor; `open`: the front has no wall but a pier in its middle. */
export interface NichePlan { wide: number; deep: number; high: number; thick: number; pitch: number; doors: readonly [ count: number, foot: number, head: number, high: number ]; niches: readonly [ count: number, foot: number, head: number, high: number, sill: number ]; open?: boolean; roofed?: boolean; /** its roof falls to all four sides */ hips?: boolean }
export function nicheHouse( { wide, deep, high, thick, pitch, doors: [ dn, df, dh, dt ], niches: [ nn, nf, nh, nt, ns ], open = false, roofed = true, hips = false }: NichePlan ): Skeleton {

	const doors = open ? [ { as: 'bare', at: [ wide / 4 + thick / 4, 3 * wide / 4 - thick / 4 ], wide: wide / 2 - 1.5 * thick - 0.25, foot: 0, high: high - 0.45, rests: 0.3 } ] : [ { as: 'bare', at: Array.from( { length: dn }, ( _, k ) => ( k + 0.5 ) * wide / dn ), wide: df, foot: 0, high: dt, rests: 0.3 } ];
	const house = carried( { on: box( wide, deep ), of: 'fitted', thick, storeys: [ { high, opens: [ doors ] } ], roof: { closing: hips ? { as: 'hips' } : { as: 'gables', over: 0.35 }, pitch, eave: 0.8, rafter: 0.14, cover: 0.58 }, gable: { of: 'fitted', opens: [ { as: 'bare', at: deep / 2, wide: 0.62, foot: 0.7, high: 0.95, rests: 0.2 } ] } } );
	const narrower = house.walls.map( ( w ): Wall => {

		const l = Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] ), recesses: Recess[] = [];
		// (niches on the inside of the back and of the two ends)
		if ( w.out[ 2 ] < - 0.5 ) for ( let k = 0; k < nn; k ++ ) recesses.push( { side: 1, at: thick / 2 + ( k + 0.5 ) * ( l - thick ) / nn, wide: [ nf, nh ], foot: ns, head: ns + nt, deep: 0.42 * thick, of: 'niche' } );
		if ( Math.abs( w.out[ 0 ] ) > 0.5 ) { const n = Math.max( 1, Math.round( ( l - thick ) / ( ( wide - thick ) / nn ) ) ); for ( let k = 0; k < n; k ++ ) recesses.push( { side: 1, at: thick / 2 + ( k + 0.5 ) * ( l - thick ) / n, wide: [ nf, nh ], foot: ns, head: ns + nt, deep: 0.42 * thick, of: 'niche' } ); }
		return { ...w, recesses, holes: w.holes?.map( ( h ) => ( { ...h, narrows: h.wide > 2 ? 0 : h.wide * ( df - dh ) / df } ) ) };

	} );
	// (rods over the rafters hold the straw, tied to pegs of stone in the gable: only their ends are seen)
	return { ...house, walls: narrower, ...roofed ? {} : { roofs: [], bars: [], posts: [] }, openings: [] };

}

/** Terraces up a hillside: `steps`: how many; each so high, so deep, `wide`. Their walls lean into the hill. */
export function hillside( { wide, steps, high, deep, lean = 0.12, front = 0 }: { wide: number; steps: number; high: number; deep: number; lean?: number; front?: number } ): Ground[] {

	return Array.from( { length: steps }, ( _, k ) => mass( 'terrace', oblong( - wide / 2, wide / 2, front - k * deep - deep - 1.2, front - k * deep ), k * high, high, [ lean * high, 0, 0, 0 ], { seen: [ 0, 1, 3 ] } ) );

}
/** A hamlet on its terraces. */
export function terraceVillage( { hill, houses }: { hill: Parameters<typeof hillside>[ 0 ]; houses: ReadonlyArray<readonly [ plan: NichePlan, x: number, step: number, turn?: number ]> } ): Skeleton {

	const { high, deep, front = 0 } = hill;
	return together( bones( { grounds: hillside( hill ) } ), ...houses.map( ( [ plan, x, step, turn = 0 ] ) => moved( nicheHouse( plan ), [ x, step * high, front - ( step - 0.5 ) * deep - 0.3 ], turn ) ) );

}

/** Walls in zigzags, one behind and over the other. `teeth`: how many, how far from one to the next, how far each stands out; `walls`: from the lowest up, how high each is, how far behind the last. */
export interface ZigzagPlan { teeth: readonly [ count: number, apart: number, out: number ]; walls: ReadonlyArray<readonly [ high: number, back: number ]>; lean: number }
export function zigzag( { teeth: [ count, by, out ], walls, lean }: ZigzagPlan ): Skeleton {

	const long = count * by, grounds: Ground[] = [];
	let y = 0, z = 0;
	walls.forEach( ( [ high, back ] ) => {

		z -= back;
		// (a long side and a short one by turns, and the corner between them that of a square)
		const line: Corner[] = Array.from( { length: count }, ( _, i ): Corner[] => [ [ - long / 2 + i * by, z ], [ - long / 2 + ( i + 0.78 ) * by, z + out ] ] ).flat(), end = long / 2;
		line.push( [ end, z ] );
		grounds.push( { ...mass( 'giant wall', [ ...line, [ end, z - 14 ], [ - long / 2, z - 14 ] ], y, high, [ ...line.slice( 1 ).map( () => lean * high ), 0, 0, 0 ] ), seen: [ ...line.map( ( _, i ) => i ), line.length + 1 ] } );
		y += high * 0.96;

	} );
	return bones( { grounds } );

}

/** A bridge of cables braided from grass. `span`; `sag`: how far its middle hangs under its ends; `wide`: the deck; `cables`: how many under it, how thick; `hands`: how high the two at the sides are over the deck, how thick; `head`: how high the stone heads stand over the ends of the deck, how wide and deep. */
export interface RopeBridgePlan { span: number; sag: number; wide: number; cables: readonly [ count: number, thick: number ]; hands: readonly [ high: number, thick: number ]; head: readonly [ high: number, wide: number, deep: number ]; high: number }
export function ropeBridge( { span, sag, wide, cables: [ n, thick ], hands: [ up, hand ], head: [ hh, hw, hd ], high }: RopeBridgePlan ): Skeleton {

	const bars: Bar[] = [], pieces = 20, half = span / 2, on = ( u: number ) => high - sag * ( 1 - u * u ), at = ( k: number ) => 2 * k / pieces - 1, over = ( u: number ) => on( u ) + up * ( 1 - 0.12 * ( 1 - u * u ) ), rod = ( of: string, from: Vec, to: Vec, d: number ) => bars.push( { as: 'strut', of, from, to, high: d, wide: d } );
	for ( let k = 0; k < pieces; k ++ ) {

		const [ u, v ] = [ at( k ), at( k + 1 ) ];
		for ( let i = 0; i < n; i ++ ) { const z = ( i / ( n - 1 ) - 0.5 ) * wide; rod( 'cable', [ u * half, on( u ), z ], [ v * half, on( v ), z ], thick ); }
		for ( const e of [ - 1, 1 ] ) rod( 'hand rope', [ u * half, over( u ), e * ( wide / 2 + 0.34 ) ], [ v * half, over( v ), e * ( wide / 2 + 0.34 ) ], hand );

	}
	// (between the ropes at the sides and the deck cords cross all the way, and sticks lie over the cables)
	const laces = Math.round( span / 0.42 );
	for ( let k = 0; k < laces; k ++ ) for ( const e of [ - 1, 1 ] ) { const u = 2 * ( k + 0.5 ) / laces - 1, v = 2 * ( k + 1 ) / laces - 1; for ( const [ a, b ] of [ [ u, v ], [ 2 * u - v, u ] ] ) if ( Math.abs( a ) < 1 && Math.abs( b ) < 1 ) { const low = a === u ? a : b, top = a === u ? b : a; rod( 'lacing', [ low * half, on( low ), e * wide / 2 ], [ top * half, over( top ), e * ( wide / 2 + 0.34 ) ], 0.028 ); } }
	const sticks = Math.round( span / 0.115 );
	for ( let k = 0; k < sticks; k ++ ) { const u = 2 * ( k + 0.5 ) / sticks - 1, y = on( u ) + thick / 2 + 0.018, z = wide / 2 + 0.05 + 0.05 * Math.sin( 7 * k ); rod( 'deck stick', [ u * half, y, - z ], [ u * half, y, z ], 0.036 ); }
	// (the cables go through a head of stone on either bank and round a beam behind it)
	const grounds = [ - 1, 1 ].flatMap( ( e ): Ground[] => { const x0 = e * half, x1 = e * ( half + hd ), a = Math.min( x0, x1 ), b = Math.max( x0, x1 ), g = high - 0.5; return [ mass( 'bank', oblong( Math.min( x0 - e * 0.35, x1 + e * 7 ), Math.max( x0 - e * 0.35, x1 + e * 7 ), - hw / 2 - 2.2, hw / 2 + 2.2 ), 0, g, [ 0.35, e < 0 ? 1.1 : 0, 0.35, e > 0 ? 1.1 : 0 ] ), ...[ - 1, 1 ].map( ( s ) => mass( 'bridge head', oblong( a, b, s < 0 ? - hw / 2 : wide / 2 + 0.12, s < 0 ? - wide / 2 - 0.12 : hw / 2 ), g, hh + 0.5, 0.06 * hh ) ) ]; } );
	return bones( { bars, grounds } );

}
