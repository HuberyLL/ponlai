// How parts are laid beside, over and into one another, whatever the age: planes to lay them on, walls in
// courses, floors, boards side by side.
import { type Block, type Build, type Cane, type Carved, type Laid, type Point, type Structure, type ThinSheet, type Timber, type Vec, growBlock, growCane, growCarved, growSheet, growTimber } from '../../render/building.ts';

/** Something small enough to judge by itself, put up from one table of numbers: a part, or a piece of a structure. */
export type Sample<Numbers> = ( build: Build, numbers: Numbers, seed: number ) => void;

export const X: Vec = [ 1, 0, 0 ], Y: Vec = [ 0, 1, 0 ], Z: Vec = [ 0, 0, 1 ];
/** As far as `far` to either side, by chance. */
export const jog = ( s: Structure, far: number ) => far * ( s.rng() - 0.5 ) * 2;
/** `a` + `b` * k + `c` * l */
export const from = ( a: Readonly<Vec>, b: Readonly<Vec>, k: number, c: Readonly<Vec> = X, l = 0 ): Vec => [ a[ 0 ] + b[ 0 ] * k + c[ 0 ] * l, a[ 1 ] + b[ 1 ] * k + c[ 1 ] * l, a[ 2 ] + b[ 2 ] * k + c[ 2 ] * l ];

/** What each name of a structure's parts was first given. */
const FIRST = new WeakMap<Structure, Map<string, object>>();
/** Two different parts under one name would both come out as the first of them, and nobody would see why. */
function told( s: Structure, name: string, n: object ): void {

	let names = FIRST.get( s );
	if ( ! names ) FIRST.set( s, names = new Map() );
	const first = names.get( name );
	if ( first === undefined ) names.set( name, n );
	else if ( first !== n && JSON.stringify( first ) !== JSON.stringify( n ) ) throw new Error( `two different parts are called "${ name }"` );

}

/** One of `variants` of a carved part, of a block, of a sheet, or of a piece of timber `long` metres long. */
export const carved = ( s: Structure, name: string, n: Carved, variants: number ) => {

	told( s, name, n );
	return s.kind( name, [], variants, ( mesh, own ) => growCarved( mesh, n, own ) );

};
export const block = ( s: Structure, name: string, n: Block, variants: number ) => {

	told( s, `${ name } ${ n.size.join( ' ' ) }`, n );
	return s.kind( name, [ ...n.size ], variants, ( mesh, own ) => growBlock( mesh, n, own ) );

};
export const timber = ( s: Structure, name: string, n: Timber, variants: number, long = n.size[ 0 ] ) => {

	const whole: Timber = { ...n, size: [ long, n.size[ 1 ], n.size[ 2 ] ] };
	told( s, `${ name } ${ whole.size.join( ' ' ) }`, whole );
	return s.kind( name, whole.size, variants, ( mesh, own ) => growTimber( mesh, whole, own ) );

};
export const sheet = ( s: Structure, name: string, n: ThinSheet, variants: number, size: readonly [ number, number ], laid: Laid, hole?: ( u: number, v: number ) => number ) => s.kind( name, [ ...size ], variants, ( mesh, own ) => growSheet( mesh, n, size, laid, own, hole ) );

/** A plane to lay things on: a place of it, the way along it, the way up it and the way out of it. */
export interface Plane { at: Vec; along: Vec; up: Vec; out: Vec }
/** Upright, its face toward z; flat on the ground, up being away from who looks; the slope of a roof that rises away. */
export const standing = ( at: Vec = [ 0, 0, 0 ] ): Plane => ( { at, along: X, up: Y, out: Z } );
export const lying = ( at: Vec = [ 0, 0, 0 ] ): Plane => ( { at, along: X, up: [ 0, 0, - 1 ], out: Y } );
export const sloping = ( pitch: number, at: Vec = [ 0, 0, 0 ] ): Plane => ( { at, along: X, up: [ 0, Math.sin( pitch ), - Math.cos( pitch ) ], out: [ 0, Math.cos( pitch ), Math.sin( pitch ) ] } );
/** A direction on a plane, and a place: so far along it, up it and out of it. */
export const way = ( p: Plane, a: number, b: number, c = 0 ): Vec => [ 0, 1, 2 ].map( ( k ) => a * p.along[ k ] + b * p.up[ k ] + c * p.out[ k ] ) as Vec;
export const spot = ( p: Plane, a: number, b: number, c = 0 ): Vec => from( p.at, way( p, a, b, c ), 1 );

export interface Bond {
	wide: number;
	high: number;
	/** the joint between two in a course, and between two courses, metres */
	joint: number;
	bed?: number;
	/** how a course goes: all lengthwise, each the half ( or `shift` ) of one further than the course below; lengthwise and endwise by turns; a course of each by turns; all in line */
	as?: 'running' | 'flemish' | 'english' | 'stack';
	shift?: number;
	/** how far one lies off its place: along, out of the face, and turned */
	loose?: readonly [ number, number, number ];
	variants?: number;
	older?: number;
}

/** A wall of blocks in courses, or a floor of them: its lower edge at the plane's place, its middle there along it, the blocks' faces in the plane. */
export function laidInCourses( s: Structure, p: Plane, name: string, n: Block, { wide, high, joint, bed = joint, as = 'running', shift = 0.5, loose = [ 0.0015, 0.0012, 0.006 ], variants = 16, older = 0.15 }: Bond, skip?: ( a: number, b: number, row: number, long: number ) => boolean ): void {

	const [ long, tall, deep ] = n.size;
	for ( let row = 0, b = bed / 2; b + tall < high + 0.5 * tall; row ++, b += tall + bed ) {

		const odd = row % 2 === 1;
		let end = as === 'english' && odd, a = - wide / 2 - ( as === 'running' && odd ? shift * ( long + joint ) : as === 'flemish' && odd ? ( long + deep ) / 2 + joint : end ? 0.25 * ( long + joint ) : 0 );
		for ( ; a < wide / 2; ) {

			const l = end ? deep : long, mid = a + l / 2;
			if ( mid > - wide / 2 && mid < wide / 2 && ! skip?.( mid, b + tall / 2, row, l ) ) {

				const at = spot( p, mid + jog( s, loose[ 0 ] ), b + tall / 2 + jog( s, 0.5 * loose[ 0 ] ), - ( end ? long : deep ) / 2 + jog( s, loose[ 1 ] ) ), t = jog( s, loose[ 2 ] ), sign = s.rng() < 0.5 ? 1 : - 1, up = way( p, jog( s, 0.3 * loose[ 2 ] ), s.rng() < 0.6 ? 1 : - 1, jog( s, loose[ 2 ] ) );
				s.place( block( s, name, n, variants ), at, end ? way( p, t, 0, sign ) : way( p, sign, 0.4 * t, t ), up, { older: jog( s, older ) } );

			}
			a += l + joint;
			if ( as === 'flemish' ) end = ! end;

		}

	}

}

/** What fills the joints: one bed as broad as all of it, its face `back` metres behind that of the blocks. */
export function bedded( s: Structure, p: Plane, n: Block, wide: number, high: number, back: number ): void {

	const deep = n.size[ 2 ];
	s.place( block( s, 'bed', { ...n, size: [ wide, high, deep ] }, 1 ), spot( p, 0, high / 2, - back - deep / 2 ), p.along, p.up );

}

/** Boards side by side, standing in the plane from its lower edge: each of its own breadth between the two. */
export function boarded( s: Structure, p: Plane, name: string, n: Timber, { wide, long, gap = 0.003, breadth, loose = 0.002, older = 0.12 }: { wide: number; long: number; gap?: number; breadth?: readonly [ number, number ]; loose?: number; older?: number } ): void {

	for ( let a = - wide / 2; a < wide / 2 - 0.02; ) {

		const broad = Math.min( breadth ? breadth[ 0 ] + ( breadth[ 1 ] - breadth[ 0 ] ) * Math.round( 8 * s.rng() ) / 8 : n.size[ 2 ], wide / 2 - a );
		s.place( timber( s, name, { ...n, size: [ long, n.size[ 1 ], broad ] }, 1000 ), spot( p, a + broad / 2, long / 2, jog( s, loose ) ), way( p, jog( s, 0.002 ), s.rng() < 0.5 ? 1 : - 1 ), way( p, jog( s, 0.006 ), 0, 1 ), { older: jog( s, older ) } );
		a += broad + gap;

	}

}

/** Rods woven round upright stakes, each going before one stake and behind the next: the lath under daub, a hurdle. The stakes stand in the plane; `rod` is how thick one is and how thick another, metres of radius. */
export function woven( s: Structure, p: Plane, n: Cane, { wide, high, apart, stake, rod, short = 0 }: { wide: number; high: number; apart: number; stake: number; rod: readonly [ number, number ]; short?: number } ): void {

	const count = Math.max( 2, Math.round( wide / apart ) + 1 ), step = wide / ( count - 1 ), post = { ...n, radius: [ 0.92 * stake, 1.08 * stake ] as const }, thin = { ...n, radius: rod };
	for ( let i = 0; i < count; i ++ ) {

		const line = [ 0, 0.3, 0.62, 1 ].map( ( t ): Vec => [ ( t - 0.5 ) * high, 0.006 * Math.sin( 9 * t + i ), 0.005 * Math.cos( 7 * t + 2 * i ) ] );
		s.place( s.kind( 'stake', [ high, i % 4 ], 1000, ( mesh, own ) => growCane( mesh, post, line, stake, own ) ), spot( p, i * step - wide / 2, high / 2 ), way( p, 0, 1 ), way( p, 0, 0, 1 ), { older: jog( s, 0.1 ) } );

	}
	for ( let k = 0, b = rod[ 1 ]; b < high - rod[ 0 ]; k ++ ) {

		const r = rod[ 0 ] + ( rod[ 1 ] - rod[ 0 ] ) * Math.round( 3 * s.rng() ) / 3, out = 0.92 * ( stake + r ), l = wide + 0.05 - short * s.rng(), m = Math.max( 8, Math.round( l / step * 4 ) );
		// (between two stakes it goes over from one side to the other)
		const own = Math.floor( s.rng() * 5 ), line = Array.from( { length: m + 1 }, ( _, i ): Vec => { const x = ( i / m - 0.5 ) * l, t = ( x + wide / 2 ) / step; return [ x, 0.0022 * Math.sin( 23 * x + 3 * own ), out * Math.tanh( 1.6 * Math.cos( Math.PI * ( t + k ) ) ) / 0.92 ]; } );
		s.place( s.kind( 'rod', [ k % 2, own, r, l ], 1000, ( mesh, seed ) => growCane( mesh, thin, line, r, seed ) ), spot( p, jog( s, 0.01 ), b ), way( p, 1, jog( s, 0.006 ) ), way( p, 0, 1 ), { older: jog( s, 0.15 ) } );
		b += 1.9 * r + 0.0015 + 0.002 * s.rng();

	}

}

/** A stick of a lattice or a bar of a window: from where to where. */
export type Line = readonly [ Point, Point ];

/** A frame with a lattice in it, its middle at the plane's place. */
export function framed( s: Structure, p: Plane, w: number, h: number, lines: readonly Line[], { stile, stick }: { stile: Timber; stick: Timber }, inner = 0.8 ): void {

	const b = stile.size[ 1 ], d = stile.size[ 2 ];
	for ( const e of [ 1, - 1 ] ) {

		s.place( timber( s, 'stile', stile, 3, 2 * ( h + b ) + 0.03 ), spot( p, e * ( w + b / 2 ), 0, - d / 2 ), way( p, 0, 1 ), way( p, - e, 0 ), { older: jog( s, 0.08 ) } );
		s.place( timber( s, 'rail', stile, 3, 2 * w ), spot( p, 0, e * ( h + b / 2 ), - d / 2 + 0.0004 ), way( p, 1, 0 ), way( p, 0, - e ), { older: jog( s, 0.08 ) } );

	}
	sticks( s, p, lines, stick, inner * d );

}
/** The sticks of a lattice alone, each from one of its two places to the other; no two quite flush. */
export function sticks( s: Structure, p: Plane, lines: readonly Line[], stick: Timber, deep: number ): void {

	const t = stick.size[ 1 ];
	lines.forEach( ( [ a, b ], k ) => {

		const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), u = ( b[ 0 ] - a[ 0 ] ) / l, v = ( b[ 1 ] - a[ 1 ] ) / l, long = Math.round( ( l + 0.6 * t ) * 400 ) / 400;
		// (no two quite flush: a hair further in or out where they cross)
		s.place( timber( s, 'stick', stick, 3, long ), spot( p, ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, - deep / 2 - 0.004 + 0.0007 * ( k % 3 ) + jog( s, 0.0004 ) ), way( p, u, v ), way( p, - v, u, jog( s, 0.01 ) ), { older: jog( s, 0.12 ) } );

	} );

}
