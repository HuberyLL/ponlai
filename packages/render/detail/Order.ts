// Keeps what goes to the graphics card in the order it was asked for, while some of it still waits for its shaders.
//
// A driver takes up to seconds for a shader, and a frame has more than a hundred. Each built where it is first used waits for the one
// before; all begun at once take little longer than the slowest. So a submit is first taken down ( Taken ), which begins every pipeline in
// it, and goes to the card once they are there. Whatever is asked of the card after it waits behind it: other submits, what is written, what
// is read back, what is thrown away. Nothing leaves its place, so the picture is the same, and while nothing waits all goes at once.
//
// The card does one thing after the other, so what is to be shown on time while it draws must not stand behind the whole of a picture. For that
// a page may hold back what it asks for ( `holds` ) and let it go bit by bit ( `lets` ), with what is shown in between ( `ahead` ).
//
// Each submit is a command buffer of its own to the driver, which takes only so many at a time ( 64 on Metal ), hands them on one by one, and
// lets the browser's own process stand still while there are more: it then shows nothing and asks for no picture. A picture has more than
// seventy. So submits are packed and go together. What is written goes before those that are packed already, which is the same to
// them as long as none of them asks for it; where one does, they go first. What they ask for is thrown away once they are gone.
// Whatever has to do with the card's clock goes by itself: a pass that is timed behind others that are not, in one command buffer, is a known fault
// of Apple's driver ( crbug.com/448394568 ), and with it in the pack the card stood still for good.
import type { Device, GpuBuffer } from './Gpu.ts';

/** A pipeline, or one on its way. */
export interface Coming { readonly built: object | null; readonly comes: Promise<void> | null }

interface Call { name: string; args: readonly unknown[]; within: Taken | null }
type Asked = Record<string, ( ...args: readonly unknown[] ) => unknown>;

/** so many submits go together: a few times in a picture, so that the card has begun with it before the script is through */
const TOGETHER = 16;

/** what a group binds, and whose a view is */
const bound = new WeakMap<object, readonly object[]>(), whose = new WeakMap<object, object>();

type Pass = { colorAttachments?: ( { view: object; resolveTarget?: object } | null )[]; depthStencilAttachment?: { view: object }; occlusionQuerySet?: object; timestampWrites?: { querySet: object } };

/** The buffers, textures and query sets that are meant by what a call is told. */
function meant( told: unknown ): readonly object[] {

	if ( typeof told !== 'object' || told === null ) return [];
	const { buffer, texture } = told as { buffer?: object; texture?: object }, { colorAttachments = [], depthStencilAttachment, occlusionQuerySet, timestampWrites } = told as Pass;
	if ( buffer || texture ) return [ ( buffer ?? texture )! ];
	if ( colorAttachments.length || depthStencilAttachment || timestampWrites ) return [ ...colorAttachments.flatMap( ( to ) => to ? [ to.view, to.resolveTarget ] : [] ), depthStencilAttachment?.view, occlusionQuerySet, timestampWrites?.querySet ].flatMap( ( one ) => one ? [ whose.get( one ) ?? one ] : [] );
	return bound.get( told ) ?? [ whose.get( told ) ?? told ];

}

/** Whether any of what calls are told has to do with the card's clock. */
export function timed( told: ReadonlySet<unknown> ): boolean {

	for ( const one of told ) if ( ( one as Pass | null )?.timestampWrites || ( one as { type?: string } | null )?.type === 'timestamp' ) return true;
	return false;

}

/** Stands for an encoder or one of its passes, and takes down what is asked of it. */
export class Taken {

	private readonly calls: Call[] = [];
	/** the pipelines in it that are not there yet, those of its passes too */
	readonly needs: Coming[];
	/** what its calls are told, those of its passes too: among it all that it asks for */
	readonly told: Set<unknown>;

	constructor( needs: Coming[] = [], told = new Set<unknown>() ) { this.needs = needs; this.told = told; }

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
		] ) asks[ name ] = function ( this: Taken, ...args ) { this.calls.push( { name, args, within: null } ); for ( const one of args ) if ( typeof one === 'object' ) this.told.add( one ); };
		for ( const name of [ 'beginComputePass', 'beginRenderPass' ] ) asks[ name ] = function ( this: Taken, ...args ) {

			const within = new Taken( this.needs, this.told );
			this.calls.push( { name, args, within } );
			this.told.add( args[ 0 ] );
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
	private may: ( ( what: string ) => boolean ) | null = null;
	/** submits that go together with the next, what they ask for ( null: nobody knows ), and what is to be thrown away behind them */
	private readonly packed: object[] = [];
	private asked: Set<object> | null = new Set();
	private readonly gone: ( () => void )[] = [];
	private readonly goes: ( commands: object[] ) => void;
	/** what the next submit is told, by who knows it, and whether it goes by itself, as one does that nobody knows anything of */
	private told: ReadonlySet<unknown> | null = null;
	private alone = true;
	/** how often something was submitted to the card itself */
	sends = 0;
	/** what is submitted without a name of its own is called */
	named = 'other';

	/** The one order of a device. */
	static of( device: Device ): Order {

		const order = orders.get( device ) ?? new Order( device );
		orders.set( device, order );
		return order;

	}

	private constructor( device: Device ) {

		const { queue } = device, { submit, writeBuffer, writeTexture, onSubmittedWorkDone } = queue, { createBuffer, createTexture, createBindGroup, createQuerySet } = device;
		this.goes = ( commands ) => { this.sends ++; submit.call( queue, commands ); };
		queue.submit = ( commands ) => {

			const list = [ ...commands ], { told, alone } = this;
			this.put( () => this.pack( list, told, alone ), [], this.named );

		};
		queue.writeBuffer = ( buffer, at, data, from, size ) => {

			if ( ! this.waits ) { if ( this.asks( buffer ) ) this.send(); return writeBuffer.call( queue, buffer, at, data, from, size ); }
			const bytes = kept( data, from, size );
			this.put( () => { if ( this.asks( buffer ) ) this.send(); writeBuffer.call( queue, buffer, at, bytes ); } );

		};
		queue.writeTexture = ( to, data, layout, size ) => {

			const { texture } = to as { texture: object };
			if ( ! this.waits ) { if ( this.asks( texture ) ) this.send(); return writeTexture.call( queue, to, data, layout, size ); }
			const bytes = new Uint8Array( kept( data ) ), place = { ...to, origin: own( ( to as { origin?: object } ).origin ) }, rows = own( layout ), extent = own( size ) as typeof size;
			this.put( () => { if ( this.asks( texture ) ) this.send(); writeTexture.call( queue, place, bytes, rows, extent ); } );

		};
		queue.onSubmittedWorkDone = () => this.later( () => { this.send(); return onSubmittedWorkDone.call( queue ); } );
		device.createBindGroup = ( how ) => {

			const made = createBindGroup.call( device, how );
			bound.set( made, ( how as { entries: { resource: object }[] } ).entries.flatMap( ( { resource } ) => meant( resource ) ) );
			return made;

		};
		// ( and what is made on it is mapped and thrown away behind what still asks for it )
		const thrown = <T extends { destroy(): void }>( made: T ): T => { const { destroy } = made; made.destroy = () => this.put( () => { if ( this.asks( made ) ) this.gone.push( () => destroy.call( made ) ); else destroy.call( made ); } ); return made; };
		device.createQuerySet = ( how ) => thrown( createQuerySet.call( device, how ) );
		device.createTexture = ( how ) => {

			const made = thrown( createTexture.call( device, how ) ), { createView } = made, views = new Map<string, ReturnType<typeof createView>>();
			// ( every picture asks for the same few views of it )
			made.createView = ( seen ) => {

				const name = seen ? JSON.stringify( seen ) : '';
				let view = views.get( name );
				if ( ! view ) { views.set( name, view = createView.call( made, seen ) ); whose.set( view, made ); }
				return view;

			};
			return made;

		};
		device.createBuffer = ( how ) => {

			const made: GpuBuffer = thrown( createBuffer.call( device, how ) ), { mapAsync } = made;
			made.mapAsync = ( mode ) => this.later( () => { this.send(); return mapAsync.call( made, mode ); } );
			return made;

		};

	}

	/** What says of all that is submitted from now on, by its name, whether it may go: what may not stays, and all behind it, till it is let go. */
	set holds( may: ( ( what: string ) => boolean ) | null ) { this.send(); this.may = may; }

	/** What `run` submits asks for nothing but what is among `told`; `alone`: it goes by itself. */
	knows( told: ReadonlySet<unknown> | null, alone: boolean, run: () => void ): void {

		const before = [ this.told, this.alone ] as const;
		[ this.told, this.alone ] = [ told, alone ];
		try { run(); } finally { [ this.told, this.alone ] = before; }

	}

	/** Whether a submit that is packed asks for it, or may. */
	private asks( one: object ): boolean { return this.packed.length > 0 && ( ! this.asked || this.asked.has( one ) ); }

	private pack( commands: readonly object[], told: ReadonlySet<unknown> | null, alone: boolean ): void {

		const { packed } = this;
		if ( alone ) this.send();
		// ( at the latest when the script is through with its task )
		if ( packed.length === 0 ) queueMicrotask( () => this.send() );
		packed.push( ...commands );
		if ( ! told ) this.asked = null; else if ( this.asked ) for ( const one of told ) for ( const thing of meant( one ) ) this.asked.add( thing );
		// ( what is let go part by part goes as it is let )
		if ( alone || packed.length >= TOGETHER || this.may ) this.send();

	}

	/** All that is packed goes to the card. */
	send(): void {

		const { packed, gone } = this;
		if ( packed.length ) this.goes( packed.splice( 0 ) );
		if ( this.asked ) this.asked.clear(); else this.asked = new Set();
		for ( const end of gone.splice( 0 ) ) end();

	}

	/** Whether anything waits, for its shaders or to be let go: what is asked for then stands behind it. */
	get waits(): boolean { return this.line.length > 0 && ! this.passing; }

	/** Whether any of it waits for its shaders. */
	get lacks(): boolean { return this.line.some( ( one ) => ! one.ready ); }

	/** Does it once all that was put before it is done and what it needs is there: at once, if so it is. `what`: the name of a submit, for who lets it go; all else goes with the submit before it. */
	put( go: () => void, needs: readonly Coming[] = [], what = '' ): void {

		const holds = what && ! this.passing ? this.may : null, first = ! this.waits && needs.length === 0;
		if ( first && ( ! holds || holds( what ) ) ) return this.ahead( go );
		const one = { go, ready: needs.length === 0, held: holds ? what : null };
		this.line.push( one );
		if ( ! one.ready ) void Promise.all( needs.map( ( n ) => n.comes ) ).then( () => { one.ready = true; this.on(); } );

	}

	/** Lets go what is held, one after the other, as long as `may` says so of the next. */
	lets( may: ( what: string ) => boolean ): void {

		this.on();
		while ( this.line[ 0 ]?.ready && may( this.line[ 0 ].held! ) ) { this.line[ 0 ].held = null; this.on(); }
		this.send();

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
