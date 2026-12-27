// A beast's whiskers: single stiff hairs in rows on the lip, over the eye, under the chin. Told by where on
// the head they stand ( Regions.ts ), so that a row fits any face.
import type { Skeleton } from './Bones.ts';
import type { Ground } from './Regions.ts';
import { HELD } from './Skin.ts';
import { add, mix, squareTo, times, unit, type Vec } from './Vec.ts';

export interface Row {
	/** where its first and its last hair stand: how far along the head, and how high between throat and crown */
	from: [ number, number ];
	to: [ number, number ];
	many: number;
	/** how long they are, in the kind's own unit, and how thick at the root */
	long: [ number, number ];
	r: number;
	/** how they stand: out from the skin, along the way the hair lies, up; and how much their weight bends them, in shares of their length */
	way: [ number, number, number ];
	sag?: number;
}

/** Each a smooth line through four points, on the left side; the right one's are its mirror. */
export interface Whisker { bone: string; points: Vec[]; r: number }

export function whiskersOn( { skin, regions }: Ground, bones: Skeleton, rows: Row[] ): Whisker[] {

	const P = skin.position, N = skin.normal, n = P.length / 3, { share, along } = regions;
	return rows.flatMap( ( row ) => Array.from( { length: row.many }, ( _, k ): Whisker => {

		const t = row.many > 1 ? k / ( row.many - 1 ) : 0, a = mix( row.from[ 0 ], row.to[ 0 ], t ), h = mix( row.from[ 1 ], row.to[ 1 ], t );
		let i = - 1, least = Infinity;
		for ( let v = 0; v < n; v ++ ) {

			if ( P[ v * 3 ] <= 0 || share.head[ v ] < 0.8 || skin.bare[ v ] > 0.5 ) continue;
			const d = ( along.head[ v ] - a ) ** 2 + ( 0.4 * ( skin.high[ v ] - h ) ) ** 2;
			if ( d < least ) { least = d; i = v; }

		}
		const nn: Vec = [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ], back = squareTo( [ skin.away[ i * 3 ], skin.away[ i * 3 + 1 ], skin.away[ i * 3 + 2 ] ], nn ), long = mix( row.long[ 0 ], row.long[ 1 ], t );
		const d = unit( add( add( times( nn, row.way[ 0 ] ), back, row.way[ 1 ] ), [ 0, 1, 0 ], row.way[ 2 ] ) ), from: Vec = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];
		let b = i * HELD;
		for ( let q = b; q < ( i + 1 ) * HELD; q ++ ) if ( skin.held[ q ] > skin.held[ b ] ) b = q;
		return { bone: bones.names[ skin.bone[ b ] ].replace( /\.[LR]$/, '' ), r: row.r, points: [ 0, 0.33, 0.67, 1 ].map( ( s ) => add( add( add( from, d, long * s ), back, 0.12 * long * s * s ), [ 0, - 1, 0 ], ( row.sag ?? 0.14 ) * long * s * s ) ) };

	} ) );

}
