/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { Fn, float, vec2, vec3, sin, abs, floor, fract, max, min, mix, pow, sqrt, exp, smoothstep, select, cos, dot, mod, sign, mx_noise_float } from 'three/tsl';
import { sandFoam, stillLace, surfFoamShading } from './SurfFoam.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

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
// runs up as a sheet: it slows to its highest reach (the run-up, `runup`: Stockdon's from the sea's
// height, its period and the beach's foreshore slope) and drains back faster as the sheet thins, a
// lobed, ragged edge with a lip of white water riding it and the sheet's bubbles behind it, drawn
// by the surf's foam (SurfFoam.ts), and the foam each wave leaves on the sand at its reach
// (`swash`).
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
 * beach the swell meets square on, at the swell's scale of the reference wind (weather/Wind.ts
 * REFERENCE_SPEED, the gentle wind the kept weathers load with; ShoreWaves.ts `setSurf`); it
 * follows the swell's scale, so a stronger wind brings bigger surf. `variation` how much the waves
 * differ, `significant` and `top` the significant wave's and the highest 2 %'s amplitude per
 * `amplitude` (the waves' spread, `waveAmplitude`, measured over 100,000 waves: 1.17 the mean of
 * the highest third, 1.5 the 98th percentile), `gamma` the breaker index (height over depth at
 * breaking), `span` the share of the break depth over which the lip plunges, `knee` the share of
 * the beach's top (`runup`) above which the run-up is held under it, `period` the bounds of the
 * swell's peak period (s), `lap` the least run-up (m) on any sand, a calm sea's lapping, which
 * keeps a band of wet sand at the water as high as the waterline's wet band of a calm shore.
 * Swash: `up` and `down` the shares of a period the uprush and the backwash take, `film` how long
 * (s) the drained sand keeps its sheen, `dry` how long it stays dark, `residue` how long the foam
 * left at the swash's reach lasts, `foam` how long the foam a bore sheds lasts on the water,
 * `thin` how far (m) behind its edge the sheet takes to deepen from a film between the grains into
 * a sheet with a sheen, `rag` the size (m) of the bumps that make its edge ragged and how far (m)
 * they push it, `soak` the size (m) of the patches the water left at a reach soaks into unevenly
 * and how far (m) they move the wet sand's edge, and `seep` how far (m) the sand darkens below
 * that edge; `carry` how far (m) the lip's foam is carried per metre the edge rises. */
export const SURF = {
	amplitude: 0.34, variation: 0.55, significant: 1.17, top: 1.5, gamma: 0.78, span: 0.13, knee: 0.65, period: [ 6, 12 ], lap: 0.25,
	up: 0.4, down: 0.55, film: 3, dry: 20, residue: 5, foam: 4.5, thin: 1, rag: [ 0.7, 0.35 ],
	soak: [ 2.4, 0.6 ], seep: [ - 0.2, 0.45 ], carry: 7,
} as const;
const TAU = 2 * Math.PI;
// The swash marks (`swash`): over the last `waves` waves; the lines' width along the slope (m), the
// share of the sand's light they take, and the range of a noise over which they break into pieces.
const SWASH_MARK = { waves: 6, width: 0.035, tone: 0.3, gaps: [ - 0.6, - 0.2 ] } as const;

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

// the share of a wave's phase its face spans, from the crest down (the elliptic arc of `profile`)
const FACE = 0.09;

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
	const uf = FACE;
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

/**
 * The wave's clear face and its roller at phase u (tidewater's `shoreProfile` with its foam: its
 * face and roller): ( the share of the surface at u that is the clear, concave face of a plunging
 * wave, which the foam carried by the water does not cover; the relief (m) of the white water's
 * roller, the bore's front and the top it tumbles over ).
 */
export function faceAndRoller( u: F, P: Breaking ): V2 {

	const front = u.lessThan( 0 ), inFace = u.greaterThan( - FACE );
	const th = u.negate().div( FACE ).clamp( 0, 1 ).mul( Math.PI / 2 );
	const fx = mix( float( 1 ).sub( cos( th ) ), sin( th ), P.wBore );
	const onFace = select( front.and( inFace ), float( 1 ), float( 0 ) );
	const face = onFace.mul( smoothstep( - 0.4, 0, P.b ) ).mul( float( 1 ).sub( faceFill( P.b, fx ) ) );
	const behind = exp( u.mul( - 25 ) ).toVar();
	const rolling = select( front, select( inFace, float( 1 ), float( 0 ) ), behind );
	const roller = rolling.mul( P.wBore ).mul( P.Hb ).mul( smoothstep( - 0.35, 0.25, P.b ) );
	return vec2( face, roller );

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

/**
 * The run-up (m above the still water) of a wave of amplitude A on a beach whose sea's significant
 * wave height is H (m), whose foreshore rises at `beta` (rise over run) and whose top is `berm` (m):
 * Stockdon's 2 % exceedance run-up R2 = 1.1 ( setup + S / 2 ), with the setup 0.35 beta
 * sqrt( H L0 ) and the swash S = sqrt( H L0 ( 0.563 beta^2 + 0.004 ) ) (H. F. Stockdon, R. A.
 * Holman, P. A. Howd and A. H. Sallenger, "Empirical parameterization of setup, swash, and runup",
 * Coastal Engineering 53(7), 2006), L0 = g T^2 / 2 pi the deep-water wavelength at the swell's peak
 * period T. Each wave takes the setup and a share of the swash by its amplitude against the highest
 * 2 %'s (SURF.top), so those reach R2 and the rest fall short of it. Above SURF.knee of the berm's
 * top the run-up is held under that top: the swash that tops the face spreads over the near-level
 * berm and sinks into it.
 */
export function runup( A: F, H: F, beta: F, berm: F, { amplitude, period }: SurfClock ): F {

	const HL = sqrt( H.mul( period ).mul( period ).mul( 9.81 / TAU ) ).toVar();
	const setup = HL.mul( beta ).mul( 0.35 );
	const swing = HL.mul( sqrt( beta.mul( beta ).mul( 0.563 ).add( 0.004 ) ) ).mul( 0.5 );
	const R = setup.add( swing.mul( A ).div( max( amplitude.mul( SURF.top ), 1e-3 ) ) ).mul( 1.1 ).toVar();
	const knee = berm.mul( SURF.knee ), room = berm.mul( 1 - SURF.knee );
	return select( R.lessThan( knee ), R, knee.add( room.mul( float( 1 ).sub( exp( R.sub( knee ).div( room ).negate() ) ) ) ) );

}

/**
 * The swash on the sand at height h (m above the still water) at p (world xz, m), where the beach
 * rises at `slope` (rise over run), its foreshore at `foreshore` up to its berm's top `berm` (m)
 * (`runup`), on a beach of share `beach` whose waves arrive with share
 * `arriving`, at the time T the swell reaches its shore and the point of the coast q; `dir` the
 * swell's heading (unit, xz), `footprint` a pixel's size on the sand (m), `lace` the surf's lace
 * texture (SurfFoam.ts) and `sunDir` towards the sun: `sheet` the depth of the swash's water (0 at
 * its edge, 1 a metre and more behind it), `film` the sheen of the water left on the sand (1 fresh,
 * fading as it drains), `wet` how dark the sand is with the water left in it, `foam` the share of
 * the sand under foam, `shade` the light its lumps and crevices let reach it (1 in the open).
 *
 * The run-up R of a wave is its height on the sand (`runup`): the sheet's edge rises from the shore
 * to R over the uprush (decelerating) and falls back over the backwash (slowly, then faster as the
 * sheet thins), a lobed line that differs from wave to wave. The sheet is thin at its edge and
 * deepens behind it. The sand at h was last covered by each of the last three waves for as long as
 * each reached above it, so its film and its darkness are the latest wave's that reached it, aged
 * since that wave's backwash left it, wetting over the edge's last decimetres. The foam is a lip
 * riding the uprush's edge, white water thickest at the front and fading behind it and as the
 * uprush slows, the bubbles the sheet carries, thinning as it drains (SurfFoam.ts
 * `surfFoamShading`, the white water and the carried foam), and the line each wave left at its
 * reach, popping as it dries (`sandFoam`). `mark` is the share of the sand's light the swash marks
 * take: the thin lines of grit each of the last SWASH_MARK.waves waves left at its reach, where no
 * later wave has run past it, so the lobed reaches of a few waves leave a few arcs that cross. A
 * wave's lip and bubbles start from nothing as it reaches the shore and are gone once it has
 * drained, so a wave's end along the shore, where the next one has reached the sand and the one
 * before has drained, tapers over the metres the swell takes a few tenths of a second to cross. The
 * oldest wave's terms fade out before it leaves the sum.
 */
export function swash( { h, p, slope, foreshore, berm, beach, arriving, T, q, dir, footprint, clock, lace, sunDir }: {
	h: F; p: V2; slope: F; foreshore: F; berm: F; beach: F; arriving: F; T: F; q: V2; dir: V2; footprint: F; clock: SurfClock;
	lace: THREE.Texture | THREE.TextureNode; sunDir: V3;
} ): { sheet: F; film: F; wet: F; foam: F; shade: F; mark: F } {

	const { up, down } = SURF;
	const P = clock.period;
	const ss = clock.time.sub( T ).div( P ).add( wobble( q ) ).toVar();
	const ms = floor( ss ).toVar();
	const tau = ss.sub( ms ).toVar();
	const { a, b } = axes( q );
	const film = float( 0 ).toVar(), wet = float( 0 ).toVar(), sheet = float( 0 ).toVar();
	const fresh = float( 0 ).toVar(), carried = float( 0 ).toVar(), lines = float( 0 ).toVar(), edge0 = float( 0 ).toVar();
	const marks = float( 0 ).toVar(), newer = float( 0 ).toVar();
	// the edge's raggedness (m, along the slope): the sheet runs further between the sand's bumps
	// and grains, a fixed pattern on the sand that the moving edge shows a stretch of at a time
	const rag = mx_noise_float( vec3( p.div( SURF.rag[ 0 ] ), 2.9 ) ).mul( SURF.rag[ 1 ] ).toVar();
	// the wet sand's edge, wandering more widely: the water a wave leaves at its reach soaks into
	// the sand unevenly, so the dark stain's edge is ragged over metres, not the reach's line
	const soak = mx_noise_float( vec3( p.div( SURF.soak[ 0 ] ), 7.3 ) ).mul( SURF.soak[ 1 ] ).toVar();
	// the sea's significant wave height on this beach
	const H = clock.amplitude.mul( beach ).mul( arriving ).mul( 2 * SURF.significant ).toVar();
	const { waves, width, tone, gaps } = SWASH_MARK;
	for ( let k = 0; k < waves; k ++ ) {

		const m = ms.sub( k );
		// the reach's lobes: scallops a few metres wide, their cusps pointing to the sea, and a
		// wander over tens of metres, different for every wave
		const scallop = abs( sin( a.mul( 0.43 ).add( b.mul( 0.21 ) ).add( m.mul( 2.3 ) ) ) ).mul( 2 ).sub( 4 / Math.PI );
		const lobes = scallop.mul( 0.6 ).add( sin( b.mul( 0.17 ).add( a.mul( 0.05 ) ).add( m.mul( 5.1 ) ) ).mul( 0.4 ) );
		const A = waveAmplitude( m, q, clock.amplitude ).toVar();
		const R = max( runup( A, H, foreshore, berm, clock ), SURF.lap ).mul( lobes.mul( 0.12 ).add( 1 ) ).toVar();
		const since = tau.add( k ).toVar();
		// The swash mark this wave left at its reach, where no later wave has run past it: a thin
		// line of grit, wavering and broken (Sallenger, "Swash mark formation", 1981; Antia, "Swash
		// marks", 1989). The latest wave's once its uprush has stopped; the oldest fades out before
		// it leaves the sum.
		const at = R.sub( h ).div( slope ).add( sin( a.mul( 1.9 ).add( b.mul( 0.7 ) ).add( m.mul( 3.7 ) ) ).mul( 0.05 ) );
		const thin = mx_noise_float( vec3( p.mul( 0.9 ), m.mul( 0.37 ) ) ).mul( 0.5 ).add( 1 ).mul( width ).toVar();
		const drawn = smoothstep( thin.add( footprint ), thin.mul( 0.3 ), abs( at ) ).mul( thin.div( thin.add( footprint ) ) );
		const broken = smoothstep( gaps[ 0 ], gaps[ 1 ], sin( a.mul( 0.9 ).add( b.mul( 1.3 ) ).add( m.mul( 4.1 ) ) ).add( sin( b.mul( 2.3 ).sub( a.mul( 0.4 ) ).add( m.mul( 1.3 ) ) ).mul( 0.5 ) ) );
		const past = smoothstep( 0, 0.08, R.sub( newer ).div( slope ) );
		const formed = k === 0 ? smoothstep( up, up + 0.05, tau ) : float( 1 );
		const life = float( 1 ).sub( smoothstep( waves - 2, waves - 1.05, since ) );
		marks.assign( max( marks, drawn.mul( broken ).mul( past ).mul( formed ).mul( life ).mul( tone ) ) );
		if ( k >= 3 ) {

			newer.assign( max( newer, R ) );
			continue;

		}
		const reach = float( 1 ).sub( h.div( R ) ).toVar(); // 1 at the shore, 0 at the run-up
		// the time (in periods since the bore reached the shore) the edge passes h going down
		const tDown = pow( reach.max( 0 ), 1 / 1.6 ).mul( down ).add( up );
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
			const edge = smoothstep( 0.5, 0, front ).mul( smoothstep( - 0.08, 0.02, front ) ).mul( rushing );
			const bubbles = smoothstep( - 0.02, 0.4, front ).mul( smoothstep( 3, 0.4, front ) ).mul( mix( float( 0.5 ), float( 0 ), smoothstep( 0.05, 0.9, tau ) ) );
			fresh.assign( edge.mul( rise ).mul( big ) );
			carried.assign( bubbles.mul( rise ).mul( big ) );

		}
		// (the oldest wave fades out before it leaves the sum)
		const keep = k === 2 ? float( 1 ).sub( smoothstep( 2, 2.95, since ) ) : float( 1 );
		// the sand the edge has covered, wetting over its last half metre with the stain's soaking;
		// its sheen thickens over the metre behind the edge, where the film is only millimetres deep
		// between the grains
		const covered = top.sub( h ).div( slope ).add( rag ).toVar();
		const on = smoothstep( SURF.seep[ 0 ], SURF.seep[ 1 ], covered.add( soak ) ).mul( keep );
		const thick = smoothstep( 0, SURF.thin, covered ).mul( keep );
		film.assign( max( film, exp( age.div( - SURF.film ) ).mul( thick ) ) );
		wet.assign( max( wet, exp( age.div( - SURF.dry ) ).mul( on ) ) );
		// the foam each wave's sheet left on the sand as it drained, most at its reach and thinning
		// over the metre below it, from the moment the uprush stopped there
		const left = since.sub( up ).mul( P );
		const below = R.sub( h ).div( slope ).add( rag );
		const line = smoothstep( - 0.1, 0.05, below ).mul( smoothstep( 1, 0, below ) ).mul( exp( left.max( 0 ).div( - SURF.residue ) ) ).mul( select( left.greaterThan( 0 ), keep, float( 0 ) ) );
		lines.assign( max( lines, line ) );
		newer.assign( max( newer, top ) );

	}
	// The lip and the sheet's bubbles on the surf's lace, a copy of it for each wave carried up and
	// back with the edge (the edge's motion is known exactly, so the lace needs no flow map's resets);
	// the sand's slope is the wave's own normal (no steep faces). The pixel's footprint stands in for
	// its screen derivatives: the sand is drawn in a branch.
	const seed = vec2( hash( ms ), hash( ms.add( 0.5 ) ) ).mul( 61 );
	const ride = p.sub( dir.mul( edge0.mul( SURF.carry ) ) ).add( seed ).toVar();
	const still = stillLace( lace );
	const dx = vec3( footprint, 0, 0 ), dy = vec3( 0, 0, footprint );
	const up3 = vec3( 0, 1, 0 );
	const info = surfFoamShading( {
		lace: still, P: vec3( ride.x, h, ride.y ), dPdx: dx, dPdy: dy, coverage: max( fresh, carried ), foam: float( 0 ), footprint,
		bubbles: float( 0 ), fresh, carried, surf: smoothstep( 0, 0.04, max( fresh, carried ) ), normal: up3, baseNormalY: float( 1 ), dir, flow: vec2( 0 ), sunDir,
	} );
	// the lines left on the sand, still on it
	const far = smoothstep( 0.03, 0.12, footprint );
	const left = sandFoam( lines, still( p, vec2( 0 ), 5, dx.xz, dy.xz ), far );
	// (the sea's own lapping keeps a little foam off any surf)
	const foam = max( info.foam, left ).mul( mix( float( 0.3 ), float( 1 ), smoothstep( 0, 0.3, beach.mul( arriving ) ) ) );
	// the white water's self-shadowed lumps and the crevices between them, as a share of the light
	// (the sand's material lights it, SurfFoam.ts `surfFoamLight` the water's)
	const shade = mix( float( 1 ), info.selfShadow.mul( info.cavity ), info.ww.mul( 0.6 ) );
	return { sheet, film, wet, foam, shade, mark: marks };

}
