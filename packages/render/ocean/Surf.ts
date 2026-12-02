/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { Fn, float, vec2, sin, abs, floor, fract, max, min, mix, pow, sqrt, exp, smoothstep, select, cos, dot, mod, sign } from 'three/tsl';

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
// amplitude in height) and drains back faster as the sheet thins, a lobed edge with a line of foam
// riding it (`swash`).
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
 * the run-up's height per amplitude, `period` the bounds of the swell's peak period (s), `lap` the least run-up
 * (m) on any sand, a calm sea's lapping. Swash: `up` and `down` the shares of a period the uprush
 * and the backwash take, `film` how long (s) the drained sand keeps its sheen, `dry` how long it
 * stays dark, `residue` how long the foam left at the swash's reach lasts, `foam` how long the foam
 * a bore sheds lasts on the water. */
export const SURF = {
	amplitude: 0.34, breezy: 0.48, variation: 0.55, gamma: 0.78, span: 0.13, runup: 2.1, period: [ 6, 12 ], lap: 0.04,
	up: 0.4, down: 0.55, film: 3, dry: 20, residue: 5, foam: 4.5,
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

/**
 * The swash on the sand at height h (m above the still water) where the beach rises at `slope`
 * (rise over run), on a beach of share `beach` whose waves arrive with share `arriving`, at the
 * time T the swell reaches its shore and the point of the coast q: `sheet` 1 under the swash's
 * sheet now, `film` the sheen of the water left on the sand (1 fresh, fading as it drains), `wet`
 * how dark the sand is with the water left in it, `foam` the foam on it.
 *
 * The run-up R of a wave is its height on the sand: the sheet's edge rises from the shore to R over
 * the uprush (decelerating) and falls back over the backwash (slowly, then faster as the sheet
 * thins), a lobed line that differs from wave to wave. The sand at h was last covered by each of
 * the last three waves for as long as each reached above it, so its film and its darkness are the
 * latest wave's that reached it, aged since that wave's backwash left it; the foam is the line
 * riding the uprush's edge, the bubbles in the sheet and the line each wave left at its reach,
 * fading. The oldest wave's terms fade out before it leaves the sum.
 */
export function swash( { h, slope, beach, arriving, T, q, clock }: { h: F; slope: F; beach: F; arriving: F; T: F; q: V2; clock: SurfClock } ): { sheet: F; film: F; wet: F; foam: F } {

	const { up, down } = SURF;
	const P = clock.period;
	const ss = clock.time.sub( T ).div( P ).add( wobble( q ) ).toVar();
	const ms = floor( ss ).toVar();
	const tau = ss.sub( ms ).toVar();
	const { a, b } = axes( q );
	const film = float( 0 ).toVar(), wet = float( 0 ).toVar(), foam = float( 0 ).toVar(), sheet = float( 0 ).toVar();
	const run = h.div( slope ).toVar();
	for ( let k = 0; k < 3; k ++ ) {

		const m = ms.sub( k );
		const lobes = sin( a.mul( 0.61 ).add( m.mul( 2.3 ) ) ).mul( 0.5 ).add( sin( b.mul( 1.73 ).add( m.mul( 5.1 ) ) ).mul( 0.3 ) )
			.add( sin( a.mul( 4.3 ).add( b.mul( 2.1 ) ).add( m.mul( 1.7 ) ) ).mul( 0.2 ) );
		const R = max( waveAmplitude( m, q, clock.amplitude ).mul( arriving ).mul( beach ).mul( SURF.runup ), SURF.lap ).mul( lobes.mul( 0.12 ).add( 1 ) ).toVar();
		const reach = float( 1 ).sub( h.div( R ) ).toVar(); // 1 at the shore, 0 at the run-up
		// the times (in periods since the bore reached the shore) the edge passes h going up and down
		const tUp = float( 1 ).sub( pow( reach.max( 0 ), 1 / 1.5 ) ).mul( up );
		const tDown = pow( reach.max( 0 ), 1 / 1.6 ).mul( down ).add( up );
		const since = tau.add( k ).toVar();
		const reached = reach.greaterThan( 0 ).and( since.greaterThanEqual( tUp ) );
		const age = since.sub( tDown ).mul( P ).max( 0 ).toVar();
		// (the oldest wave fades out before it leaves the sum)
		const keep = k === 2 ? float( 1 ).sub( smoothstep( 1.5, 1.95, since.sub( tDown ) ) ) : float( 1 );
		const on = select( reached, keep, float( 0 ) ).toVar();
		film.assign( max( film, exp( age.div( - SURF.film ) ).mul( on ) ) );
		wet.assign( max( wet, exp( age.div( - SURF.dry ) ).mul( on ) ) );
		// the foam each wave left at its reach, from the moment the uprush stopped there
		const left = since.sub( up ).mul( P );
		const line = smoothstep( 0.35, 0, abs( h.sub( R ) ).div( slope ) ).mul( exp( left.max( 0 ).div( - SURF.residue ) ) ).mul( select( left.greaterThan( 0 ), keep, float( 0 ) ) );
		foam.assign( max( foam, line.mul( 0.8 ) ) );
		if ( k === 0 ) {

			// the latest wave's edge now, and the foam riding it and in its sheet
			const su = tau.div( up ).clamp( 0, 1 ), sb = tau.sub( up ).div( down ).clamp( 0, 1 );
			const E = select( tau.lessThan( up ), float( 1 ).sub( pow( float( 1 ).sub( su ), 1.5 ) ), float( 1 ).sub( pow( sb, 1.6 ) ) ).mul( R );
			const front = E.div( slope ).sub( run ).toVar(); // m behind the edge, > 0 under the sheet
			sheet.assign( smoothstep( - 0.02, 0.06, front ) );
			const rushing = smoothstep( up + 0.06, up - 0.08, tau );
			// (the sheet itself is water, thin and clear: its bubbles thin out behind the edge and as it
			// drains)
			const edge = smoothstep( 0.45, 0, front ).mul( smoothstep( - 0.05, 0.05, front ) ).mul( rushing );
			const bubbles = sheet.mul( mix( float( 0.3 ), float( 0.08 ), smoothstep( 0.2, 0.8, tau ) ) ).mul( smoothstep( 1.6, 0.2, front ) );
			foam.assign( max( foam, max( edge.mul( 0.9 ), bubbles ) ) );

		}

	}
	// (the sea's own lapping keeps a little foam off any surf)
	return { sheet, film, wet, foam: foam.mul( smoothstep( 0, 0.3, beach.mul( arriving ) ) ) };

}
