import type { Object3D } from 'three/webgpu';
import type { Figure, Performer } from './Performer.ts';
import type { Fingers } from './Fingers.ts';
import { between, from, mul, seenFrom, turn } from './quat.ts';
import { COUNT, J, JOINTS, PARENT, STANDARD, type Joint } from './Skeleton.ts';

// A figure's bones as a person's joints: what a body needs to know of the figure it is played on, and
// the pose written onto its bones.
//
// Read from the figure's own rest pose, so any figure of a person will do whose rest pose stands
// upright, facing +z, its arms about level at its sides and its soles flat: its bones may lie any
// way, and there may be others between them. A joint's turn is laid on its bone as the bone rests
// once the limb is brought to the T pose's line, so an arm that rests a little bent or drooping
// comes out as the capture's.
//
// This is the one file of the package that knows three.js, and only its objects.

/** Which of a figure's bones are which joints, and the shape of its foot (in the units of its bones,
 * along the way it points). */
export interface RigNames {
	bones: Readonly<Partial<Record<Joint, string>>>;
	foot: {
		/** from where a person's ankle is to where this foot turns about */
		ahead: number;
		/** from there to the ball it stands on, and to its end if its toes do not bend */
		ball: number;
		tip?: number;
	};
	/** the bones of each hand's fingers, the thumb first, three to a finger from the one nearest the palm; without them the
	 * fingers stay as they rest */
	fingers?: Readonly<Record<'left' | 'right', readonly ( readonly string[] )[]>>;
}

/** the joints whose limb is brought to the T pose's line, and the joint at its other end */
const LIMBS: readonly ( readonly [ Joint, Joint ] )[] = [ 'left', 'right' ].flatMap( ( s ) => ( [ [ 'UpperArm', 'LowerArm' ], [ 'LowerArm', 'Hand' ], [ 'UpperLeg', 'LowerLeg' ], [ 'LowerLeg', 'Foot' ] ] as const ).map( ( [ a, b ] ) => [ s + a, s + b ] as [ Joint, Joint ] ) );
/** how high a person's ankle and the ball of the foot stand (legs) */
const ANKLE = 1 + STANDARD[ J.leftLowerLeg * 3 + 1 ] + STANDARD[ J.leftFoot * 3 + 1 ], BALL = ANKLE + STANDARD[ J.leftToes * 3 + 1 ];

/** a finger's last bone, of the length of the one before; half its thickness, and the point before the palm of a
 * left hand that its thumb bends to (legs, from the wrist) */
const LAST = 1.05, THICK = 0.0125, OPPOSED = [ 0.16, - 0.09, 0 ] as const;

interface Bound {
	joint: number;
	bone: Object3D;
	/** the joint its parent's frame turns with (-1: none, it rests in the figure's) */
	on: number;
	/** its parent's frame seen from that joint, inverted, and the bone's own as it rests */
	before: Float64Array;
	after: Float64Array;
	/** a bone that hangs from no joint is placed: its parent's frame's place (the bones' units) */
	origin: Float64Array | null;
}

/** A finger's bone: the axis it bends about and its turn as it rests, in its parent's frame. */
interface Digit { bone: Object3D; rest: Float64Array; axis: Float64Array }

interface Frame { turn: Float64Array; place: Float64Array }

const _q = new Float64Array( 4 ), _v = new Float64Array( 3 ), _a = new Float64Array( 3 ), _b = new Float64Array( 3 );

export class Rig {

	/** the figure as a performer poses it (Performer.ts) */
	readonly body: Figure;
	private readonly model: Object3D;
	private readonly names: RigNames;
	private readonly offsets = new Float64Array( COUNT * 3 );
	private bound: Bound[] = [];
	private digits: Digit[] = [];
	// the hip joints' height over the soles in the bones' units, and the hips' bone from their middle
	private unit = 1;
	private readonly pelvis = new Float64Array( 3 );

	/** `model`: what the figure's bones hang in, unturned, scaled alike along its axes, its soles on the
	 * ground at the height 0 of its parent. */
	constructor( model: Object3D, names: RigNames ) {

		this.model = model;
		this.names = names;
		const unit = () => this.unit * model.scale.y;
		this.body = { get leg() {

			return unit();

		}, offsets: this.offsets, ankle: null, tip: null, bearing: null, fingers: null };
		this.measure();

	}

	/** Read the bones as they rest: they must be at rest. Called again whenever the figure's own
	 * proportions change; the body of a performer that plays it changes with them. */
	measure(): void {

		const { model, names, offsets, body } = this;
		const frames = new Map<Object3D, Frame>();
		const frameOf = ( o: Object3D ): Frame => {

			let f = frames.get( o );
			if ( f ) return f;
			f = { turn: Float64Array.of( 0, 0, 0, 1 ), place: new Float64Array( 3 ) };
			if ( o !== model ) {

				if ( ! o.parent ) throw new Error( `${ o.name } does not hang in the figure` );
				const up = frameOf( o.parent );
				o.quaternion.toArray( _q );
				o.position.toArray( _v );
				mul( f.turn, 0, up.turn, 0, _q, 0 );
				turn( f.place, 0, up.turn, 0, _v, 0 );
				for ( let k = 0; k < 3; k ++ ) f.place[ k ] += up.place[ k ];

			}
			frames.set( o, f );
			return f;

		};
		const bones = JOINTS.map( ( joint ) => {

			const name = names.bones[ joint ];
			if ( name === undefined && ! joint.endsWith( 'Toes' ) ) throw new Error( `the figure names no bone for ${ joint }` );
			const bone = name === undefined ? null : model.getObjectByName( name );
			if ( bone === undefined ) throw new Error( `the figure has no bone ${ name }` );
			return bone;

		} );
		const place = ( j: Joint ) => frameOf( bones[ J[ j ] ]! ).place;
		// the limbs brought to the T pose's lines
		const align = JOINTS.map( () => Float64Array.of( 0, 0, 0, 1 ) );
		for ( const [ a, b ] of LIMBS ) {

			const p = place( a ), q = place( b ), s = J[ b ] * 3, length = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ), own = Math.hypot( STANDARD[ s ], STANDARD[ s + 1 ], STANDARD[ s + 2 ] );
			for ( let k = 0; k < 3; k ++ ) {

				_a[ k ] = ( q[ k ] - p[ k ] ) / length;
				_b[ k ] = STANDARD[ s + k ] / own;

			}
			between( align[ J[ a ] ], 0, _a, 0, _b, 0 );

		}

		// the hips are the middle of the hip joints, wherever the bone that carries them turns about
		const left = place( 'leftUpperLeg' ), right = place( 'rightUpperLeg' ), hips = left.map( ( v, k ) => ( v + right[ k ] ) / 2 );
		const sole = - model.position.y / model.scale.y, far = ( a: Joint, b: Joint ) => Math.hypot( ...place( a ).map( ( v, k ) => v - place( b )[ k ] ) );
		const ankle = ( place( 'leftFoot' )[ 1 ] + place( 'rightFoot' )[ 1 ] ) / 2 - sole;
		const unit = this.unit = ankle + ( far( 'leftUpperLeg', 'leftLowerLeg' ) + far( 'rightUpperLeg', 'rightLowerLeg' ) + far( 'leftLowerLeg', 'leftFoot' ) + far( 'rightLowerLeg', 'rightFoot' ) ) / 2;
		for ( let j = 1; j < COUNT; j ++ ) {

			const p = PARENT[ j ], bone = bones[ j ];
			if ( ! bone ) {

				offsets.set( [ 0, BALL - ankle / unit, names.foot.ball / unit ], j * 3 );
				continue;

			}
			const at = frameOf( bone ).place, was = p === 0 ? hips : frameOf( bones[ p ]! ).place;
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = ( at[ k ] - was[ k ] ) / unit;
			turn( offsets, j * 3, align[ p ], 0, _v, 0 );

		}
		for ( let k = 0; k < 3; k ++ ) this.pelvis[ k ] = place( 'hips' )[ k ] - hips[ k ];
		body.ankle = [ ankle / unit - ANKLE, names.foot.ahead / unit ];
		body.tip = names.foot.tip === undefined ? null : [ - ankle / unit, names.foot.tip / unit ];

		this.bound = bones.flatMap( ( bone, joint ) => {

			if ( ! bone ) return [];
			let up = bone.parent!;
			while ( up !== model && ! bones.includes( up ) ) up = up.parent!;
			const on = bones.indexOf( up ), parent = frameOf( bone.parent! );
			const before = Float64Array.of( 0, 0, 0, 1 ), after = new Float64Array( 4 );
			// (the parent's frame at the T pose: its joint's limb was brought there)
			if ( on >= 0 ) mul( before, 0, align[ on ], 0, parent.turn, 0 );
			else before.set( parent.turn );
			for ( let k = 0; k < 3; k ++ ) before[ k ] *= - 1;
			mul( after, 0, align[ joint ], 0, frameOf( bone ).turn, 0 );
			return [ { joint, bone, on, before, after, origin: on < 0 ? parent.place : null } ];

		} );
		this.hands( ( o ) => frameOf( o ), align );

	}

	// The fingers, each a plane of three bones: how they lie from the wrist at the T pose, and what turns each.
	private hands( frameOf: ( o: Object3D ) => Frame, align: readonly Float64Array[] ): void {

		const { model, names, body, unit } = this;
		this.digits = [];
		if ( ! names.fingers ) return;
		body.fingers = ( [ 'left', 'right' ] as const ).map( ( side ) => {

			const flip = side === 'left' ? 1 : - 1, hand = J[ `${ side }Hand` ], on = align[ hand ], wrist = frameOf( model.getObjectByName( names.bones[ `${ side }Hand` ]! )! ).place;
			return names.fingers![ side ].map( ( bones, i ) => {

				const found = bones.map( ( name ) => {

					const bone = model.getObjectByName( name );
					if ( ! bone ) throw new Error( `the figure has no bone ${ name }` );
					return bone;

				} );
				const at = found.map( ( bone ) => {

					const { place } = frameOf( bone ), v = new Float64Array( 3 );
					for ( let k = 0; k < 3; k ++ ) v[ k ] = ( place[ k ] - wrist[ k ] ) / unit;
					turn( v, 0, on, 0, v, 0 );
					return v;

				} );
				// (its last bone has no other end: it is about as long as the one before)
				const last = at[ 2 ].map( ( v, k ) => v + ( v - at[ 1 ][ k ] ) * LAST ), parts = [ at[ 0 ], at[ 1 ], at[ 2 ], last ], lengths = [ 0, 1, 2 ].map( ( k ) => Math.hypot( ...parts[ k ].map( ( v, n ) => parts[ k + 1 ][ n ] - v ) ) );
				// a finger is straight along the palm; a thumb as it rests, and bends to before the palm
				const straight = i ? parts[ 0 ].map( ( _, n ) => n === 1 ? 0 : last[ n ] - parts[ 0 ][ n ] ) : parts[ 0 ].map( ( v, n ) => parts[ 1 ][ n ] - v );
				const l = Math.hypot( ...straight );
				for ( let k = 0; k < 3; k ++ ) straight[ k ] /= l;
				const bends = i ? Float64Array.of( 0, - 1, 0 ) : Float64Array.of( OPPOSED[ 0 ] * flip - last[ 0 ], OPPOSED[ 1 ] - last[ 1 ], OPPOSED[ 2 ] - last[ 2 ] );
				const along = bends[ 0 ] * straight[ 0 ] + bends[ 1 ] * straight[ 1 ] + bends[ 2 ] * straight[ 2 ];
				for ( let k = 0; k < 3; k ++ ) bends[ k ] -= straight[ k ] * along;
				const m = Math.hypot( ...bends );
				for ( let k = 0; k < 3; k ++ ) bends[ k ] /= m;
				let before = 0;
				const rest = lengths.map( ( _, k ) => {

					const d = parts[ k ].map( ( v, n ) => parts[ k + 1 ][ n ] - v ), a = Math.atan2( d[ 0 ] * bends[ 0 ] + d[ 1 ] * bends[ 1 ] + d[ 2 ] * bends[ 2 ], d[ 0 ] * straight[ 0 ] + d[ 1 ] * straight[ 1 ] + d[ 2 ] * straight[ 2 ] ), own = a - before;
					before = a;
					return own;

				} );
				// (it bends about the axis square to its plane, seen from the bone's parent as it rests)
				const axis = Float64Array.of( straight[ 1 ] * bends[ 2 ] - straight[ 2 ] * bends[ 1 ], straight[ 2 ] * bends[ 0 ] - straight[ 0 ] * bends[ 2 ], straight[ 0 ] * bends[ 1 ] - straight[ 1 ] * bends[ 0 ] );
				seenFrom( axis, 0, on, 0, axis, 0 );
				for ( const bone of found ) {

					const seen = new Float64Array( 3 );
					seenFrom( seen, 0, frameOf( bone.parent! ).turn, 0, axis, 0 );
					this.digits.push( { bone, axis: seen, rest: Float64Array.from( bone.quaternion.toArray() ) } );

				}
				return { base: at[ 0 ], straight, bends, lengths, rest, thick: THICK };

			} );

		} ) as unknown as readonly [ Fingers, Fingers ];

	}

	/** Put the figure in a performer's pose. */
	pose( { turns, places, bends }: Pick<Performer, 'turns' | 'places' | 'bends'> ): void {

		const { model } = this, scale = model.scale.y;
		for ( const { joint, bone, on, before, after, origin } of this.bound ) {

			if ( on >= 0 ) from( _q, 0, turns, on * 4, turns, joint * 4 );
			else for ( let k = 0; k < 4; k ++ ) _q[ k ] = turns[ joint * 4 + k ];
			mul( _q, 0, before, 0, _q, 0 );
			mul( _q, 0, _q, 0, after, 0 );
			bone.quaternion.set( _q[ 0 ], _q[ 1 ], _q[ 2 ], _q[ 3 ] ).normalize();
			if ( ! origin ) continue;
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = places[ joint * 3 + k ] / scale - origin[ k ];
			_v[ 0 ] -= model.position.x / scale;
			_v[ 1 ] -= model.position.y / scale;
			_v[ 2 ] -= model.position.z / scale;
			if ( joint === 0 ) {

				turn( _a, 0, turns, 0, this.pelvis, 0 );
				for ( let k = 0; k < 3; k ++ ) _v[ k ] += _a[ k ];

			}
			turn( _v, 0, before, 0, _v, 0 );
			bone.position.set( _v[ 0 ], _v[ 1 ], _v[ 2 ] );

		}
		this.digits.forEach( ( { bone, axis, rest }, i ) => {

			const half = bends[ i ] / 2, s = Math.sin( half );
			_q[ 0 ] = axis[ 0 ] * s;
			_q[ 1 ] = axis[ 1 ] * s;
			_q[ 2 ] = axis[ 2 ] * s;
			_q[ 3 ] = Math.cos( half );
			mul( _q, 0, _q, 0, rest, 0 );
			bone.quaternion.set( _q[ 0 ], _q[ 1 ], _q[ 2 ], _q[ 3 ] );

		} );

	}

}
