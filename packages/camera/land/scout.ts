// Goes over a land and finds what is worth filming, as a film's scouts do before a shoot.
//
// A sight is told apart by the land's shape alone, so any land has its own: heights that stand out, walls, the
// rims of high ground, valleys between heights, bays and headlands. Each has a body, places on it that a picture
// of it should show, and the way it faces, the side it is best seen from.
import type { Land } from './Land.ts';
import { vec, type Vec3 } from '../Vec.ts';

export type SightKind = 'summit' | 'wall' | 'rim' | 'valley' | 'bay' | 'headland';

export interface Sight {
	kind: SightKind;
	/** its foremost place: a summit's top, a wall's middle, a rim's edge, the floor of a valley, a shore */
	at: Vec3;
	/** how high it stands over what lies round it, and how wide it is (m) */
	height: number;
	width: number;
	/** the way it faces, or a valley goes: the angle of ( sin, cos ) in ( x, z ) */
	facing: number;
	/** places on it that a picture of it shows */
	body: Vec3[];
	/** how much it stands out among its kind, 1 the most */
	worth: number;
}

// the grid it goes over (m), and how far from the land's end it stays
const STEP = 32, RIM = 500;
const GOLDEN = Math.PI * ( 3 - Math.sqrt( 5 ) );

const ways = Array.from( { length: 16 }, ( _, k ) => ( { a: k / 8 * Math.PI, s: Math.sin( k / 8 * Math.PI ), c: Math.cos( k / 8 * Math.PI ) } ) );

/** Places over a disc, evenly, on the ground. */
function strewn( land: Land, x: number, z: number, radius: number, count: number, keep: ( p: Vec3 ) => boolean ): Vec3[] {

	const out: Vec3[] = [];
	for ( let k = 0; k < count; k ++ ) {

		const r = radius * Math.sqrt( ( k + 0.5 ) / count ), a = k * GOLDEN, p = vec( x + r * Math.sin( a ), 0, z + r * Math.cos( a ) );
		p.y = land.ground( p.x, p.z );
		if ( keep( p ) ) out.push( p );

	}
	return out;

}

/** The best of what was found, no two of them nearer than `apart`. */
function best( found: Sight[], apart: number, most: number ): Sight[] {

	const out: Sight[] = [];
	for ( const s of found.sort( ( a, b ) => b.worth - a.worth ) ) {

		if ( out.length >= most ) break;
		if ( out.every( ( o ) => Math.hypot( o.at.x - s.at.x, o.at.z - s.at.z ) > apart ) ) out.push( s );

	}
	const top = out[ 0 ]?.worth ?? 1;
	for ( const s of out ) s.worth /= top;
	return out;

}

export function scout( land: Land, most = 12 ): Sight[] {

	const found: Record<SightKind, Sight[]> = { summit: [], wall: [], rim: [], valley: [], bay: [], headland: [] }, end = land.half - RIM, high = ( x: number, z: number ) => land.ground( x, z );
	for ( let z = - end; z <= end; z += STEP ) for ( let x = - end; x <= end; x += STEP ) {

		const y = high( x, z );
		if ( land.wet( x, z ) ) continue;

		// how it lies 40, 130, 300 and 700 m off, on every side
		const near = ways.map( ( w ) => high( x + w.s * 40, z + w.c * 40 ) ), mid = ways.map( ( w ) => high( x + w.s * 130, z + w.c * 130 ) ), wide = ways.map( ( w ) => high( x + w.s * 300, z + w.c * 300 ) );
		const at = vec( x, y, z );

		if ( near.every( ( v ) => v <= y + 1 ) && mid.every( ( v ) => v < y ) && wide.every( ( v ) => v < y + 2 ) ) {

			const far = ways.map( ( w ) => high( x + w.s * 700, z + w.c * 700 ) ), sorted = [ ...far ].sort( ( a, b ) => a - b ), stands = y - sorted[ 5 ];
			if ( stands > 25 && far.every( ( v ) => v < y + stands * 0.35 ) ) {

				// (it faces where the land falls away most)
				let sx = 0, sz = 0;
				ways.forEach( ( w, k ) => { sx += w.s * ( y - far[ k ] ); sz += w.c * ( y - far[ k ] ); } );
				found.summit.push( { kind: 'summit', at, height: stands, width: 500, facing: Math.atan2( sx, sz ), worth: stands, body: [ at, ...strewn( land, x, z, 260, 14, ( p ) => p.y > y - stands * 0.7 ) ] } );

			}

		}

		// the steepest way down
		let down = 0;
		for ( let k = 1; k < 16; k ++ ) if ( mid[ k ] < mid[ down ] ) down = k;
		const fall = y - mid[ down ], w = ways[ down ], back = high( x - w.s * 130, z - w.c * 130 ), brink = y - near[ down ];
		if ( fall > 70 && Math.abs( back - y ) < fall * 0.25 && brink > 12 ) {

			const lies = high( x + w.s * 420, z + w.c * 420 );
			found.rim.push( { kind: 'rim', at, height: y - lies, width: 300, facing: w.a, worth: ( y - lies ) * ( 1 - Math.abs( back - y ) / fall ), body: [ at ] } );

		}
		const up = high( x - w.s * 90, z - w.c * 90 ), rise = up - high( x + w.s * 90, z + w.c * 90 );
		if ( rise > 110 ) {

			// how much of what lies beside it is as steep, and the same way
			const along: Vec3[] = [];
			let steep = 0;
			for ( let q = - 6; q <= 6; q ++ ) {

				const px = x + w.c * q * 60, pz = z - w.s * q * 60, over = high( px - w.s * 90, pz - w.c * 90 ), under = high( px + w.s * 90, pz + w.c * 90 );
				if ( over - under > 80 ) steep ++;
				along.push( vec( px, over, pz ), vec( px, ( over + under ) / 2, pz ) );

			}
			if ( steep > 6 ) found.wall.push( { kind: 'wall', at, height: rise, width: 720, facing: w.a, worth: rise * steep / 13, body: along } );

		}

		// a floor with heights on both sides, and the way it goes
		let deep = 0, goes = 0;
		for ( let k = 0; k < 8; k ++ ) {

			const a = Math.min( Math.max( mid[ k ], wide[ k ] ), Math.max( mid[ k + 8 ], wide[ k + 8 ] ) ) - y, q = ( k + 4 ) % 8, open = Math.max( Math.abs( mid[ q ] - y ), Math.abs( mid[ q + 8 ] - y ) ), depth = a - 1.5 * open;
			if ( depth > deep ) { deep = depth; goes = q; }

		}
		if ( deep > 45 && near.filter( ( v ) => v >= y - 0.5 ).length > 11 ) {

			// (it goes down its own way)
			const way = wide[ goes ] < wide[ goes + 8 ] ? ways[ goes ] : ways[ goes + 8 ], body = [ - 300, - 150, 0, 150, 300 ].map( ( l ) => vec( x + way.s * l, high( x + way.s * l, z + way.c * l ), z + way.c * l ) );
			found.valley.push( { kind: 'valley', at, height: deep, width: 400, facing: way.a, worth: deep, body } );

		}

		// a shore, and how much of what lies round it is land
		if ( land.sea !== null && y < land.sea + 6 && near.some( ( v ) => v <= land.sea! + 1e-3 ) ) {

			let dry = 0, sx = 0, sz = 0;
			for ( const r of [ 150, 350, 600, 900 ] ) for ( const o of ways ) {

				const wet = high( x + o.s * r, z + o.c * r ) <= land.sea + 1e-3;
				if ( wet ) { sx += o.s; sz += o.c; } else dry ++;

			}
			const share = dry / 64, facing = Math.atan2( sx, sz ), kind = share > 0.56 ? 'bay' : share < 0.36 ? 'headland' : null, body = strewn( land, x, z, kind === 'bay' ? 800 : 350, 40, ( p ) => p.y < land.sea! + 30 && ways.some( ( o ) => land.wet( p.x + o.s * 60, p.z + o.c * 60 ) ) );
			// (and how high it stands over the water)
			let peak = at;
			if ( kind === 'headland' ) for ( const p of strewn( land, x, z, 260, 60, ( p ) => p.y > land.sea! ) ) if ( p.y > peak.y ) peak = p;
			if ( peak.y > y + 20 ) body.push( peak, vec( peak.x, ( peak.y + y ) / 2, peak.z ) );
			if ( kind && body.length > 5 && Math.hypot( sx, sz ) > 10 ) found[ kind ].push( { kind, at, height: Math.max( peak.y - y, 40 ), width: kind === 'bay' ? 1500 : 600, facing, worth: Math.abs( share - 0.46 ) * Math.hypot( sx, sz ), body } );

		}

	}
	return [ ...best( found.summit, 600, most ), ...best( found.wall, 600, most ), ...best( found.rim, 400, most ), ...best( found.valley, 500, most ), ...best( found.bay, 900, most ), ...best( found.headland, 700, most ) ];

}
