// The wood's things as the detail system draws them: all that stands there at every hour, for the maps of what casts shade.
//
// A tool outside the repository cuts the place into them (things.json says what is what). They are four, as the light asks
// for them: the ground, what is firm, what is low and what is high.
import { Depths, Detail, COUNTS, BUFFER, Picks, type Bindings, type Encoder, type GpuBuffer, type GpuTexture, type Hiding, type Kit, type RenderPass, type Seen, type Standing } from '../../../packages/render/detail/index.ts';
import type { Fine as Finely, FineMap, Plane, Which } from '../../../packages/render/light/index.ts';

type Packed = Detail[ 'packed' ];
interface FineFile { roots: ( Packed[ 'roots' ][ number ] & { kind: Which[ number ] } )[]; materials: ( Packed[ 'materials' ][ number ] & { of: number } )[] }

/** As many maps say together what they need. */
const TOGETHER = 8;
/** How much of it all there is room for (Detail.ts `Room`). */
const ROOM = { queue: 2 ** 22, picks: 2 ** 22, places: 2 ** 21, late: 2 ** 21 };
/** And for what an eye sees. */
const EYES = { queue: 2 ** 21, picks: 2 ** 20, places: 2 ** 20, late: 2 ** 20 };
/** A map's numbers for its drawing, bytes, and how far apart those of two maps lie. */
const LOOK = 96, STRIDE = 256;
/** So many times may things be picked from one asking to the next whether there was room. */
const TALLIES = 2048;
const ANYWHERE: Plane = [ 0, 0, 0, 1 ];

export class Fine implements Finely {

	readonly together = TOGETHER;
	readonly detail: Detail;
	private readonly picks: Picks;
	private seen: Picks | null = null;
	private readonly looks: GpuBuffer;
	/** what hides others from the light, for maps of each size */
	private readonly by = new Map<number, Depths>();
	/** the maps that are being drawn */
	private now: { depth: GpuTexture; by: Depths; maps: readonly FineMap[]; seen: Seen[]; standing: Standing[] } | null = null;
	private readonly kinds: GpuBuffer;
	private readonly tally: GpuBuffer;
	/** what was picked since the last asking: things of which kinds, how fine at the finest */
	private tallied: string[] = [];
	private name = '';

	private constructor( readonly kit: Kit, readonly file: FineFile, packed: Packed, kinds: readonly number[] ) {

		this.detail = new Detail( kit, packed );
		this.picks = new Picks( kit, 'maps', ROOM );
		this.looks = kit.buffer( 'maps, their looks', 2 * TOGETHER * STRIDE, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.kinds = kit.filled( 'what the materials are', Uint32Array.from( file.materials, ( m ) => kinds[ m.of ] ) );
		this.tally = kit.buffer( 'maps, tallies', TALLIES * COUNTS.bytes );

	}

	/** `kinds`: what each of the place's materials is (common.wgsl). Null where a place has no such things. */
	static async load( kit: Kit, address: string, kinds: readonly number[] ): Promise<Fine | null> {

		const answer = await fetch( `${ address }place/things.json` );
		if ( ! answer.ok ) return null;
		const file = await answer.json() as FineFile, [ nodes, blocks, parts, corners, triangles ] = await Promise.all( [ 'nodes', 'blocks', 'parts', 'corners', 'triangles' ].map( ( name ) => fetch( `${ address }place/things-${ name }.bin` ).then( ( r ) => r.arrayBuffer() ) ) );
		return new Fine( kit, file, { ...file, nodes, blocks, parts, corners: new Uint32Array( corners ), triangles: new Uint32Array( triangles ) }, kinds );

	}

	/** For the eye's pictures, one after another: what one has picked is drawn before the next picks. */
	get eyes(): Picks { return this.seen ??= new Picks( this.kit, 'eye', EYES ); }

	/** What stands there of some kinds. */
	standing( which: Which ): Standing[] {

		return this.file.roots.flatMap( ( { kind }, root ) => which.includes( kind ) ? [ { root, rows: [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0 ] } ] : [] );

	}

	begin( to: Encoder, depth: GpuTexture, maps: readonly FineMap[], which: Which ): void {

		const { detail, picks, kit } = this, looks = new ArrayBuffer( 2 * TOGETHER * STRIDE ), size = depth.width;
		for ( const go of [ 1, 2 ] as const ) maps.forEach( ( { toward }, k ) => {

			// (where a corner goes is said by the map itself)
			const at = ( ( go - 1 ) * TOGETHER + k ) * STRIDE;
			new Float32Array( looks, at, 20 ).set( [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, ...toward, 0 ] );
			new Uint32Array( looks, at + 80, 2 ).set( picks.begins( go, k, maps.length ) );

		} );
		kit.device.queue.writeBuffer( this.looks, 0, looks );
		if ( ! this.by.has( size ) ) this.by.set( size, new Depths( kit, size, size, TOGETHER ) );
		const by = this.by.get( size )!, standing = this.standing( which ), seen = maps.map( ( { planes, flat } ): Seen => ( { planes: [ ...planes, ANYWHERE, ANYWHERE ].flat(), eye: [ 0, 0, 0 ], focal: 1, limit: 0, flat } ) );
		this.now = { depth, by, maps, seen, standing };
		// (those that go together all have an older map, or the one that goes alone has none)
		if ( maps.every( ( { past } ) => past ) ) {

			maps.forEach( ( { past }, k ) => by.take( to, depth, past!.layer, 1, { into: k, turned: true } ) );
			detail.pick( to, picks, standing, seen.map( ( s, k ) => ( { ...s, behind: hidingBy( by, k, maps[ k ].past!.numbers ) } ) ), 1 );

		} else detail.pick( to, picks, standing, seen );
		this.name = `${ which.join( ' ' ) } ${ Math.min( ...maps.map( ( { flat } ) => flat ) ).toFixed( 4 ) }`;

	}

	finish( to: Encoder ): void {

		const { detail, picks } = this, { depth, by, maps, seen, standing } = this.now!;
		if ( maps.every( ( { past } ) => past ) ) {

			maps.forEach( ( { layer }, k ) => by.take( to, depth, layer, 1, { into: k, turned: true } ) );
			detail.pick( to, picks, standing, seen.map( ( s, k ) => ( { ...s, behind: hidingBy( by, k, maps[ k ].numbers ) } ) ), 2 );

		}
		to.copyBufferToBuffer( picks.counts, 0, this.tally, this.tallied.length % TALLIES * COUNTS.bytes, COUNTS.bytes );
		this.tallied.push( this.name );
		this.now = null;

	}

	draw( pass: RenderPass, k: number, go: 1 | 2, code: string, bindings: Bindings ): void {

		this.detail.draw( pass, this.picks, { buffer: this.looks, offset: ( ( go - 1 ) * TOGETHER + k ) * STRIDE, size: LOOK }, false, go, k, { depth: { format: 'depth16unorm', depthCompare: 'less' }, motion: { code, draws: '', bindings: { ...bindings, kinds: this.kinds } } } );

	}

	/** Whether all that was needed since the last asking had room: an error if not, unless it is only `told`. Hands back the most that each kind of asking took: places, and triangles for one map. */
	async check( told = false ): Promise<Record<string, { places: number; triangles: number; full?: boolean }>> {

		const n = new Uint32Array( await this.kit.read( this.tally ) ), each = COUNTS.bytes / 4, most: Record<string, { places: number; triangles: number; full?: boolean }> = {}, over = new Set<string>();
		this.tallied.slice( - TALLIES ).forEach( ( name, i, all ) => {

			const at = ( this.tallied.length - all.length + i ) % TALLIES * each, full = n[ at + COUNTS.full / 4 ], { places, triangles, ...rest } = most[ name ] ?? { places: 0, triangles: 0 };
			most[ name ] = { places: Math.max( places, n[ at + COUNTS.places / 4 ] ), triangles: Math.max( triangles, ...n.subarray( at + COUNTS.triangles / 4, at + COUNTS.triangles / 4 + 16 ) ), ...rest, ...( full ? { full: true } : {} ) };
			if ( full ) over.add( `${ name }: ${ [ 'queue', 'picks', 'places', 'rounds', 'late' ].filter( ( _, k ) => full & ( 1 << k ) ).join( ', ' ) }` );

		} );
		this.tallied = [];
		if ( over.size > 0 && ! told ) throw new RangeError( `wood: too much to pick for the maps: ${ [ ...over ].join( '; ' ) } ${ JSON.stringify( most ) }` );
		return most;

	}

}

/** What an older map, in one of the pictures of `by`, hides from the light: `numbers` say where its places lie. There the nearer has the larger depth, in the map the smaller. */
function hidingBy( by: Depths, layer: number, [ ux, uy, uz, uw, vx, vy, vz, vw, dx, dy, dz, dw ]: readonly number[] ): Hiding {

	return { by, layer, matrix: [ ux, vx, - dx, 0, uy, vy, - dy, 0, uz, vz, - dz, 0, uw, vw, 1 - dw, 1 ], wide: [ Math.hypot( ux, uy, uz ), Math.hypot( vx, vy, vz ) ], deep: Math.hypot( dx, dy, dz ) };

}
