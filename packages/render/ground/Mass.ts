// A mass of rock, cut into blocks by its cracks and short of the blocks it has lost.
//
// Rock breaks where it is already parted: along the partings between its beds and along two sets of
// steep joints. Those cracks bound blocks, each block has finer cracks of its own, and so on down to
// chips. Weather works towards an even body, and a block falls once its middle stands too far out of
// that body. The rule is the same for every size, and it is why rock looks as it does: a large block's
// face stays whole, because the body lies outside the middles of the small blocks behind it, while its
// corner stands far out and comes off in steps, larger ones first, then smaller. Nothing is lost by
// chance alone. A block leaves by its bed, so it is held until the one outside it has gone, a smaller one
// until the whole face it is part of stands out by more than its depth, the smallest only from the edges and corners of
// that face, and one with rock on it by that rock's weight: else there would be holes in the middle of tops and faces,
// which rock does not have.
//
// Everything here is a function of a point, the numbers and the seed: a block's cracks come from its
// own key, whether it fell from its middle's place. Any window of the rock may therefore be grown
// alone, at any fineness, and fits the next one (Rock.ts).
//
// Coordinates are metres, y up. The cracks are planes in a space bent by slow noise (`warp`), so that
// no bed and no joint is flat over metres.
import { noise3 } from '../util/noise.ts';

export type Triple = readonly [ number, number, number ];

/** One size of blocks: how the blocks a size larger are cut, and which of the pieces are gone. */
export interface Cut {
	/** the blocks' mean size between the first joints, between the second, and across the beds, metres; 0
	 * where this cut leaves the parent whole. A first cut of [ 0, 0, bed ] makes beds without joints: each
	 * runs until the body's face passes its middle, so its edge follows the body's own lines */
	size: Triple;
	/** how uneven the cracks' spacing is, 0 to 1 */
	uneven: number;
	/** the chance that a crack of the row is missing, so that two blocks are one */
	joined: number;
	/** how far a block's own joints turn from its parent's, and how far they lean, radians */
	turn: number;
	lean: number;
	/** the blocks are ragged cells round scattered points, not bounded by parallel joints */
	ragged?: boolean;
	/** a crack ends at the one before it, so every bed and every row has its own; else it runs through */
	ends: boolean;
	/** how far out of the body a block's middle may stand before it falls, metres */
	proud: number;
	/** how that differs from one block to the next, and how it wanders over the rock: an amount and a
	 * length, metres */
	loose: number;
	wander: readonly [ number, number ];
	/** how wide its partings and its joints may stand open, metres */
	open: readonly [ number, number ];
	/** the largest blocks alone: how many blocks along its bed, towards the edge, may hold one in; 8 unless given. With 1
	 * a pair of blocks may be gone from the middle of a top, as where thin beds have split and washed out */
	held?: number;
	/** a block with rock still on it stays, pressed down by that: blocks come off from the top, so a face has steps and
	 * no slots */
	pressed?: boolean;
}

export interface MassNumbers {
	/** the beds' dip, and the azimuth they dip toward (from +x to +z), radians */
	dip: number;
	toward: number;
	/** the azimuths of the two joints' normals, radians; they stand square to the beds, or `plumb` however those dip */
	joints: readonly [ number, number ];
	plumb?: boolean;
	/** the bending of the cracks: each a wavelength, how far it moves the joints sideways, and the beds up and
	 * down, metres */
	warp: readonly Triple[];
	/** from the largest blocks to the chips; none for a stone that is one piece */
	cuts: readonly Cut[];
	/** nothing stands further out of the body than this, metres: 0 where the body itself is the stone's face */
	trim: number;
}

/** The body the rock is weathering back to: how far outside it a point lies, metres (below 0 inside). */
export type Body = ( x: number, y: number, z: number ) => number;

const FAR = 1e6;

const stir = ( h: number, k: number ): number => {

	h = Math.imul( h ^ k, 0x9E3779B1 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
	h ^= h >>> 13;
	return h | 0;

};

/** A number of [ 0, 1 ) from two integers. */
export const chance = ( h: number, k: number ): number => {

	h = stir( h, k );
	h = Math.imul( h ^ ( h >>> 16 ), 0xC2B2AE35 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;

};

export class Mass {

	readonly numbers: MassNumbers;
	readonly body: Body;
	readonly seed: number;

	// the blocks met so far, by number: 0 is the whole mass
	private readonly found = new Map<number, number>();
	private readonly keys: number[] = [];
	private readonly levels: number[] = [];
	private readonly parents: number[] = [];
	/** how a block's cracks lie: three rows, the first joints' normal, the second's, the beds' */
	private readonly frames: number[] = [];
	/** its bounds in its parent's frame: low and high along each row */
	readonly bounds: number[] = [];
	private readonly fates: number[] = [];
	private readonly middles: Float64Array[] = [];
	private readonly inverses: number[][] = [];
	private readonly shift: Triple;
	/** the largest pieces are beds without joints */
	readonly beds: boolean;
	/** after `child` for a ragged cut: how far the point lies from the crack to the next cell, metres, that
	 * crack's key, and the way across it along the parent's first two rows */
	readonly border = { away: FAR, key: 0, u: 0, v: 0 };

	constructor( numbers: MassNumbers, body: Body, seed: number ) {

		this.numbers = numbers;
		this.body = body;
		this.seed = seed;
		this.beds = numbers.cuts.length > 0 && ! ( numbers.cuts[ 0 ].size[ 0 ] > 0 );
		this.shift = [ chance( seed, 11 ) * 200, chance( seed, 12 ) * 200, chance( seed, 13 ) * 200 ];
		const { dip, toward, joints } = numbers, s = Math.sin( dip );
		const n: Triple = [ s * Math.cos( toward ), Math.cos( dip ), s * Math.sin( toward ) ];
		const frame: number[] = [];
		for ( const a of joints ) {

			const x = Math.cos( a ), z = Math.sin( a ), d = numbers.plumb ? 0 : x * n[ 0 ] + z * n[ 2 ];
			const v = [ x - d * n[ 0 ], - d * n[ 1 ], z - d * n[ 2 ] ], l = Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] );
			frame.push( v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l );

		}
		frame.push( n[ 0 ], n[ 1 ], n[ 2 ] );
		this.record( stir( seed, 0x51 ), - 1, - 1, frame, [ - FAR, FAR, - FAR, FAR, - FAR, FAR ] );

	}

	/** Where a point lies in the space the cracks are planes in. */
	bend( x: number, y: number, z: number, out: Float64Array ): void {

		const [ a, b, c ] = this.shift;
		let u = x, v = y, w = z;
		for ( const [ length, far, lift ] of this.numbers.warp ) {

			const f = 1 / length, X = x * f + a, Y = y * f + b, Z = z * f + c;
			u += far * noise3( X, Y, Z );
			v += lift * noise3( X + 31.7, Y + 7.3, Z - 11.9 );
			w += far * noise3( X - 19.1, Y + 53.9, Z + 27.4 );

		}
		out[ 0 ] = u;
		out[ 1 ] = v;
		out[ 2 ] = w;

	}

	/** A point's height across the beds as they lay before they were bent small: the layers a worn face cuts. */
	layer( x: number, y: number, z: number ): number {

		const f = this.frames, [ a, b, c ] = this.shift;
		let v = y;
		for ( const [ length, , lift ] of this.numbers.warp ) if ( length > 1 ) v += lift * noise3( x / length + a + 31.7, y / length + b + 7.3, z / length + c - 11.9 );
		return f[ 6 ] * x + f[ 7 ] * v + f[ 8 ] * z;

	}

	/** The way back, near enough for a point of a block's size. */
	private unbend( q: Float64Array, out: Float64Array ): void {

		out[ 0 ] = q[ 0 ];
		out[ 1 ] = q[ 1 ];
		out[ 2 ] = q[ 2 ];
		for ( let i = 0; i < 2; i ++ ) {

			this.bend( out[ 0 ], out[ 1 ], out[ 2 ], BENT );
			out[ 0 ] += q[ 0 ] - BENT[ 0 ];
			out[ 1 ] += q[ 1 ] - BENT[ 1 ];
			out[ 2 ] += q[ 2 ] - BENT[ 2 ];

		}

	}

	private record( key: number, level: number, parent: number, frame: number[], bounds: number[] ): number {

		const at = this.keys.length;
		this.keys.push( key );
		this.levels.push( level );
		this.parents.push( parent );
		this.frames.push( ...frame );
		this.bounds.push( ...bounds );
		this.fates.push( level < 0 ? 0 : - 1 );
		return at;

	}

	key( block: number ): number {

		return this.keys[ block ];

	}

	parent( block: number ): number {

		return this.parents[ block ];

	}

	/** The bent point's coordinates along a block's three rows. */
	along( block: number, q: Float64Array, out: Float64Array ): void {

		const f = this.frames, i = block * 9;
		out[ 0 ] = f[ i ] * q[ 0 ] + f[ i + 1 ] * q[ 1 ] + f[ i + 2 ] * q[ 2 ];
		out[ 1 ] = f[ i + 3 ] * q[ 0 ] + f[ i + 4 ] * q[ 1 ] + f[ i + 5 ] * q[ 2 ];
		out[ 2 ] = f[ i + 6 ] * q[ 0 ] + f[ i + 7 ] * q[ 1 ] + f[ i + 8 ] * q[ 2 ];

	}

	/** How square to the beds a direction stands: 1 along their normal, 0 in their plane. */
	upright( x: number, y: number, z: number ): number {

		const f = this.frames;
		return Math.abs( f[ 6 ] * x + f[ 7 ] * y + f[ 8 ] * z );

	}

	/** Whether coordinates along the parent's rows lie in this block: true for a block of parallel joints
	 * only, whose bounds are the block itself. */
	holds( block: number, u: Float64Array ): boolean {

		const b = this.bounds, i = block * 6;
		return u[ 0 ] >= b[ i ] && u[ 0 ] < b[ i + 1 ] && u[ 1 ] >= b[ i + 2 ] && u[ 1 ] < b[ i + 3 ] && u[ 2 ] >= b[ i + 4 ] && u[ 2 ] < b[ i + 5 ];

	}

	/** The block of the size `level` that holds the point `u` along `parent`'s rows. */
	child( level: number, parent: number, u: Float64Array ): number {

		const cut = this.numbers.cuts[ level ], [ su, sv, sw ] = cut.size, key = this.keys[ parent ], whole = ! ( su > 0 );
		// (the beds of all sizes lie parallel, so a parting knows how near it is to its parent's: none cuts off a thin rind)
		let cw = 0, w0 = this.bounds[ parent * 6 + 4 ], w1 = this.bounds[ parent * 6 + 5 ];
		if ( sw > 0 ) {

			cell( u[ 2 ] / sw, stir( key, 3 ), cut.uneven, cut.joined, w0 / sw, w1 / sw );
			cw = CELL[ 0 ];
			w0 = Math.max( w0, CELL[ 1 ] * sw );
			w1 = Math.min( w1, CELL[ 2 ] * sw );

		}
		const bed = cut.ends ? stir( stir( key, 5 ), cw ) : stir( key, 5 );
		let cu = 0, cv = 0, u0 = - FAR, u1 = FAR, v0 = - FAR, v1 = FAR;
		if ( cut.ragged && ! whole ) {

			scattered( u[ 0 ] / su, u[ 1 ] / sv, bed, cut.uneven, su, sv );
			this.border.away = CELL[ 4 ];
			this.border.key = CELL[ 5 ];
			this.border.u = CELL[ 6 ];
			this.border.v = CELL[ 7 ];
			cu = CELL[ 0 ];
			cv = CELL[ 1 ];
			u0 = ( CELL[ 2 ] - 0.5 ) * su;
			u1 = u0 + su;
			v0 = ( CELL[ 3 ] - 0.5 ) * sv;
			v1 = v0 + sv;

		} else {

			if ( su > 0 ) {

				cell( u[ 0 ] / su, bed, cut.uneven, cut.joined );
				cu = CELL[ 0 ];
				u0 = CELL[ 1 ] * su;
				u1 = CELL[ 2 ] * su;

			}
			if ( sv > 0 ) {

				cell( u[ 1 ] / sv, stir( bed, cut.ends ? 17 + cu : 17 ), cut.uneven, cut.joined );
				cv = CELL[ 0 ];
				v0 = CELL[ 1 ] * sv;
				v1 = CELL[ 2 ] * sv;

			}

		}
		const own = stir( stir( stir( key, cu + 7919 * level ), cv ), cw );
		// (a large rock has more blocks than 32 bits can tell apart: a second hash goes into the number it is filed under)
		const id = own * 2097152 + ( stir( stir( stir( key ^ 0x2C1B3C6D, cw ), cu ), cv ) >>> 11 ), known = this.found.get( id );
		if ( known !== undefined ) return known;
		const at = this.record( own, level, parent, this.turned( parent, level, own ), [ u0, u1, v0, v1, w0, w1 ] );
		this.found.set( id, at );
		return at;

	}

	/** A block's own rows: its parent's, turned and leant by the next cut's numbers. */
	private turned( parent: number, level: number, key: number ): number[] {

		const f = this.frames.slice( parent * 9, parent * 9 + 9 ), next = this.numbers.cuts[ level + 1 ];
		if ( ! next || ( next.turn === 0 && next.lean === 0 ) ) return f;
		const n = f.slice( 6, 9 ), out: number[] = [];
		for ( let k = 0; k < 2; k ++ ) {

			// (the two sets turn together: turned each its own way they would come to run side by side somewhere, and cut long slivers)
			const a = ( chance( key, 21 ) * 2 - 1 ) * next.turn + k * ( chance( key, 22 ) * 2 - 1 ) * Math.min( next.turn, 0.25 ), l = ( chance( key, 23 + k ) * 2 - 1 ) * next.lean;
			const x = f[ k * 3 ], y = f[ k * 3 + 1 ], z = f[ k * 3 + 2 ], c = Math.cos( a ), s = Math.sin( a );
			const r = [ x * c + ( n[ 1 ] * z - n[ 2 ] * y ) * s + n[ 0 ] * l, y * c + ( n[ 2 ] * x - n[ 0 ] * z ) * s + n[ 1 ] * l, z * c + ( n[ 0 ] * y - n[ 1 ] * x ) * s + n[ 2 ] * l ];
			const d = Math.hypot( r[ 0 ], r[ 1 ], r[ 2 ] );
			out.push( r[ 0 ] / d, r[ 1 ] / d, r[ 2 ] / d );

		}
		out.push( n[ 0 ], n[ 1 ], n[ 2 ] );
		return out;

	}

	/** Whether this block has fallen. */
	lost( block: number ): boolean {

		const fate = this.fates[ block ];
		if ( fate >= 0 ) return fate === 1;
		const gone = this.decide( block );
		this.fates[ block ] = gone ? 1 : 0;
		return gone;

	}

	/** A block's low and high along its parent's rows; where its cut leaves the parent whole, the parent's. */
	private extent( block: number, lo: Float64Array, hi: Float64Array ): void {

		const cut = this.numbers.cuts[ this.levels[ block ] ], b = this.bounds, i = block * 6, p = this.parents[ block ] * 6;
		for ( let k = 0; k < 3; k ++ ) {

			const own = k === 2 || cut.size[ k ] > 0 ? i : b[ p + k * 2 ] > - FAR ? p : - 1;
			lo[ k ] = own < 0 ? 0 : b[ own + k * 2 ];
			hi[ k ] = own < 0 ? 0 : b[ own + k * 2 + 1 ];

		}

	}

	/** The middle of a block. */
	private middle( block: number ): Float64Array {

		const known = this.middles[ block ];
		if ( known ) return known;
		const lo = new Float64Array( 3 ), hi = new Float64Array( 3 ), q = new Float64Array( 3 ), out = new Float64Array( 3 );
		this.extent( block, lo, hi );
		this.moved( this.parents[ block ], ORIGIN, ( lo[ 0 ] + hi[ 0 ] ) / 2, ( lo[ 1 ] + hi[ 1 ] ) / 2, ( lo[ 2 ] + hi[ 2 ] ) / 2, q );
		this.unbend( q, out );
		this.middles[ block ] = out;
		return out;

	}

	/** The place by which one of the largest blocks is judged: its middle; but of a column, taller than it is wide, that comes
	 * out at the body's top, a place near its foot. The foot stays and the head breaks off into the smaller blocks, else a low
	 * rock would lose half a column of its height, or all but one block that is left standing on the edge. */
	private seat( block: number ): Float64Array {

		const c = this.middle( block ), [ su, sv, sw ] = this.numbers.cuts[ 0 ].size, wide = Math.max( su, sv );
		if ( ! ( su > 0 ) || sw <= wide ) return c;
		const [ x, y, z ] = c, f = this.frames, e = 0.05 * wide, out = this.body( x, y, z ), gx = this.body( x + e, y, z ) - out, gy = this.body( x, y + e, z ) - out, gz = this.body( x, y, z + e ) - out;
		if ( f[ 6 ] * gx + f[ 7 ] * gy + f[ 8 ] * gz < 0.6 * Math.hypot( gx, gy, gz ) ) return c;
		const down = Math.max( 0, this.bounds[ block * 6 + 5 ] - this.bounds[ block * 6 + 4 ] - wide ) / 2;
		return new Float64Array( [ x - f[ 6 ] * down, y - f[ 7 ] * down, z - f[ 8 ] * down ] );

	}

	private decide( block: number ): boolean {

		const level = this.levels[ block ], cut = this.numbers.cuts[ level ];
		if ( level === 0 && this.beds ) return false;
		const c = level === 0 ? this.seat( block ) : this.middle( block ), over = this.stands( block, cut, c[ 0 ], c[ 1 ], c[ 2 ] );
		return over > 0 && ( level === 0 ? this.open( block, cut, c, cut.held ?? 8 ) : level === 1 ? this.free( block, cut, c, over ) : this.edge( block ) ) && ! ( cut.pressed && this.under( block ) );

	}

	/** Whether rock of a block's own size or larger rests on it: whether there is any just above its middle, across the beds. */
	private under( block: number ): boolean {

		// (found in the bent space, where the beds are flat: so each look goes strictly upwards, and ends)
		const lo = new Float64Array( 3 ), hi = new Float64Array( 3 ), q = new Float64Array( 3 ), at = new Float64Array( 3 ), border = { ...this.border };
		this.extent( block, lo, hi );
		this.moved( this.parents[ block ], ORIGIN, ( lo[ 0 ] + hi[ 0 ] ) / 2, ( lo[ 1 ] + hi[ 1 ] ) / 2, hi[ 2 ] + 0.06 * ( hi[ 2 ] - lo[ 2 ] ), q );
		this.unbend( q, at );
		const rests = this.body( at[ 0 ], at[ 1 ], at[ 2 ] ) <= this.numbers.trim && this.held( q, this.levels[ block ] + 1 );
		Object.assign( this.border, border );
		return rests;

	}

	/** Whether nothing holds one of the largest blocks in on the side it would leave by, along its bed and out of the body:
	 * there is air there, or the next block has fallen too. So a bed is lost from its edge inwards and no block falls out of
	 * the middle of a top. It looks `steps` blocks far. */
	private open( block: number, cut: Cut, c: Float64Array, steps: number ): boolean {

		const [ x, y, z ] = c, [ su, sv ] = cut.size, e = 0.05 * Math.max( su, sv ), out = this.body( x, y, z ), f = this.frames;
		const gx = ( this.body( x + e, y, z ) - out ) / e, gy = ( this.body( x, y + e, z ) - out ) / e, gz = ( this.body( x, y, z + e ) - out ) / e;
		const a = f[ 0 ] * gx + f[ 1 ] * gy + f[ 2 ] * gz, b = f[ 3 ] * gx + f[ 4 ] * gy + f[ 5 ] * gz, l = Math.hypot( a, b );
		if ( l < 0.05 ) return false;
		const q = new Float64Array( 3 ), u = new Float64Array( 3 ), p = new Float64Array( 3 ), border = { ...this.border };
		this.bend( x, y, z, q );
		this.along( 0, q, u );
		let next = block;
		for ( let k = 1; k < 4 && next === block; k ++ ) {

			const far = 0.8 * k * Math.hypot( a * su, b * sv ) / l;
			this.moved( 0, q, a / l * far, b / l * far, 0, p );
			const by = new Float64Array( 3 );
			this.unbend( p, by );
			if ( this.body( by[ 0 ], by[ 1 ], by[ 2 ] ) > this.numbers.trim ) {

				Object.assign( this.border, border );
				return true;

			}
			next = this.child( 0, 0, new Float64Array( [ u[ 0 ] + a / l * far, u[ 1 ] + b / l * far, u[ 2 ] ] ) );

		}
		Object.assign( this.border, border );
		if ( next === block || steps === 0 ) return false;
		const d = this.seat( next );
		return this.stands( next, cut, d[ 0 ], d[ 1 ], d[ 2 ] ) > 0 && this.open( next, cut, d, steps - 1 );

	}

	/** Whether a block that stands `over` too far out can fall: how far out its parent's face is before it, not where its own
	 * middle happens to lie, so that the blocks of one face go or stay together. */
	private free( block: number, cut: Cut, c: Float64Array, over: number ): boolean {

		const [ x, y, z ] = c, e = 0.05 * Math.max( ...cut.size ), out = this.body( x, y, z );
		let gx = this.body( x + e, y, z ) - out, gy = this.body( x, y + e, z ) - out, gz = this.body( x, y, z + e ) - out;
		const l = Math.hypot( gx, gy, gz ) || 1, b = this.bounds, parent = this.parents[ block ], over2 = this.parents[ parent ], q = new Float64Array( 3 ), u = new Float64Array( 3 );
		gx /= l;
		gy /= l;
		gz /= l;
		this.bend( x, y, z, q );
		this.along( over2, q, u );
		const way = ( at: number, k: number ): number => this.frames[ at * 9 + k * 3 ] * gx + this.frames[ at * 9 + k * 3 + 1 ] * gy + this.frames[ at * 9 + k * 3 + 2 ] * gz;
		let far = Infinity, deep = 0;
		for ( let k = 0; k < 3; k ++ ) {

			deep += Math.abs( way( parent, k ) ) * cut.size[ k ];
			const d = way( over2, k ), whole = k < 2 && ! ( this.numbers.cuts[ this.levels[ parent ] ].size[ k ] > 0 ), i = ( whole ? over2 : parent ) * 6 + k * 2;
			if ( Math.abs( d ) > 0.02 ) far = Math.min( far, Math.max( 0, ( b[ d > 0 ? i + 1 : i ] - u[ k ] ) / d ) );

		}
		const face = Math.min( this.numbers.trim, out + far );
		return face - ( out - over ) > Math.min( 0.8 * deep, 0.5 * this.numbers.trim );

	}

	/** Whether a block lies on an edge or a corner of the larger ones and not in the middle of a face of theirs, however that
	 * face runs across its own cracks: what is free round it does not all lie to one side. */
	private edge( block: number ): boolean {

		const lo = new Float64Array( 3 ), hi = new Float64Array( 3 ), q = new Float64Array( 3 ), at = new Float64Array( 3 ), border = { ...this.border };
		this.extent( block, lo, hi );
		/** what of the 27 places round a middle, `far` of the block's size away from it, is rock of the larger blocks, or is not */
		const round = ( [ a, b, c ]: Triple, far: number, rock: boolean ): Triple[] => {

			const found: Triple[] = [];
			for ( let i = - 1; i < 2; i ++ ) for ( let j = - 1; j < 2; j ++ ) for ( let k = - 1; k < 2; k ++ ) {

				const p: Triple = [ a + i * far, b + j * far, c + k * far ];
				this.moved( this.parents[ block ], ORIGIN, lo[ 0 ] + p[ 0 ] * ( hi[ 0 ] - lo[ 0 ] ), lo[ 1 ] + p[ 1 ] * ( hi[ 1 ] - lo[ 1 ] ), lo[ 2 ] + p[ 2 ] * ( hi[ 2 ] - lo[ 2 ] ), q );
				this.unbend( q, at );
				if ( rock === ( this.body( at[ 0 ], at[ 1 ], at[ 2 ] ) <= this.numbers.trim && this.held( q, this.levels[ block ] ) ) ) found.push( rock ? p : [ i, j, k ] );

			}
			return found;

		};
		const sum = ( of: Triple[] ): Triple => of.reduce<Triple>( ( [ a, b, c ], [ i, j, k ] ) => [ a + i, b + j, c + k ], [ 0, 0, 0 ] );
		// (seen from the middle of what of it is rock: its own may lie before the face, in the air)
		const own = round( [ 0.5, 0.5, 0.5 ], 0.35, true ), middle = sum( own ).map( ( v ) => v / own.length ) as unknown as Triple, free = own.length ? round( middle, 0.8, false ) : [], [ a, b, c ] = sum( free );
		Object.assign( this.border, border );
		return free.some( ( [ i, j, k ] ) => i * a + j * b + k * c <= 0 );

	}

	/** How much too far out of the body a block stands whose middle is at the point, metres. */
	private stands( block: number, cut: Cut, x: number, y: number, z: number ): number {

		const out = this.body( x, y, z ), [ far, length ] = cut.wander, most = far + cut.loose, s = this.shift;
		if ( out < cut.proud - most || out > cut.proud + most ) return out - cut.proud;
		const k = this.levels[ block ] * 17.3;
		return out - cut.proud + far * 1.4 * noise3( x / length + s[ 1 ], y / length + s[ 2 ] + k, z / length + s[ 0 ] ) + cut.loose * ( chance( this.keys[ block ], 41 ) * 2 - 1 );

	}

	/** How far beyond the end of a bed without joints the point ( x, y, z ) lies, `w` across the beds, metres. */
	ended( block: number, w: number, x: number, y: number, z: number ): number {

		const f = this.frames, d = ( this.bounds[ block * 6 + 4 ] + this.bounds[ block * 6 + 5 ] ) / 2 - w;
		return this.stands( block, this.numbers.cuts[ 0 ], x + f[ 6 ] * d, y + f[ 7 ] * d, z + f[ 8 ] * d );

	}

	/** How far inside the body all blocks from the size `level` down are sure to stand, metres. */
	sure( level: number ): number {

		let d = 0;
		for ( const c of this.numbers.cuts.slice( level ) ) d = Math.max( d, c.wander[ 0 ] + c.loose - c.proud + 0.8 * Math.hypot( ...c.size ) );
		return d;

	}

	/** Whether there is rock at a point, by the `levels` largest sizes of blocks. */
	solid( x: number, y: number, z: number, levels = this.numbers.cuts.length ): boolean {

		if ( this.body( x, y, z ) > this.numbers.trim ) return false;
		if ( levels === 0 ) return true;
		const q = new Float64Array( 3 );
		this.bend( x, y, z, q );
		return this.held( q, levels );

	}

	/** Whether the blocks that hold a bent point stand, the `levels` largest sizes of them. */
	held( q: Float64Array, levels: number ): boolean {

		const u = new Float64Array( 3 );
		for ( let l = 0, block = 0; l < levels; l ++ ) {

			this.along( block, q, u );
			block = this.child( l, block, u );
			if ( this.lost( block ) || ( l === 0 && this.beds && this.endedAt( block, q, u[ 2 ] ) ) ) return false;

		}
		return true;

	}

	/** The bent point moved by `a`, `b` and `c` along a block's three rows. */
	moved( block: number, q: Float64Array, a: number, b: number, c: number, out: Float64Array ): Float64Array {

		const m = this.inverses[ block ] ??= invert( this.frames, block * 9 );
		out[ 0 ] = q[ 0 ] + m[ 0 ] * a + m[ 1 ] * b + m[ 2 ] * c;
		out[ 1 ] = q[ 1 ] + m[ 3 ] * a + m[ 4 ] * b + m[ 5 ] * c;
		out[ 2 ] = q[ 2 ] + m[ 6 ] * a + m[ 7 ] * b + m[ 8 ] * c;
		return out;

	}

	private endedAt( block: number, q: Float64Array, w: number ): boolean {

		const p = new Float64Array( 3 );
		this.unbend( q, p );
		return this.ended( block, w, p[ 0 ], p[ 1 ], p[ 2 ] ) > 0;

	}

}

const ORIGIN = new Float64Array( 3 ), BENT = new Float64Array( 3 ), CELL = new Float64Array( 8 );

/** The cell of an uneven row of cracks that holds `u`, in units of the mean spacing: its number, its
 * lower and its upper crack. The row lies between `low` and `high`, and no crack runs close to those. */
function cell( u: number, key: number, uneven: number, joined: number, low = - Infinity, high = Infinity ): void {

	const crack = ( i: number ): number => i + uneven * ( chance( key, i ) - 0.5 );
	const missing = ( i: number ): boolean => {

		if ( chance( key, i ^ 0x5A5A ) < joined ) return true;
		const c = crack( i );
		return ( c < low + 0.35 && c > low ) || ( c > high - 0.35 && c < high );

	};
	let i = Math.floor( u );
	if ( u < crack( i ) ) i --;
	else if ( u >= crack( i + 1 ) ) i ++;
	let j = i + 1;
	while ( missing( i ) ) i --;
	while ( missing( j ) ) j ++;
	CELL[ 0 ] = i;
	CELL[ 1 ] = crack( i );
	CELL[ 2 ] = crack( j );

}

/** The nearest of scattered points, one to a square: its square and its place; then how far the border to the
 * next one's cell is, metres ( `su` and `sv`: a square's sides ), and a key both sides of it share. */
function scattered( u: number, v: number, key: number, uneven: number, su: number, sv: number ): void {

	const i = Math.floor( u ), j = Math.floor( v );
	let best = Infinity, next = Infinity, nx = 0, ny = 0, ni = 0, nj = 0;
	for ( let a = i - 1; a <= i + 1; a ++ ) for ( let b = j - 1; b <= j + 1; b ++ ) {

		const h = stir( key, a * 7919 + b ), x = a + 0.5 + uneven * ( chance( h, 1 ) - 0.5 ), y = b + 0.5 + uneven * ( chance( h, 2 ) - 0.5 );
		const d = ( x - u ) * ( x - u ) + ( y - v ) * ( y - v );
		if ( d < best ) {

			next = best;
			nx = CELL[ 2 ];
			ny = CELL[ 3 ];
			ni = CELL[ 0 ];
			nj = CELL[ 1 ];
			best = d;
			CELL[ 0 ] = a;
			CELL[ 1 ] = b;
			CELL[ 2 ] = x;
			CELL[ 3 ] = y;

		} else if ( d < next ) {

			next = d;
			nx = x;
			ny = y;
			ni = a;
			nj = b;

		}

	}
	const dx = ( nx - CELL[ 2 ] ) / su, dy = ( ny - CELL[ 3 ] ) / sv, l = Math.hypot( dx, dy );
	CELL[ 4 ] = ( next - best ) / 2 / l;
	CELL[ 6 ] = dx / l;
	CELL[ 7 ] = dy / l;
	CELL[ 5 ] = stir( stir( key, ( CELL[ 0 ] + ni ) * 7919 + CELL[ 1 ] + nj ), ( CELL[ 0 ] * ni ) ^ ( CELL[ 1 ] * nj ) );

}

function invert( f: readonly number[], i: number ): number[] {

	const a = f[ i ], b = f[ i + 1 ], c = f[ i + 2 ], d = f[ i + 3 ], e = f[ i + 4 ], g = f[ i + 5 ], h = f[ i + 6 ], k = f[ i + 7 ], l = f[ i + 8 ];
	const A = e * l - g * k, B = g * h - d * l, C = d * k - e * h, t = 1 / ( a * A + b * B + c * C );
	return [ A * t, ( c * k - b * l ) * t, ( b * g - c * e ) * t, B * t, ( a * l - c * h ) * t, ( c * d - a * g ) * t, C * t, ( b * h - a * k ) * t, ( a * e - b * d ) * t ];

}
