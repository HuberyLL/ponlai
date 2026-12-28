import * as THREE from 'three/webgpu';
import { Fn, If, abs, atan, clamp, dot, float, fract, length, max, min, normalize, normalLocal, positionPrevious, select, smoothstep, sqrt, step, storage, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { motionState } from '../post/Motion.ts';
import { TEMPORAL } from '../post/Antialiasing.ts';
import { Hanging } from './Hanging.ts';
import { CEASES, COMES, HIGH, JOINT, PARTS, REACH, ROUND, SHIN, SIDE, THIGHS } from './LowerBody.ts';
import type { PersonUniforms } from './PeopleMaterial.ts';
import type { PersonFile, SharedFile, SharedNumbers } from './PeopleFile.ts';

// The bones that move a person, and how a point goes with them.
//
// Everybody has the same bones, named as the VRM humanoid names them, and the same share of each at
// every point of the mesh; where they turn is the person's own (`joints`). They are three.js bones in
// the person's group, so whoever poses a figure poses these. A point goes with up to four of them,
// their matrices mixed by its shares ("linear blend skinning"). Beside the joints there are helpers,
// which nobody poses: a forearm and an upper arm do not roll all at once at the wrist and the
// shoulder, and a mix of two bones a quarter turn apart would pinch the limb between them, so each
// helper takes a part of a joint's roll (`helpers`). And cloth that hangs goes with bones that nobody
// poses either: the knots it falls by (Hanging.ts). What lies between them is kept off the skin it was
// made over (`keptOver`), and off the hips and legs wherever it comes to (`offBody`).
//
// All that is worked out at a point of its own body (the shade it stands in, the light through the
// hair) is worked out on the person as they stand in the file: the light is turned back by the
// point's bones instead (`Held.back`). A limb so keeps the shade it has on itself, and does not yet
// know that another one has moved away.
//
// One storage buffer holds everybody's bones, each as the three rows of a matrix from where the
// person stands in the file to where they are, for this rendered frame and for the one before it,
// from which comes the motion the temporal modes ask for.

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
type U4 = THREE.Node<'uvec4'>;
type Rows = { element( i: unknown ): V4 };

/** a point's four numbers: which bone, and over it how much of the point goes with it (of 1023) */
const SHARE = 1023, SHARES = 1024;
/** how much nearer to the skin it was made over cloth may come where the fourth of its numbers `over` is 1 (m) */
const FREE = 0.1;
/** how broad a person's sheets are (LowerBody.ts), side by side, each with its first and its last column once more
 * at the other end, for it goes round */
const SHEET = ROUND + 2, SHEETS = SHEET * PARTS.length;

const _roll = new THREE.Quaternion(), _axis = new THREE.Vector3(), _matrix = new THREE.Matrix4(), _back = new THREE.Matrix4(), _one = new THREE.Vector3( 1, 1, 1 );

/** The part `share` of how far `turn` rolls about `axis` (the twist of its swing and twist). */
function rollOf( turn: THREE.Quaternion, axis: THREE.Vector3, share: number, out: THREE.Quaternion ): THREE.Quaternion {

	const along = turn.x * axis.x + turn.y * axis.y + turn.z * axis.z, w = turn.w < 0 ? - 1 : 1;
	return out.setFromAxisAngle( axis, 2 * Math.atan2( along * w, turn.w * w ) * share );

}

/** One person's bones, in their group. */
export class PersonSkeleton {

	readonly joints: THREE.Bone[];
	readonly root: THREE.Bone;
	/** where each joint turns as the person stands in the file */
	private readonly rest: THREE.Vector3[];
	private readonly numbers: SharedNumbers[ 'bones' ];
	/** where each has come, in the group's space */
	private readonly now: THREE.Matrix4[];
	private readonly hanging: Hanging | null;

	constructor( numbers: SharedNumbers[ 'bones' ], person: PersonFile ) {

		// (somebody in the making has none: they stand as they are made, wherever a joint would turn)
		const { names, parents } = numbers, places = person.has( 'joints' ) ? person.array( 'joints', 'float32' ) : new Float32Array( names.length * 3 );
		this.numbers = numbers;
		this.rest = names.map( ( _, j ) => new THREE.Vector3().fromArray( places, j * 3 ) );
		this.now = names.map( () => new THREE.Matrix4() );
		this.joints = names.map( ( name, j ) => {

			const bone = new THREE.Bone();
			bone.name = name;
			bone.position.copy( this.rest[ j ] );
			if ( parents[ j ] >= 0 ) bone.position.sub( this.rest[ parents[ j ] ] );
			return bone;

		} );
		parents.forEach( ( p, j ) => p >= 0 && this.joints[ p ].add( this.joints[ j ] ) );
		this.root = this.joints[ 0 ];
		this.hanging = person.has( 'ring' ) ? new Hanging( person, names ) : null;

	}

	/** Writes the bones' rows from the `at`-th number on: the joints', the helpers', then the knots', which have had
	 * `seconds` to fall since they were last written, and where places lie to the hips and legs. */
	write( out: Float32Array, at: number, seconds: number ): void {

		const { helpers } = this.numbers;
		this.writeBody( out, at );
		this.hanging?.fall( out, at, seconds );
		this.hanging?.write( out, at + ( this.joints.length + helpers.length ) * 12 );
		this.hanging?.writeBody( out, at + ( this.joints.length + helpers.length + this.numbers.knots ) * 12 );

	}

	/** The joints' and the helpers' rows alone, which are all that the skin goes with. */
	writeBody( out: Float32Array, at: number ): void {

		const { parents, helpers } = this.numbers;
		this.joints.forEach( ( bone, j ) => {

			bone.updateMatrix();
			if ( parents[ j ] < 0 ) this.now[ j ].copy( bone.matrix );
			else this.now[ j ].multiplyMatrices( this.now[ parents[ j ] ], bone.matrix );
			rows( _matrix.multiplyMatrices( this.now[ j ], back( this.rest[ j ] ) ), out, at + j * 12 );

		} );
		helpers.forEach( ( [ on, by, to, share ], k ) => {

			_axis.subVectors( this.rest[ to ], this.rest[ on ] ).normalize();
			_matrix.compose( ORIGIN, rollOf( this.joints[ by ].quaternion, _axis, share, _roll ), _one );
			rows( _matrix.premultiply( this.now[ on ] ).multiply( back( this.rest[ on ] ) ), out, at + ( this.joints.length + k ) * 12 );

		} );

	}

	/** Where a place of the standing body is that goes with one joint alone. */
	carry( p: THREE.Vector3, joint: number, out: THREE.Vector3 ): THREE.Vector3 {

		return out.copy( p ).sub( this.rest[ joint ] ).applyMatrix4( this.now[ joint ] );

	}

}

const ORIGIN = new THREE.Vector3();
const back = ( p: THREE.Vector3 ): THREE.Matrix4 => _back.makeTranslation( - p.x, - p.y, - p.z );

function rows( { elements: e }: THREE.Matrix4, out: Float32Array, at: number ): void {

	for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 4; c ++ ) out[ at + r * 4 + c ] = e[ c * 4 + r ];

}

/** How a point goes with its bones, for the vertex stage. */
export interface Held {
	/** where a place of the standing body is now, and where it was a rendered frame ago */
	at( p: V3 ): V3;
	before( p: V3 ): V3;
	/** a direction of the standing body as it lies now, and one of now as it lies in the standing body */
	turn( d: V3 ): V3;
	back( d: V3 ): V3;
}

export class Bones {

	/** the bone of the skull, which the eyes and the short hair of the face go with */
	readonly head: number;
	/** the bones that hair goes with on its way from the head down the back */
	readonly chain: number[];
	/** everybody's hips and legs as cloth feels them (LowerBody.ts), one under the other */
	readonly sheets: THREE.DataTexture;
	private readonly people: number;
	private readonly numbers: SharedNumbers[ 'bones' ];
	/** the first of the rows that say where a place lies to the hips and legs, as a bone's number */
	private readonly parts: number;
	/** the numbers of one person's bones, for one frame */
	private readonly size: number;
	private readonly skeletons: PersonSkeleton[] = [];
	private readonly buffer: THREE.StorageBufferAttribute;
	private readonly read: Rows;
	/** where the drawn person's rows begin, how many a frame has, and from where on down each thigh counts */
	private readonly row: V4;
	/** the rendered frame the bones were last taken in; NaN: none yet, or not with everybody in it */
	private frame = NaN;
	/** the time that has passed since then (s) */
	private seconds = 0;

	/** `people`: how many there will be at most */
	constructor( shared: SharedFile, people: number ) {

		this.numbers = shared.numbers.bones;
		const named = ( name: string ): number => this.numbers.names.indexOf( name );
		this.head = named( 'head' );
		this.chain = [ 'head', 'neck', 'chest', 'spine' ].map( named );
		this.people = Math.max( people, 1 );
		this.parts = this.numbers.names.length + this.numbers.helpers.length + this.numbers.knots;
		this.size = ( this.parts + PARTS.length ) * 12;
		this.sheets = new THREE.DataTexture( new Uint8Array( SHEETS * HIGH * this.people ), SHEETS, HIGH * this.people, THREE.RedFormat );
		this.sheets.minFilter = this.sheets.magFilter = THREE.LinearFilter;
		this.sheets.unpackAlignment = 1;
		this.sheets.name = 'people hips and legs';
		this.sheets.needsUpdate = true;
		this.buffer = new THREE.StorageBufferAttribute( new Float32Array( this.people * 2 * this.size ), 4 );
		this.buffer.name = 'people bones';
		this.read = storage( this.buffer, 'vec4', this.buffer.count ).toReadOnly().setName( 'peopleBones' ) as unknown as Rows;
		this.row = uniform( new THREE.Vector4() ).onObjectUpdate( ( { object } ) => {

			this.follow();
			return ( object?.userData.person as PersonUniforms | undefined )?.rows.bones;

		} ) as unknown as V4;

	}

	/** Lets time pass for what falls. Without it, cloth lies at rest wherever its person is posed. */
	pass( seconds: number ): void {

		this.seconds += seconds;

	}

	/** Gives a person's group its bones. Returns the row by which its meshes find them (`rows.bones`), and
	 * where a place on the standing head is as the last frame was drawn. */
	add( group: THREE.Group, person: PersonFile ): { row: THREE.Vector4; onHead: ( p: THREE.Vector3, out: THREE.Vector3 ) => THREE.Vector3 } {

		const skeleton = new PersonSkeleton( this.numbers, person ), slot = this.skeletons.length;
		if ( ( slot + 1 ) * 2 * this.size > this.buffer.array.length ) throw new Error( `people: more of them than there are bones for (${ slot })` );
		this.skeletons.push( skeleton );
		group.add( skeleton.root );
		this.frame = NaN;
		const hangs = person.has( 'below' ) ? person.numbers.hangs : undefined;
		if ( hangs ) {

			const from = person.array( 'below', 'uint8' ), to = this.sheets.image.data as Uint8Array;
			for ( let p = 0; p < PARTS.length; p ++ ) for ( let j = 0; j < HIGH; j ++ ) for ( let i = 0; i < SHEET; i ++ ) to[ ( slot * HIGH + j ) * SHEETS + p * SHEET + i ] = from[ ( p * HIGH + j ) * ROUND + ( i + ROUND - 1 ) % ROUND ];
			this.sheets.needsUpdate = true;

		}
		const [ left, right ] = THIGHS.map( ( p ) => hangs?.begins[ p ] ?? 0 );
		return { row: new THREE.Vector4( slot * 2 * this.size / 4, this.size / 4, left, right ), onHead: ( p, out ) => skeleton.carry( p, this.head, out ) };

	}

	/** Takes where everybody's bones are, once in a rendered frame: every draw asks, the first is answered. */
	private follow(): void {

		if ( this.frame === motionState.frame ) return;
		// (nothing moves across a cut, nor since a frame that was not drawn)
		const data = this.buffer.array as Float32Array, on = this.frame === motionState.frame - 1 && ! motionState.cut;
		this.frame = motionState.frame;
		this.skeletons.forEach( ( skeleton, k ) => {

			const now = k * 2 * this.size, before = now + this.size;
			data.copyWithin( before, now, before );
			skeleton.write( data, now, this.seconds );
			if ( ! on ) data.copyWithin( before, now, before );

		} );
		this.seconds = 0;
		this.buffer.needsUpdate = true;

	}

	/** One of the rows of a bone, whose first is `from`. */
	private rowOf( from: F, bone: F | number, r: number ): V4 {

		return this.read.element( from.add( float( bone as number ).mul( 3 ) ).add( r ).toUint() );

	}

	/** A place and a direction in the person's space as they lie in that of the standing head, which one bone carries. */
	onHead(): { place( p: V3 ): V3; turn( d: V3 ): V3 } {

		const [ x, y, z ] = [ 0, 1, 2 ].map( ( r ) => this.rowOf( this.row.x as unknown as F, this.head, r ).toVar() as unknown as V4 );
		const turn = ( d: V3 ): V3 => x.xyz.mul( d.x ).add( y.xyz.mul( d.y ) ).add( z.xyz.mul( d.z ) ) as unknown as V3;
		return { turn, place: ( p ) => turn( p.sub( vec3( x.w, y.w, z.w ) ).toVar() as unknown as V3 ) };

	}

	/** A point that goes with these bones by these shares. */
	held( bones: F[], shares: F[] ): Held {

		const mixed = ( from: F ): V4[] => [ 0, 1, 2 ].map( ( r ) => bones.reduce<V4 | null>( ( sum, bone, k ) => {

			const part = this.rowOf( from, bone, r ).mul( shares[ k ] ) as unknown as V4;
			return sum ? sum.add( part ) as unknown as V4 : part;

		}, null )!.toVar() as unknown as V4 );
		const now = mixed( this.row.x as unknown as F ), then = mixed( this.row.x.add( this.row.y ) as unknown as F );
		const placed = ( [ x, y, z ]: V4[], p: V3 ): V3 => vec3( dot( x, vec4( p, 1 ) ), dot( y, vec4( p, 1 ) ), dot( z, vec4( p, 1 ) ) ) as unknown as V3;
		return {
			at: ( p ) => placed( now, p ), before: ( p ) => placed( then, p ),
			turn: ( d ) => normalize( vec3( dot( now[ 0 ].xyz, d ), dot( now[ 1 ].xyz, d ), dot( now[ 2 ].xyz, d ) ) ) as unknown as V3,
			back: ( d ) => normalize( now[ 0 ].xyz.mul( d.x ).add( now[ 1 ].xyz.mul( d.y ) ).add( now[ 2 ].xyz.mul( d.z ) ) ) as unknown as V3,
		};

	}

	/** The same by the four numbers a point of the skin or of what is worn holds (`holds`). */
	heldBy( holds: U4 ): Held {

		const all = [ holds.x, holds.y, holds.z, holds.w ] as unknown as THREE.Node<'uint'>[];
		return this.held( all.map( ( v ) => v.div( SHARES ).toFloat() as unknown as F ), all.map( ( v ) => v.mod( SHARES ).toFloat().div( SHARE ) as unknown as F ) );

	}

	/** What hangs, put out of the hips and legs wherever it comes to, as its knots are (LowerBody.ts, `put`): `out`, the
	 * way out of it as the person stands; `low`, how far over the skin it stays (m); `hangs`, whether it does. */
	offBody( held: Held, out: V3, low: F, hangs: THREE.Node<'bool'> ): Held {

		const { row } = this, slot = row.x.div( row.y ).mul( 0.5 );
		const clear = ( from: F, at: V3 ): V3 => {

			const place = at.toVar() as unknown as V3;
			If( hangs, () => PARTS.forEach( ( _, p ) => {

				const [ x, y, z ] = [ 0, 1, 2 ].map( ( r ) => this.rowOf( from, this.parts + p, r ).toVar() as unknown as V4 );
				const here = vec4( place, 1 ).toVar(), v = dot( y, here ).toVar(), on = ( SHIN[ p ] ? max : min )( v, float( JOINT[ p ] ) );
				// (the way from the line, and the one out: past it by a little, that is still the side the cloth is of)
				const metre = float( 1 ).div( length( y.xyz ) ).toVar(), way = vec3( dot( x, here ), v.sub( on ).mul( metre ), dot( z, here ) ).toVar();
				const toward = way.add( out.mul( vec3( SIDE, step( 1e-6, abs( way.y ) ).mul( - SIDE ), SIDE ) ) ).toVar(), to = toward.div( max( length( toward ), 1e-4 ) ).toVar();
				const round = fract( atan( to.x, to.z ).div( 2 * Math.PI ) ).mul( ROUND ).add( p * SHEET + 1 ), down = clamp( on.mul( HIGH ), 0.5, HIGH - 0.5 ).add( slot.mul( HIGH ) );
				const stands = texture( this.sheets, vec2( round.div( SHEETS ), down.div( HIGH * this.people ) ) ).level( float( 0 ) ).r.mul( REACH ).add( low ).max( 0 ).toVar();
				const along = dot( way, to ).toVar(), under = stands.mul( stands ).sub( dot( way, way ) ).toVar(), first = p === THIGHS[ 0 ] ? row.z : p === THIGHS[ 1 ] ? row.w : float( 0 );
				const counts = SHIN[ p ] ? smoothstep( 1 - CEASES, 1, v ).oneMinus() : smoothstep( first, first.add( COMES ), v );
				const lack = select( under.greaterThan( 0 ), sqrt( max( along.mul( along ).add( under ), 0 ) ).sub( along ), 0 ).mul( counts );
				place.addAssign( x.xyz.mul( to.x ).add( y.xyz.mul( to.y.mul( metre ) ) ).add( z.xyz.mul( to.z ) ).mul( lack ) );

			} ) );
			return place;

		};
		return { ...held, at: ( p ) => clear( row.x as unknown as F, held.at( p ) ), before: ( p ) => clear( row.x.add( row.y ) as unknown as F, held.before( p ) ) };

	}

}

/** What lies over the skin and goes with bones of its own, never nearer to the skin it was made over than there: `skin`,
 * how it would go if it were that skin; `over`, the way out of it, and how much nearer it may come (`FREE`); 1 is
 * for what other skin keeps out (`Bones.offBody`). */
export function keptOver( held: Held, skin: Held, over: V4 ): Held {

	const kept = ( at: V3, asSkin: V3 ): V3 => {

		const way = skin.turn( over.xyz as unknown as V3 ).toVar() as unknown as V3, place = at.toVar() as unknown as V3;
		return place.add( way.mul( max( dot( asSkin.sub( place ), way ).sub( over.w.mul( FREE ) ), 0 ) ).mul( min( over.w.oneMinus().mul( 10 ), 1 ) ) ) as unknown as V3;

	};
	return { ...held, at: ( p ) => kept( held.at( p ), skin.at( p ) ), before: ( p ) => kept( held.before( p ), skin.before( p ) ) };

}

/** Sets a material's points, `p` with the normal `n` on the standing body, where their bones have them. */
export function placeBy( material: THREE.NodeMaterial, held: Held, p: V3, n: V3 | null ): void {

	material.positionNode = Fn( () => {

		if ( n ) normalLocal.assign( held.turn( n ) );
		if ( TEMPORAL ) positionPrevious.assign( held.before( p ) );
		return held.at( p );

	} )();
	material.userData.motion = 'animated';
	if ( TEMPORAL ) material.userData.previousPosition = true;

}
