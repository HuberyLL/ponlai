import * as THREE from 'three/webgpu';
import { J, JOINTS } from '../../motion/index.ts';
import { ADULT_HEIGHT, STOOP, builtAge, elderAt, growth, type Sex } from './Ages.ts';
import { planProportions, reshape, rerig, type Proportions } from './Proportions.ts';
import { boundsSteps } from '../../render/index.ts';
import { runSteps } from '../../render/data.ts';

// A figure's body at an age: shape keys, bone proportions and stoop, made again from the file.
//
// Everything an age (Ages.ts's curves) changes is made again from what the file holds, never from the
// last body:
//
// - the shape keys (Female, Child and Elder on every part but the hats, Small on the hats, made in
//   Blender) are mixed into the meshes' rest positions and normals on the CPU, and the geometry keeps
//   no morph targets: every figure draws with its look's material and vertex layout, whatever its age,
//   so no age builds a pipeline;
// - the bones' proportions are solved on the bind skeleton for the curves' shares of the height, the
//   widths and lengths kept to the height's scale (Proportions.ts);
// - the figure is scaled so that its height before the old's loss is the curve's, its soles on the
//   ground;
// - the old's stoop is how the body holds itself in whatever it does (`bearing`).
//
// The body is built again when the age leaves the one it was built for (Ages.ts builtAge); between
// builds the height and the stoop follow the age itself, so a child grows smoothly. A build
// took about 16 ms at once, so it is prepared in idle time, the figures' builds one after another, in
// slices of at most SLICE ms of steps of a few tenths of a millisecond, on copies of the meshes' arrays
// and of the skeleton (`shadow`). The owner then puts it on in one frame (`swap`). The first body is
// built at once, by the same steps.

/** A mesh's shape keys as offsets of its rest positions and normals (as glTF morph targets are). */
export interface ShapeKeys {
	position: Float32Array;
	normal: Float32Array;
	keys: Record<string, { position: Float32Array; normal: Float32Array }>;
}

/** Take a mesh's morph targets as shape keys: its geometry draws without them from then on. */
export function takeShapeKeys( mesh: THREE.Mesh ): ShapeKeys {

	const g = mesh.geometry;
	const keys: ShapeKeys[ 'keys' ] = {};
	for ( const [ name, k ] of Object.entries( mesh.morphTargetDictionary ?? {} ) ) {

		const normal = g.morphAttributes.normal?.[ k ];
		keys[ name ] = { position: Float32Array.from( g.morphAttributes.position![ k ].array ), normal: normal ? Float32Array.from( normal.array ) : new Float32Array( 0 ) };

	}
	g.morphAttributes = {};
	mesh.updateMorphTargets();
	return { position: Float32Array.from( g.getAttribute( 'position' ).array ), normal: Float32Array.from( g.getAttribute( 'normal' ).array ), keys };

}

/** The shape keys of a geometry made by a function of a part's geometries (the pointed ears of a
 * head: Ears.ts), as the function's results on the keyed parts less its result on the rest. */
export function derivedShapeKeys( parts: THREE.BufferGeometry[], keys: ShapeKeys[], made: THREE.BufferGeometry, make: ( parts: THREE.BufferGeometry[] ) => THREE.BufferGeometry | null ): ShapeKeys {

	const position = Float32Array.from( made.getAttribute( 'position' ).array );
	const normal = Float32Array.from( made.getAttribute( 'normal' ).array );
	const out: ShapeKeys = { position, normal, keys: {} };
	for ( const name of new Set( keys.flatMap( ( k ) => Object.keys( k.keys ) ) ) ) {

		const keyed = parts.map( ( g, i ) => {

			const key = keys[ i ].keys[ name ];
			const p = Float32Array.from( keys[ i ].position );
			if ( key ) for ( let k = 0; k < p.length; k ++ ) p[ k ] += key.position[ k ];
			return g.clone().setAttribute( 'position', new THREE.BufferAttribute( p, 3 ) );

		} );
		const m = make( keyed );
		const mp = m?.getAttribute( 'position' ), mn = m?.getAttribute( 'normal' );
		const key = { position: new Float32Array( position.length ), normal: new Float32Array( normal.length ) };
		if ( mp && mn && mp.count * 3 === position.length ) for ( let k = 0; k < position.length; k ++ ) {

			key.position[ k ] = ( mp.array[ k ] as number ) - position[ k ];
			key.normal[ k ] = ( mn.array[ k ] as number ) - normal[ k ];

		}
		out.keys[ name ] = key;

	}
	return out;

}

/** The shape keys of geometries merged in order into one (a part's keys null: it has none). */
export function mergeShapeKeys( parts: { geometry: THREE.BufferGeometry; keys: ShapeKeys | null }[], merged: THREE.BufferGeometry ): ShapeKeys {

	const position = Float32Array.from( merged.getAttribute( 'position' ).array );
	const normal = Float32Array.from( merged.getAttribute( 'normal' ).array );
	const keys: ShapeKeys[ 'keys' ] = {};
	for ( const name of new Set( parts.flatMap( ( p ) => p.keys ? Object.keys( p.keys.keys ) : [] ) ) ) keys[ name ] = { position: new Float32Array( position.length ), normal: new Float32Array( normal.length ) };
	let at = 0;
	for ( const p of parts ) {

		if ( p.keys ) for ( const [ name, key ] of Object.entries( p.keys.keys ) ) {

			keys[ name ].position.set( key.position, at );
			if ( key.normal.length ) keys[ name ].normal.set( key.normal, at );

		}
		at += p.geometry.getAttribute( 'position' ).count * 3;

	}
	return { position, normal, keys };

}

/** What of a figure ages: its meshes on one skeleton with their keys (the painted body first,
 * whose top is the crown and whose bottom the soles), the model they hang in, and the look's build
 * (Proportions.ts), the adult man the curves are relative to. */
export interface AgeingParts {
	model: THREE.Object3D;
	meshes: { mesh: THREE.SkinnedMesh; keys: ShapeKeys }[];
	/** called when the bones have been put at a body's rest pose (`swap`) */
	rested?: () => void;
	build: Proportions;
}

interface Body {
	age: number;
	ref: number;
	kept: number;
	meshes: { position: Float32Array; normal: Float32Array; box: THREE.Box3; sphere: THREE.Sphere }[];
	rest: { position: THREE.Vector3; quaternion: THREE.Quaternion; scale: THREE.Vector3 }[];
	inverses: THREE.Matrix4[];
}

/** the hats' Small key: their brim at this share of its radius (with its bound rim) */
const SMALL_HAT = 0.61;
// vertices a step mixes and moves (about two tenths of a millisecond)
const VERTICES = 1024;
// the idle time a slice of preparation takes at most (ms)
const SLICE = 1;

// each call takes a step, true once it is done.
const queue: ( () => boolean )[] = [];
let queued = false;

function schedule(): void {

	if ( queued || queue.length === 0 ) return;
	queued = true;
	const run = ( deadline?: { timeRemaining(): number } ) => {

		queued = false;
		// eslint-disable-next-line ponlai/scene-clock -- the time budget of an idle slice: how much work it does, not its result
		const until = performance.now() + ( deadline ? Math.min( deadline.timeRemaining(), SLICE ) : SLICE );
		try {

			do {

				if ( queue[ 0 ]() ) queue.shift();

			// eslint-disable-next-line ponlai/scene-clock -- the time budget of an idle slice: how much work it does, not its result
			} while ( queue.length > 0 && performance.now() < until );

		} catch ( error ) {

			queue.shift();
			throw error;

		} finally {

			schedule();

		}

	};
	const page = globalThis as { requestIdleCallback?: ( callback: ( deadline: { timeRemaining(): number } ) => void, options?: { timeout: number } ) => number };
	if ( page.requestIdleCallback ) page.requestIdleCallback( run, { timeout: 200 } );
	else setTimeout( run, 0 );

}

const _v = new THREE.Vector3();

/** A copy of an object's frames and bones, without its meshes. */
function frames( o: THREE.Object3D ): THREE.Object3D {

	const c = ( o as THREE.Bone ).isBone ? new THREE.Bone() : new THREE.Object3D();
	c.name = o.name;
	c.position.copy( o.position );
	c.quaternion.copy( o.quaternion );
	c.scale.copy( o.scale );
	for ( const child of o.children ) if ( ! ( child as THREE.Mesh ).isMesh ) c.add( frames( child ) );
	return c;

}

export class FigureAge {

	readonly sex: Sex;
	/** the age shown (years) */
	age = NaN;
	/** feet to crown as the body stands (m), the hat left out */
	height = 0;
	/** how far each joint leans forward (rad): the old's stoop (packages/motion Performer.ts `BodyFigure`) */
	readonly bearing = new Float32Array( JOINTS.length );
	private readonly parts: AgeingParts;
	private readonly skeleton: THREE.Skeleton;
	// the file's rest pose and bind pose
	private readonly rest: { position: THREE.Vector3; quaternion: THREE.Quaternion; scale: THREE.Vector3 }[];
	private readonly inverses: THREE.Matrix4[];
	// the model's frames and bones copied, under a parent at the origin: a preparation's rig
	private readonly shadow: { model: THREE.Object3D; skeleton: THREE.Skeleton };
	// the rig's heights at the bind pose (its units, y up): the feet's and hip joints' origins, the
	// hips', neck's and head's, the crown over the head and the soles
	private readonly rig: { foot: number; hip: number; hips: number; neck: number; head: number; crown: number; sole: number };
	// the adult man's crown at the bind pose, the body built's before the old's loss, and the share of
	// it the old's spine keeps
	private readonly adult: number;
	private ref = 1;
	private kept = 1;
	// the age the body is built for (Ages.ts builtAge), and a body being prepared or ready
	private built = NaN;
	private preparing = NaN;
	private body: Body | null = null;

	constructor( parts: AgeingParts, sex: Sex ) {

		this.parts = parts;
		this.sex = sex;
		const skeleton = this.skeleton = parts.meshes[ 0 ].mesh.skeleton;
		const bones = skeleton.bones;
		this.rest = bones.map( ( b ) => ( { position: b.position.clone(), quaternion: b.quaternion.clone(), scale: b.scale.clone() } ) );
		this.inverses = skeleton.boneInverses.map( ( m ) => m.clone() );
		const model = frames( parts.model );
		new THREE.Group().add( model );
		this.shadow = { model, skeleton: new THREE.Skeleton( bones.map( ( b ) => model.getObjectByName( b.name ) as THREE.Bone ), this.inverses.map( ( m ) => m.clone() ) ) };
		const y = ( name: string ) => _v.setFromMatrixPosition( skeleton.boneInverses[ bones.findIndex( ( b ) => b.name === name ) ].clone().invert() ).y;
		const { mesh, keys } = parts.meshes[ 0 ];
		let top = - Infinity, bottom = Infinity;
		for ( let k = 0; k < keys.position.length; k += 3 ) {

			const h = _v.fromArray( keys.position, k ).applyMatrix4( mesh.bindMatrix ).y;
			top = Math.max( top, h );
			bottom = Math.min( bottom, h );

		}
		const head = y( 'Head' );
		this.rig = { foot: ( y( 'FootL' ) + y( 'FootR' ) ) / 2, hip: ( y( 'UpperLegL' ) + y( 'UpperLegR' ) ) / 2, hips: y( 'Hips' ), neck: y( 'Neck' ), head, crown: top - head, sole: bottom };
		this.adult = this.crown( parts.build.legs, 1, parts.build.neck, parts.build.head );

	}

	/** The crown's height at the bind pose for these proportions (the rig's units). */
	private crown( legs: number, spine: number, neck: number, head: number ): number {

		const r = this.rig;
		return r.foot + ( r.hip - r.foot ) * legs + ( r.hips - r.hip ) + ( r.neck - r.hips ) * spine + ( r.head - r.neck ) * neck + r.crown * head;

	}

	get ready(): boolean {

		return this.body !== null;

	}

	/** Show the figure at an age (years): its height and stoop follow at once, its body once
	 * it is prepared and put on (`swap`; the first one is built and put on here). */
	set( age: number ): void {

		if ( age === this.age ) return;
		this.age = age;
		if ( Number.isNaN( this.built ) ) {

			this.body = runSteps( this.prepare( builtAge( age ) ) );
			this.swap();

		} else this.ask();
		this.show();

	}

	/** Prepare the body of the age shown in idle time, unless it is built, ready or under way. */
	private ask(): void {

		const want = builtAge( this.age );
		if ( ! Number.isNaN( this.preparing ) || want === ( this.body?.age ?? this.built ) ) return;
		this.preparing = want;
		const steps = this.prepare( want );
		queue.push( () => {

			const next = steps.next();
			if ( ! next.done ) return false;
			this.body = next.value;
			this.preparing = NaN;
			// the age may have moved on to another body meanwhile
			this.ask();
			return true;

		} );
		schedule();

	}

	private show(): void {

		const h = growth( this.sex, this.age ).height;
		const s = h / this.ref;
		const model = this.parts.model;
		model.scale.setScalar( s );
		model.position.y = - this.rig.sole * s;
		this.height = h * this.kept;
		const elder = THREE.MathUtils.degToRad( elderAt( this.age ) );
		for ( const [ joint, degrees ] of Object.entries( STOOP ) ) this.bearing[ J[ joint as keyof typeof J ] ] = degrees * elder;

	}

	/** Prepare the body of an age, in steps, on copies. */
	private* prepare( age: number ): Generator<void, Body> {

		const g = growth( this.sex, age );
		const b = this.parts.build, r = this.rig;
		// the leg's and head's shares of the height, and the bind height that gives them with the
		// trunk and neck as they are; then the legs and head that make them
		const legShare = ( r.foot + ( r.hip - r.foot ) * b.legs ) / this.adult * g.legShare;
		const headShare = r.crown * b.head / this.adult * g.headShare;
		const ref = ( ( r.hips - r.hip ) + ( r.neck - r.hips ) + ( r.head - r.neck ) * g.neck ) / ( 1 - legShare - headShare );
		const legs = ( legShare * ref - r.foot ) / ( r.hip - r.foot ), head = headShare * ref / r.crown;
		// widths and lengths keep their share of the height (before the old's spine shrinks)
		const rel = ref / this.adult;
		const p: Proportions = {
			head, neck: g.neck, spine: g.spine, legs, arms: g.arms * rel,
			torso: g.torso * rel, hips: g.hips * rel, limbs: g.limbs * rel, hands: g.hands * rel, feet: g.feet * rel,
		};
		// a hat keeps its share of the height (the adult man's hat at his height): the head bone
		// carries it, so its Small key takes what the head's scale does not
		const headSize = head * g.height / ref * this.adult / ( b.head * ADULT_HEIGHT.male );
		const hat = g.height / ADULT_HEIGHT.male / headSize;
		const weights: Record<string, number> = { Female: g.female, Child: g.child, Elder: g.elder, Small: THREE.MathUtils.clamp( ( 1 - hat ) / ( 1 - SMALL_HAT ), 0, 1 ) };

		// the plan, on the copy of the skeleton at the file's poses
		const { skeleton } = this.shadow;
		skeleton.bones.forEach( ( bone, i ) => {

			bone.position.copy( this.rest[ i ].position );
			bone.quaternion.copy( this.rest[ i ].quaternion );
			bone.scale.copy( this.rest[ i ].scale );
			skeleton.boneInverses[ i ].copy( this.inverses[ i ] );

		} );
		const plan = planProportions( skeleton, p );
		yield;

		// the keys mixed into the rest shape, and the vertices moved, a block at a time
		const meshes: Body[ 'meshes' ] = [];
		for ( const { mesh, keys } of this.parts.meshes ) {

			const position = new THREE.BufferAttribute( keys.position.slice(), 3 ), normal = new THREE.BufferAttribute( keys.normal.slice(), 3 );
			const pa = position.array as Float32Array, na = normal.array as Float32Array;
			const mixed = Object.entries( keys.keys ).map( ( [ name, key ] ) => ( { key, w: weights[ name ] ?? 0 } ) ).filter( ( m ) => m.w !== 0 );
			for ( let start = 0; start < position.count; start += VERTICES ) {

				const end = Math.min( start + VERTICES, position.count );
				for ( const { key, w } of mixed ) {

					for ( let k = start * 3; k < end * 3; k ++ ) pa[ k ] += key.position[ k ] * w;
					if ( key.normal.length ) for ( let k = start * 3; k < end * 3; k ++ ) na[ k ] += key.normal[ k ] * w;

				}
				for ( let k = start * 3; k < end * 3; k += 3 ) _v.fromArray( na, k ).normalize().toArray( na, k );
				reshape( mesh, plan, position, normal, start, end );
				yield;

			}
			const bounds = new THREE.BufferGeometry().setAttribute( 'position', position );
			yield* boundsSteps( bounds );
			meshes.push( { position: pa, normal: na, box: bounds.boundingBox!, sphere: bounds.boundingSphere! } );

		}

		rerig( skeleton, plan );
		const rest = skeleton.bones.map( ( b ) => ( { position: b.position.clone(), quaternion: b.quaternion.clone(), scale: b.scale.clone() } ) );
		return {
			age, ref, kept: this.crown( legs, g.spine, g.neck, head ) / ref, meshes, rest,
			inverses: skeleton.boneInverses.map( ( m ) => m.clone() ),
		};

	}

	/** Put on the body prepared, in one frame. */
	swap(): void {

		const body = this.body;
		if ( ! body ) return;
		this.body = null;
		this.skeleton.bones.forEach( ( bone, i ) => {

			bone.position.copy( body.rest[ i ].position );
			bone.quaternion.copy( body.rest[ i ].quaternion );
			bone.scale.copy( body.rest[ i ].scale );
			this.skeleton.boneInverses[ i ].copy( body.inverses[ i ] );

		} );
		this.parts.meshes.forEach( ( { mesh }, i ) => {

			const m = body.meshes[ i ], geometry = mesh.geometry;
			const position = geometry.getAttribute( 'position' ) as THREE.BufferAttribute;
			const normal = geometry.getAttribute( 'normal' ) as THREE.BufferAttribute;
			( position.array as Float32Array ).set( m.position );
			( normal.array as Float32Array ).set( m.normal );
			position.needsUpdate = true;
			normal.needsUpdate = true;
			geometry.boundingBox = m.box;
			geometry.boundingSphere = m.sphere;

		} );
		this.built = body.age;
		this.ref = body.ref;
		this.kept = body.kept;
		this.show();
		this.parts.rested?.();

	}

}
