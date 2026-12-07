/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { float, vec2, vec3, sin, abs, floor, fract, max, mix, pow, sqrt, exp, smoothstep, select, dot, mod, sign, mx_noise_float } from 'three/tsl';
import { sandFoam, stillLace, surfFoamShading } from './SurfFoam.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

// The waves at the shore: each wave's phase and height, and the swash that runs up the sand.
//
// The waves at the shore as closed forms of the scene clock: the wave each point shows and its
// height, and the swash that runs up the sand and drains back, leaving the sand wet and a line of
// foam. After tidewater's beach waves (its ShoreWaves.js: the phase, the waves' heights, the
// swash), rewritten in TSL, without its breaking wave: here the waves come in low and lap.
// ShoreWaves.ts draws the water's part (the coast's swell) into the shore's surface field, and the
// island's sand draws the swash (GroundLook.ts).
//
// The swell reaches a point at the travel time T of the surf field (ShoreWaveField.ts
// `surfFieldPixels`), so its phase is s = ( t - T ) / period plus a slow wobble along the coast
// (crests bend over an uneven floor), and the wave it shows is m = floor( s + 0.5 ), u = s - m
// its own phase (crest at 0, u < 0 shoreward of it). Each wave has its own height: sets of about
// seven, a draw per wave, peaks and shoulders along its crest that differ from wave to wave, and
// bars with channels cut through them, where the waves run smaller (`waveAmplitude`). On the sand
// the wave runs up as a sheet: it slows to its highest reach (the run-up, `runup`: Stockdon's from
// the sea's height, its period and the beach's foreshore slope) and drains back faster as the
// sheet thins, a lobed, ragged edge with a lip of white water riding it and the sheet's bubbles
// behind it, drawn by the surf's foam (SurfFoam.ts), and the foam each wave leaves on the sand at
// its reach (`swash`).
//
// tidewater integrates its wet sand and the foam stranded on the sand frame by frame on a grid
// round one fixed beach. Here each is the sum of the latest waves', a period apart, each aged by
// the clock (as the rock's white water is, ShoreWaves.ts): the sand each swash wet and drying
// since it drained, the foam each left at its highest reach. They are functions of the land, the
// swell and the scene clock alone, so a paused frame holds the same shore however it was reached,
// a scene jump leaves nothing behind and the test mode needs no switch
// (docs/reference/test-mode.md). tidewater's beach has one slope (0.066) and its crests run along
// one line; here the run-up is a height compared with the sand's own, so the sheet reaches as far
// up as the beach's real slope lets it. A point's place along the crest (`q` below: the surf
// field's coordinate that the swell's rays carry in, ShoreWaveField.ts `surfFieldPixels`, as a
// point on one line) takes the place of tidewater's distance along its beach, so a stretch of
// crest keeps its height as it runs in over any floor.

/** The shore's waves' constants. `amplitude`: the offshore amplitude (m, half the height) of the
 * waves on a beach the swell meets square on, at the swell's scale of the reference wind
 * (weather/Wind.ts REFERENCE_SPEED, the gentle wind the kept weathers load with; ShoreWaves.ts
 * `setSurf`); it follows the swell's scale, so a stronger wind brings bigger waves. `variation`
 * how much the waves differ, `significant` and `top` the significant wave's and the highest 2 %'s
 * amplitude per `amplitude` (the waves' spread, `waveAmplitude`, measured over 100,000 waves: 1.17
 * the mean of the highest third, 1.5 the 98th percentile), `knee` the share of
 * the beach's top (`runup`) above which the run-up is held under it, `period` the bounds of the
 * swell's peak period (s), `lap` the height (m) of the still band of wet sand a calm sea's lapping
 * keeps at the water, where the waves run up no higher, and the run-up over which a wave's own
 * swash grows from nothing to its full strength (`swash`).
 * Swash: `up` and `down` the shares of a period the uprush and the backwash take, `film` how long
 * (s) the drained sand keeps its sheen, `dry` how long it stays dark, `residue` how long the foam
 * left at the swash's reach lasts,
 * `thin` how far (m) behind its edge the sheet takes to deepen from a film between the grains into
 * a sheet with a sheen, `rag` the size (m) of the bumps that make its edge ragged and how far (m)
 * they push it, `soak` the size (m) of the patches the water left at a reach soaks into unevenly
 * and how far (m) they move the wet sand's edge, and `seep` how far (m) the sand darkens below
 * that edge; `carry` how far (m) the lip's foam is carried per metre the edge rises. */
export const SURF = {
	amplitude: 0.34, variation: 0.55, significant: 1.17, top: 1.5, knee: 0.65, period: [ 6, 12 ], lap: 0.25,
	up: 0.4, down: 0.55, film: 3, dry: 20, residue: 5, thin: 1, rag: [ 0.7, 0.35 ],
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
 * uprush's direction there (unit, xz: the swell's travel where it meets this stretch of shore, or
 * the shore's inward normal where none arrives), `footprint` a pixel's size on the sand (m), `lace` the surf's lace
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
 *
 * A wave's terms grow with its own run-up up to SURF.lap, so where little or no swell arrives they
 * fade to nothing and nothing moves with the swell's period. There the sand keeps a still wet band
 * up to SURF.lap above the still water, dark and glossy (the lap), which gives way to the waves'
 * own wetting as the swell's significant run-up passes the lap.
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
		// The wave's own run-up, with no floor: where no swell arrives it is nothing, and the still
		// lap below keeps the waterline wet. Everything the wave draws (its sheet, lip and bubbles,
		// the sand it wets, its foam line and its mark) grows with it up to the lap's height, so a
		// wave too small to run past the lap fades into the still band instead of pulsing over it.
		// (R is kept off zero for the divisions; `grow` takes the wave away where it would be.)
		const own = runup( A, H, foreshore, berm, clock ).toVar();
		const grow = smoothstep( 0, SURF.lap, own ).toVar();
		const R = max( own.mul( lobes.mul( 0.12 ).add( 1 ) ), 1e-3 ).toVar();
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
		marks.assign( max( marks, drawn.mul( broken ).mul( past ).mul( formed ).mul( life ).mul( grow ).mul( tone ) ) );
		if ( k >= 3 ) {

			newer.assign( max( newer, R ) );
			continue;

		}
		const reach = float( 1 ).sub( h.div( R ) ).toVar(); // 1 at the shore, 0 at the run-up
		// the time (in periods since the wave reached the shore) the edge passes h going down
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
			sheet.assign( smoothstep( 0, 1.2, front ).mul( grow ) );
			// the lip: from nothing as the wave reaches the sand, thickest at the front and fading
			// behind it, weaker on the lower stretches of the crest and as the uprush slows; the
			// bubbles in the sheet thin out behind the edge and are gone once it has drained
			const rise = smoothstep( 0, 0.06, tau );
			const big = smoothstep( 0.3, 0.9, A.div( max( clock.amplitude, 1e-3 ) ) ).mul( 0.6 ).add( 0.4 );
			const rushing = smoothstep( up + 0.1, up - 0.05, tau ).mul( mix( float( 1 ), float( 0.6 ), su ) );
			const edge = smoothstep( 0.5, 0, front ).mul( smoothstep( - 0.08, 0.02, front ) ).mul( rushing );
			const bubbles = smoothstep( - 0.02, 0.4, front ).mul( smoothstep( 3, 0.4, front ) ).mul( mix( float( 0.5 ), float( 0 ), smoothstep( 0.05, 0.9, tau ) ) );
			fresh.assign( edge.mul( rise ).mul( big ).mul( grow ) );
			carried.assign( bubbles.mul( rise ).mul( big ).mul( grow ) );

		}
		// (the oldest wave fades out before it leaves the sum)
		const keep = ( k === 2 ? float( 1 ).sub( smoothstep( 2, 2.95, since ) ) : float( 1 ) ).mul( grow );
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
	// The lap: a still film of water at the waterline, SURF.lap high, where the swell's significant
	// wave runs up no higher than twice that (none at all where no swell arrives). It does not move
	// with the swell's period: the sand stays dark and glossy up to it, its edge as ragged as a
	// wave's reach. On an exposed beach the waves' own wetting takes its place.
	const significant = runup( clock.amplitude.mul( SURF.significant ), H, foreshore, berm, clock );
	const calm = smoothstep( SURF.lap * 2, SURF.lap, significant ).toVar();
	const lapped = float( SURF.lap ).sub( h ).div( slope ).add( rag ).toVar();
	film.assign( max( film, smoothstep( 0, SURF.thin, lapped ).mul( calm ) ) );
	wet.assign( max( wet, smoothstep( SURF.seep[ 0 ], SURF.seep[ 1 ], lapped.add( soak ) ).mul( calm ) ) );
	// The lip and the sheet's bubbles on the surf's lace, a copy of it for each wave carried up and
	// back with the edge along the uprush's direction here (the edge's motion is known exactly, so the
	// lace needs no flow map's resets); the sand's slope is the wave's own normal (no steep faces).
	// The pixel's footprint stands in for its screen derivatives: the sand is drawn in a branch.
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
	// (the foam thins where little of the swell arrives)
	const foam = max( info.foam, left ).mul( mix( float( 0.3 ), float( 1 ), smoothstep( 0, 0.3, beach.mul( arriving ) ) ) );
	// the white water's self-shadowed lumps and the crevices between them, as a share of the light
	// (the sand's material lights it, SurfFoam.ts `surfFoamLight` the water's)
	const shade = mix( float( 1 ), info.selfShadow.mul( info.cavity ), info.ww.mul( 0.6 ) );
	return { sheet, film, wet, foam, shade, mark: marks };

}
