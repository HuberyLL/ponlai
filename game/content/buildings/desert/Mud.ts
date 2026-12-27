// Walls of earth with a coat put on by hand: no edge is sharp, no face is level, and every wall is thicker at
// its foot than at its head.
//
// Such a wall is not laid of pieces. Its face, its rounded head and a little of what is behind that are one sheet
// that runs round the corner as far as the line where the next wall's begins, so a tower is four sheets without a
// seam. An opening is a hole with a soft lip and a sheet of its own round its sides.
import { type Structure, type ThinSheet, type MadeVec as Vec, growSheet } from '../../../../packages/render/making.ts';
import { type Area, type Hole, type Spot, type Wall, archArea, straightened, within } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { Y, from, seenBy } from '../Laying.ts';
import { keyed } from './Fields.ts';

/** `lean`: how much thinner to its outside a wall is for every metre of its height; `round`: how round its corners are, `head` its head, `lip` the edge of an opening, metres; `sunk`: how deep a blind opening goes; `drawn`: the head follows the line the wall says instead of lying level at its highest place; `swells`: how far the hand has left it uneven, over what length, metres. */
export interface MudKit { as: 'mud'; look: ThinSheet; swells: ReadonlyArray<{ long: number; high: number }>; lean: number; round: number; head: number; lip: number; sunk: number; variants?: number; drawn?: boolean }

const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], meet = ( a: Vec, b: Vec ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ) < 0.03;
/** One side of a wall: walked with that side to the right; `turns`: how far the wall turns at its two ends toward the other hand, radians, less than 0 the other way, or null where it ends free. */
interface Side { at: Vec; d: Vec; o: Vec; long: number; high: number; half: number; turns: [ number | null, number | null ]; holes: Hole[]; line?: Spot[] }

/** An opening's outline on the face, its middle at 0 and its foot at the height it has, `out` metres larger; an oblong's corners are cut round. */
export function outlineIn( { wide, foot, head, arch, rise = 0 }: Hole, out = 0, round = 0.07 ): Spot[] {

	if ( arch && rise ) return archArea( { arch, wide, foot: foot - out, spring: head, rise }, 0, out );
	const w = wide / 2 + out, r = Math.min( round + out, 0.9 * w, ( head - foot ) / 2 ), ring: Spot[] = [];
	for ( const [ x, y, a ] of [ [ w - r, foot - out + r, - 90 ], [ w - r, head + out - r, 0 ], [ - w + r, head + out - r, 90 ], [ - w + r, foot - out + r, 180 ] ] ) for ( let k = 0; k <= 4; k ++ ) { const t = ( a + 22.5 * k ) * Math.PI / 180; ring.push( [ x + r * Math.cos( t ), y + r * Math.sin( t ) ] ); }
	return ring;

}

/** The sheet of one side. `both`: the other side has one too, and they meet in the middle of the head. */
function sideOf( s: Structure, name: string, { look, swells, lean, round, head: headRound, lip, sunk, variants = 2 }: MudKit, side: Side, both: boolean, blind: ( h: Hole ) => boolean ): void {

	const { at, d, long, high, half, turns, holes } = side, n = seenBy( s, look ), top = half - lean * high, rh = Math.max( 0.02, Math.min( headRound, 0.9 * Math.max( 0.03, top ), 0.8 * high ) ), down = both ? 0 : 0.7, level = Math.max( 0.001, top - rh ), rise = high - rh, quarter = rh * Math.PI / 2;
	/** ( how far out and how high it is, so far up it ) */
	const up = ( t: number ): [ number, number ] => {

		if ( t <= rise ) return [ half - lean * t, t ];
		if ( t <= rise + quarter ) { const a = ( t - rise ) / rh; return [ top - rh * ( 1 - Math.cos( a ) ) + lean * rh * ( 1 - a / 1.5708 ), rise + rh * Math.sin( a ) ]; }
		const u = t - rise - quarter;
		if ( u <= level ) return [ level - u, high ];
		const w = u - level;
		return w <= level ? [ - w, high ] : w <= level + quarter ? [ - level - rh * Math.sin( ( w - level ) / rh ), high - rh * ( 1 - Math.cos( ( w - level ) / rh ) ) ] : [ - level - rh, high - rh - ( w - level - quarter ) ];

	}, all = rise + quarter + level + ( both ? 0 : level + quarter + down );
	// (at each end: how far the face goes on past the wall's middle line, for each metre it lies out from that; the arc round the corner)
	const ends = turns.map( ( t ) => t === null ? { t: 0, a: Math.PI / 2, free: true, hand: 1 } : { t: Math.tan( t / 2 ), a: Math.abs( t ) / 2, free: false, hand: Math.sign( t ) || 1 } ), core = half - round, arcs = ends.map( ( e ) => e.free ? Math.max( 0.02, half ) + round * 0.57 : Math.max( 1e-4, round * e.a ) ), body = Math.max( 0.05, long + ends[ 0 ].t * half + ends[ 1 ].t * half - ends.reduce( ( v, e ) => v + ( e.free ? round : round * Math.tan( e.a ) ), 0 ) ), whole = arcs[ 0 ] + body + arcs[ 1 ];
	/** a place so far along it, its face lying `h` out from the middle line */
	const along = ( u: number, h: number ): [ number, number ] => {

		const r = Math.max( 0, Math.min( round, Math.abs( h ) - ( core > 0 ? core : 0 ) ) ), first = ends[ 0 ], last = ends[ 1 ], x0 = first.free ? r : - first.t * h + r * Math.tan( first.a ), x1 = first.free && last.free ? long - r : last.free ? long - r : long + last.t * h - r * Math.tan( last.a );
		const bend = ( e: typeof first, k: number ): [ number, number ] => { if ( ! e.free ) return [ r * Math.sin( k * e.a ), - e.hand * r * ( 1 - Math.cos( k * e.a ) ) ]; const line = Math.max( 0, Math.abs( h ) - r ), arc = r * Math.PI / 2, t = k * ( arc + line ), g = Math.sign( h ) || 1; return t <= arc && r > 0 ? [ r * Math.sin( t / r ), - g * r * ( 1 - Math.cos( t / r ) ) ] : [ r, - g * ( r + t - arc ) ]; };
		if ( u < arcs[ 0 ] ) { const [ a, b ] = bend( first, 1 - u / arcs[ 0 ] ); return [ x0 - a, h + b ]; }
		if ( u > arcs[ 0 ] + body ) { const [ a, b ] = bend( last, ( u - arcs[ 0 ] - body ) / arcs[ 1 ] ); return [ x1 + a, h + b ]; }
		return [ x0 + ( x1 - x0 ) * ( u - arcs[ 0 ] ) / body, h ];

	}, onFace = ( x: number ) => arcs[ 0 ] + x + ends[ 0 ].t * half - ( ends[ 0 ].free ? round : round * Math.tan( ends[ 0 ].a ) );
	/** ( under a head that is drawn as a line what would lie over it is pushed down to it ) */
	const { line } = side, drawn = ( x: number, y: number ) => { if ( ! line ) return y; let k = 1; while ( k < line.length - 1 && line[ k ][ 0 ] < x ) k ++; const [ a, b ] = [ line[ k - 1 ], line[ k ] ], t = Math.max( 0, Math.min( 1, ( x - a[ 0 ] ) / Math.max( 1e-6, b[ 0 ] - a[ 0 ] ) ) ), foot = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t - rh; return y <= foot ? y : foot + rh * ( y - foot ) / Math.max( 1e-6, high - foot ); };
	const cuts: Area[] = holes.map( ( h ) => ( { corners: outlineIn( h, lip ).map( ( [ x, y ] ): Spot => [ onFace( h.at + x ), y ] ), holes: [] } ) ), boxes = cuts.map( ( { corners } ) => [ Math.min( ...corners.map( ( p ) => p[ 0 ] ) ), Math.max( ...corners.map( ( p ) => p[ 0 ] ) ), Math.min( ...corners.map( ( p ) => p[ 1 ] ) ), Math.max( ...corners.map( ( p ) => p[ 1 ] ) ) ] );
	const hole = ( u: number, t: number ) => cuts.reduce( ( v, c, k ) => { const [ a, b, e, f ] = boxes[ k ], far = Math.max( a - u, u - b, e - t, t - f ); return Math.max( v, far > 0.3 ? - far : within( c, u, t ) ); }, - 1 );
	s.place( s.kind( name, [ whole, all, half, both ? 1 : 0, keyed( line ? [ side.turns, holes, long, line ] : [ side.turns, holes, long ] ) ], variants, ( mesh, seed ) => growSheet( mesh, { ...n, unshut: true }, [ whole, all ], ( u, v ) => { const [ h, y ] = up( all / 2 - v ), [ x, z ] = along( u + whole / 2, h ), k = smoothstep( 0, 0.25, whole / 2 - Math.abs( u ) ), w = k * swells.reduce( ( a, q, i ) => a + q.high * noise3( u / q.long + seed % 97, v / q.long, 7.3 * i ), 0 ); return [ x, drawn( x, y ), z + w * Math.sign( h || 1 ) ]; }, seed, cuts.length ? ( u, v ) => hole( u + whole / 2, all / 2 - v ) : undefined ), look ), at, d, Y );
	// (round every opening, from its lip inward)
	for ( const h of holes ) {

		const shut = blind( h ), deep = shut ? sunk : 2 * half - 0.05, ring = outlineIn( h ), wide = outlineIn( h, lip ), m = ring.length, run = [ 0 ];
		for ( let i = 0; i < m; i ++ ) { const [ a, b ] = ring[ i ], [ p, q ] = ring[ ( i + 1 ) % m ]; run.push( run[ i ] + Math.hypot( p - a, q - b ) ); }
		const round = run[ m ], on = ( line: readonly Spot[], t: number ): Spot => { let i = 0; while ( i < m - 1 && run[ i + 1 ] < t ) i ++; const k = Math.max( 0, Math.min( 1, ( t - run[ i ] ) / Math.max( 1e-9, run[ i + 1 ] - run[ i ] ) ) ), a = line[ i ], b = line[ ( i + 1 ) % m ]; return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k ]; };
		s.place( s.kind( `${ name } reveal`, [ deep, half, keyed( { ...h, at: 0 } ) ], 1, ( mesh, seed ) => {

			growSheet( mesh, { ...n, unshut: true, fine: Math.min( n.fine, 0.06 ), waves: n.waves.map( ( w ) => ( { ...w, high: 0.5 * w.high } ) ) }, [ round, deep + 0.03 ], ( u, v ) => { const t = v + ( deep + 0.03 ) / 2, k = Math.min( 1, t / ( lip + 0.03 ) ), a = on( ring, round / 2 - u ), b = on( wide, round / 2 - u ), q = 1 - Math.sin( k * Math.PI / 2 ), x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * q * 1.3, y = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * q * 1.3; return [ x, y, half - lean * y + 0.004 - Math.max( 0, t - 0.03 ) - lip * ( 1 - Math.cos( k * Math.PI / 2 ) ) * 0.3 ]; }, seed );
			if ( shut ) { const xs = ring.map( ( p ) => p[ 0 ] ), ys = ring.map( ( p ) => p[ 1 ] ), w = Math.max( ...xs ) - Math.min( ...xs ) + 0.06, t = Math.max( ...ys ) - Math.min( ...ys ) + 0.06, y0 = Math.min( ...ys ) - 0.03; growSheet( mesh, { ...n, fine: Math.min( n.fine, 0.08 ) }, [ w, t ], ( u, v ) => { const y = y0 + t / 2 - v; return [ u, y, half - lean * y - sunk + 0.02 ]; }, seed + 1 ); }

		}, look ), from( at, d, h.at ), d, Y );

	}

}

/** Coats walls. `blind`: which openings do not go through; walls whose `as` is not `wall` are seen from both sides. */
export function mudded( s: Structure, name: string, kit: MudKit, all: readonly Wall[], blind: ( w: Wall, h: Hole ) => boolean ): void {

	const walls = all.flatMap( ( w ) => w.about ? straightened( w, 0.35, 0.8 ).map( ( q ): Wall => ( { ...w, ...q, about: undefined } ) ) : [ w ] ), wayOf = ( w: Wall ): Vec => { const l = Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] ); return [ ( w.to[ 0 ] - w.from[ 0 ] ) / l, 0, ( w.to[ 2 ] - w.from[ 2 ] ) / l ]; };
	for ( const w of walls ) {

		const d = wayOf( w ), right = cross( d, Y ), long = Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] ), high = Math.max( ...w.head.map( ( h ) => h[ 1 ] ) ), before = walls.find( ( q ) => q !== w && meet( q.to, w.from ) ), next = walls.find( ( q ) => q !== w && meet( q.from, w.to ) ), half = w.thick / 2, line = kit.drawn ? w.head as Spot[] : undefined;
		// (more than 0 where the wall turns away from who stands on its right)
		const turn = ( a: Vec, b: Vec ) => Math.atan2( dot( cross( a, b ), Y ), dot( a, b ) ), turns: [ number | null, number | null ] = [ before ? turn( wayOf( before ), d ) : null, next ? turn( d, wayOf( next ) ) : null ], isFront = ! w.out || dot( w.out, right ) > 0, both = w.as !== 'wall', holes = ( w.holes ?? [] ) as Hole[];
		const front: Side = { at: w.from, d, o: right, long, high, half, turns, holes, line }, back: Side = { at: w.to, d: [ - d[ 0 ], 0, - d[ 2 ] ], o: [ - right[ 0 ], 0, - right[ 2 ] ], long, high, half, turns: [ turns[ 1 ] === null ? null : - turns[ 1 ], turns[ 0 ] === null ? null : - turns[ 0 ] ], holes: holes.map( ( h ) => ( { ...h, at: long - h.at } ) ), line: line?.map( ( [ x, y ] ): Spot => [ long - x, y ] ).reverse() };
		if ( both || isFront ) sideOf( s, name, kit, front, both, ( h ) => blind( w, h ) );
		if ( both || ! isFront ) sideOf( s, name, kit, back, both, ( h ) => blind( w, holes[ back.holes.indexOf( h ) ] ) );

	}

}
