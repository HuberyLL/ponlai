// Walls and fences of wood as it was cut, with nothing squared: whole logs one on the other that pass one
// another at the corners, trunks side by side in the ground, rods woven round stakes with or without clay on
// them, poles laid slanting between pairs of stakes.
//
// They follow the same lines as any other wall of a skeleton, open where it opens and end where its head is, so
// a list may take them wherever it might have said brick.
import { type MasonryBlock as Block, type Bundle, type Cane, type Carved, type PlasterCoat as Coat, type Lashing, type Log, type Point, type Structure, type MadeVec as Vec, evenLog, growBundle, growCoat, growLog, tieCrossing } from '../../../packages/render/making.ts';
import { type Bar, type Post, type Rail, type Wall, headAt, straightened } from '../../../packages/render/building.ts';
import { noise3 } from '../../../packages/render/data.ts';
import { type Plane, Y, block, carved, from, headOf, jog, seenBy, woven } from './Laying.ts';

/** Logs that lie: how much of its thickness each is higher than the last, how far they go on past the corner; what is in the joints: a strip of clay or moss, and tufts that hang out of it. `up`: how a joint's strip stands, half its height and how far out of the wall's middle its face is, metres. */
export interface Logged { as: 'logs'; log: Log; lies: number; past: number; joint?: { of: Omit<Carved, 'form'>; half: number; out: number }; tuft?: { of: Bundle; apart: number } }
/** Trunks that stand: how far apart they are, a share of their thickness, how unlike in height, metres; the poles that hold them together behind. */
export interface Paled { as: 'pales'; pale: Log; apart: number; differ: number; rail?: { of: Log; at: readonly number[]; /** what binds every other trunk to it */ tied?: Lashing } }
/** Rods woven round stakes between posts no further apart than `every`: how far the posts go on over the wall's head; what is laid on them, on both sides or in front alone, and how much of that has come off, 0 to 1. */
export interface Hurdled { as: 'hurdles'; post: Log; every: number; over: number; woven: { of: Cane; apart: number; stake: number; rod: readonly [ number, number ] }; daub?: { of: Coat; within: Block; bare: number; both?: boolean } }
export type RoundWall = Logged | Paled | Hurdled;
/** Poles on stakes: how far apart these are, how many poles there are to one field and how thick, how far each climbs, radians; two stakes stand together where the poles lie between them. */
export interface PoleRail { as: 'poles'; stake: Log; pole: Log; every: number; poles: number; climbs: number; pairs?: boolean }

const step = ( v: number, by: number ) => Math.round( v / by ) * by, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000, near = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 2 ] - b[ 2 ] ) < 0.03, mean = ( log: Log ) => ( log.radius[ 0 ] + log.radius[ 1 ] ) / 2;
const flatWalls = ( walls: readonly Wall[], most: number ): Wall[] => walls.flatMap( ( w ) => w.about ? straightened( w, most, most ).map( ( q ) => ( { ...w, ...q, about: undefined, posts: undefined } as Wall ) ) : [ w ] );
const wayOf = ( { from: a, to: b }: Pick<Wall, 'from' | 'to'> ): { long: number; along: Vec } => { const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ); return { long, along: [ ( b[ 0 ] - a[ 0 ] ) / long, 0, ( b[ 2 ] - a[ 2 ] ) / long ] }; };

/** A stem of the kind `n` from its foot at one place to its top at another, as thick as `r` says if it does. Its length is rounded and the rest shared between its ends. */
export function stem( s: Structure, name: string, n: Log, a: Vec, b: Vec, { r, variants = 3, up = Y, older = jog( s, 0.12 ), round = 0.1, held = 0.5 }: { r?: number; variants?: number; up?: Vec; older?: number; round?: number; /** which of its ends is just where it was asked for: 0 its foot, 1 its top */ held?: number } = {} ): void {

	const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d ), length = tidy( Math.max( 2 * round, step( l, round ) ) ), size = r ? r / mean( n ) : 1, seen = seenBy( s, n );
	if ( l < 0.05 ) return;
	const own: Log = { ...seen, length, radius: [ tidy( n.radius[ 0 ] * size ), tidy( n.radius[ 1 ] * size ) ] };
	s.place( s.kind( name, [ length ], variants, ( mesh, seed ) => growLog( mesh, own, seed ), own ), from( a, d, ( l - length ) * held / l ), d, up, { older } );

}

/** Which walls begin with half a log lower than those they meet: at every corner one way of the two. */
function lower( walls: readonly Wall[] ): boolean[] {

	const out: Array<boolean | undefined> = walls.map( () => undefined ), order = walls.map( ( w, k ) => [ wayOf( w ).long, k ] as const ).sort( ( a, b ) => b[ 0 ] - a[ 0 ] );
	for ( const [ , first ] of order ) {

		if ( out[ first ] !== undefined ) continue;
		out[ first ] = false;
		for ( const line = [ first ]; line.length; ) {

			const k = line.pop()!, w = walls[ k ];
			walls.forEach( ( q, i ) => { if ( out[ i ] === undefined && [ q.from, q.to ].some( ( p ) => near( p, w.from ) || near( p, w.to ) ) ) { const [ a, b ] = [ wayOf( w ).along, wayOf( q ).along ]; out[ i ] = Math.abs( a[ 0 ] * b[ 2 ] - a[ 2 ] * b[ 0 ] ) < 0.2 ? out[ k ] : ! out[ k ]; line.push( i ); } } );

		}

	}
	return out as boolean[];

}

function logged( s: Structure, all: readonly Wall[], { log, lies, past, joint, tuft }: Logged ): void {

	const walls = flatWalls( all, 2.4 ), low = lower( walls ), r = mean( log ), most = 7;
	walls.forEach( ( w, i ) => {

		const { long, along } = wayOf( w ), eaves = Math.min( ...walls.filter( ( q ) => q.as !== 'gable' && Math.abs( q.from[ 1 ] - w.from[ 1 ] ) < 0.05 ).flatMap( ( q ) => q.head.map( ( h ) => h[ 1 ] ) ) ), high = 2 * r * lies, each = eaves < Infinity && eaves > 1e-3 ? eaves / Math.max( 1, Math.round( eaves / high ) ) : high, top = Math.max( ...w.head.map( ( h ) => h[ 1 ] ) );
		const [ ends, begins ] = [ w.to, w.from ].map( ( p ) => walls.some( ( q, k ) => k !== i && low[ k ] !== low[ i ] && Math.abs( q.from[ 1 ] - w.from[ 1 ] ) < 0.05 && [ q.from, q.to ].some( ( v ) => near( v, p ) ) ) );
		/** from where to where there is wall at a height, and which of these ends are corners */
		const runs = ( y: number ): Array<[ number, number, boolean, boolean ]> => {

			let a = Infinity, b = - Infinity;
			for ( let x = 0; x <= long + 1e-6; x += 0.02 ) if ( headAt( w.head, x ) >= y - 1e-6 ) { a = Math.min( a, x ); b = x; }
			let out: Array<[ number, number, boolean, boolean ]> = b - a > 0.15 ? [ [ a < 0.03 ? 0 : a, b > long - 0.03 ? long : b, a < 0.03 && begins, b > long - 0.03 && ends ] ] : [];
			for ( const h of w.holes ?? [] ) if ( y > h.foot - 0.2 * each && y < headOf( h ) + 0.2 * each ) out = out.flatMap( ( [ p, q, c, d ] ) => { const u = h.at - h.wide / 2 - 0.05, v = h.at + h.wide / 2 + 0.05; return u >= q || v <= p ? [ [ p, q, c, d ] as [ number, number, boolean, boolean ] ] : [ ...u > p + 0.12 ? [ [ p, u, c, false ] as [ number, number, boolean, boolean ] ] : [], ...v < q - 0.12 ? [ [ v, q, false, d ] as [ number, number, boolean, boolean ] ] : [] ]; } );
			return out;

		};
		const at = ( x: number, y: number, o = 0 ): Vec => from( from( w.from, along, x ), Y, y, w.out, o );
		for ( let k = 0, y = low[ i ] ? 0 : each / 2; y < top + ( w.as === 'gable' ? 0 : - 0.3 * each ); k ++, y += each ) for ( const [ a, b, c, d ] of runs( y + 0.3 * each > top ? y : y + 0.3 * each ) ) {

			// (longer than a stem is, it is two that meet somewhere, never one over the other)
			const x0 = a - ( c ? past + jog( s, 0.05 ) : 0 ), x1 = b + ( d ? past + jog( s, 0.05 ) : 0 ), n = Math.ceil( ( x1 - x0 ) / most ), cuts = [ x0, ...Array.from( { length: n - 1 }, ( _, m ) => x0 + ( x1 - x0 ) * ( m + ( k % 2 ? 0.8 : 1.2 ) + jog( s, 0.1 ) ) / n ), x1 ];
			for ( let m = 0; m < n; m ++ ) {

				const turned = ( k + i + m ) % 2 === 1, [ p, q ] = [ at( cuts[ m ], y + jog( s, 0.006 ), jog( s, 0.01 ) ), at( cuts[ m + 1 ], y + jog( s, 0.006 ), jog( s, 0.01 ) ) ], loose = m > 0 || c, held = loose ? m < n - 1 || d ? 0.5 : 1 : 0;
				stem( s, 'log', log, turned ? q : p, turned ? p : q, { up: [ 0, s.rng() < 0.5 ? 1 : - 1, 0 ], held: turned ? 1 - held : held, round: loose || d ? 0.2 : 0.02 } );

			}

		}
		if ( joint ) for ( let y = low[ i ] ? each / 2 : each; y < top - 0.1; y += each ) for ( const [ a, b ] of runs( y ) ) for ( const e of [ - 1, 1 ] ) {

			const l = tidy( step( b - a, 0.1 ) ), { of, half, out } = joint, round: Point[] = [ [ - out, - 0.3 * half ], [ - out, - 0.3 * half ], [ - 0.5 * out, - half ], [ 0.55 * half, - 0.75 * half ], [ 0.8 * half, 0 ], [ 0.55 * half, 0.75 * half ], [ - 0.5 * out, half ], [ - out, 0.3 * half ], [ - out, 0.3 * half ] ];
			if ( l < 0.1 ) continue;
			s.place( carved( s, 'chink', { ...of, form: { kind: 'run', long: l, line: round } }, 3 ), at( ( a + b ) / 2, y + jog( s, 0.004 ), e * ( out + jog( s, 0.006 ) ) ), e < 0 ? along : along.map( ( v ) => - v ) as Vec, Y, { older: jog( s, 0.2 ) } );
			if ( tuft && e > 0 ) for ( let x = a + 0.02; x < b; x += tuft.apart * ( 0.6 + 0.8 * s.rng() ) ) s.place( s.kind( 'moss', [], 8, ( mesh, seed ) => growBundle( mesh, tuft.of, seed ), tuft.of ), at( x, y + jog( s, 0.7 * half ), out + 0.3 * half ), [ w.out[ 0 ] + jog( s, 0.6 ) * along[ 0 ], - 0.45 + jog( s, 0.7 ), w.out[ 2 ] + jog( s, 0.6 ) * along[ 2 ] ], [ jog( s, 0.6 ), 1, jog( s, 0.6 ) ], { size: 0.7 + 0.6 * s.rng(), older: jog( s, 0.3 ) } );

		}

	} );

}

/** A rope round two stems where they cross: `at`, where they touch, the first along `along`, the second lying on the side `out` of it. */
function tied( s: Structure, tie: Lashing, at: Vec, along: Vec, out: Vec, first: number, second: number ): void {

	const [ R, r ] = [ first, second ].map( ( v ) => step( v, 0.02 ) ), rope = seenBy( s, tie.rope );
	s.place( s.kind( 'lashing', [ R, r ], 4, ( mesh, own ) => tieCrossing( mesh, { ...tie, rope }, [ evenLog( [ - 0.4, - R, 0 ], [ 1, 0, 0 ], Y, 0.8, R ), evenLog( [ 0, r, - 0.4 ], [ 0, 0, 1 ], Y, 0.8, r ) ], R, r, [ 0, 0, 1 ], own ), rope ), at, along, out, { older: jog( s, 0.3 ) } );

}

function paled( s: Structure, all: readonly Wall[], { pale, apart, differ, rail }: Paled ): void {

	const r = mean( pale ), sunk = 0.35;
	for ( const w of flatWalls( all, 1.6 ) ) {

		const { long, along } = wayOf( w ), count = Math.max( 1, Math.round( long / ( 2 * r * apart ) ) ), at = ( x: number, y: number, o = 0 ): Vec => from( from( w.from, along, x ), Y, y, w.out, o );
		for ( let k = 0; k < count; k ++ ) {

			const x = ( k + 0.5 ) * long / count, high = headAt( w.head, x ) + differ * ( 0.6 * jog( s, 1 ) + 0.7 * noise3( x * 0.9, w.from[ 0 ], w.from[ 2 ] ) ), size = r * ( 1 + jog( s, 0.13 ) ), over = ( w.holes ?? [] ).find( ( h ) => Math.abs( x - h.at ) < h.wide / 2 + 0.8 * r );
			if ( over && over.foot < 0.3 && headOf( over ) > high - 0.4 ) continue;
			stem( s, 'pale', pale, at( x, over && over.foot < 0.3 ? headOf( over ) : - sunk, jog( s, 0.02 ) ), at( x + jog( s, 0.025 ), high, jog( s, 0.03 ) ), { r: step( size, 0.01 ), variants: 4, up: [ s.rng() - 0.5, 0, s.rng() - 0.5 ], held: 1, round: 0.2 } );

		}
		// (the rails behind them end at a gate)
		if ( rail ) for ( const y of rail.at ) {

			const o = - r - mean( rail.of ), gaps = ( w.holes ?? [] ).filter( ( h ) => y > h.foot - 0.1 && y < headOf( h ) + 0.1 ).map( ( h ) => [ h.at - h.wide / 2, h.at + h.wide / 2 ] ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), starts = [ - 0.1, ...gaps.map( ( g ) => g[ 1 ] ) ], ends = [ ...gaps.map( ( g ) => g[ 0 ] ), long + 0.1 ];
			if ( rail.tied ) for ( let k = 0; k < count; k += 2 ) { const x = ( k + 0.5 ) * long / count; if ( ! gaps.some( ( [ a, b ] ) => x > a - r && x < b + r ) ) tied( s, rail.tied, at( x, y, - r ), along, w.out, mean( rail.of ), r ); }
			starts.forEach( ( a, i ) => { for ( let x = a; x < ends[ i ] - 0.3; ) { const l = Math.min( 4.2 + jog( s, 0.6 ), ends[ i ] - x ); stem( s, 'pole', rail.of, at( x, y + jog( s, 0.03 ), o ), at( x + l, y + jog( s, 0.03 ), o ), { round: 0.2 } ); x += Math.max( 0.3, l - 0.25 ); } } );

		}

	}

}

function hurdled( s: Structure, all: readonly Wall[], { post, every, over, woven: { of, apart, stake, rod }, daub }: Hurdled ): void {

	const walls = flatWalls( all, 2.2 ), r = mean( post ), cane = seenBy( s, of ), sunk = 0.3;
	for ( const w of walls ) {

		const { long, along } = wayOf( w ), at = ( x: number, y: number, o = 0 ): Vec => from( from( w.from, along, x ), Y, y, w.out, o ), stops = [ 0, ...( w.holes ?? [] ).flatMap( ( h ) => [ h.at - h.wide / 2 - r, h.at + h.wide / 2 + r ] ), long ].sort( ( a, b ) => a - b ), places = stops.flatMap( ( x, k ) => { const next = stops[ k + 1 ] ?? x, n = Math.max( 1, Math.ceil( ( next - x ) / every - 0.2 ) ); return k === stops.length - 1 ? [ x ] : Array.from( { length: n }, ( _, m ) => x + ( next - x ) * m / n ); } );
		const last = walls.some( ( q ) => q !== w && near( q.from, w.to ) );
		for ( const [ k, x ] of places.entries() ) if ( k < places.length - 1 || ! last ) stem( s, 'post', post, at( x, w.from[ 1 ] < 0.3 ? - sunk : 0 ), at( x + jog( s, 0.03 ), headAt( w.head, Math.min( long - 1e-3, Math.max( 1e-3, x ) ) ) + over * ( 0.6 + 0.8 * s.rng() ), jog( s, 0.03 ) ), { variants: 4, up: [ s.rng() - 0.5, 0, s.rng() - 0.5 ], round: 0.1 } );
		for ( let k = 1; k < places.length; k ++ ) {

			const [ a, b ] = [ places[ k - 1 ], places[ k ] ], mid = ( a + b ) / 2, hole = ( w.holes ?? [] ).find( ( h ) => Math.abs( mid - h.at ) < h.wide / 2 ), head = Math.max( Math.min( headAt( w.head, a + 1e-3 ), headAt( w.head, b - 1e-3 ) ), headAt( w.head, mid ) - 0.5 * Math.abs( headAt( w.head, a + 1e-3 ) - headAt( w.head, b - 1e-3 ) ) );
			for ( const [ y0, y1 ] of hole ? [ [ 0.02, hole.foot ], [ headOf( hole ), head ] ] : [ [ 0.02, head ] ] ) {

				const wide = tidy( step( b - a - 1.4 * r, 0.1 ) ), high = tidy( step( y1 - y0, 0.1 ) );
				if ( wide < 0.15 || high < 0.1 ) continue;
				const plane: Plane = { at: at( mid, y0 ), along, up: Y, out: w.out };
				woven( s, plane, cane, { wide, high, apart, stake, rod, variants: 2 } );
				if ( ! daub ) continue;
				// (some fields have lost most of it and some nothing, and the rain that splashes up takes it at the foot)
				const { of: coat, within, bare, both } = daub, lost = Math.round( 3 * Math.max( 0, Math.min( 1, bare + jog( s, 0.45 ) ) ) ) / 3, n: Coat = seenBy( s, coat ), foot = y0 < 0.1 && w.from[ 1 ] < 0.3 ? 1 : 0;
				s.place( block( s, 'within', { ...within, size: [ wide + 0.06, high + 0.02, 0.03 ] }, 2 ), at( mid, y0 + high / 2 ), along, Y );
				for ( const e of both ? [ 1, - 1 ] : [ 1 ] ) s.place( s.kind( 'panel', [ wide, high, lost, foot ], 3, ( mesh, own ) => growCoat( mesh, n, wide + 0.05, high + 0.03, own, ( x, z ) => 1.5 * lost - 0.95 + 1.1 * noise3( x * 1.6 + own % 97, z * 1.9, 4.2 ) + 0.4 * noise3( x * 6, z * 6 + own % 89, 9.1 ) + foot * 0.9 * Math.max( 0, 1 - ( high / 2 - z ) / 0.28 ) ), n ), at( mid, y0 + high / 2, e * ( stake + 1.4 * rod[ 1 ] ) ), e > 0 ? along : along.map( ( v ) => - v ) as Vec, e > 0 ? w.out : w.out.map( ( v ) => - v ) as Vec, { older: jog( s, 0.15 ) } );

			}

		}

	}

}

export function roundWalls( s: Structure, walls: readonly Wall[], kit: RoundWall ): void {

	if ( kit.as === 'logs' ) logged( s, walls, kit );
	else if ( kit.as === 'pales' ) paled( s, walls, kit );
	else hurdled( s, walls, kit );

}

/** A fence of poles along a line, on the ground as it lies. */
export function poled( s: Structure, { line, high }: Pick<Rail, 'line' | 'high'>, { stake, pole, every, poles, climbs, pairs }: PoleRail ): void {

	const r = mean( stake ), p = mean( pole ), apart = pairs ? r + p + 0.012 : 0;
	for ( let i = 1; i < line.length; i ++ ) {

		const [ a, b ] = [ line[ i - 1 ], line[ i ] ], long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), n = Math.max( 1, Math.round( long / every ) ), d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / long, ( b[ 1 ] - a[ 1 ] ) / long, ( b[ 2 ] - a[ 2 ] ) / long ], side: Vec = [ - d[ 2 ], 0, d[ 0 ] ], at = ( x: number, y: number, o = 0 ): Vec => from( from( a, d, x ), Y, y, side, o );
		for ( let k = 0; k <= n; k ++ ) if ( k < n || i === line.length - 1 ) for ( const e of pairs ? [ - 1, 1 ] : [ 1 ] ) stem( s, 'stake', stake, at( k * long / n, - 0.3, e * apart ), at( k * long / n + jog( s, 0.05 ), high * ( pairs ? 1.12 + 0.2 * s.rng() : 1.04 + 0.16 * s.rng() ), e * apart + jog( s, 0.04 ) ), { variants: 5, up: [ s.rng() - 0.5, 0, s.rng() - 0.5 ], round: 0.1 } );
		const each = high / poles;
		if ( climbs > 0.02 ) {

			// (one end on the ground, the other over the stakes: as many side by side as make it so dense)
			const l = high / Math.sin( climbs ), on = l * Math.cos( climbs ), space = each / Math.tan( climbs );
			for ( let x = - on + space; x < long - 0.2; x += space * ( 0.85 + 0.3 * s.rng() ) ) { const x0 = Math.max( 0, x ), x1 = Math.min( long, x + on ); if ( x1 - x0 > 0.5 ) stem( s, 'pole', pole, at( x0 - ( x0 > 0 ? 0.15 : 0 ), ( x0 - x ) * Math.tan( climbs ) + 0.03, jog( s, 0.006 ) ), at( x1 + 0.2 * s.rng(), ( x1 - x ) * Math.tan( climbs ) + 0.05, jog( s, 0.006 ) ), { variants: 3, round: 0.2 } ); }

		} else for ( let k = 0; k < n; k ++ ) for ( let j = 0; j < poles; j ++ ) { const e = pairs ? 0 : ( ( k + j ) % 2 ? 1 : - 1 ) * ( r + 0.8 * p ), y = ( j + 0.75 ) * each; stem( s, 'pole', pole, at( k * long / n - 0.2, y + jog( s, 0.05 ), e ), at( ( k + 1 ) * long / n + 0.2, y + jog( s, 0.05 ), e ), { variants: 3, round: 0.2 } ); }

	}

}

/** Posts and beams that are whole stems, as thick as the skeleton says. */
export const trunks = ( s: Structure, posts: readonly Post[], log: Log ): void => { for ( const { foot, head, radius, of } of posts ) stem( s, of ?? 'post', log, foot, head, { r: step( radius, 0.01 ), up: [ s.rng() - 0.5, 0, s.rng() - 0.5 ], held: 1 } ); };
export const poles = ( s: Structure, bars: readonly Bar[], log: Log ): void => { for ( const { from: a, to: b, high, wide, of, as } of bars ) stem( s, of ?? as, log, a, b, { r: step( ( high + wide ) / 4, 0.01 ) } ); };
