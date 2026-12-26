// The ground, a tile at a time: what is needed for a view is fetched, kept on the graphics card while it is, and drawn.
//
// The tree of tiles ( format.ts ) is gone down from its widest to those that are as fine as the eye can tell. They are asked
// for at once, whatever lies between is there or not, and what is seen first; until all are there that cover a tile, the
// tile itself is drawn, or the next coarser one that is. So there is always ground, and it only ever gets finer.
import { BUFFER, type GpuBuffer, type Kit, type RenderPass } from '../../render/detail/index.ts';
import { shows, type Vec } from '../maths.ts';
import { ACROSS, BEFORE, bytesOf, sideOf, TALL, type Tile, TOP, VERTEX } from './format.ts';

/** Where a world's tiles are read from: so many bytes from a place on. */
export type Read = ( at: number, bytes: number ) => Promise<ArrayBuffer>;

/** Hands out runs of a long buffer and takes them back. */
class Room {

	private free: [ number, number ][];

	constructor( size: number ) {

		this.free = [ [ 0, size ] ];

	}

	take( size: number ): number {

		for ( let k = 0; k < this.free.length; k ++ ) {

			const run = this.free[ k ];
			if ( run[ 1 ] < size ) continue;
			const at = run[ 0 ];
			run[ 0 ] += size;
			run[ 1 ] -= size;
			if ( run[ 1 ] === 0 ) this.free.splice( k, 1 );
			return at;

		}
		return - 1;

	}

	give( at: number, size: number ): void {

		let k = this.free.findIndex( ( r ) => r[ 0 ] > at );
		if ( k < 0 ) k = this.free.length;
		this.free.splice( k, 0, [ at, size ] );
		for ( let q = Math.min( k + 1, this.free.length - 1 ); q > 0 && q >= k; q -- ) if ( this.free[ q - 1 ][ 0 ] + this.free[ q - 1 ][ 1 ] === this.free[ q ][ 0 ] ) this.free[ q - 1 ][ 1 ] += this.free.splice( q, 1 )[ 0 ][ 1 ];

	}

}

/** A tile that is on the graphics card. */
interface Held { slot: number; vertex: number; index: number; used: number; /** the tile's own bytes, for whoever asks how the ground lies */ data: Uint32Array; faces: Uint16Array; /** which of its quads lie over each part of it, once somebody has asked */ parts: Parts | null }
/** into how many parts a tile's side is cut for that */
const PARTS = 16;
/** Which of a tile's quads lie over each part of it: those over part k stand in `list` from `begins[ k ]` on, up to where the next begins. */
interface Parts { begins: Uint32Array; list: Uint32Array }

/** ( Counted first and then written down: it is asked for in the middle of a walk, and may not take longer than the walk has. ) */
function partsOf( data: Uint32Array, faces: Uint16Array, part: ( v: number ) => number ): Parts {

	const boxes = new Uint8Array( faces.length ), begins = new Uint32Array( PARTS * PARTS + 1 );
	for ( let q = 0; q < faces.length; q += 4 ) {

		let x0 = 65535, x1 = 0, z0 = 65535, z1 = 0;
		for ( let k = q; k < q + 4; k ++ ) {

			const x = data[ faces[ k ] * 3 ] & 0xffff, z = data[ faces[ k ] * 3 + 1 ] & 0xffff;
			if ( x < x0 ) x0 = x;
			if ( x > x1 ) x1 = x;
			if ( z < z0 ) z0 = z;
			if ( z > z1 ) z1 = z;

		}
		boxes[ q ] = part( x0 );
		boxes[ q + 1 ] = part( x1 );
		boxes[ q + 2 ] = part( z0 );
		boxes[ q + 3 ] = part( z1 );
		for ( let j = boxes[ q + 2 ]; j <= boxes[ q + 3 ]; j ++ ) for ( let i = boxes[ q ]; i <= boxes[ q + 1 ]; i ++ ) begins[ j * PARTS + i + 1 ] ++;

	}
	for ( let k = 0; k < PARTS * PARTS; k ++ ) begins[ k + 1 ] += begins[ k ];
	const next = begins.slice(), list = new Uint32Array( begins[ PARTS * PARTS ] );
	for ( let q = 0; q < faces.length; q += 4 ) for ( let j = boxes[ q + 2 ]; j <= boxes[ q + 3 ]; j ++ ) for ( let i = boxes[ q ]; i <= boxes[ q + 1 ]; i ++ ) list[ next[ j * PARTS + i ] ++ ] = q;
	return { begins, list };

}

export interface Ground { tile: Tile; x: number; z: number; side: number; held: Held | null; waiting: boolean; /** its finer ones were drawn last */ parted: boolean; under: Ground[] }

/** how many corners, sides of triangles and tiles there is room for */
const CORNERS = 9e6, SIDES = 5.4e7, SLOTS = 2048;
/** how many tiles are fetched at once */
const HANDS = 16;
/** how many quads are put in their place in one picture, or one tile if that has more: some milliseconds' work */
const AT_ONCE = 60000;
/** how much more is asked of a tile than of one that has parted already, so that none goes to and fro where the eye stands on the brink */
const STAYS = 0.85;
/** what is out of sight waits behind what is in sight as if it were so many times finer than it need be */
const UNSEEN = 0.2;

export class Tiles {

	readonly vertices: GpuBuffer;
	readonly slots: GpuBuffer;
	private readonly indices: GpuBuffer;
	private readonly kit: Kit;
	private readonly read: Read;
	private readonly half: number;
	private readonly top: Ground[];
	private readonly corners = new Room( CORNERS );
	private readonly sides = new Room( SIDES );
	private readonly spare = Array.from( { length: SLOTS }, ( _, k ) => SLOTS - 1 - k );
	private readonly there = new Set<Ground>();
	/** what has been read and is not in its place yet */
	private readonly arrived: { ground: Ground; bytes: ArrayBuffer }[] = [];
	private wanted: { ground: Ground; need: number }[] = [];
	private busy = 0;
	private frame = 0;
	/** how many times as coarse as asked the ground is, because there was no room for finer */
	private coarser = 1;
	/** what is drawn now */
	shown: Ground[] = [];

	constructor( kit: Kit, list: readonly Tile[], size: number, read: Read ) {

		this.kit = kit;
		this.read = read;
		this.half = size / 2;
		this.vertices = kit.buffer( 'ground vertices', CORNERS * VERTEX * 4 );
		this.indices = kit.buffer( 'ground indices', SIDES * 2, BUFFER.INDEX | BUFFER.COPY_DST );
		this.slots = kit.buffer( 'ground slots', SLOTS * 16 );
		const key = ( level: number, i: number, j: number ): number => ( level * 65536 + i ) * 65536 + j, all = new Map<number, Ground>();
		for ( const tile of list ) {

			const side = sideOf( tile.level );
			all.set( key( tile.level, tile.i, tile.j ), { tile, side, x: tile.i * side - this.half, z: tile.j * side - this.half, held: null, waiting: false, parted: false, under: [] } );

		}
		for ( const g of all.values() ) all.get( key( g.tile.level + 1, g.tile.i >> 1, g.tile.j >> 1 ) )?.under.push( g );
		for ( const g of all.values() ) if ( g.under.length !== 4 ) g.under = [];
		this.top = [ ...all.values() ].filter( ( g ) => g.tile.level === TOP );

	}

	/** how far it is from the eye to the nearest of a tile */
	private static far( g: Ground, eye: Readonly<Vec> ): number {

		const dx = Math.max( g.x - eye[ 0 ], 0, eye[ 0 ] - g.x - g.side ), dz = Math.max( g.z - eye[ 2 ], 0, eye[ 2 ] - g.z - g.side ), dy = Math.max( g.tile.low - eye[ 1 ], 0, eye[ 1 ] - g.tile.high );
		return Math.sqrt( dx * dx + dy * dy + dz * dz );

	}

	/** Chooses what is drawn from a place: `focal` is how many pixels a metre is at a metre's distance, `limit` how many pixels off the ground may lie; `planes`: of what is in sight, which is fetched first. */
	choose( eye: Readonly<Vec>, focal: number, limit: number, planes?: ArrayLike<number> ): void {

		this.frame ++;
		// ( so much and no more in one picture, that none takes longer than the others )
		for ( let quads = 0; this.arrived.length && quads < AT_ONCE; ) {

			const { ground, bytes } = this.arrived.shift()!;
			quads += ground.tile.quads;
			this.hold( ground, bytes );
			ground.waiting = false;

		}
		this.shown = [];
		this.wanted = [];
		this.coarser = Math.max( 1, this.coarser * 0.9995 );
		const { shown, coarser } = this;
		// whether what is there covers a tile as finely as it is needed; `above`: how many levels up the next is that is there
		const visit = ( g: Ground, above: number ): boolean => {

			if ( g.held ) g.held.used = this.frame;
			const need = g.tile.error * focal / Math.max( 0.5, Tiles.far( g, eye ) ) / limit / coarser;
			const seen = planes && ! shows( planes, g.x, g.tile.low, g.z, g.x + g.side, g.tile.high, g.z + g.side ) ? UNSEEN : 1;
			const last = need <= ( g.parted ? STAYS : 1 ) || ! g.under.length;
			g.parted = ! last;
			if ( ! last ) {

				const from = shown.length;
				let all = true;
				for ( const u of g.under ) if ( ! visit( u, g.held ? 1 : above + 1 ) ) all = false;
				if ( all ) return true;
				shown.length = from;

			}
			if ( g.held ) { shown.push( g ); return true; }
			// ( one that will not do for long is fetched all the same where only a much coarser one is there )
			if ( last || above > 2 ) this.want( g, seen * ( last ? need : need * 4 ) * ( above > 2 ? 16 : 1 ) );
			return false;

		};
		this.top.forEach( ( g ) => { if ( ! visit( g, 9 ) ) this.want( g, 1e9 ); } );
		this.wanted.sort( ( a, b ) => b.need - a.need );
		this.fetch();

	}

	/** Names the tiles that are drawn within so far of a place, seen from above: another name, other ground. */
	within( x: number, z: number, half: number ): string {

		return this.shown.filter( ( g ) => g.x < x + half && g.x + g.side > x - half && g.z < z + half && g.z + g.side > z - half ).map( ( g ) => g.tile.at ).join();

	}

	/** how many tiles are still on their way */
	get missing(): number {

		return this.wanted.length + this.busy + this.arrived.length;

	}

	private want( g: Ground, need: number ): void {

		if ( ! g.waiting ) this.wanted.push( { ground: g, need } );

	}

	private fetch(): void {

		while ( this.busy < HANDS && this.wanted.length ) {

			const { ground } = this.wanted.shift()!, { tile } = ground;
			ground.waiting = true;
			this.busy ++;
			void this.read( tile.at, bytesOf( tile ) ).then( ( bytes ) => { this.arrived.push( { ground, bytes } ); }, () => { ground.waiting = false; } ).finally( () => {

				this.busy --;
				this.fetch();

			} );

		}

	}

	private hold( ground: Ground, bytes: ArrayBuffer ): void {

		const { tile } = ground, sides = tile.quads * 6;
		let vertex = - 1, index = - 1;
		for ( ;; ) {

			if ( vertex < 0 ) vertex = this.corners.take( tile.vertices );
			if ( index < 0 ) index = this.sides.take( sides );
			if ( vertex >= 0 && index >= 0 && this.spare.length ) break;
			if ( ! this.drop() ) {

				// (everything there is, is in use: all of it is made coarser until this has room, too)
				this.coarser = Math.min( 8, this.coarser * 1.1 );
				if ( vertex >= 0 ) this.corners.give( vertex, tile.vertices );
				if ( index >= 0 ) this.sides.give( index, sides );
				return;

			}

		}
		const { queue } = this.kit.device, data = new Uint32Array( bytes, 0, tile.vertices * VERTEX ), faces = new Uint16Array( bytes, tile.vertices * VERTEX * 4, tile.quads * 4 ), list = new Uint16Array( sides ), slot = this.spare.pop()!;
		for ( let q = 0; q < tile.quads; q ++ ) {

			const o = q * 6;
			list[ o ] = list[ o + 3 ] = faces[ q * 4 ];
			list[ o + 1 ] = faces[ q * 4 + 1 ];
			list[ o + 2 ] = list[ o + 4 ] = faces[ q * 4 + 2 ];
			list[ o + 5 ] = faces[ q * 4 + 3 ];

		}
		queue.writeBuffer( this.vertices, vertex * VERTEX * 4, data );
		queue.writeBuffer( this.indices, index * 2, list );
		queue.writeBuffer( this.slots, slot * 16, Float32Array.of( ground.x, tile.base, ground.z, ground.side ) );
		ground.held = { slot, vertex, index, used: this.frame, data, faces, parts: null };
		this.there.add( ground );

	}

	/** Lets the tile go that has been out of use longest. */
	private drop(): boolean {

		let oldest: Ground | null = null;
		for ( const g of this.there ) if ( g.held!.used < this.frame - 2 && ( ! oldest || g.held!.used < oldest.held!.used ) ) oldest = g;
		if ( ! oldest ) return false;
		const { tile, held } = oldest;
		this.corners.give( held!.vertex, tile.vertices );
		this.sides.give( held!.index, tile.quads * 6 );
		this.spare.push( held!.slot );
		this.there.delete( oldest );
		oldest.held = null;
		return true;

	}

	/** How high the ground lies at a place, as finely as it is there; the highest of it that is not over `under`. Null where none is there yet. */
	highAt( x: number, z: number, under = Infinity ): number | null {

		const inside = ( g: Ground ): boolean => x >= g.x && x < g.x + g.side && z >= g.z && z < g.z + g.side;
		const down: Ground[] = [];
		// ( a level between may never have been fetched, though the finer one under it is there )
		for ( let at = this.top.find( inside ); at; at = at.under.find( inside ) ) if ( at.held ) down.push( at );
		// ( the finest knows; a coarser one is asked only where that has none )
		for ( let k = down.length - 1; k >= 0; k -- ) { const y = Tiles.under( down[ k ], x, z, under ); if ( y !== null ) return y; }
		return null;

	}

	private static under( { tile, held, x: x0, z: z0, side }: Ground, x: number, z: number, under: number ): number | null {

		const { data, faces } = held!, step = side / ACROSS, px = ( x - x0 ) / step + BEFORE, pz = ( z - z0 ) / step + BEFORE;
		let most: number | null = null;
		const X = ( k: number ): number => data[ k * 3 ] & 0xffff, Y = ( k: number ): number => data[ k * 3 ] >>> 16, Z = ( k: number ): number => data[ k * 3 + 1 ] & 0xffff;
		const part = ( v: number ): number => Math.min( PARTS - 1, Math.max( 0, Math.floor( ( v - BEFORE ) / ACROSS * PARTS ) ) ), { begins, list } = held!.parts ??= partsOf( data, faces, part ), k = part( pz ) * PARTS + part( px );
		const look = ( a: number, b: number, c: number ): void => {

			const ax = X( a ), az = Z( a ), bx = X( b ) - ax, bz = Z( b ) - az, cx = X( c ) - ax, cz = Z( c ) - az, d = bx * cz - bz * cx;
			if ( ! d ) return;
			const u = ( ( px - ax ) * cz - ( pz - az ) * cx ) / d, v = ( bx * ( pz - az ) - bz * ( px - ax ) ) / d;
			if ( u < 0 || v < 0 || u + v > 1 ) return;
			const y = tile.base + ( Y( a ) + ( Y( b ) - Y( a ) ) * u + ( Y( c ) - Y( a ) ) * v ) * step * TALL;
			if ( y <= under && ( most === null || y > most ) ) most = y;

		};
		for ( let o = begins[ k ]; o < begins[ k + 1 ]; o ++ ) {

			const q = list[ o ];
			look( faces[ q ], faces[ q + 1 ], faces[ q + 2 ] );
			look( faces[ q ], faces[ q + 2 ], faces[ q + 3 ] );

		}
		return most;

	}

	/** Draws the tiles that lie on the inner side of all planes, the nearest first. The step is set before. */
	draw( pass: RenderPass, planes: ArrayLike<number>, from?: Readonly<Vec> ): number {

		const list = this.shown.filter( ( g ) => shows( planes, g.x - 2, g.tile.low, g.z - 2, g.x + g.side + 2, g.tile.high, g.z + g.side + 2 ) );
		if ( from ) {

			const far = new Map( list.map( ( g ) => [ g, Tiles.far( g, from ) ] ) );
			list.sort( ( a, b ) => far.get( a )! - far.get( b )! );

		}
		pass.setIndexBuffer( this.indices, 'uint16' );
		let quads = 0;
		for ( const { tile, held } of list ) {

			pass.drawIndexed( tile.quads * 6, 1, held!.index, held!.vertex, held!.slot );
			quads += tile.quads;

		}
		return quads;

	}

}
