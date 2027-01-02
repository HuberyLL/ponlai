// Moves the eye through the open world: on foot, in the air, or from above as a game's camera does.
import { weathersFrom, type SkyName } from '../../packages/render/heavens/index.ts';
import { SKY_SEED, type Sight, type OpenWorld } from '../../packages/world/index.ts';

type Way = 'walk' | 'fly' | 'above';
type Vec = Sight[ 'eye' ];
/** how high the eye is over the ground on foot, and how near the ground it may ever come, metres */
const TALL = 1.7, NEAR = 0.5;
/** from above: nearest and farthest, metres, and how far down it looks there, radians */
const RAIL = { near: 8, far: 60, low: 0.26, steep: 0.87 };
/** on foot one gets up what is no higher than this, metres, and what rises no more than so much for each metre */
const STEP = 0.2, STEEP = 0.9;
const SKIES: readonly SkyName[] = [ 'fair', 'cloudy', 'mist', 'overcast', 'rain', 'storm' ];
/** where one begins in the great world: in a meadow before a lone mountain; and in a world too small to have that place */
const MEADOW = { x: - 4008, z: 4392, turn: - 2.16, lift: 0.03 }, MIDDLE = { x: 0, z: 1500, turn: 0, lift: - 0.08 };
const SPEED: Record<Way, number> = { walk: 5, fly: 40, above: 18 };
/** hours that go by in a second: a day takes forty minutes */
const HOURS = 0.01;
/** in the air one goes faster the higher one is over the ground: by so many metres twice as fast, and so many times at most */
const LOFTY = 160, SWIFT = 9;

export class Walker {

	readonly eye: Vec;
	private turn: number;
	private lift: number;
	way: Way;
	private hour: number;
	private readonly hours: number;
	private weather: SkyName;
	/** the weathers that follow; none where the address asks for one */
	private then: Sight[ 'then' ];
	private readonly changes: boolean;
	private far = 28;
	private readonly on: Vec;
	private readonly pace: Vec = [ 0, 0, 0 ];
	/** the keys that are down, by their places */
	readonly held = new Set<string>();
	private last = 0;
	private readonly world: OpenWorld;

	constructor( canvas: HTMLCanvasElement, world: OpenWorld, query: URLSearchParams ) {

		const n = ( name: string, or: number ): number => Number( query.get( name ) ?? or ), from = world.cooked.size / 2 > Math.max( - MEADOW.x, MEADOW.z ) ? MEADOW : MIDDLE;
		this.world = world;
		this.eye = [ n( 'x', from.x ), n( 'y', 200 ), n( 'z', from.z ) ];
		this.on = [ ...this.eye ];
		this.turn = n( 'turn', from.turn );
		this.lift = n( 'lift', from.lift );
		this.hour = n( 'hour', 9.2 );
		this.hours = n( 'hours', HOURS );
		this.weather = ( query.get( 'weather' ) as SkyName | null ) ?? 'fair';
		this.changes = ! query.has( 'weather' );
		this.comes();
		this.way = ( query.get( 'way' ) as Way | null ) ?? 'walk';
		addEventListener( 'keydown', ( e ) => {

			this.held.add( e.code );
			const way = ( { Digit1: 'walk', Digit2: 'fly', Digit3: 'above' } as Record<string, Way> )[ e.code ];
			if ( way ) this.go( way );
			// ( from the hour it is )
			const by = ( { BracketRight: 1, BracketLeft: - 1 } as Record<string, number> )[ e.code ];
			if ( by ) this.hour = ( world.sky.hour + by + 24 ) % 24;
			if ( e.code === 'KeyC' ) { this.hour = world.sky.hour; this.weather = SKIES[ ( SKIES.indexOf( this.weather ) + 1 ) % SKIES.length ]; this.comes(); }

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

	/** What of the page's address says where the eye is, how it goes, and what the weather and the hour are. */
	here(): Record<string, string> {

		const [ x, y, z ] = this.eye.map( ( v ) => v.toFixed( 1 ) );
		return { x, y, z, turn: this.turn.toFixed( 3 ), lift: this.lift.toFixed( 3 ), hour: this.world.sky.hour.toFixed( 2 ), weather: this.weather, way: this.way };

	}

	/** What comes after the weather there is. */
	private comes(): void { this.then = this.changes ? weathersFrom( SKY_SEED, this.weather ) : undefined; }

	private go( way: Way ): void {

		if ( way === 'above' && this.way !== 'above' ) this.on.splice( 0, 3, ...this.eye );
		this.way = way;

	}

	private swift(): number {

		const { eye, world: { tiles, cooked } } = this;
		return Math.min( SWIFT, 1 + Math.max( 0, eye[ 1 ] - Math.max( cooked.sea ?? - 1e4, tiles.highAt( eye[ 0 ], eye[ 2 ], eye[ 1 ] ) ?? 0 ) ) / LOFTY );

	}

	/** Moves on to the second `now`, and says where the eye is. */
	step( now: number, look: Sight ): void {

		const dt = Math.min( 0.1, now - this.last ), { held, eye, pace, on } = this, key = ( a: string, b: string ): number => ( held.has( a ) ? 1 : 0 ) - ( held.has( b ) ? 1 : 0 );
		this.last = now;
		const fast = held.has( 'ShiftLeft' ) || held.has( 'ShiftRight' ) ? 4 : 1, speed = SPEED[ this.way ] * fast * ( this.way === 'above' ? this.far / 28 : this.way === 'fly' ? this.swift() : 1 ), ahead = key( 'KeyW', 'KeyS' ), side = key( 'KeyD', 'KeyA' ), up = key( 'KeyE', 'KeyQ' );
		const c = Math.cos( this.turn ), s = Math.sin( this.turn ), l = this.way === 'fly' ? Math.cos( this.lift ) : 1;
		const to: Vec = [ ( s * ahead * l + c * side ) * speed, ( this.way === 'fly' ? Math.sin( this.lift ) * ahead + up : 0 ) * speed, ( - c * ahead * l + s * side ) * speed ];
		for ( let k = 0; k < 3; k ++ ) pace[ k ] += ( to[ k ] - pace[ k ] ) * ( 1 - Math.exp( - dt * 9 ) );
		const { tiles, things, cooked } = this.world, sea = cooked.sea ?? - 1e4, half = cooked.size / 2 - 20, at = this.way === 'above' ? on : eye;
		const ground = ( x: number, z: number, from: number ): number => Math.max( sea, tiles.highAt( x, z, from ) ?? tiles.highAt( x, z ) ?? - 1e4 );
		if ( this.way === 'walk' ) this.tread( pace[ 0 ] * dt, pace[ 2 ] * dt, ( x, z ) => Math.max( ground( x, z, eye[ 1 ] + 1 ), things.stoneAt( x, z, eye[ 1 ] + 1 ) ?? - 1e4 ) );
		else for ( let k = 0; k < 3; k ++ ) at[ k ] += pace[ k ] * dt;
		at[ 0 ] = Math.max( - half, Math.min( half, at[ 0 ] ) );
		at[ 2 ] = Math.max( - half, Math.min( half, at[ 2 ] ) );
		// ( on foot one goes round a trunk )
		if ( this.way === 'walk' ) for ( const { at: tree, wide } of things.trunks.near( eye[ 0 ], eye[ 2 ] ) ) {

			const dx = eye[ 0 ] - tree[ 0 ], dz = eye[ 2 ] - tree[ 2 ], r = 0.3 + 0.045 * wide, far = dx * dx + dz * dz;
			if ( far < r * r && far > 1e-6 && Math.abs( eye[ 1 ] - tree[ 1 ] ) < 6 ) { const k = r / Math.sqrt( far ); eye[ 0 ] = tree[ 0 ] + dx * k; eye[ 2 ] = tree[ 2 ] + dz * k; }

		}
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
			if ( this.way === 'walk' ) eye[ 1 ] += ( Math.max( y, things.stoneAt( eye[ 0 ], eye[ 2 ], eye[ 1 ] + 1 ) ?? y ) + TALL - eye[ 1 ] ) * ( 1 - Math.exp( - dt * 14 ) );
			else eye[ 1 ] = Math.max( eye[ 1 ], y + NEAR );
			look.lift = this.lift;
			look.angle = 55;

		}
		look.eye = eye;
		look.turn = this.turn;
		look.hour = this.hour;
		look.hours = this.hours;
		look.weather = this.weather;
		look.then = this.then;
		look.time = now;

	}

	/** One step on foot: over what is low, along what is too high or too steep. */
	private tread( dx: number, dz: number, high: ( x: number, z: number ) => number ): void {

		const { eye } = this, from = high( eye[ 0 ], eye[ 2 ] );
		for ( const [ x, z ] of [ [ dx, dz ], [ dx, 0 ], [ 0, dz ] ] ) {

			const far = Math.hypot( x, z );
			if ( far < 1e-5 ) continue;
			// ( asked a foot's length ahead )
			const ahead = 1 + 0.3 / far;
			if ( high( eye[ 0 ] + x * ahead, eye[ 2 ] + z * ahead ) - from > STEP + STEEP * ( far + 0.3 ) ) continue;
			eye[ 0 ] += x;
			eye[ 2 ] += z;
			return;

		}

	}

	/** `happens`: what the page lets happen just now ( Tries.ts ). */
	says( look: Sight, missing: number, happens = '' ): string {

		const { world } = this, { hour } = world.sky;
		return `1 walk   2 fly   3 from above      WASD move   drag to look   shift faster   E/Q up/down   [ ] hour   C weather   F something happens   wheel distance\nsound:   G a fight   V somebody calls out   N what is heard   M on and off\n${ this.way }   ${ look.eye.map( ( v ) => v.toFixed( 0 ) ).join( ', ' ) }   ${ Math.floor( hour ) }:${ String( Math.floor( hour % 1 * 60 ) ).padStart( 2, '0' ) } ${ world.sky.weather }${ happens && `   ${ happens }` }${ missing ? `   loading ${ missing }` : '' }`;

	}

}
