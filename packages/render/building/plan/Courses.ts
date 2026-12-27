// Blocks in courses round a wall of any plan: where each lies, how long it is, which side of it is seen.
//
// A wall is a line with a thickness. Lines whose ends meet are one wall that turns a corner. At any height
// its plan is a ring, or several where doors and windows cut it, and every upright edge in it is the same
// thing: a corner of a ring, whether the wall turns there, ends, or opens. So one rule lays them all. A
// course runs round a ring, and at each corner one of the two sides goes through to the edge and the other
// begins behind it, turn about from course to course; that alone gives a proper bond, whatever the angle.
// What is left at the far end of a side is a cut block, never a splinter.
//
// A wall may run in a curve about a middle: a tower, the end of a choir. Its rings then have curved sides,
// and a course goes round one as along any other; where a curve goes on into a straight line without a
// corner the course goes on too.
import type { Point } from '../../making/Drawing.ts';
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { type ArchShape, halfAt, topOf } from './Arches.ts';

/** Something a wall leaves open: how far along the wall its middle is, how wide, from where to where over the wall's foot. `rise`: how much an arch over it rises above that; `ring`: how thick what closes it over is, and how far this goes into the wall on each side if it is straight. `arch`: how the arch is struck, one circle if not said; the wall's blocks are then cut to its ring. `round`: below its `head` it is the same once more, turned over: a round window. `splay`: how much wider it is to each side at the face on the left, and at that on the right, of somebody who walks along the wall. */
export interface Hole { at: number; wide: number; foot: number; head: number; rise?: number; ring?: number; rests?: number; arch?: ArchShape; round?: boolean; splay?: readonly [ number, number ]; /** how much narrower it is at its head than at its foot, metres; `wide` is its foot's */ narrows?: number }
/** `about`: the wall runs in a curve: the middle of that, and how far it turns about it, radians, from x toward z if more than 0. A whole turn is a tower. */
export interface Stretch { from: Vec; to: Vec; thick: number; /** how high it is so far along */ head: ReadonlyArray<readonly [ number, number ]>; holes?: readonly Hole[]; about?: { at: readonly [ number, number ]; turn: number } }

/** One block: the middle of its lower edge on the face, the way along the face, the way out of it, its length there. `end`: it is laid across the wall and shows its end. `face`: it is cut to an arch, and this is what is seen of it, about the middle of its face ( along, up ). `plan`: it turns a corner that is no right angle, and this is what it looks like from above, about `at` ( along, out ). */
export interface Placed { at: Vec; along: Vec; out: Vec; long: number; end: boolean; row: number; face?: Point[]; plan?: Point[] }

type P2 = readonly [ number, number ];
/** A curved side of a ring: its middle and radius, the angle where it begins and how far it turns, and how far along the run it begins and which way it goes. */
interface Bent { at: P2; r: number; from: number; turn: number; s: number; way: 1 | - 1 }
interface Edge { from: P2; to: P2; /** the run whose long side this is, or whose end, or the side of an opening in it */ run: number; /** whether the wall turns away there, so that both sides are seen */ turns: readonly [ boolean, boolean ]; bent?: Bent; /** the arch whose ring it runs against at each end */ arch: readonly [ Hole | null, Hole | null ]; /** it lies behind such a ring */ hidden: boolean; /** at its beginning the one before goes on into it */ smooth: boolean; /** the face on the left of somebody who walks along the wall ( 1 ), on the right ( - 1 ), the end of the wall ( 0 ), the side of an opening */ side: 1 | - 1 | 0 | 'opening' }

/** The height of a wall's head so far along it. */
export function headAt( head: Stretch[ 'head' ], s: number ): number {

	if ( s <= head[ 0 ][ 0 ] ) return head[ 0 ][ 1 ];
	for ( let i = 1; i < head.length; i ++ ) if ( s <= head[ i ][ 0 ] ) { const [ a, h ] = head[ i - 1 ], [ b, k ] = head[ i ]; return h + ( k - h ) * ( s - a ) / Math.max( 1e-9, b - a ); }
	return head[ head.length - 1 ][ 1 ];

}

/** The same for a course so high: where the wall beside it is not so high a wall goes on to that one's far face, and a head that slopes down to there goes on sloping, or its last stones would stand up through the roof. */
const headOver = ( chain: readonly Stretch[], run: number, y: number ): Stretch[ 'head' ] => {

	const { head } = chain[ run ], n = head.length;
	if ( n < 2 || chain.every( ( r ) => r.head.some( ( h ) => h[ 1 ] > y ) ) ) return head;
	const on = ( a: readonly [ number, number ], b: readonly [ number, number ] ) => Math.abs( b[ 0 ] - a[ 0 ] ) < 0.02 || b[ 1 ] <= a[ 1 ] ? [] : [ [ a[ 0 ] - Math.sign( b[ 0 ] - a[ 0 ] ), a[ 1 ] - ( b[ 1 ] - a[ 1 ] ) / Math.abs( b[ 0 ] - a[ 0 ] ) ] as const ];
	return [ ...on( head[ 0 ], head[ 1 ] ), ...head, ...on( head[ n - 1 ], head[ n - 2 ] ) ];

};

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

/** How high an opening goes, what closes it over included. */
export const endOf = ( { arch: as, wide, head, rise = 0, ring = 0 }: Hole ): number => as ? head + topOf( { as, wide, rise }, ring ) : head + rise + ring;
/** Half as wide as an opening is at a height, what closes it over included; 0 where the wall is whole. */
export function openAt( { wide: broad, foot, head, rise = 0, ring = 0, rests = 0, arch: as, round, narrows }: Hole, y: number ): number {

	const wide = narrows ? broad - narrows * Math.max( 0, Math.min( 1, ( y - foot ) / ( head - foot ) ) ) : broad;
	if ( as && ( round || y > head && y >= foot ) ) return halfAt( { as, wide, rise }, ring, Math.abs( y - head ) );
	if ( y < foot || y > head + rise + ring ) return 0;
	if ( y <= head ) return wide / 2;
	if ( ! rise ) return wide / 2 + rests;
	const R = ( wide * wide / 4 + rise * rise ) / 2 / rise, middle = head + rise - R, half = Math.asin( Math.min( 1, wide / 2 / R ) );
	// (where the ring starts the wall goes up to its lowest block, which leans)
	if ( y - middle < ( R + ring ) * Math.cos( half ) ) return ( y - middle ) * Math.tan( half );
	return Math.sqrt( Math.max( 0, ( R + ring ) ** 2 - ( y - middle ) ** 2 ) );

}

/** The angle at which a curved run begins, its radius along its middle line, and which way it turns. */
const bent = ( { from: a, about }: Stretch ) => { const [ x, z ] = about!.at; return { a: Math.atan2( a[ 2 ] - z, a[ 0 ] - x ), r: Math.hypot( a[ 0 ] - x, a[ 2 ] - z ), way: Math.sign( about!.turn ) as 1 | - 1 }; };
/** How long a run is along its middle line. */
export const longOf = ( r: Stretch ): number => ( r.about ? bent( r ).r * Math.abs( r.about.turn ) : flat( r ).l );
/** A place so far along a run on its middle line, and the way it goes there. */
export function alongRun( r: Stretch, s: number ): { at: Vec; along: Vec } {

	if ( r.about ) { const { a, r: R, way } = bent( r ), t = a + way * s / R; return { at: [ r.about.at[ 0 ] + R * Math.cos( t ), r.from[ 1 ], r.about.at[ 1 ] + R * Math.sin( t ) ], along: [ - way * Math.sin( t ), 0, way * Math.cos( t ) ] }; }
	const { d } = flat( r );
	return { at: [ r.from[ 0 ] + d[ 0 ] * s, r.from[ 1 ], r.from[ 2 ] + d[ 1 ] * s ], along: [ d[ 0 ], 0, d[ 1 ] ] };

}
/** A wall in a curve about a middle: a tower if nothing else is said, or from one angle to another ( 0 looks along x, and it goes on toward z ). `radius`: to the middle of its thickness. */
export function roundRun( at: readonly [ number, number ], radius: number, more: Omit<Stretch, 'from' | 'to' | 'about'>, { foot = 0, from = 0, turn = 2 * Math.PI }: { foot?: number; from?: number; turn?: number } = {} ): Stretch {

	const on = ( t: number ): Vec => [ at[ 0 ] + radius * Math.cos( t ), foot, at[ 1 ] + radius * Math.sin( t ) ];
	return { ...more, from: on( from ), to: on( from + turn ), about: { at, turn } };

}
const flat = ( { from: a, to: b }: Stretch ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ); return { l, d: [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 2 ] - a[ 2 ] ) / l ] as P2 }; };
const go = ( p: P2, d: P2, k: number, e: P2 = [ 0, 0 ], l = 0 ): P2 => [ p[ 0 ] + d[ 0 ] * k + e[ 0 ] * l, p[ 1 ] + d[ 1 ] * k + e[ 1 ] * l ];

/** The runs that meet end to end, in the order one walks them: each list is one wall. A run may have to be walked backward. */
export function joined<S extends Stretch>( runs: readonly S[] ): S[][] {

	const left = [ ...runs ], out: S[][] = [];
	const turned = ( r: S ): S => { const l = longOf( r ); return { ...r, from: r.to, to: r.from, head: r.head.map( ( [ s, h ] ) => [ l - s, h ] as const ).reverse(), holes: r.holes?.map( ( h ) => ( { ...h, at: l - h.at, ...h.splay ? { splay: [ h.splay[ 1 ], h.splay[ 0 ] ] as const } : {} } ) ), ...r.about ? { about: { ...r.about, turn: - r.about.turn } } : {} }; };
	const turns = ( a: Stretch, b: Stretch ) => { const p = alongRun( a, longOf( a ) ).along, q = alongRun( b, 0 ).along; return p[ 0 ] * q[ 2 ] - p[ 2 ] * q[ 0 ]; };
	// (a curve that goes on into a straight line is one wall with it if their ends lie on one another; two that only touch are not,
	// nor are two whose feet lie at different heights: one storey stands over the other, or a wall goes up a hill in steps,
	// and the courses of a wall are counted from one foot)
	const beside = ( a: Stretch, b: Stretch ) => Math.abs( a.from[ 1 ] - b.from[ 1 ] ) < 0.01;
	const gapOf = ( a: Stretch, b: Stretch ) => Math.hypot( a.to[ 0 ] - b.from[ 0 ], a.to[ 2 ] - b.from[ 2 ] );
	const goesOn = ( a: Stretch, b: Stretch ) => ( a.about || b.about ) && gapOf( a, b ) < 0.01 && Math.abs( turns( a, b ) ) < 0.05;
	const meets = ( a: Stretch, b: Stretch ) => beside( a, b ) && ( goesOn( a, b ) || ! a.about && ! b.about && gapOf( a, b ) < 0.75 * ( a.thick + b.thick ) && Math.abs( turns( a, b ) ) > 0.05 );
	while ( left.length ) {

		const chain = [ left.shift()! ];
		for ( ;; ) {

			// (of several that would do the nearest goes on, and none where the ring is closed already)
			const first = chain[ 0 ], last = chain[ chain.length - 1 ];
			let near = chain.length > 2 && meets( last, first ) ? gapOf( last, first ) : Infinity, next: { i: number; r: S; ahead: boolean } | null = null;
			left.forEach( ( one, i ) => { for ( const r of [ one, turned( one ) ] ) for ( const ahead of [ false, true ] ) {

				const [ a, b ] = ahead ? [ r, first ] : [ last, r ];
				if ( meets( a, b ) && gapOf( a, b ) < near - 1e-4 ) [ near, next ] = [ gapOf( a, b ), { i, r, ahead } ];

			} } );
			if ( ! next ) break;
			const { i, r, ahead } = next as { i: number; r: S; ahead: boolean };
			if ( ahead ) chain.unshift( r ); else chain.push( r );
			left.splice( i, 1 );

		}
		out.push( chain );

	}
	return out;

}

/** An opening as it is at the face on one hand of the wall: 1 on the left of somebody who walks along it, - 1 on the right. */
const seenFrom = ( h: Hole, hand: 1 | - 1 ): Hole => { const more = h.splay?.[ hand > 0 ? 0 : 1 ]; return more ? { ...h, wide: h.wide + 2 * more, rise: h.rise && h.rise * ( 1 + 2 * more / h.wide ) } : h; };
/** Whether what stands beside an opening at a height is the ring over it. */
const inRing = ( h: Hole, y: number ) => h.arch !== undefined && ( h.round || y > h.head );

/** The rings a wall's plan is made of at a height, all walked with the wall on the same hand. `inset`: how far the faces stand in from where they are said to be; `tall`: how far below and above that height an arch may not come into it; `past`: how far the wall goes on beyond its beginning and its end. */
function ringsAt( chain: readonly Stretch[], y: number, inset: number, tall = 0, past: readonly [ number, number ] = [ 0, 0 ] ): Edge[][] {

	const n = chain.length, lines = chain.map( flat ), longs = chain.map( longOf ), curved = chain.some( ( r ) => r.about ), closed = ( n > 2 || n === 2 && curved || n === 1 && Math.abs( chain[ 0 ].about?.turn ?? 0 ) > 6.28 ) && Math.hypot( chain[ n - 1 ].to[ 0 ] - chain[ 0 ].from[ 0 ], chain[ n - 1 ].to[ 2 ] - chain[ 0 ].from[ 2 ] ) < 0.75 * ( chain[ 0 ].thick + chain[ n - 1 ].thick );
	// (over a run that is not so high the ones beside it have ends of their own, as far out as its face was)
	const stands = chain.map( ( r ) => r.head.some( ( h ) => h[ 1 ] > y ) );
	if ( stands.includes( false ) ) {

		const groups: number[][] = [];
		stands.forEach( ( is, i ) => { if ( is && i && stands[ i - 1 ] ) groups[ groups.length - 1 ].push( i ); else if ( is ) groups.push( [ i ] ); } );
		if ( closed && groups.length > 1 && stands[ 0 ] && stands[ n - 1 ] ) groups[ 0 ].unshift( ...groups.pop()! );
		const beyond = ( i: number, side: 1 | - 1 ): number => {

			const k = ( i + side + n ) % n;
			if ( ! closed && ( i + side < 0 || i + side >= n ) ) return 0;
			const u = lines[ i ].d, v = lines[ k ].d, over = u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ];
			if ( chain[ i ].about || chain[ k ].about || Math.abs( over ) < 0.3 ) return 0;
			// (walls need not end on the middle of one another: from where this one is said to end to the far face of that one, on or back)
			const end = side > 0 ? chain[ i ].to : chain[ i ].from, q = chain[ k ].from, t = ( ( q[ 0 ] - end[ 0 ] ) * v[ 1 ] - ( q[ 2 ] - end[ 2 ] ) * v[ 0 ] ) / over;
			return side * t + chain[ k ].thick / 2;

		};
		return groups.flatMap( ( g ) => ringsAt( g.map( ( i ) => chain[ i ] ), y, inset, tall, [ g[ 0 ] || closed ? beyond( g[ 0 ], - 1 ) : past[ 0 ], g[ g.length - 1 ] < n - 1 || closed ? beyond( g[ g.length - 1 ], 1 ) : past[ 1 ] ] ).map( ( ring ) => ring.map( ( e ) => ( { ...e, run: g[ e.run ] } ) ) ) );

	}
	const side = ( i: number ): P2 => [ lines[ i ].d[ 1 ], - lines[ i ].d[ 0 ] ], half = ( i: number ) => chain[ i ].thick / 2 - inset;
	const on = ( i: number, s: number, hand: 1 | - 1 ): P2 => {

		const { about } = chain[ i ];
		if ( ! about ) return go( [ chain[ i ].from[ 0 ], chain[ i ].from[ 2 ] ], lines[ i ].d, s, side( i ), hand * half( i ) );
		const { a, r, way } = bent( chain[ i ] ), t = a + way * s / r, far = r + hand * way * half( i );
		return [ about.at[ 0 ] + far * Math.cos( t ), about.at[ 1 ] + far * Math.sin( t ) ];

	};
	/** where the faces on one hand of two runs meet */
	const mitre = ( i: number, k: number, hand: 1 | - 1 ): P2 => {

		if ( chain[ i ].about || chain[ k ].about ) return on( k, 0, hand );
		const p = go( [ chain[ i ].from[ 0 ], chain[ i ].from[ 2 ] ], side( i ), hand * half( i ) ), q = go( [ chain[ k ].from[ 0 ], chain[ k ].from[ 2 ] ], side( k ), hand * half( k ) ), a = lines[ i ].d, b = lines[ k ].d;
		return go( p, a, ( ( q[ 0 ] - p[ 0 ] ) * b[ 1 ] - ( q[ 1 ] - p[ 1 ] ) * b[ 0 ] ) / ( a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ) );

	};
	// what stands of each run, and which of these pieces go on into one another
	interface End { s: number; hole?: Hole; e: 1 | - 1 }
	const pieces = chain.flatMap( ( r, i ) => {

		// (an arch that only just comes into a course from below or above still parts it)
		const half = ( h: Hole ) => openAt( h, y ) || ( h.arch && tall && ( y > h.head ? openAt( h, y - tall ) : h.round && openAt( h, y + tall ) ) ? 1e-4 : 0 );
		const cuts = ( r.holes ?? [] ).map( ( h ) => ( { h, a: h.at - half( h ), b: h.at + half( h ) } ) ).filter( ( { a, b } ) => b > a ).map( ( { h, a, b } ) => ( { h, a: a - inset, b: b + inset } ) ).sort( ( p, q ) => p.a - q.a ), out: Array<{ i: number; a: End | null; b: End | null }> = [];
		let from: End | null = i > 0 || closed ? null : { s: inset - past[ 0 ], e: 1 };
		for ( const { h, a, b } of cuts ) { out.push( { i, a: from, b: { s: a, hole: h, e: - 1 } } ); if ( ! from || b > from.s ) from = { s: b, hole: h, e: 1 }; }
		out.push( { i, a: from, b: i < n - 1 || closed ? null : { s: longs[ i ] + past[ 1 ] - inset, e: - 1 } } );
		// (an opening may go beyond the end of a wall: half an arch that leans on another)
		return out.filter( ( { a, b } ) => ! a || ! b || b.s > a.s );

	} );
	const chains: ( typeof pieces )[] = [];
	for ( const p of pieces ) if ( p.a === null && chains.length ) chains[ chains.length - 1 ].push( p ); else chains.push( [ p ] );
	const whole = closed && chains.length === 1 && chains[ 0 ][ 0 ].a === null;
	if ( closed && ! whole && chains[ 0 ][ 0 ].a === null ) { const last = chains.pop()!; if ( n > 1 ) chains[ 0 ].unshift( ...last ); else chains[ 0 ] = [ { i: 0, a: last[ 0 ].a, b: { ...chains[ 0 ][ 0 ].b!, s: chains[ 0 ][ 0 ].b!.s + longs[ 0 ] } } ]; }
	type Raw = Omit<Edge, 'turns' | 'smooth'>;
	return chains.flatMap( ( c ) => {

		/** how far along its run a piece ends at the face on one hand: an opening that is splayed is not as wide at both */
		const atFace = ( p: End, hand: 1 | - 1 ) => p.hole?.splay ? p.s + p.e * ( openAt( seenFrom( p.hole, hand ), y ) - openAt( p.hole, y ) ) : p.s, ringed = ( p: End | null ) => p?.hole && inRing( p.hole, y ) ? p.hole : null;
		const face = ( hand: 1 | - 1 ): Raw[] => c.map( ( { i, a, b } ): Raw => {

			const from = a === null ? mitre( ( i + n - 1 ) % n, i, hand ) : on( i, atFace( a, hand ), hand ), to = b === null ? mitre( i, ( i + 1 ) % n, hand ) : on( i, atFace( b, hand ), hand ), arch = [ ringed( a ), ringed( b ) ] as const, { about } = chain[ i ];
			if ( ! about ) return { run: i, from, to, arch, hidden: false, side: hand };
			const { a: start, r, way } = bent( chain[ i ] ), s0 = a ? atFace( a, hand ) : 0, s1 = b ? atFace( b, hand ) : longs[ i ];
			return { run: i, from, to, arch, hidden: false, side: hand, bent: { at: about.at, r: r + hand * way * half( i ), from: start + way * s0 / r, turn: way * ( s1 - s0 ) / r, s: s0, way: 1 } };

		} );
		const back = face( - 1 ).reverse().map( ( e ): Raw => ( { ...e, from: e.to, to: e.from, arch: [ e.arch[ 1 ], e.arch[ 0 ] ], ...e.bent ? { bent: { ...e.bent, from: e.bent.from + e.bent.turn, turn: - e.bent.turn, s: e.bent.s + Math.abs( e.bent.turn ) * bent( chain[ e.run ] ).r, way: - 1 } } : {} } ) ), front = face( 1 ), last = front[ front.length - 1 ];
		const none = [ null, null ] as const, rings: Raw[][] = whole ? [ front, back ] : [ [ ...front, { run: last.run, from: last.to, to: back[ 0 ].from, arch: none, hidden: last.arch[ 1 ] !== null, side: c[ c.length - 1 ].b?.hole ? 'opening' : 0 }, ...back, { run: front[ 0 ].run, from: back[ back.length - 1 ].to, to: front[ 0 ].from, arch: none, hidden: front[ 0 ].arch[ 0 ] !== null, side: c[ 0 ].a?.hole ? 'opening' : 0 } ] ];
		return rings.map( ( ring ) => ring.map( ( e, k ): Edge => {

			const before = ring[ ( k + ring.length - 1 ) % ring.length ], after = ring[ ( k + 1 ) % ring.length ];
			const tip = ( q: Raw, end: 0 | 1 ): P2 => { if ( ! q.bent ) return [ q.to[ 0 ] - q.from[ 0 ], q.to[ 1 ] - q.from[ 1 ] ]; const t = q.bent.from + end * q.bent.turn, w = Math.sign( q.bent.turn ); return [ - w * Math.sin( t ), w * Math.cos( t ) ]; };
			const bends = ( p: Raw, q: Raw ) => { const u = tip( p, 1 ), v = tip( q, 0 ), by = u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ]; return { turns: by > 0, smooth: ( p.bent !== undefined || q.bent !== undefined ) && Math.abs( by ) < 0.05 * Math.hypot( ...u ) * Math.hypot( ...v ) }; }, p = bends( before, e ), q = bends( e, after );
			return { ...e, turns: [ p.turns && ! p.smooth && ! e.arch[ 0 ], q.turns && ! q.smooth && ! e.arch[ 1 ] ], smooth: p.smooth };

		} ) );

	} );

}

/** A side of a ring from one corner to the next, over as many edges as go on into one another: how long it is, and what is so far along it. `round`: it has no corner at all. */
interface Way { long: number; edges: Edge[]; round: boolean; at: ( s: number ) => { p: P2; d: P2; edge: Edge; /** so far along its run */ on: number } }
const lengthOf = ( { from: a, to: b, bent }: Edge ) => bent ? bent.r * Math.abs( bent.turn ) : Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
function waysOf( ring: readonly Edge[], chain: readonly Stretch[] ): Way[] {

	const start = ring.findIndex( ( e ) => ! e.smooth ), round = start < 0, all = round ? [ ...ring ] : [ ...ring.slice( start ), ...ring.slice( 0, start ) ], groups: Edge[][] = [];
	for ( const e of all ) if ( e.smooth && groups.length ) groups[ groups.length - 1 ].push( e ); else groups.push( [ e ] );
	return groups.filter( ( [ e ] ) => ! e.hidden ).map( ( edges ): Way => {

		const longs = edges.map( lengthOf ), long = longs.reduce( ( a, b ) => a + b, 0 );
		return { long, edges, round, at: ( s ) => {

			let k = 0;
			if ( round ) s = ( s % long + long ) % long;
			while ( k < edges.length - 1 && s > longs[ k ] ) s -= longs[ k ++ ];
			const edge = edges[ k ], { from: a, to: b, bent: c } = edge, r = chain[ edge.run ];
			if ( ! c ) { const whole = longs[ k ], d: P2 = [ ( b[ 0 ] - a[ 0 ] ) / whole, ( b[ 1 ] - a[ 1 ] ) / whole ], line = flat( r ), p = go( a, d, s ); return { p, d, edge, on: ( p[ 0 ] - r.from[ 0 ] ) * line.d[ 0 ] + ( p[ 1 ] - r.from[ 2 ] ) * line.d[ 1 ] }; }
			const w = Math.sign( c.turn ), t = c.from + w * s / c.r;
			return { p: [ c.at[ 0 ] + c.r * Math.cos( t ), c.at[ 1 ] + c.r * Math.sin( t ) ], d: [ - w * Math.sin( t ), w * Math.cos( t ) ], edge, on: c.s + c.way * s * bent( r ).r / c.r };

		} };

	} );

}
/** How far the middle of a straight piece must stand in for its ends not to stick out of a curved side that turns away. */
const sunk = ( { edge: { bent: c } }: ReturnType<Way[ 'at' ]>, long: number ) => c && c.turn > 0 ? long * long / 16 / c.r : 0;

/** The way the sides of a wall before and after one of its ways go into the wall from its corners; none where it does not turn. */
function besideOf( { edges }: Way, ring: readonly Edge[], chain: readonly Stretch[] ): [ P2 | null, P2 | null ] {

	const i = ring.indexOf( edges[ 0 ] ), k = ring.indexOf( edges[ edges.length - 1 ] ), n = ring.length;
	const side = ( e: Edge, end: boolean, on: boolean ): P2 | null => {

		if ( ! on || e.hidden || lengthOf( e ) < 0.01 ) return null;
		const [ w ] = waysOf( [ { ...e, smooth: false } ], chain ), { d } = w.at( end ? 0 : w.long );
		return end ? d : [ - d[ 0 ], - d[ 1 ] ];

	};
	return [ side( ring[ ( i + n - 1 ) % n ], false, edges[ 0 ].turns[ 0 ] ), side( ring[ ( k + 1 ) % n ], true, edges[ edges.length - 1 ].turns[ 1 ] ) ];

}
/** How far that way leans along a block that goes the way `d`, for each metre into the wall; 0 where it is square to it. */
const leanOf = ( v: P2 | null, d: P2 ): number => { if ( ! v ) return 0; const along = v[ 0 ] * d[ 0 ] + v[ 1 ] * d[ 1 ], into = v[ 1 ] * d[ 0 ] - v[ 0 ] * d[ 1 ]; return into < 0.2 || Math.abs( along ) < 0.02 ? 0 : along / into; };

/** One side of a wall's plan at a height, without the sides of its openings: where it begins and ends, walked with the outside on the left; how much it turns away at each end, the tangent of half that angle; its middle, radius and angles if it is curved. */
export interface Outline { side: 1 | - 1 | 0; from: Vec; to: Vec; turns: readonly [ number, number ]; about?: { at: readonly [ number, number ]; radius: number; from: number; turn: number } }
/** The outlines of a wall at a height: what runs along it there follows them. `inset`: how far they lie within its faces; less than 0 is outside. */
export function outlinesAt( chain: readonly Stretch[], y: number, inset = 0 ): Outline[] {

	const foot = chain[ 0 ].from[ 1 ] + y;
	return ringsAt( chain, y, inset ).flatMap( ( ring ) => ring.flatMap( ( e, i ): Outline[] => {

		if ( e.side === 'opening' || e.hidden || lengthOf( e ) < 0.01 ) return [];
		const n = ring.length, tip = ( q: Edge, end: 0 | 1 ): P2 => { const [ w ] = waysOf( [ { ...q, smooth: false } ], chain ); return w.at( end * w.long ).d; };
		// (beside an opening it ends square)
		const turn = ( p: Edge, q: Edge ) => { if ( p.side === 'opening' || q.side === 'opening' || p.hidden || q.hidden || lengthOf( p ) < 0.01 || lengthOf( q ) < 0.01 ) return 0; const u = tip( p, 1 ), v = tip( q, 0 ); return Math.tan( Math.atan2( u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ], u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] ) / 2 ); };
		return [ { side: e.side, from: [ e.from[ 0 ], foot, e.from[ 1 ] ], to: [ e.to[ 0 ], foot, e.to[ 1 ] ], turns: [ turn( ring[ ( i + n - 1 ) % n ], e ), turn( e, ring[ ( i + 1 ) % n ] ) ], ...e.bent ? { about: { at: e.bent.at, radius: e.bent.r, from: e.bent.from, turn: e.bent.turn } } : {} } ];

	} ) );

}
/** The same walls, each so much further out on one hand ( 1: the left of somebody who walks along them ) and of another thickness: what stands on what juts out of them. Their lengths, heads and openings are to be said anew. */
export function shifted( chain: readonly Stretch[], out: number, thick: number, hand: 1 | - 1 = 1 ): Stretch[] {

	const n = chain.length, closes = n > 1 && Math.hypot( chain[ n - 1 ].to[ 0 ] - chain[ 0 ].from[ 0 ], chain[ n - 1 ].to[ 2 ] - chain[ 0 ].from[ 2 ] ) < 0.02;
	const off = ( r: Stretch ) => r.thick / 2 + out - thick / 2, moved = ( r: Stretch, p: Vec ): Vec => { const k = hand * off( r ); if ( r.about ) { const [ x, z ] = r.about.at, R = Math.hypot( p[ 0 ] - x, p[ 2 ] - z ), f = ( R + k * Math.sign( r.about.turn ) ) / R; return [ x + ( p[ 0 ] - x ) * f, p[ 1 ], z + ( p[ 2 ] - z ) * f ]; } const { d } = flat( r ); return [ p[ 0 ] + d[ 1 ] * k, p[ 1 ], p[ 2 ] - d[ 0 ] * k ]; };
	const corner = ( a: Stretch, b: Stretch ): Vec | null => { if ( a.about || b.about ) return null; const p = moved( a, a.to ), q = moved( b, b.from ), { d: u } = flat( a ), { d: v } = flat( b ), by = u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ]; if ( Math.abs( by ) < 0.01 ) return null; const t = ( ( q[ 0 ] - p[ 0 ] ) * v[ 1 ] - ( q[ 2 ] - p[ 2 ] ) * v[ 0 ] ) / by; return [ p[ 0 ] + u[ 0 ] * t, p[ 1 ], p[ 2 ] + u[ 1 ] * t ]; };
	return chain.map( ( r, i ) => { const before = i ? chain[ i - 1 ] : closes ? chain[ n - 1 ] : null, after = i < n - 1 ? chain[ i + 1 ] : closes ? chain[ 0 ] : null; return { ...r, thick, from: ( before && corner( before, r ) ) ?? moved( r, r.from ), to: ( after && corner( r, after ) ) ?? moved( r, r.to ), holes: undefined }; } );

}

export interface Course {
	/** a block: how long, how high, how deep into the wall; the joints between and under them */
	size: Readonly<Vec>;
	joint: number;
	/** after so many laid along the wall one lies across it; none if not said */
	across?: number;
	/** what lies across a course comes over the middle between those of the course under it, as bricklayers do it: every other course begins with three quarters of a brick. Otherwise it begins in the middle of the pattern, and some joints stand over one another */
	centred?: boolean;
	/** how long the next block is, a share of the usual: a wall of stones of no one length */
	next?: () => number;
	/** where a wall turns by another than a right angle its blocks are cut to that; those of a curved wall and beside a splayed opening always are */
	cut?: boolean;
	/** the corners are laid already, of stones that go so far along the one side and so far along the other, turn about; `odd`: the longer way lies on the side that begins there */
	corners?: { long: number; short: number; odd: boolean };
}

/** How far the stones of the two corners go along a side of a wall: one the longer way and one the shorter, and less where there is no room for both. */
function armsOn( side: number, [ begins, ends ]: readonly boolean[], { long, short, odd }: NonNullable<Course[ 'corners' ]>, joint: number ): [ number, number ] {

	const other = ( odd ? ends : begins ) ? short + joint : 0, rest = side - other, far = rest - long < 0.14 ? rest : long, two = begins && ends && far < short ? ( side - joint ) / 2 : 0;
	return two ? [ two, two ] : odd ? [ begins ? far : 0, ends ? short : 0 ] : [ begins ? short : 0, ends ? far : 0 ];

}

/** One course round a whole wall, `y` over its foot. */
export function courseOf( chain: readonly Stretch[], y: number, row: number, { size: [ long, high, deep ], joint, across, centred, next, corners, cut }: Course, inset = 0 ): Placed[] {

	const heads = chain.map( ( _, i ) => headOver( chain, i, y + high / 2 ) );
	const out: Placed[] = [], odd = row % 2 === 1, foot = chain[ 0 ].from[ 1 ], usual = long, skewed = ! corners && ( cut || chain.some( ( r ) => r.about || r.holes?.some( ( h ) => h.splay ) ) );
	for ( const ring of ringsAt( chain, y + high / 2, inset, high / 2 ) ) for ( const one of waysOf( ring, chain ) ) {

		const { long: whole, edges, round, at: spot } = one, beside = skewed && ! round ? besideOf( one, ring, chain ) : [ null, null ], skew = [ leanOf( beside[ 0 ], spot( 0 ).d ), leanOf( beside[ 1 ], spot( whole ).d ) ];
		// (a straight stone in a curve is short, or its ends would stand out)
		const most = Math.sqrt( 0.09 * Math.min( ...edges.map( ( e ) => e.bent?.r ?? Infinity ) ) );

		const turns = [ edges[ 0 ].turns[ 0 ], edges[ edges.length - 1 ].turns[ 1 ] ], arch = [ edges[ 0 ].arch[ 0 ], edges[ edges.length - 1 ].arch[ 1 ] ];
		const taken = corners && armsOn( whole, turns, corners, joint ).map( ( l ) => l + joint );
		const begin = taken && turns[ 0 ] ? taken[ 0 ] : turns[ 0 ] && ! odd ? deep * Math.hypot( 1, skew[ 0 ] ) + joint : turns[ 0 ] ? 0 : joint / 2, end = whole - ( taken && turns[ 1 ] ? taken[ 1 ] : turns[ 1 ] && odd ? deep * Math.hypot( 1, skew[ 1 ] ) + joint : turns[ 1 ] ? 0 : joint / 2 ), room = end - begin;
		if ( room < 0.02 ) continue;
		const pieces: Array<{ s: number; l: number; end: boolean }> = [];
		if ( round ) {

			// (there is no end where a cut block could go: all give way a little)
			const lots: number[] = [];
			for ( let s = 0; s < whole - 0.5 * ( usual + joint ); ) { const l = Math.min( most, usual * ( next?.() ?? 1 ) ) + joint; lots.push( l ); s += l; }
			const k = whole / lots.reduce( ( a, b ) => a + b, 0 );
			let s = odd ? lots[ 0 ] / 2 : 0;
			for ( const l of lots ) { pieces.push( { s: s - begin, l: l * k - joint, end: false } ); s += l * k; }

		} else {

			// (every other course begins half a turn on; where the wall turns inward no block of the other side shifts it, and it begins with half a one)
			const halved = odd && across === undefined && ! next && ! turns[ 0 ];
			let from = 0, turn = across && odd ? Math.ceil( across / 2 ) : 0;
			if ( across && centred && odd ) {

				// (the course under this one has a brick across at its corner, or would have one before its beginning)
				const lap = across * ( long + joint ) + deep + joint, one = long + joint;
				let left = ( turns[ 0 ] ? 0 : - deep - joint / 2 ) + lap / 2 - begin - joint;
				if ( left < 0.6 * long ) left += lap;
				const whole = Math.floor( ( left + joint ) / one ), rest = left - whole * one, first = rest > 0.6 * long ? [ rest ] : rest < 0.02 ? [] : [ 0.75 * long, rest + one - joint - 0.75 * long ];
				for ( const l of [ ...first, ...Array.from( { length: whole - ( first.length === 2 ? 1 : 0 ) }, () => long ) ] ) if ( from < room - 0.004 ) { pieces.push( { s: from, l: Math.min( l, room - from ), end: false } ); from += l + joint; }
				turn = across;

			}
			for ( let s = from, k = turn; s < room - 0.004; k ++ ) { const end = across !== undefined && k % ( across + 1 ) === across; long = halved && ! k ? Math.min( most, ( usual - joint ) / 2 ) : Math.min( most, usual * ( next?.() ?? 1 ) ); const l = Math.min( end ? deep : long, room - s ); pieces.push( { s, l, end: end && l > 0.9 * deep } ); s += l + joint; }
			long = Math.min( most, usual );
			const last = pieces[ pieces.length - 1 ], one = pieces[ pieces.length - 2 ];
			if ( one && last.l < 0.35 * long && ! last.end ) { const both = one.l + joint + last.l, l = ( both - joint ) / 2; if ( both <= long ) { one.l = both; one.end = false; pieces.pop(); } else { one.l = last.l = l; one.end = false; last.s = one.s + l + joint; } }
			// (what is less than a joint is no gap: the last one goes on to the corner)
			if ( room - last.s - last.l > 0.004 ) last.l = room - last.s;

		}
		let early: number | null = null;
		pieces.forEach( ( p, k ) => {

			let s0 = early ?? begin + p.s, s1 = begin + p.s + p.l;
			early = null;
			// (under a sloping head a block is cut where the slope takes it)
			const at = ( s: number ) => { const q = spot( s ); return headAt( heads[ q.edge.run ], q.on ) - y - 0.4 * high; }, h0 = at( s0 ), h1 = at( s1 );
			if ( ! cut && h0 < 0 && h1 < 0 ) return;
			if ( ! cut && ( h0 < 0 || h1 < 0 ) ) {

				// (where the head jumps from one height to another it is cut at the jump)
				let low = s0, far = s1;
				for ( let i = 0; i < 14; i ++ ) { const m = ( low + far ) / 2; if ( at( m ) < 0 === h0 < 0 ) low = m; else far = m; }
				if ( h0 < 0 ) s0 = low; else s1 = low;
				// (a splinter that is left there goes to the block beside it)
				if ( s1 - s0 < 0.03 && k > 0 && k < pieces.length - 1 && Math.abs( at( low - 0.002 ) - at( low + 0.002 ) ) > 0.5 * high ) {

					const before = out[ out.length - 1 ];
					if ( h0 < 0 ) early = s0; else if ( before && before.row === row && ! before.face ) { const more = s1 - s0 + joint; before.long += more; before.at = [ before.at[ 0 ] + before.along[ 0 ] * more / 2, before.at[ 1 ], before.at[ 2 ] + before.along[ 2 ] * more / 2 ]; before.end = false; }
					return;

				}

			}
			if ( s1 - s0 < 0.03 && ! ( k === 0 && arch[ 0 ] || k === pieces.length - 1 && arch[ 1 ] ) ) return;
			const m = spot( ( s0 + s1 ) / 2 ), d = m.d, outward: Vec = [ d[ 1 ], 0, - d[ 0 ] ], c = go( m.p, [ outward[ 0 ], outward[ 2 ] ], - sunk( m, s1 - s0 ) );
			const one: Placed = { at: [ c[ 0 ], foot + y, c[ 1 ] ], along: [ d[ 0 ], 0, d[ 1 ] ], out: outward, long: s1 - s0, end: p.end && s1 - s0 > 0.9 * deep, row }, face = cutAt( [ k ? null : arch[ 0 ], k < pieces.length - 1 ? null : arch[ 1 ] ], m.edge, chain, y, high, s1 - s0, joint );
			// (where the wall does not turn square the block that shows its end there is cut to the other side)
			const near = k || taken || ! odd ? 0 : leanOf( beside[ 0 ], d ), far = k < pieces.length - 1 || taken || odd ? 0 : leanOf( beside[ 1 ], d ), h = ( s1 - s0 ) / 2;
			if ( face && ! face.length ) return;
			// (stone is cut to a sloping head)
			const under = cut ? underHead( face ?? squareOf( s1 - s0, high ), heads[ m.edge.run ], spot( s0 ).on, spot( s1 ).on, s1 - s0, y + high / 2 ) : null;
			if ( under ) for ( const piece of under ) out.push( { ...one, face: piece } );
			else if ( face ) out.push( { ...one, face } );
			else out.push( near || far ? { ...one, plan: [ [ - h, 0 ], [ h, 0 ], [ h + far * deep, - deep ], [ - h + near * deep, - deep ] ] } : one );

		} );

	}
	// (where the head goes up in a step the blocks of the two faces show their ends there, and one across the wall fills what is between those)
	if ( ! cut ) for ( const run of chain ) for ( let i = 1; i < run.head.length && ! run.about; i ++ ) {

		const [ s0, h0 ] = run.head[ i - 1 ], [ s1, h1 ] = run.head[ i ], wide = run.thick - 2 * ( deep + joint + inset ), mid = y + 0.4 * high, e = h1 > h0 ? - 1 : 1;
		if ( s1 - s0 > 1e-4 || Math.abs( h1 - h0 ) < 0.5 * high || Math.min( h0, h1 ) >= mid || Math.max( h0, h1 ) < mid || wide < 0.03 ) continue;
		const { at, along } = alongRun( run, s0 ), u: Vec = [ e * along[ 0 ], 0, e * along[ 2 ] ];
		out.push( { at: [ at[ 0 ] - u[ 0 ] * inset, foot + y, at[ 2 ] - u[ 2 ] * inset ], along: [ - u[ 2 ], 0, u[ 0 ] ], out: u, long: wide, end: false, row } );

	}
	return out;

}

/** What is left of an outline under the head of its wall: a piece for each straight part of that. `from`, `to`: how far along the wall its left and its right end are; `low`: how high its middle is. Nothing if all of it is. */
function underHead( line: readonly Point[], head: Stretch[ 'head' ], from: number, to: number, long: number, low: number ): Point[][] | null {

	const turn = ( to - from ) / long, mid = ( from + to ) / 2, clip = ( poly: readonly Point[], keep: ( p: Point ) => number ): Point[] => poly.flatMap( ( p, i ): Point[] => { const q = poly[ ( i + 1 ) % poly.length ], a = keep( p ), b = keep( q ), out: Point[] = a >= 0 ? [ p ] : []; if ( a >= 0 !== b >= 0 ) { const t = a / ( a - b ); out.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ] ); } return out; } );
	const top = Math.max( ...line.map( ( p ) => p[ 1 ] ) ) + low;
	if ( Math.abs( turn ) < 1e-3 ) { const h = headAt( head, mid ) - low; return h >= top - low - 0.001 ? null : [ clip( line, ( p ) => h - p[ 1 ] ) ].filter( big ); }
	const a = Math.min( from, to ), b = Math.max( from, to ), parts: Array<readonly [ number, number, number, number ]> = [];
	for ( let i = 0; i <= head.length; i ++ ) { const p = head[ i - 1 ] ?? [ - Infinity, head[ 0 ][ 1 ] ], q = head[ i ] ?? [ Infinity, head[ head.length - 1 ][ 1 ] ]; if ( q[ 0 ] > a + 1e-6 && p[ 0 ] < b - 1e-6 && q[ 0 ] > p[ 0 ] ) parts.push( [ p[ 0 ], p[ 1 ], q[ 0 ], q[ 1 ] ] ); }
	const at = ( [ s0, h0, s1, h1 ]: typeof parts[ 0 ], s: number ) => Number.isFinite( s1 - s0 ) ? h0 + ( h1 - h0 ) * ( s - s0 ) / ( s1 - s0 ) : Number.isFinite( s0 ) ? h0 : h1;
	if ( parts.every( ( p ) => Math.min( at( p, Math.max( a, p[ 0 ] ) ), at( p, Math.min( b, p[ 2 ] ) ) ) >= top - 0.001 ) ) return null;
	return parts.map( ( p ) => { let poly: Point[] = [ ...line ]; if ( p[ 0 ] > a ) poly = clip( poly, ( q ) => mid + turn * q[ 0 ] - p[ 0 ] ); if ( p[ 2 ] < b ) poly = clip( poly, ( q ) => p[ 2 ] - mid - turn * q[ 0 ] ); return clip( poly, ( q ) => at( p, mid + turn * q[ 0 ] ) - low - q[ 1 ] ); } ).filter( big );

}
/** Whether an outline is more than a splinter. */
const big = ( line: readonly Point[] ): boolean => { if ( line.length < 3 ) return false; let area = 0, x0 = Infinity, x1 = - Infinity, y0 = Infinity, y1 = - Infinity; line.forEach( ( [ x, y ], i ) => { const [ u, v ] = line[ ( i + 1 ) % line.length ]; area += x * v - u * y; x0 = Math.min( x0, x ); x1 = Math.max( x1, x ); y0 = Math.min( y0, y ); y1 = Math.max( y1, y ); } ); return Math.abs( area ) / 2 > 0.0006 && x1 - x0 > 0.02 && y1 - y0 > 0.015; };
const squareOf = ( long: number, high: number ): Point[] => [ [ - long / 2, - high / 2 ], [ long / 2, - high / 2 ], [ long / 2, high / 2 ], [ - long / 2, high / 2 ] ];

/** What is left of a block of a course where the ring of an arch takes some of it: about its middle, along and up. */
function cutAt( arch: readonly [ Hole | null, Hole | null ], edge: Edge, chain: readonly Stretch[], y: number, high: number, long: number, joint: number ): Point[] | undefined {

	if ( ! arch[ 0 ] && ! arch[ 1 ] ) return undefined;
	const { d } = flat( chain[ edge.run ] ), n = Math.max( 2, Math.ceil( high / 0.045 ) ), hand = ( edge.bent ? edge.bent.way : Math.sign( ( edge.to[ 0 ] - edge.from[ 0 ] ) * d[ 0 ] + ( edge.to[ 1 ] - edge.from[ 1 ] ) * d[ 1 ] ) ) as 1 | - 1;
	/** how far the block goes toward an opening at each height, from below; not beyond the middle of that */
	const upTo = ( h: Hole | null ): number[] => { if ( ! h ) return Array.from( { length: n + 1 }, () => long / 2 ); const own = seenFrom( h, hand ), half = openAt( own, y + high / 2 ); return Array.from( { length: n + 1 }, ( _, i ) => long / 2 + half - Math.max( joint / 2, openAt( own, y + high * Math.min( 0.9999, Math.max( 1e-4, i / n ) ) ) ) ); };
	const near = upTo( arch[ 0 ] ), far = upTo( arch[ 1 ] ), left: Point[] = [], right: Point[] = [];
	// (what would end in a splinter is left out)
	for ( let i = 0; i <= n; i ++ ) if ( near[ i ] + far[ i ] > 0.02 ) { const v = ( i / n - 0.5 ) * high; left.push( [ - near[ i ], v ] ); right.push( [ far[ i ], v ] ); }
	const line = right.length > 1 ? [ ...right, ...left.reverse() ] : [];
	return line;

}

/** A stone that turns a right angle: `long` along the side it shows its length on, and so far into the wall. */
export interface CornerStone extends Placed { into: number }
/** The stones that turn a wall's corners over one height, wherever it turns away from who looks, at the sides of its openings too: each goes further along one side than along the other. */
export function cornersOf( chain: readonly Stretch[], y: number, high: number, arms: NonNullable<Course[ 'corners' ]>, joint = 0, inset = 0 ): CornerStone[] {

	const out: CornerStone[] = [], foot = chain[ 0 ].from[ 1 ];
	for ( const ring of ringsAt( chain, y + high / 2, inset ) ) ring.forEach( ( e, k ) => {

		if ( ! e.turns[ 0 ] || e.hidden ) return;
		const before = ring[ ( k + ring.length - 1 ) % ring.length ];
		if ( before.hidden || lengthOf( e ) < 0.04 || lengthOf( before ) < 0.04 ) return;
		const p = waysOf( [ { ...before, smooth: false } ], chain )[ 0 ], q = waysOf( [ { ...e, smooth: false } ], chain )[ 0 ], u = p.at( p.long ).d, v = q.at( 0 ).d, right = Math.abs( u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] ) < 0.05;
		const a = armsOn( p.long, before.turns, arms, joint )[ 1 ], b = armsOn( q.long, e.turns, arms, joint )[ 0 ];
		if ( a < 0.02 || b < 0.02 ) return;
		if ( headAt( headOver( chain, e.run, y + high / 2 ), q.at( 0 ).on ) < y + 0.5 * high ) return;
		if ( right ) {

			// (the one that goes furthest shows its length)
			if ( a >= b ) { const m = go( e.from, u, - a / 2 ); out.push( { at: [ m[ 0 ], foot + y, m[ 1 ] ], along: [ u[ 0 ], 0, u[ 1 ] ], out: [ u[ 1 ], 0, - u[ 0 ] ], long: a, end: false, row: 0, into: b } ); }
			else { const m = go( e.from, v, b / 2 ); out.push( { at: [ m[ 0 ], foot + y, m[ 1 ] ], along: [ v[ 0 ], 0, v[ 1 ] ], out: [ v[ 1 ], 0, - v[ 0 ] ], long: b, end: false, row: 0, into: a } ); }
			return;

		}
		// from above: along the one face to the corner, along the other, and back inside the wall
		const o: P2 = [ v[ 1 ], - v[ 0 ] ], w: P2 = [ u[ 1 ], - u[ 0 ] ], deep = Math.min( 0.8 * Math.min( a, b ), 0.26 ), far = go( e.from, v, b ), near = go( e.from, u, - a ), t = Math.tan( Math.acos( Math.max( - 1, Math.min( 1, u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] ) ) ) / 2 ) * deep, mid = go( go( e.from, v, t ), o, - deep );
		const plan = [ near, e.from, far, go( far, o, - deep ), mid, go( near, w, - deep ) ].map( ( r ): Point => [ ( r[ 0 ] - e.from[ 0 ] ) * v[ 0 ] + ( r[ 1 ] - e.from[ 1 ] ) * v[ 1 ], ( r[ 0 ] - e.from[ 0 ] ) * o[ 0 ] + ( r[ 1 ] - e.from[ 1 ] ) * o[ 1 ] ] );
		out.push( { at: [ e.from[ 0 ], foot + y, e.from[ 1 ] ], along: [ v[ 0 ], 0, v[ 1 ] ], out: [ o[ 0 ], 0, o[ 1 ] ], long: a + b, end: false, row: 0, into: 0, plan } );

	} );
	return out;

}

/** Slabs of one breadth that cover every face of a wall between two heights, for what is not laid in courses: a coat of lime, the mortar behind the joints. The last of a side lies partly behind the one before it. They are cut to the head of the wall. `thick`: how far they go into it. */
export function slabsOf( chain: readonly Stretch[], y: number, high: number, wide: number, inset = 0, edge = 0, thick = 0 ): Placed[] {

	const out: Placed[] = [], foot = chain[ 0 ].from[ 1 ], heads = chain.map( ( _, i ) => headOver( chain, i, y + high / 2 ) );
	const skewed = thick > 0 && chain.some( ( r ) => r.about || r.holes?.some( ( h ) => h.splay ) );
	for ( const ring of ringsAt( chain, y + high / 2, inset ) ) for ( const one of waysOf( ring, chain ) ) {

		// (behind a corner that is less than square a slab ends sooner, or its back would come out at the other side)
		const { long: whole, edges, at } = one, skew = skewed && ! one.round ? besideOf( one, ring, chain ).map( ( v, i ) => { const k = leanOf( v, at( i ? whole : 0 ).d ); return Math.max( 0, i ? - k : k ) * thick; } ) : [ 0, 0 ];

		// (on a curve they are narrow, or their ends would stand before the blocks)
		const room = whole - 2 * edge - skew[ 0 ] - skew[ 1 ], tight = Math.min( ...edges.map( ( e ) => e.bent?.r ?? Infinity ) ), broad = Math.min( wide, Math.max( 0.06, Math.round( Math.sqrt( 0.04 * tight ) * 50 ) / 50 ) );
		if ( room < 0.02 ) continue;
		for ( let k = 0; k * broad < room - 0.01; k ++ ) {

			const l = Math.min( broad, room ), m = at( edge + skew[ 0 ] + Math.min( k * broad, room - l ) + l / 2 ), { d } = m;
			const under = underHead( squareOf( l, high ), heads[ m.edge.run ], at( edge + skew[ 0 ] + Math.min( k * broad, room - l ) ).on, at( edge + skew[ 0 ] + Math.min( k * broad, room - l ) + l ).on, l, y + high / 2 );
			const p = go( m.p, [ d[ 1 ], - d[ 0 ] ], - ( m.edge.bent ? 2 * sunk( m, l ) + 0.006 : 0 ) );
			const one: Placed = { at: [ p[ 0 ], foot + y, p[ 1 ] ], along: [ d[ 0 ], 0, d[ 1 ] ], out: [ d[ 1 ], 0, - d[ 0 ] ], long: l, end: false, row: k };
			if ( under ) for ( const face of under ) out.push( { ...one, face } );
			else out.push( one );

		}

	}
	return out;

}

/** One face of a wall as a whole: the middle of its lower edge, how long and how high it is. `past`: how far a place on it, so far along from its middle and so high over the wall's foot, lies past the wall's head or in an opening, metres; less than 0 where the wall is. `round`: it is curved: the radius, less than 0 if it is hollow. */
export interface WallFace { at: Vec; along: Vec; out: Vec; long: number; low: number; high: number; past: ( x: number, y: number ) => number; round?: number }

/** All the faces of a wall between two heights, the sides of its openings too, for what is laid on in one piece. */
export function facesOf( chain: readonly Stretch[], low: number, high: number, inset = 0 ): WallFace[] {

	const foot = chain[ 0 ].from[ 1 ], out: WallFace[] = [];
	for ( const ring of ringsAt( chain.map( ( r ) => ( { ...r, holes: undefined } ) ), low, inset ) ) for ( const e of ring ) {

		// (the end of a wall no thicker than its two coats is no face)
		if ( lengthOf( e ) < 0.01 ) continue;
		// (a curved face is laid on in strips, none so broad that it could not be bent)
		// (the hollow side of a pillar is nothing but its middle)
		if ( e.bent && e.bent.r < 0.05 ) continue;
		const [ { long: all, at } ] = waysOf( [ { ...e, smooth: false } ], chain ), parts = e.bent ? Math.max( 1, Math.ceil( all / Math.min( 2.6, 1.2 * e.bent.r ) ) ) : 1, long = all / parts, r = chain[ e.run ], line = flat( r ), head = headOver( chain, e.run, low );
		for ( let k = 0; k < parts; k ++ ) {

			const { p: m, d, on } = at( ( k + 0.5 ) * long ), turn = e.bent ? e.bent.way * longOf( r ) / Math.abs( r.about!.turn ) / e.bent.r : d[ 0 ] * line.d[ 0 ] + d[ 1 ] * line.d[ 1 ], hand = Math.sign( turn ) as 1 | - 1, whole = Math.abs( r.about?.turn ?? 0 ) > 6.28 ? longOf( r ) : 0;
			out.push( { at: [ m[ 0 ], foot + low, m[ 1 ] ], along: [ d[ 0 ], 0, d[ 1 ] ], out: [ d[ 1 ], 0, - d[ 0 ] ], long, low, high, ...e.bent ? { round: Math.sign( e.bent.turn ) * e.bent.r } : {}, past: ( x, y ) => {

				const s = on + turn * x;
				let far = y - headAt( head, s );
				for ( const said of r.holes ?? [] ) { const h = seenFrom( said, hand ), end = endOf( h ), away = Math.abs( s - h.at ); far = Math.max( far, Math.min( openAt( h, Math.max( h.foot, Math.min( end, y ) ) ) + inset - ( whole ? Math.min( away % whole, whole - away % whole ) : away ), y - h.foot, end - y ) ); }
				return far;

			} } );

		}

	}
	for ( const r of chain ) for ( const h of r.holes ?? [] ) for ( const e of [ - 1, 1 ] ) {

		const from = Math.max( low, h.foot ), to = Math.min( high, h.head );
		if ( to - from <= 0.05 || h.round ) continue;
		if ( h.splay || r.about ) {

			const [ p, q ] = ( [ 1, - 1 ] as const ).map( ( hand ): P2 => { const { at, along: d } = alongRun( r, h.at + e * ( h.wide / 2 + ( h.splay?.[ hand > 0 ? 0 : 1 ] ?? 0 ) + inset ) ), k = hand * ( r.thick / 2 - inset ); return [ at[ 0 ] + d[ 2 ] * k, at[ 2 ] - d[ 0 ] * k ]; } ), [ a, b ] = e < 0 ? [ p, q ] : [ q, p ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: P2 = [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 1 ] - a[ 1 ] ) / l ];
			out.push( { at: [ ( a[ 0 ] + b[ 0 ] ) / 2, foot + from, ( a[ 1 ] + b[ 1 ] ) / 2 ], along: [ d[ 0 ], 0, d[ 1 ] ], out: [ d[ 1 ], 0, - d[ 0 ] ], long: l, low: from, high: to, past: () => - 1 } );
			continue;

		}
		const { d } = flat( r ), at = go( [ r.from[ 0 ], r.from[ 2 ] ], d, h.at + e * ( h.wide / 2 + inset ) );
		out.push( { at: [ at[ 0 ], foot + from, at[ 1 ] ], along: [ e * d[ 1 ], 0, - e * d[ 0 ] ], out: [ - e * d[ 0 ], 0, - e * d[ 1 ] ], long: r.thick - 2 * inset, low: from, high: to, past: () => - 1 } );

	}
	return out;

}
