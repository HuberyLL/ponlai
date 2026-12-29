// Signs of a writing that nobody reads: what stands on a seal, a bell, a stone at a gate, a slip of paper that is said
// to hold a spell. A number gives a sign, always the same one, and no two numbers the same.
//
// They are made as old seal writing is: an even line that never crosses itself without need, folded until it fills
// its square, with as much room between two lines as a line is wide. A sign is a few such folded pieces, side by side
// or one over the other. The same bones give three hands: cut square with a chisel, drawn round as clouds are, or
// written fast with a brush, thick where it presses and thin where it leaves.
//
// It is a drawing ( Drawing.ts ), so it may be cut, cast, inlaid or painted like any other.
import { type Rng, mulberry32 } from '../util/noise.ts';
import { type Point, type Stroke, laid } from './Drawing.ts';

export type Hand = 'chisel' | 'cloud' | 'brush';

/** A box on the grid the bones stand on: its left column, its lowest row, and how many lines across and up. */
interface Cell { x: number; y: number; w: number; h: number }

type Bone = Point[];

/** One folded piece in its box. Lines stand on whole numbers, so that two pieces beside each other keep the same room between their lines. */
function folded( { x, y, w, h }: Cell, rng: Rng ): Bone[] {

	const l = x, r = x + w - 1, b = y, t = y + h - 1, out: Bone[] = [], pick = rng();
	if ( w === 1 ) return [ [ [ l, b ], [ l, t ] ] ];
	if ( h === 1 ) return [ [ [ l, b ], [ r, b ] ] ];
	const side = rng() < 0.5, near = side ? l : r, far = side ? r : l;
	if ( pick < 0.24 ) {

		// one line, to and fro
		const line: Bone = [];
		for ( let k = 0; k < h; k ++ ) line.push( [ k % 2 ? near : far, t - k ], [ k % 2 ? far : near, t - k ] );
		out.push( line );

	} else if ( pick < 0.42 ) {

		// a box with what stands in it
		out.push( [ [ l, b ], [ l, t ], [ r, t ], [ r, b ], [ l, b ] ] );
		if ( h > 4 && w > 2 ) for ( let k = b + 2; k < t - 1; k += 2 ) out.push( rng() < 0.7 ? [ [ l + 1, k ], [ r - 1, k ] ] : [ [ l, k ], [ r, k ] ] );
		else if ( h > 2 && w > 2 ) out.push( [ [ l + 1, ( b + t ) / 2 ], [ r - 1, ( b + t ) / 2 ] ] );

	} else if ( pick < 0.6 ) {

		// bars on a post
		const post = w % 2 ? ( l + r ) / 2 : near;
		out.push( [ [ post, b ], [ post, t ] ] );
		for ( let k = b + ( rng() < 0.5 ? 0 : 1 ); k <= t; k += 2 ) out.push( [ [ l, k ], [ r, k ] ] );

	} else if ( pick < 0.8 ) {

		// one bow within another, open below or above
		const up = rng() < 0.5;
		for ( let k = 0; 2 * k < w; k ++ ) {

			const top = up ? t - k : b + k, foot = up ? b : t;
			if ( up ? top < foot : top > foot ) break;
			out.push( 2 * k === w - 1 ? [ [ l + k, foot ], [ l + k, top ] ] : [ [ l + k, foot ], [ l + k, top ], [ r - k, top ], [ r - k, foot ] ] );

		}

	} else {

		// a roof with legs of several lengths, their ends turned up
		out.push( [ [ l, t ], [ r, t ] ] );
		for ( let k = l; k <= r; k += 2 ) out.push( k + 1 <= r && rng() < 0.6 ? [ [ k, t ], [ k, b ], [ k + 1, b ], [ k + 1, b + Math.max( 1, Math.floor( ( h - 2 ) * rng() ) ) ] ] : [ [ k, t ], [ k, b + Math.floor( rng() * h / 3 ) ] ] );

	}
	return out;

}

/** The bones of a sign: its box is parted until every piece is small enough to be read as one. */
function bonesOf( cell: Cell, rng: Rng, first = true ): Bone[] {

	const { x, y, w, h } = cell;
	if ( h >= 6 && ( h > w || rng() < 0.4 ) && ( h > 7 || first || rng() < 0.5 ) ) {

		const low = 2 + Math.floor( rng() * ( h - 4 ) );
		return [ ...bonesOf( { x, y, w, h: low }, rng, false ), ...bonesOf( { x, y: y + low, w, h: h - low }, rng, false ) ];

	}
	if ( w >= 5 && ( first || rng() < 0.75 ) ) {

		const left = 2 + Math.floor( rng() * ( w - 3 ) );
		return [ ...bonesOf( { x, y, w: left, h }, rng, false ), ...bonesOf( { x: x + left, y, w: w - left, h }, rng, false ) ];

	}
	return folded( cell, rng );

}

export interface Written {
	/** how wide and how high the sign is, metres */
	size: Point;
	hand?: Hand;
	/** how many lines stand side by side and one over another in it: the more, the finer and the more solemn */
	lines?: readonly [ number, number ];
	/** how much of the room between two lines a line takes */
	weight?: number;
	/** what each of its strokes has besides: how high it stands or, with `cut`, how deep it goes, its colours */
	look: Omit<Stroke, 'line' | 'wide' | 'filled' | 'straight'>;
}

/** The sign of a number, its middle at the middle of the drawing. */
export function signOf( number: number, { size: [ wide, tall ], hand = 'chisel', lines: [ across, up ] = [ 5, 7 ], weight = 0.5, look }: Written ): Stroke[] {

	const rng = mulberry32( ( Math.imul( number + 1, 2654435761 ) >>> 0 ) ^ 0x51ab ), px = wide / across, py = tall / up, half = weight * Math.min( px, py ) / 2, bones = bonesOf( { x: 0, y: 0, w: across, h: up }, rng );
	const at = ( [ x, y ]: Point ): Point => [ ( x + 0.5 ) * px - wide / 2, ( y + 0.5 ) * py - tall / 2 ];
	return bones.map( ( bone ): Stroke => {

		const line = bone.map( at );
		if ( hand === 'chisel' ) return { ...look, line, straight: true, wide: half };
		// ( a brush and a cloud go round a corner: the line passes by it on the inside )
		const round: Point[] = [ line[ 0 ] ];
		for ( let k = 1; k + 1 < line.length; k ++ ) {

			const [ a, b, c ] = [ line[ k - 1 ], line[ k ], line[ k + 1 ] ], r = 0.62 * Math.min( px, py );
			const to = ( e: Point ): Point => { const d = Math.hypot( e[ 0 ] - b[ 0 ], e[ 1 ] - b[ 1 ] ) || 1, s = Math.min( 0.5, r / d ); return [ b[ 0 ] + ( e[ 0 ] - b[ 0 ] ) * s, b[ 1 ] + ( e[ 1 ] - b[ 1 ] ) * s ]; };
			round.push( to( a ), to( c ) );

		}
		round.push( line[ line.length - 1 ] );
		const long = round.length === 2, [ p, q ] = [ round[ 0 ], round[ round.length - 1 ] ], stray = ( k: number ): Point => [ ( rng() - 0.5 ) * k * px, ( rng() - 0.5 ) * k * py ];
		if ( long ) {

			const s = stray( hand === 'brush' ? 0.5 : 0.75 );
			round.splice( 1, 0, [ ( p[ 0 ] + q[ 0 ] ) / 2 + s[ 0 ], ( p[ 1 ] + q[ 1 ] ) / 2 + s[ 1 ] ] );

		}
		if ( hand === 'cloud' ) {

			// its ends curl back on themselves
			const e = round[ round.length - 1 ], d = round[ round.length - 2 ], a = Math.atan2( e[ 1 ] - d[ 1 ], e[ 0 ] - d[ 0 ] ), way = rng() < 0.5 ? 1 : - 1, r = 0.34 * Math.min( px, py );
			for ( const [ turn, far ] of [ [ 0.9, 1 ], [ 2.1, 1.1 ], [ 3.3, 0.7 ] ] as const ) round.push( [ e[ 0 ] + r * far * Math.cos( a + way * turn ) + r * 0.6 * Math.cos( a ), e[ 1 ] + r * far * Math.sin( a + way * turn ) + r * 0.6 * Math.sin( a ) ] );
			return { ...look, line: round, wide: round.map( ( _, k ) => half * ( k < 1 ? 0.75 : k > round.length - 3 ? 0.7 : 1 ) ) };

		}
		const press = round.map( ( _, k ) => half * ( k === 0 ? 1.25 : k === round.length - 1 ? 0.3 : 0.75 + 0.5 * rng() ) );
		return { ...look, line: round.map( ( v ): Point => { const s = stray( 0.12 ); return [ v[ 0 ] + s[ 0 ], v[ 1 ] + s[ 1 ] ]; } ), wide: press };

	} );

}

/** Signs one under another, as they are written on a board, a banner, a blade; `across`: side by side instead. */
export function writtenOut( numbers: readonly number[], n: Written, { every, across = false }: { every?: number; across?: boolean } = {} ): Stroke[] {

	const step = every ?? ( across ? 1.18 * n.size[ 0 ] : 1.14 * n.size[ 1 ] );
	return numbers.flatMap( ( number, k ) => { const off = ( ( numbers.length - 1 ) / 2 - k ) * step; return laid( signOf( number, n ), { at: across ? [ - off, 0 ] : [ 0, off ] } ); } );

}
