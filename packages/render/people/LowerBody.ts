import type { PersonFile } from './PeopleFile.ts';

// The hips and the legs, as what hangs over them feels them.
//
// Cloth slides over a belly, a thigh and a knee, so it is not enough that it keeps off the skin it was made
// over. A person's file holds a sheet for the belly, the loins, each thigh and each shin: how far the skin
// stands from the line between two joints, at each height and in each direction, as the person stands. A
// sheet turns with one bone. Where the body bends, at the waist, the hips and the knees, it ends round, as
// far from the joint as it is from the line there: between a thigh's and a shin's lies the front of a bent
// knee. What comes nearer than that is put out, to the side it was made over, so that cloth drawn into a leg
// does not come out behind it: first the knots by which cloth falls (Hanging.ts), and then, for what lies
// between them, each of the cloth's points (person.wgsl `offBody`).
//
// Between the legs there is no way out of one but into the other, so a thigh's sheet reaches no further
// than the middle, and counts from where it stands free of the other.

/** each part's bone, and the joints its line goes between, downward. A thigh has the last word over the trunk:
 * where the two fold, cloth lies on the lap */
export const PARTS = [
	[ 'spine', 'chest', 'spine' ], [ 'hips', 'spine', 'hips' ], [ 'leftUpperLeg', 'leftUpperLeg', 'leftLowerLeg' ], [ 'leftLowerLeg', 'leftLowerLeg', 'leftFoot' ],
	[ 'rightUpperLeg', 'rightUpperLeg', 'rightLowerLeg' ], [ 'rightLowerLeg', 'rightLowerLeg', 'rightFoot' ],
] as const;
/** a sheet's heights and directions, what its full byte stands for (m), and how far it goes on beyond both
 * joints (of the way between them) */
export const HIGH = 24, ROUND = 32, REACH = 0.25, OVER = 0.1;
/** the shins' lines begin round at the knee, the others end round */
export const SHIN = PARTS.map( ( [ bone ] ) => bone.endsWith( 'LowerLeg' ) );
/** where on a sheet (0 to 1, down it) that joint is */
export const JOINT = SHIN.map( ( shin ) => ( shin ? OVER : 1 + OVER ) / ( 1 + 2 * OVER ) );
/** the thighs, below whose beginnings nothing but the legs' sheets is there */
export const THIGHS = PARTS.flatMap( ( [ bone ], p ) => bone.endsWith( 'UpperLeg' ) ? [ p ] : [] );
/** over how much of a sheet it comes to count from its upper end on, and over how much of a shin's it ceases to */
export const COMES = 0.1, CEASES = 0.1;
/** how far past a line a place still belongs to the side it was made over (m) */
export const SIDE = 0.03;
/** how many numbers say where a place lies to one part */
const ROW = 12;

/** how broad a person's sheets are in a texture, side by side, each with its first and its last column once more at the other end, for it goes round */
export const SHEET = ROUND + 2, SHEETS = SHEET * PARTS.length;

/** Lays a person's sheets into a texture of everybody's, one person under the other. */
export function layBelow( person: PersonFile, to: Uint8Array, slot: number ): void {

	const from = person.array( 'below', 'uint8' );
	for ( let p = 0; p < PARTS.length; p ++ ) for ( let j = 0; j < HIGH; j ++ ) for ( let i = 0; i < SHEET; i ++ ) to[ ( slot * HIGH + j ) * SHEETS + p * SHEET + i ] = from[ ( p * HIGH + j ) * ROUND + ( i + ROUND - 1 ) % ROUND ];

}

export class LowerBody {

	/** from where on (0 to 1, down the sheet) each counts; a shin counts from the knee on */
	readonly begins: number[];
	private readonly sheets: Uint8Array;
	/** how far the skin stands from each line at most (m) */
	private readonly most: number[];
	private readonly bones: number[];
	private readonly ends: { x: number; y: number; z: number; dx: number; dy: number; dz: number }[];

	/** `names`: the joints', in the order of the file's `joints`. */
	constructor( person: PersonFile, names: string[] ) {

		const at = person.array( 'joints', 'float32' );
		this.sheets = person.array( 'below', 'uint8' );
		this.bones = PARTS.map( ( [ bone ] ) => names.indexOf( bone ) );
		this.ends = PARTS.map( ( [ , from, to ] ) => {

			const a = names.indexOf( from ) * 3, b = names.indexOf( to ) * 3;
			return { x: at[ a ], y: at[ a + 1 ], z: at[ a + 2 ], dx: at[ b ] - at[ a ], dy: at[ a + 1 ] - at[ b + 1 ], dz: at[ b + 2 ] - at[ a + 2 ] };

		} );
		this.begins = person.numbers.hangs!.begins;
		this.most = PARTS.map( ( _, p ) => this.sheets.subarray( p * HIGH * ROUND, ( p + 1 ) * HIGH * ROUND ).reduce( ( a, b ) => Math.max( a, b ), 0 ) * REACH / 255 );

	}

	/** Writes where places lie to the parts as the bones (rows from the `at`-th number on) have them now: for each
	 * three rows, that give of a place in the person's space how far it is off the line along x, how far down
	 * the sheet, and how far off along z. */
	lay( bones: Float32Array, at: number, out: Float32Array | Float64Array, to: number ): void {

		this.ends.forEach( ( { x, y, z, dx, dy, dz }, p ) => {

			const m = at + this.bones[ p ] * ROW, o = to + p * ROW, down = - 1 / ( dy * ( 1 + 2 * OVER ) ), all = 1 + 2 * OVER;
			const back = ( c: number ): number => bones[ m + c ] * bones[ m + 3 ] + bones[ m + 4 + c ] * bones[ m + 7 ] + bones[ m + 8 + c ] * bones[ m + 11 ];
			for ( let r = 0; r < 3; r ++ ) out[ o + 4 + r ] = bones[ m + r * 4 + 1 ] * down;
			out[ o + 7 ] = - ( back( 1 ) + y ) * down + OVER / all;
			// (the line leans: how far down a place lies says where the line is there)
			for ( let r = 0; r < 4; r ++ ) {

				const v = out[ o + 4 + r ] * all - ( r === 3 ? OVER : 0 );
				out[ o + r ] = ( r === 3 ? - back( 0 ) - x : bones[ m + r * 4 ] ) - dx * v;
				out[ o + 8 + r ] = ( r === 3 ? - back( 2 ) - z : bones[ m + r * 4 + 2 ] ) - dz * v;

			}

		} );

	}

	/** Puts a place out of the body. `maps`: what `lay` wrote; `low`: how far over each sheet it has to stay (m; less
	 * than nothing: it may lie so deep in it), from the `k`-th on; `side`: the way out of the cloth as the person
	 * stands, from the `i`-th on. */
	put( place: Float64Array, maps: Float64Array, low: ArrayLike<number>, k: number, side: ArrayLike<number>, i: number ): void {

		for ( let p = 0; p < PARTS.length; p ++ ) {

			const { v, on, r } = this.lies( place, 0, maps, p ), o = p * ROW;
			if ( r > this.most[ p ] + low[ k + p ] ) continue;
			this.toward( side, i );
			// (from there on straight to where the skin is on that side, taken as round)
			const out = Math.max( this.stands( p, _way[ 0 ], _way[ 2 ], on ) + low[ k + p ], 0 ), along = _off[ 0 ] * _way[ 0 ] + _off[ 1 ] * _way[ 1 ] + _off[ 2 ] * _way[ 2 ];
			const lack = r < out ? ( Math.sqrt( along * along + out * out - r * r ) - along ) * this.counts( p, v ) : 0;
			if ( lack > 0 ) for ( let c = 0; c < 3; c ++ ) place[ c ] += ( maps[ o + c ] * _way[ 0 ] + maps[ o + 4 + c ] * _way[ 1 ] * _off[ 3 ] + maps[ o + 8 + c ] * _way[ 2 ] ) * lack;

		}

	}

	/** Whether a place lies so far down that the legs' sheets alone say where the body is (0 to 1). */
	below( place: ArrayLike<number>, i: number, maps: Float64Array ): number {

		return Math.min( ...THIGHS.map( ( p ) => this.counts( p, this.lies( place, i, maps, p ).v ) ) );

	}

	/** Lowers what `low` holds from its `k`-th number on to how far over each sheet a place lies (m), where that is less.
	 * `side`: as for `put`. */
	over( place: ArrayLike<number>, i: number, maps: Float64Array, low: Float64Array, k: number, side: ArrayLike<number>, j: number ): void {

		for ( let p = 0; p < PARTS.length; p ++ ) {

			const { v, on, r } = this.lies( place, i, maps, p );
			this.toward( side, j );
			if ( this.counts( p, v ) > 0 ) low[ k + p ] = Math.min( low[ k + p ], r - this.stands( p, _way[ 0 ], _way[ 2 ], on ) );

		}

	}

	/** How far down a sheet a place lies, where the line is nearest, and how far that is (m); to `_off` the way from
	 * there along x, down (past the joint) and along z (m), and what makes a metre of `lay`'s row for down. */
	private lies( place: ArrayLike<number>, i: number, maps: Float64Array, p: number ): { v: number; on: number; r: number } {

		const o = p * ROW, x = place[ i ], y = place[ i + 1 ], z = place[ i + 2 ], dx = maps[ o + 4 ], dy = maps[ o + 5 ], dz = maps[ o + 6 ];
		const v = dx * x + dy * y + dz * z + maps[ o + 7 ], on = SHIN[ p ] ? Math.max( v, JOINT[ p ] ) : Math.min( v, JOINT[ p ] ), long = 1 / Math.sqrt( dx * dx + dy * dy + dz * dz ), down = ( v - on ) * long;
		const a = _off[ 0 ] = maps[ o ] * x + maps[ o + 1 ] * y + maps[ o + 2 ] * z + maps[ o + 3 ], b = _off[ 2 ] = maps[ o + 8 ] * x + maps[ o + 9 ] * y + maps[ o + 10 ] * z + maps[ o + 11 ];
		_off[ 1 ] = down;
		_off[ 3 ] = long;
		return { v, on, r: Math.sqrt( a * a + b * b + down * down ) };

	}

	/** To `_way` the way out for what `_off` is off a line: straight from there, and past it by a little that of `side`. */
	private toward( side: ArrayLike<number>, i: number ): void {

		const a = _off[ 0 ] + side[ i ] * SIDE, down = _off[ 1 ] - ( _off[ 1 ] === 0 ? 0 : side[ i + 1 ] * SIDE ), b = _off[ 2 ] + side[ i + 2 ] * SIDE, one = 1 / Math.max( Math.sqrt( a * a + down * down + b * b ), 1e-4 );
		_way[ 0 ] = a * one;
		_way[ 1 ] = down * one;
		_way[ 2 ] = b * one;

	}

	/** how much a sheet counts so far down it */
	private counts( p: number, v: number ): number {

		return SHIN[ p ] ? 1 - smooth( ( v - 1 + CEASES ) / CEASES ) : smooth( ( v - this.begins[ p ] ) / COMES );

	}

	/** how far the skin stands from the line (m) toward (a, b), so far down it: the sheet, read between its numbers */
	private stands( p: number, a: number, b: number, on: number ): number {

		const x = ( Math.atan2( a, b ) / 2 / Math.PI + 1 ) * ROUND - 0.5, y = Math.min( Math.max( on * HIGH - 0.5, 0 ), HIGH - 1.001 ), i = Math.floor( x ), j = Math.floor( y ), f = x - i, g = y - j, row = ( p * HIGH + j ) * ROUND, one = i % ROUND, two = ( i + 1 ) % ROUND, s = this.sheets;
		return ( ( s[ row + one ] * ( 1 - f ) + s[ row + two ] * f ) * ( 1 - g ) + ( s[ row + ROUND + one ] * ( 1 - f ) + s[ row + ROUND + two ] * f ) * g ) * REACH / 255;

	}

}

const _off = new Float64Array( 4 ), _way = new Float64Array( 3 );

function smooth( t: number ): number {

	const x = Math.min( Math.max( t, 0 ), 1 );
	return x * x * ( 3 - 2 * x );

}
