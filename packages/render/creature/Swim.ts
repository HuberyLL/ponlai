// How a long body goes, a snake's, an eel's, a dragon's through the air: its head leads along a winding line, and every
// joint comes after it where it went before.
import type { Skeleton } from './Bones.ts';
import { carry, type Build, type Stance } from './Stance.ts';
import { add, after, euler, size, squareTo, sub, times, turnAbout, turned, unit, type Turn, type Vec } from './Vec.ts';

/** Lengths in the kind's unit, angles in degrees. */
export interface Swim {
	/** how far it goes along its line in a second, and how high the line runs over the ground */
	speed: number;
	high: number;
	/** the length of one winding; how far the line swings to the sides, and up and down, twice a winding */
	winding: number;
	aside: number;
	up: number;
	/** how far it leans into its sharpest bend */
	bank: number;
	/** how far the neck rises off the line by its end, in one bow; how far the head looks on along the line, and its nose is held down */
	rise: number;
	ahead: number;
	nose: number;
	/** how far its mouth stands open */
	jaw?: number;
	/** How the legs are carried, the hind ones first: each of a leg's bones turned from how it rests, foot forward, and how far it swings to and fro; strokes in a winding */
	legs: { held: number[]; swing: number[] }[];
	strokes: number;
	/** how what it trails is carried: turn at the root and bend over the rest, lifted, then to the left */
	trail?: [ number, number, number, number ];
}

const TAU = 2 * Math.PI, DEG = Math.PI / 180, FINE = 512;

/** The line it follows, by the way gone along it. */
export function lineOf( w: Swim ) {

	const at = ( z: number ): Vec => [ w.aside * Math.sin( TAU * z / w.winding ), w.high + w.up * Math.sin( 2 * TAU * z / w.winding + 0.9 ), z ], run = [ 0 ];
	for ( let i = 1; i <= FINE; i ++ ) run.push( run[ i - 1 ] + size( sub( at( i / FINE * w.winding ), at( ( i - 1 ) / FINE * w.winding ) ) ) );
	const all = run[ FINE ], way = ( s: number ) => {

		const k = Math.floor( s / all ), r = s - k * all;
		let i = Math.min( FINE - 1, Math.floor( r / all * FINE ) );
		while ( i > 0 && run[ i ] > r ) i --;
		while ( i < FINE - 1 && run[ i + 1 ] < r ) i ++;
		return ( k + ( i + ( r - run[ i ] ) / ( run[ i + 1 ] - run[ i ] ) ) / FINE ) * w.winding;

	};
	return {
		/** one winding, measured along the line */
		all, way, at: ( s: number ) => at( way( s ) ),
		/** which way is up there, for one that leans into the bend */
		up: ( s: number, dir: Vec ): Vec => turned( turnAbout( dir, - w.bank * DEG * Math.sin( TAU * way( s ) / w.winding ) ), squareTo( [ 0, 1, 0 ], dir ) ),
	};

}

export function swimOf( s: Skeleton, build: Build, w: Swim ): ( t: number ) => Stance {

	const line = lineOf( w ), [ hips, ...trunk ] = build.trunk, chain = ( names: string[] ) => names.map( ( n ) => s.find( n ) ), ahead = chain( [ ...trunk, ...build.neck ] ), behind = [ s.find( hips ) ], head = s.find( build.head );
	for ( let k = 1; s.names.includes( `tail${ k }` ); k ++ ) behind.push( s.find( `tail${ k }` ) );
	const legs = new Map( build.legs.flatMap( ( l, i ) => [ l.blade, l.upper, l.lower, l.foot, l.toes ].filter( ( n ) => n !== undefined ).flatMap( ( n, k ) => [ 1, - 1 ].map( ( side ) => [ s.find( n, side ), { i, k, side } ] as const ) ) ) );
	const still = { pitch: 0, yaw: 0, roll: 0 };
	return ( t ) => {

		const gone = w.speed * t, turns = new Map<number, Turn>(), root = line.at( gone ), stroke = TAU * w.strokes * gone / line.all;
		for ( const [ bones, sign ] of [ [ ahead, 1 ], [ behind, - 1 ] ] as const ) {

			let at = root, far = gone;
			for ( const [ k, b ] of bones.entries() ) {

				const rest = sub( s.to[ b ], s.from[ b ] ), long = size( rest ), own = unit( rest ), off = Math.max( 0, k + 1 - trunk.length ) / build.neck.length, on = unit( sub( line.at( far + sign * long ), sign > 0 && off ? line.at( far ) : at ) ), high = line.up( far, on ), a = sign > 0 ? w.rise * DEG * Math.min( 1, 1.3 * off ) : 0, dir = unit( add( times( on, Math.cos( a ) ), high, Math.sin( a ) ) );
				turns.set( b, carry( own, squareTo( [ 0, 1, 0 ], own ), dir, squareTo( line.up( far + sign * long / 2, dir ), dir ) ) );
				at = add( at, dir, long ); far += sign * long;

			}
			if ( sign > 0 ) { const dir = unit( sub( line.at( far + w.ahead ), line.at( far ) ) ); turns.set( head, after( carry( [ 0, 0, 1 ], [ 0, 1, 0 ], dir, squareTo( line.up( far, dir ), dir ) ), euler( w.nose * DEG ) ) ); }

		}
		return {
			at: root, hips: still, shoulders: still, neck: still, head: still, feet: [], jaw: ( w.jaw ?? 0 ) * DEG * ( 0.8 + 0.2 * Math.sin( TAU * gone / line.all ) ),
			own: ( bone, parent ) => {

				const set = turns.get( bone ), leg = legs.get( bone );
				if ( set || ! leg ) return set ?? null;
				// ( the legs of a pair by turns, the fore ones a quarter after the hind ones )
				const { held, swing } = w.legs[ leg.i ];
				return after( parent, euler( - ( held[ leg.k ] + swing[ leg.k ] * Math.sin( stroke + ( leg.side > 0 ? 0 : Math.PI ) + 1.6 * leg.i - 0.7 * leg.k ) ) * DEG ) );

			},
		};

	};

}
