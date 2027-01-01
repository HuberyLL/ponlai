// What is made in rings about one line: a paved floor with bands of ornament going round it, the steps up to it, a drum
// that floats, a hoop of bronze about a tower, a gate as round as the moon.
//
// All of these are one making: rings, each of so many pieces that are alike, each piece with its share of the drawing
// that goes round. Whoever wants one says where a ring lies, how its section is cut and what is on its faces ( `Ring` );
// the pieces, their joints and where the drawing is cut by them follow. A work stands on the foot of a post of a skeleton
// and its line is that post's: upright for a floor, level for a wheel, leaning for the hoops of a sphere that shows the
// heavens. It is drawn in its own metres and set as large as the post is long, like a thing ( Put.ts ).
import { type Carved, type Carving, type DrawnStroke as Stroke, type Point, type DrawnRound as Round, type Structure, type MadeVec as Vec, bentRound, laid, roundOf } from '../../../packages/render/making.ts';
import type { Post } from '../../../packages/render/building.ts';
import { X, carved, from, jog } from './Laying.ts';
import { type Motif, patterned } from './Patterns.ts';

export type Look = Omit<Carved, 'form' | 'carved'>;
/** A band of ornament on one of a ring's faces: on that which looks up or down its line, or away from it. `between`: the radii where it begins and ends, or the heights. `times`: how often its drawing goes round. */
export interface Band { on: 'up' | 'down' | 'out'; between: Point; of: readonly Motif[]; times: number; /** it goes on so many metres further out or in than this band shows: the drawing is wider than its ring, and the next ring has the rest */ whole?: Point }
export interface Ring {
	look: Look;
	/** its section: height and radius of each corner, one after another round it */
	section: readonly Point[];
	pieces: number;
	/** how wide the joint between two of them is, metres; by what share of a piece it is turned */
	joint?: number;
	shift?: number;
	bands?: readonly Band[];
	/** a piece of these is left out: it broke away */
	lost?: readonly number[];
	variants?: number;
}
/** The round piece in the middle of a floor. `of`: rings drawn on it ( making/Rounds.ts ), cut so deep, metres. */
export interface Hub { look: Look; radius: number; top: number; thick: number; of: readonly Round[]; deep: number }
export interface RoundWork { as: 'round'; high: number; rings: readonly Ring[]; hub?: Hub }

const gcd = ( a: number, b: number ): number => b ? gcd( b, a % b ) : a, twice = ( line: readonly Point[] ): Point[] => line.flatMap( ( p ) => [ p, p ] ), TAU = 2 * Math.PI;

/** The drawing of a band as far as one piece shows it: the piece's middle lies at so many turns. */
function shown( { between: [ a, b ], of, times, whole: [ less, more ] = [ 0, 0 ] }: Band, turn: number, half: number ): { strokes: Stroke[]; radius: number } {

	const low = a - less, high = b + more, radius = ( low + high ) / 2, one = TAU * radius / times, first = Math.ceil( ( turn - half ) * times - 1 ), last = Math.floor( ( turn + half ) * times + 1 ), strokes: Stroke[] = [];
	for ( let i = first; i <= last; i ++ ) for ( const m of of ) {

		const n = ( ( i % times ) + times ) % times;
		strokes.push( ...laid( patterned( { ...m, first: ( m.first ?? 0 ) + 7 * n }, [ one, high - low ] ), { at: [ ( i / times - turn ) * TAU * radius, 0 ] } ) );

	}
	return { strokes, radius };

}

const PIECES = new WeakMap<Ring, Map<number, Carved>>();
/** The k-th kind of piece of a ring, and how many kinds there are: after so many the drawing falls on the joints as it did before. */
function pieceOf( ring: Ring, k: number, middle: number ): Carved {

	let all = PIECES.get( ring );
	if ( ! all ) PIECES.set( ring, all = new Map() );
	const has = all.get( k );
	if ( has ) return has;
	const { look, section, pieces, joint = 0.003, bands = [] } = ring, rs = section.map( ( p ) => p[ 1 ] ), out = Math.max( ...rs ), mid = ( out + Math.min( ...rs ) ) / 2;
	const faces = bands.map( ( band ): Carving => {

		if ( band.on === 'out' ) {

			// ( heights run along the line, and the way round is across it; from outside one goes round the other way than from above )
			const [ a, b ] = band.between, one = TAU * out / band.times, first = Math.ceil( ( - k - 0.5 ) / pieces * band.times - 1 ), last = Math.floor( ( 0.5 - k ) / pieces * band.times + 1 ), strokes: Stroke[] = [];
			for ( let i = first; i <= last; i ++ ) for ( const m of band.of ) strokes.push( ...laid( patterned( { ...m, first: ( m.first ?? 0 ) + 7 * ( ( i % band.times + band.times ) % band.times ) }, [ one, b - a ] ), { at: [ ( i / band.times + k / pieces ) * TAU * out, 0 ] } ) );
			const flat = strokes.map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ out * Math.sin( x / out ), y ] ) } ) );
			return { on: 'top', of: laid( flat, { turn: - Math.PI / 2, at: [ ( a + b ) / 2 - middle, 0 ] } ) };

		}
		const { strokes, radius } = shown( band, k / pieces, 0.5 / pieces );
		return { on: band.on === 'up' ? 'far' : 'near', of: bentRound( strokes, radius ) };

	} );
	const piece: Carved = { ...look, form: { kind: 'turned', straight: true, line: twice( section.map( ( [ y, r ] ): Point => [ y - middle, r ] ) ), arc: TAU / pieces - joint / mid }, ...faces.length && { carved: faces } };
	all.set( k, piece );
	return piece;

}

/** Puts one up: on the foot of its post, along it, its front where the post's is. */
export function ringed( s: Structure, name: string, { foot, head, way = X }: Post, { high, rings, hub }: RoundWork ): void {

	const d: Vec = [ head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] ], long = Math.hypot( ...d ), size = long / high, axis = d.map( ( v ) => v / long ) as Vec, t = way[ 0 ] * axis[ 0 ] + way[ 1 ] * axis[ 1 ] + way[ 2 ] * axis[ 2 ], e = from( way, axis, - t ), l = Math.hypot( ...e ), side = e.map( ( v ) => v / l ) as Vec;
	const front: Vec = [ side[ 1 ] * axis[ 2 ] - side[ 2 ] * axis[ 1 ], side[ 2 ] * axis[ 0 ] - side[ 0 ] * axis[ 2 ], side[ 0 ] * axis[ 1 ] - side[ 1 ] * axis[ 0 ] ];
	rings.forEach( ( ring, i ) => {

		const { section, pieces, bands = [], shift = 0, lost = [], variants = 2 } = ring, ys = section.map( ( p ) => p[ 0 ] ), low = Math.min( ...ys ), top = Math.max( ...ys ), middle = ( low + top ) / 2, signs = bands.some( ( b ) => b.of.some( ( m ) => m.as === 'signs' ) );
		const kinds = bands.length ? Math.max( ...bands.map( ( b ) => signs ? pieces : pieces / gcd( pieces, b.times ) ) ) : 1;
		for ( let k = 0; k < pieces; k ++ ) {

			if ( lost.includes( k ) ) continue;
			// ( drawings run to the right as one looks at the face: the pieces are counted that way )
			const a = TAU * ( k + shift ) / pieces, toward = from( from( [ 0, 0, 0 ], front, Math.cos( a ) ), side, - Math.sin( a ) ), at = from( foot, axis, middle * size + jog( s, 0.0006 ) );
			s.place( carved( s, `${ name } ring ${ i }.${ k % kinds }`, pieceOf( ring, k % kinds, middle ), kinds > 5 ? 1 : variants, 0.7 * ( top - low ) ), at, axis, toward, { size, older: jog( s, 0.12 ) } );

		}

	} );
	if ( ! hub ) return;
	s.place( carved( s, `${ name } hub`, hubOf( hub ), 1 ), from( foot, axis, ( hub.top - hub.thick / 2 ) * size ), axis, front, { size } );

}

const HUBS = new WeakMap<Hub, Carved>();
function hubOf( hub: Hub ): Carved {

	let has = HUBS.get( hub );
	const { look, radius, thick, of, deep } = hub;
	if ( ! has ) HUBS.set( hub, has = { ...look, form: { kind: 'turned', straight: true, line: twice( [ [ - thick / 2, radius ], [ thick / 2, radius ] ] ) }, carved: [ { on: 'far', of: roundOf( of, { high: deep, cut: true } ) } ] } );
	return has;

}

// ---- sections, each from the ring's inner radius to its outer and from its foot to its head

/** Square, its upper edges a little broken. */
export const slab = ( [ a, b ]: Point, [ foot, top ]: Point, arris = 0.006 ): Point[] => [ [ foot, a ], [ top - arris, a ], [ top, a + arris ], [ top, b - arris ], [ top - arris, b ], [ foot, b ] ];
/** The edge of a terrace: a lip above, drawn in below it, a waist where the ornament goes, a broad foot. */
export const waisted = ( [ a, b ]: Point, [ foot, top ]: Point, out = 0.16 ): Point[] => { const h = top - foot, y = ( t: number ) => foot + t * h, r = ( t: number ) => b - t * out; return [ [ foot, a ], [ top, a ], [ top, r( 0 ) ], [ y( 0.86 ), r( 0 ) ], [ y( 0.82 ), r( 0.22 ) ], [ y( 0.76 ), r( 0.7 ) ], [ y( 0.73 ), r( 1 ) ], [ y( 0.33 ), r( 1 ) ], [ y( 0.3 ), r( 0.7 ) ], [ y( 0.24 ), r( 0.22 ) ], [ y( 0.2 ), r( 0 ) ], [ foot, r( 0 ) ] ]; };
/** Where in its height the waist lies. */
export const waistOf = ( [ foot, top ]: Point ): Point => [ foot + 0.345 * ( top - foot ), foot + 0.715 * ( top - foot ) ];
/** A flat hoop: between two raised rims its face lies lower, all round. `deep`: how much. */
export const rimmedHoop = ( [ a, b ]: Point, [ foot, top ]: Point, deep: number, rim = 0.14 ): Point[] => { const w = rim * ( b - a ), h = rim * ( top - foot ); return [ [ foot, a ], [ foot, a + w ], [ foot + deep, a + w ], [ foot + deep, b - w ], [ foot, b - w ], [ foot, b ], [ foot + h, b ], [ foot + h, b - deep ], [ top - h, b - deep ], [ top - h, b ], [ top, b ], [ top, b - w ], [ top - deep, b - w ], [ top - deep, a + w ], [ top, a + w ], [ top, a ] ]; };

// ---- a whole platform out of a few numbers

/** A band of its floor: how wide, what is drawn in it, how often round, in how many slabs, and in how many rings of slabs. One without a drawing is plain. */
export interface FloorBand { wide: number; of?: readonly Motif[]; times?: number; pieces: number; rows?: number; look?: Look; /** it lies so much lower: a moat, a groove one could lay an arm in */ sunk?: number }
export interface Platform {
	look: Look;
	/** the round stone in its middle and what is on it */
	hub: { radius: number; of: readonly Round[]; deep: number };
	bands: readonly FloorBand[];
	/** from the edge of the floor down: each step so high and so far out, the frieze on its face */
	steps: ReadonlyArray<{ high: number; out: number; pieces: number; frieze?: readonly Motif[]; times?: number; look?: Look }>;
	thick?: number;
}
/** The rings of it, from its foot up. Its floor lies at `high`. */
export function platformOf( { look, hub, bands, steps, thick = 0.16 }: Platform ): RoundWork & { radius: number } {

	const high = steps.reduce( ( t, q ) => t + q.high, 0 ) || thick, rings: Ring[] = [];
	let r = hub.radius;
	for ( const { wide, of, times, pieces, rows = 1, look: own = look, sunk = 0 } of bands ) for ( let j = 0; j < rows; j ++ ) {

		const a = r + wide * j / rows, b = r + wide * ( j + 1 ) / rows, gap = 0.0015;
		rings.push( { look: own, section: slab( [ a + gap, b - gap ], [ high - sunk - thick, high - sunk ] ), pieces, shift: rows > 1 ? 0.5 * ( j % 2 ) : 0, ...of && { bands: [ { on: 'up', between: [ a, b ], of, times: times ?? pieces, whole: [ a - r, r + wide - b ] } ] } } );
		if ( j === rows - 1 ) r += wide;

	}
	let y = high;
	for ( const { high: h, out, pieces, frieze, times, look: own = look } of steps ) {

		const at: Point = [ y - h, y ], edge: Point = [ Math.max( 0.2, r - 0.5 ), r + out ], tall = h > 0.3;
		if ( tall ) rings.push( { look: own, section: waisted( [ r + 0.002, r + out ], at, 0.32 * h ), pieces, ...frieze && { bands: [ { on: 'out', between: waistOf( at ), of: frieze, times: times ?? pieces } ] } } );
		else rings.push( { look: own, section: slab( [ y === high ? r + 0.002 : edge[ 0 ], edge[ 1 ] ], at, 0.012 ), pieces, shift: 0.5 * ( rings.length % 2 ), ...frieze && { bands: [ { on: 'out', between: [ at[ 0 ] + 0.02, at[ 1 ] - 0.02 ], of: frieze, times: times ?? pieces } ] } } );
		r += out;
		y -= h;

	}
	return { as: 'round', high, radius: r, rings, hub: { look, radius: hub.radius - 0.0015, top: high, thick, of: hub.of, deep: hub.deep } };

}

/** A drum of masonry, course on course: the trunk that carries a platform, a round tower, the foot of a column. */
export interface Drum {
	look: Look;
	/** its outline, height and radius from its foot up; where two of the same height follow each other it steps out or in */
	line: readonly Point[];
	/** how high one course is and how long one stone, about */
	course: number;
	stone: number;
	/** how far its stones go in */
	thick?: number;
	/** courses that are carved: at such a height one of their own, as high as said, the drawing so often round */
	bands?: ReadonlyArray<{ at: number; high: number; of: readonly Motif[]; times: number; out?: number; look?: Look }>;
	/** a way through its front, so wide and so high: the stones there are left out, and whatever stands before it hides their ends */
	way?: { wide: number; high: number };
}
export function drumOf( { look, line, course, stone, thick = 0.7, bands = [], way }: Drum ): RoundWork {

	const high = line[ line.length - 1 ][ 0 ], rings: Ring[] = [], radius = ( y: number ): number => { const k = Math.max( 1, line.findIndex( ( p ) => p[ 0 ] > y + 1e-6 ) ), [ a, r ] = line[ k - 1 ], [ b, q ] = line[ k ] ?? line[ k - 1 ]; return b > a ? r + ( q - r ) * ( y - a ) / ( b - a ) : q; };
	// ( a course ends where the outline turns and where a carved one begins or ends )
	const cuts = [ ...new Set( [ ...line.map( ( p ) => p[ 0 ] ), ...bands.flatMap( ( b ) => [ b.at, b.at + b.high ] ) ] ) ].sort( ( a, b ) => a - b );
	for ( let c = 1; c < cuts.length; c ++ ) {

		const foot = cuts[ c - 1 ], tall = cuts[ c ] - foot, own = bands.find( ( b ) => b.at === foot ), n = own ? 1 : Math.max( 1, Math.round( tall / course ) );
		for ( let j = 0; j < n; j ++ ) {

			const y = foot + tall * j / n, top = y + tall / n, out = own?.out ?? 0, r = radius( y ) + out, q = radius( top - 2e-6 ) + out, a = Math.min( r, q ) - thick, e = 0.014, pieces = own?.times ?? Math.max( 10, Math.round( TAU * Math.max( r, q ) / stone ) ), shift = 0.5 * ( rings.length % 2 );
			const lost = way && y < way.high - 0.01 ? Array.from( { length: pieces }, ( _, k ) => k ).filter( ( k ) => { const t = TAU * ( k + shift ) / pieces; return Math.cos( t ) > 0 && Math.abs( Math.sin( t ) ) * r < ( way.wide + TAU * r / pieces ) / 2; } ) : undefined;
			rings.push( { look: own?.look ?? look, section: [ [ y, a ], [ top, a ], [ top, q - e ], [ top - e, q ], [ y + e, r ], [ y, r - e ] ], pieces, shift, ...lost && { lost }, ...own && { bands: [ { on: 'out', between: [ y + 0.03, top - 0.03 ], of: own.of, times: own.times } ] } } );

		}

	}
	return { as: 'round', high, rings };

}
