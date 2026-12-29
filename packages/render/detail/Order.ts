// Keeps what goes to the graphics card in the order it was asked for, while some of it still waits for its shaders.
//
// A driver takes up to seconds for a shader, and a frame has more than a hundred. Each built where it is first used waits for the one
// before; all begun at once take little longer than the slowest. So a submit is first taken down ( Taken ), which begins every pipeline in
// it, and goes to the card once they are there. Whatever is asked of the card after it waits behind it: other submits, what is written, what
// is read back, what is thrown away. Nothing leaves its place, so the picture is the same, and while nothing waits all goes at once.
//
// The card does one thing after the other, so what is to be shown on time while it draws must not stand behind the whole of a picture. For that
// a page may hold back what it asks for ( `holds` ) and let it go bit by bit ( `lets` ), with what is shown in between ( `ahead` ).
import type { Device, GpuBuffer } from './Gpu.ts';

/** A pipeline, or one on its way. */
export interface Coming { readonly built: object | null; readonly comes: Promise<void> | null }

interface Call { name: string; args: readonly unknown[]; within: Taken | null }
type Asked = Record<string, ( ...args: readonly unknown[] ) => unknown>;

/** Stands for an encoder or one of its passes, and takes down what is asked of it. */
export class Taken {

	private readonly calls: Call[] = [];
	/** the pipelines in it that are not there yet, those of its passes too */
	readonly needs: Coming[];

	constructor( needs: Coming[] = [] ) { this.needs = needs; }

	setPipeline( one: Coming ): void {

		if ( ! one.built ) this.needs.push( one );
		this.calls.push( { name: 'setPipeline', args: [ one ], within: null } );

	}

	/** Asks the same of a real one. */
	ask( of: object ): void {

		for ( const { name, args, within } of this.calls ) {

			const got = ( of as Asked )[ name ]( ...( name === 'setPipeline' ? [ ( args[ 0 ] as Coming ).built ] : args ) );
			within?.ask( got as object );

		}

	}

	static {

		const asks = this.prototype as unknown as Asked;
		for ( const name of [
			'copyBufferToBuffer', 'copyBufferToTexture', 'copyTextureToBuffer', 'copyTextureToTexture', 'clearBuffer', 'resolveQuerySet', 'setBindGroup', 'dispatchWorkgroups', 'dispatchWorkgroupsIndirect',
			'setVertexBuffer', 'setIndexBuffer', 'setViewport', 'setScissorRect', 'beginOcclusionQuery', 'endOcclusionQuery', 'draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect', 'end',
		] ) asks[ name ] = function ( this: Taken, ...args ) { this.calls.push( { name, args, within: null } ); };
		for ( const name of [ 'beginComputePass', 'beginRenderPass' ] ) asks[ name ] = function ( this: Taken, ...args ) {

			const within = new Taken( this.needs );
			this.calls.push( { name, args, within } );
			return within;

		};

	}

}

/** The bytes that a write reads, as they are now: whoever wrote them may change them before it goes. */
function kept( data: ArrayBufferView | ArrayBuffer, from = 0, size?: number ): ArrayBuffer {

	const [ whole, at ] = ArrayBuffer.isView( data ) ? [ data.buffer as ArrayBuffer, data.byteOffset ] : [ data, 0 ], each = ( data as { BYTES_PER_ELEMENT?: number } ).BYTES_PER_ELEMENT ?? 1;
	const first = at + from * each;
	return whole.slice( first, size === undefined ? at + data.byteLength : first + size * each );

}

/** What a call is told, as it is now: three.js tells all its calls with the same few objects, and empties them after each. */
const own = ( told?: object ): object => ( Array.isArray( told ) ? [ ...told as unknown[] ] : { ...told } );

const orders = new WeakMap<Device, Order>();

export class Order {

	private readonly line: { go: () => void; ready: boolean; /** what it is, where it goes only when it is let */ held: string | null }[] = [];
	/** what is asked for just now goes at once */
	private passing = false;
	/** What says of all that is submitted from now on, by its name, whether it may go: what may not stays, and all behind it, till it is let go. */
	holds: ( ( what: string ) => boolean ) | null = null;
	/** what is submitted without a name of its own is called */
	named = 'other';

	/** The one order of a device. */
	static of( device: Device ): Order {

		const order = orders.get( device ) ?? new Order( device );
		orders.set( device, order );
		return order;

	}

	private constructor( device: Device ) {

		const { queue } = device, { submit, writeBuffer, writeTexture, onSubmittedWorkDone } = queue, { createBuffer, createTexture } = device;
		queue.submit = ( commands ) => {

			const list = [ ...commands ];
			this.put( () => submit.call( queue, list ), [], this.named );

		};
		queue.writeBuffer = ( buffer, at, data, from, size ) => {

			if ( ! this.waits ) return writeBuffer.call( queue, buffer, at, data, from, size );
			const bytes = kept( data, from, size );
			this.put( () => writeBuffer.call( queue, buffer, at, bytes ) );

		};
		queue.writeTexture = ( to, data, layout, size ) => {

			if ( ! this.waits ) return writeTexture.call( queue, to, data, layout, size );
			const bytes = new Uint8Array( kept( data ) ), place = { ...to, origin: own( ( to as { origin?: object } ).origin ) }, rows = own( layout ), extent = own( size ) as typeof size;
			this.put( () => writeTexture.call( queue, place, bytes, rows, extent ) );

		};
		queue.onSubmittedWorkDone = () => this.later( () => onSubmittedWorkDone.call( queue ) );
		// ( and what is made on it is mapped and thrown away behind what still asks for it )
		const thrown = <T extends { destroy(): void }>( made: T ): T => { const { destroy } = made; made.destroy = () => this.put( () => destroy.call( made ) ); return made; };
		device.createTexture = ( how ) => {

			const made = thrown( createTexture.call( device, how ) ), { createView } = made, views = new Map<string, ReturnType<typeof createView>>();
			// ( every picture asks for the same few views of it )
			made.createView = ( seen ) => {

				const name = seen ? JSON.stringify( seen ) : '';
				let view = views.get( name );
				if ( ! view ) views.set( name, view = createView.call( made, seen ) );
				return view;

			};
			return made;

		};
		device.createBuffer = ( how ) => {

			const made: GpuBuffer = thrown( createBuffer.call( device, how ) ), { mapAsync } = made;
			made.mapAsync = ( mode ) => this.later( () => mapAsync.call( made, mode ) );
			return made;

		};

	}

	/** Whether anything waits, for its shaders or to be let go: what is asked for then stands behind it. */
	get waits(): boolean { return this.line.length > 0 && ! this.passing; }

	/** Whether any of it waits for its shaders. */
	get lacks(): boolean { return this.line.some( ( one ) => ! one.ready ); }

	/** Does it once all that was put before it is done and what it needs is there: at once, if so it is. `what`: the name of a submit, for who lets it go; all else goes with the submit before it. */
	put( go: () => void, needs: readonly Coming[] = [], what = '' ): void {

		const holds = what && ! this.passing ? this.holds : null, first = ! this.waits && needs.length === 0;
		if ( first && ( ! holds || holds( what ) ) ) return this.ahead( go );
		const one = { go, ready: needs.length === 0, held: holds ? what : null };
		this.line.push( one );
		if ( ! one.ready ) void Promise.all( needs.map( ( n ) => n.comes ) ).then( () => { one.ready = true; this.on(); } );

	}

	/** Lets go what is held, one after the other, as long as `may` says so of the next. */
	lets( may: ( what: string ) => boolean ): void {

		this.on();
		while ( this.line[ 0 ]?.ready && may( this.line[ 0 ].held! ) ) { this.line[ 0 ].held = null; this.on(); }

	}

	/** What this asks for goes at once, before all that waits: it may need nothing of that. */
	ahead( run: () => void ): void {

		const { passing } = this;
		this.passing = true;
		try { run(); } finally { this.passing = passing; }

	}

	private later<T>( go: () => Promise<T> ): Promise<T> {

		return this.waits ? new Promise( ( done, fail ) => this.put( () => { go().then( done, fail ); } ) ) : go();

	}

	private on(): void {

		while ( ! this.passing && this.line[ 0 ]?.ready && this.line[ 0 ].held === null ) try { this.ahead( this.line.shift()!.go ); } catch ( error ) { reportError( error ); }

	}

}
