// Blocks in courses round a wall of any plan: where each lies, how long it is, which side of it is seen.
//
// A wall is a line with a thickness. Lines whose ends meet are one wall that turns a corner. At any height
// its plan is a ring, or several where doors and windows cut it, and every upright edge in it is the same
// thing: a corner of a ring, whether the wall turns there, ends, or opens. So one rule lays them all. A
// course runs round a ring, and at each corner one of the two sides goes through to the edge and the other
// begins behind it, turn about from course to course; that alone gives a proper bond, whatever the angle.
// What is left at the far end of a side is a cut block, never a splinter.
import { type Vec } from '../../vegetation/grown/Axis.ts';

/** Something a wall leaves open: how far along the wall its middle is, how wide, from where to where over the wall's foot. `rise`: how much an arch over it rises above that; `ring`: how thick what closes it over is, and how far this goes into the wall on each side if it is straight. */
export interface Hole { at: number; wide: number; foot: number; head: number; rise?: number; ring?: number; rests?: number }
export interface Stretch { from: Vec; to: Vec; thick: number; /** how high it is so far along */ head: ReadonlyArray<readonly [ number, number ]>; holes?: readonly Hole[] }

/** One block: the middle of its lower edge on the face, the way along the face, the way out of it, its length there. `end`: it is laid across the wall and shows its end. */
export interface Placed { at: Vec; along: Vec; out: Vec; long: number; end: boolean; row: number }

type P2 = readonly [ number, number ];
interface Edge { from: P2; to: P2; /** the run whose long side this is, or whose end, or the side of an opening in it */ run: number; /** whether the wall turns away there, so that both sides are seen */ turns: readonly [ boolean, boolean ] }

/** The height of a wall's head so far along it. */
export function headAt( head: Stretch[ 'head' ], s: number ): number {

	if ( s <= head[ 0 ][ 0 ] ) return head[ 0 ][ 1 ];
	for ( let i = 1; i < head.length; i ++ ) if ( s <= head[ i ][ 0 ] ) { const [ a, h ] = head[ i - 1 ], [ b, k ] = head[ i ]; return h + ( k - h ) * ( s - a ) / Math.max( 1e-9, b - a ); }
	return head[ head.length - 1 ][ 1 ];

}

/** The head of a wall as lines, one for each piece between two jumps, from its one end to the other. */
export function headsOf( { from: a, to: b, head }: Stretch ): Vec[][] {

	const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), out: Vec[][] = [ [] ];
	head.forEach( ( [ s, h ], i ) => { if ( i && s - head[ i - 1 ][ 0 ] < 1e-6 ) out.push( [] ); out[ out.length - 1 ].push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * Math.min( 1, s / l ), a[ 1 ] + h, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * Math.min( 1, s / l ) ] ); } );
	return out.filter( ( line ) => line.length > 1 );

}
/** A low wall with gaps to look and shoot through, along a line: `merlon` and `gap` as wide as said, or nearly; `sill`: how high the wall is in a gap; `slit`: the hole in the middle of each merlon. The line begins and ends with half a merlon, so that two that meet make a whole one round the corner. */
export function battled( line: readonly Vec[], { high, thick, merlon, gap, sill, slit }: { high: number; thick: number; merlon: number; gap: number; sill: number; slit?: { wide: number; foot: number; high: number } } ): Stretch[] {

	return line.slice( 1 ).map( ( to, i ): Stretch => {

		const from = line[ i ], l = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), n = Math.max( 1, Math.round( l / ( merlon + gap ) ) ), each = l / n, half = each * gap / ( merlon + gap ) / 2, head: Array<readonly [ number, number ]> = [ [ 0, high ] ], holes: Hole[] = [];
		for ( let k = 0; k < n; k ++ ) {

			const m = ( k + 0.5 ) * each;
			head.push( [ m - half, high ], [ m - half, sill ], [ m + half, sill ], [ m + half, high ] );
			if ( slit && k ) holes.push( { at: k * each, wide: slit.wide, foot: slit.foot, head: slit.foot + slit.high } );

		}
		head.push( [ l, high ] );
		return { from: [ ...from ], to: [ ...to ], thick, head, holes };

	} );

}

/** Half as wide as an opening is at a height, what closes it over included; 0 where the wall is whole. */
export function openAt( { wide, foot, head, rise = 0, ring = 0, rests = 0 }: Hole, y: number ): number {

	if ( y < foot || y > head + rise + ring ) return 0;
	if ( y <= head ) return wide / 2;
	if ( ! rise ) return wide / 2 + rests;
	const R = ( wide * wide / 4 + rise * rise ) / 2 / rise, middle = head + rise - R, half = Math.asin( Math.min( 1, wide / 2 / R ) );
	// (where the ring starts the wall goes up to its lowest block, which leans)
	if ( y - middle < ( R + ring ) * Math.cos( half ) ) return ( y - middle ) * Math.tan( half );
	return Math.sqrt( Math.max( 0, ( R + ring ) ** 2 - ( y - middle ) ** 2 ) );

}

const flat = ( { from: a, to: b }: Stretch ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ); return { l, d: [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 2 ] - a[ 2 ] ) / l ] as P2 }; };
const go = ( p: P2, d: P2, k: number, e: P2 = [ 0, 0 ], l = 0 ): P2 => [ p[ 0 ] + d[ 0 ] * k + e[ 0 ] * l, p[ 1 ] + d[ 1 ] * k + e[ 1 ] * l ];

/** The runs that meet end to end, in the order one walks them: each list is one wall. A run may have to be walked backward. */
export function joined( runs: readonly Stretch[] ): Stretch[][] {

	const left = [ ...runs ], out: Stretch[][] = [];
	const turned = ( r: Stretch ): Stretch => { const { l } = flat( r ); return { ...r, from: r.to, to: r.from, head: r.head.map( ( [ s, h ] ) => [ l - s, h ] as const ).reverse(), holes: r.holes?.map( ( h ) => ( { ...h, at: l - h.at } ) ) }; };
	const meets = ( a: Stretch, b: Stretch ) => Math.hypot( a.to[ 0 ] - b.from[ 0 ], a.to[ 2 ] - b.from[ 2 ] ) < 0.75 * ( a.thick + b.thick ) && Math.abs( flat( a ).d[ 0 ] * flat( b ).d[ 1 ] - flat( a ).d[ 1 ] * flat( b ).d[ 0 ] ) > 0.05;
	while ( left.length ) {

		const chain = [ left.shift()! ];
		for ( let found = true; found; ) {

			found = false;
			for ( let i = 0; i < left.length && ! found; i ++ ) for ( const r of [ left[ i ], turned( left[ i ] ) ] ) {

				if ( meets( chain[ chain.length - 1 ], r ) ) chain.push( r );
				else if ( meets( r, chain[ 0 ] ) ) chain.unshift( r );
				else continue;
				left.splice( i, 1 );
				found = true;
				break;

			}

		}
		out.push( chain );

	}
	return out;

}

/** The rings a wall's plan is made of at a height, all walked with the wall on the same hand. `inset`: how far the faces stand in from where they are said to be. */
function ringsAt( chain: readonly Stretch[], y: number, inset: number ): Edge[][] {

	const n = chain.length, lines = chain.map( flat ), closed = n > 2 && Math.hypot( chain[ n - 1 ].to[ 0 ] - chain[ 0 ].from[ 0 ], chain[ n - 1 ].to[ 2 ] - chain[ 0 ].from[ 2 ] ) < 0.75 * ( chain[ 0 ].thick + chain[ n - 1 ].thick );
	const side = ( i: number ): P2 => [ lines[ i ].d[ 1 ], - lines[ i ].d[ 0 ] ], half = ( i: number ) => chain[ i ].thick / 2 - inset;
	/** where the faces on one hand of two runs meet */
	const mitre = ( i: number, k: number, hand: 1 | - 1 ): P2 => {

		const p = go( [ chain[ i ].from[ 0 ], chain[ i ].from[ 2 ] ], side( i ), hand * half( i ) ), q = go( [ chain[ k ].from[ 0 ], chain[ k ].from[ 2 ] ], side( k ), hand * half( k ) ), a = lines[ i ].d, b = lines[ k ].d;
		return go( p, a, ( ( q[ 0 ] - p[ 0 ] ) * b[ 1 ] - ( q[ 1 ] - p[ 1 ] ) * b[ 0 ] ) / ( a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ) );

	};
	// what stands of each run, and which of these pieces go on into one another
	const pieces = chain.flatMap( ( r, i ) => {

		const cuts = ( r.holes ?? [] ).map( ( h ) => [ h.at - openAt( h, y ), h.at + openAt( h, y ) ] as const ).filter( ( [ a, b ] ) => b > a ).map( ( [ a, b ] ) => [ a - inset, b + inset ] ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), out: Array<{ i: number; a: number | null; b: number | null }> = [];
		let from: number | null = i > 0 || closed ? null : inset;
		for ( const [ a, b ] of cuts ) { out.push( { i, a: from, b: a } ); from = b; }
		out.push( { i, a: from, b: i < n - 1 || closed ? null : lines[ i ].l - inset } );
		return out;

	} );
	const chains: ( typeof pieces )[] = [];
	for ( const p of pieces ) if ( p.a === null && chains.length ) chains[ chains.length - 1 ].push( p ); else chains.push( [ p ] );
	const whole = closed && chains.length === 1 && chains[ 0 ][ 0 ].a === null;
	if ( closed && ! whole && chains[ 0 ][ 0 ].a === null ) chains[ 0 ].unshift( ...chains.pop()! );
	return chains.flatMap( ( c ) => {

		const on = ( i: number, s: number, hand: 1 | - 1 ) => go( [ chain[ i ].from[ 0 ], chain[ i ].from[ 2 ] ], lines[ i ].d, s, side( i ), hand * half( i ) );
		const face = ( hand: 1 | - 1 ): Array<{ from: P2; to: P2; run: number }> => c.map( ( { i, a, b } ) => ( { run: i, from: a === null ? mitre( ( i + n - 1 ) % n, i, hand ) : on( i, a, hand ), to: b === null ? mitre( i, ( i + 1 ) % n, hand ) : on( i, b, hand ) } ) );
		const back = face( - 1 ).reverse().map( ( e ) => ( { run: e.run, from: e.to, to: e.from } ) ), front = face( 1 ), last = front[ front.length - 1 ];
		const rings: Array<Array<{ from: P2; to: P2; run: number }>> = whole ? [ front, back ] : [ [ ...front, { run: last.run, from: last.to, to: back[ 0 ].from }, ...back, { run: front[ 0 ].run, from: back[ back.length - 1 ].to, to: front[ 0 ].from } ] ];
		return rings.map( ( ring ) => ring.map( ( e, k ): Edge => { const before = ring[ ( k + ring.length - 1 ) % ring.length ], after = ring[ ( k + 1 ) % ring.length ], bends = ( p: typeof e, q: typeof e ) => ( p.to[ 0 ] - p.from[ 0 ] ) * ( q.to[ 1 ] - q.from[ 1 ] ) - ( p.to[ 1 ] - p.from[ 1 ] ) * ( q.to[ 0 ] - q.from[ 0 ] ) > 0; return { ...e, turns: [ bends( before, e ), bends( e, after ) ] }; } ) );

	} );

}

export interface Course {
	/** a block: how long, how high, how deep into the wall; the joints between and under them */
	size: Readonly<Vec>;
	joint: number;
	/** after so many laid along the wall one lies across it; none if not said */
	across?: number;
}

/** One course round a whole wall, `y` over its foot. */
export function courseOf( chain: readonly Stretch[], y: number, row: number, { size: [ long, high, deep ], joint, across }: Course, inset = 0 ): Placed[] {

	const out: Placed[] = [], odd = row % 2 === 1, foot = chain[ 0 ].from[ 1 ];
	for ( const ring of ringsAt( chain, y + high / 2, inset ) ) for ( const { from: a, to: b, run, turns } of ring ) {

		const whole = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: P2 = [ ( b[ 0 ] - a[ 0 ] ) / whole, ( b[ 1 ] - a[ 1 ] ) / whole ], begin = turns[ 0 ] && ! odd ? deep + joint : turns[ 0 ] ? 0 : joint / 2, end = whole - ( turns[ 1 ] && odd ? deep + joint : turns[ 1 ] ? 0 : joint / 2 ), room = end - begin;
		if ( room < 0.02 ) continue;
		const pieces: Array<{ s: number; l: number; end: boolean }> = [];
		// (every other course begins half a turn on)
		for ( let s = 0, k = across && odd ? Math.ceil( across / 2 ) : 0; s < room - 0.004; k ++ ) { const end = across !== undefined && k % ( across + 1 ) === across, l = Math.min( end ? deep : long, room - s ); pieces.push( { s, l, end: end && l > 0.9 * deep } ); s += l + joint; }
		const last = pieces[ pieces.length - 1 ], one = pieces[ pieces.length - 2 ];
		if ( one && last.l < 0.35 * long && ! last.end ) { const both = one.l + joint + last.l, l = ( both - joint ) / 2; if ( both <= long ) { one.l = both; pieces.pop(); } else { one.l = last.l = l; one.end = false; last.s = one.s + l + joint; } }
		const r = chain[ run ], line = flat( r ), along: Vec = [ d[ 0 ], 0, d[ 1 ] ], outward: Vec = [ d[ 1 ], 0, - d[ 0 ] ];
		for ( const p of pieces ) {

			let s0 = begin + p.s, s1 = s0 + p.l;
			// (under a sloping head a block is cut where the slope takes it)
			const at = ( s: number ) => { const q = go( a, d, s ); return headAt( r.head, ( q[ 0 ] - r.from[ 0 ] ) * line.d[ 0 ] + ( q[ 1 ] - r.from[ 2 ] ) * line.d[ 1 ] ) - y - 0.4 * high; }, h0 = at( s0 ), h1 = at( s1 );
			if ( h0 < 0 && h1 < 0 ) continue;
			if ( h0 < 0 || h1 < 0 ) {

				// (where the head jumps from one height to another it is cut at the jump)
				let low = s0, far = s1;
				for ( let i = 0; i < 14; i ++ ) { const m = ( low + far ) / 2; if ( at( m ) < 0 === h0 < 0 ) low = m; else far = m; }
				if ( h0 < 0 ) s0 = low; else s1 = low;

			}
			if ( s1 - s0 < 0.03 ) continue;
			const m = go( a, d, ( s0 + s1 ) / 2 );
			out.push( { at: [ m[ 0 ], foot + y, m[ 1 ] ], along, out: outward, long: s1 - s0, end: p.end, row } );

		}

	}
	return out;

}

/** Slabs of one breadth that cover every face of a wall between two heights, for what is not laid in courses: a coat of lime, the mortar behind the joints. The last of a side lies partly behind the one before it. */
export function slabsOf( chain: readonly Stretch[], y: number, high: number, wide: number, inset = 0, edge = 0 ): Placed[] {

	const out: Placed[] = [], foot = chain[ 0 ].from[ 1 ];
	for ( const ring of ringsAt( chain, y + high / 2, inset ) ) for ( const { from: a, to: b, run } of ring ) {

		const whole = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: P2 = [ ( b[ 0 ] - a[ 0 ] ) / whole, ( b[ 1 ] - a[ 1 ] ) / whole ], room = whole - 2 * edge, r = chain[ run ], line = flat( r );
		if ( room < 0.02 ) continue;
		for ( let k = 0; k * wide < room - 0.01; k ++ ) {

			const l = Math.min( wide, room ), s = edge + Math.min( k * wide, room - l ) + l / 2, m = go( a, d, s );
			if ( headAt( r.head, ( m[ 0 ] - r.from[ 0 ] ) * line.d[ 0 ] + ( m[ 1 ] - r.from[ 2 ] ) * line.d[ 1 ] ) < y + 0.5 * high ) continue;
			out.push( { at: [ m[ 0 ], foot + y, m[ 1 ] ], along: [ d[ 0 ], 0, d[ 1 ] ], out: [ d[ 1 ], 0, - d[ 0 ] ], long: l, end: false, row: k } );

		}

	}
	return out;

}

/** One face of a wall as a whole: the middle of its lower edge, how long and how high it is. `past`: how far a place on it, so far along from its middle and so high over the wall's foot, lies past the wall's head or in an opening, metres; less than 0 where the wall is. */
export interface WallFace { at: Vec; along: Vec; out: Vec; long: number; low: number; high: number; past: ( x: number, y: number ) => number }

/** All the faces of a wall between two heights, the sides of its openings too, for what is laid on in one piece. */
export function facesOf( chain: readonly Stretch[], low: number, high: number, inset = 0 ): WallFace[] {

	const foot = chain[ 0 ].from[ 1 ], out: WallFace[] = [];
	for ( const ring of ringsAt( chain.map( ( r ) => ( { ...r, holes: undefined } ) ), low, inset ) ) for ( const { from: a, to: b, run } of ring ) {

		const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: P2 = [ ( b[ 0 ] - a[ 0 ] ) / long, ( b[ 1 ] - a[ 1 ] ) / long ], r = chain[ run ], line = flat( r ), m = go( a, d, long / 2 ), on = ( m[ 0 ] - r.from[ 0 ] ) * line.d[ 0 ] + ( m[ 1 ] - r.from[ 2 ] ) * line.d[ 1 ], turn = d[ 0 ] * line.d[ 0 ] + d[ 1 ] * line.d[ 1 ];
		out.push( { at: [ m[ 0 ], foot + low, m[ 1 ] ], along: [ d[ 0 ], 0, d[ 1 ] ], out: [ d[ 1 ], 0, - d[ 0 ] ], long, low, high, past: ( x, y ) => {

			const s = on + turn * x;
			let far = y - headAt( r.head, s );
			for ( const h of r.holes ?? [] ) far = Math.max( far, Math.min( openAt( h, Math.max( h.foot, Math.min( h.head + ( h.rise ?? 0 ) + ( h.ring ?? 0 ), y ) ) ) + inset - Math.abs( s - h.at ), y - h.foot, h.head + ( h.rise ?? 0 ) + ( h.ring ?? 0 ) - y ) );
			return far;

		} } );

	}
	for ( const r of chain ) for ( const h of r.holes ?? [] ) for ( const e of [ - 1, 1 ] ) {

		const { d } = flat( r ), from = Math.max( low, h.foot ), to = Math.min( high, h.head ), at = go( [ r.from[ 0 ], r.from[ 2 ] ], d, h.at + e * ( h.wide / 2 + inset ) );
		if ( to - from > 0.05 ) out.push( { at: [ at[ 0 ], foot + from, at[ 1 ] ], along: [ e * d[ 1 ], 0, - e * d[ 0 ] ], out: [ - e * d[ 0 ], 0, - e * d[ 1 ] ], long: r.thick - 2 * inset, low: from, high: to, past: () => - 1 } );

	}
	return out;

}
