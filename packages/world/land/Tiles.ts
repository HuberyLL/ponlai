// The ground, a tile at a time: what is needed for a view is fetched, kept on the graphics card while it is, and drawn.
//
// Each level of the ground ( format.ts ) goes so far from the eye and no farther, twice as far as the finer one, and over the
// last third of that way it turns into the coarser one ( corner.wgsl ). Where a tile is not there yet its whole level goes
// only as far as there is no gap in it, and from there on it grows out again by and by. So there is always ground, it has no
// seam, and nothing of it ever changes at once: neither where the eye moves on nor when a tile comes in.
import { BUFFER, type GpuBuffer, type Kit, type RenderPass } from '../../render/detail/index.ts';
import { shows, type Vec } from '../maths.ts';
import { ACROSS, BEFORE, bytesOf, cellOf, sideOf, TALL, type Tile, TOP, VERTEX } from './format.ts';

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

			const x = data[ faces[ k ] * VERTEX ] & 0xffff, z = data[ faces[ k ] * VERTEX + 1 ] & 0xffff;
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

export interface Ground { tile: Tile; x: number; z: number; side: number; held: Held | null; waiting: boolean; under: Ground[] }
/** How far a tile's quads may reach over its square, metres: the first row begins in the cell before it, and where the ground is steep a corner lies further off, two cells and a little at the most. */
const over = ( g: Ground ): number => 3 * cellOf( g.tile.level );
/** A tile that is drawn, and which of its quarters, one bit each: the others are drawn finer. */
export interface Shown { ground: Ground; quarters: number }

/** how many corners, sides of triangles and tiles there is room for: all that the levels reach, and a third more */
const CORNERS = 12e6, SIDES = 7.2e7, SLOTS = 2048;
/** how many tiles are fetched at once */
const HANDS = 16;
/** how many quads are put in their place in one picture, or one tile if that has more: some milliseconds' work */
const AT_ONCE = 60000;
/** How far a level goes, in its own cells: there each is less than two pixels wide at the finest picture this is drawn for. The next one, twice as wide, begins to turn into the one after that only where every tile of this one has ended. */
const REACH = 512, TURNS = 0.7, BESIDE = 95;
/** by so much more than that it is fetched, so that it is there when it is needed; and in so many pictures it grows out to its whole reach */
const AHEAD = 1.15, GROWS = 90;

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
	private readonly all: Ground[];
	/** nothing of what was seen before is looked at any more: what is there may be drawn at once */
	private jumped = true;
	/** how far from the eye each level goes now, metres; the widest without end */
	readonly reaches = new Float32Array( 8 ).fill( 1e9 );
	/** what is drawn now */
	shown: Shown[] = [];
	/** another number each time that this, or how far its levels go, is not what it was in the last picture */
	turn = 0;
	private before = '';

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
			all.set( key( tile.level, tile.i, tile.j ), { tile, side, x: tile.i * side - this.half, z: tile.j * side - this.half, held: null, waiting: false, under: [] } );

		}
		for ( const g of all.values() ) all.get( key( g.tile.level + 1, g.tile.i >> 1, g.tile.j >> 1 ) )?.under.push( g );
		for ( const g of all.values() ) if ( g.under.length !== 4 ) g.under = [];
		this.all = [ ...all.values() ];
		this.top = this.all.filter( ( g ) => g.tile.level === TOP );
		this.reaches.fill( 0, 0, TOP );

	}

	/** how far it is from the eye to the nearest of a tile */
	private static far( g: Ground, eye: Readonly<Vec> ): number {

		const more = over( g ), dx = Math.max( g.x - more - eye[ 0 ], 0, eye[ 0 ] - g.x - g.side - more ), dz = Math.max( g.z - more - eye[ 2 ], 0, eye[ 2 ] - g.z - g.side - more ), dy = Math.max( g.tile.low - eye[ 1 ], 0, eye[ 1 ] - g.tile.high );
		return Math.sqrt( dx * dx + dy * dy + dz * dz );

	}

	/** All that is seen from now on is new. */
	jump(): void {

		this.jumped = true;

	}

	/** Chooses what is drawn from a place. */
	choose( eye: Readonly<Vec> ): void {

		this.frame ++;
		// ( so much and no more in one picture, that none takes longer than the others )
		for ( let quads = 0; this.arrived.length && quads < AT_ONCE; ) {

			const { ground, bytes } = this.arrived.shift()!;
			quads += ground.tile.quads;
			this.hold( ground, bytes );
			ground.waiting = false;

		}
		// how far each level is there without a gap
		const { reaches } = this, whole = Array.from( { length: TOP }, ( _, level ) => REACH * cellOf( level ) );
		this.wanted = [];
		for ( const g of this.all ) {

			const { level } = g.tile, far = level === TOP ? 0 : Tiles.far( g, eye ), most = level === TOP ? 1 : REACH * cellOf( level );
			if ( far > AHEAD * most ) continue;
			if ( g.held ) { g.held.used = this.frame; continue; }
			if ( level < TOP ) whole[ level ] = Math.min( whole[ level ], far );
			// ( a finer level goes nowhere without the coarser one )
			if ( ! g.waiting ) this.wanted.push( { ground: g, need: far / most + ( TOP - level ) * 0.25 } );

		}
		this.wanted.sort( ( a, b ) => a.need - b.need );
		this.fetch();
		for ( let level = TOP - 1; level >= 0; level -- ) {

			const most = Math.max( 0, Math.min( whole[ level ], TURNS * reaches[ level + 1 ] - BESIDE * cellOf( level ) ) );
			reaches[ level ] = this.jumped ? most : Math.min( most, reaches[ level ] + REACH * cellOf( level ) / GROWS );

		}
		if ( this.missing === 0 ) this.jumped = false;
		this.shown = [];
		const visit = ( g: Ground ): void => {

			let quarters = 15;
			for ( const u of g.under ) if ( Tiles.far( u, eye ) < reaches[ u.tile.level ] ) { quarters &= ~ ( 1 << ( u.tile.i & 1 ) + 2 * ( u.tile.j & 1 ) ); visit( u ); }
			if ( quarters && g.held ) this.shown.push( { ground: g, quarters } );

		};
		for ( const g of this.top ) visit( g );
		const now = `${ reaches.join() } ${ this.shown.map( ( { ground: { tile }, quarters } ) => `${ tile.level },${ tile.i },${ tile.j },${ quarters }` ).join( ' ' ) }`;
		if ( now !== this.before ) this.turn ++;
		this.before = now;

	}

	/** how many tiles are still on their way */
	get missing(): number {

		return this.wanted.length + this.busy + this.arrived.length;

	}

	/** Whether the ground is all as it stays while the eye does. */
	get settled(): boolean {

		return this.missing === 0 && this.whole;

	}

	/** Whether each level goes as far as it is to. */
	get whole(): boolean {

		return Array.from( { length: TOP } ).every( ( _, level ) => this.reaches[ level ] >= REACH * cellOf( level ) * 0.999 );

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

				// (everything there is, is in use: its level goes only as far as it is there)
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

		// ( beside a seam the ground may be a quad of the next tile, for they do not end where its square does: so all are asked that reach there )
		const reaches = ( g: Ground ): boolean => { const more = over( g ); return x >= g.x - more && x < g.x + g.side + more && z >= g.z - more && z < g.z + g.side + more; };
		const down: Ground[][] = [];
		for ( let at = this.top.filter( reaches ); at.length; at = at.flatMap( ( g ) => g.under.filter( reaches ) ) ) down.push( at );
		// ( the finest know; a coarser one is asked only where those have none )
		for ( let k = down.length - 1; k >= 0; k -- ) {

			let most: number | null = null;
			for ( const g of down[ k ] ) if ( g.held ) {

				const y = Tiles.under( g, x, z, under );
				if ( y !== null && ( most === null || y > most ) ) most = y;

			}
			if ( most !== null ) return most;

		}
		return null;

	}

	private static under( { tile, held, x: x0, z: z0, side }: Ground, x: number, z: number, under: number ): number | null {

		const { data, faces } = held!, step = side / ACROSS, px = ( x - x0 ) / step + BEFORE, pz = ( z - z0 ) / step + BEFORE;
		let most: number | null = null;
		const X = ( k: number ): number => data[ k * VERTEX ] & 0xffff, Y = ( k: number ): number => data[ k * VERTEX ] >>> 16, Z = ( k: number ): number => data[ k * VERTEX + 1 ] & 0xffff;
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

		const list = this.shown.filter( ( { ground: g } ) => shows( planes, g.x - over( g ), g.tile.low, g.z - over( g ), g.x + g.side + over( g ), g.tile.high, g.z + g.side + over( g ) ) );
		if ( from ) {

			const far = new Map( list.map( ( s ) => [ s, Tiles.far( s.ground, from ) ] ) );
			list.sort( ( a, b ) => far.get( a )! - far.get( b )! );

		}
		pass.setIndexBuffer( this.indices, 'uint16' );
		let quads = 0;
		for ( const { ground: { tile, held }, quarters } of list ) for ( let k = 0, first = 0; k < 4; ) {

			// ( those that follow each other go in one )
			let count = 0;
			const drawn = quarters >> k & 1;
			for ( ; k < 4 && ( quarters >> k & 1 ) === drawn; k ++ ) count += tile.quarters[ k ];
			if ( drawn && count ) { pass.drawIndexed( count * 6, 1, held!.index + first * 6, held!.vertex, held!.slot ); quads += count; }
			first += count;

		}
		return quads;

	}

}
