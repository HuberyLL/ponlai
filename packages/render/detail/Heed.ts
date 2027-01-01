// How finely each thing is drawn for what the last pictures have shown of it (heed.wgsl).
import type { Picks, Seen } from './Detail.ts';
import { BUFFER, type Encoder, type GpuBuffer, type GpuTexture, type Kit } from './Gpu.ts';
import format from './format.wgsl?raw';
import code from './heed.wgsl?raw';

/** how many things can be told apart; the shader's hash has as many values */
const SLOTS = 65536;
/** the order in which the sixteen pixels of a square are asked, so that each picture's lie far from the last one's */
const TURNS = [ 0, 10, 2, 8, 5, 15, 7, 13, 1, 11, 3, 9, 4, 14, 6, 12 ];

export class Heeds {

	private readonly kit: Kit;
	private readonly uniform: GpuBuffer;
	private readonly counted: GpuBuffer;
	private readonly known: GpuBuffer;
	private turn = 0;

	constructor( kit: Kit ) {

		this.kit = kit;
		this.uniform = kit.buffer( 'heed', 128, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.counted = kit.buffer( 'pixels of things', SLOTS * 4 );
		this.known = kit.buffer( 'known of things', SLOTS * 8 );

	}

	/** Before `Detail.pick` takes the first `count` of `of`'s places for this view. */
	judge( encoder: Encoder, nodes: GpuBuffer, of: Picks, count: number, { planes, eye, focal }: Seen, strays: number ): void {

		const data = new ArrayBuffer( 128 ), w = new Float32Array( data ), u = new Uint32Array( data );
		w.set( planes ?? Array.from( { length: 24 }, ( _, k ) => k % 4 === 3 ? 1 : 0 ) );
		w.set( [ eye[ 0 ], eye[ 1 ], eye[ 2 ], focal ], 24 );
		u.set( [ count, TURNS[ this.turn ++ % 16 ] ], 28 );
		w[ 30 ] = strays;
		this.kit.device.queue.writeBuffer( this.uniform, 0, data );
		const pass = encoder.beginComputePass( { label: 'judge' } );
		this.kit.compute( 'judge', format + code, 'judge' ).run( pass, { heed: this.uniform, places: of.places, nodes, known: this.known }, Math.ceil( count / 64 ) );
		pass.end();

	}

	/** After all of them are drawn: `ids` is which triangle each pixel sees. */
	mark( encoder: Encoder, of: Picks, ids: GpuTexture ): void {

		const pass = encoder.beginComputePass( { label: 'mark' } ), { counted, known } = this;
		this.kit.compute( 'mark', format + code, 'mark' ).run( pass, { heed: this.uniform, places: of.places, picks: of.picks, counted, ids }, Math.ceil( ids.width / 32 ), Math.ceil( ids.height / 32 ) );
		this.kit.compute( 'sum', format + code, 'sum' ).run( pass, { counted, known }, SLOTS / 64 );
		pass.end();

	}

}
