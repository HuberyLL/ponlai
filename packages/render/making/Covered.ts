// What lies round the bones of a machine: covers, joints and what is set on them.
//
// A cover is a stretch of the body's own surface: from here to there along a member, so far off it, so far round it, in
// one piece or in plates that lie over each other. A limb turned from one block, the rings of a stone arm, the greave
// strapped before a shin and the smooth case of a robot are all that, told with other numbers. A joint is what two
// members meet in: a ball in two sockets, or something round about the line it turns on, from a wooden pin to the drum
// of a motor. All are given in the member's own ways ( Frames.ts ), as forms of a piece that is cut or cast ( Form.ts ).
import { type Vec, cross } from '../vegetation/grown/Axis.ts';
import type { Carving, Form, Placed, Turned } from './Form.ts';
import type { Point } from './Drawing.ts';
import { type Member, ownOf } from './Frames.ts';

const TAU = 2 * Math.PI;
/** How a cover's outline goes round, seen along the member. */
export interface Outline {
	/** 2 as an ellipse does, more is squarer */
	square?: number;
	/** so many flat sides, their corners taken off by a share */
	sides?: number;
	soft?: number;
	/** it runs to a ridge in front, so far out, a share of its breadth */
	keel?: number;
}
export interface Cover extends Outline {
	/** the stretch it takes, shares of the member's length */
	from?: number;
	to?: number;
	/** how far off the body its outside lies, a share of the body's breadth there, and besides that in its middle */
	off?: number;
	swells?: number;
	/** how thick it is, metres; without it it is of one block */
	wall?: number;
	/** it lies on one side only: where its middle is ( 0 before, a quarter outside, half behind ) and how far round it goes, turns */
	round?: readonly [ middle: number, wide: number ];
	/** it is made of so many plates that lie over each other, each so much longer than its share, and standing out at its free end by so much of the breadth; `up`: the free ends look to the joint */
	plates?: number;
	lap?: number;
	flare?: number;
	up?: boolean;
	/** it is shut where it begins, and round there as a cap is, so high against its breadth */
	capped?: number;
	/** a bead along the free ends, its radius, metres */
	bead?: number;
	/** lines turned into it: where along it, half how broad and how deep, metres */
	lines?: ReadonlyArray<readonly [ share: number, wide: number, deep: number ]>;
	/** rows of rivets round it: where along it, how many to a turn, how large, metres */
	studs?: ReadonlyArray<readonly [ share: number, count: number, size: number ]>;
	/** how round the ends of a block are, metres */
	ends?: number;
	/** what is worked on it, for a stretch from `a` to `b` along it at the radius `r`, its middle `turn` round */
	worked?: ( at: { a: number; b: number; r: number; turn: number; wide: number } ) => readonly Carving[];
}

const OUTLINES = new Map<string, Point[]>();
/** The outline of a cover for a radius of 1, across toward z and up toward y; the same numbers give the very same line, which is worked out once. */
export function roundOf( deep: Member[ 'deep' ], { square = 2, sides, soft = 0.2, keel = 0 }: Outline ): Point[] {

	const key = [ ...deep, square, sides, soft, keel ].join( ' ' ), line = OUTLINES.get( key ) ?? drawnRound( deep, { square, sides, soft, keel } );
	OUTLINES.set( key, line );
	return line;

}
function drawnRound( [ front, back ]: Member[ 'deep' ], { square = 2, sides, soft = 0.2, keel = 0 }: Outline ): Point[] {

	const deep = ( y: number ) => y > 0 ? y * front : y * back;
	if ( sides ) {

		// (as broad as said from flat to flat, a flat side in front)
		const corner = ( k: number ): Point => { const a = TAU * ( k + 0.5 ) / sides, r = 1 / Math.cos( Math.PI / sides ); return [ r * Math.sin( a ), r * Math.cos( a ) ]; }, wide = Math.max( ...Array.from( { length: sides }, ( _, k ) => corner( k )[ 0 ] ) );
		return Array.from( { length: sides }, ( _, k ) => { const [ a, b, c ] = [ corner( k - 1 ), corner( k ), corner( k + 1 ) ]; return [ a, c ].map( ( q ): Point => [ ( b[ 0 ] + ( q[ 0 ] - b[ 0 ] ) * soft ) / wide, deep( b[ 1 ] + ( q[ 1 ] - b[ 1 ] ) * soft ) ] ); } ).flat();

	}
	const N = 56;
	return Array.from( { length: N }, ( _, k ): Point => {

		const a = TAU * k / N, c = Math.cos( a ), s = Math.sin( a ), r = ( Math.abs( c ) ** square + Math.abs( s ) ** square ) ** ( - 1 / square ), y = r * c;
		return [ r * s, deep( y ) + ( y > 0 ? keel * Math.max( 0, 1 - Math.abs( r * s ) / 0.75 ) ** 1.2 : 0 ) ];

	} );

}
/** How far out an outline lies, so far round. */
export function outAt( outline: readonly Point[], turn: number ): number {

	const a = TAU * turn, dx = Math.sin( a ), dy = Math.cos( a );
	let r = 0;
	outline.forEach( ( p, i ) => {

		const q = outline[ ( i + 1 ) % outline.length ], ex = q[ 0 ] - p[ 0 ], ey = q[ 1 ] - p[ 1 ], d = dx * ey - dy * ex;
		if ( Math.abs( d ) < 1e-12 ) return;
		const t = ( p[ 0 ] * ey - p[ 1 ] * ex ) / d, u = ( p[ 0 ] * dy - p[ 1 ] * dx ) / d;
		if ( t > 0 && u >= - 1e-9 && u <= 1 + 1e-9 ) r = Math.max( r, t );

	} );
	return r;

}
/** Half how broad a member's body is at a share of its length, smoothly between the places it is told at. */
export function halfAt( { line }: Member, t: number ): number {

	const n = line.length, i = Math.max( 1, Math.min( n - 1, line.findIndex( ( p ) => p[ 0 ] >= t ) < 0 ? n - 1 : line.findIndex( ( p ) => p[ 0 ] >= t ) ) ), [ t0, a ] = line[ i - 1 ], [ t1, b ] = line[ i ], h = t1 - t0, u = Math.max( 0, Math.min( 1, ( t - t0 ) / h ) );
	const slope = ( k: number ) => k <= 0 || k >= n - 1 ? 0 : ( line[ k + 1 ][ 1 ] - line[ k - 1 ][ 1 ] ) / ( line[ k + 1 ][ 0 ] - line[ k - 1 ][ 0 ] );
	return ( 1 + 2 * u ) * ( 1 - u ) ** 2 * a + u * ( 1 - u ) ** 2 * h * slope( i - 1 ) + u * u * ( 3 - 2 * u ) * b + u * u * ( u - 1 ) * h * slope( i );

}
/** Mirrored to the member's outer side, where its own ways are not. */
const sided = ( m: Member, of: Placed[] ): Placed[] => ownOf( m ).mirrored && of.length ? [ { form: { kind: 'joined', of }, flip: true } ] : of;
const twice = ( ...p: readonly Point[] ): Point[] => p.flatMap( ( q ) => [ q, q ] );
/** All that lies on the other side of a face through the member's line, or outside of two of them. */
const FAR = 4, beyond = ( ...ways: ReadonlyArray<readonly [ y: number, z: number ]> ): Placed => ( { form: { kind: 'cut', planes: ways.map( ( [ y, z ] ) => [ 0, - y, - z, 0 ] as const ), low: [ - FAR, - FAR, - FAR ], high: [ FAR, FAR, FAR ] }, less: true, soft: 0.0006 } );
/** Something made as if it stood on 0 with its x up, set on a place of a member's surface: `t` along it, `turn` round it, so far out. */
export const setOn = ( x: number, turn: number, out: number, form: Form, more: Partial<Placed> = {} ): Placed => { const a = TAU * turn; return { form: { kind: 'joined', of: [ { form, turn: [ 0, 0, Math.PI / 2 ] } ] }, turn: [ a, 0, 0 ], at: [ x, out * Math.cos( a ), out * Math.sin( a ) ], ...more }; };
const dome = ( r: number, high = 0.6 * r ): Form => ( { kind: 'turned', line: [ [ - 0.5 * r, 0 ], ...twice( [ - 0.5 * r, r ] ), [ 0, r ], [ 0.55 * high, 0.78 * r ], [ 0.9 * high, 0.4 * r ], [ high, 0 ] ] } );

/** A cover as forms in the member's own ways. */
export function coverOf( m: Member, c: Cover ): Placed[] {

	const { long } = ownOf( m ), { from = 0, to = 1, off = 0, swells = 0, wall, round, plates = 1, lap = 0.35, flare = 0, up = false, capped, bead, lines = [], studs = [], ends = 0.004, worked } = c, outline = roundOf( m.deep, c ), smooth = ! c.sides, out: Placed[] = [], step = ( to - from ) / plates;
	const wide = ( t: number ) => { const u = ( t - from ) / ( to - from ); return halfAt( m, t ) * ( 1 + off + swells * Math.max( 0, 4 * u * ( 1 - u ) ) ); }, window = round && round[ 1 ] < 1 ? round : undefined;
	for ( let k = 0; k < plates; k ++ ) {

		const t0 = from + k * step - ( up && k ? lap * step : 0 ), t1 = from + ( k + 1 ) * step + ( ! up && k < plates - 1 ? lap * step : 0 ), a = t0 * long, b = t1 * long, N = Math.max( 5, Math.ceil( ( b - a ) / ( 0.06 * long ) ) );
		const r = ( u: number ) => wide( t0 + ( t1 - t0 ) * u ) * ( 1 + flare * ( up ? 1 - u : u ) ), at = ( u: number, less: number ): Point => [ a + ( b - a ) * u, r( u ) - less ], grooves = plates === 1 ? lines : [], own: Placed[] = [];
		const face = ( less: number ): Point[] => Array.from( { length: N + 1 }, ( _, i ) => i / N ).filter( ( u ) => ! grooves.some( ( [ s, w ] ) => Math.abs( s - u ) * ( b - a ) < 2.2 * w ) ).map( ( u ) => at( u, less ) );
		const cut = ( line: Point[] ): Point[] => [ ...line, ...grooves.flatMap( ( [ s, w, d ] ) => { const x = a + s * ( b - a ), y = r( s ); return twice( [ x - w, y ], [ x - 0.7 * w, y - d ], [ x + 0.7 * w, y - d ], [ x + w, y ] ); } ) ].sort( ( p, q ) => p[ 0 ] - q[ 0 ] );
		let form: Turned;
		if ( wall ) {

			// ( a wall's line goes out along its outside and home within; a bead rolls round its free end )
			const outer = cut( face( 0 ) ), inner = face( wall ).reverse(), q = bead ?? 0, tip = ( e: 0 | 1 ): Point[] => { const x = e ? b : a, y = r( e ), s = e ? 1 : - 1; return q && ( e ? ! up : up ) ? [ [ x - s * 1.4 * q, y ], [ x - s * 0.9 * q, y + 0.75 * q ], [ x, y + q ], [ x + s * 0.8 * q, y + 0.4 * q ], [ x + s * 0.8 * q, y - 0.5 * q ], [ x, y - wall ] ] : twice( [ x, y ], [ x, y - wall ] ); };
			const [ first, last ] = [ tip( 0 ), tip( 1 ) ], within = ( p: Point ) => p[ 0 ] > a + 1.5 * q + 1e-6 && p[ 0 ] < b - 1.5 * q - 1e-6;
			// ( a cap is a quarter of a round from the middle out to where the wall begins, and the same again within; both begin a little beyond the middle, or that would be a face )
			const cap = k === 0 && capped ? ( less: number ): Point[] => Array.from( { length: 10 }, ( _, i ): Point => { const q = Math.PI / 2 * ( i - 1 ) / 9; return [ a - ( capped * r( 0 ) - less ) * Math.cos( q ), ( r( 0 ) - less ) * Math.sin( q ) ]; } ) : undefined;
			form = { kind: 'turned', hollow: true, smooth, section: outline, line: cap ? [ ...cap( 0 ), ...cut( face( 0 ) ).filter( ( p ) => p[ 0 ] < b - 1.5 * q - 1e-6 ), ...last, ...inner.filter( ( p ) => p[ 0 ] < b - 1.5 * q - 1e-6 ), ...cap( wall ).reverse() ] : [ ...[ ...first ].reverse(), ...outer.filter( within ), ...last, ...inner.filter( within ) ] };

		} else {

			const e = Math.min( ends, 0.4 * ( b - a ) ), low = r( 0 ) - e, high = r( 1 ) - e;
			form = { kind: 'turned', smooth, section: outline, line: [ [ a, 0 ], ...twice( [ a, Math.max( 0.2 * r( 0 ), low ) ] ), [ a + 0.3 * e, r( 0 ) - 0.29 * e ], ...cut( face( 0 ) ).filter( ( p ) => p[ 0 ] > a + 0.7 * e && p[ 0 ] < b - 0.7 * e ), [ b - 0.3 * e, r( 1 ) - 0.29 * e ], ...twice( [ b, Math.max( 0.2 * r( 1 ), high ) ] ), [ b, 0 ] ] };

		}
		const turn = window?.[ 0 ] ?? 0, share = window?.[ 1 ] ?? 1;
		// ( what is worked round something is measured where that is thickest )
		own.push( { form, carved: worked?.( { a, b, r: Math.max( ...form.line.map( ( p ) => p[ 1 ] ) ) * Math.max( ...outline.flat().map( Math.abs ) ), turn, wide: share } ) } );
		if ( window ) {

			// (its two sides are cut along the member's line)
			const [ mean, w ] = window, side = ( e: 1 | - 1 ) => { const q = TAU * ( mean + e * w / 2 ); return [ - e * Math.sin( q ), e * Math.cos( q ) ] as const; };
			own.push( ...w <= 0.5 ? [ beyond( side( 1 ) ), beyond( side( - 1 ) ) ] : [ beyond( side( 1 ), side( - 1 ) ) ] );

		}
		for ( const [ share_, count, size ] of studs ) {

			const n = Math.max( 1, Math.round( count * share ) ), u = share_;
			for ( let i = 0; i < n; i ++ ) { const q = window ? turn + share * ( ( i + 0.5 ) / n - 0.5 ) * ( n > 1 ? ( n ) / ( n - 0.35 ) : 1 ) * 0.94 : ( i + 0.5 ) / n; own.push( setOn( a + ( b - a ) * u, q, r( u ) * outAt( outline, q ), dome( size ) ) ); }

		}
		out.push( own.length > 1 ? { form: { kind: 'joined', of: own } } : own[ 0 ] );

	}
	return sided( m, out );

}

/** What a joint is made of besides what the two members are. */
export interface Hinge {
	/** its radius and half how long it is along its line, against half the member's breadth there */
	r: number;
	half: number;
	/** plates on its two ends: how far out they reach, against its radius, and how thick, metres; `bolts` on them, or a ridge round them */
	cheeks?: { r: number; thick: number; bolts?: number; ringed?: boolean };
	/** the pin's ends: their radius against its own */
	pin?: number;
	/** ribs along it, as a motor's case has them: how deep, metres */
	ribs?: number;
}
/** A ball at a member's joint, against half its breadth there, and what is taken from both members for it. */
export const ballOf = ( m: Member, r: number ): { ball: Placed; room: ( gap: number ) => Placed; radius: number } => { const s = r * halfAt( m, 0 ); return { radius: s, ball: { form: { kind: 'ball', size: [ 2 * s, 2 * s, 2 * s ] } }, room: ( gap ) => ( { form: { kind: 'ball', size: [ 2 * ( s + gap ), 2 * ( s + gap ), 2 * ( s + gap ) ] }, less: true, soft: Math.min( 0.001, 0.06 * s ) } ) }; };
/** What turns about the line of a member's joint, in the member's own ways: the drum, and the pin with its cheeks. */
export function hingeOf( m: Member, { r, half, cheeks, pin = 0.4, ribs }: Hinge ): { drum: Placed[]; pin: Placed[]; radius: number; half: number } {

	const { x, y, z } = ownOf( m ), axis = m.axis ?? cross( x, y ), own: Vec = [ 0, 1, 2 ].map( ( k ) => [ x, y, z ][ k ].reduce( ( s, v, e ) => s + v * axis[ e ], 0 ) ) as Vec, w = halfAt( m, 0 ), R = r * w, H = half * w, e = Math.min( 0.12 * R, 0.25 * H );
	const across = ( form: Form, at = 0 ): Placed => ( { form, turn: turnTo( own, Math.abs( own[ 0 ] ) > 0.9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ] ), at: [ own[ 0 ] * at, own[ 1 ] * at, own[ 2 ] * at ] } ), out: Placed[] = [];
	const drum = across( { kind: 'turned', line: [ [ - H, 0 ], ...twice( [ - H, R - e ], [ - H + e, R ] ), ...ribs ? Array.from( { length: 7 }, ( _, k ) => { const p = - 0.72 * H + k * 0.24 * H, d = 0.045 * H; return twice( [ p - d, R ], [ p - d, R - ribs ], [ p + d, R - ribs ], [ p + d, R ] ); } ).flat() : [], ...twice( [ H - e, R ], [ H, R - e ] ), [ H, 0 ] ] } );
	for ( const s of [ 1, - 1 ] as const ) {

		if ( cheeks ) {

			const C = cheeks.r * R, t = cheeks.thick, line: Point[] = [ [ 0, 0 ], ...twice( [ 0, C ], [ 0.7 * t, C ], [ t, C - 0.3 * t ] ), ...cheeks.ringed ? twice( [ t, 0.8 * C ], [ 0.55 * t, 0.76 * C ], [ 0.55 * t, 0.56 * C ], [ t, 0.52 * C ] ) : [], [ t, 0 ] ];
			out.push( across( { kind: 'turned', line: s > 0 ? line : line.map( ( [ a, b ] ): Point => [ - a, b ] ) }, s * H ) );
			for ( let k = 0; k < ( cheeks.bolts ?? 0 ); k ++ ) { const a = TAU * ( k + 0.5 ) / cheeks.bolts!, q = 0.76 * C, form: Form = dome( 0.085 * C ), p = across( { kind: 'joined', of: [ { form: s > 0 ? form : { kind: 'joined', of: [ { form, turn: [ 0, 0, Math.PI ] } ] }, at: [ s * ( cheeks.ringed ? 0.55 : 1 ) * t, q * Math.cos( a ), q * Math.sin( a ) ] } ] }, s * H ); out.push( p ); }

		}
		if ( pin ) { const P = pin * R, over = cheeks?.thick ?? 0, line: Point[] = [ [ - 0.2 * P, 0 ], ...twice( [ - 0.2 * P, P ], [ 0.32 * P, P ] ), [ 0.62 * P, 0.7 * P ], [ 0.72 * P, 0.35 * P ], [ 0.72 * P, 0 ] ]; out.push( across( { kind: 'turned', line: s > 0 ? line : line.map( ( [ a, b ] ): Point => [ - a, b ] ) }, s * ( H + over ) ) ); }

	}
	return { drum: [ drum ], pin: out, radius: R, half: H };

}

/** Forms told as they lie at rest, x to the side, y up and z ahead, their middle at the member's joint, in the member's own ways. */
export function lying( m: Member, of: Placed[] ): Placed[] {

	const { x, y, z } = ownOf( m ), own = ( k: number ): Vec => [ x[ k ], y[ k ], z[ k ] ];
	return of.length ? [ { form: { kind: 'joined', of }, turn: turnTo( own( 0 ), own( 1 ) ) } ] : [];

}

/** The turns about x, y and z, in that order, that lay a form's own x and y along two ways, square to each other. */
export function turnTo( x: Readonly<Vec>, y: Readonly<Vec> ): Vec {

	const z = cross( x, y );
	if ( Math.abs( x[ 2 ] ) > 0.99999 ) { const b = x[ 2 ] > 0 ? - Math.PI / 2 : Math.PI / 2; return [ Math.atan2( y[ 0 ] * Math.sin( b ), y[ 1 ] ), b, 0 ]; }
	return [ Math.atan2( y[ 2 ], z[ 2 ] ), Math.asin( Math.max( - 1, Math.min( 1, - x[ 2 ] ) ) ), Math.atan2( x[ 1 ], x[ 0 ] ) ];

}
