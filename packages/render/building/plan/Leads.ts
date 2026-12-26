// Pipes and cables that find their own way: several side by side, along walls and floors and ceilings, round
// openings, round corners, over a parapet, to a riser, to an edge or to a place, held at regular distances.
//
// It knows no building. It is given faces, oblongs that lie anyhow in space, each with what is in the way on it;
// where two of them meet, what is led along one goes on along the other, over an edge or into a corner. A house
// gives its walls, a ship its bulkheads and the underside of its decks, a station its panels, a works the top of a
// rack. What comes out is material free as well: straight lengths, bends and what holds them.
//
// Each face is a grid. The way is the cheapest one over all grids ( Dijkstra 1959 ), where a turn costs as much as a
// length of pipe, so that it runs straight as a fitter would lead it; where another bundle runs already, the way
// beside that one is cheaper, so that they gather. One bundle may cross another: it stands off further then.
import { type Vec, cross, dot, unit } from '../../vegetation/grown/Axis.ts';
import type { Oblong } from './Areas.ts';

/** An oblong things are led along. `at`: the corner at the left of its foot, seen by who stands before it; `along`, `up`: its two ways, square to one another; it looks toward `along` × `up`. `but`: what is in the way, from its corner. */
export interface LedFace { at: Vec; along: Vec; up: Vec; long: number; high: number; but?: readonly Oblong[]; of?: string }
/** One pipe or cable of a bundle. */
export interface Strand { of: string; radius: number }
/** Several side by side. `gap`: between two; `off`: how far they stand before the face; `bend`: how tight the innermost turns; `every`: from one hold to the next; `turn`: how many metres of its way a turn is worth. */
export interface LeadPlan { of?: string; strands: readonly Strand[]; gap?: number; off?: number; bend?: number; every?: number; turn?: number; /** how far it goes at most, metres */ most?: number }
/** Where it is led: to a place, to the upper or the lower edge of a face ( of this name ), or to the nearest bundle of a name, into whose side it runs. */
export type LedTo = { as: 'place'; at: Vec } | { as: 'edge'; edge: 'up' | 'down'; of?: string } | { as: 'lead'; of: string };
export type LedPiece = { as: 'straight'; from: Vec; to: Vec; out: Vec } | { as: 'bend'; at: Vec; into: Vec; onto: Vec; radius: number };
/** One strand where it lies: its corners, and the lengths and bends between them. */
export interface LedStrand extends Strand { line: Vec[]; bends: number[]; pieces: LedPiece[]; out: Vec }
/** What holds a bundle at one place: a place of the face, the way the bundle goes there, the way across it, out of the face; how wide it is; each strand's middle across and out. */
export interface Hold { at: Vec; along: Vec; side: Vec; out: Vec; wide: number; strands: ReadonlyArray<{ of: string; radius: number; across: number; off: number }> }
export interface Led { of?: string; strands: LedStrand[]; holds: Hold[]; wide: number; /** where it begins and ends, its middle, on the face */ line: Vec[] }

const plus = ( a: Readonly<Vec>, b: Readonly<Vec>, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ], less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => plus( a, b, - 1 );
/** The four ways on a face: along it, up it, back, down. */
const WAYS = [ [ 1, 0 ], [ 0, 1 ], [ - 1, 0 ], [ 0, - 1 ] ] as const;
interface Grid extends LedFace { out: Vec; nu: number; nv: number; du: number; dv: number; base: number }
interface Link { cell: number; way: number; at: Vec }
interface Leg { face: Grid; way: number; /** where its line lies, across its way */ fixed: number; from: number; to: number }

export class Leads {

	/** all that was led so far */
	readonly led: Led[] = [];
	private readonly grids: Grid[] = [];
	/** 1 where something is in the way; bit 1 where a bundle runs along the face, bit 2 where one runs up it; the same for the cells beside one */
	private readonly shut: Uint8Array;
	private readonly runs: Uint8Array;
	private readonly beside: Uint8Array;
	private readonly whose: Int32Array;
	/** which face each cell is of */
	private readonly owner: Int32Array;
	private readonly tall: Float32Array;
	/** how far it is across a way along, and across a way up, to what is in the way */
	private readonly roomV: Float32Array;
	private readonly roomU: Float32Array;
	private readonly links = new Map<number, Link>();
	/** the ways that end at a face which stands on this one */
	private readonly barred = new Set<number>();
	private readonly legs: Array<{ leg: Leg; half: number; of?: string }> = [];

	constructor( faces: readonly LedFace[], cell = 0.12 ) {

		let base = 0;
		for ( const f of faces ) {

			if ( f.long < 0.05 || f.high < 0.05 ) continue;
			const nu = Math.max( 1, Math.round( f.long / cell ) ), nv = Math.max( 1, Math.round( f.high / cell ) );
			this.grids.push( { ...f, out: unit( cross( f.along, f.up ) ), nu, nv, du: f.long / nu, dv: f.high / nv, base } );
			base += nu * nv;

		}
		[ this.shut, this.runs, this.beside ] = [ new Uint8Array( base ), new Uint8Array( base ), new Uint8Array( base ) ];
		this.whose = new Int32Array( base ).fill( - 1 );
		this.owner = new Int32Array( base );
		this.grids.forEach( ( g, k ) => this.owner.fill( k, g.base, g.base + g.nu * g.nv ) );
		[ this.tall, this.roomU, this.roomV ] = [ new Float32Array( base ), new Float32Array( base ), new Float32Array( base ) ];
		for ( const g of this.grids ) { for ( const o of g.but ?? [] ) this.each( g, o, ( c ) => { this.shut[ c ] = 1; } ); this.measured( g ); }
		for ( const g of this.grids ) this.linked( g );

	}

	/** Keeps an oblong of the face nearest to a place free from now on, so far from the place along and up it. */
	keep( at: Vec, [ a0, a1, b0, b1 ]: Oblong ): void {

		const found = this.nearest( at );
		if ( ! found ) return;
		this.each( found.g, [ found.a + a0, found.a + a1, found.b + b0, found.b + b1 ], ( c ) => { this.shut[ c ] = 1; } );
		this.measured( found.g );

	}

	/** Leads a bundle from a place on one of the faces. `null`: there is no way. */
	lead( { of, strands, gap = 0.02, off = 0.03, bend = 0.06, every = 1.2, turn = 0.6, most = 80 }: LeadPlan, from: Vec, to: LedTo ): Led | null {

		const start = this.nearest( from ), wide = strands.reduce( ( s, q ) => s + 2 * q.radius, 0 ) + gap * ( strands.length - 1 ), half = wide / 2 + 0.015, end = to.as === 'place' ? this.nearest( to.at ) : null;
		if ( ! start || to.as === 'place' && ! end ) return null;
		const found = this.way( start, end, to, half, turn, most );
		if ( ! found ) return null;
		const { legs, corners, crossed } = found, stand = crossed > 0 ? crossed + 0.02 : off, frames = legs.map( ( { face, way } ) => { const d = plus( [ 0, 0, 0 ], WAYS[ way ][ 0 ] ? face.along : face.up, WAYS[ way ][ 0 ] || WAYS[ way ][ 1 ] ); return { d, o: face.out, n: cross( face.out, d ) }; } );
		const out: Led = { of, strands: [], holds: [], wide, line: corners }, lanes: Array<{ across: number; off: number; radius: number; of: string }> = [];
		let across = - wide / 2;
		for ( const { of: name, radius } of strands ) {

			across += radius;
			const lane = { across, off: stand + radius, radius, of: name };
			lanes.push( lane );
			across += radius + gap;
			// ( where two legs of the lane meet: its own line on the one, and its own line on the other )
			const moved = frames.map( ( { n, o } ) => plus( plus( [ 0, 0, 0 ], n, lane.across ), o, lane.off ) ), line = corners.map( ( p, k ): Vec => {

				if ( k === 0 ) return plus( p, moved[ 0 ] );
				if ( k === corners.length - 1 ) return plus( p, moved[ k - 1 ] );
				const [ a, b ] = [ frames[ k - 1 ].d, frames[ k ].d ], w = less( moved[ k ], moved[ k - 1 ] ), c = dot( a, b );
				return plus( p, plus( moved[ k - 1 ], a, 1 - c * c < 1e-6 ? 0 : ( dot( w, a ) - dot( w, b ) * c ) / ( 1 - c * c ) ) );

			} ), bends = line.map( ( _, k ) => { if ( k === 0 || k === line.length - 1 ) return 0; const s = dot( frames[ k - 1 ].n, frames[ k ].d ); return Math.max( 1.5 * radius, bend + ( Math.abs( s ) > 0.5 ? wide / 2 - lane.across * Math.sign( s ) : 0 ) ); } );
			out.strands.push( { of: name, radius, line, bends, pieces: piecesOf( line, bends, frames.map( ( f ) => f.o ) ), out: frames[ 0 ].o } );

		}
		legs.forEach( ( _, k ) => {

			const [ p, q ] = [ corners[ k ], corners[ k + 1 ] ], l = Math.hypot( ...less( q, p ) ), { d, n, o } = frames[ k ];
			if ( l < 0.3 ) return;
			for ( let i = 0, m = Math.max( 1, Math.round( l / every ) ); i < m; i ++ ) out.holds.push( { at: plus( p, d, ( i + 0.5 ) * l / m ), along: d, side: n, out: o, wide, strands: lanes } );

		} );
		for ( const leg of legs ) this.taken( leg, half, stand + 2 * Math.max( ...strands.map( ( q ) => q.radius ) ), of );
		this.led.push( out );
		return out;

	}

	private each( g: Grid, [ a0, a1, b0, b1 ]: Oblong, put: ( cell: number ) => void ): void {

		for ( let j = Math.max( 0, Math.ceil( b0 / g.dv - 0.5 ) ); j < g.nv && ( j + 0.5 ) * g.dv <= b1; j ++ ) for ( let i = Math.max( 0, Math.ceil( a0 / g.du - 0.5 ) ); i < g.nu && ( i + 0.5 ) * g.du <= a1; i ++ ) put( g.base + j * g.nu + i );

	}
	/** How much room there is across each way, from every cell to the next thing or edge on both sides. */
	private measured( g: Grid ): void {

		const { nu, nv, du, dv, base } = g, one = ( n: number, m: number, step: number, at: ( i: number, j: number ) => number, room: Float32Array, bit: number ) => {

			for ( let j = 0; j < m; j ++ ) for ( const back of [ false, true ] ) for ( let k = 0, free = 0; k < n; k ++ ) {

				const c = at( back ? n - 1 - k : k, j );
				if ( this.shut[ c ] || this.runs[ c ] & bit ) { free = 0; room[ c ] = 0; continue; }
				free += step;
				room[ c ] = back ? Math.min( room[ c ], free - step / 2 ) : free - step / 2;

			}

		};
		one( nu, nv, du, ( i, j ) => base + j * nu + i, this.roomU, 2 );
		one( nv, nu, dv, ( j, i ) => base + j * nu + i, this.roomV, 1 );

	}
	private nearest( p: Readonly<Vec> ): { g: Grid; a: number; b: number; cell: number } | null {

		let best: { g: Grid; a: number; b: number; cell: number } | null = null, far = 0.6;
		for ( const g of this.grids ) {

			const w = less( p, g.at ), a = dot( w, g.along ), b = dot( w, g.up ), past = Math.max( 0, - a, a - g.long, - b, b - g.high ), d = Math.abs( dot( w, g.out ) ) + 2 * past;
			if ( d >= far ) continue;
			far = d;
			const [ i, j ] = [ clamp( Math.floor( a / g.du ), g.nu ), clamp( Math.floor( b / g.dv ), g.nv ) ];
			best = { g, a: Math.max( 0, Math.min( g.long, a ) ), b: Math.max( 0, Math.min( g.high, b ) ), cell: g.base + j * g.nu + i };

		}
		return best;

	}
	private gridOf( cell: number ): Grid { return this.grids[ this.owner[ cell ] ]; }

	/** Finds the faces that go on where this one ends. */
	private linked( g: Grid ): void {

		for ( const way of [ 0, 1, 2, 3 ] ) {

			const [ x, y ] = WAYS[ way ], n = x ? g.nv : g.nu;
			for ( let k = 0; k < n; k ++ ) {

				const a = x ? ( x > 0 ? g.long : 0 ) : ( k + 0.5 ) * g.du, b = y ? ( y > 0 ? g.high : 0 ) : ( k + 0.5 ) * g.dv, edge = plus( plus( g.at, g.along, a ), g.up, b ), cell = g.base + ( y ? ( y > 0 ? g.nv - 1 : 0 ) : k ) * g.nu + ( x ? ( x > 0 ? g.nu - 1 : 0 ) : k ), d = plus( [ 0, 0, 0 ], x ? g.along : g.up, x || y );
				for ( const h of this.grids ) {

					if ( h === g ) continue;
					const w = less( edge, h.at ), near = 0.05;
					if ( Math.abs( dot( w, h.out ) ) > near ) continue;
					const p = dot( w, h.along ), q = dot( w, h.up );
					if ( p < - near || p > h.long + near || q < - near || q > h.high + near ) continue;
					// ( at an edge of the other it goes on into that one; in the middle of it, to the side the first one looks to )
					const on = [ p < 2 * near ? 0 : - 1, q < 2 * near ? 1 : - 1, p > h.long - 2 * near ? 2 : - 1, q > h.high - 2 * near ? 3 : - 1 ].filter( ( v ) => v >= 0 && Math.abs( dot( WAYS[ v ][ 0 ] ? h.along : h.up, unit( cross( g.out, d ) ) ) ) < 0.1 );
					const side = [ dot( g.out, h.along ), dot( g.out, h.up ) ], inner = on.length === 0, into = inner ? ( Math.abs( side[ 0 ] ) > Math.abs( side[ 1 ] ) ? ( side[ 0 ] > 0 ? 0 : 2 ) : side[ 1 ] > 0 ? 1 : 3 ) : on[ 0 ];
					if ( inner && Math.max( ...side.map( Math.abs ) ) < 0.5 ) continue;
					const [ s, t ] = WAYS[ into ], i = clamp( Math.floor( ( p + s * h.du * 0.5 ) / h.du ), h.nu ), j = clamp( Math.floor( ( q + t * h.dv * 0.5 ) / h.dv ), h.nv ), other = h.base + j * h.nu + i;
					if ( ! this.links.has( cell * 4 + way ) ) this.links.set( cell * 4 + way, { cell: other, way: into, at: edge } );
					const back = other * 4 + ( into + 2 ) % 4;
					if ( ! this.links.has( back ) ) this.links.set( back, { cell, way: ( way + 2 ) % 4, at: edge } );
					if ( inner ) this.barred.add( back );
					break;

				}

			}

		}

	}

	private way( start: { g: Grid; a: number; b: number; cell: number }, end: { g: Grid; a: number; b: number; cell: number } | null, to: LedTo, half: number, turn: number, most: number ): { legs: Leg[]; corners: Vec[]; crossed: number } | null {

		const cost = new Map<number, number>(), before = new Map<number, number>(), heap = new Heap(), close = ( g: Grid, c: number, p: typeof end ) => { if ( ! p || g !== p.g ) return false; const i = ( c - g.base ) % g.nu, j = Math.floor( ( c - g.base ) / g.nu ); return Math.abs( ( i + 0.5 ) * g.du - p.a ) < half + 0.45 && Math.abs( ( j + 0.5 ) * g.dv - p.b ) < half + 0.45; };
		const push = ( state: number, c: number, from: number ) => { if ( c < most && c < ( cost.get( state ) ?? Infinity ) - 1e-9 ) { cost.set( state, c ); before.set( state, from ); heap.push( state, c ); } };
		for ( let k = 0; k < 4; k ++ ) push( start.cell * 4 + k, 0, - 1 );
		let last = - 1;
		for ( let state = heap.pop(); state >= 0; state = heap.pop() ) {

			const cell = state >> 2, way = state & 3, c = cost.get( state )!, [ x, y ] = WAYS[ way ], g = this.gridOf( cell ), i = ( cell - g.base ) % g.nu, j = Math.floor( ( cell - g.base ) / g.nu ), rim = x > 0 ? i === g.nu - 1 : x < 0 ? i === 0 : y > 0 ? j === g.nv - 1 : j === 0, next = cell + x + y * g.nu, link = rim || this.barred.has( state ) ? this.links.get( state ) : undefined;
			if ( heap.last > c + 1e-9 ) continue;
			const ahead = rim || this.barred.has( state ) ? - 1 : next, bit = x ? 1 : 2;
			if ( to.as === 'place' ? cell === end!.cell : to.as === 'edge' ? rim && way === ( to.edge === 'up' ? 1 : 3 ) && ( to.of === undefined || g.of === to.of ) : ahead >= 0 && this.runs[ ahead ] === 3 - bit && this.legs[ this.whose[ ahead ] ]?.of === to.of ) { last = state; break; }
			// ( near to where it begins and ends it may squeeze through )
			const priced = ( cell2: number, g2: Grid, bit2: number, step: number ): number => {

				const tight = close( g2, cell2, start ) || close( g2, cell2, end ), free = ( bit2 === 1 ? this.roomV : this.roomU )[ cell2 ] >= half;
				if ( ( this.shut[ cell2 ] || ! free ) && ! tight ) return Infinity;
				if ( this.runs[ cell2 ] & bit2 ) return tight ? step * 8 : Infinity;
				return step * ( this.shut[ cell2 ] || ! free ? 5 : this.beside[ cell2 ] & bit2 ? 0.75 : 1 ) + ( this.runs[ cell2 ] ? 0.35 : 0 );

			};
			if ( ahead >= 0 ) push( ahead * 4 + way, c + priced( ahead, g, bit, x ? g.du : g.dv ), state );
			else if ( link ) { const h = this.gridOf( link.cell ); push( link.cell * 4 + link.way, c + 0.15 + priced( link.cell, h, WAYS[ link.way ][ 0 ] ? 1 : 2, x ? g.du : g.dv ), state ); }
			if ( ! this.runs[ cell ] || cell === start.cell ) for ( const other of [ ( way + 1 ) % 4, ( way + 3 ) % 4 ] ) { const p = priced( cell, g, WAYS[ other ][ 0 ] ? 1 : 2, 0 ); if ( p < Infinity && before.get( state ) !== - 1 ) push( cell * 4 + other, c + turn, state ); }

		}
		if ( last < 0 ) return null;
		const states: number[] = [];
		for ( let s = last; s >= 0; s = before.get( s ) ?? - 1 ) states.unshift( s );
		return this.drawn( states, start, end, to, half );

	}
	/** The cells of a way as legs along straight lines, and the corners between them. */
	private drawn( states: readonly number[], start: { a: number; b: number }, end: { a: number; b: number } | null, to: LedTo, _half: number ): { legs: Leg[]; corners: Vec[]; crossed: number } {

		const legs: Leg[] = [], corners: Vec[] = [];
		let crossed = 0;
		const place = ( g: Grid, a: number, b: number ): Vec => plus( plus( g.at, g.along, a ), g.up, b ), mid = ( cell: number, g: Grid ): [ number, number ] => { const i = ( cell - g.base ) % g.nu; return [ ( i + 0.5 ) * g.du, ( Math.floor( ( cell - g.base ) / g.nu ) + 0.5 ) * g.dv ]; };
		let edge: Vec | null = null;
		states.forEach( ( s, k ) => {

			const cell = s >> 2, way = s & 3, g = this.gridOf( cell ), x = WAYS[ way ][ 0 ], [ a, b ] = mid( cell, g ), one = legs[ legs.length - 1 ], along = x ? a : b;
			if ( k && this.runs[ cell ] ) crossed = Math.max( crossed, this.tall[ cell ] );
			if ( one && one.face === g && one.way === way && ! ( k && states[ k - 1 ] >> 2 !== cell && this.links.get( states[ k - 1 ] )?.cell === cell && this.gridOf( states[ k - 1 ] >> 2 ) !== g ) ) { one.to = along; return; }
			const over = k ? this.links.get( states[ k - 1 ] ) : undefined, came = k && over && over.cell === cell && over.way === way && this.gridOf( states[ k - 1 ] >> 2 ) !== g;
			let fixed = x ? b : a, from = along;
			if ( came ) {

				// ( the line goes on from where the one before it reaches the edge )
				const h = one.face, on = WAYS[ one.way ], q = on[ 0 ] ? place( h, on[ 0 ] > 0 ? h.long : 0, one.fixed ) : place( h, one.fixed, on[ 1 ] > 0 ? h.high : 0 ), w = less( q, g.at );
				edge = q;
				one.to = on[ 0 ] ? ( on[ 0 ] > 0 ? h.long : 0 ) : on[ 1 ] > 0 ? h.high : 0;
				fixed = dot( w, x ? g.up : g.along );
				from = dot( w, x ? g.along : g.up );
				corners.push( edge );

			} else if ( one ) { one.to = fixed; from = one.fixed; corners.push( x ? place( g, from, fixed ) : place( g, fixed, from ) ); }
			else { fixed = x ? start.b : start.a; from = x ? start.a : start.b; corners.push( place( g, start.a, start.b ) ); }
			legs.push( { face: g, way, fixed, from, to: along } );

		} );
		const final = legs[ legs.length - 1 ], { face: g, way } = final, [ x, y ] = WAYS[ way ];
		// ( the last leg goes to the place itself: its line gives way to that, if a turn lies before it )
		if ( end ) { final.to = x ? end.a : end.b; }
		else if ( to.as === 'edge' ) final.to = y > 0 ? g.high : 0;
		else { const cell = states[ states.length - 1 ] >> 2, { leg, half } = this.legs[ this.whose[ cell + x + y * g.nu ] ]; final.to = leg.fixed - ( x || y ) * ( half - 0.03 ); }
		corners.push( x ? place( g, final.to, final.fixed ) : place( g, final.fixed, final.to ) );
		// ( a leg of nothing between two others falls out, and two on one line are one )
		for ( let k = corners.length - 2; k > 0; k -- ) if ( Math.hypot( ...less( corners[ k + 1 ], corners[ k ] ) ) < 0.004 && legs.length > 1 ) { corners.splice( k, 1 ); legs.splice( k, 1 ); }
		for ( let k = legs.length - 1; k > 0; k -- ) if ( legs[ k ].face !== legs[ k - 1 ].face && dot( legs[ k ].face.out, legs[ k - 1 ].face.out ) > 0.999 && dot( unit( less( corners[ k + 1 ], corners[ k ] ) ), unit( less( corners[ k ], corners[ k - 1 ] ) ) ) > 0.999 ) { this.taken( legs[ k ], 0.03, 0.05 ); corners.splice( k, 1 ); legs.splice( k, 1 ); }
		return { legs, corners, crossed };

	}
	/** Marks where a leg lies. */
	private taken( leg: Leg, half: number, tall: number, of?: string ): void {

		const { face: g, way, fixed, from, to } = leg, x = WAYS[ way ][ 0 ], bit = x ? 1 : 2, [ lo, hi ] = from < to ? [ from, to ] : [ to, from ], whole = ( by: number ): Oblong => x ? [ lo - by, hi + by, fixed - half - by, fixed + half + by ] : [ fixed - half - by, fixed + half + by, lo - by, hi + by ], one = this.legs.push( { leg, half, of } ) - 1;
		// ( a bundle narrower than a cell takes the cells its line goes through )
		const thin = ( x ? g.dv : g.du ) * 0.51, least = half < thin ? ( x ? [ lo, hi, fixed - thin, fixed + thin ] : [ fixed - thin, fixed + thin, lo, hi ] ) as unknown as Oblong : whole( 0 );
		this.each( g, whole( 0.3 ), ( c ) => { this.beside[ c ] |= bit; } );
		this.each( g, least, ( c ) => { this.runs[ c ] |= bit; this.whose[ c ] = one; this.tall[ c ] = Math.max( this.tall[ c ], tall ); } );
		this.measured( g );

	}

}

const clamp = ( k: number, n: number ) => Math.max( 0, Math.min( n - 1, k ) );
/** The lengths and bends of a line. A bend that finds no room is tighter. */
function piecesOf( line: readonly Vec[], bends: number[], outs: readonly Vec[] ): LedPiece[] {

	const out: LedPiece[] = [], n = line.length, d = line.slice( 1 ).map( ( q, k ) => unit( less( q, line[ k ] ) ) ), long = line.slice( 1 ).map( ( q, k ) => Math.hypot( ...less( q, line[ k ] ) ) );
	const reach = line.map( ( _, k ) => { if ( k === 0 || k === n - 1 ) return 0; const half = Math.acos( Math.max( - 1, Math.min( 1, dot( d[ k - 1 ], d[ k ] ) ) ) ) / 2; if ( half < 1e-3 ) return 0; const t = Math.min( bends[ k ] * Math.tan( half ), 0.49 * long[ k - 1 ], 0.49 * long[ k ] ); bends[ k ] = t / Math.tan( half ); return t; } );
	for ( let k = 0; k + 1 < n; k ++ ) {

		if ( k && reach[ k ] > 1e-4 ) out.push( { as: 'bend', at: line[ k ], into: d[ k - 1 ], onto: d[ k ], radius: bends[ k ] } );
		const from = plus( line[ k ], d[ k ], reach[ k ] ), to = plus( line[ k + 1 ], d[ k ], - reach[ k + 1 ] );
		if ( long[ k ] - reach[ k ] - reach[ k + 1 ] > 0.004 ) out.push( { as: 'straight', from, to, out: outs[ Math.min( k, outs.length - 1 ) ] } );

	}
	return out;

}

/** Numbers with a price, the cheapest first. */
class Heap {

	/** the price of the one that came out last */
	last = 0;
	private readonly of: number[] = [];
	private readonly price: number[] = [];
	push( v: number, p: number ): void {

		let k = this.of.push( v ) - 1;
		this.price.push( p );
		while ( k > 0 ) { const up = ( k - 1 ) >> 1; if ( this.price[ up ] <= p ) break; this.of[ k ] = this.of[ up ]; this.price[ k ] = this.price[ up ]; k = up; }
		this.of[ k ] = v;
		this.price[ k ] = p;

	}
	pop(): number {

		if ( ! this.of.length ) return - 1;
		const top = this.of[ 0 ], v = this.of.pop()!, p = this.price[ 0 ], q = this.price.pop()!, n = this.of.length;
		this.last = p;
		if ( n ) {

			let k = 0;
			for ( let c = 1; c < n; c = 2 * k + 1 ) { if ( c + 1 < n && this.price[ c + 1 ] < this.price[ c ] ) c ++; if ( this.price[ c ] >= q ) break; this.of[ k ] = this.of[ c ]; this.price[ k ] = this.price[ c ]; k = c; }
			this.of[ k ] = v;
			this.price[ k ] = q;

		}
		return top;

	}

}
