// Round members that have grown or run into one another until they are one body: a fig's great roots over a wall, wax,
// what lava leaves.
//
// Each is a line with a radius at every place. The body is the soft sum of all of them ( the logarithm of the sum of
// their exponentials ): where two come near each other the hollow between them fills, and it does not matter which was
// there first. Each has furrows of its own that run along it and pass into the other's where they meet. One net goes
// over it all ( Net.ts ), so no edge shows where one goes into the next.
import { noise3 } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { netOf, trusted } from './Net.ts';
import { type Face, growSolid } from './Solid.ts';

export interface Limb { line: readonly Vec[]; radius: readonly number[] }
interface Piece { limb: number; a: Readonly<Vec>; d: Vec; l2: number; r: number; dr: number; from: number; long: number }

/** Grows one body of some limbs. `fills`: how wide a hollow between two is closed, metres; `furrows`: how deep the furrows along each are, a share of its radius. */
export function growMolten( mesh: GrownMesh, n: Face, limbs: readonly Limb[], seed: number, { fills = 0.06, furrows = 0.12 }: { fills?: number; furrows?: number } = {} ): void {

	const near = 1.7 * trusted( n.fine ) + 3 * fills, CELL = 0.5, cells = new Map<string, Piece[]>(), low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ];
	limbs.forEach( ( { line, radius }, limb ) => {

		let from = 0;
		for ( let i = 1; i < line.length; i ++ ) {

			const a = line[ i - 1 ], b = line[ i ], d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], long = Math.hypot( ...d ), r = Math.max( radius[ i - 1 ], radius[ i ] ), piece: Piece = { limb, a, d, l2: long * long || 1, r: radius[ i - 1 ], dr: radius[ i ] - radius[ i - 1 ], from, long };
			from += long;
			const lo = a.map( ( v, e ) => Math.min( v, b[ e ] ) - r - fills ), hi = a.map( ( v, e ) => Math.max( v, b[ e ] ) + r + fills );
			for ( let e = 0; e < 3; e ++ ) { low[ e ] = Math.min( low[ e ], lo[ e ] ); high[ e ] = Math.max( high[ e ], hi[ e ] ); }
			const [ x0, y0, z0, x1, y1, z1 ] = [ ...lo.map( ( v ) => Math.floor( ( v - near ) / CELL ) ), ...hi.map( ( v ) => Math.floor( ( v + near ) / CELL ) ) ];
			for ( let x = x0; x <= x1; x ++ ) for ( let y = y0; y <= y1; y ++ ) for ( let z = z0; z <= z1; z ++ ) { const key = `${ x } ${ y } ${ z }`, has = cells.get( key ); if ( has ) has.push( piece ); else cells.set( key, [ piece ] ); }

		}

	} );
	// ( what a point is to each limb: how far outside it, and where on it; found again for every point )
	const away = new Float64Array( limbs.length ).fill( Infinity ), rough = new Float64Array( limbs.length ), found: number[] = [];
	let last = '', here: readonly Piece[] | undefined;
	const body = ( x: number, y: number, z: number ): number => {

		const key = `${ Math.floor( x / CELL ) } ${ Math.floor( y / CELL ) } ${ Math.floor( z / CELL ) }`;
		if ( key !== last ) { last = key; here = cells.get( key ); }
		if ( ! here ) return near;
		found.length = 0;
		for ( const { limb, a, d, l2, r, dr, from, long } of here ) {

			const px = x - a[ 0 ], py = y - a[ 1 ], pz = z - a[ 2 ], t = Math.max( 0, Math.min( 1, ( px * d[ 0 ] + py * d[ 1 ] + pz * d[ 2 ] ) / l2 ) ), qx = px - t * d[ 0 ], qy = py - t * d[ 1 ], qz = pz - t * d[ 2 ], R = r + t * dr, off = Math.hypot( qx, qy, qz ) - R;
			if ( off >= away[ limb ] ) continue;
			if ( away[ limb ] === Infinity ) found.push( limb );
			away[ limb ] = off;
			const s = from + t * long, u = ( qx + 0.6 * qy ) / R, v = ( qz - 0.7 * qy ) / R;
			rough[ limb ] = off > near / 2 ? 0 : R * ( noise3( 1.3 * u + 7.1 * limb + seed % 89, 1.3 * v, s / ( 6 * R ) ) + 0.55 * noise3( 3.4 * u, 3.4 * v + 3.3 * limb, s / ( 3.4 * R ) ) + 0.2 * noise3( 1.1 * u, 1.1 * v, s / 0.09 ) );

		}
		if ( ! found.length ) return near;
		let least = Infinity, sum = 0, bark = 0;
		for ( const q of found ) least = Math.min( least, away[ q ] );
		for ( const q of found ) { const w = Math.exp( ( least - away[ q ] ) / fills ); sum += w; bark += w * rough[ q ]; away[ q ] = Infinity; }
		return Math.min( near, least - fills * Math.log( sum ) - furrows * bark / sum );

	};
	const net = netOf( body, low, high, n.fine );
	growSolid( mesh, n, { net, half: high.map( ( v, e ) => ( v - low[ e ] ) / 2 ) as Vec, at: ( x, y, z, look, to ) => { to[ 0 ] = x; to[ 1 ] = y; to[ 2 ] = z; to[ 3 ] = look[ 0 ]; to[ 4 ] = look[ 1 ]; to[ 5 ] = look[ 2 ]; to[ 6 ] = 0; to[ 7 ] = 0; } }, seed );

}
