// Vaults and domes: the curved faces they are made of, the ribs those lie on, and where each stone of a
// curved face lies.
//
// Whatever a vault is called, its face is a few patches, each swept from where it springs to its crown: a
// barrel has two, a groined bay one from each half of each side to the diagonal beside it, a dome one that
// goes all the way round, a spire one a side. A patch is a function of two shares, so far along a course
// and so far up. One rule lays them all: courses of one breadth from the springing up, stones along each,
// the joints of one course over the stones of the last, and what comes to the edge of the patch cut to it.
// A face may be seen from within or from without; its stones lie behind it either way.
import type { Point } from '../../making/Drawing.ts';
import { type Vec, cross, dot, unit } from '../../vegetation/grown/Axis.ts';
import { type Arc, type ArchShape, arcsOf } from './Arches.ts';
import type { Placed } from './Courses.ts';

/** A place on a curved face: so far along a course and so far up from where it springs, each from 0 to 1. */
export type Patch = ( u: number, v: number ) => Vec;
/** `round`: its courses close on themselves. `faces`: a place under it, from which it is seen, the stones lying on the other side; `away`: it is seen from without instead, and every stone looks away from that place, wherever round it the stone lies. `looks`: which way its face looks at each place, for one that goes so far round that no single place is under all of it. */
export interface Shell { patch: Patch; round?: boolean; faces: Vec; away?: boolean; looks?: Patch }
/** A stone of a curved face: `at` is the middle of what is seen of it, and it is so high. `bows`: how far the face itself stands out of its corners' plane there, less than 0 if it is hollow. */
export interface FaceStone extends Placed { high: number; bows: number }
/** An arch of ribs in an upright plane: the place under its crown at the height where it springs, the way from there to its right foot, its arcs, and whether its left half is there too. */
export interface Rib { as: 'side' | 'diagonal'; at: Vec; way: Vec; arcs: Arc[]; both: boolean }

/** A roof of masonry over a passage or a room: the room's outline ( x, z ), how high its curve begins, how much it rises from there, how thick it is. A barrel runs along the first side; a dome stands on the largest circle in the outline; `cloister` has a face over each side, that lie on one another at the corners: a spire is one with a `straight` curve. `arch`: how the curve is struck, one circle if not said. `crown`: how much the arches over the sides rise, as much as the middle if not said. `open`: how much of its way up it goes, a share: what is left is a round opening. `cells`: only the faces over these sides. */
export interface Vault { of?: string; as: 'barrel' | 'groin' | 'ribs' | 'dome' | 'cloister'; corners: ReadonlyArray<readonly [ number, number ]>; spring: number; rise: number; thick: number; arch?: ArchShape | 'straight'; crown?: number; open?: number; cells?: readonly number[]; /** from where one sees it, from under it if not said */ seen?: 'inside' | 'outside' | 'both'; /** a dome's or a barrel's own curve instead of an arch's, from its foot to its crown: how far from the middle and how high, metres; drawn through these places */ line?: readonly Point[]; /** its outside is made of so many ribs that stand out so far, metres, less toward the crown */ ribs?: { count: number; deep: number } }

const mix = ( a: Readonly<Vec>, b: Readonly<Vec>, t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], long = ( a: Readonly<Vec> ) => Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] );

/** The right half of an arch as a curve from its foot to its crown, `out` metres outside it: how far from the middle and how high at a share of the way. */
export function curveOf( as: ArchShape | 'straight', half: number, rise: number, out = 0 ): ( t: number ) => Point {

	if ( as === 'straight' ) return ( t ) => [ ( half + out ) * ( 1 - t ), rise * t ];
	// (further out the two halves of a pointed one meet higher up: its last arc goes on to the middle)
	const arcs = arcsOf( { as, wide: 2 * half, rise } ).map( ( a, i, all ): Arc => { const far = a.r + a.side * out; return i < all.length - 1 || Math.abs( a.at[ 0 ] ) < 1e-6 ? a : { ...a, to: a.side > 0 ? Math.acos( Math.max( - 1, Math.min( 1, - a.at[ 0 ] / far ) ) ) : a.to }; } ), ways = arcs.map( ( { r, from, to } ) => r * Math.abs( to - from ) ), all = ways.reduce( ( a, b ) => a + b, 0 );
	return ( t ) => {

		let s = Math.max( 0, Math.min( 1, t ) ) * all, k = 0;
		while ( k < arcs.length - 1 && s > ways[ k ] ) s -= ways[ k ++ ];
		const { at, r, from, to, side } = arcs[ k ], a = from + ( to - from ) * s / ways[ k ], far = r + side * out;
		return [ Math.max( 0, at[ 0 ] + far * Math.cos( a ) ), at[ 1 ] + far * Math.sin( a ) ];

	};

}

/** A curve through places of its own, by its length; `out` metres outside it. */
function lineOf( line: readonly Point[], out: number ): ( t: number ) => Point {

	const n = line.length, at = ( i: number ) => line[ Math.max( 0, Math.min( n - 1, i ) ) ], fine: Point[] = [], run = [ 0 ];
	for ( let i = 0; i < n - 1; i ++ ) for ( let k = 0; k < 16; k ++ ) { const [ a, b, c, d ] = [ at( i - 1 ), at( i ), at( i + 1 ), at( i + 2 ) ], t = k / 16, on = ( e: 0 | 1 ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ); fine.push( [ Math.max( 0, on( 0 ) ), on( 1 ) ] ); }
	fine.push( line[ n - 1 ] );
	for ( let i = 1; i < fine.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( fine[ i ][ 0 ] - fine[ i - 1 ][ 0 ], fine[ i ][ 1 ] - fine[ i - 1 ][ 1 ] ) );
	const all = run[ run.length - 1 ];
	return ( t ) => {

		const s = Math.max( 0, Math.min( 1, t ) ) * all;
		let i = 1;
		while ( i < fine.length - 1 && run[ i ] < s ) i ++;
		const a = fine[ i - 1 ], b = fine[ i ], l = Math.max( 1e-9, run[ i ] - run[ i - 1 ] ), k = ( s - run[ i - 1 ] ) / l;
		return [ Math.max( 0, a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k + out * ( b[ 1 ] - a[ 1 ] ) / l ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k - out * ( b[ 0 ] - a[ 0 ] ) / l ];

	};

}

/** The faces of a vault as one sees them from below, and its ribs. `lift`: how far behind a rib's own line the faces lie: they rest on its back. `outside`: the faces as they are seen from above instead, for a dome or a spire with nothing over it. */
export function vaultOf( { as, corners, spring, rise, thick, arch = 'arc', crown = rise, open = 1, cells, line, ribs: ribbing }: Vault, { lift = 0, outside = false }: { lift?: number; outside?: boolean } = {} ): { shells: Shell[]; ribs: Rib[]; top: Vec } {

	const n = corners.length, c: Point = [ corners.reduce( ( s, p ) => s + p[ 0 ], 0 ) / n, corners.reduce( ( s, p ) => s + p[ 1 ], 0 ) / n ], out = outside ? thick : lift, within: Vec = [ c[ 0 ], spring + 0.2 * rise, c[ 1 ] ], shells: Shell[] = [], ribs: Rib[] = [], up = ( k: number ) => cells?.includes( k ) ?? true;
	const side = ( i: number ) => { const a = corners[ i ], b = corners[ ( i + 1 ) % n ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return { a, b, l, d: [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 1 ] - a[ 1 ] ) / l ] as Point, m: [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 ] as Point }; };
	/** how far the middle lies from a side */
	const near = ( i: number ) => { const { a, d } = side( i ); return Math.abs( ( c[ 0 ] - a[ 0 ] ) * d[ 1 ] - ( c[ 1 ] - a[ 1 ] ) * d[ 0 ] ); };
	const seen = ( patch: Patch, round?: boolean ): Shell => ( { patch: ( u, v ) => patch( u, v * open ), round, faces: within, away: outside } );
	if ( as === 'dome' ) {

		const R = Math.min( ...corners.map( ( _, i ) => near( i ) ) ), curve = line ? lineOf( line, out ) : curveOf( arch, R, rise, out );
		shells.push( seen( ( u, v ) => { const [ r, y ] = curve( v ), a = 2 * Math.PI * u, x = ribbing && outside ? r + ribbing.deep * Math.min( 1, r / R ) * ( 2 * Math.sqrt( Math.abs( Math.sin( Math.PI * u * ribbing.count ) ) ) - 1 ) / 2 : r; return [ c[ 0 ] + x * Math.cos( a ), spring + y, c[ 1 ] + x * Math.sin( a ) ]; }, true ) );

	} else if ( as === 'cloister' ) {

		corners.forEach( ( _, i ) => {

			if ( ! up( i ) ) return;
			const { a, b } = side( i ), far = near( i ), curve = curveOf( arch, far, rise, out );
			shells.push( seen( ( u, v ) => { const [ x, y ] = curve( v ), k = x / far; return [ c[ 0 ] + ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * u - c[ 0 ] ) * k, spring + y, c[ 1 ] + ( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * u - c[ 1 ] ) * k ]; } ) );

		} );

	} else if ( as === 'barrel' ) {

		// (from the first side to the one over against it)
		const [ p, q, r, s ] = corners, half = Math.hypot( ( s[ 0 ] + r[ 0 ] - p[ 0 ] - q[ 0 ] ) / 2, ( s[ 1 ] + r[ 1 ] - p[ 1 ] - q[ 1 ] ) / 2 ) / 2, curve = line ? lineOf( line, out ) : curveOf( arch, half, rise, out );
		for ( const [ a, b, e, f ] of [ [ p, q, s, r ], [ s, r, p, q ] ] ) shells.push( { ...seen( ( u, v ) => { const [ x, y ] = curve( v ), k = ( 1 - x / half ) / 2, at = ( g: readonly [ number, number ], h: readonly [ number, number ] ) => g.map( ( w, i ) => w + ( h[ i ] - w ) * k ), l = at( a, e ), m = at( b, f ); return [ l[ 0 ] + ( m[ 0 ] - l[ 0 ] ) * u, spring + y, l[ 1 ] + ( m[ 1 ] - l[ 1 ] ) * u ]; } ) } );

	} else {

		const ribbed = as === 'ribs', diagonal = corners.map( ( p ) => { const l = Math.hypot( p[ 0 ] - c[ 0 ], p[ 1 ] - c[ 1 ] ); return { l, d: [ ( p[ 0 ] - c[ 0 ] ) / l, ( p[ 1 ] - c[ 1 ] ) / l ] as Point }; } );
		// (two barrels that go through one another meet over the diagonals in half an oval; ribs are struck with compasses, and the faces between follow them)
		const oval = ( half: number, high: number ) => ( t: number ): Point => [ ( half + out ) * Math.cos( t * Math.PI / 2 ), ( high + out ) * Math.sin( t * Math.PI / 2 ) ];
		const over = ribbed ? diagonal.map( ( { l } ) => curveOf( 'arc', l, rise, out ) ) : diagonal.map( ( { l } ) => oval( l, rise ) );
		corners.forEach( ( _, i ) => {

			const { l, d, m } = side( i ), shape: ArchShape = arch === 'straight' ? 'arc' : arch, along = ribbed ? curveOf( shape, l / 2, crown, out ) : oval( l / 2, crown );
			if ( ribbed ) ribs.push( { as: 'side', at: [ m[ 0 ], spring, m[ 1 ] ], way: [ d[ 0 ], 0, d[ 1 ] ], arcs: arcsOf( { as: shape, wide: l, rise: crown } ), both: true }, { as: 'diagonal', at: [ c[ 0 ], spring, c[ 1 ] ], way: [ diagonal[ i ].d[ 0 ], 0, diagonal[ i ].d[ 1 ] ], arcs: arcsOf( { as: 'arc', wide: 2 * diagonal[ i ].l, rise } ), both: false } );
			if ( ! up( i ) ) return;
			for ( const [ e, k ] of [ [ - 1, i ], [ 1, ( i + 1 ) % n ] ] as const ) shells.push( seen( ( u, v ) => { const [ x, y ] = along( v ), [ s, h ] = over[ k ]( v ); return mix( [ m[ 0 ] + e * d[ 0 ] * x, spring + y, m[ 1 ] + e * d[ 1 ] * x ], [ c[ 0 ] + diagonal[ k ].d[ 0 ] * s, spring + h, c[ 1 ] + diagonal[ k ].d[ 1 ] * s ], u ); } ) );

		} );

	}
	return { shells, ribs, top: [ c[ 0 ], spring + rise, c[ 1 ] ] };

}

/** The stones of a curved face: each about so long and so broad up the face, a joint between two. `next`: how long the next one is, a share of the usual. */
export function stonesOn( { patch, round, faces, away = false, looks }: Shell, { long: usual, tall, joint, next }: { long: number; tall: number; joint: number; next?: () => number } ): FaceStone[] {

	const out: FaceStone[] = [], STEPS = 24;
	/** the shares of a line at which it has gone so far of its way */
	const paced = ( at: ( t: number ) => Vec, m = STEPS ) => { const run = [ 0 ]; let last = at( 0 ); for ( let i = 1; i <= m; i ++ ) { const p = at( i / m ); run.push( run[ i - 1 ] + long( less( p, last ) ) ); last = p; } return { all: run[ m ], at: ( s: number ) => { let i = 1; while ( i < m && run[ i ] < s ) i ++; const w = run[ i ] - run[ i - 1 ]; return ( i - 1 + ( w > 1e-9 ? Math.max( 0, Math.min( 1, ( s - run[ i - 1 ] ) / w ) ) : 0 ) ) / m; } }; };
	const ups = [ 0, 0.5, 1 ].map( ( u ) => paced( ( v ) => patch( u, v ), 48 ) ), longest = ups.reduce( ( a, b ) => b.all > a.all ? b : a ), rows = Math.max( 1, Math.round( longest.all / ( tall + joint ) ) ), each = longest.all / rows;
	for ( let row = 0; row < rows; row ++ ) {

		const v0 = longest.at( row * each ), v1 = longest.at( ( row + 1 ) * each ), line = paced( ( u ) => patch( u, ( v0 + v1 ) / 2 ), round ? 96 : STEPS ), all = line.all;
		if ( all < 0.03 ) continue;
		// (as in any wall: every other course begins half a stone on, and no splinter is left at its end)
		const cuts: number[] = [];
		if ( round ) {

			const lots: number[] = [];
			let sum = 0;
			while ( sum < all - 0.5 * ( usual + joint ) || lots.length < 3 ) { const l = usual * ( next?.() ?? 1 ) + joint; lots.push( l ); sum += l; if ( lots.length > 2000 ) break; }
			let s = row % 2 ? 0.5 * lots[ 0 ] * all / sum : 0;
			for ( const l of lots ) { cuts.push( s ); s += l * all / sum; }
			cuts.push( cuts[ 0 ] + all );

		} else {

			let s = row % 2 ? - 0.5 * usual : 0;
			cuts.push( 0 );
			while ( ( s += usual * ( next?.() ?? 1 ) + joint ) < all ) if ( s - cuts[ cuts.length - 1 ] > 0.3 * usual ) cuts.push( s );
			if ( cuts.length > 1 && all - cuts[ cuts.length - 1 ] < 0.35 * usual ) cuts.pop();
			cuts.push( all );

		}
		for ( let k = 1; k < cuts.length; k ++ ) {

			const share = ( s: number ) => round ? ( ( line.at( ( s % all + all ) % all ) ) + ( s >= all - 1e-9 ? 1 : 0 ) ) : line.at( s ), a = share( cuts[ k - 1 ] ), b = share( cuts[ k ] ), corners = [ patch( a, v0 ), patch( b, v0 ), patch( b, v1 ), patch( a, v1 ) ], m = corners.reduce( ( s, p ): Vec => [ s[ 0 ] + p[ 0 ] / 4, s[ 1 ] + p[ 1 ] / 4, s[ 2 ] + p[ 2 ] / 4 ], [ 0, 0, 0 ] as Vec );
			const low = less( corners[ 1 ], corners[ 0 ] ), high = less( corners[ 2 ], corners[ 3 ] ), x = unit( [ low[ 0 ] + high[ 0 ], low[ 1 ] + high[ 1 ], low[ 2 ] + high[ 2 ] ] ), rise = less( mix( corners[ 3 ], corners[ 2 ], 0.5 ), mix( corners[ 0 ], corners[ 1 ], 0.5 ) );
			let look = unit( cross( x, rise ) );
			if ( looks ? dot( look, looks( ( a + b ) / 2, ( v0 + v1 ) / 2 ) ) < 0 : ( dot( look, less( faces, m ) ) < 0 ) !== away ) look = [ - look[ 0 ], - look[ 1 ], - look[ 2 ] ];
			// (`along` goes so that up the face is up the stone, whichever way the course was walked)
			const up = unit( cross( look, x ) ), e = dot( up, rise ) < 0 ? - 1 : 1, along: Vec = [ x[ 0 ] * e, x[ 1 ] * e, x[ 2 ] * e ], upward: Vec = [ up[ 0 ] * e, up[ 1 ] * e, up[ 2 ] * e ], g = joint / 2;
			// (half the joint all round)
			const face = corners.map( ( p, i ): Point => { const q = less( p, m ); return [ dot( q, along ) + e * ( i === 0 || i === 3 ? g : - g ), dot( q, upward ) + ( i < 2 ? g : - g ) ]; } ), foot = e * ( face[ 1 ][ 0 ] - face[ 0 ][ 0 ] ), head = e * ( face[ 2 ][ 0 ] - face[ 3 ][ 0 ] ), tallest = ( face[ 2 ][ 1 ] + face[ 3 ][ 1 ] - face[ 0 ][ 1 ] - face[ 1 ][ 1 ] ) / 2;
			if ( Math.max( foot, head ) < 0.03 || tallest < 0.02 ) continue;
			if ( foot < 0.004 ) face.splice( 0, 2, [ ( face[ 0 ][ 0 ] + face[ 1 ][ 0 ] ) / 2, face[ 0 ][ 1 ] ] ); else if ( head < 0.004 ) face.splice( 2, 2, [ ( face[ 2 ][ 0 ] + face[ 3 ][ 0 ] ) / 2, face[ 2 ][ 1 ] ] );
			// (what is all but square is a block like any other)
			const square = face.length === 4 && Math.abs( face[ 0 ][ 0 ] - face[ 3 ][ 0 ] ) < 0.007 && Math.abs( face[ 1 ][ 0 ] - face[ 2 ][ 0 ] ) < 0.007 && Math.abs( face[ 0 ][ 1 ] - face[ 1 ][ 1 ] ) < 0.007 && Math.abs( face[ 2 ][ 1 ] - face[ 3 ][ 1 ] ) < 0.007;
			out.push( { at: m, along, out: look, long: ( foot + head ) / 2, end: false, row, high: tallest, bows: dot( less( patch( round ? line.at( ( ( cuts[ k - 1 ] + cuts[ k ] ) / 2 % all + all ) % all ) : ( a + b ) / 2, ( v0 + v1 ) / 2 ), m ), look ), ...square ? {} : { face } } );

		}

	}
	return out;

}
