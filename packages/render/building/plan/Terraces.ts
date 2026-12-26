// The raised ground a building stands on, in as many steps as it is told, with stairs up its sides and a rail
// round every edge that breaks off where a stair comes up and goes down beside it.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Corner } from './Roof.ts';
import type { Skeleton } from './Skeleton.ts';

/** A ring of corners with its sides moved out by so much, or in where that is less than 0. */
export function widened( corners: readonly Corner[], by: number ): Corner[] {

	const n = corners.length, outward = corners.map( ( [ x, z ], i ) => { const [ u, v ] = corners[ ( i + 1 ) % n ], l = Math.hypot( u - x, v - z ); return [ - ( v - z ) / l, ( u - x ) / l ] as const; } );
	return corners.map( ( [ x, z ], i ): Corner => { const [ a, b ] = outward[ ( i + n - 1 ) % n ], [ c, d ] = outward[ i ], k = by / ( 1 + a * c + b * d ); return [ x + ( a + c ) * k, z + ( b + d ) * k ]; } );

}

/** One of the steps of a terrace: how high it is and how far its edge lies out of the next one's, the topmost's out of the outline. */
export interface Tier { high: number; out: number }
/** A stair up a side: where its middle lies along that side of the outline, from the side's first corner; how wide it is, how high and how deep a step is. Up a round terrace it may be wider than the side. */
export interface Ascent { side: number; at: number; wide: number; rise?: number; tread?: number }

/** `tiers`: from the lowest up; `rail`: how high it is; `moulded`: its faces swell and draw in as those of a throne; `inset`: how far the rail stands in from the edge, `beside`: how far out of the stair's side. */
export function terraced( corners: readonly Corner[], tiers: readonly Tier[], { from = 0, moulded = false, rail = 0, stairs = [], inset = 0.13, beside = 0.13 }: { from?: number; moulded?: boolean; rail?: number; stairs?: readonly Ascent[]; inset?: number; beside?: number } = {} ): Pick<Skeleton, 'grounds' | 'steps' | 'rails'> {

	const out: Pick<Skeleton, 'grounds' | 'steps' | 'rails'> = { grounds: [], steps: [], rails: [] }, n = corners.length;
	let foot = from;
	tiers.forEach( ( { high }, k ) => {

		const far = tiers.slice( k ).reduce( ( t, q ) => t + q.out, 0 ), ring = widened( corners, far ), top = foot + high, edge = widened( corners, far - inset );
		out.grounds.push( { corners: ring, foot, high, moulded } );
		const gaps = stairs.map( ( { side, at, wide, rise = 0.15, tread = 0.32 } ) => {

			const [ x, z ] = corners[ side ], [ u, v ] = corners[ ( side + 1 ) % n ], l = Math.hypot( u - x, v - z ), d: Vec = [ ( u - x ) / l, 0, ( v - z ) / l ], away: Vec = [ - d[ 2 ], 0, d[ 0 ] ], count = Math.max( 1, Math.round( high / rise ) ), run = count * tread - 0.06;
			const place = ( a: number, o: number, y: number ): Vec => [ x + d[ 0 ] * a + away[ 0 ] * o, y, z + d[ 2 ] * a + away[ 2 ] * o ], half = wide / 2 + beside;
			// (the sides turn away beside a stair that is wider than one of them: it goes in as far as its corners need)
			const past = [ - 1, 1 ].map( ( e ) => {

				const along = ( [ a, b ]: Corner ) => ( a - x ) * d[ 0 ] + ( b - z ) * d[ 2 ], to = at + e * half;
				let i = side;
				for ( let j = 0; j < n / 4 && e * ( along( edge[ ( i + ( e > 0 ? 1 : 0 ) + n ) % n ] ) - to ) < 0; j ++ ) i += e;
				const p = edge[ ( i + n ) % n ], q = edge[ ( i + 1 + n ) % n ], f = ( to - along( p ) ) / ( along( q ) - along( p ) );
				return { side: i, at: [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * f, top, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * f ] as Vec };

			} ), back = Math.max( 0, ...past.map( ( p ) => far - inset - ( p.at[ 0 ] - x ) * away[ 0 ] - ( p.at[ 2 ] - z ) * away[ 2 ] ) );
			out.steps.push( { at: place( at, far - back, top ), out: away, wide, high, count, tread } );
			return { from: past[ 0 ].side, to: past[ 1 ].side, at, ends: past.map( ( p, i ) => [ p.at, place( at + ( i ? half : - half ), far - back + run - inset, foot ) ] ) };

		} ).sort( ( p, q ) => p.from - q.from || p.at - q.at );
		if ( rail ) {

			const round = edge.map( ( [ x, z ] ): Vec => [ x, top, z ] );
			if ( ! gaps.length ) out.rails.push( { as: 'rail', of: 'terrace', line: [ ...round, round[ 0 ] ], high: rail } );
			gaps.forEach( ( gap, i ) => {

				const next = gaps[ ( i + 1 ) % gaps.length ], turns = next.from - gap.to + ( i === gaps.length - 1 ? n : 0 ), line = Array.from( { length: turns }, ( _, j ) => round[ ( gap.to + 1 + j + n ) % n ] );
				out.rails.push( { as: 'rail', of: 'terrace', line: [ gap.ends[ 1 ][ 1 ], gap.ends[ 1 ][ 0 ], ...line, next.ends[ 0 ][ 0 ], next.ends[ 0 ][ 1 ] ], high: rail } );

			} );

		}
		foot = top;

	} );
	return out;

}
