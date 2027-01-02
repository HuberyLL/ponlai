// How high the ground of a cooked world is at any place, as the page draws it, without a graphics card.
//
// The finest tile that lies there is asked, and of the triangles over the place the highest. What a tile holds is kept sorted
// by where its quads lie, so that a question looks at a few of them.
import { bytesOf, cellOf, numbered, sideOf, type Tile, VERTEX } from '../land/format.ts';
import { hemOf, placesOf } from './corners.ts';

/** how many squares a side a tile's quads are sorted into */
const SORTED = 64;
/** as many levels as a world may have */
const LEVELS = 12;

/** A tile as it is asked: where its vertices lie, metres, how loose the ground is there, and which quads reach into each square. */
class Read {

	private readonly x: Float32Array;
	private readonly y: Float32Array;
	private readonly z: Float32Array;
	private readonly loose: Float32Array;
	private readonly quads: Uint16Array | Uint32Array;
	private readonly first = new Uint32Array( SORTED * SORTED + 1 );
	private readonly sorted: Uint32Array;
	/** the quads that are ground */
	private readonly tops: Uint32Array;
	readonly side: number;

	constructor( t: Tile, bytes: ArrayBuffer, size: number ) {

		const d = new Uint32Array( bytes, 0, t.vertices * VERTEX ), side = this.side = sideOf( t.level ), x0 = t.i * side - size / 2, z0 = t.j * side - size / 2, places = placesOf( t, d, size );
		this.x = new Float32Array( t.vertices ); this.y = new Float32Array( t.vertices ); this.z = new Float32Array( t.vertices ); this.loose = new Float32Array( t.vertices );
		for ( let v = 0, o = 0; v < t.vertices; v ++, o += VERTEX ) {

			this.x[ v ] = places[ v * 3 ] - x0;
			this.y[ v ] = places[ v * 3 + 1 ];
			this.z[ v ] = places[ v * 3 + 2 ] - z0;
			this.loose[ v ] = ( d[ o + 2 ] >>> 16 & 255 ) / 255;

		}
		this.x0 = x0; this.z0 = z0;
		const q = this.quads = numbered( t, new Uint16Array( bytes, t.vertices * VERTEX * 4, t.quads * 4 ) ), hem = hemOf( t, places, d, q ), cell = side / SORTED, { first } = this, on = ( v: number ): number => Math.min( SORTED - 1, Math.max( 0, Math.floor( v / cell ) ) );
		this.tops = Uint32Array.from( { length: t.quads }, ( _, k ) => k * 4 ).filter( ( k ) => hem[ q[ k + 2 ] ] < 0 );
		const each = ( take: ( square: number, quad: number ) => void ): void => {

			for ( let k = 0; k < q.length; k += 4 ) {

				// ( what hangs down behind a tile's edge is no ground )
				if ( hem[ q[ k + 2 ] ] >= 0 ) continue;
				let a = Infinity, b = - Infinity, c = Infinity, e = - Infinity;
				for ( let n = 0; n < 4; n ++ ) { const v = q[ k + n ]; a = Math.min( a, this.x[ v ] ); b = Math.max( b, this.x[ v ] ); c = Math.min( c, this.z[ v ] ); e = Math.max( e, this.z[ v ] ); }
				for ( let j = on( c ); j <= on( e ); j ++ ) for ( let i = on( a ); i <= on( b ); i ++ ) take( j * SORTED + i, k );

			}

		};
		each( ( s ) => { first[ s + 1 ] ++; } );
		for ( let s = 0; s < SORTED * SORTED; s ++ ) first[ s + 1 ] += first[ s ];
		const next = first.slice();
		this.sorted = new Uint32Array( first[ SORTED * SORTED ] );
		each( ( s, k ) => { this.sorted[ next[ s ] ++ ] = k; } );

	}

	private readonly x0: number;
	private readonly z0: number;

	at( wx: number, wz: number, out: Stood ): boolean {

		const px = wx - this.x0, pz = wz - this.z0, cell = this.side / SORTED, s = Math.min( SORTED - 1, Math.max( 0, Math.floor( pz / cell ) ) ) * SORTED + Math.min( SORTED - 1, Math.max( 0, Math.floor( px / cell ) ) ), { x, y, z, loose, quads: q } = this;
		let found = false;
		for ( let n = this.first[ s ]; n < this.first[ s + 1 ]; n ++ ) for ( let half = 1; half < 3; half ++ ) {

			const k = this.sorted[ n ], a = q[ k ], b = q[ k + half ], c = q[ k + half + 1 ], bx = x[ b ] - x[ a ], bz = z[ b ] - z[ a ], cx = x[ c ] - x[ a ], cz = z[ c ] - z[ a ], e = bx * cz - bz * cx;
			if ( Math.abs( e ) < 1e-7 ) continue;
			const u = ( ( px - x[ a ] ) * cz - ( pz - z[ a ] ) * cx ) / e, v = ( bx * ( pz - z[ a ] ) - bz * ( px - x[ a ] ) ) / e;
			if ( u < - 1e-4 || v < - 1e-4 || u + v > 1.0001 ) continue;
			const high = y[ a ] + ( y[ b ] - y[ a ] ) * u + ( y[ c ] - y[ a ] ) * v;
			if ( ! found || high > out.high ) { out.high = high; out.loose = loose[ a ] + ( loose[ b ] - loose[ a ] ) * u + ( loose[ c ] - loose[ a ] ) * v; found = true; }

		}
		return found;

	}

	/** The same for all places of a net of `n` by `n` that lie on this tile, from x, z on, `step` metres apart: each triangle is asked which of them it is over. `rest`: for those that no other tile has told of, wherever they lie, and for those before this tile's beginning that it knows higher ground of. */
	net( wx: number, wz: number, step: number, n: number, high: Float32Array, loose: Float32Array, rest: boolean ): void {

		const { x, y, z, loose: l, quads: q, tops, side } = this, ox = wx - this.x0, oz = wz - this.z0, from = ( v: number, o: number ): number => Math.max( 0, Math.ceil( ( v - o ) / step - 1e-4 ) ), to = ( v: number, o: number ): number => Math.min( n - 1, Math.floor( ( v - o ) / step + 1e-4 ) );
		const i0 = rest ? 0 : from( 0, ox ), j0 = rest ? 0 : from( 0, oz ), i1 = rest ? n - 1 : Math.min( n - 1, Math.ceil( ( side - ox ) / step ) - 1 ), j1 = rest ? n - 1 : Math.min( n - 1, Math.ceil( ( side - oz ) / step ) - 1 );
		if ( ! rest ) for ( let j = j0; j <= j1; j ++ ) high.fill( NONE, j * n + i0, j * n + i1 + 1 );
		for ( const k of tops ) for ( let half = 1; half < 3; half ++ ) {

			const a = q[ k ], b = q[ k + half ], c = q[ k + half + 1 ], ax = x[ a ], az = z[ a ], bx = x[ b ] - ax, bz = z[ b ] - az, cx = x[ c ] - ax, cz = z[ c ] - az;
			const u0 = Math.max( i0, from( ax + Math.min( 0, bx, cx ), ox ) ), u1 = Math.min( i1, to( ax + Math.max( 0, bx, cx ), ox ) ), v0 = Math.max( j0, from( az + Math.min( 0, bz, cz ), oz ) ), v1 = Math.min( j1, to( az + Math.max( 0, bz, cz ), oz ) );
			if ( u0 > u1 || v0 > v1 ) continue;
			const e = bx * cz - bz * cx;
			if ( Math.abs( e ) < 1e-7 ) continue;
			for ( let j = v0; j <= v1; j ++ ) for ( let i = u0; i <= u1; i ++ ) {

				if ( rest && high[ j * n + i ] !== NONE && ox + i * step >= 0 && oz + j * step >= 0 ) continue;
				const px = ox + i * step - ax, pz = oz + j * step - az, u = ( px * cz - pz * cx ) / e, v = ( bx * pz - bz * px ) / e;
				if ( u < - 1e-4 || v < - 1e-4 || u + v > 1.0001 ) continue;
				const h = y[ a ] + ( y[ b ] - y[ a ] ) * u + ( y[ c ] - y[ a ] ) * v, o = j * n + i;
				if ( h > high[ o ] ) { high[ o ] = h; loose[ o ] = l[ a ] + ( l[ b ] - l[ a ] ) * u + ( l[ c ] - l[ a ] ) * v; }

			}

		}

	}

}

/** how high `net` tells the ground is where there is none */
export const NONE = - 1e9;

/** how high the ground is, and how loose, 0 rock to 1 earth */
export interface Stood { high: number; loose: number }

/** `take`: a tile's bytes; `keeps`: how many tiles are remembered at the most. Whoever fetches them from afar does so with `tilesIn` and `give` before it asks. */
export class Ground {

	private readonly known = new Map<number, Tile>();
	private readonly read = new Map<Tile, Read>();
	private readonly stood: Stood = { high: 0, loose: 0 };

	// ( told out in full: Node.js, which runs this for the tools, strips types and knows no fields among the arguments )
	private readonly size: number;
	private readonly take?: ( tile: Tile ) => ArrayBuffer;
	private readonly keeps: number;

	constructor( tiles: readonly Tile[], size: number, take?: ( tile: Tile ) => ArrayBuffer, keeps = 400 ) {

		this.size = size;
		this.take = take;
		this.keeps = keeps;
		for ( const t of tiles ) this.known.set( this.key( t.level, t.i, t.j ), t );

	}

	private key( level: number, i: number, j: number ): number { return ( level * 8192 + i ) * 8192 + j; }

	/** The finest tile over a place. */
	tileAt( x: number, z: number ): Tile | null {

		for ( let level = 0; level < LEVELS; level ++ ) { const side = sideOf( level ), t = this.known.get( this.key( level, Math.floor( ( x + this.size / 2 ) / side ), Math.floor( ( z + this.size / 2 ) / side ) ) ); if ( t ) return t; }
		return null;

	}

	/** The finest tiles over a square of ground that have not been given yet. */
	tilesIn( x0: number, z0: number, x1: number, z1: number ): Tile[] { return this.over( x0, z0, x1, z1 ).filter( ( t ) => ! this.read.has( t ) ); }

	/** What the ground is at all places of a net of `n` by `n`, from x0, z0 on, `step` metres apart, much faster than one by one; where there is none, or none was given, it is NONE high. */
	net( x0: number, z0: number, step: number, n: number, high: Float32Array, loose: Float32Array ): void {

		high.fill( NONE );
		// ( the coarse ones first: where there is a finer one it takes their place )
		const x1 = x0 + ( n - 1 ) * step, z1 = z0 + ( n - 1 ) * step, tiles = this.over( x0, z0, x1, z1 ).sort( ( a, b ) => b.level - a.level ), past = Math.max( 0, ...tiles.map( ( t ) => cellOf( t.level ) ) );
		for ( const t of tiles ) this.read.get( t )?.net( x0, z0, step, n, high, loose, false );
		// ( what lies over a tile's end is the next one's, as in `at` )
		if ( high.includes( NONE ) ) for ( const t of this.over( x0, z0, x1 + past, z1 + past ) ) this.read.get( t )?.net( x0, z0, step, n, high, loose, true );

	}

	private over( x0: number, z0: number, x1: number, z1: number ): Tile[] {

		const out = new Set<Tile>();
		for ( let z = z0; ; ) {

			let down = Infinity;
			for ( let x = x0; ; ) {

				const t = this.tileAt( x, z );
				if ( t ) out.add( t );
				const side = t ? sideOf( t.level ) : sideOf( 0 ), edge = ( v: number ): number => ( Math.floor( ( v + this.size / 2 ) / side ) + 1 ) * side - this.size / 2;
				down = Math.min( down, edge( z ) );
				if ( edge( x ) > x1 ) break;
				x = edge( x );

			}
			if ( down > z1 ) return [ ...out ];
			z = down;

		}

	}

	give( tile: Tile, bytes: ArrayBuffer ): void {

		this.read.set( tile, new Read( tile, bytes, this.size ) );
		if ( this.read.size > this.keeps ) this.read.delete( this.read.keys().next().value! );

	}

	/** What the ground is at a place; null where there is none, or none was given. */
	at( x: number, z: number ): Readonly<Stood> | null {

		const t = this.tileAt( x, z );
		if ( ! t ) return null;
		let found = this.asked( t, x, z );
		// ( a tile begins in the cell before it and ends in its last: what lies over that end is the next one's. Of a rock that hangs over other ground the tile may know the ground alone )
		const cell = cellOf( t.level ), side = sideOf( t.level ), within = ( v: number ): boolean => ( ( v + this.size / 2 ) % side + side ) % side < side - cell;
		if ( found && within( x ) && within( z ) ) return this.stood;
		for ( let k = 1; k < 4; k ++ ) {

			const next = this.tileAt( x + ( k & 1 ) * cell, z + ( k >> 1 ) * cell ), { high, loose } = this.stood;
			if ( ! next || next === t || ! this.asked( next, x, z ) ) continue;
			if ( found && high > this.stood.high ) { this.stood.high = high; this.stood.loose = loose; }
			found = true;

		}
		return found ? this.stood : null;

	}

	private asked( t: Tile, x: number, z: number ): boolean {

		let here = this.read.get( t );
		if ( ! here ) { if ( ! this.take ) return false; const bytes = this.take( t ); if ( bytes.byteLength !== bytesOf( t ) ) throw new Error( `ground: a tile of ${ bytes.byteLength } bytes, not ${ bytesOf( t ) }` ); this.give( t, bytes ); here = this.read.get( t )!; }
		return here.at( x, z, this.stood );

	}

}
