// A shore at a moment that the lab has worked out and kept (its state.py): the very water of the pictures that Blender took, so that
// what differs in ours can only come from how it is drawn.
import { BUFFER, type GpuBuffer } from '../../../packages/render/detail/index.ts';
import { everywhere, pour, Waves, WEATHERS, type Coast, type FoamField, type Kernels, type Tiles } from '../../../packages/render/sea/index.ts';

type Pair = [ number, number ];
interface CoastFile {
	time: number;
	foam_time: number;
	ride: Pair;
	shore: { corner: Pair; cells: Pair; cell: number; sides: number[] };
	field: { corner: Pair; cells: Pair; cell: number };
	/** the files beside it, by what they hold */
	parts: Record<string, number>;
	waves: { wind: number; age: number; way: number; ripple: number; narrow: number; gain: number; gust: number; patch: number; swell: [ number, number, number, number ]; depth: number; cut: number };
	foam: { full: number };
	rides: number;
	bubbles?: { count: number; seed: number };
}

export class Saved implements Coast {

	readonly time: number;
	readonly corner: Pair;
	readonly cells: Pair;
	readonly cell: number;
	readonly sides: readonly number[];
	readonly ride: Pair;
	readonly foam: FoamField;
	readonly water: GpuBuffer;
	readonly wet: GpuBuffer;
	readonly silt?: GpuBuffer;
	readonly bubbles?: { list: GpuBuffer; count: number; seed: number };
	/** the drops in the air (spray.wgsl) */
	readonly drops?: { list: GpuBuffer; count: number };

	private constructor( { time, foam_time, ride, shore, field, foam, rides, bubbles }: CoastFile, readonly waves: Waves, private readonly parts: ReadonlyMap<string, GpuBuffer>, private readonly all: Tiles, private readonly none: GpuBuffer ) {

		const part = ( name: string ) => {

			const buffer = parts.get( name );
			if ( ! buffer ) throw new Error( `cove: the shore was kept without its ${ name }` );
			return buffer;

		};
		this.time = time;
		this.ride = ride;
		( { corner: this.corner, cells: this.cells, cell: this.cell, sides: this.sides } = shore );
		this.water = part( 'water' );
		this.wet = part( 'wet' );
		this.foam = { ...field, fades: 1, look: { full: foam.full }, boils: { rides }, time: foam_time, state: part( 'foam' ), ways: parts.get( 'ways' ) ?? none, steps: 0, changed: () => all };
		this.silt = parts.get( 'silt' );
		if ( bubbles && parts.has( 'bubbles' ) ) this.bubbles = { list: part( 'bubbles' ), count: bubbles.count, seed: bubbles.seed };
		const drops = parts.get( 'drops' );
		if ( drops ) this.drops = { list: drops, count: drops.size / 32 };

	}

	static async load( kernels: Kernels, address: string, name: string ): Promise<Saved> {

		const { kit } = kernels, file = await fetch( `${ address }coasts/${ name }.json` ).then( ( r ) => r.json() as Promise<CoastFile> ), parts = new Map<string, GpuBuffer>();
		// (one after the other: a fine field of foam is some hundred megabytes)
		for ( const part of Object.keys( file.parts ) ) {

			const data = await fetch( `${ address }coasts/${ name }/${ part }` ).then( ( r ) => r.arrayBuffer() ), buffer = kit.buffer( `kept ${ part }`, Math.max( data.byteLength, 32 ), BUFFER.STORAGE | BUFFER.COPY_DST | BUFFER.COPY_SRC );
			pour( kit, buffer, new Uint8Array( data ), 1 << 24 );
			parts.set( part, buffer );
			await kit.device.queue.onSubmittedWorkDone();

		}
		const { depth, cut, ...weather } = file.waves, waves = await Waves.draw( kernels, { weather: { ...WEATHERS.trade, ...weather }, seed: 5, depth, cut } );
		return new Saved( file, waves, parts, everywhere( kernels, file.field.cells ), kit.buffer( 'no ways', 16 ) );

	}

	destroy(): void {

		for ( const buffer of this.parts.values() ) buffer.destroy();
		this.none.destroy();
		this.all.list.destroy();
		this.all.groups.destroy();

	}

}
