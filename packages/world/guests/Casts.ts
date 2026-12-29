// The shade of the world's guests ( Guest.ts ): what moves is in none of the light's own maps, which hold what stands still. So all of
// them are drawn into two maps along the sun's way, and what they hide is taken from the light that was laid on ( render/light/casts.wgsl ).
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type GpuView, type Kit } from '../../render/detail/index.ts';
import { cross, unit, type Vec } from '../../render/light/index.ts';
import code from './cast.wgsl?raw';
import type { Guest, Lit, Moment } from './Guest.ts';

/** texels across a map; how far the fine one may reach from the middle of what it holds, metres, and the wide one from the eye; how much farther than what they hold they reach, texels */
const TEXELS = 2048, FINE = 5, WIDE = 60, EDGE = 32;

interface Ball { at: Vec; far: number }

export class Casts {

	private readonly depth: GpuTexture;
	private readonly views: GpuView[];
	private readonly numbers: GpuBuffer;
	private readonly toClips: GpuBuffer[];
	private readonly rows: GpuBuffer[];
	private any = false;
	/** what they leave of the light, for a guest that takes more of it ( Guest.ts `Lit` ) */
	readonly maps: { code: string; bindings: Bindings };

	constructor( private readonly kit: Kit ) {

		this.depth = kit.texture( 'guests as the sun sees them', 'depth32float', [ TEXELS, TEXELS, 2 ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.views = [ 0, 1 ].map( ( k ) => this.depth.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } ) );
		this.numbers = kit.uniform( 'guests, casts', new Float32Array( 32 ) );
		this.toClips = [ 0, 1 ].map( ( k ) => kit.buffer( `guests, cast ${ k }`, 64, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.rows = [ 0, 1 ].map( ( k ) => kit.buffer( `guests, cast ${ k }, by rows`, 64, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.maps = { code, bindings: { casts_: this.numbers, castMaps: this.depth } };

	}

	/** Draws those of them that are near. `half`: half the sun's width, as a slope. */
	draw( guests: readonly Guest[], { still: { eye }, toward }: Moment, half: number ): void {

		const { kit, views, numbers, toClips, rows: byRows } = this, off = ( { at, far }: Ball ): number => Math.max( 0, Math.hypot( at[ 0 ] - eye[ 0 ], at[ 1 ] - eye[ 1 ], at[ 2 ] - eye[ 2 ] ) - far );
		const casting = guests.map( ( guest ) => ( { guest, balls: guest.cast ? guest.round?.() ?? [] : [] } ) ).filter( ( { balls } ) => balls.length > 0 ), near = casting.flatMap( ( { balls } ) => balls ).filter( ( b ) => off( b ) < WIDE ).sort( ( a, b ) => off( a ) - off( b ) );
		if ( this.any && near.length === 0 ) kit.device.queue.writeBuffer( numbers, 0, new Float32Array( 32 ) );
		this.any = near.length > 0;
		if ( ! this.any ) return;
		const u = unit( cross( [ 0, 1, 1e-6 ], toward ) ), v = cross( toward, u ), dot = ( a: Vec, b: Vec ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
		// ( the fine one holds the nearest and whoever fits in beside it )
		const spans = ( balls: readonly Ball[], most: number ): [ number, number ][] | null => {

			let span: [ number, number ][] | null = null;
			for ( const { at, far } of balls ) {

				const own = [ u, v, toward ].map( ( axis ) => [ dot( axis, at ) - far, dot( axis, at ) + far ] as [ number, number ] ), held: [ number, number ][] = span ?? own, both = held.map( ( [ a, b ], k ) => [ Math.min( a, own[ k ][ 0 ] ), Math.max( b, own[ k ][ 1 ] ) ] as [ number, number ] );
				if ( span && Math.max( both[ 0 ][ 1 ] - both[ 0 ][ 0 ], both[ 1 ][ 1 ] - both[ 1 ][ 0 ] ) > 2 * most ) continue;
				span = both;

			}
			return span;

		}, told = new Float32Array( 32 ), maps = [ spans( near, FINE ), spans( near, WIDE ) ];
		kit.submit( 'guests as the sun sees them', ( encoder ) => maps.forEach( ( span, k ) => {

			if ( ! span ) return;
			const [ [ a0, a1 ], [ b0, b1 ], [ c0, c1 ] ] = span, wide = Math.max( a1 - a0, b1 - b0, 0.5 ) / 2 * TEXELS / ( TEXELS - 2 * EDGE ), flat = 2 * wide / TEXELS, deep = c1 - c0 + 0.2;
			// ( its texels stay where they are while it follows them )
			const [ x, y ] = [ ( a0 + a1 ) / 2, ( b0 + b1 ) / 2 ].map( ( m ) => Math.round( m / flat ) * flat ), rows = [ [ ...u.map( ( n ) => n / wide ), - x / wide ], [ ...v.map( ( n ) => n / wide ), - y / wide ], [ ...toward.map( ( n ) => - n / deep ), ( c1 + 0.1 ) / deep ] ];
			told.set( [ ...rows.flat(), 1, flat, deep, half ], k * 16 );
			kit.device.queue.writeBuffer( toClips[ k ], 0, Float32Array.from( [ 0, 1, 2, 3 ].flatMap( ( c ) => [ rows[ 0 ][ c ], rows[ 1 ][ c ], rows[ 2 ][ c ], c === 3 ? 1 : 0 ] ) ) );
			kit.device.queue.writeBuffer( byRows[ k ], 0, Float32Array.of( ...rows.flat(), 1, 0, 0, 0 ) );
			const pass = encoder.beginRenderPass( { label: 'guests as the sun sees them', colorAttachments: [], depthStencilAttachment: { view: views[ k ], depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } } );
			for ( const { guest } of casting ) guest.cast!( pass, { toClip: toClips[ k ], rows: byRows[ k ], flat, k } );
			pass.end();

		} ) );
		kit.device.queue.writeBuffer( numbers, 0, told );

	}

	/** Takes what they hide from the picture that has just been lit. */
	shade( { light, seen, sum }: Lit ): void {

		if ( this.any ) light.casts( { code: code + 'fn leftOf( p: vec3f, toward: vec3f ) -> f32 { return leftBy( p, toward ); }\n', bindings: this.maps.bindings }, seen, sum );

	}

}
