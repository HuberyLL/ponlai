// What stands in a place, drawn by the detail system into the maps of what casts shade: each thing as finely as a map can
// tell and no finer, and hardly any that others hide from the light.
//
// A place says what stands there (`stands`) and what each of its materials is; what it draws by itself among them, a ground
// that has a way of its own, it draws in `beside`.
import { BUFFER, COUNTS, Depths, Picks, type Bindings, type Crowd, type Detail, type Encoder, type GpuBuffer, type GpuTexture, type Hiding, type Kit, type RenderPass, type Room, type Seen, type Standing } from '../detail/index.ts';
import type { Fine, FineMap, LampSide, Plane, Which } from './Maps.ts';

export interface Stands {
	readonly detail: Detail;
	/** what each of its materials is (common.wgsl's kinds) */
	readonly kinds: GpuBuffer;
	/** what stands there of some kinds, all that may reach into any of these maps */
	standing( which: Which, maps: readonly FineMap[] ): readonly Standing[] | Crowd;
	/** Draws the rest of it into one map, whose numbers are bound as `map`. */
	beside?( pass: RenderPass, map: FineMap, which: Which, bindings: Bindings ): void;
	/** what stands there that some sides of a lamp may see; where it is not told, the lamps draw all of it copy by copy */
	aside?( sides: readonly LampSide[] ): readonly Standing[] | Crowd;
	/** Draws the rest of it for one of them, whose numbers are bound as `one` (lampfinely.wgsl). */
	besideLamp?( pass: RenderPass, side: LampSide, bindings: Bindings ): void;
}

/** As many maps say together what they need. */
const TOGETHER = 8;
/** How much of it all there is room for (Detail.ts `Room`). */
const ROOM: Room = { queue: 2 ** 22, picks: 2 ** 22, places: 2 ** 21, late: 2 ** 21 };
/** A map's numbers for its drawing, bytes, and how far apart those of two maps lie. */
const LOOK = 96, STRIDE = 256;
/** So many times may things be picked from one asking to the next whether there was room. */
const TALLIES = 2048;
/** So far may what a lamp sees lie from the finest, texels. */
const ROUGH = 1.5;
const ANYWHERE: Plane = [ 0, 0, 0, 1 ];

export class ByDetail implements Fine {

	readonly together = TOGETHER;
	private readonly picks: Picks;
	private readonly looks: GpuBuffer;
	/** what hides others from the light, for maps of each size */
	private readonly by = new Map<number, Depths>();
	/** the maps that are being drawn */
	private now: { depth: GpuTexture; by: Depths; maps: readonly FineMap[]; seen: Seen[]; standing: readonly Standing[] | Crowd; which: Which } | null = null;
	private readonly tally: GpuBuffer;
	/** what was picked since the last asking: things of which kinds, how fine at the finest */
	private tallied: string[] = [];
	private name = '';
	private sides: readonly LampSide[] = [];

	constructor( private readonly gpu: Kit, private readonly place: Stands, room = ROOM ) {

		const kit = gpu;
		this.picks = new Picks( kit, 'maps', room );
		this.looks = kit.buffer( 'maps, their looks', 2 * TOGETHER * STRIDE, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.tally = kit.buffer( 'maps, tallies', TALLIES * COUNTS.bytes );

	}

	begin( to: Encoder, depth: GpuTexture, maps: readonly FineMap[], which: Which ): void {

		const { place, picks, gpu: kit } = this, looks = new ArrayBuffer( 2 * TOGETHER * STRIDE ), size = depth.width;
		for ( const go of [ 1, 2 ] as const ) maps.forEach( ( { toward }, k ) => {

			// (where a corner goes is said by the map itself)
			const at = ( ( go - 1 ) * TOGETHER + k ) * STRIDE;
			new Float32Array( looks, at, 20 ).set( [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, ...toward, 0 ] );
			new Uint32Array( looks, at + 80, 2 ).set( picks.begins( go, k, maps.length ) );

		} );
		kit.device.queue.writeBuffer( this.looks, 0, looks );
		if ( ! this.by.has( size ) ) this.by.set( size, new Depths( kit, size, size, TOGETHER ) );
		const by = this.by.get( size )!, standing = place.standing( which, maps ), seen = maps.map( ( { planes, flat } ): Seen => ( { planes: [ ...planes, ANYWHERE, ANYWHERE ].flat(), eye: [ 0, 0, 0 ], focal: 1, limit: 0, flat } ) );
		this.now = { depth, by, maps, seen, standing, which };
		// (those that go together all have an older map, or the one that goes alone has none)
		if ( maps.every( ( { past } ) => past ) ) {

			maps.forEach( ( { past }, k ) => by.take( to, depth, past!.layer, 1, { into: k, turned: true } ) );
			place.detail.pick( to, picks, standing, seen.map( ( s, k ) => ( { ...s, behind: hidingBy( by, k, maps[ k ].past!.numbers ) } ) ), 1, 0 );

		} else place.detail.pick( to, picks, standing, seen, 0, 0 );
		this.name = `${ which.join( ' ' ) } ${ Math.min( ...maps.map( ( { flat } ) => flat ) ).toFixed( 4 ) }`;

	}

	finish( to: Encoder ): void {

		const { place, picks } = this, { depth, by, maps, seen, standing } = this.now!;
		if ( maps.every( ( { past } ) => past ) ) {

			maps.forEach( ( { layer }, k ) => by.take( to, depth, layer, 1, { into: k, turned: true } ) );
			place.detail.pick( to, picks, standing, seen.map( ( s, k ) => ( { ...s, behind: hidingBy( by, k, maps[ k ].numbers ) } ) ), 2, 0 );

		}
		to.copyBufferToBuffer( picks.counts, 0, this.tally, this.tallied.length % TALLIES * COUNTS.bytes, COUNTS.bytes );
		this.tallied.push( this.name );
		this.now = null;

	}

	draw( pass: RenderPass, k: number, go: 1 | 2, code: string, bindings: Bindings ): void {

		const { place } = this;
		if ( go === 1 ) place.beside?.( pass, this.now!.maps[ k ], this.now!.which, bindings );
		place.detail.draw( pass, this.picks, { buffer: this.looks, offset: ( ( go - 1 ) * TOGETHER + k ) * STRIDE, size: LOOK }, false, go, k, { depth: { format: 'depth16unorm', depthCompare: 'less' }, motion: { code, draws: '', bindings: { ...bindings, kinds: place.kinds } } } );

	}

	get lamps(): boolean { return this.place.aside !== undefined; }

	round( to: Encoder, sides: readonly LampSide[] ): void {

		const { place, picks, gpu: kit } = this, looks = new ArrayBuffer( TOGETHER * STRIDE );
		sides.forEach( ( { at, matrix }, k ) => {

			new Float32Array( looks, k * STRIDE, 20 ).set( [ ...matrix, ...at, 1 ] );
			new Uint32Array( looks, k * STRIDE + 80, 2 ).set( picks.begins( 1, k, sides.length ) );

		} );
		kit.device.queue.writeBuffer( this.looks, 0, looks );
		this.sides = sides;
		place.detail.pick( to, picks, place.aside!( sides ), sides.map( ( { at, planes, size } ): Seen => ( { planes: planes.flat(), eye: at, focal: size / 2, limit: ROUGH } ) ), 0, 0 );
		to.copyBufferToBuffer( picks.counts, 0, this.tally, this.tallied.length % TALLIES * COUNTS.bytes, COUNTS.bytes );
		this.tallied.push( 'round a lamp' );

	}

	side( pass: RenderPass, k: number, code: string, bindings: Bindings ): void {

		const { place } = this, side = this.sides[ k ];
		if ( side.thick ) place.besideLamp?.( pass, side, bindings );
		place.detail.draw( pass, this.picks, { buffer: this.looks, offset: k * STRIDE, size: LOOK }, false, 1, k, { motion: { code, draws: '', bindings: { ...bindings, kinds: place.kinds } } } );

	}

	/** Whether all that was needed since the last asking had room: an error if not, unless it is only `told`. Hands back the most that each kind of asking took: places, and triangles for one map. */
	async check( told = false ): Promise<Record<string, { places: number; triangles: number; full?: boolean }>> {

		const n = new Uint32Array( await this.gpu.read( this.tally ) ), each = COUNTS.bytes / 4, most: Record<string, { places: number; triangles: number; full?: boolean }> = {}, over = new Set<string>();
		this.tallied.slice( - TALLIES ).forEach( ( name, i, all ) => {

			const at = ( this.tallied.length - all.length + i ) % TALLIES * each, full = n[ at + COUNTS.full / 4 ], { places, triangles, ...rest } = most[ name ] ?? { places: 0, triangles: 0 };
			most[ name ] = { places: Math.max( places, n[ at + COUNTS.places / 4 ] ), triangles: Math.max( triangles, ...n.subarray( at + COUNTS.triangles / 4, at + COUNTS.triangles / 4 + 16 ) ), ...rest, ...( full ? { full: true } : {} ) };
			if ( full ) over.add( `${ name }: ${ [ 'queue', 'picks', 'places', 'rounds', 'late' ].filter( ( _, k ) => full & ( 1 << k ) ).join( ', ' ) }` );

		} );
		this.tallied = [];
		if ( over.size > 0 && ! told ) throw new RangeError( `light: too much to pick for the maps: ${ [ ...over ].join( '; ' ) } ${ JSON.stringify( most ) }` );
		return most;

	}

}

/** What an older map, in one of the pictures of `by`, hides from the light: `numbers` say where its places lie. There the nearer has the larger depth, in the map the smaller. */
function hidingBy( by: Depths, layer: number, [ ux, uy, uz, uw, vx, vy, vz, vw, dx, dy, dz, dw ]: readonly number[] ): Hiding {

	return { by, layer, matrix: [ ux, vx, - dx, 0, uy, vy, - dy, 0, uz, vz, - dz, 0, uw, vw, 1 - dw, 1 ], wide: [ Math.hypot( ux, uy, uz ), Math.hypot( vx, vy, vz ) ], deep: Math.hypot( dx, dy, dz ) };

}
