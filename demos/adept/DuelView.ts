// What flies in a duel, and what the adepts stand on and hold up, as plain shapes in a colour of each of the two.
//
// They show where a thing is and which way it goes, so that the bodies' motion can be judged with something in their hands. The effects a
// game would draw instead are packages/render/effects/.
import * as THREE from 'three/webgpu';
import type { Kit } from '../../packages/render/detail/index.ts';
import { Shapes, type OpenWorld, type PlainPart, type Shown } from '../../packages/world/index.ts';
import { shapeOf, solidOf } from '../stage/seen.ts';
import type { Duel, Fighter, Flying, Kind } from './Duel.ts';

type Triple = PlainPart[ 'colour' ];
/** the colour of what each of the two lets go, and of the steel and the bronze it is of */
const COLOURS: readonly Triple[] = [ [ 0.06, 0.4, 1 ], [ 1, 0.22, 0.04 ] ], STEEL: Triple = [ 0.6, 0.62, 0.65 ], BRONZE: Triple = [ 0.5, 0.36, 0.14 ];
/** how much of its pixels the shield has at most: one sees through it */
const SHELL = 0.14;
const AHEAD = new THREE.Vector3( 0, 0, 1 ), UP = new THREE.Vector3( 0, 1, 0 );
/** how many of one kind are drawn at once */
const MOST = 40;
/** how great what is drawn together is as it begins, and by how much more once that is done (shares of a ball), and when it is (s) */
const GATHERS = [ 0.12, 0.45, 1.2 ] as const;
/** how long the blade is that is held (m) */
const LONG = 1.08;

const tinted = ( of: Triple, by: Triple, share: number ): Triple => [ of[ 0 ] + ( by[ 0 ] - of[ 0 ] ) * share, of[ 1 ] + ( by[ 1 ] - of[ 1 ] ) * share, of[ 2 ] + ( by[ 2 ] - of[ 2 ] ) * share ];

// a blade along +z, its middle at the origin, a metre long with its hilt
function sword(): THREE.BufferGeometry {

	const position: number[] = [], index: number[] = [];
	const ring = ( z: number, wide: number, thick: number ) => position.push( wide, 0, z, 0, thick, z, - wide, 0, z, 0, - thick, z );
	const rows: [ number, number, number ][] = [ [ - 0.5, 0.012, 0.012 ], [ - 0.31, 0.012, 0.012 ], [ - 0.305, 0.07, 0.02 ], [ - 0.28, 0.07, 0.02 ], [ - 0.275, 0.032, 0.008 ], [ 0.38, 0.026, 0.006 ], [ 0.5, 0.001, 0.001 ] ];
	for ( const r of rows ) ring( ...r );
	for ( let j = 0; j < rows.length - 1; j ++ ) for ( let i = 0; i < 4; i ++ ) {

		const a = j * 4 + i, b = j * 4 + ( i + 1 ) % 4;
		index.push( a, a + 4, b, b, a + 4, b + 4 );

	}
	index.push( 0, 1, 2, 0, 2, 3 );
	return solidOf( position, index, true );

}
// a thin streak that ends behind what goes ahead
const streak = () => new THREE.ConeGeometry( 1, 1, 8, 1, true ).rotateX( - Math.PI / 2 ).translate( 0, 0, - 0.5 );
// a crescent across the way it goes
function crescent(): THREE.BufferGeometry { return new THREE.TorusGeometry( 1, 0.07, 6, 24, Math.PI * 0.8 ).rotateZ( Math.PI * 0.1 ).rotateX( Math.PI / 2 ).scale( 1, 1, 0.8 ).translate( 0, 0, - 0.5 ); }
function bell(): THREE.BufferGeometry {

	const g = new THREE.LatheGeometry( [ [ 0.02, 0.62 ], [ 0.16, 0.56 ], [ 0.27, 0.4 ], [ 0.33, 0 ], [ 0.37, - 0.4 ], [ 0.5, - 0.6 ], [ 0.44, - 0.6 ], [ 0.02, 0.4 ] ].map( ( [ x, y ] ) => new THREE.Vector2( x, y ) ), 24 );
	return g;

}

// One shape, for whoever puts it somewhere as three.js does.
class Placed extends THREE.Object3D {

	constructor( private readonly shown: Shown ) { super(); }

	/** `whole`: how much of it is there, as a share of its pixels */
	tells( whole: number ): void {

		this.shown.whole = whole;
		if ( whole === 0 ) return;
		this.updateMatrix();
		this.shown.matrix.set( this.matrix.elements );

	}

}

// Some of one kind, of which so many are seen as are asked for.
class Pool {

	private used = 0;

	constructor( private readonly all: readonly Placed[] ) {}

	begin(): void { this.used = 0; }
	next(): Placed | null { return this.all[ this.used ++ ] ?? null; }
	end(): void { this.all.forEach( ( one, i ) => one.tells( i < this.used ? 1 : 0 ) ); }

}

// what one of the two has about them
interface Own { pools: Record<Kind | 'streak' | 'burst', Pool>; rides: Placed; held: Placed; shield: Placed }

export class DuelView {

	private readonly own: readonly Own[];

	constructor( kit: Kit, world: OpenWorld ) {

		const blade = shapeOf( sword() ), ball = shapeOf( new THREE.IcosahedronGeometry( 0.36, 3 ) ), wave = shapeOf( crescent() ), chime = shapeOf( bell() ), tail = shapeOf( streak() ), burst = shapeOf( new THREE.IcosahedronGeometry( 1, 2 ) ), shell = shapeOf( new THREE.IcosahedronGeometry( 1.25, 5 ) );
		const parts: PlainPart[] = [], several = ( count: number, part: PlainPart ) => { const from = parts.length; for ( let i = 0; i < count; i ++ ) parts.push( part ); return ( all: readonly Placed[] ) => all.slice( from, from + count ); };
		const owns = COLOURS.map( ( colour ) => {

			const steel = { shape: blade, colour: tinted( STEEL, colour, 0.35 ), rough: 0.3 }, bright = { colour, rough: 0.6 };
			return {
				pools: { sword: several( MOST, steel ), ball: several( 8, { shape: ball, ...bright } ), wave: several( 8, { shape: wave, ...bright } ), bell: several( 4, { shape: chime, colour: BRONZE, rough: 0.35 } ), streak: several( MOST, { shape: tail, ...bright } ), burst: several( 24, { shape: burst, ...bright } ) },
				rides: several( 1, { ...steel, casts: true } ), held: several( 1, { shape: blade, colour: STEEL, rough: 0.22, casts: true } ), shield: several( 1, { shape: shell, ...bright } ),
			};

		} );
		const shapes = new Shapes( kit, parts, world.around ), all = shapes.shown.map( ( shown ) => new Placed( shown ) );
		this.own = owns.map( ( { pools: { sword, ball, wave, bell, streak, burst }, rides, held, shield } ) => ( {
			pools: { sword: new Pool( sword( all ) ), ball: new Pool( ball( all ) ), wave: new Pool( wave( all ) ), bell: new Pool( bell( all ) ), streak: new Pool( streak( all ) ), burst: new Pool( burst( all ) ) }, rides: rides( all )[ 0 ], held: held( all )[ 0 ], shield: shield( all )[ 0 ],
		} ) );
		world.guests.push( shapes );

	}

	/** Everything as it is between the last step and the one before. */
	show( duel: Duel, share: number, places: readonly { x: number; y: number; z: number; turn: number }[] ): void {

		for ( const { pools } of this.own ) for ( const pool of Object.values( pools ) ) pool.begin();
		for ( const f of duel.flying ) this.flies( f, this.own[ duel.fighters.indexOf( f.by ) ], share );
		for ( const { at, age, size } of duel.bursts ) {

			const mesh = this.own[ 0 ].pools.burst.next();
			if ( ! mesh ) continue;
			const t = Math.min( age / 0.28, 1 );
			mesh.position.set( at.x, at.y, at.z );
			mesh.scale.setScalar( Math.max( size * 0.9 * Math.sqrt( t ) * ( 1 - t * t ), 1e-3 ) );

		}
		duel.fighters.forEach( ( f, i ) => this.holds( f, this.own[ i ], places[ i ], duel.time - ( 1 - share ) / 120 ) );
		for ( const { pools } of this.own ) for ( const pool of Object.values( pools ) ) pool.end();

	}

	private flies( { kind, at, was, way, size, age, waits, hangs, sends }: Flying, { pools }: Own, share: number ): void {

		const mesh = pools[ kind ].next();
		if ( ! mesh ) return;
		const grown = waits > 0 ? 1 - Math.min( waits / 0.25, 1 ) * ( hangs ? 0.55 : 1 ) : Math.min( 0.4 + age * 8, 1 );
		mesh.position.set( was.x + ( at.x - was.x ) * share, was.y + ( at.y - was.y ) * share, was.z + ( at.z - was.z ) * share );
		_v.set( way.x, way.y, way.z );
		mesh.quaternion.setFromUnitVectors( kind === 'bell' ? UP : AHEAD, kind === 'bell' ? UP : _v );
		mesh.scale.setScalar( Math.max( grown * size * ( kind === 'sword' ? 1.15 : kind === 'bell' ? 1.7 : kind === 'wave' ? 1.5 : 1 ), 1e-3 ) );
		if ( waits > 0 || kind === 'bell' ) return;
		const tail = pools.streak.next();
		if ( ! tail ) return;
		tail.position.copy( mesh.position );
		tail.quaternion.setFromUnitVectors( AHEAD, _v );
		const wide = kind === 'ball' ? 0.2 : 0.02;
		tail.scale.set( wide * size, wide * size, Math.max( Math.min( age * sends.speed, sends.speed * 0.07 ), 0.01 ) );

	}

	private holds( { adept, warded, drawn }: Fighter, { pools, rides, held, shield }: Own, place: { x: number; y: number; z: number; turn: number }, time: number ): void {

		const mounted = adept.mounted > 0.01;
		if ( mounted ) {

			_q.setFromAxisAngle( UP, place.turn );
			rides.quaternion.fromArray( adept.mount ).premultiply( _q );
			rides.position.set( place.x, place.y, place.z );
			// (its upper side is what one stands on)
			rides.scale.set( 2.6, 2.6, 2.1 ).multiplyScalar( adept.mounted );
			_v.set( 0, - 0.02, 0.1 ).applyQuaternion( rides.quaternion );
			rides.position.add( _v );

		}
		rides.tells( mounted ? 1 : 0 );
		if ( drawn > 0 ) {

			// (its hilt is in the fist, and it comes out of that)
			const { at, blade, flat } = adept.grip(), long = LONG * drawn;
			_z.set( blade.x, blade.y, blade.z ).normalize();
			_x.set( flat.x, flat.y, flat.z ).cross( _z ).normalize();
			held.quaternion.setFromRotationMatrix( _m.makeBasis( _x, _v.crossVectors( _z, _x ), _z ) );
			held.position.set( at.x, at.y, at.z ).addScaledVector( _z, 0.405 * long );
			held.scale.set( LONG, LONG, Math.max( long, 1e-3 ) );

		}
		held.tells( drawn > 0 ? 1 : 0 );
		// (what is drawn together grows before the hand that will let it go)
		const { spell, charged, holds } = adept.casting;
		if ( spell && holds && charged > 0 ) {

			const mesh = pools.ball.next(), sides = spell.hand === 'both' ? [ 1, - 1 ] as const : [ spell.hand === 'left' ? 1 : - 1 ] as const;
			if ( mesh ) {

				mesh.position.set( 0, 0, 0 );
				for ( const side of sides ) { const { x, y, z } = adept.palm( side ); mesh.position.add( _v.set( x, y, z ).divideScalar( sides.length ) ); }
				mesh.scale.setScalar( GATHERS[ 0 ] + GATHERS[ 1 ] * Math.min( charged / GATHERS[ 2 ], 1 ) );

			}

		}
		const m = adept.point( 1 );
		shield.position.set( m.x, m.y, m.z );
		shield.tells( adept.guarded > 0.02 && ! adept.armed ? SHELL * adept.guarded : 0 );
		// swords that go round one
		const out = Math.min( warded, 0.4 ) / 0.4;
		if ( warded > 0 ) for ( let i = 0; i < 8; i ++ ) {

			const mesh = pools.sword.next();
			if ( ! mesh ) break;
			const a = i / 8 * 2 * Math.PI + time * 2.4;
			mesh.position.set( m.x + Math.sin( a ) * 1.35, m.y + 0.12 * Math.sin( a * 2 + time ), m.z + Math.cos( a ) * 1.35 );
			mesh.quaternion.setFromUnitVectors( AHEAD, _v.set( 0, 1, 0 ) );
			mesh.scale.setScalar( Math.max( out, 1e-3 ) );

		}

	}

}
const _v = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
