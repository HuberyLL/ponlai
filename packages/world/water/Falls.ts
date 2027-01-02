// The falls of a world: where a river goes over a cliff its water leaves the rock and falls, as far out as it leaps, until it meets rock again.
//
// They are worked out once from the rivers' pieces ( Rivers.ts ): a drop of water is let go at each lip and followed to the foot, and the curtain
// is laid along its way ( falls.wgsl ). At the foot stands the mist that the falling water stirs up ( air/fog.wgsl ).
import { BUFFER, type GpuBuffer, type Kit } from '../../render/detail/index.ts';
import type { Vec } from '../maths.ts';
import { Balls, Roomy } from './Balls.ts';
import { NUMBERS } from './Rivers.ts';

/** what is steeper falls, rise over run; what falls less far stays part of the river, metres; a ledge that is longer ends a fall, metres */
const STEEP = 0.9, LEAST = 1.4, LEDGE = 14;
/** how fast water runs over a lip ( falls.wgsl ), and how fast it falls at most, in drops, metres a second; what each step in the working out is, seconds */
const LEAPS = 2, FASTEST = 34, STEP = 0.04, G = 9.81;
/** a row is laid every so great a part of a fall's height, but none closer or farther apart than this, metres */
const PART = 0.05, ROWS = [ 0.45, 7 ];
/** a drop that has met the rock keeps so much of how fast it was */
const KEEPS = 0.45;
/** how many clouds of mist are told of at once, and from how far off, metres */
export const MISTS = 12;
const SEEN = 9000;
/** a thread of water that looks less wide than so many pixels is not drawn */
const THREAD = 0.6;
const ROW = 8;

interface Cloud { at: Vec; wide: number; thick: number }

export class Falls {

	readonly rows: GpuBuffer;
	/** those of its stretches that are seen */
	readonly stretches: GpuBuffer;
	/** the clouds near by: where, how wide; and how thick in the middle, a metre */
	readonly mists: GpuBuffer;
	/** which of the rivers' pieces fall: they have no face of their own */
	readonly dropped: ReadonlySet<number>;
	private readonly kit: Kit;
	private readonly balls: Balls;
	/** which stretch each of them holds */
	private readonly holds: Uint32Array;
	private readonly list: Uint32Array<ArrayBuffer>;
	private readonly clouds: Cloud[] = [];
	private readonly room = new Roomy();
	/** how many stretches were found last, and the clouds that are near enough */
	private many = 0;
	private near: Cloud[] = [];

	/** `told`: the rivers' pieces, `after`: which comes after each, or - 1; `stiffAt`: how sluggish the liquid at a place is, for what is so stirs up no mist. */
	constructor( kit: Kit, told: Float32Array, after: ArrayLike<number>, private readonly stiffAt: ( x: number, z: number ) => number ) {

		this.kit = kit;
		const rows: number[] = [], balls: number[] = [], holds: number[] = [], dropped = new Set<number>(), count = told.length / NUMBERS, steep = ( k: number ): boolean => told[ k * NUMBERS + 16 ] > STEEP, led = new Uint8Array( count );
		for ( let k = 0; k < count; k ++ ) if ( steep( k ) && after[ k ] >= 0 && steep( after[ k ] ) ) led[ after[ k ] ] = 1;
		for ( let first = 0; first < count; first ++ ) {

			if ( ! steep( first ) || led[ first ] || dropped.has( first ) ) continue;
			// all that follows, down to where it runs level for a while
			const run = [ first ];
			let level = 0, steeps = 1;
			for ( let k = after[ first ]; k >= 0 && ! dropped.has( k ) && level < LEDGE; k = after[ k ] ) {

				run.push( k );
				if ( steep( k ) ) { level = 0; steeps = run.length; } else level += Math.hypot( told[ k * NUMBERS + 8 ] - told[ k * NUMBERS ], told[ k * NUMBERS + 10 ] - told[ k * NUMBERS + 2 ] );

			}
			const tail = run.splice( steeps ), high = told[ first * NUMBERS + 1 ] - told[ run[ run.length - 1 ] * NUMBERS + 9 ];
			if ( high < LEAST ) continue;
			for ( const k of run ) dropped.add( k );
			this.follow( told, run, tail, high, rows, balls, holds );

		}
		this.dropped = dropped;
		this.balls = new Balls( Float32Array.from( balls ) );
		this.holds = Uint32Array.from( holds );
		this.list = new Uint32Array( Math.max( 1, holds.length ) );
		this.rows = kit.filled( 'falls', Float32Array.from( rows.length ? rows : new Array<number>( 2 * ROW ).fill( 0 ) ) );
		this.stretches = kit.buffer( 'falls seen', this.list.byteLength );
		this.mists = kit.buffer( 'mist of falls', ( 1 + 2 * MISTS ) * 16, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	/** Lets a drop go at the lip and lays a row wherever it has come a good way on. */
	private follow( told: Float32Array, run: readonly number[], tail: readonly number[], high: number, rows: number[], balls: number[], holds: number[] ): void {

		// the rock under the river's middle: how far from the lip, x, height, z, half as wide
		const line: number[][] = [];
		for ( const k of [ ...run, ...tail ] ) for ( const o of line.length ? [ k * NUMBERS + 8 ] : [ k * NUMBERS, k * NUMBERS + 8 ] ) {

			const [ x, y, z, half ] = told.slice( o, o + 4 ), last = line[ line.length - 1 ];
			line.push( [ last ? last[ 0 ] + Math.hypot( x - last[ 1 ], z - last[ 3 ] ) : 0, x, y, z, half ] );

		}
		// ( it is as wide all the way down as where it leaves the rock: the river's own bed is narrower the steeper it is )
		const half = Math.max( line[ 0 ][ 4 ], line[ 1 ][ 4 ] ), foot = line[ run.length ][ 2 ], gap = Math.min( ROWS[ 1 ], Math.max( ROWS[ 0 ], PART * high ) ), from = rows.length / ROW;
		let seg = 1, s = 0, y = line[ 0 ][ 2 ], out = LEAPS, down = 0, since = 0, lastS = - Infinity, lastY = y;
		const at = ( e: number ): number => { const a = line[ seg - 1 ], b = line[ seg ], l = b[ 0 ] - a[ 0 ]; return a[ e ] + ( b[ e ] - a[ e ] ) * ( l > 0 ? Math.min( e === 2 ? 1 : Infinity, ( s - a[ 0 ] ) / l ) : 1 ); };
		const lay = (): void => {

			const a = line[ seg - 1 ], b = line[ seg ], l = Math.hypot( b[ 1 ] - a[ 1 ], b[ 3 ] - a[ 3 ] ) || 1;
			rows.push( at( 1 ), y, at( 3 ), half, ( b[ 1 ] - a[ 1 ] ) / l, ( b[ 3 ] - a[ 3 ] ) / l, since, Math.max( 0.5, down ) );
			lastS = s;
			lastY = y;

		};
		for ( let k = 0; k < 6000; k ++ ) {

			if ( Math.hypot( s - lastS, y - lastY ) >= gap ) lay();
			down += G * ( 1 - ( down / FASTEST ) ** 2 ) * STEP;
			s += out * STEP;
			y -= down * STEP;
			since += STEP;
			while ( seg < line.length - 1 && s > line[ seg ][ 0 ] ) seg ++;
			const rock = at( 2 );
			if ( y < rock ) {

				// it has met the rock: on it goes along that, slower, and leaps again where that falls away under it
				const a = line[ seg - 1 ], b = line[ seg ], l = Math.max( 1e-3, b[ 0 ] - a[ 0 ] ), falls = ( a[ 2 ] - b[ 2 ] ) / l, long = Math.hypot( 1, falls ), fast = Math.max( LEAPS, ( out + down * falls ) / long * ( down > falls * out + 2 ? KEEPS : 1 ) );
				out = Math.min( 2 * LEAPS, fast / long );
				down = fast * falls / long;
				y = rock;

			}
			if ( y <= foot + 0.05 ) break;

		}
		y = Math.max( y, Math.min( foot, lastY ) );
		lay();
		const to = rows.length / ROW, faces = [ 0, 0 ];
		// ( all of it faces one way, where most of it falls: were each row to face as the river runs there, it would be a cloth with folds )
		for ( let k = from; k + 1 < to; k ++ ) for ( const e of [ 0, 1 ] ) faces[ e ] += rows[ k * ROW + 4 + e ] * ( rows[ k * ROW + 1 ] - rows[ ( k + 1 ) * ROW + 1 ] );
		const turns = Math.hypot( faces[ 0 ], faces[ 1 ] );
		if ( turns > 0 ) for ( let k = from; k < to; k ++ ) { rows[ k * ROW + 4 ] = faces[ 0 ] / turns; rows[ k * ROW + 5 ] = faces[ 1 ] / turns; }
		for ( let k = from; k + 1 < to; k ++ ) {

			const a = k * ROW, b = a + ROW;
			const far = Math.hypot( rows[ b ] - rows[ a ], rows[ b + 1 ] - rows[ a + 1 ], rows[ b + 2 ] - rows[ a + 2 ] ) / 2 + 1.6 * half + 2;
			balls.push( ( rows[ a ] + rows[ b ] ) / 2, ( rows[ a + 1 ] + rows[ b + 1 ] ) / 2, ( rows[ a + 2 ] + rows[ b + 2 ] ) / 2, far, far );
			holds.push( k );

		}
		// ( what a thread of water stirs up blows away unseen )
		const water = half * Math.sqrt( high );
		if ( water < 4 || this.stiffAt( line[ 0 ][ 1 ], line[ 0 ][ 3 ] ) > 0.3 ) return;
		const wide = 1.5 * half + 0.16 * high, o = ( to - 1 ) * ROW, leap: Vec = [ rows[ o + 4 ], 0, rows[ o + 5 ] ];
		this.clouds.push( { at: [ rows[ o ] + leap[ 0 ] * 0.5 * wide, y + 0.35 * wide, rows[ o + 2 ] + leap[ 2 ] * 0.5 * wide ], wide, thick: Math.min( 1.1, 0.15 + water / 600 + 0.35 * Math.min( 1, 12 / water ) ) / wide } );

	}

	/** Finds what is seen, and which clouds count; gives how many stretches that is. `planes`: maths.ts `planesOf`; `fine`: how many pixels a metre is at a metre's distance. */
	find( planes: Float32Array, eye: Vec, fine: number ): number {

		const { balls, holds, list, kit, room } = this, away = ( { at }: Cloud ): number => Math.hypot( at[ 0 ] - eye[ 0 ], at[ 1 ] - eye[ 1 ], at[ 2 ] - eye[ 2 ] );
		if ( ! room.holds( planes, eye, fine ) ) {

			const to = this.many = balls.find( planes, eye, THREAD / fine, room, list, 0 );
			for ( let k = 0; k < to; k ++ ) list[ k ] = holds[ list[ k ] ];
			if ( to ) kit.device.queue.writeBuffer( this.stretches, 0, list, 0, to );
			this.near = this.clouds.filter( ( c ) => away( c ) < SEEN + room.goes );

		}
		const near = this.near.map( ( c ) => { const far = away( c ), t = Math.max( 0, Math.min( 1, ( SEEN - far ) / ( 0.3 * SEEN ) ) ); return { c, counts: t * c.wide / ( far + c.wide ), shows: t }; } ).filter( ( { counts } ) => counts > 0.004 ).sort( ( a, b ) => b.counts - a.counts );
		// ( those that count least go by and by, so that none is gone at once )
		const least = near.length > MISTS ? near[ MISTS ].counts : 0, told = new Float32Array( ( 1 + 2 * MISTS ) * 4 );
		near.slice( 0, MISTS ).forEach( ( { c, counts, shows }, k ) => told.set( [ ...c.at, c.wide, c.thick * shows * Math.min( 1, ( counts - least ) / ( 0.3 * counts ) ), 0, 0, 0 ], 4 + k * 8 ) );
		told[ 0 ] = Math.min( MISTS, near.length );
		kit.device.queue.writeBuffer( this.mists, 0, told );
		return this.many;

	}

}
