// The shade of the world's guests ( Guest.ts ): what moves is in none of the light's own maps, which hold what stands still. So all of
// them are drawn into maps along the sun's way, and what they hide is taken from the light that was laid on ( render/light/casts.wgsl ). Two maps hold
// those that are near, and two more the large ones that carry others, ships, wherever they are, and whoever is far off, as long as his shade is large enough on the picture to be seen.
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type GpuView, type Kit } from '../../render/detail/index.ts';
import { cross, unit, type Vec } from '../../render/light/index.ts';
import code from './cast.wgsl?raw';
import { MAPS, type Guest, type Lit, type Moment } from './Guest.ts';

/** texels across a map; how far each may reach from the middle of what it holds, metres: of those that are near a fine one and a wide one, of the far and the large the same; how much farther than what they hold they reach, texels */
const TEXELS = 2048, FINE = 5, WIDE = 60, FAR = 250, FARTHEST = 1500, EDGE = 32;
/** how far from the eye one is near, metres; from which reach on one that carries others is large, metres; and how many pixels broad the shade of one is at the least that is far off and still has one: a shade that only ended somewhere would be seen to go out */
const NEAR = 60, LARGE = 4, SEEN = 3;
/** what of a pixel on the nearest of them a texel is at least: one who stands alone would fill a map with strands that nobody sees apart */
const FINEST = 0.5;
/** how near its edge a map is not asked any more ( cast.wgsl ), texels */
const ASKED = 24;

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

		this.depth = kit.texture( 'guests as the sun sees them', 'depth32float', [ TEXELS, TEXELS, MAPS ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		const each = Array.from( { length: MAPS }, ( _, k ) => k );
		this.views = each.map( ( k ) => this.depth.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } ) );
		this.numbers = kit.uniform( 'guests, casts', new Float32Array( MAPS * 16 ) );
		this.toClips = each.map( ( k ) => kit.buffer( `guests, cast ${ k }`, 64, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.rows = each.map( ( k ) => kit.buffer( `guests, cast ${ k }, by rows`, 64, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.maps = { code, bindings: { casts_: this.numbers, castMaps: this.depth } };

	}

	/** Draws those of them whose shade is to be seen. `half`: half the sun's width, as a slope. */
	draw( guests: readonly Guest[], { still: { eye, focal }, toward }: Moment, half: number ): void {

		const { kit, views, numbers, toClips, rows: byRows } = this, off = ( { at, far }: Ball ): number => Math.max( 0, Math.hypot( at[ 0 ] - eye[ 0 ], at[ 1 ] - eye[ 1 ], at[ 2 ] - eye[ 2 ] ) - far );
		const casting = guests.map( ( guest ) => ( { guest, balls: guest.cast ? guest.round?.() ?? [] : [] } ) ).filter( ( { balls } ) => balls.length > 0 ), isNear = ( guest: Guest, ball: Ball ): boolean => ! ( guest.carries && ball.far > LARGE ) && off( ball ) < NEAR;
		const [ near, far ] = [ true, false ].map( ( which ) => casting.flatMap( ( { guest, balls } ) => balls.filter( ( b ) => isNear( guest, b ) === which && ( which || 2 * b.far * focal > SEEN * off( b ) ) ) ).sort( ( a, b ) => off( a ) - off( b ) ) );
		if ( this.any && ! near.length && ! far.length ) kit.device.queue.writeBuffer( numbers, 0, new Float32Array( MAPS * 16 ) );
		this.any = near.length + far.length > 0;
		if ( ! this.any ) return;
		const u = unit( cross( [ 0, 1, 1e-6 ], toward ) ), v = cross( toward, u ), dot = ( a: Vec, b: Vec ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
		// ( the fine one holds the nearest and whoever fits in beside it )
		const spans = ( balls: readonly Ball[], most: number ): [ number, number ][] | null => {

			let span: [ number, number ][] | null = null;
			for ( const { at, far } of balls ) {

				const own = [ u, v ].map( ( axis ) => [ dot( axis, at ) - far, dot( axis, at ) + far ] as [ number, number ] ), held: [ number, number ][] = span ?? own, both = held.map( ( [ a, b ], k ) => [ Math.min( a, own[ k ][ 0 ] ), Math.max( b, own[ k ][ 1 ] ) ] as [ number, number ] );
				if ( span && Math.max( both[ 0 ][ 1 ] - both[ 0 ][ 0 ], both[ 1 ][ 1 ] - both[ 1 ][ 0 ] ) > 2 * most ) continue;
				span = both;

			}
			return span;

		}, told = new Float32Array( MAPS * 16 ), all = [ spans( near, FINE ), spans( near, WIDE ), spans( far, FAR ), spans( far, FARTHEST ) ];
		// ( where a fine one holds them all there is nothing beside it for the wide one )
		for ( const k of [ 1, 3 ] ) if ( `${ all[ k ] }` === `${ all[ k - 1 ] }` ) all[ k ] = null;
		// ( of each map its middle and how far it goes from there; and how far from the middle a ball is )
		const squares: [ x: number, y: number, wide: number ][] = [], from = ( { at }: Ball, [ x, y ]: readonly [ number, number, number ] ): number => Math.max( Math.abs( dot( u, at ) - x ), Math.abs( dot( v, at ) - y ) );
		const maps = all.flatMap( ( span, k ) => {

			if ( ! span ) return [];
			const those = k < 2 ? near : far, [ [ a0, a1 ], [ b0, b1 ] ] = span, least = FINEST * off( those[ 0 ] ) / focal, wide = Math.max( Math.max( a1 - a0, b1 - b0, 0.5 ) / 2 * TEXELS / ( TEXELS - 2 * EDGE ), least * TEXELS / 2 ), flat = 2 * wide / TEXELS;
			// ( its texels stay where they are while it follows them )
			const [ x, y ] = [ ( a0 + a1 ) / 2, ( b0 + b1 ) / 2 ].map( ( m ) => Math.round( m / flat ) * flat ), square = squares[ k ] = [ x, y, wide ];
			// ( it is as deep as all that stands before any part of it; the wide one is asked for no place that the fine one holds, and what stands there shades none beside it )
			const needs = new Set( those.filter( ( ball ) => from( ball, square ) < wide + ball.far && ! ( k % 2 && from( ball, squares[ k - 1 ] ) + ball.far < squares[ k - 1 ][ 2 ] * ( 1 - 2 * ASKED / TEXELS ) ) ) );
			if ( ! needs.size ) return [];
			const ends = [ ...needs ].flatMap( ( { at, far } ) => [ dot( toward, at ) - far, dot( toward, at ) + far ] ), c1 = Math.max( ...ends ), deep = c1 - Math.min( ...ends ) + 0.2;
			const rows = [ [ ...u.map( ( n ) => n / wide ), - x / wide ], [ ...v.map( ( n ) => n / wide ), - y / wide ], [ ...toward.map( ( n ) => - n / deep ), ( c1 + 0.1 ) / deep ] ];
			told.set( [ ...rows.flat(), 1, flat, deep, half ], k * 16 );
			const matrix = Float32Array.from( [ 0, 1, 2, 3 ].flatMap( ( c ) => [ rows[ 0 ][ c ], rows[ 1 ][ c ], rows[ 2 ][ c ], c === 3 ? 1 : 0 ] ) );
			kit.device.queue.writeBuffer( toClips[ k ], 0, matrix );
			kit.device.queue.writeBuffer( byRows[ k ], 0, Float32Array.of( ...rows.flat(), 1, 0, 0, 0 ) );
			return [ { map: { toClip: toClips[ k ], matrix, rows: byRows[ k ], flat, k }, drawn: casting.map( ( { guest, balls } ) => ( { guest, holds: balls.map( ( ball ) => needs.has( ball ) ) } ) ).filter( ( { holds } ) => holds.includes( true ) ) } ];

		} );
		kit.submit( 'guests, sifted for the sun', ( encoder ) => { for ( const { guest } of casting ) guest.sift?.( encoder, maps.map( ( { map } ) => map ), toward ); } );
		for ( const { map, drawn } of maps ) {

			for ( const { guest, holds } of drawn ) guest.pick?.( map, holds );
			kit.submit( 'guests as the sun sees them', ( encoder ) => {

				const pass = encoder.beginRenderPass( { label: 'guests as the sun sees them', colorAttachments: [], depthStencilAttachment: { view: views[ map.k ], depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } } );
				for ( const { guest, holds } of drawn ) guest.cast!( pass, map, holds );
				pass.end();

			} );

		}
		kit.device.queue.writeBuffer( numbers, 0, told );

	}

	/** Takes what they hide from the picture that has just been lit. */
	shade( { light, seen, sum }: Lit ): void {

		if ( this.any ) light.casts( { code: code + 'fn leftOf( p: vec3f, toward: vec3f ) -> f32 { return leftBy( p, toward ); }\n', bindings: this.maps.bindings }, seen, sum );

	}

}
