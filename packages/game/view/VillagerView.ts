import * as THREE from 'three/webgpu';
import { J, type Load, type Performer } from '../../motion/index.ts';
import { FIGURE_HEIGHT, type Villager as Figure, TRAMPLE, type TrampleWalker } from '../../island/index.ts';
import type { Sex } from '../../island/land.ts';
import type { EntityId, GridApi, Villager } from '../sim/types.ts';
import { Drawn, type Rest } from './Drawn.ts';
import { layHeap, shownOf, type HeapAt } from './Pieces.ts';
import { PropBuilder, buildingMaterial } from './Props.ts';

// One islander on screen: the sim's body drawn by a loaded figure or a stand-in.
//
// Drawn.ts says what its body is asked to do and moves it, and knows no three.js; this puts the figure
// where the body is and in its pose. Each islander stands in its own way (it starts from its own
// moment of the library) and has the hand it leads with. The body's clock runs at the game's pace, so a
// paused game freezes the islanders mid-step.
//
// What it carries of the heavy things (GameView `carryOf`) is its body's load (packages/motion Hands.ts),
// which knows its size and the way people carry such a thing: this draws the piece where the body has
// it, in its hands or on the ground beside it. The piece casts no shadow: the shadow map of what moves
// would build it a pipeline the first time someone lifts something.
//
// It parts the meadow (world/Trample.ts) along the positions it has shown, kept by the game's clock
// (`record`, `track`): a paused game holds its trail, and a new view starts without one.

export type { Rest };

/** `kind`: of heavy piece. */
export interface Carry { kind: string; n: number }

/** A pile, or a site, by its id, and where its heap lies (null: out of reach). */
export interface Heap { id: string; at: HeapAt | null }

/** Whether two would look the same in the hands. */
export const alike = ( a: Carry | null, b: Carry | null ): boolean => ( a && carriedOf( a ).load ) === ( b && carriedOf( b ).load );

/** In [ 0, 1), the same in every game: an islander's own share of a choice that should differ
 * between islanders. */
function shareOf( id: string, salt: number ): number {

	let h = 2166136261 ^ Math.imul( salt, 0x9e3779b1 );
	for ( let i = 0; i < id.length; i ++ ) h = Math.imul( h ^ id.charCodeAt( i ), 16777619 );
	// ids differ in their last character: mix every bit down (MurmurHash3's finalizer)
	h = Math.imul( h ^ ( h >>> 16 ), 0x85ebca6b );
	h = Math.imul( h ^ ( h >>> 13 ), 0xc2b2ae35 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;

}

/** the share of the islanders who lead with the left hand */
const LEFT_HANDED = 0.1;
/** carried on the shoulder; the rest are held before the chest */
const SHOULDERED = new Set( [ 'log', 'culm' ] );
const ARMFUL = 2;

// by kind and count of pieces, centred on its middle, its length along +z, and as a body's load
const carried = new Map<string, { piece: THREE.BufferGeometry; load: Load }>();
function carriedOf( { kind, n }: Carry ): { piece: THREE.BufferGeometry; load: Load } {

	const shown = Math.min( shownOf( kind, n ), SHOULDERED.has( kind ) ? 1 : ARMFUL ), key = `${ kind } ${ shown }`;
	let c = carried.get( key );
	if ( ! c ) {

		const b = new PropBuilder();
		layHeap( b, kind, shown, ( k ) => ( k * 0.618034 ) % 1, { x: 0, z: 0, turn: Math.PI / 2, y: 0 } );
		const piece = b.geometry( `carried ${ key }` );
		piece.computeBoundingBox();
		const half = piece.boundingBox!.getSize( new THREE.Vector3() ).multiplyScalar( 0.5 );
		piece.translate( ...piece.boundingBox!.getCenter( new THREE.Vector3() ).negate().toArray() );
		c = { piece, load: { id: key, way: SHOULDERED.has( kind ) ? 'shoulder' : 'front', half: [ half.x, half.y, half.z ] } };
		carried.set( key, c );

	}
	return c;

}

const _turned = new THREE.Quaternion(), _euler = new THREE.Euler();

export class VillagerView implements TrampleWalker {

	readonly id: EntityId;
	/** at the feet, turned to the heading */
	readonly root = new THREE.Group();
	/** hips, for the figure's shadow map */
	readonly centre = new THREE.Vector3();
	/** the top of the head as drawn, over the head bone wherever the pose puts it */
	readonly crown = new THREE.Vector3();
	/** its figure's: Villager.look, and the sex it wears */
	readonly look: number;
	readonly sex: Sex;
	figure: Figure | null = null;
	loading = false;
	stamp = 0;
	private standIn: THREE.Mesh | null = null;
	private readonly follow = new Drawn();
	private bones: { hips: THREE.Object3D; head: THREE.Object3D } | null = null;
	// what it carries as shown, and the load it is
	private piece: THREE.Mesh | null = null;
	private pieceOf: Load | null = null;
	/** the heavy things its figure has to do with, and those the rules have it carry: they differ from when
	 * the rules move a thing until its hands have */
	bears: Carry | null = null;
	carries: Carry | null = null;
	/** the heap that what it takes up lies in, or that it puts something down to (GameView.ts) */
	heap: Heap | null = null;
	// positions as x, z, with their times (game ticks), oldest first
	private readonly shown: number[] = [];
	private readonly times: number[] = [];
	private ticksPerSecond = 1;

	constructor( id: EntityId, look: number, sex: Sex ) {

		this.id = id;
		this.look = look;
		this.sex = sex;
		this.root.name = `villager:${ id }`;

	}

	/** Its figure or a stand-in. */
	get drawn(): boolean {

		return this.figure !== null || this.standIn !== null;

	}

	showStandIn( m: THREE.Mesh ): void {

		if ( this.figure || this.standIn ) return;
		this.standIn = m;
		this.root.add( m );

	}

	attach( figure: Figure ): void {

		this.standIn?.removeFromParent();
		this.standIn = null;
		this.figure = figure;
		this.root.add( figure.group );
		const bone = ( name: string ) => figure.group.getObjectByName( name )!;
		this.bones = { hips: bone( 'Body' ), head: bone( 'Head' ) };
		this.follow.attach( figure.motions, figure.rig.body, shareOf( this.id, 1 ), shareOf( this.id, 2 ) < LEFT_HANDED );

	}

	/**
	 * Per frame. realDt drives smoothing that goes on while paused; gameDt (real seconds times the
	 * factor, 1 running and 0 paused) drives everything the islander does. age: in years; above:
	 * how high above the ground what stands at a point is to stand on (a bed's deck); swap: whether
	 * this frame may put on a body prepared for the age (FigureAge.ts swap), true being returned
	 * once it has; rest: GameView `restOf`; carry: GameView `carryOf`; kindOf: the kind of place a
	 * place id names (a resource's), for its work's movement.
	 */
	update( v: Readonly<Villager>, age: number, grid: GridApi, above: ( x: number, z: number ) => number, alpha: number, realDt: number, factor: number, swap: boolean, rest: Rest | null = null, carry: Carry | null = null, kindOf?: ( place: unknown ) => string | undefined ): boolean {

		const gameDt = realDt * factor, f = this.figure, drawn = this.follow;
		let swapped = false;
		if ( f ) {

			f.age?.set( age );
			if ( swap && f.age?.ready ) {

				f.age.swap();
				swapped = true;

			}

		}
		const ground = ( x: number, z: number ) => grid.height( x, z ) + above( x, z );
		const load = carry ? carriedOf( carry ).load : null, at = this.heap?.at;
		drawn.step( v, alpha, rest, load, at ? { x: at.x, z: at.z, turn: at.turn + Math.PI / 2 } : null, gameDt, this.ticksPerSecond, ground, kindOf );
		const { root } = this, body = drawn.performer, height = f ? f.height : FIGURE_HEIGHT;
		root.position.set( drawn.x, drawn.y, drawn.z );
		root.rotation.set( body ? - Math.atan( body.tilt[ 0 ] ) : 0, drawn.heading, body ? Math.atan( body.tilt[ 1 ] ) : 0, 'YXZ' );
		this.centre.copy( root.position ).y += height / 2;
		this.crown.copy( root.position ).y += f || rest?.posture !== 'lie' ? height : 0.3;
		if ( f && body ) {

			f.rig.pose( body );
			this.carry( body.hands );
			if ( this.pieceOf === load ) this.bears = carry;
			else if ( ! this.pieceOf ) this.bears = null;
			root.updateMatrixWorld( true );
			// wherever the pose puts them
			this.bones!.hips.getWorldPosition( this.centre );
			this.bones!.head.getWorldPosition( this.crown );
			// (as far over the head's joint as it is over it upright)
			const { leg, offsets } = f.rig.body;
			this.crown.y += height - leg * ( 1 + offsets[ J.spine * 3 + 1 ] + offsets[ J.chest * 3 + 1 ] + offsets[ J.neck * 3 + 1 ] + offsets[ J.head * 3 + 1 ] );

		} else if ( this.standIn ) this.standIn.rotation.x = rest?.posture === 'lie' ? - Math.PI / 2 : 0;
		return swapped;

	}

	// The piece drawn where the body has its load.
	private carry( { load, at, turn, tip }: Performer[ 'hands' ] ): void {

		const { root } = this;
		if ( load !== this.pieceOf ) {

			this.piece?.removeFromParent();
			this.piece = null;
			this.pieceOf = load;
			if ( load ) {

				const { piece } = [ ...carried.values() ].find( ( c ) => c.load === load )!;
				this.piece = new THREE.Mesh( piece, buildingMaterial() );
				this.piece.name = `carried ${ load.id }`;
				this.piece.receiveShadow = true;
				root.add( this.piece );

			}

		}
		if ( ! this.piece ) return;
		// (it hangs in the islander's group, which stands and turns with the body)
		root.updateMatrixWorld();
		root.worldToLocal( this.piece.position.fromArray( at ) );
		this.piece.quaternion.setFromEuler( _euler.set( - tip, turn, 0, 'YXZ' ) ).premultiply( _turned.copy( root.quaternion ).invert() );

	}

	/** `time` in game ticks, `ticksPerSecond` of them a second of the trail's clock. */
	record( time: number, ticksPerSecond: number ): void {

		const n = this.times.length;
		if ( n > 0 && time < this.times[ n - 1 ] ) {

			this.times.length = 0;
			this.shown.length = 0;

		}
		this.ticksPerSecond = ticksPerSecond;
		const { x, z } = this.root.position;
		if ( this.times.length > 0 && time === this.times[ this.times.length - 1 ] ) this.shown.splice( - 2, 2, x, z );
		else {

			this.times.push( time );
			this.shown.push( x, z );

		}
		// one sample older than the trail's end stays, for the interpolation there
		const end = time - ( TRAMPLE.samples - 1 ) * TRAMPLE.step * ticksPerSecond;
		let drop = 0;
		while ( drop + 1 < this.times.length && this.times[ drop + 1 ] <= end ) drop ++;
		if ( drop > 0 ) {

			this.times.splice( 0, drop );
			this.shown.splice( 0, drop * 2 );

		}

	}

	/** At the last record, in seconds; its track's ages count from it. */
	clock(): number {

		const n = this.times.length;
		return n > 0 ? this.times[ n - 1 ] / this.ticksPerSecond : 0;

	}

	/** Where the feet were (x, z) `age` seconds of the trail's clock before the last record, its
	 * oldest position before them. */
	track( age: number, out: THREE.Vector2 ): void {

		const times = this.times, n = times.length;
		if ( n === 0 ) {

			out.set( this.root.position.x, this.root.position.z );
			return;

		}
		const t = times[ n - 1 ] - age * this.ticksPerSecond;
		let i = n - 1;
		while ( i > 0 && times[ i ] > t ) i --;
		if ( i === n - 1 || times[ i ] >= t ) {

			out.set( this.shown[ i * 2 ], this.shown[ i * 2 + 1 ] );
			return;

		}
		const f = ( t - times[ i ] ) / ( times[ i + 1 ] - times[ i ] );
		out.set( this.shown[ i * 2 ] + ( this.shown[ i * 2 + 2 ] - this.shown[ i * 2 ] ) * f, this.shown[ i * 2 + 1 ] + ( this.shown[ i * 2 + 3 ] - this.shown[ i * 2 + 1 ] ) * f );

	}

	/** For another view to use; this one is disposed after. */
	release(): Figure | null {

		const f = this.figure;
		f?.group.removeFromParent();
		this.figure = null;
		return f;

	}

	dispose(): void {

		this.root.removeFromParent();
		if ( this.figure ) disposeFigure( this.figure );
		this.figure = null;

	}

}

/** Each load builds its own mesh, material and skeleton. */
export function disposeFigure( f: Figure ): void {

	f.group.removeFromParent();
	f.group.traverse( ( o ) => {

		const mesh = o as THREE.SkinnedMesh;
		if ( ! mesh.isSkinnedMesh ) return;
		mesh.geometry.dispose();
		( mesh.material as THREE.Material ).dispose();
		mesh.skeleton.dispose();

	} );

}
