// All shapes that hold an energy, how they stand, and how their energies go, in one block on the graphics card
// (shape.wgsl `forms`). The few numbers of each energy come first, and are written whenever something happens. What they
// point to lies behind them, is put there once and stays: a body that moves has a million points, and to hand those
// over anew with everything that happens is a stutter.
import type { GpuBuffer, Kit } from '../detail/Gpu.ts';
import { FORM, formsOf, partsOf, type Holding, type Part } from './Held.ts';

/** Bytes to a row of four numbers; and as long as all of it takes up fewer than so many, shapes stay that hold nothing just now (a shader may be handed twice as many at once). */
const ROW = 16, PLENTY = 64e6;

export class Forms {

	block: GpuBuffer;
	/** for so many energies there is room before the parts, and in which row the next of those will begin */
	private room = 32;
	private end = this.room * FORM;
	/** where each part begins that is there, by what it is made of, and how many rows it has */
	private parts = new Map<object, { begins: number; rows: number; stays: boolean }>();

	constructor( private readonly kit: Kit ) {

		this.block = kit.buffer( 'shapes', this.end * ROW );
		this.hold( [] );

	}

	/** All energies there ever are. */
	hold( all: readonly Holding[] ): void {

		const { queue } = this.kit.device, asked = new Map( all.flatMap( partsOf ).map( ( part ) => [ part.of, part ] ) ), fresh = [ ...asked.values() ].filter( ( { of } ) => ! this.parts.has( of ) ).map( ( part ) => ( { part, rows: part.rows() } ) );
		const more = fresh.reduce( ( n, { rows } ) => n + rows.length / 4, 0 );
		if ( all.length > this.room || ( this.end + more ) * ROW > this.block.size ) this.move( all.length, asked, more );
		for ( const { part: { of, stays }, rows } of fresh ) {

			queue.writeBuffer( this.block, this.end * ROW, rows );
			this.parts.set( of, { begins: this.end, rows: rows.length / 4, stays } );
			this.end += rows.length / 4;

		}
		queue.writeBuffer( this.block, 0, formsOf( all, ( of ) => this.parts.get( of )!.begins ) );

	}

	/** Into a wider block, with room for `more` rows. Of what nothing is made of any more only shapes come along, for they are likely to be asked for again. */
	private move( many: number, asked: ReadonlyMap<object, Part>, more: number ): void {

		const { kit, block: old, parts } = this, wide = ( all: typeof parts ) => [ ...all.values() ].reduce( ( n, { rows } ) => n + rows, 0 ) * ROW;
		const kept = new Map( [ ...parts ].filter( ( [ of, { stays } ] ) => stays || asked.has( of ) ) ), stay = wide( kept ) < PLENTY ? kept : new Map( [ ...kept ].filter( ( [ of ] ) => asked.has( of ) ) );
		while ( this.room < many ) this.room *= 2;
		this.end = this.room * FORM;
		this.parts = new Map( [ ...stay ].map( ( [ of, part ] ) => {

			const begins = this.end;
			this.end += part.rows;
			return [ of, { ...part, begins } ];

		} ) );
		this.block = kit.buffer( 'shapes', Math.ceil( 1.25 * ( this.end + more ) ) * ROW );
		if ( stay.size > 0 ) kit.submit( 'shapes', ( encoder ) => { for ( const [ of, { begins, rows } ] of stay ) encoder.copyBufferToBuffer( old, begins * ROW, this.block, this.parts.get( of )!.begins * ROW, rows * ROW ); } );
		old.destroy();

	}

	destroy(): void { this.block.destroy(); }

}
