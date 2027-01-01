import type { Object3D } from 'three/webgpu';
import type { BodyFigure } from './Performer.ts';
import type { Shown } from './Shown.ts';
import { ALONG, ASIDE, BONES, FINGERS_A_HAND, OPPOSED, type Fingers } from './Fingers.ts';
import { PARTS, PART_OF, volumeOf } from './Volume.ts';
import { PALM } from './Library.ts';
import { between, from, mul, partOf, seenFrom, turn } from './quat.ts';
import { COUNT, J, JOINTS, PARENT, STANDARD, type Joint } from './Skeleton.ts';

// A figure's bones as a person's joints: what a body needs to know of the figure it is played on, and
// the pose written onto its bones.
//
// Read from the figure's own rest pose, so any figure of a person will do whose rest pose stands
// upright, facing +z, its arms about level at its sides and its soles flat: its bones may lie any
// way, and there may be others between them. A joint's turn is laid on its bone as the bone rests
// once the limb is brought to the T pose's line, so an arm that rests a little bent or drooping
// comes out as the capture's. So is a hand by its knuckles, in line ahead of the wrist and level: how a hand hangs as
// the figure rests is its maker's choice, and a palm that is not known to lie so is off by as much in every pose.
// How thick each part of it is comes from its skin (Volume.ts).
//
// This is the one file of the package that knows three.js, and only its objects.

/** A figure's skin as it rests: its points in the space its bones hang in, one after another, and the bone each goes with the
 * most (its number among `bones`). */
export interface RestSkin { points: ArrayLike<number>; by: ArrayLike<number>; bones: readonly Object3D[] }

/** Which of a figure's bones are which joints, and, where its toes have none, the shape of its foot (in the units of its
 * bones, along the way it points). */
export interface RigNames {
	bones: Readonly<Partial<Record<Joint, string>>>;
	foot?: {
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

/** a finger's last bone, of the length of the one before; and half its thickness (legs) */
const LAST = 1.05, THICK = 0.0125;
/** how far each joint of an empty hand's fingers is bent, the thumb first (rad): it hangs with them curled a little toward the
 * palm, the more toward the little finger, however its maker had them */
const HANGS = [ [ 6, 14, 12 ], [ 18, 24, 12 ], [ 24, 30, 14 ], [ 28, 34, 16 ], [ 30, 36, 18 ] ].map( ( finger ) => finger.map( ( degrees ) => degrees * Math.PI / 180 ) );
/** how much nearer to straight ahead the fingers lie than they rest: a hand's maker has them apart, to get between them */
const TOGETHER = 0.6;
/** how much further along a hand, and less, than the middle of its palm its flesh is still that of the palm (legs) */
const ABOUT = 0.025;
/** about how many of the skin's points are read, at most */
const PLACES = 5000;
/** how much of what a foot points out by as it rests is the leg's, which is turned out in the hip; the rest is the ankle's */
const HIP = 0.5;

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

/** The way the flesh about a figure's last bone runs, from its joint at `from` on: from the middle of it near the joint to that near its end. */
function fleshOf( { points, by, bones }: RestSkin, bone: Object3D, from: ArrayLike<number> ): Float64Array {

	const own = bones.indexOf( bone ), flesh: number[] = [], way = new Float64Array( 3 ), near = new Float64Array( 4 ), far = new Float64Array( 4 );
	for ( let i = 0; i < by.length; i ++ ) if ( by[ i ] === own ) for ( let k = 0; k < 3; k ++ ) flesh.push( points[ i * 3 + k ] - from[ k ] ), way[ k ] += points[ i * 3 + k ] - from[ k ];
	if ( ! flesh.length ) throw new Error( `${ bone.name } has no flesh` );
	const along = ( i: number ): number => flesh[ i ] * way[ 0 ] + flesh[ i + 1 ] * way[ 1 ] + flesh[ i + 2 ] * way[ 2 ];
	let least = Infinity, most = - Infinity;
	for ( let i = 0; i < flesh.length; i += 3 ) least = Math.min( least, along( i ) ), most = Math.max( most, along( i ) );
	for ( let i = 0; i < flesh.length; i += 3 ) {

		// (its round end tells nothing of the way it runs)
		const at = ( along( i ) - least ) / ( most - least ), part = at < 0.35 ? near : at > 0.6 && at < 0.85 ? far : null;
		if ( ! part ) continue;
		for ( let k = 0; k < 3; k ++ ) part[ k ] += flesh[ i + k ];
		part[ 3 ] ++;

	}
	for ( let k = 0; k < 3; k ++ ) way[ k ] = far[ k ] / far[ 3 ] - near[ k ] / near[ 3 ];
	const long = Math.hypot( ...way );
	return way.map( ( v ) => v / long );

}

/** A finger's bone: the axis it bends about and its turn as it rests, in its parent's frame; and of its first bone, which leans aside too, the
 * way the finger is straight and the way it bends to there, and how far it is bent at rest. */
interface Digit { bone: Object3D; rest: Float64Array; axis: Float64Array; leans: { straight: Float64Array; bends: Float64Array; bent: number } | null }

/** Where a finger's bone was, seen from the wrist at the T pose (legs), how it was turned to hang, and where it then is. */
interface Hung { was: ArrayLike<number>; turn: Float64Array; at: ArrayLike<number> }

interface Frame { turn: Float64Array; place: Float64Array }

/** how one leans that does not */
const UPRIGHT = [ 0, 0, 0, 1 ];
const _q = new Float64Array( 4 ), _r = new Float64Array( 4 ), _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _a = new Float64Array( 3 ), _b = new Float64Array( 3 );

/** a turn followed by one about an arm at the T pose, by an angle */
function roll( q: Float64Array, angle: number ): void {

	_r[ 0 ] = Math.sin( angle / 2 );
	_r[ 1 ] = _r[ 2 ] = 0;
	_r[ 3 ] = Math.cos( angle / 2 );
	mul( q, 0, _r, 0, q, 0 );

}

/** the turn by an angle about an axis (a unit vector) */
function about( out: Float64Array, axis: ArrayLike<number>, angle: number ): void {

	for ( let k = 0; k < 3; k ++ ) out[ k ] = axis[ k ] * Math.sin( angle / 2 );
	out[ 3 ] = Math.cos( angle / 2 );

}

export class Rig {

	/** the figure as a performer poses it (Performer.ts) */
	readonly body: BodyFigure;
	private readonly model: Object3D;
	private readonly names: RigNames;
	private readonly offsets = new Float64Array( COUNT * 3 );
	private bound: Bound[] = [];
	private digits: Digit[] = [];
	// the hip joints' height over the soles in the bones' units, and the hips' bone from their middle
	private unit = 1;
	private readonly pelvis = new Float64Array( 3 );

	/** `model`: what the figure's bones hang in, unturned, scaled alike along its axes, its soles on the
	 * ground at the height 0 of its parent, its bones at rest. */
	constructor( model: Object3D, names: RigNames, skin: RestSkin ) {

		this.model = model;
		this.names = names;
		const unit = () => this.unit * model.scale.y;
		this.body = { get leg() {

			return unit();

		}, offsets: this.offsets, ankle: null, tip: null, bearing: null, fingers: null, volume: null };
		this.measure( skin );

	}

	private boneOf( name: string ): Object3D {

		const bone = this.model.getObjectByName( name );
		if ( ! bone ) throw new Error( `the figure has no bone ${ name }` );
		return bone;

	}

	private measure( skin: RestSkin ): void {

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
			if ( name === undefined && ! ( joint.endsWith( 'Toes' ) && names.foot ) ) throw new Error( `the figure names no bone for ${ joint }` );
			return name === undefined ? null : this.boneOf( name );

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
		// the feet straight ahead, and the legs with them as far as they are what turns them out
		for ( const side of [ 'left', 'right' ] as const ) {

			if ( ! bones[ J[ `${ side }Toes` ] ] ) continue;
			const p = place( `${ side }Foot` ), q = place( `${ side }Toes` ), out = Math.atan2( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] );
			for ( const [ joint, share ] of [ [ 'UpperLeg', HIP ], [ 'LowerLeg', HIP ], [ 'Foot', 1 ] ] as const ) {

				const q = align[ J[ `${ side }${ joint }` ] ];
				_r.set( [ 0, Math.sin( - out * share / 2 ), 0, Math.cos( out * share / 2 ) ] );
				mul( q, 0, _r, 0, q, 0 );

			}

		}
		// and the hands with them, their knuckles in line ahead of the wrist and level
		for ( const side of [ 'left', 'right' ] as const ) {

			const fore = align[ J[ `${ side }LowerArm` ] ], hand = align[ J[ `${ side }Hand` ] ], wrist = place( `${ side }Hand` );
			hand.set( fore );
			if ( ! names.fingers ) continue;
			const knuckles = names.fingers[ side ].slice( 1 ).map( ( [ first ] ) => frameOf( this.boneOf( first ) ).place );
			for ( let k = 0; k < 3; k ++ ) {

				_a[ k ] = knuckles.reduce( ( sum, at ) => sum + at[ k ], 0 ) / knuckles.length - wrist[ k ];
				_b[ k ] = k ? 0 : side === 'left' ? 1 : - 1;
				_v[ k ] = knuckles[ 0 ][ k ] - knuckles[ knuckles.length - 1 ][ k ];

			}
			const length = Math.hypot( _a[ 0 ], _a[ 1 ], _a[ 2 ] );
			for ( let k = 0; k < 3; k ++ ) _a[ k ] /= length;
			between( hand, 0, _a, 0, _b, 0 );
			turn( _v, 0, hand, 0, _v, 0 );
			roll( hand, Math.atan2( _v[ 1 ], _v[ 2 ] ) );
			// (the forearm goes half the way round with it, as an arm's two bones do)
			for ( let k = 0; k < 4; k ++ ) _q[ k ] = k < 3 ? - fore[ k ] : fore[ k ];
			mul( _q, 0, hand, 0, _q, 0 );
			roll( fore, Math.atan2( _q[ 0 ], _q[ 3 ] ) );

		}

		// the hips are the middle of the hip joints, wherever the bone that carries them turns about
		const left = place( 'leftUpperLeg' ), right = place( 'rightUpperLeg' ), hips = left.map( ( v, k ) => ( v + right[ k ] ) / 2 );
		const sole = - model.position.y / model.scale.y, far = ( a: Joint, b: Joint ) => Math.hypot( ...place( a ).map( ( v, k ) => v - place( b )[ k ] ) );
		const ankle = ( place( 'leftFoot' )[ 1 ] + place( 'rightFoot' )[ 1 ] ) / 2 - sole;
		const unit = this.unit = ankle + ( far( 'leftUpperLeg', 'leftLowerLeg' ) + far( 'rightUpperLeg', 'rightLowerLeg' ) + far( 'leftLowerLeg', 'leftFoot' ) + far( 'rightLowerLeg', 'rightFoot' ) ) / 2;
		for ( let j = 1; j < COUNT; j ++ ) {

			const p = PARENT[ j ], bone = bones[ j ];
			if ( ! bone ) {

				offsets.set( [ 0, BALL - ankle / unit, names.foot!.ball / unit ], j * 3 );
				continue;

			}
			const at = frameOf( bone ).place, was = p === 0 ? hips : frameOf( bones[ p ]! ).place;
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = ( at[ k ] - was[ k ] ) / unit;
			turn( offsets, j * 3, align[ p ], 0, _v, 0 );

		}
		for ( let k = 0; k < 3; k ++ ) this.pelvis[ k ] = place( 'hips' )[ k ] - hips[ k ];
		body.ankle = [ ankle / unit - ANKLE, ( names.foot?.ahead ?? 0 ) / unit ];
		body.tip = names.foot?.tip === undefined ? null : [ - ankle / unit, names.foot.tip / unit ];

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
		this.thickness( skin, bones, ( o ) => frameOf( o ), align, this.hands( ( o ) => frameOf( o ), align, skin ) );

	}

	// The body's volume, from the figure's skin as it rests: every point of it by the bone it goes with the most.
	private thickness( { points, by, bones: own }: RestSkin, bones: readonly ( Object3D | null )[], frameOf: ( o: Object3D ) => Frame, align: readonly Float64Array[], hung: ReadonlyMap<Object3D, Hung> ): void {

		const { unit } = this, skin: number[][] = PARTS.map( () => [] ), parts = own.map( ( bone ) => {

			let up: Object3D | null = bone;
			while ( up && ! bones.includes( up ) ) up = up.parent;
			return up ? PART_OF[ bones.indexOf( up ) ] : - 1;

		} );
		for ( let i = 0, skip = Math.max( Math.ceil( by.length / PLACES ), 1 ); i < by.length; i += skip ) {

			const part = parts[ by[ i ] ];
			if ( part < 0 ) continue;
			const { place } = frameOf( bones[ PARTS[ part ] ]! );
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = ( points[ i * 3 + k ] - place[ k ] ) / unit;
			turn( _v, 0, align[ PARTS[ part ] ], 0, _v, 0 );
			// (a finger as it hangs)
			const finger = hung.get( own[ by[ i ] ] );
			if ( finger ) {

				for ( let k = 0; k < 3; k ++ ) _v[ k ] -= finger.was[ k ];
				turn( _v, 0, finger.turn, 0, _v, 0 );
				for ( let k = 0; k < 3; k ++ ) _v[ k ] += finger.at[ k ];

			}
			skin[ part ].push( _v[ 0 ], _v[ 1 ], _v[ 2 ] );

		}
		this.body.volume = volumeOf( skin, this.offsets );
		// (the flesh about the middle of the palms and at the root of the thumbs, which is what they rest on: the fingers bend)
		const under = [ 'leftHand', 'rightHand' ].map( ( hand ) => {

			const part = skin[ PARTS.indexOf( J[ hand as Joint ] ) ];
			let low = 0;
			for ( let i = 0; i < part.length; i += 3 ) if ( Math.abs( Math.abs( part[ i ] ) - PALM[ 0 ] ) < ABOUT ) low = Math.min( low, part[ i + 1 ] );
			return low;

		} );
		this.body.palm = [ PALM[ 0 ], Math.min( ( under[ 0 ] + under[ 1 ] ) / 2, PALM[ 1 ] ), 0 ];

	}

	// The fingers, each a plane of three bones: how they lie from the wrist at the T pose, what turns each, and how each was
	// brought to hang.
	private hands( frameOf: ( o: Object3D ) => Frame, align: readonly Float64Array[], skin: RestSkin ): Map<Object3D, Hung> {

		const { names, body, unit } = this;
		this.digits = [];
		const hung = new Map<Object3D, Hung>();
		if ( ! names.fingers ) return hung;
		body.fingers = ( [ 'left', 'right' ] as const ).map( ( side ) => {

			const flip = side === 'left' ? 1 : - 1, hand = J[ `${ side }Hand` ], on = align[ hand ], wrist = frameOf( this.boneOf( names.bones[ `${ side }Hand` ]! ) ).place, onBack = Float64Array.of( - on[ 0 ], - on[ 1 ], - on[ 2 ], on[ 3 ] );
			// (the way the hand points, and so its middle finger, about)
			const ahead = Float64Array.of( flip, 0, 0 );
			return names.fingers![ side ].map( ( bones, i ) => {

				const found = bones.map( ( name ) => this.boneOf( name ) );
				const seen = ( place: ArrayLike<number> ) => {

					const v = new Float64Array( 3 );
					for ( let k = 0; k < 3; k ++ ) v[ k ] = ( place[ k ] - wrist[ k ] ) / unit;
					turn( v, 0, on, 0, v, 0 );
					return v;

				};
				// (its last bone has no other end: it runs as the flesh about it does, and is about as long as the one before)
				const [ , before, end ] = found.map( frameOf ), tip = fleshOf( skin, found[ 2 ], end.place ), long = Math.hypot( ...end.place.map( ( v, k ) => v - before.place[ k ] ) ) * LAST;
				for ( let k = 0; k < 3; k ++ ) tip[ k ] = end.place[ k ] + tip[ k ] * long;
				const parts = [ ...found.map( ( bone ) => seen( frameOf( bone ).place ) ), seen( tip ) ], last = parts[ 3 ], was = parts.map( ( part ) => part.slice() ), lengths = [ 0, 1, 2 ].map( ( k ) => Math.hypot( ...parts[ k ].map( ( v, n ) => parts[ k + 1 ][ n ] - v ) ) );
				// a finger is straight along the palm; a thumb as it rests, and bends to before the palm
				const straight = Float64Array.from( i ? parts[ 0 ].map( ( _, n ) => n === 1 ? 0 : last[ n ] - parts[ 0 ][ n ] ) : parts[ 0 ].map( ( v, n ) => parts[ 1 ][ n ] - v ) );
				const l = Math.hypot( ...straight );
				for ( let k = 0; k < 3; k ++ ) straight[ k ] /= l;
				// (its first bone draws it nearer to the way the hand points)
				const drawn = Float64Array.of( 0, 0, 0, 1 );
				if ( i ) {

					between( drawn, 0, straight, 0, ahead, 0 );
					partOf( drawn, 0, drawn, 0, TOGETHER );
					turn( straight, 0, drawn, 0, straight, 0 );
					for ( const part of parts.slice( 1 ) ) {

						for ( let k = 0; k < 3; k ++ ) _v[ k ] = part[ k ] - parts[ 0 ][ k ];
						turn( _v, 0, drawn, 0, _v, 0 );
						for ( let k = 0; k < 3; k ++ ) part[ k ] = _v[ k ] + parts[ 0 ][ k ];

					}

				}
				const bends = i ? Float64Array.of( 0, - 1, 0 ) : Float64Array.of( OPPOSED[ 0 ] * flip - last[ 0 ], OPPOSED[ 1 ] - last[ 1 ], OPPOSED[ 2 ] - last[ 2 ] );
				const along = bends[ 0 ] * straight[ 0 ] + bends[ 1 ] * straight[ 1 ] + bends[ 2 ] * straight[ 2 ];
				for ( let k = 0; k < 3; k ++ ) bends[ k ] -= straight[ k ] * along;
				const m = Math.hypot( ...bends );
				for ( let k = 0; k < 3; k ++ ) bends[ k ] /= m;
				let bent = 0;
				const maker = lengths.map( ( _, k ) => {

					const d = parts[ k ].map( ( v, n ) => parts[ k + 1 ][ n ] - v ), a = Math.atan2( d[ 0 ] * bends[ 0 ] + d[ 1 ] * bends[ 1 ] + d[ 2 ] * bends[ 2 ], d[ 0 ] * straight[ 0 ] + d[ 1 ] * straight[ 1 ] + d[ 2 ] * straight[ 2 ] ), own = a - bent;
					bent = a;
					return own;

				} );
				// (it bends about the axis square to its plane, seen from the bone's parent as it rests)
				const axis = Float64Array.of( straight[ 1 ] * bends[ 2 ] - straight[ 2 ] * bends[ 1 ], straight[ 2 ] * bends[ 0 ] - straight[ 0 ] * bends[ 2 ], straight[ 0 ] * bends[ 1 ] - straight[ 1 ] * bends[ 0 ] );
				const at = parts[ 0 ].slice(), all = new Float64Array( 4 );
				let curled = 0;
				found.forEach( ( bone, n ) => {

					const by = HANGS[ i ][ n ] - maker[ n ];
					curled += by;
					about( all, axis, curled );
					mul( all, 0, all, 0, drawn, 0 );
					hung.set( bone, { was: was[ n ], turn: all.slice(), at: at.slice() } );
					for ( let k = 0; k < 3; k ++ ) _v[ k ] = was[ n + 1 ][ k ] - was[ n ][ k ];
					turn( _v, 0, all, 0, _v, 0 );
					for ( let k = 0; k < 3; k ++ ) at[ k ] += _v[ k ];

					// (seen from its parent, which was drawn with it but for the hand; and it is drawn itself, once)
					const up = frameOf( bone.parent! ).turn, seen = new Float64Array( 3 ), within = ( way: ArrayLike<number> ) => {

						const v = new Float64Array( 3 );
						seenFrom( v, 0, on, 0, way, 0 );
						seenFrom( v, 0, up, 0, v, 0 );
						return v;

					}, rest = Float64Array.from( bone.quaternion.toArray() );
					if ( n ) seenFrom( seen, 0, drawn, 0, axis, 0 );
					else {

						// (from the wrist's space at the T pose into its parent's)
						for ( let k = 0; k < 4; k ++ ) _r[ k ] = k < 3 ? - up[ k ] : up[ k ];
						mul( _r, 0, _r, 0, onBack, 0 );
						mul( _q, 0, _r, 0, drawn, 0 );
						mul( _q, 0, _q, 0, on, 0 );
						mul( _q, 0, _q, 0, up, 0 );
						mul( rest, 0, _q, 0, rest, 0 );
						seen.set( axis );

					}
					seenFrom( seen, 0, on, 0, seen, 0 );
					seenFrom( seen, 0, up, 0, seen, 0 );
					about( _q, seen, by );
					mul( rest, 0, _q, 0, rest, 0 );
					this.digits.push( { bone, axis: seen, rest, leans: n ? null : { straight: within( straight ), bends: within( bends ), bent: HANGS[ i ][ 0 ] } } );

				} );
				return { base: parts[ 0 ], straight, bends, lengths, rest: HANGS[ i ], thick: THICK };

			} );

		} ) as unknown as readonly [ Fingers, Fingers ];
		return hung;

	}

	/** Put the figure in a pose, as a performer shows it. What draws it puts it on its place, facing as it does (`Shown`); that it
	 * leans with the ground it lies on is done here. */
	pose( { turns, places, bends, leans = UPRIGHT }: Pick<Shown, 'turns' | 'places' | 'bends'> & Partial<Pick<Shown, 'leans'>> ): void {

		const { model } = this, scale = model.scale.y;
		for ( const { joint, bone, on, before, after, origin } of this.bound ) {

			if ( on >= 0 ) from( _q, 0, turns, on * 4, turns, joint * 4 );
			else mul( _q, 0, leans, 0, turns, joint * 4 );
			mul( _q, 0, before, 0, _q, 0 );
			mul( _q, 0, _q, 0, after, 0 );
			bone.quaternion.set( _q[ 0 ], _q[ 1 ], _q[ 2 ], _q[ 3 ] ).normalize();
			if ( ! origin ) continue;
			turn( _v, 0, leans, 0, places, joint * 3 );
			for ( let k = 0; k < 3; k ++ ) _v[ k ] = _v[ k ] / scale - origin[ k ];
			_v[ 0 ] -= model.position.x / scale;
			_v[ 1 ] -= model.position.y / scale;
			_v[ 2 ] -= model.position.z / scale;
			if ( joint === 0 ) {

				turn( _a, 0, turns, 0, this.pelvis, 0 );
				turn( _a, 0, leans, 0, _a, 0 );
				for ( let k = 0; k < 3; k ++ ) _v[ k ] += _a[ k ];

			}
			turn( _v, 0, before, 0, _v, 0 );
			bone.position.set( _v[ 0 ], _v[ 1 ], _v[ 2 ] );

		}
		this.digits.forEach( ( { bone, axis, rest, leans }, i ) => {

			about( _q, axis, bends[ i ] );
			mul( _q, 0, _q, 0, rest, 0 );
			const finger = i / BONES, aside = leans ? bends[ ASIDE + finger ] : 0, turned = finger % FINGERS_A_HAND ? 0 : bends[ ALONG + finger / FINGERS_A_HAND ];
			if ( aside || turned ) {

				// (from where it is bent to, toward the axis)
				const { straight, bends: to, bent } = leans!, a = bent + bends[ i ], c = Math.cos( a ), s = Math.sin( a );
				for ( let k = 0; k < 3; k ++ ) _v[ k ] = straight[ k ] * s - to[ k ] * c;
				about( _r, _v, aside );
				mul( _q, 0, _r, 0, _q, 0 );
				if ( turned ) {

					for ( let k = 0; k < 3; k ++ ) _w[ k ] = straight[ k ] * c + to[ k ] * s;
					turn( _w, 0, _r, 0, _w, 0 );
					about( _r, _w, turned );
					mul( _q, 0, _r, 0, _q, 0 );

				}

			}
			bone.quaternion.set( _q[ 0 ], _q[ 1 ], _q[ 2 ], _q[ 3 ] );

		} );

	}

}
