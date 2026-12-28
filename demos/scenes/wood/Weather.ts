// The weather the wood stands in, as its shaders read it (weather.wgsl, rain.wgsl): how hard it rains and
// which way the rain falls, how wet that has left things, and where water stands.
import { TEXTURE, type Beneath, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../../../packages/render/detail/index.ts';
import { Rain, unit, type Casters, type Vec } from '../../../packages/render/light/index.ts';

/** `hard`: how hard it rains, 0 not at all, 1 a downpour; `ends`: from which second to which that dies out; `wet`: how wet it has left what lies open: up to 0.6 water soaks
 * in, then it stands on things as a film; `shelter`: how much less of that lies under a crown or a leaf; `falls`: which way and
 * how fast a middling drop falls, metres a second; `pools`: whether water stands in the hollows; `time`: the second it is. */
export interface Weathered { hard?: number; ends?: [ from: number, to: number ]; wet?: number; shelter?: number; falls?: Vec; pools?: boolean; time?: number }
/** Where water stands: a square of heights, `across` each way, from one corner on, so many metres apart; and each of the heights with how much of the ground lies under it. */
export interface Pools { corner: [ number, number ]; gap: number; across: number; levels: { at: number; area: number; box: number[] }[] }

const FALLS: Vec = [ - 0.5, - 7.5, 0.9 ];
const NEVER: [ number, number ] = [ 1e8, 1e9 ];
const NONE = - 1000;
/** So many of the heights a side has a square of which only the highest is told. */
const SQUARE = 8;

export class Weather {

	readonly bindings: Bindings;
	private readonly rain: Rain;
	private readonly numbers: GpuBuffer;
	private readonly heights: GpuTexture;
	private now: Weathered = {};
	private drawn = '';

	/** how high water would stand at each point of the square, metres */
	private readonly levels: Float32Array;
	private readonly across: number;
	/** how high it stands at the most over each square of the ground, for what is seen in it */
	readonly highest: Beneath;

	constructor( private readonly kit: Kit, casters: Casters, readonly pools: Pools | undefined, heights: ArrayBuffer | null ) {

		this.levels = heights ? new Float32Array( heights ) : new Float32Array();
		this.across = pools && heights ? pools.across : 1;
		this.rain = new Rain( kit, casters, { size: 2048, levels: [ 9, 40 ].map( ( reach ) => ( { reach, tall: 6 } ) ) } );
		this.numbers = kit.uniform( 'weather', new Float32Array( 16 ) );
		this.heights = kit.texture( 'pools', 'rgba32float', [ this.across, this.across ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		const most = Math.max( 1, Math.ceil( this.across / SQUARE ) );
		this.highest = { map: kit.texture( 'pools, their highest', 'r32float', [ most, most ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '2d', Math.floor( Math.log2( most ) ) + 1 ), corner: pools ? [ pools.corner[ 0 ] - pools.gap / 2, pools.corner[ 1 ] - pools.gap / 2 ] : [ 0, 0 ], cell: SQUARE * ( pools?.gap ?? 1 ) };
		if ( heights ) this.stand( this.levels );
		this.bindings = { weather: this.numbers, pools: this.heights, ...this.rain.bindings };

	}

	/**
	 * How high water stands at each point of the square, metres.
	 *
	 * @param damp three numbers for each: how wet water that runs or splashes there keeps it, and up to which height; down to where the water that stands there reaches
	 */
	stand( levels: Float32Array, damp?: Float32Array ): void {

		const { across } = this, all = new Float32Array( across * across * 4 );
		for ( let i = 0; i < across * across; i ++ ) all.set( [ levels[ i ], damp?.[ 3 * i ] ?? 0, damp?.[ 3 * i + 1 ] ?? NONE, damp?.[ 3 * i + 2 ] ?? NONE ], i * 4 );
		const { map } = this.highest;
		let from = levels, wide = across, step = SQUARE;
		for ( let level = 0, side = map.width; level < map.mipLevelCount; level ++, side = Math.max( side >> 1, 1 ), step = 2 ) {

			// (the last square of a level takes what is left over at its edge too)
			const most = new Float32Array( side * side ).fill( NONE ), at = ( k: number ): number => Math.min( Math.floor( k / step ), side - 1 );
			for ( let y = 0; y < wide; y ++ ) for ( let x = 0, row = at( y ) * side; x < wide; x ++ ) most[ row + at( x ) ] = Math.max( most[ row + at( x ) ], from[ y * wide + x ] );
			this.kit.device.queue.writeTexture( { texture: map, mipLevel: level }, most, { bytesPerRow: side * 4 }, [ side, side ] );
			from = most;
			wide = side;

		}
		this.kit.device.queue.writeTexture( { texture: this.heights }, all, { bytesPerRow: across * 16 }, [ across, across ] );

	}

	/** Whether water stands in the hollows now. */
	get flooded(): boolean { return this.pools !== undefined && this.now.pools === true; }

	/** How high water stands at a place, metres; far below anything where none does. */
	waterAt( x: number, z: number ): number {

		const { pools } = this;
		if ( ! this.flooded || ! pools ) return NONE;
		const [ i, j ] = [ x, z ].map( ( v, a ) => Math.round( ( v - pools.corner[ a ] ) / pools.gap ) );
		return i >= 0 && j >= 0 && i < pools.across && j < pools.across ? this.levels[ j * pools.across + i ] : NONE;

	}

	/** Whether it rains, or has just rained. */
	get falls(): boolean { return ( this.now.hard ?? 0 ) > 0; }

	/** How hard it rains now (weather.wgsl `rainAt`). */
	get rains(): number {

		const { hard = 0, time = 0, ends: [ from, to ] = NEVER } = this.now, k = Math.min( Math.max( ( time - from ) / ( to - from ), 0 ), 1 );
		return hard * ( 1 - k * k * ( 3 - 2 * k ) );

	}

	/** `middle`: what the rain's maps lie round; they are drawn again only when that or the way it falls has changed. */
	set( now: Weathered, middle: Vec, turn = 0 ): void {

		const { falls = FALLS, hard = 0, wet = 0, shelter = 0, time = 0, ends = NEVER } = now, { pools } = this, of = JSON.stringify( [ falls, middle ] );
		this.now = now;
		this.kit.device.queue.writeBuffer( this.numbers, 0, Float32Array.from( [ ...falls, hard, wet, shelter, time, this.flooded ? pools!.across : 0, ...( pools?.corner ?? [ 0, 0 ] ), pools?.gap ?? 1, turn, ...ends ] ) );
		if ( this.drawn === of || ( hard === 0 && wet === 0 ) ) return;
		this.drawn = of;
		this.rain.draw( unit( [ - falls[ 0 ], - falls[ 1 ], - falls[ 2 ] ] ), middle );

	}

	/** Which frame of a picture is drawn next: what is told by chance is told anew in each. */
	turned( turn: number ): void { this.kit.device.queue.writeBuffer( this.numbers, 44, Float32Array.of( turn ) ); }

}
