// The walls of the first builders that are neither laid in courses nor made of clay: round staves side by side,
// mats tied to a frame, sheets of bark under poles, and shells stood on edge in mud, row on row. They follow the
// lines of any other wall, open where it opens and end where its head is.
import { type Carved, type Mat, type Structure, type MadeVec as Vec, weaveMat } from '../../../../packages/render/making.ts';
import { type Wall, headAt, straightened } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { Y, carved, from, headOf, jog } from '../Laying.ts';
import { type BarkRoof, barked } from './Covers.ts';
import { type Found, foundLaid } from './Found.ts';
import { type Stick, type Wood, stuck } from './Sticks.ts';

/** Staves that stand, as thin as reeds or as thick as an arm: `apart`, from one to the next, a share of their thickness; `differ`: how unlike in height; `rails`: poles across them, at these shares of the wall's height, behind them and before them if `both`; every so manyth stave is tied to them. */
export interface Staved { as: 'staves'; wood: Wood; r: readonly [ number, number ]; apart: number; differ: number; sunk?: number; leans?: number; rails?: { wood: Wood; r: number; at: readonly number[]; both?: boolean; tied: number } }
/** Mats on a frame of poles: how broad one is; `rolled`: the share of them drawn up under the head. */
export interface Matted { as: 'mats'; mat: Mat; wide: number; wood: Wood; r: number; rails: readonly number[]; rolled?: number }
/** Sheets of bark with poles outside them, upright and across. */
export interface BarkWall extends Pick<BarkRoof, 'look' | 'sheet' | 'shows' | 'lap' | 'thick'> { as: 'bark'; wood: Wood; r: number; posts: number; every: number }
/** Shells in rows, each on its edge with its tail outward and down, in a wall of mud that is laid by its own list. `foot`: the wall has none so far up. */
export interface Shelled { as: 'shells'; looks: readonly Carved[]; row: number; apart: number; out: number; leans: number; foot: number; both?: boolean }
export type TribeWall = Staved | Matted | BarkWall | Shelled | Found;

const step = ( v: number, by: number ) => Math.round( v / by ) * by, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
/** A wall as straight pieces, each with the way along it. */
export function flatOf( w: Wall, most = 1 ): Array<Wall & { long: number; along: Vec }> {

	const all = w.about ? straightened( w, most, most ).map( ( q ) => ( { ...w, ...q, about: undefined, posts: undefined } as Wall ) ) : [ w ];
	return all.map( ( q ) => { const d = [ q.to[ 0 ] - q.from[ 0 ], q.to[ 2 ] - q.from[ 2 ] ], long = Math.hypot( d[ 0 ], d[ 1 ] ), along: Vec = [ d[ 0 ] / long, 0, d[ 1 ] / long ]; return { ...q, long, along, out: w.about ? [ - along[ 2 ], 0, along[ 0 ] ] as Vec : q.out }; } );

}
export type Flat = ReturnType<typeof flatOf>[ number ];
const placeOn = ( w: Flat ) => ( x: number, y: number, o = 0 ): Vec => from( from( w.from, w.along, x ), Y, y, w.out, o );
const holesAt = ( w: Flat, x: number, more = 0 ) => ( w.holes ?? [] ).filter( ( h ) => Math.abs( x - h.at ) < h.wide / 2 + more );
/** From where to where there is wall at a height. */
function runsAt( w: Flat, y: number, more = 0 ): Array<readonly [ number, number ]> {

	let a = Infinity, b = - Infinity;
	for ( let x = 0; x <= w.long + 1e-6; x += Math.min( 0.05, w.long / 8 ) ) if ( headAt( w.head, x ) >= y ) { a = Math.min( a, x ); b = x; }
	let out: Array<readonly [ number, number ]> = b - a > 0.2 ? [ [ a, b ] ] : [];
	for ( const h of w.holes ?? [] ) if ( y > h.foot - 0.05 && y < headOf( h ) + 0.05 ) out = out.flatMap( ( [ p, q ] ) => { const u = h.at - h.wide / 2 - more, v = h.at + h.wide / 2 + more; return u >= q || v <= p ? [ [ p, q ] as const ] : [ ...u > p + 0.15 ? [ [ p, u ] as const ] : [], ...v < q - 0.15 ? [ [ v, q ] as const ] : [] ]; } );
	return out;

}
const topOf = ( w: Flat ) => Math.max( ...w.head.map( ( h ) => h[ 1 ] ) );

function staved( s: Structure, name: string, w: Flat, { wood, r: [ lo, hi ], apart, differ, sunk = 0.3, leans = 0.02, rails }: Staved ): Stick[] {

	const sticks: Stick[] = [], mean = ( lo + hi ) / 2, n = Math.max( 1, Math.round( w.long / ( 2 * mean * apart ) ) ), at = placeOn( w ), low = w.from[ 1 ] < 0.05 ? - sunk : - 0.02, top = topOf( w );
	for ( let k = 0; k < n; k ++ ) {

		const x = ( k + 0.5 ) * w.long / n, r = lo + ( hi - lo ) * s.rng(), high = headAt( w.head, x ) + differ * ( 0.6 * jog( s, 1 ) + 0.7 * noise3( x * 0.9, w.from[ 0 ], w.from[ 2 ] ) ), gone = holesAt( w, x, 0.6 * r ), dx = jog( s, leans ), o = jog( s, 0.25 * r );
		let parts: Array<readonly [ number, number ]> = [ [ low, high ] ];
		for ( const h of gone ) parts = parts.flatMap( ( [ a, b ] ) => [ ...h.foot > a + 0.12 ? [ [ a, Math.min( b, h.foot ) ] as const ] : [], ...headOf( h ) < b - 0.12 ? [ [ Math.max( a, headOf( h ) ), b ] as const ] : [] ] );
		for ( const [ a, b ] of parts ) if ( b - a > 0.12 ) { const stick = stuck( s, name, wood, [ at( x - dx * 0.3, a, o ), at( x + dx, b, o ) ], r, { variants: 4, held: 1, round: 0.2 } ); if ( rails && k % rails.tied === 0 ) sticks.push( stick ); }

	}
	for ( const t of rails?.at ?? [] ) for ( const e of rails!.both ? [ - 1, 1 ] : [ - 1 ] ) for ( const [ a, b ] of runsAt( w, t * top, 0.02 ) ) sticks.push( stuck( s, 'rail', rails!.wood, [ at( a - 0.06, t * top + jog( s, 0.03 ), e * ( mean + rails!.r ) ), at( b + 0.06, t * top + jog( s, 0.03 ), e * ( mean + rails!.r ) ) ], rails!.r, { round: 0.2, straight: 0.5 } ) );
	return sticks;

}

function matted( s: Structure, name: string, w: Flat, { mat, wide, wood, r, rails, rolled = 0 }: Matted ): Stick[] {

	const sticks: Stick[] = [], at = placeOn( w ), top = topOf( w ), k = s.bearing.coarse ?? 1, seen: Mat = k > 1.5 ? { ...mat, rows: Math.max( 1, Math.round( mat.rows / k ) ), columns: Math.max( 2, Math.round( mat.columns / k ) ), wide: mat.wide * Math.max( 1, Math.min( 1.8, k / 3 ) ) } : mat;
	const stops = [ 0, ...( w.holes ?? [] ).flatMap( ( h ) => [ h.at - h.wide / 2, h.at + h.wide / 2 ] ), w.long ];
	for ( let i = 0; i < stops.length; i += 2 ) {

		const a = stops[ i ], b = stops[ i + 1 ], n = Math.max( 1, Math.round( ( b - a ) / wide ) ), each = ( b - a ) / n;
		if ( b - a < 0.15 ) continue;
		for ( let j = 0; j <= n; j ++ ) { const x = a + j * each; sticks.push( stuck( s, 'mat pole', wood, [ at( x, w.from[ 1 ] < 0.05 ? - 0.2 : - 0.04 ), at( x + jog( s, 0.01 ), headAt( w.head, Math.max( 0.01, Math.min( w.long - 0.01, x ) ) ) ) ], r, { round: 0.1, straight: 0.5 } ) ); }
		for ( let j = 0; j < n; j ++ ) {

			// ( under a slope its rows spread toward the higher side, as those of a mat pulled at one corner do )
			const x = a + ( j + 0.5 ) * each, broad = tidy( step( each + 0.1, 0.05 ) ), heads = Array.from( { length: 7 }, ( _, k ) => Math.max( 0.06, headAt( w.head, Math.max( 0.01, Math.min( w.long - 0.01, x + ( k / 6 - 0.5 ) * broad ) ) ) - 0.03 ) ), high = tidy( step( Math.max( ...heads ), 0.05 ) ), level = Math.max( ...heads ) - Math.min( ...heads ) < 0.06, up = level && s.rng() < rolled, out = r + 0.012 + ( j % 2 ? 0.012 : 0 ), share = ( u: number ) => { const q = Math.max( 0, Math.min( 5.999, ( u / broad + 0.5 ) * 6 ) ), k = Math.floor( q ); return ( heads[ k ] + ( heads[ k + 1 ] - heads[ k ] ) * ( q - k ) ) / high; };
			if ( high < 0.2 ) continue;
			// ( one drawn up is a roll that hangs from the head )
			const kind = s.kind( name, level ? [ broad, high, up ? 1 : 0 ] : [ broad, high, ...heads.map( ( h ) => tidy( step( h, 0.02 ) ) ) ], level ? 3 : 1, ( mesh, seed ) => weaveMat( mesh, { ...seen, width: broad, height: high }, seed, up ? ( u, z, y ) => { const l = high / 2 - z, free = 0.16, turn = Math.max( 0, l - free ) / 0.075, q = 0.075 - 0.0045 * turn / Math.PI; return l < free ? [ u, y, - z ] : [ u, 0.075 - q * Math.cos( turn ) + y, - high / 2 + free + q * Math.sin( turn ) ]; } : level ? ( u, z, y ) => [ u, y, - z ] : ( u, z, y ) => [ u, y, high / 2 - ( z + high / 2 ) * share( u ) ] ), { ...seen, long: [ broad, high ] } );
			s.place( kind, at( x, high / 2 + 0.02, out ), w.along.map( ( v ) => v ) as Vec, w.out, { older: jog( s, 0.12 ) } );

		}

	}
	for ( const t of rails ) for ( const [ a, b ] of runsAt( w, t * top ) ) sticks.push( stuck( s, 'rail', wood, [ at( a - 0.04, t * top, - 1.9 * r ), at( b + 0.04, t * top, - 1.9 * r ) ], 0.9 * r, { round: 0.2, straight: 0.5 } ) );
	return sticks;

}

function barkWall( s: Structure, name: string, w: Flat, kit: BarkWall ): Stick[] {

	const sticks: Stick[] = [], at = placeOn( w ), top = topOf( w ), { wood, r, posts, every, thick } = kit, out = 5.8 * thick, open = ( a: number, b: number ) => ( w.holes ?? [] ).some( ( h ) => Math.abs( a - h.at ) < h.wide / 2 - 0.05 && b > h.foot && b < headOf( h ) );
	// ( cut along the slope it ends under )
	barked( s, name, kit, [ 0, w.long, top ], ( a, b, off ) => at( a, Math.min( b, headAt( w.head, Math.max( 0, Math.min( w.long, a ) ) ) + 0.03 ), off ), ( a, b ) => open( a, b ) || b > headAt( w.head, Math.max( 0, Math.min( w.long, a ) ) ) + 0.35 );
	const n = Math.max( 1, Math.round( w.long / posts ) );
	for ( let k = 0; k <= n; k ++ ) { const x = Math.max( r, Math.min( w.long - r, k * w.long / n + jog( s, 0.04 ) ) ), high = headAt( w.head, x ); if ( ! holesAt( w, x ).length && high > 0.3 ) sticks.push( stuck( s, 'outer pole', wood, [ at( x, w.from[ 1 ] < 0.05 ? - 0.25 : 0, out + 3 * r ), at( x + jog( s, 0.03 ), high + 0.12 * s.rng(), out + 3 * r ) ], r, { round: 0.2 } ) ); }
	for ( let j = 0, rows = Math.max( 1, Math.round( top / every ) ); j < rows; j ++ ) { const y = ( j + 0.45 ) * top / rows; for ( const [ a, b ] of runsAt( w, y ) ) sticks.push( stuck( s, 'outer pole', wood, [ at( a - 0.1, y + jog( s, 0.04 ), out + r ), at( b + 0.1, y + jog( s, 0.04 ), out + r ) ], r, { round: 0.2 } ) ); }
	return sticks;

}

function shelled( s: Structure, name: string, w: Flat, { looks, row, apart, out, leans, foot, both }: Shelled ): void {

	const at = placeOn( w ), top = topOf( w ), n = Math.floor( ( top - foot ) / row ), c = Math.cos( leans ), d = Math.sin( leans ), own = s.rng() * 90;
	for ( let j = 0; j < n; j ++ ) for ( const [ a, b ] of runsAt( w, foot + ( j + 0.6 ) * row, 0.03 ) ) for ( const e of both ? [ 1, - 1 ] : [ 1 ] ) {

		const count = Math.floor( ( b - a - 0.04 ) / apart );
		for ( let i = 0; i < count; i ++ ) {

			// ( a shell points out and down; it stands on edge and leans a little toward its neighbour )
			const x = a + 0.02 + ( i + ( j % 2 ? 0.75 : 0.25 ) ) * ( b - a - 0.04 ) / count + jog( s, 0.2 * apart ), y = foot + ( j + 0.5 ) * row + 0.35 * row * noise3( x * 1.1, j * 0.35, own ) + jog( s, 0.12 * row ), roll = 0.22 + jog( s, 0.3 ), turn = jog( s, 0.2 ), side = w.along, o: Vec = [ w.out[ 0 ] * e, 0, w.out[ 2 ] * e ], look = looks[ Math.floor( s.rng() * looks.length ) ];
			s.place( carved( s, name, look, 3 ), at( x, y, e * ( w.thick / 2 + out * ( 0.7 + 0.5 * s.rng() ) ) ), from( from( [ 0, 0, 0 ], o, c, Y, - d ), side, turn ), from( from( [ 0, 0, 0 ], side, 1 ), Y, roll ), { size: 0.8 + 0.4 * s.rng(), older: jog( s, 0.3 ) } );

		}

	}

}

/** Puts up such walls; gives their wood, for whoever ties it. */
export function walled( s: Structure, name: string, kit: TribeWall, all: readonly Wall[] ): Stick[] {

	if ( kit.as === 'found' ) { foundLaid( s, name, kit, all.flatMap( ( w ) => flatOf( w, 0.9 ) ).filter( ( w ) => w.long > 0.05 ) ); return []; }
	return all.flatMap( ( whole ) => flatOf( whole, kit.as === 'bark' ? 1.4 : 0.9 ).flatMap( ( w ): Stick[] => {

		if ( w.long < 0.05 ) return [];
		if ( kit.as === 'staves' ) return staved( s, name, w, kit );
		if ( kit.as === 'mats' ) return matted( s, name, w, kit );
		if ( kit.as === 'bark' ) return barkWall( s, name, w, kit );
		shelled( s, name, w, kit );
		return [];

	} ) );

}
