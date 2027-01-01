// A beast's body as the motion knows it: its bones as they lie when it stands, and what each is to it.
//
// A pose is told by how each bone is turned from how it stands, in the world, and where its joint is. So a
// bone needs no axes of its own, and one that nothing is said of goes along with the one it hangs from.
import type { BearingName } from './Bearing.ts';
import type { WingBones } from './Wings.ts';
import type { LegName, Manner } from './Gait.ts';
import { add, slerp, sub, turned, type Turn, type Vec } from './turns.ts';

export interface Leg {
	kind: 'fore' | 'hind';
	/** 1 the left, - 1 the right */
	side: number;
	/** of a third or a fourth pair, between the others: which of the first four it keeps time with. It comes after those in `legs` */
	times?: LegName;
	/** the blade it hangs from ( - 1: from the trunk itself ) */
	blade: number;
	/** the upper bone, the lower one, and the long one of the foot */
	bones: [ number, number, number ];
	/** the first joints of its toes, the one of them that is the middle of the ball, and the tip of that toe */
	toes: number[];
	ball: number;
	tip: number;
	/** how high the bone it stands on is over the ground, where the two feet did not stand alike at rest ( m ) */
	sole?: number;
}

interface Told { at: number; count: number; type: 'f32' | 'u32' | 'u16' | 'u8' }

export interface BodyHead {
	name: string;
	plan: string;
	/** how it bears itself ( the build says it ) */
	bears?: BearingName;
	points: number;
	names: string[];
	/** the bone each hangs from ( - 1: none ); a bone comes after the one it hangs from */
	up: number[];
	at: Vec[];
	/** bones over a joint that go half of the way that the bone after the joint does */
	half: [ number, number ][];
	/** what else grows on it as a row of bones: tails that stand in a fan, a snake that lies on it, necks with a head each, that the last of its bones carries */
	grown?: { bones: number[]; kind: 'tail' | 'snake' | 'neck' }[];
	/** where in the skin's `index` and then in its `thinner` the triangles of its fins, its feathers and all the rest are: the whole, then thinner ones for afar and how far each strays ( m ) */
	levels: Record<'rest' | 'feathers' | 'fins', { from: number; count: number; strays: number }[]>;
	arrays: Record<string, Told>;
}

export interface FourLegged extends BodyHead {
	plan: 'four';
	/** it stands on the tips of its toes, not on the balls of its feet */
	hoof?: boolean;
	legs: Leg[];
	pelvis: number;
	/** from the hips to the chest; the last carries the blades */
	spine: number[];
	neck: number[];
	head: number;
	nose: number;
	jaw: number;
	/** one tail, or none */
	tail: number[];
	ears: number[];
	/** folded along its sides as it goes about, and open as it runs */
	wings?: WingBones[];
	/** its back does not bend, as one under a shell */
	stiff?: boolean;
	/** it walks on the whole of its hind feet, from heel to toe, and on the knuckles of its hands, as the great apes do */
	flat?: boolean;
	/** how its kind goes, and its speeds beside those of most ( walking, trotting, running ) */
	goes?: Manner & { speeds?: [ number, number, number ] };
	/** it carries its tail up over its back, not down behind it */
	flies?: boolean;
	/** how high its hips stand ( m ) */
	high: number;
}

export interface Skin { position: Float32Array; normal: Float32Array; index: Uint32Array; thinner: Uint32Array; bone: Uint8Array; share: Uint8Array; kind: Uint8Array }

export interface BeastBody<Head extends BodyHead = BodyHead> { head: Head; skin: Skin }

/** A body's file: the length of what is told of it, that, and its arrays. */
export function readBody( file: ArrayBuffer ): BeastBody {

	const long = new DataView( file ).getUint32( 0, true ), head = JSON.parse( new TextDecoder().decode( new Uint8Array( file, 4, long ) ) ) as BodyHead, from = 4 + long;
	if ( ! ( head.levels as unknown ) ) throw new Error( `the body of ${ head.name } was written for another version: thin it again` );
	const take = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, u8: Uint8Array };
	const skin = Object.fromEntries( Object.entries( head.arrays ).map( ( [ name, { at, count, type } ] ) => [ name, new take[ type ]( file, from + at, count ) ] ) );
	return { head, skin: skin as unknown as Skin };

}

/** The bones of one beast as they are now. */
export class Bones {

	readonly up: readonly number[];
	readonly rest: readonly Vec[];
	/** how each is turned from how it stands, and where its joint is, in the world */
	readonly turn: Turn[];
	readonly at: Vec[];
	private readonly half: readonly ( readonly [ number, number ] )[];
	/** those that are told where to point, and those moved from their place on the bone they hang from */
	private readonly told: ( Turn | null )[];
	private readonly slid: ( Vec | null )[];

	constructor( head: BodyHead ) {

		this.up = head.up;
		this.rest = head.at;
		this.half = head.half;
		this.turn = head.at.map( () => [ 0, 0, 0, 1 ] );
		this.at = head.at.map( ( p ) => [ ...p ] );
		this.told = head.at.map( () => null );
		this.slid = head.at.map( () => null );

	}
	/** Forget what was told. */
	clear(): void { this.told.fill( null ); this.slid.fill( null ); }
	point( bone: number, turn: Turn ): void { this.told[ bone ] = turn; }
	pointed( bone: number ): Turn | null { return this.told[ bone ]; }
	slide( bone: number, by: Vec ): void { this.slid[ bone ] = by; }
	/** Lays every bone from what was told, the first one's joint at a place. */
	lay( at: Vec, from = 0 ): void {

		const { up, rest, turn, told, slid } = this;
		// (all bones of all beasts, a few times a step: the places are written over, not made anew, or most of what the step costs is clearing up)
		for ( let i = from; i < up.length; i ++ ) {

			const p = up[ i ], to = this.at[ i ];
			turn[ i ] = told[ i ] ?? ( p >= 0 ? turn[ p ] : turn[ i ] );
			if ( p < 0 ) { to[ 0 ] = at[ 0 ]; to[ 1 ] = at[ 1 ]; to[ 2 ] = at[ 2 ]; continue; }
			const by = slid[ i ], a = rest[ i ], b = rest[ p ], on = this.at[ p ], q = turn[ p ], x = q[ 0 ], y = q[ 1 ], z = q[ 2 ], w = q[ 3 ];
			let u = a[ 0 ] - b[ 0 ], v = a[ 1 ] - b[ 1 ], s = a[ 2 ] - b[ 2 ];
			if ( by ) { u += by[ 0 ]; v += by[ 1 ]; s += by[ 2 ]; }
			const tx = 2 * ( y * s - z * v ), ty = 2 * ( z * u - x * s ), tz = 2 * ( x * v - y * u );
			to[ 0 ] = on[ 0 ] + ( u + w * tx + y * tz - z * ty );
			to[ 1 ] = on[ 1 ] + ( v + w * ty + z * tx - x * tz );
			to[ 2 ] = on[ 2 ] + ( s + w * tz + x * ty - y * tx );

		}

	}
	/** Where a point that lay at `rest` is, going with a bone. */
	carry( bone: number, rest: Readonly<Vec> ): Vec { return add( this.at[ bone ], turned( this.turn[ bone ], sub( rest, this.rest[ bone ] ) ) ); }
	/** The small bones over the joints, last. */
	halve(): void { for ( const [ a, b ] of this.half ) this.turn[ a ] = slerp( this.turn[ this.up[ a ] ], this.turn[ b ], 0.5 ); }

}
