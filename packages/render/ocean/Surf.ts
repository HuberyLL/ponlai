/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { Fn, If, Loop, float, int, vec2, vec3, sin, abs, floor, fract, max, min, mix, pow, sqrt, exp, smoothstep, select, cos, dot, mod, sign, length, mx_noise_float } from 'three/tsl';
import { hash22 } from '../materials/ProceduralTextures.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;

// The beaches' surf: waves that steepen toward the shore, break and run up the sand.
//
// The beaches' surf as closed forms of the scene clock: the wave each point shows, its breaking,
// its white water and the foam it leaves, and the swash that runs up the sand and drains back,
// leaving the sand wet and a line of foam. tidewater's beach waves (its ShoreWaves.js), rewritten
// in TSL; ShoreWaves.ts bakes the water's part into the shore's surface field, and the island's
// sand draws the swash (BeachSand.ts).
//
// The swell reaches a point at the travel time T of the surf field (ShoreWaveField.ts
// `surfFieldPixels`), so its phase is s = ( t - T ) / period plus a slow wobble along the coast
// (crests bend over an uneven floor), and the wave it shows is m = floor( s + 0.5 ), u = s - m
// its own phase (crest at 0, u < 0 shoreward of it). Each wave has its own height: sets of about
// seven, a draw per wave, peaks and shoulders along its crest that differ from wave to wave, and
// bars with channels cut through them, where the waves run smaller (`waveAmplitude`). A wave grows
// as it shoals (Green's law) and breaks once its height passes GAMMA times the depth under its
// crest (`breaking`): its face steepens and its lip plunges, and it runs on as a bore of white
// water that sheds foam behind it, to the shore (`profile`, `whiteWater`). On the sand the bore
// runs up as a sheet: it slows to its highest reach (the run-up, about 2.1 times the wave's
// amplitude in height) and drains back faster as the sheet thins, a lobed, ragged edge with a lip
// of foam riding it, the foam lace on cells of bubbles in patches (`swash`).
//
// tidewater integrates its foam, its wet sand and the foam stranded on the sand frame by frame on a
// grid round one fixed beach. Here each is the sum of the latest waves', a period apart, each aged
// by the clock (as the rock's white water is, ShoreWaves.ts): the foam a bore shed, the sand each
// swash wet and drying since it drained, the foam each left at its highest reach. They are
// functions of the land, the swell and the scene clock alone, so a paused frame holds the same
// surf however it was reached, a scene jump leaves nothing behind and the test mode needs no switch
// (docs/reference/test-mode.md). tidewater's beach has one slope (0.066) and its crests run along
// one line; here the depth is the floor's under each point, the run-up is a height compared with
// the sand's own, so the sheet reaches as far up as the beach's real slope lets it, and a point's
// place along the coast is its nearest shore point, so a wave keeps its height as it runs in.

/** The surf's constants. `amplitude`: the offshore amplitude (m, half the height) of the waves on a
 * beach the swell meets square on, at the swell's scale `breezy` (tidewater's default sea, whose
 * swell scale is OceanSpectrum.ts SEA_STATES' Breezy); it follows the swell's scale, so a stronger
 * wind brings bigger surf. `variation` how much the waves differ, `gamma` the breaker index (height
 * over depth at breaking), `span` the share of the break depth over which the lip plunges, `runup`
 * the run-up's height per amplitude, `period` the bounds of the swell's peak period (s), `lap` the
 * least run-up (m) on any sand, a calm sea's lapping, which keeps a band of wet sand at the water
 * as high as the waterline's wet band of a calm shore. Swash: `up` and `down` the shares of a
 * period the uprush and the backwash take, `film` how long (s) the drained sand keeps its sheen,
 * `dry` how long it stays dark, `residue` how long the foam left at the swash's reach lasts, `foam`
 * how long the foam a bore sheds lasts on the water, `thin` how far (m) behind its edge the sheet
 * takes to deepen from a film between the grains into a sheet with a sheen, `rag` the size (m) of
 * the bumps that make its edge ragged and how far (m) they push it; `lace` the swash's foam: its
 * bubble cells' size (m), its patches' (m), and how far (m) the lip's foam is carried per metre
 * the edge rises. */
export const SURF = {
	amplitude: 0.34, breezy: 0.48, variation: 0.55, gamma: 0.78, span: 0.13, runup: 2.1, period: [ 6, 12 ], lap: 0.25,
	up: 0.4, down: 0.55, film: 3, dry: 20, residue: 5, foam: 4.5, thin: 1, rag: [ 0.7, 0.35 ],
	lace: { cell: 0.13, patch: 2.5, carry: 7 },
} as const;
const TAU = 2 * Math.PI;

/** The surf's inputs a material reads: the swell's surf amplitude and period (uniforms) and the
 * scene clock. */
export interface SurfClock { amplitude: F; period: F; time: F }

// two axes over the coast, so the along-shore variation is a function of a point on it
const axes = ( q: V2 ) => ( { a: dot( q, vec2( 0.8, 0.6 ) ), b: dot( q, vec2( - 0.6, 0.8 ) ) } );

// The bars along the coast, with channels cut through them every hundred metres or so: over a bar
// the waves are bigger and break first, in a channel smaller and later (tidewater's `shoreBar`,
// along two axes). Returns ( the bar's factor on the waves, the channel's mask ).
function bar( q: V2 ): { k: F; rip: F } {

	const { a, b } = axes( q );
	const w = sin( a.mul( 0.021 ).add( 1.9 ) ).mul( 1.4 ).add( sin( b.mul( 0.009 ).add( 0.3 ) ).mul( 0.9 ) );
	const r = sin( b.mul( 0.059 ).add( a.mul( 0.02 ) ).add( w ) );
	const rip = smoothstep( sin( a.mul( 0.017 ).add( 4.1 ) ).mul( 0.08 ).add( 0.8 ), 0.985, r );
	const level = sin( a.mul( 0.031 ).add( 7.3 ) ).mul( 0.6 ).add( sin( b.mul( 0.083 ).add( 1.1 ) ).mul( 0.4 ) ).mul( 0.14 ).add( 0.9 );
	return { k: level.mul( float( 1 ).sub( rip.mul( 0.58 ) ) ), rip };

}

/** The crests' wobble at a point of the coast (in periods): they bend over the uneven floor and run
 * ahead in the channels. */
export function wobble( q: V2 ): F {

	const { a, b } = axes( q );
	return sin( a.mul( 0.029 ).add( 0.7 ) ).mul( 0.07 ).add( sin( b.mul( 0.083 ).add( 2.1 ) ).mul( 0.035 ) )
		.add( sin( a.mul( 0.19 ).add( b.mul( 0.1 ) ).add( 0.4 ) ).mul( 0.022 ) ).add( sin( b.mul( 0.37 ).add( 2.6 ) ).mul( 0.011 ) )
		.add( bar( q ).rip.mul( 0.045 ) );

}

// a draw per wave (its index held small, so the sine keeps its precision)
const hash = ( m: F ) => fract( sin( mod( m, 997 ).mul( 127.1 ).add( 311.7 ) ).mul( 43758.5453 ) );

/** Wave m's amplitude (m) at a point of the coast q, before the share of the swell arriving there:
 * sets of about seven with the biggest in the middle, a draw per wave, peaks some 40 m wide along
 * its crest with lower shoulders between, different for every wave (so a set peels instead of
 * closing out), and the bars. */
export function waveAmplitude( m: F, q: V2, amplitude: F ): F {

	const { a, b } = axes( q );
	const set = abs( sin( m.mul( Math.PI / 7 ) ) ).mul( 0.6 ).add( 0.55 );
	const draw = hash( m ).sub( 0.5 ).mul( 2 );
	const warp = sin( a.mul( 0.016 ).add( b.mul( 0.011 ) ).add( m.mul( 0.9 ) ) ).mul( 1.6 );
	const a1 = sin( a.mul( 0.062 ).sub( b.mul( 0.021 ) ).add( m.mul( 1.7 ) ).add( warp ) );
	const a2 = sin( b.mul( 0.13 ).add( a.mul( 0.04 ) ).add( m.mul( 4.1 ) ).add( 1.3 ).sub( warp.mul( 0.7 ) ) );
	const a3 = sin( a.mul( 0.29 ).add( b.mul( 0.17 ) ).add( m.mul( 2.3 ) ).add( warp.mul( 0.5 ) ) ).mul( 0.6 )
		.add( sin( b.mul( 0.47 ).sub( a.mul( 0.2 ) ).add( m.mul( 5.9 ) ).add( 0.8 ) ).mul( 0.4 ) );
	const along = a1.mul( 0.6 ).add( a2.mul( 0.4 ) ).add( a3.mul( 0.28 ) );
	const v = SURF.variation;
	return max( amplitude.mul( set ).mul( draw.mul( v * 0.5 ).add( along.mul( v * 0.7 ) ).add( 1 ) ).mul( bar( q ).k ), 0.02 );

}

/** A wave of amplitude A over depth d (m): how far it is through breaking, `b` (< 0 shoaling, 0 to
 * 1 plunging, > 1 a bore), and the cross-section's terms (tidewater's `shoreBreakParams`). */
export function breaking( A: F, d: F ) {

	const db = pow( A.mul( 3.556 / SURF.gamma ), 0.8 ).toVar();
	const b = db.sub( d ).div( db.mul( SURF.span ) ).toVar();
	const Ash = A.mul( pow( float( 10 ).div( d.clamp( 0.35, 10 ) ), 0.25 ) );
	const p = mix( float( 1 ), float( 3 ), smoothstep( - 2.5, 0, b ) ).toVar();
	const meanP = float( 1 ).div( sqrt( p.add( 0.25 ).mul( Math.PI ) ) ).toVar();
	const crestPeak = smoothstep( - 1, 0.3, b ).mul( 0.22 ).add( 1 );
	const yc = Ash.mul( 2 ).mul( float( 1 ).sub( meanP ) ).mul( crestPeak ).toVar();
	const yt = Ash.mul( - 2 ).mul( meanP ).mul( crestPeak ).toVar();
	const H = yc.sub( yt ).toVar();
	const wBore = smoothstep( 0.85, 1.35, b ).toVar();
	// the lip's throw where it lands; the bore's height, held by the depth and fading in the last
	// decimetres
	const Xi = H.mul( 0.8 );
	const Hb = min( H.mul( 0.6 ), max( d, 0 ).mul( 0.75 ) ).mul( smoothstep( 0, 0.3, d ).mul( 0.7 ).add( 0.3 ) ).toVar();
	const ycB = mix( yc, yt.mul( 0.6 ).add( Hb ), wBore );
	const ytB = mix( yt, yt.mul( 0.6 ), wBore );
	// the collapsing crest moves to where the lip landed; the face's horizontal extent: a concave tube
	// face while plunging, a short convex roller front on the bore
	const Xc = mix( float( 0 ), Xi.sub( Hb.mul( 0.55 ) ), wBore ).mul( smoothstep( 0.03, 0.3, Hb ) ).toVar();
	const Wt = mix( H.mul( mix( float( 0.25 ), float( 0.55 ), smoothstep( 0.1, 0.9, b ) ) ), Hb.mul( 0.6 ).add( 0.08 ), wBore ).toVar();
	return { db, b, Ash, p, meanP, crestPeak, H, wBore, Xi, Hb, ycB, ytB, Xc, Wt };

}
type Breaking = ReturnType<typeof breaking>;

// The cross-section at phase u for a wavelength lam (tidewater's `shoreProfile`, without its foam):
// ( shoreward displacement, height above the mean ). Shoaling: a peaked crest with its front
// compressed. Plunging and the bore: the front's upper part an elliptic arc from the crest down to
// the trough (a concave tube face turning into a convex roller front), the rest trough; the back
// the shoaling back, falling off behind the bore.
const profileFn = Fn( ( [ u, lam, Ash, p, meanP, crestPeak, b, wBore, ycB, ytB, Xc, Wt ]: F[] ) => {

	const skew = smoothstep( - 3, 0, b ).mul( 0.55 );
	const phi = u.sub( skew.mul( float( 1 ).sub( cos( u.mul( TAU ) ) ) ).div( TAU ) );
	// (pow of a base rounded below zero is NaN)
	const c = max( cos( phi.mul( TAU ) ).add( 1 ).mul( 0.5 ), 0 );
	const yPre = Ash.mul( 2 ).mul( pow( c, p ).sub( meanP ) ).mul( crestPeak );
	const Q = smoothstep( - 3, 0, b ).mul( 0.25 ).add( 0.1 );
	const xPre = sin( u.mul( TAU ) ).mul( Ash ).mul( Q ).toVar();
	const uf = 0.09;
	const inFace = u.greaterThan( - uf );
	const th = u.negate().div( uf ).clamp( 0, 1 ).mul( Math.PI / 2 ).toVar();
	const fx = mix( float( 1 ).sub( cos( th ) ), sin( th ), wBore );
	const fy = mix( float( 1 ).sub( sin( th ) ), cos( th ), wBore );
	const sTr = u.negate().sub( uf ).div( 0.5 - uf ).clamp( 0, 1 );
	const xFront = select( inFace, Xc.add( Wt.mul( fx ) ), mix( Xc.add( Wt ), lam.mul( 0.5 ), sTr ) ).add( u.mul( lam ) );
	const yFront = select( inFace, ytB.add( ycB.sub( ytB ).mul( fy ) ), ytB );
	const cb = pow( max( cos( u.mul( TAU * 0.85 ) ).add( 1 ).mul( 0.5 ), 0 ), p );
	const yBack = ytB.add( ycB.sub( ytB ).mul( mix( cb, exp( u.mul( - 7 ) ), wBore ) ) );
	const xBack = Xc.mul( exp( u.mul( - 6 ) ) ).mul( smoothstep( 0.5, 0.35, u ) ).add( xPre.mul( float( 1 ).sub( wBore ) ) );
	const front = u.lessThan( 0 );
	const curl = smoothstep( - 0.35, 0.25, b );
	return vec2( mix( xPre, select( front, xFront, xBack ), curl ), mix( yPre, select( front, yFront, yBack ), curl ) );

} ).setLayout( { name: 'surfProfile', type: 'vec2', inputs: [ 'u', 'lam', 'Ash', 'p', 'meanP', 'crestPeak', 'b', 'wBore', 'ycB', 'ytB', 'Xc', 'Wt' ].map( ( name ) => ( { name, type: 'float' } ) ) } );

export function profile( u: F, lam: F, P: Breaking ): V2 {

	return profileFn( u, lam, P.Ash, P.p, P.meanP, P.crestPeak, P.b, P.wBore, P.ycB, P.ytB, P.Xc, P.Wt );

}

// the white water at xi (m shoreward of the crest's rest position) on a breaking wave (tidewater's
// `shoreWhitewater`): none while the lip is in the air; where the lip lands, spreading from there as
// the tube collapses; then over the bore's front and top, shedding foam behind it
function faceFill( b: F, s: F ): F {

	const k = float( 1 ).sub( s ).mul( 0.45 );
	return smoothstep( k.add( 0.9 ), k.add( 1.08 ), b );

}
export function whiteWater( xi: F, lam: F, P: Breaking ): F {

	const landed = smoothstep( 0.86, 0.99, P.b );
	const spread = P.b.sub( 0.9 ).div( 0.45 ).clamp( 0, 1 );
	const reach = P.Xi.mul( 0.25 ).add( spread.mul( P.Xi.mul( 0.9 ).add( 1 ) ) );
	const impact = landed.mul( smoothstep( reach, reach.mul( 0.6 ), abs( xi.sub( P.Xi ) ) ) ).mul( float( 1 ).sub( smoothstep( 1.4, 1.9, P.b ) ) );
	const toe = P.Xc.add( P.Wt );
	const fill = faceFill( P.b, xi.sub( P.Xc ).div( max( P.Wt, 0.05 ) ).clamp( 0, 1 ) );
	const ahead = exp( xi.sub( toe ).mul( - 3 ) ).mul( P.wBore );
	const behind = exp( P.Xc.sub( xi ).div( lam ).mul( - 16 ) ).mul( P.wBore );
	const roller = select( xi.greaterThan( toe ), ahead, select( xi.lessThan( P.Xc ), behind, max( fill, P.wBore ) ) );
	return max( impact, roller ).clamp( 0, 1 );

}

/** The wave's phase at a point: the swell's phase s (periods) and the wave m it shows, u its own. */
export function phaseAt( T: F, q: V2, { period, time }: SurfClock ): { s: F; m: F; u: F } {

	const s = time.sub( T ).div( period ).add( wobble( q ) ).toVar();
	const m = floor( s.add( 0.5 ) ).toVar();
	return { s, m, u: s.sub( m ) };

}

/** The wave's amplitude at its phase u, handing over to the next wave's at the troughs. */
export function amplitudeAt( m: F, u: F, q: V2, amplitude: F ): F {

	const A0 = waveAmplitude( m, q, amplitude ), An = waveAmplitude( m.add( sign( u ) ), q, amplitude );
	return mix( A0, An, smoothstep( 0.32, 0.5, abs( u ) ).mul( 0.5 ) );

}

// The swash's foam is bubbles, not a sheet of white: strands on the borders of cells some
// SURF.lace.cell m across, bent out of a grid's regularity, and an amount of foam covers the sand
// where the distance to a border (0 on one) is under a threshold that grows with it, so a fresh lip
// is a mat with holes in it, older foam lace, the oldest thin strands breaking up (tidewater's
// SurfFoam thresholds its strands' distance by the foam so). Each cell's own draw scales its
// threshold, so some holes open long before others and the lace is uneven; its edges are ragged
// where the cells cut them. Returns ( the distance to a border, the nearest cell's draw ).
const strands = Fn( ( [ x0 ]: [ V2 ] ) => {

	const x = x0.add( vec2( sin( x0.y.mul( 1.37 ).add( sin( x0.x.mul( 0.61 ) ) ) ), sin( x0.x.mul( 1.21 ).add( sin( x0.y.mul( 0.53 ) ).mul( 1.3 ) ) ) ).mul( 0.3 ) );
	const i = floor( x ).toVar();
	const f = fract( x ).toVar();
	const f1 = float( 9 ).toVar(), f2 = float( 9 ).toVar(), draw = float( 0 ).toVar();
	Loop( { start: int( - 1 ), end: int( 1 ), condition: '<=' }, { start: int( - 1 ), end: int( 1 ), condition: '<=' }, ( { i: y, j: xx } ) => {

		const o = vec2( float( xx ), float( y ) );
		// (the cells repeat every 289, so the hash's inputs stay small)
		const h = hash22( mod( i.add( o ), 289 ) ).toVar();
		const d = length( o.add( 0.5 ).add( h.mul( 0.48 ) ).sub( f ) ).toVar();
		If( d.lessThan( f1 ), () => {

			f2.assign( f1 );
			f1.assign( d );
			draw.assign( h.x );

		} ).ElseIf( d.lessThan( f2 ), () => {

			f2.assign( d );

		} );

	} );
	return vec2( f2.sub( f1 ), draw.mul( 0.5 ).add( 0.5 ) );

} ).setLayout( { name: 'surfStrands', type: 'vec2', inputs: [ { name: 'x0', type: 'vec2' } ] } );

// patches of more and less foam at x (m), 0 to 1: SURF.lace.patch m across, their edges torn at a
// quarter of that, so the foam stays broken where its bubbles are finer than a pixel
function patches( x: V2, seed: number ): F {

	const P = SURF.lace.patch;
	const n = mx_noise_float( vec3( x.div( P ), seed ) ).mul( 0.65 ).add( mx_noise_float( vec3( x.div( P / 4 ), seed + 7.7 ) ).mul( 0.35 ) );
	return smoothstep( - 0.25, 0.35, n );

}

// the fresh foam's strands: a second net of cells under half the size over the first, so the mat
// tears into holes of every size
function bubbles( x: V2 ): V2 {

	const a = strands( x ).toVar(), b = strands( x.mul( 2.3 ).add( 41.7 ) ).toVar();
	return select( b.x.mul( 0.8 ).lessThan( a.x ), vec2( b.x.mul( 0.8 ), b.y ), a );

}

// the share of the sand an amount a (0 to 1) of foam covers, on strands s (`strands`); `blur` the
// pixel's footprint in cells: where the cells are finer than a pixel, their mean cover (the
// distance to a border runs about evenly from 0 to 0.6 of a cell, so a threshold of 0.55 a on
// average covers 0.9 a, and even the densest foam keeps a few holes)
function lace( a: F, s: V2, blur: F ): F {

	const t = a.mul( s.y.mul( 0.6 ).add( 0.25 ) );
	const w = blur.mul( 0.5 ).add( 0.02 );
	const sharp = smoothstep( t.add( w ), t.sub( w ), s.x );
	return mix( sharp, a.mul( 0.9 ), smoothstep( 0.3, 0.8, blur ) ).mul( smoothstep( 0.02, 0.1, a ) );

}

/**
 * The swash on the sand at height h (m above the still water) at p (world xz, m), where the beach
 * rises at `slope` (rise over run), on a beach of share `beach` whose waves arrive with share
 * `arriving`, at the time T the swell reaches its shore and the point of the coast q; `dir` the
 * swell's heading (unit, xz), `footprint` a pixel's size on the sand (m): `sheet` the depth of the
 * swash's water (0 at its edge, 1 a metre and more behind it), `film` the sheen of the water left
 * on the sand (1 fresh, fading as it drains), `wet` how dark the sand is with the water left in it,
 * `foam` the share of the sand under foam.
 *
 * The run-up R of a wave is its height on the sand: the sheet's edge rises from the shore to R over
 * the uprush (decelerating) and falls back over the backwash (slowly, then faster as the sheet
 * thins), a lobed line that differs from wave to wave. The sheet is thin at its edge and deepens
 * behind it. The sand at h was last covered by each of the last three waves for as long as each
 * reached above it, so its film and its darkness are the latest wave's that reached it, aged since
 * that wave's backwash left it, wetting over the edge's last decimetres. The foam is a lip riding
 * the uprush's edge, thickest at the front and fading behind it and as the uprush slows, the
 * bubbles in the sheet, thinning as it drains, and the line each wave left at its reach; each in
 * patches, on the bubble strands (`lace`). A wave's lip and bubbles start from nothing as it reaches
 * the shore and are gone once it has drained, so a wave's end along the shore, where the next one
 * has reached the sand and the one before has drained, tapers over the metres the swell takes a
 * few tenths of a second to cross. The oldest wave's terms fade out before it leaves the sum.
 */
export function swash( { h, p, slope, beach, arriving, T, q, dir, footprint, clock }: { h: F; p: V2; slope: F; beach: F; arriving: F; T: F; q: V2; dir: V2; footprint: F; clock: SurfClock } ): { sheet: F; film: F; wet: F; foam: F } {

	const { up, down } = SURF;
	const P = clock.period;
	const ss = clock.time.sub( T ).div( P ).add( wobble( q ) ).toVar();
	const ms = floor( ss ).toVar();
	const tau = ss.sub( ms ).toVar();
	const { a, b } = axes( q );
	const film = float( 0 ).toVar(), wet = float( 0 ).toVar(), sheet = float( 0 ).toVar();
	const lip = float( 0 ).toVar(), lines = float( 0 ).toVar(), edge0 = float( 0 ).toVar();
	// the edge's raggedness (m, along the slope): the sheet runs further between the sand's bumps
	// and grains, a fixed pattern on the sand that the moving edge shows a stretch of at a time
	const rag = mx_noise_float( vec3( p.div( SURF.rag[ 0 ] ), 2.9 ) ).mul( SURF.rag[ 1 ] ).toVar();
	for ( let k = 0; k < 3; k ++ ) {

		const m = ms.sub( k );
		const lobes = sin( a.mul( 0.61 ).add( m.mul( 2.3 ) ) ).mul( 0.5 ).add( sin( b.mul( 1.73 ).add( m.mul( 5.1 ) ) ).mul( 0.3 ) )
			.add( sin( a.mul( 4.3 ).add( b.mul( 2.1 ) ).add( m.mul( 1.7 ) ) ).mul( 0.2 ) );
		const A = waveAmplitude( m, q, clock.amplitude ).toVar();
		const R = max( A.mul( arriving ).mul( beach ).mul( SURF.runup ), SURF.lap ).mul( lobes.mul( 0.12 ).add( 1 ) ).toVar();
		const reach = float( 1 ).sub( h.div( R ) ).toVar(); // 1 at the shore, 0 at the run-up
		// the time (in periods since the bore reached the shore) the edge passes h going down
		const tDown = pow( reach.max( 0 ), 1 / 1.6 ).mul( down ).add( up );
		const since = tau.add( k ).toVar();
		const age = since.sub( tDown ).mul( P ).max( 0 ).toVar();
		// the highest the edge has reached: the latest wave's edge while it rises, else the run-up
		let top: F = R;
		if ( k === 0 ) {

			const su = tau.div( up ).clamp( 0, 1 ), sb = tau.sub( up ).div( down ).clamp( 0, 1 );
			// the latest wave's edge now
			const E = select( tau.lessThan( up ), float( 1 ).sub( pow( float( 1 ).sub( su ), 1.5 ) ), float( 1 ).sub( pow( sb, 1.6 ) ) ).mul( R ).toVar();
			top = select( tau.lessThan( up ), E, R );
			edge0.assign( E );
			const front = E.sub( h ).div( slope ).add( rag ).toVar(); // m behind the edge, > 0 under the sheet
			sheet.assign( smoothstep( 0, 1.2, front ) );
			// the lip: from nothing as the bore reaches the sand, thickest at the front and fading
			// behind it, weaker on the lower stretches of the crest and as the uprush slows; the
			// bubbles in the sheet thin out behind the edge and are gone once it has drained
			const rise = smoothstep( 0, 0.06, tau );
			const big = smoothstep( 0.3, 0.9, A.div( max( clock.amplitude, 1e-3 ) ) ).mul( 0.6 ).add( 0.4 );
			const rushing = smoothstep( up + 0.1, up - 0.05, tau ).mul( mix( float( 1 ), float( 0.6 ), su ) );
			const edge = smoothstep( 0.9, 0, front ).mul( smoothstep( - 0.08, 0.02, front ) ).mul( rushing );
			const bubbles = smoothstep( - 0.02, 0.4, front ).mul( smoothstep( 3, 0.4, front ) ).mul( mix( float( 0.5 ), float( 0 ), smoothstep( 0.05, 0.9, tau ) ) );
			lip.assign( max( edge, bubbles ).mul( rise ).mul( big ) );

		}
		// (the oldest wave fades out before it leaves the sum)
		const keep = k === 2 ? float( 1 ).sub( smoothstep( 2, 2.95, since ) ) : float( 1 );
		// the sand the edge has covered, wetting over its last decimetres; its sheen thickens over
		// the metre behind the edge, where the film is only millimetres deep between the grains
		const covered = top.sub( h ).div( slope ).add( rag ).toVar();
		const on = smoothstep( - 0.05, 0.25, covered ).mul( keep );
		const thick = smoothstep( 0, SURF.thin, covered ).mul( keep );
		film.assign( max( film, exp( age.div( - SURF.film ) ).mul( thick ) ) );
		wet.assign( max( wet, exp( age.div( - SURF.dry ) ).mul( on ) ) );
		// the foam each wave left at its reach, from the moment the uprush stopped there
		const left = since.sub( up ).mul( P );
		const line = smoothstep( 0.2, 0, abs( h.sub( R ) ).div( slope ) ).mul( exp( left.max( 0 ).div( - SURF.residue ) ) ).mul( select( left.greaterThan( 0 ), keep, float( 0 ) ) );
		lines.assign( max( lines, line.mul( 0.5 ) ) );

	}
	// The lip and the sheet's bubbles on strands of their own for each wave, carried up and back
	// with the edge; the lines left on the sand on fixed, finer ones, their bubbles fewer and burst.
	// Patches of more and less foam over both.
	const L = SURF.lace;
	const blur = footprint.div( L.cell );
	const seed = vec2( hash( ms ), hash( ms.add( 0.5 ) ) ).mul( 61 );
	const ride = p.sub( dir.mul( edge0.mul( L.carry ) ) ).add( seed ).div( L.cell );
	const patchA = patches( ride.mul( L.cell ), 0.3 ).mul( 1.3 ).sub( 0.1 );
	const patchB = patches( p, 4.1 ).mul( 1.2 );
	const foam = max(
		lace( lip.mul( patchA ).clamp( 0, 1 ), bubbles( ride ), blur.mul( 1.8 ) ),
		lace( lines.mul( patchB ).clamp( 0, 1 ), strands( p.div( L.cell * 0.6 ).add( 17.3 ) ), blur.div( 0.6 ) ),
	);
	// (the sea's own lapping keeps a little foam off any surf)
	return { sheet, film, wet, foam: foam.mul( mix( float( 0.3 ), float( 1 ), smoothstep( 0, 0.3, beach.mul( arriving ) ) ) ) };

}
