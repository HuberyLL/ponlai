// Wings that beat, on whatever grows them: a bird, or a long body in the air.
//
// The beat is read off living birds ( gaits/pigeon.ts ); a glide is the same wing held still, so that one goes over into
// the other at any moment. A wing opens and closes like a fan: small bones along the arm carry the feathers, those at the
// hand going with it and the others staying square to the arm. They bend under the air as it presses on them, a moment
// after the arm.
import type { BodyHead, Bones } from './Body.ts';
import { along } from './Gait.ts';
import { about, add, after, blend, chances, clamp, cross, dot, ease, laid, mix, size, slerp, Spring, sub, times, turned, unit, wander, type Turn, type Vec } from './turns.ts';

/** Out from the body, up, ahead: closed rows over a beat, from the top of the stroke. */
type Rows = [ number[], number[], number[] ];
export interface Beat {
	/** from the shoulder to the wrist, 1: as far as it reaches */
	wrist: Rows;
	/** the way the hand points, and what is square to the inner wing and to the hand */
	hand: Rows;
	inner: Rows;
	outer: Rows;
}

/** `on`: the piece of the arm it grows from; `fan`: how far it goes with the hand; `end`: where its feathers end */
interface Ray { bones: number[]; on: number; fan: number; end: Vec }
/** `rides`, `tucks`: how far up its shoulder goes as it is folded, where it grows low on the body, and how far in, where it grows beside it ( m ) */
export interface WingBones { side: number; bones: number[]; rays: Ray[]; tip: Vec; long: number; rides?: number; tucks?: number }

/** How a kind of bird flies. A larger one does all of it more slowly: by the root of its wing's length ( m ). */
export interface Flies {
	beat: Beat;
	/** beats a second, and the speed it goes at with ease ( m/s ), of one whose wing is a metre long */
	rate: number;
	ease: number;
	/** how many beats at a time, and how long it glides between ( s ) */
	beats: [ number, number ];
	glides: [ number, number ];
	/** how far its feathers bend at most ( rad ) */
	bends: number;
	/** how its wings lie when they are shut, where that is not as a bird's do */
	shut?: Record<keyof Beat, Vec>;
}

const UP: Vec = [ 0, 1, 0 ];
/** a wing held still: spread wide, and drawn back when it goes fast */
const SPREAD = { wrist: [ 0.95, 0.09, 0.25 ], hand: [ 0.955, 0.15, - 0.25 ], inner: [ - 0.09, 1, 0 ], outer: [ - 0.16, 0.99, 0.02 ] } satisfies Record<keyof Beat, Vec>;
const SWEPT = { wrist: [ 0.8, 0.06, 0.36 ], hand: [ 0.72, 0.04, - 0.69 ], inner: [ - 0.06, 1, 0 ], outer: [ - 0.05, 1, 0 ] } satisfies Record<keyof Beat, Vec>;
/** a wing shut: the wrist before and under the shoulder, the hand back along the body, all of it on edge */
const SHUT = { wrist: [ 0.42, - 0.86, 0 ], hand: [ - 0.1, 0.03, - 1 ], inner: [ 1, 0.85, 0 ], outer: [ 1, 0.8, 0 ] } satisfies Record<keyof Beat, Vec>;
/** the part of a beat at which it is borne up the most */
export const BORNE = 0.33;

interface Wing extends WingBones {
	long1: number;
	long2: number;
	/** the ways of its pieces at rest, and from the shoulder to the wrist */
	ways: [ Vec, Vec, Vec ];
	span: Vec;
	/** each ray's way at rest, how far out along the arm it is, how far it is bent, and where its end was */
	fan: { way: Vec; out: number; bent: Spring; end: Vec; was: Vec; normal: Vec }[];
}

/** Beats and glides: a few of the one, then some time of the other. */
export class Beating {

	/** where it is in its beat, how hard it beats ( 0: it glides ) */
	phase = 0.7;
	readonly strength = new Spring( 0.6 );
	private readonly flies: Pick<Flies, 'rate' | 'beats' | 'glides'>;
	/** how much more slowly than one whose wing is a metre long */
	private readonly slow: number;
	private readonly dice: () => number;
	/** whether it glides now, and how many beats or seconds more */
	private glides = false;
	private left = 4;

	constructor( flies: Pick<Flies, 'rate' | 'beats' | 'glides'>, slow: number, seed: number ) { this.flies = flies; this.slow = slow; this.dice = chances( seed * 7 + 1 ); }

	/** `need`: how hard it must beat to go as it does; `climb`: how steeply it does. */
	step( dt: number, need: number, climb: number ): void {

		const { flies, slow } = this;
		this.left -= this.glides ? dt : this.rate() * dt;
		if ( this.glides && ( this.left < 0 && climb > - 0.1 || need > 0.95 ) ) { this.glides = false; this.left = mix( ...flies.beats, this.dice() ); }
		else if ( ! this.glides && ( this.left < 0 && need < 0.85 || need < 0.1 ) ) { this.glides = true; this.left = mix( ...flies.glides, this.dice() ) * slow; }
		this.strength.step( this.glides ? 0 : clamp( 0.45 + 0.6 * need, 0.5, 1.08 ), 0.62 / slow, dt );
		// (out of a glide it lifts its wings first)
		if ( this.strength.value < 0.01 ) this.phase = 0.7;
		else this.phase = ( this.phase + this.rate() * dt ) % 1;

	}

	/** On the ground its wings are still. */
	rests( dt: number ): void {

		this.glides = true;
		this.left = 0;
		this.strength.step( 0, 0.9 / this.slow, dt );
		// (the beat it is in still goes on as it dies away)
		this.phase = this.strength.value < 0.01 ? 0.7 : ( this.phase + this.rate() * dt ) % 1;

	}
	/** Before it leaps its wings go up, for the first stroke to go with it. `part`: how much of that time is over. */
	raises( dt: number, part: number ): void {

		if ( this.strength.value < 0.02 ) this.phase = 0.74;
		this.glides = false;
		this.left = 7;
		this.strength.step( 1.08, 1.5 / this.slow, dt );
		this.phase = Math.min( this.phase + this.rate() * dt * ease( 0.5, 1, part ), 0.99 );

	}

	/** Beats a second now. */
	private rate(): number { return this.flies.rate / this.slow * ( 0.86 + 0.2 * this.strength.value ); }

}

export class Wings {

	private readonly flies: Flies;
	/** the speed it goes at with ease ( m/s ) */
	private readonly easy: number;
	private readonly seed: number;
	/** the root of a wing's length */
	private readonly slow: number;
	private readonly wings: Wing[];

	constructor( body: BodyHead & { wings: WingBones[] }, flies: Flies, easy: number, seed: number ) {

		this.flies = flies;
		this.easy = easy;
		this.seed = seed;
		this.slow = Math.sqrt( body.wings[ 0 ].long );
		const { at: p } = body;
		this.wings = body.wings.map( ( w ): Wing => {

			const [ a, b, c ] = w.bones, arm = sub( p[ b ], p[ a ] ), fore = sub( p[ c ], p[ b ] ), span = sub( p[ c ], p[ a ] );
			return { ...w, long1: size( arm ), long2: size( fore ), ways: [ unit( arm ), unit( fore ), unit( sub( w.tip, p[ c ] ) ) ], span: unit( span ),
				fan: w.rays.map( ( r ) => ( { way: unit( sub( r.end, p[ r.bones[ 0 ] ] ) ), out: clamp( Math.abs( p[ r.bones[ 0 ] ][ 0 ] - p[ a ][ 0 ] ) / Math.abs( span[ 0 ] ), 0, 1 ), bent: new Spring( 0.1 ), end: [ 0, 0, 0 ], was: [ 0, 0, 0 ], normal: UP } ) ) };

		} );

	}

	/** Every wing at a moment of the beat. `trunk`: how what they grow from is turned; `swept`: how far they are drawn back for speed; `shut`: how far they are folded; `high`: how far it is over the ground ( m ). */
	spread( bones: Bones, trunk: Turn, beating: Beating, swept: number, time: number, dt: number, shut = 0, high = Infinity ): void { for ( const wing of this.wings ) this.open( wing, bones, trunk, beating, swept, time, dt, shut, high ); }
	/** Once the bones are laid: where the feathers' ends have come. `began`: how far it goes in a step, as it begins. */
	came( bones: Bones, began: Vec | null ): void {

		for ( const wing of this.wings ) wing.rays.forEach( ( r, i ) => {

			const ray = wing.fan[ i ];
			ray.was = ray.end;
			ray.end = bones.carry( r.bones[ 2 ], r.end );
			if ( began ) ray.was = sub( ray.end, began );

		} );

	}

	/** What a row of three says at a part of the beat: the beat laid over the wing held still. */
	private held( what: keyof Beat, phase: number, w: number, swept: number ): Vec {

		const rows = this.flies.beat[ what ], still = blend( SPREAD[ what ], SWEPT[ what ], swept );
		return [ 0, 1, 2 ].map( ( k ) => mix( still[ k ], along( rows[ k ], phase ), w ) ) as Vec;

	}

	/** One wing: the arm from the shoulder to where the beat has the wrist, the hand, and the fan of its feathers. */
	private open( wing: Wing, bones: Bones, trunk: Turn, { phase: at, strength: { value: strength } }: Beating, swept: number, time: number, dt: number, shut: number, high: number ): void {

		const { slow, seed, easy } = this, { side, bones: ids } = wing, calm = 1 - Math.min( strength, 1 ), held = ( what: keyof Beat, phase: number ) => this.held( what, phase, strength, swept );
		// (near the ground it does not beat down so far)
		const least = 0.2 - 0.75 * high / wing.long, shy = ( v: Vec ): Vec => v[ 1 ] < least ? [ v[ 0 ], least - 0.2 + 0.2 * Math.exp( ( v[ 1 ] - least ) / 0.2 ), v[ 2 ] ] : v;
		// (nor, where it lies over to a side, on that side)
		const deep = Math.min( least - 0.2, - 0.12 ), clears = ( v: Vec ): Vec => { if ( v[ 1 ] >= deep ) return v; const k = Math.sqrt( ( 1 - deep * deep ) / Math.max( 1 - v[ 1 ] * v[ 1 ], 1e-3 ) ); return [ v[ 0 ] * k, deep, v[ 2 ] * k ]; };
		// (in a glide it keeps its balance by small movements)
		const trims = calm * ( 1 - shut ) * ( 0.05 * wander( time * 0.9 / slow, seed + 7 * side ) + 0.035 * wander( time * 0.37 / slow, seed + 5 ) );
		const world = ( v: Vec, up = 0 ) => turned( trunk, [ v[ 0 ] * side, v[ 1 ] + up, v[ 2 ] ] );
		// (a second pair of wings goes a little after the first)
		const phase = at - 0.17 * ( this.wings.indexOf( wing ) >> 1 ), wrist = shy( held( 'wrist', phase ) );
		// (it shuts from the arm outward)
		const arms = ease( 0, 0.85, shut ), hands = ease( 0.1, 1, shut ), as = ( what: keyof Beat, v: Vec, up: number, k: number ) => { const on = clears( unit( world( v, up ) ) ); return k ? unit( blend( on, unit( world( ( this.flies.shut ?? SHUT )[ what ] ) ), k ) ) : on; };
		const out = as( 'wrist', wrist, trims, arms ), hand = as( 'hand', shy( held( 'hand', phase ) ), 1.6 * trims, hands ), inner = as( 'inner', held( 'inner', phase ), 0, arms ), outer = as( 'outer', held( 'outer', phase ), 0, hands );
		// ---- the arm, its elbow behind
		const { long1: a, long2: b } = wing, d = Math.max( ( a + b ) * mix( mix( 0.9, 0.985, clamp( ( size( wrist ) - 0.8 ) / 0.2, 0, 1 ) ), 0.2, arms ), 1.04 * Math.abs( a - b ) ), x = ( a * a - b * b + d * d ) / ( 2 * d ), h = Math.sqrt( Math.max( a * a - x * x, 0 ) ), behind = unit( times( cross( inner, out ), side ) );
		const elbow = add( times( out, x ), behind, h ), arm = laid( wing.ways[ 0 ], UP, unit( elbow ), inner ), fore = laid( wing.ways[ 1 ], UP, unit( sub( times( out, d ), elbow ) ), inner ), palm = laid( wing.ways[ 2 ], UP, hand, outer );
		if ( arms && ( wing.rides || wing.tucks ) ) bones.slide( ids[ 0 ], [ - wing.side * ( wing.tucks ?? 0 ) * arms, ( wing.rides ?? 0 ) * arms, 0 ] );
		[ arm, fore, palm ].forEach( ( q, i ) => bones.point( ids[ i ], q ) );
		// ---- its feathers
		const square = laid( wing.span, UP, out, inner );
		wing.rays.forEach( ( r, i ) => {

			const ray = wing.fan[ i ], open = r.fan > 0 ? slerp( square, palm, r.fan ) : slerp( trunk, square, 0.3 + 0.7 * ray.out );
			// (shut, all of them lie along its side, each a little under the next)
			const lies = hands ? slerp( open, laid( ray.way, UP, unit( world( [ 0, 0.3 * ( i / wing.rays.length - 0.5 ), - 1 ] ) ), outer ), hands ) : open, on = turned( lies, ray.way ), v = times( sub( ray.end, ray.was ), 1 / dt );
			// (the air presses by how fast it is met; from above a feather gives way less)
			const press = - dot( v, ray.normal ) * size( v ) / ( easy * easy ), most = this.flies.bends * mix( 0.5, 1, r.fan ), bent = ray.bent.step( ( 1 - hands ) * most * ( 0.16 + ( press > 0 ? 0.84 * Math.tanh( 0.8 * press ) : 0.5 * Math.tanh( 0.8 * press ) ) ), 4.6 / slow, dt, 0.75 );
			const normal = turned( lies, UP ), axis = unit( cross( on, normal ) ), mid = after( about( axis, 0.42 * bent ), lies );
			ray.normal = normal;
			bones.point( r.bones[ 0 ], lies );
			bones.point( r.bones[ 1 ], mid );
			bones.point( r.bones[ 2 ], after( about( axis, 0.58 * bent ), mid ) );

		} );

	}

}
