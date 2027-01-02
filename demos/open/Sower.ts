// Has the ground round the eye sown by workers ( packages/world/things/Sowing.ts ), beside what draws the pictures: which patch, and when, Things.ts says.
import type { Built, Sows } from '../../packages/world/index.ts';
import { type Cooked, type Cut, Cuts, type Lived, lot, MAP, type Ones, PATCH, type Patch, readTiles, type Seeds, SORTS, type Sown, STAND, TOP, WIDEST } from '../../packages/world/data.ts';

/** What a worker is told first: where the world's files are, and all that is known of it; then a patch at a time, and it answers under the same number. */
export interface Begin { place: string; size: number; sea: number; list: ArrayBuffer; /** where each tile lies in tiles.small, for a world that is kept small */ places: ArrayBuffer | null; seeds: Seeds; sheets: [ number[], number[] ]; spirit: ArrayBuffer | null; lived: { told: Lived[ 'told' ]; bytes: ArrayBuffer } | null; things: number[]; half: [ number, number ][]; heights: Int16Array }
export interface Ask { k: number; patch: Patch; cut: Cut }
export interface Answer { k: number; sown?: Sown; /** how long it took, without the files, milliseconds */ ms?: number; error?: string }

/** So many workers, of the cores there are, and so many patches each has before it: one in hand, and the ground of the next on its way. */
const HANDS = 5, EACH = 3;
/** a tile that reaches so much higher than its land has a rock in the air over it, metres */
const HANGS = 100;
/** how far a thing that does not tell of it is taken to reach to its sides, of the ball it lies in */
const WITHIN = 0.62;

export interface Given { place: string; cooked: Cooked; built: Built; list: ArrayBuffer; places: ArrayBuffer | null; heights: Float32Array; above: Uint8Array; rivers: Float32Array; spirit: ArrayBuffer | null; lived: Lived }

export class Sower implements Sows {

	readonly kinds: Sows[ 'kinds' ];
	readonly built: Ones;
	readonly hands: number;
	/** for a tool: how long each crowd's patches took, and how many there were */
	readonly took = [ [ 0, 0 ], [ 0, 0 ], [ 0, 0 ] ];
	private readonly workers: Worker[];
	/** those that have failed as a whole, and why */
	private readonly lost = new Map<Worker, Error>();
	private readonly waiting = new Map<number, { worker: Worker; crowd: number; done: ( sown: Sown ) => void; fail: ( e: Error ) => void }>();
	private readonly cuts: Cuts;
	private readonly size: number;
	private readonly heights: Float32Array;
	private asked = 0;
	/** the top of what hangs in the air, by the square of the ground's widest tiles it is over */
	private readonly hangs = new Map<number, number>();

	constructor( { place, cooked: { size, sea }, built: { things }, list, places, heights, above, rivers, spirit, lived }: Given ) {

		const names = new Map<string, number[]>();
		things.forEach( ( t, k ) => { const name = t.name.replace( /-\d+$/, '' ); names.set( name, [ ...names.get( name ) ?? [], k ] ); } );
		const kinds = Object.fromEntries( SORTS.flatMap( ( s ) => s.kinds ).map( ( { kind } ) => [ kind, names.get( kind ) ?? [] ] ) ), of = ( crowd: number ): number[] => SORTS.filter( ( s ) => s.crowd === crowd ).flatMap( ( s ) => s.kinds ).flatMap( ( { kind } ) => kinds[ kind ] );
		const { told, stands } = lived, lacks = [ ...new Set( [ ...Object.keys( kinds ), ...told.kinds ] ) ].filter( ( kind ) => ! names.has( kind ) );
		if ( lacks.length ) console.warn( `world: nobody has built ${ lacks.join( ', ' ) }` );
		// ( of several of one kind each place has its own )
		const which = told.kinds.map( ( kind ) => names.get( kind ) ?? [] ), there = Array.from( { length: told.stands }, ( _, k ) => k * STAND ).filter( ( o ) => which[ stands[ o ] ].length ), thing = ( o: number ): number => { const all = which[ stands[ o ] ]; return all[ Math.floor( lot( Math.floor( stands[ o + 1 ] ), Math.floor( stands[ o + 3 ] ), 77 ) * all.length ) ]; };
		this.built = { count: there.length, read( k, out ) { const o = there[ k ]; out.thing = thing( o ); out.x = stands[ o + 1 ]; out.y = stands[ o + 2 ]; out.z = stands[ o + 3 ]; out.turn = stands[ o + 4 ]; out.size = stands[ o + 5 ]; out.nx = out.nz = 0; } };
		this.kinds = [ [ ...new Set( [ ...of( 0 ), ...told.kinds.flatMap( ( _, k ) => told.stands ? which[ k ] : [] ) ] ) ], [ ...new Set( of( 1 ) ) ] ];
		this.size = size;
		this.heights = heights;
		this.cuts = new Cuts( size, above, rivers );
		for ( const { level, i, j, high } of readTiles( new Float64Array( list ) ) ) if ( level === TOP && high - this.land( i * WIDEST - size / 2, j * WIDEST - size / 2, WIDEST )[ 1 ] > HANGS ) this.hangs.set( i * 65536 + j, high );
		const sheetsOf = ( all: readonly number[] ): number[] => things.map( ( _, k ) => Math.max( 0, all.indexOf( k ) ) );
		// ( put together as readLived takes it apart )
		const all = [ lived.stands, lived.pieces, lived.plots ], bytes = new Float32Array( all.reduce( ( n, a ) => n + a.length, 0 ) );
		all.reduce( ( at, a ) => { bytes.set( a, at ); return at + a.length; }, 0 );
		const begin: Begin = {
			place: new URL( place, location.href ).href, size, sea: sea ?? - 1e4, list, places, seeds: { kinds, reach: things.map( ( t ) => t.ball[ 3 ] ) }, sheets: [ sheetsOf( this.kinds[ 0 ] ), sheetsOf( this.kinds[ 1 ] ) ], spirit,
			lived: { told: { ...told, sites: [] }, bytes: bytes.buffer }, things: which.map( ( all ) => all[ 0 ] ?? - 1 ), half: things.map( ( t ) => t.half ?? [ t.ball[ 3 ] * WITHIN, t.ball[ 3 ] * WITHIN ] ),
			// ( in whole metres, which is enough to know a rock that hangs in the air )
			heights: Int16Array.from( heights.subarray( 0, MAP * MAP ) ),
		};
		const many = Math.max( 2, Math.min( HANDS, navigator.hardwareConcurrency - 3 ) );
		this.hands = many * EACH;
		this.workers = Array.from( { length: many }, () => {

			const worker = new Worker( new URL( './sowWorker.ts', import.meta.url ), { type: 'module' } );
			worker.onmessage = ( { data: { k, sown, ms = 0, error } }: MessageEvent<Answer> ) => {

				const own = this.waiting.get( k );
				if ( ! own ) return;
				this.waiting.delete( k );
				this.took[ own.crowd ][ 0 ] += ms;
				this.took[ own.crowd ][ 1 ] ++;
				if ( sown ) own.done( sown ); else own.fail( new Error( error ) );

			};
			// ( the others go on: what this one has before it is not sown )
			worker.onerror = ( event ) => {

				const error = new Error( `sowing: ${ event.message }` );
				this.lost.set( worker, error );
				for ( const [ k, own ] of this.waiting ) if ( own.worker === worker ) { this.waiting.delete( k ); own.fail( error ); }

			};
			worker.postMessage( begin );
			return worker;

		} );

	}

	/** How low and how high the land lies in a square, as its coarsest map has it. */
	private land( x: number, z: number, side: number ): [ number, number ] {

		const on = ( v: number ): number => Math.min( MAP - 1, Math.max( 0, Math.floor( ( v / this.size + 0.5 ) * MAP ) ) ), i1 = on( x + side ), j1 = on( z + side );
		let low = Infinity, high = - Infinity;
		for ( let j = on( z ); j <= j1; j ++ ) for ( let i = on( x ); i <= i1; i ++ ) { const y = this.heights[ j * MAP + i ]; low = Math.min( low, y ); high = Math.max( high, y ); }
		return [ low, high ];

	}

	span( x: number, z: number, side: number ): [ number, number ] {

		const [ low, high ] = this.land( x, z, side ), on = ( v: number ): number => Math.floor( ( v + this.size / 2 ) / WIDEST );
		return [ low, Math.max( high, this.hangs.get( on( x + side / 2 ) * 65536 + on( z + side / 2 ) ) ?? - Infinity ) ];

	}

	sow( patch: Patch ): Promise<Sown> {

		// ( always the same worker for the same kilometre: it has read the ground of it )
		const square = ( v: number ): number => Math.floor( v * PATCH[ patch.crowd ] / 1024 ), i = square( patch.i ), j = square( patch.j ), cut = this.cuts.of( patch );
		return new Promise( ( done, fail ) => {

			const k = this.asked ++, worker = this.workers[ ( i + 2 * j ) % this.workers.length ], lost = this.lost.get( worker );
			if ( lost ) { fail( lost ); return; }
			this.waiting.set( k, { worker, crowd: patch.crowd, done, fail } );
			worker.postMessage( { k, patch, cut } satisfies Ask, [ cut.above.buffer, cut.rivers.buffer ] );

		} );

	}

}
