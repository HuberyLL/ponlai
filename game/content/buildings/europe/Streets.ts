// A street of cobbles: river stones set on end, one against the other, falling from both sides to a gutter of
// flat stones that runs along its middle. It follows any line, as broad as is asked for.
import { clipped } from '../Fitted.ts';
import type { MasonryBlock as Block, Point, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { block, carved, jog } from '../Laying.ts';
import { BROAD, EUROPE_STONES, cellOf, middle, rounded } from './Stones.ts';

export interface Street { wide: number; /** breadth of the gutter */ gutter?: number; /** how much it rises to either side, a metre of breadth */ fall?: number; /** how high its gutter lies */ level?: number }

const { cobbles, ground, flag } = EUROPE_STONES, APART = 0.076;
const GUTTER: Omit<Block, 'size'> = { ...flag, edge: [ 0.005, 0.016 ], sides: undefined, skin: { ...cobbles[ 0 ][ 0 ].skin, differ: 0.25 }, ragged: { size: 0.06, high: 0.0024 }, chips: { ...flag.chips!, per: 9 } };

/** Lays a street along a line of places on the ground, ( x, z ). */
export function cobbled( s: Structure, line: readonly Point[], { wide, gutter = 0.34, fall = 0.075, level = 0 }: Street ): void {

	const legs = line.slice( 1 ).map( ( b, i ) => { const a = line[ i ], long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), way: Point = [ ( b[ 0 ] - a[ 0 ] ) / long, ( b[ 1 ] - a[ 1 ] ) / long ]; return { a, long, way, side: [ - way[ 1 ], way[ 0 ] ] as Point, first: i === 0, last: i === line.length - 2 }; } );
	/** which leg a place belongs to, how far along it and to its side it lies; null: before the street begins or behind its end */
	const near = ( x: number, z: number ) => {

		let best: { leg: typeof legs[ 0 ]; t: number; d: number; far: number } | null = null;
		for ( const leg of legs ) {

			const u = x - leg.a[ 0 ], v = z - leg.a[ 1 ], t = u * leg.way[ 0 ] + v * leg.way[ 1 ], d = u * leg.side[ 0 ] + v * leg.side[ 1 ], over = Math.max( 0, - t, t - leg.long ), far = Math.hypot( d, over );
			if ( ( leg.first && t < 0 ) || ( leg.last && t > leg.long ) ) continue;
			if ( ! best || far < best.far ) best = { leg, t, d, far };

		}
		return best;

	}, half = wide / 2, low = gutter / 2, height = ( far: number ) => level + Math.max( 0, far - low ) * fall;
	const xs = line.map( ( p ) => p[ 0 ] ), zs = line.map( ( p ) => p[ 1 ] ), x0 = Math.min( ...xs ) - half, z0 = Math.min( ...zs ) - half, nx = Math.ceil( ( Math.max( ...xs ) + half - x0 ) / APART ), row = APART * 0.87, nz = Math.ceil( ( Math.max( ...zs ) + half - z0 ) / row );
	// (rows of places, each somewhere near where it would stand if they were even)
	const at = Array.from( { length: nz + 1 }, ( _, j ) => Array.from( { length: nx + 1 }, ( _u, i ): Point => [ x0 + ( i + ( j % 2 ) / 2 ) * APART + jog( s, 0.46 * APART ), z0 + j * row + jog( s, 0.46 * row ) ] ) );
	for ( let j = 0; j <= nz; j ++ ) for ( let i = 0; i <= nx; i ++ ) {

		const p = at[ j ][ i ], where = near( p[ 0 ], p[ 1 ] );
		if ( ! where || where.far > half || where.far < low ) continue;
		const round = [ p ];
		for ( let b = Math.max( 0, j - 3 ); b <= Math.min( nz, j + 3 ); b ++ ) for ( let a = Math.max( 0, i - 3 ); a <= Math.min( nx, i + 3 ); a ++ ) if ( a !== i || b !== j ) round.push( at[ b ][ a ] );
		const { leg, d } = where, e = d < 0 ? - 1 : 1, off = leg.a[ 0 ] * leg.side[ 0 ] + leg.a[ 1 ] * leg.side[ 1 ], out: Point = [ e * leg.side[ 0 ], e * leg.side[ 1 ] ];
		let room = cellOf( round, 0, 0.24, 0.004 );
		if ( room.length > 2 ) room = clipped( room, out, e * off + half );
		if ( room.length > 2 ) room = clipped( room, [ - out[ 0 ], - out[ 1 ] ], - e * off - low - 0.002 );
		if ( room.length < 3 ) continue;
		// (each is set on end with its broad side along the room its neighbours leave it: how that is spread about its middle says how long and how broad it is)
		const c = middle( room ), rim = rounded( room, 0.02 ), [ xx, yy, xy ] = rim.reduce( ( t, [ a, b ] ) => [ t[ 0 ] + ( a - c[ 0 ] ) ** 2, t[ 1 ] + ( b - c[ 1 ] ) ** 2, t[ 2 ] + ( a - c[ 0 ] ) * ( b - c[ 1 ] ) ], [ 0, 0, 0 ] ).map( ( t ) => t / rim.length ), turn = 0.5 * Math.atan2( 2 * xy, xx - yy ), root = Math.hypot( ( xx - yy ) / 2, xy ), long = 2 * Math.sqrt( 2 * ( ( xx + yy ) / 2 + root ) ), broad = 2 * Math.sqrt( 2 * Math.max( 1e-9, ( xx + yy ) / 2 - root ) );
		// (a sliver has its middle anywhere)
		if ( broad < 0.03 || Math.hypot( c[ 0 ] - p[ 0 ], c[ 1 ] - p[ 1 ] ) > 0.1 ) continue;
		const shape = broad / long > 0.84 ? 0 : broad / long > 0.67 ? 1 : 2, tone = [ 0, 0, 0, 1, 1, 2, 2, 3 ][ Math.floor( 8 * s.rng() ) ], size = 1.1 * Math.sqrt( long * broad / ( BROAD[ shape ][ 0 ] * BROAD[ shape ][ 1 ] ) );
		s.place( carved( s, `cobble ${ tone } ${ shape }`, cobbles[ tone ][ shape ], 5 ), [ c[ 0 ], height( Math.min( half, near( c[ 0 ], c[ 1 ] )?.far ?? where.far ) ) + 0.008 - 0.06 * size + jog( s, 0.008 ), c[ 1 ] ], [ Math.cos( turn ), jog( s, 0.1 ), Math.sin( turn ) ], [ jog( s, 0.1 ), 1, jog( s, 0.1 ) ], { size, older: jog( s, 0.25 ) } );

	}
	// ---- what they stand in, in small squares that follow the fall; and the gutter
	const across = Math.max( 1, Math.round( ( half - low ) / 0.18 ) ), broad = ( half - low ) / across, deep = 0.05;
	for ( const leg of legs ) {

		const more = legs.length > 1 ? half : 0, n = Math.max( 1, Math.round( ( leg.long + ( leg.first ? 0 : more ) + ( leg.last ? 0 : more ) ) / 0.18 ) ), from = leg.first ? 0 : - more, each = ( leg.long + ( leg.last ? 0 : more ) - from ) / n, spot = ( t: number, d: number, y: number ): Vec => [ leg.a[ 0 ] + leg.way[ 0 ] * t + leg.side[ 0 ] * d, y, leg.a[ 1 ] + leg.way[ 1 ] * t + leg.side[ 1 ] * d ], along: Vec = [ leg.way[ 0 ], 0, leg.way[ 1 ] ];
		for ( let k = 0; k < n; k ++ ) for ( const e of [ - 1, 1 ] ) for ( let q = 0; q < across; q ++ ) {

			const t = from + ( k + 0.5 ) * each, d = low + ( q + 0.5 ) * broad, p = spot( t, e * d, 0 ), own = near( p[ 0 ], p[ 2 ] ), inside = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ].every( ( [ a, b ] ) => { const c = spot( t + 0.48 * a * each, e * ( d + 0.48 * b * broad ), 0 ), far = near( c[ 0 ], c[ 2 ] )?.far ?? 0; return far < half + 0.02 && far > low - 0.02; } );
			// (at a turn those of the other leg go on, and none lies outside the street or under the gutter)
			if ( ! own || own.far < d - 0.1 || ! inside ) continue;
			p[ 1 ] = height( own.far ) - 0.013 - deep / 2;
			s.place( block( s, 'street bed', { ...ground, size: [ Math.round( 1e3 * each ) / 1e3 + 0.003, deep, Math.round( 1e3 * broad ) / 1e3 + 0.003 ] }, 3 ), p, along, [ - e * fall * leg.side[ 0 ], 1, - e * fall * leg.side[ 1 ] ] );

		}
		s.place( block( s, 'gutter bed', { ...ground, size: [ Math.round( 1e2 * leg.long ) / 1e2, 0.05, gutter + 0.02 ] }, 1 ), spot( leg.long / 2, 0, level - 0.057 ), along, [ 0, 1, 0 ] );
		// (its two rows meet those of the next leg on the line that halves the turn)
		const turned = ( to: typeof leg | undefined, e: number, k: number ) => to ? k * e * Math.tan( Math.atan2( leg.way[ 0 ] * to.way[ 1 ] - leg.way[ 1 ] * to.way[ 0 ], leg.way[ 0 ] * to.way[ 0 ] + leg.way[ 1 ] * to.way[ 1 ] ) / 2 ) * low / 2 : 0, index = legs.indexOf( leg );
		for ( const e of [ - 1, 1 ] ) for ( let t = turned( legs[ index - 1 ], e, - 1 ), end = leg.long - turned( legs[ index + 1 ], e, 1 ); t < end - 0.04; ) {

			const left = end - t, l = left < 0.42 ? ( left > 0.36 ? left / 2 : left ) : Math.min( left, 0.2 + 0.03 * Math.round( 5 * s.rng() ) ), stone: Block = { ...GUTTER, size: [ Math.round( 1e2 * l ) / 1e2 - 0.012, 0.07, low - 0.01 ] };
			s.place( block( s, 'gutter stone', stone, 4 ), spot( t + l / 2, e * low / 2, level - 0.043 + jog( s, 0.003 ) ), along, [ - e * 0.1 * leg.side[ 0 ] + jog( s, 0.012 ), 1, - e * 0.1 * leg.side[ 1 ] + jog( s, 0.012 ) ], { older: jog( s, 0.2 ) } );
			t += l;

		}

	}

}
