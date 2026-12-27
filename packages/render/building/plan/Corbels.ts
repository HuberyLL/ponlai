// What juts out of a wall and what stands on it: a row of corbels, and the thin wall on arches between them
// from which one looks straight down.
//
// The row knows only where each corbel is and which way it looks. The wall on them is a wall like any other
// with an arch between every two, whatever the plan: straight, round a corner, about a tower.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { ArchShape } from './Arches.ts';
import { type Hole, type Outline, type Stretch, alongRun, longOf, outlinesAt, shifted } from './Courses.ts';

/** A corbel's place: where its foot meets the wall, the way along the wall, the way out, how much further than the others it reaches: on a corner it goes slantwise. */
export interface Corbel { at: Vec; along: Vec; out: Vec; further: number }

/** A place so far along an outline, and the way it goes there. */
export function onOutline( { from: a, to: b, about }: Outline, s: number ): { at: Vec; along: Vec } {

	if ( about ) { const w = Math.sign( about.turn ), t = about.from + w * s / about.radius; return { at: [ about.at[ 0 ] + about.radius * Math.cos( t ), a[ 1 ], about.at[ 1 ] + about.radius * Math.sin( t ) ], along: [ - w * Math.sin( t ), 0, w * Math.cos( t ) ] }; }
	const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 2 ] - a[ 2 ] ) / l ];
	return { at: [ a[ 0 ] + d[ 0 ] * s, a[ 1 ], a[ 2 ] + d[ 2 ] * s ], along: d };

}
export const lengthOf = ( { from: a, to: b, about }: Outline ): number => about ? about.radius * Math.abs( about.turn ) : Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] );

/** Corbels along the faces of walls at a height, about so far from one another. `side`: only those of one hand. A side begins and ends with one so far from its corner. */
export function corbelsAt( chain: readonly Stretch[], y: number, { every, side, edge = 0 }: { every: number; side?: Outline[ 'side' ]; edge?: number } ): Corbel[] {

	return outlinesAt( chain, y ).filter( ( o ) => side === undefined || o.side === side ).flatMap( ( o ) => {

		const all = lengthOf( o ), round = o.about && Math.abs( o.about.turn ) > 6.28, room = round ? all : all - 2 * edge, n = Math.max( 1, Math.round( room / every ) );
		return Array.from( { length: round ? n : n + 1 }, ( _, k ): Corbel => { const { at, along } = onOutline( o, ( round ? 0 : edge ) + k * room / n ); return { at, along, out: [ along[ 2 ], 0, - along[ 0 ] ], further: 1 }; } );

	} );

}

/** A wall that stands `out` metres before another on corbels, and the corbels under it: one looks down between the two. `y`: where the wall begins; `under`: how high the corbels are; `arch`: what closes the space between two, a flat stone if not said. The corners stand on a corbel each. */
export function machicolated( chain: readonly Stretch[], y: number, { out, thick, high, every, broad, under, ring = 0.2, arch, hand = 1 }: { out: number; thick: number; high: number; every: number; broad: number; under: number; ring?: number; arch?: ArchShape; hand?: 1 | - 1 } ): { walls: Stretch[]; corbels: Corbel[] } {

	const corbels: Corbel[] = [], walls = shifted( chain.map( ( r ) => ( { ...r, from: [ r.from[ 0 ], r.from[ 1 ] + y, r.from[ 2 ] ], to: [ r.to[ 0 ], r.to[ 1 ] + y, r.to[ 2 ] ] } ) ), out, thick, hand ).map( ( r ): Stretch => {

		const l = longOf( r ), n = Math.max( 1, Math.round( l / every ) ), each = l / n, wide = each - broad, rise = arch ? Math.min( wide / 2, 0.45 * wide ) : 0;
		return { ...r, head: [ [ 0, high ], [ l, high ] ], holes: Array.from( { length: n }, ( _, k ): Hole => ( { at: ( k + 0.5 ) * each, wide, foot: 0, head: 0.02, ring, ...arch ? { rise, arch } : { rests: Math.min( 0.12, 0.4 * broad ) } } ) ) };

	} );
	const n = walls.length, closes = n > 1 && Math.hypot( walls[ n - 1 ].to[ 0 ] - walls[ 0 ].from[ 0 ], walls[ n - 1 ].to[ 2 ] - walls[ 0 ].from[ 2 ] ) < 0.02, back = out - thick / 2;
	walls.forEach( ( r, i ) => {

		const l = longOf( r ), count = r.holes!.length, round = r.about && Math.abs( r.about.turn ) > 6.28, meets = ( a: Stretch, b: Stretch ) => Math.hypot( a.to[ 0 ] - b.from[ 0 ], a.to[ 2 ] - b.from[ 2 ] ) < 0.02, before = i ? meets( walls[ i - 1 ], r ) ? walls[ i - 1 ] : null : closes ? walls[ n - 1 ] : null, ends = i < n - 1 ? ! meets( r, walls[ i + 1 ] ) : ! closes;
		for ( let k = 0; k < count + ( round || ! ends ? 0 : 1 ); k ++ ) {

			// (each stands under its pier; one on a corner looks between the two sides)
			const { at, along } = alongRun( r, k * l / count ), u: Vec = [ along[ 2 ] * hand, 0, - along[ 0 ] * hand ], turned = ! k && before ? alongRun( before, longOf( before ) ).along : along, v: Vec = [ turned[ 2 ] * hand, 0, - turned[ 0 ] * hand ], both = Math.hypot( u[ 0 ] + v[ 0 ], u[ 2 ] + v[ 2 ] ), way: Vec = [ ( u[ 0 ] + v[ 0 ] ) / both, 0, ( u[ 2 ] + v[ 2 ] ) / both ], further = 2 / both;
			corbels.push( { at: [ at[ 0 ] - way[ 0 ] * back * further, at[ 1 ] - under, at[ 2 ] - way[ 2 ] * back * further ], along: [ - way[ 2 ] * hand, 0, way[ 0 ] * hand ], out: way, further } );

		}

	} );
	return { walls, corbels };

}

/** A wall with gaps in its head to look and shoot through, and a slit in every merlon or none, whatever its plan. `high`: over the wall's foot, `sill` the same in a gap. It begins and ends with half a merlon, so that two that meet make a whole one. */
export function crenelled( r: Stretch, { high, sill, merlon, gap, slit }: { high: number; sill: number; merlon: number; gap: number; slit?: { wide: number; foot: number; high: number; splay?: readonly [ number, number ] } } ): Stretch {

	const l = longOf( r ), n = Math.max( 1, Math.round( l / ( merlon + gap ) ) ), each = l / n, wide = each * gap / ( merlon + gap ), holes: Hole[] = [ ...r.holes ?? [] ];
	for ( let k = 0; k < n; k ++ ) { holes.push( { at: ( k + 0.5 ) * each, wide, foot: sill, head: high + 0.5 } ); if ( slit && k ) holes.push( { at: k * each, wide: slit.wide, foot: slit.foot, head: slit.foot + slit.high, ring: 0.2, rests: 0.12, splay: slit.splay } ); }
	return { ...r, head: [ [ 0, high ], [ l, high ] ], holes };

}
