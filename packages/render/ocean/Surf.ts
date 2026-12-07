/*!
 * Portions adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater).
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import type * as THREE from 'three/webgpu';
import { float, vec2, sin, abs, floor, fract, max, mix, smoothstep, dot, mod, sign } from 'three/tsl';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;

// The waves at the shore: each wave's phase and height.
//
// The waves at the shore as closed forms of the scene clock: the wave each point shows and its
// height. After tidewater's beach waves (its ShoreWaves.js: the phase and the waves' heights),
// rewritten in TSL, without its breaking wave or its swash: here the waves come in low and run out
// at the waterline. ShoreWaves.ts draws them into the shore's surface field (the coast's swell).
//
// The swell reaches a point at the travel time T of the surf field (ShoreWaveField.ts
// `surfFieldPixels`), so its phase is s = ( t - T ) / period plus a slow wobble along the coast
// (crests bend over an uneven floor), and the wave it shows is m = floor( s + 0.5 ), u = s - m
// its own phase (crest at 0, u < 0 shoreward of it). Each wave has its own height: sets of about
// seven, a draw per wave, peaks and shoulders along its crest that differ from wave to wave, and
// bars with channels cut through them, where the waves run smaller (`waveAmplitude`). They are
// functions of the land, the swell and the scene clock alone, so a paused frame holds the same
// shore however it was reached, a scene jump leaves nothing behind and the test mode needs no
// switch (docs/reference/test-mode.md). A point's place along the crest (`q` below: the surf
// field's coordinate that the swell's rays carry in, ShoreWaveField.ts `surfFieldPixels`, as a
// point on one line) takes the place of tidewater's distance along its beach, so a stretch of
// crest keeps its height as it runs in over any floor.

/** The shore's waves' constants. `amplitude`: the offshore amplitude (m, half the height) of the
 * waves on a beach the swell meets square on, at the swell's scale of the reference wind
 * (weather/Wind.ts REFERENCE_SPEED, the gentle wind the kept weathers load with; ShoreWaves.ts
 * `setSurf`); it follows the swell's scale, so a stronger wind brings bigger waves. `variation`
 * how much the waves differ, `period` the bounds of the swell's peak period (s). */
export const SURF = { amplitude: 0.34, variation: 0.55, period: [ 6, 12 ] } as const;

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
function wobble( q: V2 ): F {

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
