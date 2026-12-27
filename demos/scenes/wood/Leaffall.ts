// Leaves that fall in the wood, one here and one there. Where each is and how it is turned, its number and the
// second say alone: it leaves a crown, swings down to and fro as a card does or turns over and over (Belmonte,
// Eisenberg and Moses, From Flutter to Tumble, 1998), goes with the wind, lands, lies there and is lost in the litter.
//
// They are drawn with the wood's own things and lit with them; only no map of the light knows of them.
import { BUFFER, type GpuBuffer, type Kit } from '../../../packages/render/detail/index.ts';
import { cross, unit, type Vec } from '../../../packages/render/light/index.ts';
import type { DrawList, Place, PlaceView } from './Place.ts';

/** How many there are at the most; the room they fall in, which goes with the camera, metres; how high they begin; and how long each has from one fall to the next, seconds. */
const MOST = 180, SIDE = 22, CROWN = 6, EVERY = 45;
/** How long one is on its way into the litter at the end, seconds, and how deep it goes, metres. */
const SINKS = 5, DEEP = 0.03;
/** How fast the air goes among the stems in a fresh breeze over the crowns, metres a second (breeze.wgsl). */
const AIR = 0.33;

/** Chance number `k` of a fall, from 0 to 1. */
function lot( fall: number, k: number ): number {

	let h = Math.imul( fall * 16 + k + 1, 0x9e3779b1 );
	h = Math.imul( h ^ h >>> 16, 0x85ebca6b );
	h = Math.imul( h ^ h >>> 13, 0xc2b2ae35 );
	return ( ( h ^ h >>> 16 ) >>> 0 ) / 2 ** 32;

}
const between = ( a: number, b: number, k: number ) => a + ( b - a ) * k;
const rising = ( a: number, b: number, x: number ) => {

	const k = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
	return k * k * ( 3 - 2 * k );

};

export class Leaffall {

	private readonly rows: GpuBuffer;
	private readonly numbers = new Float32Array( MOST * 12 );
	private readonly list: DrawList;
	private readonly many: number;
	private round: readonly [ x: number, z: number ] = [ 0, 0 ];

	/** `share`: how many of them fall, up to 1. */
	constructor( private readonly kit: Kit, private readonly place: Place, share: number ) {

		const { falling, meshes } = place.file, kinds = falling ?? [];
		this.many = kinds.length > 0 ? Math.round( MOST * Math.min( share, 1 ) ) : 0;
		this.rows = kit.buffer( 'falling leaves', MOST * 48, BUFFER.VERTEX | BUFFER.COPY_DST );
		// (leaves of one shape one after another, as they are drawn)
		const draws = kinds.map( ( mesh, k ) => ( { mesh, first: this.firstOf( k ), count: this.firstOf( k + 1 ) - this.firstOf( k ) } ) ).filter( ( d ) => d.count > 0 );
		this.list = { instances: this.rows, draws, triangles: draws.reduce( ( n, { mesh, count } ) => n + count * meshes[ mesh ].index[ 1 ] / 3, 0 ) };

	}

	private firstOf( kind: number ): number { return Math.round( this.many * kind / this.place.file.falling!.length ); }

	look( { eye, target }: PlaceView ): void {

		const [ x, , z ] = unit( [ target[ 0 ] - eye[ 0 ], 0, target[ 2 ] - eye[ 2 ] ] );
		this.round = [ eye[ 0 ] + 5 * x, eye[ 2 ] + 5 * z ];

	}

	/** All of them as they are at a second. */
	at( time: number ): DrawList {

		for ( let n = 0; n < this.many; n ++ ) this.fallen( n, time );
		this.kit.device.queue.writeBuffer( this.rows, 0, this.numbers );
		return this.list;

	}

	private fallen( n: number, time: number ): void {

		const { place, round: [ midX, midZ ], numbers } = this, { toward: [ windX, windZ ], strength } = place.breeze;
		const turns = lot( n, 0 ) * 64 + time / EVERY, age = ( turns - Math.floor( turns ) ) * EVERY, fall = n + MOST * ( 1 + Math.floor( turns ) );
		const l = ( k: number ) => lot( fall, k ), within = ( k: number, mid: number ) => mid + ( ( ( ( l( k ) * SIDE - mid ) / SIDE + 0.5 ) % 1 + 1 ) % 1 - 0.5 ) * SIDE;
		const x0 = within( 1, midX ), z0 = within( 2, midZ ), tumbles = l( 3 ) < 0.3, falls = tumbles ? between( 0.95, 1.25, l( 4 ) ) : between( 0.6, 1, l( 4 ) );
		const begins = place.groundAt( x0, z0 ) + CROWN * between( 0.8, 1.2, l( 5 ) ), slides = tumbles ? between( 0.25, 0.55, l( 6 ) ) : 0, spin = between( - 0.9, 0.9, l( 7 ) ), way = 2 * Math.PI * l( 8 );
		// where its middle is, but for its swings
		const along = ( t: number ): [ number, number ] => {

			const blown = AIR * strength * t;
			return [ x0 + windX * blown + Math.cos( way ) * slides * t, z0 + windZ * blown + Math.sin( way ) * slides * t ];

		};
		let lands = CROWN / falls;
		for ( let i = 0; i < 3; i ++ ) lands = ( begins - Math.max( place.groundAt( ...along( lands ) ), place.weather.waterAt( ...along( lands ) ) ) ) / falls;
		const t = Math.min( age, lands ), swings = 1 - rising( lands - 0.6, lands, t ), lies = rising( lands - 0.35, lands, t );
		const [ x, z ] = along( t ), heading = tumbles ? way : way + spin * t, ahead: Vec = [ Math.cos( heading ), 0, Math.sin( heading ) ];
		const wide = between( 0.07, 0.2, l( 9 ) ), phase = 2 * Math.PI * ( between( 0.55, 0.95, l( 6 ) ) * t + l( 10 ) ), over = 2 * Math.PI * ( between( 1.3, 2.3, l( 9 ) ) * t + l( 10 ) );
		// (it lies in the bottom of each swing, and stands up at its ends)
		const tilt = tumbles ? over : 0.85 * Math.sin( phase ) * swings, off = tumbles ? 0 : wide * Math.sin( phase ) * swings, lifts = ( tumbles ? 0.012 * Math.sin( 2 * over ) : - 0.3 * wide * Math.cos( 2 * phase ) ) * swings;
		let faces: Vec = [ - Math.sin( tilt ) * ahead[ 0 ], Math.cos( tilt ), - Math.sin( tilt ) * ahead[ 2 ] ];
		const down = Math.sign( tumbles ? Math.cos( 2 * Math.PI * ( between( 1.3, 2.3, l( 9 ) ) * lands + l( 10 ) ) ) : 1 ) || 1, e = 0.06, px = x + off * ahead[ 0 ], pz = z + off * ahead[ 2 ], floor = place.groundAt( px, pz ), stands = Math.max( floor, place.weather.waterAt( px, pz ) );
		const ground = unit( [ ( floor - place.groundAt( px + e, pz ) ) / e + 0.3 * ( l( 11 ) - 0.5 ), 1, ( floor - place.groundAt( px, pz + e ) ) / e + 0.3 * ( l( 12 ) - 0.5 ) ] );
		faces = unit( [ 0, 1, 2 ].map( ( a ) => between( faces[ a ], ground[ a ] * down, lies ) ) as unknown as Vec );
		// how it is turned on its own face: a tumbling one rolls about its length
		const yaw = tumbles ? heading + Math.PI / 2 : heading + 2 * Math.PI * l( 13 ), length: Vec = [ Math.cos( yaw ), 0, Math.sin( yaw ) ], across = unit( cross( length, faces ) ), long = cross( faces, across );
		const size = between( 0.8, 1.15, l( 14 ) ), y = Math.max( begins - falls * t + lifts, stands + 0.009 ) - DEEP * rising( EVERY - SINKS, EVERY, age );
		[ px, y, pz ].forEach( ( at, a ) => numbers.set( [ long[ a ] * size, faces[ a ] * size, across[ a ] * size, at ], n * 12 + a * 4 ) );

	}

	destroy(): void { this.rows.destroy(); }

}
