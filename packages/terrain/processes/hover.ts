// Hovering: mountains that nothing carries.
//
// Each hangs where it is, level ground with a crag on it above and roots of rock below, and is worked out only where
// somebody looks: it is no part of the chart, and neither water nor what falls knows of it. Where a peak reaches up
// under one, that keeps clear of it.
import type { Process, Setting } from '../kernel/types.ts';
import { clamp, hash, layered, mix, noise3 } from '../kernel/maths.ts';
import { weigh, type Sketch } from '../kernel/sketch.ts';
import { mostOf, slabAt, type Joints } from './split.ts';

export interface HoverNumbers {
	groups: {
		where: Sketch;
		/** about one to a square so wide, metres, in so great a share of the squares */
		apart: number;
		share: number;
		/** half their width, and how high their level ground lies, metres */
		wide: [ number, number ];
		high: [ number, number ];
	}[];
	/** the joints its rock has come away along, as in split.ts */
	joints?: Joints;
}

/** `y` is where its level ground lies, `tall` how high its crag stands on that and `deep` how far it reaches down; the crag's middle is off by `cx` and `cz`, as shares of its width */
interface Rock { x: number; y: number; z: number; wide: number; long: number; ax: number; az: number; tall: number; deep: number; cx: number; cz: number; own: number }

/** the side of the squares in which it is kept what is near, metres */
const STRETCH = 512;
/** how far its outline wanders, as a share of its width; how thick it is at its edge, as a share of its depth; and what has the peak under it clear, metres */
const ROUGH = 0.42, EDGE = 0.2, CLEAR = 150;
/** nobody looking from closer than this sees it as smooth, metres */
const CLOSE = 5;

export function hover( { groups, joints }: HoverNumbers ): Process {

	const most = joints ? mostOf( joints ) : 0, stretches = new Map<number, Rock[]>(), reach = ( r: Rock ): number => r.wide * r.long * ( 1 + ROUGH );
	const rockIn = ( set: Setting, q: number, i: number, j: number ): Rock | null => {

		const { where, apart, share, wide, high } = groups[ q ], { seed } = set, lot = ( k: number ): number => hash( i, j, 160 + 20 * q + k, seed ), x = ( i + 0.1 + 0.8 * lot( 0 ) ) * apart, z = ( j + 0.1 + 0.8 * lot( 1 ) ) * apart;
		if ( lot( 2 ) >= share * weigh( where, x, z, seed ) ) return null;
		let ax = 2 * lot( 3 ) - 1, az = 2 * lot( 4 ) - 1;
		const l = Math.max( 0.05, Math.sqrt( ax * ax + az * az ) ), own = mix( ...wide, lot( 5 ) * lot( 6 ) ), deep = own * mix( 0.9, 1.9, lot( 7 ) );
		ax /= l; az /= l;
		// ( the highest of what stands under it )
		let under = 0;
		for ( let d = 0; d < 25; d ++ ) under = Math.max( under, set.rock.firm?.( x + ( d % 5 - 2 ) * own, z + ( Math.floor( d / 5 ) - 2 ) * own, 0, Infinity ) ?? 0 );
		return { x, z, y: Math.max( mix( ...high, lot( 8 ) ), under + deep + CLEAR ), wide: own, long: mix( 1, 1.7, lot( 9 ) ), ax, az, tall: own * mix( 0.3, 1.7, lot( 10 ) * lot( 11 ) ), deep, cx: 0.7 * lot( 12 ) - 0.35, cz: 0.7 * lot( 13 ) - 0.35, own: seed + 1000 * q + 17 * i + 31 * j };

	};
	const inStretch = ( set: Setting, i: number, j: number ): Rock[] => {

		const key = ( i + 32768 ) * 65536 + j + 32768;
		let all = stretches.get( key );
		if ( all ) return all;
		stretches.set( key, all = [] );
		const x = ( i + 0.5 ) * STRETCH, z = ( j + 0.5 ) * STRETCH;
		for ( let q = 0; q < groups.length; q ++ ) {

			const { apart, wide } = groups[ q ], far = wide[ 1 ] * 1.7 * ( 1 + ROUGH ) + 0.5 * STRETCH;
			for ( let v = Math.floor( ( z - far ) / apart ); v <= Math.floor( ( z + far ) / apart ); v ++ ) for ( let u = Math.floor( ( x - far ) / apart ); u <= Math.floor( ( x + far ) / apart ); u ++ ) {

				const r = rockIn( set, q, u, v );
				if ( r && Math.max( Math.abs( r.x - x ), Math.abs( r.z - z ) ) < reach( r ) + 0.5 * STRETCH + 80 ) all.push( r );

			}

		}
		return all;

	};
	let of: Setting | null = null, atI = NaN, atJ = NaN, near: Rock[] = [];
	const look = ( set: Setting, x: number, z: number ): void => {

		const i = Math.floor( x / STRETCH ), j = Math.floor( z / STRETCH );
		if ( i === atI && j === atJ && of?.seed === set.seed ) return;
		if ( of && of.seed !== set.seed ) stretches.clear();
		of = set; atI = i; atJ = j;
		near = inStretch( set, i, j );

	};
	/** signed distance to one, never more than the true one */
	const away = ( r: Rock, x: number, y: number, z: number ): number => {

		const wander = 1.5 * ROUGH * r.wide, dx = x - r.x + wander * layered( x, z, 0.9 * r.wide, 4, r.own ), dz = z - r.z + wander * layered( x, z, 0.9 * r.wide, 4, r.own + 1 );
		const u = ( dx * r.ax + dz * r.az ) / r.long / r.wide, v = ( dz * r.ax - dx * r.az ) / r.wide, out = Math.sqrt( u * u + v * v ), side = 0.6 * ( out - 1 ) * r.wide;
		if ( side > 0.5 * r.wide ) return side;
		const inner = Math.max( 0, 1 - out ), cu = u - r.cx, cv = v - r.cz, crag = Math.max( 0, 1 - Math.sqrt( cu * cu + cv * cv ) / 0.62 );
		// its crag has edges, and roots hang down each by itself, the longest from its middle
		const ridges = 1 - Math.abs( layered( x, z, 0.35 * r.wide, 3, r.own + 2 ) ) * 1.6, top = r.y + r.tall * crag * Math.sqrt( crag ) * ( 0.45 + 0.75 * ridges ) + 0.05 * r.wide * layered( x, z, 0.5 * r.wide, 3, r.own + 3 );
		const roots = clamp( 0.62 + 0.75 * layered( x, z, 0.42 * r.wide, 3, r.own + 4 ) + 0.25 * layered( x, z, 0.12 * r.wide, 2, r.own + 5 ), 0.12, 1.3 ), end = r.y - r.deep * ( EDGE + ( 1 - EDGE ) * inner * ( 1.9 - 0.9 * inner ) * roots );
		return Math.max( side, 0.6 * ( y - top ), 0.35 * ( end - y ) );

	};
	return {
		name: 'hover',
		fills( g, x, y, z, width ) {

			look( g.set, x, z );
			let best = Infinity;
			for ( const r of near ) {

				if ( r.wide < 2 * width ) continue;
				let d = away( r, x, y, z );
				// ( its sides stand back as a wall does: there it is as it is so far out from its middle )
				if ( joints && d < 0 ) {

					const dx = x - r.x, dz = z - r.z, l = Math.max( 1, Math.sqrt( dx * dx + dz * dz ) ), outer = ( by: number ): number => away( r, x + dx / l * by, y, z + dz / l * by ), least = Math.max( d, outer( 0.5 * most ), outer( most ) );
					d = least < 0 ? least : clamp( Math.max( d, outer( slabAt( joints, g.set.seed, x, y, z, width ) ) ), - 3 * width, 3 * width );

				}
				best = Math.min( best, d );

			}
			// ( beds that step back and what has dropped out between them, as on any other face )
			if ( width < CLOSE && Math.abs( best ) < 6 ) best += 0.8 * ( 0.5 - g.set.rock.hardness( g.set.rock.bed( x, y, z ) ) ) + 0.7 * noise3( x / 6.1, y / 9.7, z / 6.1, g.set.seed + 9 ) + ( width < 2 ? 0.35 * noise3( x / 2.3, y / 1.7, z / 2.3, g.set.seed + 5 ) : 0 );
			return best;

		},
		spans( g, x, z, from, out ) {

			look( g.set, x, z );
			for ( const r of near ) {

				const dx = x - r.x, dz = z - r.z, far = reach( r ) + 0.7 * r.wide + from;
				if ( dx * dx + dz * dz > far * far ) continue;
				out[ 0 ] = Math.min( out[ 0 ], r.y - 1.4 * r.deep - 10 );
				out[ 1 ] = Math.max( out[ 1 ], r.y + 1.3 * r.tall + 0.06 * r.wide + 10 );

			}

		},
	};

}
