// The water that falls free over the brinks of a shore's or a brook's ground (falls.wgsl).
import { BUFFER, type GpuBuffer, type RenderPass } from '../detail/Gpu.ts';
import { wide } from './Heaven.ts';
import type { Block, Drawer, Given, Kernels, Work } from './Kernels.ts';
import type { Vec } from './View.ts';

/** The numbers of falls.wgsl that a place may change. */
export interface FallsKind {
	/** how high a steep step must be for water to fall down it and not run, metres */
	high: number;
	/** the volume of a parcel, m³, and of how many there is room: more than ever are in the air at once, or the oldest are lost */
	parcel: number;
	room: number;
	size: number;
	small: number;
	throws: number;
	fair: number;
	ropes: number;
	roped: number;
	loose: number;
	pulses: number;
	late: number;
	far: number;
	seed: number;
}
const KIND: FallsKind = { high: 0.22, parcel: 4e-7, room: 1 << 20, size: 0.004, small: 0.0022, throws: 0.5, fair: 6.5, ropes: 0.042, roped: 0.85, loose: 0.12, pulses: 0.35, late: 0.12, far: 12, seed: 71 };

/**
 * The sides of cells over which water falls: where the ground goes down steeply, side after side, by more than `high` in all. The two numbers of each: its cell, and to which
 * side it lies: 0 east, 1 west, 2 north, 3 south.
 */
export function brinksOf( bed: Float32Array, [ w, h ]: readonly [ number, number ], cell: number, high: number ): Uint32Array {

	const out: number[] = [];
	for ( const [ way, step, lines, apart, first, long ] of [ [ 0, 1, h, w, 0, w ], [ 1, - 1, h, w, w - 1, w ], [ 2, w, w, 1, 0, h ], [ 3, - w, w, 1, ( h - 1 ) * w, h ] ] as const ) for ( let line = 0; line < lines; line ++ ) {

		const from = first + line * apart, at = ( k: number ) => bed[ from + Math.min( Math.max( k, 0 ), long - 1 ) * step ];
		for ( let k = 0, begun = 0; k < long; k ++ ) {

			// (steep: over two cells together, for a rock's edge may lie anywhere in one)
			if ( at( k ) - at( k + 1 ) > 0.5 * cell && Math.max( at( k ) - at( k + 2 ), at( k - 1 ) - at( k + 1 ) ) > 2.5 * cell ) continue;
			if ( at( begun ) - at( k ) > high ) for ( let q = begun; q < k; q ++ ) out.push( from + q * step, way );
			begun = k + 1;

		}

	}
	return Uint32Array.from( out );

}

/** How falling water is drawn (falling.wgsl). */
export interface FallsLook {
	/** the drops that a parcel comes apart into, and the least radius that one is shown with, metres */
	parts: number;
	least: number;
	/** how long a picture is lit, seconds */
	shutter: number;
	whole: readonly [ number, number ];
	spreads: readonly [ number, number ];
}
const LOOK: FallsLook = { parts: 24, least: 0.0005, shutter: 1 / 48, whole: [ 0.03, 0.26 ], spreads: [ 0.002, 0.009 ] };
const WHITE: Vec = [ 0.95, 0.965, 0.97 ];
/** Over a picture that holds light times what hides, and that. */
const OVER = { color: { operation: 'add', srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { operation: 'add', srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } as const;

export class Falls {

	/** the parcels and the drops that they throw up, as spray.wgsl has its drops */
	readonly drops: { list: GpuBuffer; count: number };
	/** what has come down of late on each cell of the water (carry.wgsl `landed`) */
	readonly landed: GpuBuffer;
	/** and since the small waves last looked (ripples.wgsl), who clear it */
	readonly struck: GpuBuffer;
	/** what comes up again round where it went down (carry.wgsl `boil`) */
	get boil(): GpuBuffer { return this.boils[ 0 ]; }
	/** the box of air that it falls through, metres */
	readonly from: Vec;
	readonly to: Vec;
	readonly kind: FallsKind;
	private readonly brinks: GpuBuffer;
	private readonly count: number;
	/** of each brink: where it lies, and how high the ground stands before it and behind it, metres */
	private readonly sides: Float32Array;
	private readonly owed: GpuBuffer;
	private readonly rows: GpuBuffer;
	/** which places are taken, for a picture */
	private readonly crowd: GpuBuffer;
	private readonly taken: GpuBuffer;
	private readonly shown: GpuBuffer;
	private readonly hits: GpuBuffer;
	private readonly late: GpuBuffer;
	private readonly wells: GpuBuffer;
	private readonly boils: [ GpuBuffer, GpuBuffer ];
	private step = 0;

	/** `bed`: the ground's height in each cell; `wells`: what wells up there anyway, m/s. */
	constructor( private readonly kernels: Kernels, private readonly corner: readonly [ number, number ], private readonly cells: readonly [ number, number ], private readonly cell: number, brinks: Uint32Array, bed: Float32Array, wells: Float32Array, kind: Partial<FallsKind> = {} ) {

		const { kit } = kernels, n = cells[ 0 ] * cells[ 1 ];
		this.kind = { ...KIND, ...kind };
		this.count = brinks.length / 2;
		const least = [ Infinity, Infinity, Infinity ], most = [ - Infinity, - Infinity, - Infinity ], span = Math.round( 1.3 / cell ), out = [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ];
		for ( let k = 0; k < brinks.length; k += 2 ) {

			const i = brinks[ k ], [ dx, dy ] = out[ brinks[ k + 1 ] ], x = i % cells[ 0 ], y = Math.floor( i / cells[ 0 ] );
			for ( const s of [ 0, span ] ) {

				const p = [ x + s * dx, y + s * dy ].map( ( q, a ) => Math.min( Math.max( q, 0 ), cells[ a ] - 1 ) ), at = [ corner[ 0 ] + p[ 0 ] * cell, corner[ 1 ] + p[ 1 ] * cell, bed[ p[ 1 ] * cells[ 0 ] + p[ 0 ] ] ];
				for ( let a = 0; a < 3; a ++ ) {

					least[ a ] = Math.min( least[ a ], at[ a ] );
					most[ a ] = Math.max( most[ a ], at[ a ] );

				}

			}

		}
		this.sides = new Float32Array( brinks.length * 2 );
		for ( let k = 0; k < brinks.length; k += 2 ) {

			const i = brinks[ k ], [ dx, dy ] = out[ brinks[ k + 1 ] ], x = i % cells[ 0 ], y = Math.floor( i / cells[ 0 ] );
			let low = bed[ i ];
			for ( let s = 1; s * cell < 0.4; s ++ ) {

				const u = x + s * dx, v = y + s * dy;
				if ( u >= 0 && v >= 0 && u < cells[ 0 ] && v < cells[ 1 ] ) low = Math.min( low, bed[ v * cells[ 0 ] + u ] );

			}
			this.sides.set( [ corner[ 0 ] + x * cell, corner[ 1 ] + y * cell, bed[ i ], low ], 2 * k );

		}
		this.from = least.map( ( q ) => q - 0.4 ) as unknown as Vec;
		this.to = most.map( ( q ) => q + 0.4 ) as unknown as Vec;
		this.brinks = kit.filled( 'brinks', brinks, BUFFER.STORAGE );
		this.owed = kit.buffer( 'water about to fall', this.count * 8 );
		this.rows = kit.buffer( 'rows of falling water', ( Math.ceil( this.count / 64 ) + 1 ) * 8 );
		this.drops = { list: kit.buffer( 'falling water', this.kind.room * 32 ), count: this.kind.room };
		this.crowd = kit.buffer( 'crowds of falling water', this.kind.room / 64 * 8 );
		this.taken = kit.buffer( 'falling water to draw', this.kind.room * 4 );
		this.shown = kit.buffer( 'how much falling water to draw', 16, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_DST | BUFFER.COPY_SRC );
		this.hits = kit.buffer( 'water come down', n * 4 );
		this.late = kit.buffer( 'water come down of late', n * 4 );
		this.landed = kit.buffer( 'water come down, for the foam', n * 4 );
		this.struck = kit.buffer( 'water come down, for the ripples', n * 4 );
		this.boils = [ kit.buffer( 'water that comes up', n * 8 ), kit.buffer( 'water that comes up after', n * 8 ) ];
		this.wells = kit.filled( 'wells', wells, BUFFER.STORAGE );

	}

	/** what a m³ of it hides, m², as it is drawn */
	get hides(): number { return Math.PI * this.kind.size ** 2 * Math.cbrt( LOOK.parts ) / this.kind.parcel; }

	/** After a step of the water: what went over its brinks in it leaves, all that is in the air goes on, and what comes down is given back to `outer`. */
	go( work: Work, dt: number, { last, next, bed, outer }: { last: GpuBuffer; next: GpuBuffer; bed: GpuBuffer; outer: GpuBuffer } ): void {

		const { kernels, corner, cells, cell, count, brinks, owed, rows, drops, hits, late: landed, landed: told, struck, wells, kind: { high: _, ...kind } } = this, k = ( entry: string ) => kernels.kernel( 'falls.wgsl', entry );
		const P: Block = { ...kind, cells, cell, dt, corner, step: this.step ++ }, given: Given = { P, brinks, last, next, bed, owed, rows, drops: drops.list, hits, wells, outer, landed, told, struck, boil: this.boils[ 0 ], boils: this.boils[ 1 ] };
		work.run( k( 'tally' ), given, count / 64 ).run( k( 'chain' ), given, 1 ).run( k( 'leave' ), given, count / 64 ).each( k( 'fly' ), given, drops.count );
		work.each( k( 'well_up' ), given, cells[ 0 ] * cells[ 1 ] ).each( k( 'give' ), given, cells[ 0 ] * cells[ 1 ] );
		this.boils.reverse();

	}

	/** Makes ready what `draw` draws, of all that is in the air now. */
	gather( work: Work, { parts }: Pick<FallsLook, 'parts'> = LOOK ): this {

		const { kernels, crowd, taken, shown, drops, kind: { high: _, ...kind }, cells, cell, corner } = this, k = ( entry: string ) => kernels.kernel( 'falls.wgsl', entry ), given: Given = { P: { ...kind, cells, cell, dt: 0, corner, step: this.step }, drops: drops.list, crowd, taken, shown };
		kernels.kit.device.queue.writeBuffer( shown, 0, new Uint32Array( [ 6 * parts, 0, 0, 0 ] ) );
		work.each( k( 'poll' ), given, drops.count ).run( k( 'queue' ), given, 1 ).each( k( 'gather' ), given, drops.count );
		return this;

	}

	/** How many parcels have gone over a brink so far, and how many are in the air as `gather` last found it, with the small drops. */
	async told(): Promise<{ gone: number; flying: number }> {

		const { kit } = this.kernels, [ rows, shown ] = await Promise.all( [ kit.read( this.rows ), kit.read( this.shown ) ] );
		return { gone: new Uint32Array( rows )[ rows.byteLength / 4 - 2 ], flying: new Uint32Array( shown )[ 1 ] };

	}

	/** The box round the brinks that water has gone over so far and off which it falls further than `high`; null: there are none. */
	async found( high = 0.5 ): Promise<{ from: Vec; to: Vec } | null> {

		const { kernels: { kit }, sides, count } = this, owed = new Float32Array( await kit.read( this.owed ) ), least = [ Infinity, Infinity, Infinity ], most = [ - Infinity, - Infinity, - Infinity ];
		for ( let k = 0; k < count; k ++ ) {

			const [ x, y, top, low ] = sides.subarray( 4 * k, 4 * k + 4 );
			// (a brink that has let any water go is owed a part of a parcel)
			if ( owed[ 2 * k ] === 0 || top - low < high ) continue;
			for ( const [ a, q ] of [ x, y, low ].entries() ) least[ a ] = Math.min( least[ a ], q );
			for ( const [ a, q ] of [ x, y, top ].entries() ) most[ a ] = Math.max( most[ a ], q );

		}
		return least[ 0 ] < Infinity ? { from: least as unknown as Vec, to: most as unknown as Vec } : null;

	}

	/**
	 * What of it a picture shows, among all that stands there: what `gather` found.
	 *
	 * @param given the eye as `E` and the light in the air that it falls through (aloft.wgsl)
	 * @param mirror as the still water mirrors it, in a picture that is wider by the eye's own margin
	 */
	draw( pass: RenderPass, set: ( drawer: Drawer, given: Given ) => void, given: Given, { turn, mirror = false, look = {} }: { turn: number; mirror?: boolean; look?: Partial<FallsLook> } ): void {

		const { parts, least, shutter, whole, spreads } = { ...LOOK, ...look };
		set( this.kernels.drawer( 'falling.wgsl', { targets: [ { format: 'rgba16float', blend: OVER } ], depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } } ), { D: { white: [ ...wide( WHITE ), least ], parts, pass_now: turn, shutter, mirror: mirror ? 1 : 0, whole, spreads }, drops: this.drops.list, taken: this.taken, ...given } );
		pass.drawIndirect( this.shown, 0 );

	}

	destroy(): void {

		for ( const b of [ this.brinks, this.owed, this.rows, this.crowd, this.taken, this.shown, this.drops.list, this.hits, this.late, this.landed, this.struck, this.wells, ...this.boils ] ) b.destroy();

	}

}
