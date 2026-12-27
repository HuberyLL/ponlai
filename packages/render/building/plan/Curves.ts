// The ways a surface's curves are drawn ( Surfaces.ts ): turned about an upright, stretched and twisted as it goes up,
// bowed between two places, laid on a ball, a section taken along a path, the outline of what flows into one another,
// and any of these mirrored.
//
// Every one of them gives a row of curves and nothing else. A thing that is drawn otherwise still is drawn: its
// curves can be written down by hand beside these.
import { type Vec, cross, dot, unit } from '../../vegetation/grown/Axis.ts';
import type { Point } from '../../making/Drawing.ts';
import { type Curved, type End, type Rim, curveThrough } from './Surfaces.ts';

/** A level ring, half as long as `rx` and `rz` say, `n` places, begun in front ( toward z ) and going to the right as one sees it from outside. `turn`: how far it is turned, radians, to the right; `power`: 2 an oval, more and it comes nearer to an oblong. `arc`: only from one angle to another, both ends then being given. */
export function ring( [ x, y, z ]: Readonly<Vec>, rx: number, rz: number, n = 16, { turn = 0, power = 2, arc }: { turn?: number; power?: number; arc?: readonly [ number, number ] } = {} ): Vec[] {

	const c = Math.cos( turn ), s = Math.sin( turn ), bent = ( v: number ) => Math.sign( v ) * Math.abs( v ) ** ( 2 / power );
	return Array.from( { length: n }, ( _, k ): Vec => { const a = arc ? arc[ 0 ] + ( arc[ 1 ] - arc[ 0 ] ) * k / ( n - 1 ) : k / n * 2 * Math.PI, p = rx * bent( Math.sin( a ) ), q = rz * bent( Math.cos( a ) ); return [ x + p * c + q * s, y, z + q * c - p * s ]; } );

}

/** A body of rings: how far out its side lies at each height, the lowest first. `squash`: how deep it is by its breadth; `wound`: how far a ring is turned at the height of each, radians. */
export const turnedBody = ( side: readonly Point[], { at: [ x, y, z ] = [ 0, 0, 0 ], squash = 1, n = 16, wound, arc, power }: { at?: Readonly<Vec>; squash?: number; n?: number; wound?: readonly number[]; arc?: readonly [ number, number ]; power?: number } = {} ): Vec[][] => side.map( ( [ r, h ], k ) => ring( [ x, y + h, z ], r, r * squash, n, { turn: wound?.[ k ], arc, power } ) );

/** A line from one place to another that stands out by `rise` in its middle toward `way`: a piece of a circle as near as it can be. `lean`: where its highest place lies, 0.5 the middle. */
export function bow( from: Readonly<Vec>, to: Readonly<Vec>, rise: number, n = 7, way: Readonly<Vec> = [ 0, 1, 0 ], lean = 0.5 ): Vec[] {

	const half = Math.hypot( to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ) / 2, d = unit( [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ] ), k = dot( way, d ), up = unit( [ way[ 0 ] - k * d[ 0 ], way[ 1 ] - k * d[ 1 ], way[ 2 ] - k * d[ 2 ] ] ), h = Math.abs( rise ), r = ( half * half + h * h ) / 2 / Math.max( 1e-6, h ), full = 2 * Math.atan2( h, half );
	return Array.from( { length: n }, ( _, i ): Vec => {

		const t = i / ( n - 1 ), a = h < 1e-6 ? 0 : full * ( 2 * t - 1 ), x = h < 1e-6 ? half * ( 2 * t - 1 ) : r * Math.sin( a ), y = h < 1e-6 ? 0 : Math.sign( rise ) * ( r * Math.cos( a ) - r + h ), s = x + ( lean - 0.5 ) * 2 * half * Math.max( 0, 1 - ( x / half ) ** 2 );
		return [ 0, 1, 2 ].map( ( e ) => ( from[ e ] + to[ e ] ) / 2 + d[ e ] * s + up[ e ] * y ) as Vec;

	} );

}

/** Lines over a ball: from each place of one line to the place of another that belongs to it, along great circles, `n` lines from the first to the last. */
export function overBall( at: Readonly<Vec>, first: readonly Vec[], last: readonly Vec[], n = 7 ): Vec[][] {

	const from = first.map( ( p ) => [ p[ 0 ] - at[ 0 ], p[ 1 ] - at[ 1 ], p[ 2 ] - at[ 2 ] ] as Vec ), to = last.map( ( p ) => [ p[ 0 ] - at[ 0 ], p[ 1 ] - at[ 1 ], p[ 2 ] - at[ 2 ] ] as Vec );
	return Array.from( { length: n }, ( _, k ) => from.map( ( a, i ): Vec => {

		const b = to[ i ], t = k / ( n - 1 ), R = Math.hypot( ...a ), u = unit( a ), v = unit( b ), w = cross( u, v ), s = Math.hypot( ...w ), ang = Math.atan2( s, dot( u, v ) );
		if ( s < 1e-9 ) return [ at[ 0 ] + a[ 0 ], at[ 1 ] + a[ 1 ], at[ 2 ] + a[ 2 ] ];
		const p = Math.sin( ( 1 - t ) * ang ) / s, q = Math.sin( t * ang ) / s, r = R + ( Math.hypot( ...b ) - R ) * t;
		return [ at[ 0 ] + r * ( p * u[ 0 ] + q * v[ 0 ] ), at[ 1 ] + r * ( p * u[ 1 ] + q * v[ 1 ] ), at[ 2 ] + r * ( p * u[ 2 ] + q * v[ 2 ] ) ];

	} ) );

}

/** Every place twice: a line of corners. */
export const cornered = <T>( line: readonly T[] ): T[] => line.flatMap( ( p ) => [ p, p ] );
/** A section taken along a path, whatever way that bends: a ramp with its parapets, a parapet, the deck of a bridge. A place of the section lies so far to the right of the way it goes and so high over it; drawn upward it looks to that side. `n`: at how many places of the path. */
export function ribbon( path: readonly Vec[], section: readonly Point[] | ( ( t: number ) => readonly Point[] ), n = 24, closed = false ): Vec[][] {

	const line = curveThrough( path, closed ), e = 0.002, frames = Array.from( { length: n }, ( _, k ) => { const t = closed ? k / n : k / ( n - 1 ), a = line( closed ? t - e : Math.max( 0, t - e ) ), b = line( closed ? t + e : Math.min( 1, t + e ) ), l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) || 1; return { at: line( t ), out: [ - ( b[ 2 ] - a[ 2 ] ) / l, ( b[ 0 ] - a[ 0 ] ) / l ] as const, of: typeof section === 'function' ? section( t ) : section }; } );
	return frames[ 0 ].of.map( ( _, j ) => frames.map( ( { at: [ x, y, z ], out: [ ox, oz ], of } ): Vec => [ x + ox * of[ j ][ 0 ], y + of[ j ][ 1 ], z + oz * of[ j ][ 0 ] ] ) );

}

/** The lines round where a field is above 0, each with its inside to its left as one looks down on it, so that seen from outside it goes to the right: the edge of a floor that several round ones flow into. `step`: how fine it is looked at, metres; `n`: how many places each is given with. */
export function outlines( field: ( x: number, z: number ) => number, [ x0, x1, z0, z1 ]: readonly [ number, number, number, number ], step: number, n: number | ( ( long: number ) => number ) ): Point[][] {

	const nx = Math.ceil( ( x1 - x0 ) / step ), nz = Math.ceil( ( z1 - z0 ) / step ), of = Array.from( { length: ( nx + 1 ) * ( nz + 1 ) }, ( _, k ) => field( x0 + ( k % ( nx + 1 ) ) * step, z0 + Math.floor( k / ( nx + 1 ) ) * step ) ), next = new Map<string, string>(), spot = new Map<string, Point>();
	// ( each side of a square of the grid that the line goes through has one place, known by the two corners it lies between )
	const side = ( a: number, b: number ): string => { const [ p, q ] = a < b ? [ a, b ] : [ b, a ], name = `${ p } ${ q }`; if ( ! spot.has( name ) ) { const t = of[ p ] / ( of[ p ] - of[ q ] ), at = ( k: number ): Point => [ x0 + ( k % ( nx + 1 ) ) * step, z0 + Math.floor( k / ( nx + 1 ) ) * step ], [ px, pz ] = at( p ), [ qx, qz ] = at( q ); spot.set( name, [ px + ( qx - px ) * t, pz + ( qz - pz ) * t ] ); } return name; };
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const a = j * ( nx + 1 ) + i, four = [ a, a + 1, a + nx + 2, a + nx + 1 ], ins: string[] = [], outs: string[] = [];
		four.forEach( ( p, k ) => { const q = four[ ( k + 1 ) % 4 ]; if ( of[ p ] > 0 && of[ q ] <= 0 ) outs.push( side( p, q ) ); if ( of[ p ] <= 0 && of[ q ] > 0 ) ins.push( side( p, q ) ); } );
		ins.forEach( ( f, k ) => next.set( outs[ outs.length > 1 ? 1 - k : k ], f ) );

	}
	const all: Point[][] = [];
	while ( next.size ) {

		const loop: Vec[] = [];
		for ( let k: string | undefined = next.keys().next().value; k !== undefined; ) { const p = spot.get( k )!, to: string | undefined = next.get( k ); next.delete( k ); loop.push( [ p[ 0 ], 0, p[ 1 ] ] ); k = to !== undefined && next.has( to ) ? to : undefined; }
		if ( loop.length < 8 ) continue;
		// ( the stairs of the grid are gone once it is told by fewer places, each the middle of its neighbours )
		const calm = loop.map( ( _, k ) => { const w = [ - 2, - 1, 0, 1, 2 ].map( ( d ) => loop[ ( k + d + loop.length ) % loop.length ] ); return [ w.reduce( ( t, p ) => t + p[ 0 ], 0 ) / 5, 0, w.reduce( ( t, p ) => t + p[ 2 ], 0 ) / 5 ] as Vec; } ), line = curveThrough( calm, true ), long = calm.reduce( ( t, p, k ) => t + Math.hypot( p[ 0 ] - calm[ ( k + 1 ) % calm.length ][ 0 ], p[ 2 ] - calm[ ( k + 1 ) % calm.length ][ 2 ] ), 0 ), m = typeof n === 'number' ? n : n( long );
		all.push( Array.from( { length: m }, ( _, k ): Point => { const p = line( k / m ); return [ p[ 0 ], p[ 2 ] ]; } ) );

	}
	return all;

}

const OTHER: Readonly<Record<Rim, Rim>> = { first: 'first', last: 'last', left: 'right', right: 'left' };
/** The same on the other side of the plane where `x` ( or `z` ) is `at`, its outside outside. */
export function mirroredSurface( s: Curved, axis: 'x' | 'z' = 'x', at = 0 ): Curved {

	const e = axis === 'x' ? 0 : 2, over = ( p: Vec ): Vec => { const q: Vec = [ p[ 0 ], p[ 1 ], p[ 2 ] ]; q[ e ] = 2 * at - q[ e ]; return q; }, back = ( p: Point ): Point => [ 1 - p[ 0 ], p[ 1 ] ], turnedRound = ( r?: readonly [ number, number ] ): readonly [ number, number ] | undefined => r && [ 1 - r[ 1 ], 1 - r[ 0 ] ];
	// ( a curve that closes on itself keeps its first place where it was )
	const line = ( l: readonly Vec[] ) => { const m = l.map( over ).reverse(); return s.round ? [ m[ m.length - 1 ], ...m.slice( 0, - 1 ) ] : m; };
	return {
		...s, lines: s.lines.map( line ), ...s.ends ? { ends: { first: s.ends.first, last: s.ends.last, left: s.ends.right as End, right: s.ends.left as End } } : {}, ...s.rims ? { rims: s.rims.map( ( r ) => OTHER[ r ] ) } : {}, ...s.cuts ? { cuts: s.cuts.map( ( c ) => ( { ...c, line: c.line.map( back ).reverse() } ) ) } : {},
		...s.ribs ? { ribs: s.ribs.map( ( r ) => r.way === 'across' ? { ...r, row: turnedRound( r.row ), grows: r.grows && [ ...r.grows ].reverse() } : { ...r, run: turnedRound( r.run ), deep: [ ...r.deep ].reverse(), wide: [ ...r.wide ].reverse(), out: r.out && [ ...r.out ].reverse() } ) } : {},
		...s.nets ? { nets: s.nets.map( ( n ) => ( { ...n, net: { ...n.net, lean: n.net.lean && - n.net.lean, within: n.net.within && [ 1 - n.net.within[ 1 ], 1 - n.net.within[ 0 ], n.net.within[ 2 ], n.net.within[ 3 ] ] as const } } ) ) } : {}, ...s.trails ? { trails: s.trails.map( ( t ) => ( { ...t, line: t.line.map( back ).reverse() } ) ) } : {},
	};

}

/** A band bent to an arch that stands on `level`: the circle it lies on, and its section as places along the way the circle looks and out from it, metres. */
export function hoop( { at, way, radius }: { at: Readonly<Vec>; way: Readonly<Vec>; radius: number }, section: readonly Point[], level: number, count = 25 ): Vec[][] {

	const side = unit( [ way[ 2 ], 0, - way[ 0 ] ] ), up = cross( way, side ), from = Math.asin( Math.max( - 1, Math.min( 1, ( level - at[ 1 ] ) / radius / up[ 1 ] ) ) );
	return section.map( ( [ along, out ] ) => Array.from( { length: count }, ( _, k ): Vec => { const w = from + ( Math.PI - 2 * from ) * k / ( count - 1 ), a = ( radius + out ) * Math.cos( w ), b = ( radius + out ) * Math.sin( w ); return [ at[ 0 ] + a * side[ 0 ] + b * up[ 0 ] + along * way[ 0 ], at[ 1 ] + b * up[ 1 ] + along * way[ 1 ], at[ 2 ] + a * side[ 2 ] + b * up[ 2 ] + along * way[ 2 ] ]; } ) );

}
