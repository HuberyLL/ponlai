import * as THREE from 'three/webgpu';
import { animate, FIGURE_HEIGHT, type Villager as Figure, TRAMPLE, type TrampleWalker } from '../../island/index.ts';
import type { Sex } from '../../island/land.ts';
import type { EntityId, GridApi, Villager } from '../sim/types.ts';
import { blendTime, groupOf, type Blends } from './Blend.ts';
import { Drawn, type Rest } from './Drawn.ts';
import type { Pose } from './Pose.ts';
import { layHeap, shownOf } from './Pieces.ts';
import { PropBuilder, buildingMaterial } from './Props.ts';

// One islander on screen: the sim's body drawn by a loaded figure or a stand-in.
//
// One islander on screen: the sim's body drawn by a loaded figure (or a plain stand-in when the
// figure cannot load). The figure follows the body's place between the last two ticks and its
// facing through springs, so it gathers speed, slows into a stop and rounds a corner (Gait.ts),
// and its pose is its clips mixed (Pose.ts): the stand, the walk and the jog by the speed it is
// drawn at, the movement of its work (the class the option under way names: the rules'
// `motionOf`) or of an instant action just done (its gesture), and a posture. Every clip plays all
// along with the share the pose gives it, so no clip starts or is cut; a change of clip is a blend
// whose length the pose reads from the two frames it joins (`clipBlends`, Blend.ts). Each islander's
// stand starts at its own point of the clip and runs at its own rate, so a group does not breathe
// as one. The figure's clock runs at the game's pace, so a paused game freezes the
// islanders mid-step. A figure with a body shows the islander's
// age each frame, and puts on the body prepared for it, one figure a frame (GameView;
// characters/FigureAge.ts).
// At rest at a place (GameView `restOf`) it turns toward what it works at; asleep it lies down,
// on a bed's deck along it (BedView.ts `sleeperAt`, the figure drawn onto it as it lies down) or
// where it stood; waiting by a lit fire it sits down facing it. Sitting and lying are postures of
// the pose, each a clip down, a clip there and a clip up, so the figure never drops or springs up
// at once; it stays where it sat or lay until it stands again, then walks after its body. Where it
// is drawn and how it is posed is Drawn.ts's, which knows no three.js.
// What it carries of the heavy things (GameView `carryOf`: a log, a culm, a stone) is in its hands:
// a long piece on its right shoulder, held there by its right hand, stones before its chest in both
// hands. The arms reach for it over a spring after the pose is mixed (characters/Arms.ts), so the
// walk and its stride are the walk's own; the piece is the pile's own (Pieces.ts) and casts no
// shadow (the shadow map of what moves would build it a pipeline the first time someone lifts
// something).
// It parts the meadow (world/Trample.ts) along the positions it has shown, kept by the
// game's clock for the trail's length (`record`, `track`): a paused game holds its trail, and a new
// view (a game started or loaded) starts without one.

export type { Rest };

/** What an islander carries in its arms: a kind of heavy piece and how many. */
export interface Carry { kind: string; n: number }

/** A number in [ 0, 1 ) from an islander's id, the same in every game: its own share of a
 * choice that should differ between islanders. */
function shareOf( id: string, salt: number ): number {

	let h = 2166136261 ^ Math.imul( salt, 0x9e3779b1 );
	for ( let i = 0; i < id.length; i ++ ) h = Math.imul( h ^ id.charCodeAt( i ), 16777619 );
	// ids differ in their last character: mix every bit down (MurmurHash3's finalizer)
	h = Math.imul( h ^ ( h >>> 16 ), 0x85ebca6b );
	h = Math.imul( h ^ ( h >>> 13 ), 0xc2b2ae35 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;

}

/** seconds its arms' hold trails its target by */
const HOLD_LAG = 0.15;
/** the long pieces carried on the shoulder; the rest are held before the chest */
const SHOULDERED = new Set( [ 'log', 'culm' ] );
/** the most stones held at once in the arms */
const ARMFUL = 2;

// one geometry a kind and count of pieces carried, centred on its middle, its length along +z
const carried = new Map<string, THREE.BufferGeometry>();
function carriedGeometry( { kind, n }: Carry ): THREE.BufferGeometry {

	const shown = Math.min( shownOf( kind, n ), SHOULDERED.has( kind ) ? 1 : ARMFUL ), key = `${ kind } ${ shown }`;
	let g = carried.get( key );
	if ( ! g ) {

		const b = new PropBuilder();
		layHeap( b, kind, shown, ( k ) => ( k * 0.618034 ) % 1, { x: 0, z: 0, turn: Math.PI / 2, y: 0 } );
		g = b.geometry( `carried ${ key }` );
		g.computeBoundingBox();
		g.translate( ...g.boundingBox!.getCenter( new THREE.Vector3() ).negate().toArray() );
		carried.set( key, g );

	}
	return g;

}

const _p = new THREE.Vector3(), _l = new THREE.Vector3(), _r = new THREE.Vector3(), _t = new THREE.Vector3(), _head = new THREE.Vector3();
const spring = ( value: number, rate: number, target: number, lag: number, dt: number ): [ number, number ] => {

	const w = 2 / lag, e = Math.exp( - w * dt );
	const y = value - target, c = rate + w * y;
	return [ target + ( y + c * dt ) * e, ( rate - w * c * dt ) * e ];

};

export class VillagerView implements TrampleWalker {

	readonly id: EntityId;
	/** at the feet, turned to the heading */
	readonly root = new THREE.Group();
	/** hips, for the figure's shadow map */
	readonly centre = new THREE.Vector3();
	/** the top of the head as drawn, over the head bone wherever the pose puts it */
	readonly crown = new THREE.Vector3();
	/** the look index its figure was loaded for (Villager.look) and the sex it wears */
	readonly look: number;
	readonly sex: Sex;
	figure: Figure | null = null;
	loading = false;
	stamp = 0;
	private standIn: THREE.Mesh | null = null;
	private readonly follow = new Drawn();
	// each clip's length (s), and the length of a blend between two of its clips' frames
	private lengths: Record<string, number> = {};
	private blends: Blends = () => 0;
	// what it carries, drawn (null: nothing), the share its arms hold it by and that share's rate
	private load: THREE.Mesh | null = null;
	private loadKey = '';
	private loadKind = '';
	// the figure's hips and head bones, and how far the crown stands over the head bone (m),
	// measured while it stands (0: not yet)
	private hips: THREE.Object3D | null = null;
	private head: THREE.Object3D | null = null;
	private crownLift = 0;
	private hold = 0;
	private holdRate = 0;
	// the positions shown (x, z) and their times (game ticks), oldest first, and ticks per second of
	// the trail's clock
	private readonly shown: number[] = [];
	private readonly times: number[] = [];
	private ticksPerSecond = 1;

	constructor( id: EntityId, look: number, sex: Sex ) {

		this.id = id;
		this.look = look;
		this.sex = sex;
		this.root.name = `villager:${ id }`;

	}

	/** True once something is drawn for the islander: its figure or a stand-in. */
	get drawn(): boolean {

		return this.figure !== null || this.standIn !== null;

	}

	/** Draw a plain stand-in until (unless) the figure loads. */
	showStandIn( m: THREE.Mesh ): void {

		if ( this.figure || this.standIn ) return;
		this.standIn = m;
		this.root.add( m );

	}

	/** Show the loaded figure, idling. */
	attach( figure: Figure ): void {

		this.standIn?.removeFromParent();
		this.standIn = null;
		this.figure = figure;
		// a figure may come from an earlier view: start it from rest
		figure.mixer.stopAllAction();
		figure.mixer.setTime( 0 );
		this.root.add( figure.group );
		this.hips = figure.group.getObjectByName( 'Body' ) ?? null;
		this.head = figure.group.getObjectByName( 'Head' ) ?? null;
		this.crownLift = 0;
		// every clip plays from here on, with the share and at the time the pose gives it each
		// frame (update); the stand runs on its own, from the islander's own point of it, a
		// little quicker or slower than its neighbour's
		this.follow.reset();
		this.lengths = {};
		this.blends = clipBlends( figure );
		for ( const [ name, action ] of Object.entries( figure.actions ) ) {

			this.lengths[ name ] = action.getClip().duration;
			action.reset().setEffectiveWeight( 0 ).play();
			action.timeScale = 0;

		}
		const idle = figure.actions.Idle;
		idle.setEffectiveWeight( 1 );
		idle.time = shareOf( this.id, 1 ) * idle.getClip().duration;
		idle.timeScale = 0.88 + 0.24 * shareOf( this.id, 2 );
		this.follow.pose.phase = shareOf( this.id, 3 );

	}

	/**
	 * Per frame. realDt drives smoothing that goes on while paused; gameDt (real
	 * seconds times the factor, 1 running and 0 paused) drives everything the islander does, so a pause holds it.
	 * age: the islander's (years); above: how high above the ground what stands at a point is to
	 * stand on (a bed's deck); swap: whether this frame may put on a body prepared for the
	 * age (FigureAge.ts swap), which it returns once it has; rest: where its body rests at a place
	 * (GameView `restOf`); carry: what it carries in its arms; kindOf: the kind of place a place id
	 * names (a resource's), for its work's movement.
	 */
	update( v: Readonly<Villager>, age: number, grid: GridApi, above: ( x: number, z: number ) => number, alpha: number, realDt: number, factor: number, swap: boolean, rest: Rest | null = null, carry: Carry | null = null, kindOf?: ( place: unknown ) => string | undefined ): boolean {

		const gameDt = realDt * factor, f = this.figure, drawn = this.follow, pose = drawn.pose;
		const measures = f ? { strides: { walk: f.strideSpeed, jog: f.jogSpeed, walkCycle: this.lengths.Walk, jogCycle: this.lengths.Jog }, lengths: this.lengths, blends: this.blends } : null;
		drawn.step( v, alpha, rest, gameDt, measures, this.ticksPerSecond, ( x, z ) => grid.height( x, z ), above, kindOf );
		this.root.position.set( drawn.x, drawn.y, drawn.z );
		this.root.rotation.y = drawn.heading;

		let swapped = false;
		this.centre.copy( this.root.position ).y += ( f ? f.height : FIGURE_HEIGHT ) / 2;
		this.crown.copy( this.root.position ).y += f ? f.height : rest?.posture === 'lie' ? 0.3 : FIGURE_HEIGHT;
		if ( f ) {

			f.age?.set( age );
			if ( swap && f.age?.ready ) {

				f.age.swap();
				swapped = true;

			}
			// the clips at the shares and times the pose gives them; the mixer runs at the game's pace
			poseFigure( f, pose, this.lengths );
			animate( f, gameDt );
			this.root.updateMatrixWorld( true );
			this.carry( f, pose.inPosture ? null : carry, gameDt );
			// (the hips, wherever the pose puts them: lying, they lie along the ground behind the feet)
			this.hips?.getWorldPosition( this.centre );
			// the crown: as far over the head bone as it stands over it upright (the least seen out of a
			// posture: a stoop only lowers the head), so it follows the head as it bends, sits and lies
			// (the interface's words hang there: ui/People.ts)
			if ( this.head ) {

				this.head.getWorldPosition( _head );
				const lift = this.crown.y - _head.y;
				if ( ! pose.inPosture && lift > 0 ) this.crownLift = this.crownLift > 0 ? Math.min( this.crownLift, lift ) : lift;
				// (a figure that has not stood yet: a head's height over the bone, about its eighth)
				if ( this.crownLift > 0 || pose.inPosture ) this.crown.copy( _head ).y += this.crownLift || 0.13 * f.height;

			}

		} else if ( this.standIn ) this.standIn.rotation.x = rest?.posture === 'lie' ? - Math.PI / 2 : 0;
		return swapped;

	}

	// What it carries, in its arms: the piece drawn at its hold, the arms brought to it.
	private carry( f: Figure, load: Carry | null, dt: number ): void {

		const key = load ? `${ load.kind } ${ load.n }` : '';
		if ( key !== this.loadKey ) {

			// a load shows (and goes) as the rules take it up (and put it down); the arms come to it
			// and let go over their spring
			this.load?.removeFromParent();
			this.load = null;
			this.loadKey = key;
			if ( load ) {

				this.load = new THREE.Mesh( carriedGeometry( load ), buildingMaterial() );
				this.load.name = 'carried';
				this.load.receiveShadow = true;
				this.root.add( this.load );
				this.loadKind = load.kind;

			}

		}
		if ( dt > 0 ) [ this.hold, this.holdRate ] = spring( this.hold, this.holdRate, load ? 1 : 0, HOLD_LAG, dt );
		this.hold = Math.min( Math.max( this.hold, 0 ), 1 );
		if ( this.hold <= 0 || ! this.loadKind ) return;
		const kind = this.loadKind, scale = f.height / FIGURE_HEIGHT;
		f.arms.shoulder( 1, this.root, _l );
		f.arms.shoulder( - 1, this.root, _r );
		if ( SHOULDERED.has( kind ) ) {

			// on the right shoulder, along the way it faces, its front end a little up; the right
			// hand laid over it before the shoulder: the wrist under its front side, the fingers
			// over its top
			_p.copy( _r ).add( _t.set( - 0.02, 0.09, 0 ).multiplyScalar( scale ) );
			this.load?.position.copy( _p );
			this.load?.rotation.set( - 0.12, 0, 0 );
			f.arms.reach( - 1, this.root, _t.copy( _p ).add( _l.set( 0, - 0.07, 0.17 ).multiplyScalar( scale ) ), this.hold, _l.copy( _p ).add( _r.set( 0, 0.08, 0.02 ).multiplyScalar( scale ) ) );

		} else {

			// before the chest, between the hands
			_p.addVectors( _l, _r ).multiplyScalar( 0.5 ).add( _t.set( 0, - 0.38, 0.3 ).multiplyScalar( scale ) );
			this.load?.position.copy( _p );
			this.load?.rotation.set( 0, 0, 0 );
			const half = 0.13 * scale;
			f.arms.reach( 1, this.root, _t.copy( _p ).add( _l.set( half, 0.02, - 0.02 ) ), this.hold );
			f.arms.reach( - 1, this.root, _t.copy( _p ).add( _l.set( - half, 0.02, - 0.02 ) ), this.hold );

		}

	}

	/** Keep the position shown this frame at game time `time` (ticks; `ticksPerSecond` of them a
	 * second of the trail's clock) for the trail, and drop what lies beyond the trail's end. */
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

	/** The trail's clock at the last record (s: game ticks over ticks per second), by which its
	 * track's ages count. */
	clock(): number {

		const n = this.times.length;
		return n > 0 ? this.times[ n - 1 ] / this.ticksPerSecond : 0;

	}

	/** Where the islander's feet were `age` seconds of the trail's clock before the last record (x,
	 * z), between the positions shown (its oldest before them). */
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

	/** Take the figure off this view (for another view to use); the view is disposed after. */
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

/** Set a figure's clips to the shares and times a pose gives them (the stand's time aside: it runs
 * on its own); `lengths`: each clip's length (s). The mixer applies them at the next `animate`. */
export function poseFigure( f: Figure, pose: Readonly<Pose>, lengths: Readonly<Record<string, number>> ): void {

	const a = f.actions;
	for ( const name in a ) if ( name !== 'Idle' ) a[ name ].setEffectiveWeight( 0 );
	a.Idle.setEffectiveWeight( pose.idle );
	a.Walk.setEffectiveWeight( pose.walk );
	a.Walk.time = pose.phase * lengths.Walk;
	a.Jog.setEffectiveWeight( pose.jog );
	a.Jog.time = pose.phase * lengths.Jog;
	if ( pose.clip ) {

		a[ pose.clip ].setEffectiveWeight( pose.act );
		a[ pose.clip ].time = pose.time;

	}
	if ( pose.stillClip ) {

		a[ pose.stillClip ].setEffectiveWeight( pose.still );
		a[ pose.stillClip ].time = pose.stillTime;

	}
	if ( pose.wasClip ) {

		a[ pose.wasClip ].setEffectiveWeight( pose.was );
		a[ pose.wasClip ].time = pose.wasTime;

	}

}

const _a = [ 0, 0, 0, 0 ], _b = [ 0, 0, 0, 0 ], _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();

/** A track's value at a time (its keys interpolated as the mixer does: turns along the sphere,
 * places along a line, a stepped track held), into `out`. */
function sample( track: THREE.KeyframeTrack, time: number, out: number[] ): number[] {

	const { times, values } = track, n = values.length / times.length;
	// the last key at or before the time (the first, before it), and how far on to the next
	let lo = 0, hi = times.length - 1;
	while ( lo < hi ) {

		const mid = ( lo + hi + 1 ) >> 1;
		if ( times[ mid ] <= time ) lo = mid;
		else hi = mid - 1;

	}
	const next = Math.min( lo + 1, times.length - 1 );
	const u = next === lo || track.getInterpolation() === THREE.InterpolateDiscrete ? 0 : Math.min( Math.max( ( time - times[ lo ] ) / ( times[ next ] - times[ lo ] ), 0 ), 1 );
	if ( n === 4 ) _qa.fromArray( values, lo * 4 ).slerp( _qb.fromArray( values, next * 4 ), u ).toArray( out );
	else for ( let c = 0; c < n; c ++ ) out[ c ] = values[ lo * n + c ] * ( 1 - u ) + values[ next * n + c ] * u;
	return out;

}

/** How long a figure's pose takes to blend from one of its clips' frames to another's
 * (Blend.ts `blendTime`), read from the clips' tracks as they are when it is asked: each bone's
 * turn, and the body's place. The stand is read at the time its own clip has reached. */
export function clipBlends( f: Figure ): Blends {

	return ( from, at, to, at2 ) => {

		const a = f.actions[ from ], b = f.actions[ to ];
		const ta = from === 'Idle' ? a.time : at, tb = to === 'Idle' ? b.time : at2;
		const others = new Map( b.getClip().tracks.map( ( t ) => [ t.name, t ] ) );
		const turns: [ string, number ][] = [];
		let place = 0;
		for ( const track of a.getClip().tracks ) {

			const other = others.get( track.name );
			if ( ! other ) continue;
			const dot = track.name.lastIndexOf( '.' ), bone = track.name.slice( 0, dot ), what = track.name.slice( dot + 1 );
			if ( what === 'quaternion' && groupOf( bone ) ) {

				const p = sample( track, ta, _a ), q = sample( other, tb, _b );
				const dot4 = Math.abs( p[ 0 ] * q[ 0 ] + p[ 1 ] * q[ 1 ] + p[ 2 ] * q[ 2 ] + p[ 3 ] * q[ 3 ] );
				turns.push( [ bone, 2 * Math.acos( Math.min( dot4, 1 ) ) ] );

			} else if ( what === 'position' && bone === 'Body' ) {

				const p = sample( track, ta, _a ), q = sample( other, tb, _b );
				place = Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] );

			}

		}
		return blendTime( { turns, place } );

	};

}

/** Release a loaded figure's GPU resources (each load builds its own mesh, material and skeleton). */
export function disposeFigure( f: Figure ): void {

	f.mixer.stopAllAction();
	f.mixer.uncacheRoot( f.mixer.getRoot() );
	f.group.removeFromParent();
	f.group.traverse( ( o ) => {

		const mesh = o as THREE.SkinnedMesh;
		if ( ! mesh.isSkinnedMesh ) return;
		mesh.geometry.dispose();
		( mesh.material as THREE.Material ).dispose();
		mesh.skeleton.dispose();

	} );

}
