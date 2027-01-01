// Which pieces of the water's nets a picture needs ( surface.wgsl ): each ring round the eye is laid in SIDE x SIDE patches, and one goes to the
// graphics card only where something of it may be seen. What is left out would have been thrown away there, corner by corner and pixel by pixel:
// what lies out of sight, what the next finer ring fills, and what the land lies high over and fills. So the picture is the same.
import type { GpuBuffer, Kit } from '../../render/detail/index.ts';
import { MAP, sideOf, type Tile } from '../land/format.ts';
import { planesOf, shows, type Matrix, type Vec } from '../maths.ts';
import { NUMBERS, type Rivers } from './Rivers.ts';

/** patches along a ring's side ( surface.wgsl `PATCHES` ), how far half of the first ring's side is, metres, and how many rings there are ( surface.wgsl `RINGS`: to past where it ends, `endOf` there, under an eye twenty kilometres up ), and over a river that really moves */
export const PATCHES = 16;
const NEAREST = 19.2, RINGS = 15, FLOWS = 3;
/** waves take no corner farther than this from where it rests, metres; and over a river that really moves, which falls, none higher or lower */
const MOVED = 12, FALLS = 80;
/** where the land lies so high over the sea everywhere no water of it is seen: surface.wgsl's HIGHEST, and as much as the ground near by may lie lower than the world's map of it has it, metres */
const DRY = 2 + 1;
/** so far past its water a river's band reaches, metres ( surface.wgsl `river` ) */
const BANKS = 1.5;

/** What is drawn of a net: which of the list. */
export interface Drawn { first: number; count: number }

export class Nets {

	/** what surface.wgsl reads: of a net the ring times 256 and the patch, of the rivers the piece */
	readonly patches: GpuBuffer;
	/** whether any of the land hangs over the sea */
	readonly hangs: boolean;
	private readonly list: Uint32Array<ArrayBuffer>;
	private readonly kit: Kit;
	/** the lowest of the land, under what hangs over it as well, in every square of the world's map, of 2 x 2 of them, and so on */
	private readonly lows: Float32Array[] = [];
	private readonly size: number;
	private readonly level: number;
	/** the balls that the rivers' pieces lie in */
	private readonly balls: Float32Array;

	/** `height`: how high the world lies, `tiles`: the pieces of its ground, `size`: how wide it is, `level`: its sea's; `dropped`: the pieces that are falls ( Falls.ts ). */
	constructor( kit: Kit, height: Float32Array, tiles: readonly Tile[], size: number, level: number, rivers: Rivers, dropped: ReadonlySet<number> ) {

		this.kit = kit;
		this.size = size;
		this.level = level;
		this.list = new Uint32Array( ( RINGS + FLOWS ) * PATCHES ** 2 + rivers.count );
		this.patches = kit.buffer( 'water patches', this.list.byteLength );
		// ( seen from above a rock that hangs over the sea is land like any other: but where a piece of the ground reaches down into the sea, there may be sea under all of it. The finest piece tells it of the least )
		const finest = tiles.reduce( ( a, t ) => Math.min( a, t.level ), Infinity );
		let hangs = false;
		const reach = height.slice(), on = ( v: number ): number => Math.min( Math.max( Math.floor( v / size * MAP ), 0 ), MAP - 1 );
		for ( const t of [ ...tiles ].sort( ( a, b ) => b.level - a.level ) ) {

			const side = sideOf( t.level ), from = on( t.i * side ), to = on( ( t.i + 1 ) * side - 0.01 );
			let open = false;
			for ( let j = on( t.j * side ); j <= on( ( t.j + 1 ) * side - 0.01 ); j ++ ) for ( let i = from; i <= to; i ++ ) {

				reach[ j * MAP + i ] = t.low < level ? Math.min( height[ j * MAP + i ], t.low ) : height[ j * MAP + i ];
				open ||= height[ j * MAP + i ] < level + DRY;

			}
			// ( the coarser pieces reach down a little under what they stand for: the finest tell )
			hangs ||= t.level === finest && t.low < level - DRY && ! open;

		}
		this.hangs = hangs;
		let last = reach;
		for ( let side = MAP / 2; side >= 1; side /= 2 ) {

			const low = new Float32Array( side * side ), n = side * 2;
			for ( let j = 0, k = 0; j < n; j += 2 ) for ( let i = j * n; i < ( j + 1 ) * n; i += 2 ) low[ k ++ ] = Math.min( last[ i ], last[ i + 1 ], last[ i + n ], last[ i + n + 1 ] );
			this.lows.push( last = low );

		}
		this.balls = new Float32Array( rivers.count * 4 );
		for ( let k = 0; k < rivers.count; k ++ ) {

			const [ ax, ay, az, ah ] = rivers.told.slice( k * NUMBERS, k * NUMBERS + 4 ), [ bx, by, bz, bh ] = rivers.told.slice( k * NUMBERS + 8, k * NUMBERS + 12 );
			this.balls.set( [ ( ax + bx ) / 2, ( ay + by ) / 2, ( az + bz ) / 2, dropped.has( k ) ? - 1e9 : Math.hypot( bx - ax, by - ay, bz - az ) / 2 + 1.5 * Math.max( ah, bh ) + 2 * BANKS ], k * 4 );

		}

	}

	/** Whether the land lies high over the sea everywhere between two corners. */
	private dry( x0: number, z0: number, x1: number, z1: number ): boolean {

		// ( a square of the map more on each side: between two of them the land is what lies between their heights )
		const on = ( v: number ): number => Math.min( Math.max( ( v / this.size + 0.5 ) * MAP, 0 ), MAP - 1 ), a = on( x0 ) - 1.5, b = on( z0 ) - 1.5, c = on( x1 ) + 1.5, d = on( z1 ) + 1.5;
		const k = Math.min( Math.max( Math.ceil( Math.log2( Math.max( c - a, d - b ) ) ), 1 ), this.lows.length ), low = this.lows[ k - 1 ], n = MAP >> k, of = ( v: number ): number => Math.min( Math.max( Math.floor( v / 2 ** k ), 0 ), n - 1 );
		for ( let j = of( b ); j <= of( d ); j ++ ) for ( let i = of( a ); i <= of( c ); i ++ ) if ( low[ j * n + i ] <= this.level + DRY ) return false;
		return true;

	}

	/** Those of a net that may be seen. `mesh`: quads along a ring's side; `flows`: over a river that really moves, not over the sea. */
	private net( planes: Float32Array, eye: Vec, mesh: number, level: number, flows: boolean, first: number ): Drawn {

		const { list } = this, over = eye[ 1 ] - level, rings = flows ? FLOWS : RINGS, up = flows ? FALLS : MOVED;
		let to = first;
		if ( over < 0.05 ) return { first, count: 0 };
		for ( let ring = 0; ring < rings; ring ++ ) {

			const side = NEAREST * 2 ** ring, s = 2 * side / mesh, wide = 2 * side / PATCHES;
			if ( over > 0.951 * side && ring + 1 < RINGS ) continue;
			// ( towards a ring's edge corners go back by a quad, and where the middle between two lies the card may take the other )
			const x = Math.floor( eye[ 0 ] / ( 2 * s ) + 0.5 ) * 2 * s - side, z = Math.floor( eye[ 2 ] / ( 2 * s ) + 0.5 ) * 2 * s - side, off = 3 * s, inner = ring > 0 && over <= 0.4749 * side ? 0.5 * side - s : 0;
			for ( let j = 0; j < PATCHES; j ++ ) for ( let i = 0; i < PATCHES; i ++ ) {

				const x0 = x + i * wide - off, z0 = z + j * wide - off, x1 = x + ( i + 1 ) * wide + off, z1 = z + ( j + 1 ) * wide + off;
				if ( Math.max( eye[ 0 ] - x0, x1 - eye[ 0 ], eye[ 2 ] - z0, z1 - eye[ 2 ] ) < inner ) continue;
				if ( ! shows( planes, x0 - MOVED, level - up, z0 - MOVED, x1 + MOVED, level + up, z1 + MOVED ) || ! flows && this.dry( x0, z0, x1, z1 ) ) continue;
				list[ to ++ ] = ring << 8 | j * PATCHES + i;

			}

		}
		return { first, count: to - first };

	}

	/** Finds what one picture may show, seen through `clip`. `flows`: how high the river stands that really moves; null: there is none. */
	find( clip: Matrix, eye: Vec, mesh: number, sea: boolean, flows: number | null ): Record<'sea' | 'river' | 'flow', Drawn> {

		const { list, balls } = this, planes = planesOf( clip ), none = { first: 0, count: 0 }, open = sea ? this.net( planes, eye, mesh, this.level, false, 0 ) : none, flow = flows === null ? none : this.net( planes, eye, mesh, flows, true, open.count ), first = open.count + flow.count;
		let to = first;
		for ( let k = 0; k < balls.length; k += 4 ) {

			let seen = true;
			for ( let p = 0; p < 24 && seen; p += 4 ) seen = planes[ p ] * balls[ k ] + planes[ p + 1 ] * balls[ k + 1 ] + planes[ p + 2 ] * balls[ k + 2 ] + planes[ p + 3 ] > - balls[ k + 3 ];
			if ( seen ) list[ to ++ ] = k / 4;

		}
		if ( to ) this.kit.device.queue.writeBuffer( this.patches, 0, list, 0, to );
		return { sea: open, flow, river: { first, count: to - first } };

	}

}
