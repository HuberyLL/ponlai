// Effects told in sentences: which energy, where it is held, and how it rises and falls (Happening.ts `Held`).
import type { Vec } from '../light/Directions.ts';
import { bursts, flashes, gathers, steady, wanes } from './Course.ts';
import { like } from './Energy.ts';
import { flame, gold, jade, lightning, nightly, violet } from './energies.ts';
import type { Held, Kind, Release } from './Happening.ts';
import { arc, ball, blade, figure, flies, going, line, rays, ring, serpent, shell, swells, turns, type Way } from './Shape.ts';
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

export const SPELLS: Readonly<Record<string, Kind>> = { palm, aura, halo, orb, gate, seal, swords, thunder, wyrm, cast, ward, slash, ash };
