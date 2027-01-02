// The clouds' shapes at hand, in bricks of cells that looks ask for and find ready (stock.wgsl, bake.wgsl).
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';

type V2 = readonly [ number, number ];
const SHELVES = 8, KINDS = 2, BRICK = 16, FILLED = 15, FINEST = 5, REACH = 150e3;
/**
 * For what the air carries, and for the rows of small clouds: so many shelves farther on a look asks than its step tells; how large what
 * a cell shows still is, against the cell; between which heights they are kept, m; and how many bricks a shelf has at most each way:
 * beyond them a look goes on to the next one. Between two cells some of what a cloud has is lost, and more so of small ones: the finer
 * cells make up for that.
 */
const AIRS = [ { finer: 0, sees: 1, from: 0, to: 16e3, wide: 128 }, { finer: - 0.5, sees: 1.8, from: 3600, to: 5700, wide: 256 } ] as const;
/** m that folds rise in the clouds' own second, and in a layer; and the share of a cell that they may lag behind. */
const RISES = [ 0.8, 0.35 ], LAG = 0.5;
/** The clouds' own seconds in which weather changes hardly at all: no brick with cloud stays longer. */
const WEATHER = 4;
/** Between two shelves some looks ask the one and some the other, over so much of the way (glance.wgsl). */
const BAND = 0.3;
/** So many more bricks are worked out at once where looks know nothing at all without them: seldom, and then all of the picture waits for them (glance.wgsl, `by_kind`). */
const FIRSTS = 512;
/** Numbers of the uniform: twelve for each shelf, then the rest. */
const WORDS = SHELVES * KINDS * 12 + 24;
export interface StockOptions { /** layers of 1024 bricks */ deep?: number; finer?: readonly number[]; sees?: readonly number[] }
interface Shelf { side: number; wide: number; rows: number; base: number; first: number }

export class Stock {

	readonly stock: GpuTexture;
	readonly table: GpuBuffer;
	readonly homes: GpuBuffer;
	readonly free: GpuBuffer;
	/** how many bricks the table tells of, and how many the stock can hold */
	readonly places: number;
	readonly room: number;
	private readonly shelves: Shelf[] = [];
	private readonly slots: readonly [ number, number, number ];
	private readonly S: GpuBuffer;
	private readonly numbers = new ArrayBuffer( WORDS * 4 );

	private readonly finer: readonly number[];
	private readonly sees: readonly number[];

	constructor( private readonly kit: Kit, { deep = 36, finer = AIRS.map( ( a ) => a.finer ), sees = AIRS.map( ( a ) => a.sees ) }: StockOptions = {} ) {

		this.finer = finer;
		this.sees = sees;
		let first = 0;
		AIRS.forEach( ( { from, to, wide: most }, n ) => {

			for ( let k = 0; k < SHELVES; k ++ ) {

				// how far off the last look is that asks this shelf (a step is a four-hundredth of the distance)
				const side = FILLED * FINEST * 2 ** k, reach = Math.min( FINEST * 400 * 2 ** ( k + 1 + BAND / 2 - finer[ n ] ), REACH ), wide = Math.min( 2 ** Math.ceil( Math.log2( 2 * ( reach / side + 1.2 ) ) ), most ), base = Math.floor( from / side );
				// ( nothing near by is higher than it is far )
				const rows = Math.ceil( Math.min( to, from + reach + side ) / side ) - base + 1;
				this.shelves.push( { side, wide, rows, base, first } );
				first += wide * wide * rows;

			}

		} );
		this.places = first;
		this.slots = [ 32, 32, deep ];
		this.room = 32 * 32 * deep;
		this.stock = kit.texture( 'clouds, shapes at hand', 'rg8unorm', this.slots.map( ( n ) => n * BRICK ), TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.table = kit.buffer( 'clouds, where shapes are', first * 8 );
		this.homes = kit.buffer( 'clouds, whose shapes', this.room * 16 );
		this.free = kit.buffer( 'clouds, room for shapes', ( this.room + 2 ) * 4 );
		this.S = kit.buffer( 'clouds, shelves', WORDS * 4, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	/**
	 * Where the shelves are in a frame: round the eye, each on its own air, which has gone so far, m. `lasts`: the clouds' own seconds from
	 * frame to frame; `parts`: how many sheets ride on each air, the ice's too; `heights`: m between which the rows are, and the ice.
	 * Tells how many frames a brick stands at most.
	 */
	set( frame: number, eye: V2, gone: readonly V2[], lasts: number, parts: readonly number[], heights: readonly number[] ): number {

		const f = new Float32Array( this.numbers ), u = new Uint32Array( this.numbers ), i = new Int32Array( this.numbers ), stands = Math.min( Math.max( WEATHER / Math.max( lasts, 1e-6 ), 6 ), 120 );
		this.shelves.forEach( ( { side, wide, rows, base, first }, n ) => {

			const [ x, y ] = gone[ Math.floor( n / SHELVES ) ], corner = [ Math.floor( ( eye[ 0 ] - x ) / side ) - wide / 2, Math.floor( ( eye[ 1 ] - y ) / side ) - wide / 2 ];
			f.set( [ corner[ 0 ] * side + x, corner[ 1 ] * side + y, base * side, side ], n * 12 );
			i.set( corner, n * 12 + 4 );
			u.set( [ first, wide, rows ], n * 12 + 6 );

		} );
		const at = SHELVES * KINDS * 12;
		u.set( [ ...this.slots, frame ], at );
		f.set( [ ...heights, ...this.finer, 0, 0, ...this.sees, 0, 0, ...RISES.map( ( v ) => Math.min( Math.max( LAG * FINEST / Math.max( v * lasts, 1e-6 ), 6 ), 120 ) ), stands, 0 ], at + 4 );
		u.set( [ ...parts, 0 ], at + 20 );
		this.kit.device.queue.writeBuffer( this.S, 0, this.numbers );
		return stands;

	}

	/** For a report, by shelves: how many bricks are in the stock that looks came by in the last frames; and of those worked out in that time, how many have cloud, and how many none. */
	async used( frame: number ): Promise<string> {

		const homes = new Uint32Array( await this.kit.read( this.homes ) ), many = this.shelves.map( () => 0 );
		for ( let n = 0; n < homes.length; n += 4 ) if ( homes[ n ] > 0 && frame - homes[ n + 1 ] < 45 ) many[ this.shelves.reduce( ( at, s, k ) => s.first < homes[ n ] ? k : at, 0 ) ] ++;
		const table = new Uint32Array( await this.kit.read( this.table ) ), done = [ many.map( () => 0 ), many.map( () => 0 ) ];
		this.shelves.forEach( ( { first, wide, rows }, k ) => {

			for ( let n = first; n < first + wide * wide * rows; n ++ ) if ( table[ 2 * n ] > 0 && frame - table[ 2 * n + 1 ] < 45 ) done[ ( table[ 2 * n ] & 0x3ffff ) >= 2 ? 0 : 1 ][ k ] ++;

		} );
		const told = ( all: readonly number[] ) => [ 0, 1 ].map( ( k ) => all.slice( k * SHELVES, ( k + 1 ) * SHELVES ).join( ' ' ) ).join( ' | ' );
		return `${ told( many ) }; done with cloud ${ told( done[ 0 ] ) }; and without ${ told( done[ 1 ] ) }`;

	}

	/** What a look needs of it. */
	get bindings(): Bindings {

		return { S: this.S, table: this.table, homes: this.homes, stock: this.stock };

	}

	/** Gives the places that no look comes by any more to bricks that are asked for, and works those out: `groups` of them at most. */
	fill( pass: ComputePass, bake: ComputeStep, keep: ComputeStep, pace: ComputeStep, bindings: Bindings, asked: GpuBuffer, groups: number ): void {

		const { S, table, homes, free, stock } = this;
		keep.run( pass, { S, homes, free, asked }, Math.ceil( this.room / 64 ) );
		pace.run( pass, { S, asked, free, B: bindings.B }, 1 );
		bake.run( pass, { ...bindings, asks: asked, S, homes, free, table_out: table, stock_out: stock }, groups + FIRSTS );

	}

	destroy(): void {

		for ( const one of [ this.stock, this.table, this.homes, this.free, this.S ] ) one.destroy();

	}

}
