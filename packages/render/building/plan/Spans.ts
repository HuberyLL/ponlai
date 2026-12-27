// Iron from wall to wall: what carries a roof of glass over a station, a market, a street of shops or a
// greenhouse, and what carries a road or a gas main over a gap.
//
// All of it is one thing. A span has an upper line and, where it is not a single bar, a lower one; both are cut
// into so many like pieces, and between them goes a web that repeats from piece to piece. Every number is a share
// of the span. So a lattice girder, a truss with a bent lower line and an arch that begins at the platform are
// rows of one table, and any of them stands at any size.
//
// A hall is the same span again and again, with purlins from each to the next and a skin between them: facets
// that lie from joint to joint, each a front of its own ( Front.ts ), so that a list says what is glass, how far
// its bars are apart and what is zinc.
//
// Bars here have a height, a breadth and a name; whether they are rolled, built of plates and angles with rivets
// or welded tubes is for a list to say ( game/content/buildings/Riveted.ts ).
import type { Point } from '../../making/Drawing.ts';
import { type Vec, cross, unit } from '../../vegetation/grown/Axis.ts';
import { gridded, parted } from './Front.ts';
import type { Corner } from './Roof.ts';
import { type Bar, type Post, type Skeleton, bones } from './Skeleton.ts';

/** How a line goes over a span: how high it lies, a share of the span, over the level of its two feet. `level`; `arc`: one circle; `gable`: two straight slopes; `saw`: a steep and a long slope, the top at a share `at` of the way; `through`: drawn through places of its right half, from its foot ( 0.5, 0 ) to its crown ( 0, rise ). `foot`: it begins and ends so much higher. */
export type SpanLine = { as: 'level'; foot?: number } | { as: 'arc'; rise: number; foot?: number } | { as: 'gable'; rise: number; foot?: number } | { as: 'saw'; rise: number; at: number; foot?: number } | { as: 'through'; half: readonly Point[]; foot?: number };
/** What goes between the two lines. `slants`: one after the other, up and down; `posts`: uprights and one slant in each, toward the middle; `crossed`: uprights and both slants; `lattice`: slants both ways and no uprights, each over two pieces; `rays`: an upright at every joint and nothing else. */
export type SpanWeb = 'slants' | 'posts' | 'crossed' | 'lattice' | 'rays';
export interface Span {
	upper: SpanLine;
	/** a lower line of its own, or one that lies so far inside the upper, square to it */
	lower?: SpanLine | { as: 'inside'; by: number };
	panels: number;
	web?: SpanWeb;
	/** how high and how broad the pieces of the two lines are, those of the web, and those of the lower line where it is only a tie */
	chord: readonly [ number, number ];
	brace?: readonly [ number, number ];
	tie?: readonly [ number, number ];
	/** the lower line is a round rod */
	rod?: boolean;
	/** from the crown of a sagging lower line so many rods go up to the upper */
	hangs?: number;
}
const TALL: readonly Point[] = [ [ 0.5, 0 ], [ 0.493, 0.07 ], [ 0.468, 0.15 ], [ 0.42, 0.228 ], [ 0.35, 0.296 ], [ 0.25, 0.356 ], [ 0.13, 0.397 ], [ 0, 0.42 ] ];
export const SPANS = {
	/** the great arch of a station: it stands on the platform itself, a lattice as deep as a man is high, a little pointed at its top */
	greatArch: { upper: { as: 'through', half: TALL }, lower: { as: 'inside', by: 0.025 }, panels: 32, web: 'crossed', chord: [ 0.006, 0.006 ], brace: [ 0.0022, 0.002 ] },
	/** a sickle: two arcs that meet over the columns */
	sickle: { upper: { as: 'arc', rise: 0.2 }, lower: { as: 'arc', rise: 0.11 }, panels: 16, web: 'crossed', chord: [ 0.007, 0.007 ], brace: [ 0.0035, 0.003 ] },
	/** round over a street of shops: one light rib */
	shopArch: { upper: { as: 'arc', rise: 0.5 }, lower: { as: 'inside', by: 0.045 }, panels: 16, web: 'rays', chord: [ 0.012, 0.008 ], brace: [ 0.007, 0.006 ] },
	/** two trussed slopes and a thin tie between their feet */
	trussed: { upper: { as: 'gable', rise: 0.24 }, lower: { as: 'arc', rise: 0.05 }, panels: 8, web: 'posts', chord: [ 0.011, 0.008 ], tie: [ 0.0035, 0.0035 ], brace: [ 0.004, 0.004 ], rod: true },
	bowstring: { upper: { as: 'arc', rise: 0.16 }, lower: { as: 'level' }, panels: 12, web: 'crossed', chord: [ 0.013, 0.01 ], brace: [ 0.005, 0.005 ], tie: [ 0.008, 0.006 ] },
	/** a steep side of glass to the north and a long one of slate */
	northlight: { upper: { as: 'saw', rise: 0.42, at: 0.26 }, lower: { as: 'level' }, panels: 8, web: 'posts', chord: [ 0.016, 0.012 ], brace: [ 0.008, 0.008 ], tie: [ 0.012, 0.01 ] },
	/** a girder: level above and below */
	girder: { upper: { as: 'level', foot: 0.1 }, lower: { as: 'level' }, panels: 10, web: 'crossed', chord: [ 0.012, 0.014 ], brace: [ 0.006, 0.005 ] },
	latticed: { upper: { as: 'level', foot: 0.1 }, lower: { as: 'level' }, panels: 20, web: 'lattice', chord: [ 0.012, 0.014 ], brace: [ 0.006, 0.0035 ] },
	/** a greenhouse's: bent bars and no more */
	bentRib: { upper: { as: 'arc', rise: 0.5 }, panels: 12, chord: [ 0.014, 0.004 ] },
	quarterRib: { upper: { as: 'through', half: [ [ 0.5, 0 ], [ 0.49, 0.1 ], [ 0.455, 0.2 ], [ 0.4, 0.29 ], [ 0.32, 0.37 ], [ 0.22, 0.43 ], [ 0.11, 0.468 ], [ 0, 0.48 ] ] }, panels: 12, chord: [ 0.014, 0.004 ] },
} as const satisfies Readonly<Record<string, Span>>;

/** Places on a line over a span from - 0.5 to 0.5, so many pieces of like length: where, how high. */
export function spanPoints( line: SpanLine, n: number ): Point[] {

	const foot = line.foot ?? 0, m = 240, fine: Point[] = [];
	if ( line.as === 'saw' ) { const k = Math.max( 1, Math.round( n * 0.32 ) ), top = line.at - 0.5; return [ ...Array.from( { length: k }, ( _, i ): Point => [ - 0.5 + line.at * i / k, foot + line.rise * i / k ] ), ...Array.from( { length: n - k + 1 }, ( _, i ): Point => [ top + ( 0.5 - top ) * i / ( n - k ), foot + line.rise * ( 1 - i / ( n - k ) ) ] ) ]; }
	for ( let i = 0; i <= m; i ++ ) {

		const t = i / m;
		if ( line.as === 'level' ) fine.push( [ t - 0.5, foot ] );
		else if ( line.as === 'gable' ) fine.push( [ t - 0.5, foot + line.rise * ( 1 - Math.abs( 2 * t - 1 ) ) ] );
		else if ( line.as === 'arc' ) { const r = ( 0.25 + line.rise ** 2 ) / 2 / line.rise, a = Math.atan2( 0.5, r - line.rise ), b = - a + 2 * a * t; fine.push( [ r * Math.sin( b ), foot + line.rise - r + r * Math.cos( b ) ] ); }
		else { const q = [ ...line.half, ...[ ...line.half ].reverse().slice( 1 ).map( ( [ x, y ] ): Point => [ - x, y ] ) ].reverse(), s = t * ( q.length - 1 ), k = Math.min( q.length - 2, Math.floor( s ) ), u = s - k, P = ( j: number ) => q[ Math.max( 0, Math.min( q.length - 1, j ) ) ], [ a, b, c, d ] = [ P( k - 1 ), P( k ), P( k + 1 ), P( k + 2 ) ], on = ( e: 0 | 1 ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * u + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * u * u + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * u ** 3 ); fine.push( [ on( 0 ), foot + on( 1 ) ] ); }

	}
	const run = [ 0 ];
	for ( let i = 1; i <= m; i ++ ) run.push( run[ i - 1 ] + Math.hypot( fine[ i ][ 0 ] - fine[ i - 1 ][ 0 ], fine[ i ][ 1 ] - fine[ i - 1 ][ 1 ] ) );
	return Array.from( { length: n + 1 }, ( _, k ): Point => { const s = run[ m ] * k / n; let i = 1; while ( i < m && run[ i ] < s ) i ++; const u = ( s - run[ i - 1 ] ) / Math.max( 1e-12, run[ i ] - run[ i - 1 ] ); return [ fine[ i - 1 ][ 0 ] + ( fine[ i ][ 0 ] - fine[ i - 1 ][ 0 ] ) * u, fine[ i - 1 ][ 1 ] + ( fine[ i ][ 1 ] - fine[ i - 1 ][ 1 ] ) * u ]; } );

}
/** A line drawn in by so much, square to itself: its joints stay opposite those of the first. */
const inside = ( line: readonly Point[], by: number ): Point[] => line.map( ( p, i ) => { const a = line[ Math.max( 0, i - 1 ) ], b = line[ Math.min( line.length - 1, i + 1 ) ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return [ p[ 0 ] + ( b[ 1 ] - a[ 1 ] ) / l * by, p[ 1 ] - ( b[ 0 ] - a[ 0 ] ) / l * by ]; } );
/** The joints of both lines of a span, shares of it. */
export const jointsOf = ( { upper, lower, panels }: Span ): { upper: Point[]; lower: Point[] | null } => { const up = spanPoints( upper, panels ); return { upper: up, lower: ! lower ? null : lower.as === 'inside' ? inside( up, lower.by ) : spanPoints( lower, panels ) }; };

export interface Spanned { /** what its bars are called before what each is: `rib chord`, `rib web`, `rib tie` */ of?: string; /** its sections as if it were so long: for a long one that is not so heavy */ weight?: number; /** only the pieces from here to there, shares */ part?: readonly [ number, number ] }
/** The bars of one span between two places at one height; `up`: which way its rise goes, up if not said. */
export function spanned( span: Span, from: Vec, to: Vec, { of = 'rib', weight, part = [ 0, 1 ] }: Spanned = {}, up: Vec = [ 0, 1, 0 ] ): Bar[] {

	const d: Vec = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ], long = Math.hypot( ...d ), u = unit( d ), side = unit( cross( u, up ) ), size = weight ?? long, { upper, lower } = jointsOf( span ), { web, chord, brace = chord, tie = chord, rod } = span, bars: Bar[] = [], n = span.panels;
	const put = ( [ x, y ]: Point ): Vec => [ 0, 1, 2 ].map( ( e ) => from[ e ] + u[ e ] * ( x + 0.5 ) * long + up[ e ] * y * long ) as Vec, shown = ( i: number, j: number ) => ( i + j ) / 2 / n >= part[ 0 ] - 1e-6 && ( i + j ) / 2 / n <= part[ 1 ] + 1e-6;
	const bar = ( name: string, a: Point, b: Point, [ h, w ]: readonly [ number, number ], round = false ) => { const p = put( a ), q = put( b ), v = unit( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ] ); if ( Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ) > 0.03 ) bars.push( { as: 'strut', of: `${ of } ${ name }`, from: p, to: q, high: h * size, wide: w * size, off: cross( side, v ), ...round ? { round } : {} } ); };
	const same = ( a: Point, b: Point ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) * long < 0.03;
	for ( let i = 0; i < n; i ++ ) {

		if ( ! shown( i, i + 1 ) ) continue;
		bar( 'chord', upper[ i ], upper[ i + 1 ], chord );
		if ( ! lower ) continue;
		bar( rod || span.tie ? 'tie' : 'chord', lower[ i ], lower[ i + 1 ], span.tie ? tie : chord, rod );
		if ( ! web ) continue;
		const left = i < n / 2;
		if ( web !== 'slants' && web !== 'lattice' && i && ! same( upper[ i ], lower[ i ] ) ) bar( 'web', lower[ i ], upper[ i ], brace );
		if ( web === 'rays' ) continue;
		if ( web === 'slants' ) { if ( i % 2 ) bar( 'web', upper[ i ], lower[ i + 1 ], brace ); else bar( 'web', lower[ i ], upper[ i + 1 ], brace ); }
		else if ( web === 'posts' ) { if ( left ) bar( 'web', upper[ i ], lower[ i + 1 ], brace ); else bar( 'web', lower[ i ], upper[ i + 1 ], brace ); }
		else if ( web === 'crossed' ) { bar( 'web', upper[ i ], lower[ i + 1 ], brace ); bar( 'web back', lower[ i ], upper[ i + 1 ], brace ); }
		else { const j = Math.min( n, i + 2 ); bar( 'web', lower[ i ], upper[ j ], brace ); bar( 'web back', upper[ i ], lower[ j ], brace ); if ( ! i ) { bar( 'web', lower[ 0 ], upper[ 0 ], brace ); bar( 'web', lower[ 0 ], upper[ 1 ], brace ); bar( 'web back', upper[ 0 ], lower[ 1 ], brace ); } }

	}
	return web && web !== 'rays' && lower && ! same( upper[ n ], lower[ n ] ) && shown( n - 1, n ) ? ( bar( 'web', lower[ n ], upper[ n ], brace ), bars ) : bars;

}

/** What lies on a part of the way over a hall: from which share of it to which, what its cells are called, how far apart its bars are at most. `over`: it lies so much higher, as the raised light along a ridge does. */
export interface SpanSkin { from: number; to: number; as: string; apart: number; over?: number; /** cut across too, no piece longer than this */ most?: number }
export interface SpanHall {
	span: Span;
	/** how wide it is from foot to foot, how far from rib to rib, how many of these spaces there are, how high its feet stand */
	wide: number;
	bay: number;
	bays: number;
	foot: number;
	skins: readonly SpanSkin[];
	/** a bar from rib to rib at every so many joints: how high and broad; every which one is a girder as deep as this */
	purlins?: { every: number; size: readonly [ number, number ]; truss?: { every: number; deep: number } };
	/** between two ribs so many light ones with no web */
	between?: number;
	weight?: number;
	of?: string;
	/** ribs that are not there, counted from the front */
	without?: readonly number[];
}
/** Ribs one behind the other along z, the first at z = 0 and the others behind it, with what joins them and what lies on them. */
export function spanHall( { span, wide, bay, bays, foot, skins, purlins, between = 0, weight, of = 'rib', without = [] }: SpanHall ): Skeleton {

	const out = bones(), at = ( [ x, y ]: Point, z: number, over = 0 ): Vec => [ x * wide, foot + y * wide + over, z ], { upper, lower } = jointsOf( span ), n = span.panels, size = weight ?? wide;
	for ( let k = 0; k <= bays; k ++ ) if ( ! without.includes( k ) ) out.bars.push( ...spanned( span, [ - wide / 2, foot, - k * bay ], [ wide / 2, foot, - k * bay ], { of, weight } ) );
	for ( let k = 0; k < bays; k ++ ) for ( let j = 1; j <= between; j ++ ) out.bars.push( ...spanned( { ...span, lower: undefined, web: undefined, chord: [ 0.6 * span.chord[ 0 ], 0.6 * span.chord[ 1 ] ] }, [ - wide / 2, foot, - ( k + j / ( between + 1 ) ) * bay ], [ wide / 2, foot, - ( k + j / ( between + 1 ) ) * bay ], { of: `${ of } light`, weight } ) );
	const normal = ( i: number ): Point => { const a = upper[ Math.max( 0, i - 1 ) ], b = upper[ Math.min( n, i + 1 ) ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return [ - ( b[ 1 ] - a[ 1 ] ) / l, ( b[ 0 ] - a[ 0 ] ) / l ]; };
	if ( purlins ) for ( let i = 0; i <= n; i += purlins.every ) for ( let k = 0; k < bays; k ++ ) {

		const [ h, w ] = purlins.size, [ nx, ny ] = normal( i ), off: Vec = [ nx, ny, 0 ], z0 = - k * bay, z1 = z0 - bay;
		out.bars.push( { as: 'purlin', of: 'purlin', from: at( upper[ i ], z0 ), to: at( upper[ i ], z1 ), high: h, wide: w, off } );
		if ( purlins.truss && lower && i && i < n && ( i / purlins.every ) % purlins.truss.every === 0 ) { const m = Math.max( 2, Math.round( bay / ( 1.1 * purlins.truss.deep ) ) ), deep = purlins.truss.deep, low = ( z: number ): Vec => { const p = at( upper[ i ], z ); return [ p[ 0 ] - nx * deep, p[ 1 ] - ny * deep, z ]; }; out.bars.push( { as: 'purlin', of: 'purlin', from: low( z0 ), to: low( z1 ), high: h, wide: w, off } ); for ( let q = 0; q < m; q ++ ) { const a = z0 - bay * q / m, b = z0 - bay * ( q + 1 ) / m; out.bars.push( { as: 'strut', of: `${ of } web`, from: q % 2 ? low( a ) : at( upper[ i ], a ), to: q % 2 ? at( upper[ i ], b ) : low( b ), high: 0.45 * h, wide: 0.45 * w, off } ); } }

	}
	// ---- the skin: a facet from joint to joint, on the outer side of the ribs, from one rib to the next
	const lift = span.chord[ 0 ] * size / 2 + ( purlins ? 0.4 * purlins.size[ 0 ] : 0 );
	for ( const { from, to, as, apart, over = 0, most } of skins ) for ( let i = 0; i < n; i ++ ) {

		const mid = ( i + 0.5 ) / n;
		if ( mid < from || mid > to ) continue;
		const a = upper[ i ], b = upper[ i + 1 ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), right = b[ 1 ] < a[ 1 ] || ( b[ 1 ] === a[ 1 ] && a[ 0 ] >= 0 ), v: Vec = [ - ( b[ 1 ] - a[ 1 ] ) / l, ( b[ 0 ] - a[ 0 ] ) / l, 0 ], low = right ? b : a;
		for ( let k = 0; k < bays; k ++ ) {

			const z0 = - k * bay, z1 = z0 - bay, p = at( low, right ? z0 : z1, 0 ), q = at( low, right ? z1 : z0, 0 ), o = lift + over, off = ( w: Vec ): Vec => [ w[ 0 ] + v[ 0 ] * o, w[ 1 ] + v[ 1 ] * o, w[ 2 ] ];
			out.fronts.push( gridded( off( p ), off( q ), v, parted( bay, apart ), parted( l * wide, most ?? 1e9 ), () => as, as ) );

		}

	}
	return out;

}
/** What closes the end of a hall under a rib: uprights so far apart, from a height up to the line, glass between them. `as`: what a cell in a column and a row is called. */
export function spanScreen( { span, wide, foot, z, from, apart, rows, as = () => 'glass', of = 'screen', inset = 0 }: { span: Span; wide: number; foot: number; z: number; from: number; apart: number; rows: number; as?: ( col: number, row: number ) => string; of?: string; inset?: number } ): Skeleton {

	const line = ( jointsOf( { ...span, panels: 120 } ).upper ).map( ( [ x, y ] ): Point => [ x * wide, foot + y * wide - inset ] ), top = ( x: number ) => { let best = - 1e9; for ( let i = 1; i < line.length; i ++ ) { const [ a, b ] = [ line[ i - 1 ], line[ i ] ]; if ( ( a[ 0 ] - x ) * ( b[ 0 ] - x ) <= 0 && a[ 0 ] !== b[ 0 ] ) best = Math.max( best, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) ); } return best; }, xs = parted( wide, apart ).map( ( x ) => x - wide / 2 ), out = bones();
	xs.slice( 1 ).forEach( ( b, i ) => {

		const a = xs[ i ], h = Math.min( top( a + 0.01 ), top( b - 0.01 ) ) - from;
		if ( h < 0.3 ) return;
		out.fronts.push( gridded( [ a, from, z ], [ b, from, z ], [ 0, 0, 1 ], [ 0, b - a ], parted( h, rows ), ( _, r ) => as( i, r ), of ) );

	} );
	return out;

}
/** A place on the way a skin goes round, and which way is out there. */
export interface Turning { at: Corner; out: Corner }
/** The way round an outline whose corners are rounded, each to its own radius, in steps no longer than `apart`; the sides named in `without` are left out, and the way then begins behind the last of them. An outline is walked with its outer side on the right. */
export function roundPath( on: readonly Corner[], radii: number | readonly number[], apart: number, without: readonly number[] = [] ): Turning[][] {

	const n = on.length, radius = ( i: number ) => typeof radii === 'number' ? radii : radii[ i ], ways: Turning[][] = [];
	const side = ( i: number ) => { const a = on[ i % n ], b = on[ ( i + 1 ) % n ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), u: Corner = [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 1 ] - a[ 1 ] ) / l ]; return { a, l, u, out: [ - u[ 1 ], u[ 0 ] ] as Corner }; };
	const first = without.length ? ( without[ without.length - 1 ] + 1 ) % n : 0;
	let way: Turning[] = [];
	for ( let q = 0; q < n; q ++ ) {

		const i = ( first + q ) % n;
		if ( without.includes( i ) ) { if ( way.length ) ways.push( way ); way = []; continue; }
		const { a, l, u, out } = side( i ), before = without.includes( ( i + n - 1 ) % n ), behind = without.includes( ( i + 1 ) % n ), r0 = before ? 0 : radius( i ), r1 = behind ? 0 : radius( ( i + 1 ) % n ), m = Math.max( 1, Math.round( ( l - r0 - r1 ) / apart ) );
		if ( l - r0 - r1 > 0.05 || ! way.length ) for ( let k = way.length ? 1 : 0; k <= m; k ++ ) { const s = r0 + ( l - r0 - r1 ) * k / m; way.push( { at: [ a[ 0 ] + u[ 0 ] * s, a[ 1 ] + u[ 1 ] * s ], out } ); }
		if ( behind ) continue;
		// ( the corner behind this side )
		const next = side( i + 1 ), c: Corner = [ next.a[ 0 ] - u[ 0 ] * r1 - out[ 0 ] * r1, next.a[ 1 ] - u[ 1 ] * r1 - out[ 1 ] * r1 ], from = Math.atan2( out[ 0 ], out[ 1 ] ), turn = Math.atan2( out[ 1 ] * next.out[ 0 ] - out[ 0 ] * next.out[ 1 ], out[ 0 ] * next.out[ 0 ] + out[ 1 ] * next.out[ 1 ] ), steps = Math.max( 1, Math.round( Math.abs( turn ) * r1 / apart ) );
		for ( let k = 1; k <= steps; k ++ ) { const t = from + turn * k / steps, o: Corner = [ Math.sin( t ), Math.cos( t ) ]; way.push( { at: [ c[ 0 ] + o[ 0 ] * r1, c[ 1 ] + o[ 1 ] * r1 ], out: o } ); }

	}
	if ( way.length ) ways.push( way );
	return ways;

}
/** Half a span carried along a way: a bent rib at each of its places, from its foot inward and up, and a skin between them. Where the way turns the ribs come together, so a hall ends round, a lower roof goes about a higher one, and a ring of them is a dome of glass. `line`: how far in, how high. */
export function spanAlong( line: readonly Point[], way: readonly Turning[], foot: number, { chord, as = 'glass', apart, rails, between, of = 'rib' }: { chord: readonly [ number, number ]; /** only every so many are ribs, those between them no more than bars of this size */ between?: { every: number; chord: readonly [ number, number ] }; as?: string; apart: number; /** a bar along it at every so many joints */ rails?: { every: number; size: readonly [ number, number ] }; of?: string } ): Skeleton {

	const out = bones(), put = ( { at, out: o }: Turning, [ x, y ]: Point, off = 0, up = 0 ): Vec => [ at[ 0 ] - o[ 0 ] * ( x - off ), foot + y + up, at[ 1 ] - o[ 1 ] * ( x - off ) ], m = line.length;
	const normal = ( q: number ): Point => { const a = line[ Math.max( 0, q - 1 ) ], b = line[ Math.min( m - 1, q + 1 ) ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return [ - ( b[ 1 ] - a[ 1 ] ) / l, ( b[ 0 ] - a[ 0 ] ) / l ]; };
	way.forEach( ( w, k ) => { const light = between && k % between.every && k < way.length - 1, [ high, wide ] = light ? between.chord : chord; for ( let q = 1; q < m; q ++ ) { const [ nx, ny ] = normal( q ); out.bars.push( { as: 'strut', of: `${ of } ${ light ? 'light chord' : 'chord' }`, from: put( w, line[ q - 1 ] ), to: put( w, line[ q ] ), high, wide, off: [ - w.out[ 0 ] * nx, ny, - w.out[ 1 ] * nx ] } ); }

		const next = way[ k + 1 ];
		if ( ! next ) return;
		if ( rails ) for ( let q = 0; q < m; q += rails.every ) { const a = put( w, line[ q ] ), b = put( next, line[ q ] ); if ( Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) > 0.12 ) out.bars.push( { as: 'purlin', of: 'purlin', from: a, to: b, high: rails.size[ 0 ], wide: rails.size[ 1 ] } ); }
		for ( let q = 1; q < m; q ++ ) {

			const lift = ( between?.chord ?? chord )[ 0 ] / 2, lo = line[ q - 1 ], up = line[ q ], a = put( w, lo ), b = put( next, lo ), c = put( w, up ), d = put( next, up ), mid = ( p: Vec, r: Vec ): Vec => [ ( p[ 0 ] + r[ 0 ] ) / 2, p[ 1 ], ( p[ 2 ] + r[ 2 ] ) / 2 ], wide = ( Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) + Math.hypot( d[ 0 ] - c[ 0 ], d[ 2 ] - c[ 2 ] ) ) / 2;
			if ( wide < 0.1 ) continue;
			const p = mid( a, b ), r = mid( c, d ), u = unit( [ b[ 0 ] - a[ 0 ], 0, b[ 2 ] - a[ 2 ] ] ), v: Vec = [ r[ 0 ] - p[ 0 ], r[ 1 ] - p[ 1 ], r[ 2 ] - p[ 2 ] ], high = Math.hypot( ...v ), o = unit( cross( u, v ) ), off = ( e: number ): Vec => [ 0, 1, 2 ].map( ( i ) => p[ i ] + u[ i ] * e * wide / 2 + o[ i ] * lift ) as Vec;
			out.fronts.push( gridded( off( - 1 ), off( 1 ), o, parted( wide, apart ), [ 0, high ], () => as, as ) );

		} } );
	return out;

}
/** Slender columns of iron along a line, each with a bracket to both sides under what lies on them, as `corbels` called `bracket`. */
export function ironColumns( from: Vec, to: Vec, n: number, { high, radius, of = 'iron column', bracket = 0, both = true }: { high: number; radius: number; of?: string; /** how far a bracket reaches along the line */ bracket?: number; both?: boolean } ): Skeleton {

	const d: Vec = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ], u = unit( d ), posts: Post[] = [], places: Skeleton[ 'corbels' ][ number ][ 'places' ] = [], side = cross( u, [ 0, 1, 0 ] );
	for ( let k = 0; k <= n; k ++ ) {

		const foot = [ 0, 1, 2 ].map( ( e ) => from[ e ] + d[ e ] * k / n ) as Vec, head: Vec = [ foot[ 0 ], foot[ 1 ] + high, foot[ 2 ] ];
		posts.push( { of, foot, head, radius, corner: ! k || k === n, way: u } );
		// ( a bracket is a piece whose `out` goes along the line )
		if ( bracket ) for ( const e of [ - 1, 1 ] ) if ( ( e > 0 ? k < n : k > 0 ) && ( both || e > 0 ) ) places.push( { at: [ head[ 0 ] + u[ 0 ] * e * radius, head[ 1 ], head[ 2 ] + u[ 2 ] * e * radius ], along: [ side[ 0 ] * e, 0, side[ 2 ] * e ], out: [ u[ 0 ] * e, 0, u[ 2 ] * e ], further: 1 } );

	}
	return bones( { posts, ...bracket ? { corbels: [ { of: 'bracket', places, size: bracket } ] } : {} } );

}
