// Gaits: how a four-legged animal carries its legs and its trunk through a stride, read off photographs of
// living ones, in terms that every such body shares.
//
// A leg goes by a round of its own: it lands at 0, leaves the ground at a half and lands again at 1, whatever
// the share of the time it stands. So one gait can be laid over another leg by leg, and a walk becomes a trot
// without a foot being pulled off the ground. Lengths are in hip heights and speeds in the root of a hip height times
// gravity, by which animals of any size go alike ( Alexander and Jayes 1983 ).
import { part } from './turns.ts';

export type LegName = 'hindL' | 'hindR' | 'foreL' | 'foreR';

/** Each a closed row of numbers over the leg's round; angles in degrees from level, ahead and up. */
export interface LegGait {
	/** the share of a stride it stands, at the gait's own speed */
	stands: number;
	/** how far ahead of its joint the foot is in the middle of that */
	under: number;
	/** how near the middle line it stands, of how it does at rest */
	near: number;
	/** the foot's long bone, and the toes from lying flat */
	foot: number[];
	toes: number[];
	/** through the air: how high what it stands on is ( the ball of the foot, or a hoof's tip ), and how much of the way to where it lands it has gone */
	lift: number[];
	over: number[];
	/** the shoulder blade: how it lies, and how far its upper end has gone along the chest */
	blade?: number[];
	bladeAhead?: number[];
	bladeUp?: number[];
}

/** Rows over the round of the left hind foot, degrees: to the left, nose up, left side up; `up` in hip heights. */
export interface Girdle { up: number[]; yaw: number[]; pitch: number[]; roll: number[] }

export interface Gait {
	name: string;
	/** the speed it was read at, how long its stride was, and by which power of the speed that grows */
	speed: number;
	stride: number;
	grows: number;
	/** when each foot lands, in shares of a stride after the left hind one */
	lands: Record<LegName, number>;
	legs: { fore: LegGait; hind: LegGait };
	/** `neck` and `head`: nose up */
	trunk: { hips: Girdle; chest: Girdle; neck: number[]; head: number[] };
}

/** How one kind goes otherwise than the animal its gaits were read from, each a share of what that one does: an ox takes short
 * steps and hardly lifts its feet, a deer goes high and is long in the air. */
export interface Manner { stride?: number; lift?: number; stands?: number; bounce?: number; sway?: number; nods?: number }

/** A gait as a kind goes it. */
export function inManner( gait: Gait, { stride = 1, lift = 1, stands = 1, bounce = 1, sway = 1, nods = 1 }: Manner ): Gait {

	const mean = ( row: number[] ) => row.reduce( ( a, b ) => a + b, 0 ) / row.length, more = ( row: number[], k: number, from = 0 ) => row.map( ( x ) => from + k * ( x - from ) );
	const leg = ( l: LegGait ): LegGait => ( { ...l, stands: Math.min( l.stands * stands, 0.8 ), lift: more( l.lift, lift ) } ), girdle = ( g: Girdle ): Girdle => ( { up: more( g.up, bounce, mean( g.up ) ), yaw: more( g.yaw, sway ), pitch: more( g.pitch, bounce ), roll: more( g.roll, sway ) } );
	return { ...gait, stride: gait.stride * stride, legs: { fore: leg( gait.legs.fore ), hind: leg( gait.legs.hind ) }, trunk: { hips: girdle( gait.trunk.hips ), chest: girdle( gait.trunk.chest ), neck: more( gait.trunk.neck, nods, mean( gait.trunk.neck ) ), head: more( gait.trunk.head, nods, mean( gait.trunk.head ) ) } };

}

/** A closed row at a part of its round, passing smoothly through every number. */
export function along( row: readonly number[], x: number ): number {

	const n = row.length, f = part( x ) * n, i = Math.floor( f ) % n, u = f - Math.floor( f );
	const a = row[ ( i + n - 1 ) % n ], b = row[ i ], c = row[ ( i + 1 ) % n ], d = row[ ( i + 2 ) % n ];
	return b + 0.5 * u * ( c - a + u * ( 2 * a - 5 * b + 4 * c - d + u * ( 3 * ( b - c ) + d - a ) ) );

}

/** The same for a row that climbs to 1 at the end of its round instead of closing: how much of a way is gone. */
export function climbed( row: readonly number[], x: number ): number {

	const n = row.length, f = x * n, i = Math.floor( f ), u = f - i, at = ( k: number ) => k >= n ? 1 : row[ Math.max( k, 0 ) ];
	const a = at( i - 1 ), b = at( i ), c = at( i + 1 ), d = at( i + 2 );
	return b + 0.5 * u * ( c - a + u * ( 2 * a - 5 * b + 4 * c - d + u * ( 3 * ( b - c ) + d - a ) ) );

}

/** The share of the stride gone since a leg landed, from the part of its round it is at and the share it stands. */
export const gone = ( at: number, stands: number ) => at < 0.5 ? 2 * at * stands : stands + ( 2 * at - 1 ) * ( 1 - stands );
/** The other way about. */
export const legRound = ( since: number, stands: number ) => since < stands ? 0.5 * since / stands : 0.5 + 0.5 * ( since - stands ) / ( 1 - stands );

/** Several gaits at once, each by a share. */
export class Mixed {

	readonly gaits: readonly Gait[];
	readonly share: number[];
	constructor( gaits: readonly Gait[] ) { this.gaits = gaits; this.share = gaits.map( ( _, i ) => i ? 0 : 1 ); }
	/** The sum of what each says, by its share. */
	of( say: ( gait: Gait ) => number ): number {

		let sum = 0;
		for ( let i = 0; i < this.gaits.length; i ++ ) if ( this.share[ i ] > 0 ) sum += this.share[ i ] * say( this.gaits[ i ] );
		return sum;

	}
	/** Goes over to one of them by a part of the whole way. */
	toward( which: number, by: number ): void {

		let rest = 0;
		for ( let i = 0; i < this.share.length; i ++ ) if ( i !== which ) rest += this.share[ i ] = Math.max( 0, this.share[ i ] - by * this.share[ i ] / Math.max( 1 - this.share[ which ], 1e-6 ) );
		this.share[ which ] = 1 - rest;

	}
	/** When a foot lands: the gaits' own times, joined the shorter way round. */
	lands( leg: LegName ): number {

		let x = 0, y = 0;
		this.gaits.forEach( ( g, i ) => { const a = g.lands[ leg ] * 2 * Math.PI; x += this.share[ i ] * Math.cos( a ); y += this.share[ i ] * Math.sin( a ); } );
		return part( Math.atan2( y, x ) / ( 2 * Math.PI ) );

	}
	stride( speed: number ): number { return this.of( ( g ) => g.stride * ( Math.max( speed, 0.02 ) / g.speed ) ** g.grows ); }

}
