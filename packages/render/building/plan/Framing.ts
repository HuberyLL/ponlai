// A wall of timber: posts and studs, rails between them, braces, and the fields that are left to be filled.
//
// The wall says how long it is, how high, where it opens and where the posts stand that carry; everything else
// is a pattern, the way of a country or a time: close studs with one rail, great square panels, long struts
// that make a man with his arms out, crosses under the windows. The same wall can be framed in any of them.
//
// All is drawn on the wall's face: so far along it from its beginning, so high over its foot. A field is the
// whole space between two uprights and two rails; a brace crosses it and lies over what fills it.
import type { Point } from '../../making/Drawing.ts';
import { type Hole, type Stretch, headAt } from './Courses.ts';

/** `arch`: from a post up to the beam over it, hollow below; `down`: from a post to the beam under it, hollow above; `long`: a straight strut nearly as high as the storey, its foot away from the post; `man`: two long ones to a post from below, two short ones from it up; `cross`: two that cross between two uprights; `lozenge`: short ones round the middle of a field. */
export type Brace = 'arch' | 'down' | 'long' | 'man' | 'cross' | 'lozenge' | 'net';
export interface Pattern {
	/** how broad each is as one sees it; a sill or a plate of 0 is not there */
	sill: number;
	plate: number;
	post: number;
	stud: number;
	rail: number;
	brace: number;
	/** posts stand no further apart, and studs between them */
	bays: number;
	apart: number;
	/** how high the rails lie, shares of the clear height; they move a little to meet a window's edge */
	rails: readonly number[];
	/** which goes through where a stud meets a rail */
	through: 'studs' | 'rails';
	/** in the bay at an end of the wall, and by turns in those between */
	braces?: { ends?: Brace; between?: ReadonlyArray<Brace | null> };
	/** in the fields under the lowest rail, or under a window */
	low?: Brace;
	/** what stands in the lowest fields stands in every one */
	all?: boolean;
	/** the same above the wall's head, in a gable; if not said, as below */
	gable?: Partial<Pick<Pattern, 'apart' | 'rails' | 'through' | 'braces' | 'low' | 'all'>> & { every?: number };
}
/** A piece of the frame, by the middle line of its face. `bow`: how far its middle lies off that, to the left of the way it goes. */
export interface Stick { as: 'sill' | 'plate' | 'post' | 'stud' | 'rail' | 'brace' | 'rafter'; from: Point; to: Point; wide: number; bow?: number }
/** A field: its outline, against the clock. */
export type Field = Point[];

const clear = 0.004;
/** What is left of a convex outline where a rule gives 0 or more. */
const clipped = ( line: Field, keep: ( p: Point ) => number ): Field => line.flatMap( ( p, i ): Field => { const q = line[ ( i + 1 ) % line.length ], a = keep( p ), b = keep( q ), out: Field = a >= 0 ? [ p ] : []; if ( ( a >= 0 ) !== ( b >= 0 ) ) { const t = a / ( a - b ); out.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ] ); } return out; } );
/** The part of a line that lies in a convex outline. */
const chord = ( line: Field, p: Point, q: Point ): readonly [ Point, Point ] | null => { let [ t0, t1 ] = [ 0, 1 ]; line.forEach( ( [ x, y ], i ) => { const [ u, v ] = line[ ( i + 1 ) % line.length ], f = ( [ g, h ]: Point ) => ( u - x ) * ( h - y ) - ( v - y ) * ( g - x ), a = f( p ), b = f( q ); if ( a < 0 && b < 0 ) t1 = - 1; else if ( a < 0 ) t0 = Math.max( t0, a / ( a - b ) ); else if ( b < 0 ) t1 = Math.min( t1, a / ( a - b ) ); } ); const at = ( t: number ): Point => [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ]; return t1 > t0 ? [ at( t0 ), at( t1 ) ] : null; };
const large = ( line: Field ) => { let area = 0; line.forEach( ( [ x, y ], i ) => { const [ u, v ] = line[ ( i + 1 ) % line.length ]; area += x * v - u * y; } ); return line.length > 2 && area / 2 > 0.006; };

/** One storey, or one gable: from its foot to a head that is level or falls to both sides. */
function framedPart( long: number, foot: number, head: Stretch[ 'head' ], holes: readonly Hole[], posts: readonly number[] | undefined, p: Pattern, gable: boolean ): { sticks: Stick[]; fields: Field[] } {

	const sticks: Stick[] = [], fields: Field[] = [], put = ( as: Stick[ 'as' ], from: Point, to: Point, wide: number, bow?: number ) => { if ( Math.hypot( to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ] ) > 0.04 ) sticks.push( { as, from, to, wide, bow } ); };
	const peak = Math.max( ...head.map( ( h ) => h[ 1 ] ) ), level = peak - Math.min( headAt( head, 0 ), headAt( head, long ) ) < 0.05, low = foot + p.sill;
	/** under the rafters of a gable, or under the plate */
	const slopes = level ? [] : head.slice( 1 ).map( ( b, i ) => { const a = head[ i ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return { a, b, l, n: [ ( b[ 1 ] - a[ 1 ] ) / l, - ( b[ 0 ] - a[ 0 ] ) / l ] as Point }; } ).filter( ( { l } ) => l > 0.05 );
	const up = level ? peak - p.plate : Infinity, inside = ( q: Point, by = 0 ) => Math.min( up - q[ 1 ], ...slopes.map( ( { a, n } ) => ( q[ 0 ] - a[ 0 ] ) * n[ 0 ] + ( q[ 1 ] - a[ 1 ] ) * n[ 1 ] - p.post - by ) ), topAt = ( x: number ) => { let a = low, b = peak; if ( inside( [ x, a ] ) < 0 ) return a; for ( let i = 0; i < 24; i ++ ) { const m = ( a + b ) / 2; if ( inside( [ x, m ] ) >= 0 ) a = m; else b = m; } return a; };
	// (a beam under a gable ends where the slopes come down to its upper edge; what lays it lets it go on by half the wall)
	const beam = gable && slopes.length ? ( [ [ 0, 1 ], [ long, - 1 ] ] as const ).map( ( [ from, e ] ) => { let x = from; while ( Math.abs( x - from ) < 0.45 * long && slopes.some( ( { a, n } ) => ( x - e * 0.12 - a[ 0 ] ) * n[ 0 ] + ( foot + p.sill - a[ 1 ] ) * n[ 1 ] < 0 ) ) x += e * 0.02; return x; } ) : [ 0, long ];
	if ( p.sill ) put( 'sill', [ beam[ 0 ], foot + p.sill / 2 ], [ beam[ 1 ], foot + p.sill / 2 ], p.sill );
	if ( level && p.plate ) put( 'plate', [ 0, peak - p.plate / 2 ], [ long, peak - p.plate / 2 ], p.plate );
	for ( const { a, b, n } of slopes ) put( 'rafter', [ a[ 0 ] + n[ 0 ] * p.post / 2, a[ 1 ] + n[ 1 ] * p.post / 2 ], [ b[ 0 ] + n[ 0 ] * p.post / 2, b[ 1 ] + n[ 1 ] * p.post / 2 ], p.post );

	// ---- the uprights: the posts, one at either side of an opening, and studs where the space between is too wide
	const n = Math.max( 1, Math.ceil( long / p.bays - 0.05 ) ), carries = ( posts ?? Array.from( { length: n + 1 }, ( _, i ) => long * i / n ) ).map( ( x ) => Math.max( 0, Math.min( long, x ) ) ), open = holes.map( ( h ) => ( { a: h.at - h.wide / 2, b: h.at + h.wide / 2, foot: h.foot, head: h.head } ) ).filter( ( h ) => h.head > low + 0.1 && h.foot < peak );
	interface Upright { x: number; wide: number; as: 'post' | 'stud' }
	const uprights: Upright[] = carries.map( ( x ) => ( { x, wide: p.post, as: 'post' as const } ) );
	const free = ( x: number, w: number ) => uprights.every( ( u ) => Math.abs( u.x - x ) > ( u.wide + w ) / 2 + 0.03 ), within = ( x: number, w: number ) => open.some( ( h ) => x + w / 2 > h.a + 0.01 && x - w / 2 < h.b - 0.01 );
	// (a post that would stand in an opening is not there)
	for ( let i = uprights.length - 1; i >= 0; i -- ) if ( within( uprights[ i ].x, uprights[ i ].wide ) && uprights[ i ].x > 0.01 && uprights[ i ].x < long - 0.01 ) uprights.splice( i, 1 );
	for ( const h of open ) for ( const e of [ - 1, 1 ] ) {

		const edge = e < 0 ? h.a : h.b, x = edge + e * p.stud / 2;
		if ( x <= 0 || x >= long || within( x, p.stud ) ) continue;
		if ( free( x, p.stud ) ) { uprights.push( { x, wide: p.stud, as: 'stud' } ); continue; }
		// (where the next post stands too near for one, a narrower one fills what is left between)
		const left = Math.min( ...uprights.filter( ( u ) => e * ( u.x - edge ) > 0 ).map( ( u ) => e * ( u.x - edge ) - u.wide / 2 ) );
		if ( left > 0.012 && left < p.stud + 0.05 ) uprights.push( { x: edge + e * left / 2, wide: left, as: 'stud' } );

	}
	uprights.sort( ( a, b ) => a.x - b.x );
	for ( let i = uprights.length - 1; i > 0; i -- ) {

		const a = uprights[ i - 1 ], b = uprights[ i ], room = b.x - b.wide / 2 - a.x - a.wide / 2, m = ( a.x + b.x ) / 2;
		if ( within( m, 0.05 ) ) continue;
		const count = Math.max( 0, Math.round( ( room - p.apart ) / ( p.apart + p.stud ) + 0.35 ) );
		for ( let k = count; k > 0; k -- ) uprights.splice( i, 0, { x: a.x + a.wide / 2 + ( room - count * p.stud ) * k / ( count + 1 ) + ( k - 0.5 ) * p.stud, wide: p.stud, as: 'stud' } );

	}
	// ---- the rails, each drawn to the edge of an opening that is near
	const room = ( level ? up : peak - p.post * 1.4 ) - low, edges = open.flatMap( ( h ) => [ h.foot - p.rail / 2, h.head + p.rail / 2 ] ).filter( ( y ) => y > low + 0.1 && y < low + room - 0.1 ), marks = gable && p.gable?.every ? Array.from( { length: Math.max( 0, Math.ceil( room / p.gable.every ) - 1 ) }, ( _, k ) => ( k + 1 ) * p.gable!.every! / room ) : p.rails;
	const rails = marks.map( ( r ) => { const y = low + r * room, near = edges.filter( ( e ) => Math.abs( e - y ) < 0.24 ).sort( ( a, b ) => Math.abs( a - y ) - Math.abs( b - y ) )[ 0 ]; return near ?? y; } ).filter( ( y, k, all ) => all.every( ( o, j ) => j >= k || Math.abs( o - y ) > 0.25 ) ).sort( ( a, b ) => a - b );
	const beams = uprights.map( ( u ) => ( { ...u, top: topAt( u.x ) } ) ), split = ( u: Upright, top: number ) => { const at = u.as === 'stud' && p.through === 'rails' ? rails.filter( ( y ) => y < top && ! edges.includes( y ) ) : []; let from = low; for ( const y of [ ...at, null ] ) { const to = y === null ? top : y - p.rail / 2; put( u.as, [ u.x, from ], [ u.x, to ], u.wide ); from = to + p.rail; } };
	for ( const u of beams ) if ( u.top > low + 0.08 ) split( u, u.top );

	// ---- the braces of the great bays, where nothing opens
	const great: Array<readonly [ number, number, number, number ]> = [];
	const stand = beams.filter( ( u ) => u.as === 'post' ), rightUp = room, brace = ( post: typeof beams[ 0 ], e: 1 | - 1, kind: Brace, far: number ) => {

		const x = post.x + e * post.wide / 2, reach = ( want: number ) => Math.min( want, far ), clearOf = ( from: Point, to: Point ) => { for ( let i = 0; i <= 12; i ++ ) { const u = from[ 0 ] + ( to[ 0 ] - from[ 0 ] ) * i / 12, v = from[ 1 ] + ( to[ 1 ] - from[ 1 ] ) * i / 12, r = 0.4 * p.brace; if ( open.some( ( h ) => u + r > h.a && u - r < h.b && v + r > h.foot && v - r < h.head ) ) return false; } return true; }, top = Math.min( post.top, level ? up : post.top ), t = low + 0.02;
		const lay = ( from: Point, to: Point, bow = 0 ) => { if ( clearOf( from, to ) && [ from, to, [ ( from[ 0 ] + to[ 0 ] ) / 2, ( from[ 1 ] + to[ 1 ] ) / 2 ] as Point ].every( ( q ) => inside( q ) >= - 0.03 ) ) { put( 'brace', from, to, p.brace, bow ); great.push( [ Math.min( from[ 0 ], to[ 0 ] ), Math.max( from[ 0 ], to[ 0 ] ), Math.min( from[ 1 ], to[ 1 ] ), Math.max( from[ 1 ], to[ 1 ] ) ] ); } };
		if ( kind === 'arch' ) { const h = 0.55 * rightUp, r = reach( 0.8 * h ); lay( [ x, top - h ], [ x + e * r, top ], e * 0.13 * h ); }
		if ( kind === 'down' ) { const h = 0.62 * rightUp, r = reach( 0.85 * h ); lay( [ x, t + h ], [ x + e * r, t - 0.02 ], - e * 0.13 * h ); }
		if ( kind === 'long' ) lay( [ x + e * reach( 0.42 * rightUp ), t - 0.02 ], [ x + e * 0.02, top - 0.06 * rightUp ] );
		if ( kind === 'man' ) { lay( [ x + e * reach( 0.42 * rightUp ), t - 0.02 ], [ x, low + 0.68 * rightUp ] ); lay( [ x, low + 0.66 * rightUp ], [ x + e * reach( 0.24 * rightUp ), top ] ); }

	};
	const { ends, between = [] } = p.braces ?? {};
	for ( let i = 1; i < stand.length; i ++ ) {

		const [ l, r ] = [ stand[ i - 1 ], stand[ i ] ], far = r.x - l.x - ( l.wide + r.wide ) / 2 - 0.05, last = stand.length - 1, kind = ( k: number ) => k === 0 || k === last ? ends : between.length ? between[ ( k - 1 ) % between.length ] ?? undefined : undefined, [ a, b ] = [ kind( i - 1 ), kind( i ) ], half = a && b ? far / 2 : far;
		if ( a ) brace( l, 1, a, half );
		if ( b ) brace( r, - 1, b, half );

	}
	// ---- between two uprights: rails, and the fields over and under them
	const lying: Array<{ y: number; from: number; to: number; i: number }> = [];
	for ( let i = 1; i < beams.length; i ++ ) {

		const [ l, r ] = [ beams[ i - 1 ], beams[ i ] ], a = l.x + l.wide / 2, b = r.x - r.wide / 2, gap = open.find( ( h ) => ( a + b ) / 2 > h.a && ( a + b ) / 2 < h.b );
		if ( b - a < 0.03 ) continue;
		const lies = rails.filter( ( y ) => ! gap || y < gap.foot - 0.3 || y > gap.head + 0.3 ).concat( gap ? [ gap.foot - p.rail / 2, gap.head + p.rail / 2 ].filter( ( y ) => y > low + 0.08 && y < peak - 0.1 ) : [] ).sort( ( x, y ) => x - y );
		for ( const y of lies ) {

			// (under a slope it is as long as there is room)
			let [ from, to ] = [ a, b ];
			if ( ! level ) { while ( from < to && inside( [ from, y + p.rail / 2 ], - p.post * 0.6 ) < 0 ) from += 0.02; while ( to > from && inside( [ to, y + p.rail / 2 ], - p.post * 0.6 ) < 0 ) to -= 0.02; }
			if ( to - from > 0.06 ) lying.push( { y, from, to, i } );

		}
		const bounds = [ low, ...lies.flatMap( ( y ) => [ y - p.rail / 2, y + p.rail / 2 ] ), peak ];
		for ( let k = 0; k < bounds.length; k += 2 ) {

			const [ y0, y1 ] = [ bounds[ k ], bounds[ k + 1 ] ];
			if ( gap && y0 > gap.foot - 0.05 && y1 < gap.head + 0.05 ) continue;
			// (under a window the studs go on)
			const more = gap && y1 <= gap.foot + 0.01 && p.low !== 'cross' ? Math.max( 0, Math.round( ( b - a - p.apart ) / ( p.apart + p.stud ) + 0.35 ) ) : 0;
			if ( more ) {

				const w = ( b - a - more * p.stud ) / ( more + 1 );
				for ( let q = 0; q <= more; q ++ ) { const x = a + q * ( w + p.stud ); fields.push( [ [ x + clear, y0 + clear ], [ x + w - clear, y0 + clear ], [ x + w - clear, y1 - clear ], [ x + clear, y1 - clear ] ] ); if ( q < more ) put( 'stud', [ x + w + p.stud / 2, y0 ], [ x + w + p.stud / 2, y1 ], p.stud ); }
				continue;

			}
			let line: Field = [ [ a + clear, y0 + clear ], [ b - clear, y0 + clear ], [ b - clear, y1 - clear ], [ a + clear, y1 - clear ] ];
			line = clipped( line, ( q ) => inside( q, clear ) );
			if ( ! large( line ) ) continue;
			fields.push( line );
			const whole = line.length === 4 && line.every( ( [ x, y ] ) => Math.min( x - a, b - x ) < 0.02 && Math.min( y - y0, y1 - y ) < 0.02 ) && b - a > 0.3, w = p.brace;
			const crossed = great.some( ( [ u, v, o, t ] ) => u < b - 0.05 && v > a + 0.05 && o < y1 - 0.05 && t > y0 + 0.05 );
			if ( p.low === 'net' && ( ! k || p.all ) ) {

				// (timbers that cross all over the field, whatever its shape)
				const nx = Math.max( 1, Math.round( ( b - a ) / 0.5 ) ), ny = Math.max( 1, Math.round( ( y1 - y0 ) / 0.66 ) ), wide = ( b - a ) / nx;
				for ( const e of [ 1, - 1 ] ) for ( let i = 1 - ny; i < nx; i ++ ) { const x = e > 0 ? a + i * wide : b - i * wide, cut = chord( line, [ x, y0 ], [ x + e * ny * wide, y1 ] ); if ( cut && Math.hypot( cut[ 1 ][ 0 ] - cut[ 0 ][ 0 ], cut[ 1 ][ 1 ] - cut[ 0 ][ 1 ] ) > 0.15 ) put( 'brace', cut[ 0 ], cut[ 1 ], 0.6 * w, 0.0001 ); }
				continue;

			}
			if ( ! whole || crossed || ! p.low || k && ! p.all && ! ( gap && y1 < gap.foot ) || p.low !== 'cross' && p.low !== 'lozenge' || y1 - y0 > 1.6 ) continue;
			if ( p.low === 'cross' ) for ( const [ s, e ] of [ [ a, b ], [ b, a ] ] ) put( 'brace', [ s, y0 ], [ e, y1 ], w, 0.0001 );
			else { const cx = ( a + b ) / 2, cy = ( y0 + y1 ) / 2; for ( const [ s, t, e, f ] of [ [ a, cy, cx, y1 ], [ cx, y1, b, cy ], [ b, cy, cx, y0 ], [ cx, y0, a, cy ] ] ) put( 'brace', [ s, t ], [ e, f ], 0.8 * w ); }

		}

	}
	// (a rail goes through the studs that end on it, and on to the far side of the last)
	const cut = ( u: Upright & { top: number }, y: number ) => u.as === 'stud' && p.through === 'rails' && y < u.top && rails.includes( y ) && ! edges.includes( y );
	for ( const y of [ ...new Set( lying.map( ( q ) => q.y ) ) ] ) {

		let last: { from: number; to: number; i: number } | null = null;
		for ( const { from, to, i } of lying.filter( ( q ) => q.y === y ) ) {

			const left = beams[ i - 1 ], right = beams[ i ], start = cut( left, y ) ? left.x - left.wide / 2 : from, end = cut( right, y ) ? right.x + right.wide / 2 : to;
			if ( last && last.i === i - 1 && start < last.to ) { last.to = end; last.i = i; continue; }
			if ( last ) put( 'rail', [ last.from, y ], [ last.to, y ], p.rail );
			last = { from: start, to: end, i };

		}
		if ( last ) put( 'rail', [ last.from, y ], [ last.to, y ], p.rail );

	}
	return { sticks, fields };

}

/** The timbers of a wall and the fields between them. Over a level head a gable is framed on a beam of its own. */
export function framedWall( { long, head, holes = [], posts }: { long: number; head: Stretch[ 'head' ]; holes?: readonly Hole[]; posts?: readonly number[] }, p: Pattern ): { sticks: Stick[]; fields: Field[] } {

	const base = Math.min( headAt( head, 0 ), headAt( head, long ) ), peak = Math.max( ...head.map( ( h ) => h[ 1 ] ) );
	if ( peak - base < 0.3 ) return framedPart( long, 0, [ [ 0, peak ], [ long, peak ] ], holes, posts, p, false );
	const { every, ...other } = p.gable ?? {}, upper: Pattern = { ...p, ...other, gable: { every } }, foot = base < 0.8 ? 0 : base, line = head.map( ( [ s, h ] ) => [ Math.max( 0, Math.min( long, s ) ), h ] as const );
	// ---- a gable with openings in several rows is framed a row at a time, each on the head of the last
	const own = holes.filter( ( h ) => h.foot >= foot - 0.01 ).sort( ( a, b ) => a.foot - b.foot ), levels: number[] = [];
	let reached = own[ 0 ]?.head ?? Infinity;
	// (between two rows there is a beam at least and the sill on it; over the lower windows a rail too, if there is room)
	for ( const h of own ) { const room = h.foot - reached - p.post - p.sill; if ( room > - 0.02 ) levels.push( Math.max( reached + p.post + Math.min( p.rail, room ), h.foot - 0.95 ) ); reached = Math.max( reached === Infinity ? - Infinity : reached, h.head ); }
	const over: { sticks: Stick[]; fields: Field[] } = { sticks: [], fields: [] };
	[ foot, ...levels ].forEach( ( from, i ) => {

		/** the gable between two levels, and where it begins at the lower one */
		const to = levels[ i ] ?? Infinity, crossing = ( y: number ) => line.slice( 1 ).flatMap( ( b, k ) => { const a = line[ k ]; return ( a[ 1 ] - y ) * ( b[ 1 ] - y ) < 0 ? [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( y - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) ] : []; } ), [ x0, x1 ] = i ? [ Math.min( ...crossing( from ) ), Math.max( ...crossing( from ) ) ] : [ 0, long ];
		const cuts = to < Infinity ? crossing( to ) : [], top = [ ...i ? [ [ x0, from ] as const ] : [], ...line.filter( ( q ) => q[ 0 ] >= x0 && q[ 0 ] <= x1 && q[ 1 ] <= to && ( ! i || q[ 1 ] > from ) ), ...cuts.map( ( x ) => [ x, to ] as const ), ...i ? [ [ x1, from ] as const ] : [] ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] ).map( ( [ x, y ] ) => [ x - x0, y ] as const );
		const part = framedPart( x1 - x0, from, top, own.filter( ( h ) => h.foot >= from - 0.01 && h.foot < to ).map( ( h ) => ( { ...h, at: h.at - x0 } ) ), foot || i ? undefined : posts, upper, true ), by = ( [ x, y ]: Point ): Point => [ x + x0, y ];
		over.sticks.push( ...part.sticks.map( ( q ) => ( { ...q, from: by( q.from ), to: by( q.to ) } ) ) );
		over.fields.push( ...part.fields.map( ( f ) => f.map( by ) ) );

	} );
	if ( ! foot ) return over;
	const under = framedPart( long, 0, [ [ 0, base ], [ long, base ] ], holes.filter( ( h ) => h.foot < base ), posts, p, false );
	return { sticks: [ ...under.sticks, ...over.sticks ], fields: [ ...under.fields, ...over.fields ] };

}
