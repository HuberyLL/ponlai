// Effects told in sentences: which energy, where it is held, and how it rises and falls (Happening.ts `Held`).
import type { Vec } from '../light/Directions.ts';
import { bursts, flashes, gathers, steady, wanes } from './Course.ts';
import { like } from './Energy.ts';
import { flame, gold, jade, lightning, nightly, violet } from './energies.ts';
import type { Held, Kind, Release } from './Happening.ts';
import { arc, ball, blade, figure, flies, going, line, lined, rays, ring, serpent, shell, swells, turns, type Shape, type Way } from './Shape.ts';
import { EARTH, sparks } from './stuffs.ts';

/** Gathered in a palm, held for a moment, and let go. */
const palm: Kind = { holds: [
	{ what: gold, where: ball( 0.06 ), how: gathers( 2 ), much: 0.3 },
	{ what: gold, where: going( shell( 0.3 ), swells( ( s ) => 0.4 + 9 * ( 1 - Math.exp( - 2.6 * s ) ) ) ), how: bursts( 0.35 ), after: 2.02, much: 0.5 },
] };
/** What a body gives off that is full of it: faint veils creep up along him, seen best against his outline, and here and there a small flame licks out. */
const aura: Kind = { holds: [
	{ what: like( violet, { runs: 0.35, rises: 0.65, lifts: 0.14, lives: 0.95, long: 0.42, broad: 0.11, veils: 0.95, skeins: 2900 } ), where: 'person', how: steady, much: 0.08 },
	{ what: like( flame, { hot: gold.hot, cool: gold.cool, broad: 0.045, long: 0.12, lives: 0.32, skeins: 500, sparks: [] } ), where: 'person', how: steady, much: 0.012 },
] };
/** A ring that hangs in the air. */
const halo: Kind = { holds: [ { what: violet, where: ring( 0.8, 0.05 ), how: steady } ] };
/** The same as a ball of a man's height. */
const orb: Kind = { holds: [ { what: gold, where: shell( 0.7 ), how: wanes( 3 ) } ] };

/** Sparks that fly off along a rim, as off a grindstone. */
const ground: Release = { of: sparks( nightly( [ 1, 0.4, 0.05 ], 0.35 ) ), sizes: [ 1.1e-4, 9e-4 ], law: - 1, along: 0.88, opens: 0.22 };
/** A ring that swings open, throws sparks along its rim, and lets another place be seen. */
const gate: Kind = { holds: [ {
	what: like( gold, { hot: nightly( [ 1, 0.5, 0.09 ] ), cool: nightly( [ 1, 0.2, 0.01 ] ), curls: 0.4, long: 0.1, lives: 0.3, cools: 0.12, runs: 5, lifts: 0.4, rises: 0, broad: 0.06, fine: 3e-4, veils: 0, fling: 0.8, reach: 0.4, skeins: 320, sparks: [
		{ ...ground, leaves: 'stays', many: 26000, speed: [ 2.8, 8 ], lives: 0.55 },
		{ ...ground, leaves: 'goes', many: 6000, speed: [ 1, 8 ], lives: 1.1 },
	] } ),
	where: going( ring( 0.95, 0.04 ), swells( ( s ) => 1 - 0.98 * ( 1 - Math.min( s / 0.9, 1 ) ) ** 3 ) ), how: steady, much: 1, opens: 'noon',
} ] };

/** The eight signs, each of three bars from the middle outward, whole or broken, as they stand round a compass. */
const SIGNS = [ 0b101, 0b000, 0b110, 0b111, 0b010, 0b001, 0b100, 0b011 ];
const whole = ( far: number ) => [ 0, 1, 2, 3 ].map( ( k ) => arc( far, k * Math.PI / 2, ( k + 1 ) * Math.PI / 2 ) );
const RIM = [ ...whole( 1 ), ...whole( 0.95 ), ...whole( 0.65 ), ...SIGNS.flatMap( ( sign, n ) => [ 0, 1, 2 ].flatMap( ( bar ) => {

	const a = ( n - 2 ) * Math.PI / 4, far = 0.72 + 0.08 * bar, half = 0.17 / far;
	return sign & ( 4 >> bar ) ? [ arc( far, a - half, a + half ) ] : [ arc( far, a - half, a - 0.16 * half ), arc( far, a + 0.16 * half, a + half ) ];

} ) ) ];
/** Two squares across each other, round a ring, and what holds them together. */
const HEART = [ ...whole( 0.61 ), ...whole( 0.43 ), ...whole( 0.12 ), ...Array.from( { length: 8 }, ( _, k ) => { const a = k * Math.PI / 4, b = a + Math.PI / 2, [ x, z ] = [ Math.cos( a ), Math.sin( a ) ]; return [ [ [ 0.61 * x, 0.61 * z ], [ 0.61 * Math.cos( b ), 0.61 * Math.sin( b ) ] ], [ [ 0.12 * x, 0.12 * z ], [ 0.43 * x, 0.43 * z ] ] ]; } ).flat() ];
/** A seal that is drawn in the air stroke after stroke and turns there, its heart against its rim. */
const drawnIn = like( gold, { hot: nightly( [ 1, 0.5, 0.1 ] ), cool: nightly( [ 1, 0.2, 0.01 ] ), curls: 0.5, long: 0.15, lives: 0.35, cools: 0.15, runs: 1.5, lifts: 0.12, broad: 0.02, fine: 5e-4, veils: 0, skeins: 165, reach: 0.5, sparks: [ { of: sparks( nightly( [ 1, 0.4, 0.05 ], 0.35 ) ), leaves: 'stays', sizes: [ 1.1e-4, 7e-4 ], law: - 1, many: 1500, along: 0.6, opens: 0.5, speed: [ 0.2, 2.5 ], lives: 0.6 } ] } );
const seal: Kind = { holds: [
	{ what: drawnIn, where: going( figure( 0.72, RIM ), turns( 0.45 ) ), how: steady, much: 0.25 },
	{ what: drawnIn, where: going( figure( 0.72, HEART ), turns( - 0.8 ) ), how: steady, after: 0.35, much: 0.125 },
] };

/** Earth that is thrown up where something strikes. */
const earth: Release = { of: EARTH, sizes: [ 1e-5, 0.02 ], law: 0.8, mass: 0.25, leaves: 'goes', speed: [ 0.8, 4.2 ], opens: 0.34, clots: 19, lies: 9 };
/** Blades that come into being round who calls them, go off one after another, out at first and then round, and strike the ground beside each other. */
const SWORDS = 7;
const struck = ( i: number ): Vec => [ - 1.6 + 0.42 * Math.sin( 2.4 * i ), 0.1, 0.2 + 0.42 * Math.cos( 2.4 * i ) ], strikesAt = ( i: number ) => 2.1 + 0.11 * i;
const thrown = ( i: number ): Way => {

	const a = ( i / ( SWORDS - 1 ) - 0.5 ) * 2.3, down = [ - 0.3, - 0.94, 0.1 + 0.05 * i ], hit = struck( i );
	const from_ = [ 0.55 * Math.sin( a ), 1.2 + 0.55 * Math.cos( a ), - 0.35 ], out = from_.map( ( v, c ) => v + 1.9 * [ Math.sin( a ), Math.cos( a ), - 0.1 ][ c ] ), end = hit.map( ( v, c ) => v - 0.5 * down[ c ] ), over = end.map( ( v, c ) => v - 1.9 * down[ c ] );
	return flies( ( s ) => {

		const t = Math.min( Math.max( ( s - strikesAt( i ) ) / 0.75 + 1, 0 ), 1 ), u = 0.002 * s + 0.99 * t * t, v = 1 - u;
		return from_.map( ( p, c ) => v ** 3 * p + 3 * v * v * u * out[ c ] + 3 * v * u * u * over[ c ] + u ** 3 * end[ c ] ) as unknown as Vec;

	} );

};
const swords: Kind = { holds: [
	{ what: like( jade, { curls: 0.3, long: 0.3, lives: 0.4, cools: 0.14, runs: 2.2, lifts: 0.03, broad: 0.02, clings: 0.015, skeins: 520, sparks: [] } ), where: going( blade( 0.74, 0.033, 'sword' ), ...Array.from( { length: SWORDS }, ( _, i ) => thrown( i ) ) ), how: steady, wears: true, much: 1.5 },
	...Array.from( { length: SWORDS }, ( _, i ) => ( { what: like( jade, { throws: 3, sparks: [ { of: sparks( nightly( [ 0.3, 1, 0.7 ], 0.35 ) ), leaves: 'goes', sizes: [ 1.3e-4, 1e-3 ], law: - 1, many: 900, speed: [ 0.5, 6 ], opens: 0.6, lives: 0.8 } ] } ), where: going( ball( 0.06 ), swells( () => 1, struck( i ) ) ), how: bursts( 0.2 ), after: strikesAt( i ), much: 0.15, lets: [ earth ] } ) ),
] };

/** Lightning called down: the ground bursts where it strikes, and small arcs run about there for a while. */
const thunder: Kind = {
	stirs: [ { wide: 0.5, push: 3, rise: 1.2, lasts: 0.35, after: 0.12 } ],
	holds: [
		{ what: like( lightning, { forks: 4, lives: 2, gives: 0.12, skeins: 4, sparks: [] } ), where: line( 8 ), how: flashes },
		{ what: like( lightning, { runs: 0.7, skeins: 30, sparks: [ { of: sparks( nightly( [ 1, 0.5, 0.14 ], 0.35 ) ), leaves: 'goes', sizes: [ 1.3e-4, 1.6e-3 ], law: - 1, many: 5000, speed: [ 0.5, 9 ], opens: 0.4, lives: 1.4 } ] } ), where: rays( 1 ), how: wanes( 1.3 ), after: 0.12, much: 0.4, lets: [ { ...earth, mass: 1.6, sizes: [ 1e-5, 0.035 ], speed: [ 1, 6 ] } ] },
	],
};

/** A serpent of fire that comes out of the wood, winds round who stands there, and goes up. */
const winding = ( s: number ): Vec => {

	const a = 2.5 * s - 2.9, far = 1.05 + 1.5 * Math.exp( - 1.5 * s ) + 0.3 * Math.max( s - 2.6, 0 ) ** 2;
	return [ far * Math.cos( a ), 0.5 + 0.42 * s + 0.14 * Math.sin( 4.4 * s ), far * Math.sin( a ) ];

};
const wyrm: Kind = { holds: [ { what: like( flame, { skeins: 1640, broad: 0.045, long: 0.3, lives: 0.36, cools: 0.2, rises: 1.6, clings: 0.12 } ), where: serpent( winding, 2.3, 0.3, 6 ), how: steady, much: 3 } ] };

/** Red light: gathered before a palm, thrown at the ground, and let go there. */
const FALLS: Vec = [ - 1.03, - 1.36, 0.37 ];
const red = like( violet, {
	hot: nightly( [ 1, 0.26, 0.2 ] ), cool: nightly( [ 1, 0.012, 0.03 ] ), curls: 1.1, long: 0.5, lives: 0.45, cools: 0.28, runs: 1.6, broad: 0.045, clings: 0.09, throws: 5, skeins: 190,
	sparks: [ { of: sparks( nightly( [ 1, 0.3, 0.16 ], 0.45 ) ), leaves: 'goes', sizes: [ 1.3e-4, 1.1e-3 ], law: - 1, many: 2400, speed: [ 0.5, 7 ], opens: 0.6, lives: 1 } ],
} );
const cast: Kind = { holds: [
	{ what: red, where: going( ball( 0.075 ), flies( ( s ) => { const t = Math.min( Math.max( ( s - 1 ) / 0.32, 0 ), 1 ); return [ FALLS[ 0 ] * t, FALLS[ 1 ] * t + 0.3 * Math.sin( Math.PI * t ), FALLS[ 2 ] * t ]; } ) ), how: { points: [ [ 0, 0 ], [ 0.45, 0.25 ], [ 0.9, 1 ], [ 1.31, 1 ], [ 1.38, 0 ] ] }, much: 0.6 },
	{ what: like( red, { sparks: [] } ), where: going( ring( 0.3, 0.03 ), swells( ( s ) => 0.2 + 5 * ( 1 - Math.exp( - 3 * s ) ), FALLS ) ), how: bursts( 0.4 ), after: 1.33, much: 0.45, lets: [ { ...earth, mass: 0.7 } ] },
] };

/** A shell of light round who stands there, which is struck twice and holds. */
const water = like( jade, { hot: nightly( [ 0.45, 0.86, 1 ] ), cool: nightly( [ 0.02, 0.3, 1 ] ) } );
const strikesOn = ( [ x, y, z ]: Vec, after: number ): Held[] => [ {
	what: like( water, { throws: 4, sparks: [ { of: sparks( nightly( [ 0.7, 0.85, 1 ], 0.4 ) ), leaves: 'goes', sizes: [ 1.3e-4, 1e-3 ], law: - 1, many: 1600, speed: [ 0.5, 6 ], opens: 0.5, lives: 0.9 } ] } ),
	where: going( ball( 0.05 ), swells( () => 1, [ 0.82 * x, 0.95 + 1.12 * y, 0.82 * z ] ) ), how: bursts( 0.3 ), after, much: 0.2,
} ];
const ward: Kind = { holds: [
	{ what: like( water, { veils: 0.8, broad: 0.09, curls: 0.5, runs: 0.7, lifts: 0.006, rises: 0, long: 1.3, lives: 1.2, cools: 1, skeins: 3700, sparks: [] } ), where: going( shell( 0.8, 1.1 ), swells( () => 1, [ 0, 0.95, 0 ] ) ), how: steady, much: 0.6 },
	...strikesOn( [ - 0.8, 0.33, 0.5 ], 1.2 ), ...strikesOn( [ - 0.45, 0.62, 0.64 ], 1.7 ),
] };

/** The edge of a stroke that flies on without its sword: a crescent as thin as a blade, and what it leaves of itself behind it. */
const keen = like( water, {
	hot: nightly( [ 0.75, 0.93, 1 ] ), cool: nightly( [ 0.04, 0.3, 1 ] ), curls: 0.15, long: 0.4, lives: 0.3, cools: 0.1, runs: 3, lifts: 0.003, rises: 0, broad: 0.006, veils: 0.3, clings: 0.05, throws: 4, reach: 0.15, skeins: 890,
	sparks: [ { of: sparks( nightly( [ 0.7, 0.88, 1 ], 0.4 ) ), leaves: 'goes', sizes: [ 1.3e-4, 1e-3 ], law: - 1, many: 1500, speed: [ 0.5, 6 ], opens: 0.5, lives: 0.8 } ],
} );
const slash: Kind = { holds: [ {
	what: keen, where: going( figure( 0.8, [ [ 1, 1.35 ], [ 0.99, 1.1 ] ].map( ( [ far, half ] ) => arc( far, - 0.5 * Math.PI - half, - 0.5 * Math.PI + half ) ), 6 ), ( s ) => [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, - 4.2 * s ] ),
	how: { points: [ [ 0, 1 ], [ 0.4, 0.8 ], [ 0.55, 0 ] ] }, much: 0.75,
} ] };

/** What a body leaves that falls to ash: flakes, and the dust between them. */
const ASH = { dense: 60, white: [ 0.42, 0.37, 0.33 ] as Vec, ahead: 0.5 };
/** He is gone, place by place, and the wind takes it. */
const ash: Kind = { holds: [ {
	what: like( gold, { gives: 0, skeins: 0, sparks: [] } ), where: 'person', how: wanes( 3.2 ), wears: true, lets: [
		{ of: { ...ASH, sways: 0.08, bounces: 0, shape: 'flakes' }, leaves: 'goes', wears: true, sizes: [ 9e-4, 0.01 ], law: - 1, many: 24000, speed: [ 0.05, 0.6 ], opens: 0.7, lives: 4 },
		{ of: ASH, leaves: 'goes', wears: true, sizes: [ 1e-5, 8e-5 ], mass: 0.0015, speed: [ 0.05, 0.4 ], opens: 0.6, lives: 4 },
	],
} ] };

/** From 0 to 1 between two values, gently at both ends. */
const eased = ( from: number, to: number, v: number ): number => { const t = Math.min( Math.max( ( v - from ) / ( to - from ), 0 ), 1 ); return t * t * ( 3 - 2 * t ); };
/** A smooth way through points that lie evenly apart, `u` from 0 to 1. */
const through = ( points: readonly ( readonly number[] )[], u: number ): number[] => {

	const last = points.length - 1, i = Math.min( Math.floor( u * last ), last - 1 ), t = u * last - i, [ a, b, c, d ] = [ i - 1, i, i + 1, i + 2 ].map( ( k ) => points[ Math.min( Math.max( k, 0 ), last ) ] );
	return b.map( ( v, k ) => v + 0.5 * t * ( c[ k ] - a[ k ] + t * ( 2 * a[ k ] - 5 * v + 4 * c[ k ] - d[ k ] + t * ( 3 * ( v - c[ k ] ) + d[ k ] - a[ k ] ) ) ) );

};
/** A body that moves by its own rule: `pose` is asked once for each moment, and says where a point of a line is then. */
const posed = ( size: number, lines: number, long: number, pose: ( second: number ) => ( n: number, along: number ) => readonly number[] ): Shape => {

	const each = 1 / 24, moments = 121, poses = Array.from( { length: moments }, ( _, m ) => pose( m * each ) );
	return lined( size, lines * moments, long, ( _, along, n ) => poses[ Math.floor( n / lines ) ]( n % lines, along ), { moments, each } );

};
/** A plume that lies flat to the eye: it sets out from a place, and `heads` says which way it goes at each part of its length, radians from up and outward. Its middle line, evenly spaced, and the way across it. */
const plume = ( [ x, y ]: readonly number[], long: number, heads: ( u: number ) => number, points: number ): number[][] => {

	const all: number[][] = [];
	for ( let k = 0, px = x, py = y; k < points; k ++ ) {

		const a = heads( k / ( points - 1 ) ), step = long / ( points - 1 );
		all.push( [ px, py, Math.cos( a ), - Math.sin( a ) ] );
		px += Math.sin( a ) * step;
		py += Math.cos( a ) * step;

	}
	return all;

};

/** When the bird beats its wings once they are open: how far they are down, 0 to 1. */
const beaten = ( s: number ) => s < 1.5 ? 0 : 0.5 - 0.5 * Math.cos( 2 * Math.PI * ( s - 1.5 ) / 1.6 );
/** It comes up beside who calls it, small and closed at first, leans a little, and is lifted by the beat of its wings. */
const soars: Way = ( s ) => {

	const k = 0.5 + 0.43 * eased( 0.2, 1.5, s ), a = 0.07 + 0.03 * Math.sin( 1.7 * s ), c = k * Math.cos( a ), d = k * Math.sin( a );
	return [ c, - d, 0, - 1.8 + 0.12 * ( 1 - eased( 0, 1.5, s ) ), d, c, 0, 1.15 + 0.5 * eased( 0, 1.6, s ) + 0.07 * beaten( s - 0.15 ), 0, 0, k, 0.45 ];

};
/** Its wings: closed they stand up like a flame, and open into a fan, the outer feathers last. Long feathers one beside the other, short ones over their roots, and the arm that bears them. */
const FEATHERS = 19, COVERTS = 11, ARM = 4, WING = FEATHERS * 3 + COVERTS * 2 + ARM, BARBS = 25;
const wings = posed( 0.8, 2 * WING, BARBS, ( s ) => {

	const turned = ( closed: number, open: number, late: number ) => closed + ( open - closed ) * eased( 0.35 + late, 1.3 + late, s ) + ( 0.18 + 0.6 * late ) * beaten( s - late );
	const arm = [ [ 0.1, 0.08 ] ];
	for ( const [ long, closed, open, late ] of [ [ 0.42, 0.45, 1.57, 0 ], [ 0.5, 0.1, 0.87, 0.04 ], [ 0.3, 0.1, 1.13, 0.09 ] ] ) {

		const [ x, y ] = arm[ arm.length - 1 ], a = turned( closed, open, late );
		arm.push( [ x + long * Math.sin( a ), y + long * Math.cos( a ) ] );

	}
	// (`q`: from the outermost, 0, to the one next to the body, 1)
	const feather = ( q: number, long: number ) => {

		const a = turned( 0.03 + 0.5 * q, 0.56 + 2.3 * q, 0.16 * ( 1 - q ) );
		return plume( through( arm, 1 - 0.93 * q ), long * ( 1.15 - 0.68 * eased( 0.3, 1, q ) - 0.12 * ( 1 - q ) ** 6 ), ( u ) => a + 0.12 - 0.34 * u * u, BARBS );

	};
	const feathers = Array.from( { length: FEATHERS }, ( _, i ) => feather( i / ( FEATHERS - 1 ), 1 ) ), coverts = Array.from( { length: COVERTS }, ( _, i ) => feather( ( i + 0.5 ) / COVERTS, 0.42 ) );
	return ( n, along ) => {

		const side = n < WING ? 1 : - 1, own = n % WING, k = Math.round( along * ( BARBS - 1 ) );
		let x: number, y: number, z = 0;
		if ( own < FEATHERS * 3 ) {

			const [ px, py, ax, ay ] = feathers[ Math.floor( own / 3 ) ][ k ], half = 0.045 * ( own % 3 - 1 ) * Math.sin( Math.PI * along ** 1.3 );
			[ x, y ] = [ px + ax * half, py + ay * half ];

		} else if ( own < WING - ARM ) {

			const m = own - FEATHERS * 3, [ px, py, ax, ay ] = coverts[ m >> 1 ][ k ], half = 0.03 * ( m % 2 * 2 - 1 ) * Math.sin( Math.PI * along );
			[ x, y, z ] = [ px + ax * half, py + ay * half, 0.03 ];

		} else {

			[ x, y ] = through( arm, along );
			y += 0.014 * ( own - WING + ARM - 1.5 );
			z = 0.03;

		}
		// (they are hollow toward the eye, more so as they beat)
		return [ side * x, y, z + ( 0.08 + 0.1 * beaten( s ) ) * x * x, 0, 0, 1 ];

	};

} );
/** Its body, from the tip of the beak over the bent neck and the breast to the root of the tail: x, y and how thick, evenly apart. It looks at who called it. */
const TRUNK = [ [ 0.29, 0.55, 0.005 ], [ 0.15, 0.62, 0.04 ], [ 0.01, 0.62, 0.07 ], [ - 0.07, 0.49, 0.045 ], [ - 0.07, 0.34, 0.042 ], [ - 0.01, 0.2, 0.07 ], [ 0.03, 0.05, 0.13 ], [ 0.03, - 0.1, 0.155 ], [ 0.015, - 0.25, 0.125 ], [ 0, - 0.4, 0.07 ], [ 0, - 0.53, 0.03 ] ];
const HIDE = 26, CREST = 4, SPINE = 81;
const breast = posed( 0.45, HIDE + CREST * 3, SPINE, ( s ) => {

	const nods = 0.03 * Math.sin( 2.1 * s ), axis = TRUNK.map( ( [ x, y, r ] ) => [ x + nods * eased( 0.2, 0.6, y ), y, r ] );
	const crest = Array.from( { length: CREST }, ( _, i ) => plume( [ nods - 0.01 - 0.015 * i, 0.68 - 0.02 * i ], 0.44 - 0.04 * i, ( u ) => - 0.35 - 0.42 * i - 0.9 * u * u + 0.3 * u * Math.sin( 5 * u - 6 * s + i ), SPINE ) );
	return ( n, along ) => {

		if ( n >= HIDE ) {

			const m = n - HIDE, [ x, y, ax, ay ] = crest[ Math.floor( m / 3 ) ][ Math.round( along * ( SPINE - 1 ) ) ], half = ( m % 3 - 1 ) * ( 0.005 + 0.02 * Math.exp( - ( ( ( along - 0.85 ) / 0.1 ) ** 2 ) ) ) * Math.sqrt( 1 - along ** 8 );
			return [ x + ax * half, y + ay * half, 0, 0, 0, 1 ];

		}
		const [ x, y, r ] = through( axis, along ), a = through( axis, Math.max( along - 0.01, 0 ) ), b = through( axis, Math.min( along + 0.01, 1 ) ), dx = b[ 0 ] - a[ 0 ], dy = b[ 1 ] - a[ 1 ], far = Math.hypot( dx, dy );
		const turn = 2 * Math.PI * ( ( n + 0.5 ) / HIDE + 0.6 * along ), c = Math.cos( turn ), off = [ - dy / far * c, dx / far * c, Math.sin( turn ) ];
		return [ x + off[ 0 ] * r, y + off[ 1 ] * r, off[ 2 ] * r, ...off ];

	};

} );
/** Its tail: long plumes that fall, part to both sides and curl up again, each with an eye at its end, and wave behind it. */
const PLUMES = 9, VANES = 5, LONG = 65;
const train = posed( 0.8, PLUMES * VANES, LONG, ( s ) => {

	const opens = 0.25 + 0.75 * eased( 0.5, 1.7, s );
	const plumes = Array.from( { length: PLUMES }, ( _, i ) => {

		const out = ( i / ( PLUMES - 1 ) * 2 - 1 ) * opens;
		return plume( [ 0.03 * out, - 0.45 ], 1.05 + 0.65 * Math.abs( out ) + 0.08 * ( i % 2 ), ( u ) => Math.PI - 0.4 * out - 1.6 * out * u * u + 0.4 * u * Math.sin( 5 * u - 3.4 * s + 1.9 * i ), LONG );

	} );
	return ( n, along ) => {

		const [ x, y, ax, ay ] = plumes[ Math.floor( n / VANES ) ][ Math.round( along * ( LONG - 1 ) ) ], half = ( n % VANES - 2 ) / 2 * ( 0.014 + 0.014 * along + 0.055 * Math.exp( - ( ( ( along - 0.88 ) / 0.07 ) ** 2 ) ) ) * Math.sqrt( 1 - along ** 10 );
		return [ x + ax * half, y + ay * half, - 0.05 + 0.12 * along * Math.sin( 2.1 * n + 1.3 * s ) * 0.3, 0, 0, 1 ];

	};

} );
/** A bird of fire that comes up beside who calls it, opens its wings and beats them. The body is hottest and keeps closest to its shape, so that the head is read; the wings lick upward; the tail is drawn out long. */
const kindled = { points: [ [ 0, 0 ], [ 0.7, 1 ], [ 1.7, 0 ] ], holds: 0.7 } as const;
const embers = ( many: number ): Release[] => [ { of: sparks( nightly( [ 1, 0.4, 0.07 ], 0.45 ) ), leaves: 'stays', sizes: [ 1.3e-4, 1e-3 ], law: - 1, many, along: 0.6, speed: [ 0.2, 2.2 ], opens: 0.6, lives: 1.1 } ];
const phoenix: Kind = { holds: [
	{ what: like( flame, { curls: 0.8, frays: 0.7, long: 0.3, lives: 0.34, cools: 0.2, runs: 1.1, lifts: 0.06, rises: 1.7, broad: 0.024, fine: 6e-4, veils: 0.4, clings: 0.13, reach: 1.1, skeins: 1670, sparks: embers( 2000 ) } ), where: going( wings, soars ), how: kindled, much: 1.9 },
	{ what: like( flame, { hot: nightly( [ 1, 0.58, 0.17 ] ), cool: nightly( [ 1, 0.17, 0.012 ] ), curls: 0.4, long: 0.18, lives: 0.2, cools: 0.16, runs: 0.7, lifts: 0.05, rises: 1, broad: 0.013, fine: 5e-4, veils: 0.4, clings: 0.3, reach: 0.9, skeins: 1330, sparks: [] } ), where: going( breast, soars ), how: kindled, much: 0.4 },
	{ what: like( flame, { cool: nightly( [ 1, 0.065, 0.004 ] ), curls: 0.65, frays: 0.6, long: 0.4, lives: 0.38, cools: 0.24, runs: 1.1, lifts: 0.04, rises: 0.8, broad: 0.015, fine: 6e-4, veils: 0.3, clings: 0.2, reach: 1.1, skeins: 1180, sparks: embers( 1000 ) } ), where: going( train, soars ), how: kindled, much: 0.9 },
] };

export const SPELLS: Readonly<Record<string, Kind>> = { palm, aura, halo, orb, gate, seal, swords, thunder, wyrm, cast, ward, slash, ash, phoenix };
