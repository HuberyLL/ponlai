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
	/** It lies on the ground as its resting body does, each joint as high as there, and `high` and `up` do not count. */
	lies?: boolean;
	/** Rolled up instead: the line is a spiral, so wide in its middle, one round so far from the next, and comes to its end where the risen part of the body begins. */
	coil?: { inner: number; apart: number };
	/** It drives itself with its tail, as a fish does: so many strokes a second, the tail's root swinging so far to either side and the head so many times less, one wave so many times as long as the body. `upright`: up and down, as whales do. */
	wave?: { beats: number; far: number; head: number; long: number; upright?: boolean };
	/** how far the neck rises off the line by its end, in one bow, or how steeply each of its last joints before the head rises; how far the head looks on along the line, and its nose is held down */
	rise: number | number[];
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

/** A spiral from its middle, 0, outwards, below nought; beyond its middle it goes on round. */
function coiled( { inner, apart }: { inner: number; apart: number } ) {

	const run = [ 0 ], step = TAU / 64, wide = ( a: number ) => inner + apart * a / TAU;
	for ( let i = 1; i <= 64 * 24; i ++ ) run.push( run[ i - 1 ] + wide( ( i - 0.5 ) * step ) * step );
	const angle = ( s: number ) => { if ( s >= 0 ) return - s / inner; let a = 0, b = run.length - 1; while ( b - a > 1 ) { const m = ( a + b ) >> 1; if ( run[ m ] > - s ) b = m; else a = m; } return ( a + ( - s - run[ a ] ) / ( run[ b ] - run[ a ] ) ) * step; };
	return ( s: number ): Vec => { const a = angle( s ), r = a > 0 ? wide( a ) : inner; return [ r * Math.cos( a ), 0, - r * Math.sin( a ) ]; };

}

/** The line it follows, by the way gone along it. */
export function lineOf( w: Swim ) {

	if ( w.coil ) { const at = coiled( w.coil ), way = () => 0; return { all: w.winding, way, at, up: ( _: number, dir: Vec ): Vec => squareTo( [ 0, 1, 0 ], dir ) }; }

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

	if ( w.wave ) return wavingOf( s, build, w, w.wave );
	const line = lineOf( w ), [ hips, ...trunk ] = build.trunk, chain = ( names: string[] ) => names.map( ( n ) => s.find( n ) ), ahead = chain( [ ...trunk, ...build.neck ] ), behind = [ s.find( hips ) ], head = s.find( build.head );
	for ( let k = 1; s.names.includes( `tail${ k }` ); k ++ ) behind.push( s.find( `tail${ k }` ) );
	const legs = new Map( build.legs.flatMap( ( l, i ) => [ l.blade, l.upper, l.lower, l.foot, l.toes ].filter( ( n ) => n !== undefined ).flatMap( ( n, k ) => [ 1, - 1 ].map( ( side ) => [ s.find( n, side ), { i, k, side } ] as const ) ) ) );
	const still = { pitch: 0, yaw: 0, roll: 0 }, { rise } = w, risen = ( k: number ) => typeof rise === 'number' ? rise * Math.min( 1, 1.3 * Math.max( 0, k + 1 - trunk.length ) / Math.max( 1, build.neck.length ) ) : rise[ rise.length - ahead.length + k ] ?? 0;
	// ( rolled up, what does not rise lies on the spiral, the first joint that does at its end )
	const before = w.coil ? ahead.reduce( ( sum, b, k ) => sum + ( risen( k ) ? 0 : size( sub( s.to[ b ], s.from[ b ] ) ) ), 0 ) : 0, on = ( far: number, b: number, end: 'from' | 'to' ): Vec => { const p = line.at( far ); return w.lies ? [ p[ 0 ], s[ end ][ b ][ 1 ], p[ 2 ] ] : p; };
	return ( t ) => {

		const gone = w.speed * t - before, turns = new Map<number, Turn>(), root = on( gone, behind[ 0 ], 'from' ), stroke = TAU * w.strokes * gone / line.all;
		for ( const [ bones, sign ] of [ [ ahead, 1 ], [ behind, - 1 ] ] as const ) {

			let at = root, far = gone;
			for ( const [ k, b ] of bones.entries() ) {

				const rest = sub( s.to[ b ], s.from[ b ] ), long = size( rest ), own = unit( rest ), a = sign > 0 ? risen( k ) * DEG : 0, along = unit( sub( on( far + sign * long, b, 'to' ), a ? on( far, b, 'from' ) : at ) ), high = line.up( far + sign * long / 2, along ), dir = unit( add( times( along, Math.cos( a ) ), high, Math.sin( a ) ) );
				turns.set( b, carry( own, squareTo( [ 0, 1, 0 ], own ), dir, squareTo( add( times( high, Math.cos( a ) ), along, - Math.sin( a ) ), dir ) ) );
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

/** A fish's way: straight ahead, a wave running down its body that grows towards the tail. */
function wavingOf( s: Skeleton, build: Build, w: Swim, { beats, far, head: least, long, upright }: NonNullable<Swim['wave']> ): ( t: number ) => Stance {

	const [ hips, ...trunk ] = build.trunk, spine = [ ...trunk, ...build.neck, build.head ].map( ( n ) => s.find( n ) ), behind: number[] = [], still = { pitch: 0, yaw: 0, roll: 0 }, root = s.find( hips );
	for ( let k = 1; s.names.includes( `tail${ k }` ); k ++ ) behind.push( s.find( `tail${ k }` ) );
	const nose = s.to[ spine.at( - 1 )! ][ 2 ], all = nose - s.to[ behind.at( - 1 ) ?? root ][ 2 ];
	// ( how far aside the body's line lies at a share of the way from the nose, and so which way it heads there )
	const wide = ( q: number ) => far * ( least + ( 1 - least ) * q * q ), aside = ( q: number, t: number ) => wide( q ) * Math.sin( TAU * ( q / long - beats * t ) ), heads = ( z: number, t: number ) => { const q = ( nose - z ) / all; return Math.atan( ( aside( q - 0.02, t ) - aside( q + 0.02, t ) ) / ( 0.04 * all ) ); };
	const turn = ( b: number, t: number ): Turn => { const a = heads( ( s.from[ b ][ 2 ] + s.to[ b ][ 2 ] ) / 2, t ); return upright ? euler( - a ) : euler( 0, a ); };
	const whole = lineOf( { ...w, aside: 0 } );
	return ( t ) => {

		const own = new Map<number, Turn>( [ root, ...spine, ...behind ].map( ( b ) => [ b, turn( b, t ) ] ) ), at = whole.at( w.speed * t ), off = aside( ( nose - s.from[ root ][ 2 ] ) / all, t );
		return { at: upright ? add( at, [ 0, off, 0 ] ) : add( at, [ off, 0, 0 ] ), hips: still, shoulders: still, neck: still, head: still, feet: [], jaw: 0, own: ( bone ) => own.get( bone ) ?? null };

	};

}
