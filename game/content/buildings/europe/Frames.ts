// A house's timbers in medieval Europe: the frame of a wall with what fills it, the beams and trusses of a
// roof, posts that carry, the joists that show their ends under a storey that stands out.
//
// Where each piece lies is worked out elsewhere ( packages/render/building/plan/: Framing, Trusses, Carried );
// here it gets its wood, its size and its pegs.
import { type MasonryBlock as Block, type PlasterCoat as Coat, type Point, type Structure, type Timber, type MadeVec as Vec, growCoat } from '../../../../packages/render/making.ts';
import { type Bar, type Pattern, type Post, type Stick, type Wall, framedWall, longOf } from '../../../../packages/render/building.ts';
import { type CoatedTimber, Y, block, from, jog, timber } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { EUROPE_WOODS } from './Woods.ts';

/** What fills the fields of a frame: clay under lime, each field by itself; bricks or stones, laid through behind the timbers; boards. `sunk`: how far behind the timbers' faces it lies. */
export type Filling = { as: 'coat'; coat: Coat; core: Block; sunk: number } | { as: 'laid'; masonry: Masonry; sunk: number };
export interface FrameKit {
	pattern: Pattern;
	wood: CoatedTimber;
	/** what is bent: its grain follows it */
	bent?: CoatedTimber;
	peg?: Timber;
	fill: Filling;
	/** what a sill lies on */
	foot?: Masonry;
	variants?: number;
}
const step = ( v: number, by: number ) => Math.round( v / by ) * by, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;

/** A piece of timber of a size, straight. */
const beamOf = ( n: CoatedTimber, long: number, high: number, wide: number ): CoatedTimber => ( { ...n, size: [ long, tidy( high ), tidy( wide ) ] } );
/** One that is bent: seen from its side a strip whose middle lies so far off the straight line, so broad there and so thick across. */
function bowed( n: CoatedTimber, long: number, bow: number, broad: number, thick: number ): CoatedTimber {

	const at = ( t: number, e: number ): Point => { const x = ( t - 0.5 ) * long, y = 4 * bow * t * ( 1 - t ), a = Math.atan2( 4 * bow * ( 1 - 2 * t ), long ); return [ x - e * broad / 2 * Math.sin( a ), y + e * broad / 2 * Math.cos( a ) ]; }, n_ = 8, side = ( e: number ) => Array.from( { length: n_ + 1 }, ( _, k ) => at( k / n_, e ) ), low = side( - 1 ), high = side( 1 ).reverse();
	return { ...n, form: { kind: 'sawn', line: [ low[ 0 ], ...low, low[ n_ ], high[ 0 ], ...high, high[ n_ ] ], thick: tidy( thick ) } };

}
/** How far each kind of piece stands before the posts' faces: no two that cross lie in one plane. */
const PROUD: Readonly<Record<Stick[ 'as' ], number>> = { sill: 0.003, plate: 0.0015, post: 0, stud: - 0.0025, rail: - 0.004, brace: - 0.0012, rafter: 0.002 };

/** A wall of timber and what fills it. `last`: its last post stands in the next wall's beginning. */
export function framedUp( s: Structure, wall: Wall, { pattern, wood, bent = wood, peg, fill, foot, variants = 4 }: FrameKit, { first = true, last = true }: { first?: boolean; last?: boolean } = {} ): void {

	const long = longOf( wall ), l = Math.hypot( wall.to[ 0 ] - wall.from[ 0 ], wall.to[ 2 ] - wall.from[ 2 ] ), along: Vec = [ ( wall.to[ 0 ] - wall.from[ 0 ] ) / l, 0, ( wall.to[ 2 ] - wall.from[ 2 ] ) / l ], { out, thick } = wall, { sticks, fields } = framedWall( { long, head: wall.head, holes: wall.holes, posts: wall.posts }, pattern );
	/** a place on the frame's face: so far along, so high, so far out of it */
	const at = ( x: number, y: number, o = 0 ): Vec => from( from( wall.from, along, x ), Y, y, out, thick / 2 + o ), way = ( [ a, b ]: Point ): Vec => [ along[ 0 ] * a, b, along[ 2 ] * a ];
	// (the foot of a gable goes on to the corner only as far as the roof that comes down over it leaves room)
	const [ [ , low ], next ] = wall.head, lean = next && next[ 0 ] > 0.02 ? ( next[ 1 ] - low ) / next[ 0 ] : 0, under = ( high: number ) => lean > 0.1 ? ( low - high ) / lean : Infinity;
	const pin = ( x: number, y: number ) => { if ( peg ) s.place( timber( s, 'peg', peg, 6 ), at( x + jog( s, 0.008 ), y + jog( s, 0.008 ), - 0.0205 + 0.01 * s.rng() ), from( out, along, jog( s, 0.04 ), Y, jog( s, 0.04 ) ), [ s.rng(), 1, 0 ], { older: - 0.1 + jog( s, 0.15 ) } ); };
	for ( const { as, from: a, to: b, wide, bow = 0 } of sticks ) {

		// (a corner's post is as deep as the wall and belongs to the wall that begins there)
		const corner = as === 'post' && ( a[ 0 ] < 0.02 || a[ 0 ] > long - 0.02 ), broad = corner ? thick : wide;
		if ( corner && ( a[ 0 ] < 0.02 ? ! first : ! last ) ) continue;
		const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), d: Point = [ ( b[ 0 ] - a[ 0 ] ) / L, ( b[ 1 ] - a[ 1 ] ) / L ], ends = as === 'sill' || as === 'plate' ? Math.max( 0.004, Math.min( thick / 2, under( as === 'sill' ? wide : b[ 1 ] ) ) ) : as === 'brace' ? 0.03 : 0.004, size = step( L + 2 * ends, as === 'brace' ? 0.02 : 0.02 ), deep = as === 'brace' || as === 'stud' || as === 'rail' ? Math.min( thick - 0.02, 0.15 ) : thick;
		const place = at( ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, PROUD[ as ] - ( as === 'brace' && d[ 0 ] * d[ 1 ] < 0 ? 0.0016 : 0 ) - deep / 2 ), loose = as === 'stud' || as === 'rail' ? 0.006 : 0.002, x = way( [ d[ 0 ] + jog( s, loose ) * d[ 1 ], d[ 1 ] + jog( s, loose ) * d[ 0 ] ] ), older = ( as === 'sill' ? 0.1 : 0 ) + jog( s, 0.09 );
		if ( Math.abs( bow ) > 0.001 ) {

			// (its broad side is seen: y in the wall's plane)
			s.place( timber( s, 'bent brace', bowed( bent, size, step( Math.abs( bow ), 0.02 ), wide, deep ), 2 ), place, x, way( bow > 0 ? [ - d[ 1 ], d[ 0 ] ] : [ d[ 1 ], - d[ 0 ] ] ), { older } );

		} else s.place( timber( s, as === 'stud' || as === 'rail' ? 'stud' : as, beamOf( wood, 1, deep, broad ), as === 'stud' || as === 'rail' ? 2 * variants : variants, size ), place, x, out, { older } );
		// ---- the pegs that hold it: through the piece it is let into
		if ( as === 'rail' ) for ( const [ p, e ] of [ [ a, - 1 ], [ b, 1 ] ] as const ) for ( const k of [ - 0.25, 0.25 ] ) pin( p[ 0 ] + e * 0.045, p[ 1 ] + k * wide );
		if ( as === 'post' || as === 'stud' ) for ( const [ p, e ] of [ [ a, - 1 ], [ b, 1 ] ] as const ) for ( const k of wide > 0.13 ? [ - 0.25, 0.25 ] : [ 0 ] ) pin( p[ 0 ] + k * wide, p[ 1 ] + e * 0.05 );
		if ( as === 'brace' ) for ( const [ p, e ] of [ [ a, 1 ], [ b, - 1 ] ] as const ) for ( const k of [ - 0.2, 0.2 ] ) pin( p[ 0 ] + e * d[ 0 ] * 0.07 - d[ 1 ] * k * wide, p[ 1 ] + e * d[ 1 ] * 0.07 + d[ 0 ] * k * wide );

	}
	if ( fill.as === 'laid' ) { const deep = Math.min( thick - 0.03, 0.14 ); masoned( s, [ { ...wall, from: from( wall.from, out, thick / 2 - fill.sunk - deep / 2 ), to: from( wall.to, out, thick / 2 - fill.sunk - deep / 2 ), thick: deep, holes: wall.holes } ], fill.masonry ); }
	else for ( const field of fields ) {

		const xs = field.map( ( p ) => p[ 0 ] ), ys = field.map( ( p ) => p[ 1 ] ), x0 = Math.min( ...xs ), x1 = Math.max( ...xs ), y0 = Math.min( ...ys ), y1 = Math.max( ...ys ), w = step( x1 - x0, 0.01 ), h = step( y1 - y0, 0.01 ), cx = ( x0 + x1 ) / 2, cy = ( y0 + y1 ) / 2, whole = field.length === 4 && field.every( ( p ) => ( Math.abs( p[ 0 ] - x0 ) < 0.004 || Math.abs( p[ 0 ] - x1 ) < 0.004 ) && ( Math.abs( p[ 1 ] - y0 ) < 0.004 || Math.abs( p[ 1 ] - y1 ) < 0.004 ) );
		const line = whole ? null : field.map( ( [ x, y ] ): Point => [ step( x - cx, 0.01 ), step( y - cy, 0.01 ) ] ), { coat, core, sunk } = fill, n = { ...coat, fine: coat.fine * ( s.bearing.coarse ?? 1 ) };
		if ( w < 0.05 || h < 0.05 ) continue;
		// (one that a brace cuts has nothing behind it: it goes a little into the timbers round it, or daylight comes in where these are bent)
		// (a coat lies on what is behind it: its back is where it is put, x along the wall and z down. What cuts it off is said where it is grown: a grown part is known again by that text)
		s.place( s.kind( 'panel', [ w, h, ...line ? line.flat() : [] ], whole ? 3 : 1, ( mesh, own ) => growCoat( mesh, n, line ? w + 0.05 : w, line ? h + 0.05 : h, own, ( a, b ) => - 0.3 + 0.4 * Math.max( 0, b / h + Math.abs( a ) / w - 0.72 ), line ? ( x, z ) => Math.max( ...line.map( ( p, k ) => { const q = line[ ( k + 1 ) % line.length ], m = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) || 1; return ( ( x - p[ 0 ] ) * ( q[ 1 ] - p[ 1 ] ) + ( z + p[ 1 ] ) * ( q[ 0 ] - p[ 0 ] ) ) / m; } ) ) - 0.025 : undefined ), n ), at( cx, cy, - sunk - coat.thick ), along, out, { older: jog( s, 0.15 ) } );
		// (it stands in a groove of the timbers round it, which are not all as straight or as thick as they should be)
		if ( whole ) s.place( block( s, 'within', { ...core, size: [ w + 0.05, h + 0.05, 0.05 ] }, 1 ), at( cx, cy, - sunk - coat.thick - 0.026 ), along, Y );

	}
	if ( foot ) { const high = 0.3; masoned( s, [ { ...wall, from: from( wall.from, Y, - high ), to: from( wall.to, Y, - high ), thick: thick + 0.06, head: [ [ 0, high ], [ long, high ] ], holes: [] } ], foot ); }

}

/** Beams, struts and braces that stand or lie anywhere, each by its two ends. */
export function beamed( s: Structure, bars: readonly Bar[], wood: CoatedTimber, bent: CoatedTimber = wood ): void {

	for ( const { as, from: a, to: b, high, wide, bow = 0, off, of } of bars ) {

		const d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d ), up: Vec = off ?? Y, size = step( l + ( as === 'strut' ? 0.03 : 0 ), 0.02 ), mid: Vec = [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], name = of ?? as, older = jog( s, 0.1 );
		if ( size < 0.05 ) continue;
		s.place( Math.abs( bow ) > 0.005 ? timber( s, name, bowed( bent, size, step( Math.abs( bow ), 0.01 ), high, wide ), 2 ) : timber( s, name, beamOf( wood, 1, high, wide ), 4, size ), mid, d, bow < 0 ? [ - up[ 0 ], - up[ 1 ], - up[ 2 ] ] : up, { older } );

	}

}

/** Posts that carry, square, or round where the skeleton says no way: `sizes` by what they are called. */
export function posted( s: Structure, posts: readonly Post[], wood: CoatedTimber, shaped?: ( post: Post ) => CoatedTimber | null ): void {

	for ( const post of posts ) {

		const { foot, head, radius, way } = post, l = Math.hypot( head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] ), own = shaped?.( post );
		s.place( own ? timber( s, `${ post.of ?? 'post' } cut`, own, 2 ) : timber( s, post.of ?? 'post', beamOf( wood, 1, 1.8 * radius, 1.8 * radius ), 4, step( l, 0.02 ) ), [ ( foot[ 0 ] + head[ 0 ] ) / 2, ( foot[ 1 ] + head[ 1 ] ) / 2, ( foot[ 2 ] + head[ 2 ] ) / 2 ], [ head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] ], way ?? [ 0, 0, 1 ], { older: jog( s, 0.1 ) } );

	}

}

const { beam, brace, peg, panel, within } = EUROPE_WOODS.frame, bentWood: CoatedTimber = { ...brace, form: undefined, carved: undefined };
/** Close studs with one rail, as they stand in England; great square panels with bent braces; the frames of Germany with their long struts; those of France with crosses. */
export const PATTERNS = {
	close: { sill: 0.22, plate: 0.2, post: 0.24, stud: 0.17, rail: 0.16, brace: 0.2, bays: 3.2, apart: 0.32, rails: [ 0.5 ], through: 'rails', gable: { apart: 0.34, every: 1.15 } },
	panels: { sill: 0.22, plate: 0.2, post: 0.24, stud: 0.15, rail: 0.15, brace: 0.19, bays: 2.6, apart: 0.95, rails: [ 0.5 ], through: 'studs', braces: { ends: 'arch' }, gable: { apart: 0.95, every: 1 } },
	hall: { sill: 0.22, plate: 0.2, post: 0.26, stud: 0.16, rail: 0.16, brace: 0.22, bays: 3.2, apart: 1.3, rails: [], through: 'studs', braces: { ends: 'down', between: [ 'down' ] } },
	german: { sill: 0.2, plate: 0.18, post: 0.2, stud: 0.16, rail: 0.14, brace: 0.17, bays: 2.6, apart: 0.85, rails: [ 0.36, 0.7 ], through: 'studs', braces: { ends: 'man', between: [ 'man' ] }, low: 'cross', gable: { apart: 0.8, every: 1.05, braces: { ends: 'long', between: [ 'man' ] } } },
	french: { sill: 0.2, plate: 0.18, post: 0.2, stud: 0.14, rail: 0.14, brace: 0.14, bays: 2.4, apart: 0.55, rails: [ 0.36 ], through: 'studs', braces: { ends: 'long' }, low: 'cross', gable: { apart: 0.5, every: 1.3 } },
} satisfies Readonly<Record<string, Pattern>>;
export const DAUBED: Filling = { as: 'coat', coat: panel, core: within, sunk: 0.012 };
export const EUROPE_FRAMES = { materials: EUROPE_WOODS.materials, wood: beam as CoatedTimber, bent: bentWood, peg, patterns: PATTERNS as Readonly<Record<string, Pattern>>, daub: DAUBED };
