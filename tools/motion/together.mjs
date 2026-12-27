// What two people did together who were captured at once: where they were from each other, which hand of the one was at what of the
// other and from when to when, and when a thing went from hand to hand.
//
// The poses are each one's own, on the standard body (take.mjs). What lies between the two is read here from their own bones, in
// metres, before that: so a handshake is where their hands were, whoever had the longer arm. It goes into the library as an act
// (packages/motion/Coding.ts `Act`), which two bodies then do as one (packages/motion/Together.ts). A module of the library's build.
import { COUNT, J, STANDARD } from '../../packages/motion/Skeleton.ts';
import { palmsOf } from '../../packages/motion/Library.ts';
import { PARTS, PERSON, gapFrom, stretched } from '../../packages/motion/Volume.ts';
import { FPS } from './signal.mjs';

/** how near (m) a palm is to one that it clasps, and to what else of the other it lies on; and how much further off than at its nearest it
 * still is there: the captured hands end at their wrists, more or less, and flesh is thicker on one than on another */
const CLASPS = 0.31, LIES = 0.22, STILL = 0.08;
/** frames it is there for at the least, and those in which it may be further off for a moment */
const LEAST = 5, GAP = 6;
/** m/s²; seconds a thing flies at the least and at the most; m/s: a hand that throws goes as fast; seconds until who has caught it throws */
const GRAVITY = 9.81, FLIES = [ 0.3, 1.4 ], THROWS = 2.5, HAS = 0.7;
/** what each throw that is not seen costs against one whose hand is so much off the speed the flight asks for (m/s) */
const UNSEEN = 1.2;
const HANDS = [ J.leftHand, J.rightHand ].map( ( j ) => PARTS.indexOf( j ) );

/** One of the two in the frames of the act: his palms (m), and how far one's palm is from a part of him. */
class Person {

	constructor( { own, leg }, from, count ) {

		Object.assign( this, { own, leg, from, volume: stretched( PERSON, STANDARD, own.offsets ), palms: new Float64Array( count * 6 ) } );
		for ( let f = 0; f < count; f ++ ) palmsOf( ...this.pose( f ), this.palms, f * 6 );
		for ( let i = 0; i < this.palms.length; i ++ ) this.palms[ i ] *= leg;

	}

	pose( f ) {

		const g = f + this.from;
		return [ this.own.turns.subarray( g * COUNT * 4, ( g + 1 ) * COUNT * 4 ), this.own.places.subarray( g * COUNT * 3, ( g + 1 ) * COUNT * 3 ) ];

	}

	palm( f, hand ) {

		return this.palms.subarray( ( f * 2 + hand ) * 3, ( f * 2 + hand + 1 ) * 3 );

	}

	/** How fast a palm goes about a frame (m/s). */
	goes( f, hand ) {

		const a = this.palm( f - 1, hand ), b = this.palm( f + 1, hand );
		return [ 0, 1, 2 ].map( ( k ) => ( b[ k ] - a[ k ] ) * FPS / 2 );

	}

	gap( f, part, at, spot ) {

		return gapFrom( this.volume[ part ], ...this.pose( f ), at[ 0 ] / this.leg, at[ 1 ] / this.leg, at[ 2 ] / this.leg, _n, spot ) * this.leg;

	}

}
const _n = new Float64Array( 3 );

/** From when to when one's palm is at the other, at what of him (`on`: a joint's name, or what is nearest), and at which place of that. */
function touching( who, count, by, hand, on, name ) {

	const me = who[ by ], other = who[ 1 - by ], far = PARTS.map( ( _, part ) => {

		const i = HANDS.indexOf( part );
		return Float64Array.from( { length: count }, ( _, f ) => i < 0 ? other.gap( f, part, me.palm( f, hand ) ) / LIES : Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => me.palm( f, hand )[ k ] - other.palm( f, i )[ k ] ) ) / CLASPS );

	} );
	// (a hand that is as near to a wrist as to the palm by it has hold of the hand)
	const nearest = far.map( ( row, part ) => Math.min( ...row ) * ( HANDS.includes( part ) ? 0.8 : 1 ) ), part = on ? PARTS.indexOf( J[ on ] ) : nearest.indexOf( Math.min( ...nearest ) ), row = far[ part ], least = Math.min( ...row ), i = HANDS.indexOf( part );
	if ( least > 1 ) throw Object.assign( new Error( `${ name }: the ${ hand ? 'right' : 'left' } hand of the ${ by ? 'second' : 'first' } is nowhere at the other` ), { exit: 1 } );
	const most = Math.min( least + STILL / ( i < 0 ? LIES : CLASPS ), 1 ), at = row.indexOf( least );
	let from = at, to = at;
	for ( let f = at; f >= 0 && from - f <= GAP; f -- ) if ( row[ f ] <= most ) from = f;
	for ( let f = at; f < count && f - to <= GAP; f ++ ) if ( row[ f ] <= most ) to = f;
	if ( to - from < LEAST ) from = Math.max( at - LEAST, 0 ), to = Math.min( at + LEAST, count - 1 );
	const out = { by, hand, part, from, to, spot: null };
	if ( i >= 0 ) return out;
	// (the mean of where it is there: how far along the part, and which way from its line)
	const spot = new Float64Array( 4 ), sum = [ 0, 0, 0, 0 ];
	for ( let f = from; f <= to; f ++ ) {

		other.gap( f, part, me.palm( f, hand ), spot );
		spot.forEach( ( v, k ) => sum[ k ] += v );

	}
	const l = Math.hypot( ...sum.slice( 1 ) ) || 1;
	return { ...out, spot: [ sum[ 0 ] / ( to - from + 1 ), ...sum.slice( 1 ).map( ( v ) => v / l ) ].map( ( v ) => Math.round( v * 1e3 ) / 1e3 ) };

}

/** When a thing that is thrown to and fro leaves a hand of the one and comes to one of the other: of all the chains of throws, each by
 * who has caught the last, the one in which the hands go most nearly as fast as the flights ask for. */
function thrown( who, count ) {

	const best = [ 0, 1 ].map( () => new Array( count ).fill( null ) ), flights = [];
	for ( let at = 2; at < count - 2; at ++ ) for ( const by of [ 0, 1 ] ) for ( const hand of [ 0, 1 ] ) {

		const v = who[ by ].goes( at, hand ), p = who[ by ].palm( at, hand );
		if ( Math.hypot( ...v ) < THROWS ) continue;
		for ( const to of [ 0, 1 ] ) for ( let then = at + Math.round( FLIES[ 0 ] * FPS ); then < Math.min( at + FLIES[ 1 ] * FPS, count - 2 ); then ++ ) {

			const t = ( then - at ) / FPS, q = who[ 1 - by ].palm( then, to ), off = Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => ( q[ k ] - p[ k ] ) / t + ( k === 1 ? GRAVITY * t / 2 : 0 ) - v[ k ] ) );
			if ( off < UNSEEN ) flights.push( { by, hand, at, to, then, off } );

		}

	}
	// `best[ who ][ f ]`: the best chain at whose end he has it by then
	let last = null;
	flights.sort( ( a, b ) => a.then - b.then );
	for ( const flight of flights ) {

		const before = best[ flight.by ][ Math.max( flight.at - Math.round( HAS * FPS ), 0 ) ], chain = { flight, before, gain: ( before?.gain ?? 0 ) + UNSEEN - flight.off };
		const row = best[ 1 - flight.by ];
		for ( let f = flight.then; f < count && ! ( row[ f ]?.gain >= chain.gain ); f ++ ) row[ f ] = chain;
		if ( ! ( last?.gain >= chain.gain ) ) last = chain;

	}
	const out = [];
	for ( let c = last; c; c = c.before ) out.unshift( c.flight );
	return out.map( ( { by, hand, at, to, then } ) => ( { by, hand, at, to, then } ) );

}

/** When a thing goes from a hand of the first to one of the second: where the two are nearest. */
function handed( who, count ) {

	let least = Infinity, out = null;
	for ( let f = 0; f < count; f ++ ) for ( const hand of [ 0, 1 ] ) for ( const to of [ 0, 1 ] ) {

		const p = who[ 0 ].palm( f, hand ), q = who[ 1 ].palm( f, to ), far = Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] );
		if ( far < least ) least = far, out = { by: 0, hand, at: f, to, then: f };

	}
	return [ out ];

}

/** The manifest's acts as the library has them. `cut`: by take, its longest stretch in the library: which that is, the take it was cut
 * from (`take`) and its frames there [ f0, f1 ), and whether the library has it mirrored. */
export function actsOf( acts, cut, report ) {

	return acts.map( ( { name, takes, touch = [], thing, on = false, handed: one = false, begins = [ 'free', 'free' ] } ) => {

		const said = `${ name } ${ takes.join( ' with ' ) }`, both = takes.map( ( take ) => {

			if ( ! cut.has( take ) ) throw Object.assign( new Error( `${ said }: the set has no stretch of ${ take }` ), { exit: 1 } );
			return cut.get( take );

		} );
		const start = Math.max( ...both.map( ( s ) => s.f0 ) ), frames = Math.min( ...both.map( ( s ) => s.f1 ) ) - start;
		const who = both.map( ( { take } ) => new Person( take, start, frames ) ), round = ( v ) => Math.round( v * 1e4 ) / 1e4;
		const touches = touch.map( ( [ by, hand, on ] ) => touching( who, frames, by === 'second' ? 1 : 0, hand === 'right' ? 1 : 0, on, said ) ), passes = thing === 'thrown' ? thrown( who, frames ) : thing === 'handed' ? handed( who, frames ) : [];
		// (both have it for a moment as it is handed over)
		if ( thing === 'handed' ) for ( const { by, hand, at, to } of passes ) touches.push( { by, hand, part: HANDS[ to ], from: Math.max( at - 3, 0 ), to: Math.min( at + 5, frames - 1 ), spot: null } );
		if ( report ) console.log( `  ${ said }: ${ ( frames / FPS ).toFixed( 1 ) } s${ touches.map( ( t ) => `; ${ t.by ? 'second' : 'first' }'s ${ t.hand ? 'right' : 'left' } hand on part ${ t.part } ${ ( t.from / FPS ).toFixed( 1 ) } to ${ ( t.to / FPS ).toFixed( 1 ) } s` ).join( '' ) }${ passes.map( ( p ) => `; ${ p.by ? 'second' : 'first' } ${ ( p.at / FPS ).toFixed( 2 ) } to ${ ( p.then / FPS ).toFixed( 2 ) } s` ).join( '' ) }` );
		return { name, frames, on, handed: one, begins, touches, passes, who: both.map( ( { index, take, f0, mirrored } ) => ( { stretch: index, from: start - f0, mirrored, at: [ round( take.root[ f0 * 3 ] * take.leg ), round( take.root[ f0 * 3 + 1 ] * take.leg ) ] } ) ) };

	} );

}
