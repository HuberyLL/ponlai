// The stand-in stones of the cove, which only show what the water does with them: the ground's own conversation makes the real ones,
// and the light's lights them. Each point's light is worked out once, before the pictures.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type Kit, type RenderPass } from '../../../packages/render/detail/index.ts';
import type { Vec } from '../../../packages/render/light/index.ts';
import { into, NEARER, pour, wide, type Block, type Drawer, type Given, type SkyOverWater, type Kernels, type SeenAs, type Shade, type StandingBy } from '../../../packages/render/sea/index.ts';

/** A stone stood somewhere: turned (degrees) and stretched, with its own moss, brightness and the height above which woods grow on it; `lit`: it is a fire, of that light. */
export interface Copy { at: Vec; scale: Vec; turn: number; moss: number; light: number; wood?: number; lit?: Vec }
/** The numbers of its points one after another, as Stone.load finds them. */
export interface StoneFile { points: number; faces: number }

export class Stone {

	private constructor( readonly count: number, readonly corners: number, readonly points: GpuBuffer, readonly ways: GpuBuffer, readonly tints: GpuBuffer, readonly faces: GpuBuffer, readonly box: readonly [ Vec, Vec ] ) {}

	static async load( kit: Kit, address: string, name: string ): Promise<Stone> {

		const { points, faces } = await fetch( `${ address }stones/${ name }.json` ).then( ( r ) => r.json() as Promise<StoneFile> ), data = await fetch( `${ address }stones/${ name }.bin` ).then( ( r ) => r.arrayBuffer() );
		const keep = ( label: string, part: ArrayBufferView, usage = 0 ) => {

			const buffer = kit.buffer( label, part.byteLength, BUFFER.STORAGE | BUFFER.COPY_DST | usage );
			pour( kit, buffer, part );
			return buffer;

		}, four = ( i: number ) => new Float32Array( data, i * points * 16, points * 4 ), places = four( 0 ), tints = four( 2 ), low = [ 1e9, 1e9, 1e9 ], high = [ - 1e9, - 1e9, - 1e9 ];
		for ( let i = 0; i < places.length; i += 4 ) {

			for ( let k = 0; k < 3; k ++ ) {

				low[ k ] = Math.min( low[ k ], places[ i + k ] );
				high[ k ] = Math.max( high[ k ], places[ i + k ] );

			}
			tints.set( wide( [ tints[ i ], tints[ i + 1 ], tints[ i + 2 ] ] ), i );

		}
		return new Stone( points, faces * 3, keep( 'stone points', places ), keep( 'stone ways', four( 1 ) ), keep( 'stone tints', tints ), keep( 'stone faces', new Uint32Array( data, 3 * points * 16, faces * 3 ), BUFFER.INDEX ), [ low as unknown as Vec, high as unknown as Vec ] );

	}

	/** The part of the shader's bindings that is the stone itself. */
	get given(): { points: GpuBuffer; ways: GpuBuffer; tints: GpuBuffer } {

		const { points, ways, tints } = this;
		return { points, ways, tints };

	}

}

interface Stood { stone: Stone; numbers: Block; glow: GpuBuffer; corners: Vec[] }

const D = Math.PI / 180, SIDE = 2048, ROUND = 256, DISC = 12;

export class Stones implements StandingBy {

	readonly seen: readonly SeenAs[] = [ 'standing', 'twin', 'sunken' ];
	readonly low: number;
	private readonly all: Stood[];

	constructor( private readonly kernels: Kernels, private readonly level: number, kinds: readonly { stone: Stone; copies: readonly Copy[] }[] ) {

		this.all = kinds.flatMap( ( { stone, copies } ) => copies.map( ( { at, scale, turn, moss, light, wood = 1e9, lit = [ 0, 0, 0 ] } ) => {

			const c = Math.cos( turn * D ), s = Math.sin( turn * D ), corners = Array.from( { length: 8 }, ( _, i ): Vec => {

				const [ x, y, z ] = [ 0, 1, 2 ].map( ( k ) => stone.box[ i >> k & 1 ][ k ] * scale[ k ] );
				return [ at[ 0 ] + c * x - s * y, at[ 1 ] + s * x + c * y, at[ 2 ] + z ];

			} );
			return { stone, corners, numbers: { at: [ ...at, turn * D ], scale: [ ...scale, level ], own: [ moss, light, wood, stone.count ], lit: [ ...lit, - 1e9 ] }, glow: kernels.kit.buffer( 'stone glow', stone.count * 16 ) };

		} ) );
		this.low = Math.min( ...this.all.flatMap( ( { corners } ) => corners.map( ( c ) => c[ 2 ] ) ) );

	}

	/** The shade that they throw on the still water within a box ( west, south, east, north ). */
	shade( { toward }: SkyOverWater, [ west, south, east, north ]: readonly [ number, number, number, number ] ): Shade {

		const { kernels, all, level } = this, side = [ east - west, north - south ] as const, map = kernels.kit.texture( 'shade of the stones', 'rgba8unorm', side.map( ( q ) => Math.round( SIDE * q / Math.max( ...side ) ) ), TEXTURE.TARGET | TEXTURE.SAMPLED ), dark = kernels.drawer( 'stones.wgsl', { vertex: 'laid', fragment: 'darkened', targets: [ { format: 'rgba8unorm' } ] } );
		kernels.work( 'shade of the stones' ).draw( { colorAttachments: [ { view: map.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 1, 1, 1, 1 ] } ] }, ( pass, set ) => {

			for ( const { stone, numbers: C } of all ) this.paint( pass, set, dark, stone, { C, B: { toward: [ ...toward, level ], corner: [ west, south ], side }, points: stone.points } );

		} ).go();
		return { map, corner: [ west, south ], side };

	}

	/** Works out what light every point gets and sends back. `deep`: the water's own light; `below`: what lights things in it (WaterDepths.given). */
	async light( heaven: SkyOverWater, deep: Vec, below: Given ): Promise<this> {

		const { kernels, all } = this, { kit } = kernels, hides = kit.texture( 'stones along a ray', 'depth32float', [ SIDE, SIDE ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		const got = all.map( ( { stone } ) => kit.buffer( 'stone light', stone.count * 16 ) ), sunny = all.map( ( { stone } ) => kit.buffer( 'stone sun', stone.count * 4 ) );
		const across = kernels.drawer( 'stones.wgsl', { vertex: 'from_there', fragment: null, depth: NEARER } ), gather = kernels.kernel( 'stones.wgsl', 'gather' ), finish = kernels.kernel( 'stones.wgsl', 'finish' );
		const look = ( toward: Vec, light: readonly number[] ) => {

			const work = kernels.work( 'light the stones' ), R = this.ray( toward, light, deep );
			work.draw( into( [], hides ), ( pass, set ) => {

				for ( const { stone, numbers: C } of all ) this.paint( pass, set, across, stone, { C, R, points: stone.points } );

			} );
			all.forEach( ( { stone, numbers: C }, i ) => work.each( gather, { C, R, ...stone.given, hides, got: got[ i ], sunny: sunny[ i ], sky: heaven.map, smooth_round: heaven.smooth }, stone.count ) );
			work.go();

		};
		// (evenly round the whole sphere: turns by the golden angle, heights step by step)
		for ( let i = 0; i < ROUND; i ++ ) {

			const z = 1 - ( 2 * i + 1 ) / ROUND, a = i * Math.PI * ( 3 - Math.sqrt( 5 ) ), r = Math.sqrt( 1 - z * z );
			look( [ r * Math.cos( a ), r * Math.sin( a ), z ], [ 4 * Math.PI / ROUND, 0, 0, 0 ] );
			if ( i % 32 === 31 ) await kit.device.queue.onSubmittedWorkDone();

		}
		for ( let i = 0; i < DISC; i ++ ) {

			const r = 0.265 * D * Math.sqrt( ( i + 0.5 ) / DISC ), a = i * Math.PI * ( 3 - Math.sqrt( 5 ) ), [ x, y, z ] = heaven.toward, flat = Math.hypot( x, y ), u = r * Math.cos( a ), v = r * Math.sin( a );
			look( [ x - u * y / flat - v * z * x / flat, y + u * x / flat - v * z * y / flat, z + v * flat ], [ 0, 1, DISC, 0 ] );

		}
		const work = kernels.work( 'finish the stones' ), T = { toward: [ ...heaven.toward, 0 ], sunlight: [ ...heaven.sun, 0 ], moss: [ ...wide( [ 0.045, 0.075, 0.02 ] ), 0 ], wood: [ ...wide( [ 0.012, 0.022, 0.010 ] ), 0 ] };
		all.forEach( ( { stone, numbers: C, glow }, i ) => work.each( finish, { C, T, ...stone.given, got: got[ i ], sunny: sunny[ i ], glow, bright: heaven.bright, ...below }, stone.count ) );
		work.go();
		await kit.device.queue.onSubmittedWorkDone();
		for ( const thing of [ hides, ...got, ...sunny ] as ( GpuTexture | GpuBuffer )[] ) thing.destroy();
		return this;

	}

	/** The picture along one direction, as large as it must be to hold them all. */
	private ray( toward: Vec, light: readonly number[], deep: Vec ): Block {

		const n = Math.hypot( ...toward ), d = toward.map( ( q ) => q / n ), side = Math.abs( d[ 2 ] ) < 0.9 ? [ - d[ 1 ], d[ 0 ], 0 ] : [ 0, - d[ 2 ], d[ 1 ] ], m = Math.hypot( ...side ), a = side.map( ( q ) => q / m );
		const b = [ d[ 1 ] * a[ 2 ] - d[ 2 ] * a[ 1 ], d[ 2 ] * a[ 0 ] - d[ 0 ] * a[ 2 ], d[ 0 ] * a[ 1 ] - d[ 1 ] * a[ 0 ] ];
		const spans = [ a, b, d ].map( ( w ) => {

			const at = this.all.flatMap( ( { corners } ) => corners.map( ( c ) => c[ 0 ] * w[ 0 ] + c[ 1 ] * w[ 1 ] + c[ 2 ] * w[ 2 ] ) );
			return [ Math.min( ...at ), Math.max( ...at ) ];

		} ), wideness = 1.02 * Math.max( spans[ 0 ][ 1 ] - spans[ 0 ][ 0 ], spans[ 1 ][ 1 ] - spans[ 1 ][ 0 ] ), deepness = 1.02 * ( spans[ 2 ][ 1 ] - spans[ 2 ][ 0 ] );
		const row = ( w: number[], [ lo, hi ]: number[], size: number, middle: number ) => [ ...w.map( ( q ) => q / size ), middle - ( lo + hi ) / 2 / size ];
		return { a: row( a, spans[ 0 ], wideness / 2, 0 ), b: row( b, spans[ 1 ], wideness / 2, 0 ), d: row( d, spans[ 2 ], deepness, 0.5 ), light, deep: [ ...deep, wideness / SIDE ] };

	}

	private paint( pass: RenderPass, set: ( drawer: Drawer, given: Given ) => void, drawer: Drawer, stone: Stone, given: Given ): void {

		set( drawer, given );
		pass.setIndexBuffer( stone.faces, 'uint32' );
		pass.drawIndexed( stone.corners );

	}

	draw( pass: RenderPass, set: ( drawer: Drawer, given: Given ) => void, how: SeenAs, { E, A }: { E: Block; A: Block } ): void {

		const [ vertex, fragment ] = { standing: [ 'standing', 'seen_there' ], twin: [ 'twin', 'mirrored_there' ], sunken: [ 'sunk', 'seen_below' ] }[ how ], drawer = this.kernels.drawer( 'stones.wgsl', { vertex, fragment, targets: [ { format: 'rgba16float' } ], depth: NEARER } );
		for ( const { stone, numbers: C, glow } of this.all ) this.paint( pass, set, drawer, stone, { C, E, ...( how === 'sunken' ? {} : { A } ), points: stone.points, glows: glow } );

	}

}
