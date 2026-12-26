// Moves the eye through the open world: on foot, in the air, or from above as a game's camera does.
import type { Sight, Vec, OpenWorld } from '../../packages/world/index.ts';

type Way = 'walk' | 'fly' | 'above';
/** how high the eye is over the ground on foot, and how near the ground it may ever come, metres */
const TALL = 1.7, NEAR = 0.5;
/** from above: nearest and farthest, metres, and how far down it looks there, radians */
const RAIL = { near: 8, far: 60, low: 0.26, steep: 0.87 };
const SPEED: Record<Way, number> = { walk: 5, fly: 40, above: 18 };

export class Walker {

	readonly eye: Vec;
	private turn: number;
	private lift: number;
	private way: Way;
	private hour: number;
	private far = 28;
	private readonly on: Vec;
	private readonly pace: Vec = [ 0, 0, 0 ];
	private readonly held = new Set<string>();
	private last = 0;
	private readonly world: OpenWorld;

	constructor( canvas: HTMLCanvasElement, world: OpenWorld, query: URLSearchParams ) {

		const n = ( name: string, or: number ): number => Number( query.get( name ) ?? or );
		this.world = world;
		this.eye = [ n( 'x', 0 ), n( 'y', 200 ), n( 'z', 1500 ) ];
		this.on = [ ...this.eye ];
		this.turn = n( 'turn', 0 );
		this.lift = n( 'lift', - 0.08 );
		this.hour = n( 'hour', 9.2 );
		this.way = ( query.get( 'way' ) as Way | null ) ?? 'walk';
		addEventListener( 'keydown', ( e ) => {

			this.held.add( e.code );
			const way = ( { Digit1: 'walk', Digit2: 'fly', Digit3: 'above' } as Record<string, Way> )[ e.code ];
			if ( way ) this.go( way );

		} );
		addEventListener( 'keyup', ( e ) => this.held.delete( e.code ) );
		addEventListener( 'blur', () => this.held.clear() );
		canvas.addEventListener( 'pointerdown', ( e ) => canvas.setPointerCapture( e.pointerId ) );
		canvas.addEventListener( 'pointermove', ( e ) => {

			if ( ! e.buttons && document.pointerLockElement !== canvas ) return;
			this.turn += e.movementX * 0.0026;
			this.lift = Math.max( - 1.5, Math.min( 1.5, this.lift - e.movementY * 0.0026 ) );

		} );
		canvas.addEventListener( 'wheel', ( e ) => {

			e.preventDefault();
			this.far = Math.max( RAIL.near, Math.min( RAIL.far, this.far * Math.exp( e.deltaY * 0.001 ) ) );

		}, { passive: false } );

	}

	private go( way: Way ): void {

		if ( way === 'above' && this.way !== 'above' ) this.on.splice( 0, 3, ...this.eye );
		this.way = way;

	}

	/** Moves on to the second `now`, and says where the eye is. */
	step( now: number, look: Sight ): void {

		const dt = Math.min( 0.1, now - this.last ), { held, eye, pace, on } = this, key = ( a: string, b: string ): number => ( held.has( a ) ? 1 : 0 ) - ( held.has( b ) ? 1 : 0 );
		this.last = now;
		this.hour = ( this.hour + key( 'BracketRight', 'BracketLeft' ) * dt * 1.2 + 24 ) % 24;
		const fast = held.has( 'ShiftLeft' ) || held.has( 'ShiftRight' ) ? 4 : 1, speed = SPEED[ this.way ] * fast * ( this.way === 'above' ? this.far / 28 : 1 ), ahead = key( 'KeyW', 'KeyS' ), side = key( 'KeyD', 'KeyA' ), up = key( 'KeyE', 'KeyQ' );
		const c = Math.cos( this.turn ), s = Math.sin( this.turn ), l = this.way === 'fly' ? Math.cos( this.lift ) : 1;
		const to: Vec = [ ( s * ahead * l + c * side ) * speed, ( this.way === 'fly' ? Math.sin( this.lift ) * ahead + up : 0 ) * speed, ( - c * ahead * l + s * side ) * speed ];
		for ( let k = 0; k < 3; k ++ ) pace[ k ] += ( to[ k ] - pace[ k ] ) * ( 1 - Math.exp( - dt * 9 ) );
		const { tiles, cooked } = this.world, sea = cooked.sea ?? - 1e4, half = cooked.size / 2 - 20, at = this.way === 'above' ? on : eye;
		for ( let k = 0; k < 3; k ++ ) at[ k ] += pace[ k ] * dt;
		at[ 0 ] = Math.max( - half, Math.min( half, at[ 0 ] ) );
		at[ 2 ] = Math.max( - half, Math.min( half, at[ 2 ] ) );
		// ( on foot one goes round a trunk )
		if ( this.way === 'walk' ) for ( const { at: tree, wide } of this.world.things.large ) {

			const dx = eye[ 0 ] - tree[ 0 ], dz = eye[ 2 ] - tree[ 2 ], r = 0.3 + 0.045 * wide, far = dx * dx + dz * dz;
			if ( far < r * r && far > 1e-6 && Math.abs( eye[ 1 ] - tree[ 1 ] ) < 6 ) { const k = r / Math.sqrt( far ); eye[ 0 ] = tree[ 0 ] + dx * k; eye[ 2 ] = tree[ 2 ] + dz * k; }

		}
		const ground = ( x: number, z: number, from: number ): number => Math.max( sea, tiles.highAt( x, z, from ) ?? tiles.highAt( x, z ) ?? - 1e4 );
		if ( this.way === 'above' ) {

			on[ 1 ] += ( ground( on[ 0 ], on[ 2 ], Infinity ) + 1.2 - on[ 1 ] ) * ( 1 - Math.exp( - dt * 6 ) );
			const t = Math.sqrt( ( this.far - RAIL.near ) / ( RAIL.far - RAIL.near ) ), down = RAIL.low + ( RAIL.steep - RAIL.low ) * t;
			eye[ 0 ] = on[ 0 ] - s * Math.cos( down ) * this.far;
			eye[ 1 ] = on[ 1 ] + Math.sin( down ) * this.far;
			eye[ 2 ] = on[ 2 ] + c * Math.cos( down ) * this.far;
			eye[ 1 ] = Math.max( eye[ 1 ], ground( eye[ 0 ], eye[ 2 ], Infinity ) + NEAR );
			look.lift = Math.atan2( on[ 1 ] - eye[ 1 ], Math.cos( down ) * this.far );
			look.angle = 40;

		} else {

			const y = ground( eye[ 0 ], eye[ 2 ], eye[ 1 ] + 1 );
			if ( this.way === 'walk' ) eye[ 1 ] += ( y + TALL - eye[ 1 ] ) * ( 1 - Math.exp( - dt * 14 ) );
			else eye[ 1 ] = Math.max( eye[ 1 ], y + NEAR );
			look.lift = this.lift;
			look.angle = 55;

		}
		look.eye = eye;
		look.turn = this.turn;
		look.hour = this.hour;
		look.time = now;

	}

	says( look: Sight, missing: number ): string {

		return `1 walk   2 fly   3 from above      WASD move   drag to look   shift faster   E/Q up/down   [ ] hour   wheel distance\n${ this.way }   ${ look.eye.map( ( v ) => v.toFixed( 0 ) ).join( ', ' ) }   ${ Math.floor( look.hour ) }:${ String( Math.floor( look.hour % 1 * 60 ) ).padStart( 2, '0' ) }${ missing ? `   loading ${ missing }` : '' }`;

	}

}
