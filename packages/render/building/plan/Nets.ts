// Nets of bars: what they join, and which of them stand round each cell.
//
// A net lies on a surface ( `latticeOn` ), or it is a ball of six-sided cells, which no surface drawn in rows can be
// divided into ( `ballOfCells` ). It is a list of places, of pairs and of rings, so whatever is done to one is done to
// any: what lies beyond a plane is cut off it ( `clippedNet` ), a second net is hung under it and braced to it
// ( `bracedNet` ), and every cell is filled with whatever a list says.
import { type Vec, cross, dot, unit } from '../../vegetation/grown/Axis.ts';
import type { Point } from '../../making/Drawing.ts';
import { type Netting, type Surface, paced } from './Surfaces.ts';

const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];

/** A net of bars over a surface, or over anything: where they meet, which of these a bar joins, and which stand round each cell, to the left as one sees it from outside. */
export interface Lattice { knots: Array<{ at: Vec; look: Vec; on?: Point }>; bars: Array<readonly [ number, number ]>; cells: number[][] }
/** Puts bars round cells: each once. */
export const barsOf = ( cells: readonly ( readonly number[] )[] ): Array<readonly [ number, number ]> => { const seen = new Map<string, readonly [ number, number ]>(); for ( const c of cells ) c.forEach( ( a, i ) => { const b = c[ ( i + 1 ) % c.length ]; if ( a !== b ) seen.set( a < b ? `${ a } ${ b }` : `${ b } ${ a }`, a < b ? [ a, b ] : [ b, a ] ); } ); return [ ...seen.values() ]; };

const turnsLeft = ( line: readonly Point[] ) => line.reduce( ( t, p, k ) => { const q = line[ ( k + 1 ) % line.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ) > 0;
/** A net over a surface. The knots stand evenly in shares, so its lines run as the surface does; cells whose middle lies in a cut are left out. `fills`: the cuts alone have it, up to their edges. */
export function latticeOn( s: Surface, { as, long, tall, within = [ 0, 1, 0, 1 ], lean = 0 }: Netting, fills = false ): Lattice {

	// ( a cut may be drawn either way round, a cell goes round as the others do )
	if ( as === 'whole' ) { const knots: Lattice[ 'knots' ] = [], cells = s.rounds.map( ( line ) => ( turnsLeft( line ) ? line : [ ...line ].reverse() ).map( ( on ) => knots.push( { at: s.at( ...on ), look: s.look( ...on ), on } ) - 1 ) ); return { knots, bars: barsOf( cells ), cells }; }
	const [ u0, u1, v0, v1 ] = within, closed = s.round && u0 === 0 && u1 === 1, broad = Math.max( ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( k ) => paced( ( t ) => s.at( u0 + ( u1 - u0 ) * t, v0 + ( v1 - v0 ) * k ) ).all ) ), ups = [ 0.1, 0.35, 0.65, 0.9 ].map( ( t ) => paced( ( k ) => s.at( u0 + ( u1 - u0 ) * t, v0 + ( v1 - v0 ) * k ) ) ), up = ups.reduce( ( a, b ) => b.all > a.all ? b : a ), nu = Math.max( closed ? 3 : 1, Math.round( broad / long ) ), nv = Math.max( 1, Math.round( up.all / tall ) );
	const knots: Lattice[ 'knots' ] = [], known = new Map<string, number>(), cells: number[][] = [];
	/** a knot so many cells along and so many up, halves too */
	const knot = ( a: number, b: number ): number => {

		const n = closed ? ( a % nu + nu ) % nu : Math.max( 0, Math.min( nu, a ) ), h = Math.max( 0, Math.min( nv, b ) ), name = `${ Math.round( 12 * n ) } ${ Math.round( 12 * h ) }`;
		let k = known.get( name );
		if ( k === undefined ) { const v = v0 + ( v1 - v0 ) * up.at( h / nv * up.all ), u = u0 + ( u1 - u0 ) * ( closed ? ( a + lean * h / nv ) / nu : Math.max( 0, Math.min( 1, ( n + lean * h / nv ) / nu ) ) ); known.set( name, k = knots.push( { at: s.at( u, v ), look: s.look( u, v ), on: [ u, v ] } ) - 1 ); }
		return k;

	};
	const cell = ( ...round: Array<readonly [ number, number ]> ) => { const c = round.map( ( [ a, b ] ) => knot( a, b ) ).filter( ( k, i, all ) => k !== all[ ( i + 1 ) % all.length ] ); if ( c.length > 2 ) cells.push( c ); };
	if ( as === 'squares' ) for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) cell( [ i, j ], [ i + 1, j ], [ i + 1, j + 1 ], [ i, j + 1 ] );
	else if ( as === 'triangles' ) for ( let j = 0; j < nv; j ++ ) for ( let i = closed ? 0 : - 1; i < nu; i ++ ) {

		// ( every other row stands half a cell on; at a free side the last one is cut upright )
		const o = j % 2 ? 0.5 : 0, p = 0.5 - o;
		if ( i + o + 1 > 0 && ( closed || i + o < nu ) ) cell( [ i + o, j ], [ i + o + 1, j ], [ i + ( o ? 1 : 0.5 ), j + 1 ] );
		if ( i + p + 1 > 0 && ( closed || i + p < nu ) ) cell( [ i + ( p ? 1 : 0.5 ), j ], [ i + p + 1, j + 1 ], [ i + p, j + 1 ] );

	} else if ( as === 'rhombs' ) for ( let j = - 1; j < nv; j ++ ) for ( let i = closed ? 0 : - 1; i < nu; i ++ ) { const o = ( j + 2 ) % 2 ? 0.5 : 0; cell( [ i + 0.5 + o, j ], [ i + 1 + o, j + 1 ], [ i + 0.5 + o, j + 2 ], [ i + o, j + 1 ] ); }
	else for ( let j = - 1; j < nv; j ++ ) for ( let i = closed ? 0 : - 1; i < nu; i ++ ) { const o = ( j + 2 ) % 2 ? 0.5 : 0; cell( [ i + 0.5 + o, j - 1 / 6 ], [ i + 1 + o, j + 1 / 6 ], [ i + 1 + o, j + 5 / 6 ], [ i + 0.5 + o, j + 7 / 6 ], [ i + o, j + 5 / 6 ], [ i + o, j + 1 / 6 ] ); }
	const kept = cells.filter( ( c ) => { const area = c.reduce( ( t, k, i ) => { const [ p, q ] = [ knots[ k ].at, knots[ c[ ( i + 1 ) % c.length ] ].at ], o = knots[ c[ 0 ] ].at, w = cross( less( p, o ), less( q, o ) ); return [ t[ 0 ] + w[ 0 ], t[ 1 ] + w[ 1 ], t[ 2 ] + w[ 2 ] ] as Vec; }, [ 0, 0, 0 ] as Vec ); if ( Math.hypot( ...area ) < 0.02 * long * tall ) return false; const on = c.map( ( k ) => knots[ k ].on! ), first = on[ 0 ][ 0 ], m = on.reduce( ( t, p ): Point => [ t[ 0 ] + ( p[ 0 ] - Math.round( p[ 0 ] - first ) ) / on.length, t[ 1 ] + p[ 1 ] / on.length ], [ 0, 0 ] as Point ); return fills || s.open( ...m ) <= 0; } ), net = { knots, bars: barsOf( kept ), cells: kept };
	return fills ? netInCuts( s, net ) : net;

}

/** What of a net on a surface lies in the surface's cuts: each cell is cut out along their lines, and bars go round it there too. */
function netInCuts( s: Surface, net: Lattice ): Lattice {

	const knots: Lattice[ 'knots' ] = [], known = new Map<string, number>(), cells: number[][] = [], turns = s.round ? [ - 1, 0, 1 ] : [ 0 ], areaOf = ( line: readonly Point[] ) => line.reduce( ( t, p, i ) => { const q = line[ ( i + 1 ) % line.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ), knot = ( on: Point ) => { const name = on.map( ( v ) => Math.round( v * 1e6 ) ).join(); let k = known.get( name ); if ( k === undefined ) known.set( name, k = knots.push( { at: s.at( ...on ), look: s.look( ...on ), on } ) - 1 ); return k; };
	for ( const cell of net.cells ) {

		// ( a cell goes round to the left; one over the seam of what is round is told on from its first corner )
		const first = net.knots[ cell[ 0 ] ].on![ 0 ], sides = cell.map( ( k ): Point => { const [ u, v ] = net.knots[ k ].on!; return [ s.round ? u - Math.round( u - first ) : u, v ]; } ), way = Math.sign( areaOf( sides ) );
		for ( const round of s.rounds ) for ( const turn of turns ) {

			let line = ( areaOf( round ) < 0 ? [ ...round ].reverse() : [ ...round ] ).map( ( [ u, v ] ): Point => [ u + turn, v ] );
			sides.forEach( ( p, i ) => {

				const q = sides[ ( i + 1 ) % sides.length ], left = ( o: Point ) => way * ( ( q[ 0 ] - p[ 0 ] ) * ( o[ 1 ] - p[ 1 ] ) - ( q[ 1 ] - p[ 1 ] ) * ( o[ 0 ] - p[ 0 ] ) );
				line = line.flatMap( ( a, k ) => { const b = line[ ( k + 1 ) % line.length ], x = left( a ), y = left( b ), here = x >= 0 ? [ a ] : []; return x * y < 0 ? [ ...here, [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * x / ( x - y ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * x / ( x - y ) ] as Point ] : here; } );

			} );
			const c = line.map( knot ).filter( ( k, i, all ) => k !== all[ ( i + 1 ) % all.length ] );
			if ( c.length > 2 && areaOf( line ) > 0.01 * Math.abs( areaOf( sides ) ) ) cells.push( c );

		}

	}
	return { knots, bars: barsOf( cells ), cells };

}

/** A net of six-sided cells over a ball, with twelve of five sides that nobody notices: each triangle of a body of twenty is parted `count` times. `top`: how it is turned, so many radians, about the upright. */
export function ballOfCells( [ X, Y, Z ]: Readonly<Vec>, radius: number, count: number, top = 0 ): Lattice {

	const g = ( 1 + Math.sqrt( 5 ) ) / 2, raw: Vec[] = [ [ - 1, g, 0 ], [ 1, g, 0 ], [ - 1, - g, 0 ], [ 1, - g, 0 ], [ 0, - 1, g ], [ 0, 1, g ], [ 0, - 1, - g ], [ 0, 1, - g ], [ g, 0, - 1 ], [ g, 0, 1 ], [ - g, 0, - 1 ], [ - g, 0, 1 ] ], faces = [ [ 0, 11, 5 ], [ 0, 5, 1 ], [ 0, 1, 7 ], [ 0, 7, 10 ], [ 0, 10, 11 ], [ 1, 5, 9 ], [ 5, 11, 4 ], [ 11, 10, 2 ], [ 10, 7, 6 ], [ 7, 1, 8 ], [ 3, 9, 4 ], [ 3, 4, 2 ], [ 3, 2, 6 ], [ 3, 6, 8 ], [ 3, 8, 9 ], [ 4, 9, 5 ], [ 2, 4, 11 ], [ 6, 2, 10 ], [ 8, 6, 7 ], [ 9, 8, 1 ] ];
	// ( one of its triangles lies level on top: the crown is then a ring of cells as round as they come )
	const up = unit( [ 0, 1, 2 ].map( ( e ) => faces[ 0 ].reduce( ( t, k ) => t + raw[ k ][ e ], 0 ) ) as Vec ), side = unit( cross( up, [ 0, 0, 1 ] ) ), front = cross( side, up ), c = Math.cos( top ), s = Math.sin( top ), turned = ( p: Vec ): Vec => { const x = dot( p, side ), y = dot( p, up ), z = dot( p, front ); return unit( [ c * x + s * z, y, c * z - s * x ] ); }, points: Vec[] = [], known = new Map<string, number>(), three: number[][] = [];
	const point = ( p: Vec ) => { const q = unit( p ), name = q.map( ( v ) => Math.round( v * 1e5 ) ).join(); let k = known.get( name ); if ( k === undefined ) known.set( name, k = points.push( q ) - 1 ); return k; };
	for ( const f of faces ) {

		const [ a, b, d ] = f.map( ( k ) => turned( raw[ k ] ) ), on = ( i: number, j: number ) => point( [ 0, 1, 2 ].map( ( e ) => a[ e ] * ( count - i - j ) + b[ e ] * i + d[ e ] * j ) as Vec );
		for ( let i = 0; i < count; i ++ ) for ( let j = 0; j < count - i; j ++ ) { three.push( [ on( i, j ), on( i + 1, j ), on( i, j + 1 ) ] ); if ( i + j < count - 1 ) three.push( [ on( i + 1, j ), on( i + 1, j + 1 ), on( i, j + 1 ) ] ); }

	}
	// ( the middles of the triangles round each point are the corners of its cell )
	const knots = three.map( ( t ) => { const look = unit( [ 0, 1, 2 ].map( ( e ) => t.reduce( ( v, k ) => v + points[ k ][ e ], 0 ) ) as Vec ); return { at: [ X + radius * look[ 0 ], Y + radius * look[ 1 ], Z + radius * look[ 2 ] ] as Vec, look }; } ), round = points.map( (): number[] => [] );
	three.forEach( ( t, k ) => t.forEach( ( p ) => round[ p ].push( k ) ) );
	const cells = round.map( ( list, p ) => { const n = points[ p ], a = unit( cross( Math.abs( n[ 1 ] ) < 0.9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ], n ) ), b = cross( n, a ), way = ( k: number ) => Math.atan2( dot( knots[ k ].look, b ), dot( knots[ k ].look, a ) ); return [ ...list ].sort( ( q, r ) => way( q ) - way( r ) ); } );
	return { knots, bars: barsOf( cells ), cells };

}

/** How far a place lies on the side a plane looks to, metres. */
export const beyond = ( at: Readonly<Vec>, look: Readonly<Vec> ): ( k: Lattice[ 'knots' ][ 0 ] ) => number => { const n = unit( look ); return ( k ) => dot( less( k.at, at ), n ); };
/** The circle in which two balls meet, if they do: its middle, the way from the first to the second, its radius. */
export function meeting( [ x, y, z, r ]: readonly [ number, number, number, number ], [ a, b, c, q ]: readonly [ number, number, number, number ] ): { at: Vec; way: Vec; radius: number } | undefined {

	const d: Vec = [ a - x, b - y, c - z ], l = Math.hypot( ...d ), t = ( l * l + r * r - q * q ) / 2 / l;
	return l > 0 && l < r + q && Math.abs( t ) < r ? { at: [ x + d[ 0 ] / l * t, y + d[ 1 ] / l * t, z + d[ 2 ] / l * t ], way: unit( d ), radius: Math.sqrt( r * r - t * t ) } : undefined;

}
/** What is left of a net where every one of some fields is above 0 ( `beyond` a plane, within an outline ): a cell on the border is cut, and a bar closes it there. */
export function clippedNet( net: Lattice, kept: ReadonlyArray<( k: Lattice[ 'knots' ][ 0 ] ) => number> ): Lattice {

	const knots = [ ...net.knots ];
	let cells = net.cells;
	for ( const field of kept ) {

		const side = knots.map( field ), cutAt = new Map<string, number>();
		cells = cells.flatMap( ( c ) => {

			const out: number[] = [];
			c.forEach( ( a, i ) => {

				const b = c[ ( i + 1 ) % c.length ];
				if ( side[ a ] >= 0 ) out.push( a );
				if ( ( side[ a ] >= 0 ) === ( side[ b ] >= 0 ) ) return;
				const name = a < b ? `${ a } ${ b }` : `${ b } ${ a }`;
				let k = cutAt.get( name );
				if ( k === undefined ) { const t = side[ a ] / ( side[ a ] - side[ b ] ), mix = ( p: Readonly<Vec>, q: Readonly<Vec> ) => [ 0, 1, 2 ].map( ( e ) => p[ e ] + ( q[ e ] - p[ e ] ) * t ) as Vec, [ oa, ob ] = [ knots[ a ].on, knots[ b ].on ], on: Point | undefined = oa && ob && [ oa[ 0 ] + ( ob[ 0 ] - oa[ 0 ] ) * t, oa[ 1 ] + ( ob[ 1 ] - oa[ 1 ] ) * t ]; cutAt.set( name, k = knots.push( { at: mix( knots[ a ].at, knots[ b ].at ), look: unit( mix( knots[ a ].look, knots[ b ].look ) ), ...on ? { on } : {} } ) - 1 ); side.push( 0 ); }
				out.push( k );

			} );
			// ( a sliver is no cell )
			const area = out.reduce( ( t, k, i ) => { const o = knots[ out[ 0 ] ].at, w = cross( less( knots[ k ].at, o ), less( knots[ out[ ( i + 1 ) % out.length ] ].at, o ) ); return [ t[ 0 ] + w[ 0 ], t[ 1 ] + w[ 1 ], t[ 2 ] + w[ 2 ] ] as Vec; }, [ 0, 0, 0 ] as Vec );
			return out.length > 2 && Math.hypot( ...area ) > 0.1 ? [ out ] : [];

		} );

	}
	return { knots, bars: barsOf( cells ), cells };

}

/** A second net under a first, `deep` metres further in, and what braces the two: a knot under the middle of each bar, joined to the others round the same knot of the first and to that. It has no cells of its own. */
export function bracedNet( { knots, bars }: Lattice, deep: number ): { under: Lattice; braces: Lattice } {

	const low: Lattice[ 'knots' ] = bars.map( ( [ a, b ] ) => { const p = knots[ a ], q = knots[ b ], look = unit( [ p.look[ 0 ] + q.look[ 0 ], p.look[ 1 ] + q.look[ 1 ], p.look[ 2 ] + q.look[ 2 ] ] ); return { at: [ 0, 1, 2 ].map( ( e ) => ( p.at[ e ] + q.at[ e ] ) / 2 - deep * look[ e ] ) as Vec, look }; } ), at = knots.map( (): number[] => [] ), under: Array<readonly [ number, number ]> = [], braces: Array<readonly [ number, number ]> = [];
	bars.forEach( ( [ a, b ], k ) => { at[ a ].push( k ); at[ b ].push( k ); } );
	at.forEach( ( list, k ) => { list.forEach( ( b, i ) => { braces.push( [ k, knots.length + b ] ); if ( list.length > 2 || i === 0 && list.length === 2 ) under.push( [ b, list[ ( i + 1 ) % list.length ] ] ); } ); } );
	return { under: { knots: low, bars: under, cells: [] }, braces: { knots: [ ...knots, ...low ], bars: braces, cells: [] } };

}
