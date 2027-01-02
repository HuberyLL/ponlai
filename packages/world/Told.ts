// What the graphics card tells of each picture: how long it worked on it, how full the lists of what is drawn were, whether any
// water was seen. It is heard some pictures later, and nothing ever waits for it.
import { BUFFER, COUNTS, type Encoder, type GpuBuffer, type Kit, type Picks, type QuerySet } from '../render/detail/index.ts';

/** where in `said` the times lie, the counts of what was seen of the sea and of other water, how near that and the nearest thing lay, and what the lists tell, bytes (what queries answer begins at a multiple of 256) */
const WATER = 256, NEARS = 272, LISTS = 512, LIST = 32;
/** water that was near is so for so many pictures more: it may be hidden for a moment */
const STAYS = 30;
/** how many answers may be on their way; a picture over that is not asked of */
const AT_ONCE = 6;
const NOTHING = '@compute @workgroup_size( 1 ) fn main() {}';

export class Told {

	/** how long the card was at a picture, from its first pass to its last and with what it waited for the script in between, milliseconds; 0 where it does not tell */
	time = 0;
	/** how full the fullest list was, as a share of its room; more than 1: something was left out of the picture */
	full = 0;
	/** how many pictures ago water was seen, and how many ago the sea */
	dry = 0;
	inland = 0;
	/** how near water was seen in the last pictures, metres over the ground */
	nearest = 0;
	/** how near anything was seen in the last picture that is told of, metres, but for what lies deep under water */
	near = 0;
	private farther = 0;
	/** what the picture's own pixels tell of that ( light/sunken.wgsl ) */
	readonly nears: GpuBuffer;
	/** is called for each picture that is told of */
	heard: ( ( told: Told ) => void ) | null = null;
	/** the sea, and other water */
	readonly water: QuerySet;
	private readonly times: QuerySet | null;
	private readonly kit: Kit;
	private readonly lists: readonly Picks[];
	private readonly said: GpuBuffer;
	private readonly spare: GpuBuffer[] = [];
	private made = 0;
	private sent: GpuBuffer | null = null;

	constructor( kit: Kit, lists: readonly Picks[] ) {

		this.kit = kit;
		this.lists = lists;
		this.water = kit.device.createQuerySet( { label: 'water seen', type: 'occlusion', count: 2 } );
		this.times = kit.device.features.has( 'timestamp-query' ) ? kit.device.createQuerySet( { label: 'times', type: 'timestamp', count: 2 } ) : null;
		this.nears = kit.buffer( 'what is nearest', 8, BUFFER.STORAGE | BUFFER.COPY_SRC | BUFFER.COPY_DST );
		this.said = kit.buffer( 'said', LISTS, BUFFER.RESOLVE | BUFFER.COPY_SRC );

	}

	/** Before all that the card does for a picture: its clock begins. */
	begin(): void {

		if ( ! this.times ) return;
		// ( a pass in which nothing is done is left out by some browsers, and its times with it )
		const how = { label: 'begins', timestampWrites: { querySet: this.times, beginningOfPassWriteIndex: 0 } };
		this.kit.submit( 'begins', ( encoder ) => { const pass = encoder.beginComputePass( how ); this.kit.compute( 'begins', NOTHING ).run( pass, {}, 1 ); pass.end(); } );

	}

	/** What the picture's last pass is told. */
	get last(): object {

		return this.times ? { timestampWrites: { querySet: this.times, endOfPassWriteIndex: 1 } } : {};

	}

	/** Behind all passes of a picture; `ask` follows once it is submitted. */
	take( encoder: Encoder ): void {

		const { said, lists, kit } = this;
		this.sent = this.spare.pop() ?? ( this.made < AT_ONCE ? kit.buffer( `told ${ this.made ++ }`, LISTS + LIST * lists.length, BUFFER.MAP_READ | BUFFER.COPY_DST ) : null );
		if ( ! this.sent ) return;
		if ( this.times ) encoder.resolveQuerySet( this.times, 0, 2, said, 0 );
		encoder.resolveQuerySet( this.water, 0, 2, said, WATER );
		encoder.copyBufferToBuffer( said, 0, this.sent, 0, LISTS );
		encoder.copyBufferToBuffer( this.nears, 0, this.sent, NEARS, 8 );
		encoder.clearBuffer( this.nears );
		lists.forEach( ( { counts }, k ) => encoder.copyBufferToBuffer( counts, 0, this.sent!, LISTS + k * LIST, LIST ) );

	}

	ask(): void {

		const { sent, lists } = this;
		if ( ! sent ) return;
		this.sent = null;
		void sent.mapAsync( 1 ).then( () => {

			const data = sent.getMappedRange(), [ from, to ] = new BigUint64Array( data, 0, 2 ), [ sea, other ] = new BigUint64Array( data, WATER, 2 ), n = new Uint32Array( data, LISTS );
			this.time = this.times && to > from ? Number( to - from ) / 1e6 : 0;
			this.inland = sea > 0n ? 0 : this.inland + 1;
			this.dry = sea + other > 0n ? 0 : this.dry + 1;
			const [ near, any ] = [ ...new Uint32Array( data, NEARS, 2 ) ].map( ( v ) => 1e6 / v );
			this.near = any;
			if ( near <= this.nearest || ++ this.farther > STAYS ) { this.nearest = near; this.farther = 0; }
			this.full = Math.max( ...lists.map( ( { room }, k ) => {

				const of = ( at: number ): number => n[ k * LIST / 4 + at / 4 ], share = Math.max( of( COUNTS.most ) / Math.max( of( COUNTS.each ), 1 ), of( COUNTS.places ) / room.places, room.late ? of( COUNTS.late ) / room.late : 0 );
				return of( COUNTS.full ) ? Math.max( 1.1, share ) : share;

			} ) );
			sent.unmap();
			this.spare.push( sent );
			this.heard?.( this );

		}, () => {} );

	}

}
